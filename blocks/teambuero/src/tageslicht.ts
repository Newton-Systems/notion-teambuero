import * as THREE from "three"

interface Licht {
  sonne: string
  staerke: number
  oben: string
  unten: string
  umgebung: number
  himmel: string
  lampen: number
  /** Winkel der Sonne um das Büro und ihre Höhe. */
  richtung: number
  hoehe: number
}

const TAG: [number, Licht][] = [
  [0, { sonne: "#8ea3d8", staerke: 0.95, oben: "#a3a9d0", unten: "#80605c", umgebung: 1.6, himmel: "#1c2848", lampen: 0.42, richtung: 0.9, hoehe: 1.1 }],
  [5.5, { sonne: "#9db0de", staerke: 0.95, oben: "#96a3cc", unten: "#6d5358", umgebung: 1.45, himmel: "#39497a", lampen: 0.3, richtung: 0.35, hoehe: 0.8 }],
  [7.5, { sonne: "#ffd3a3", staerke: 2.1, oben: "#e6e6f2", unten: "#a07a62", umgebung: 1.9, himmel: "#f2c9a4", lampen: 0.1, richtung: 0.35, hoehe: 0.8 }],
  [8.7, { sonne: "#ffe6c4", staerke: 2.4, oben: "#fbfaff", unten: "#ac866c", umgebung: 2, himmel: "#b4d3ea", lampen: 0, richtung: 0.5, hoehe: 0.95 }],
  [10, { sonne: "#fff0d8", staerke: 2.5, oben: "#ffffff", unten: "#b08a70", umgebung: 2.05, himmel: "#a9d0ec", lampen: 0, richtung: 0.65, hoehe: 1.05 }],
  [15, { sonne: "#fff0d8", staerke: 2.5, oben: "#ffffff", unten: "#b08a70", umgebung: 2.05, himmel: "#a9d0ec", lampen: 0, richtung: 0.95, hoehe: 1.05 }],
  [17.5, { sonne: "#ffb878", staerke: 2.2, oben: "#f3dfd6", unten: "#a07a62", umgebung: 1.75, himmel: "#f0a877", lampen: 0.12, richtung: 1.25, hoehe: 0.75 }],
  [19.5, { sonne: "#a9a4d8", staerke: 1.1, oben: "#a5a6cf", unten: "#79595a", umgebung: 1.5, himmel: "#4a4a7e", lampen: 0.3, richtung: 1.2, hoehe: 0.85 }],
  [24, { sonne: "#8ea3d8", staerke: 0.95, oben: "#a3a9d0", unten: "#80605c", umgebung: 1.6, himmel: "#1c2848", lampen: 0.42, richtung: 0.9, hoehe: 1.1 }],
]

/** Licht zu einer Uhrzeit (0 bis 24), weich zwischen den Stationen des Tages. */
export function lichtUm(stunde: number): Licht {
  const i = Math.max(1, TAG.findIndex(([h]) => h > stunde))
  const [h0, a] = TAG[i - 1]!
  const [h1, b] = TAG[i]!
  const t = (stunde - h0) / (h1 - h0)
  const f = (x: string, y: string) => `#${new THREE.Color(x).lerp(new THREE.Color(y), t).getHexString()}`
  const n = (x: number, y: number) => x + (y - x) * t
  return {
    sonne: f(a.sonne, b.sonne),
    staerke: n(a.staerke, b.staerke),
    oben: f(a.oben, b.oben),
    unten: f(a.unten, b.unten),
    umgebung: n(a.umgebung, b.umgebung),
    himmel: f(a.himmel, b.himmel),
    lampen: n(a.lampen, b.lampen),
    richtung: n(a.richtung, b.richtung),
    hoehe: n(a.hoehe, b.hoehe),
  }
}
