import * as THREE from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import type { Avatar } from "./avatar"
import { bartmaske } from "./bart"
import { halsweite, KOPFMASS } from "./koerper"
import { klemme, mischRgb, mix, rausch, rgb, weich, wurf, type Flaeche, type Rgb } from "./kopf"

/** Wie fein gebaut wird: 0 für die Figur im Büro, 1 für kleine Bilder, 2 für das große Modell im Baukasten. */
export type Feinheit = 0 | 1 | 2

/** Sammelt Dreiecke mit Farbe je Ecke und Glanz (Rauheit) zu einem Gitter. */
export class Netz {
  readonly orte: number[] = []
  readonly normalen: number[] = []
  readonly farben: number[] = []
  readonly rau: number[] = []
  readonly index: number[] = []

  get anzahl() {
    return this.orte.length / 3
  }

  ecke(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: Rgb, rau = 0.6): number {
    this.orte.push(x, y, z)
    this.normalen.push(nx, ny, nz)
    this.farben.push(c[0], c[1], c[2])
    this.rau.push(rau)
    return this.orte.length / 3 - 1
  }

  /**
   * Gitter aus `spalten` × `reihen` Punkten. Normalen entstehen aus den Nachbarn. `rund` schließt die Spalten,
   * `ohne` lässt Dreiecke weg, sobald eine Ecke den Wert `true` hat, mit `alle` erst bei allen dreien.
   */
  gitter(spalten: number, reihen: number, punkt: (i: number, j: number, ziel: THREE.Vector3) => void, farbe: (i: number, j: number, p: THREE.Vector3) => Rgb, { rund = false, rau = 0.6, ohne, alle = false, kehre = false }: { rund?: boolean; rau?: number; ohne?: (i: number, j: number, p: THREE.Vector3) => boolean; alle?: boolean; kehre?: boolean } = {}) {
    const p = new Float32Array(spalten * reihen * 3)
    const n = new Float32Array(spalten * reihen * 3)
    const v = new THREE.Vector3()
    const weg = ohne ? new Uint8Array(spalten * reihen) : null
    for (let i = 0; i < spalten; i++)
      for (let j = 0; j < reihen; j++) {
        punkt(i, j, v)
        v.toArray(p, (i * reihen + j) * 3)
        if (weg && ohne!(i, j, v)) weg[i * reihen + j] = 1
      }
    const dreiecke: number[] = []
    const breite = rund ? spalten : spalten - 1
    const A = new THREE.Vector3()
    const B = new THREE.Vector3()
    const C = new THREE.Vector3()
    const eck = (a: number, b: number, c: number) => {
      A.fromArray(p, a * 3)
      B.fromArray(p, b * 3).sub(A)
      C.fromArray(p, c * 3).sub(A)
      B.cross(C)
      if (B.lengthSq() < 1e-18) return
      for (const e of [a, b, c]) {
        n[e * 3]! += B.x
        n[e * 3 + 1]! += B.y
        n[e * 3 + 2]! += B.z
      }
      if (!weg || !(alle ? weg[a] && weg[b] && weg[c] : weg[a] || weg[b] || weg[c])) dreiecke.push(a, b, c)
    }
    for (let i = 0; i < breite; i++)
      for (let j = 0; j < reihen - 1; j++) {
        const a = i * reihen + j
        const b = ((i + 1) % spalten) * reihen + j
        if (kehre) {
          eck(a, b, a + 1)
          eck(b, b + 1, a + 1)
        } else {
          eck(a, a + 1, b)
          eck(b, a + 1, b + 1)
        }
      }
    const start = this.anzahl
    for (let i = 0; i < spalten; i++)
      for (let j = 0; j < reihen; j++) {
        const e = i * reihen + j
        v.fromArray(n, e * 3).normalize()
        A.fromArray(p, e * 3)
        this.ecke(A.x, A.y, A.z, v.x, v.y, v.z, farbe(i, j, A), rau)
      }
    for (const d of dreiecke) this.index.push(start + d)
  }

