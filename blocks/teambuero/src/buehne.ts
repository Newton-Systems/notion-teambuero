import * as THREE from "three"
import { Alltag, type Mensch } from "./alltag"
import { zufallAus, type Avatar } from "./avatar"
import { fleckTextur } from "./bau"
import { baueFigur, imRollstuhl } from "./figur"
import { planeBuero, WANDHOEHE, Wegenetz, type Abteilung, type Plan } from "./grundriss"
import { GROESSE } from "./haltung"
import { Kulisse } from "./kulisse"
import { baueKatze, requisiten, TRAGEN, type Requisit } from "./requisiten"
import { farbe, figurMaterial, koerperMaterial } from "./stil"
import { lichtUm } from "./tageslicht"

export interface Kopf {
  id: string
  name: string
  avatar: Avatar
}
export interface Rand {
  rechts: number
  unten: number
  oben: number
}
interface Melder {
  tippe(id: string | null): void
  zeige(id: string | null): void
  katze(): void
  zoom(stufe: number): void
  geschichte(titel: string | null): void
}

interface Wahl {
  katze: boolean
  tageslicht: boolean
  geschichten: boolean
  gespraeche: readonly (readonly string[])[]
}

const SICHT = {
  quer: { azimut: Math.PI / 4, hoehe: 0.58 },
  // Hochkant schaut die Kamera fast von vorn und steiler: So füllt das Büro den Bildschirm eines Handys.
  hoch: { azimut: 0.21, hoehe: 0.84 },
}
const NAH = 30
const AUSLOESER = [["gong", "geschafft", -0.45], ["drucker", "drucker", -0.1], ["lautsprecher", "tanz", -0.1], ["tuer", "paket", 0.9], ["maschine", "verschuettet", 0.15]] as const

