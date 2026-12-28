import type { DataSourceQueryItem } from "@notionhq/custom-blocks/data-sources"
import { ausText, standard, type Avatar } from "./avatar"
import { CONFIG } from "./config"
import type { Abteilung } from "./grundriss"

/** Eine Zeile der Datenbank, schon in einfache Werte übersetzt. */
export interface Zeile {
  id: string
  name: string
  person: string | null
  abteilung: string | null
  position: string
  ueber: string
  avatar: string
  mitgliedschaft: string
}
export interface Mitglied {
  id: string
  name: string | null
  bild: string | null
}
export interface Person {
  /** Die ID des Mitglieds, bei Zeilen ohne Person die der Zeile. */
  id: string
  zeile: string | null
  mitglied: boolean
  name: string
  bild: string | null
  abteilung: string | null
  position: string
  ueber: string
  avatar: Avatar
  /** Selbst gestaltet, nicht die Ausgangsfigur. */
  eigen: boolean
}

function text(item: DataSourceQueryItem, key: string): string {
  const p = item.data.getPropertyByKey(key)
  if (!p || p.restricted) return ""
  if (p.type === "title") return p.title.map((t) => t.plainText).join("")
  if (p.type === "rich_text") return p.richText.map((t) => t.plainText).join("")
  if (p.type === "select") return p.select?.name ?? ""
  return ""
}

export function zeileAus(item: DataSourceQueryItem): Zeile {
  const p = item.data.getPropertyByKey("person")
  const erste = p?.type === "people" && !p.restricted ? p.people.find((x) => x.object === "user") : undefined
  return {
    id: item.page.target.pageId,
    name: text(item, "title").trim(),
    person: erste?.id ?? null,
    abteilung: text(item, "department") || null,
    position: text(item, "role").trim(),
    ueber: text(item, "about").trim(),
    avatar: text(item, "avatar"),
    mitgliedschaft: text(item, "membership"),
  }
}

/**
 * Führt Mitglieder und Zeilen zusammen. `mitglieder` ist null, wenn Notion die Liste nicht herausgibt. Dann
 * zählen allein die Zeilen.
 */
export function teamAus(mitglieder: Mitglied[] | null, zeilen: Zeile[]): Person[] {
  const klein = (s: string) => s.trim().toLocaleLowerCase("de")
  const verborgen = new Set(CONFIG.ausblenden.map(klein))
  const ohne = new Set(CONFIG.ohneMitgliedschaft.map(klein))
  const jePerson = new Map<string, Zeile>()
  // Gibt es zwei Zeilen zu einer Person, gewinnt die mit Avatar.
  for (const z of zeilen) if (z.person && (!jePerson.has(z.person) || (!jePerson.get(z.person)!.avatar && z.avatar))) jePerson.set(z.person, z)
  // Ohne verknüpfte Person zählt der Name, sonst stünde dieselbe Person zweimal im Büro. Nur wenn er eindeutig ist.
  const jeName = <T,>(liste: T[], name: (x: T) => string | null) => {
    const m = new Map<string, T | null>()
    for (const x of liste) {
      const n = klein(name(x) ?? "")
      if (n) m.set(n, m.has(n) ? null : x)
    }
    return m
  }
  const mitgliederNamen = jeName(mitglieder ?? [], (m) => m.name)
  const zeilenNamen = jeName(zeilen.filter((z) => !z.person), (z) => z.name)
  const ueberNamen = new Set<string>()
  for (const [n, z] of zeilenNamen) {
    const m = mitgliederNamen.get(n)
    if (!z || !m || jePerson.has(m.id)) continue
    jePerson.set(m.id, z)
    ueberNamen.add(z.id)
  }
  const bekannt = new Map((mitglieder ?? []).map((m) => [m.id, m]))

  const personen: Person[] = []
  const dazu = (id: string, m: Mitglied | undefined, z: Zeile | undefined) => {
    const name = z?.name || m?.name?.trim() || "Ohne Namen"
    if (verborgen.has(klein(name)) || (m?.name && verborgen.has(klein(m.name)))) return
    if (z && ohne.has(klein(z.mitgliedschaft))) return
    const ersatz = standard(name, id)
    const eigener = z?.avatar ? ausText(z.avatar, ersatz) : null
    personen.push({
      id, zeile: z?.id ?? null, mitglied: !!(m || z?.person), name, bild: m?.bild ?? null,
      abteilung: z?.abteilung ?? null, position: z?.position ?? "", ueber: z?.ueber ?? "",
      avatar: eigener ?? ersatz, eigen: !!eigener,
    })
  }
  if (CONFIG.mitglieder === "alle") for (const m of mitglieder ?? []) dazu(m.id, m, jePerson.get(m.id))
  for (const z of zeilen) {
    if (ueberNamen.has(z.id)) {
      const m = mitgliederNamen.get(klein(z.name))!
      if (CONFIG.mitglieder !== "alle") dazu(m.id, m, z)
    } else if (z.person) {
      if (jePerson.get(z.person) !== z) continue
      // Wer den Workspace verlassen hat, verlässt auch das Büro.
      if (mitglieder ? CONFIG.mitglieder === "alle" || !bekannt.has(z.person) : false) continue
      dazu(z.person, bekannt.get(z.person), z)
    } else if (z.name) dazu(z.id, undefined, z)
  }
  return personen.sort((a, b) => a.name.localeCompare(b.name, "de"))
}

/** Abteilungen in der Reihenfolge der Auswahl-Spalte, Personen ohne Abteilung zuletzt. */
export function abteilungenAus(personen: Person[], reihenfolge: string[]): Abteilung[] {
  const gruppen = new Map<string, string[]>(reihenfolge.map((n) => [n, []]))
  const ohne: string[] = []
  for (const p of personen) {
    if (!p.abteilung) ohne.push(p.id)
    else if (gruppen.has(p.abteilung)) gruppen.get(p.abteilung)!.push(p.id)
    else gruppen.set(p.abteilung, [p.id])
  }
  const liste = [...gruppen].filter(([, leute]) => leute.length).map(([name, leute]) => ({ name, leute }))
  if (ohne.length) {
    const gleich = liste.find((a) => a.name === CONFIG.ohneAbteilung)
    if (gleich) gleich.leute.push(...ohne)
    else liste.push({ name: CONFIG.ohneAbteilung, leute: ohne })
  }
  return liste
}
