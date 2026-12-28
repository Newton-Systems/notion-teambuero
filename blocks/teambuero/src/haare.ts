import * as THREE from "three"
import type { Avatar } from "./avatar"
import type { Feinheit, Netz } from "./gesicht"
import { klemme, mischRgb, mix, rausch, rgb, weich, wurf, type Flaeche, type Rgb } from "./kopf"

/**
 * Haare: eine Schale auf dem Schädel mit feinen Rillen, darüber einzelne Strähnen. Langes Haar fällt als Vorhang
 * weiter. Winkel in Grad: `phi` läuft waagerecht (0 = Nase, 90 = Ohr), `theta` senkrecht (0 = Scheitel).
 */

const GRAD = Math.PI / 180
type Linie = readonly (readonly [phi: number, theta: number])[]
type Fluss = (p: THREE.Vector3) => number

/** Haaransätze als Stützpunkte von der Stirn bis zum Nacken, links wie rechts. */
const KURZ: Linie = [[0, 54], [22, 53], [38, 57], [50, 68], [60, 80], [68, 92], [73, 104], [79, 105], [84, 91], [96, 86], [106, 98], [118, 119], [180, 127]]
const HOCH: Linie = [[0, 52], [22, 51], [36, 53], [48, 64], [60, 77], [68, 90], [73, 100], [79, 99], [85, 89], [97, 85], [108, 96], [122, 113], [180, 119]]
const LANG: Linie = [[0, 51], [22, 51], [38, 55], [52, 67], [62, 80], [70, 100], [100, 120], [180, 128]]
const KRANZ_OBEN: Linie = [[0, 47], [38, 50], [50, 62], [58, 70], [70, 63], [90, 57], [120, 54], [180, 54]]

const auf = (l: Linie, phi: number) => {
  const w = Math.min(180, Math.abs(phi))
  let i = 1
  while (i < l.length - 1 && l[i]![0] < w) i++
  const [a, ta] = l[i - 1]!
  const [b, tb] = l[i]!
  return mix(ta, tb, weich(a, b, w) * 0.5 + klemme((w - a) / (b - a)) * 0.5)
}

const nach = (k: Flaeche, p: THREE.Vector3, ab: number) => {
  const nx = p.x / k.rx ** 2
  const ny = p.y / k.ry ** 2
  const nz = p.z / k.rz ** 2
  const l = ab / Math.hypot(nx, ny, nz)
  p.x += nx * l
  p.y += ny * l
  p.z += nz * l
  return p
}
/** Punkt über dem Schädel, `ab` = Abstand zur Haut. */
export const ueber = (k: Flaeche, phi: number, theta: number, ab: number, ziel = new THREE.Vector3()) => nach(k, k.schaedel(phi, theta, ziel), ab)

/** Haarfarbe einer Stelle: Strähne `s`, Lage `t` von der Wurzel zur Spitze. */
export function haarton(a: Avatar) {
  const grund = rgb(a.haarfarbe)
  const hell = mischRgb(grund, [0.92, 0.74, 0.46], 0.5)
  const grau: Rgb = [0.56, 0.55, 0.53]
  return (s: number, t: number, p?: THREE.Vector3): Rgb => {
    const n = rausch(s, t * 1.4) * 0.6 + rausch(s * 2.7 + 9, t * 2) * 0.4
    let c = grund
    if (a.straehnen === "hell") c = mischRgb(c, hell, weich(0.52, 0.72, rausch(s * 0.45 + 31, t * 0.5)))
    if (a.straehnen === "grau") c = mischRgb(c, grau, 0.12 + 0.72 * weich(0.42, 0.7, rausch(s * 1.9 + 17, 2)))
    if (a.straehnen === "spitzen") c = mischRgb(c, hell, weich(0.35, 0.95, t + (n - 0.5) * 0.3))
    if (a.straehnen === "schlaefen" && p) c = mischRgb(c, grau, 0.85 * weich(0.13, 0.02, p.y) * weich(-0.2, 0, p.z))
    const l = 0.66 + 0.68 * n
    return [c[0] * l, c[1] * l, c[2] * l]
  }
}

const wirbel: Fluss = (p) => Math.atan2(p.x, p.z + 0.1) * 13
const quer = (x0: number): Fluss => (p) => (p.z + 0.35 * Math.abs(p.x - x0) * (p.y > 0 ? 0.4 : 0)) * 48 + (p.x > x0 ? 40 : 0)
const rueck: Fluss = (p) => p.x * 48

