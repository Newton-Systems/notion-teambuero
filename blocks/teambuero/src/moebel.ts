import * as THREE from "three"
import { zufallAus } from "./avatar"
import type { Bau } from "./bau"
import type { Farbe } from "./stil"

/** Einzelne Möbel. Jedes steht mit der Mitte auf (0, 0) und zeigt mit der Vorderseite nach +z. */

/** Schreibtisch. Die Person sitzt auf der Seite -z und schaut nach +z, der Bildschirm steht vor ihr. */
export function schreibtisch(b: Bau, art: number, frei: boolean) {
  const platte: Farbe = frei ? "#d9cfc2" : "weiss"
  b.schatten(0, 0, 1.7, 0.95)
  b.kasten([0, 0.66, 0], [1.55, 0.055, 0.74], platte, { r: 0.02 })
  for (const s of [-1, 1]) b.kasten([s * 0.7, 0, 0], [0.06, 0.66, 0.66], platte, { r: 0.015 })
  b.kasten([0, 0.3, 0.3], [1.36, 0.36, 0.03], frei ? "#cdc2b4" : "papier", { r: 0.01 })
  if (frei) return
  if (art % 3 === 0) {
    // Bildschirm mit Tastatur
    b.kasten([0, 0.715, 0.17], [0.24, 0.018, 0.16], "metall", { r: 0.006 })
    b.kasten([0, 0.72, 0.19], [0.05, 0.2, 0.03], "metall", { r: 0.008 })
    b.kasten([0, 0.84, 0.2], [0.68, 0.4, 0.035], "schwarz", { r: 0.014 })
    b.leuchte([0, 1.04, 0.181], [0.63, 0.355, 0.006], "schirm")
    b.kasten([0, 0.715, -0.12], [0.42, 0.018, 0.14], "weiss", { r: 0.006 })
  } else {
    // Aufgeklappter Laptop
    b.kasten([0, 0.715, -0.03], [0.42, 0.018, 0.28], "metall", { r: 0.006 })
    b.kasten([0, 0.72, 0.145], [0.42, 0.28, 0.016], "metall", { r: 0.006, rot: [0.26, 0, 0] })
    b.leuchte([0, 0.858, 0.133], [0.385, 0.245, 0.005], "schirm", [0.26, 0, 0])
  }
  const seite = art % 2 ? 1 : -1
  if (art % 4 !== 1) tasse(b, seite * 0.36, 0.715, 0.02, (["akzent", "buch2", "buch3", "weiss"] as const)[art % 4]!)
  if (art % 5 < 3) {
    b.kasten([seite * -0.52, 0.715, 0.02], [0.26, 0.02, 0.34], "papier", { r: 0.004, rot: [0, 0.14, 0] })
    b.kasten([seite * -0.52, 0.735, 0.02], [0.24, 0.018, 0.32], (["buch1", "buch2", "buch4"] as const)[art % 3]!, { r: 0.004, rot: [0, -0.08, 0] })
  }
  if (art % 3 === 1) b.bei(seite * 0.6, 0.2, 0, () => topfpflanze(b, 0.24, art), 0.715)
  if (art % 4 === 2) {
    b.zylinder([seite * 0.62, 0.715, 0.2], 0.07, 0.02, "akzent")
    b.zylinder([seite * 0.62, 0.72, 0.2], 0.011, 0.32, "schwarz", { seiten: 6 })
    b.form(new THREE.ConeGeometry(0.1, 0.12, 16, 1, false), [seite * 0.6, 1.07, 0.17], "akzent", { rot: [-0.3, 0, 0.2] })
  }
}

export function buerostuhl(b: Bau, f: Farbe = "#5d6470") {
  b.schatten(0, 0, 0.62, 0.62)
  for (let i = 0; i < 5; i++) {
    const w = (i / 5) * Math.PI * 2
    b.kasten([Math.sin(w) * 0.13, 0.05, Math.cos(w) * 0.13], [0.04, 0.03, 0.27], "schwarz", { r: 0.01, rot: [0, w, 0] })
  }
  b.zylinder([0, 0.06, 0], 0.028, 0.33, "metall", { seiten: 8 })
  b.kasten([0, 0.37, 0], [0.46, 0.075, 0.44], f, { r: 0.035 })
  b.kasten([0, 0.5, -0.24], [0.42, 0.42, 0.06], f, { r: 0.03, rot: [-0.1, 0, 0] })
}

