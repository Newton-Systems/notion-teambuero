import { Bau } from "./bau"
import * as M from "./moebel"

/**
 * Plant das Büro: Aus den Abteilungen und ihrer Größe entstehen Flächen, dazu Räume für alle. Gebaut und
 * geplant wird im selben Schritt, damit Möbel, Hindernisse und Plätze immer zusammenpassen.
 *
 * x läuft an der rechten Wand entlang, z an der linken. Die Ecke der beiden Wände liegt bei (0, 0).
 */

export type Ortsart = "besprechung" | "sofa" | "kaffee" | "stehtisch" | "tischtennis" | "drucker" | "regal" | "pflanze" | "tafel" | "wasser" | "telefon" | "kuehlschrank" | "spuele" | "gong" | "automat"

export interface Platz {
  x: number
  z: number
  /** Blickrichtung, 0 zeigt nach +z. */
  blick: number
  /** Höhe der Sitzfläche. Ohne Angabe steht die Person. */
  sitz?: number
}
export interface Ort extends Platz {
  art: Ortsart
  /** Plätze mit derselben Nummer gehören zusammen, zum Beispiel ein Tisch. */
  gruppe: number
}
/** Ein Punkt im Raum mit Höhe, etwa die Mitte einer Tischplatte. */
export interface Punkt {
  x: number
  y: number
  z: number
}
export interface Arbeitsplatz extends Platz {
  /** Nummer des Bildschirms. */
  schirm: number
  laptop: boolean
  /** Mitte des Tischs. */
  mitte: Punkt
}
/** Feste Dinge, um die sich etwas dreht. Kleine Büros haben nicht alle. */
export type Festes = "maschine" | "drucker" | "gong" | "tuer" | "sofatisch" | "fernseher" | "automat" | "lautsprecher"
export interface Bereich {
  name: string
  x: number
  z: number
  b: number
  t: number
}
export interface Plan {
  b: number
  t: number
  bereiche: Bereich[]
  tische: Map<string, Arbeitsplatz>
  fest: Partial<Record<Festes, Punkt & { blick: number; schirm: number }>>
  /** Tischplatten der Stehtische, nach Gruppe. */
  platten: Map<number, Punkt>
  schirme: number
  orte: Ort[]
  hindernisse: [number, number, number, number][]
  lampen: { x: number; z: number; r: number }[]
  wandschilder: { text: string; x: number }[]
  uhr: number
  moebel: ReturnType<Bau["fertig"]>
}
export interface Abteilung {
  name: string
  leute: string[]
}

interface Baustein {
  b: number
  t: number
  baue(x: number, z: number, anWand: boolean): void
}

const GANG = 1.15
const RAND = 0.7
export const WANDHOEHE = 2.5
const TISCH_B = 2.35
const TISCH_T = 2.3

