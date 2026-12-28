import * as THREE from "three"
import { zufallAus } from "./avatar"
import { HUEFTE, type Figurteile } from "./figur"
import { RICHTUNG, type Ort, type Ortsart, type Plan, type Platz, type Wegenetz } from "./grundriss"

/**
 * Der Büroalltag. Jede Person hat eine Liste von Schritten: gehen oder etwas tun. Ist die Liste leer, denkt
 * sie sich etwas Neues aus. Zwischen allen Ausflügen wird am eigenen Tisch gearbeitet.
 */

export const GROESSE = 1.14
const TEMPO = 1.3

type Haltung =
  | "tippen" | "denken" | "trinken" | "strecken" | "telefonieren"
  | "reden" | "zuhoeren" | "bedienen" | "giessen" | "lesen" | "fegen" | "wischen" | "zeigen" | "tischtennis" | "winken"

export type Requisit = "tasse" | "kanne" | "kiste" | "buch" | "besen" | "schlaeger" | "handy" | "blatt" | "lappen"

type Schritt =
  | { typ: "gehe"; ziel: Platz; mit?: Requisit; ort?: Ort }
  | { typ: "tue"; haltung: Haltung; platz?: Platz; dauer: number; mit?: Requisit }
  | { typ: "dann"; tun: () => void }

export interface Mensch {
  id: string
  teile: Figurteile
  rollt: boolean
  tisch: Platz
  x: number
  z: number
  blick: number
  schritte: Schritt[]
  jetzt: Schritt | null
  rest: number
  weg: { x: number; z: number }[]
  gegangen: number
  takt: number
  sitz: number
  ort: Ort | null
  /** Wartet auf jemanden oder unterhält sich, wird also nicht erneut angesprochen. */
  vergeben: boolean
  text: string | null
  textBis: number
  blinzelt: number
  zufall: () => number
  gewunken: number
  requisit: Requisit | null
}

export class Alltag {
  readonly leute = new Map<string, Mensch>()
  private readonly plan: Plan
  private readonly netz: Wegenetz
  private readonly gespraeche: readonly string[][]
  private zeit = 0
  private belegt = new Map<Ort, string>()
  private zufall = zufallAus(String(Math.random()))
  private naechsteBesprechung = 25
  /** Laufendes Spiel: die beiden Personen, zwischen denen der Ball fliegt. */
  spiel: [Mensch, Mensch] | null = null

  constructor(plan: Plan, netz: Wegenetz, gespraeche: readonly string[][]) {
    this.plan = plan
    this.netz = netz
    this.gespraeche = gespraeche
  }

  dazu(id: string, teile: Figurteile, rollt: boolean) {
    const tisch = this.plan.tische.get(id)
    if (!tisch) return
    const m: Mensch = {
      id, teile, rollt, tisch, x: tisch.x, z: tisch.z, blick: 0, schritte: [], jetzt: null, rest: 0, weg: [], gegangen: 0,
      takt: this.zufall() * 100, sitz: rollt ? 0.44 : (tisch.sitz ?? 0), ort: null, vergeben: false, text: null, textBis: 0,
      blinzelt: this.zufall() * 4, zufall: zufallAus(id + this.zufall()), gewunken: 0, requisit: null,
    }
    this.leute.set(id, m)
  }

  /** Verteilt alle so, als liefe der Tag schon länger. */
  beginne() {
    for (const m of this.leute.values()) {
      const wurf = m.zufall()
      const arten: Ortsart[] = ["besprechung", "besprechung", "sofa", "sofa", "stehtisch", "kaffee", "regal", "tafel", "pflanze"]
      const ort = wurf < 0.38 ? this.frei(m, arten[Math.floor(m.zufall() * arten.length)]!) : null
      if (ort) {
        this.nimm(m, ort)
        m.x = ort.x
        m.z = ort.z
        m.blick = ort.blick
        m.schritte = [...this.amOrt(m, ort, 6 + m.zufall() * 14), ...this.heim(m)]
      } else m.schritte = [this.arbeiten(m, 3 + m.zufall() * 22)]
      this.weiter(m)
      this.stelle(m, 1)
    }
  }