interface Schale {
  fluss?: Fluss
  /** Tiefe der Rillen im Verhältnis zur Dicke. */
  rillen?: number
  oben?: (phi: number) => number
  zacken?: number
  rau?: number
  weit?: number
  /** Wie stark die Haut am Rand durchscheint. 0, wenn darunter schon Haar liegt. */
  durch?: number
}
/** Im Nacken wird kurzes Haar nach unten dünner, statt an einer Kante zu enden. */
const nacken = (phi: number) => weich(100, 145, Math.abs(phi))
function schale(netz: Netz, k: Flaeche, fein: Feinheit, ton: ReturnType<typeof haarton>, linie: Linie, dicke: (phi: number, theta: number, p: THREE.Vector3) => number, { fluss = wirbel, rillen = 0.3, oben = () => 0, zacken = 1.5, rau = 0.5, durch = 0.5, schief }: Schale & { schief?: (phi: number) => number } = {}) {
  const spalten = [44, 90, 220][fein]!
  const reihen = [13, 26, 62][fein]!
  const lage = (i: number, j: number) => {
    const phi = (i / spalten) * 360 - 180
    const rand = auf(linie, phi) + (schief?.(phi) ?? 0) + (rausch(phi * 0.22 + 90) - 0.5) * zacken
    const v = Math.min(1, j / (reihen - 2))
    return [phi, mix(oben(phi), rand, v), v] as const
  }
  netz.gitter(spalten, reihen, (i, j, p) => {
    const [phi, theta, v] = lage(i, j)
    k.schaedel(phi, theta, p)
    const s = fluss(p)
    const r = rausch(s * 0.5, v * 1.5) * 0.65 + rausch(s * 1.6 + 5, v * 2.5) * 0.35 - 0.5
    const auslauf = Math.sqrt(Math.max(0, 1 - v ** mix(9, 2.6, nacken(phi)))) * (oben(phi) > 0 ? Math.sqrt(klemme(v * 7)) : 1)
    const d = dicke(phi, theta, p)
    nach(k, p, j === reihen - 1 || d < 0 ? -0.012 : (d * (1 + r * rillen) + 0.003) * auslauf - 0.002)
  }, (i, j, p) => {
    const [phi, , v] = lage(i, j)
    const c = ton(fluss(p), v, p)
    return durch ? mischRgb(c, k.haut, durch * weich(mix(0.955, 0.84, nacken(phi)), 1, v)) : c
  }, { rund: true, rau, ohne: (i, j, p) => dicke(lage(i, j)[0], 0, p) < 0 })
}

/** Eine flache, spitz zulaufende Strähne entlang weniger Punkte auf dem Kopf: `[phi, theta, Abstand]`. */
function straehne(netz: Netz, k: Flaeche, fein: Feinheit, ton: ReturnType<typeof haarton>, punkte: (readonly [number, number, number])[], breite: number, dick: number, nr: number) {
  const orte = punkte.map(([p, t, d]) => ueber(k, p, t, d))
  frei(netz, fein, ton, orte, breite, dick, nr, orte[0]!.clone().normalize())
}
function frei(netz: Netz, fein: Feinheit, ton: ReturnType<typeof haarton>, orte: THREE.Vector3[], breite: number, dick: number, nr: number, oben: THREE.Vector3, { voll = false, schritte = [4, 7, 12][fein]! }: { voll?: boolean; schritte?: number } = {}) {
  const kurve = new THREE.CatmullRomCurve3(orte)
  netz.schlauch(
    (t) => kurve.getPoint(t),
    (t, w) => {
      const f = (voll ? 1 : Math.min(1, 0.35 + t * 3.2)) * (1 - t ** 2.6 * 0.94)
      const rille = fein === 2 ? 1 + 0.16 * Math.sin(w * 4 + nr) : 1
      return [breite * f * rille, dick * f * rille]
    },
    (t, w) => ton(nr * 3.7 + Math.cos(w) * 1.3, t, kurve.getPoint(t)),
    { schritte, seiten: [5, 6, 12][fein]!, oben, rau: 0.45 },
  )
}

