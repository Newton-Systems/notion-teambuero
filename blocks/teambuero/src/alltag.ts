import * as THREE from "three"
import { zufallAus } from "./avatar"
import type { Figurteile } from "./figur"
import { GESCHICHTEN, type Geschichte } from "./geschichten"
import { RICHTUNG, type Arbeitsplatz, type Ort, type Ortsart, type Plan, type Platz, type Punkt, type Wegenetz } from "./grundriss"
import { dreheZu, stelle, type Haltung, type Koerper } from "./haltung"
import type { Bild, Funke } from "./kulisse"
import type { Requisit } from "./requisiten"

/**
 * Der Büroalltag. Jede Person folgt einem Lauf, einer Funktion, die an jedem `yield` ein Bild lang wartet. So
 * liest sich ein Ablauf wie eine Regieanweisung: geh zur Maschine, stell die Tasse hin, warte, trink.
 *
 * Meist arbeitet jeder für sich (`tag`). Für Gespräche und Geschichten holt sich eine Szene ihre Leute vom
 * Schreibtisch, führt sie und lässt sie danach wieder los.
 */

export type Lauf = Generator<void, void, void>
const TEMPO = 1.3
/** Bilder, die ausgehen, sobald niemand mehr davorsitzt. */
const ARBEIT: readonly Bild[] = ["code", "text", "zahlen", "entwurf", "gespraech", "salat"]

/** Etwas, das im Raum steht. Steht es nicht mehr in `dinge`, ist es weg. */
export interface Ding {
  art: Requisit
  x: number
  y: number
  z: number
  blick: number
  neigung?: number
  /** So viele Sekunden steigt noch Dampf auf. */
  dampf?: number
}

export interface Mensch extends Koerper {
  id: string
  tisch: Arbeitsplatz
  platz: Platz | null
  weg: { x: number; z: number }[]
  eile: number
  lauf: Lauf | null
  /** Arbeitet am eigenen Tisch und darf für eine Szene geholt werden. */
  frei: boolean
  szene: Szene | null
  ort: Ort | null
  text: string | null
  textBis: number
  /** Kleines Bild über dem Kopf, zum Beispiel eine Glühbirne. */
  zeichen: string | null
  zeichenBis: number
  schautBis: number
  zufall: () => number
  grussPause: number
  /** Was der eigene Bildschirm gerade zeigt. */
  bild: Bild
  tasse: Ding | null
  schluecke: number
}

export interface Szene {
  name: string
  titel: string | null
  leute: Mensch[]
  lauf: Lauf
  ort: { x: number; z: number }
  alter: number
}

export interface Katze {
  x: number
  y: number
  z: number
  blick: number
  weg: { x: number; z: number }[]
  lage: "steht" | "sitzt" | "liegt"
  takt: number
  schnurrt: number
  tippt: boolean
  /** Bleibt beim Streicheln kurz stehen. */
  pause: number
  lauf: Lauf | null
}

interface Wirkung {
  schalte(nummer: number, bild: Bild): void
  spruehe(art: Funke, x: number, y: number, z: number, anzahl: number): void
  schlageGong(): void
}
export interface Wahl {
  gespraeche: readonly (readonly string[])[]
  geschichten: boolean
  katze: boolean
}

export class Alltag {
  readonly leute = new Map<string, Mensch>()
  readonly dinge = new Set<Ding>()
  readonly plan: Plan
  readonly netz: Wegenetz
  readonly wirkung: Wirkung
  readonly katze: Katze | null
  /** Laufendes Tischtennis: zwischen diesen beiden fliegt der Ball. */
  spiel: [Mensch, Mensch] | null = null
  zeit = 0
  readonly zufall = zufallAus(String(Math.random()))
  private readonly wahl: Wahl
  private readonly szenen = new Set<Szene>()
  private readonly belegt = new Map<Ort, string>()
  private dt = 0
  private stumm = false
  private naechsteGeschichte = 4
  private naechsteBesprechung = 30
  private stapel: Geschichte[] = []

  constructor(plan: Plan, netz: Wegenetz, wirkung: Wirkung, wahl: Wahl) {
    this.plan = plan
    this.netz = netz
    this.wirkung = wirkung
    this.wahl = wahl
    this.katze = wahl.katze ? { ...netz.freierPunkt(this.zufall), y: 0, blick: 0, weg: [], lage: "sitzt", takt: 0, schnurrt: 0, tippt: false, pause: 0, lauf: null } : null
    for (const [was, bild] of [["fernseher", "zahlen"], ["automat", "spiel"]] as const) wirkung.schalte(plan.fest[was]?.schirm ?? -1, bild)
  }

  dazu(id: string, teile: Figurteile, rollt: boolean) {
    const tisch = this.plan.tische.get(id)
    if (!tisch) return
    const zufall = zufallAus(id + this.zufall())
    const m: Mensch = {
      id, teile, hand: new THREE.Group(), rollt, tisch, platz: tisch, x: tisch.x, z: tisch.z, blick: tisch.blick, takt: zufall() * 100, haltung: null, seit: 0,
      laeuft: false, gegangen: 0, sitz: rollt ? 0.44 : (tisch.sitz ?? 0), haelt: null, schaut: null, schautBis: 0, gruss: 0, blinzelt: zufall() * 4, art: Math.floor(zufall() * 12),
      weg: [], eile: 1, lauf: null, frei: false, szene: null, ort: null, text: null, textBis: 0, zeichen: null, zeichenBis: 0, zufall, grussPause: 0, bild: "aus", tasse: null, schluecke: 0,
    }
    setzeHand(m)
    this.leute.set(id, m)
    if (zufall() < 0.6) this.stelleTasse(m, zufall() < 0.6 ? 2 : 0)
  }