  /** Neue Figur, zum Beispiel nach dem Baukasten. Position und Tätigkeit bleiben. */
  tausche(id: string, teile: Figurteile, rollt: boolean) {
    const m = this.leute.get(id)
    if (!m) return
    m.teile = teile
    m.rollt = rollt
    this.stelle(m, 1)
  }

  winke(id: string) {
    const m = this.leute.get(id)
    if (m) m.gewunken = 1.8
  }

  schritt(dt: number) {
    this.zeit += dt
    if (this.zeit > this.naechsteBesprechung) this.besprechung()
    for (const m of this.leute.values()) {
      if (m.jetzt?.typ === "gehe") this.gehe(m, dt)
      else {
        m.rest -= dt
        if (m.rest <= 0) this.weiter(m)
      }
      if (m.text && this.zeit > m.textBis) m.text = null
      this.stelle(m, dt)
    }
    if (this.spiel?.some((m) => m.jetzt?.typ !== "tue" || m.jetzt.haltung !== "tischtennis")) this.spiel = null
  }

  /* ---------- Schritte ---------- */

  private weiter(m: Mensch) {
    for (let i = 0; i < 12; i++) {
      const s = m.schritte.shift()
      if (!s) {
        this.denkeAus(m)
        continue
      }
      m.jetzt = s
      if (s.typ === "dann") {
        s.tun()
        continue
      }
      m.requisit = s.mit ?? null
      if (s.typ === "gehe") {
        m.weg = this.netz.weg(m, s.ziel).slice(1)
        // Die letzte Strecke führt vom Weg auf den Platz, auch wenn dort ein Stuhl im Weg steht.
        return
      }
      if (s.platz) {
        m.x = s.platz.x
        m.z = s.platz.z
      }
      m.rest = s.dauer
      return
    }
    m.jetzt = { typ: "tue", haltung: "denken", dauer: 2 }
    m.rest = 2
  }

  private gehe(m: Mensch, dt: number) {
    let strecke = TEMPO * dt
    while (strecke > 0) {
      const ziel = m.weg[0]
      if (!ziel) return this.weiter(m)
      const dx = ziel.x - m.x
      const dz = ziel.z - m.z
      const d = Math.hypot(dx, dz)
      if (d > 0.02) m.blick = dreheZu(m.blick, RICHTUNG(dx, dz), dt * 9)
      if (d <= strecke) {
        m.x = ziel.x
        m.z = ziel.z
        strecke -= d
        m.gegangen += d
        m.weg.shift()
      } else {
        m.x += (dx / d) * strecke
        m.z += (dz / d) * strecke
        m.gegangen += strecke
        strecke = 0
      }
    }
  }

  private arbeiten(m: Mensch, dauer: number): Schritt {
    const w = m.zufall()
    const haltung: Haltung = w < 0.66 ? "tippen" : w < 0.8 ? "denken" : w < 0.88 ? "trinken" : w < 0.94 ? "strecken" : "telefonieren"
    const mit = haltung === "trinken" ? "tasse" : haltung === "telefonieren" ? "handy" : undefined
    return { typ: "tue", haltung, platz: m.tisch, dauer, ...(mit ? { mit } : {}) }
  }

  private heim(m: Mensch, mit?: Requisit): Schritt[] {
    return [
      { typ: "dann", tun: () => this.gibFrei(m) },
      { typ: "gehe", ziel: m.tisch, ...(mit ? { mit } : {}) },
      this.arbeiten(m, 7 + m.zufall() * 9),
      this.arbeiten(m, 6 + m.zufall() * 14),
      this.arbeiten(m, 5 + m.zufall() * 12),
    ]
  }

