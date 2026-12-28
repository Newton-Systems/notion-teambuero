import * as THREE from "three"
import type { Avatar, Regler } from "./avatar"

/**
 * Die Oberfläche des Kopfes als Rechenvorschrift. Ein glatter Schädel bekommt Brauenwulst, Augenhöhlen, Nase,
 * Wangen, Lippen und Kinn aufmodelliert. Alles, was auf der Haut sitzt, fragt hier nach seiner Lage.
 *
 * Ursprung ist die Kopfmitte, y zeigt nach oben, z aus dem Gesicht. Der Kopf ist rund 0,69 hoch.
 */

export type Rgb = [number, number, number]

const GRAD = Math.PI / 180
export const klemme = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const weich = (a: number, b: number, x: number) => {
  const t = klemme((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
const glocke = (dx: number, sx: number, dy: number, sy: number) => Math.exp(-((dx / sx) ** 2 + (dy / sy) ** 2))
const weichMax = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.max(a, b) + h * h * k * 0.25
}

const streu = (n: number) => {
  let t = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b)
  t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35)
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296
}
/** Wert zwischen 0 und 1, für dieselbe Zahl immer gleich. */
export const wurf = (i: number, j = 0) => streu(Math.imul(i, 374761393) + Math.imul(j, 668265263))
/** Weiches Rauschen zwischen 0 und 1. */
export function rausch(x: number, y = 0): number {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const u = weich(0, 1, x - i)
  const v = weich(0, 1, y - j)
  return mix(mix(wurf(i, j), wurf(i + 1, j), u), mix(wurf(i, j + 1), wurf(i + 1, j + 1), u), v)
}

export const rgb = (hex: string): Rgb => new THREE.Color(hex).toArray() as Rgb
export const mischRgb = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]

interface Schaedelform {
  r: [number, number, number]
  n: number
  /** Breite am Kieferwinkel im Verhältnis zu den Schläfen. */
  kiefer: number
  /** Breite am Kinn, ebenso. */
  spitz: number
  kinn: number
  stirn: number
}
const FORM: Record<Avatar["kopf"], Schaedelform> = {
  oval: { r: [0.258, 0.342, 0.292], n: 2.35, kiefer: 0.9, spitz: 0.66, kinn: 1, stirn: 0.99 },
  rund: { r: [0.274, 0.33, 0.292], n: 2.3, kiefer: 0.95, spitz: 0.76, kinn: 0.9, stirn: 0.99 },
  kantig: { r: [0.26, 0.34, 0.292], n: 2.6, kiefer: 1, spitz: 0.8, kinn: 1.3, stirn: 0.99 },
  breit: { r: [0.28, 0.334, 0.296], n: 2.45, kiefer: 0.98, spitz: 0.78, kinn: 1.15, stirn: 0.99 },
  herz: { r: [0.266, 0.338, 0.292], n: 2.3, kiefer: 0.82, spitz: 0.55, kinn: 0.85, stirn: 1.03 },
  lang: { r: [0.248, 0.36, 0.292], n: 2.4, kiefer: 0.91, spitz: 0.68, kinn: 1.1, stirn: 0.98 },
  raute: { r: [0.268, 0.342, 0.292], n: 2.3, kiefer: 0.84, spitz: 0.58, kinn: 0.95, stirn: 0.94 },
}