export function planeBuero(abteilungen: Abteilung[], hochkant: boolean, imRollstuhl: ReadonlySet<string> = new Set()): Plan {
  const bau = new Bau()
  const plan: Omit<Plan, "moebel"> = { b: 0, t: 0, bereiche: [], tische: new Map(), fest: {}, platten: new Map(), schirme: 0, orte: [], hindernisse: [], lampen: [], wandschilder: [], uhr: 0 }
  let gruppe = 0

  const sperre = (x: number, z: number, b: number, t: number) => plan.hindernisse.push([x - b / 2, z - t / 2, x + b / 2, z + t / 2])
  const ort = (art: Ortsart, x: number, z: number, blick: number, sitz?: number) => plan.orte.push({ art, x, z, blick, gruppe, ...(sitz === undefined ? {} : { sitz }) })
  /** Möbel an einer Stelle bauen und den Weg dort sperren. Bei Vierteldrehungen tauschen Breite und Tiefe. */
  const stelle = (x: number, z: number, drehung: number, b: number, t: number, tun: () => void) => {
    const quer = Math.abs(Math.sin(drehung)) > 0.7
    sperre(x, z, quer ? t : b, quer ? b : t)
    bau.bei(x, z, drehung, tun)
  }
  const fest = (was: Festes, x: number, y: number, z: number, blick = 0, schirm = -1) => (plan.fest[was] ??= { x, y, z, blick, schirm })
  const pflanze = (x: number, z: number, h: number, art: number) => {
    gruppe++
    stelle(x, z, art, 0.4, 0.4, () => M.topfpflanze(bau, h, art, art % 3 === 0))
    ort("pflanze", x + 0.05, z + 0.62, Math.PI)
  }

  /* ---------- Räume für alle ---------- */

  const besprechung: Baustein = {
    b: 6.6,
    t: 5,
    baue(x0, z0, anWand) {
      const cx = x0 + 3.3
      const cz = z0 + 2.45
      gruppe++
      bau.kasten([cx, 0.002, cz], [5.2, 0.014, 3.5], "teppich", { r: 0.006 })
      stelle(cx, cz, 0, 3.7, 1.25, () => {
        bau.schatten(0, 0, 3.9, 1.5)
        bau.kasten([0, 0.64, 0], [3.7, 0.07, 1.25], "schwarz", { r: 0.03 })
        for (const s of [-1, 1]) bau.kasten([s * 1.2, 0, 0], [0.12, 0.64, 0.8], "schwarz", { r: 0.02 })
        for (let i = 0; i < 4; i++) bau.kasten([-1.2 + i * 0.8, 0.71, i % 2 ? 0.36 : -0.36], [0.24, 0.012, 0.32], "weiss", { r: 0, rot: [0, 0.2 * (i % 3), 0] })
      })
      for (let i = 0; i < 3; i++) {
        const x = cx - 1.05 + i * 1.05
        bau.bei(x, cz - 1, 0, () => M.buerostuhl(bau, "stoff"))
        bau.bei(x, cz + 1, Math.PI, () => M.buerostuhl(bau, "stoff"))
        ort("besprechung", x, cz - 0.95, 0, 0.37)
        ort("besprechung", x, cz + 0.95, Math.PI, 0.37)
      }
      // Die Kopfenden bleiben ohne Stuhl: Platz für Rollstühle und für alle, die im Stehen etwas zeigen.
      ort("besprechung", cx - 2.2, cz, Math.PI / 2)
      ort("besprechung", cx + 2.2, cz, -Math.PI / 2)
      // Glaswände nach vorn und zur Seite, mit offener Tür.
      const glas = (x: number, z: number, l: number, quer: boolean) => {
        const n = Math.max(1, Math.round(l / 1.1))
        const mass = (k: number): [number, number, number] => (quer ? [0.02, 1.86, k] : [k, 1.86, 0.02])
        for (let i = 0; i < n; i++) {
          const m = (i + 0.5) * (l / n)
          bau.scheibe(quer ? [x, 0.98, z + m] : [x + m, 0.98, z], mass(l / n - 0.05), "himmel")
        }
        for (let i = 0; i <= n; i++) {
          const m = i * (l / n)
          bau.kasten(quer ? [x, 0, z + m] : [x + m, 0, z], [0.045, 1.96, 0.045], "schwarz", { r: 0.006 })
        }
        for (const y of [0, 1.93]) bau.kasten(quer ? [x, y, z + l / 2] : [x + l / 2, y, z], quer ? [0.045, 0.045, l] : [l, 0.045, 0.045], "schwarz", { r: 0.006 })
        sperre(quer ? x : x + l / 2, quer ? z + l / 2 : z, quer ? 0.12 : l, quer ? l : 0.12)
      }
      glas(x0 + 0.1, z0 + 4.95, 4.3, false)
      glas(x0 + 6.55, z0 + 0.1, 4.85, true)
      if (anWand) {
        plan.wandschilder.push({ text: "Besprechung", x: x0 + 5.35 })
        fest("fernseher", cx, 1.5, 0.08, 0, plan.schirme)
        bau.bei(cx, 0, 0, () => {
          bau.kasten([0, 1.0, 0.04], [2.1, 1.15, 0.06], "schwarz", { r: 0.02 })
          bau.schirm([0, 1.575, 0.076], 2, 1.05, plan.schirme)
        })
      }
      if (anWand) plan.schirme++
      gruppe++
      ort("tafel", cx - 0.9, z0 + 0.65, 0)
    },
  }

  const lounge: Baustein = {
    b: 6.4,
    t: 5,
    baue(x0, z0, anWand) {
      const cx = x0 + 3.1
      const cz = z0 + 2.6
      bau.kasten([cx, 0.002, cz], [4.7, 0.018, 3.4], "teppich", { r: 0.008 })
      gruppe++
      stelle(cx - 0.2, z0 + 0.65, 0, 2.7, 0.9, () => M.sofa(bau, 2.7, "stoff"))
      for (const d of [-0.76, 0, 0.76]) ort("sofa", cx - 0.2 + d, z0 + 0.78, 0, 0.34)
      stelle(x0 + 0.65, cz + 0.35, Math.PI / 2, 2, 0.9, () => M.sofa(bau, 2, "stoff", "stoffblau"))
      for (const d of [-0.4, 0.4]) ort("sofa", x0 + 0.78, cz + 0.35 + d, Math.PI / 2, 0.34)
      stelle(cx + 1.95, cz + 0.5, -Math.PI / 2 - 0.12, 0.95, 0.9, () => M.sofa(bau, 0.95, "akzent"))
      ort("sofa", cx + 1.86, cz + 0.5, -Math.PI / 2, 0.34)
      stelle(cx, cz + 0.25, 0, 1, 1, () => M.runderTisch(bau, 0.55, 0.38, "akzenthell"))
      fest("sofatisch", cx, 0.385, cz + 0.25)
      gruppe++
      stelle(x0 + 5.7, z0 + 1.75, 0.45, 1, 0.4, () => M.gonggestell(bau))
      fest("gong", x0 + 5.7, 1.38, z0 + 1.75, 0.45)
      ort("gong", x0 + 5.05, z0 + 2.3, Math.PI * 0.72)
      stelle(x0 + 5.05, z0 + 0.42, 0, 0.7, 0.4, () => {
        bau.schatten(0, 0, 0.8, 0.45)
        bau.kasten([0, 0, 0], [0.7, 0.5, 0.36], "holz", { r: 0.02 })
        bau.kasten([0, 0.08, 0.182], [0.6, 0.34, 0.01], "holzdunkel", { r: 0 })
      })
      fest("lautsprecher", x0 + 5.05, 0.5, z0 + 0.42)
      stelle(x0 + 0.5, z0 + 0.5, 0, 0.35, 0.35, () => M.stehlampe(bau))
      plan.lampen.push({ x: x0 + 0.5, z: z0 + 0.5, r: 1.9 })
      pflanze(x0 + 5.75, z0 + 0.5, 1.35, 3)
      if (anWand) {
        plan.wandschilder.push({ text: "Lounge", x: x0 + 5.5 })
        for (const d of [1.2, 2.9, 4.4]) bau.bei(x0 + d, 0, 0, () => M.fenster(bau, 1.25))
      }
    },
  }

  const kueche: Baustein = {
    b: 5.4,
    t: 5,
    baue(x0, z0, anWand) {
      gruppe++
      stelle(x0 + 2.5, z0 + 0.4, 0, 3.4, 0.72, () => M.kuechenzeile(bau, 3.4))
      ort("kaffee", x0 + 1.2, z0 + 1.02, Math.PI)
      fest("maschine", x0 + 1.2, 0.922, z0 + 0.6)
      gruppe++
      ort("spuele", x0 + 2.5 + M.SPUELE, z0 + 1.02, Math.PI)
      gruppe++
      stelle(x0 + 4.65, z0 + 0.42, 0, 0.72, 0.66, () => M.kuehlschrank(bau))
      ort("kuehlschrank", x0 + 4.65, z0 + 1.08, Math.PI)
      if (anWand) {
        plan.wandschilder.push({ text: "Küche", x: x0 + 4.85 })
        bau.bei(x0 + 2.5, 0, 0, () => {
          for (const y of [1.55, 1.95]) bau.kasten([0, y, 0.14], [2.6, 0.045, 0.26], "holzdunkel", { r: 0.01 })
          for (let i = 0; i < 9; i++) bau.zylinder([-1.1 + i * 0.27, 1.595, 0.14], 0.05, 0.12 + (i % 3) * 0.04, (["weiss", "akzent", "buch2", "papier", "buch4"] as const)[i % 5]!, { seiten: 12 })
          for (const x of [-0.95, 0.95]) bau.bei(x, 0.14, 0, () => M.topfpflanze(bau, 0.34, x > 0 ? 11 : 12), 1.995)
          for (let i = 0; i < 5; i++) bau.kasten([-0.4 + i * 0.2, 1.995, 0.14], [0.13, 0.2, 0.13], (["buch1", "buch4", "buch2", "papier", "akzent"] as const)[i]!, { r: 0.02 })
        })
      }
      for (const [dx, dz] of [[1.5, 3.1], [3.9, 3.3]] as const) {
        gruppe++
        stelle(x0 + dx, z0 + dz, 0, 0.8, 0.8, () => M.runderTisch(bau, 0.44, 0.92))
        plan.platten.set(gruppe, { x: x0 + dx, y: 0.922, z: z0 + dz })
        for (let i = 0; i < 3; i++) {
          const w = (i / 3) * Math.PI * 2 + 0.6
          ort("stehtisch", x0 + dx + Math.sin(w) * 0.72, z0 + dz + Math.cos(w) * 0.72, w + Math.PI)
        }
      }
      gruppe++
      stelle(x0 + 0.35, z0 + 0.35, 0, 0.4, 0.4, () => M.wasserspender(bau))
      ort("wasser", x0 + 0.38, z0 + 0.95, Math.PI)
    },
  }

  const spiel: Baustein = {
    b: 5.2,
    t: 4.6,
    baue(x0, z0, anWand) {
      gruppe++
      const cx = x0 + 1.75
      const cz = z0 + 2.35
      stelle(cx, cz, 0, 1.4, 2.4, () => M.tischtennis(bau))
      ort("tischtennis", cx, cz - 1.55, 0)
      ort("tischtennis", cx, cz + 1.55, Math.PI)
      gruppe++
      stelle(x0 + 4.35, z0 + 1.1, -Math.PI / 2, 1, 1, () => M.telefonzelle(bau))
      ort("telefon", x0 + 3.65, z0 + 1.1, Math.PI / 2)
      gruppe++
      for (const [dx, dz, f, w] of [[3.7, 3.3, "akzenthell", 0.5], [4.55, 3.7, "stoffgruen", -0.6]] as const) {
        stelle(x0 + dx, z0 + dz, 0, 0.7, 0.7, () => bau.bei(0, 0, w, () => M.sitzsack(bau, f)))
        ort("sofa", x0 + dx, z0 + dz + 0.06, w, 0.3)
      }
      if (anWand) {
        for (const d of [0.9, 2.6]) bau.bei(x0 + d, 0, 0, () => M.fenster(bau, 1.25))
        bau.bei(x0 + 4.3, 0, 0, () => M.bild(bau, 0.8, 0.65, 4))
      }
    },
  }

  const bibliothek: Baustein = {
    b: 5,
    t: 3.4,
    baue(x0, z0, anWand) {
      gruppe++
      stelle(x0 + 1.05, z0 + 0.3, 0, 1.9, 0.4, () => M.buecherregal(bau, 1.9, 1))
      stelle(x0 + 3.0, z0 + 0.3, 0, 1.9, 0.4, () => M.buecherregal(bau, 1.9, 2))
      ort("regal", x0 + 1.1, z0 + 0.95, Math.PI)
      ort("regal", x0 + 3.1, z0 + 0.95, Math.PI)
      gruppe++
      stelle(x0 + 4.5, z0 + 0.45, 0, 0.75, 0.65, () => M.drucker(bau))
      ort("drucker", x0 + 4.5, z0 + 1.05, Math.PI)
      fest("drucker", x0 + 4.5, 0.9, z0 + 0.45)
      gruppe++
      stelle(x0 + 1.2, z0 + 2.5, 0.5, 0.9, 0.9, () => M.sofa(bau, 0.95, "stoffgruen"))
      ort("sofa", x0 + 1.24, z0 + 2.58, 0.5, 0.34)
      stelle(x0 + 0.4, z0 + 2.1, 0, 0.35, 0.35, () => M.stehlampe(bau))
      plan.lampen.push({ x: x0 + 0.4, z: z0 + 2.1, r: 1.7 })
      if (anWand) plan.wandschilder.push({ text: "Bibliothek", x: x0 + 4.4 })
    },
  }

  /* ---------- Abteilungen ---------- */

  const abteilung = (a: Abteilung, nummer: number): Baustein => {
    const n = a.leute.length
    const spalten = hochkant ? Math.min(n <= 1 ? 2 : 3, Math.max(2, n)) : n <= 4 ? 2 : n <= 9 ? 3 : n <= 20 ? 4 : 6
    const reihen = Math.max(1, Math.ceil(n / spalten))
    const b = spalten * TISCH_B + 0.7
    const t = reihen * TISCH_T + 1.05
    return {
      b,
      t,
      baue(x0, z0) {
        plan.bereiche.push({ name: a.name, x: x0, z: z0, b, t })
        for (let i = 0; i < spalten * reihen; i++) {
          const x = x0 + 0.35 + (i % spalten) * TISCH_B + TISCH_B / 2 - 0.1
          const z = z0 + 0.62 + Math.floor(i / spalten) * TISCH_T
          const person = a.leute[i]
          const art = nummer * 5 + i * 3 + a.name.length
          const cz = z + 0.4
          const nr = person ? plan.schirme++ : -1
          const laptop = art % 3 !== 0
          // Einige sitzen andersherum: So sieht man auch, was auf den Bildschirmen passiert.
          const dreh = nr % 4 === 3 && !laptop ? Math.PI : 0
          const v = dreh ? -1 : 1
          stelle(x, cz + v * 0.28, dreh, 1.55, 0.74, () => M.schreibtisch(bau, art, nr, laptop))
          if (!person || !imRollstuhl.has(person)) bau.bei(x, cz - v * (person ? 0.3 : 0.12), dreh, () => M.buerostuhl(bau, person ? "#5d6470" : "#c3b9ac"))
          if (person) plan.tische.set(person, { x, z: cz - v * 0.28, blick: dreh, sitz: 0.37, schirm: nr, laptop, mitte: { x, y: 0.716, z: cz + v * 0.28 } })
          if (i % 3 === 0 && i % spalten < spalten - 1) pflanze(x + TISCH_B / 2, z + 0.72, 0.95, art)
        }
      },
    }
  }

  // Die Küche liegt vorn, wenn das Büro klein ist. Große Büros bekommen mehr Räume für alle.
  const koepfe = abteilungen.reduce((s, a) => s + a.leute.length, 0)
  const raeume = [besprechung, lounge, kueche, ...(koepfe > 4 ? [spiel] : []), bibliothek]
  const teile = abteilungen.map(abteilung)
  const { b, t, reihen } = packe(raeume, teile, hochkant ? 0.56 : 1.45)
  plan.b = b
  plan.t = t

  reihen.forEach((reihe, r) => {
    let x = reihe.x
    if (r > 0 && reihe.rest > 2.4) {
      zierde(RAND + reihe.rest / 4, reihe.z, reihe.t, reihe.rest / 2, r * 2)
      zierde(b - RAND - reihe.rest / 4, reihe.z, reihe.t, reihe.rest / 2, r * 2 + 1)
    }
    reihe.teile.forEach((teil, i) => {
      teil.baue(x, reihe.z, r === 0)
      x += teil.b
      const luecke = reihe.luecke
      if (luecke > 1.9 && i < reihe.teile.length - 1) deko(x + luecke / 2, reihe.z + Math.min(reihe.t, teil.t) / 2, r * 7 + i)
      x += luecke
    })
  })

  /** Füllt freie Enden einer Reihe, damit kein Teil des Büros leer steht. */
  function zierde(x: number, z: number, tief: number, breit: number, art: number) {
    gruppe++
    const mitte = z + tief / 2
    switch (art % 4) {
      case 0:
        stelle(x, mitte - 0.5, 0, 2, 0.6, () => {
          bau.schatten(0, 0, 2, 0.7)
          bau.kasten([0, 0, 0], [1.9, 0.95, 0.5], "holz", { r: 0.03 })
          for (let i = 0; i < 12; i++) bau.kasten([-0.86 + i * 0.156, 0.06, 0.26], [0.05, 0.82, 0.025], "akzenthell", { r: 0.008 })
          bau.kasten([0, 0.95, 0], [2, 0.05, 0.6], "weiss", { r: 0.015 })
          bau.bei(0.7, 0, 0, () => M.topfpflanze(bau, 0.36, art), 1)
        })
        ort("wasser", x - 0.3, mitte - 1.15, 0)
        if (tief > 4) stelle(x, mitte + 1.1, 0, 1.5, 0.45, () => {
          bau.schatten(0, 0, 1.5, 0.5)
          bau.kasten([0, 0.3, 0], [1.5, 0.12, 0.42], "stoffgruen", { r: 0.05 })
          for (const s of [-1, 1]) bau.kasten([s * 0.55, 0, 0], [0.06, 0.32, 0.34], "holzdunkel", { r: 0.01 })
        })
        break
      case 1:
        stelle(x, mitte - 0.9, 0, 0.8, 0.75, () => M.spielautomat(bau, plan.schirme))
        fest("automat", x, 1.1, mitte - 0.9, 0, plan.schirme++)
        ort("automat", x, mitte - 0.2, Math.PI)
        if (tief > 4) for (const d of [-0.5, 0.45]) stelle(x + d, mitte + 1.2 + d * 0.4, 0, 0.7, 0.7, () => M.sitzsack(bau, d < 0 ? "stoffblau" : "buch4"))
        break
      case 2:
        stelle(x, mitte - 0.6, 0, Math.min(2, breit - 0.5), 0.4, () => M.pinnwand(bau, Math.min(2, breit - 0.5), art))
        ort("tafel", x - 0.4, mitte + 0.15, Math.PI)
        ort("tafel", x + 0.4, mitte + 0.15, Math.PI)
        break
      default:
        stelle(x, mitte - 0.4, 0, 1.5, 0.5, () => M.aktenschrank(bau, 1.5))
        ort("regal", x + 0.2, mitte + 0.25, Math.PI)
    }
    if (breit > 2.2) pflanze(x + (art % 2 ? 1 : -1) * (breit / 2 - 0.5), z + tief - 0.5, 1.15, art + 20)
  }

  function deko(x: number, z: number, art: number) {
    gruppe++
    if (art % 3 === 0) {
      stelle(x, z, Math.PI / 2, 2, 0.4, () => M.pinnwand(bau, 2, art))
      ort("tafel", x + 0.7, z, -Math.PI / 2)
      ort("tafel", x + 0.7, z + 0.75, -Math.PI / 2 - 0.4)
    } else if (art % 3 === 1) stelle(x, z, 0, 1, 0.5, () => M.aktenschrank(bau, 1))
    else pflanze(x, z, 1.3, art)
  }

  /* ---------- Linke Wand ---------- */

  const tuerbei = t - 1.5
  bau.bei(0, tuerbei, Math.PI / 2, () => M.tuer(bau))
  fest("tuer", 0.95, 0, tuerbei, Math.PI / 2)
  let nr = 0
  for (let z = 1.6; z < tuerbei - 1.4; z += 2.5) {
    const n = nr++
    bau.bei(0, z, Math.PI / 2, () => (n % 3 === 1 ? M.bild(bau, 1, 0.75, n) : M.fenster(bau, 1.4)))
  }
  pflanze(0.55, tuerbei - 1.15, 1.35, 8)
  pflanze(b - 0.6, t - 0.6, 1.2, 9)
  if (!hochkant) pflanze(b - 0.6, 0.7, 1.45, 10)
  // Zwischen zwei Fenstern, ungefähr in der Mitte der Wand.
  plan.uhr = 2.85 + 2.5 * Math.max(0, Math.floor((nr - 1) / 2))

  // Decken- und Tischlicht für den Abend: über jeder Fläche ein warmer Kegel.
  for (const a of plan.bereiche) plan.lampen.push({ x: a.x + a.b / 2, z: a.z + a.t / 2, r: Math.max(a.b, a.t) * 0.72 })

  return { ...plan, moebel: bau.fertig() }
}

