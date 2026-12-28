import * as THREE from "three"
import type { Avatar } from "./avatar"
import type { Feinheit, Netz } from "./gesicht"
import { klemme, mischRgb, mix, rausch, rgb, weich, type Rgb } from "./kopf"

/**
 * Körper und Kleidung. Rumpf, Ärmel und Hosenbeine sind durchgehende Flächen mit Falten, Taschen, Kragen und
 * Knöpfe liegen als dünne Stoffstücke darauf. Maße in Metern der Figur, y = 0 ist der Boden.
 */

export const HUEFTE = 0.5
export const HALS = 1.0
/** Der Kopf wird in seinem eigenen Maß gebaut und dann auf den Körper gesetzt. */
export const KOPFMASS = 0.76

type V2 = [number, number]
const mal = (c: Rgb, f: number): Rgb => [c[0] * f, c[1] * f, c[2] * f]
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export function masse(a: Avatar) {
  const s = {
    schmal: { schulter: 0.9, brust: 0.88, taille: 0.86, huefte: 0.9, bauch: 0, arm: 0.84, bein: 0.86 },
    mittel: { schulter: 1, brust: 1, taille: 1, huefte: 1, bauch: 0.004, arm: 1, bein: 1 },
    kraeftig: { schulter: 1.12, brust: 1.16, taille: 1.2, huefte: 1.12, bauch: 0.016, arm: 1.2, bein: 1.15 },
    sportlich: { schulter: 1.15, brust: 1.13, taille: 0.97, huefte: 1, bauch: -0.004, arm: 1.2, bein: 1.08 },
    rundlich: { schulter: 1.05, brust: 1.16, taille: 1.36, huefte: 1.24, bauch: 0.05, arm: 1.16, bein: 1.18 },
  }[a.statur]
  const f = { gerade: [1, 1, 1, 0], tailliert: [0.91, 0.87, 1.05, 0.016], breit: [1.08, 0.98, 0.95, 0.002] }[a.figur]
  return { ...s, schulter: s.schulter * f[0]!, taille: s.taille * f[1]!, huefte: s.huefte * f[2]!, busen: f[3]! }
}
type Masse = ReturnType<typeof masse>

/** Halber Durchmesser des Halses. Kragen, Schal und Kette richten sich danach. */
export const halsweite = (a: Avatar) => 0.106 * { schmal: 0.93, mittel: 1, kraeftig: 1.09, sportlich: 1.09, rundlich: 1.07 }[a.statur] * (a.figur === "tailliert" ? 0.87 : 1)

/** Abstand der Schultergelenke von der Mitte. */
export const schulterweite = (m: Masse) => 0.186 * m.schulter + 0.006

/** Oberfläche des Rumpfs: halbe Breite sowie Tiefe vorn und hinten je Höhe. */
function rumpfform(m: Masse, hals: number, weite = 0) {
  const stufen: [y: number, b: number, vorn: number, hinten: number][] = [
    [0.44, 0.09 * m.huefte, 0.075, 0.09],
    [0.475, 0.15 * m.huefte, 0.108, 0.122],
    [0.53, 0.162 * m.huefte, 0.112 + m.bauch * 0.7, 0.122],
    [0.6, 0.153 * mix(m.taille, m.huefte, 0.4), 0.108 + m.bauch, 0.106],
    [0.67, 0.147 * m.taille, 0.104 + m.bauch * 0.95, 0.1],
    [0.75, 0.158 * mix(m.taille, m.brust, 0.6), 0.11 + m.bauch * 0.5 + m.busen * 0.7, 0.108],
    [0.82, 0.168 * m.brust, 0.114 * m.brust ** 0.5 + m.busen, 0.112],
    [0.88, 0.182 * m.schulter, 0.108 * m.brust ** 0.5 + m.busen * 0.35, 0.114],
    [0.922, 0.18 * m.schulter, 0.098, 0.112],
    // Vom Hals fallen die Schultern schräg ab.
    [0.953, Math.max(0.155 * m.schulter, hals + 0.03), Math.max(0.088, hals - 0.006), Math.max(0.112, hals + 0.022)],
    [0.978, hals + 0.021, hals - 0.006, hals + 0.018],
    [0.992, hals + 0.004, hals - 0.01, hals + 0.013],
  ]
  const lese = (y: number) => {
    const t = klemme(y, stufen[0]![0], stufen.at(-1)![0])
    let i = 1
    while (i < stufen.length - 1 && stufen[i]![0] < t) i++
    const p = stufen[i - 1]!
    const q = stufen[i]!
    const o = stufen[Math.max(0, i - 2)]!
    const r = stufen[Math.min(stufen.length - 1, i + 1)]!
    const f = (t - p[0]) / (q[0] - p[0])
    // Weiche Kurve durch alle Stufen.
    return [1, 2, 3].map((n) => {
      const st = q[0] - p[0]
      const a = ((q[n]! - o[n]!) / (q[0] - o[0])) * st
      const b = ((r[n]! - p[n]!) / (r[0] - p[0])) * st
      const f2 = f * f
      const f3 = f2 * f
      return (2 * f3 - 3 * f2 + 1) * p[n]! + (f3 - 2 * f2 + f) * a + (-2 * f3 + 3 * f2) * q[n]! + (f3 - f2) * b + weite
    }) as [number, number, number]
  }
  const N = 2.35
  /** Punkt auf dem Umfang, `w` = 0 vorn. */
  const punkt = (w: number, y: number, ab = 0, ziel = new THREE.Vector3()) => {
    const [b, v, h] = lese(y)
    const s = Math.sin(w)
    const c = Math.cos(w)
    const r = (Math.abs(s) ** N + Math.abs(c) ** N) ** (-1 / N)
    return ziel.set(s * r * (b + ab), y, c * r * ((c > 0 ? v : h) + ab))
  }
  const vorn = (x: number, y: number) => {
    const [b, v] = lese(y)
    return v * Math.max(0.02, 1 - Math.min(1, Math.abs(x) / b) ** N) ** (1 / N)
  }
  return { punkt, vorn, lese }
}
type Rumpf = ReturnType<typeof rumpfform>

