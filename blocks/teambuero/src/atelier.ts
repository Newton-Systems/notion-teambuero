import * as THREE from "three"
import { alsText, type Avatar } from "./avatar"
import { baueFigur, HALS, HUEFTE, imRollstuhl, type Figurteile } from "./figur"
import { koerperMaterial } from "./stil"

/**
 * Ein einziger unsichtbarer Zeichner für Porträts, Vorschaubilder und das große Modell im Baukasten. Browser
 * erlauben nur wenige WebGL-Flächen, deshalb wird hier gezeichnet und das Bild dann kopiert.
 */

export type Ausschnitt = "kopf" | "oberkoerper" | "ganz"

const SICHT: Record<Ausschnitt, { mitte: number; weite: number }> = {
  kopf: { mitte: HALS + 0.34, weite: 0.54 },
  oberkoerper: { mitte: 0.82, weite: 0.52 },
  ganz: { mitte: 0.86, weite: 1.02 },
}

let atelier: ReturnType<typeof baue> | null = null

function baue() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  const szene = new THREE.Scene()
  const sonne = new THREE.DirectionalLight("#fff3e0", 2.3)
  sonne.position.set(-1.6, 2.6, 3)
  const gegen = new THREE.DirectionalLight("#cfe0ff", 0.7)
  gegen.position.set(2.5, 1.2, -1.5)
  szene.add(sonne, gegen, new THREE.HemisphereLight("#ffffff", "#c9a68c", 1.95))
  const kamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
  const material = koerperMaterial()
  const nimm = (breite: number, hoehe: number, mitte: number, weite: number) => {
    renderer.setSize(breite, hoehe, false)
    const v = breite / hoehe
    Object.assign(kamera, { left: -weite * v, right: weite * v, top: weite, bottom: -weite })
    kamera.position.set(0, mitte + 0.7, 6)
    kamera.lookAt(0, mitte, 0)
    kamera.updateProjectionMatrix()
    renderer.render(szene, kamera)
    return renderer.domElement
  }
  return { szene, material, nimm }
}

const holen = () => (atelier ??= baue())

export function neuesModell(avatar: Avatar): Figurteile {
  const t = baueFigur(avatar, holen().material)
  t.armL.rotation.z = -0.06
  t.armR.rotation.z = 0.06
  if (imRollstuhl(avatar)) {
    t.leib.position.y = 0.52 - HUEFTE
    t.beinL.rotation.x = t.beinR.rotation.x = -1.35
  }
  return t
}

/** Zeichnet ein Modell in eine sichtbare Fläche. */
export function zeichneModell(ziel: HTMLCanvasElement, gruppe: THREE.Object3D, mitte: number, weite: number) {
  const { szene, nimm } = holen()
  szene.add(gruppe)
  const bild = nimm(ziel.width, ziel.height, mitte, weite)
  szene.remove(gruppe)
  const x = ziel.getContext("2d")!
  x.clearRect(0, 0, ziel.width, ziel.height)
  x.drawImage(bild, 0, 0)
}

const bilder = new Map<string, string>()

/** Bild eines Avatars als Adresse für `<img>`. Gleiche Avatare werden nur einmal gezeichnet. */
export function portraet(avatar: Avatar, ausschnitt: Ausschnitt = "kopf", groesse = 144, drehung = 0.32): string {
  const schluessel = `${ausschnitt}${groesse}/${drehung}/${alsText(avatar)}`
  const fertig = bilder.get(schluessel)
  if (fertig) return fertig
  const t = neuesModell(avatar)
  t.gruppe.rotation.y = drehung
  const c = document.createElement("canvas")
  c.width = c.height = groesse
  const { mitte, weite } = SICHT[ausschnitt]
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
