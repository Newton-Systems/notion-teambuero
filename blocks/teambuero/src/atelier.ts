import * as THREE from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { alsText, type Avatar } from "./avatar"
import { baueFigur, HUEFTE, imRollstuhl, type Feinheit, type Figurteile } from "./figur"
import { weich } from "./kopf"
import { feinesMaterial } from "./stil"

/**
 * Ein einziger unsichtbarer Zeichner für Porträts, Vorschaubilder und das große Modell im Baukasten. Browser
 * erlauben nur wenige WebGL-Flächen, deshalb wird hier gezeichnet und das Bild dann kopiert.
 */

/** Bildausschnitte: Höhe der Mitte über dem Hals (am Kopf) oder dem Boden, halbe Höhe des Bilds, Drehung. */
const SICHTEN = {
  kopf: { ab: "hals", mitte: 0.288, weite: 0.376, dreh: 0.36 },
  gesicht: { ab: "hals", mitte: 0.257, weite: 0.282, dreh: 0.22 },
  augen: { ab: "hals", mitte: 0.299, weite: 0.178, dreh: 0.08 },
  nase: { ab: "hals", mitte: 0.214, weite: 0.12, dreh: 0.5 },
  mund: { ab: "hals", mitte: 0.13, weite: 0.12, dreh: 0.1 },
  ohr: { ab: "hals", mitte: 0.246, weite: 0.178, dreh: 0.95 },
  haare: { ab: "hals", mitte: 0.241, weite: 0.47, dreh: 0.62 },
  bart: { ab: "hals", mitte: 0.167, weite: 0.251, dreh: 0.42 },
  oberkoerper: { ab: "boden", mitte: 0.78, weite: 0.42, dreh: 0.36 },
  beine: { ab: "boden", mitte: 0.27, weite: 0.34, dreh: 0.5 },
  ganz: { ab: "boden", mitte: 0.83, weite: 0.92, dreh: 0.36 },
} as const
export type Ausschnitt = keyof typeof SICHTEN

const GROESSEN = { klein: 0.94, mittel: 1, gross: 1.07 }

/** Wohin die Kamera für einen Ausschnitt schaut. Große und kleine Figuren haben den Kopf an anderer Stelle. */
export function sicht(ausschnitt: Ausschnitt, a: Avatar) {
  const s = SICHTEN[ausschnitt]
  const h = GROESSEN[a.groesse]
  const hoch = s.ab === "hals" ? h + s.mitte : s.mitte * h
  // Afro, Hut und Krone brauchen oben mehr Platz.
  const turm = ausschnitt === "kopf" || ausschnitt === "ganz" ? (["muetze", "krone", "hut"].includes(a.kopfbedeckung) ? 0.055 : ["afro", "iro", "dutt"].includes(a.frisur) ? 0.045 : 0) : 0
  return { mitte: hoch + turm * 0.7, weite: s.weite + turm, dreh: s.dreh }
}

let atelier: ReturnType<typeof baue> | null = null

function baue() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const szene = new THREE.Scene()
  const umgebung = new THREE.PMREMGenerator(renderer)
  const raum = new RoomEnvironment()
  szene.environment = umgebung.fromScene(raum, 0.04).texture
  szene.environmentIntensity = 0.45
  raum.dispose()
  umgebung.dispose()
  const sonne = new THREE.DirectionalLight("#fff1e0", 1.85)
  sonne.castShadow = true
  sonne.shadow.mapSize.set(1024, 1024)
  sonne.shadow.radius = 4
  sonne.shadow.normalBias = 0.012
  const gegen = new THREE.DirectionalLight("#cfe0ff", 1.1)
  gegen.position.set(2.5, 1.6, -1.6)
  const fuell = new THREE.DirectionalLight("#ffe9dc", 0.35)
  fuell.position.set(2, 0.6, 2.4)
  szene.add(sonne, sonne.target, gegen, gegen.target, fuell)
  const kamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
  const material = feinesMaterial()
  const nimm = (breite: number, hoehe: number, mitte: number, weite: number) => {
    renderer.setSize(breite, hoehe, false)
    const v = breite / hoehe
    Object.assign(kamera, { left: -weite * v, right: weite * v, top: weite, bottom: -weite })
    kamera.position.set(0, mitte + 0.42, 6)
    kamera.lookAt(0, mitte, 0)
    kamera.updateProjectionMatrix()
    // Der Schatten rechnet nur mit dem, was im Bild ist. Nah am Gesicht bleibt er so scharf genug.
    const r = Math.min(1.25, Math.max(0.5, weite * 1.25))
    Object.assign(sonne.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.5, far: 8 })
    sonne.shadow.camera.updateProjectionMatrix()
    sonne.target.position.set(0, mitte, 0)
    sonne.position.set(-1.5, mitte + 2.1, 3)
    renderer.render(szene, kamera)
    return renderer.domElement
  }
  return { szene, material, nimm }
}