  /** Fertige Form einfügen, einfarbig oder mit Farbfunktion. */
  form(geo: THREE.BufferGeometry, ort: [number, number, number], farbe: Rgb | ((p: THREE.Vector3) => Rgb), { rot, skala, rau = 0.6 }: { rot?: [number, number, number]; skala?: [number, number, number]; rau?: number } = {}) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...ort), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0]))), new THREE.Vector3(...(skala ?? [1, 1, 1])))
    this.lege(geo, m, farbe, rau)
  }

  lege(geo: THREE.BufferGeometry, m: THREE.Matrix4, farbe: Rgb | ((p: THREE.Vector3) => Rgb), rau = 0.6) {
    const p = geo.attributes.position!
    const n = geo.attributes.normal!
    const nm = new THREE.Matrix3().getNormalMatrix(m)
    const a = new THREE.Vector3()
    const b = new THREE.Vector3()
    const start = this.anzahl
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i).applyMatrix4(m)
      b.fromBufferAttribute(n, i).applyMatrix3(nm).normalize()
      this.ecke(a.x, a.y, a.z, b.x, b.y, b.z, typeof farbe === "function" ? farbe(a) : farbe, rau)
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.index.push(start + geo.index.getX(i))
    else for (let i = 0; i < p.count; i++) this.index.push(start + i)
    geo.dispose()
  }

  /**
   * Schlauch entlang einer Bahn. `quer` gibt Halbachsen je Stelle: Breite und Dicke. Für Strähnen, Zöpfe,
   * Bartspitzen, Finger, Brillenbügel.
   */
  schlauch(bahn: (t: number) => THREE.Vector3, quer: (t: number, w: number) => [number, number], farbe: (t: number, w: number) => Rgb, { schritte = 10, seiten = 8, oben = new THREE.Vector3(0, 0, 1), rau = 0.6 }: { schritte?: number; seiten?: number; oben?: THREE.Vector3; rau?: number } = {}) {
    const mitte: THREE.Vector3[] = []
    const ex: THREE.Vector3[] = []
    const ey: THREE.Vector3[] = []
    for (let j = 0; j <= schritte; j++) {
      const t = j / schritte
      const p = bahn(t)
      const r = bahn(Math.min(1, t + 0.01)).clone().sub(bahn(Math.max(0, t - 0.01))).normalize()
      const x = oben.clone().cross(r)
      if (x.lengthSq() < 1e-6) x.set(1, 0, 0)
      x.normalize()
      mitte.push(p.clone())
      ex.push(x)
      ey.push(r.clone().cross(x).normalize())
    }
    this.gitter(seiten, schritte + 3, (i, j, v) => {
      // Vorn und hinten schließt je ein Punkt den Schlauch.
      const k = klemme(j - 1, 0, schritte)
      const t = k / schritte
      const w = (i / seiten) * Math.PI * 2
      const [b, d] = j === 0 || j === schritte + 2 ? [0, 0] : quer(t, w)
      v.copy(mitte[k]!).addScaledVector(ex[k]!, Math.cos(w) * b).addScaledVector(ey[k]!, Math.sin(w) * d)
    }, (i, j) => farbe(klemme((j - 1) / schritte), (i / seiten) * Math.PI * 2), { rund: true, rau, kehre: true })
  }

  /** Ein einzelnes Haar: dreieckiger Schlauch mit Spitze, wenige Ecken. */
  haar(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, dick: number, farbe: Rgb, schritte = 3) {
    const kurve = new THREE.QuadraticBezierCurve3(a, b, c)
    this.schlauch((t) => kurve.getPoint(t), (t) => [dick * (1 - t * 0.85), dick * (1 - t * 0.85)], () => farbe, { schritte, seiten: 3, rau: 0.55 })
  }

  fertig(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.orte, 3))
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.normalen, 3))
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.farben, 3))
    g.setAttribute("rau", new THREE.Float32BufferAttribute(this.rau, 1))
    g.setIndex(this.index)
    return g
  }
}

const HAUTRAU = 0.6

/** Schädelgitter: vorn und um Augen, Nase und Mund dichter als am Hinterkopf. */
export function kopfgitter(k: Flaeche, fein: Feinheit) {
  const spalten = [52, 104, 190][fein]!
  const reihen = [40, 78, 140][fein]!
  const vorn = 0.4
  const g = 0.07
  const v = new THREE.Vector3()
  return {
    spalten,
    reihen,
    phi: (i: number) => {
      const u = (i / spalten) * 2 - 1
      return 180 * (vorn * u + (1 - vorn) * u ** 3)
    },
    theta: (j: number) => {
      const t = j / (reihen - 1)
      return 180 * (t - g * (Math.sin(2 * Math.PI * (t - 0.64)) + Math.sin(2 * Math.PI * 0.64)))
    },
    punkt(phi: number, theta: number, ziel: THREE.Vector3) {
      k.schaedel(phi, theta, v)
      if (v.z > 0) v.z = k.tiefe(v.x, v.y)
      ziel.copy(v)
    },
  }
}

export function baueGesicht(netz: Netz, a: Avatar, k: Flaeche, fein: Feinheit) {
  const G = kopfgitter(k, fein)
  // Unter dem Bart ist die Haut dunkler. Beim Dreitagebart ist das schon alles, dazu feine Punkte.
  const maske = bartmaske(a, k)
  const bartton = mischRgb(k.haut, rgb(a.bartfarbe).map((x) => x * 0.7) as Rgb, a.bart === "stoppeln" ? 0.62 : 0.7)
  const stoppel = (c: Rgb, p: THREE.Vector3): Rgb => {
    const m = maske ? maske(p.x, p.y, p.z) : 0
    return m > 0 ? mischRgb(c, bartton, m * (a.bart === "stoppeln" ? 0.42 + 0.5 * wurf(Math.round(p.x * 900), Math.round(p.y * 900)) : 0.9)) : c
  }
  netz.gitter(
    G.spalten,
    G.reihen,
    (i, j, v) => G.punkt(G.phi(i), G.theta(j), v),
    (_i, _j, p) => stoppel(k.farbe(p.x, p.y, p.z), p),
    { rund: true, rau: HAUTRAU, ohne: (_i, _j, p) => p.z > 0.05 && (k.inAuge(p.x, p.y) < 0.3 || k.inMund(p.x, p.y) < 0.3) },
  )
  hals(netz, a, k)
  for (const s of [-1, 1]) {
    auge(netz, a, k, fein, s)
    ohr(netz, a, k, fein, s)
    braue(netz, a, k, fein, s)
    nasenloch(netz, k, s)
  }
  mund(netz, a, k, fein)
}