/** Dünnes Stoffstück auf der Vorderseite. `ort` bildet das Quadrat 0..1 auf x und y ab. */
function flicken(netz: Netz, r: Rumpf, fein: Feinheit, ort: (u: number, v: number) => V2, ab: number, farbe: Rgb | ((u: number, v: number) => Rgb), { hinten = false, rau = 0.85, wulst = 0 }: { hinten?: boolean; rau?: number; wulst?: number } = {}) {
  const n = [7, 8, 14][fein]!
  const mehr = fein === 0 ? 0.0035 : 0
  netz.gitter(n + 2, n + 2, (i, j, p) => {
    const ei = i === 0 || i === n + 1
    const ej = j === 0 || j === n + 1
    const u = klemme((i - 1) / (n - 1))
    const v = klemme((j - 1) / (n - 1))
    const [x, y] = ort(u, v)
    const z = r.vorn(x, y) + (ei || ej ? -0.004 : ab + mehr + wulst * Math.sin(Math.PI * u) * Math.sin(Math.PI * v))
    p.set(x, y, hinten ? -z : z)
  }, (i, j) => {
    const u = klemme((i - 1) / (n - 1))
    const v = klemme((j - 1) / (n - 1))
    const c = typeof farbe === "function" ? farbe(u, v) : farbe
    return i === 0 || j === 0 || i === n + 1 || j === n + 1 ? mal(c, 0.6) : c
  }, { rau })
}

const viereck = (x0: number, x1: number, y0: number, y1: number, schmal = 0) => (u: number, v: number): V2 => [mix(x0, x1, u) * (1 - schmal * v), mix(y0, y1, v)]
const knopf = (netz: Netz, r: Rumpf, x: number, y: number, ab: number, c: Rgb, g = 0.0068) =>
  netz.form(new THREE.CylinderGeometry(g, g, 0.004, 12), [x, y, r.vorn(x, y) + ab], c, { rot: [Math.PI / 2 - 0.08, 0, 0], rau: 0.35 })

export function stoffe(a: Avatar) {
  const oben = rgb(a.oberteilfarbe)
  const hell = (oben[0] + oben[1] + oben[2]) / 3 > 0.55
  return {
    oben,
    dunkel: mal(oben, 0.66),
    hell: mischRgb(oben, [1, 0.97, 0.92], 0.42),
    streifen: (hell ? rgb("#37476b") : [0.9, 0.86, 0.79]) as Rgb,
    hemd: [0.88, 0.85, 0.79] as Rgb,
    hose: rgb(a.oberteil === "latz" ? a.oberteilfarbe : a.hosenfarbe),
    haut: rgb(a.haut),
    extra: rgb(a.extrafarbe),
  }
}
type Stoffe = ReturnType<typeof stoffe>
export const langarm = (a: Avatar) => !["shirt", "ringel", "kleid", "latz"].includes(a.oberteil)
export const rocklaenge = (a: Avatar) => (a.oberteil === "kleid" ? 0.31 : a.hose === "rock" && a.oberteil !== "latz" ? 0.22 : 0)