/** Langes Haar: fällt rund um den Hinterkopf über die Schultern. */
function vorhang(netz: Netz, k: Flaeche, fein: Feinheit, ton: ReturnType<typeof haarton>, { ende, ab = 46, dick = 0.05, welle = 0, innen = 0, vorn = 0, von = 26, locken = 0, flach = false }: { ende: number; ab?: number; dick?: number; welle?: number; innen?: number; vorn?: number; von?: number; locken?: number; flach?: boolean }) {
  const spalten = [34, 72, 190][fein]!
  const reihen = [18, 34, 84][fein]!
  const v = new THREE.Vector3()
  const knick = 97
  netz.gitter(spalten, reihen, (i, j, p) => {
    const u = i / (spalten - 1)
    const phi = ab + u * (360 - 2 * ab)
    const rand = Math.min(u, 1 - u)
    const t = j / (reihen - 1)
    const strang = rausch(phi * 0.16, 0) * 0.6 + rausch(phi * 0.5 + 40, 1) * 0.4 - 0.5
    const kopfteil = 0.42
    const theta = mix(von, knick, Math.min(1, t / kopfteil))
    const saum = weich(0, 0.05, rand)
    const d = dick * mix(0.55, 1, saum) * (1 + strang * 0.55)
    k.schaedel(phi, theta, p)
    if (t <= kopfteil) {
      nach(k, p, flach ? 0.012 : d * weich(-0.1, 0.35, t / kopfteil))
      return
    }
    const f = (t - kopfteil) / (1 - kopfteil)
    nach(k, p, flach ? mix(0.012, d, weich(0, 0.25, f)) : d)
    const start = p.y
    const unten = ende + strang * 0.05 + (rand < 0.1 ? (0.1 - rand) * 0.5 * vorn : 0)
    p.y = mix(start, unten, f)
    // Unter dem Kiefer zieht sich das Haar etwas an den Hals, darunter weitet es sich auf die Schultern.
    const zug = 1 - 0.1 * Math.sin(Math.PI * klemme(f * 1.3)) - innen * f ** 2 - 0.34 * weich(0.9, 1, f) * f
    const phase = Math.floor(phi / 14) * 1.7
    const w = welle * Math.sin(f * 10.5 + phase * 0.35) * weich(0, 0.3, f)
    const l = locken * Math.sin(f * 34 + phase * 2) * weich(-0.1, 0.25, f)
    const r = Math.hypot(p.x, p.z)
    v.set(p.x / r, 0, p.z / r)
    p.x *= zug
    p.z *= mix(1, zug, 0.6)
    p.addScaledVector(v, w * 0.8 + l * 0.8)
    p.x += -v.z * (w + l)
    p.z += v.x * (w + l)
    if (vorn && p.z > 0) p.z += vorn * f * 0.12
    // Das Haar liegt hinten auf den Schultern auf.
    if (p.z < 0) p.z -= 0.05 * weich(0.35, 0.8, f)
  }, (i, j, p) => {
    const u = i / (spalten - 1)
    const phi = ab + u * (360 - 2 * ab)
    return ton(phi * 0.42, j / (reihen - 1), p)
  }, { rau: 0.42 })
}

/** Echter Dreierzopf entlang einer Bahn. */
function flechte(netz: Netz, fein: Feinheit, ton: ReturnType<typeof haarton>, bahn: THREE.Curve<THREE.Vector3>, r: number, knoten: number, nr = 0) {
  const quer = new THREE.Vector3()
  const tief = new THREE.Vector3()
  for (let i = 0; i < 3; i++) {
    netz.schlauch((t) => {
      const p = bahn.getPoint(klemme(t))
      const d = bahn.getTangent(klemme(t))
      quer.set(d.y, -d.x, 0).normalize()
      tief.copy(d).cross(quer).normalize()
      const w = t * knoten * Math.PI * 2 + (i * Math.PI * 2) / 3
      const f = 1 - 0.45 * t
      return p.addScaledVector(quer, Math.sin(w) * r * 0.62 * f).addScaledVector(tief, Math.sin(w * 2) * r * 0.36 * f)
    }, (t) => [r * 0.62 * (1 - 0.45 * t), r * 0.52 * (1 - 0.45 * t)], (t, w) => ton(nr + i * 5 + Math.cos(w) * 1.8, t), { schritte: Math.round(knoten * [6, 9, 16][fein]!), seiten: [4, 6, 10][fein]!, rau: 0.45 })
  }
}

function ring(netz: Netz, ort: THREE.Vector3, r: number, d: number, farbe: Rgb, richtung: THREE.Vector3) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), richtung.clone().normalize())
  netz.lege(new THREE.TorusGeometry(r, d, 8, 18), new THREE.Matrix4().compose(ort, q, new THREE.Vector3(1, 1, 1)), (p) => {
    const l = 0.85 + 0.3 * wurf(Math.round(p.x * 300), Math.round(p.y * 300))
    return [farbe[0] * l, farbe[1] * l, farbe[2] * l]
  }, 0.8)
}

/** Kringel für Locken: eine kurze Spirale, im Büro nur eine Kugel. */
function kringel(netz: Netz, fein: Feinheit, ton: ReturnType<typeof haarton>, ort: THREE.Vector3, achse: THREE.Vector3, r: number, laenge: number, nr: number) {
  if (fein === 0) {
    netz.form(new THREE.SphereGeometry(r * 1.9, 6, 4), [ort.x, ort.y, ort.z], ton(nr * 3.1, 0.4, ort), { rau: 0.6 })
    return
  }
  const x = new THREE.Vector3(achse.z, 0, -achse.x)
  if (x.lengthSq() < 1e-4) x.set(1, 0, 0)
  x.normalize()
  const y = achse.clone().cross(x).normalize()
  const p = new THREE.Vector3()
  const drehung = wurf(nr, 3) > 0.5 ? 1 : -1
  netz.schlauch((t) => {
    const w = t * Math.PI * 2 * 1.7 * drehung + nr
    return p.copy(ort).addScaledVector(achse, (t - 0.5) * laenge).addScaledVector(x, Math.cos(w) * r).addScaledVector(y, Math.sin(w) * r)
  }, (t) => {
    const f = r * 0.52 * (0.55 + 0.45 * Math.sin(Math.PI * t))
    return [f, f]
  }, (t, w) => ton(nr * 3.1 + Math.cos(w), 0.3 + t * 0.4, ort), { schritte: fein === 2 ? 15 : 9, seiten: fein === 2 ? 6 : 4, rau: 0.5 })
}

