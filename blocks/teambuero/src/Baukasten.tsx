import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { neuesModell, portraet, zeichneModell, type Ausschnitt } from "./atelier"
import { alsText, farbenVon, FORMEN, gleich, wuerfle, type Avatar, type Farbfeld, type Formfeld } from "./avatar"
import type { Figurteile } from "./figur"
import type { Person } from "./team"
import type { Ergebnis } from "./useTeam"
import { Zeichen } from "./Zeichen"

type Abschnitt = { titel: string; form?: Formfeld; farbe?: Farbfeld; bild?: Ausschnitt; wenn?: (a: Avatar) => boolean }
const HAAR_SICHTBAR = (a: Avatar) => a.kopfbedeckung !== "hijab" && a.kopfbedeckung !== "turban"

const REITER: { name: string; blick: Ausschnitt; teile: Abschnitt[] }[] = [
  {
    name: "Gesicht",
    blick: "kopf",
    teile: [
      { titel: "Hautton", farbe: "haut" },
      { titel: "Kopfform", form: "kopf", bild: "kopf" },
      { titel: "Augen", form: "augen", bild: "kopf" },
      { titel: "Augenfarbe", farbe: "augenfarbe", wenn: (a) => a.augen !== "froh" },
      { titel: "Brauen", form: "brauen", bild: "kopf" },
      { titel: "Nase", form: "nase", bild: "kopf" },
      { titel: "Mund", form: "mund", bild: "kopf" },
      { titel: "Haut", form: "haut_extra", bild: "kopf" },
    ],
  },
  {
    name: "Haare",
    blick: "kopf",
    teile: [
      { titel: "Haarfarbe", farbe: "haarfarbe" },
      { titel: "Frisur", form: "frisur", bild: "kopf", wenn: HAAR_SICHTBAR },
      { titel: "Bart", form: "bart", bild: "kopf" },
    ],
  },
  {
    name: "Kleidung",
    blick: "ganz",
    teile: [
      { titel: "Oberteil", form: "oberteil", bild: "oberkoerper" },
      { titel: "Farbe", farbe: "oberteilfarbe" },
      { titel: "Hose", form: "hose", bild: "ganz", wenn: (a) => a.oberteil !== "latz" && a.oberteil !== "kleid" },
      { titel: "Hosenfarbe", farbe: "hosenfarbe", wenn: (a) => a.oberteil !== "latz" && a.oberteil !== "kleid" },
      { titel: "Schuhe", farbe: "schuhfarbe" },
    ],
  },
  {
    name: "Extras",
    blick: "kopf",
    teile: [
      { titel: "Brille", form: "brille", bild: "kopf" },
      { titel: "Kopfbedeckung", form: "kopfbedeckung", bild: "kopf" },
      { titel: "Farbe", farbe: "kopffarbe", wenn: (a) => !["keine", "krone"].includes(a.kopfbedeckung) },
      { titel: "Um den Hals", form: "extra", bild: "oberkoerper" },
      { titel: "Akzentfarbe", farbe: "extrafarbe" },
    ],
  },
  {
    name: "Körper",
    blick: "ganz",
    teile: [
      { titel: "Statur", form: "statur", bild: "ganz" },
      { titel: "Größe", form: "groesse", bild: "ganz" },
      { titel: "Hilfsmittel", form: "hilfe", bild: "ganz" },
    ],
  },
]

const FARBNAMEN = {
  haut: ["Sehr hell", "Hell", "Beige", "Hellbraun", "Mittelbraun", "Braun", "Dunkelbraun", "Sehr dunkel"],
  haarfarbe: ["Schwarz", "Dunkelbraun", "Braun", "Hellbraun", "Dunkelblond", "Blond", "Rot", "Grau", "Weiß", "Blau", "Rosa", "Grün"],
  augenfarbe: ["Dunkelbraun", "Braun", "Grün", "Blau", "Grau"],
  stoff: ["Orange", "Rot", "Gelb", "Grün", "Petrol", "Blau", "Dunkelblau", "Violett", "Rosa", "Creme", "Grau", "Schwarz"],
}
const farbname = (feld: Farbfeld, i: number) => (FARBNAMEN[feld as "haut"] ?? FARBNAMEN.stoff)[i] ?? `Farbe ${i + 1}`

