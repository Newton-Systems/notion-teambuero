import * as THREE from "three"
import { HUEFTE, OBERARM, type Figurteile } from "./figur"
import type { Requisit } from "./requisiten"

/**
 * Körperhaltungen. Eine Haltung sagt nur, wo die Hände hinsollen und wie der Kopf steht. Schulter und Ellbogen
 * ergeben sich daraus, Übergänge laufen immer weich von der aktuellen Lage aus.
 *
 * Maße gelten im Körper der Figur: Boden bei 0, Schulter bei 0,89, Mund bei 1,2. Die rechte Hand liegt bei -x.
 */

export const GROESSE = 1.14

export type Haltung =
  | "stehen" | "tippen" | "schoss" | "denken" | "strecken" | "trinken" | "essen" | "telefonieren" | "reden" | "zuhoeren" | "lachen"
  | "klatschen" | "jubeln" | "abklatschen" | "bedienen" | "greifen" | "giessen" | "lesen" | "fegen" | "wischen" | "zeigen" | "tischtennis"
  | "winken" | "warten" | "gong" | "werfen" | "fangen" | "tanzen" | "dehnen" | "staunen" | "ratlos" | "streicheln" | "klopfen" | "pusten" | "spielen" | "musik"

export interface Koerper {
  teile: Figurteile
  hand: THREE.Object3D
  x: number
  z: number
  blick: number
  /** Eigene Uhr, damit nicht alle im selben Takt atmen. */
  takt: number
  haltung: Haltung | null
  /** Sekunden seit Beginn der Haltung, für einmalige Bewegungen wie einen Wurf. */
  seit: number
  laeuft: boolean
  gegangen: number
  sitz: number
  rollt: boolean
  haelt: Requisit | null
  schaut: { x: number; y: number; z: number } | null
  gruss: number
  blinzelt: number
  art: number
}

type Ort = [x: number, y: number, z: number]
/** Hand an einen Ort bringen, `pol` zeigt grob dorthin, wo der Ellbogen sein soll. */
type Arm = { an: Ort; pol?: Ort } | { vor: number; seit: number; knick: number }

const ZWEI_HAENDE: readonly Requisit[] = ["kiste", "paket", "karton", "pizza", "kuchen", "topf"]