export function baueRumpf(netz: Netz, a: Avatar, fein: Feinheit) {
  const m = masse(a)
  const st = stoffe(a)
  const dick = ["pulli", "rolli", "hoodie", "blazer"].includes(a.oberteil) ? 0.008 : 0.002
  const hals = halsweite(a)
  const r = rumpfform(m, hals, dick)
  const um = [26, 44, 96][fein]!
  const reihen = [18, 30, 72][fein]!
  const strick = a.oberteil === "pulli" || a.oberteil === "rolli"
  const saum = a.oberteil === "blazer" ? 0.462 : strick || a.oberteil === "hoodie" ? 0.515 : 0.49
  const leib = a.oberteil === "latz" ? st.hemd : st.oben
  const falte = (w: number, y: number) => {
    // Zug von den Achseln und Stauchung in der Taille.
    const taille = Math.sin(y * 95 + Math.sin(w * 2) * 2.2 + rausch(w * 2, y * 10) * 3) * weich(0.76, 0.66, y) * weich(0.5, 0.56, y)
    const achsel = Math.sin((y + Math.abs(Math.sin(w)) * 0.35) * 70 + 2) * Math.exp(-(((y - 0.82) / 0.05) ** 2)) * Math.abs(Math.sin(w)) ** 2
    return (taille * 0.0026 + achsel * 0.0028) * (strick ? 0.7 : 1)
  }
  const bund = (y: number) => (strick || a.oberteil === "hoodie") && y < saum + 0.045
  const rippe = (w: number) => 0.5 + 0.5 * Math.cos(w * 46)
  // Runder Ausschnitt: vorn tiefer als im Nacken.
  const oberkante = (w: number) => (a.oberteil === "blazer" ? 0.984 : 0.985) - (a.oberteil === "blazer" || a.oberteil === "hemd" ? 0.02 : 0.034) * weich(-1, 1, Math.cos(w)) - (a.oberteil === "kleid" ? 0.022 * Math.max(0, Math.cos(w)) ** 2 : 0)
  netz.gitter(um, reihen, (i, j, p) => {
    const w = (i / um) * Math.PI * 2
    const v = klemme((j - 1) / (reihen - 3))
    const y = v < 0.82 ? mix(saum, 0.905, v / 0.82) : mix(0.905, oberkante(w), (v - 0.82) / 0.18)
    r.punkt(w, y, j === 0 ? -0.02 : j === reihen - 1 ? -0.008 : falte(w, y) * (fein ? 1 : 0.6) + (bund(y) ? 0.004 + (fein === 2 ? 0.002 * rippe(w) : 0) : 0), p)
    if (j === reihen - 1) p.y -= 0.006
  }, (i, _j, p) => {
    const w = (i / um) * Math.PI * 2
    if (a.oberteil === "ringel") {
      const s = ((p.y - 0.5) / 0.062) % 1
      if (s > 0.55 && p.y < 0.93) return st.streifen
    }
    if (bund(p.y)) return mal(leib, 0.72 + (fein === 2 ? 0.2 * rippe(w) : 0.1))
    if (strick && fein === 2) return mal(leib, 0.93 + 0.1 * Math.cos(w * 60) * Math.cos(p.y * 260))
    return mal(leib, 0.97 + 0.06 * rausch(w * 9, p.y * 40))
  }, { rund: true, rau: 0.88, kehre: true })

  // Haut im Ausschnitt. Unter Kragen und Kapuze liegt dort Stoff.
  const darunter = { rolli: st.oben, hoodie: mal(st.oben, 0.7), hemd: st.oben, blazer: st.hemd }[a.oberteil as "rolli"] ?? st.haut
  netz.gitter(um, 5, (i, j, p) => {
    const w = (i / um) * Math.PI * 2
    r.punkt(w, [0.9, 0.93, 0.958, 0.982, 0.992][j]!, -dick - 0.0045, p)
  }, () => darunter, { rund: true, rau: darunter === st.haut ? 0.52 : 0.88, kehre: true })

  const kante = (dicke: number, farbe: Rgb, ab = 0, hoch = 0) => {
    const n = [20, 32, 64][fein]!
    const t = [4, 6, 9][fein]!
    netz.gitter(n, t + 1, (i, j, p) => {
      const w = (i / n) * Math.PI * 2
      const v = (j / t) * Math.PI * 2
      r.punkt(w, oberkante(w), ab, p)
      const l = Math.hypot(p.x, p.z)
      p.x += (p.x / l) * Math.cos(v) * dicke * 0.6
      p.z += (p.z / l) * Math.cos(v) * dicke * 0.6
      p.y += Math.sin(v) * dicke + hoch
    }, (i) => mal(farbe, fein === 2 ? 0.86 + 0.14 * Math.cos(i * 1.6) : 0.9), { rund: true, rau: 0.88 })
  }

  const rock = rocklaenge(a)
  if (rock) {
    const f = a.oberteil === "kleid" ? st.oben : st.hose
    const n = [30, 56, 128][fein]!
    const z = [8, 12, 24][fein]!
    const oben = a.oberteil === "kleid" ? 0.61 : 0.545
    netz.gitter(n, z + 2, (i, j, p) => {
      const w = (i / n) * Math.PI * 2
      const v = klemme(j / z)
      const y = mix(oben, 0.5 - rock, v)
      const q = 1 + v * 0.02 * Math.cos(w * 13 + 1) + v * 0.012 * Math.cos(w * 7)
      if (y > 0.5) r.punkt(w, y, 0.0115, p)
      else r.punkt(w, 0.51, 0.0125, p)
      const weit = 1 + 0.42 * weich(0.1, 1.15, v)
      p.x *= weit * q
      p.z *= weit * q * 1.03
      p.y = y
      if (j > z) p.multiplyScalar(j === z + 1 ? 0.94 : 0.5).setY(y + 0.004)
    }, (i, j) => mal(f, (0.88 + 0.13 * Math.cos((i / n) * Math.PI * 26 + 1)) * (j > z ? 0.5 : j === z ? 0.8 : 1)), { rund: true, rau: 0.86 })
    guertel(netz, r, fein, oben + 0.004, 0.018, a.oberteil === "kleid" ? st.dunkel : mal(f, 0.7), 0.0145)
  } else {
    // Hosenbund und Gesäß.
    const n = [22, 36, 72][fein]!
    netz.gitter(n, 9, (i, j, p) => {
      const w = (i / n) * Math.PI * 2
      const y = [0.545, 0.545, 0.535, 0.525, 0.512, 0.5, 0.49, 0.482, 0.476][j]!
      r.punkt(w, y, (j === 0 ? -0.012 : 0) - dick - 0.001, p)
      if (j === 8) p.set(0, 0.474, 0)
    }, (_i, j) => mal(st.hose, j < 3 ? 0.8 : 0.95), { rund: true, rau: 0.88 })
  }

  switch (a.oberteil) {
    case "shirt":
    case "ringel":
    case "kleid":
      kante(0.0085, a.oberteil === "ringel" ? st.oben : st.dunkel)
      break
    case "pulli":
      kante(0.0135, st.dunkel, 0.002)
      break
    case "rolli": {
      const n = [20, 34, 80][fein]!
      netz.gitter(n, 9, (i, j, p) => {
        const w = (i / n) * Math.PI * 2
        const v = [0, 0.3, 0.6, 0.9, 1, 0.9, 0.5, 0.1, 0.02][j]!
        const ab = [0.022, 0.007, 0.002, 0.003, 0.007, 0.0135, 0.0155, 0.0165, 0.006][j]!
        const rr = hals + 0.007 + ab + (fein === 2 ? 0.0016 * rippe(w) : 0)
        p.set(Math.sin(w) * rr, 0.948 + v * 0.1, Math.cos(w) * rr - 0.012 + v * 0.002)
      }, (i, j) => mal(st.oben, (fein === 2 ? 0.8 + 0.2 * rippe((i / n) * Math.PI * 2) : 0.95) * (j === 8 ? 0.6 : 1)), { rund: true, rau: 0.9 })
      break
    }
    case "hoodie": {
      // Kapuze liegt als weicher Wulst im Nacken und läuft vorn zusammen.
      const n = [20, 34, 72][fein]!
      const t = [6, 9, 16][fein]!
      netz.gitter(n, t + 1, (i, j, p) => {
        const w = (i / n) * Math.PI * 2
        const v = (j / t) * Math.PI * 2
        const hinten = 0.5 - 0.5 * Math.cos(w)
        const g = mix(0.022, 0.05, hinten ** 1.4)
        const rr = hals + 0.018 + 0.016 * hinten
        const f = 1 + 0.12 * Math.sin(w * 5 + v * 2) * hinten
        p.set(Math.sin(w) * (rr * 1.12 + Math.cos(v) * g * f), 0.955 + 0.024 * hinten + Math.sin(v) * g * 0.92 * f, Math.cos(w) * (rr + Math.cos(v) * g * f) - 0.012)
      }, (i, j) => {
        const v = (j / t) * Math.PI * 2
        return mal(st.oben, Math.cos(v) < -0.2 ? 0.62 : 0.92 + 0.08 * Math.sin((i / n) * 30))
      }, { rund: true, rau: 0.9 })
      flicken(netz, r, fein, (u, v) => [(u * 2 - 1) * mix(0.088, 0.055, weich(0.35, 1, v)) * m.taille, mix(0.558, 0.665, v)], 0.0085, (u, v) => mal(st.oben, v > 0.9 || Math.abs(u - 0.5) > 0.46 ? 0.7 : 0.9), { wulst: 0.005 })
      for (const s of [-1, 1]) {
        const x = s * 0.036
        const l = 0.1 + s * 0.008
        const z = r.vorn(x, 0.9) + 0.02
        netz.schlauch((t2) => V(x + s * 0.008 * t2, 0.935 - t2 * l, mix(z, r.vorn(x, 0.935 - l) + 0.006, Math.min(1, t2 * 1.6))), () => [0.0034, 0.0034], () => st.hell, { schritte: 8, seiten: 6, rau: 0.8 })
        netz.form(new THREE.CapsuleGeometry(0.0044, 0.012, 3, 8), [x + s * 0.008, 0.93 - l, r.vorn(x, 0.935 - l) + 0.007], [0.55, 0.56, 0.58], { rau: 0.25 })
      }
      break
    }
    case "hemd":
      flicken(netz, r, fein, viereck(-0.0145, 0.0145, 0.492, 0.945), 0.0035, mal(st.oben, 0.93))
      for (let i = 0; i < 6; i++) knopf(netz, r, 0, 0.53 + i * 0.075, 0.0055, st.hell)
      flicken(netz, r, fein, (u, v) => [0.075 * m.brust + (u - 0.5) * 0.058, mix(0.768, 0.832, v) - (v < 0.3 ? (1 - v / 0.3) * 0.009 * (1 - Math.abs(u * 2 - 1)) * -1 : 0)], 0.0035, (_u, v) => mal(st.oben, v > 0.82 ? 0.75 : 0.9))
      kragen(netz, fein, r, hals, mischRgb(st.oben, st.hell, 0.35))
      break
    case "blazer": {
      // Hemd und Aufschläge.
      flicken(netz, r, fein, (u, v) => [(u * 2 - 1) * mix(0.004, 0.07, v), mix(0.7, 0.975, v)], 0.0012, st.hemd)
      for (const y of [0.76, 0.82, 0.88]) knopf(netz, r, 0, y, 0.0035, [0.7, 0.68, 0.63], 0.0048)
      kragen(netz, fein, r, hals, st.hemd)
      const rever = mal(st.oben, 0.8)
      for (const s of [-1, 1]) {
        flicken(netz, r, fein, (u, v) => {
          const innen = mix(0.003, 0.071, v)
          const kerbe = v > 0.62 && v < 0.74 ? 0.4 : 1
          const aussen = innen + mix(0.004, 0.056, weich(0, 0.72, v)) * kerbe * (v > 0.74 ? 0.72 : 1)
          return [s * mix(innen, aussen, u), mix(0.693, 0.972, v)]
        }, 0.0075, (u) => mal(rever, u > 0.9 ? 0.75 : 1))
        flicken(netz, r, fein, (u, v) => [s * (0.092 * m.taille + (u - 0.5) * 0.066), mix(0.575, 0.598, v) + s * 0], 0.0048, mal(st.oben, 0.72))
      }
      flicken(netz, r, fein, (u, v) => [0.004 + (u - 0.5) * 0.004, mix(0.462, 0.695, v)], 0.0022, mal(st.oben, 0.42))
      for (const y of [0.625, 0.68]) knopf(netz, r, 0.014, y, 0.004, mal(st.oben, 0.42), 0.0082)
      flicken(netz, r, fein, (u, v) => [0.093 * m.brust + (u - 0.5) * 0.042, mix(0.812, 0.822, v) + u * 0.006], 0.0036, st.extra)
      break
    }
    case "latz": {
      kante(0.0085, mal(st.hemd, 0.85))
      const w = mix(m.taille, m.huefte, 0.4)
      flicken(netz, r, fein, (u, v) => [(u * 2 - 1) * mix(0.146 * w, 0.074, weich(0.05, 0.42, v)), mix(0.5, 0.8, v)], 0.0065, (u, v) => mal(st.oben, v > 0.92 || Math.abs(u - 0.5) > 0.46 ? 0.72 : 0.95))
      guertel(netz, r, fein, 0.558, 0.02, mal(st.oben, 0.82), 0.007)
      flicken(netz, r, fein, viereck(-0.045, 0.045, 0.655, 0.735), 0.0105, (u, v) => mal(st.oben, v > 0.82 || Math.abs(u - 0.5) > 0.43 || v < 0.08 ? 0.66 : 0.86))
      for (const s of [-1, 1]) {
        const x = s * 0.062
        const kurve = new THREE.CatmullRomCurve3([V(x, 0.785, r.vorn(x, 0.785) + 0.007), V(x * 1.12, 0.88, r.vorn(x * 1.12, 0.88) + 0.006), V(x * 1.35, 0.955, 0.035), V(x * 1.35, 0.965, -0.04), V(x * 1.0, 0.9, -r.lese(0.9)[2] - 0.004), V(x * 0.55, 0.72, -r.lese(0.72)[2] - 0.006), V(x * 0.9, 0.56, -r.lese(0.56)[2] - 0.003)])
        netz.schlauch((t) => kurve.getPoint(t), () => [0.0145, 0.0035], () => mal(st.oben, 0.85), { schritte: [12, 20, 40][fein]!, seiten: [4, 6, 8][fein]!, oben: V(0, 0, 1), rau: 0.88 })
        knopf(netz, r, x, 0.785, 0.013, [0.72, 0.5, 0.2], 0.0098)
      }
      break
    }
  }
  extra(netz, a, r, st, fein)
}

