import { useCallback, useEffect, useRef, useState } from "react"
import { neuesModell, portraet, sicht, zeichneModell, type Ausschnitt } from "./atelier"
import { alsText, farbenVon, FORMEN, gleich, REGLER, REGLERFELDER, ruhe, VORLAGEN, wuerfle, type Avatar, type Farbfeld, type Formfeld, type Regler } from "./avatar"
import type { Figurteile } from "./figur"
import type { Person } from "./team"
import type { Ergebnis } from "./useTeam"
import { Zeichen, type Zeichenart } from "./Zeichen"

type Abschnitt = {
  titel: string
  form?: Formfeld
  farbe?: Farbfeld
  regler?: Regler[]
  /** Ausschnitt für die Vorschaubilder und für das große Modell, sobald hier etwas geändert wird. */
  bild?: Ausschnitt
  wenn?: (a: Avatar) => boolean
}
const HAAR_SICHTBAR = (a: Avatar) => a.kopfbedeckung !== "hijab" && a.kopfbedeckung !== "turban"
const MIT_HOSE = (a: Avatar) => a.oberteil !== "latz" && a.oberteil !== "kleid"
const ZEIGT_ZAEHNE = (a: Avatar) => ["strahlen", "grinsen", "lachen", "staunen"].includes(a.mund)

const REITER: { name: string; zeichen: Zeichenart; blick: Ausschnitt; teile: Abschnitt[] }[] = [
  { name: "Vorlagen", zeichen: "vorlagen", blick: "ganz", teile: [] },
  {
    name: "Gesicht", zeichen: "gesicht", blick: "gesicht",
    teile: [
      { titel: "Hautton", farbe: "haut" },
      { titel: "Gesichtsform", form: "kopf", bild: "gesicht" },
      { titel: "Feinheiten", regler: ["gesichtsbreite", "wangen", "kiefer", "kinn", "falten"], bild: "gesicht" },
      { titel: "Haut", form: "haut_extra", bild: "gesicht" },
      { titel: "Ohren", form: "ohren", regler: ["ohrgroesse"], bild: "ohr", wenn: (a) => a.kopfbedeckung !== "hijab" },
    ],
  },
  {
    name: "Augen", zeichen: "auge", blick: "augen",
    teile: [
      { titel: "Augenfarbe", farbe: "augenfarbe", bild: "augen" },
      { titel: "Augenform", form: "augen", regler: ["augengroesse", "augenabstand", "augenhoehe", "augenneigung"], bild: "augen" },
      { titel: "Brauen", form: "brauen", regler: ["brauenhoehe", "brauenstaerke"], bild: "augen" },
      { titel: "Wimpern", form: "wimpern", bild: "augen" },
      { titel: "Lidstrich und Lidschatten", form: "lider", bild: "augen" },
      { titel: "Farbe des Lidschattens", farbe: "lidfarbe", bild: "augen", wenn: (a) => a.lider === "schatten" || a.lider === "beides" },
    ],
  },
  {
    name: "Nase", zeichen: "nase", blick: "nase",
    teile: [{ titel: "Nasenform", form: "nase", regler: ["nasenbreite", "nasenlaenge", "nasenruecken"], bild: "nase" }],
  },
  {
    name: "Mund", zeichen: "mund", blick: "mund",
    teile: [
      { titel: "Ausdruck", form: "mund", bild: "mund" },
      { titel: "Lippen", form: "lippen", regler: ["lippenfuelle", "mundbreite", "mundhoehe"], bild: "mund" },
      { titel: "Zähne", form: "zaehne", bild: "mund", wenn: ZEIGT_ZAEHNE },
      { titel: "Lippenstift", form: "lippenstift", bild: "mund" },
      { titel: "Farbe des Lippenstifts", farbe: "lippenfarbe", bild: "mund", wenn: (a) => a.lippenstift !== "keiner" },
    ],
  },
  {
    name: "Haare", zeichen: "haare", blick: "haare",
    teile: [
      { titel: "Haarfarbe", farbe: "haarfarbe" },
      { titel: "Frisur", form: "frisur", regler: ["haarfuelle"], bild: "haare", wenn: HAAR_SICHTBAR },
      { titel: "Strähnen", form: "straehnen", bild: "haare", wenn: (a) => HAAR_SICHTBAR(a) && a.frisur !== "glatze" },
    ],
  },
  {
    name: "Bart", zeichen: "bart", blick: "bart",
    teile: [
      { titel: "Bart", form: "bart", bild: "bart" },
      { titel: "Bartfarbe", farbe: "bartfarbe", bild: "bart", wenn: (a) => a.bart !== "kein" },
    ],
  },
  {
    name: "Kleidung", zeichen: "kleidung", blick: "ganz",
    teile: [
      { titel: "Oberteil", form: "oberteil", bild: "oberkoerper" },
      { titel: "Farbe", farbe: "oberteilfarbe", bild: "oberkoerper" },
      { titel: "Um den Hals", form: "extra", bild: "oberkoerper" },
      { titel: "Akzentfarbe", farbe: "extrafarbe" },
      { titel: "Hose oder Rock", form: "hose", bild: "beine", wenn: MIT_HOSE },
      { titel: "Farbe der Hose oder des Rocks", farbe: "hosenfarbe", bild: "beine", wenn: MIT_HOSE },
      { titel: "Schuhe", form: "schuhe", bild: "beine" },
      { titel: "Schuhfarbe", farbe: "schuhfarbe", bild: "beine" },
    ],
  },
  {
    name: "Extras", zeichen: "extras", blick: "kopf",
    teile: [
      { titel: "Brille", form: "brille", bild: "gesicht" },
      { titel: "Farbe der Brille", farbe: "brillenfarbe", bild: "gesicht", wenn: (a) => a.brille !== "keine" },
      { titel: "Kopfbedeckung", form: "kopfbedeckung", bild: "kopf" },
      { titel: "Farbe", farbe: "kopffarbe", bild: "kopf", wenn: (a) => a.kopfbedeckung !== "keine" },
      { titel: "Ohrringe", form: "schmuck", bild: "ohr", wenn: (a) => a.kopfbedeckung !== "hijab" },
      { titel: "Farbe der Ohrringe", farbe: "schmuckfarbe", bild: "ohr", wenn: (a) => a.schmuck !== "keiner" && a.kopfbedeckung !== "hijab" },
    ],
  },
  {
    name: "Körper", zeichen: "koerper", blick: "ganz",
    teile: [
      { titel: "Statur", form: "statur", bild: "ganz" },
      { titel: "Figur", form: "figur", bild: "ganz" },
      { titel: "Größe", form: "groesse", bild: "ganz" },
      { titel: "Hilfsmittel", form: "hilfe", bild: "ganz" },
    ],
  },
]