  private denkeAus(m: Mensch) {
    m.vergeben = false
    this.gibFrei(m)
    const w = m.zufall()
    if (w < 0.24) return this.plaudern(m)
    if (w < 0.3) return this.tischtennis(m)
    if (w < 0.44) return this.aufraeumen(m)
    const art: Ortsart = w < 0.58 ? "kaffee" : w < 0.66 ? "pflanze" : w < 0.72 ? "drucker" : w < 0.78 ? "regal" : w < 0.85 ? "sofa" : w < 0.91 ? "tafel" : w < 0.95 ? "telefon" : "wasser"
    const ort = this.frei(m, art)
    if (!ort) return void m.schritte.push(this.arbeiten(m, 6 + m.zufall() * 8))
    this.nimm(m, ort)
    m.schritte.push({ typ: "gehe", ziel: ort, ort, ...(art === "pflanze" ? { mit: "kanne" as const } : {}) }, ...this.amOrt(m, ort, 5 + m.zufall() * 6))
    if (art === "kaffee") {
      const tisch = m.zufall() < 0.55 ? this.frei(m, "stehtisch") : null
      if (tisch) {
        m.schritte.push(
          { typ: "dann", tun: () => { this.gibFrei(m); this.nimm(m, tisch) } },
          { typ: "gehe", ziel: tisch, mit: "tasse" },
          ...this.amOrt(m, tisch, 9 + m.zufall() * 9),
        )
        this.belegt.set(tisch, m.id)
      }
      m.schritte.push(...this.heim(m, "tasse"))
    } else m.schritte.push(...this.heim(m, art === "drucker" ? "blatt" : art === "regal" ? "buch" : art === "pflanze" ? "kanne" : undefined))
  }

  private amOrt(m: Mensch, ort: Ort, dauer: number): Schritt[] {
    const tue = (haltung: Haltung, mit?: Requisit, d = dauer): Schritt => ({ typ: "tue", haltung, platz: ort, dauer: d, ...(mit ? { mit } : {}) })
    switch (ort.art) {
      case "besprechung":
        return [tue(m.zufall() < 0.4 ? "reden" : "zuhoeren", undefined, dauer / 2), tue(m.zufall() < 0.4 ? "reden" : "zuhoeren", undefined, dauer / 2)]
      case "sofa":
        return [tue("lesen", "buch", dauer * 1.4)]
      case "kaffee":
        return [tue("bedienen", undefined, 4), tue("bedienen", "tasse", 1.2)]
      case "wasser":
      case "drucker":
        return [tue("bedienen", undefined, 4.5)]
      case "stehtisch":
        return [tue("trinken", "tasse")]
      case "regal":
        return [tue("bedienen", undefined, 3), tue("lesen", "buch", 5)]
      case "pflanze":
        return [tue("giessen", "kanne", 4)]
      case "tafel":
        return [tue("zeigen", undefined, dauer)]
      case "telefon":
        return [tue("telefonieren", "handy", dauer + 4)]
      case "tischtennis":
        return [tue("tischtennis", "schlaeger", dauer + 10)]
    }
  }

  private plaudern(m: Mensch) {
    const da = [...this.leute.values()].filter((a) => a !== m && !a.vergeben && a.jetzt?.typ === "tue" && !a.ort)
    const partner = da.sort((a, b) => abstand(a, m) - abstand(b, m))[Math.floor(m.zufall() ** 1.6 * Math.min(da.length, 9))]
    if (!partner) return void m.schritte.push(this.arbeiten(m, 6 + m.zufall() * 8))
    m.vergeben = true
    partner.vergeben = true
    const seite = m.zufall() < 0.5 ? -1 : 1
    const stelle: Platz = { x: partner.tisch.x + seite * 0.86, z: partner.tisch.z + 0.12, blick: -seite * (Math.PI / 2) }
    // Die angesprochene Person arbeitet weiter, bis der Besuch da ist.
    partner.schritte = [{ typ: "tue", haltung: "tippen", platz: partner.tisch, dauer: 45 }]
    partner.rest = 0
    m.schritte.push(
      { typ: "gehe", ziel: stelle },
      {
        typ: "dann",
        tun: () => {
          // Nach einem sehr weiten Weg ist die andere Person vielleicht schon aufgestanden.
          if (partner.ort || partner.jetzt?.typ !== "tue" || abstand(partner, partner.tisch) > 0.1) {
            m.vergeben = false
            m.schritte = this.heim(m)
            return
          }
          const saetze = this.gespraeche[Math.floor(this.zufall() * this.gespraeche.length)] ?? []
          const dauer = 4 + Math.max(2, saetze.length) * 3
          partner.schritte = [
            { typ: "tue", haltung: "zuhoeren", platz: { ...partner.tisch, blick: seite * 0.95 }, dauer },
            { typ: "dann", tun: () => { partner.vergeben = false } },
            this.arbeiten(partner, 5 + m.zufall() * 10),
          ]
          this.weiter(partner)
          m.schritte = [{ typ: "tue", haltung: "reden", platz: stelle, dauer }, { typ: "dann", tun: () => { m.vergeben = false } }, ...this.heim(m)]
          saetze.forEach((text, i) => this.sage(i % 2 ? partner : m, text, 0.5 + i * 3))
        },
      },
    )
  }