  /** Lässt den Tag unsichtbar eine Weile laufen, damit beim Öffnen schon alles in Gang ist. */
  beginne() {
    this.stumm = true
    for (let i = 0; i < 450; i++) this.denke(0.1)
    this.stumm = false
    for (const m of this.leute.values()) {
      m.text = m.zeichen = null
      for (let i = 0; i < 12; i++) this.koerper(m, 0.1)
    }
    this.naechsteGeschichte = this.zeit + 3
  }

  /** Neue Figur, zum Beispiel nach dem Baukasten. Position und Tätigkeit bleiben. */
  tausche(id: string, teile: Figurteile, rollt: boolean) {
    const m = this.leute.get(id)
    if (!m) return
    m.teile = teile
    m.rollt = rollt
    setzeHand(m)
    this.koerper(m, 1)
  }

  winke(id: string) {
    const m = this.leute.get(id)
    if (m) m.gruss = 1.8
  }

  schritt(dt: number) {
    this.denke(dt)
    for (const m of this.leute.values()) this.koerper(m, dt)
  }

  /** Die auffälligste laufende Geschichte, für die Zeile unten im Bild. */
  geschichte(): Szene | null {
    let beste: Szene | null = null
    for (const s of this.szenen) if (s.titel && (!beste || s.alter < beste.alter)) beste = s
    return beste
  }

  private denke(dt: number) {
    this.zeit += dt
    this.dt = dt
    for (const m of this.leute.values()) {
      if (m.weg.length) this.gehe(m, dt)
      if (!m.szene) {
        m.lauf ??= this.tag(m)
        if (m.lauf.next().done) m.lauf = null
      }
      if (m.text && this.zeit > m.textBis) m.text = null
      if (m.zeichen && this.zeit > m.zeichenBis) m.zeichen = null
      if (m.schaut && this.zeit > m.schautBis) m.schaut = null
      m.grussPause -= dt
    }
    for (const s of this.szenen) {
      s.alter += dt
      // Bleibt eine Szene hängen, gehen alle einfach wieder an die Arbeit.
      if (s.lauf.next().done || s.alter > 240) this.beende(s)
    }
    this.gruesse()
    if (this.katze) this.bewegeKatze(this.katze, dt)
    for (const d of this.dinge) {
      if (!d.dampf) continue
      const vorher = d.dampf
      d.dampf = Math.max(0, d.dampf - dt)
      if (Math.floor(vorher * 2.2) !== Math.floor(d.dampf * 2.2)) this.spruehe("dampf", d.x, d.y + 0.12, d.z, 1)
    }
    if (this.stumm) return
    if (this.wahl.geschichten && this.zeit > this.naechsteGeschichte) this.erzaehle()
    if (this.zeit > this.naechsteBesprechung) this.besprechung()
  }

  private koerper(m: Mensch, dt: number) {
    if (m.platz && !m.laeuft) m.blick = dreheZu(m.blick, m.platz.blick, dt * 7)
    stelle(m, dt, m.rollt ? 0.44 : m.laeuft ? 0 : (m.platz?.sitz ?? 0), this.zeit)
  }

  /* ---------- Bausteine für Abläufe ---------- */

  *warte(sekunden: number): Lauf {
    for (let t = 0; t < sekunden; t += this.dt) yield
  }

  *bis(erfuellt: () => boolean, hoechstens: number): Lauf {
    for (let t = 0; t < hoechstens && !erfuellt(); t += this.dt) yield
  }

  /** Mehrere Abläufe zugleich, fertig mit dem letzten. */
  *alle(laeufe: Lauf[]): Lauf {
    let offen = laeufe
    while ((offen = offen.filter((l) => !l.next().done)).length) yield
  }

  *geh(m: Mensch, ziel: Platz, o: { mit?: Requisit | null; eile?: number } = {}): Lauf {
    if (o.mit !== undefined) m.haelt = o.mit
    if (Math.hypot(ziel.x - m.x, ziel.z - m.z) > 0.12) {
      if (abstand(m, m.tisch) < 0.12 && ARBEIT.includes(m.bild)) this.bild(m, "aus")
      m.weg = this.netz.weg(m, ziel).slice(1)
      m.eile = o.eile ?? 1
      m.laeuft = true
      m.haltung = null
      while (m.weg.length) yield
    }
    m.laeuft = false
    m.x = ziel.x
    m.z = ziel.z
    m.platz = ziel
    m.haltung = "stehen"
  }

  *tu(m: Mensch, haltung: Haltung, dauer: number, o: { mit?: Requisit | null; schaut?: Punkt | Mensch | null } = {}): Lauf {
    if (o.mit !== undefined) m.haelt = o.mit
    this.zeige(m, haltung)
    if (o.schaut) this.schaue(m, o.schaut, dauer)
    yield* this.warte(dauer)
  }

