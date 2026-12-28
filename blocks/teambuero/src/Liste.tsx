import { useEffect, useMemo, useRef, useState } from "react"
import { kannZeichnen, portraet } from "./atelier"
import type { Abteilung } from "./grundriss"
import type { Person } from "./team"
import { Zeichen } from "./Zeichen"

/** Alle Personen zum Suchen. Zugleich der Weg für Tastatur, Vorleseprogramme und Geräte ohne 3D. */
export function Liste({ abteilungen, personen, ich, oeffne, zu }: { abteilungen: Abteilung[]; personen: Person[]; ich: string | null; oeffne(id: string): void; zu: (() => void) | null }) {
  const [suche, setSuche] = useState("")
  const feld = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (zu && matchMedia("(pointer: fine)").matches) feld.current?.focus({ preventScroll: true })
  }, [zu === null])
  const wort = suche.trim().toLocaleLowerCase("de")
  const nachId = useMemo(() => new Map(personen.map((p) => [p.id, p])), [personen])
  const gruppen = abteilungen
    .map((a) => ({
      name: a.name,
      leute: a.leute.map((id) => nachId.get(id)!).filter((p) => p && [p.name, p.position, a.name].some((t) => t.toLocaleLowerCase("de").includes(wort))),
    }))
    .filter((g) => g.leute.length)
  const erste = gruppen[0]?.leute[0]

  return (
    <section className="liste" aria-label="Personen">
      <div className="suchzeile">
        <Zeichen art="suche" />
        <input ref={feld} type="search" value={suche} placeholder="Name, Position, Abteilung" aria-label="Personen suchen" onChange={(e) => setSuche(e.target.value)} onKeyDown={(e) => e.key === "Enter" && wort && erste && oeffne(erste.id)} />
        {zu && <button className="rund" aria-label="Liste schließen" onClick={zu}><Zeichen art="zu" /></button>}
      </div>
      <div className="rollen">
        {gruppen.map((g) => (
          <div key={g.name}>
            <h4>{g.name}<span>{g.leute.length}</span></h4>
            <ul>
              {g.leute.map((p) => (
                <li key={p.id}>
                  <button onClick={() => oeffne(p.id)}>
                    <Gesicht person={p} />
                    <span className="wer">
                      {p.name}{p.id === ich && <em> (du)</em>}
                      {p.position && <small>{p.position}</small>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!gruppen.length && <p className="leise nichts">Niemand gefunden für „{suche.trim()}“.</p>}
      </div>
    </section>
  )
}

/** Zeichnet das Porträt erst, wenn die Zeile zu sehen ist. Bei großen Teams öffnet sich die Liste so sofort. */
function Gesicht({ person }: { person: Person }) {
  const platz = useRef<HTMLSpanElement>(null)
  const [da, setDa] = useState(false)
  useEffect(() => {
    if (!platz.current || !kannZeichnen()) return
    const seher = new IntersectionObserver(([e]) => {
      if (!e!.isIntersecting) return
      seher.disconnect()
      requestAnimationFrame(() => setDa(true))
    })
    seher.observe(platz.current)
    return () => seher.disconnect()
  }, [])
  return <span ref={platz} className="gesicht">{da && <img src={portraet(person.avatar)} alt="" />}</span>
}
