import * as THREE from "three"
import { baueBedeckung, baueBrille } from "./accessoires"
import type { Avatar } from "./avatar"
import { baueBart } from "./bart"
import { Bau } from "./bau"
import { baueGesicht, baueLid, Netz, type Feinheit } from "./gesicht"
import { baueHaare } from "./haare"
import { baueArm, baueBein, baueRumpf, HALS, HUEFTE, masse, schulterweite } from "./koerper"
import { kopfflaeche, weich } from "./kopf"
import type { Farbe } from "./stil"

/**
 * Setzt eine Figur zusammen. Sie steht auf y = 0 und schaut nach +z. Alles steckt in einem einzigen Gitter mit
 * Knochen, damit Ellbogen und Knie weich knicken und jede Figur mit einem Zeichenaufruf auskommt.
 */

export { HALS, HUEFTE }
export type { Feinheit }
const HANDY: Farbe = "#3a3532"

/** Der Kopf wird in seinem eigenen Maß gebaut und dann auf den Körper gesetzt. */
export const KOPFMASS = 0.72
export const KOPFMITTE = 0.31
/** Abstand der Gelenke: Schulter bis Ellbogen und Hüfte bis Knie. */
export const OBERARM = 0.17
export const OBERSCHENKEL = 0.235
export const SCHULTER = 0.893

export interface Figurteile {
  gruppe: THREE.Group
  /** Alles außer dem Rollstuhl, kann sich heben und senken. */
  leib: THREE.Object3D
  kopf: THREE.Object3D
  /** Links und rechts gelten aus Sicht der Figur: Rechts liegt bei -x. */
  armL: THREE.Object3D
  armR: THREE.Object3D
  unterarmL: THREE.Object3D
  unterarmR: THREE.Object3D
  beinL: THREE.Object3D
  beinR: THREE.Object3D
  unterbeinL: THREE.Object3D
  unterbeinR: THREE.Object3D
  lider: THREE.Object3D[]
  weg(): void
}