  zeige(m: Mensch, haltung: Haltung) {
    if (m.haltung !== haltung) m.seit = 0
    m.haltung = haltung
  }

  schaue(m: Mensch, ziel: Punkt | Mensch, dauer: number) {
    m.schaut = "y" in ziel ? ziel : { x: ziel.x, y: ziel.sitz > 0.1 ? 1.15 : 1.5, z: ziel.z }
    m.schautBis = this.zeit + dauer
  }

  /** Alle in der Nähe, die nicht gerade beschäftigt sind, sehen hin. */
  aufsehen(p: { x: number; z: number }, y: number, weite: number, dauer: number, ausser: readonly Mensch[] = []) {
    for (const m of this.leute.values()) if (!ausser.includes(m) && abstand(m, p) < weite) this.schaue(m, { x: p.x, y, z: p.z }, dauer * (0.6 + m.zufall() * 0.5))
  }

  drehe(m: Mensch, zu: { x: number; z: number }) {
    if (m.platz) m.platz = { ...m.platz, blick: RICHTUNG(zu.x - m.x, zu.z - m.z) }
  }

  /** Höchstens drei Blasen zugleich, sonst wird es unruhig. */
  sage(m: Mensch, text: string, dauer = 2.7) {
    if (this.stumm || !text || !this.wahl.gespraeche.length || [...this.leute.values()].filter((a) => a.text && a !== m).length >= 3) return
    m.text = text
    m.textBis = this.zeit + dauer
  }

  *spreche(m: Mensch, text: string, zu?: Mensch): Lauf {
    if (zu) {
      this.schaue(m, zu, 2.8)
      this.schaue(zu, m, 2.8)
      this.zeige(zu, "zuhoeren")
    }
    this.sage(m, text)
    yield* this.tu(m, "reden", 2.8)
  }

  melde(m: Mensch, zeichen: string, dauer = 2.2) {
    if (this.stumm) return
    m.zeichen = zeichen
    m.zeichenBis = this.zeit + dauer
  }

  spruehe(art: Funke, x: number, y: number, z: number, anzahl: number) {
    if (!this.stumm) this.wirkung.spruehe(art, x, y, z, anzahl)
  }

  stelleHin(art: Requisit, p: Punkt, blick = 0, mehr: Partial<Ding> = {}): Ding {
    const d: Ding = { art, x: p.x, y: p.y, z: p.z, blick, ...mehr }
    this.dinge.add(d)
    return d
  }

  /* ---------- Orte ---------- */

  suche(m: Mensch, art: Ortsart, gruppe?: number): Ort | null {
    const orte = this.plan.orte.filter((o) => o.art === art && !this.belegt.has(o) && (!m.rollt || o.sitz === undefined) && (gruppe === undefined || o.gruppe === gruppe))
    return orte[Math.floor(m.zufall() * orte.length)] ?? null
  }

  nimm(m: Mensch, ort: Ort) {
    this.gibFrei(m)
    this.belegt.set(ort, m.id)
    m.ort = ort
  }

  gibFrei(m: Mensch) {
    for (const [ort, wer] of this.belegt) if (wer === m.id) this.belegt.delete(ort)
    m.ort = null
  }

  /** Freie Stellen rund um einen Punkt, alle mit Blick zur Mitte. Hinten beginnt es: So sieht man die Gesichter und die Mitte bleibt frei. */
  umringe(p: { x: number; z: number }, anzahl: number, radius: number, ab = (-Math.PI * 3) / 4): Platz[] {
    const plaetze: Platz[] = []
    for (let r = radius; r < radius + 2.4 && plaetze.length < anzahl; r += 0.62) {
      const n = Math.floor((r * Math.PI * 2) / 0.72)
      for (let i = 0; i < n && plaetze.length < anzahl; i++) {
        const w = ab + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * ((Math.PI * 2) / n)
        const [x, z] = [p.x + Math.sin(w) * r, p.z + Math.cos(w) * r]
        if (this.netz.begehbar(x, z)) plaetze.push({ x, z, blick: RICHTUNG(p.x - x, p.z - z) })
      }
    }
    return plaetze
  }

  /** Neben dem Schreibtisch einer Person, zum Reden. */
  neben(m: Mensch, von: { x: number; z: number }): Platz {
    const seiten = [-1, 1].map((s) => ({ ...lokal(m.tisch, s * 0.84, 0.06), s })).sort((a, b) => abstand(a, von) - abstand(b, von))
    const p = seiten.find((q) => this.netz.begehbar(q.x, q.z)) ?? seiten[0]!
    return { x: p.x, z: p.z, blick: RICHTUNG(m.tisch.x - p.x, m.tisch.z - p.z) }
  }

  /* ---------- Schreibtisch ---------- */

  stelleTasse(m: Mensch, schluecke: number) {
    if (m.tasse) this.dinge.delete(m.tasse)
    const p = lokal({ ...m.tisch.mitte, blick: m.tisch.blick }, -0.42, -0.14)
    m.tasse = this.stelleHin(schluecke ? "tasse" : "leeretasse", { ...p, y: m.tisch.mitte.y }, m.tisch.blick, { dampf: schluecke > 2 ? 25 : 0 })
    m.schluecke = schluecke
  }