function hals(netz: Netz, a: Avatar, k: Flaeche) {
  const r0 = halsweite(a) / KOPFMASS
  // Im offenen Ausschnitt geht der Hals weich in die Schultern über, unter Kragen bleibt er schlank.
  const sockel = ["shirt", "ringel", "kleid", "pulli", "latz"].includes(a.oberteil) ? 0.3 : 0
  const s = 26
  const r = 14
  netz.gitter(s, r, (i, j, v) => {
    const w = (i / s) * Math.PI * 2
    const t = j / (r - 1)
    // Oben unter dem Kiefer etwas weiter, unten verschwindet er schlank im Kragen.
    const rad = r0 * (1 + 0.07 * weich(0.35, 0, t) - 0.07 * weich(0.35, 0.6, t) + sockel * weich(0.5, 0.76, t) ** 1.5 * weich(0.87, 0.79, t) * Math.sin(w) ** 2)
    // Zwei Sehnen laufen vom Ohr zum Brustbein.
    const sehne = 0.006 * Math.exp(-(((Math.abs(Math.sin(w)) - mix(0.86, 0.3, t)) / 0.16) ** 2)) * (Math.cos(w) > 0 ? weich(0.7, 0.4, t) : 0)
    // Der Hals steigt vom Rücken schräg nach vorn auf.
    v.set(Math.sin(w) * (rad + sehne), mix(-0.12, -0.52, t), Math.cos(w) * (rad * 1.02 + sehne) - mix(0.052, 0.029, weich(0, 0.5, t)))
  }, (_i, j) => mischRgb(k.haut, k.schatten, 0.34 * weich(0.75, 0.1, j / (r - 1))), { rund: true, rau: HAUTRAU })
}

function nasenloch(netz: Netz, k: Flaeche, s: number) {
  const x = s * 0.0165 * k.nase.b
  const y = k.nase.y - 0.03
  const z = k.tiefe(x, y)
  netz.form(new THREE.SphereGeometry(1, 10, 8), [x, y, z - 0.0035], mischRgb(k.schatten, [0.02, 0.008, 0.006], 0.45), { skala: [0.0085 * Math.sqrt(k.nase.b), 0.0046, 0.007], rot: [0.5, 0, s * 0.5], rau: 0.9 })
}

/* ---------- Augen ---------- */