export function topfpflanze(b: Bau, h: number, art: number, bunt = false) {
  const z = zufallAus(`pflanze${art}`)
  const r = h * 0.17
  if (h > 0.5) b.schatten(0, 0, r * 3.4, r * 3.4)
  b.zylinder([0, 0, 0], r * 0.78, r * 1.7, bunt ? "topfakzent" : "topf", { oben: r, seiten: 16 })
  b.zylinder([0, r * 1.6, 0], r * 0.86, r * 0.12, "holzdunkel", { seiten: 14 })
  const blaetter = h > 0.5 ? 15 : 8
  for (let i = 0; i < blaetter; i++) {
    const w = i * 2.4 + z() * 0.5
    const neigung = 0.28 + (i / blaetter) * 0.75 + z() * 0.15
    const lang = h * (0.52 - (i / blaetter) * 0.16) * (0.85 + z() * 0.3)
    const hoch = r * 1.7 + h * (0.34 - (i / blaetter) * 0.26)
    const blatt = blattform(lang, lang * 0.42)
    blatt.rotateX(neigung).rotateY(w)
    b.form(blatt, [Math.sin(w) * r * 0.2, hoch, Math.cos(w) * r * 0.2], i % 3 ? "blatt" : "blattdunkel")
  }
  for (let i = 0; i < (h > 0.5 ? 5 : 2); i++) b.zylinder([Math.sin(i * 2.4) * r * 0.2, r * 1.6, Math.cos(i * 2.4) * r * 0.2], h * 0.012, h * 0.36, "blattdunkel", { seiten: 5 })
}

function blattform(l: number, breit: number) {
  const geo = new THREE.SphereGeometry(0.5, 7, 6)
  geo.scale(breit, l, l * 0.09).translate(0, l * 0.5, 0)
  const p = geo.attributes.position!
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / l
    p.setZ(i, p.getZ(i) + t * t * l * 0.32)
  }
  geo.computeVertexNormals()
  return geo
}

function tasse(b: Bau, x: number, y: number, z: number, f: Farbe) {
  b.zylinder([x, y, z], 0.034, 0.075, f, { oben: 0.04, seiten: 12 })
  b.form(new THREE.TorusGeometry(0.024, 0.008, 5, 10), [x + 0.045, y + 0.038, z], f)
}

export function sofa(b: Bau, breite: number, f: Farbe, kissen: Farbe = "akzent") {
  b.schatten(0, 0, breite + 0.1, 1)
  b.kasten([0, 0.1, 0], [breite, 0.2, 0.86], f, { r: 0.07 })
  b.kasten([0, 0.12, -0.34], [breite, 0.64, 0.24], f, { r: 0.09 })
  for (const s of [-1, 1]) b.kasten([s * (breite / 2 - 0.1), 0.12, 0], [0.22, 0.42, 0.86], f, { r: 0.09 })
  const n = Math.max(1, Math.round((breite - 0.4) / 0.72))
  const w = (breite - 0.42) / n
  for (let i = 0; i < n; i++) b.kasten([(i - (n - 1) / 2) * w, 0.27, 0.08], [w - 0.02, 0.15, 0.62], f, { r: 0.06 })
  if (n > 1) b.kasten([breite / 2 - 0.36, 0.42, -0.12], [0.34, 0.32, 0.13], kissen, { r: 0.06, rot: [-0.25, -0.2, 0.1] })
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.zylinder([x * (breite / 2 - 0.12), 0, z * 0.33], 0.024, 0.11, "holzdunkel", { seiten: 8 })
}

export function runderTisch(b: Bau, r: number, h: number, f: Farbe = "holz") {
  b.schatten(0, 0, r * 2.2, r * 2.2)
  b.zylinder([0, h - 0.05, 0], r, 0.05, f, { seiten: 32 })
  b.zylinder([0, 0.02, 0], 0.035, h - 0.06, "schwarz", { seiten: 10 })
  b.zylinder([0, 0, 0], r * 0.55, 0.03, "schwarz", { seiten: 24 })
}