  nimmTasse(m: Mensch): Requisit | null {
    if (!m.tasse) return null
    this.dinge.delete(m.tasse)
    m.tasse = null
    return m.schluecke ? "tasse" : "leeretasse"
  }

  bild(m: Mensch, bild: Bild) {
    m.bild = bild
    this.wirkung.schalte(m.tisch.schirm, bild)
  }

  *heim(m: Mensch, mit?: Requisit | null): Lauf {
    this.gibFrei(m)
    yield* this.geh(m, m.tisch, mit === undefined ? {} : { mit })
    if (m.haelt === "tasse" || m.haelt === "leeretasse") {
      yield* this.tu(m, "greifen", 0.5)
      this.stelleTasse(m, m.haelt === "tasse" ? 3 : 0)
    }
    m.haelt = null
  }

  *arbeite(m: Mensch, dauer: number): Lauf {
    const bilder: Bild[] = ["code", "text", "zahlen", "entwurf", "text", "code"]
    this.bild(m, bilder[Math.floor(m.zufall() * bilder.length)]!)
    m.platz = m.tisch
    m.frei = true
    for (const bis = this.zeit + dauer; this.zeit < bis; ) {
      const w = m.zufall()
      if (m.schluecke && m.tasse && w < 0.2) {
        yield* this.tu(m, "greifen", 0.6)
        const rest = m.schluecke - 1
        yield* this.tu(m, "trinken", 5, { mit: this.nimmTasse(m) })
        m.haelt = null
        this.stelleTasse(m, rest)
      } else if (w < 0.66) yield* this.tu(m, "tippen", 5 + m.zufall() * 9)
      else if (w < 0.76) yield* this.tu(m, "denken", 3.5)
      else if (w < 0.81) yield* this.tu(m, "strecken", 3.4)
      else if (w < 0.86) {
        this.zeige(m, "lachen")
        this.melde(m, "😄", 1.8)
        yield* this.warte(2.2)
      } else if (w < 0.9) yield* this.tu(m, "musik", 6)
      else if (w < 0.94) yield* this.tu(m, "telefonieren", 7, { mit: "handy" })
      else {
        // Videogespräch: erst winken, dann reden und zuhören.
        this.bild(m, "gespraech")
        m.gruss = 1.6
        yield* this.tu(m, "zuhoeren", 2)
        for (let i = 0; i < 2; i++) {
          yield* this.tu(m, "reden", 3.5)
          yield* this.tu(m, m.zufall() < 0.4 ? "lachen" : "zuhoeren", 2.6)
        }
        this.bild(m, "text")
      }
      m.haelt = null
      if (m.zufall() < 0.3) this.bild(m, bilder[Math.floor(m.zufall() * bilder.length)]!)
    }
    m.frei = false
  }

  /* ---------- Was jemand allein tut ---------- */

  private *tag(m: Mensch): Lauf {
    if (abstand(m, m.tisch) > 0.12) yield* this.heim(m)
    yield* this.arbeite(m, (this.stumm ? 2 : 9) + m.zufall() * 26)
    const w = m.zufall()
    // Wer keinen Kaffee mehr hat, denkt eher daran.
    const durst = m.schluecke ? 0.06 : 0.24
    if (w < durst) yield* this.kaffee(m)
    else if (w < durst + 0.1) yield* this.esse(m)
    else if (w < durst + 0.24) yield* this.aufsSofa(m)
    else if (w < durst + 0.4) this.plaudern(m)
    else if (w < durst + 0.5) yield* this.aufraeumen(m)
    else yield* this.erledige(m, (["pflanze", "drucker", "regal", "tafel", "telefon", "wasser", "automat"] as const)[Math.floor(m.zufall() * 7)]!)
    if (!m.szene && abstand(m, m.tisch) > 0.12) yield* this.heim(m)
  }

  /** Aufstehen: Der Bildschirm geht nach einem Moment aus. */
  private steheAuf(m: Mensch) {
    m.frei = false
    this.bild(m, m.zufall() < 0.18 ? "update" : "aus")
  }

  private *kaffee(m: Mensch): Lauf {
    const ort = this.suche(m, "kaffee")
    const maschine = this.plan.fest.maschine
    if (!ort || !maschine) return
    this.nimm(m, ort)
    this.steheAuf(m)
    const alte = this.nimmTasse(m)
    m.haelt = alte && "leeretasse"
    if (alte) {
      const spuele = this.plan.orte.find((o) => o.art === "spuele")!
      yield* this.geh(m, spuele)
      yield* this.tu(m, "bedienen", 2.4)
      m.haelt = null
    }
    yield* this.geh(m, ort)
    yield* this.bruehe(m, maschine)
    const tisch = m.zufall() < 0.5 ? this.suche(m, "stehtisch") : null
    if (tisch) {
      this.nimm(m, tisch)
      yield* this.geh(m, tisch)
      const da = [...this.leute.values()].find((a) => a !== m && a.ort?.gruppe === tisch.gruppe && !a.laeuft && !a.szene)
      if (da) {
        this.schaue(m, da, 6)
        this.schaue(da, m, 6)
        m.gruss = 1
      }
      yield* this.tu(m, "trinken", 10.4)
    }
    yield* this.heim(m)
  }