/** Verteilt alles auf Reihen und wählt die Breite, bei der das Büro am besten zum Bild passt. */
function packe(raeume: Baustein[], teile: Baustein[], ziel: number) {
  const breiteste = Math.max(...raeume.map((r) => r.b), ...teile.map((t) => t.b))
  let beste: { wert: number; b: number; t: number; reihen: { x: number; z: number; t: number; luecke: number; rest: number; teile: Baustein[] }[] } | null = null
  for (let innen = breiteste; innen < breiteste + 60; innen += 0.5) {
    const reihen: Baustein[][] = []
    // Räume für alle stehen hinten, die Abteilungen davor. Beide füllen Reihen, so weit der Platz reicht.
    for (const teil of [...raeume, ...teile]) {
      const letzte = reihen.at(-1)
      const belegt = letzte ? letzte.reduce((s, t) => s + t.b + GANG, 0) : Infinity
      if (letzte && belegt + teil.b <= innen) letzte.push(teil)
      else reihen.push([teil])
    }
    const tiefen = reihen.map((r) => Math.max(...r.map((t) => t.t)))
    const b = innen + RAND * 2
    const t = tiefen.reduce((s, x) => s + x + GANG, 0) + 0.1
    const flaeche = [...raeume, ...teile].reduce((s, x) => s + x.b * x.t, 0)
    const wert = Math.abs(Math.log(b / t / ziel)) + (1 - flaeche / (b * t)) * 2.6
    if (beste && beste.wert <= wert) continue
    let z = 0.12
    beste = {
      wert,
      b,
      t,
      reihen: reihen.map((r, i) => {
        const frei = innen - r.reduce((s, x) => s + x.b, 0)
        const luecke = r.length > 1 ? Math.min(3.2, frei / (r.length - 1)) : 0
        const rest = frei - luecke * (r.length - 1)
        const lage = { x: RAND + (i === 0 ? 0 : rest / 2), z, t: tiefen[i]!, luecke, rest, teile: r }
        z += tiefen[i]! + GANG
        return lage
      }),
    }
  }
  return beste!
}

