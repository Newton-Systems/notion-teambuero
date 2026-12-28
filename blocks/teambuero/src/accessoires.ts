import * as THREE from "three"
import type { Avatar } from "./avatar"
import type { Feinheit, Netz } from "./gesicht"
import { FLACH, ueber } from "./haare"
import { klemme, mischRgb, mix, rausch, rgb, weich, type Flaeche, type Rgb } from "./kopf"

const GRAD = Math.PI / 180
const mal = (c: Rgb, f: number): Rgb => [c[0] * f, c[1] * f, c[2] * f]

/** Umrisse der Gläser: halbe Breite, halbe Höhe, Rundung, dazu eine Verformung je Winkel. */
const GLAS: Record<Exclude<Avatar["brille"], "keine">, { b: number; h: number; n: number; dick: number; form?: (c: number, d: number) => [number, number] }> = {
  rund: { b: 0.073, h: 0.07, n: 2, dick: 0.0042 },
  eckig: { b: 0.079, h: 0.054, n: 5, dick: 0.0078 },
  halb: { b: 0.077, h: 0.052, n: 3.6, dick: 0.0062, form: (c, d) => [c * (d < 0 ? 1 - 0.1 * -d : 1), d] },
  panto: { b: 0.075, h: 0.066, n: 2.6, dick: 0.0066, form: (c, d) => [c * (d < 0 ? 1 - 0.16 * d * d : 1), d] },
  katze: { b: 0.08, h: 0.053, n: 3, dick: 0.0072, form: (c, d) => [c * (d > 0 ? 1.04 : 0.9), d + 0.34 * weich(0.35, 1, c) * weich(-0.3, 0.7, d)] },
  pilot: { b: 0.08, h: 0.069, n: 2.7, dick: 0.0036, form: (c, d) => [c * (d < 0 ? 1 - 0.2 * d * d : 1) + (d < 0 ? 0.09 * -d : 0), d] },
  sonne: { b: 0.083, h: 0.06, n: 3.6, dick: 0.0085, form: (c, d) => [c * (d < 0 ? 1 - 0.1 * -d : 1), d] },
}

