import * as THREE from "three"
import type { Avatar } from "./avatar"
import type { Feinheit, Netz } from "./gesicht"
import { klemme, mischRgb, mix, rausch, rgb, weich, wurf, type Flaeche, type Rgb } from "./kopf"

type Maske = (x: number, y: number, z: number) => number

/** Wo der Bart wächst: 0 = nichts, 1 = dicht. `null` ohne Bart. */
export function bartmaske(a: Avatar, k: Flaeche): Maske | null {
  if (a.bart === "kein") return null
  const { mund: m, mf, nase } = k
  const ecke = m.y + mf.bogen * 0.7
  const wangen: Maske = (x, y, z) => {
    const w = Math.abs(x) / k.rx
    if (z < -0.06) return 0
    // Obere Kante: von der Kotelette im Bogen zum Mundwinkel, untere Kante am Hals.
    const kante = mix(ecke - 0.014, 0.01, weich(0.36, 0.95, w) ** 1.7) + (rausch(x * 60) - 0.5) * 0.007
    return weich(kante + 0.007, kante - 0.014, y) * weich(-0.055, -0.02, z)
  }
  const lippenfrei = (x: number, y: number) => {
    const u = x / m.w
    if (Math.abs(u) > 1.12) return 1
    const c = klemme(u, -1, 1)
    const l = k.linie(c)
    const s = k.spalt(c)
    const oben = l + mf.oben * s + k.lippeOben(c)
    const unten = l - mf.unten * s - k.lippeUnten(c)
    return Math.max(weich(oben + 0.001, oben + 0.0065, y), weich(unten - 0.002, unten - 0.009, y), weich(1.0, 1.1, Math.abs(u)))
  }
  const schnurr = (weit: number): Maske => (x, y, z) => {
    if (z < 0) return 0
    const w = Math.abs(x)
    const oben = nase.y - 0.036 - 0.35 * Math.max(0, w - 0.03)
    const c = klemme(x / m.w, -1, 1)
    const unten = k.linie(c) + mf.oben * k.spalt(c) + k.lippeOben(c) * 0.75 - Math.max(0, w - m.w) * 0.8
    return weich(oben + 0.004, oben - 0.006, y) * weich(unten - 0.002, unten + 0.006, y) * weich(m.w * weit, m.w * weit - 0.016, w)
  }
  const kinn = (breit: number, seitlich: boolean): Maske => (x, y, z) => {
    if (z < 0) return 0
    const w = Math.abs(x)
    const steg = seitlich ? weich(m.w + 0.024, m.w + 0.014, w) * weich(m.w - 0.004, m.w + 0.006, w) * weich(ecke + 0.03, ecke + 0.01, y) : 0
    const unten = weich(m.y - m.unten - mf.unten - 0.006, m.y - m.unten - mf.unten - 0.02, y) * weich(breit, breit - 0.016, w)
    return Math.max(unten, steg)
  }
  const frei = (f: Maske): Maske => (x, y, z) => (z > 0 ? f(x, y, z) * lippenfrei(x, y) : f(x, y, z))
  const beide = (f: Maske, g: Maske): Maske => (x, y, z) => Math.max(f(x, y, z), g(x, y, z))
  switch (a.bart) {
    case "schnurr": return frei(schnurr(1.12))
    case "zwirbel": return frei(schnurr(1.0))
    case "kinn": return frei(kinn(0.05, false))
    case "henri": return frei(beide(schnurr(1.32), kinn(m.w + 0.02, true)))
    case "koteletten": return (x, y, z) => (z < 0.2 ? wangen(x, y, z) * weich(0.62, 0.8, Math.abs(x) / k.rx) * weich(-0.2, -0.165, y) : 0)
    default: return frei(beide(wangen, schnurr(1.3)))
  }
}

