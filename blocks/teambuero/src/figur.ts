import * as THREE from "three"
import { baueBedeckung, baueBrille } from "./accessoires"
import type { Avatar } from "./avatar"
import { baueBart } from "./bart"
import { Bau } from "./bau"
import { baueGesicht, baueLid, Netz, type Feinheit } from "./gesicht"
import { baueHaare } from "./haare"
import { baueArm, baueBein, baueRumpf, HALS, HUEFTE, masse, schulterweite } from "./koerper"
import { kopfflaeche } from "./kopf"
import type { Farbe } from "./stil"

/**
 * Setzt eine Figur zusammen. Sie steht auf y = 0 und schaut nach +z. Kopf, Arme und Beine sind eigene Gruppen
 * mit Drehpunkt im Gelenk, damit die Bühne sie bewegen kann.
 */

export { HALS, HUEFTE }
export type { Feinheit }
const HANDY: Farbe = "#3a3532"

/** Der Kopf wird in seinem eigenen Maß gebaut und dann auf den Körper gesetzt. */
export const KOPFMASS = 0.72
export const KOPFMITTE = 0.31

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

/** `nurKopf` lässt den Körper weg, für Bilder, auf denen er nicht zu sehen ist. */
export function baueFigur(a: Avatar, material: THREE.Material, fein: Feinheit = 0, nurKopf = false): Figurteile {
  const hoehe = { klein: 0.94, mittel: 1, gross: 1.07 }[a.groesse]
  const gruppe = new THREE.Group()
  const leib = new THREE.Group()
  gruppe.add(leib)
  const geos: THREE.BufferGeometry[] = []

  const teil = (x: number, y: number, z: number, bauen: (n: Netz) => void, eltern: THREE.Object3D = leib) => {
    const n = new Netz()
    if (!nurKopf || eltern !== leib || y === HALS) bauen(n)
    const geo = n.fertig()
    geos.push(geo)
    const g = new THREE.Group()
    g.position.set(x, y, z)
    const netz = new THREE.Mesh(geo, material)
    netz.castShadow = netz.receiveShadow = fein > 0
    g.add(netz)
    eltern.add(g)
    return g
  }

  const m = masse(a)
  const bein = (s: number) => teil(s * 0.078 * m.huefte, HUEFTE, 0, (n) => baueBein(n, a, s, fein))
  const arm = (s: number) => teil(s * schulterweite(m), 0.893, -0.006, (n) => baueArm(n, a, s, fein))
  const beinL = bein(-1)
  const beinR = bein(1)
  const armL = arm(-1)
  const armR = arm(1)
  teil(0, 0, 0, (n) => baueRumpf(n, a, fein))

  const k = kopfflaeche(a)
  const kopf = teil(0, HALS, 0, (n) => {
    baueGesicht(n, a, k, fein)
    baueHaare(n, a, k, fein)
    baueBart(n, a, k, fein)
    baueBrille(n, a, k, fein)
    baueBedeckung(n, a, k, fein)
  })
  kopf.children[0]!.position.set(0, KOPFMITTE, 0.012)
  kopf.children[0]!.scale.setScalar(KOPFMASS)

  // Geschlossene Lider liegen für das Blinzeln bereit und sind sonst unsichtbar.
  const lider: THREE.Object3D[] = []
  if (a.brille !== "sonne" && a.brille !== "pilot")
    for (const s of [-1, 1]) {
      const lid = teil(0, KOPFMITTE, 0.012, (n) => baueLid(n, a, k, fein, s), kopf)
      lid.scale.setScalar(KOPFMASS)
      lid.visible = false
      lider.push(lid)
    }

  if (imRollstuhl(a)) {
    const b = new Bau()
    rollstuhl(b)
    const { koerper } = b.fertig()
    if (koerper) {
      const zahl = koerper.attributes.position!.count
      koerper.setAttribute("rau", new THREE.BufferAttribute(new Float32Array(zahl).fill(0.4), 1))
      geos.push(koerper)
      const netz = new THREE.Mesh(koerper, material)
      netz.castShadow = netz.receiveShadow = fein > 0
      gruppe.add(netz)
    }
  }
  leib.scale.set(1, hoehe, 1)
  kopf.scale.set(1, 1 / hoehe, 1)

  return { gruppe, leib, kopf, armL, armR, beinL, beinR, lider, weg: () => geos.forEach((g) => g.dispose()) }
}

export const imRollstuhl = (a: Avatar) => a.hilfe === "rollstuhl" || a.hilfe === "beides"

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