export const FLACH: readonly Avatar["kopfbedeckung"][] = ["muetze", "kappe", "hut"]

export function baueHaare(netz: Netz, a: Avatar, k: Flaeche, fein: Feinheit) {
  if (a.kopfbedeckung === "hijab" || a.kopfbedeckung === "turban") return
  const ton = haarton(a)
  const flach = FLACH.includes(a.kopfbedeckung)
  const buegel = a.kopfbedeckung === "kopfhoerer"
  const fuelle = 1 + ((a.haarfuelle - 50) / 50) * 0.45
  /** Unter Mütze, Kappe und Hut liegt das Haar an. */
  const d = (oben: number, seite = oben, hinten = seite) => (phi: number, theta: number, p: THREE.Vector3) => {
    const s = weich(0.02, 0.24, p.y)
    const w = Math.abs(phi)
    const x = mix(mix(seite, hinten, weich(100, 150, w)), oben, s) * fuelle
    return flach && theta < 88 ? Math.min(x, 0.014) : x
  }
  const S = (linie: Linie, dicke: ReturnType<typeof d>, opt?: Parameters<typeof schale>[6]) => schale(netz, k, fein, ton, linie, dicke, opt)
  const weniger = [0.34, 0.7, 1][fein]!
  /** Viele Strähnen: `lage` bekommt Nummer und Zufallswerte. */
  const viele: Viele = (anzahl, breite, dick, lage) => {
    if (flach) return
    const n = Math.round(anzahl * weniger)
    for (let i = 0; i < n; i++) {
      const z = (m: number) => wurf(i + 11, m)
      const g = (fein === 0 ? 1.5 : 1) * (0.8 + z(8) * 0.45)
      straehne(netz, k, fein, ton, lage(i, (i + 0.5) / n, z), breite * g, dick, i)
    }
  }
  const hoch = new THREE.Vector3(0, 1, 0)

  switch (a.frisur) {
    case "glatze":
      return
    case "stoppel":
      return S(HOCH, () => 0.0045, { rillen: 0.6, rau: 0.8, zacken: 1.2 })
    case "kurz":
      S(KURZ, d(0.036, 0.017, 0.018), { rillen: 0.45 })
      // Vom Wirbel nach vorn gelegt.
      return viele(64, 0.0165, 0.0075, (_i, u, z) => {
        const phi = (u * 2 - 1) * 76 + (z(1) - 0.5) * 12
        const vor = z(2)
        const t0 = mix(4, 26, vor)
        const t1 = Math.min(auf(KURZ, phi) + 1.5, t0 + 28 + z(3) * 12)
        const h = 0.036 * fuelle
        return [[phi * 1.15, t0, h * 0.9], [phi, (t0 + t1) / 2, h * 1.12], [phi * 0.95 + 4, t1, h * 0.75 * weich(80, 40, Math.abs(phi)) + 0.004]]
      })
    case "undercut":
      S(HOCH, () => 0.005, { rillen: 0.6, rau: 0.8, zacken: 1.2 })
      S([[0, 45], [30, 45], [46, 48], [90, 44], [180, 54]], d(0.05, 0.03), { fluss: rueck, zacken: 3, durch: 0 })
      return viele(42, 0.019, 0.009, (_i, u, z) => {
        const x = (u * 2 - 1) * 46
        const h = 0.052 * fuelle
        return [[x, 44, 0.01], [x * 1.15 + 6, 26, h * 1.35], [x < 0 ? -128 + z(1) * 20 : 118 + z(1) * 20, 14, h * 1.1], [x < 0 ? -150 : 150, 42 + z(2) * 10, h * 0.5]]
      })
    case "scheitel": {
      const x0 = 0.085
      S(KURZ, (phi, theta, p) => d(0.046, 0.018, 0.02)(phi, theta, p) * (1 - 0.72 * Math.exp(-(((p.x - x0) / 0.013) ** 2)) * weich(-0.12, 0.02, p.z)), { fluss: quer(x0) })
      return viele(56, 0.0195, 0.0085, (_i, u, z) => {
        const h = 0.046 * fuelle
        // Kurze Seite nach außen, lange Seite quer über den Kopf.
        if (u < 0.28) {
          const t = mix(40, 14, u / 0.28)
          const p0 = mix(26, 120, u / 0.28)
          return [[p0, t, h * 0.5], [p0 + 14, t + 18, h * 0.9], [p0 + 20, Math.min(auf(KURZ, p0 + 20), t + 38), 0.008]]
        }
        const v = (u - 0.28) / 0.72
        const t0 = mix(43, 18, v ** 0.8)
        const p0 = mix(20, 95, v ** 2)
        const ziel = mix(-34, -140, v) + (z(1) - 0.5) * 10
        return [[p0, t0, h * 0.35], [mix(p0, ziel, 0.42) * 0.8, mix(37, 16, v) - 3, h * 1.55], [ziel * 0.92, mix(44, 46, v), h * 1.25], [ziel, Math.min(auf(KURZ, ziel) - 2, mix(56, 78, v)), 0.012]]
      })
    }
    case "tolle":
      S(HOCH, d(0.03, 0.012, 0.014), { fluss: rueck })
      return viele(66, 0.023, 0.012, (_i, u, z) => {
        const x = (u * 2 - 1) * 48
        const schicht = z(1)
        const h = (0.085 + 0.045 * (1 - (x / 48) ** 2)) * fuelle * mix(0.55, 1.12, schicht)
        return [[x, mix(47, 34, z(2) * 0.7), 0.004], [x * 1.05 + 2, mix(42, 32, schicht), h * 0.8], [x * 1.25 + 7, 20, h * 1.05], [x < 0 ? -132 : 132, 20 + z(3) * 14, 0.04 * fuelle], [x < 0 ? -150 : 150, 46, 0.012]]
      })
    case "zurueck":
      S(HOCH, d(0.036, 0.018, 0.024), { fluss: rueck, rillen: 0.4 })
      return viele(46, 0.0175, 0.0075, (_i, u, z) => {
        const x = (u * 2 - 1) * 58
        const h = 0.037 * fuelle
        return [[x, auf(HOCH, x) - 1, 0.003], [x * 1.25, 30, h * 1.12], [Math.sign(x) * (112 + z(1) * 30), 30, h * 1.1], [Math.sign(x || 1) * (150 + z(2) * 26), 74 + z(3) * 20, h * 0.65]]
      })
    case "wuschel":
      S(KURZ, d(0.055, 0.03, 0.03), { rillen: 0.6 })
      return viele(130, 0.024, 0.0095, (_i, _u, z) => {
        const phi = z(1) * 360 - 180
        const t = Math.acos(1 - z(2) * 0.92) / GRAD * (Math.abs(phi) < 60 ? 0.72 : 1)
        const ziel = Math.min(auf(KURZ, phi) + 3, t + 20 + z(3) * 14)
        const h = 0.056 * fuelle
        return [[phi, t, h * 0.6], [phi + (z(4) - 0.4) * 16, (t + ziel) / 2, h * 1.35], [phi + (z(5) - 0.32) * 30, ziel, h * (0.5 + z(6) * 0.85)]]
      })
    case "fransen": {
      S(KURZ, d(0.042, 0.02, 0.022))
      return viele(74, 0.0185, 0.007, (_i, u, z) => {
        const phi = (u * 2 - 1) * 68 + (z(1) - 0.5) * 9
        const t0 = 8 + z(2) * 16
        const unten = Math.abs(phi) < 46 ? 59 + z(3) * 6 : auf(KURZ, phi)
        const h = 0.043 * fuelle
        return [[phi * 1.1 - 12, t0, h * 0.9], [phi - 6, mix(t0, unten, 0.5), h * 1.2], [phi, unten, 0.0125]]
      })
    }
    case "locken":
    case "afro": {
      const gross = a.frisur === "afro"
      const dick = (gross ? 0.135 : fein ? 0.036 : 0.052) * fuelle
      const KNUBBEL = (phi: number, theta: number) => (fein ? 1 : (gross ? 1.1 : 1) + (gross ? 0.22 : 0.6) * (rausch(phi * 0.075, theta * 0.09) - 0.5))
      S(gross ? [[0, 46], [40, 52], [58, 72], [72, 92], [90, 88], [110, 104], [180, 122]] : KURZ, gross ? (phi, theta) => (flach && theta < 88 ? 0.014 : KNUBBEL(phi, theta) * dick * (1 - 0.55 * weich(auf(KURZ, phi) - 16, auf(KURZ, phi), theta))) : (phi, theta, p) => d(dick, dick * 0.8)(phi, theta, p) * KNUBBEL(phi, theta), { rillen: gross ? 0.12 : 0.5, rau: 0.85 })
      // Aus der Ferne genügt die gekräuselte Schale.
      const anzahl = Math.round((gross ? 620 : 330) * [0, 0.6, 1][fein]!)
      const linie = KURZ
      for (let i = 0; i < anzahl; i++) {
        const theta = Math.acos(1 - ((i + 0.5) / anzahl) * 1.62) / GRAD
        const phi = ((i * 137.508) % 360) - 180
        if (theta > auf(linie, phi) - (gross ? 1 : 1) || (gross && theta > 104) || (theta > 88 && Math.abs(phi) > 64 && Math.abs(phi) < 90) || (flach && theta < 88)) continue
        const p = ueber(k, phi, theta, dick * (gross ? 1.02 - 0.5 * weich(auf(linie, phi) - 16, auf(linie, phi), theta) : 1.05))
        const n = p.clone().normalize()
        n.x += (wurf(i, 1) - 0.5) * 1.1
        n.y += (wurf(i, 2) - 0.5) * 1.1
        kringel(netz, fein, ton, p, n.normalize(), gross ? 0.0215 : 0.0185, gross ? 0.045 : 0.032, i)
      }
      return
    }
    case "bob":
    case "pony": {
      const pony = a.frisur === "pony"
      const x0 = pony ? 0 : 0.07
      S(pony ? [[0, 50], [50, 62], [70, 98], [180, 122]] : LANG, (phi, theta, p) => d(0.04)(phi, theta, p) * (pony ? 1 : 1 - 0.7 * Math.exp(-(((p.x - x0) / 0.011) ** 2)) * weich(-0.14, 0, p.z)), { fluss: pony ? wirbel : quer(x0) })
      vorhang(netz, k, fein, ton, { ende: -0.31, ab: pony ? 60 : 55, dick: 0.05 * fuelle, innen: 0.16, flach })
      if (pony) ponyfransen(viele, fuelle)
      else seitenlage(viele, x0, fuelle)
      return
    }
    case "lang":
    case "mitte":
    case "wellen":
    case "lockenlang": {
      const x0 = a.frisur === "mitte" ? 0 : 0.075
      S(LANG, (phi, theta, p) => d(0.04)(phi, theta, p) * (1 - 0.72 * Math.exp(-(((p.x - x0) / 0.011) ** 2)) * weich(-0.16, 0, p.z)), { fluss: quer(x0) })
      const art = { lang: { ende: -0.66 }, mitte: { ende: -0.74 }, wellen: { ende: -0.68, welle: 0.028 }, lockenlang: { ende: -0.6, welle: 0.014, locken: 0.012 } }[a.frisur]
      vorhang(netz, k, fein, ton, { ...art, ab: a.frisur === "mitte" ? 58 : 56, dick: (a.frisur === "lockenlang" ? 0.075 : 0.052) * fuelle, vorn: 1, flach })
      seitenlage(viele, x0, fuelle)
      if (a.frisur === "lockenlang") {
        const n = Math.round(46 * [0.5, 0.8, 1][fein]!)
        for (let i = 0; i < n; i++) {
          const phi = 60 + ((i + 0.5) / n) * 240
          const s = ueber(k, phi, flach ? 96 : 62 + wurf(i, 1) * 44, 0.062 * fuelle)
          const laenge = 0.34 + wurf(i, 2) * 0.22
          const q = new THREE.Vector3(s.x, 0, s.z).normalize()
          netz.schlauch((t) => {
            const w = t * 30 + i
            const r = 0.019 * weich(0, 0.2, t)
            return new THREE.Vector3(s.x + q.x * (0.02 + r * Math.cos(w)) + q.z * r * Math.sin(w), s.y - t * laenge, s.z + q.z * (0.01 + r * Math.cos(w)) - q.x * r * Math.sin(w) - (s.z < 0 ? 0.04 * t : 0))
          }, (t) => [0.0155 * (1 - t ** 4 * 0.9), 0.0155 * (1 - t ** 4 * 0.9)], (t, w) => ton(i * 3.3 + Math.cos(w), 0.3 + t * 0.7), { schritte: [12, 24, 46][fein]!, seiten: [4, 5, 7][fein]!, rau: 0.45 })
        }
      }
      return
    }
    case "dutt":
    case "zopf": {
      S(HOCH, d(0.022, 0.018), { fluss: (p) => Math.atan2(p.x, p.y - (a.frisur === "dutt" ? 0.3 : 0.12)) * 14, rillen: 0.5 })
      viele(40, 0.014, 0.005, (_i, u, z) => {
        const phi = (u * 2 - 1) * 150
        const ziel = a.frisur === "dutt" ? 24 : 60
        return [[phi, auf(HOCH, phi) - 11, -0.006], [phi * 1.05, mix(auf(HOCH, phi), ziel, 0.5), 0.026 * fuelle], [Math.sign(phi) * (165 + z(1) * 12), ziel, 0.03]]
      })
      const band = rgb(a.extrafarbe)
      if (a.frisur === "dutt" && !buegel && !flach) {
        const m = ueber(k, 180, 24, 0.07)
        netz.form(new THREE.SphereGeometry(0.088, 20, 14), [m.x, m.y, m.z], (p) => ton(Math.atan2(p.x, p.z) * 9, 0.4), { skala: [1.08, 0.86, 1.08], rau: 0.5 })
        for (let i = 0; i < Math.round(20 * weniger) + 3; i++) {
          const w = i * 2.4
          const r = 0.045 + 0.05 * wurf(i, 1)
          const o = [0, 0.33, 0.66, 1].map((t) => {
            const v = w + t * 2.6
            const y = 0.075 - 0.13 * Math.abs(wurf(i, 2) * 1.1 - t * 0.35)
            return new THREE.Vector3(m.x + Math.sin(v) * (r + 0.02 * Math.sin(t * 3)), m.y + y * 0.9, m.z + Math.cos(v) * (r + 0.02 * Math.sin(t * 3)))
          })
          frei(netz, fein, ton, o, 0.018, 0.012, i + 80, hoch)
        }
        ring(netz, ueber(k, 180, 24, 0.012), 0.066, 0.015, band, ueber(k, 180, 24, 0.1))
        return
      }
      const s = ueber(k, 180, flach ? 96 : 60, 0.02)
      ring(netz, ueber(k, 180, flach ? 96 : 60, 0.032), 0.04, 0.0145, band, new THREE.Vector3(0, 0.35, -1))
      const n = Math.round(17 * weniger) + 3
      for (let i = 0; i < n; i++) {
        const w = (i / n) * Math.PI * 2
        const r = i % 3 ? 0.032 : 0.012
        const x = Math.cos(w) * r
        const z = Math.sin(w) * r
        const l = flach ? 0.3 : 0.5 + wurf(i, 1) * 0.1
        frei(netz, fein, ton, [
          new THREE.Vector3(s.x + x * 0.7, s.y + z * 0.7, s.z),
          new THREE.Vector3(s.x + x * 1.4, s.y + 0.03 + z, s.z - 0.09 - z * 0.3),
          new THREE.Vector3(s.x + x * 2.1, s.y - l * 0.4, s.z - 0.15 - z * 1.3),
          new THREE.Vector3(s.x + x * 1.7, s.y - l * 0.75, s.z - 0.12 - z),
          new THREE.Vector3(s.x + x * 0.8, s.y - l, s.z - 0.07 - z * 0.5),
        ], 0.029 * fuelle, 0.024 * fuelle, i + 40, new THREE.Vector3(0, 0, -1), { voll: true })
      }
      return
    }
    case "zoepfe":
      S(LANG, (phi, theta, p) => d(0.027)(phi, theta, p) * (1 - 0.7 * Math.exp(-((p.x / 0.01) ** 2))), { fluss: (p) => Math.atan2(p.z + 0.06, p.y + 0.14) * 13 + (p.x > 0 ? 50 : 0), rillen: 0.45 })
      for (const s of [-1, 1]) {
        const o = ueber(k, s * 122, 112, 0.024)
        ring(netz, o, 0.036, 0.0125, rgb(a.extrafarbe), new THREE.Vector3(s * 0.45, -1, -0.1))
        const kurve = new THREE.CatmullRomCurve3([o, new THREE.Vector3(o.x + s * 0.045, o.y - 0.12, o.z + 0.03), new THREE.Vector3(o.x + s * 0.035, o.y - 0.3, o.z + 0.12), new THREE.Vector3(o.x, o.y - 0.44, o.z + 0.19)])
        flechte(netz, fein, ton, kurve, 0.046 * fuelle, 3.4, s * 20)
        const e = kurve.getPoint(1)
        ring(netz, e, 0.0235, 0.009, rgb(a.extrafarbe), new THREE.Vector3(0, -1, 0.3))
        for (let i = 0; i < 6; i++) {
          const w = i * 1.05
          frei(netz, fein, ton, [e.clone(), new THREE.Vector3(e.x + Math.cos(w) * 0.018, e.y - 0.04, e.z + Math.sin(w) * 0.018), new THREE.Vector3(e.x + Math.cos(w) * 0.008, e.y - 0.085, e.z + 0.01)], 0.014, 0.012, i, new THREE.Vector3(0, 0, 1))
        }
      }
      return
    case "flechten": {
      // Eng am Kopf geflochtene Reihen von der Stirn in den Nacken.
      S(HOCH, () => 0.0035, { rillen: 0.2, rau: 0.8, zacken: 0.6 })
      const reihen = 11
      for (let i = 0; i < reihen; i++) {
        const u = (i / (reihen - 1)) * 2 - 1
        const punkte: THREE.Vector3[] = []
        for (let j = 0; j <= 9; j++) {
          const w = mix(-62 + 20 * Math.abs(u), 122, j / 9) * GRAD
          const q = u * 80 * GRAD
          const theta = Math.acos(klemme(Math.cos(w) * Math.cos(q), -1, 1)) / GRAD
          const phi = Math.atan2(Math.sin(q), -Math.sin(w) * Math.cos(q)) / GRAD
          punkte.push(ueber(k, phi, theta, flach ? 0.002 : 0.0125))
        }
        const e = punkte.at(-1)!
        punkte.push(new THREE.Vector3(e.x * 1.05, e.y - 0.12, e.z - 0.035), new THREE.Vector3(e.x * 1.1, e.y - 0.32 - 0.05 * wurf(i, 4), e.z - 0.05))
        flechte(netz, fein, ton, new THREE.CatmullRomCurve3(punkte), 0.0235, 17, i * 9)
      }
      return
    }
    case "dreads":
      S(HOCH, d(0.02), { rillen: 0.4, rau: 0.85 })
      for (let i = 0; i < Math.round(62 * [0.5, 0.8, 1][fein]!); i++) {
        const u = wurf(i, 1)
        const phi = (i % 2 ? 1 : -1) * mix(44, 180, ((i * 0.618) % 1))
        const t0 = flach ? 92 : mix(12, 70, u)
        const a0 = ueber(k, phi, t0, 0.014)
        const a1 = ueber(k, phi, mix(t0, 90, 0.55), 0.052 * fuelle)
        const a2 = ueber(k, phi, 98, 0.045 * fuelle)
        const e = a2.y - 0.24 - wurf(i, 2) * 0.16
        const r = 0.0175 + wurf(i, 3) * 0.005
        const kurve = new THREE.CatmullRomCurve3([a0, a1, a2, new THREE.Vector3(a2.x * 1.02, (a2.y + e) / 2, a2.z - 0.02), new THREE.Vector3(a2.x, e, a2.z - 0.03)])
        netz.schlauch((t) => kurve.getPoint(t), (t) => {
          const f = r * (1 + 0.16 * Math.sin(t * 46 + i)) * (1 - 0.35 * t)
          return [f, f]
        }, (t, w) => ton(i * 4.1 + t * 9 + Math.cos(w), t), { schritte: [10, 20, 46][fein]!, seiten: [5, 6, 9][fein]!, rau: 0.85 })
      }
      return
    case "iro":
      S(HOCH, () => 0.0045, { rillen: 0.6, rau: 0.8, zacken: 1 })
      if (flach) return
      for (let i = 0; i < Math.round(84 * [0.45, 0.8, 1][fein]!); i++) {
        const u = (i * 0.618) % 1
        const w = mix(-44, 108, u)
        const x = (wurf(i, 1) - 0.5) * 2
        const phi = w < 0 ? x * 9 : 180 - x * 9
        const p = ueber(k, phi, Math.abs(w), 0)
        const h = (0.17 + 0.06 * Math.sin(Math.PI * klemme(u * 1.2))) * fuelle * (0.85 + wurf(i, 2) * 0.25)
        const n = new THREE.Vector3(x * 0.1, Math.cos(w * GRAD), -Math.sin(w * GRAD))
        const q = p.clone().addScaledVector(n, h * 0.55)
        const e = p.clone().addScaledVector(n, h)
        e.z -= 0.035
        e.x *= 0.4
        frei(netz, fein, ton, [p, q, e], 0.026, 0.016, i, new THREE.Vector3(1, 0, 0), { voll: true })
      }
      return
    case "kranz":
      return S(KURZ, (phi) => (Math.abs(phi) < 54 ? -1 : 0.024 * weich(50, 68, Math.abs(phi))), { oben: (phi) => auf(KRANZ_OBEN, phi), rillen: 0.6 })
  }
}