interface Augenform {
  w: number
  oben: number
  unten: number
  neigung: number
  /** Abstand der Lidfalte über dem Lidrand, 0 = keine. */
  falte: number
  tief: number
  haube: number
}
const AUGE: Record<Avatar["augen"], Augenform> = {
  mandel: { w: 0.0465, oben: 0.027, unten: 0.0205, neigung: 0.05, falte: 0.012, tief: 0, haube: 0 },
  gross: { w: 0.047, oben: 0.0315, unten: 0.0255, neigung: 0.02, falte: 0.011, tief: 0, haube: 0 },
  schmal: { w: 0.049, oben: 0.021, unten: 0.0165, neigung: 0.04, falte: 0.011, tief: 0, haube: 0.003 },
  katze: { w: 0.0485, oben: 0.0265, unten: 0.019, neigung: 0.2, falte: 0.012, tief: 0, haube: 0 },
  muede: { w: 0.048, oben: 0.023, unten: 0.022, neigung: -0.13, falte: 0.014, tief: 0.003, haube: 0.002 },
  schlupf: { w: 0.047, oben: 0.022, unten: 0.02, neigung: 0, falte: 0.007, tief: 0, haube: 0.006 },
  einzel: { w: 0.049, oben: 0.0225, unten: 0.0185, neigung: 0.1, falte: 0, tief: -0.006, haube: 0.004 },
  tief: { w: 0.046, oben: 0.0245, unten: 0.02, neigung: 0.02, falte: 0.009, tief: 0.007, haube: 0.003 },
  froh: { w: 0.049, oben: 0.0205, unten: 0.0085, neigung: 0.03, falte: 0.012, tief: 0, haube: 0.002 },
}

interface Nasenform {
  breite: number
  hoehe: number
  spitze: number
  spitzenradius: number
  hoecker: number
  laenge: number
  stups: number
}
const NASE: Record<Avatar["nase"], Nasenform> = {
  gerade: { breite: 1, hoehe: 0.058, spitze: 0.02, spitzenradius: 0.029, hoecker: 0.003, laenge: 0, stups: 0 },
  klein: { breite: 0.88, hoehe: 0.043, spitze: 0.024, spitzenradius: 0.027, hoecker: -0.007, laenge: -0.014, stups: 0.006 },
  rund: { breite: 1.12, hoehe: 0.05, spitze: 0.028, spitzenradius: 0.037, hoecker: 0, laenge: 0, stups: 0 },
  breit: { breite: 1.36, hoehe: 0.046, spitze: 0.022, spitzenradius: 0.036, hoecker: -0.002, laenge: 0, stups: 0 },
  lang: { breite: 0.94, hoehe: 0.066, spitze: 0.019, spitzenradius: 0.028, hoecker: 0.004, laenge: 0.022, stups: -0.004 },
  adler: { breite: 0.98, hoehe: 0.063, spitze: 0.016, spitzenradius: 0.028, hoecker: 0.017, laenge: 0.012, stups: -0.007 },
  spitz: { breite: 0.8, hoehe: 0.062, spitze: 0.02, spitzenradius: 0.021, hoecker: -0.003, laenge: 0.004, stups: 0.002 },
}

interface Mundform {
  bogen: number
  schief: number
  oben: number
  unten: number
  weit: number
  /** Wie stark Wangen und Augen mitlachen. */
  freude: number
}
const MUND: Record<Avatar["mund"], Mundform> = {
  neutral: { bogen: 0.002, schief: 0, oben: 0, unten: 0, weit: 0.95, freude: 0 },
  ernst: { bogen: -0.008, schief: 0, oben: 0, unten: 0, weit: 0.94, freude: 0 },
  laecheln: { bogen: 0.018, schief: 0, oben: 0, unten: 0, weit: 1.1, freude: 0.45 },
  schmunzeln: { bogen: 0.012, schief: 0.011, oben: 0, unten: 0, weit: 1.03, freude: 0.3 },
  strahlen: { bogen: 0.024, schief: 0, oben: 0.003, unten: 0.015, weit: 1.12, freude: 0.6 },
  grinsen: { bogen: 0.027, schief: 0, oben: 0.004, unten: 0.02, weit: 1.24, freude: 1 },
  lachen: { bogen: 0.026, schief: 0, oben: 0.009, unten: 0.046, weit: 1.2, freude: 1 },
  staunen: { bogen: -0.002, schief: 0, oben: 0.015, unten: 0.034, weit: 0.62, freude: 0 },
}
const LIPPEN: Record<Avatar["lippen"], [oben: number, unten: number, bogen: number]> = {
  natur: [0.0165, 0.0235, 0.15],
  voll: [0.0225, 0.032, 0.15],
  schmal: [0.0105, 0.0145, 0.14],
  bogen: [0.0215, 0.022, 0.55],
  unten: [0.0155, 0.0325, 0.2],
}

