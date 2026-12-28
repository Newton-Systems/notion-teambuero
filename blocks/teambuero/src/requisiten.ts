import * as THREE from "three"
import { Bau } from "./bau"
import { topfpflanze } from "./moebel"

export type Requisit =
  | "tasse" | "leeretasse" | "glas" | "kanne" | "kiste" | "buch" | "besen" | "schlaeger" | "handy" | "blatt" | "lappen"
  | "teller" | "leererteller" | "gabel" | "apfel" | "laptopzu" | "laptop" | "paket" | "karton" | "ente" | "flieger" | "pizza" | "kuchen" | "kuchenrest" | "stueck"
  | "pizzastueck" | "schlaegel" | "topf" | "pfuetze" | "zettel" | "lautsprecher"

/** Wo eine Figur etwas trägt: in der rechten Hand, mit beiden Händen vor sich, unter dem Arm oder auf dem Schoß. */
export const TRAGEN: Partial<Record<Requisit, [x: number, y: number, z: number, drehX?: number, drehY?: number, drehZ?: number]>> = {
  kiste: [0, 0.74, 0.27],
  paket: [0, 0.74, 0.27],
  karton: [0, 0.74, 0.27],
  pizza: [0, 0.78, 0.29],
  kuchen: [0, 0.79, 0.28],
  topf: [0, 0.74, 0.27],
  buch: [0, 0.85, 0.25],
  laptopzu: [-0.175, 0.6, 0.05, 0, 0, Math.PI / 2 + 0.06],
  laptop: [0, 0.615, 0.27],
}

const essen = (b: Bau) => {
  b.kasten([-0.03, 0.02, 0.01], [0.07, 0.035, 0.05], "#d9a566", { r: 0.012 })
  b.kugel([0.035, 0.03, 0.02], 0.022, "blatt", { skala: [1.2, 0.7, 1] }, 7)
  b.kugel([0.03, 0.03, -0.03], 0.018, "buch1", {}, 7)
}
const kuchenboden = (b: Bau, bogen: number) => {
  b.zylinder([0, 0, 0], 0.18, 0.018, "weiss", { seiten: 26 })
  b.form(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 26, 1, false, 0, bogen), [0, 0.068, 0], "#7a4a33")
  b.form(new THREE.CylinderGeometry(0.145, 0.143, 0.03, 26, 1, false, 0, bogen), [0, 0.12, 0], "#f6d9d2")
}

