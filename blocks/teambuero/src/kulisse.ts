import * as THREE from "three"
import type { Alltag, Ding } from "./alltag"
import { Bau } from "./bau"
import type { Plan } from "./grundriss"
import { gongscheibe, laptop, LAPTOP } from "./moebel"
import type { requisiten } from "./requisiten"

/** Alles, was sich neben den Figuren bewegt: Bildschirme, Laptops, abgestellte Dinge, Gong, Dampf und Konfetti. */

export type Bild = "aus" | "code" | "text" | "zahlen" | "gespraech" | "update" | "entwurf" | "salat" | "geschafft" | "spiel" | "weg"
const BILDER: readonly Bild[] = ["aus", "code", "text", "zahlen", "gespraech", "update", "entwurf", "salat", "geschafft", "spiel", "weg"]

export type Funke = "konfetti" | "dampf" | "herz" | "note" | "stern" | "tropfen" | "papier" | "staub"
const FUNKEN: Record<Funke, { form: number; groesse: number; leben: number; schwer: number; bremse: number; tempo: number; hoch: number; weit: number; farben: string[] }> = {
  konfetti: { form: 0, groesse: 0.1, leben: 4.2, schwer: 2.6, bremse: 1.7, tempo: 2.4, hoch: 4.6, weit: 0.15, farben: ["#e2574c", "#f2b632", "#3f9e8c", "#4a7fc1", "#d978a8", "#fdf6e8"] },
  dampf: { form: 1, groesse: 0.13, leben: 1.9, schwer: -0.12, bremse: 0.6, tempo: 0.05, hoch: 0.16, weit: 0.02, farben: ["#ffffff"] },
  herz: { form: 2, groesse: 0.17, leben: 1.7, schwer: -0.25, bremse: 1, tempo: 0.25, hoch: 0.35, weit: 0.1, farben: ["#e2574c", "#ef7f8d"] },
  note: { form: 3, groesse: 0.19, leben: 2.2, schwer: -0.15, bremse: 0.8, tempo: 0.3, hoch: 0.4, weit: 0.12, farben: ["#33343d", "#c2502f", "#2f7a6c"] },
  stern: { form: 4, groesse: 0.13, leben: 0.9, schwer: 0.2, bremse: 1.5, tempo: 0.9, hoch: 0.8, weit: 0.08, farben: ["#ffd45e", "#fff1c4"] },
  tropfen: { form: 1, groesse: 0.035, leben: 0.7, schwer: 5, bremse: 0, tempo: 0.12, hoch: 0.1, weit: 0.02, farben: ["#5f9fc9"] },
  papier: { form: 0, groesse: 0.2, leben: 2.6, schwer: 2.4, bremse: 2, tempo: 1.1, hoch: 3.4, weit: 0.12, farben: ["#fffdf6", "#f3ecdd"] },
  staub: { form: 1, groesse: 0.1, leben: 0.8, schwer: -0.05, bremse: 2, tempo: 0.35, hoch: 0.12, weit: 0.08, farben: ["#d9c4ad"] },
}
const HOECHSTENS = 700

