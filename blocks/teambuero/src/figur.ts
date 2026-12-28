import * as THREE from "three"
import type { Avatar } from "./avatar"
import { Bau, type V3 } from "./bau"
import type { Farbe } from "./stil"

/**
 * Baut eine Figur aus runden Körpern. Sie steht auf y = 0 und schaut nach +z. Kopf, Arme und Beine sind
 * eigene Gruppen mit Drehpunkt im Gelenk, damit die Bühne sie bewegen kann.
 *
 * Auf dem Kopf wird in Winkeln gedacht: `phi` läuft waagerecht (0 = Nase, + = links im Bild der Figur),
 * `theta` senkrecht (0 = Scheitel, 90° = Äquator, 180° = Hals).
 */

const GRAD = Math.PI / 180
export const HUEFTE = 0.5
export const HALS = 1.0
const HANDY: Farbe = "#3a3532"

type Winkel = (phi: number) => number

interface Kopfform {
  r: V3
  n: number
}
const KOPF: Record<Avatar["kopf"], Kopfform> = {
  rund: { r: [0.345, 0.335, 0.32], n: 2.15 },
  oval: { r: [0.315, 0.37, 0.31], n: 2.1 },
  kantig: { r: [0.33, 0.34, 0.31], n: 3 },
  breit: { r: [0.375, 0.315, 0.325], n: 2.4 },
}

const MITTE = 0.31

export interface Figurteile {
  gruppe: THREE.Group
  /** Alles außer dem Rollstuhl, kann sich heben und senken. */
  leib: THREE.Group
  kopf: THREE.Group
  armL: THREE.Group
  armR: THREE.Group
  beinL: THREE.Group
  beinR: THREE.Group
  lider: THREE.Object3D[]
  weg(): void
}

export function baueFigur(a: Avatar, material: THREE.Material): Figurteile {
  const breite = { schmal: 0.88, mittel: 1, kraeftig: 1.2 }[a.statur]
  const hoehe = { klein: 0.93, mittel: 1, gross: 1.08 }[a.groesse]
  const gruppe = new THREE.Group()
  const leib = new THREE.Group()
  gruppe.add(leib)
  const geos: THREE.BufferGeometry[] = []

  const teil = (ort: V3, bauen: (b: Bau) => void, eltern: THREE.Object3D = leib) => {
    const b = new Bau()
    bauen(b)
    const g = new THREE.Group()
    g.position.set(...ort)
    const { koerper } = b.fertig()
    if (koerper) {
      geos.push(koerper)
      g.add(new THREE.Mesh(koerper, material))
    }
    eltern.add(g)
    return g
  }

  const haut = a.haut as Farbe
  const stoff = a.oberteilfarbe as Farbe
  const hose = (a.oberteil === "latz" ? a.oberteilfarbe : a.hosenfarbe) as Farbe
  const langarm = !["shirt", "ringel", "kleid", "latz"].includes(a.oberteil)
  const rocklaenge = a.oberteil === "kleid" ? 0.34 : a.hose === "rock" && a.oberteil !== "latz" ? 0.22 : 0

  const bein = (seite: number) =>
    teil([seite * 0.105 * breite, HUEFTE, 0], (b) => {
      const kurz = a.hose === "kurz" && a.oberteil !== "latz" && !rocklaenge
      const bloss = rocklaenge > 0
      const r = 0.085 * (0.5 + breite / 2)
      if (bloss) b.form(new THREE.CapsuleGeometry(r * 0.8, 0.3, 4, 12), [0, -0.23, 0], haut)
      else {
        const l = kurz ? 0.14 : 0.29
        b.form(new THREE.CylinderGeometry(r * 1.04, r * 1.06, l, 14), [0, -l / 2, 0], hose)
        b.kugel([0, 0, 0], r * 1.04, hose)
        if (kurz) b.form(new THREE.CylinderGeometry(r * 0.78, r * 0.72, 0.24, 12), [0, -0.28, 0], haut)
      }
      b.form(new THREE.SphereGeometry(0.1, 14, 10), [0, -0.435, 0.035], a.schuhfarbe as Farbe, { skala: [0.86, 0.62, 1.3] })
      b.kasten([0, -0.5, 0.035], [0.15, 0.035, 0.25], "weiss", { r: 0.017 })
    })
  const beinL = bein(-1)
  const beinR = bein(1)

  const arm = (seite: number) =>
    teil([seite * 0.225 * breite, 0.9, 0], (b) => {
      const r = 0.066 * (0.4 + breite * 0.6)
      const kipp = seite * 0.16
      const auf = (l: number): V3 => [Math.sin(kipp) * l, -Math.cos(kipp) * l, 0]
      b.form(new THREE.CapsuleGeometry(r * 0.82, 0.26, 4, 12), auf(0.17), haut, { rot: [0, 0, kipp] })
      if (langarm) {
        b.form(new THREE.CapsuleGeometry(r * 1.08, 0.2, 4, 12), auf(0.13), stoff, { rot: [0, 0, kipp] })
        b.form(new THREE.CylinderGeometry(r * 1.12, r * 1.06, 0.045, 14), auf(0.265), a.oberteil === "blazer" ? "weiss" : stoff, { rot: [0, 0, kipp] })
      } else if (a.oberteil !== "latz") {
        b.form(new THREE.CapsuleGeometry(r * 1.16, 0.06, 4, 12), auf(0.05), stoff, { rot: [0, 0, kipp] })
      } else b.form(new THREE.CapsuleGeometry(r * 1.16, 0.06, 4, 12), auf(0.05), "weiss", { rot: [0, 0, kipp] })
      b.kugel(auf(0.345), r * 1.12, haut)
    })
  const armL = arm(-1)
  const armR = arm(1)

  teil([0, 0, 0], (b) => rumpf(b, a, breite, stoff, hose, haut, rocklaenge))

  const lider: THREE.Object3D[] = []
  const kopf = teil([0, HALS, 0], (b) => {
    schaedel(b, a, haut)
    haare(b, a)
    bart(b, a)
    brille(b, a)
    bedeckung(b, a)
  })
  // Lider liegen für das Blinzeln bereit und sind sonst unsichtbar.
  if (a.augen !== "froh" && a.brille !== "sonne") {
    for (const s of [-1, 1]) {
      const { p, q } = aufKopf(a, s * 19, 95, 0.006)
      const lid = teil([p.x, p.y, p.z], (b) => b.form(new THREE.SphereGeometry(0.062, 12, 8), [0, 0, 0], haut, { skala: [1, 1, 0.3] }), kopf)
      lid.quaternion.copy(q)
      lid.visible = false
      lider.push(lid)
    }
  }

  if (a.hilfe === "rollstuhl" || a.hilfe === "beides") teil([0, 0, 0], rollstuhl, gruppe)
  leib.scale.set(1, hoehe, 1)
  kopf.scale.set(1, 1 / hoehe, 1)

  return { gruppe, leib, kopf, armL, armR, beinL, beinR, lider, weg: () => geos.forEach((g) => g.dispose()) }
}

