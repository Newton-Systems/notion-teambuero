import { openPage } from "@notionhq/custom-blocks/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { kannZeichnen, portraet } from "./atelier"
import { alsText } from "./avatar"
import { Baukasten } from "./Baukasten"
import { Buehne } from "./buehne"
import { CONFIG } from "./config"
import { imRollstuhl } from "./figur"
import { Karte } from "./Karte"
import { Liste } from "./Liste"
import { abteilungenAus } from "./team"
import { quelle, type Team } from "./useTeam"
import { useBreite, useRuhig } from "./umgebung"
import { Zeichen } from "./Zeichen"

/** Ab dieser Breite liegt die Tafel rechts neben dem Büro, darunter schiebt sie sich von unten herein. */
const SCHMAL = 720
const TAFEL = 320

export function Buero({ team }: { team: Team }) {
  const { personen, ich, spalten } = team
  const raum = useRef<HTMLElement>(null)
  const leinwand = useRef<HTMLCanvasElement>(null)
  const ebene = useRef<HTMLDivElement>(null)
  const tafel = useRef<HTMLDivElement>(null)
  const buehne = useRef<Buehne | null>(null)
  const [offen, setOffen] = useState<string | null>(null)
  const [liste, setListe] = useState(false)
  const [baut, setBaut] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [herz, setHerz] = useState<{ x: number; y: number; nr: number } | null>(null)
  const [format, setFormat] = useState(0)
  const [geschichte, setGeschichte] = useState<string | null>(null)
  const [meldung, setMeldung] = useState<string | null>(null)
  const [kann] = useState(kannZeichnen)
  const breite = useBreite(raum)
  const ruhig = useRuhig()
  const schmal = breite > 0 && breite < SCHMAL

  const person = personen.find((p) => p.id === offen) ?? null
  const bauende = personen.find((p) => p.id === baut) ?? null
  const selbst = personen.find((p) => p.id === ich) ?? null
  const tafelOffen = liste || !!person

  const abteilungen = useMemo(() => abteilungenAus(personen, spalten.abteilung ?? []), [personen, spalten.abteilung])
  // Nur wenn sich daran etwas ändert, wird das Büro neu eingerichtet. Neue Avatare tauschen nur die Figur.
  const plan = JSON.stringify([format, abteilungen, personen.filter((p) => imRollstuhl(p.avatar)).map((p) => p.id), personen.map((p) => p.name)])
  const gezeigt = useRef(new Map<string, string>())
  const personenRef = useRef(personen)
  personenRef.current = personen

  const oeffne = useCallback((id: string | null) => {
    setListe(false)
    setOffen(id)
  }, [])

  useEffect(() => {
    if (!kann || !leinwand.current || !ebene.current) return
    const b = new Buehne(
      leinwand.current,
      ebene.current,
      {
        tippe: oeffne,
        zeige: (id) => b.zeigeAuf(id),
        katze: () => setHerz({ ...b.katzenplatz(), nr: Date.now() }),
        zoom: setZoom,
        geschichte: setGeschichte,
      },
      { katze: CONFIG.katze, tageslicht: CONFIG.tageslicht, geschichten: CONFIG.geschichten, gespraeche: CONFIG.gespraeche },
    )
    buehne.current = b
    const mass = () => {
      const r = leinwand.current!.getBoundingClientRect()
      if (r.width && r.height && b.setzeGroesse(r.width, r.height)) setFormat((n) => n + 1)
    }
    mass()
    const seher = new ResizeObserver(mass)
    seher.observe(leinwand.current)
    return () => {
      seher.disconnect()
      b.weg()
      buehne.current = null
    }
  }, [kann, oeffne])

  useEffect(() => {
    const leute = personenRef.current
    gezeigt.current = new Map(leute.map((p) => [p.id, alsText(p.avatar)]))
    buehne.current?.richteEin(JSON.parse(plan)[1], leute.map(({ id, name, avatar }) => ({ id, name, avatar })))
  }, [plan, kann])

  useEffect(() => {
    for (const p of personen) {
      const neu = alsText(p.avatar)
      if (gezeigt.current.get(p.id) === neu) continue
      gezeigt.current.set(p.id, neu)
      buehne.current?.setzeAvatar(p.id, p.avatar)
    }
  }, [personen])

  useEffect(() => buehne.current?.setzeRuhig(ruhig), [ruhig, kann])
  useEffect(() => {
    const messe = () => {
      const unten = schmal && tafelOffen ? Math.min(tafel.current?.offsetHeight ?? 0, (raum.current?.clientHeight ?? 0) * 0.62) : schmal ? 104 : 0
      buehne.current?.setzeRand({ rechts: !schmal && tafelOffen ? TAFEL : 0, unten, oben: schmal ? 60 : 16 })
    }
    messe()
    if (!tafel.current) return
    const seher = new ResizeObserver(messe)
    seher.observe(tafel.current)
    return () => seher.disconnect()
  }, [schmal, tafelOffen, liste, offen])
  useEffect(() => buehne.current?.waehle(offen), [offen, plan])

  // Wer verschwindet, während die Karte offen ist, nimmt die Karte mit.
  useEffect(() => {
    if (offen && !person) setOffen(null)
  }, [offen, person])

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || baut) return
      setListe(false)
      setOffen(null)
    }
    document.addEventListener("keydown", taste)
    return () => document.removeEventListener("keydown", taste)
  }, [baut])

  useEffect(() => {
    if (!herz) return
    const uhr = setTimeout(() => setHerz(null), 1700)
    return () => clearTimeout(uhr)
  }, [herz])

  const tastatur = (e: React.KeyboardEvent) => {
    const b = buehne.current
    const weg = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key]
    if (weg) b?.schwenke(weg[0]!, weg[1]!)
    else if (e.key === "+" || e.key === "=") b?.zoome(1.25)
    else if (e.key === "-") b?.zoome(0.8)
    else if (e.key === "0") b?.uebersicht()
    else return
    e.preventDefault()
  }

  const speichern =
    team.datenbank === "nicht_verbunden" ? "Damit ihr Avatare speichern könnt, verbinde in den Block-Einstellungen unter „Data access“ eure Team-Datenbank."
    : team.datenbank === "kein_zugriff" ? "Du hast keinen Zugriff auf die Team-Datenbank. Avatare und Abteilungen fehlen deshalb."
    : !spalten.avatar ? "Ordne in den Block-Einstellungen unter „Data access“ die Textspalte „Avatar“ zu, dann könnt ihr Avatare speichern."
    : null
  const hinweis = meldung ?? team.hinweis ?? speichern
  const [hinweisWeg, setHinweisWeg] = useState<string | null>(null)

  const listenteil = <Liste abteilungen={abteilungen} personen={personen} ich={ich} oeffne={oeffne} zu={kann ? () => setListe(false) : null} />
  const karte = person && (
    <Karte
      key={person.id}
      person={person}
      ichSelbst={person.id === ich}
      darf={team.darfAendern(person)}
      spalten={spalten}
      gestalte={() => setBaut(person.id)}
      speichere={(a) => team.speichere(person, a)}
      zeigeSeite={person.zeile ? async () => {
        const antwort = await openPage(quelle.page(person.zeile!), { mode: "side_peek" })
        if (antwort.status === "error") setMeldung("Die Seite lässt sich gerade nicht öffnen.")
      } : null}
      zu={() => setOffen(null)}
    />
  )

  return (
    <main ref={raum} className="raum" data-schmal={schmal || undefined} data-ohne={!kann || undefined}>
      {kann && (
        <>
          <canvas
            ref={leinwand}
            className="leinwand"
            tabIndex={0}
            role="img"
            aria-label={`3D-Büro mit ${personen.length} Personen. Pfeiltasten verschieben, Plus und Minus zoomen. Alle Namen stehen in der Personenliste.`}
            onKeyDown={tastatur}
            data-nah={zoom > 1.05 || undefined}
          />
          <div ref={ebene} className="ebene" aria-hidden="true" />
          {herz && <span key={herz.nr} className="herz" style={{ left: herz.x, top: herz.y }} aria-hidden="true">♥</span>}
        </>
      )}

      <header className="kopf glas">
        <h2>{CONFIG.titel}</h2>
        <span className="zahl">{personen.length === 1 ? "1 Person" : `${personen.length} Personen`}</span>
      </header>
      <div className="werkzeug">
        {kann && (
          <button className="rund glas" aria-label="Personen suchen" aria-expanded={liste} onClick={() => { setOffen(null); setListe(!liste) }}>
            <Zeichen art="suche" />
          </button>
        )}
        {selbst && (
          <button className="ich glas" onClick={() => (team.darfAendern(selbst) ? setBaut(selbst.id) : oeffne(selbst.id))}>
            {kann && <img src={portraet(selbst.avatar)} alt="" />}
            Mein Avatar
          </button>
        )}
      </div>

      {kann && (
        <nav className="unten">
          <div className="leiste">
            <div className="zoom glas">
              <button aria-label="Verkleinern" onClick={() => buehne.current?.zoome(0.75)}><Zeichen art="minus" /></button>
              <button aria-label="Vergrößern" onClick={() => buehne.current?.zoome(1.33)}><Zeichen art="plus" /></button>
              <button className="ueber" onClick={() => { setOffen(null); buehne.current?.uebersicht() }}><Zeichen art="ganz" /><span>Übersicht</span></button>
            </div>
            {CONFIG.geschichten && !ruhig && (
              <button className="rund glas feiern" aria-label="Feiern" title="Feiern" onClick={() => buehne.current?.feiere()}><Zeichen art="feiern" /></button>
            )}
            {geschichte && !ruhig && !tafelOffen && (
              <button className="geschichte glas" title="Hinfahren und zusehen" onClick={() => buehne.current?.zurGeschichte()}>
                <i aria-hidden="true" />
                <span>{geschichte}</span>
              </button>
            )}
          </div>
          {schmal && abteilungen.length > 1 && (
            <div className="spruenge">
              {abteilungen.map((a) => (
                <button key={a.name} className="glas" onClick={() => { setOffen(null); setListe(false); requestAnimationFrame(() => buehne.current?.zeigeBereich(a.name)) }}>{a.name}</button>
              ))}
            </div>
          )}
        </nav>
      )}

      {(tafelOffen || !kann) && (
        <div ref={tafel} className="tafel" key={liste || !kann ? "liste" : "karte"}>
          {person && !liste ? karte : listenteil}
        </div>
      )}

      {hinweis && hinweis !== hinweisWeg && !tafelOffen && !baut && (
        <div className="hinweis glas" role="status">
          <p>{hinweis}</p>
          <button aria-label="Hinweis schließen" onClick={() => { setHinweisWeg(hinweis); setMeldung(null) }}><Zeichen art="zu" /></button>
        </div>
      )}

      {bauende && kann && (
        <Baukasten
          key={bauende.id}
          person={bauende}
          ichSelbst={bauende.id === ich}
          ruhig={ruhig}
          speichere={(avatar) => team.speichere(bauende, { avatar })}
          fertig={(gespeichert) => {
            setBaut(null)
            // Zurück im Büro sieht man die eigene Figur gleich winken.
            if (gespeichert) oeffne(bauende.id)
          }}
        />
      )}
    </main>
  )
}