  /** Tasse unterstellen, Knopf drücken, warten, während es dampft, und die volle Tasse nehmen. */
  *bruehe(m: Mensch, maschine: Punkt): Lauf {
    yield* this.tu(m, "greifen", 0.8, { mit: "leeretasse" })
    m.haelt = null
    const tasse = this.stelleHin("leeretasse", maschine, Math.PI)
    yield* this.tu(m, "bedienen", 1)
    this.zeige(m, "warten")
    for (let i = 0; i < 9; i++) {
      this.spruehe("dampf", maschine.x, maschine.y + 0.12, maschine.z, 1)
      yield* this.warte(0.45)
    }
    tasse.art = "tasse"
    yield* this.tu(m, "greifen", 0.7)
    this.dinge.delete(tasse)
    m.haelt = "tasse"
    m.schluecke = 3
  }

  private *esse(m: Mensch): Lauf {
    const schrank = this.suche(m, "kuehlschrank")
    if (!schrank) return
    this.nimm(m, schrank)
    this.steheAuf(m)
    yield* this.geh(m, schrank)
    yield* this.tu(m, "bedienen", 2.2)
    const tisch = m.zufall() < 0.7 ? this.suche(m, "stehtisch") : null
    if (tisch) {
      this.nimm(m, tisch)
      yield* this.geh(m, tisch, { mit: "teller" })
      yield* this.speise(m, "teller", "leererteller", 12)
      const spuele = this.plan.orte.find((o) => o.art === "spuele")!
      yield* this.geh(m, spuele, { mit: "leererteller" })
      yield* this.tu(m, "bedienen", 2, { mit: null })
      return yield* this.heim(m)
    }
    yield* this.geh(m, m.tisch, { mit: "apfel" })
    this.gibFrei(m)
    yield* this.tu(m, "essen", 10.2)
    m.haelt = null
  }

  /** Am Stehtisch essen: Teller abstellen, Bissen nehmen, zuletzt ist er leer. */
  *speise(m: Mensch, voll: Requisit, leer: Requisit | null, dauer: number): Lauf {
    const platte = m.ort && this.plan.platten.get(m.ort.gruppe)
    const p = platte ? { x: platte.x + (m.x - platte.x) * 0.4, y: platte.y, z: platte.z + (m.z - platte.z) * 0.4 } : { ...lokal(m as Platz, 0, 0.4), y: 0.92 }
    const teller = this.stelleHin(voll, p, m.blick)
    yield* this.tu(m, "essen", dauer, { mit: "gabel" })
    if (leer) teller.art = leer
    yield* this.tu(m, "greifen", 0.6, { mit: null })
    this.dinge.delete(teller)
    m.haelt = leer
  }

  private *aufsSofa(m: Mensch): Lauf {
    const ort = this.suche(m, "sofa")
    if (!ort) return
    this.nimm(m, ort)
    m.frei = false
    const mitLaptop = m.tisch.laptop
    if (mitLaptop) {
      // Laptop zuklappen und mitnehmen. Der Tisch ist so lange leer.
      yield* this.tu(m, "greifen", 0.8)
      this.bild(m, "weg")
      m.haelt = "laptopzu"
    } else this.steheAuf(m)
    yield* this.geh(m, ort)
    if (mitLaptop) {
      m.haelt = "laptop"
      for (let i = 0; i < 3; i++) {
        yield* this.tu(m, "schoss", 7 + m.zufall() * 6)
        const nebenan = [...this.leute.values()].find((a) => a !== m && a.ort?.art === "sofa" && !a.laeuft && abstand(a, m) < 1.1)
        if (nebenan && !nebenan.szene) {
          this.schaue(m, nebenan, 3)
          this.schaue(nebenan, m, 3)
          this.sage(m, "Schau mal hier.")
          yield* this.tu(m, "reden", 3)
        }
      }
      yield* this.geh(m, m.tisch, { mit: "laptopzu" })
      this.gibFrei(m)
      yield* this.tu(m, "greifen", 0.8)
      m.haelt = null
      this.bild(m, "aus")
    } else yield* this.tu(m, "lesen", 14 + m.zufall() * 8, { mit: "buch" })
  }