export const imRollstuhl = (a: Avatar) => a.hilfe === "rollstuhl" || a.hilfe === "beides"

/* ---------- Kopf ---------- */

function punkt({ r, n }: Kopfform, phi: number, theta: number): THREE.Vector3 {
  const d = new THREE.Vector3(Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi))
  const k = Math.pow(Math.abs(d.x) ** n + Math.abs(d.y) ** n + Math.abs(d.z) ** n, -1 / n)
  return new THREE.Vector3(d.x * k * r[0], d.y * k * r[1], d.z * k * r[2])
}

/** Ein Punkt auf dem Gesicht mit der Drehung, die etwas flach auf die Haut legt. Winkel in Grad. */
function aufKopf(a: Avatar, phi: number, theta: number, ab = 0) {
  const form = KOPF[a.kopf]
  const p = punkt(form, phi * GRAD, theta * GRAD)
  const e = 0.02
  const u = punkt(form, phi * GRAD + e, theta * GRAD).sub(p)
  const v = punkt(form, phi * GRAD, theta * GRAD - e).sub(p)
  const n = u.clone().cross(v).normalize()
  const oben = v.normalize()
  const quer = oben.clone().cross(n).normalize()
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(quer, n.clone().cross(quer), n))
  p.addScaledVector(n, ab)
  p.y += MITTE
  return { p, q }
}

function lege(b: Bau, a: Avatar, geo: THREE.BufferGeometry, phi: number, theta: number, farbe: Farbe, ab = 0, dreh = 0, skala: V3 = [1, 1, 1]) {
  const { p, q } = aufKopf(a, phi, theta, ab)
  const e = new THREE.Euler().setFromQuaternion(q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), dreh)))
  b.form(geo, [p.x, p.y, p.z], farbe, { rot: [e.x, e.y, e.z], skala })
}

/**
 * Eine Schale auf dem Kopf, zwischen zwei Rändern. Daraus entstehen Haare, Bärte, Mützen und Tücher.
 * `dicke` bekommt den Winkel und die Lage zwischen den Rändern (0 bis 1).
 */