function auge(netz: Netz, a: Avatar, k: Flaeche, fein: Feinheit, s: number) {
  const { auge: e } = k
  const um = [18, 30, 60][fein]!
  const ringe = [4, 6, 12][fein]!
  const n = new THREE.Vector3()
  const rand = mischRgb(k.haut, [0.62, 0.22, 0.18], 0.42)
  const strich = a.lider === "strich" || a.lider === "beides"
  const linie = rgb(a.lider === "beides" || a.lider === "strich" ? "#1a1312" : "#2b1d18")
  const rueck = (x: number, y: number, r: number) => e.z + Math.sqrt(Math.max(0, r * r - (Math.abs(x) - e.x) ** 2 - (y - e.y) ** 2))

  // Lider: vom Rand der Öffnung nach außen in die Haut, nach innen eine schmale Lidkante.
  const start = netz.anzahl
  for (let i = 0; i < um; i++) {
    const w = (i / um) * Math.PI * 2
    for (let j = -1; j <= ringe; j++) {
      const t = j <= 0 ? 0 : (j / ringe) ** 1.35
      const [x, y] = k.augenring(s, w, t)
      const z = j === -1 ? Math.min(k.tiefe(x, y), rueck(x, y, e.r)) - 0.004 : k.tiefe(x, y)
      k.senkrecht(x, y, n)
      let c: Rgb = j === -1 ? rand : j === 0 ? mischRgb(rand, k.farbe(x, y, z), 0.45) : k.farbe(x, y, z)
      const oben = Math.sin(w)
      // Wimpernkranz und Lidstrich als dunkle Linie am Rand.
      const dunkel = oben > -0.05 ? weich(-0.05, 0.25, oben) * (strich ? weich(0.3, 0.08, t) : 0.85 * weich(0.11, 0.0, t)) : a.lider === "natur" || a.lider === "schatten" ? 0 : 0.4 * weich(0.1, 0, t)
      if (j >= 0) c = mischRgb(c, linie, dunkel * (a.wimpern === "keine" && !strich ? 0.35 : 1))
      netz.ecke(x, y, z, n.x, n.y, n.z, c, j === -1 ? 0.25 : HAUTRAU)
    }
  }
  const h = ringe + 2
  for (let i = 0; i < um; i++)
    for (let j = 0; j < h - 1; j++) {
      const p = start + i * h + j
      const q = start + ((i + 1) % um) * h + j
      if (s > 0) netz.index.push(p, p + 1, q, q, p + 1, q + 1)
      else netz.index.push(p, q, p + 1, q, q + 1, p + 1)
    }

  // Augapfel mit Pupille, Iris, Aderrand. Die Pole der Kugel zeigen nach vorn, so liegen die Ringe um die Iris.
  const iris = rgb(a.augenfarbe)
  const hellI = mischRgb(iris, [0.9, 0.62, 0.32], 0.2).map((x) => Math.min(1, x * 1.3)) as Rgb
  const dunkelI = iris.map((x) => x * 0.3) as Rgb
  const weiss: Rgb = [0.9, 0.885, 0.865]
  const seiten = [22, 32, 72][fein]!
  // Der Apfel endet knapp außerhalb der Augenöffnung, sonst blitzt er durch die Wange.
  const ende = Math.asin(Math.min(0.97, (e.w * 1.07) / e.r)) / 0.86
  const rad = [0, 0.1, 0.17, 0.2, 0.26, 0.34, 0.42, 0.485, 0.51, 0.545, 0.6, 0.72, 0.84, 0.98, 2].map((r) => Math.min(r, ende))
  const grenze = 0.52
  const pupille = a.mund === "staunen" ? 0.2 : 0.26
  netz.gitter(seiten, rad.length, (i, j, v) => {
    const w = (i / seiten) * Math.PI * 2
    const r = rad[j]! * 0.86
    v.set(s * e.x + Math.sin(r) * Math.cos(w) * e.r, e.y + Math.sin(r) * Math.sin(w) * e.r - 0.0006, e.z + Math.cos(r) * e.r + (r < 0.47 ? 0.0022 * Math.cos((r / 0.47) * Math.PI * 0.5) : 0))
    // Der Blick geht einen Hauch nach innen, sonst wirkt er leer.
    v.x -= s * 0.0016 * weich(1.2, 0.3, r)
  }, (i, j) => {
    const w = (i / seiten) * Math.PI * 2
    const r = rad[j]!
    const oben = weich(-0.2, 0.9, Math.sin(w))
    if (r <= pupille) return [0.006, 0.005, 0.006]
    if (r < grenze) {
      const t = (r - pupille) / (grenze - pupille)
      const strahl = 0.72 + 0.56 * rausch((i / seiten) * 46 + 3, t * 2)
      let c = mischRgb(hellI, iris, weich(0.05, 0.5, t))
      c = mischRgb(c, dunkelI, weich(0.72, 1, t) * 0.9)
      // Oben liegt der Schatten des Lids, unten fängt die Iris Licht.
      const l = strahl * (1.15 - 0.62 * oben)
      return [c[0] * l, c[1] * l, c[2] * l]
    }
    const rosa = weich(0.9, 1.5, r) * 0.18
    const c = mischRgb(mischRgb(dunkelI, weiss, weich(grenze, 0.6, r)), [0.78, 0.5, 0.44], rosa)
    const l = 1 - 0.26 * oben * weich(1.5, 0.3, r) ** 0.5
    return [c[0] * l, c[1] * l, c[2] * l]
  }, { rund: true, rau: 0.12, kehre: true })

  // Tränenwinkel und Lichtpunkt.
  const [ix, iy] = k.augenring(s, Math.PI, 0)
  netz.form(new THREE.SphereGeometry(1, 8, 6), [ix + s * 0.0045, iy - 0.0005, rueck(ix + s * 0.006, iy, e.r) + 0.0004], mischRgb(rand, [0.72, 0.32, 0.27], 0.6), { skala: [0.0052, 0.0036, 0.0036], rau: 0.25 })
  const licht = (dx: number, dy: number, r: number, c: Rgb) => netz.form(new THREE.SphereGeometry(1, 10, 6), [s * e.x + dx, e.y + dy, rueck(s * e.x + dx, e.y + dy, e.r) + 0.0019], c, { skala: [r, r, 0.0012], rau: 0.1 })
  licht(-0.0115, Math.min(0.0135, e.oben * 0.46), 0.0092, [1.6, 1.6, 1.6])
  if (fein) licht(0.0125, -0.012, 0.0042, [0.85, 0.88, 0.92])

  if (fein && a.wimpern !== "keine") wimpern(netz, a, k, fein, s)
}

function wimpern(netz: Netz, a: Avatar, k: Flaeche, fein: Feinheit, s: number) {
  const dicht = a.wimpern === "voll" ? 1.55 : 1
  const lang = { kurz: 0.0085, lang: 0.0185, voll: 0.0215, keine: 0 }[a.wimpern]
  const farbe = mischRgb(rgb("#17100e"), rgb(a.haarfarbe), a.wimpern === "kurz" ? 0.25 : 0)
  const setze = (anzahl: number, unten: boolean) => {
    for (let i = 0; i < anzahl; i++) {
      const u = i / (anzahl - 1)
      const w = unten ? -mix(0.25, 2.3, u) : mix(0.1, 2.62, u)
      const [x, y] = k.augenring(s, w, 0)
      const aus = weich(1, 0.15, u)
      const l = lang * (unten ? 0.38 : mix(0.55, 1.12, aus)) * (0.85 + 0.3 * wurf(i, unten ? 7 : 3))
      const quer = s * (mix(-0.35, 0.95, aus) + 0.16 * (wurf(i, 5) - 0.5))
      const z = k.tiefe(x, y) - 0.001
      const p = new THREE.Vector3(x, y, z)
      const hoch = unten ? -1 : 1
      const m = new THREE.Vector3(x + quer * l * 0.45, y + hoch * l * 0.1, z + l * 0.75)
      const e = new THREE.Vector3(x + quer * l, y + hoch * l * 0.72, z + l * 0.92)
      netz.haar(p, m, e, (unten ? 0.0007 : 0.0019) * { kurz: 0.6, lang: 1, voll: 1.15, keine: 0 }[a.wimpern], farbe, fein === 2 ? 4 : 2)
    }
  }
  setze(Math.round((fein === 2 ? 17 : 11) * dicht), false)
  if (fein === 2) setze(Math.round(9 * dicht), true)
}