const HAARNAMEN = ["Schwarz", "Dunkelbraun", "Braun", "Hellbraun", "Dunkelblond", "Blond", "Kupfer", "Rotbraun", "Grau", "Weiß", "Blau", "Rosa", "Grün"]
const SCHMINKE = ["Rosenholz", "Altrosa", "Kirschrot", "Weinrot", "Pink", "Bronze", "Braun", "Mauve", "Rauchblau", "Schwarz"]
const FARBNAMEN: Partial<Record<Farbfeld, string[]>> & { stoff: string[] } = {
  haut: ["Porzellan", "Sehr hell", "Hell", "Beige", "Sand", "Hellbraun", "Karamell", "Mittelbraun", "Bronze", "Braun", "Dunkelbraun", "Sehr dunkel"],
  haarfarbe: HAARNAMEN,
  bartfarbe: HAARNAMEN,
  augenfarbe: ["Dunkelbraun", "Braun", "Bernstein", "Oliv", "Grün", "Türkis", "Blau", "Hellblau", "Grau"],
  lidfarbe: SCHMINKE,
  lippenfarbe: SCHMINKE,
  brillenfarbe: ["Schwarz", "Braun", "Horn", "Gold", "Silber", "Rot", "Dunkelblau", "Petrol", "Creme"],
  schmuckfarbe: ["Gold", "Silber", "Roségold", "Schwarz", "Petrol", "Rot"],
  stoff: ["Orange", "Rot", "Gelb", "Grün", "Petrol", "Blau", "Dunkelblau", "Violett", "Rosa", "Creme", "Grau", "Schwarz"],
}
const farbname = (feld: Farbfeld, i: number) => (FARBNAMEN[feld] ?? FARBNAMEN.stoff)[i] ?? `Farbe ${i + 1}`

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
  const [verlauf, setVerlauf] = useState<{ alt: Avatar[]; neu: Avatar[] }>({ alt: [], neu: [] })
  const [reiter, setReiter] = useState(person.eigen ? 1 : 0)
  const [blick, setBlick] = useState<Ausschnitt | null>(null)
  const [laeuft, setLaeuft] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const [fragt, setFragt] = useState(false)
  const dialog = useRef<HTMLDivElement>(null)
  const auswahl = useRef<HTMLDivElement>(null)
  const geaendert = !gleich(start, avatar)
  const jetzt = useRef(avatar)
  jetzt.current = avatar
  /** Ein Zug am Regler ist ein Schritt im Verlauf, nicht hundert. */
  const zug = useRef<{ feld: string; ende: number } | null>(null)

  const setze = useCallback((neu: Avatar, fluss?: string) => {
    const alt = jetzt.current
    setFragt(false)
    if (gleich(alt, neu)) return
    const zeit = performance.now()
    const weiter = !!fluss && zug.current?.feld === fluss && zeit < zug.current.ende
    zug.current = fluss ? { feld: fluss, ende: zeit + 900 } : null
    setVerlauf((v) => ({ alt: weiter ? v.alt : [...v.alt.slice(-99), alt], neu: [] }))
    jetzt.current = neu
    setAvatar(neu)
  }, [])
  const springe = (vor: boolean) => {
    const ziel = vor ? verlauf.neu.at(-1) : verlauf.alt.at(-1)
    if (!ziel) return
    zug.current = null
    setVerlauf(vor ? { alt: [...verlauf.alt, avatar], neu: verlauf.neu.slice(0, -1) } : { alt: verlauf.alt.slice(0, -1), neu: [...verlauf.neu, avatar] })
    setAvatar(ziel)
  }
  const springeRef = useRef(springe)
  springeRef.current = springe
  /** Vorschaubilder warten, bis die Hand vom Regler ist. */
  const ruhend = useRuhend(avatar)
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
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault()
        return springeRef.current(e.shiftKey)
      }
      if (e.key !== "Tab" || !dialog.current) return
      const ziele = [...dialog.current.querySelectorAll<HTMLElement>("button:not(:disabled), input")].filter((x) => x.offsetParent)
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
  const wechsle = (i: number) => {
    setReiter(i)
    setBlick(null)
    auswahl.current?.scrollTo(0, 0)
    dialog.current?.querySelectorAll(".reiter button")[i]?.scrollIntoView({ block: "nearest", inline: "center", behavior: ruhig ? "auto" : "smooth" })
  }
  return (
    <div className="baukasten" role="dialog" aria-modal="true" aria-label={ichSelbst ? "Mein Avatar" : `Avatar von ${person.name}`} ref={dialog} tabIndex={-1}>
      <div className="modell">
        <div className="modellkopf">
          <h3>{ichSelbst ? "Mein Avatar" : person.name}</h3>
          <button className="rund" aria-label="Schließen" onClick={schliesse}><Zeichen art="zu" /></button>
        </div>
        <Modell avatar={avatar} blick={blick ?? wahl.blick} ruhig={ruhig} />
        <div className="modelltaten">
          <button className="neben" onClick={() => { setze(wuerfle()); setBlick("ganz") }}><Zeichen art="wuerfel" /><span>Würfeln</span></button>
          <button className="rund" aria-label="Rückgängig" title="Rückgängig" disabled={!verlauf.alt.length} onClick={() => springe(false)}><Zeichen art="zurueck" /></button>
          <button className="rund" aria-label="Wiederholen" title="Wiederholen" disabled={!verlauf.neu.length} onClick={() => springe(true)}><Zeichen art="vor" /></button>
        </div>
      </div>

      <div className="wahl">
        <div className="reiter" role="tablist" aria-label="Bereiche" onKeyDown={(e) => {
          const schritt = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0
          if (!schritt) return
          const neu = (reiter + schritt + REITER.length) % REITER.length
          wechsle(neu)
          ;(e.currentTarget.children[neu] as HTMLElement).focus({ preventScroll: true })
        }}>
          {REITER.map((r, i) => (
            <button key={r.name} role="tab" aria-selected={i === reiter} tabIndex={i === reiter ? 0 : -1} onClick={() => wechsle(i)}><Zeichen art={r.zeichen} />{r.name}</button>
          ))}
        </div>
        <div className="auswahl" role="tabpanel" aria-label={wahl.name} ref={auswahl}>
          {wahl.name === "Vorlagen" && (
            <div role="group" aria-label="Vorlagen">
              <h4>Womit möchtest du anfangen?</h4>
              <div className="kacheln breit">
                {VORLAGEN.map(([name, vorlage]) => (
                  <Kachel key={name} name={name} avatar={vorlage} bild="kopf" gewaehlt={gleich(avatar, vorlage)} waehle={() => setze(vorlage)} />
                ))}
              </div>
              <p className="leise">Alles daran kannst du danach ändern. Dein bisheriger Avatar kommt mit „Rückgängig“ zurück.</p>
            </div>
          )}
          {wahl.teile.filter((t) => t.wenn?.(avatar) ?? true).map((t) => (
            <div key={t.titel} role="group" aria-label={t.titel}>
              <h4>
                {t.titel}
                {t.regler?.some((f) => avatar[f] !== ruhe(f)) && (
                  <button className="ruecksetzen" onClick={() => setze({ ...avatar, ...Object.fromEntries(t.regler!.map((f) => [f, ruhe(f)])) })}>Regler zurücksetzen</button>
                )}
              </h4>
              {t.farbe && <Farben feld={t.farbe} avatar={avatar} setze={(a, f) => { setze(a, f); if (t.bild) setBlick(t.bild) }} />}
              {t.form && (
                <div className="kacheln">
                  {FORMEN[t.form].map(([wert, name]) => (
                    <Kachel key={wert} name={name} avatar={mitWert(ruhend, t.form!, wert)} bild={t.bild!} gewaehlt={avatar[t.form!] === wert} waehle={() => { setze({ ...avatar, [t.form!]: wert }); setBlick(t.bild!) }} />
                  ))}
                </div>
              )}
              {t.regler?.map((f) => (
                <Schieber key={f} feld={f} wert={avatar[f]} setze={(w) => { setze({ ...avatar, [f]: w }, f); setBlick(t.bild!) }} />
              ))}
            </div>
          ))}
          {wahl.name === "Haare" && !HAAR_SICHTBAR(avatar) && <p className="leise">Die Frisur liegt unter der Kopfbedeckung. Unter „Extras“ kannst du sie abnehmen.</p>}
          {wahl.name === "Mund" && !ZEIGT_ZAEHNE(avatar) && <p className="leise">Bei geschlossenem Mund sind die Zähne verborgen. Mit „Strahlen“ oder „Lachen“ kannst du auch sie gestalten.</p>}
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

/** Der Avatar mit einem anderen Wert. Was die Sicht darauf versperrt, wird fürs Bild abgenommen. */
function mitWert(avatar: Avatar, feld: Formfeld, wert: string): Avatar {
  const a = { ...avatar, [feld]: wert } as Avatar
  if (["frisur", "straehnen", "augen", "brauen", "wimpern", "lider", "kopf", "ohren", "schmuck"].includes(feld) && HAAR_SICHTBAR(a)) a.kopfbedeckung = "keine"
  if (["augen", "brauen", "wimpern", "lider", "nase"].includes(feld)) a.brille = "keine"
  if (["mund", "kopf", "lippen", "zaehne", "lippenstift"].includes(feld)) a.bart = "kein"
  if ((feld === "ohren" || feld === "schmuck") && a.frisur !== "glatze") a.frisur = "dutt"
  return a
}

/** Folgt dem Wert erst, wenn er kurz stillsteht. */
function useRuhend<T>(wert: T): T {
  const [ruhend, setRuhend] = useState(wert)
  useEffect(() => {
    const t = setTimeout(() => setRuhend(wert), 260)
    return () => clearTimeout(t)
  }, [wert])
  return ruhend
}

/** Eine Auswahl mit Bild: der aktuelle Avatar, nur mit diesem einen Unterschied. */
function Kachel({ name, avatar, bild, gewaehlt, waehle }: { name: string; avatar: Avatar; bild: Ausschnitt; gewaehlt: boolean; waehle(): void }) {
  const schluessel = alsText(avatar)
  const [adresse, setAdresse] = useState<string | null>(null)
  // Nacheinander zeichnen, damit Tippen und Wechseln flüssig bleiben.
  useEffect(() => spaeter(() => setAdresse(portraet(avatar, bild, 168))), [schluessel, bild])
  return (
    <button className="kachel" aria-pressed={gewaehlt} onClick={waehle}>
      <span>{adresse && <img src={adresse} alt="" />}</span>
      {name}
    </button>
  )
}

function Farben({ feld, avatar, setze }: { feld: Farbfeld; avatar: Avatar; setze(a: Avatar, fluss?: string): void }) {
  const farben = farbenVon(feld)
  const wert = avatar[feld]
  const eigene = !farben.includes(wert)
  const nimm = (f: string, fluss?: string) => {
    // Der Bart wächst in der Haarfarbe mit, bis man ihn eigens färbt.
    const mit = feld === "haarfarbe" && avatar.bartfarbe === avatar.haarfarbe ? { bartfarbe: f } : {}
    setze({ ...avatar, [feld]: f, ...mit }, fluss)
  }
  return (
    <div className="farben">
      {farben.map((f, i) => (
        <button key={f} style={{ "--f": f } as React.CSSProperties} aria-label={farbname(feld, i)} title={farbname(feld, i)} aria-pressed={wert === f} onClick={() => nimm(f)} />
      ))}
      <label className="eigenfarbe" title="Eigene Farbe" data-an={eigene || undefined} style={eigene ? ({ "--f": wert } as React.CSSProperties) : undefined}>
        <input type="color" aria-label="Eigene Farbe" value={wert} onChange={(e) => nimm(e.target.value, feld)} />
        {!eigene && <Zeichen art="plus" />}
      </label>
    </div>
  )
}

function Schieber({ feld, wert, setze }: { feld: Regler; wert: number; setze(w: number): void }) {
  const [name, wenig, viel] = REGLER[feld]
  const mitte = ruhe(feld)
  const wort = wert === mitte ? (mitte ? "mittel" : wenig) : wert < mitte ? wenig : viel
  return (
    <label className="schieber">
      <span>{name}</span>
      <input
        type="range" min={0} max={100} value={wert} aria-valuetext={`${wert}, ${wort}`}
        style={{ "--w": `${wert}%`, "--m": `${mitte}%` } as React.CSSProperties}
        onChange={(e) => {
          const w = Number(e.target.value)
          // In der Mitte rastet der Regler leicht ein.
          setze(mitte && Math.abs(w - mitte) < 3 ? mitte : w)
        }}
        onKeyDown={(e) => {
          const schritt = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key]
          if (!schritt) return
          e.preventDefault()
          setze(klemme(wert + schritt))
        }}
      />
      <small aria-hidden="true"><i>{wenig}</i><i>{viel}</i></small>
    </label>
  )
}
const klemme = (w: number) => Math.min(100, Math.max(0, w))
/** Haben sich nur Regler bewegt, federt das Modell nicht. */
const nurRegler = (a: Avatar, b: Avatar) => {
  const glatt = (x: Avatar) => ({ ...x, ...Object.fromEntries(REGLERFELDER.map((f) => [f, 0])) }) as Avatar
  return gleich(glatt(a), glatt(b))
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

/** Das große Modell. Ziehen dreht es, zwei Finger oder die Knöpfe holen es näher. Nach jeder Änderung federt es kurz. */
function Modell({ avatar, blick, ruhig }: { avatar: Avatar; blick: Ausschnitt; ruhig: boolean }) {
  const flaeche = useRef<HTMLCanvasElement>(null)
  const [nah, setNah] = useState(1)
  const z = useRef<ReturnType<typeof anfang>>(null!)
  z.current ??= anfang(avatar, blick)
  z.current.blick = blick
  z.current.ruhig = ruhig
  z.current.avatar = avatar
  z.current.nah = nah

  useEffect(() => {
    const s = z.current
    const vorher = s.gebaut
    const tausche = (fein: 1 | 2) => {
      const neu = neuesModell(avatar, fein)
      s.teile?.weg()
      s.teile = neu
      s.gebaut = avatar
      s.wecke()
    }
    // Erst die mittlere Stufe, sofort. Steht die Hand still, folgt die feine.
    tausche(1)
    if (vorher && !nurRegler(vorher, avatar)) s.feder = 1
    const t = setTimeout(() => tausche(2), 130)
    return () => clearTimeout(t)
  }, [avatar])

  // Ein neuer Ausschnitt beginnt mit seinem eigenen Abstand und dreht die Figur passend.
  useEffect(() => {
    setNah(1)
    const s = z.current
    s.ziel = sicht(blick, s.avatar).dreh
    s.tempo = 0
    s.wecke()
  }, [blick])
  useEffect(() => z.current.wecke(), [nah])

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
      const ziel = sicht(s.blick, s.avatar)
      const v = c.width / c.height
      // In schmalen Flächen zählt die Breite, sonst ragten Haare und Rollstuhl über den Rand.
      const weit = Math.max(ziel.weite * 1.12, (ziel.weite * (s.blick === "ganz" ? 0.5 : 0.86)) / v) / s.nah
      const weich = s.ruhig ? 1 : 1 - Math.exp(-dt * 7)
      s.mitte += (ziel.mitte - s.mitte) * weich
      s.weite += (weit - s.weite) * weich
      if (s.finger.size) s.ziel = null
      else if (s.ziel !== null) s.dreh += (s.ziel - s.dreh) * weich
      else {
        s.dreh += s.tempo * dt
        s.tempo *= Math.exp(-dt * 4)
      }
      const t = s.teile
      if (t) {
        const zeit = s.ruhig ? 0 : jetzt / 1000
        // Nah am Gesicht hält die Figur stiller, sonst wandert das Auge aus dem Bild.
        const regung = Math.min(1, s.weite / 0.6)
        s.feder = Math.max(0, s.feder - dt * 2.6)
        const f = s.ruhig ? 0 : Math.sin(s.feder * Math.PI * 2.5) * s.feder * 0.045 * regung
        t.gruppe.scale.set(1 - f, 1 + f, 1 - f)
        t.gruppe.rotation.y = s.dreh + Math.sin(zeit * 0.7) * 0.04 * regung
        t.kopf.rotation.y = Math.sin(zeit * 0.9) * 0.07 * regung
        t.kopf.rotation.z = Math.sin(zeit * 0.6) * 0.03 * regung
        t.armL.rotation.x = Math.sin(zeit * 1.2) * 0.05
        t.armR.rotation.x = -t.armL.rotation.x
        const zu = zeit % 3.7 < 0.12 && !s.ruhig
        for (const l of t.lider) l.visible = zu
        // Unten liegen Knöpfe über dem Bild, deshalb sitzt die Figur etwas höher.
        zeichneModell(c, t.gruppe, s.mitte - 0.05 * s.weite, s.weite)
      }
      const steht = Math.abs(s.mitte - ziel.mitte) + Math.abs(s.weite - weit) < 0.002 && (s.ziel === null ? Math.abs(s.tempo) < 0.01 : Math.abs(s.ziel - s.dreh) < 0.003) && !s.finger.size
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

  const zoome = (f: number) => setNah((n) => Math.min(3, Math.max(0.5, n * f)))
  const weg = (e: React.PointerEvent) => {
    z.current.finger.delete(e.pointerId)
    z.current.spanne = 0
  }
  return (
    <>
      <canvas
        ref={flaeche}
        className="modellflaeche"
        role="img"
        aria-label="Vorschau des Avatars. Ziehen dreht die Figur."
        onPointerDown={(e) => {
          z.current.finger.set(e.pointerId, [e.clientX, e.clientY])
          z.current.tempo = 0
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const s = z.current
          const alt = s.finger.get(e.pointerId)
          if (!alt) return
          s.finger.set(e.pointerId, [e.clientX, e.clientY])
          if (s.finger.size === 2) {
            const [p, q] = [...s.finger.values()] as [[number, number], [number, number]]
            const spanne = Math.hypot(p[0] - q[0], p[1] - q[1])
            if (s.spanne) zoome(spanne / s.spanne)
            s.spanne = spanne
            return
          }
          const d = (e.clientX - alt[0]) * 0.011
          s.dreh += d
          s.tempo = d * 40
          s.wecke()
        }}
        onPointerUp={weg}
        onPointerCancel={weg}
      />
      <div className="modellzoom">
        <button className="rund" aria-label="Näher" disabled={nah >= 3} onClick={() => zoome(1.35)}><Zeichen art="plus" /></button>
        <button className="rund" aria-label="Weiter weg" disabled={nah <= 0.5} onClick={() => zoome(1 / 1.35)}><Zeichen art="minus" /></button>
      </div>
    </>
  )
}
const anfang = (avatar: Avatar, blick: Ausschnitt) => {
  const { mitte, weite, dreh } = sicht(blick, avatar)
  return {
    teile: null as Figurteile | null, gebaut: null as Avatar | null, avatar, blick, mitte, weite, dreh, nah: 1,
    /** Drehung, auf die sich die Figur gerade einpendelt, bis jemand selbst dreht. */
    ziel: dreh as number | null, tempo: 0, feder: 0, finger: new Map<number, [number, number]>(), spanne: 0, ruhig: false, wecke: () => {},
  }
}