type Viele = (anzahl: number, breite: number, dick: number, lage: (i: number, u: number, z: (n: number) => number) => (readonly [number, number, number])[]) => void

/** Breite Strähnen vom Scheitel zu den Seiten, die das Gesicht rahmen. */
function seitenlage(viele: Viele, x0: number, fuelle: number) {
  const mitte = Math.asin(klemme(x0 / 0.2)) / GRAD
  viele(58, 0.0205, 0.0065, (_i, u, z) => {
    const s = u < 0.5 ? -1 : 1
    const v = (u % 0.5) * 2
    const h = 0.042 * fuelle
    // Der Startpunkt wandert auf dem Scheitel von der Stirn zum Wirbel.
    const t0 = mix(46, 6, v)
    const p0 = mix(mitte, 0, v * 0.6)
    const ziel = s * mix(57, 150, v ** 0.9) + (z(1) - 0.5) * 6
    return [[p0 + s * 3, t0, h * 0.35], [mix(p0, ziel, 0.45), mix(t0, 50, 0.5) - 3, h * 1.25], [ziel * 0.95, mix(62, 66, v), h * 1.28], [ziel, 96 + z(2) * 10, 0.05 * fuelle]]
  })
}
function ponyfransen(viele: Viele, fuelle: number) {
  viele(46, 0.0165, 0.0065, (_i, u, z) => {
    const phi = (u * 2 - 1) * 58 + (z(1) - 0.5) * 4
    const h = 0.042 * fuelle
    return [[phi * 0.8, 6 + z(2) * 10, h], [phi * 0.95, 36, h * 1.15], [phi, 55, h * 0.72], [phi, 65.5 + z(3) * 2.5 + Math.abs(phi) * 0.09, 0.0135]]
  })
}