function braue(netz: Netz, a: Avatar, k: Flaeche, fein: Feinheit, s: number) {
  if (a.brauen === "keine") return
  const stil = {
    sanft: { bogen: 0.012, neigung: -0.001, dick: 0.0105, knick: 0.6 },
    gerade: { bogen: 0.006, neigung: -0.002, dick: 0.0115, knick: 0.6 },
    hoch: { bogen: 0.017, neigung: -0.002, dick: 0.009, knick: 0.62 },
    kantig: { bogen: 0.019, neigung: 0.008, dick: 0.0115, knick: 0.68 },
    buschig: { bogen: 0.01, neigung: 0.002, dick: 0.0175, knick: 0.6 },
    duenn: { bogen: 0.017, neigung: 0.003, dick: 0.0058, knick: 0.62 },
  }[a.brauen]
  const dick = stil.dick * (1 + (a.brauenstaerke - 50) / 50 * 0.45)
  const freude = k.mf.freude
  const hoch = k.auge.y + 0.082 + ((a.brauenhoehe - 50) / 50) * 0.016 + (a.mund === "staunen" ? 0.02 : 0) + freude * 0.004 - k.af.tief * 0.6
  const kante = a.brauen === "kantig" ? 1.6 : 1
  const mitte = (t: number): [number, number] => {
    const q = t < stil.knick ? Math.sin((t / stil.knick) * Math.PI * 0.5) ** kante : 1 - ((t - stil.knick) / (1 - stil.knick)) ** 1.7 * 1.45
    const ernst = a.mund === "ernst" ? -0.007 * (1 - t) : 0
    return [k.auge.x - 0.06 + t * 0.134, hoch + stil.bogen * q + stil.neigung * t + ernst]
  }
  const halb = (t: number) => dick * weich(-0.12, 0.2, t) * (t < 0.5 ? 1 : 1 - 0.86 * ((t - 0.5) / 0.5) ** 1.3)
  const f = mischRgb(rgb(a.haarfarbe), rgb("#2b1d16"), 0.42)
  // Grund: ein flacher Streifen, auf dem die Härchen sitzen.
  const reihen = 5
  const spalten = [9, 14, 26][fein]!
  const staerke = fein ? 0.0032 : 0.0042
  netz.gitter(spalten, reihen, (i, j, v) => {
    const t = i / (spalten - 1)
    const [x, y] = mitte(t)
    const q = (j / (reihen - 1)) * 2 - 1
    const yy = y + q * halb(t)
    v.set(s * x, yy, k.tiefe(x, yy) + staerke * (1 - q * q) - 0.0008)
  }, (i, j) => (fein ? mischRgb(f, k.haut, 0.06 + 0.4 * weich(0.16, 0, i / (spalten - 1)) + (j === 0 || j === reihen - 1 ? 0.22 : 0)) : f), { rau: 0.7, kehre: s < 0 })
  if (!fein) return
  const anzahl = Math.round((fein === 2 ? 110 : 30) * (0.55 + dick / 0.02))
  for (let i = 0; i < anzahl; i++) {
    const t = (i + wurf(i, 1)) / anzahl
    const q = wurf(i, 2) * 2 - 1
    const [x, y] = mitte(t)
    const x0 = x + (wurf(i, 3) - 0.5) * 0.004
    const y0 = y + q * halb(t) * 0.7
    // Innen wachsen die Härchen nach oben, nach außen legen sie sich zur Seite.
    const w = mix(1.25, -0.28, weich(0, 0.55, t)) - q * 0.5
    const l = (a.brauen === "buschig" ? 0.015 : 0.0085) * (0.75 + wurf(i, 4) * 0.5) * mix(1, 0.75, t)
    const x1 = x0 + Math.cos(w) * l
    const y1 = y0 + Math.sin(w) * l
    const p = (px: number, py: number, h: number) => new THREE.Vector3(s * px, py, k.tiefe(px, py) + h)
    const ton = 0.9 + wurf(i, 6) * 0.22
    netz.haar(p(x0, y0, 0.0002), p((x0 + x1) / 2, (y0 + y1) / 2, 0.0042), p(x1, y1, 0.0026), fein === 2 ? 0.00082 : 0.0013, [f[0] * ton, f[1] * ton, f[2] * ton], 2)
  }
}

/* ---------- Mund ---------- */