/** `nurKopf` lässt den Körper weg, für Bilder, auf denen er nicht zu sehen ist. */
export function baueFigur(a: Avatar, material: THREE.Material, fein: Feinheit = 0, nurKopf = false): Figurteile {
  const hoehe = { klein: 0.94, mittel: 1, gross: 1.07 }[a.groesse]
  const gruppe = new THREE.Group()
  const knochen: THREE.Bone[] = []
  const gelenk = (eltern: THREE.Object3D, x: number, y: number, z: number) => {
    const b = new THREE.Bone()
    b.position.set(x, y, z)
    eltern.add(b)
    knochen.push(b)
    return b
  }
  const m = masse(a)
  const leib = gelenk(gruppe, 0, 0, 0)
  const kopf = gelenk(leib, 0, HALS, 0)
  const arm = (s: number) => {
    const oben = gelenk(leib, s * schulterweite(m), SCHULTER, -0.006)
    return [oben, gelenk(oben, s * 0.03, -OBERARM, -0.008)] as const
  }
  const bein = (s: number) => {
    const oben = gelenk(leib, s * 0.078 * m.huefte, HUEFTE, 0)
    return [oben, gelenk(oben, s * 0.003, -OBERSCHENKEL, 0.004)] as const
  }
  const [armL, unterarmL] = arm(1)
  const [armR, unterarmR] = arm(-1)
  const [beinL, unterbeinL] = bein(1)
  const [beinR, unterbeinR] = bein(-1)
  const nummer = (b: THREE.Bone) => knochen.indexOf(b)

  const n = new Netz()
  const haengt: number[] = []
  const anteile: number[] = []
  /** Baut ein Stück im eigenen Maß, schiebt es an seinen Ort und hängt jede Ecke an ihre Knochen. */
  const teil = (x: number, y: number, z: number, mass: number, bauen: () => void, an: (x: number, y: number) => [number, number, number]) => {
    const von = n.anzahl
    bauen()
    for (let i = von; i < n.anzahl; i++) {
      const [k1, k2, w] = an(n.orte[i * 3]!, n.orte[i * 3 + 1]!)
      haengt.push(k1, k2, 0, 0)
      anteile.push(1 - w, w, 0, 0)
      n.orte[i * 3] = n.orte[i * 3]! * mass + x
      n.orte[i * 3 + 1] = n.orte[i * 3 + 1]! * mass + y
      n.orte[i * 3 + 2] = n.orte[i * 3 + 2]! * mass + z
    }
  }
  const knick = (oben: THREE.Bone, unten: THREE.Bone, bei: number, weit: number) => {
    const [o, u] = [nummer(oben), nummer(unten)]
    return (_x: number, y: number): [number, number, number] => [o, u, weich(bei + weit, bei - weit, y)]
  }
  if (!nurKopf) {
    for (const [s, oben, unten] of [[1, armL, unterarmL], [-1, armR, unterarmR]] as const)
      teil(oben.position.x, oben.position.y, oben.position.z, 1, () => baueArm(n, a, s, fein), knick(oben, unten, -OBERARM, 0.034))
    for (const [s, oben, unten] of [[1, beinL, unterbeinL], [-1, beinR, unterbeinR]] as const)
      teil(oben.position.x, oben.position.y, oben.position.z, 1, () => baueBein(n, a, s, fein), knick(oben, unten, -OBERSCHENKEL, 0.045))
    // Ein Rock geht mit den Beinen mit, sonst ragten sie im Sitzen heraus.
    teil(0, 0, 0, 1, () => baueRumpf(n, a, fein), (x, y) => [0, nummer(x > 0 ? beinL : beinR), weich(HUEFTE - 0.03, HUEFTE - 0.15, y) * weich(0, 0.05, Math.abs(x)) * 0.85])
  }
  const k = kopfflaeche(a)
  teil(0, HALS + KOPFMITTE, 0.012, KOPFMASS, () => {
    baueGesicht(n, a, k, fein)
    baueHaare(n, a, k, fein)
    baueBart(n, a, k, fein)
    baueBrille(n, a, k, fein)
    baueBedeckung(n, a, k, fein)
  }, () => [nummer(kopf), 0, 0])

  const geo = n.fertig()
  geo.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(haengt, 4))
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(anteile, 4))
  const geos: THREE.BufferGeometry[] = [geo]
  const netz = new THREE.SkinnedMesh(geo, material)
  netz.castShadow = netz.receiveShadow = fein > 0
  // Großzügig für alle Haltungen, damit die Figur nie am Bildrand verschwindet.
  netz.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.85, 0), 1.6)
  gruppe.add(netz)
  gruppe.updateMatrixWorld(true)
  const skelett = new THREE.Skeleton(knochen)
  netz.bind(skelett)

  // Geschlossene Lider liegen für das Blinzeln bereit und sind sonst unsichtbar.
  const lider: THREE.Object3D[] = []
  if (a.brille !== "sonne" && a.brille !== "pilot")
    for (const s of [-1, 1]) {
      const l = new Netz()
      baueLid(l, a, k, fein, s)
      const g = l.fertig()
      geos.push(g)
      const lid = new THREE.Mesh(g, material)
      lid.position.set(0, KOPFMITTE, 0.012)
      lid.scale.setScalar(KOPFMASS)
      lid.visible = false
      kopf.add(lid)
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
      const stuhl = new THREE.Mesh(koerper, material)
      stuhl.castShadow = stuhl.receiveShadow = fein > 0
      gruppe.add(stuhl)
    }
  }
  leib.scale.set(1, hoehe, 1)
  kopf.scale.set(1, 1 / hoehe, 1)

  const weg = () => {
    geos.forEach((g) => g.dispose())
    skelett.dispose()
  }
  return { gruppe, leib, kopf, armL, armR, unterarmL, unterarmR, beinL, beinR, unterbeinL, unterbeinR, lider, weg }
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