  private *erledige(m: Mensch, art: "pflanze" | "drucker" | "regal" | "tafel" | "telefon" | "wasser" | "automat"): Lauf {
    const ort = this.suche(m, art)
    if (!ort) return
    this.nimm(m, ort)
    this.steheAuf(m)
    yield* this.geh(m, ort, art === "pflanze" ? { mit: "kanne" } : {})
    switch (art) {
      case "pflanze": {
        this.zeige(m, "giessen")
        const p = lokal(m as Platz, -0.05, 0.55)
        for (let i = 0; i < 14; i++) {
          this.spruehe("tropfen", p.x, 0.85, p.z, 2)
          yield* this.warte(0.25)
        }
        return yield* this.heim(m, "kanne")
      }
      case "drucker":
        yield* this.tu(m, "bedienen", 2)
        yield* this.tu(m, "warten", 2.5)
        yield* this.tu(m, "greifen", 0.7)
        return yield* this.heim(m, "blatt")
      case "regal":
        yield* this.tu(m, "bedienen", 2.6)
        yield* this.tu(m, "lesen", 6, { mit: "buch" })
        return yield* this.heim(m, "buch")
      case "tafel":
        yield* this.tu(m, "denken", 2.5)
        return yield* this.tu(m, "zeigen", 6)
      case "telefon":
        return yield* this.tu(m, "telefonieren", 13, { mit: "handy" })
      case "wasser":
        yield* this.tu(m, "bedienen", 2.6)
        return yield* this.tu(m, "trinken", 5, { mit: "glas" })
      case "automat":
        yield* this.tu(m, "spielen", 11)
        this.melde(m, "🏆")
        this.aufsehen(m, 1.4, 4, 2, [m])
        return yield* this.tu(m, "jubeln", 2.4)
    }
  }

  private *aufraeumen(m: Mensch): Lauf {
    const w = m.zufall()
    const ziel = this.suche(m, w < 0.4 ? "regal" : "stehtisch")
    if (w < 0.7 && ziel) {
      this.nimm(m, ziel)
      this.steheAuf(m)
      yield* this.geh(m, ziel, { mit: w < 0.4 ? "kiste" : "lappen" })
      if (w < 0.4) yield* this.tu(m, "bedienen", 4, { mit: null })
      else yield* this.tu(m, "wischen", 6)
      m.haelt = null
      return
    }
    this.steheAuf(m)
    yield* this.geh(m, { ...this.netz.freierPunkt(m.zufall), blick: m.zufall() * 6 }, { mit: "besen" })
    this.zeige(m, "fegen")
    for (let i = 0; i < 7; i++) {
      const p = lokal(m as Platz, 0, 0.45)
      this.spruehe("staub", p.x, 0.06, p.z, 2)
      yield* this.warte(1)
    }
  }

  /* ---------- Szenen ---------- */

  /** Holt eine Person vom Schreibtisch in eine Szene. */
  private hole(m: Mensch, s: Szene) {
    m.szene = s
    m.frei = false
    m.lauf = null
    if (m.haelt === "tasse") this.stelleTasse(m, m.schluecke)
    m.haelt = null
    m.haltung = "stehen"
    this.gibFrei(m)
    s.leute.push(m)
  }

  /** Freie Leute, die nächsten zuerst. */
  freie(anzahl: number, nahe?: { x: number; z: number }): Mensch[] {
    const da = [...this.leute.values()].filter((m) => m.frei && !m.szene)
    if (nahe) da.sort((a, b) => abstand(a, nahe) - abstand(b, nahe))
    else da.sort(() => this.zufall() - 0.5)
    return da.slice(0, anzahl)
  }

  /** Startet eine Szene. `leute` müssen frei sein, `lauf` bekommt sie in derselben Reihenfolge. */
  spiele(name: string, titel: string | null, leute: Mensch[], ort: { x: number; z: number }, lauf: (s: Szene) => Lauf): Szene {
    const s: Szene = { name, titel, leute: [], ort, alter: 0, lauf: null as unknown as Lauf }
    for (const m of leute) this.hole(m, s)
    s.lauf = lauf(s)
    this.szenen.add(s)
    return s
  }

  /** Holt während einer laufenden Szene noch Leute dazu. */
  hinzu(s: Szene, anzahl: number, nahe: { x: number; z: number }): Mensch[] {
    const neu = this.freie(anzahl, nahe)
    for (const m of neu) this.hole(m, s)
    return neu
  }

  /** Schickt eine Person schon vor dem Ende der Szene zurück an die Arbeit. */
  entlasse(m: Mensch) {
    if (!m.szene) return
    m.szene.leute = m.szene.leute.filter((a) => a !== m)
    m.szene = null
    m.lauf = null
  }

  private beende(s: Szene) {
    this.szenen.delete(s)
    if (this.spiel?.some((m) => m.szene === s)) this.spiel = null
    for (const m of [...s.leute]) {
      m.weg = []
      m.laeuft = false
      this.entlasse(m)
    }
  }

  /** Sucht die nächste Geschichte aus. Erst wenn alle an der Reihe waren, beginnt es von vorn. */
  private erzaehle() {
    const laufend = [...this.szenen].filter((s) => s.titel).length
    this.naechsteGeschichte = this.zeit + 6
    if (laufend >= (this.leute.size < 25 ? 1 : this.leute.size < 70 ? 2 : 3)) return
    if (!this.stapel.length) this.stapel = [...GESCHICHTEN].sort(() => this.zufall() - 0.5)
    for (let i = 0; i < this.stapel.length; i++) {
      if (!this.starte(this.stapel[i]!)) continue
      this.stapel.splice(i, 1)
      this.naechsteGeschichte = this.zeit + 14 + this.zufall() * 14 + (this.leute.size < 4 ? 45 : 0)
      return
    }
    this.stapel = []
  }

  private starte(g: Geschichte): boolean {
    if ([...this.szenen].some((s) => s.name === g.name)) return false
    return this.freie(99).length >= g.leute && g.beginne(this)
  }