export function hocker(b: Bau, h = 0.62) {
  b.schatten(0, 0, 0.42, 0.42)
  b.zylinder([0, h - 0.06, 0], 0.17, 0.06, "akzenthell", { seiten: 20 })
  for (let i = 0; i < 4; i++) {
    const w = (i / 4) * Math.PI * 2 + 0.78
    b.zylinder([Math.sin(w) * 0.12, 0, Math.cos(w) * 0.12], 0.014, h - 0.05, "holzdunkel", { seiten: 6 })
  }
}

export function stehlampe(b: Bau) {
  b.schatten(0, 0, 0.45, 0.45)
  b.zylinder([0, 0, 0], 0.15, 0.025, "schwarz")
  b.zylinder([0, 0, 0], 0.014, 1.5, "schwarz", { seiten: 8 })
  b.zylinder([0, 1.38, 0], 0.21, 0.27, "#fbe8c4", { oben: 0.14, seiten: 22 })
}

export function buecherregal(b: Bau, breite: number, art: number) {
  const z = zufallAus(`regal${art}`)
  const h = 1.9
  b.schatten(0, 0.05, breite, 0.5)
  b.kasten([0, 0, -0.14], [breite, h, 0.04], "holzdunkel", { r: 0.008 })
  for (const s of [-1, 1]) b.kasten([s * (breite / 2 - 0.02), 0, 0], [0.045, h, 0.32], "holz", { r: 0.01 })
  for (let i = 0; i <= 4; i++) {
    const y = i * 0.46
    b.kasten([0, y, 0], [breite, 0.04, 0.32], "holz", { r: 0.01 })
    if (i === 4) break
    let x = -breite / 2 + 0.07
    while (x < breite / 2 - 0.12) {
      const d = 0.035 + z() * 0.035
      const hoch = 0.24 + z() * 0.12
      if (z() < 0.09) x += 0.13
      b.kasten([x + d / 2, y + 0.04, 0.01], [d, hoch, 0.2], (["buch1", "buch2", "buch3", "buch4", "papier", "akzent"] as const)[Math.floor(z() * 6)]!, { r: 0 })
      x += d + 0.004
    }
  }
}

export function kuechenzeile(b: Bau, breite: number) {
  b.schatten(0, 0.05, breite, 0.75)
  b.kasten([0, 0, 0], [breite, 0.86, 0.6], "akzenthell", { r: 0.02 })
  const n = Math.round(breite / 0.6)
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * (breite / n)
    b.kasten([x, 0.1, 0.303], [breite / n - 0.03, 0.7, 0.02], "#efb59a", { r: 0.008 })
    b.kasten([x, 0.7, 0.322], [0.16, 0.018, 0.02], "holzdunkel", { r: 0.004 })
  }
  b.kasten([0, 0.86, 0.01], [breite + 0.04, 0.05, 0.65], "weiss", { r: 0.015 })
  // Kaffeemaschine
  const k = -breite / 2 + 0.4
  b.kasten([k, 0.91, -0.02], [0.36, 0.4, 0.34], "schwarz", { r: 0.03 })
  b.kasten([k, 1.0, 0.13], [0.24, 0.17, 0.08], "#4a4c55", { r: 0.01 })
  b.kasten([k, 1.22, 0.155], [0.2, 0.05, 0.02], "schirmlicht", { r: 0.005 })
  tasse(b, k, 0.92, 0.2, "weiss")
  for (let i = 0; i < 4; i++) tasse(b, k + 0.32 + i * 0.11, 0.91, -0.1 + (i % 2) * 0.1, (["akzent", "weiss", "buch2", "buch4"] as const)[i]!)
  // Kuchen unter der Haube
  b.zylinder([breite / 2 - 0.5, 0.91, 0], 0.17, 0.025, "holz")
  b.zylinder([breite / 2 - 0.5, 0.93, 0], 0.13, 0.09, "holzdunkel")
  b.zylinder([breite / 2 - 0.5, 1.02, 0], 0.132, 0.022, "#f3d7cf")
  b.kugel([breite / 2 - 0.5, 1.06, 0], 0.026, "buch1", {}, 8)
}