const holen = () => (atelier ??= baue())

export function neuesModell(avatar: Avatar, fein: Feinheit = 2, nurKopf = false): Figurteile {
  const t = baueFigur(avatar, holen().material, fein, nurKopf)
  t.armL.rotation.z = 0.05
  t.armR.rotation.z = -0.05
  t.unterarmL.rotation.x = t.unterarmR.rotation.x = -0.14
  if (imRollstuhl(avatar)) {
    t.leib.position.y = 0.52 - HUEFTE
    t.beinL.rotation.x = t.beinR.rotation.x = -1.42
    t.unterbeinL.rotation.x = t.unterbeinR.rotation.x = 1.1
  }
  return t
}

/** Zeichnet ein Modell in eine sichtbare Fläche. */
export function zeichneModell(ziel: HTMLCanvasElement, gruppe: THREE.Object3D, mitte: number, weite: number) {
  const { szene, nimm } = holen()
  // Ganz nah dreht sich der Kopf um die Nase statt um die Körpermitte. Sonst rutscht sie aus dem Bild.
  gruppe.position.x = -0.21 * Math.sin(gruppe.rotation.y) * weich(0.17, 0.125, weite)
  szene.add(gruppe)
  const bild = nimm(ziel.width, ziel.height, mitte, weite)
  szene.remove(gruppe)
  const x = ziel.getContext("2d")!
  x.clearRect(0, 0, ziel.width, ziel.height)
  x.drawImage(bild, 0, 0)
}

const bilder = new Map<string, string>()
const NUR_KOPF: readonly Ausschnitt[] = ["gesicht", "augen", "nase", "mund", "ohr", "bart"]

/** Bild eines Avatars als Adresse für `<img>`. Gleiche Avatare werden nur einmal gezeichnet. */
export function portraet(avatar: Avatar, ausschnitt: Ausschnitt = "kopf", groesse = 144): string {
  const schluessel = `${ausschnitt}${groesse}/${alsText(avatar)}`
  const fertig = bilder.get(schluessel)
  if (fertig) return fertig
  const t = neuesModell(avatar, 1, NUR_KOPF.includes(ausschnitt))
  const { mitte, weite, dreh } = sicht(ausschnitt, avatar)
  t.gruppe.rotation.y = dreh
  const c = document.createElement("canvas")
  c.width = c.height = groesse
  zeichneModell(c, t.gruppe, mitte, weite)
  t.weg()
  const adresse = c.toDataURL()
  if (bilder.size > 600) bilder.delete(bilder.keys().next().value!)
  bilder.set(schluessel, adresse)
  return adresse
}

let kann: boolean | null = null

/** Nur einmal prüfen: Jede Prüfung öffnet eine WebGL-Fläche, und davon gibt es im Browser nur wenige. */
export function kannZeichnen(): boolean {
  if (kann === null) {
    const probe = document.createElement("canvas").getContext("webgl2")
    kann = !!probe
    probe?.getExtension("WEBGL_lose_context")?.loseContext()
  }
  return kann
}
