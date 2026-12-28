import * as THREE from "three"

/** Alle Farben der Szene unter einem Namen. Wer das Büro umfärben will, ändert nur diese Liste. */
const PALETTE = {
  boden: "#94614a",
  bodenhell: "#a06c53",
  bodendunkel: "#875541",
  sockel: "#262a33",
  wand: "#b9b7a2",
  wandkante: "#6a6c69",
  leiste: "#8f8d7b",
  weiss: "#f1ece4",
  papier: "#e4dccf",
  holz: "#d8b48c",
  holzdunkel: "#7d4f35",
  metall: "#8f9397",
  schwarz: "#2c2d33",
  akzent: "#e07d56",
  akzenthell: "#f0a988",
  stoff: "#e6d9c9",
  stoffgruen: "#a9b98a",
  stoffblau: "#8aa2b8",
  blatt: "#5a9660",
  blattdunkel: "#3f774c",
  topf: "#ece6dc",
  topfakzent: "#c97f5b",
  schirm: "#26344c",
  schirmlicht: "#93c5ea",
  himmel: "#a9cbe6",
  teppich: "#e9e4db",
  buch1: "#b5523b",
  buch2: "#3f6b63",
  buch3: "#40597e",
  buch4: "#e4c376",
  tischtennis: "#2f8578",
} as const

export type Farbname = keyof typeof PALETTE
export type Farbe = Farbname | `#${string}`

/** Farben der Abteilungsflächen, der Reihe nach vergeben. */
const FLAECHEN = ["#a58cb3", "#c9838f", "#7a9a80", "#d0956f", "#8b9fb4", "#c6a566", "#73a39f", "#b18a7c"] as const

export const farbe = (f: Farbe) => new THREE.Color(f.startsWith("#") ? f : PALETTE[f as Farbname])
export const flaeche = (nummer: number): Farbe => FLAECHEN[nummer % FLAECHEN.length]!

/** Das eine Material aller Körper. Die Farbe steckt in den Eckpunkten, deshalb genügt ein Zeichenaufruf je Gruppe. */
export const koerperMaterial = () => new THREE.MeshLambertMaterial({ vertexColors: true })