  private wartend: { m: Mensch; text: string; ab: number }[] = []
  private sage(m: Mensch, text: string, in_: number) {
    this.wartend.push({ m, text, ab: this.zeit + in_ })
  }
  /** Spricht aus, was fällig ist. Höchstens zwei Blasen zugleich, sonst wird es unruhig. */
  sprich() {
    this.wartend = this.wartend.filter(({ m, text, ab }) => {
      if (this.zeit < ab) return true
      const offen = [...this.leute.values()].filter((a) => a.text).length
      if (this.leute.get(m.id) === m && offen < 2) {
        m.text = text
        m.textBis = this.zeit + 2.9
      }
      return false
    })
  }

  private aufraeumen(m: Mensch) {
    const w = m.zufall()
    if (w < 0.4) {
      const ziel = this.frei(m, m.zufall() < 0.5 ? "regal" : "drucker")
      if (ziel) {
        this.nimm(m, ziel)
        m.schritte.push({ typ: "gehe", ziel, mit: "kiste" }, { typ: "tue", haltung: "bedienen", platz: ziel, dauer: 4 }, ...this.heim(m))
        return
      }
    }
    if (w < 0.65) {
      const tisch = this.frei(m, "stehtisch")
      if (tisch) {
        this.nimm(m, tisch)
        m.schritte.push({ typ: "gehe", ziel: tisch, mit: "lappen" }, { typ: "tue", haltung: "wischen", platz: tisch, dauer: 6, mit: "lappen" }, ...this.heim(m))
        return
      }
    }
    const p = this.netz.freierPunkt(m.zufall)
    const hier: Platz = { ...p, blick: m.zufall() * 6 }
    m.schritte.push({ typ: "gehe", ziel: hier, mit: "besen" }, { typ: "tue", haltung: "fegen", platz: hier, dauer: 7, mit: "besen" }, ...this.heim(m))
  }

  private tischtennis(m: Mensch) {
    const orte = this.plan.orte.filter((o) => o.art === "tischtennis" && !this.belegt.has(o))
    const gegner = [...this.leute.values()].find((a) => a !== m && !a.vergeben && !a.ort && a.jetzt?.typ === "tue")
    if (orte.length < 2 || !gegner) return void m.schritte.push(this.arbeiten(m, 6 + m.zufall() * 8))
    const da = new Set<Mensch>()
    ;[m, gegner].forEach((p, i) => {
      const ort = orte[i]!
      p.vergeben = true
      this.nimm(p, ort)
      p.schritte = [
        { typ: "gehe", ziel: ort, mit: "schlaeger" },
        {
          typ: "dann",
          tun: () => {
            const wartet = p === m ? gegner : m
            // Hat die andere Person das Warten aufgegeben, geht auch diese wieder.
            if (da.has(wartet) && (wartet.ort?.art !== "tischtennis" || wartet.jetzt?.typ !== "tue")) {
              p.vergeben = false
              p.schritte = this.heim(p)
              return
            }
            da.add(p)
            // Wer zuerst da ist, wartet. Sind beide da, beginnt das Spiel.
            if (da.size < 2) p.schritte = [{ typ: "tue", haltung: "zuhoeren", platz: ort, dauer: 40, mit: "schlaeger" }, { typ: "dann", tun: () => { p.vergeben = false } }, ...this.heim(p)]
            else {
              for (const q of [m, gegner]) {
                q.schritte = [{ typ: "tue", haltung: "tischtennis", platz: q.ort ?? ort, dauer: 18, mit: "schlaeger" }, { typ: "dann", tun: () => { q.vergeben = false } }, ...this.heim(q)]
                if (q !== p) this.weiter(q)
              }
              this.spiel = [m, gegner]
            }
          },
        },
      ]
      if (p !== m) this.weiter(p)
    })
  }