function guertel(netz: Netz, r: Rumpf, fein: Feinheit, y: number, h: number, c: Rgb, ab: number) {
  const n = [24, 40, 80][fein]!
  netz.gitter(n, 4, (i, j, p) => r.punkt((i / n) * Math.PI * 2, y + [-1, -0.8, 0.8, 1][j]! * h * 0.5, j === 0 || j === 3 ? 0 : ab, p), () => c, { rund: true, rau: 0.7, kehre: true })
}

function kragen(netz: Netz, fein: Feinheit, r: Rumpf, hals: number, c: Rgb) {
  const n = [18, 30, 60][fein]!
  const stoff = new THREE.Vector3()
  // Steg am Hals und umgeschlagener Kragen, vorn offen mit zwei Spitzen.
  netz.gitter(n + 1, 7, (i, j, p) => {
    const u = i / n
    const w = 0.2 + u * (Math.PI * 2 - 0.4)
    const rand = Math.min(u, 1 - u)
    const spitze = weich(0.13, 0, rand)
    const hinten = 0.5 - 0.5 * Math.cos(w)
    const hoch = mix(0.982, 1.024, weich(0, 0.7, hinten))
    const [v, ab] = [[-0.6, 0.0], [0, 0.002], [1, 0.003], [1.06, 0.008], [0.9, 0.0135], [0.5, 0.022], [0.16, 0.028]][j] as V2
    const rr = hals + 0.005 + ab
    const tief = j > 4 ? spitze * (j === 6 ? 0.048 : 0.02) : 0
    p.set(Math.sin(w) * rr * (1 + (j > 4 ? 0.12 * spitze : 0)), mix(0.965, hoch, klemme(v, -1, 1.1)) - tief, Math.cos(w) * rr - 0.01)
    if (j > 3) {
      const z = r.vorn(p.x, Math.min(0.975, p.y)) + 0.0125
      if (p.z > 0) p.z = Math.max(p.z, z)
      // Seitlich und im Nacken liegt der Umschlag auf der Schulter auf.
      const l = Math.hypot(p.x, p.z)
      r.punkt(Math.atan2(p.x, p.z), Math.min(0.99, p.y), 0.006, stoff)
      const f = klemme(Math.hypot(stoff.x, stoff.z), l, l + 0.012) / l
      p.x *= f
      p.z *= f
    }
  }, (_i, j) => mal(c, j < 3 ? 0.72 : 1), { rau: 0.85 })
}

