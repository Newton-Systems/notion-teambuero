import { useEffect, useRef, useState } from "react"
import { kannZeichnen, portraet } from "./atelier"
import type { Person } from "./team"
import type { Angaben, Ergebnis, Spalten } from "./useTeam"
import { Zeichen } from "./Zeichen"

interface Props {
  person: Person
  ichSelbst: boolean
  darf: boolean
  spalten: Spalten
  gestalte(): void
  speichere(a: Angaben): Promise<Ergebnis>
  zeigeSeite: (() => void) | null
  zu(): void
}

export function Karte({ person, ichSelbst, darf, spalten, gestalte, speichere, zeigeSeite, zu }: Props) {
  const [aendert, setAendert] = useState(false)
  const titel = useRef<HTMLHeadingElement>(null)
  // Bei Touch nicht nötig, mit der Tastatur geht es so gleich in der Karte weiter.
  useEffect(() => titel.current?.focus({ preventScroll: true }), [])
  const zeile = [person.position, person.abteilung].filter(Boolean).join(" · ")
  const felder = spalten.position || spalten.abteilung || spalten.ueber

  return (
    <section className="karte" aria-label={person.name}>
      <button className="rund schliessen" aria-label="Schließen" onClick={zu}><Zeichen art="zu" /></button>
      <div className="kartenkopf">
        {kannZeichnen() && <img className="portraet" src={portraet(person.avatar, "kopf", 288)} alt="" />}
        <div>
          <h3 ref={titel} tabIndex={-1}>{person.name}</h3>
          {zeile && <p className="leise">{zeile}</p>}
          {ichSelbst && <p className="du">Das bist du</p>}
        </div>
      </div>
      {!aendert && person.ueber && <p className="ueber-mich">{person.ueber}</p>}
      {ichSelbst && !person.eigen && !aendert && darf && <p className="leise">Du trägst noch den Standard-Avatar. Im Baukasten machst du ihn zu deinem.</p>}
      {aendert ? (
        <Felder person={person} spalten={spalten} speichere={speichere} fertig={() => setAendert(false)} />
      ) : (
        <div className="taten">
          {darf && <button className="haupt" onClick={gestalte}><Zeichen art="stift" />Avatar gestalten</button>}
          {darf && felder && <button className="neben" onClick={() => setAendert(true)}>Angaben ändern</button>}
          {zeigeSeite && <button className="neben" onClick={zeigeSeite}><Zeichen art="seite" />In Notion öffnen</button>}
        </div>
      )}
    </section>
  )
}

function Felder({ person, spalten, speichere, fertig }: Pick<Props, "person" | "spalten" | "speichere"> & { fertig(): void }) {
  const [position, setPosition] = useState(person.position)
  const [abteilung, setAbteilung] = useState(person.abteilung ?? "")
  const [ueber, setUeber] = useState(person.ueber)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)

  const sichere = async () => {
    if (laeuft) return
    // Nur schreiben, was sich geändert hat. So überschreibt niemand, was jemand anderes gerade in Notion einträgt.
    const a: Angaben = {}
    if (position.trim() !== person.position) a.position = position.trim()
    if (ueber.trim() !== person.ueber) a.ueber = ueber.trim()
    if (abteilung !== (person.abteilung ?? "")) a.abteilung = abteilung || null
    if (!Object.keys(a).length) return fertig()
    setLaeuft(true)
    setFehler(null)
    const antwort = await speichere(a)
    setLaeuft(false)
    if (antwort.ok) fertig()
    else setFehler(antwort.fehler)
  }

  return (
    <div className="felder" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); fertig() } }}>
      {spalten.position && (
        <label>Position
          <input value={position} maxLength={80} placeholder="Was machst du im Team?" onChange={(e) => setPosition(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void sichere()} />
        </label>
      )}
      {spalten.abteilung && (
        <label>Abteilung
          <select value={abteilung} onChange={(e) => setAbteilung(e.target.value)}>
            <option value="">Keine</option>
            {spalten.abteilung.map((a) => <option key={a}>{a}</option>)}
          </select>
        </label>
      )}
      {spalten.ueber && (
        <label>Über mich
          <textarea value={ueber} rows={3} maxLength={600} onChange={(e) => setUeber(e.target.value)} />
        </label>
      )}
      {fehler && <p role="alert" className="fehler">Nicht gespeichert: {fehler}</p>}
      <div className="taten">
        <button className="haupt" disabled={laeuft} onClick={() => void sichere()}>{laeuft ? "Speichert …" : "Speichern"}</button>
        <button className="neben" onClick={fertig}>Abbrechen</button>
      </div>
    </div>
  )
}