export type Flaeche = ReturnType<typeof kopfflaeche>

export function kopfflaeche(a: Avatar) {
  const dreh = (f: Regler) => (a[f] - 50) / 50
  const f = FORM[a.kopf]
  const rx = f.r[0] * (1 + dreh("gesichtsbreite") * 0.08)
  const [, ry, rz] = f.r
  const n = f.n
  const kiefer = f.kiefer * (1 + dreh("kiefer") * 0.13)
  const kinnkraft = f.kinn * (1 + dreh("kinn") * 0.45)
  const falten = a.falten / 100

  /** Breite des Kopfes je Höhe: oben die Schläfen, unten Kiefer und Kinn. */
  const breit = (y: number) => (y > 0 ? mix(1, f.stirn, weich(0, ry * 0.8, y)) : mix(1, kiefer, weich(-0.02, -ry * 0.62, y)) * mix(1, f.spitz / f.kiefer, weich(-ry * 0.46, -ry * 0.98, y)))
  /** Rundung des waagerechten Schnitts: Der Schädel ist voll, nach vorn zum Kinn läuft der Kiefer spitzer zu. */
  const rundung = (y: number) => mix(n, n - 0.42, weich(-0.03, -ry * 0.75, y))

  const af = AUGE[a.augen]
  const mf = MUND[a.mund]
  const auge = {
    x: (rx / 0.25) ** 0.5 * 0.109 * (1 + dreh("augenabstand") * 0.13),
    y: -0.04 + dreh("augenhoehe") * 0.02,
    w: af.w * 1.32 * (1 + dreh("augengroesse") * 0.16),
    oben: af.oben * 1.42 * (1 + dreh("augengroesse") * 0.24) * (1 - mf.freude * 0.08),
    unten: af.unten * 1.34 * (1 + dreh("augengroesse") * 0.24) * (1 - mf.freude * 0.16) * (a.mund === "staunen" ? 1.2 : 1),
    neigung: af.neigung + dreh("augenneigung") * 0.14,
    r: 0.08,
    z: 0,
  }
  if (a.mund === "staunen") auge.oben *= 1.18

  const nf = NASE[a.nase]
  const nase = {
    b: nf.breite * 1.13 * (1 + dreh("nasenbreite") * 0.24),
    wurzel: auge.y + 0.016,
    y: -0.142 - nf.laenge * 0.8 - dreh("nasenlaenge") * 0.018,
    hoehe: nf.hoehe * (1 + dreh("nasenruecken") * 0.3),
  }

  const [lo, lu, lb] = LIPPEN[a.lippen]
  const fuelle = 1 + dreh("lippenfuelle") * 0.42
  const spann = 1 - mf.freude * 0.2
  const mund = {
    y: -0.225 - nf.laenge * 0.35 + dreh("mundhoehe") * 0.013 - (a.mund === "lachen" ? -0.008 : 0),
    w: 0.079 * mf.weit * (1 + dreh("mundbreite") * 0.16),
    oben: lo * 1.1 * fuelle * spann,
    unten: lu * 1.1 * fuelle * spann,
  }

  /** Mittellinie des Mundes, `u` von -1 bis 1 zwischen den Mundwinkeln. */
  const linie = (u: number) => mund.y + mf.bogen * (Math.abs(u) ** 1.8 - 0.25) + mf.schief * u
  const spalt = (u: number) => Math.max(0, 1 - u * u) ** 0.62
  const lippeOben = (u: number) => {
    const w = Math.abs(u)
    const bogen = 1 + lb * (Math.exp(-(((w - 0.24) / 0.15) ** 2)) - 0.6 * Math.exp(-((u / 0.14) ** 2)))
    return mund.oben * Math.max(0, 1 - w ** 2.1) ** 0.75 * bogen
  }
  const lippeUnten = (u: number) => mund.unten * Math.max(0, 1 - Math.abs(u) ** 2.6) ** 0.8

  const hoehenschnitt = (y: number) => Math.max(0, 1 - Math.abs(y / ry) ** (y > 0 ? 2.3 : 2.95)) ** (1 / n)

  /** Der Schädel ohne Gesichtszüge, für Haare, Mützen und Ohren. Winkel in Grad, 0/90 ist die Nase. */
  const schaedel = (phi: number, theta: number, ziel = new THREE.Vector3()) => {
    const st = Math.sin(theta * GRAD)
    const dx = st * Math.sin(phi * GRAD)
    const dy = Math.cos(theta * GRAD)
    const dz = st * Math.cos(phi * GRAD)
    const k = (Math.abs(dx) ** n + Math.abs(dy) ** n + Math.abs(dz) ** n) ** (-1 / n)
    const y = dy * k * ry
    // Je Höhe ein runder Querschnitt: oben ein gewölbter Schädel, unten ein kräftigerer Kiefer.
    const sx = Math.sin(phi * GRAD)
    const cz = Math.cos(phi * GRAD)
    const m = rundung(y)
    const h = hoehenschnitt(y) * (Math.abs(sx) ** m + Math.abs(cz) ** m) ** (-1 / m)
    let z = cz * h * rz
    // Hinten läuft der Schädel in den Nacken aus.
    if (z < 0) z *= 1.07 - 0.36 * weich(0.04, -ry, y)
    // Unter dem Kiefer steigt die Linie vom Kinn zum Ohr an.
    const hoch = 0.115 * weich(0, -0.24, z) * weich(-0.02, -ry * 1.05, y)
    return ziel.set(sx * h * rx * breit(y), y + hoch, z)
  }

  const grund = (x: number, y: number) => {
    const h = hoehenschnitt(y)
    const m = rundung(y)
    const rest = h ** m - (Math.abs(x) / (rx * breit(y))) ** m
    return rest > 0 ? rz * rest ** (1 / m) : 0
  }

  const lidrand = (u: number, t: number, seite: "oben" | "unten") => {
    const h = seite === "oben" ? auge.oben + 0.036 * t : auge.unten + 0.036 * t
    return h * Math.max(0, 1 - u * u) ** mix(0.62, 0.5, t)
  }
  /** In die gerade gestellte Lage des Auges: x zeigt nach außen. */
  const augenlage = (x: number, y: number): [number, number] => {
    const s = x < 0 ? -1 : 1
    const dx = x * s - auge.x
    return [dx, y - auge.y - auge.neigung * dx]
  }

  const zuege = (x: number, y: number) => {
    const w = Math.abs(x)
    let z = 0
    // Brauenwulst, Stirn, Schläfen.
    z += 0.005 * glocke(w - auge.x * 0.95, 0.09, y - auge.y - 0.066, 0.028)
    z -= 0.007 * glocke(w - 0.225, 0.05, y - 0.08, 0.09)
    // Runde, volle Wangen. Knochen und die Mulde darunter kommen erst mit dem Regler.
    const mark = 1 + dreh("wangen") * 0.9
    z += (0.014 + 0.007 * mf.freude) * glocke(w - 0.135, 0.085, y + 0.135 - 0.01 * mf.freude, 0.068)
    z += 0.012 * (mark - 1) * glocke(w - 0.155, 0.062, y + 0.105, 0.045)
    z -= 0.009 * Math.max(0, mark - 1) * glocke(w - 0.165, 0.05, y + 0.2, 0.05)
    // Kinn, Unterlippenfurche.
    z += 0.024 * kinnkraft * glocke(x, 0.07 * (0.8 + kinnkraft * 0.2), y + ry - 0.05, 0.05)
    z -= 0.004 * glocke(x, 0.055, y - mund.y + mund.unten + mf.unten + 0.02, 0.016)
    if (a.kopf === "kantig") z -= 0.003 * glocke(x, 0.009, y + ry - 0.045, 0.025)
    // Der Mund sitzt auf einer leichten Wölbung.
    z += 0.012 * glocke(x, 0.105, y - mund.y, 0.062)
    // Augenhöhlen, innen am tiefsten.
    z -= (0.009 + af.tief) * glocke(w - auge.x * 0.92, 0.072, y - auge.y - 0.006, 0.055)

    // Nase: Rücken, Spitze, Flügel. Unter der Spitze fällt sie steil ab.
    const ny = nase.y
    const t = klemme((nase.wurzel - y) / (nase.wurzel - ny), 0, 1.15)
    const ab = y < ny ? weich(ny - 0.07, ny + 0.002, y) : 1
    const ein = weich(nase.wurzel + 0.055, nase.wurzel - 0.012, y)
    const s = (0.025 + 0.007 * t) * nase.b
    const hoch = nase.hoehe * (0.1 + 0.36 * t ** 1.7) + nf.hoecker * Math.exp(-(((t - 0.42) / 0.2) ** 2))
    z += hoch * 0.92 * ein * ab * Math.exp(-((Math.abs(x) / s) ** 2))
    const sr = nf.spitzenradius * 1.32
    z += nf.spitze * 1.45 * glocke(x, sr, y - ny - nf.stups + 0.006, sr * (y < ny + nf.stups - 0.006 ? 0.98 : 1.12))
    z += nase.hoehe * 0.27 * weich(ny - 0.042, ny - 0.014, y) * glocke(w - 0.034 * nase.b, 0.0185 * nase.b, y - ny + 0.006, 0.0215)
    z -= 0.0015 * glocke(w - 0.055 * nase.b, 0.01, y - ny + 0.006, 0.018)

    // Rinne zwischen Nase und Lippe.
    const rinne = weich(ny - 0.03, ny - 0.045, y) * weich(mund.y + mund.oben * 0.9, mund.y + mund.oben + 0.012, y)
    z -= 0.0018 * rinne * Math.exp(-((x / 0.008) ** 2))
    z += 0.001 * rinne * Math.exp(-(((w - 0.0135) / 0.006) ** 2))

    // Falte von der Nase zum Mundwinkel, Grübchen, Alter.
    const nl = klemme((ny - y) / Math.max(0.03, ny - mund.y))
    const bahn = mix(0.052 * nase.b, mund.w + 0.021, nl ** 0.8)
    const tiefe = 0.0007 * mf.freude + 0.0055 * falten
    z -= tiefe * Math.exp(-(((w - bahn) / 0.0095) ** 2)) * weich(ny + 0.02, ny - 0.012, y) * weich(mund.y - 0.03, mund.y + 0.006, y)
    if (falten > 0) {
      for (let i = 0; i < 3; i++) {
        const fy = auge.y + 0.13 + i * 0.03 + 0.004 * Math.sin(x * 26 + i * 2)
        z -= 0.0032 * falten * Math.exp(-(((y - fy) / 0.0035) ** 2)) * weich(0.17, 0.09, w)
      }
      const [dx, dy] = augenlage(x, y)
      for (const k of [-0.5, 0, 0.5]) z -= 0.003 * falten * Math.exp(-(((dy - k * (dx - auge.w * 0.8)) / 0.0026) ** 2)) * weich(auge.w + 0.006, auge.w + 0.014, dx) * weich(auge.w + 0.05, auge.w + 0.03, dx)
      z -= 0.0035 * falten * Math.exp(-(((dy + auge.unten + 0.017 - 0.2 * Math.abs(dx)) / 0.0045) ** 2)) * weich(auge.w * 1.05, auge.w * 0.5, Math.abs(dx))
      for (const k of [-1, 1]) z -= 0.0025 * falten * glocke(x - k * 0.011, 0.003, y - auge.y - 0.06, 0.018)
    }
    return z
  }

  // Der Augapfel liegt knapp hinter der Haut.
  auge.z = grund(auge.x, auge.y) - 0.0085 - af.tief * 0.6 - auge.r

  /** Vordere Oberfläche mit allen Zügen: Tiefe z für eine Stelle im Gesicht. */
  const tiefe = (x: number, y: number): number => {
    const g = grund(x, y)
    let z = g + zuege(x, y) * weich(0, 0.09, g)
    const w = Math.abs(x)
    // Lider legen sich über den Augapfel.
    const [dx, dy] = augenlage(x, y)
    const R = auge.r * 1.07
    const q = R * R - (w - auge.x) ** 2 - (y - auge.y) ** 2
    if (q > 0) {
      // Außerhalb der Lider tritt die Kugel zurück, sonst entsteht ein Ring unter dem Auge.
      const kugel = auge.z + Math.sqrt(q) - 16 * Math.max(0, Math.hypot(dx, dy) - auge.w * 0.92) ** 2
      z = weichMax(z, kugel, 0.036)
      const u = dx / auge.w
      if (Math.abs(u) < 1.15) {
        const rand = lidrand(klemme(u, -1, 1), 0, "oben")
        if (af.falte) z -= 0.0018 * Math.exp(-(((dy - rand - af.falte) / 0.0046) ** 2)) * weich(1.15, 0.75, Math.abs(u))
        if (af.haube) z += af.haube * weich(rand + af.falte * 0.8, rand + af.falte + 0.006, dy) * weich(rand + 0.05, rand + 0.02, dy) * weich(1.15, 0.5, Math.abs(u - 0.15))
        // Tränensack, beim Lächeln deutlicher.
        z += (0.0004 + 0.0014 * mf.freude + 0.002 * falten) * Math.exp(-(((dy + lidrand(klemme(u, -1, 1), 0, "unten") + 0.009) / 0.006) ** 2)) * weich(1.1, 0.6, Math.abs(u))
      }
    }
    // Lippen.
    const u = x / mund.w
    if (Math.abs(u) < 1.25) {
      const k = klemme(u, -1, 1)
      const m = linie(k)
      const s = spalt(k)
      const rund = 0.0125 * fuelle ** 0.6 * (1 - 0.2 * mf.freude)
      const o = m + mf.oben * s
      const un = m - mf.unten * s
      if (y >= m) {
        const v = (y - o) / Math.max(0.004, lippeOben(k))
        if (v < 1.6) z += rund * wulst(v) * weich(1.02, 0.6, Math.abs(u)) * 0.86
      } else {
        const v = (un - y) / Math.max(0.004, lippeUnten(k))
        if (v < 1.6) z += rund * wulst(v) * weich(1.02, 0.55, Math.abs(u)) * 1.08
      }
      z -= (0.0025 + 0.003 * mf.freude) * glocke(Math.abs(x) - mund.w - 0.004, 0.009, y - linie(1) - (x < 0 ? -2 * mf.schief : 0), 0.012)
    }
    return z
  }

  const senkrecht = (x: number, y: number, ziel = new THREE.Vector3()) => {
    const e = 0.0016
    return ziel.set(-(tiefe(x + e, y) - tiefe(x - e, y)) / (2 * e), -(tiefe(x, y + e) - tiefe(x, y - e)) / (2 * e), 1).normalize()
  }

  /** Umriss der Augenöffnung, bei `t` = 1 weit draußen auf der Haut. */
  const augenring = (s: number, w: number, t: number): [number, number] => {
    const u = Math.cos(w)
    const breite = auge.w + 0.035 * t
    const y = Math.sin(w) >= 0 ? lidrand(u, t, "oben") : -lidrand(u, t, "unten")
    // Der höchste Punkt des Oberlids liegt etwas innen, der tiefste des Unterlids etwas außen.
    const dx = u * breite - Math.sign(y) * 0.12 * (1 - u * u) * breite * (1 - t)
    return [s * (auge.x + dx), auge.y + auge.neigung * dx + y]
  }
  const mundring = (w: number, t: number): [number, number] => {
    const u = Math.cos(w)
    const s = spalt(u)
    const o = Math.sin(w) >= 0
    const aussen = 0.024
    const y = o ? mf.oben * s + t * (lippeOben(u) * 1.0 + aussen * Math.abs(Math.sin(w)) ** 0.8) : -mf.unten * s - t * (lippeUnten(u) + aussen * Math.abs(Math.sin(w)) ** 0.8)
    return [u * (mund.w + aussen * t), linie(u) + y]
  }

  /** Wie tief eine Stelle in einer Öffnung liegt: 0 am Rand der Öffnung, 1 am äußeren Ring, darüber außerhalb. */
  const inAuge = (x: number, y: number) => {
    const [dx, dy] = augenlage(x, y)
    if (Math.abs(dx) > auge.w + 0.036 || Math.abs(dy) > 0.085) return 9
    for (let t = 0; t <= 1; t += 0.125) {
      const u = dx / (auge.w + 0.035 * t)
      if (Math.abs(u) < 1 && dy < lidrand(u, t, "oben") && dy > -lidrand(u, t, "unten")) return t
    }
    return 9
  }
  const inMund = (x: number, y: number) => {
    if (Math.abs(x) > mund.w + 0.024 || Math.abs(y - mund.y) > 0.13) return 9
    for (let t = 0; t <= 1; t += 0.125) {
      const u = x / (mund.w + 0.024 * t)
      if (Math.abs(u) >= 1) continue
      const s = spalt(u)
      const d = y - linie(u)
      const rand = 0.024 * Math.sqrt(1 - u * u) ** 0.8
      if (d < mf.oben * s + t * (lippeOben(u) + rand) && d > -mf.unten * s - t * (lippeUnten(u) + rand)) return t
    }
    return 9
  }

  /* ---------- Hautfarbe ---------- */

  const haut = rgb(a.haut)
  const hell = (haut[0] + haut[1] + haut[2]) / 3
  const blut: Rgb = [haut[0] * 1.0, haut[1] * 0.52, haut[2] * 0.48]
  const schatten: Rgb = [haut[0] * 0.62, haut[1] * 0.47, haut[2] * 0.44]
  const lippen = a.lippenstift === "keiner"
    ? mischRgb([haut[0] * 0.8, haut[1] * 0.42, haut[2] * 0.4], rgb("#a8483f"), 0.12 + 0.1 * hell)
    : mischRgb([haut[0] * 0.8, haut[1] * 0.42, haut[2] * 0.4], rgb(a.lippenfarbe), a.lippenstift === "zart" ? 0.55 : 0.94)
  const lid = rgb(a.lidfarbe)
  const mitSchatten = a.lider === "schatten" || a.lider === "beides"
  const helleHaut = mischRgb(haut, [0.93, 0.78, 0.68], 0.82)

  const farbe = (x: number, y: number, z: number): Rgb => {
    let c: Rgb = haut
    const w = Math.abs(x)
    // Leichte Unruhe, sonst wirkt die Haut wie Kunststoff.
    const r = rausch(x * 34 + 7, y * 34) * 0.6 + rausch(x * 90, y * 90 + 3) * 0.4 - 0.5
    c = mischRgb(c, r > 0 ? blut : [haut[0] * 1.05, haut[1] * 1.05, haut[2] * 1.05], Math.abs(r) * 0.05)
    if (z < 0) return c
    const rosig = a.haut_extra === "wangen" ? 0.62 : 0.24
    c = mischRgb(c, blut, rosig * glocke(w - 0.15, 0.07, y + 0.125, 0.052))
    c = mischRgb(c, blut, 0.16 * glocke(x, 0.045, y - nase.y, 0.036))
    c = mischRgb(c, blut, 0.08 * glocke(x, 0.06, y + ry - 0.05, 0.04))
    c = mischRgb(c, schatten, 0.1 * glocke(w - auge.x + 0.012, 0.055, y - auge.y, 0.032))
    const [dx, dy] = augenlage(x, y)
    if (Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1) {
      const u = klemme(dx / auge.w, -1, 1)
      const o = lidrand(u, 0, "oben")
      if (af.falte) c = mischRgb(c, schatten, 0.32 * Math.exp(-(((dy - o - af.falte) / 0.0036) ** 2)) * weich(1.1, 0.7, Math.abs(dx / auge.w)))
      if (mitSchatten) c = mischRgb(c, lid, 0.72 * weich(o - 0.004, o, dy) * weich(o + 0.04, o + 0.008, dy) * weich(0.085, 0.04, Math.abs(dx)))
    }
    // Lippen samt weichem Rand.
    const u = x / mund.w
    if (Math.abs(u) < 1.03) {
      const k = klemme(u, -0.999, 0.999)
      const m = linie(k)
      const s = spalt(k)
      const v = y >= m ? (y - m - mf.oben * s) / Math.max(0.0035, lippeOben(k)) : (m - mf.unten * s - y) / Math.max(0.0035, lippeUnten(k))
      const scharf = a.lippenstift === "matt" ? 0.08 : 0.2
      const l = weich(1 + scharf, 1 - scharf, v) * weich(1.03, 0.95, Math.abs(u))
      if (l > 0) {
        const rille = 0.97 + 0.05 * rausch(x * 420 + 5, y * 24)
        const ton = (y >= m ? 0.88 : 1.04) * rille
        c = mischRgb(c, [lippen[0] * ton, lippen[1] * ton, lippen[2] * ton], l)
      }
    }
    // Falten und Nasenflügel tragen etwas Schatten.
    c = mischRgb(c, schatten, 0.1 * glocke(w - 0.055 * nase.b, 0.01, y - nase.y + 0.006, 0.015))
    if (a.haut_extra === "sprossen") {
      const feld = glocke(w - 0.085, 0.1, y + 0.075, 0.055)
      for (const [g, st, p] of [[78, 0.6, 0.45], [54, 0.75, 0.32]] as const) {
        const i = Math.floor(x * g)
        const j = Math.floor(y * g)
        for (let ii = i - 1; ii <= i + 1; ii++)
          for (let jj = j - 1; jj <= j + 1; jj++) {
            if (wurf(ii + g, jj) > p * (0.35 + feld)) continue
            const d = Math.hypot(x * g - ii - wurf(ii, jj + 9), y * g - jj - wurf(ii + 5, jj))
            c = mischRgb(c, [haut[0] * 0.62, haut[1] * 0.4, haut[2] * 0.32], st * feld * weich(0.34, 0.12, d))
          }
      }
    }
    if (a.haut_extra === "leberfleck") c = mischRgb(c, [0.09, 0.045, 0.03], 0.88 * weich(0.0075, 0.0045, Math.hypot(x - mund.w * 0.92, y - mund.y - 0.047)))
    if (a.haut_extra === "narbe") {
      const s = klemme((y - 0.02) / 0.1)
      const d = Math.abs(x + auge.x + 0.028 - (s - 0.5) * 0.024 + 0.003 * Math.sin(s * 14))
      c = mischRgb(c, mischRgb(blut, [0.95, 0.75, 0.68], 0.6), 0.75 * weich(0.0052, 0.002, d) * weich(0.018, 0.03, y) * weich(0.118, 0.105, y))
    }
    if (a.haut_extra === "vitiligo") {
      const v = rausch(x * 11 + 3.2, y * 11 + 1.7) * 0.7 + rausch(x * 33, y * 33) * 0.3
      const um = glocke(w - auge.x, 0.075, y - auge.y, 0.06) * 0.3 + glocke(x - 0.03, 0.1, y - mund.y, 0.07) * 0.32
      c = mischRgb(c, helleHaut, weich(0.6, 0.66, v + um))
    }
    return c
  }

  return {
    rx, ry, rz, n, auge, nase, mund, mf, af, falten, haut, blut, schatten, lippen,
    schaedel, grund, tiefe, senkrecht, augenring, mundring, inAuge, inMund, farbe, breit, linie, spalt, lippeOben, lippeUnten, lidrand,
  }
}

/** Querschnitt einer Lippe: `v` = 0 an der Öffnung, 1 am Lippenrand. */
const wulst = (v: number) => (v < 0 ? Math.max(0, 0.72 + v * 0.9) : v < 1 ? 0.72 + 0.28 * Math.sin(Math.min(1, v / 0.42) * Math.PI * 0.5) - 0.78 * weich(0.42, 1.08, v) : 0.22 * weich(1.5, 1, v))