  private besprechung() {
    this.naechsteBesprechung = this.zeit + 55 + this.zufall() * 40
    const frei = [...this.leute.values()].filter((m) => !m.vergeben && !m.ort && m.jetzt?.typ === "tue")
    const anzahl = Math.min(6, Math.floor(frei.length * 0.45))
    if (anzahl < 2) return
    for (const m of frei.sort(() => this.zufall() - 0.5).slice(0, anzahl)) {
      const ort = this.frei(m, "besprechung")
      if (!ort) return
      this.nimm(m, ort)
      m.schritte = [{ typ: "gehe", ziel: ort }, ...this.amOrt(m, ort, 14 + m.zufall() * 6), ...this.amOrt(m, ort, 12), ...this.heim(m)]
      this.weiter(m)
    }
  }

  private frei(m: Mensch, art: Ortsart): Ort | null {
    const orte = this.plan.orte.filter((o) => o.art === art && !this.belegt.has(o) && (!m.rollt || o.sitz === undefined))
    return orte[Math.floor(m.zufall() * orte.length)] ?? null
  }
  private nimm(m: Mensch, ort: Ort) {
    this.gibFrei(m)
    this.belegt.set(ort, m.id)
    m.ort = ort
  }
  private gibFrei(m: Mensch) {
    for (const [ort, wer] of this.belegt) if (wer === m.id) this.belegt.delete(ort)
    m.ort = null
  }

  /* ---------- Körperhaltung ---------- */