export function stelle(m: Koerper, dt: number, sitzZiel: number, gleichtakt: number) {
  const { teile: t } = m
  m.takt += dt
  m.seit += dt
  const z = m.takt
  const { sin, cos, max, min, PI } = Math

  m.sitz += (sitzZiel - m.sitz) * min(1, dt * 9)
  const anteil = min(1, m.sitz / 0.3)
  const sitzt = anteil > 0.5
  const geht = m.laeuft && !m.rollt
  const gang = m.gegangen * 5.4
  const s = geht ? sin(gang) : 0

  // Grundstellung: locker hängende Arme, im Gehen schwingen sie gegen die Beine.
  let R: Arm = { vor: s * 0.55, seit: 0.07, knick: geht ? 0.45 + max(0, s) * 0.35 : 0.2 }
  let L: Arm = { vor: -s * 0.55, seit: 0.07, knick: geht ? 0.45 + max(0, -s) * 0.35 : 0.2 }
  let [kx, ky, kz] = [0, sin(z * 0.37) * 0.1, 0]
  let neigung = geht ? 0.05 : 0
  let dreh = 0
  let hoch = 0
  let tief = 0
  let kipp = 0
  let schnell = 12
  let augenZu = false
  let beinR: [number, number] = [-max(0, -s) * 0.15 - s * -0.52, geht ? max(0, cos(gang)) * 0.75 + 0.08 : 0]
  let beinL: [number, number] = [-max(0, s) * 0.15 - s * 0.52, geht ? max(0, -cos(gang)) * 0.75 + 0.08 : 0]
  if (geht) hoch = Math.abs(cos(gang)) * 0.022
  if (m.rollt && m.laeuft) {
    const w = sin(gang) * 0.12
    R = { an: [-0.26, 0.6, w + 0.02], pol: [-1, 0, -1] }
    L = { an: [0.26, 0.6, w + 0.02], pol: [1, 0, -1] }
    neigung = 0.1
  } else if (sitzt) {
    R = { an: [-0.12, 0.63, 0.2] }
    L = { an: [0.12, 0.63, 0.2] }
  }

  /** Tischplatte vor der Figur: im Sitzen der Schreibtisch, im Stehen Theke oder Stehtisch. */
  const platte = sitzt ? 0.75 : 0.84
  switch (m.laeuft ? null : m.haltung) {
    case "tippen":
      R = { an: [-0.075 + sin(z * 5.3) * 0.02, platte + max(0, sin(z * 17)) * 0.014, 0.29 + sin(z * 3.1) * 0.012] }
      L = { an: [0.075 + sin(z * 4.7) * 0.02, platte + max(0, sin(z * 15 + 2)) * 0.014, 0.29 + sin(z * 3.7) * 0.012] }
      kx = 0.05 + sin(z * 0.6) * 0.03
      neigung = 0.07
      break
    case "schoss":
      R = { an: [-0.07, 0.665 + max(0, sin(z * 16)) * 0.013, 0.24 + sin(z * 3) * 0.012] }
      L = { an: [0.07, 0.665 + max(0, sin(z * 14 + 2)) * 0.013, 0.24 + sin(z * 3.6) * 0.012] }
      kx = 0.24
      neigung = -0.05
      break
    case "denken":
      R = { an: [-0.035, 1.035, 0.18], pol: [-0.6, -1, 0.3] }
      L = { an: [-0.02, sitzt ? platte : 0.8, 0.2] }
      kx = -0.06
      kz = 0.1 + sin(z * 0.8) * 0.04
      ky = sin(z * 0.5) * 0.3
      break
    case "strecken": {
      const auf = sin(min(1, m.seit / 3.4) * PI)
      R = { an: [-0.12 - auf * 0.06, 0.8 + auf * 0.44, 0.18 - auf * 0.2], pol: [-1, 0.2, -0.4] }
      L = { an: [0.12 + auf * 0.06, 0.8 + auf * 0.44, 0.18 - auf * 0.2], pol: [1, 0.2, -0.4] }
      kx = -auf * 0.3
      neigung = -auf * 0.12
      augenZu = auf > 0.7
      break
    }
    case "trinken": {
      const p = (m.seit % 5.2) / 5.2
      const schluck = welle(p, 0.12, 0.26, 0.42, 0.56)
      R = { an: [-0.12 + schluck * 0.095, 0.86 + schluck * 0.183, 0.25 - schluck * 0.024], pol: [-1, -1, 0] }
      if (sitzt) L = { an: [0.1, platte, 0.25] }
      kipp = -schluck * 0.75
      kx = -schluck * 0.14
      augenZu = schluck > 0.9
      schnell = 7
      break
    }
    case "essen": {
      const p = (m.seit % 3.4) / 3.4
      const biss = welle(p, 0.1, 0.3, 0.42, 0.62)
      R = { an: [-0.1 + biss * 0.08, platte + 0.05 + biss * 0.243, 0.27 - biss * 0.055], pol: [-1, -1, 0] }
      L = { an: [0.1, platte, 0.25] }
      kx = 0.1 + (biss > 0.5 ? 0 : sin(z * 9) * 0.03)
      schnell = 8
      break
    }
    case "telefonieren":
      R = { an: [-0.172, 1.145, 0.06], pol: [-1, -0.8, 0.2] }
      L = { an: [0.14 + sin(z * 1.7) * 0.05, 0.86 + sin(z * 2.3) * 0.06, 0.24] }
      ky += sin(z * 0.9) * 0.2
      kz = -0.08
      break
    case "reden":
      R = { an: [-0.13 - sin(z * 2.1) * 0.05, 0.88 + sin(z * 3.3) * 0.08, 0.25 + sin(z * 2.7) * 0.04] }
      L = { an: [0.13 + sin(z * 1.7 + 1) * 0.05, 0.84 + sin(z * 2.6 + 2) * 0.08, 0.24] }
      kx = sin(z * 4) * 0.05
      kz = sin(z * 1.9) * 0.05
      break
    case "zuhoeren":
      if (!sitzt) L = { an: [-0.02, 0.76, 0.15] }
      kx = max(0, sin(z * 2.6)) * 0.11
      kz = 0.06
      break
    case "lachen": {
      const l = sin(z * 15)
      R = { an: [-0.05, 0.76, 0.17] }
      L = { an: [0.09, 0.8, 0.19] }
      kx = -0.2 + l * 0.035
      kz = sin(z * 2.2) * 0.09
      neigung = -0.05 + sin(z * 2.4) * 0.05
      hoch = Math.abs(l) * 0.007
      augenZu = true
      break
    }
    case "klatschen": {
      const k = 0.022 + Math.abs(sin(z * 10.5)) * 0.085
      R = { an: [-k, 0.93, 0.26], pol: [-1, -0.8, 0] }
      L = { an: [k, 0.93, 0.26], pol: [1, -0.8, 0] }
      kx = -0.04
      hoch = Math.abs(sin(z * 5.2)) * 0.01
      schnell = 30
      break
    }
    case "jubeln": {
      const h = m.rollt || sitzt ? 0 : max(0, sin(z * 8.4))
      hoch = h * 0.12
      const w = sin(z * 8.4) * 0.05
      R = { an: [-0.24, 1.2 + w, 0.05], pol: [-1, 0, -0.2] }
      L = { an: [0.24, 1.2 + w, 0.05], pol: [1, 0, -0.2] }
      kx = -0.16
      const an = h > 0.1 ? 0.5 : 0.1
      beinR = [-an * 0.5, an]
      beinL = [-an * 0.3, an]
      augenZu = sin(z * 1.3) > 0.2
      schnell = 16
      break
    }
    case "abklatschen": {
      const p = min(1, m.seit / 0.45)
      const v = m.seit < 0.75 ? p : max(0, 1 - (m.seit - 0.75) * 2.5)
      R = { an: [-0.08, 0.85 + v * 0.36, 0.12 + v * 0.22], pol: [-1, -0.3, -0.5] }
      kx = -0.05
      schnell = 22
      break
    }
    case "bedienen":
      R = { an: [-0.08 + sin(z * 2.1) * 0.05, 0.93 + sin(z * 3.4) * 0.05, 0.29] }
      L = { an: [0.1, platte, 0.26 + sin(z * 2.7) * 0.02] }
      kx = 0.16
      neigung = 0.04
      break
    case "greifen": {
      const g = sin(min(1, m.seit / 0.9) * PI)
      R = { an: [-0.08, (sitzt ? 0.82 : 0.86) + g * 0.03, 0.2 + g * 0.13] }
      kx = 0.16
      neigung = g * 0.1
      schnell = 14
      break
    }
    case "giessen":
      R = { an: [-0.06, 0.86 + sin(z * 1.4) * 0.02, 0.28] }
      kipp = 0.42 + sin(z * 1.4) * 0.05
      kx = 0.2
      neigung = 0.1
      break
    case "lesen":
      if (m.haelt === "handy" || m.haelt === "blatt") R = { an: [-0.05, 0.94, 0.25] }
      else {
        const um = welle((z % 7) / 7, 0.85, 0.9, 0.94, 1)
        R = { an: [-0.13 + um * 0.13, 0.86 + um * 0.05, 0.25] }
        L = { an: [0.13, 0.86, 0.25] }
      }
      kx = 0.25
      ky = sin(z * 1.1) * 0.12
      break
    case "fegen": {
      const f = sin(z * 3.2)
      R = { an: [-0.09, 0.84, 0.25 + f * 0.05] }
      L = { an: [-0.02, 0.98, 0.21 - f * 0.04] }
      kipp = f * 0.22
      neigung = 0.13
      kx = 0.18
      dreh = f * 0.12
      break
    }
    case "wischen":
      R = { an: [-0.04 + sin(z * 4.4) * 0.12, platte, 0.27 + cos(z * 4.4) * 0.04] }
      neigung = 0.14
      kx = 0.2
      break
    case "zeigen":
      R = { an: [-0.14 + sin(z * 0.9) * 0.12, 1.12 + sin(z * 1.3) * 0.12, 0.3], pol: [-1, -1, 0] }
      if (!sitzt) L = { an: [0.02, 0.77, 0.15] }
      ky = sin(z * 0.7) * 0.25
      break
    case "tischtennis": {
      const p = sin(z * 4.6 + m.art)
      R = { an: [-0.2 + max(0, p) * 0.2, 0.86 + max(0, p) * 0.12, 0.2 + p * 0.1], pol: [-1, -0.6, -0.6] }
      L = { an: [0.16, 0.84, 0.18] }
      neigung = 0.14
      tief = 0.25
      dreh = -p * 0.16
      schnell = 24
      break
    }
    case "winken":
      m.gruss = max(m.gruss, 0.3)
      break
    case "warten":
      // Verschränkte Arme, ein Fuß wippt.
      R = { an: [0.1, 0.83, 0.17], pol: [-1, -0.7, 0.3] }
      L = { an: [-0.1, 0.79, 0.18], pol: [1, -0.7, 0.3] }
      ky = sin(z * 0.6) * 0.35
      beinR = [-max(0, sin(z * 6)) * 0.05, 0]
      break
    case "gong": {
      // Ausholen, schlagen, ausschwingen. Der Treffer sitzt nach 0,9 Sekunden.
      const q = m.seit
      const vor = q < 0.65 ? -weich(0, 0.65, q) : q < 0.9 ? -1 + 2 * weich(0.65, 0.9, q) : 1 - weich(1.1, 1.8, q)
      R = { an: [-0.16, 0.98 - vor * 0.04, 0.15 + vor * 0.18], pol: [-1, -0.2, -0.8] }
      kipp = vor * 0.7
      dreh = -vor * 0.25
      neigung = vor * 0.07
      schnell = 26
      break
    }
    case "werfen": {
      const q = m.seit
      const vor = q < 0.6 ? -weich(0, 0.6, q) : q < 0.8 ? -1 + 2 * weich(0.6, 0.8, q) : 1 - weich(1, 1.6, q)
      R = { an: [-0.15, 1.12, 0.1 + vor * 0.22], pol: [-1, -0.4, -0.6] }
      dreh = -vor * 0.2
      schnell = 26
      break
    }
    case "fangen":
      R = { an: [-0.08, 1.12, 0.26], pol: [-1, -0.8, 0] }
      L = { an: [0.08, 1.12, 0.26], pol: [1, -0.8, 0] }
      kx = -0.14
      break
    case "tanzen": {
      // Alle tanzen auf denselben Schlag, aber jede Person auf ihre Art.
      const g = gleichtakt * 6.6
      const a = Math.floor(m.art) % 3
      const w = sin(g)
      hoch = Math.abs(sin(g)) * 0.03
      dreh = sin(g / 2) * (a === 1 ? 0.5 : 0.25)
      kz = sin(g / 2) * 0.14
      if (a === 0) {
        R = { an: [-0.2, 0.98 + max(0, w) * 0.24, 0.12], pol: [-1, -0.5, 0] }
        L = { an: [0.2, 0.98 + max(0, -w) * 0.24, 0.12], pol: [1, -0.5, 0] }
      } else if (a === 1) {
        R = { an: [-0.16 + w * 0.06, 0.88, 0.2] }
        L = { an: [0.16 + w * 0.06, 0.88, 0.2] }
      } else {
        R = { an: [-0.22, 1.15, 0.03 + w * 0.05], pol: [-1, 0, 0] }
        L = { an: [0.22, 1.15, 0.03 - w * 0.05], pol: [1, 0, 0] }
      }
      beinR = [-max(0, w) * 0.4, max(0, w) * 0.75]
      beinL = [-max(0, -w) * 0.4, max(0, -w) * 0.75]
      augenZu = a === 0
      schnell = 18
      break
    }
    case "dehnen": {
      const g = gleichtakt % 12
      const w = sin((g / 4) * PI * 2)
      if (g < 4) {
        // Arme weit über den Kopf und zur Seite neigen.
        R = { an: [-0.1 - w * 0.05, 1.24, 0], pol: [-1, 0, 0] }
        L = { an: [0.1 - w * 0.05, 1.24, 0], pol: [1, 0, 0] }
        kz = -w * 0.2
        dreh = w * 0.12
      } else if (g < 8) {
        // Kniebeugen mit Armen nach vorn.
        tief = m.rollt ? 0 : (1 - cos((g / 2) * PI * 2)) * 0.45
        R = { an: [-0.1, 0.9, 0.3], pol: [-1, -0.5, 0] }
        L = { an: [0.1, 0.9, 0.3], pol: [1, -0.5, 0] }
      } else {
        // Armkreisen.
        const k = g * 3.6
        R = { an: [-0.3, 0.9 + sin(k) * 0.14, cos(k) * 0.12], pol: [-1, 0, 0] }
        L = { an: [0.3, 0.9 + sin(k) * 0.14, cos(k) * 0.12], pol: [1, 0, 0] }
      }
      break
    }
    case "staunen":
      R = { an: [-0.17, 1.1, 0.14], pol: [-1, -0.8, 0] }
      L = { an: [0.17, 1.1, 0.14], pol: [1, -0.8, 0] }
      kx = -0.14
      neigung = -0.06
      schnell = 16
      break
    case "ratlos": {
      const zucken = welle((m.seit % 3) / 3, 0.45, 0.55, 0.75, 0.85)
      R = zucken > 0.05 ? { an: [-0.24, 0.9, 0.16], pol: [-0.6, -1, -0.2] } : { an: [-0.13, 1.3, 0.02 + sin(z * 12) * 0.015], pol: [-1, 0, 0] }
      L = zucken > 0.05 ? { an: [0.24, 0.9, 0.16], pol: [0.6, -1, -0.2] } : { an: [0.07, 0.74, 0.14] }
      kz = 0.16
      hoch = zucken * 0.012
      break
    }
    case "streicheln":
      if (sitzt) R = { an: [-0.05 + sin(z * 3) * 0.05, 0.84, 0.3] }
      else {
        tief = 1
        neigung = 0.42
        R = { an: [-0.04 + sin(z * 3) * 0.05, 0.62, 0.33] }
        L = { an: [0.1, 0.66, 0.18] }
      }
      kx = 0.2
      break
    case "klopfen": {
      const k = max(0, sin(z * 7))
      R = { an: [-0.08, 0.9 + k * 0.12, 0.28], pol: [-1, -0.3, 0] }
      L = { an: [0.13, 0.84, 0.25] }
      neigung = 0.08
      kx = 0.12
      schnell = 24
      break
    }
    case "pusten": {
      const p = weich(0.8, 1.6, m.seit) * weich(2.6, 2.1, m.seit)
      neigung = p * 0.22
      kx = -p * 0.1
      R = { an: [-0.1, 0.78, 0.18] }
      L = { an: [0.1, 0.78, 0.18] }
      break
    }
    case "spielen":
      R = { an: [-0.12 + sin(z * 7) * 0.02, 0.9, 0.27 + cos(z * 5) * 0.02] }
      L = { an: [0.1, 0.9 + max(0, sin(z * 13)) * 0.02, 0.27] }
      kx = 0.1
      kz = sin(z * 2.3) * 0.08
      dreh = sin(z * 2.3) * 0.08
      break
    case "musik":
      // Am Tisch wippen, während die Finger trommeln.
      R = { an: [-0.12, platte + max(0, sin(gleichtakt * 13.2)) * 0.03, 0.27] }
      L = { an: [0.12, platte + max(0, -sin(gleichtakt * 13.2)) * 0.03, 0.27] }
      kx = sin(gleichtakt * 6.6) * 0.12
      kz = sin(gleichtakt * 3.3) * 0.1
      break
  }

  // Was man trägt, bestimmt, wo die Hände sind.
  const h = m.haelt
  if (h && ZWEI_HAENDE.includes(h)) {
    R = { an: [-0.16, 0.8, 0.22], pol: [-1, -1, -0.3] }
    L = { an: [0.16, 0.8, 0.22], pol: [1, -1, -0.3] }
  } else if (h === "laptopzu") R = { an: [-0.17, 0.74, 0.11], pol: [-1, -0.4, -0.6] }
  else if (h && m.laeuft) R = { an: [-0.13, h === "kanne" ? 0.72 : 0.86, 0.23] }

  if (m.gruss > 0 && !(h && ZWEI_HAENDE.includes(h))) {
    m.gruss -= dt
    const w: Arm = { an: [(h ? 1 : -1) * (0.2 + sin(z * 11) * 0.055), 1.17, 0.12], pol: [h ? 1 : -1, -0.5, 0] }
    if (h) L = w
    else R = w
    kx = -0.04
  }

  if (m.schaut) {
    const [dx, dz] = [m.schaut.x - m.x, m.schaut.z - m.z]
    const weit = Math.hypot(dx, dz)
    const w = ((Math.atan2(dx, dz) - m.blick + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI
    if (weit > 0.2 && Math.abs(w) < 2) {
      ky = max(-1.05, min(1.05, w))
      kx += max(-0.35, min(0.35, -Math.atan2(m.schaut.y - 1.45, weit)))
    }
  }

  // Sitzen: Die Knie knicken, die Füße kommen zum Boden.
  if (anteil > 0) {
    beinR = [mischen(beinR[0], -1.38, anteil), mischen(beinR[1], 1.2 + (sitzt ? sin(z * 0.7) * 0.04 : 0), anteil)]
    beinL = [mischen(beinL[0], -1.38, anteil), mischen(beinL[1], 1.2, anteil)]
  }
  if (tief > 0 && !sitzt) {
    const w = Math.acos(1 - tief * 0.3)
    beinR = beinL = [-w * 0.95, w * 1.95]
    hoch -= tief * 0.145
  }

  t.gruppe.position.set(m.x, 0, m.z)
  t.gruppe.rotation.y = m.blick
  t.gruppe.scale.setScalar(GROESSE)
  const w = weichheit(schnell, dt)
  t.leib.position.y += (anteil * (m.sitz / GROESSE - HUEFTE + 0.08) + hoch + sin(z * 1.7) * 0.004 - t.leib.position.y) * weichheit(26, dt)
  t.leib.rotation.x += (neigung - t.leib.rotation.x) * weichheit(8, dt)
  t.leib.rotation.y += (dreh - t.leib.rotation.y) * w
  beuge(t.beinR, t.unterbeinR, beinR, dt)
  beuge(t.beinL, t.unterbeinL, beinL, dt)
  setze(t.armR, t.unterarmR, -1, R, w)
  setze(t.armL, t.unterarmL, 1, L, w)
  // Die Kamera schaut von oben, deshalb tragen alle den Kopf etwas höher als in echt.
  const wk = weichheit(8, dt)
  t.kopf.rotation.x += (kx - 0.15 - neigung * 0.5 - t.kopf.rotation.x) * wk
  t.kopf.rotation.y += (ky - dreh - t.kopf.rotation.y) * wk
  t.kopf.rotation.z += (kz - t.kopf.rotation.z) * wk

  // Was in der Hand liegt, bleibt aufrecht, egal wie der Arm steht.
  Q1.copy(t.armR.quaternion).multiply(t.unterarmR.quaternion).invert()
  Q2.setFromEuler(E.set(kipp, 0, 0))
  m.hand.quaternion.copy(Q1).multiply(Q2)

  m.blinzelt -= dt
  const zu = m.blinzelt < 0 || augenZu
  for (const lid of t.lider) lid.visible = zu
  if (m.blinzelt < -0.12) m.blinzelt = 2 + Math.random() * 4
}

const weichheit = (k: number, dt: number) => 1 - Math.exp(-dt * k)
const mischen = (a: number, b: number, t: number) => a + (b - a) * t
const weich = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** Steigt von a bis b an, bleibt oben und fällt von c bis d. */
const welle = (x: number, a: number, b: number, c: number, d: number) => weich(a, b, x) * weich(d, c, x)

const Q1 = new THREE.Quaternion()
const Q2 = new THREE.Quaternion()
const E = new THREE.Euler()
const V = () => new THREE.Vector3()
const [ziel, pol, quer, h, e, he] = [V(), V(), V(), V(), V(), V()]
const M1 = new THREE.Matrix4()
const M2 = new THREE.Matrix4()
const UNTERARM = 0.188
/** Die Hand liegt etwas vor der Achse des Unterarms. */
const HANDWINKEL = 0.19

/** Stellt Schulter und Ellbogen so, dass die Hand am Ziel ankommt oder so nah wie möglich. */
function setze(oben: THREE.Object3D, unten: THREE.Object3D, s: number, a: Arm, w: number) {
  let knick: number
  if ("vor" in a) {
    Q2.setFromEuler(E.set(-a.vor, 0, s * a.seit))
    knick = a.knick
  } else {
    ziel.set(...a.an).sub(oben.position)
    const weite = Math.min(OBERARM + UNTERARM - 0.003, Math.max(0.09, ziel.length()))
    ziel.normalize()
    const theta = Math.acos(Math.max(-1, Math.min(1, (weite * weite - OBERARM * OBERARM - UNTERARM * UNTERARM) / (2 * OBERARM * UNTERARM))))
    knick = theta - HANDWINKEL
    h.set(0, -(OBERARM + UNTERARM * Math.cos(theta)), UNTERARM * Math.sin(theta)).normalize()
    e.set(0, -h.z, h.y)
    he.crossVectors(h, e)
    if (a.pol) pol.set(...a.pol)
    else pol.set(s * 0.45, -1, -0.35)
    pol.addScaledVector(ziel, -pol.dot(ziel)).normalize()
    quer.crossVectors(ziel, pol)
    M1.makeBasis(ziel, pol, quer)
    M2.makeBasis(h, e, he).transpose()
    Q2.setFromRotationMatrix(M1.multiply(M2))
  }
  oben.quaternion.slerp(Q2, w)
  unten.rotation.x += (-knick - unten.rotation.x) * w
}

function beuge(oben: THREE.Object3D, unten: THREE.Object3D, [huefte, knie]: [number, number], dt: number) {
  const w = weichheit(16, dt)
  oben.rotation.x += (huefte - oben.rotation.x) * w
  unten.rotation.x += (knie - unten.rotation.x) * w
}

export function dreheZu(von: number, nach: number, t: number) {
  const d = ((nach - von + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
  return von + d * Math.min(1, t)
}