/* ---------- Wege ---------- */

const ZELLE = 0.3
const KOERPER = 0.2

/** Findet Wege um die Möbel. Ein einfaches Raster mit A*, danach werden die Ecken abgekürzt. */
export class Wegenetz {
  private readonly nx: number
  private readonly nz: number
  private readonly zu: Uint8Array

  constructor(plan: Pick<Plan, "b" | "t" | "hindernisse">) {
    this.nx = Math.ceil(plan.b / ZELLE)
    this.nz = Math.ceil(plan.t / ZELLE)
    this.zu = new Uint8Array(this.nx * this.nz)
    for (let i = 0; i < this.nx; i++)
      for (let j = 0; j < this.nz; j++) {
        const x = (i + 0.5) * ZELLE
        const z = (j + 0.5) * ZELLE
        const rand = x < 0.35 || z < 0.35 || x > plan.b - 0.3 || z > plan.t - 0.3
        if (rand || plan.hindernisse.some(([x0, z0, x1, z1]) => x > x0 - KOERPER && x < x1 + KOERPER && z > z0 - KOERPER && z < z1 + KOERPER)) this.zu[j * this.nx + i] = 1
      }
    this.nurVerbundene()
  }

  /** Lässt nur das größte zusammenhängende Stück offen, damit niemand in eine Ecke ohne Ausgang geschickt wird. */
  private nurVerbundene() {
    const gruppe = new Int32Array(this.zu.length)
    let beste = 0
    let groesste = 0
    let nummer = 0
    for (let s = 0; s < this.zu.length; s++) {
      if (this.zu[s] || gruppe[s]) continue
      nummer++
      const stapel = [s]
      gruppe[s] = nummer
      let anzahl = 0
      while (stapel.length) {
        const c = stapel.pop()!
        anzahl++
        const i = c % this.nx
        for (const n of [i > 0 ? c - 1 : -1, i < this.nx - 1 ? c + 1 : -1, c - this.nx, c + this.nx]) {
          if (n < 0 || n >= this.zu.length || this.zu[n] || gruppe[n]) continue
          gruppe[n] = nummer
          stapel.push(n)
        }
      }
      if (anzahl > groesste) {
        groesste = anzahl
        beste = nummer
      }
    }
    for (let s = 0; s < this.zu.length; s++) if (gruppe[s] !== beste) this.zu[s] = 1
  }