function schale(b: Bau, a: Avatar, farbe: Farbe, von: Winkel, bis: Winkel, dicke: (phi: number, v: number) => number, { bogen = 180, fein = 40, reihen = 14 } = {}) {
  const form = KOPF[a.kopf]
  const rundum = bogen >= 180
  const spalten = rundum ? fein : fein + 1
  const orte: number[] = []
  const dreiecke: number[] = []
  for (let i = 0; i < spalten; i++) {
    const phi = (-bogen + (i / fein) * bogen * 2)
    // Der letzte Ring taucht in den Kopf ein, so bleibt nirgends ein Spalt.
    for (let j = 0; j <= reihen + 1; j++) {
      const v = Math.min(1, j / reihen)
      const theta = von(phi) + (bis(phi) - von(phi)) * v
      const rand = rundum ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(phi) / bogen, 8)))
      const d = j > reihen ? -0.03 : dicke(phi, v) * rand
      const p = punkt(form, phi * GRAD, theta * GRAD)
      const l = p.length()
      p.multiplyScalar((l + d) / l)
      orte.push(p.x, p.y + MITTE, p.z)
    }
  }
  const h = reihen + 2
  for (let i = 0; i < fein; i++) {
    const n = rundum ? (i + 1) % fein : i + 1
    for (let j = 0; j < h - 1; j++) {
      const p = i * h + j
      const q = n * h + j
      dreiecke.push(p, p + 1, q, q, p + 1, q + 1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(orte, 3))
  geo.setIndex(dreiecke)
  geo.computeVertexNormals()
  b.form(geo, [0, 0, 0], farbe)
}

/** Weicher Verlauf des Haaransatzes: vorn, an den Schläfen und hinten je ein eigener Winkel. */
const ansatz =
  (vorn: number, seite: number, hinten: number, schief = 0): Winkel =>
  (phi) => {
    const w = Math.abs(phi)
    const weich = (t: number) => t * t * (3 - 2 * t)
    const s = schief * Math.sin(phi * GRAD) * (w < 90 ? 1 : 0.3)
    if (w < 40) return vorn + (seite - vorn) * 0.12 * weich(w / 40) + s
    if (w < 80) return vorn + (seite - vorn) * (0.12 + 0.88 * weich((w - 40) / 40)) + s
    return seite + (hinten - seite) * weich((w - 80) / 100) + s
  }
const oben: Winkel = () => 0
const voll = (staerke: number) => (_: number, v: number) => staerke * Math.sqrt(Math.max(0, 1 - v ** 6)) + 0.004

function schaedel(b: Bau, a: Avatar, haut: Farbe) {
  const form = KOPF[a.kopf]
  b.form(new THREE.CylinderGeometry(0.095, 0.105, 0.14, 14), [0, 0, 0], haut)
  // Der Schädel selbst ist eine Schale ohne Ansatz: rundum geschlossen.
  schale(b, a, haut, oben, () => 180, () => 0, { reihen: 26 })
  const ohr = a.kopfbedeckung !== "hijab"
  if (ohr) {
    for (const s of [-1, 1]) {
      b.form(new THREE.SphereGeometry(0.072, 12, 10), [s * (form.r[0] + 0.005), MITTE - 0.025, -0.01], haut, { skala: [0.5, 1, 0.8] })
    }
    if (a.hilfe === "hoergeraet" || a.hilfe === "beides") {
      b.form(new THREE.TorusGeometry(0.06, 0.019, 8, 14, Math.PI * 1.2), [form.r[0] + 0.03, MITTE + 0.005, -0.035], a.extrafarbe as Farbe, { rot: [0, Math.PI / 2, 0.4] })
    }
  }
  const dunkel = a.augen === "punkt" ? mische(a.augenfarbe, "#1d1512", 0.55) : (a.augenfarbe as Farbe)
  for (const s of [-1, 1]) {
    const phi = s * 19
    const theta = 95
    if (a.augen === "punkt") lege(b, a, new THREE.SphereGeometry(0.041, 14, 10), phi, theta, dunkel, 0, 0, [0.9, 1.2, 0.4])
    if (a.augen === "gross" || a.augen === "wimpern" || a.augen === "muede") {
      lege(b, a, new THREE.SphereGeometry(0.056, 14, 10), phi, theta, "#fffdf8", 0, 0, [0.95, 1.08, 0.32])
      lege(b, a, new THREE.SphereGeometry(0.035, 12, 10), phi - s * 0.8, theta + 0.5, dunkel, 0.013, 0, [1, 1.1, 0.35])
      lege(b, a, new THREE.SphereGeometry(0.011, 8, 6), phi + 2, theta - 2.4, "#ffffff", 0.025, 0, [1, 1, 0.5])
    }
    if (a.augen === "muede") lege(b, a, new THREE.SphereGeometry(0.061, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), phi, theta, haut, 0.003, 0, [1, 1.05, 0.5])
    if (a.augen === "wimpern") {
      lege(b, a, new THREE.TorusGeometry(0.057, 0.0085, 6, 16, Math.PI), phi, theta - 0.4, "#2b211d", 0.012)
      for (const w of [0.15, 0.55, 0.95]) {
        const x = Math.cos(w) * 0.07 * s
        lege(b, a, new THREE.CapsuleGeometry(0.0065, 0.026, 2, 6), phi + x / 0.32 / GRAD, theta - (Math.sin(w) * 0.07) / 0.32 / GRAD, "#2b211d", 0.012, s * (w - Math.PI / 2))
      }
    }
    if (a.augen === "froh") lege(b, a, new THREE.TorusGeometry(0.042, 0.0105, 6, 14, Math.PI), phi, theta + 1, "#2b211d", 0.002)
    if (a.brauen !== "keine") {
      const dicke = a.brauen === "buschig" ? 0.017 : 0.0095
      const hoch = a.brauen === "hoch" ? 71 : 78
      const neigung = { sanft: 0.12, gerade: 0, buschig: -0.06, hoch: 0.2 }[a.brauen]
      lege(b, a, new THREE.CapsuleGeometry(dicke, 0.062, 3, 8), phi, hoch, brauenfarbe(a), 0.004, Math.PI / 2 - s * neigung)
    }
    if (a.haut_extra === "wangen") lege(b, a, new THREE.SphereGeometry(0.043, 12, 8), s * 33, 108, mische(a.haut, "#d8604f", 0.38), 0, 0, [1.15, 0.8, 0.13])
    if (a.haut_extra === "sprossen") {
      for (const [dx, dy] of [[-4, 0], [1, -3], [5, 1], [0, 3.5]] as const) {
        lege(b, a, new THREE.SphereGeometry(0.0085, 6, 5), s * 24 + dx, 106 + dy, mische(a.haut, "#7a3f22", 0.5), 0, 0, [1, 1, 0.4])
      }
    }
  }
  const nase = mische(a.haut, "#a8503a", 0.13)
  if (a.nase === "klein") lege(b, a, new THREE.SphereGeometry(0.029, 10, 8), 0, 102, nase, 0.006)
  if (a.nase === "rund") lege(b, a, new THREE.SphereGeometry(0.043, 12, 10), 0, 103, nase, 0.013, 0, [1.12, 0.95, 1])
  if (a.nase === "lang") {
    lege(b, a, new THREE.CapsuleGeometry(0.026, 0.06, 4, 10), 0, 97, nase, 0.012)
    lege(b, a, new THREE.SphereGeometry(0.033, 10, 8), 0, 103.5, nase, 0.022)
  }
  const lippe = mische(a.haut, "#7e2f28", 0.62)
  const bogen = (r: number, d: number, weite: number, theta: number, phi = 0) =>
    lege(b, a, new THREE.TorusGeometry(r, d, 6, 18, weite).rotateZ(-Math.PI / 2 - weite / 2), phi, theta, lippe, 0.004)
  if (a.mund === "laecheln") bogen(0.088, 0.0125, 1.9, 110)
  if (a.mund === "schmunzeln") bogen(0.085, 0.0125, 1.35, 111, 4)
  if (a.mund === "neutral") lege(b, a, new THREE.CapsuleGeometry(0.0105, 0.075, 3, 8), 0, 121, lippe, 0.003, Math.PI / 2)
  if (a.mund === "staunen") lege(b, a, new THREE.SphereGeometry(0.034, 12, 10), 0, 122, mische(a.haut, "#5a1f1c", 0.85), 0, 0, [0.85, 1.15, 0.3])
  if (a.mund === "grinsen") {
    const halb = (r: number) => new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
    lege(b, a, halb(0.072), 0, 117, "#6d2a26", 0, 0, [1.1, 0.95, 0.26])
    lege(b, a, new THREE.BoxGeometry(0.128, 0.022, 0.014), 0, 119, "#fffdf8", 0.011)
  }
}

const mische = (a: string, b: string, t: number): Farbe => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`
const brauenfarbe = (a: Avatar): Farbe => mische(a.haarfarbe, "#2b211d", 0.35)

/* ---------- Haare, Bart, Brille ---------- */

function haare(b: Bau, a: Avatar) {
  const f = a.haarfarbe as Farbe
  if (a.kopfbedeckung === "hijab" || a.kopfbedeckung === "turban") return
  // Unter Mütze, Kappe und Hut liegt das Haar flach an, sonst stünde es durch den Stoff.
  const flach = ["muetze", "kappe", "hut"].includes(a.kopfbedeckung)
  const s = (dicke: number) => voll(flach ? Math.min(dicke, 0.022) : dicke)
  const r = KOPF[a.kopf].r
  const strang = (ort: V3, dick: number, lang: number, rot: V3 = [0, 0, 0], skala: V3 = [1, 1, 1]) =>
    b.form(new THREE.CapsuleGeometry(dick, lang, 5, 12), ort, f, { rot, skala })

  switch (a.frisur) {
    case "glatze":
      return
    case "stoppel":
      return schale(b, a, f, oben, ansatz(50, 84, 118), voll(0.012))
    case "kurz":
      return schale(b, a, f, oben, ansatz(50, 86, 122), s(0.05))
    case "scheitel":
      schale(b, a, f, oben, ansatz(52, 86, 120, -13), (phi, v) => s(0.055 + 0.03 * Math.max(0, Math.sin((phi + 20) * GRAD)))(phi, v))
      return
    case "tolle":
      schale(b, a, f, oben, ansatz(47, 84, 118), s(0.035))
      if (!flach) {
        for (const [x, h, d] of [[-0.12, 0.05, 0.085], [-0.03, 0.09, 0.105], [0.08, 0.075, 0.095]] as const) {
          b.form(new THREE.SphereGeometry(d, 14, 10), [x, MITTE + r[1] * 0.82 + h * 0.5, r[2] * 0.52], f, { skala: [1.15, 0.85, 1.35], rot: [-0.5, 0, 0] })
        }
      }
      return
    case "wuschel":
      schale(b, a, f, oben, ansatz(56, 90, 124, 5), (phi, v) => s(0.06)(phi, v) + (flach ? 0 : 0.018 * Math.sin(phi * GRAD * 7 + v * 9)), { fein: 72, reihen: 22 })
      if (!flach) for (const [x, z, w] of [[0.05, 0.05, 0.5], [-0.07, -0.02, -0.6], [0, -0.09, 0.1]] as const) strang([x, MITTE + r[1] + 0.055, z], 0.026, 0.06, [0.3, 0, w])
      return
    case "locken":
    case "afro": {
      const gross = a.frisur === "afro" && !flach
      const dick = gross ? 0.17 : 0.05
      schale(b, a, f, oben, ansatz(50, gross ? 92 : 88, 122), s(dick))
      if (flach && !gross) return
      const anzahl = gross ? 90 : 74
      for (let i = 0; i < anzahl; i++) {
        const theta = Math.acos(1 - (i / anzahl) * 1.42) / GRAD
        const phi = ((i * 137.508) % 360) - 180
        if (theta > ansatz(50, gross ? 92 : 88, 122)(phi) - 2) continue
        const p = punkt(KOPF[a.kopf], phi * GRAD, theta * GRAD)
        p.multiplyScalar((p.length() + dick * 0.66) / p.length())
        b.kugel([p.x, p.y + MITTE, p.z], gross ? 0.092 : 0.066, f, {}, 10)
      }
      return
    }
    case "bob":
    case "pony":
    case "lang":
    case "wellen": {
      const pony = a.frisur === "pony"
      const tief = a.frisur === "bob" || pony ? 128 : 134
      schale(b, a, f, oben, ansatz(pony ? 73 : 48, tief - 4, tief, pony || flach ? 0 : -7), (phi, v) => {
        const seite = Math.abs(phi) > 55 ? 0.035 * v : 0
        return s(0.055)(phi, v) + seite * Math.sqrt(1 - v ** 8)
      })
      if (a.frisur === "lang" || a.frisur === "wellen") {
        const wellig = a.frisur === "wellen"
        for (let i = 0; i < 9; i++) {
          const phi = (100 + i * 20) * GRAD
          const x = Math.sin(phi) * (r[0] + 0.01)
          const z = Math.cos(phi) * (r[2] - 0.01)
          strang([x * 0.96, MITTE - 0.24, z - 0.01], 0.072, 0.24)
          if (wellig) for (const y of [-0.12, -0.24, -0.36]) b.kugel([x * (1.03 + (i % 2) * 0.05), MITTE + y - (i % 2) * 0.05, z * 1.05], 0.08, f, {}, 10)
        }
      }
      return
    }
    case "dutt":
      schale(b, a, f, oben, ansatz(46, 82, 116), s(0.035))
      b.kugel([0, MITTE + (flach ? 0.02 : r[1] * 0.93), flach ? -r[2] - 0.08 : -0.12], 0.115, f)
      b.form(new THREE.TorusGeometry(0.075, 0.018, 8, 18), [0, MITTE + (flach ? 0.02 : r[1] * 0.78), flach ? -r[2] - 0.01 : -0.1], a.extrafarbe as Farbe, { rot: flach ? [0, 0, 0] : [Math.PI / 2 - 0.3, 0, 0] })
      return
    case "zopf":
      schale(b, a, f, oben, ansatz(46, 82, 116), s(0.035))
      b.form(new THREE.TorusGeometry(0.05, 0.02, 8, 16), [0, MITTE + 0.13, -r[2] - 0.03], a.extrafarbe as Farbe, { rot: [0.5, 0, 0] })
      strang([0, MITTE + 0.02, -r[2] - 0.13], 0.07, 0.17, [0.5, 0, 0])
      strang([0, MITTE - 0.16, -r[2] - 0.16], 0.055, 0.16, [-0.12, 0, 0])
      return
    case "zoepfe":
      schale(b, a, f, oben, ansatz(48, 90, 120), s(0.042))
      for (const w of [-1, 1]) {
        b.form(new THREE.TorusGeometry(0.043, 0.018, 8, 14), [w * (r[0] + 0.045), MITTE - 0.1, -0.09], a.extrafarbe as Farbe, { rot: [Math.PI / 2, 0, 0] })
        for (let i = 0; i < 4; i++) b.kugel([w * (r[0] + 0.055 + i * 0.006), MITTE - 0.16 - i * 0.082, -0.085 + i * 0.012], 0.06 - i * 0.006, f, {}, 10)
      }
      return
    case "dreads":
      schale(b, a, f, oben, ansatz(50, 88, 122), s(0.045))
      for (let i = 0; i < 17; i++) {
        const phi = (72 + i * 13.5) * GRAD
        const l = 0.2 + (i % 3) * 0.05
        strang([Math.sin(phi) * (r[0] + 0.04), MITTE + 0.02 - l / 2, Math.cos(phi) * (r[2] + 0.04)], 0.034, l, [Math.cos(phi) * -0.12, 0, Math.sin(phi) * 0.12])
      }
      return
    case "iro":
      schale(b, a, f, oben, ansatz(48, 82, 114), voll(0.008))
      if (!flach)
        for (let i = 0; i < 10; i++) {
          const theta = (-42 + i * 15) * GRAD
          b.form(new THREE.ConeGeometry(0.052, 0.21, 10), [0, MITTE + Math.cos(theta) * (r[1] + 0.07), -Math.sin(theta) * (r[2] + 0.07)], f, { rot: [-theta, 0, 0], skala: [0.75, 1, 1.4] })
        }
      return
    case "kranz":
      schale(b, a, f, (phi) => ansatz(100, 62, 58)(phi), (phi) => ansatz(100, 96, 122)(phi), (phi, v) => (Math.abs(phi) > 62 ? 0.04 * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.1)) + 0.004 : -0.02))
      return
  }
}

function bart(b: Bau, a: Avatar) {
  if (a.bart === "kein") return
  const f = brauenfarbe(a)
  const wange = (staerke: number, farbe: Farbe, tief = 158) =>
    schale(b, a, farbe, (phi) => 128 - 32 * Math.min(1, Math.max(0, (Math.abs(phi) - 14) / 62)) ** 1.4, () => tief, (_, v) => staerke * Math.sqrt(Math.max(0.01, 1 - (v * 2 - 1) ** 4)), { bogen: 84, reihen: 12 })
  const schnurr = (dick: number) => {
    for (const s of [-1, 1]) lege(b, a, new THREE.CapsuleGeometry(dick, 0.06, 4, 10), s * 7.5, 110.5, f, 0.008, Math.PI / 2 + s * 0.3, [1, 1, 0.8])
  }
  if (a.bart === "stoppeln") {
    wange(0.006, mische(a.haut, a.haarfarbe, 0.38), 150)
  }
  if (a.bart === "schnurr") schnurr(0.024)
  if (a.bart === "kinn") {
    schnurr(0.014)
    lege(b, a, new THREE.SphereGeometry(0.06, 12, 10), 0, 134, f, 0.004, 0, [0.95, 1.05, 0.7])
  }
  if (a.bart === "kurz") {
    wange(0.028, f)
    schnurr(0.018)
  }
  if (a.bart === "voll") {
    wange(0.062, f, 168)
    lege(b, a, new THREE.SphereGeometry(0.14, 16, 12), 0, 146, f, -0.01, 0, [1.25, 1.15, 0.75])
    schnurr(0.026)
  }
}

function brille(b: Bau, a: Avatar) {
  if (a.brille === "keine") return
  const f: Farbe = a.brille === "rund" ? "#8a5f35" : "#322a26"
  const r = KOPF[a.kopf].r
  const eckig = a.brille !== "rund"
  for (const s of [-1, 1]) {
    const rahmen = eckig
      ? new THREE.TorusGeometry(0.098, 0.0125, 6, 4).rotateZ(Math.PI / 4).scale(1.08, 0.86, 1)
      : new THREE.TorusGeometry(0.08, 0.0105, 8, 24)
    if (a.brille === "halb") lege(b, a, new THREE.CapsuleGeometry(0.0135, 0.125, 3, 8), s * 19.5, 86.5, f, 0.035, Math.PI / 2)
    else lege(b, a, rahmen, s * 19.5, 95.5, f, 0.03)
    if (a.brille === "sonne") lege(b, a, new THREE.BoxGeometry(0.145, 0.115, 0.014), s * 19.5, 95.5, "#3b3a40", 0.028)
    b.form(new THREE.CapsuleGeometry(0.0095, r[2] * 0.72, 3, 6), [s * (r[0] - 0.005), MITTE + 0.005, r[2] * 0.36], f, { rot: [Math.PI / 2, 0, s * 0.3] })
  }
  lege(b, a, new THREE.TorusGeometry(0.024, 0.0095, 6, 10, Math.PI), 0, 95, f, 0.03)
}

function bedeckung(b: Bau, a: Avatar) {
  const f = a.kopffarbe as Farbe
  const r = KOPF[a.kopf].r
  const kopfhaar = 0.03
  switch (a.kopfbedeckung) {
    case "muetze":
      schale(b, a, f, oben, ansatz(56, 78, 92), (_, v) => 0.05 + kopfhaar + 0.02 * (1 - v))
      schale(b, a, mische(a.kopffarbe, "#ffffff", 0.18), (p) => ansatz(56, 78, 92)(p) - 13, ansatz(58, 80, 94), (_, v) => 0.072 + kopfhaar * Math.sin(Math.PI * v) * 0.6 + 0.02, { reihen: 6 })
      b.kugel([0, MITTE + r[1] + 0.13, 0], 0.075, mische(a.kopffarbe, "#ffffff", 0.35))
      return
    case "kappe":
      schale(b, a, f, oben, ansatz(58, 78, 90), () => 0.045 + kopfhaar * 0.6)
      b.form(new THREE.CylinderGeometry(0.27, 0.27, 0.026, 28, 1, false, -Math.PI / 2, Math.PI), [0, MITTE + r[1] * 0.42, r[2] * 0.62], mische(a.kopffarbe, "#1d1815", 0.2), { rot: [0.16, 0, 0], skala: [1, 1, 1.05] })
      b.kugel([0, MITTE + r[1] + 0.066, 0], 0.024, mische(a.kopffarbe, "#1d1815", 0.2))
      return
    case "hut":
      b.form(new THREE.CylinderGeometry(0.52, 0.54, 0.028, 36), [0, MITTE + r[1] * 0.5, -0.02], f, { rot: [-0.1, 0, 0] })
      b.form(new THREE.CylinderGeometry(0.27, r[0] + 0.03, 0.3, 28), [0, MITTE + r[1] * 0.5 + 0.15, -0.035], f, { rot: [-0.1, 0, 0] })
      b.form(new THREE.CylinderGeometry(r[0] + 0.02, r[0] + 0.035, 0.065, 28), [0, MITTE + r[1] * 0.5 + 0.045, -0.024], mische(a.kopffarbe, "#1d1815", 0.45), { rot: [-0.1, 0, 0] })
      return
    case "hijab": {
      const falte = mische(a.kopffarbe, "#1d1815", 0.12)
      schale(b, a, f, oben, (phi) => (Math.abs(phi) < 80 ? 46 + 134 * (Math.abs(phi) / 80) ** 3.2 : 180), (phi, v) => 0.045 + (Math.abs(phi) > 78 ? 0.03 * v : 0), { fein: 60, reihen: 20 })
      // Unter dem Kinn geschlossen, dann als Tuch über die Schultern.
      schale(b, a, f, () => 143, () => 180, (_, v) => 0.05 + 0.02 * v, { fein: 40, reihen: 6 })
      b.form(new THREE.SphereGeometry(0.27, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), [0, -0.12, 0], f, { skala: [1.08, 0.86, 0.95] })
      b.form(new THREE.TorusGeometry(0.2, 0.035, 8, 26), [0, 0.02, 0.012], falte, { rot: [Math.PI / 2 + 0.2, 0, 0], skala: [1.02, 0.95, 1] })
      return
    }
    case "turban":
      schale(b, a, f, oben, ansatz(54, 84, 100), () => 0.075)
      for (let i = 0; i < 5; i++) {
        b.form(new THREE.TorusGeometry(r[0] + 0.035 - i * 0.034, 0.062, 10, 32), [0, MITTE + 0.13 + i * 0.062, -0.015], i % 2 ? mische(a.kopffarbe, "#1d1815", 0.1) : f, { rot: [Math.PI / 2 + (i % 2 ? 0.17 : -0.13), i % 2 ? 0.1 : -0.1, 0] })
      }
      return
    case "kippa":
      schale(b, a, f, oben, () => 34, (_, v) => 0.07 - 0.01 * v)
      return
    case "kopfhoerer":
      b.form(new THREE.TorusGeometry(r[0] + 0.075, 0.025, 8, 28, Math.PI), [0, MITTE, -0.02], f)
      for (const s of [-1, 1]) {
        b.form(new THREE.CylinderGeometry(0.105, 0.105, 0.07, 20), [s * (r[0] + 0.055), MITTE - 0.02, -0.02], f, { rot: [0, 0, Math.PI / 2] })
        b.form(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 18), [s * (r[0] + 0.095), MITTE - 0.02, -0.02], "weiss", { rot: [0, 0, Math.PI / 2] })
      }
      return
    case "krone":
      b.form(new THREE.CylinderGeometry(0.235, 0.215, 0.085, 24), [0, MITTE + r[1] + 0.045, 0], "#dba93a")
      for (let i = 0; i < 7; i++) {
        const w = (i / 7) * Math.PI * 2
        b.form(new THREE.ConeGeometry(0.052, 0.12, 8), [Math.sin(w) * 0.205, MITTE + r[1] + 0.13, Math.cos(w) * 0.205], "#dba93a")
        b.kugel([Math.sin(w) * 0.205, MITTE + r[1] + 0.2, Math.cos(w) * 0.205], 0.024, f, {}, 8)
      }
      return
  }
}

/* ---------- Kleidung ---------- */

function rumpf(b: Bau, a: Avatar, breite: number, stoff: Farbe, hose: Farbe, haut: Farbe, rock: number) {
  const profil = (punkte: [number, number][]) => new THREE.LatheGeometry(new THREE.SplineCurve(punkte.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(18), 28)
  const skala: V3 = [breite, 1, 0.76 * (0.35 + breite * 0.65)]
  const vorn = (y: number) => {
    const t = Math.min(1, Math.max(0, (y - 0.5) / 0.47))
    return (0.205 - 0.03 * t ** 3) * skala[2]
  }
  const hell = mische(a.oberteilfarbe, "#ffffff", 0.35)
  const dunkel = mische(a.oberteilfarbe, "#1d1815", 0.22)
  const leib = a.oberteil === "latz" ? "weiss" : stoff
  b.form(profil([[0.001, 0.445], [0.13, 0.45], [0.2, 0.5], [0.208, 0.6], [0.205, 0.74], [0.2, 0.86], [0.165, 0.945], [0.1, 0.985], [0.001, 0.99]]), [0, 0, 0], leib, { skala })

  // Hosenbund, Rock oder Kleid schließen den Rumpf nach unten ab.
  if (rock) {
    const f = a.oberteil === "kleid" ? stoff : (a.hosenfarbe as Farbe)
    b.form(profil([[0.2, 0.62], [0.222, 0.56], [0.25, 0.5], [0.29, 0.62 - rock], [0.275, 0.605 - rock], [0.001, 0.56 - rock * 0.5]]), [0, 0, 0], f, { skala: [breite, 1, 0.86] })
    if (a.oberteil === "kleid") b.form(new THREE.TorusGeometry(0.207, 0.016, 8, 28), [0, 0.64, 0], dunkel, { rot: [Math.PI / 2, 0, 0], skala: [breite, skala[2], 1] })
  } else {
    b.form(profil([[0.001, 0.425], [0.14, 0.43], [0.205, 0.485], [0.213, 0.55], [0.2, 0.562]]), [0, 0, 0], hose, { skala })
  }

  const ausschnitt = (r: number, f: Farbe) => b.form(new THREE.TorusGeometry(r, 0.02, 8, 24), [0, 0.968, 0.008], f, { rot: [Math.PI / 2 + 0.14, 0, 0], skala: [1.02, 0.9, 1] })

  switch (a.oberteil) {
    case "shirt":
    case "kleid":
      ausschnitt(0.108, dunkel)
      break
    case "ringel":
      ausschnitt(0.108, dunkel)
      for (const y of [0.61, 0.69, 0.77, 0.85]) b.form(new THREE.CylinderGeometry(0.2085, 0.2095, 0.034, 28, 1, true), [0, y, 0], a.oberteilfarbe === "#f4ede0" ? "#37476b" : "#faf4e8", { skala })
      break
    case "pulli":
      ausschnitt(0.112, dunkel)
      b.form(new THREE.CylinderGeometry(0.212, 0.206, 0.06, 28, 1, true), [0, 0.575, 0], dunkel, { skala })
      break
    case "hoodie":
      b.form(new THREE.TorusGeometry(0.135, 0.05, 10, 26), [0, 0.965, -0.03], stoff, { rot: [Math.PI / 2 + 0.35, 0, 0], skala: [1.1, 1, 1] })
      b.form(new THREE.SphereGeometry(0.13, 16, 10), [0, 0.93, -0.15], dunkel, { skala: [1.05, 0.8, 0.5] })
      b.kasten([0, 0.57, vorn(0.6) - 0.012], [0.22 * breite, 0.12, 0.035], dunkel, { r: 0.017 })
      for (const s of [-1, 1]) b.form(new THREE.CapsuleGeometry(0.0085, 0.09, 3, 6), [s * 0.045, 0.85, vorn(0.85) + 0.012], hell, { rot: [-0.12, 0, 0] })
      break
    case "hemd":
      kragen(b, hell)
      b.kasten([0, 0.56, vorn(0.7) - 0.005], [0.038, 0.38, 0.016], hell, { r: 0.007, rot: [-0.03, 0, 0] })
      for (const y of [0.62, 0.7, 0.78, 0.86]) b.kugel([0, y, vorn(y) + 0.013], 0.0105, dunkel, {}, 7)
      break
    case "blazer":
      // Hemd als Keil in der Öffnung, darüber die Aufschläge.
      b.form(new THREE.CylinderGeometry(0.085, 0.012, 0.3, 3, 1), [0, 0.815, vorn(0.8) - 0.03], "#faf5ea", { rot: [0.0, Math.PI, 0], skala: [1, 1, 0.75] })
      kragen(b, "#faf5ea")
      for (const s of [-1, 1]) b.kasten([s * 0.072, 0.7, vorn(0.8) - 0.004], [0.05, 0.24, 0.024], dunkel, { r: 0.011, rot: [-0.1, s * 0.25, s * -0.24] })
      for (const y of [0.6, 0.665]) b.kugel([0.012, y, vorn(y) + 0.006], 0.013, dunkel, {}, 8)
      break
    case "latz":
      ausschnitt(0.108, "papier")
      b.kasten([0, 0.52, vorn(0.6) - 0.01], [0.24 * breite, 0.28, 0.034], stoff, { r: 0.016, rot: [-0.02, 0, 0] })
      b.kasten([0, 0.65, vorn(0.7) + 0.008], [0.12, 0.085, 0.018], dunkel, { r: 0.008 })
      for (const s of [-1, 1]) {
        b.form(new THREE.TorusGeometry(0.15, 0.02, 6, 16, Math.PI), [s * 0.105 * breite, 0.83, 0], stoff, { rot: [0, Math.PI / 2, 0], skala: [0.92, 1.0, 1.3] })
        b.kugel([s * 0.095 * breite, 0.785, vorn(0.78) + 0.012], 0.0165, "#dba93a", {}, 8)
      }
      break
  }

  const z = a.extrafarbe as Farbe
  switch (a.extra) {
    case "schal":
      b.form(new THREE.TorusGeometry(0.135, 0.055, 10, 26), [0, 0.99, 0.005], z, { rot: [Math.PI / 2 + 0.1, 0, 0], skala: [1.05, 0.95, 1.05] })
      b.kasten([0.075, 0.7, vorn(0.8) + 0.006], [0.085, 0.27, 0.034], z, { r: 0.015, rot: [-0.08, 0, 0.06] })
      b.kasten([0.081, 0.71, vorn(0.72) + 0.012], [0.087, 0.03, 0.036], mische(a.extrafarbe, "#ffffff", 0.4), { r: 0.012, rot: [-0.08, 0, 0.06] })
      break
    case "krawatte":
      b.form(new THREE.ConeGeometry(0.03, 0.05, 4), [0, 0.925, vorn(0.92) + 0.018], z, { rot: [Math.PI, Math.PI / 4, 0] })
      b.form(new THREE.CylinderGeometry(0.018, 0.038, 0.24, 4), [0, 0.79, vorn(0.8) + 0.018], z, { rot: [-0.06, Math.PI / 4, 0], skala: [1, 1, 0.6] })
      break
    case "fliege":
      for (const s of [-1, 1]) b.form(new THREE.ConeGeometry(0.042, 0.075, 10), [s * 0.04, 0.938, vorn(0.93) + 0.032], z, { rot: [0, 0, s * Math.PI * 0.5], skala: [1, 1, 0.55] })
      b.kugel([0, 0.938, vorn(0.93) + 0.036], 0.02, z, {}, 8)
      break
    case "kette":
      for (let i = 0; i < 13; i++) {
        const w = (-78 + i * 13) * GRAD
        b.kugel([Math.sin(w) * 0.125, 0.965 - Math.cos(w) * 0.085, vorn(0.88) * (0.42 + 0.62 * Math.cos(w)) + 0.012], 0.0165, z, {}, 8)
      }
      break
    case "ausweis":
      for (const s of [-1, 1]) b.form(new THREE.CapsuleGeometry(0.0085, 0.24, 3, 6), [s * 0.048, 0.84, vorn(0.84) + 0.01], z, { rot: [-0.14, 0, s * -0.3] })
      b.kasten([0, 0.62, vorn(0.68) + 0.012], [0.085, 0.11, 0.013], "#fbf6ec", { r: 0.005 })
      b.kasten([0, 0.68, vorn(0.68) + 0.019], [0.05, 0.028, 0.008], z, { r: 0.003 })
      break
  }
  if (a.kopfbedeckung !== "hijab") b.form(new THREE.CylinderGeometry(0.092, 0.1, 0.06, 16), [0, 0.985, 0], haut)
}

function kragen(b: Bau, f: Farbe) {
  b.form(new THREE.CylinderGeometry(0.112, 0.125, 0.045, 20, 1, true), [0, 0.985, 0], f)
  for (const s of [-1, 1]) b.kasten([s * 0.052, 0.925, 0.118], [0.075, 0.05, 0.018], f, { r: 0.008, rot: [-0.35, s * 0.25, s * 0.42] })
}

function rollstuhl(b: Bau) {
  const m: Farbe = HANDY
  for (const s of [-1, 1]) {
    b.form(new THREE.TorusGeometry(0.29, 0.022, 8, 30), [s * 0.29, 0.31, -0.05], m, { rot: [0, Math.PI / 2, 0] })
    b.form(new THREE.TorusGeometry(0.235, 0.009, 6, 26), [s * 0.315, 0.31, -0.05], "metall", { rot: [0, Math.PI / 2, 0] })
    for (let i = 0; i < 4; i++) b.form(new THREE.CylinderGeometry(0.006, 0.006, 0.56, 5), [s * 0.29, 0.31, -0.05], "metall", { rot: [(i * Math.PI) / 4, 0, 0] })
    b.form(new THREE.TorusGeometry(0.06, 0.02, 6, 14), [s * 0.2, 0.08, 0.32], m, { rot: [0, Math.PI / 2, 0] })
    b.kasten([s * 0.24, 0.6, 0], [0.045, 0.03, 0.3], m, { r: 0.012 })
    b.form(new THREE.CapsuleGeometry(0.016, 0.42, 3, 8), [s * 0.2, 0.7, -0.225], "metall", { rot: [-0.08, 0, 0] })
  }
  b.kasten([0, 0.37, 0], [0.42, 0.055, 0.42], "akzent", { r: 0.02 })
  b.kasten([0, 0.46, -0.2], [0.4, 0.38, 0.045], "akzent", { r: 0.02, rot: [-0.08, 0, 0] })
  b.kasten([0, 0.1, 0.44], [0.3, 0.02, 0.13], m, { r: 0.008 })
}