export function tischtennis(b: Bau) {
  b.schatten(0, 0, 1.4, 2.5)
  b.kasten([0, 0.68, 0], [1.3, 0.05, 2.3], "tischtennis", { r: 0.012 })
  b.kasten([0, 0.728, 0], [0.024, 0.004, 2.3], "weiss", { r: 0 })
  for (const s of [-1, 1]) b.kasten([0, 0.728, s * 1.135], [1.3, 0.004, 0.026], "weiss", { r: 0 })
  b.kasten([0, 0.73, 0], [1.42, 0.13, 0.014], "weiss", { r: 0 })
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.kasten([x * 0.52, 0, z * 0.85], [0.055, 0.68, 0.055], "schwarz", { r: 0.01 })
}

export function sitzsack(b: Bau, f: Farbe) {
  b.schatten(0, 0, 0.8, 0.8)
  b.form(new THREE.SphereGeometry(0.4, 18, 12), [0, 0.2, 0], f, { skala: [1, 0.55, 1] })
  b.form(new THREE.SphereGeometry(0.29, 16, 10), [0, 0.38, -0.17], f, { skala: [1.05, 0.8, 0.7] })
}

export function drucker(b: Bau) {
  b.schatten(0, 0, 0.75, 0.65)
  b.kasten([0, 0, 0], [0.66, 0.6, 0.55], "papier", { r: 0.02 })
  for (const y of [0.06, 0.24, 0.42]) b.kasten([0, y, 0.275], [0.58, 0.15, 0.02], "weiss", { r: 0.008 })
  b.kasten([0, 0.6, 0], [0.62, 0.3, 0.5], "weiss", { r: 0.03 })
  b.kasten([0, 0.72, 0.2], [0.42, 0.05, 0.14], "schwarz", { r: 0.008 })
  b.kasten([0, 0.755, 0.27], [0.3, 0.008, 0.2], "#ffffff", { r: 0, rot: [0.2, 0, 0] })
  b.kasten([0.2, 0.905, 0.14], [0.15, 0.02, 0.1], "schirmlicht", { r: 0.004 })
}

export function wasserspender(b: Bau) {
  b.schatten(0, 0, 0.45, 0.45)
  b.kasten([0, 0, 0], [0.36, 0.95, 0.36], "weiss", { r: 0.03 })
  b.kasten([0, 0.58, 0.16], [0.24, 0.24, 0.06], "metall", { r: 0.01 })
  b.zylinder([0, 0.96, 0], 0.15, 0.36, "#a8cfe4", { oben: 0.13, seiten: 18 })
}

/** Pinnwand auf Rollen mit bunten Zetteln. */
export function pinnwand(b: Bau, breite: number, art: number) {
  const z = zufallAus(`wand${art}`)
  b.schatten(0, 0, breite, 0.4)
  for (const s of [-1, 1]) {
    b.kasten([s * (breite / 2 - 0.05), 0, 0], [0.045, 1.65, 0.045], "holzdunkel", { r: 0.01 })
    b.kasten([s * (breite / 2 - 0.05), 0, 0], [0.05, 0.05, 0.42], "holzdunkel", { r: 0.01 })
  }
  b.kasten([0, 0.62, 0], [breite, 1.02, 0.05], "weiss", { r: 0.012 })
  const spalten = Math.floor((breite - 0.2) / 0.21)
  for (const seite of [1, -1])
    for (let i = 0; i < spalten; i++)
      for (let j = 0; j < 4; j++) {
        if (z() < 0.24) continue
        b.kasten([(i - (spalten - 1) / 2) * 0.21, 0.7 + j * 0.22, seite * 0.029], [0.15, 0.15, 0.007], (["akzenthell", "buch4", "stoffblau", "stoffgruen", "#d9a3b0"] as const)[Math.floor(z() * 5)]!, { r: 0, rot: [0, 0, (z() - 0.5) * 0.12] })
      }
}

export function aktenschrank(b: Bau, breite: number) {
  b.schatten(0, 0, breite, 0.5)
  const n = Math.round(breite / 0.5)
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * (breite / n)
    b.kasten([x, 0, 0], [breite / n - 0.015, 1.05, 0.45], "papier", { r: 0.015 })
    for (let j = 0; j < 3; j++) {
      b.kasten([x, 0.05 + j * 0.33, 0.225], [breite / n - 0.07, 0.3, 0.02], "weiss", { r: 0.008 })
      b.kasten([x, 0.2 + j * 0.33, 0.24], [0.14, 0.022, 0.02], "metall", { r: 0.005 })
    }
  }
  b.bei(-breite / 4, 0, 0, () => topfpflanze(b, 0.42, breite * 10, true), 1.05)
}