function extra(netz: Netz, a: Avatar, r: Rumpf, st: Stoffe, fein: Feinheit) {
  const c = st.extra
  const hals = halsweite(a)
  switch (a.extra) {
    case "schal": {
      const n = [22, 40, 90][fein]!
      const t = [6, 10, 20][fein]!
      const franse = mischRgb(c, [1, 0.96, 0.9], 0.35)
      for (const [y, rr, g, k] of [[0.972, hals + 0.034, 0.033, 0], [1.004, hals + 0.026, 0.026, 0.5]] as const)
        netz.gitter(n, t + 1, (i, j, p) => {
          const w = (i / n) * Math.PI * 2
          const v = (j / t) * Math.PI * 2
          const f = 1 + 0.16 * Math.sin(v * 3 + w * 2 + k * 8) + 0.05 * Math.sin(w * 11)
          p.set(Math.sin(w) * (rr + Math.cos(v) * g * f) * 1.06, y + Math.sin(v) * g * f + 0.012 * Math.cos(w + 2.6 + k), Math.cos(w) * (rr + Math.cos(v) * g * f) - 0.01)
        }, (i, j) => mal(c, 0.76 + 0.26 * (0.5 + 0.5 * Math.sin((j / t) * Math.PI * 6 + (i / n) * Math.PI * 4 + k * 8))), { rund: true, rau: 0.92 })
      const x = 0.062
      flicken(netz, r, fein, (u, v) => [x + (u - 0.5) * 0.06 + (1 - v) * 0.014, mix(0.7, 0.97, v)], 0.016, (u, v) => (v < 0.24 && v > 0.12 ? franse : mal(c, 0.82 + 0.18 * Math.cos(u * 19))), { wulst: 0.006, rau: 0.92 })
      if (fein) for (let i = 0; i < 9; i++) netz.haar(V(x + 0.014 + (i / 8 - 0.5) * 0.056, 0.703, r.vorn(x, 0.7) + 0.013), V(x + 0.016 + (i / 8 - 0.5) * 0.06, 0.685, r.vorn(x, 0.69) + 0.014), V(x + 0.014 + (i / 8 - 0.5) * 0.064, 0.664, r.vorn(x, 0.67) + 0.009), 0.0028, c, 2)
      return
    }
    case "krawatte": {
      flicken(netz, r, fein, (u, v) => {
        const h = v < 0.1 ? mix(0, 0.024, v / 0.1) : mix(0.024, 0.0095, (v - 0.1) / 0.9)
        return [(u * 2 - 1) * h, mix(0.6, 0.935, v)]
      }, 0.0098, (u, v) => mal(c, 0.78 + 0.34 * weich(0.42, 0.58, 0.5 + 0.5 * Math.sin((v * 7 + u * 0.8) * Math.PI * 2))), { wulst: 0.003, rau: 0.55 })
      netz.form(new THREE.CylinderGeometry(0.0185, 0.0105, 0.028, 12), [0, 0.948, r.vorn(0, 0.945) + 0.012], mal(c, 0.92), { rot: [-0.25, 0, 0], skala: [1, 1, 0.7], rau: 0.55 })
      return
    }
    case "fliege": {
      const z = r.vorn(0, 0.955) + 0.017
      for (const s of [-1, 1])
        netz.schlauch((t) => V(s * (0.004 + t * 0.048), 0.955, z + 0.004 * Math.sin(t * 3)), (t, w) => [0.0058 * (1 + 0.5 * Math.sin(w * 3) * (1 - t)), mix(0.007, 0.021, t ** 0.7)], (t, w) => mal(c, 0.8 + 0.2 * Math.cos(w * 2) + t * 0.05), { schritte: [4, 8, 14][fein]!, seiten: [6, 10, 16][fein]!, oben: V(0, 1, 0), rau: 0.55 })
      netz.form(new THREE.SphereGeometry(0.0095, 12, 10), [0, 0.955, z + 0.003], mal(c, 0.8), { skala: [0.8, 1.1, 0.9], rau: 0.55 })
      return
    }
    case "kette": {
      const n = [11, 21, 33][fein]!
      for (let i = 0; i < n; i++) {
        const w = mix(-1.35, 1.35, i / (n - 1))
        const x = Math.sin(w) * (hals + 0.004)
        const y = 0.972 - 0.085 * Math.cos(w) ** 1.4
        const g = (0.0058 + 0.0036 * Math.cos(w)) * (fein === 0 ? 1.6 : 1)
        netz.form(new THREE.SphereGeometry(g, fein === 2 ? 14 : 8, fein === 2 ? 10 : 6), [x, y, Math.abs(w) > 1.2 ? 0.03 : r.vorn(x, y) + g * 0.8], c, { rau: 0.18 })
      }
      return
    }
    case "ausweis": {
      for (const s of [-1, 1]) {
        const k = new THREE.CatmullRomCurve3([V(s * (hals + 0.004), 0.975, 0.02), V(s * 0.066, 0.92, r.vorn(0.066, 0.92) + 0.006), V(s * 0.035, 0.8, r.vorn(0.035, 0.8) + 0.007), V(s * 0.004, 0.7, r.vorn(0, 0.7) + 0.01)])
        netz.schlauch((t) => k.getPoint(t), () => [0.0062, 0.0014], () => c, { schritte: [6, 10, 20][fein]!, seiten: 5, oben: V(0, 0, 1), rau: 0.7 })
      }
      const z = r.vorn(0, 0.66) + 0.012
      netz.form(new THREE.BoxGeometry(0.062, 0.08, 0.004), [0, 0.652, z], [0.9, 0.88, 0.84], { rot: [-0.03, 0, 0], rau: 0.25 })
      netz.form(new THREE.BoxGeometry(0.062, 0.016, 0.0045), [0, 0.683, z - 0.0005], c, { rot: [-0.03, 0, 0], rau: 0.25 })
      netz.form(new THREE.BoxGeometry(0.024, 0.028, 0.005), [-0.013, 0.655, z], [0.55, 0.6, 0.66], { rot: [-0.03, 0, 0] })
      for (const [y, b] of [[0.663, 0.02], [0.652, 0.016], [0.628, 0.044]] as const) netz.form(new THREE.BoxGeometry(b, 0.004, 0.005), [b > 0.03 ? 0 : 0.017, y, z], [0.4, 0.39, 0.38], { rot: [-0.03, 0, 0] })
      netz.form(new THREE.BoxGeometry(0.012, 0.016, 0.006), [0, 0.699, z], [0.55, 0.56, 0.58], { rau: 0.25 })
      return
    }
  }
}