/** Zeichnet das Büro und führt die Kamera. React sagt nur, wer da ist und wer ausgewählt ist. */
export class Buehne {
  private readonly renderer: THREE.WebGLRenderer
  private readonly szene = new THREE.Scene()
  private readonly kamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400)
  private readonly material = koerperMaterial()
  private readonly figurMaterial = figurMaterial()
  private readonly glas = new THREE.MeshBasicMaterial({ color: "#cfe4ee", transparent: true, opacity: 0.2, depthWrite: false })
  private readonly fleck = fleckTextur()
  private readonly schattenMaterial = new THREE.MeshBasicMaterial({ color: "#1d1210", alphaMap: this.fleck, transparent: true, opacity: 0.42, depthWrite: false })
  private readonly lampenMaterial = new THREE.MeshBasicMaterial({ color: "#ffb765", map: this.fleck, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  private readonly himmel = new THREE.MeshBasicMaterial({ color: "#a9cbe6" })
  private readonly sonne = new THREE.DirectionalLight("#ffffff", 2)
  private readonly umgebung = new THREE.HemisphereLight("#ffffff", "#8a6a55", 1.4)
  private readonly dinge = requisiten(this.material)
  private buero = new THREE.Group()
  private readonly menschen = new THREE.Group()
  private readonly ring: THREE.Mesh
  private readonly ball: THREE.Mesh
  private readonly katze = baueKatze(this.material)
  private readonly blob: THREE.BufferGeometry
  private readonly schilder = new Map<string, { schild: HTMLElement; blase: HTMLElement; zeichen: HTMLElement }>()
  private readonly schatten = new Map<string, THREE.Mesh>()
  private readonly gehalten = new Map<string, { art: Requisit; ding: THREE.Mesh }>()

  private plan: Plan | null = null
  private netz: Wegenetz | null = null
  private alltag: Alltag | null = null
  private kulisse: Kulisse | null = null
  private titel: string | null = null
  private koepfe = new Map<string, Kopf>()
  private hochkant = false
  private breite = 1
  private hoehe = 1
  private rand: Rand = { rechts: 0, unten: 0, oben: 0 }

  private zoom = 10
  private zoomZiel = 10
  private grundzoom = 10
  private readonly blick = new THREE.Vector3()
  private readonly blickZiel = new THREE.Vector3()
  private gewaehlt: string | null = null
  private gezeigt: string | null = null
  private folgt = false
  private ruhig = false
  private sichtbar = true
  private laeuft = 0
  private zuletzt = 0
  private langsam = 0
  private dichte = Math.min(2, devicePixelRatio || 1)
  private readonly aufraeumer: (() => void)[] = []
  private uhrzeiger: { stunde: THREE.Object3D; minute: THREE.Object3D } | null = null
  private minuteZuletzt = -1
  private zeiger = new Map<number, { x: number; y: number }>()
  private gezogen = 0
  private readonly leinwand: HTMLCanvasElement
  private readonly ebene: HTMLElement
  private readonly melder: Melder
  private readonly wahl: Wahl

  constructor(leinwand: HTMLCanvasElement, ebene: HTMLElement, melder: Melder, wahl: Wahl) {
    this.leinwand = leinwand
    this.ebene = ebene
    this.melder = melder
    this.wahl = wahl
    this.renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: true, alpha: true, powerPreference: "low-power" })
    this.renderer.setPixelRatio(this.dichte)
    this.renderer.localClippingEnabled = true
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.sonne.castShadow = true
    this.sonne.shadow.mapSize.set(2048, 2048)
    this.sonne.shadow.radius = 4
    this.sonne.shadow.bias = -0.0006
    this.sonne.shadow.normalBias = 0.04
    this.szene.add(this.sonne, this.sonne.target, this.umgebung, this.buero, this.menschen)

    this.blob = new THREE.PlaneGeometry(0.95, 0.8).rotateX(-Math.PI / 2)
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.55, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.95, depthWrite: false }))
    this.ring.visible = false
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: "#fff6e4" }))
    this.ball.visible = false
    this.szene.add(this.ring, this.ball)
    if (wahl.katze) this.szene.add(this.katze.gruppe)

    this.lausche()
    this.licht()
  }

  /* ---------- Aufbau ---------- */

  /** Neuer Grundriss. Nur nötig, wenn sich Personen, Abteilungen oder das Format ändern. */
  richteEin(abteilungen: Abteilung[], koepfe: Kopf[]) {
    const erstesMal = !this.plan
    this.raeumeAus()
    this.koepfe = new Map(koepfe.map((k) => [k.id, k]))
    const rollend = new Set(koepfe.filter((k) => imRollstuhl(k.avatar)).map((k) => k.id))
    const plan = planeBuero(abteilungen, this.hochkant, rollend)
    this.plan = plan
    this.netz = new Wegenetz(plan)
    this.baueRaum(plan)
    this.kulisse = new Kulisse(plan, this.material, this.dinge)
    this.szene.add(this.kulisse.gruppe)
    this.alltag = new Alltag(plan, this.netz, this.kulisse, this.wahl)
    for (const k of koepfe) this.stelleAuf(k)
    this.alltag.beginne()
    this.kulisse.beruhige()
    this.richteLicht(plan)
    this.passeEin()
    if (erstesMal) {
      // Beim Öffnen fährt die Kamera sanft heran.
      this.zoom = this.zoomZiel * (this.ruhig ? 1 : 0.86)
      this.blick.copy(this.blickZiel)
    }
    this.renderer.shadowMap.needsUpdate = true
    this.zeichne(0)
    this.starte()
  }

  private stelleAuf(k: Kopf) {
    const teile = baueFigur(k.avatar, this.figurMaterial)
    this.menschen.add(teile.gruppe)
    const s = new THREE.Mesh(this.blob, this.schattenMaterial)
    this.menschen.add(s)
    this.schatten.set(k.id, s)
    this.alltag!.dazu(k.id, teile, imRollstuhl(k.avatar))
    const schild = document.createElement("div")
    schild.className = "schild"
    schild.textContent = k.name.length > 28 ? `${k.name.slice(0, 27).trimEnd()}…` : k.name
    const blase = document.createElement("div")
    blase.className = "blase"
    const zeichen = document.createElement("div")
    zeichen.className = "zeichenblase"
    this.ebene.append(schild, blase, zeichen)
    this.schilder.set(k.id, { schild, blase, zeichen })
  }

  setzeAvatar(id: string, avatar: Avatar) {
    const k = this.koepfe.get(id)
    const m = this.alltag?.leute.get(id)
    if (!k || !m) return
    k.avatar = avatar
    this.menschen.remove(m.teile.gruppe)
    m.teile.weg()
    this.gehalten.get(id)?.ding.removeFromParent()
    this.gehalten.delete(id)
    const teile = baueFigur(avatar, this.figurMaterial)
    this.menschen.add(teile.gruppe)
    this.alltag!.tausche(id, teile, imRollstuhl(avatar))
    this.alltag!.winke(id)
    this.starte()
  }

  private baueRaum(plan: Plan) {
    const g = new THREE.Group()
    this.buero = g
    const { moebel } = plan
    const netz = (geo: THREE.BufferGeometry | null, material: THREE.Material, wirft = false, reihe = 0) => {
      if (!geo) return
      const m = new THREE.Mesh(geo, material)
      m.castShadow = wirft
      m.receiveShadow = wirft
      m.renderOrder = reihe
      g.add(m)
    }
    netz(moebel.koerper, this.material, true)
    netz(moebel.flecken, this.schattenMaterial, false, 1)
    netz(moebel.himmel, this.himmel)
    netz(moebel.glas, this.glas, false, 5)

    const boden = new THREE.Mesh(new THREE.PlaneGeometry(plan.b, plan.t).rotateX(-Math.PI / 2).translate(plan.b / 2, 0, plan.t / 2), new THREE.MeshLambertMaterial({ map: dielen(plan.b, plan.t) }))
    boden.receiveShadow = true
    g.add(boden)

    const kasten = (b: number, h: number, t: number, x: number, y: number, z: number, f: Parameters<typeof farbe>[0], wirft = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), new THREE.MeshLambertMaterial({ color: farbe(f) }))
      m.position.set(x, y, z)
      m.receiveShadow = true
      m.castShadow = wirft
      g.add(m)
    }
    const d = 0.16
    kasten(plan.b + d, 0.42, plan.t + d, plan.b / 2 - d / 2, -0.215, plan.t / 2 - d / 2, "sockel")
    kasten(plan.b + d, WANDHOEHE, d, plan.b / 2 - d / 2, WANDHOEHE / 2, -d / 2, "wand")
    kasten(d, WANDHOEHE, plan.t, -d / 2, WANDHOEHE / 2, plan.t / 2, "wand")
    kasten(plan.b + d + 0.02, 0.07, d + 0.04, plan.b / 2 - d / 2, WANDHOEHE + 0.03, -d / 2, "wandkante")
    kasten(d + 0.04, 0.07, plan.t, -d / 2, WANDHOEHE + 0.03, plan.t / 2, "wandkante")
    kasten(plan.b, 0.12, 0.03, plan.b / 2, 0.06, 0.015, "leiste")
    kasten(0.03, 0.12, plan.t, 0.015, 0.06, plan.t / 2, "leiste")

    for (const b of plan.bereiche) {
      const m = schriftflaeche(b.name, { hoehe: 0.74, farbe: "rgba(255,255,255,.97)", breiteste: b.b - 0.5, punkt: true })
      m.rotation.x = -Math.PI / 2
      m.position.set(b.x + 0.28 + m.userData.breite / 2, 0.027, b.z + b.t - 0.42)
      m.renderOrder = 2
      g.add(m)
    }
    for (const s of plan.wandschilder) {
      const m = schriftflaeche(s.text, { hoehe: 0.46, farbe: "#2c2a26", breiteste: 2.4 })
      m.position.set(s.x, 2.24, 0.012)
      g.add(m)
    }

    const licht = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
    for (const l of plan.lampen) {
      const m = new THREE.Mesh(licht, this.lampenMaterial)
      m.scale.set(l.r, 1, l.r)
      m.position.set(l.x, 0.035, l.z)
      m.renderOrder = 3
      g.add(m)
    }

    // Die Wanduhr geht richtig.
    const uhr = new THREE.Group()
    const rund = (r: number, t: number, f: string, z: number) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, t, 36).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: f }))
      m.position.z = z
      uhr.add(m)
    }
    rund(0.31, 0.06, "#2c2d33", 0)
    rund(0.275, 0.062, "#f7f2e8", 0.004)
    const zeiger = (l: number, b: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b, l, 0.012).translate(0, l * 0.42, 0), new THREE.MeshLambertMaterial({ color: "#2c2d33" }))
      m.position.z = 0.042
      uhr.add(m)
      return m
    }
    this.uhrzeiger = { stunde: zeiger(0.15, 0.034), minute: zeiger(0.225, 0.022) }
    uhr.position.set(0.03, 2.05, plan.uhr)
    uhr.rotation.y = Math.PI / 2
    g.add(uhr)
    this.minuteZuletzt = -1
    this.szene.add(g)
  }

  private raeumeAus() {
    this.szene.remove(this.buero)
    this.kulisse?.weg()
    this.kulisse = null
    this.buero.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.geometry.dispose()
      const m = o.material as THREE.MeshLambertMaterial
      if (![this.material, this.glas, this.schattenMaterial, this.lampenMaterial, this.himmel].includes(m as never)) {
        m.map?.dispose()
        m.dispose()
      }
    })
    for (const m of this.alltag?.leute.values() ?? []) m.teile.weg()
    this.menschen.clear()
    this.ebene.replaceChildren()
    this.schilder.clear()
    this.schatten.clear()
    this.gehalten.clear()
    this.ball.visible = false
  }

  /* ---------- Licht ---------- */

  private richteLicht(plan: Plan) {
    const mitte = new THREE.Vector3(plan.b / 2, 0, plan.t / 2)
    this.sonne.target.position.copy(mitte)
    const weit = Math.hypot(plan.b, plan.t) / 2 + 2
    Object.assign(this.sonne.shadow.camera, { left: -weit, right: weit, top: weit, bottom: -weit, near: 1, far: weit * 4 + 20 })
    this.sonne.shadow.camera.updateProjectionMatrix()
    // Lampenlicht endet an der Bodenkante.
    this.lampenMaterial.clippingPlanes = [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), 0),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), plan.b),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), plan.t),
    ]
    this.licht()
  }

  private licht() {
    const jetzt = new Date()
    const l = lichtUm(this.wahl.tageslicht ? jetzt.getHours() + jetzt.getMinutes() / 60 : 12)
    this.sonne.color.set(l.sonne)
    this.sonne.intensity = l.staerke
    this.umgebung.color.set(l.oben)
    this.umgebung.groundColor.set(l.unten)
    this.umgebung.intensity = l.umgebung
    this.himmel.color.set(l.himmel)
    this.lampenMaterial.opacity = l.lampen
    this.kulisse?.setzeDunkel(l.lampen)
    if (this.plan) {
      const weit = Math.hypot(this.plan.b, this.plan.t) + 10
      const r = new THREE.Vector3(Math.cos(l.richtung) * 0.62, l.hoehe, Math.sin(l.richtung) * 0.62).normalize()
      this.sonne.position.copy(this.sonne.target.position).addScaledVector(r, weit)
      this.renderer.shadowMap.needsUpdate = true
    }
    if (this.uhrzeiger) {
      this.uhrzeiger.minute.rotation.z = -(jetzt.getMinutes() / 60) * Math.PI * 2
      this.uhrzeiger.stunde.rotation.z = -((jetzt.getHours() % 12) / 12 + jetzt.getMinutes() / 720) * Math.PI * 2
    }
  }

  /* ---------- Kamera ---------- */

  /** Gibt zurück, ob sich das Format geändert hat und ein neuer Grundriss nötig ist. */
  setzeGroesse(b: number, h: number): boolean {
    const neu = b / h < 0.86
    const wechsel = neu !== this.hochkant
    this.hochkant = neu
    const uebersicht = Math.abs(this.zoomZiel / this.grundzoom - 1) < 0.02 && !this.folgt
    this.breite = b
    this.hoehe = h
    this.renderer.setSize(b, h, false)
    if (this.plan && !wechsel) {
      const verhaeltnis = this.zoomZiel / this.grundzoom
      this.grundzoom = this.passend().zoom
      if (uebersicht) this.passeEin()
      else this.zoomZiel = this.grundzoom * verhaeltnis
      this.zoom = this.zoomZiel
      if (uebersicht) this.blick.copy(this.blickZiel)
      this.zeichne(0)
    }
    return wechsel
  }

  setzeRand(rand: Rand) {
    const uebersicht = this.istUebersicht()
    this.rand = rand
    if (!this.plan) return
    this.grundzoom = this.passend().zoom
    if (uebersicht && !this.gewaehlt) this.passeEin()
    this.starte()
  }

  private achsen() {
    const { azimut, hoehe } = this.hochkant ? SICHT.hoch : SICHT.quer
    const rechts = new THREE.Vector3(Math.cos(azimut), 0, -Math.sin(azimut))
    const zur = new THREE.Vector3(Math.sin(azimut) * Math.cos(hoehe), Math.sin(hoehe), Math.cos(azimut) * Math.cos(hoehe))
    const oben = zur.clone().cross(rechts)
    return { rechts, oben, zur, hoehe }
  }

  private passend() {
    const plan = this.plan!
    const { rechts, oben } = this.achsen()
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const x of [-0.2, plan.b])
      for (const z of [-0.2, plan.t])
        for (const y of [-0.45, x < 0 || z < 0 ? WANDHOEHE + 0.1 : 0]) {
          const p = new THREE.Vector3(x, y, z)
          x0 = Math.min(x0, p.dot(rechts))
          x1 = Math.max(x1, p.dot(rechts))
          y0 = Math.min(y0, p.dot(oben))
          y1 = Math.max(y1, p.dot(oben))
        }
    const b = this.breite - this.rand.rechts - (this.hochkant ? 16 : 40)
    const h = this.hoehe - this.rand.oben - this.rand.unten - 20
    const zoom = Math.min(Math.max(80, b) / (x1 - x0), Math.max(80, h) / (y1 - y0))
    return { zoom, mitte: rechts.clone().multiplyScalar((x0 + x1) / 2).addScaledVector(oben, (y0 + y1) / 2) }
  }

  private passeEin() {
    const { zoom, mitte } = this.passend()
    this.grundzoom = this.zoomZiel = zoom
    // Auf den Boden legen, damit Schieben und Folgen mit derselben Höhe rechnen.
    const { zur } = this.achsen()
    this.blickZiel.copy(mitte).addScaledVector(zur, -mitte.y / zur.y)
    this.folgt = false
    this.melder.zoom(1)
  }

  istUebersicht() {
    return !this.folgt && Math.abs(this.zoomZiel / this.grundzoom - 1) < 0.03
  }

  uebersicht() {
    this.passeEin()
    this.starte()
  }

  zoome(faktor: number, um?: { x: number; y: number }) {
    const alt = this.zoomZiel
    const grenze = Math.max(150, this.grundzoom * 3)
    this.zoomZiel = Math.min(grenze, Math.max(this.grundzoom * 0.9, alt * faktor))
    if (um && !this.folgt) {
      // Der Punkt unter dem Zeiger bleibt, wo er ist.
      const dx = um.x - (this.breite - this.rand.rechts) / 2
      const dy = um.y - (this.hoehe + this.rand.oben - this.rand.unten) / 2
      this.schiebe(dx * (1 / alt - 1 / this.zoomZiel), dy * (1 / alt - 1 / this.zoomZiel))
    }
    this.melder.zoom(this.zoomZiel / this.grundzoom)
    this.starte()
  }

  /** Verschiebt den Blick um Meter im Bild, nach rechts und nach unten. */
  private schiebe(rechtsWeit: number, untenWeit: number) {
    const { rechts, hoehe } = this.achsen()
    const { azimut } = this.hochkant ? SICHT.hoch : SICHT.quer
    this.blickZiel.addScaledVector(rechts, rechtsWeit)
    this.blickZiel.addScaledVector(new THREE.Vector3(Math.sin(azimut), 0, Math.cos(azimut)), untenWeit / Math.sin(hoehe))
    if (this.plan) {
      this.blickZiel.x = Math.min(this.plan.b, Math.max(0, this.blickZiel.x))
      this.blickZiel.z = Math.min(this.plan.t, Math.max(0, this.blickZiel.z))
    }
  }

  schwenke(dx: number, dy: number) {
    this.folgt = false
    this.schiebe(dx / this.zoomZiel, dy / this.zoomZiel)
    this.starte()
  }

  waehle(id: string | null) {
    if (this.gewaehlt === id) return
    this.gewaehlt = id
    if (id) {
      this.folgt = true
      this.zoomZiel = Math.max(this.zoomZiel, Math.min(this.hochkant ? 88 : 96, Math.max(62, this.grundzoom * 2.1)))
      this.alltag?.winke(id)
      this.melder.zoom(this.zoomZiel / this.grundzoom)
    } else this.passeEin()
    this.starte()
  }

  /** Fährt zu einer Abteilung, auf dem Handy der schnellste Weg durchs Büro. */
  zeigeBereich(name: string) {
    const b = this.plan?.bereiche.find((x) => x.name === name)
    if (!b) return
    this.folgt = false
    this.blickZiel.set(b.x + b.b / 2, 0, b.z + b.t / 2)
    const platz = Math.min((this.breite - this.rand.rechts) / (b.b + b.t * 0.6), (this.hoehe - this.rand.unten - this.rand.oben) / (b.t + 2.4))
    this.zoomZiel = Math.max(this.grundzoom, Math.min(90, platz * 0.95))
    this.melder.zoom(this.zoomZiel / this.grundzoom)
    this.starte()
  }

  zeigeAuf(id: string | null) {
    this.gezeigt = id
    this.starte()
  }

  setzeRuhig(an: boolean) {
    this.ruhig = an
    this.starte()
  }

  /* ---------- Bedienung ---------- */

  private lausche() {
    const c = this.leinwand
    const an = <K extends keyof HTMLElementEventMap>(art: K, tun: (e: HTMLElementEventMap[K]) => void, wahl?: AddEventListenerOptions) => {
      c.addEventListener(art, tun, wahl)
      this.aufraeumer.push(() => c.removeEventListener(art, tun, wahl))
    }
    const stelle = (e: MouseEvent) => {
      const r = c.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    an("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button) return
      if (this.zeiger.size === 0) this.gezogen = 0
      this.zeiger.set(e.pointerId, stelle(e))
      c.setPointerCapture(e.pointerId)
    })
    an("pointermove", (e) => {
      const p = stelle(e)
      const alt = this.zeiger.get(e.pointerId)
      if (!alt) {
        if (e.pointerType === "mouse") this.schwebe(p)
        return
      }
      const andere = [...this.zeiger].find(([id]) => id !== e.pointerId)?.[1]
      const [dx, dy] = [p.x - alt.x, p.y - alt.y]
      this.gezogen += Math.hypot(dx, dy)
      this.zeiger.set(e.pointerId, p)
      if (this.gezogen < 6) return
      if (andere) {
        const vorher = Math.hypot(alt.x - andere.x, alt.y - andere.y)
        const nachher = Math.hypot(p.x - andere.x, p.y - andere.y)
        if (vorher > 8) this.zoome(nachher / vorher, { x: (p.x + andere.x) / 2, y: (p.y + andere.y) / 2 })
        this.schwenke(-dx / 2, -dy / 2)
      } else this.schwenke(-dx, -dy)
      // Unter dem Finger soll das Bild sofort folgen.
      this.blick.copy(this.blickZiel)
      this.zoom = this.zoomZiel
      c.style.cursor = "grabbing"
    })
    const los = (e: PointerEvent) => {
      if (!this.zeiger.delete(e.pointerId)) return
      c.style.cursor = ""
      if (e.type === "pointerup" && this.gezogen < 6 && this.zeiger.size === 0) this.tippe(stelle(e), e.pointerType === "mouse" ? 26 : 40)
    }
    an("pointerup", los)
    an("pointercancel", los)
    an("pointerleave", () => this.melder.zeige(null))
    // Das Mausrad gehört der Notion-Seite. Zoomen geht mit zwei Fingern, mit Strg oder Cmd und mit den Knöpfen.
    an("wheel", (e) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      this.zoome(Math.exp(-Math.max(-40, Math.min(40, e.deltaY)) * 0.012), stelle(e))
    }, { passive: false })
    const wieder = () => {
      this.renderer.shadowMap.needsUpdate = true
      this.starte()
    }
    c.addEventListener("webglcontextrestored", wieder)
    this.aufraeumer.push(() => c.removeEventListener("webglcontextrestored", wieder))

    const seher = new IntersectionObserver(([e]) => {
      this.sichtbar = e!.isIntersecting
      if (this.sichtbar) this.starte()
    })
    seher.observe(c)
    const sicht = () => this.starte()
    document.addEventListener("visibilitychange", sicht)
    this.aufraeumer.push(() => seher.disconnect(), () => document.removeEventListener("visibilitychange", sicht))
  }

  private naechster(p: { x: number; y: number }, weite: number): string | null {
    let id: string | null = null
    for (const m of this.alltag?.leute.values() ?? []) {
      // Kopf und Bauch zählen, der nähere gewinnt.
      const oben = this.aufBild(m.x, m.teile.leib.position.y * GROESSE + 1.4, m.z)
      const unten = this.aufBild(m.x, m.teile.leib.position.y * GROESSE + 0.6, m.z)
      const grenze = Math.max(weite, this.zoom * 0.45)
      const d = Math.min(Math.hypot(oben.x - p.x, oben.y - p.y), Math.hypot(unten.x - p.x, unten.y - p.y) * 1.15)
      if (d < weite || (d < grenze && id === null)) {
        weite = Math.min(weite, d)
        id = m.id
      }
    }
    return id
  }

  private tippe(p: { x: number; y: number }, weite: number) {
    const mieze = this.alltag?.katze
    const k = mieze && this.aufBild(mieze.x, mieze.y + 0.25, mieze.z)
    if (k && Math.hypot(k.x - p.x, k.y - p.y) < Math.max(16, this.zoom * 0.28)) {
      this.alltag!.kraule()
      this.melder.katze()
      this.starte()
      return
    }
    const wer = this.naechster(p, weite)
    const was = wer ? null : this.ausloeser(p)
    if (was && !this.ruhig && this.alltag!.wuensche(was)) return
    this.melder.tippe(wer)
  }

  /** Dinge zum Antippen: Der Gong löst eine Feier aus, der Drucker streikt und so weiter. */
  private ausloeser(p: { x: number; y: number }): string | null {
    const fest = this.plan?.fest
    if (!fest || !this.wahl.geschichten) return null
    for (const [was, name, hoch] of AUSLOESER) {
      const f = fest[was]
      if (!f) continue
      const b = this.aufBild(f.x, f.y + hoch, f.z)
      if (Math.hypot(b.x - p.x, b.y - p.y) < Math.max(14, this.zoom * 0.4)) return name
    }
    return null
  }

  /** Feiern auf Knopfdruck, nur im eigenen Bild. */
  feiere() {
    const { alltag, plan } = this
    if (!alltag || !plan || this.ruhig) return
    // Dort, wo die Kamera gerade hinschaut.
    alltag.feiere(this.istUebersicht() ? { x: plan.b / 2, z: plan.t / 2 } : this.blickZiel)
  }

  /** Fährt dorthin, wo gerade etwas passiert. */
  zurGeschichte() {
    const s = this.alltag?.geschichte()
    if (!s) return
    this.folgt = false
    this.blickZiel.set(s.ort.x, 0, s.ort.z)
    this.zoomZiel = Math.max(this.zoomZiel, Math.min(this.hochkant ? 74 : 84, Math.max(56, this.grundzoom * 1.9)))
    this.melder.zoom(this.zoomZiel / this.grundzoom)
    this.starte()
  }

  private schwebe(p: { x: number; y: number }) {
    const id = this.naechster(p, 26)
    this.leinwand.style.cursor = id || this.ausloeser(p) ? "pointer" : ""
    if (id !== this.gezeigt) this.melder.zeige(id)
  }

  private readonly p = new THREE.Vector3()
  private aufBild(x: number, y: number, z: number) {
    this.p.set(x, y, z).project(this.kamera)
    return { x: ((this.p.x + 1) / 2) * this.breite, y: ((1 - this.p.y) / 2) * this.hoehe }
  }

  /** Wo die Katze gerade ist, für das Herzchen. */
  katzenplatz() {
    const k = this.alltag?.katze
    return k ? this.aufBild(k.x, k.y + 0.6, k.z) : { x: 0, y: 0 }
  }

  /* ---------- Bild für Bild ---------- */

  private starte() {
    if (this.laeuft || !this.plan) return
    this.zuletzt = performance.now()
    const bild = (jetzt: number) => {
      this.laeuft = 0
      const dt = Math.min(0.06, (jetzt - this.zuletzt) / 1000)
      this.messe(jetzt - this.zuletzt)
      this.zuletzt = jetzt
      const kameraRuht = this.zeichne(dt)
      if (!this.sichtbar || document.hidden) return
      if (this.ruhig && kameraRuht) return
      this.laeuft = requestAnimationFrame(bild)
    }
    this.laeuft = requestAnimationFrame(bild)
  }

  /** Auf langsamen Geräten lieber etwas weicher als ruckelnd: Die Auflösung sinkt schrittweise. */
  private messe(ms: number) {
    this.langsam = ms > 26 && ms < 400 ? this.langsam + 1 : Math.max(0, this.langsam - 0.5)
    if (this.langsam < 45 || this.dichte <= 1) return
    this.langsam = 0
    this.dichte = Math.max(1, this.dichte - 0.5)
    this.renderer.setPixelRatio(this.dichte)
    this.renderer.setSize(this.breite, this.hoehe, false)
  }

  private zeichne(dt: number): boolean {
    const { alltag, plan } = this
    if (!alltag || !plan) return true
    const minute = new Date().getMinutes()
    if (minute !== this.minuteZuletzt) {
      this.minuteZuletzt = minute
      this.licht()
    }
    if (!this.ruhig) {
      alltag.schritt(dt)
      const titel = alltag.geschichte()?.titel ?? null
      if (titel !== this.titel) this.melder.geschichte((this.titel = titel))
    }
    this.kulisse!.zeichne(this.ruhig ? 0 : dt, alltag, this.zoom, this.dichte)
    this.zeichneKatze()
    this.halteDinge()
    this.spieleBall()

    const ziel = this.gewaehlt ? alltag.leute.get(this.gewaehlt) : undefined
    if (ziel && this.folgt) this.blickZiel.set(ziel.x, 0, ziel.z)
    const weich = this.ruhig || !dt ? 1 : 1 - Math.exp(-dt * 6.5)
    const erstes = dt === 0 && !this.ruhig
    if (!erstes) {
      this.blick.lerp(this.blickZiel, weich)
      this.zoom += (this.zoomZiel - this.zoom) * weich
    }
    const kameraRuht = this.blick.distanceTo(this.blickZiel) < 0.002 && Math.abs(this.zoom - this.zoomZiel) < 0.01
    this.stelleKamera(ziel)

    const wer = ziel ?? (this.gezeigt ? alltag.leute.get(this.gezeigt) : undefined)
    this.ring.visible = !!wer
    if (wer) this.ring.position.set(wer.x, 0.04, wer.z)

    this.renderer.render(this.szene, this.kamera)
    this.beschrifte(alltag)
    return kameraRuht
  }

  private stelleKamera(ziel: Mensch | undefined) {
    const { zur, oben, rechts } = this.achsen()
    const mitte = this.blick.clone()
    if (ziel && this.folgt) mitte.y = 0.6
    // Platz für Leiste und Tafel: Die Bildmitte rückt in den freien Teil.
    mitte.addScaledVector(rechts, this.rand.rechts / 2 / this.zoom)
    mitte.addScaledVector(oben, -(this.rand.unten - this.rand.oben) / 2 / this.zoom)
    this.kamera.position.copy(mitte).addScaledVector(zur, 120)
    this.kamera.up.set(0, 1, 0)
    this.kamera.lookAt(mitte)
    const [b, h] = [this.breite / 2 / this.zoom, this.hoehe / 2 / this.zoom]
    Object.assign(this.kamera, { left: -b, right: b, top: h, bottom: -h })
    this.kamera.updateProjectionMatrix()
    this.kamera.updateMatrixWorld()
  }

  private halteDinge() {
    for (const m of this.alltag!.leute.values()) {
      const s = this.schatten.get(m.id)!
      s.position.set(m.x, 0.03, m.z)
      s.renderOrder = 2
      const alt = this.gehalten.get(m.id)
      if (alt?.art === m.haelt) continue
      alt?.ding.removeFromParent()
      this.gehalten.delete(m.id)
      if (!m.haelt) continue
      const ding = this.dinge.neu(m.haelt)
      const [x, y, z, ...dreh] = TRAGEN[m.haelt] ?? [0, 0, 0]
      ding.position.set(x, y, z)
      ding.rotation.set(dreh[0] ?? 0, dreh[1] ?? 0, dreh[2] ?? 0)
      ;(TRAGEN[m.haelt] ? m.teile.leib : m.hand).add(ding)
      this.gehalten.set(m.id, { art: m.haelt, ding })
    }
  }

  private spieleBall() {
    const spiel = this.alltag!.spiel
    this.ball.visible = !!spiel
    if (!spiel) return
    const [a, b] = spiel
    // Ein Hin und Her im Takt der Schläge, mit einem Aufsprung auf jeder Seite.
    const t = (((a.takt * 4.6 + a.art) / (Math.PI * 2)) % 1 + 1) % 1
    const hin = t < 0.5 ? t * 2 : 2 - t * 2
    const weg = 0.22 + hin * 0.56
    const teil = t < 0.5 ? t * 2 : t * 2 - 1
    const hoch = teil < 0.68 ? 0.72 + 0.34 * Math.sin((teil / 0.68) * Math.PI) : 0.72 + 0.2 * Math.sin(((teil - 0.68) / 0.32) * Math.PI)
    this.ball.position.set(a.x + (b.x - a.x) * weg + Math.sin(a.takt * 0.9) * 0.2, hoch + 0.04, a.z + (b.z - a.z) * weg)
  }

  private zeichneKatze() {
    const k = this.alltag!.katze
    if (!k) return
    const { gruppe, beine, schwanz, kopf, rumpf } = this.katze
    const laeuft = k.lage === "steht"
    const sitzt = k.lage === "sitzt"
    const liegt = k.lage === "liegt"
    gruppe.position.set(k.x, k.y - (sitzt ? 0.07 : liegt ? 0.11 : 0), k.z)
    gruppe.rotation.y = k.blick
    gruppe.scale.setScalar(1.15)
    beine.forEach((b, i) => (b.rotation.x = laeuft ? (k.weg.length ? Math.sin(k.takt * 11 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.55 : i < 2 ? -0.7 : 0.7) : (i < 2 ? -1.1 : 1.1) - (k.tippt && i < 2 ? Math.max(0, Math.sin(k.takt * 9 + i * Math.PI)) * 0.5 : 0)))
    schwanz.rotation.z = Math.sin(k.takt * (k.schnurrt ? 6 : 1.6)) * 0.4
    schwanz.rotation.x = liegt ? -1.5 : sitzt ? -0.9 : -0.1
    kopf.rotation.y = laeuft ? 0 : Math.sin(k.takt * 0.5) * (liegt ? 0.2 : 0.5)
    kopf.rotation.z = k.schnurrt ? Math.sin(k.takt * 3) * 0.2 : 0
    rumpf.scale.setScalar(1 + (k.schnurrt ? Math.sin(k.takt * 40) * 0.015 : Math.sin(k.takt * 2) * 0.012))
  }

  private beschrifte(alltag: Alltag) {
    const nah = this.zoom >= NAH && alltag.leute.size <= 14 ? true : this.zoom >= 52
    for (const m of alltag.leute.values()) {
      const e = this.schilder.get(m.id)
      if (!e) continue
      const wichtig = m.id === this.gewaehlt || m.id === this.gezeigt
      const zeigeName = (nah || wichtig) && !m.text
      const p = zeigeName || m.text ? this.aufBild(m.x, (m.teile.leib.position.y + 1.78) * GROESSE, m.z) : null
      const lage = p ? `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)` : ""
      if (e.schild.dataset.an !== String(zeigeName)) e.schild.dataset.an = String(zeigeName)
      if (zeigeName) {
        e.schild.style.transform = lage
        e.schild.toggleAttribute("data-wichtig", wichtig)
      }
      const an = String(!!m.text)
      if (e.blase.dataset.an !== an) {
        e.blase.dataset.an = an
        if (m.text) {
          const wer = document.createElement("b")
          wer.textContent = this.koepfe.get(m.id)?.name.split(" ")[0] ?? ""
          const inhalt = document.createElement("div")
          inhalt.className = "blase-inhalt"
          inhalt.append(wer, m.text)
          e.blase.replaceChildren(inhalt)
        }
      }
      if (e.zeichen.dataset.an !== String(!!m.zeichen)) {
        e.zeichen.dataset.an = String(!!m.zeichen)
        if (m.zeichen) e.zeichen.textContent = m.zeichen
      }
      if (m.zeichen) {
        const q = this.aufBild(m.x, (m.teile.leib.position.y + 1.72) * GROESSE, m.z)
        e.zeichen.style.transform = `translate(${(q.x + (m.text ? 0 : 14)).toFixed(1)}px, ${(q.y - (m.text ? 58 : 2)).toFixed(1)}px)`
      }
      // Die Blase bleibt ganz im Bild.
      if (m.text) {
        const halb = 112
        const x = Math.min(this.breite - this.rand.rechts - halb, Math.max(halb, p!.x))
        e.blase.style.transform = `translate(${x.toFixed(1)}px, ${p!.y.toFixed(1)}px)`
        e.blase.style.setProperty("--spitze", `${(p!.x - x).toFixed(0)}px`)
      }
    }
  }

  weg() {
    cancelAnimationFrame(this.laeuft)
    this.plan = null
    for (const tun of this.aufraeumer) tun()
    this.raeumeAus()
    this.dinge.weg()
    this.fleck.dispose()
    this.renderer.dispose()
  }
}