export function baueBart(netz: Netz, a: Avatar, k: Flaeche, fein: Feinheit) {
  const maske = bartmaske(a, k)
  if (!maske || a.bart === "stoppeln") return
  const f = rgb(a.bartfarbe)
  const grau = a.straehnen === "grau"
  const ton = (s: number, t = 0): Rgb => {
    const n = rausch(s, t)
    const c = grau ? mischRgb(f, [0.58, 0.57, 0.55], weich(0.4, 0.7, rausch(s * 1.7 + 4, 3)) * 0.8) : f
    const l = 0.62 + 0.72 * n
    return [c[0] * l, c[1] * l, c[2] * l]
  }
  const dick = { schnurr: 0.019, zwirbel: 0.016, kinn: 0.026, henri: 0.013, koteletten: 0.015, kurz: 0.0125, voll: 0.036, lang: 0.042 }[a.bart as "kurz"]
  const lang = { voll: 0.055, lang: 0.24, kinn: 0.045 }[a.bart as "voll"] ?? 0
  const kinnY = -k.ry
  const n = new THREE.Vector3()
  /** Haut plus Bart an einer Stelle. */
  const heb = (p: THREE.Vector3, m: number, mehr = 0) => {
    n.set(p.x / k.rx ** 2, p.y / k.ry ** 2, p.z / k.rz ** 2).normalize()
    if (p.z > 0.12) k.senkrecht(p.x, p.y, n).lerp(n.clone().set(p.x / k.rx ** 2, p.y / k.ry ** 2, p.z / k.rz ** 2).normalize(), 0.4).normalize()
    const s = Math.atan2(p.x, 0.5 + p.y) * 60
    const relief = rausch(s, p.y * 9) * 0.6 + rausch(s * 2.6, p.y * 20) * 0.4 - 0.5
    const kinn = weich(k.mund.y - 0.03, kinnY + 0.04, p.y)
    // An den Wangen liegt der Bart an, zum Kinn wird er voller.
    const fuelle = lang > 0.05 ? mix(0.32, 1, weich(-0.05, -0.27, p.y)) : 1
    p.addScaledVector(n, (dick * fuelle * (1 + relief * 0.62) * m ** 0.6 + mehr) * (1 + (lang ? 0.35 * kinn : 0)))
    if (lang) {
      const zug = kinn * m * weich(-0.02, 0.14, p.z)
      p.y -= lang * zug * (0.82 + 0.36 * rausch(s * 0.4 + 7)) * (1 - 0.88 * weich(0.03, 0.17, Math.abs(p.x)))
      p.x *= 1 - (a.bart === "lang" ? 0.3 : 0.08) * zug
      if (a.bart === "lang") p.z += 0.02 * zug
    }
    return p
  }
  const punkt = (x: number, y: number) => new THREE.Vector3(x, y, k.tiefe(x, y))

  // Fläche in Kopfwinkeln nur dort, wo ein Bart wachsen kann: feiner als das Gesicht.
  const spalten = [54, 104, 210][fein]!
  const reihen = [30, 56, 110][fein]!
  netz.gitter(spalten, reihen, (i, j, p) => {
    const u = (i / (spalten - 1)) * 2 - 1
    k.schaedel(105 * (0.62 * u + 0.38 * u ** 3), 88 + (92 * j) / (reihen - 1), p)
    if (p.z > 0) p.z = k.tiefe(p.x, p.y)
    const m = maske(p.x, p.y, p.z)
    heb(p, m, -0.006 * (1 - m))
  }, (_i, _j, p) => ton(Math.atan2(p.x, 0.5 + p.y) * 60, p.y * 9), {
    rau: 0.72,
    kehre: true,
    alle: true,
    ohne: (i, j) => {
      const u = (i / (spalten - 1)) * 2 - 1
      const p = k.schaedel(105 * (0.62 * u + 0.38 * u ** 3), 88 + (92 * j) / (reihen - 1), n.clone())
      if (p.z > 0) p.z = k.tiefe(p.x, p.y)
      return maske(p.x, p.y, p.z) <= 0
    },
  })

  if (a.bart === "zwirbel" || a.bart === "schnurr") {
    // Zwei geschwungene Hälften, beim Zwirbelbart mit hochgedrehten Spitzen.
    for (const s of [-1, 1])
      for (let i = 0; i < [3, 5, 9][fein]!; i++) {
        const q = (i / ([3, 5, 9][fein]! - 1)) * 2 - 1
        const y0 = k.nase.y - 0.05 + q * 0.009
        const w = k.mund.w
        const pfad = a.bart === "zwirbel"
          ? [punkt(s * 0.004, y0), punkt(s * w * 0.55, y0 - 0.013 + q * 0.004), punkt(s * w * 1.12, y0 - 0.017 + q * 0.002), punkt(s * w * 1.5, y0 + 0.004), punkt(s * w * 1.52, y0 + 0.03)]
          : [punkt(s * 0.004, y0), punkt(s * w * 0.5, y0 - 0.009 + q * 0.004), punkt(s * w * 0.98, y0 - 0.022 + q * 0.003), punkt(s * w * 1.18, y0 - 0.044)]
        pfad.forEach((p, j) => (p.z += [0.013, 0.019, 0.014, 0.012, 0.012][j]! * (1 - 0.25 * q * q)))
        const kurve = new THREE.CatmullRomCurve3(pfad)
        netz.schlauch((t) => kurve.getPoint(t), (t) => {
          const d = (fein ? 0.0062 : 0.0095) * Math.min(1, 0.5 + t * 3) * (1 - t ** 2.4 * 0.86)
          return [d, d * 1.1]
        }, (t, v) => ton(i * 4 + Math.cos(v) + s * 9, t * 3), { schritte: [6, 10, 18][fein]!, seiten: [4, 5, 7][fein]!, rau: 0.6 })
      }
  }
  if (!fein) return
  // Einzelne Haare lösen die Kontur auf.
  const anzahl = Math.round({ schnurr: 60, zwirbel: 50, kinn: 90, henri: 170, koteletten: 130, kurz: 420, voll: 420, lang: 420 }[a.bart as "kurz"] * (fein === 2 ? 1 : 0.3))
  for (let i = 0; i < anzahl * 6 && i < 3000; i++) {
    if (netzVoll(i, anzahl)) break
    const phi = (wurf(i, 1) * 2 - 1) * 92
    const p = k.schaedel(phi, 92 + wurf(i, 2) * 72)
    if (p.z > 0) p.z = k.tiefe(p.x, p.y)
    const m = maske(p.x, p.y, p.z)
    if (m < 0.25) continue
    const x = p.x
    const wurzel = heb(p.clone(), m * 0.8)
    n.set(x / k.rx ** 2, p.y / k.ry ** 2, p.z / k.rz ** 2).normalize()
    const l = (a.bart === "voll" || a.bart === "lang" ? 0.026 : 0.012) * (0.7 + wurf(i, 3) * 0.6)
    const seit = (wurf(i, 4) - 0.5) * 0.6 + klemme(x * 3, -0.5, 0.5)
    const spitze = wurzel.clone().addScaledVector(n, l * 0.05)
    spitze.x += seit * l
    spitze.y -= l * 0.9
    const mitte = wurzel.clone().lerp(spitze, 0.5).addScaledVector(n, l * 0.13)
    netz.haar(wurzel, mitte, spitze, fein === 2 ? 0.0013 : 0.0022, ton(i * 1.3), 2)
  }
}
const netzVoll = (i: number, anzahl: number) => i > anzahl * 2.2