function mund(netz: Netz, a: Avatar, k: Flaeche, fein: Feinheit) {
  const um = [32, 48, 104][fein]!
  const ringe = [6, 10, 20][fein]!
  const offen = k.mf.unten > 0
  const n = new THREE.Vector3()
  const innen = mischRgb(k.lippen, [0.2, 0.03, 0.03], 0.62)
  const lippenrau = a.lippenstift === "matt" ? 0.42 : 0.34
  const start = netz.anzahl
  for (let i = 0; i < um; i++) {
    const w = ((i + 0.0) / um) * Math.PI * 2
    for (let j = -2; j <= ringe; j++) {
      const t = j <= 0 ? 0 : (j / ringe) ** 1.15
      const [x, y] = k.mundring(w, t)
      const z = k.tiefe(x, y) - (j === -2 ? 0.024 : j === -1 ? 0.007 : 0)
      k.senkrecht(x, y, n)
      if (j < 0) n.y -= Math.sign(Math.sin(w)) * 1.4
      n.normalize()
      let c = j < 0 ? innen : k.farbe(x, y, z)
      if (j === 0) c = mischRgb(c, innen, offen ? 0.35 : 0.85)
      if (j === 1 && !offen) c = mischRgb(c, innen, 0.25)
      const [lx] = [Math.abs(x) / k.mund.w]
      const lippe = t * (fein === 2 ? 1 : 1) < 0.52 && lx < 1
      netz.ecke(x, y, z, n.x, n.y, n.z, c, lippe ? lippenrau : HAUTRAU)
    }
  }
  const h = ringe + 3
  for (let i = 0; i < um; i++)
    for (let j = 0; j < h - 1; j++) {
      const p = start + i * h + j
      const q = start + ((i + 1) % um) * h + j
      netz.index.push(p, p + 1, q, q, p + 1, q + 1)
    }
  if (!offen) return

  const { mund: m, mf } = k
  const tiefe0 = k.tiefe(0, k.linie(0) + mf.oben + m.oben * 0.5)
  const tiefe1 = k.tiefe(0, k.linie(0) - mf.unten - 0.004)
  // Mundhöhle: der Rand der Öffnung läuft nach hinten und schließt sich dort.
  netz.gitter(um, 4, (i, j, v) => {
    const [x, y] = k.mundring((i / um) * Math.PI * 2, 0)
    const zu = [1, 1.04, 0.9, 0][j]!
    const my = k.linie(0) + (mf.oben - mf.unten) / 2
    v.set(x * zu, my + (y - my) * zu, mix(k.tiefe(x, y), tiefe0, 0.4) - [0.02, 0.036, 0.062, 0.07][j]!)
  }, (_i, j) => mischRgb(innen, [0.05, 0.008, 0.01], [0.3, 0.7, 1, 1][j]!), { rund: true, rau: 0.5 })
  if (mf.unten > 0.02) netz.form(new THREE.SphereGeometry(1, 18, 12), [0, k.linie(0) - mf.unten * 0.96 + 0.002, tiefe1 - 0.052], (p) => mischRgb([0.6, 0.17, 0.17], [0.38, 0.07, 0.08], weich(0.008, 0, Math.abs(p.x))), { skala: [m.w * 0.56, 0.0135, 0.026], rau: 0.3 })
  zahnreihe(netz, a, k, fein, tiefe0, true)
  if (mf.unten > 0.02 && a.mund !== "staunen") zahnreihe(netz, a, k, fein, tiefe1, false)
}

