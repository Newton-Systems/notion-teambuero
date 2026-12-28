import * as THREE from "three"
import type { Requisit } from "./alltag"
import { Bau } from "./bau"

/** Was die Figuren in der Hand halten. Ursprung ist die rechte Hand, die Form wird von allen geteilt. */
const BAUPLAN: Record<Requisit, (b: Bau) => void> = {
  tasse: (b) => {
    b.zylinder([0, -0.02, 0.04], 0.038, 0.09, "akzent", { oben: 0.045, seiten: 12 })
    b.zylinder([0, 0.062, 0.04], 0.039, 0.006, "holzdunkel", { seiten: 12 })
  },
  kanne: (b) => {
    b.zylinder([0, -0.17, 0.05], 0.085, 0.15, "tischtennis", { oben: 0.07, seiten: 14 })
    b.zylinder([0, -0.12, 0.14], 0.013, 0.2, "tischtennis", { rot: [0.95, 0, 0], seiten: 7 })
    b.form(new THREE.TorusGeometry(0.06, 0.012, 6, 14, Math.PI), [0, -0.02, 0.05], "tischtennis", { rot: [0, Math.PI / 2, 0] })
  },
  kiste: (b) => {
    b.kasten([-0.2, -0.09, 0.08], [0.42, 0.26, 0.3], "holz", { r: 0.012 })
    b.kasten([-0.2, 0.16, 0.08], [0.07, 0.014, 0.302], "papier", { r: 0 })
  },
  buch: (b) => {
    for (const s of [-1, 1]) b.kasten([-0.1 + s * 0.075, -0.01, 0.06], [0.15, 0.022, 0.2], "buch3", { r: 0.004, rot: [0.5, 0, s * 0.22] })
    for (const s of [-1, 1]) b.kasten([-0.1 + s * 0.07, 0.012, 0.055], [0.13, 0.012, 0.18], "#fffaf0", { r: 0, rot: [0.5, 0, s * 0.22] })
  },
  besen: (b) => {
    b.zylinder([-0.05, -0.52, 0.16], 0.015, 1.05, "holz", { rot: [-0.22, 0, 0], seiten: 8 })
    b.kasten([-0.05, -0.56, 0.28], [0.3, 0.1, 0.07], "akzent", { r: 0.012 })
  },
  schlaeger: (b) => {
    b.zylinder([0, -0.03, 0.03], 0.014, 0.09, "holz", { rot: [1.2, 0, 0], seiten: 8 })
    b.zylinder([0, 0, 0.15], 0.085, 0.018, "buch1", { rot: [0, 0, Math.PI / 2], seiten: 18 })
  },
  handy: (b) => b.kasten([0, -0.02, 0.02], [0.02, 0.15, 0.075], "schwarz", { r: 0.008 }),
  blatt: (b) => b.kasten([-0.04, 0, 0.1], [0.16, 0.012, 0.22], "#fffaf0", { r: 0 }),
  lappen: (b) => b.kasten([0, -0.06, 0.03], [0.15, 0.03, 0.12], "buch4", { r: 0.012 }),
}

export function requisiten(material: THREE.Material) {
  const formen = new Map<Requisit, THREE.BufferGeometry>()
  return {
    neu(art: Requisit): THREE.Mesh {
      let geo = formen.get(art)
      if (!geo) {
        const b = new Bau()
        BAUPLAN[art](b)
        geo = b.fertig().koerper!
        formen.set(art, geo)
      }
      return new THREE.Mesh(geo, material)
    },
    weg: () => formen.forEach((g) => g.dispose()),
  }
}

/** Die Bürokatze. Schaut nach +z. */
export function baueKatze(material: THREE.Material) {
  const gruppe = new THREE.Group()
  const f = "#d98c4a" as const
  const hell = "#f7e6cf" as const
  const teil = (tun: (b: Bau) => void, ort: [number, number, number]) => {
    const b = new Bau()
    tun(b)
    const m = new THREE.Mesh(b.fertig().koerper!, material)
    m.position.set(...ort)
    gruppe.add(m)
    return m
  }
  const rumpf = teil((b) => {
    b.form(new THREE.CapsuleGeometry(0.085, 0.2, 5, 14), [0, 0, 0], f, { rot: [Math.PI / 2, 0, 0] })
    for (const z of [-0.07, 0, 0.07]) b.form(new THREE.TorusGeometry(0.078, 0.012, 5, 14, Math.PI), [0, 0.01, z], "#b86c30")
  }, [0, 0.19, 0])
  const kopf = teil((b) => {
    b.form(new THREE.SphereGeometry(0.1, 16, 12), [0, 0, 0], f, { skala: [1.1, 0.92, 0.95] })
    b.form(new THREE.SphereGeometry(0.045, 10, 8), [0, -0.03, 0.08], hell, { skala: [1.2, 0.8, 0.7] })
    b.kugel([0, -0.012, 0.117], 0.011, "#8a4a3a", {}, 6)
    for (const s of [-1, 1]) {
      b.form(new THREE.ConeGeometry(0.04, 0.08, 4), [s * 0.062, 0.1, 0], f, { rot: [0, 0.78, s * -0.2] })
      b.kugel([s * 0.045, 0.015, 0.088], 0.014, "#2b211d", {}, 7)
    }
  }, [0, 0.29, 0.19])
  const schwanz = teil((b) => {
    b.form(new THREE.CapsuleGeometry(0.02, 0.2, 4, 8), [0, 0.1, -0.02], f, { rot: [-0.25, 0, 0] })
    b.kugel([0, 0.22, -0.05], 0.026, hell, {}, 8)
  }, [0, 0.21, -0.18])
  const beine = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) =>
    teil((b) => {
      b.form(new THREE.CapsuleGeometry(0.023, 0.09, 3, 8), [0, -0.055, 0], f)
      b.kugel([0, -0.115, 0.008], 0.028, hell, {}, 8)
    }, [x! * 0.05, 0.14, z! * 0.1]),
  )
  return { gruppe, rumpf, kopf, schwanz, beine }
}