export function baueBrille(netz: Netz, a: Avatar, k: Flaeche, fein: Feinheit) {
  if (a.brille === "keine") return
  const g = GLAS[a.brille]
  const farbe = rgb(a.brillenfarbe)
  const metall = a.brille === "rund" || a.brille === "pilot"
  const rau = metall ? 0.22 : 0.3
  const { auge, nase } = k
  const x0 = Math.max(auge.x, g.b + 0.02)
  const y0 = auge.y - 0.006
  const z0 = Math.max(k.tiefe(auge.x, auge.y + 0.055), k.tiefe(auge.x, auge.y), k.tiefe(x0 - g.b, y0)) + 0.017
  const ton = (p: THREE.Vector3): Rgb => {
    // Hornmuster, sehr dezent.
    const n = metall ? 1 : 0.72 + 0.6 * rausch(p.x * 60 + p.z * 40, p.y * 60)
    return mal(farbe, n)
  }
  const m = new THREE.Matrix4()
  for (const s of [-1, 1]) {
    m.makeRotationFromEuler(new THREE.Euler(-0.06, s * 0.16, 0)).setPosition(s * x0, y0, z0)
    const rand = (w: number, f = 1) => {
      const c0 = Math.cos(w)
      const d0 = Math.sin(w)
      const r = (Math.abs(c0) ** g.n + Math.abs(d0) ** g.n) ** (-1 / g.n)
      const [c, d] = g.form?.(c0 * r, d0 * r) ?? [c0 * r, d0 * r]
      return new THREE.Vector3(s * c * g.b * f, d * g.h * f, -0.012 * (c * c) * f * f).applyMatrix4(m)
    }
    const um = [16, 28, 56][fein]!
    const seiten = [4, 6, 10][fein]!
    const voll = a.brille !== "halb"
    const n = new THREE.Vector3(0, 0, 1).transformDirection(m)
    netz.gitter(um + (voll ? 0 : 1), seiten + 1, (i, j, p) => {
      const w = voll ? (i / um) * Math.PI * 2 : -0.12 + (i / um) * (Math.PI + 0.24)
      const v = (j / seiten) * Math.PI * 2
      const q = rand(w)
      const aus = q.clone().sub(rand(w, 0.9)).normalize()
      const oben = (a.brille === "sonne" || a.brille === "katze" || a.brille === "panto") && Math.sin(w) > 0 ? 1 + 0.35 * Math.sin(w) : 1
      p.copy(q).addScaledVector(aus, Math.cos(v) * g.dick * oben).addScaledVector(n, Math.sin(v) * g.dick * (metall ? 1 : 0.8))
    }, (_i, _j, p) => ton(p), { rund: voll, rau })
    if (a.brille === "halb") {
      netz.gitter(um + 1, 4, (i, j, p) => {
        const w = Math.PI + (i / um) * Math.PI
        const v = (j / 3) * Math.PI * 2
        const q = rand(w)
        p.copy(q)
        p.x += Math.cos(v) * 0.0012
        p.y += Math.cos(v) * 0.0012
        p.addScaledVector(n, Math.sin(v) * 0.0012)
      }, () => [0.6, 0.62, 0.64], { rau: 0.2 })
    }
    if (a.brille === "sonne" || a.brille === "pilot") {
      netz.gitter(um, 5, (i, j, p) => p.copy(rand((i / um) * Math.PI * 2, j / 4)).addScaledVector(n, 0.004 * (1 - (j / 4) ** 2)), (_i, _j, p) => {
        const t = weich(y0 - g.h, y0 + g.h, p.y)
        return a.brille === "pilot" ? mischRgb([0.2, 0.11, 0.05], [0.05, 0.035, 0.03], t) : mischRgb([0.085, 0.075, 0.08], [0.02, 0.02, 0.026], t)
      }, { rund: true, rau: 0.06 })
    }
    // Bügel mit Scharnier, hinter dem Ohr nach unten gebogen.
    const an = rand(0.42)
    const ohr = k.schaedel(s * 92, 92)
    // Er folgt der Schläfe, statt seitlich abzustehen.
    const schlaefe = k.schaedel(s * 62, 88)
    const buegel = new THREE.CatmullRomCurve3([an, new THREE.Vector3(s * Math.max(Math.abs(schlaefe.x) + 0.009, Math.abs(mix(an.x, ohr.x, 0.45))), an.y - 0.002, schlaefe.z), new THREE.Vector3(ohr.x + s * 0.011, an.y - 0.004, ohr.z + 0.05), new THREE.Vector3(ohr.x + s * 0.006, an.y - 0.016, ohr.z - 0.03), new THREE.Vector3(ohr.x - s * 0.006, an.y - 0.07, ohr.z - 0.075)])
    netz.schlauch((t) => buegel.getPoint(t), (t) => (metall ? [0.0034, 0.0034] : [0.0042, mix(0.0085, 0.006, t)]), (t) => ton(buegel.getPoint(t)), { schritte: [6, 12, 26][fein]!, seiten: [4, 6, 8][fein]!, oben: new THREE.Vector3(0, 1, 0), rau })
    if (fein && metall) {
      netz.form(new THREE.SphereGeometry(1, 10, 8), [s * (0.024 * nase.b + 0.006), y0 - 0.018, k.tiefe(0.026 * nase.b, y0 - 0.018) + 0.006], [0.78, 0.72, 0.66], { skala: [0.0045, 0.0105, 0.0065], rot: [0, s * 0.7, s * 0.25], rau: 0.2 })
    }
  }
  // Steg: folgt dem Nasenrücken.
  const steg = (hoch: number, bogen: number) => {
    const b = x0 - g.b * 0.93
    const z = Math.max(z0 - 0.004, k.tiefe(0, y0 + hoch + bogen) + 0.007)
    const kurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-b, y0 + hoch, z0 - 0.008), new THREE.Vector3(0, y0 + hoch + bogen, z * 2 - z0 + 0.004), new THREE.Vector3(b, y0 + hoch, z0 - 0.008))
    netz.schlauch((t) => kurve.getPoint(t), () => [g.dick * (metall ? 0.9 : 0.85), g.dick * (metall ? 0.9 : 1.15)], (t) => ton(kurve.getPoint(t)), { schritte: [4, 8, 16][fein]!, seiten: [4, 6, 8][fein]!, oben: new THREE.Vector3(0, 1, 0), rau })
  }
  steg(0.014, 0.012)
  if (a.brille === "pilot") steg(0.05, 0.003)
}

