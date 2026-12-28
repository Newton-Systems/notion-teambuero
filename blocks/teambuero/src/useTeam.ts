import { NotionDataSource, type AvailableDataSource, type DataSourceState } from "@notionhq/custom-blocks/data-sources"
import { createPage, type NotionPagePropertyWrites } from "@notionhq/custom-blocks/pages"
import { getViewer, listUsers } from "@notionhq/custom-blocks/users"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { alsText, type Avatar } from "./avatar"
import { CONFIG } from "./config"
import { teamAus, zeileAus, type Mitglied, type Person, type Zeile } from "./team"

export const quelle = NotionDataSource.fromKey("people")
const abfrage = quelle.createQuery()

/** So lange gilt eine eigene Änderung, bis Notion sie zurückmeldet. */
const GEDULD = 15_000

export interface Angaben {
  avatar?: Avatar
  abteilung?: string | null
  position?: string
  ueber?: string
}
export type Ergebnis = { ok: true } | { ok: false; fehler: string }

export interface Spalten {
  avatar: boolean
  abteilung: string[] | null
  position: boolean
  ueber: boolean
}
export interface Team {
  laedt: boolean
  personen: Person[]
  ich: string | null
  /** Was mit der Datenbank ist: Ohne sie lässt sich nichts speichern, das Büro läuft trotzdem. */
  datenbank: "da" | "nicht_verbunden" | "kein_zugriff"
  spalten: Spalten
  hinweis: string | null
  darfAendern(p: Person): boolean
  speichere(p: Person, angaben: Angaben): Promise<Ergebnis>
}

async function alleMitglieder(): Promise<Mitglied[] | string> {
  const liste: Mitglied[] = []
  let weiter: string | undefined
  do {
    const antwort = await listUsers(weiter ? { startCursor: weiter } : {})
    if (antwort.status === "error") return antwort.error.message
    for (const { data } of antwort.users) liste.push({ id: data.id, name: data.name, bild: data.avatarUrl })
    weiter = antwort.hasMore ? (antwort.nextCursor ?? undefined) : undefined
  } while (weiter)
  return liste
}

async function betrachter(): Promise<string | null> {
  const antwort = await getViewer()
  if (antwort.status !== "success" || antwort.type !== "user") return null
  const id = await antwort.user.getId()
  return id.status === "success" ? id.id : null
}