/** Einzelne Zähne auf einem Bogen, mit Zahnfleisch darüber. */
function zahnreihe(netz: Netz, a: Avatar, k: Flaeche, fein: Feinheit, vorn: number, oben: boolean) {
  const { mund: m, mf } = k
  const breiten = oben ? [0.0172, 0.0135, 0.0142, 0.0132, 0.013, 0.013] : [0.0112, 0.0118, 0.013, 0.0128, 0.0128, 0.013]
  const hoehen = oben ? [0.0205, 0.0198, 0.0202, 0.0186, 0.017, 0.016] : [0.0165, 0.0165, 0.0175, 0.016, 0.015, 0.015]
  const schmelz: Rgb = [0.9, 0.862, 0.775]
  const mitteY = oben ? k.linie(0) + mf.oben + (a.mund === "staunen" ? 0.013 : 0.0055) : k.linie(0) - mf.unten - 0.0035
  const hinten = oben ? 0.013 : 0.021
  const bogen = (x: number) => vorn - hinten - 7.6 * x * x
  const luecke = a.zaehne === "luecke" && oben ? 0.0042 : 0.0004
  const punkte: THREE.Vector3[] = []
  for (const s of [-1, 1]) {
    let x = luecke / 2
    for (let i = 0; i < breiten.length; i++) {
      const b = breiten[i]!
      const mx = x + b / 2
      const steigung = Math.atan(15.2 * mx)
      x += b * Math.cos(steigung) + 0.0003
      if (mx > m.w * (oben ? 0.98 : 0.8)) break
      const hz = hoehen[i]!
      const krumm = a.zaehne === "schief" ? (wurf(i, s + 5) - 0.5) * 2 : 0
      // Der Bogen folgt dem Lächeln: Zu den Seiten steigen die Zähne leicht an.
      const y = mitteY + (oben ? -hz / 2 : hz / 2) + k.mf.bogen * 0.55 * (mx / m.w) ** 2 * (oben ? 1 : 0.4)
      const geo = fein ? new RoundedBoxGeometry(b * (a.zaehne === "schief" ? 0.985 : 1.03), hz, 0.0115, fein === 2 ? 3 : 1, a.zaehne === "schief" ? 0.0032 : 0.0019) : new THREE.BoxGeometry(b * 0.96, hz, 0.0105)
      const gold = a.zaehne === "gold" && oben && s === 1 && i === 2
      const grund: Rgb = gold ? rgb("#d9a53a") : schmelz
      const hell = 1 - 0.05 * i
      const ort: [number, number, number] = [s * mx, y + krumm * 0.0012, bogen(mx) + krumm * 0.0016]
      netz.form(geo, ort, (p) => {
        const f = oben ? (p.y - ort[1]) / hz + 0.5 : 0.5 - (p.y - ort[1]) / hz
        // Am Zahnfleisch wärmer, an der Schneide fast durchscheinend.
        const t = hell * mix(1.03, 0.86, klemme(f))
        return [grund[0] * t, grund[1] * t * mix(1, 0.955, klemme(f)), grund[2] * t * mix(1, 0.88, klemme(f))]
      }, { rot: [oben ? 0.06 : -0.06, s * steigung, krumm * 0.1], rau: gold ? 0.2 : 0.17 })
      if (oben) punkte.push(new THREE.Vector3(s * mx, y + 0.001, bogen(mx) + 0.0068))
    }
  }
  // Zahnfleisch.
  const zf: Rgb = mischRgb([0.68, 0.24, 0.22], k.schatten, 0.3)
  const gy = oben ? mitteY + 0.0015 : mitteY - 0.0015
  netz.schlauch((t) => {
    const x = (t * 2 - 1) * m.w * (oben ? 0.92 : 0.62)
    return new THREE.Vector3(x, gy + k.mf.bogen * 0.55 * (x / m.w) ** 2 + (oben ? 0.004 : -0.004), bogen(x) - (oben ? 0.002 : 0.005))
  }, () => [0.0085, 0.0075], () => zf, { schritte: 14, seiten: 8, rau: 0.3 })
  if (a.zaehne === "spange" && oben) {
    punkte.sort((p, q) => p.x - q.x)
    const metall: Rgb = [0.62, 0.64, 0.68]
    const gummi = rgb(a.extrafarbe)
    for (const p of punkte) {
      netz.form(new THREE.BoxGeometry(0.0062, 0.0058, 0.003), [p.x, p.y, p.z], metall, { rot: [0, Math.atan(15.2 * p.x), 0], rau: 0.25 })
      if (fein) netz.form(new THREE.TorusGeometry(0.0031, 0.0009, 5, 10), [p.x, p.y, p.z + 0.0014], gummi, { rot: [0, Math.atan(15.2 * p.x), 0], rau: 0.4 })
    }
    const kurve = new THREE.CatmullRomCurve3(punkte.map((p) => p.clone().add(new THREE.Vector3(0, 0, 0.0014))))
    netz.schlauch((t) => kurve.getPoint(t), () => [0.0009, 0.0009], () => metall, { schritte: 24, seiten: 4, rau: 0.2 })
  }
}

/* ---------- Ohren ---------- */