const ZUSTAND = /* glsl */ `
  attribute float nummer;
  uniform sampler2D zustand;
  uniform float anzahl;
  varying vec4 vZustand;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vZustand = texture2D(zustand, vec2((nummer + 0.5) / anzahl, 0.5));
    gl_Position = vZustand.x > 9.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const HASH = /* glsl */ `
  float h1(float n) { return fract(sin(n * 91.345 + 1.7) * 47453.5453); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
`

const BILDSCHIRM = /* glsl */ `
  uniform float zeit;
  varying vec4 vZustand;
  varying vec2 vUv;
  ${HASH}
  float feld(vec2 p, vec2 m, vec2 h) { vec2 d = abs(p - m) - h; return 1.0 - smoothstep(0.0, 0.012, max(d.x, d.y)); }
  float kreis(vec2 p, vec2 m, float r) { return 1.0 - smoothstep(r - 0.012, r + 0.006, length((p - m) * vec2(1.6, 1.0))); }
  vec3 code(vec2 u, float s, float tempo, float wild) {
    vec3 c = vec3(0.022, 0.035, 0.065);
    float z = floor(zeit * tempo + s * 40.0);
    float reihe = floor((1.0 - u.y) * 11.0);
    float y = fract((1.0 - u.y) * 11.0);
    float n = reihe + z + wild * floor(zeit * 9.0);
    float x0 = 0.06 + floor(h1(n) * 4.0) * 0.07;
    float ende = x0 + 0.2 + h1(n + 7.0) * 0.5;
    // Die unterste Zeile wird gerade getippt.
    if (reihe > 9.5) ende = mix(x0, ende, fract(zeit * tempo + s * 40.0));
    float wort = floor((u.x - x0) * 9.0);
    float an = step(x0, u.x) * step(u.x, ende) * step(0.28, y) * step(y, 0.72) * step(0.12, fract((u.x - x0) * 9.0));
    float f = h2(vec2(wort, n));
    vec3 t = f < 0.3 ? vec3(0.95, 0.45, 0.22) : f < 0.55 ? vec3(0.25, 0.62, 0.95) : f < 0.75 ? vec3(0.35, 0.8, 0.45) : vec3(0.72, 0.76, 0.85);
    return mix(c, t, an);
  }
  void main() {
    float m = vZustand.x + 0.5;
    float s = vZustand.y;
    vec2 u = vUv;
    vec3 c = vec3(0.012, 0.016, 0.026);
    if (m < 1.0) {
      vec2 p = vec2(abs(fract(zeit * 0.043 + s) * 2.0 - 1.0), abs(fract(zeit * 0.061 + s * 3.0) * 2.0 - 1.0)) * vec2(0.8, 0.7) + vec2(0.1, 0.15);
      c += vec3(0.16, 0.22, 0.34) * kreis(u, p, 0.09);
    } else if (m < 2.0) c = code(u, s, 0.9, 0.0);
    else if (m < 3.0) {
      c = vec3(0.8, 0.79, 0.76);
      c = mix(c, vec3(0.93), feld(u, vec2(0.5, 0.46), vec2(0.36, 0.5)));
      float lauf = zeit * 0.35 + s * 30.0;
      float reihe = floor((0.9 - u.y) * 11.0);
      float y = fract((0.9 - u.y) * 11.0);
      float n = reihe + floor(lauf);
      float ende = 0.2 + (0.35 + 0.25 * h1(n)) * (reihe > 8.5 ? fract(lauf) : 1.0);
      float an = step(0.2, u.x) * step(u.x, ende) * step(0.35, y) * step(y, 0.66) * step(0.0, reihe) * step(reihe, 9.5);
      c = mix(c, h1(n + 3.0) < 0.16 ? vec3(0.75, 0.27, 0.13) : vec3(0.22, 0.23, 0.27), an);
      c = mix(c, vec3(0.12), step(9.2, reihe) * step(ende, u.x) * step(u.x, ende + 0.012) * step(0.2, y) * step(0.5, fract(zeit * 1.3)));
    } else if (m < 4.0) {
      c = vec3(0.028, 0.045, 0.085);
      float k = floor(u.x * 8.0);
      float hoehe = 0.16 + 0.4 * h1(k + floor(s * 50.0)) + 0.11 * sin(zeit * 0.9 + k * 1.7 + s * 9.0);
      float balken = step(0.18, fract(u.x * 8.0)) * step(0.1, u.y) * step(u.y, 0.1 + hoehe) * step(0.5, k) * step(k, 6.5);
      c = mix(c, mod(k, 3.0) < 0.5 ? vec3(0.9, 0.36, 0.17) : vec3(0.27, 0.58, 0.86), balken);
      float linie = 0.62 + 0.17 * u.x + 0.06 * sin(u.x * 13.0 + zeit * 0.8 + s * 6.0);
      c = mix(c, vec3(1.0, 0.8, 0.35), 1.0 - smoothstep(0.0, 0.026, abs(u.y - linie)));
    } else if (m < 5.0) {
      vec2 g = floor(u * 2.0);
      vec2 p = fract(u * 2.0);
      float n = g.x + g.y * 2.0 + floor(s * 20.0);
      vec3 grund = 0.12 + 0.3 * vec3(h1(n), h1(n + 1.3), h1(n + 2.1));
      vec3 haut = mix(vec3(0.3, 0.15, 0.08), vec3(0.85, 0.57, 0.42), h1(n + 5.0));
      float wippt = 0.02 * sin(zeit * (2.0 + h1(n) * 3.0) + n);
      c = mix(grund, 0.2 + 0.6 * vec3(h1(n + 8.0), h1(n + 9.0), h1(n + 10.0)), kreis(p, vec2(0.5, 0.02), 0.36));
      c = mix(c, haut * 0.35, kreis(p, vec2(0.5, 0.58 + wippt), 0.24));
      c = mix(c, haut, kreis(p, vec2(0.5, 0.52 + wippt), 0.2));
      float redet = step(abs(floor(mod(zeit * 0.4 + s * 9.0, 4.0)) - (g.x + g.y * 2.0)), 0.1);
      float rand = step(0.045, min(min(p.x, 1.0 - p.x) * 1.6, min(p.y, 1.0 - p.y)));
      c = mix(mix(vec3(0.02), vec3(0.4, 0.95, 0.5), redet), c, rand);
    } else if (m < 6.0) {
      c = vec3(0.02, 0.16, 0.5);
      float t = min(0.99, 1.0 - exp(-(zeit - vZustand.w) * 0.16));
      c = mix(c, vec3(0.1, 0.28, 0.66), feld(u, vec2(0.5, 0.36), vec2(0.34, 0.05)));
      c = mix(c, vec3(0.95), feld(u, vec2(0.16 + 0.34 * t, 0.36), vec2(0.34 * t, 0.05)));
      vec2 d = (u - vec2(0.5, 0.66)) * vec2(1.6, 1.0);
      float r = length(d);
      float w = fract(atan(d.y, d.x) / 6.2832 + zeit * 0.7);
      c = mix(c, vec3(0.95), w * step(0.1, r) * step(r, 0.14));
    } else if (m < 7.0) {
      c = vec3(0.86, 0.83, 0.79);
      c = mix(c, vec3(0.1, 0.11, 0.14), step(u.x, 0.1) + step(0.9, u.y));
      float a = zeit * 0.5 + s * 20.0;
      c = mix(c, vec3(0.85, 0.3, 0.14), kreis(u, vec2(0.42 + 0.08 * sin(a), 0.5 + 0.09 * cos(a * 0.7)), 0.2));
      c = mix(c, vec3(0.13, 0.4, 0.36), feld(u, vec2(0.68 + 0.05 * cos(a * 0.8), 0.42), vec2(0.13, 0.17 + 0.04 * sin(a))));
      c = mix(c, vec3(0.9, 0.62, 0.16), kreis(u, vec2(0.58, 0.72 - 0.06 * sin(a * 1.2)), 0.1));
      vec2 maus = vec2(0.5 + 0.3 * sin(a * 1.4), 0.48 + 0.25 * sin(a * 1.9));
      c = mix(c, vec3(0.02), kreis(u, maus, 0.035));
    } else if (m < 8.0) c = mix(code(u, s, 5.0, 1.0), vec3(0.9, 0.2, 0.5), 0.35 * step(0.8, h2(floor(u * vec2(14.0, 9.0)) + floor(zeit * 11.0))));
    else if (m < 9.0) {
      c = mix(vec3(0.05, 0.38, 0.24), vec3(0.09, 0.6, 0.36), 0.5 + 0.5 * sin(zeit * 5.0));
      vec2 p = (u - vec2(0.5)) * vec2(1.6, 1.0);
      float haken = min(abs(dot(p - vec2(-0.1, -0.06), vec2(0.707, 0.707))) + step(0.0, p.x + 0.05) + step(p.x, -0.24), abs(dot(p - vec2(-0.05, -0.12), vec2(-0.707, 0.707))) + step(p.x, -0.06) + step(0.24, p.x));
      c = mix(vec3(1.0), c, smoothstep(0.035, 0.05, haken));
      vec2 q = floor(u * vec2(16.0, 10.0) + vec2(0.0, floor(zeit * 7.0)));
      c = mix(c, vec3(1.0, 0.75, 0.2), step(0.93, h2(q)));
    } else {
      c = vec3(0.02, 0.015, 0.06);
      vec2 q = u * vec2(10.0, 8.0) - vec2(sin(zeit * 1.4) * 0.9, 0.0);
      vec2 g = floor(q);
      float lebt = step(4.5, g.y) * step(g.y, 6.5) * step(1.5, g.x) * step(g.x, 7.5) * step(0.25, h2(g + floor(zeit * 0.25)));
      c = mix(c, vec3(0.4, 0.95, 0.5), lebt * feld(fract(q), vec2(0.5), vec2(0.3, 0.26)));
      float held = 0.5 + 0.35 * sin(zeit * 1.9);
      c = mix(c, vec3(0.95, 0.45, 0.2), feld(u, vec2(held, 0.12), vec2(0.06, 0.035)));
      float t = fract(zeit * 1.7);
      c = mix(c, vec3(1.0, 0.95, 0.5), feld(u, vec2(0.5 + 0.35 * sin((zeit - t / 1.7) * 1.9), 0.16 + t * 0.6), vec2(0.008, 0.04)));
    }
    // Beim Umschalten flackert das Bild kurz, danach nur noch kaum merklich.
    float seit = zeit - vZustand.w;
    float an = seit < 0.55 ? step(0.35, fract(seit * 7.3 + s)) * (0.4 + seit) : 1.0;
    c *= an * (0.97 + 0.03 * sin(zeit * 37.0 + s * 60.0));
    c *= 0.9 + 0.1 * smoothstep(0.0, 0.08, min(min(u.x, 1.0 - u.x), min(u.y, 1.0 - u.y)));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`

const LICHTSCHEIN = /* glsl */ `
  uniform float zeit;
  uniform float staerke;
  varying vec4 vZustand;
  varying vec2 vUv;
  ${HASH}
  void main() {
    float m = vZustand.x + 0.5;
    float s = vZustand.y;
    vec3 c = m < 1.0 ? vec3(0.0) : m < 2.0 ? vec3(0.25, 0.45, 0.9) : m < 3.0 ? vec3(0.8, 0.8, 0.75) : m < 4.0 ? vec3(0.4, 0.55, 0.9) : m < 5.0 ? vec3(0.65, 0.6, 0.6) : m < 6.0 ? vec3(0.15, 0.4, 1.0) : m < 7.0 ? vec3(0.9, 0.7, 0.5) : m < 8.0 ? vec3(0.9, 0.3, 0.7) : m < 9.0 ? vec3(0.3, 1.0, 0.6) : vec3(0.5, 0.7, 0.5);
    float unruhe = m < 5.0 && m > 4.0 ? 0.25 : m > 7.0 ? 0.35 : 0.1;
    float takt = floor(zeit * 6.0 + s * 10.0);
    float f = 1.0 - unruhe * mix(h1(takt), h1(takt + 1.0), fract(zeit * 6.0 + s * 10.0));
    float r = length((vUv - vec2(0.5, 0.5)) * 2.0);
    gl_FragColor = vec4(c * f * staerke * (1.0 - smoothstep(0.0, 1.0, r)), 1.0);
    #include <colorspace_fragment>
  }
`

const FUNKENFORM = /* glsl */ `
  varying vec3 vFarbe;
  varying vec4 vLage;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    p.y = -p.y;
    float a = 0.0;
    float form = vLage.w;
    if (form < 0.5) {
      float c = cos(vLage.z), s = sin(vLage.z);
      vec2 q = mat2(c, -s, s, c) * p;
      a = step(abs(q.x), 0.62) * step(abs(q.y), 0.42 * abs(cos(vLage.z * 1.7)) + 0.05);
    } else if (form < 1.5) a = pow(max(0.0, 1.0 - length(p)), 1.6);
    else if (form < 2.5) {
      vec2 q = p * vec2(1.15, 1.1) + vec2(0.0, 0.15);
      q.x = abs(q.x);
      a = 1.0 - smoothstep(0.0, 0.06, length(q - vec2(0.36, 0.3 - 0.0)) - 0.42);
      a = max(a, step(q.x * 0.95 - 0.74, q.y) * step(q.y, 0.3) * step(-0.8, q.y - q.x * 0.98 - 0.0) * step(q.x, 0.74));
    } else if (form < 3.5) {
      a = 1.0 - smoothstep(0.0, 0.08, length((p - vec2(-0.25, -0.5)) * vec2(0.85, 1.15)) - 0.28);
      a = max(a, step(abs(p.x - 0.03), 0.07) * step(-0.5, p.y) * step(p.y, 0.8));
      a = max(a, step(0.0, p.x) * step(p.x, 0.5) * step(abs(p.y - 0.7 + p.x * 0.5), 0.13));
    } else a = max(0.0, 1.0 - (abs(p.x) + abs(p.y)) * 1.0 - abs(p.x * p.y) * 6.0);
    a *= vLage.y;
    if (a < 0.02) discard;
    gl_FragColor = vec4(vFarbe, a);
    #include <colorspace_fragment>
  }
`

export class Kulisse {
  readonly gruppe = new THREE.Group()
  private readonly werte: Float32Array
  private readonly zustand: THREE.DataTexture
  private readonly zeit = { value: 0 }
  private readonly staerke = { value: 0.12 }
  private readonly mass = { value: 10 }
  /** Aus der Ferne bleibt Konfetti so groß, dass man es noch sieht. */
  private readonly mindestens = { value: 4 }
  private readonly laptops: THREE.InstancedMesh | null = null
  private readonly laptopVon = new Map<number, { nr: number; lage: THREE.Matrix4 }>()
  private readonly gong: THREE.Mesh | null = null
  private schwung = 0
  private readonly stehend = new Map<Ding, { art: Ding["art"]; netz: THREE.Object3D }>()
  private readonly funken: { an: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; alter: number; leben: number; dreh: number; art: (typeof FUNKEN)[Funke] }[] = []
  private naechster = 0
  private readonly punkte: THREE.Points
  private readonly weg_: { dispose(): void }[] = []
  private readonly dinge: ReturnType<typeof requisiten>

  constructor(plan: Plan, material: THREE.Material, dinge: ReturnType<typeof requisiten>) {
    this.dinge = dinge
    const n = Math.max(1, plan.schirme)
    this.werte = new Float32Array(n * 4)
    for (let i = 0; i < n; i++) this.werte.set([0, (i * 0.6180339) % 1, 1, -9], i * 4)
    this.zustand = new THREE.DataTexture(this.werte, n, 1, THREE.RGBAFormat, THREE.FloatType)
    this.zustand.needsUpdate = true
    const uniforms = { zustand: { value: this.zustand }, anzahl: { value: n }, zeit: this.zeit, staerke: this.staerke }
    const schirme = new THREE.ShaderMaterial({ uniforms, vertexShader: ZUSTAND, fragmentShader: BILDSCHIRM })
    const scheine = new THREE.ShaderMaterial({ uniforms, vertexShader: ZUSTAND, fragmentShader: LICHTSCHEIN, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    this.weg_.push(this.zustand, schirme, scheine)
    for (const g of [plan.moebel.schirme, plan.moebel.scheine]) if (g) this.weg_.push(g)
    if (plan.moebel.schirme) this.gruppe.add(new THREE.Mesh(plan.moebel.schirme, schirme))
    if (plan.moebel.scheine) {
      const m = new THREE.Mesh(plan.moebel.scheine, scheine)
      m.renderOrder = 4
      this.gruppe.add(m)
    }

    const form = (tun: (b: Bau) => void) => {
      const b = new Bau()
      tun(b)
      const g = b.fertig().koerper!
      this.weg_.push(g)
      return g
    }
    const mitLaptop = [...plan.tische.values()].filter((t) => t.laptop)
    if (mitLaptop.length) {
      this.laptops = new THREE.InstancedMesh(form(laptop), material, mitLaptop.length)
      this.laptops.frustumCulled = false
      mitLaptop.forEach((t, nr) => {
        const lage = new THREE.Matrix4().makeRotationY(t.blick).setPosition(t.mitte.x, LAPTOP.y, t.mitte.z).multiply(new THREE.Matrix4().makeTranslation(0, 0, LAPTOP.z))
        this.laptopVon.set(t.schirm, { nr, lage })
        this.laptops!.setMatrixAt(nr, lage)
      })
      this.gruppe.add(this.laptops)
    }
    const g = plan.fest.gong
    if (g) {
      this.gong = new THREE.Mesh(form(gongscheibe), material)
      this.gong.position.set(g.x, g.y, g.z)
      this.gong.rotation.order = "YXZ"
      this.gong.rotation.y = g.blick
      this.gruppe.add(this.gong)
    }

    for (let i = 0; i < HOECHSTENS; i++) this.funken.push({ an: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, alter: 0, leben: 1, dreh: 0, art: FUNKEN.stern })
    const geo = new THREE.BufferGeometry()
    for (const [name, k] of [["position", 3], ["farbe", 3], ["lage", 4]] as const) geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(HOECHSTENS * k), k).setUsage(THREE.DynamicDrawUsage))
    const mat = new THREE.ShaderMaterial({
      uniforms: { mass: this.mass, mindestens: this.mindestens },
      vertexShader: /* glsl */ `
        attribute vec3 farbe;
        attribute vec4 lage;
        uniform float mass;
        uniform float mindestens;
        varying vec3 vFarbe;
        varying vec4 vLage;
        void main() {
          vFarbe = farbe;
          vLage = lage;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = max(mindestens * step(0.01, lage.x), lage.x * mass * 1.5);
        }`,
      fragmentShader: FUNKENFORM,
      transparent: true,
      depthWrite: false,
    })
    this.punkte = new THREE.Points(geo, mat)
    this.punkte.frustumCulled = false
    this.punkte.renderOrder = 6
    this.punkte.visible = false
    this.gruppe.add(this.punkte)
    this.weg_.push(geo, mat)
  }

  /** Abends leuchten die Bildschirme stärker auf den Tisch. */
  setzeDunkel(lampen: number) {
    this.staerke.value = 0.13 + lampen * 0.7
  }

  schalte(nummer: number, bild: Bild) {
    const i = nummer * 4
    const wert = BILDER.indexOf(bild)
    if (nummer < 0 || this.werte[i] === wert) return
    this.werte[i] = wert
    this.werte[i + 3] = this.zeit.value
    this.zustand.needsUpdate = true
    const l = this.laptopVon.get(nummer)
    if (l && this.laptops) {
      this.laptops.setMatrixAt(l.nr, bild === "weg" ? NICHTS : l.lage)
      this.laptops.instanceMatrix.needsUpdate = true
    }
  }

  /** Nach dem unsichtbaren Vorlauf: Die Bildschirme sind längst an und flackern nicht mehr. */
  beruhige() {
    this.zeit.value += 6
  }

  schlageGong() {
    this.schwung = 1
  }

  spruehe(art: Funke, x: number, y: number, z: number, anzahl: number) {
    const a = FUNKEN[art]
    const w = () => Math.random() * 2 - 1
    const farben = this.punkte.geometry.attributes.farbe as THREE.BufferAttribute
    for (let i = 0; i < anzahl; i++) {
      const nr = this.naechster
      this.naechster = (nr + 1) % HOECHSTENS
      const f = this.funken[nr]!
      Object.assign(f, {
        an: true, art: a, alter: 0, leben: a.leben * (0.75 + Math.random() * 0.5), dreh: Math.random() * 6,
        x: x + w() * a.weit, y: y + w() * a.weit * 0.5, z: z + w() * a.weit,
        vx: w() * a.tempo, vz: w() * a.tempo, vy: a.hoch * (0.55 + Math.random() * 0.6),
      })
      FARBE.set(a.farben[Math.floor(Math.random() * a.farben.length)]!)
      farben.setXYZ(nr, FARBE.r, FARBE.g, FARBE.b)
    }
    farben.needsUpdate = true
  }

  /** `zoom`: Bildpunkte je Meter, damit Funken beim Zoomen mitwachsen. `dichte`: Bildpunkte je CSS-Pixel. */
  zeichne(dt: number, alltag: Alltag, zoom: number, dichte: number) {
    this.zeit.value += dt
    this.mass.value = zoom * dichte
    this.mindestens.value = 5.5 * dichte
    if (this.gong) {
      this.schwung *= Math.exp(-dt * 0.9)
      this.gong.rotation.x = Math.sin(this.zeit.value * 7) * this.schwung * 0.3
    }

    for (const [d, s] of this.stehend) {
      if (alltag.dinge.has(d) && s.art === d.art) continue
      this.gruppe.remove(s.netz)
      this.stehend.delete(d)
    }
    for (const d of alltag.dinge) {
      let s = this.stehend.get(d)
      if (!s) {
        s = { art: d.art, netz: this.dinge.neu(d.art) }
        this.stehend.set(d, s)
        this.gruppe.add(s.netz)
      }
      s.netz.position.set(d.x, d.y, d.z)
      s.netz.rotation.set(d.neigung ?? 0, d.blick, 0, "YXZ")
    }

    const orte = this.punkte.geometry.attributes.position as THREE.BufferAttribute
    const lagen = this.punkte.geometry.attributes.lage as THREE.BufferAttribute
    let einer = false
    this.funken.forEach((f, i) => {
      if (!f.an) return
      einer = true
      f.alter += dt
      if (f.alter > f.leben) f.an = false
      const brems = Math.exp(-f.art.bremse * dt)
      f.vx *= brems
      f.vz *= brems
      f.vy = f.vy * brems - f.art.schwer * dt
      f.x += f.vx * dt
      f.y += f.vy * dt
      f.z += f.vz * dt
      if (f.y < 0.03) {
        f.y = 0.03
        f.vx = f.vz = f.vy = 0
      } else f.dreh += dt * (2 + (i % 5))
      const t = f.alter / f.leben
      const waechst = f.art.form === 1 ? 0.6 + t * 1.3 : Math.min(1, t * 10)
      const deckt = !f.an ? 0 : f.art.form === 1 ? Math.sin(Math.PI * Math.min(1, t)) * 0.55 : Math.min(1, (1 - t) * 4)
      orte.setXYZ(i, f.x, f.y, f.z)
      lagen.setXYZW(i, f.art.groesse * waechst, deckt, f.dreh, f.art.form)
    })
    this.punkte.visible = einer
    if (einer) orte.needsUpdate = lagen.needsUpdate = true
  }

  weg() {
    this.gruppe.removeFromParent()
    this.laptops?.dispose()
    for (const d of this.weg_) d.dispose()
  }
}

const NICHTS = new THREE.Matrix4().makeScale(0, 0, 0)
const FARBE = new THREE.Color()