/** Alles Bewegliche. Es steht auf y = 0 und wird je nach Szene getragen oder abgestellt. */
const BAUPLAN: Record<Requisit, (b: Bau) => void> = {
  tasse: (b) => {
    b.zylinder([0, 0, 0], 0.036, 0.085, "akzent", { oben: 0.043, seiten: 14 })
    b.zylinder([0, 0.08, 0], 0.037, 0.007, "#5a3423", { seiten: 14 })
    b.form(new THREE.TorusGeometry(0.024, 0.008, 5, 10), [-0.046, 0.043, 0], "akzent")
  },
  leeretasse: (b) => {
    b.zylinder([0, 0, 0], 0.036, 0.085, "akzent", { oben: 0.043, seiten: 14 })
    b.zylinder([0, 0.08, 0], 0.037, 0.007, "weiss", { seiten: 14 })
    b.form(new THREE.TorusGeometry(0.024, 0.008, 5, 10), [-0.046, 0.043, 0], "akzent")
  },
  glas: (b) => {
    b.zylinder([0, 0, 0], 0.026, 0.1, "#cfe6f0", { oben: 0.034, seiten: 12 })
    b.zylinder([0, 0.095, 0], 0.03, 0.007, "#f2b45f", { seiten: 12 })
    b.zylinder([0.012, 0.06, 0], 0.005, 0.1, "buch1", { seiten: 5, rot: [0, 0, -0.2] })
  },
  kanne: (b) => {
    b.zylinder([0, -0.17, 0.05], 0.085, 0.15, "tischtennis", { oben: 0.07, seiten: 14 })
    b.zylinder([0, -0.12, 0.17], 0.013, 0.2, "tischtennis", { rot: [0.95, 0, 0], seiten: 7 })
    b.form(new THREE.TorusGeometry(0.06, 0.012, 6, 14, Math.PI), [0, -0.02, 0.05], "tischtennis", { rot: [0, Math.PI / 2, 0] })
  },
  kiste: (b) => {
    b.kasten([0, 0, 0], [0.4, 0.24, 0.28], "holz", { r: 0.012 })
    for (let i = 0; i < 4; i++) b.kasten([-0.13 + i * 0.085, 0.2, 0], [0.05, 0.12, 0.2], (["buch1", "papier", "buch3", "buch4"] as const)[i]!, { r: 0.004 })
  },
  paket: (b) => {
    b.kasten([0, 0, 0], [0.4, 0.28, 0.32], "#c99a68", { r: 0.008 })
    b.kasten([0, 0.001, 0], [0.07, 0.282, 0.324], "#e8d3b0", { r: 0 })
    b.kasten([0.11, 0.17, 0.161], [0.11, 0.07, 0.004], "weiss", { r: 0 })
  },
  karton: (b) => {
    for (const [x, z, w, t] of [[0, 0.155, 0.4, 0.012], [0, -0.155, 0.4, 0.012], [0.194, 0, 0.012, 0.32], [-0.194, 0, 0.012, 0.32]] as const) b.kasten([x, 0, z], [w, 0.24, t], "#c99a68", { r: 0 })
    b.kasten([0, 0, 0], [0.39, 0.012, 0.31], "#a67c50", { r: 0 })
    for (const s of [-1, 1]) {
      b.kasten([0, 0.21, s * 0.21], [0.39, 0.012, 0.14], "#d8ab78", { r: 0, rot: [s * 0.7, 0, 0] })
      b.kasten([s * 0.25, 0.21, 0], [0.14, 0.012, 0.31], "#d8ab78", { r: 0, rot: [0, 0, s * -0.7] })
    }
  },
  buch: (b) => {
    for (const s of [-1, 1]) b.kasten([s * 0.08, -0.01, 0], [0.16, 0.022, 0.22], "buch3", { r: 0.004, rot: [0.5, 0, s * 0.22] })
    for (const s of [-1, 1]) b.kasten([s * 0.075, 0.012, -0.004], [0.14, 0.012, 0.2], "#fffaf0", { r: 0, rot: [0.5, 0, s * 0.22] })
  },
  besen: (b) => {
    b.zylinder([0, -0.72, 0.17], 0.015, 1.15, "holz", { rot: [-0.24, 0, 0], seiten: 8 })
    b.kasten([0, -0.79, 0.3], [0.3, 0.11, 0.07], "akzent", { r: 0.012 })
  },
  schlaeger: (b) => {
    b.zylinder([0, -0.02, 0.03], 0.014, 0.09, "holz", { rot: [1.2, 0, 0], seiten: 8 })
    b.zylinder([0, 0.03, 0.14], 0.085, 0.018, "buch1", { rot: [0, 0, Math.PI / 2], seiten: 18 })
  },
  handy: (b) => b.kasten([0, -0.04, 0.02], [0.075, 0.15, 0.014], "schwarz", { r: 0.006 }),
  blatt: (b) => b.kasten([0.04, 0, 0.06], [0.17, 0.006, 0.23], "#fffaf0", { r: 0, rot: [0.35, 0, 0] }),
  zettel: (b) => b.kasten([0, 0, 0], [0.17, 0.005, 0.23], "#fffaf0", { r: 0 }),
  lappen: (b) => b.kasten([0, -0.045, 0.02], [0.16, 0.026, 0.13], "buch4", { r: 0.012 }),
  teller: (b) => {
    b.zylinder([0, 0, 0], 0.075, 0.014, "weiss", { oben: 0.105, seiten: 22 })
    essen(b)
  },
  leererteller: (b) => {
    b.zylinder([0, 0, 0], 0.075, 0.014, "weiss", { oben: 0.105, seiten: 22 })
    b.kugel([0.02, 0.016, 0.02], 0.007, "#d9a566", {}, 5)
  },
  stueck: (b) => {
    b.zylinder([0, 0, 0], 0.07, 0.012, "weiss", { oben: 0.09, seiten: 20 })
    b.form(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 6, 1, false, 0, 0.75), [-0.045, 0.047, -0.05], "#7a4a33")
    b.form(new THREE.CylinderGeometry(0.132, 0.132, 0.02, 6, 1, false, 0, 0.75), [-0.045, 0.09, -0.05], "#f6d9d2")
  },
  pizzastueck: (b) => {
    b.zylinder([0, 0, 0], 0.07, 0.012, "weiss", { oben: 0.09, seiten: 20 })
    b.form(new THREE.CylinderGeometry(0.15, 0.15, 0.014, 5, 1, false, 0, 0.7), [-0.05, 0.022, -0.07], "#e9b949")
    b.form(new THREE.TorusGeometry(0.15, 0.012, 5, 6, 0.7), [-0.05, 0.026, -0.07], "#c98a4b", { rot: [Math.PI / 2, 0, Math.PI / 2 - 0.7] })
    for (const [x, z] of [[0, 0.02], [-0.02, 0.045], [0.02, 0.05]] as const) b.zylinder([x, 0.028, z], 0.014, 0.005, "buch1", { seiten: 8 })
  },
  gabel: (b) => b.kasten([0, -0.01, 0.05], [0.012, 0.006, 0.15], "metall", { r: 0 }),
  apfel: (b) => {
    b.kugel([0, 0.01, 0.025], 0.042, "#c94a3a", { skala: [1, 0.92, 1] }, 12)
    b.zylinder([0, 0.045, 0.025], 0.004, 0.025, "holzdunkel", { seiten: 5 })
  },
  laptopzu: (b) => b.kasten([0, 0, 0], [0.4, 0.03, 0.27], "metall", { r: 0.008 }),
  laptop: (b) => {
    b.kasten([0, 0, 0], [0.38, 0.016, 0.24], "metall", { r: 0.006 })
    b.kasten([0, 0.017, 0], [0.32, 0.002, 0.1], "schwarz", { r: 0 })
    b.kasten([0, 0.006, 0.15], [0.38, 0.25, 0.014], "metall", { r: 0.006, rot: [0.3, 0, 0] })
    b.kasten([0, 0.02, 0.139], [0.35, 0.215, 0.004], "schirmlicht", { r: 0, rot: [0.3, 0, 0] })
  },
  ente: (b) => {
    b.form(new THREE.SphereGeometry(0.05, 14, 10), [0, 0.04, 0], "#f6c945", { skala: [0.9, 0.75, 1.15] })
    b.kugel([0, 0.1, 0.03], 0.035, "#f6c945", {}, 12)
    b.form(new THREE.ConeGeometry(0.014, 0.035, 8), [0, 0.095, 0.072], "#e5803a", { rot: [Math.PI / 2, 0, 0] })
    for (const s of [-1, 1]) b.kugel([s * 0.017, 0.112, 0.057], 0.006, "schwarz", {}, 6)
    b.form(new THREE.ConeGeometry(0.02, 0.04, 8), [0, 0.06, -0.06], "#f6c945", { rot: [-0.9, 0, 0] })
  },
  flieger: (b) => {
    for (const s of [-1, 1]) {
      const g = new THREE.BufferGeometry()
      g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.13, s * 0.085, 0.02, -0.1, 0, 0, -0.1, 0, 0, 0.13, 0, 0, -0.1, s * 0.012, -0.035, -0.09, 0, 0, 0.13, 0, 0, -0.1, s * 0.085, 0.02, -0.1], 3))
      g.computeVertexNormals()
      b.form(g, [0, 0.02, 0.03], "#fffdf6")
    }
  },
  pizza: (b) => {
    for (let i = 0; i < 3; i++) {
      b.kasten([0, i * 0.052, 0], [0.38, 0.048, 0.38], i % 2 ? "#efe4d2" : "weiss", { r: 0.006, rot: [0, (i - 1) * 0.06, 0] })
      b.kasten([0, i * 0.052 + 0.02, 0], [0.383, 0.01, 0.383], "buch1", { r: 0, rot: [0, (i - 1) * 0.06, 0] })
    }
    b.zylinder([0, 0.15, 0], 0.09, 0.003, "buch1", { seiten: 24 })
  },
  kuchen: (b) => {
    kuchenboden(b, Math.PI * 2)
    for (let i = 0; i < 6; i++) {
      const w = (i / 6) * Math.PI * 2
      b.kugel([Math.sin(w) * 0.1, 0.145, Math.cos(w) * 0.1], 0.017, "buch1", {}, 8)
      if (i % 2) continue
      b.zylinder([Math.sin(w + 0.5) * 0.05, 0.13, Math.cos(w + 0.5) * 0.05], 0.006, 0.07, "buch4", { seiten: 6 })
      b.kugel([Math.sin(w + 0.5) * 0.05, 0.212, Math.cos(w + 0.5) * 0.05], 0.011, "#ffd36b", { skala: [0.8, 1.6, 0.8] }, 6)
    }
  },
  kuchenrest: (b) => {
    kuchenboden(b, Math.PI * 1.1)
    for (const w of [0.6, 1.7, 2.8]) b.kugel([Math.sin(w) * 0.1, 0.145, Math.cos(w) * 0.1], 0.017, "buch1", {}, 8)
  },
  schlaegel: (b) => {
    b.zylinder([0, -0.03, 0.09], 0.011, 0.26, "holz", { rot: [1.15, 0, 0], seiten: 8 })
    b.kugel([0, 0.16, 0.21], 0.048, "stoff", {}, 12)
  },
  topf: (b) => topfpflanze(b, 0.42, 31, true),
  pfuetze: (b) => {
    b.zylinder([0, 0, 0], 0.17, 0.004, "#6b4029", { seiten: 20, skala: [1.25, 1, 0.8] })
    b.zylinder([0.2, 0, 0.09], 0.06, 0.004, "#6b4029", { seiten: 14 })
    b.zylinder([-0.21, 0, -0.06], 0.035, 0.004, "#6b4029", { seiten: 12 })
  },
  lautsprecher: (b) => {
    b.kasten([0, 0, 0], [0.24, 0.3, 0.16], "schwarz", { r: 0.03 })
    b.zylinder([0, 0.05, 0.075], 0.07, 0.02, "akzent", { rot: [Math.PI / 2, 0, 0], seiten: 20 })
    b.zylinder([0, 0.2, 0.075], 0.032, 0.02, "akzenthell", { rot: [Math.PI / 2, 0, 0], seiten: 16 })
  },
}

/** Etwas größer als in echt, sonst erkennt man es von weitem nicht. */
const KLEIN = new Set<Requisit>(["tasse", "leeretasse", "glas", "teller", "leererteller", "stueck", "pizzastueck", "apfel", "ente", "handy", "flieger", "blatt"])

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
      const netz = new THREE.Mesh(geo, material)
      if (KLEIN.has(art)) netz.scale.setScalar(1.28)
      return netz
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