export function useTeam(): Team {
  const [bindung, setBindung] = useState<DataSourceState | null>(null)
  const [mitglieder, setMitglieder] = useState<Mitglied[] | string | null>(null)
  const [ich, setIch] = useState<string | null | undefined>(undefined)
  const [zeilen, setZeilen] = useState<{ liste: Zeile[]; laedt: boolean; fehler: string | null; mehr: boolean }>({ liste: [], laedt: true, fehler: null, mehr: false })
  const [vorgriffe, setVorgriffe] = useState<ReadonlyMap<string, { zeile: Zeile; bis: number }>>(new Map())
  /** Frisch angelegte Zeilen, die in der Abfrage noch fehlen. Verhindert doppelte Zeilen. */
  const angelegt = useRef(new Map<string, string>())
  const warteschlange = useRef<Promise<unknown>>(Promise.resolve())

  useEffect(() => quelle.subscribe(setBindung), [])
  useEffect(() => {
    let gilt = true
    const hole = async () => {
      const neu = await alleMitglieder()
      if (gilt) setMitglieder((alt) => (typeof neu === "string" && Array.isArray(alt) ? alt : neu))
    }
    void hole()
    void betrachter().then((id) => gilt && setIch(id))
    // Neue Kolleginnen und Kollegen erscheinen auch, wenn die Seite lange offen bleibt.
    const uhr = setInterval(() => !document.hidden && void hole(), 10 * 60_000)
    return () => {
      gilt = false
      clearInterval(uhr)
    }
  }, [])

  const da: AvailableDataSource | null = bindung?.status === "success" && bindung.type === "available" ? bindung : null
  const verbunden = !!da
  useEffect(() => {
    if (!verbunden) return
    return abfrage.subscribe({
      limit: 999,
      onSnapshot(s) {
        const liste = s.items.map(zeileAus)
        setZeilen({ liste, laedt: s.status === "loading", fehler: s.status === "error" ? s.error.message : null, mehr: s.status === "success" && s.hasMore })
        if (s.status !== "success") return
        setVorgriffe((alt) => {
          if (!alt.size) return alt
          const jetzt = Date.now()
          const nachId = new Map(liste.map((z) => [z.id, z]))
          const neu = new Map([...alt].filter(([id, v]) => {
            const z = nachId.get(id)
            const angekommen = z && z.avatar === v.zeile.avatar && z.abteilung === v.zeile.abteilung && z.position === v.zeile.position && z.ueber === v.zeile.ueber
            return !angekommen && jetzt < v.bis
          }))
          return neu.size === alt.size ? alt : neu
        })
      },
    })
  }, [verbunden])

  const sichtbar = useMemo(() => {
    const nachId = new Map((verbunden ? zeilen.liste : []).map((z) => [z.id, z]))
    for (const [id, v] of vorgriffe) nachId.set(id, v.zeile)
    return [...nachId.values()]
  }, [verbunden, zeilen.liste, vorgriffe])

  const personen = useMemo(() => teamAus(Array.isArray(mitglieder) ? mitglieder : null, sichtbar), [mitglieder, sichtbar])

  const spalten = useMemo<Spalten>(() => {
    const abteilung = da?.getPropertyByKey("department")
    return {
      avatar: !!da?.getPropertyByKey("avatar"),
      abteilung: abteilung?.type === "select" ? abteilung.options.map((o) => o.name) : null,
      position: !!da?.getPropertyByKey("role"),
      ueber: !!da?.getPropertyByKey("about"),
    }
  }, [da])
  const hatPerson = !!da?.getPropertyByKey("person")

  const darfAendern = useCallback(
    (p: Person) => {
      if (!ich || !verbunden || !spalten.avatar) return false
      // Ohne die Spalte „Person“ ließe sich eine neue Zeile niemandem zuordnen.
      if (!p.zeile && !hatPerson) return false
      // Sind nicht alle Zeilen gelesen, gibt es vielleicht schon eine. Lieber nichts anlegen als doppelt.
      if (!p.zeile && (zeilen.fehler || zeilen.mehr)) return false
      return CONFIG.aendern === "alle" || p.id === ich || !p.mitglied
    },
    [ich, verbunden, spalten.avatar, hatPerson, zeilen.fehler, zeilen.mehr],
  )

  const speichere = useCallback(
    (p: Person, a: Angaben): Promise<Ergebnis> => {
      const tue = async (): Promise<Ergebnis> => {
        const felder: NotionPagePropertyWrites = {}
        const reicher = (inhalt: string) => ({ type: "rich_text" as const, richText: inhalt ? [{ type: "text" as const, text: { content: inhalt } }] : [] })
        if (a.avatar) felder.avatar = reicher(alsText(a.avatar))
        if (a.position !== undefined && spalten.position) felder.role = reicher(a.position)
        if (a.ueber !== undefined && spalten.ueber) felder.about = reicher(a.ueber)
        if (a.abteilung !== undefined && spalten.abteilung) felder.department = { type: "select", select: a.abteilung ? { name: a.abteilung } : null }

        let id = p.zeile ?? angelegt.current.get(p.id) ?? null
        const danach = (zeile: string): Zeile => {
          const bisher = sichtbarRef.current.find((z) => z.id === zeile)
          return {
            id: zeile,
            name: bisher?.name ?? p.name,
            person: bisher ? bisher.person : p.mitglied ? p.id : null,
            mitgliedschaft: bisher?.mitgliedschaft ?? "",
            avatar: a.avatar ? alsText(a.avatar) : (bisher?.avatar ?? ""),
            abteilung: a.abteilung !== undefined ? a.abteilung : (bisher?.abteilung ?? null),
            position: a.position ?? bisher?.position ?? "",
            ueber: a.ueber ?? bisher?.ueber ?? "",
          }
        }
        const greifeVor = (zeile: string) => setVorgriffe((alt) => new Map(alt).set(zeile, { zeile: danach(zeile), bis: Date.now() + GEDULD }))

        if (id) {
          const vorher = vorgriffeRef.current.get(id)
          greifeVor(id)
          const antwort = await quelle.page(id).updateByKey({ properties: felder })
          if (antwort.status === "success") return { ok: true }
          setVorgriffe((alt) => {
            const neu = new Map(alt)
            if (vorher) neu.set(id!, vorher)
            else neu.delete(id!)
            return neu
          })
          return { ok: false, fehler: antwort.error.message }
        }
        const antwort = await createPage({
          parent: quelle,
          properties: {
            ...felder,
            title: { type: "title", title: [{ type: "text", text: { content: p.name } }] },
            person: { type: "people", people: [{ object: "user", id: p.id }] },
          },
        })
        if (antwort.status === "error") return { ok: false, fehler: antwort.error.message }
        id = antwort.page.target.pageId
        angelegt.current.set(p.id, id)
        greifeVor(id)
        return { ok: true }
      }
      // Nacheinander speichern, sonst legen zwei schnelle Klicks zwei Zeilen an.
      const lauf = warteschlange.current.then(tue, tue)
      warteschlange.current = lauf
      return lauf
    },
    [spalten],
  )
  const sichtbarRef = useRef(sichtbar)
  sichtbarRef.current = sichtbar
  const vorgriffeRef = useRef(vorgriffe)
  vorgriffeRef.current = vorgriffe

  const pruefend = !bindung || (bindung.status === "success" && bindung.type === "loading")
  const nichtVerbunden = bindung?.status === "success" && bindung.type === "not_bound"
  const hinweis =
    typeof mitglieder === "string" ? "Notion gibt die Mitgliederliste nicht frei. Zu sehen ist nur, wer in der Datenbank steht."
    : zeilen.fehler && verbunden ? `Die Datenbank lässt sich gerade nicht lesen: ${zeilen.fehler}`
    : zeilen.mehr ? "Es werden nur die ersten 999 Zeilen gelesen."
    : null

  return {
    laedt: ich === undefined || mitglieder === null || pruefend || (verbunden && zeilen.laedt && !zeilen.liste.length),
    personen,
    ich: ich ?? null,
    datenbank: verbunden ? "da" : nichtVerbunden ? "nicht_verbunden" : "kein_zugriff",
    spalten,
    hinweis,
    darfAendern,
    speichere,
  }
}