function ohr(netz: Netz, a: Avatar, k: Flaeche, fein: Feinheit, s: number) {
  if (a.kopfbedeckung === "hijab") return
  const gross = 1 + ((a.ohrgroesse - 50) / 50) * 0.22
  const ab = { normal: 0.42, eng: 0.2, ab: 0.78 }[a.ohren]
  const um = [18, 28, 52][fein]!
  const ringe = [8, 12, 22][fein]!
  const sitz = k.schaedel(s * 92, 95)
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(sitz.x * 0.985, k.auge.y - 0.036, sitz.z + 0.012),
    // Die Ohrfläche schaut zur Seite, etwas nach vorn, und kippt nach hinten.
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * (Math.PI / 2 - ab), 0, "YXZ")).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), s * 0.16)),
    new THREE.Vector3(gross, gross, gross),
  )
  const B = 0.046
  const H = 0.076
  const umriss = (w: number): [number, number] => {
    const c = Math.cos(w)
    const d = Math.sin(w)
    // Oben breit und rund, unten das schmale Läppchen.
    const breit = d > 0 ? 1 : 1 - 0.42 * d * d
    return [c * B * breit * (c * -s > 0 ? 1.08 : 0.92), d * H * (d > 0 ? 1 : 1.04)]
  }
  const relief = (r: number, w: number) => {
    const d = Math.sin(w)
    const vorn = Math.cos(w) * s > 0 ? Math.cos(w) * s : 0
    const helix = 0.0135 * Math.exp(-(((r - 0.88) / 0.1) ** 2)) * weich(-0.75, -0.2, d)
    const rinne = -0.0045 * Math.exp(-(((r - 0.7) / 0.08) ** 2)) * weich(-0.4, 0.1, d)
    const anti = 0.0075 * Math.exp(-(((r - 0.52) / 0.1) ** 2)) * (1 - vorn)
    const muschel = -0.015 * Math.exp(-((r / 0.36) ** 2))
    const tragus = 0.011 * Math.exp(-(((r - 0.5) / 0.16) ** 2)) * vorn ** 2 * weich(0.55, 0.1, Math.abs(d + 0.08))
    const lappen = 0.006 * weich(-0.62, -0.95, d) * Math.exp(-(((r - 0.72) / 0.28) ** 2))
    return 0.012 + helix + rinne + anti + muschel + tragus + lappen
  }
  const rot = mischRgb(k.haut, k.blut, 0.3)
  const c = (r: number, w: number): Rgb => {
    const g = relief(r, w)
    return mischRgb(mischRgb(rot, k.schatten, 0.75 * weich(0.011, -0.004, g)), k.blut, 0.25 * weich(0.7, 1, r))
  }
  const v0 = new THREE.Vector3()
  netz.gitter(um, ringe + 3, (i, j, v) => {
    const w = (i / um) * Math.PI * 2
    const r = Math.min(1, j / ringe)
    const [x, y] = umriss(w)
    // Nach dem Rand geht es hinten herum zurück zum Kopf.
    const zu = j > ringe ? [0.9, 0.45][j - ringe - 1]! : 1
    const z = j > ringe ? [-0.004, -0.03][j - ringe - 1]! : relief(r, w) * (j === ringe ? 0.55 : 1)
    v.copy(v0.set(x * r * zu, y * r * zu, z).applyMatrix4(m))
  }, (i, j) => c(Math.min(1, j / ringe), (i / um) * Math.PI * 2), { rund: true, rau: HAUTRAU, kehre: true })

  const setze = (geo: THREE.BufferGeometry, ort: [number, number, number], farbe: Rgb, rot2: [number, number, number] = [0, 0, 0], rau = 0.2) => {
    const l = new THREE.Matrix4().compose(new THREE.Vector3(...ort), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot2)), new THREE.Vector3(1, 1, 1))
    netz.lege(geo, m.clone().multiply(l), farbe, rau)
  }
  const metall = rgb(a.schmuckfarbe)
  if (a.schmuck === "stecker") {
    setze(new THREE.SphereGeometry(0.0078, 14, 10), [0, -0.052, 0.021], metall)
  }
  if (a.schmuck === "creolen") setze(new THREE.TorusGeometry(0.0275, 0.0034, 8, 30), [0, -0.083, 0.008], metall, [0, Math.PI / 2 - 0.35 * s, 0])
  if (a.schmuck === "haenger") {
    setze(new THREE.SphereGeometry(0.0055, 10, 8), [0, -0.054, 0.021], metall)
    setze(new THREE.CylinderGeometry(0.0012, 0.0012, 0.034, 6), [0, -0.074, 0.021], metall)
    setze(new THREE.OctahedronGeometry(0.0125, 1), [0, -0.1, 0.021], rgb(a.extrafarbe), [0, 0, 0], 0.12)
  }
  if ((a.hilfe === "hoergeraet" || a.hilfe === "beides") && s === 1) {
    setze(new THREE.TorusGeometry(0.052, 0.0088, 10, 26, Math.PI * 0.95), [-s * 0.004, 0.022, -0.002], rgb(a.extrafarbe), [0, 0, -0.15], 0.35)
    setze(new THREE.CapsuleGeometry(0.0022, 0.04, 3, 6), [s * 0.024, -0.002, 0.016], [0.8, 0.8, 0.78], [0, 0, s * 0.5], 0.3)
    setze(new THREE.SphereGeometry(0.0095, 10, 8), [s * 0.006, -0.014, 0.008], [0.75, 0.73, 0.7], [0, 0, 0], 0.4)
  }
}

/** Geschlossenes Lid, liegt genau über der Augenöffnung. */
export function baueLid(netz: Netz, a: Avatar, k: Flaeche, fein: Feinheit, s: number) {
  const um = [18, 30, 60][fein]!
  const { auge: e } = k
  const r = e.r * 1.075
  const huelle = (x: number, y: number) => e.z + Math.sqrt(Math.max(0, r * r - (Math.abs(x) - e.x) ** 2 - (y - e.y) ** 2))
  netz.gitter(um, 6, (i, j, p) => {
    // Reicht über den dunklen Rand des offenen Lids hinaus und läuft in die Haut aus.
    const [x0, y0] = k.augenring(s, (i / um) * Math.PI * 2, 0.5)
    const f = [1, 0.84, 0.66, 0.44, 0.2, 0][j]!
    const x = s * e.x + (x0 - s * e.x) * f
    const y = e.y + (y0 - e.y) * f
    const haut = k.tiefe(x, y) + 0.003 * weich(1, 0.86, f)
    p.set(x, y, mix(Math.max(huelle(x, y), haut), haut, weich(0.6, 0.9, f)))
  }, (_i, _j, p) => k.farbe(p.x, e.y + e.oben + 0.022, p.z), { rund: true, rau: HAUTRAU, kehre: s < 0 })
  // Der Wimpernkranz liegt als weicher Bogen unten auf dem geschlossenen Lid.
  const kranz = (t: number) => {
    const dx = (t * 2 - 1) * e.w * 0.95
    const x = e.x + dx
    const y = e.y - e.unten * 0.62 + e.neigung * dx + 0.24 * (dx * dx) / e.w
    return new THREE.Vector3(s * x, y, Math.max(huelle(x, y), k.tiefe(x, y) + 0.003) + 0.0004)
  }
  const dick = a.wimpern === "keine" ? 0.0014 : a.wimpern === "kurz" ? 0.0022 : 0.003
  netz.schlauch(kranz, (t) => [dick * (0.35 + 0.65 * Math.sin(Math.PI * t)), 0.0016], () => rgb("#2a1a15"), { schritte: [8, 14, 24][fein]!, seiten: 5, rau: 0.7 })
}