/* ---------- Arme und Beine ---------- */

/** Arm mit Hand. Ursprung ist das Schultergelenk, er hängt leicht angewinkelt nach unten. */
export function baueArm(netz: Netz, a: Avatar, seite: number, fein: Feinheit) {
  const m = masse(a)
  const st = stoffe(a)
  const lang = langarm(a)
  const weit = 0.4 + 0.6 * m.arm
  const bahn = new THREE.CatmullRomCurve3([V(-seite * 0.05, 0.004, 0), V(seite * 0.0, -0.01, -0.001), V(seite * 0.02, -0.075, -0.004), V(seite * 0.03, -0.165, -0.01), V(seite * 0.037, -0.24, 0.006), V(seite * 0.04, -0.318, 0.028)])
  const schritte = [10, 18, 40][fein]!
  const seiten = [8, 13, 26][fein]!
  const dicke = (t: number) => mix(0.043, 0.0185, t ** 0.85) * weit + 0.0045 * Math.exp(-(((t - 0.62) / 0.12) ** 2)) * m.arm
  netz.schlauch((t) => bahn.getPoint(t), (t) => [dicke(t) * 0.95 * Math.min(1, 0.4 + t * 6), dicke(t) * Math.min(1, 0.4 + t * 6)], (t) => mischRgb(st.haut, mal(st.haut, 0.8), 0.4 * Math.exp(-(((t - 0.52) / 0.05) ** 2))), { schritte, seiten, rau: 0.52 })
  const eng = a.oberteil === "rolli" || a.oberteil === "hemd" ? 0.0055 : 0.0095
  const bis = lang ? 0.965 : 0.36
  const stoff = a.oberteil === "latz" ? st.hemd : st.oben
  const strick = a.oberteil === "pulli" || a.oberteil === "rolli" || a.oberteil === "hoodie"
  netz.schlauch((t) => bahn.getPoint(t * bis), (t, w) => {
    const q = t * bis
    const kugel = 0.0025 * Math.exp(-(((q - 0.16) / 0.1) ** 2))
    const f = lang ? 0.0026 * Math.sin(t * 46 + Math.sin(w) * 2.4) * Math.exp(-(((t - 0.55) / 0.16) ** 2)) + 0.003 * Math.sin(t * 60 + w) * weich(0.72, 0.86, t) * weich(0.96, 0.9, t) : 0.0022 * Math.cos(w * 3) * t
    const buendchen = strick && t > 0.9 ? -0.0035 + (fein === 2 ? 0.0011 * Math.cos(w * 13) : 0) : 0
    const d = dicke(q) + eng + kugel + f + buendchen + (lang ? 0.002 * weich(0.6, 0.85, t) : 0.0055 * t)
    const rund = Math.sqrt(klemme(t * 9 + 0.12))
    return [d * 0.96 * rund, d * rund]
  }, (t, w) => {
    if (a.oberteil === "ringel" && (((t * bis * 0.34) / 0.062 + 0.35) % 1) > 0.55) return st.streifen
    if (strick && t > 0.9) return mal(stoff, 0.72 + (fein === 2 ? 0.14 * Math.cos(w * 13) : 0))
    return mal(stoff, t > 0.96 ? 0.72 : 0.97)
  }, { schritte: lang ? schritte : Math.ceil(schritte * 0.55), seiten, rau: 0.88 })
  if (a.oberteil === "blazer" || a.oberteil === "hemd") {
    const p = bahn.getPoint(0.965)
    const d = bahn.getTangent(0.965)
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), d)
    const e = new THREE.Euler().setFromQuaternion(q)
    netz.form(new THREE.CylinderGeometry(dicke(0.93) + 0.0115, dicke(0.97) + 0.0125, 0.034, [10, 16, 28][fein]!), [p.x, p.y, p.z], a.oberteil === "blazer" ? st.hemd : mal(st.oben, 0.88), { rot: [e.x, e.y, e.z], rau: 0.85 })
  }
  hand(netz, st.haut, seite, fein, V(seite * 0.041, -0.324, 0.03))
}

