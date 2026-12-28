import * as THREE from "three"
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import { farbe as alsFarbe, type Farbe } from "./stil"

export type V3 = [number, number, number]

interface Lage {
  rot?: V3
  skala?: V3
}

/**
 * Sammelt viele einfache Körper und macht daraus ein einziges Gitter. So bleibt ein ganzes Büro bei einer
 * Handvoll Zeichenaufrufen. Alle Maße in Metern, y zeigt nach oben, Körper stehen auf ihrer Unterkante.
 */
export class Bau {
  private koerper: THREE.BufferGeometry[] = []
  private glas: THREE.BufferGeometry[] = []
  private flecken: THREE.BufferGeometry[] = []
  private himmel: THREE.BufferGeometry[] = []
  private schirme: THREE.BufferGeometry[] = []
  private scheine: THREE.BufferGeometry[] = []
  private lage = new THREE.Matrix4()

  /** Alles in `tun` wird verschoben und um die Hochachse gedreht gebaut. */
  bei(x: number, z: number, drehung: number, tun: () => void, y = 0) {
    const vorher = this.lage.clone()
    this.lage.multiply(new THREE.Matrix4().makeRotationY(drehung).setPosition(x, y, z))
    tun()
    this.lage.copy(vorher)
  }

  form(geo: THREE.BufferGeometry, ort: V3, farbe: Farbe, { rot, skala }: Lage = {}) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...ort),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0]))),
      new THREE.Vector3(...(skala ?? [1, 1, 1])),
    )
    m.premultiply(this.lage)
    this.koerper.push(einfarbig(geo, alsFarbe(farbe)).applyMatrix4(m))
  }

  /** Quader mit leicht gebrochenen Kanten, Mitte unten bei `ort`. */
  kasten(ort: V3, mass: V3, farbe: Farbe, lage: Lage & { r?: number } = {}) {
    const [b, h, t] = mass
    const r = Math.min(lage.r ?? 0.02, b / 2.01, h / 2.01, t / 2.01)
    const mitte: V3 = [ort[0], ort[1] + h / 2, ort[2]]
    const geo = r > 0.004 ? new RoundedBoxGeometry(b, h, t, r > 0.06 ? 3 : 1, r) : new THREE.BoxGeometry(b, h, t)
    this.form(geo, mitte, farbe, lage)
  }

  zylinder(ort: V3, r: number, h: number, farbe: Farbe, { oben = r, seiten = 18, ...lage }: Lage & { oben?: number; seiten?: number } = {}) {
    this.form(new THREE.CylinderGeometry(oben, r, h, seiten), [ort[0], ort[1] + h / 2, ort[2]], farbe, lage)
  }

  kugel(ort: V3, r: number, farbe: Farbe, lage: Lage = {}, fein = 14) {
    this.form(new THREE.SphereGeometry(r, fein, Math.ceil(fein * 0.7)), ort, farbe, lage)
  }

  scheibe(ort: V3, mass: V3, farbe: Farbe) {
    this.glas.push(this.setze(einfarbig(new THREE.BoxGeometry(...mass), alsFarbe(farbe)), ort))
  }

  /** Fensterscheibe, ihre Farbe folgt der Tageszeit. */
  fenster(ort: V3, mass: V3) {
    this.himmel.push(this.setze(new THREE.BoxGeometry(...mass).toNonIndexed(), ort))
  }

  /** Bildschirm mit lebendigem Bild. `nummer` sagt, wessen Bild er zeigt. Schaut nach +z, mit `rot` anders. */
  schirm(ort: V3, breite: number, hoehe: number, nummer: number, rot: V3 = [0, 0, 0]) {
    this.schirme.push(this.leuchtflaeche(breite, hoehe, nummer, rot, ort))
  }

  /** Lichtschein eines Bildschirms auf dem Tisch davor. */
  schein(ort: V3, breite: number, tiefe: number, nummer: number) {
    this.scheine.push(this.leuchtflaeche(breite, tiefe, nummer, [-Math.PI / 2, 0, 0], ort))
  }

  private leuchtflaeche(b: number, h: number, nummer: number, rot: V3, ort: V3) {
    const geo = new THREE.PlaneGeometry(b, h)
    geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)))
    geo.setAttribute("nummer", new THREE.BufferAttribute(new Float32Array(4).fill(nummer), 1))
    return this.setze(geo, ort)
  }

  /** Weicher Kontaktschatten auf dem Boden. */
  schatten(x: number, z: number, b: number, t: number, y = 0.012) {
    const geo = new THREE.PlaneGeometry(b * 1.35, t * 1.35).rotateX(-Math.PI / 2)
    this.flecken.push(this.setze(geo, [x + 0.06, y, z + 0.06]))
  }

  private setze(geo: THREE.BufferGeometry, ort: V3) {
    return geo.applyMatrix4(new THREE.Matrix4().makeTranslation(...ort).premultiply(this.lage))
  }

  fertig() {
    const zusammen = (teile: THREE.BufferGeometry[]) => {
      if (!teile.length) return null
      const ergebnis = mergeGeometries(teile, false)
      for (const t of teile) t.dispose()
      return ergebnis
    }
    return {
      koerper: zusammen(this.koerper),
      glas: zusammen(this.glas),
      flecken: zusammen(this.flecken),
      himmel: zusammen(this.himmel),
      schirme: zusammen(this.schirme),
      scheine: zusammen(this.scheine),
    }
  }
}

function einfarbig(quelle: THREE.BufferGeometry, farbe: THREE.Color): THREE.BufferGeometry {
  const geo = quelle.index ? quelle.toNonIndexed() : quelle.clone()
  geo.deleteAttribute("uv")
  const anzahl = geo.attributes.position!.count
  const werte = new Float32Array(anzahl * 3)
  for (let i = 0; i < anzahl; i++) farbe.toArray(werte, i * 3)
  geo.setAttribute("color", new THREE.BufferAttribute(werte, 3))
  return geo
}

/** Runder, nach außen weicher Fleck, für Schatten und Lichtkegel. */
export function fleckTextur(): THREE.Texture {
  const c = document.createElement("canvas")
  c.width = c.height = 64
  const x = c.getContext("2d")!
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 32)
  // Grau statt durchsichtig: Als Alphakarte zählt die Helligkeit, beim Addieren des Lichts ebenso.
  g.addColorStop(0, "#ffffff")
  g.addColorStop(0.4, "#b4b4b4")
  g.addColorStop(0.75, "#363636")
  g.addColorStop(1, "#000000")
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}