  private naechste(x: number, z: number): number {
    const ci = Math.floor(x / ZELLE)
    const cj = Math.floor(z / ZELLE)
    let beste = -1
    let weite = Infinity
    for (let r = 0; r < 14; r++) {
      for (let i = ci - r; i <= ci + r; i++)
        for (let j = cj - r; j <= cj + r; j++) {
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= this.nx || j >= this.nz) continue
          if (this.zu[j * this.nx + i]) continue
          const d = ((i + 0.5) * ZELLE - x) ** 2 + ((j + 0.5) * ZELLE - z) ** 2
          if (d < weite) {
            weite = d
            beste = j * this.nx + i
          }
        }
      if (beste >= 0 && r > Math.sqrt(weite) / ZELLE) break
    }
    return beste
  }

  freierPunkt(zufall: () => number): { x: number; z: number } {
    for (let i = 0; i < 200; i++) {
      const c = Math.floor(zufall() * this.zu.length)
      if (!this.zu[c]) return this.punkt(c)
    }
    return { x: 1, z: 1 }
  }

  begehbar(x: number, z: number) {
    const [i, j] = [Math.floor(x / ZELLE), Math.floor(z / ZELLE)]
    return i >= 0 && j >= 0 && i < this.nx && j < this.nz && !this.zu[j * this.nx + i]
  }

  private punkt = (c: number) => ({ x: ((c % this.nx) + 0.5) * ZELLE, z: (Math.floor(c / this.nx) + 0.5) * ZELLE })

  weg(von: { x: number; z: number }, nach: { x: number; z: number }): { x: number; z: number }[] {
    const start = this.naechste(von.x, von.z)
    const ziel = this.naechste(nach.x, nach.z)
    if (start < 0 || ziel < 0) return [{ ...nach }]
    const kosten = new Float32Array(this.zu.length).fill(Infinity)
    const vor = new Int32Array(this.zu.length).fill(-1)
    const fertig = new Uint8Array(this.zu.length)
    const zi = ziel % this.nx
    const zj = Math.floor(ziel / this.nx)
    const rest = (c: number) => Math.hypot((c % this.nx) - zi, Math.floor(c / this.nx) - zj)
    const haufen = new Haufen()
    kosten[start] = 0
    haufen.rein(start, rest(start))
    while (haufen.anzahl) {
      const c = haufen.raus()
      if (c === ziel) break
      if (fertig[c]) continue
      fertig[c] = 1
      const i = c % this.nx
      const j = Math.floor(c / this.nx)
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          if (!di && !dj) continue
          const ni = i + di
          const nj = j + dj
          if (ni < 0 || nj < 0 || ni >= this.nx || nj >= this.nz) continue
          const n = nj * this.nx + ni
          if (this.zu[n] || this.zu[j * this.nx + ni] || this.zu[nj * this.nx + i]) continue
          const k = kosten[c]! + (di && dj ? 1.414 : 1)
          if (k < kosten[n]!) {
            kosten[n] = k
            vor[n] = c
            haufen.rein(n, k + rest(n))
          }
        }
    }
    const zellen: number[] = []
    for (let c = ziel; c >= 0; c = vor[c]!) zellen.push(c)
    const punkte = zellen.reverse().map(this.punkt)
    const kurz = [punkte[0]!]
    let i = 0
    while (i < punkte.length - 1) {
      let k = punkte.length - 1
      while (k > i + 1 && !this.frei(punkte[i]!, punkte[k]!)) k--
      kurz.push(punkte[k]!)
      i = k
    }
    kurz.push({ x: nach.x, z: nach.z })
    return kurz
  }

  private frei(a: { x: number; z: number }, b: { x: number; z: number }) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (ZELLE * 0.4))
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n
      const z = a.z + ((b.z - a.z) * i) / n
      if (this.zu[Math.floor(z / ZELLE) * this.nx + Math.floor(x / ZELLE)]) return false
    }
    return true
  }
}

class Haufen {
  private k: number[] = []
  private w: number[] = []
  get anzahl() {
    return this.k.length
  }
  rein(c: number, wert: number) {
    let i = this.k.push(c) - 1
    this.w.push(wert)
    while (i > 0) {
      const p = (i - 1) >> 1
      if (this.w[p]! <= this.w[i]!) break
      this.tausche(i, p)
      i = p
    }
  }
  raus(): number {
    const c = this.k[0]!
    const k = this.k.pop()!
    const w = this.w.pop()!
    if (this.k.length) {
      this.k[0] = k
      this.w[0] = w
      let i = 0
      for (;;) {
        const l = i * 2 + 1
        const r = l + 1
        let m = i
        if (l < this.k.length && this.w[l]! < this.w[m]!) m = l
        if (r < this.k.length && this.w[r]! < this.w[m]!) m = r
        if (m === i) break
        this.tausche(i, m)
        i = m
      }
    }
    return c
  }
  private tausche(a: number, b: number) {
    ;[this.k[a], this.k[b]] = [this.k[b]!, this.k[a]!]
    ;[this.w[a], this.w[b]] = [this.w[b]!, this.w[a]!]
  }
}

export const RICHTUNG = (dx: number, dz: number) => Math.atan2(dx, dz)