function hand(netz: Netz, haut: Rgb, seite: number, fein: Feinheit, o: THREE.Vector3) {
  // Die Handfläche zeigt zum Körper, die Finger sind locker gekrümmt.
  const rosa: Rgb = [haut[0] * 1.02, haut[1] * 0.82, haut[2] * 0.78]
  const seiten = [6, 9, 18][fein]!
  const palme = new THREE.CatmullRomCurve3([V(o.x - seite * 0.001, o.y + 0.032, o.z - 0.011), V(o.x, o.y - 0.004, o.z), V(o.x - seite * 0.002, o.y - 0.03, o.z + 0.007), V(o.x - seite * 0.005, o.y - 0.052, o.z + 0.012)])
  netz.schlauch((t) => palme.getPoint(t), (t) => {
    const rund = Math.sqrt(klemme(1 - ((t - 0.86) / 0.15) ** 3, 0.2, 1))
    return [mix(0.0158, 0.0118, t) * (t > 0.86 ? rund : 1), mix(0.0172, 0.0272, weich(0.15, 0.75, t)) * (t > 0.86 ? 0.6 + 0.4 * rund : 1)]
  }, (t) => mischRgb(haut, rosa, t * 0.4), { schritte: [4, 7, 14][fein]!, seiten, oben: V(0, 0, 1), rau: 0.52 })
  const finger = (start: THREE.Vector3, laenge: number, r: number, beuge: number, richtung: THREE.Vector3, nagel: THREE.Vector3) => {
    const p1 = start.clone().addScaledVector(richtung, laenge * 0.42)
    const p2 = p1.clone().addScaledVector(richtung, laenge * 0.32)
    p2.x -= seite * laenge * beuge * 0.3
    const p3 = p2.clone().addScaledVector(richtung, laenge * 0.24)
    p3.x -= seite * laenge * beuge * 0.55
    const k = new THREE.CatmullRomCurve3([start, p1, p2, p3])
    netz.schlauch((t) => k.getPoint(t), (t) => {
      const g = r * (1 - 0.2 * t + 0.07 * Math.exp(-(((t - 0.42) / 0.07) ** 2)) + 0.05 * Math.exp(-(((t - 0.73) / 0.06) ** 2))) * (t > 0.93 ? Math.sqrt(klemme(1 - ((t - 0.93) / 0.075) ** 2, 0.12, 1)) : 1)
      return [g, g]
    }, (t) => mischRgb(haut, rosa, 0.25 + 0.6 * t), { schritte: [3, 7, 16][fein]!, seiten: [5, 7, 12][fein]!, oben: V(0, 0, 1), rau: 0.5 })
    if (fein === 2) {
      const n = k.getPoint(0.9)
      netz.form(new THREE.SphereGeometry(1, 10, 8), [n.x + nagel.x * r * 0.72, n.y, n.z + nagel.z * r * 0.72], mischRgb(rosa, [1, 0.86, 0.82], 0.45), { skala: [Math.abs(nagel.x) > 0.5 ? r * 0.28 : r * 0.62, r * 0.85, Math.abs(nagel.x) > 0.5 ? r * 0.62 : r * 0.28], rau: 0.2 })
    }
  }
  const e = palme.getPoint(0.94)
  const aussen = V(seite, 0, 0)
  for (let i = 0; i < 4; i++) {
    const z = e.z + 0.0195 - i * 0.013
    finger(V(e.x, e.y + 0.015 - Math.abs(i - 1.3) * 0.0016, z), [0.054, 0.059, 0.056, 0.047][i]!, [0.0071, 0.0074, 0.0071, 0.0062][i]!, 0.4 + i * 0.14, V(-seite * 0.05, -1, (1.2 - i) * 0.05).normalize(), aussen)
  }
  const d = palme.getPoint(0.18)
  finger(V(d.x - seite * 0.003, d.y, d.z + 0.012), 0.049, 0.0082, 0.25, V(-seite * 0.22, -0.78, 0.58).normalize(), V(seite * 0.55, 0, 0.8).normalize())
}

/** Bein mit Schuh. Ursprung ist das Hüftgelenk, die Sohle steht auf dem Boden. */
export function baueBein(netz: Netz, a: Avatar, seite: number, fein: Feinheit) {
  const m = masse(a)
  const st = stoffe(a)
  const bloss = rocklaenge(a) > 0
  const kurz = a.hose === "kurz" && a.oberteil !== "latz" && !bloss
  const f = 0.45 + 0.55 * m.bein
  const seiten = [9, 14, 28][fein]!
  const schritte = [9, 16, 40][fein]!
  const bahn = new THREE.CatmullRomCurve3([V(0, 0.02, 0), V(seite * 0.002, -0.1, 0.004), V(seite * 0.003, -0.235, 0.008), V(seite * 0.004, -0.34, -0.008), V(seite * 0.006, -0.455, -0.012)])
  const dicke = (t: number) => (mix(0.075, 0.0335, weich(0, 1, t) * 0.45 + t * 0.55) + 0.0075 * Math.exp(-(((t - 0.7) / 0.13) ** 2))) * f
  if (bloss || kurz) {
    netz.schlauch((t) => bahn.getPoint(t), (t, w) => {
      const wade = 0.006 * Math.exp(-(((t - 0.7) / 0.12) ** 2)) * Math.max(0, -Math.sin(w))
      const knie = 0.0035 * Math.exp(-(((t - 0.52) / 0.05) ** 2)) * Math.max(0, Math.sin(w))
      return [dicke(t) * 0.92, dicke(t) * 0.92 + wade + knie]
    }, (t) => mischRgb(st.haut, [st.haut[0], st.haut[1] * 0.72, st.haut[2] * 0.66], 0.25 * Math.exp(-(((t - 0.52) / 0.06) ** 2))), { schritte, seiten, oben: V(1, 0, 0), rau: 0.52 })
    if (a.schuhe !== "stiefel") {
      const s = new THREE.CylinderGeometry(dicke(0.88) + 0.0045, dicke(1) + 0.004, 0.06, seiten)
      netz.form(s, [seite * 0.005, -0.425, -0.011], [0.86, 0.83, 0.78], { rau: 0.9 })
    }
  }
  if (!bloss) {
    const bis = kurz ? 0.5 : a.schuhe === "stiefel" ? 0.8 : 0.985
    netz.schlauch((t) => bahn.getPoint(t * bis), (t, w) => {
      const q = t * bis
      const knie = 0.0032 * Math.sin(q * 62 + Math.sin(w) * 1.8) * Math.exp(-(((q - 0.55) / 0.11) ** 2))
      const stau = kurz ? 0.004 * Math.cos(w * 3 + 1) * t : 0.0042 * Math.sin(q * 74 + w) * weich(0.8, 0.92, q)
      const d = dicke(q) + 0.0075 + knie + stau + (kurz ? 0.012 * t : 0.0095 * weich(0.3, 1, q))
      // Bügelfalte bei langen Hosen.
      return [d * 0.94, d + (kurz ? 0 : 0.002 * Math.max(0, Math.sin(w)) ** 12)]
    }, (t, w) => {
      const naht = fein === 2 && Math.abs(Math.cos(w)) > 0.995 ? 0.72 : 1
      return mal(st.hose, (t > 0.965 ? 0.72 : 0.96) * naht * (0.97 + 0.06 * rausch(t * 30, w * 4)))
    }, { schritte, seiten, oben: V(1, 0, 0), rau: 0.88 })
  }
  schuh(netz, a, seite, fein, f, dicke(1))
}