  /** Auf Wunsch, zum Beispiel per Klick auf den Gong. */
  wuensche(name: string): boolean {
    const g = GESCHICHTEN.find((x) => x.name === name)
    return !!g && this.starte(g)
  }

  private plaudern(m: Mensch) {
    const partner = this.freie(9, m)[Math.floor(m.zufall() ** 1.6 * 9)]
    if (!partner || partner === m) return
    // `m` ist gerade nicht frei, gehört aber zur Szene.
    this.spiele("plaudern", null, [m, partner], partner, () => this.gespraech(m, partner))
  }

  private *gespraech(m: Mensch, partner: Mensch): Lauf {
    this.zeige(partner, "tippen")
    this.steheAuf(m)
    yield* this.geh(m, this.neben(partner, m))
    this.drehe(partner, m)
    m.gruss = 0.9
    const saetze = this.wahl.gespraeche[Math.floor(this.zufall() * this.wahl.gespraeche.length)] ?? ["", ""]
    for (const [i, satz] of saetze.entries()) yield* i % 2 ? this.spreche(partner, satz, m) : this.spreche(m, satz, partner)
    const w = this.zufall()
    if (w < 0.4) yield* this.alle([this.tu(m, "lachen", 2.4), this.tu(partner, "lachen", 2.4)])
    else if (w < 0.6) yield* this.klatscheAb(m, partner)
    partner.platz = partner.tisch
  }

  /** Beide heben die Hand und schlagen ein. Wer weiter weg steht, schlägt in die Luft. */
  *klatscheAb(a: Mensch, b: Mensch): Lauf {
    this.schaue(a, b, 1.6)
    this.schaue(b, a, 1.6)
    this.zeige(a, "abklatschen")
    this.zeige(b, "abklatschen")
    a.seit = b.seit = 0
    yield* this.warte(0.5)
    this.spruehe("stern", (a.x + b.x) / 2, 1.42, (a.z + b.z) / 2, 7)
    yield* this.warte(0.9)
  }

  private besprechung() {
    this.naechsteBesprechung = this.zeit + 60 + this.zufall() * 50
    const da = this.freie(Math.min(6, Math.floor(this.freie(99).length * 0.4)))
    const tv = this.plan.fest.fernseher
    if (da.length < 2) return
    this.spiele("besprechung", null, da, this.plan.orte.find((o) => o.art === "besprechung")!, (s) => this.berate(s, da, tv, 5))
  }

  /** Alle an den Besprechungstisch, reihum redet jemand. */
  *berate(s: Szene, leute: Mensch[], tv: Punkt | undefined, runden: number): Lauf {
    const plaetze = leute.map((m) => {
      const o = this.suche(m, "besprechung")
      if (o) this.nimm(m, o)
      return o
    })
    const da = leute.filter((_, i) => plaetze[i])
    for (const m of leute) if (!da.includes(m)) this.entlasse(m)
    if (!da.length) return
    yield* this.alle(da.map((m, i) => this.kommt(m, plaetze[leute.indexOf(m)]!, i * 0.5)))
    s.ort = da[0]!
    for (let r = 0; r < runden; r++) {
      const wer = da[r % da.length]!
      for (const m of da) {
        this.zeige(m, m === wer ? (r % 3 === 1 ? "zeigen" : "reden") : "zuhoeren")
        this.schaue(m, m === wer || (r % 3 === 1 && tv) ? (tv ?? da[(r + 1) % da.length]!) : wer, 4)
      }
      yield* this.warte(4)
    }
    const witz = this.zufall() < 0.6
    if (witz) yield* this.alle(da.map((m) => this.tu(m, "lachen", 2.2)))
  }

  /** Mit kleiner Verzögerung losgehen, damit nicht alle wie eine Reihe laufen. */
  *kommt(m: Mensch, ziel: Platz, nach = 0, mit?: Requisit | null): Lauf {
    yield* this.warte(nach)
    yield* this.geh(m, ziel, mit === undefined ? {} : { mit })
  }

  /** Großer Moment: Konfetti, und alle, die gerade frei sind, jubeln in einer Welle von `p` aus. */
  feiere(p: { x: number; z: number }) {
    for (const [dx, dz, n] of [[0, 0, 110], [-1.6, 1, 60], [1.4, -0.9, 60]] as const) this.spruehe("konfetti", p.x + dx, 0.9, p.z + dz, n)
    for (const m of this.freie(300)) {
      const weit = abstand(m, p)
      this.schaue(m, { x: p.x, y: 1.6, z: p.z }, 5)
      this.spiele("jubel", null, [m], m, () => this.jubelt(m, weit * 0.09))
    }
  }

  private *jubelt(m: Mensch, nach: number): Lauf {
    yield* this.warte(nach)
    this.bild(m, "geschafft")
    m.platz = { ...m.tisch, sitz: undefined }
    if (m.zufall() < 0.45) this.spruehe("konfetti", m.x, 1.2, m.z, 24)
    yield* this.tu(m, "jubeln", 2.6 + m.zufall() * 1.5)
    yield* this.tu(m, "klatschen", 2 + m.zufall() * 1.5)
    m.platz = m.tisch
  }

  /* ---------- Unterwegs ---------- */