interface Props {
  person: Person
  ichSelbst: boolean
  ruhig: boolean
  speichere(a: Avatar): Promise<Ergebnis>
  fertig(gespeichert: boolean): void
}

export function Baukasten({ person, ichSelbst, ruhig, speichere, fertig }: Props) {
  const [start] = useState(person.avatar)
  const [avatar, setAvatar] = useState(person.avatar)
  const [verlauf, setVerlauf] = useState<Avatar[]>([])
  const [reiter, setReiter] = useState(0)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const [fragt, setFragt] = useState(false)
  const dialog = useRef<HTMLDivElement>(null)
  const auswahl = useRef<HTMLDivElement>(null)
  const geaendert = !gleich(start, avatar)

  const setze = useCallback((neu: Avatar) => {
    setAvatar((alt) => {
      if (gleich(alt, neu)) return alt
      setVerlauf((v) => [...v.slice(-49), alt])
      return neu
    })
    setFragt(false)
  }, [])
  const zurueck = () => {
    const letzter = verlauf.at(-1)
    if (!letzter) return
    setVerlauf(verlauf.slice(0, -1))
    setAvatar(letzter)
  }
  const schliesse = () => {
    if (laeuft) return
    if (geaendert && !fragt) setFragt(true)
    else fertig(false)
  }
  const sichere = async () => {
    if (laeuft) return
    setLaeuft(true)
    setFehler(null)
    const antwort = await speichere(avatar)
    setLaeuft(false)
    if (antwort.ok) fertig(true)
    else setFehler(antwort.fehler)
  }

  // Der Fokus bleibt im Dialog und kehrt danach zurück.
  const vorher = useRef(document.activeElement as HTMLElement | null)
  useEffect(() => {
    dialog.current?.focus({ preventScroll: true })
    const alt = vorher.current
    return () => alt?.focus({ preventScroll: true })
  }, [])
  const schliesseRef = useRef(schliesse)
  schliesseRef.current = schliesse
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") return schliesseRef.current()
      if (e.key !== "Tab" || !dialog.current) return
      const ziele = [...dialog.current.querySelectorAll<HTMLElement>("button:not(:disabled)")].filter((x) => x.offsetParent)
      const [erstes, letztes] = [ziele[0], ziele.at(-1)]
      const jetzt = document.activeElement
      if (e.shiftKey ? jetzt === erstes || jetzt === dialog.current : jetzt === letztes) {
        e.preventDefault()
        ;(e.shiftKey ? letztes : erstes)?.focus()
      }
    }
    document.addEventListener("keydown", taste)
    return () => document.removeEventListener("keydown", taste)
  }, [])

  const wahl = REITER[reiter]!
  return (
    <div className="baukasten" role="dialog" aria-modal="true" aria-label={ichSelbst ? "Mein Avatar" : `Avatar von ${person.name}`} ref={dialog} tabIndex={-1}>
      <div className="modell">
        <div className="modellkopf">
          <h3>{ichSelbst ? "Mein Avatar" : person.name}</h3>
          <button className="rund" aria-label="Schließen" onClick={schliesse}><Zeichen art="zu" /></button>
        </div>
        <Modell avatar={avatar} blick={wahl.blick} ruhig={ruhig} />
        <div className="modelltaten">
          <button className="neben" onClick={() => setze(wuerfle())}><Zeichen art="wuerfel" />Würfeln</button>
          <button className="neben" disabled={!verlauf.length} onClick={zurueck}><Zeichen art="zurueck" />Zurück</button>
        </div>
      </div>

      <div className="wahl">
        <div className="reiter" role="tablist" aria-label="Bereiche" onKeyDown={(e) => {
          const schritt = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0
          if (!schritt) return
          const neu = (reiter + schritt + REITER.length) % REITER.length
          setReiter(neu)
          ;(e.currentTarget.children[neu] as HTMLElement).focus()
        }}>
          {REITER.map((r, i) => (
            <button key={r.name} role="tab" aria-selected={i === reiter} tabIndex={i === reiter ? 0 : -1} onClick={() => { setReiter(i); auswahl.current?.scrollTo(0, 0) }}>{r.name}</button>
          ))}
        </div>
        <div className="auswahl" role="tabpanel" aria-label={wahl.name} ref={auswahl}>
          {wahl.teile.filter((t) => t.wenn?.(avatar) ?? true).map((t) => (
            <div key={t.titel + (t.form ?? t.farbe)} role="group" aria-label={t.titel}>
              <h4>{t.titel}</h4>
              {t.farbe && (
                <div className="farben">
                  {farbenVon(t.farbe).map((f, i) => (
                    <button key={f} style={{ "--f": f } as React.CSSProperties} aria-label={farbname(t.farbe!, i)} title={farbname(t.farbe!, i)} aria-pressed={avatar[t.farbe!] === f} onClick={() => setze({ ...avatar, [t.farbe!]: f })} />
                  ))}
                </div>
              )}
              {t.form && (
                <div className="kacheln">
                  {FORMEN[t.form].map(([wert, name]) => (
                    <Kachel key={wert} name={name} avatar={avatar} feld={t.form!} wert={wert} bild={t.bild!} setze={setze} />
                  ))}
                </div>
              )}
            </div>
          ))}
          {wahl.name === "Haare" && !HAAR_SICHTBAR(avatar) && <p className="leise">Die Frisur liegt unter der Kopfbedeckung. Unter „Extras“ kannst du sie abnehmen.</p>}
        </div>
        <div className="abschluss">
          {fehler && <p role="alert" className="fehler">Nicht gespeichert: {fehler}</p>}
          {fragt ? (
            <>
              <p>Änderungen verwerfen?</p>
              <button className="neben" onClick={() => fertig(false)}>Verwerfen</button>
              <button className="haupt" onClick={() => setFragt(false)}>Weiter gestalten</button>
            </>
          ) : (
            <button className="haupt" disabled={laeuft || (!geaendert && person.eigen)} onClick={() => void sichere()}>
              {laeuft ? "Speichert …" : <><Zeichen art="haken" />Speichern</>}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/** Eine Auswahl mit Bild: der aktuelle Avatar, nur mit diesem einen Unterschied. */
function Kachel({ name, avatar, feld, wert, bild, setze }: { name: string; avatar: Avatar; feld: Formfeld; wert: string; bild: Ausschnitt; setze(a: Avatar): void }) {
  const neu = useMemo(() => {
    const a = { ...avatar, [feld]: wert } as Avatar
    // Was die Sicht auf das Gewählte versperrt, wird fürs Bild abgenommen.
    const blick = { ...a }
    if (["frisur", "augen", "brauen", "kopf"].includes(feld) && a.kopfbedeckung !== "hijab" && a.kopfbedeckung !== "turban") blick.kopfbedeckung = "keine"
    if (["augen", "brauen"].includes(feld)) blick.brille = "keine"
    if (["mund", "kopf"].includes(feld)) blick.bart = "kein"
    return { a, blick, schluessel: alsText(blick) }
  }, [avatar, feld, wert])
  const [adresse, setAdresse] = useState<string | null>(null)
  useEffect(() => {
    // Nacheinander zeichnen, damit Tippen und Wechseln flüssig bleiben.
    return spaeter(() => setAdresse(portraet(neu.blick, bild, 132, feld === "frisur" ? 0.85 : undefined)))
  }, [neu.schluessel, bild])
  return (
    <button className="kachel" aria-pressed={avatar[feld] === wert} onClick={() => setze(neu.a)}>
      <span>{adresse && <img src={adresse} alt="" />}</span>
      {name}
    </button>
  )
}

const zuZeichnen: (() => void)[] = []
let bild = 0
function spaeter(tun: () => void): () => void {
  zuZeichnen.push(tun)
  const los = () => {
    const bis = performance.now() + 9
    while (zuZeichnen.length && performance.now() < bis) zuZeichnen.shift()!()
    bild = zuZeichnen.length ? requestAnimationFrame(los) : 0
  }
  bild ||= requestAnimationFrame(los)
  return () => {
    const i = zuZeichnen.indexOf(tun)
    if (i >= 0) zuZeichnen.splice(i, 1)
  }
}

const RAHMEN: Record<Ausschnitt, [number, number]> = { kopf: [1.22, 0.74], oberkoerper: [0.9, 0.8], ganz: [0.86, 1.06] }

/** Das große Modell. Ziehen dreht es, nach jeder Änderung federt es kurz. */
function Modell({ avatar, blick, ruhig }: { avatar: Avatar; blick: Ausschnitt; ruhig: boolean }) {
  const flaeche = useRef<HTMLCanvasElement>(null)
  const z = useRef({ teile: null as Figurteile | null, dreh: 0.35, tempo: 0, feder: 0, mitte: RAHMEN[blick][0], weite: RAHMEN[blick][1], blick, zieht: null as number | null, ruhig, wecke: () => {} })
  z.current.blick = blick
  z.current.ruhig = ruhig

  useEffect(() => {
    const s = z.current
    const neu = neuesModell(avatar)
    s.teile?.weg()
    s.feder = s.teile ? 1 : 0
    s.teile = neu
    s.wecke()
  }, [avatar])

  useEffect(() => {
    const s = z.current
    const c = flaeche.current!
    let lauf = 0
    let zuletzt = performance.now()
    const miss = () => {
      const d = Math.min(2, devicePixelRatio || 1)
      const r = c.getBoundingClientRect()
      c.width = Math.max(2, Math.round(r.width * d))
      c.height = Math.max(2, Math.round(r.height * d))
      s.wecke()
    }
    const zeichne = (jetzt: number) => {
      lauf = 0
      const dt = Math.min(0.05, (jetzt - zuletzt) / 1000)
      zuletzt = jetzt
      const [mitte, weite] = RAHMEN[s.blick]
      const weich = s.ruhig ? 1 : 1 - Math.exp(-dt * 8)
      s.mitte += (mitte - s.mitte) * weich
      s.weite += (weite - s.weite) * weich
      if (s.zieht === null) {
        s.dreh += s.tempo * dt
        s.tempo *= Math.exp(-dt * 4)
      }
      const t = s.teile
      if (t) {
        const zeit = s.ruhig ? 0 : jetzt / 1000
        s.feder = Math.max(0, s.feder - dt * 2.6)
        const f = s.ruhig ? 0 : Math.sin(s.feder * Math.PI * 2.5) * s.feder * 0.06
        t.gruppe.scale.set(1 - f, 1 + f, 1 - f)
        t.gruppe.rotation.y = s.dreh + Math.sin(zeit * 0.7) * 0.05
        t.kopf.rotation.y = Math.sin(zeit * 0.9) * 0.07
        t.kopf.rotation.z = Math.sin(zeit * 0.6) * 0.03
        t.armL.rotation.x = Math.sin(zeit * 1.2) * 0.05
        t.armR.rotation.x = -t.armL.rotation.x
        const zu = zeit % 3.7 < 0.12 && !s.ruhig
        for (const l of t.lider) l.visible = zu
        const v = c.width / c.height
        // In schmalen Flächen zählt die Breite, sonst ragten Hut und Rollstuhl über den Rand.
        zeichneModell(c, t.gruppe, s.mitte, Math.max(s.weite, (s.blick === "kopf" ? 0.62 : 0.52) / v))
      }
      const steht = Math.abs(s.mitte - mitte) < 0.001 && Math.abs(s.tempo) < 0.01 && s.zieht === null
      if (!s.ruhig || !steht) lauf = requestAnimationFrame(zeichne)
    }
    s.wecke = () => {
      if (lauf) return
      zuletzt = performance.now()
      lauf = requestAnimationFrame(zeichne)
    }
    miss()
    const seher = new ResizeObserver(miss)
    seher.observe(c)
    return () => {
      cancelAnimationFrame(lauf)
      s.wecke = () => {}
      seher.disconnect()
      s.teile?.weg()
      s.teile = null
    }
  }, [])
  useEffect(() => z.current.wecke(), [blick])

  return (
    <canvas
      ref={flaeche}
      className="modellflaeche"
      role="img"
      aria-label="Vorschau des Avatars. Ziehen dreht die Figur."
      onPointerDown={(e) => { z.current.zieht = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerMove={(e) => {
        const s = z.current
        if (s.zieht === null) return
        const d = (e.clientX - s.zieht) * 0.013
        s.dreh += d
        s.tempo = d * 40
        s.zieht = e.clientX
        s.wecke()
      }}
      onPointerUp={() => (z.current.zieht = null)}
      onPointerCancel={() => (z.current.zieht = null)}
    />
  )
}