/* ---------- Gemalte Flächen ---------- */

function dielen(b: number, t: number): THREE.Texture {
  const c = document.createElement("canvas")
  c.width = 512
  c.height = 512
  const x = c.getContext("2d")!
  const z = zufallAus("dielen")
  const toene = [farbe("boden"), farbe("bodenhell"), farbe("bodendunkel")]
  const reihe = 512 / 12
  for (let i = 0; i < 12; i++) {
    let y = -z() * 200
    while (y < 512) {
      const l = 150 + z() * 170
      const f = toene[Math.floor(z() * 3)]!.clone().lerp(toene[0]!, 0.35)
      x.fillStyle = `#${f.getHexString()}`
      x.fillRect(i * reihe, y, reihe + 1, l)
      x.strokeStyle = "rgba(60,30,18,.32)"
      x.lineWidth = 1.4
      x.strokeRect(i * reihe, y, reihe, l)
      x.strokeStyle = "rgba(70,36,20,.09)"
      x.lineWidth = 1
      for (let k = 0; k < 4; k++) {
        const lx = i * reihe + 5 + z() * (reihe - 10)
        x.beginPath()
        x.moveTo(lx, y + 3)
        x.bezierCurveTo(lx + 4, y + l * 0.3, lx - 4, y + l * 0.7, lx + 1, y + l - 3)
        x.stroke()
      }
      y += l
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(b / 2.6, t / 2.6)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function schriftflaeche(text: string, w: { hoehe: number; farbe: string; breiteste: number; punkt?: boolean }): THREE.Mesh {
  const c = document.createElement("canvas")
  const x = c.getContext("2d")!
  const schrift = "700 66px ui-sans-serif, system-ui, 'Segoe UI', sans-serif"
  x.font = schrift
  x.letterSpacing = "5px"
  const gross = text.toLocaleUpperCase("de")
  const vorn = w.punkt ? 62 : 8
  c.width = Math.ceil(x.measureText(gross).width) + vorn + 12
  c.height = 96
  x.font = schrift
  x.letterSpacing = "5px"
  x.fillStyle = w.farbe
  x.textBaseline = "middle"
  if (w.punkt) {
    x.beginPath()
    x.arc(24, 47, 15, 0, 7)
    x.fill()
  }
  x.fillText(gross, vorn, 51)
  const breite = Math.min(w.breiteste, (c.width / c.height) * w.hoehe)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  // Lange Namen werden kleiner, nicht gestaucht.
  const m = new THREE.Mesh(new THREE.PlaneGeometry(breite, (breite * c.height) / c.width), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }))
  m.userData.breite = breite
  return m
}