export function telefonzelle(b: Bau) {
  b.schatten(0, 0, 1.15, 1.15)
  b.kasten([0, 0, 0], [1.05, 0.06, 1.05], "papier", { r: 0.02 })
  b.kasten([0, 2.02, 0], [1.1, 0.09, 1.1], "weiss", { r: 0.03 })
  b.kasten([0, 0.06, -0.49], [1.02, 1.97, 0.06], "stoffblau", { r: 0.01 })
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.kasten([x * 0.5, 0.06, z * 0.5], [0.055, 1.97, 0.055], "weiss", { r: 0.01 })
  b.scheibe([-0.5, 1.04, 0], [0.012, 1.9, 0.94], "himmel")
  b.scheibe([0.5, 1.04, 0], [0.012, 1.9, 0.94], "himmel")
  b.kasten([0, 0.72, -0.32], [0.9, 0.04, 0.3], "holz", { r: 0.01 })
}

export function fenster(b: Bau, breite: number) {
  b.kasten([0, 0.85, 0.02], [breite, 1.2, 0.07], "wandkante", { r: 0.012 })
  b.leuchte([0, 1.45, 0.055], [breite - 0.13, 1.06, 0.012], "himmel")
  b.kasten([0, 0.92, 0.062], [0.045, 1.06, 0.02], "wandkante", { r: 0 })
  b.kasten([0, 0.8, 0.1], [breite + 0.1, 0.05, 0.2], "leiste", { r: 0.01 })
}

export function bild(b: Bau, breite: number, hoehe: number, art: number) {
  b.kasten([0, 1.15, 0.025], [breite, hoehe, 0.05], "holzdunkel", { r: 0.01 })
  b.kasten([0, 1.19, 0.052], [breite - 0.08, hoehe - 0.08, 0.008], "papier", { r: 0 })
  const z = zufallAus(`bild${art}`)
  for (let i = 0; i < 3; i++) {
    b.form(new THREE.CylinderGeometry(1, 1, 0.006, 22), [(z() - 0.5) * breite * 0.42, 1.15 + hoehe * (0.32 + z() * 0.36), 0.057 + i * 0.004], (["akzent", "buch2", "buch4", "stoffblau", "buch3"] as const)[Math.floor(z() * 5)]!, { rot: [Math.PI / 2, 0, 0], skala: [hoehe * (0.13 + z() * 0.13), 1, hoehe * (0.13 + z() * 0.13)] })
  }
}

export function tuer(b: Bau) {
  b.kasten([0, 0, 0.03], [1.12, 2.12, 0.09], "wandkante", { r: 0.01 })
  b.kasten([0, 0, 0.07], [0.94, 2.02, 0.05], "holzdunkel", { r: 0.012 })
  b.leuchte([0, 1.35, 0.098], [0.5, 0.8, 0.01], "himmel")
  b.kugel([0.36, 0.98, 0.13], 0.035, "metall", {}, 10)
  b.kasten([0, 0.004, 0.6], [1.15, 0.022, 0.62], "#5d5a58", { r: 0.008 })
}

export function spielautomat(b: Bau) {
  b.schatten(0, 0, 0.8, 0.8)
  b.kasten([0, 0, 0], [0.72, 0.95, 0.66], "#4a3f73", { r: 0.03 })
  b.kasten([0, 0.95, -0.08], [0.72, 0.85, 0.48], "#4a3f73", { r: 0.03 })
  b.kasten([0, 0.93, 0.17], [0.66, 0.07, 0.34], "schwarz", { r: 0.015, rot: [0.2, 0, 0] })
  b.leuchte([0, 1.3, 0.165], [0.52, 0.42, 0.01], "schirm")
  b.kasten([0, 1.6, 0.14], [0.62, 0.15, 0.1], "akzent", { r: 0.02 })
  b.zylinder([-0.17, 0.98, 0.2], 0.012, 0.09, "metall", { seiten: 6 })
  b.kugel([-0.17, 1.085, 0.2], 0.03, "buch1", {}, 8)
  for (let i = 0; i < 3; i++) b.zylinder([0.05 + i * 0.09, 0.975, 0.22], 0.025, 0.025, (["buch4", "schirmlicht", "akzent"] as const)[i]!, { seiten: 10 })
}