  private stelle(m: Mensch, dt: number) {
    const { teile: t } = m
    m.takt += dt
    const z = m.takt
    const s = m.jetzt
    const laeuft = s?.typ === "gehe"
    const haltung = s?.typ === "tue" ? s.haltung : null
    const platz = s?.typ === "tue" ? s.platz : undefined
    if (platz) m.blick = dreheZu(m.blick, platz.blick, dt * 7)

    const sitzZiel = m.rollt ? 0.44 : laeuft ? 0 : (platz?.sitz ?? 0)
    m.sitz = naehere(m.sitz, sitzZiel, dt * 9)
    const sitzt = m.sitz > 0.12
    const anteil = Math.min(1, m.sitz / 0.3)

    t.gruppe.position.set(m.x, 0, m.z)
    t.gruppe.rotation.y = m.blick
    t.gruppe.scale.setScalar(GROESSE)

    const gang = m.gegangen * 5.4
    const schwung = laeuft && !m.rollt ? Math.sin(gang) : 0
    const atem = Math.sin(z * 1.7) * 0.006
    t.leib.position.y = anteil * (m.sitz / GROESSE - HUEFTE + 0.08) + (laeuft && !m.rollt ? Math.abs(Math.cos(gang)) * 0.035 : 0) + atem
    const beine = -anteil * 1.5
    ziele(t.beinL, beine + schwung * 0.62, 0, dt)
    ziele(t.beinR, beine - schwung * 0.62, 0, dt)

    let [lx, lz, rx, rz] = [-schwung * 0.55, 0, schwung * 0.55, 0]
    let [kx, ky, kz] = [0, Math.sin(z * 0.37) * 0.1, 0]
    let neigung = laeuft ? 0.05 : 0
    if (m.rollt && laeuft) {
      lx = -0.5 + Math.sin(gang) * 0.45
      rx = lx
      neigung = 0.09
    }
    if (sitzt && !laeuft) [lx, rx] = [-0.5, -0.5]
    switch (haltung) {
      case "tippen":
        lx = -1.12 + Math.sin(z * 13) * 0.045
        rx = -1.12 + Math.sin(z * 11 + 2) * 0.045
        ;[lz, rz] = [0.16, -0.16]
        kx = Math.sin(z * 0.6) * 0.03
        neigung = 0.06
        break
      case "denken":
        ;[rx, rz, lx] = [-2.1, -0.38, -0.7]
        kx = -0.08
        kz = 0.1 + Math.sin(z * 0.8) * 0.05
        break
      case "strecken": {
        const auf = Math.sin(Math.min(1, (z % 5) / 2.5) * Math.PI)
        lx = rx = -0.6 - auf * 2.3
        ;[lz, rz] = [-auf * 0.3, auf * 0.3]
        kx = -auf * 0.25
        break
      }
      case "trinken": {
        const schluck = Math.max(0, Math.sin(z * 0.9)) ** 3
        rx = -0.95 - schluck * 1.05
        rz = -0.1 - schluck * 0.25
        kx = -schluck * 0.16
        break
      }
      case "telefonieren":
        ;[rx, rz] = [-2.35, -0.15]
        ky += Math.sin(z * 0.9) * 0.2
        lx = -0.4 + Math.sin(z * 2.3) * 0.25
        break
      case "reden":
        lx = -0.75 + Math.sin(z * 3.1) * 0.35
        rx = -0.85 + Math.sin(z * 2.3 + 1) * 0.4
        kx = Math.sin(z * 4) * 0.05
        kz = Math.sin(z * 1.9) * 0.05
        break
      case "zuhoeren":
        kx = Math.max(0, Math.sin(z * 2.6)) * 0.11
        kz = 0.06
        break
      case "bedienen":
        rx = -1.35 + Math.sin(z * 3.4) * 0.22
        lx = -1.1 + Math.sin(z * 2.7) * 0.15
        kx = 0.16
        break
      case "giessen":
        rx = -1.05 + Math.sin(z * 1.4) * 0.08
        kx = 0.2
        neigung = 0.1
        break
      case "lesen":
        ;[lx, rx, lz, rz] = [-1.2, -1.2, 0.3, -0.3]
        kx = 0.25
        ky = Math.sin(z * 1.1) * 0.1
        break
      case "fegen": {
        const f = Math.sin(z * 3.2)
        ;[lx, rx] = [-0.95 + f * 0.25, -0.8 + f * 0.25]
        ;[lz, rz] = [0.35, -0.2]
        neigung = 0.13
        kx = 0.18
        break
      }
      case "wischen":
        rx = -1.25 + Math.cos(z * 4.4) * 0.16
        rz = Math.sin(z * 4.4) * 0.38
        neigung = 0.12
        kx = 0.2
        break
      case "zeigen":
        rx = -1.75 + Math.sin(z * 1.3) * 0.3
        rz = 0.1 + Math.sin(z * 0.9) * 0.2
        break
      case "tischtennis": {
        const schlag = Math.sin(z * 4.6 + (m === this.spiel?.[1] ? Math.PI : 0))
        rx = -1.05 - Math.max(0, schlag) * 0.55
        rz = -schlag * 0.55
        lx = -0.45
        neigung = 0.1
        break
      }
    }
    if (m.requisit === "kiste") [lx, rx, lz, rz] = [-1.35, -1.35, 0.12, -0.12]
    if (laeuft && (m.requisit === "tasse" || m.requisit === "blatt" || m.requisit === "buch" || m.requisit === "handy")) rx = -1.05
    if (m.gewunken > 0) {
      m.gewunken -= dt
      rx = -2.75
      rz = 0.25 + Math.sin(z * 11) * 0.32
      kx = -0.05
      kz = 0.08
    }
    // Die Kamera schaut von oben, deshalb tragen alle den Kopf etwas höher als in echt.
    kx -= 0.17
    ziele(t.armL, lx, lz, dt)
    ziele(t.armR, rx, rz, dt)
    const weich = 1 - Math.exp(-dt * 8)
    t.kopf.rotation.x += (kx - t.kopf.rotation.x) * weich
    t.kopf.rotation.y += (ky - t.kopf.rotation.y) * weich
    t.kopf.rotation.z += (kz - t.kopf.rotation.z) * weich
    t.leib.rotation.x += (neigung - t.leib.rotation.x) * weich

    m.blinzelt -= dt
    const zu = m.blinzelt < 0
    for (const lid of t.lider) lid.visible = zu
    if (m.blinzelt < -0.12) m.blinzelt = 2 + m.zufall() * 4
  }
}

/** Unterarm und Bein haben kein eigenes Gelenk, die Bewegung kommt aus Schulter und Hüfte. */
function ziele(g: THREE.Object3D, x: number, z: number, dt: number) {
  const weich = 1 - Math.exp(-dt * 14)
  g.rotation.x += (x - g.rotation.x) * weich
  g.rotation.z += (z - g.rotation.z) * weich
}

const naehere = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, t)
const abstand = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

export function dreheZu(von: number, nach: number, t: number) {
  const d = ((nach - von + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
  return von + d * Math.min(1, t)
}