  private gehe(m: Mensch, dt: number) {
    let strecke = TEMPO * m.eile * dt
    while (strecke > 0 && m.weg.length) {
      const ziel = m.weg[0]!
      const dx = ziel.x - m.x
      const dz = ziel.z - m.z
      const d = Math.hypot(dx, dz)
      if (d > 0.02) m.blick = dreheZu(m.blick, RICHTUNG(dx, dz), dt * 9)
      const s = Math.min(d, strecke)
      if (d > 0) {
        m.x += (dx / d) * s
        m.z += (dz / d) * s
      }
      m.gegangen += s
      strecke -= s
      if (d <= s + 1e-6) m.weg.shift()
    }
  }

  /** Wer sich begegnet, grüßt. */
  private gruesse() {
    const unterwegs = [...this.leute.values()].filter((m) => m.laeuft && m.grussPause <= 0)
    for (const a of unterwegs)
      for (const b of unterwegs) {
        if (a.id >= b.id || abstand(a, b) > 1.5) continue
        this.schaue(a, b, 1.4)
        this.schaue(b, a, 1.4)
        a.gruss = Math.max(a.gruss, 0.8)
        b.gruss = Math.max(b.gruss, 0.8)
        a.grussPause = b.grussPause = 25
      }
  }

  /* ---------- Katze ---------- */

  private bewegeKatze(k: Katze, dt: number) {
    k.takt += dt
    k.schnurrt = Math.max(0, k.schnurrt - dt)
    if ((k.pause -= dt) > 0) return
    const ziel = k.weg[0]
    if (ziel) {
      const [dx, dz] = [ziel.x - k.x, ziel.z - k.z]
      const d = Math.hypot(dx, dz)
      const s = Math.min(d, 0.95 * dt)
      if (d > 0.02) k.blick = dreheZu(k.blick, RICHTUNG(dx, dz), dt * 8)
      if (d > 0) {
        k.x += (dx / d) * s
        k.z += (dz / d) * s
      }
      if (d <= s + 1e-6) k.weg.shift()
    }
    k.lauf ??= this.katzenleben(k)
    if (k.lauf.next().done) k.lauf = null
  }

  private *katzenleben(k: Katze): Lauf {
    const karton = [...this.dinge].find((d) => d.art === "karton" && d.y < 0.05)
    if (karton) {
      yield* this.katzeGeht(k, karton)
      yield* this.katzeSpringt(k, { x: karton.x, y: 0.05, z: karton.z })
      k.lage = "sitzt"
      yield* this.warte(16)
      return
    }
    const w = this.zufall()
    const besuch = w < 0.3 ? this.freie(1, k)[0] : undefined
    if (besuch) {
      // Um die Beine streichen, bis jemand herunterschaut.
      yield* this.katzeGeht(k, lokal(besuch.tisch, 0.62, 0))
      k.lage = "sitzt"
      k.blick = RICHTUNG(besuch.x - k.x, besuch.z - k.z)
      if (besuch.frei) this.schaue(besuch, { x: k.x, y: 0.4, z: k.z }, 4)
      k.schnurrt = 3
      this.spruehe("herz", k.x, 0.55, k.z, 2)
      yield* this.warte(6)
      return
    }
    yield* this.katzeGeht(k, this.netz.freierPunkt(this.zufall))
    k.lage = w > 0.75 ? "liegt" : "sitzt"
    yield* this.warte(k.lage === "liegt" ? 18 : 7)
  }

  *katzeGeht(k: Katze, ziel: { x: number; z: number }): Lauf {
    if (k.y > 0.02) yield* this.katzeSpringt(k, { ...this.umringe(k, 1, 0.7)[0]!, y: 0 })
    k.lage = "steht"
    k.weg = this.netz.weg(k, ziel).slice(1, -1)
    while (k.weg.length) yield
  }

  *katzeSpringt(k: Katze, ziel: Punkt): Lauf {
    const von = { x: k.x, y: k.y, z: k.z }
    k.lage = "steht"
    k.blick = RICHTUNG(ziel.x - k.x, ziel.z - k.z)
    for (let t = 0; t < 1; t += this.dt / 0.45) {
      k.x = von.x + (ziel.x - von.x) * t
      k.z = von.z + (ziel.z - von.z) * t
      k.y = von.y + (ziel.y - von.y) * t + Math.sin(t * Math.PI) * 0.3
      yield
    }
    k.x = ziel.x
    k.y = ziel.y
    k.z = ziel.z
  }

  /** Jemand streichelt die Katze per Klick. */
  kraule() {
    const k = this.katze
    if (!k) return
    k.schnurrt = 3.2
    k.pause = 2.6
    this.aufsehen(k, 0.4, 3, 2.5)
  }
}

/** Punkt neben einem Platz: `rechts` und `vor` aus Sicht dessen, der dort sitzt. */
export function lokal(p: { x: number; z: number; blick: number }, rechts: number, vor: number) {
  const [c, s] = [Math.cos(p.blick), Math.sin(p.blick)]
  return { x: p.x - c * rechts + s * vor, z: p.z + s * rechts + c * vor }
}

export const abstand = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

function setzeHand(m: Mensch) {
  m.hand.position.set(-0.008, -0.2, 0.04)
  m.teile.unterarmR.add(m.hand)
}