/** Stoffschale mit fester Dicke, von oben bis zu einer Linie. */
function kappe(netz: Netz, k: Flaeche, fein: Feinheit, von: number | ((phi: number) => number), bis: (phi: number) => number, ab: (phi: number, v: number) => number, farbe: (phi: number, v: number) => Rgb, rau = 0.85) {
  const spalten = [32, 64, 150][fein]!
  const reihen = [10, 20, 46][fein]!
  netz.gitter(spalten, reihen, (i, j, p) => {
    const phi = (i / spalten) * 360 - 180
    const v = Math.min(1, j / (reihen - 3))
    const a = typeof von === "number" ? von : von(phi)
    const innen = j > reihen - 3 ? [0.45, -0.1][j - reihen + 2]! : 1
    ueber(k, phi, mix(a, bis(phi), v), ab(phi, v) * innen, p)
  }, (i, j) => farbe((i / spalten) * 360 - 180, Math.min(1, j / (reihen - 3))), { rund: true, rau })
}
const rund = (vorn: number, hinten: number) => (phi: number) => mix(vorn, hinten, 0.5 - 0.5 * Math.cos(phi * GRAD))

export function baueBedeckung(netz: Netz, a: Avatar, k: Flaeche, fein: Feinheit) {
  const f = rgb(a.kopffarbe)
  const dunkel = mal(f, 0.62)
  const hell = mischRgb(f, [1, 0.97, 0.9], 0.35)
  const voll = !FLACH.includes(a.kopfbedeckung) && !["glatze", "stoppel", "kranz"].includes(a.frisur)
  const haar = voll ? { afro: 0.135, locken: 0.055, wuschel: 0.08, tolle: 0.06, dreads: 0.06, flechten: 0.03, zopf: 0.035, zoepfe: 0.035 }[a.frisur as "afro"] ?? 0.05 : 0.02
  switch (a.kopfbedeckung) {
    case "keine":
      return
    case "muetze": {
      // Strick: senkrechte Maschenrippen, unten ein breiter Umschlag.
      const masche = (phi: number, v: number, n: number) => 0.5 + 0.5 * Math.cos(phi * GRAD * n) * (0.75 + 0.25 * Math.cos(v * 90))
      kappe(netz, k, fein, 0, rund(50, 88), (phi, v) => 0.036 + 0.05 * (1 - v) ** 2 + (fein ? 0.008 * masche(phi, v, 30) : 0), (phi, v) => mal(f, 0.74 + 0.3 * masche(phi, v, 30)))
      kappe(netz, k, fein, (phi) => rund(36, 72)(phi), rund(53, 92), (phi, v) => 0.047 + 0.012 * Math.sin(Math.PI * v) ** 0.5 + (fein ? 0.007 * masche(phi, v, 40) : 0), (phi, v) => mal(hell, 0.72 + 0.3 * masche(phi, v, 40)))
      const m: [number, number, number] = [0, k.ry + 0.125, 0]
      netz.form(new THREE.IcosahedronGeometry(0.075, fein ? 5 : 2), m, hell, { rau: 0.95 })
      if (fein) {
        for (let i = 0; i < 260; i++) {
          const y = 1 - (2 * (i + 0.5)) / 260
          const w = i * 2.39996
          const r = Math.sqrt(1 - y * y)
          const n = new THREE.Vector3(Math.cos(w) * r, y, Math.sin(w) * r)
          const p = n.clone().multiplyScalar(0.066).add(new THREE.Vector3(...m))
          netz.haar(p, p.clone().addScaledVector(n, 0.014), p.clone().addScaledVector(n, 0.026).add(new THREE.Vector3(0, -0.006, 0)), 0.0058, mal(hell, 0.75 + 0.35 * rausch(i * 1.7)), 2)
        }
      }
      return
    }
    case "kappe": {
      const naht = (phi: number) => Math.exp(-((((((phi % 60) + 60) % 60) - 30) / 1.6) ** 2))
      kappe(netz, k, fein, 0, rund(54, 88), (phi, v) => 0.03 + 0.028 * (1 - v) ** 1.5 + 0.0025 * (fein === 2 ? naht(phi) : 0), (phi, v) => mal(f, (0.96 - 0.32 * naht(phi)) * (v > 0.93 ? 0.8 : 1)), 0.8)
      netz.form(new THREE.SphereGeometry(0.019, 12, 8), [0, k.ry + 0.058, 0], dunkel, { skala: [1, 0.6, 1] })
      // Schirm: vorn gerundet und zu den Seiten gebogen.
      const s = [14, 24, 48][fein]!
      const r = [4, 7, 12][fein]!
      for (const unten of [0, 1])
        netz.gitter(s + 1, r + 1, (i, j, p) => {
          const phi = -63 + (i / s) * 126
          const t = j / r
          ueber(k, phi, rund(54, 88)(phi) - 3, 0.026, p)
          const w = Math.cos(phi * GRAD * 1.42)
          p.z += t * 0.205 * Math.max(0, w) ** 0.62
          p.x *= 1 + 0.06 * t
          p.y += -t * 0.065 - 0.05 * t * (phi / 63) ** 2 + 0.02 - (unten ? 0.0075 : 0) * (1 - t ** 6)
        }, (_i, j) => (unten ? mal(dunkel, 0.7) : mal(f, fein === 2 && j % 3 === 1 && j > 2 ? 0.68 : 0.82)), { rau: 0.8 })
      return
    }
    case "hut": {
      const s = [28, 48, 90][fein]!
      const y0 = k.ry * 0.5
      const profil: [number, number][] = [[1.02, 0], [1.01, 0.05], [0.985, 0.13], [0.95, 0.2], [0.88, 0.238], [0.72, 0.245], [0.4, 0.222], [0, 0.205]]
      const X = k.rx + 0.03
      const Z = k.rz + 0.035
      netz.gitter(s, profil.length, (i, j, p) => {
        const w = (i / s) * Math.PI * 2
        const [r, h] = profil[j]!
        // Der Kniff: vorn an beiden Seiten eingedrückt.
        const kniff = h > 0.1 ? 0.1 * Math.exp(-(((Math.abs(Math.sin(w)) - 0.72) / 0.22) ** 2)) * (Math.cos(w) > 0 ? 1 : 0) * weich(0.08, 0.24, h) : 0
        p.set(Math.sin(w) * X * r * (1 - kniff), y0 + h + 0.02 * Math.cos(w) * weich(0.1, 0.24, h), Math.cos(w) * Z * r)
      }, () => f, { rund: true, rau: 0.9, kehre: true })
      netz.gitter(s, 6, (i, j, p) => {
        const w = (i / s) * Math.PI * 2
        const t = [0, 0.5, 1, 1, 0.5, 0][j]!
        const auf = 0.06 * t ** 2 * Math.abs(Math.sin(w)) ** 1.5 - 0.035 * t * Math.max(0, Math.cos(w))
        p.set(Math.sin(w) * (X * 1.02 + 0.155 * t), y0 + auf + (j < 3 ? 0.008 : -0.006) * (t === 1 ? 0.6 : 1), Math.cos(w) * (Z * 1.02 + 0.165 * t))
      }, (_i, j) => (j < 3 ? f : mal(f, 0.72)), { rund: true, rau: 0.9 })
      netz.gitter(s, 4, (i, j, p) => {
        const w = (i / s) * Math.PI * 2
        const r = 1.02 + [0, 0.016, 0.016, 0][j]!
        p.set(Math.sin(w) * X * r, y0 + [0.006, 0.01, 0.052, 0.056][j]!, Math.cos(w) * Z * r)
      }, () => mischRgb(dunkel, [0.03, 0.025, 0.02], 0.6), { rund: true, rau: 0.45, kehre: true })
      return
    }
    case "hijab": {
      // Um die Gesichtsöffnung herum gewickelt: Ringe laufen vom Rand des Gesichts bis zum Hinterkopf.
      const s = [30, 60, 130][fein]!
      const r = [14, 26, 60][fein]!
      const mitte = 98 * GRAD
      netz.gitter(s, r, (i, j, p) => {
        const w = (i / s) * Math.PI * 2
        const oben = Math.cos(w)
        const offen = (oben > 0 ? 49 : 57) * Math.abs(oben) ** 2 + 53 * Math.sin(w) ** 2
        const v = j / (r - 1)
        const rho = mix(offen, 180, klemme((j - 1) / (r - 2)) ** 1.1) * GRAD
        // Richtung auf der Kugel, von der Gesichtsmitte aus gedreht.
        const x = Math.sin(rho) * Math.sin(w)
        const y = Math.sin(rho) * Math.cos(w)
        const z = Math.cos(rho)
        const ky = y * Math.sin(mitte) + z * Math.cos(mitte)
        const kz = z * Math.sin(mitte) - y * Math.cos(mitte)
        const falte = rausch(Math.sin(w) * 5 + v * 7, v * 5 + Math.cos(w) * 2) - 0.5
        ueber(k, Math.atan2(x, kz) / GRAD, Math.acos(klemme(ky, -1, 1)) / GRAD, j === 0 ? -0.004 : 0.03 + 0.028 * weich(0, 0.35, v) + 0.026 * falte * weich(0.03, 0.2, v), p)
      }, (i, j) => {
        const v = j / (r - 1)
        const w = (i / s) * Math.PI * 2
        return mal(f, (j < 2 ? 0.62 : 0.8) + 0.4 * (rausch(Math.sin(w) * 5 + v * 7, v * 5 + Math.cos(w) * 2) - 0.2))
      }, { rund: true, rau: 0.8, kehre: true })
      // Das Tuch legt sich in Falten über Hals und Schultern.
      const t = [10, 18, 40][fein]!
      const faltung = (w: number, v: number) => rausch(Math.sin(w) * 3.2 + v * 6.5 + 8, Math.cos(w) * 3.2 - v * 2) - 0.5
      netz.gitter(s, t, (i, j, p) => {
        const w = (i / s) * Math.PI * 2
        const v = j / (t - 1)
        const hinten = Math.cos(w) < 0 ? 1 : 0
        const bx = mix(0.205, 0.37, weich(0.15, 1, v))
        const bz = mix(0.22, 0.27, weich(0.1, 1, v))
        const q = 0.045 * faltung(w, v) * weich(0, 0.2, v)
        p.set(Math.sin(w) * (bx + q), mix(-0.2, -0.76, v) - 0.1 * weich(0.4, 1, v) * Math.max(0, Math.cos(w)) - 0.05 * hinten * v, Math.cos(w) * (bz + q) - 0.012)
      }, (i, j) => mal(f, 0.74 + 0.55 * (faltung((i / s) * Math.PI * 2, j / (t - 1)) + 0.4)), { rund: true, rau: 0.8 })
      return
    }
    case "turban": {
      kappe(netz, k, fein, 0, rund(52, 92), () => 0.045, () => dunkel)
      // Stoffbahnen, die sich vorn kreuzen.
      const bahnen = 7
      for (let i = 0; i < bahnen; i++)
        for (const s of [-1, 1]) {
          const h = i / (bahnen - 1)
          netz.schlauch((t) => {
            const w = t * Math.PI * 2
            const theta = mix(56, 15, h) + 13 * Math.cos(w) * -1 * (1 - h * 0.6) + 6 * Math.sin(w) * s
            return ueber(k, (w / GRAD) - 180, theta + 14 * (0.5 - 0.5 * Math.cos(w + Math.PI)) * (1 - h), 0.052 + 0.02 * Math.sin(Math.PI * h) + (s > 0 ? 0.008 : 0))
          }, () => [0.021, 0.045], (t, w) => mal(f, (0.78 + 0.22 * Math.cos(w * 2 + i)) * (0.86 + 0.28 * rausch(i * 5 + t * 14, w * 2))), { schritte: [18, 32, 64][fein]!, seiten: [5, 7, 12][fein]!, oben: new THREE.Vector3(0, 1, 0), rau: 0.8 })
        }
      return
    }
    case "kippa":
      return netz.gitter([24, 40, 80][fein]!, 9, (i, j, p) => {
        const w = (i / [24, 40, 80][fein]!) * Math.PI * 2
        const v = [0, 0.2, 0.4, 0.6, 0.8, 0.94, 1, 1, 0.9][j]!
        // Sitzt etwas hinter dem Scheitel.
        const x = Math.sin(w) * v * 0.155
        const z = Math.cos(w) * v * 0.155 - 0.07
        const theta = Math.atan2(Math.hypot(x, z), 0.3) / GRAD
        ueber(k, Math.atan2(x, z) / GRAD, theta, haar * 0.95 + (j > 6 ? 0.002 : 0.012), p)
      }, (i, j) => (j >= 4 && j < 7 ? mischRgb(hell, f, i % 4 < 2 ? 0 : 0.8) : f), { rund: true, rau: 0.85, kehre: false })
    case "kopfhoerer": {
      const ab = Math.min(haar, 0.09) + 0.02
      const buegel = (t: number) => ueber(k, t < 0.5 ? -90 : 90, Math.abs(t - 0.5) * 2 * 84, ab).add(new THREE.Vector3(0, 0, -0.01))
      netz.schlauch(buegel, (_t, w) => [0.0095, 0.024 * (1 + 0.1 * Math.cos(w))], (t) => (Math.abs(t - 0.5) < 0.24 ? dunkel : [0.52, 0.53, 0.55]), { schritte: [12, 22, 44][fein]!, seiten: [6, 8, 12][fein]!, oben: new THREE.Vector3(0, 0, 1), rau: 0.4 })
      for (const s of [-1, 1]) {
        const o = k.schaedel(s * 91, 95)
        const x = o.x + s * Math.max(0.042, Math.min(haar, 0.07))
        const scheibe = (r: number, d: number, ab2: number, c: Rgb, rau: number) => netz.form(new THREE.LatheGeometry([[0, d], [r * 0.7, d], [r * 0.94, d * 0.72], [r, 0], [r * 0.94, -d * 0.72], [r * 0.7, -d], [0, -d]].map(([u, v]) => new THREE.Vector2(u, v)), [16, 26, 44][fein]!), [x + s * ab2, o.y - 0.02, o.z + 0.004], c, { rot: [0, 0, -s * Math.PI / 2], skala: [1.12, 1, 0.92], rau })
        scheibe(0.079, 0.021, -0.012, [0.05, 0.045, 0.045], 0.75)
        scheibe(0.082, 0.02, 0.022, f, 0.35)
        scheibe(0.05, 0.004, 0.044, [0.6, 0.61, 0.63], 0.25)
      }
      return
    }
    case "krone": {
      const gold: Rgb = rgb("#e0a83c")
      const y0 = k.ry * 0.62 + haar * 0.6
      const s = [40, 80, 160][fein]!
      const zacken = 8
      const X = k.rx * 0.83 + haar * 0.7
      const Z = k.rz * 0.83 + haar * 0.7
      const hoehe = (w: number) => 0.075 + 0.085 * (1 - Math.abs((((w * zacken) / (Math.PI * 2)) % 1) * 2 - 1)) ** 1.15
      netz.gitter(s, 6, (i, j, p) => {
        const w = (i / s) * Math.PI * 2
        const h = [0, 0, 1, 1, 0, 0][j]! * hoehe(w)
        const r = [0.975, 1.02, 1.09, 1.065, 0.98, 0.975][j]!
        p.set(Math.sin(w) * X * r, y0 + h, Math.cos(w) * Z * r)
      }, (_i, j) => mal(gold, j === 0 || j > 3 ? 0.7 : 1), { rund: true, rau: 0.22, kehre: true })
      for (const y of [0.008, 0.052]) netz.form(new THREE.TorusGeometry(1, 0.03, 8, s), [0, y0 + y, 0], gold, { rot: [Math.PI / 2, 0, 0], skala: [X * 1.03, Z * 1.03, 0.3], rau: 0.2 })
      for (let i = 0; i < zacken; i++) {
        const w = ((i + 0.5) / zacken) * Math.PI * 2
        netz.form(new THREE.SphereGeometry(0.0145, 12, 8), [Math.sin(w) * X * 1.09, y0 + 0.168, Math.cos(w) * Z * 1.09], gold, { rau: 0.15 })
        netz.form(new THREE.OctahedronGeometry(0.0165, fein ? 1 : 0), [Math.sin(w) * X * 1.045, y0 + 0.03, Math.cos(w) * Z * 1.045], i % 2 ? f : mischRgb(f, [1, 1, 1], 0.5), { rau: 0.08 })
      }
      return
    }
  }
}