function schuh(netz: Netz, a: Avatar, seite: number, fein: Feinheit, f: number, knoechel: number) {
  const c = rgb(a.schuhfarbe)
  const turn = a.schuhe === "turn"
  const stiefel = a.schuhe === "stiefel"
  const boden = -HUEFTE
  const B = 0.046 * (0.7 + 0.3 * f)
  const hinten = -0.072
  const vorn = 0.142
  /** Umriss der Sohle, `w` = 0 zeigt zur Spitze. */
  const sohle = (w: number, plus = 0): V2 => {
    const z = Math.cos(w)
    const x = Math.sin(w)
    const mitte = (vorn + hinten) / 2
    const halb = (vorn - hinten) / 2 + plus
    const ballen = 1 + 0.13 * Math.max(0, z) * (1 - z * z) * 2 - 0.13 * Math.max(0, -z)
    const spitz = turn ? 2.6 : 2.2
    const r = (Math.abs(x) ** spitz + Math.abs(z) ** spitz) ** (-1 / spitz)
    return [x * r * (B + plus) * ballen + seite * 0.006 * Math.max(0, z), mitte + z * r * halb]
  }
  const um = [16, 26, 56][fein]!
  const h = turn ? 0.025 : stiefel ? 0.022 : 0.014
  const gummi: Rgb = turn ? [0.88, 0.86, 0.82] : [0.1, 0.075, 0.06]
  const profil: [number, number][] = [[-0.03, 0], [0, 0.002], [0.002, h * 0.5], [0.001, h], [-0.012, h + 0.002]]
  netz.gitter(um, profil.length, (i, j, p) => {
    const w = (i / um) * Math.PI * 2
    const [x, z] = sohle(w, profil[j]![0])
    // Vorn hebt sich die Sohle etwas, hinten sitzt beim Halbschuh ein Absatz.
    p.set(x, boden + profil[j]![1] + 0.01 * weich(0.09, 0.145, z), z)
  }, (_i, j) => (turn && j === 2 && fein === 2 ? mischRgb(gummi, c, 0.35) : gummi), { rund: true, rau: turn ? 0.6 : 0.4 })
  if (a.schuhe === "halb") netz.form(new THREE.CylinderGeometry(B * 0.86, B * 0.86, 0.012, 20), [0, boden + 0.004, -0.04], gummi, { skala: [1, 1, 0.8] })
  // Oberschuh: von der Sohle über den Spann zum Schaft.
  const reihen = [6, 10, 22][fein]!
  const schaft = stiefel ? 0.135 : turn ? 0.062 : 0.05
  const oeffnung = knoechel + (stiefel ? 0.013 : 0.0085)
  const punkt = (w: number, v: number, p: THREE.Vector3) => {
    const [x, z] = sohle(w, -0.001)
    const zeh = Math.max(0, Math.cos(w))
    const mz = -0.012 + 0.0 * zeh
    const rx = Math.sin(w) * oeffnung
    const rz = mz + Math.cos(w) * (oeffnung + 0.004)
    // Vorn flach über die Zehen, dann steil zum Knöchel.
    const nach = mix(v, v ** 0.72, 0)
    const zu = weich(0, 1, nach ** mix(1.5, 0.62, zeh ** 2))
    const bauch = Math.sin(Math.PI * Math.min(1, v * 1.15)) * (0.006 - 0.004 * zeh)
    p.set(mix(x, rx, zu) + Math.sin(w) * bauch, boden + h * 0.9 + 0.01 * weich(0.09, 0.145, z) * (1 - v) + (schaft + (stiefel ? 0 : 0.008 * zeh - 0.004)) * mix(v, v ** 0.62, zeh * (1 - v)), mix(z, rz, zu) + Math.cos(w) * bauch * 0.5)
  }
  netz.gitter(um, reihen + 2, (i, j, p) => {
    const w = (i / um) * Math.PI * 2
    punkt(w, Math.min(1, j / reihen), p)
    if (j > reihen) {
      p.x *= 0.8
      p.y -= 0.012
    }
  }, (i, j) => {
    const w = (i / um) * Math.PI * 2
    const v = j / reihen
    const z = Math.cos(w)
    if (turn && (v < 0.3 - 0.1 * z && z > 0.62)) return gummi
    if (turn && z < -0.72 && v < 0.75) return mal(c, 0.7)
    if (j >= reihen) return mal(c, 0.6)
    return mal(c, 0.95 + 0.05 * Math.sin(v * 9))
  }, { rund: true, rau: turn ? 0.75 : 0.32 })
  if (stiefel) netz.form(new THREE.CylinderGeometry(oeffnung + 0.004, oeffnung + 0.002, 0.014, um), [0, boden + h * 0.9 + schaft, -0.012], mal(c, 0.72), { rau: 0.5 })
  if (!fein) return
  // Schnürung.
  const zeilen = stiefel ? 6 : 4
  const p = V(0, 0, 0)
  const q = V(0, 0, 0)
  const m = V(0, 0, 0)
  const band: Rgb = turn ? [0.92, 0.9, 0.86] : mal(c, 0.5)
  for (let i = 0; i < zeilen; i++) {
    const v = mix(stiefel ? 0.4 : 0.52, 0.93, i / (zeilen - 1))
    punkt(-0.36 - v * 0.25, v - 0.02, p)
    punkt(0.36 + v * 0.25, v + 0.02, q)
    punkt(0, v, m)
    m.z += 0.0065
    m.y += 0.003
    const k = new THREE.QuadraticBezierCurve3(p.clone(), m.clone().multiplyScalar(2).sub(p.clone().add(q).multiplyScalar(0.5)), q.clone())
    netz.schlauch((t) => k.getPoint(t), () => [0.0027, 0.0021], () => band, { schritte: fein === 2 ? 10 : 5, seiten: 6, oben: V(0, 1, 0), rau: 0.8 })
  }
  if (turn || stiefel)
    for (const s of [-1, 1]) {
      const k = new THREE.CatmullRomCurve3([m.clone(), V(m.x + s * 0.016, m.y + 0.008, m.z + 0.008), V(m.x + s * 0.026, m.y - 0.004, m.z + 0.01), V(m.x + s * 0.012, m.y - 0.008, m.z + 0.008), m.clone()])
      netz.schlauch((t) => k.getPoint(t), () => [0.0021, 0.0021], () => band, { schritte: 12, seiten: 5, rau: 0.8 })
    }
}
