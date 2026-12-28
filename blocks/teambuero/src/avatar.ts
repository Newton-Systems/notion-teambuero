/** Was sich am Avatar einstellen lässt. Reihenfolge und Namen gelten auch im Baukasten. */

export const HAUT = ["#f6d9c4", "#efc3a4", "#e0a882", "#c98d66", "#ab7048", "#8a5636", "#6a3f29", "#4a2c20"]
export const HAARFARBEN = ["#2b211d", "#4a3024", "#6f4630", "#97643b", "#c2924f", "#e3c485", "#b4532c", "#8d8a86", "#d9d5cd", "#5d6fa8", "#c2667f", "#5c8a72"]
export const STOFFFARBEN = ["#e0813f", "#c4513a", "#d8a93f", "#7e9a6b", "#3f7f78", "#5b7fa6", "#37476b", "#8a6aa6", "#cf8f9c", "#f4ede0", "#9b9287", "#3b3531"]
export const AUGENFARBEN = ["#35261f", "#6b4526", "#54733f", "#4a7da0", "#6f7a80"]

type Wahl = readonly (readonly [string, string])[]

const wahl = <const T extends Wahl>(liste: T) => liste

export const FORMEN = {
  kopf: wahl([["rund", "Rund"], ["oval", "Oval"], ["kantig", "Kantig"], ["breit", "Breit"]]),
  statur: wahl([["schmal", "Schmal"], ["mittel", "Mittel"], ["kraeftig", "Kräftig"]]),
  groesse: wahl([["klein", "Klein"], ["mittel", "Mittel"], ["gross", "Groß"]]),
  augen: wahl([["punkt", "Punkte"], ["gross", "Groß"], ["wimpern", "Wimpern"], ["froh", "Froh"], ["muede", "Entspannt"]]),
  brauen: wahl([["sanft", "Sanft"], ["gerade", "Gerade"], ["buschig", "Buschig"], ["hoch", "Hochgezogen"], ["keine", "Keine"]]),
  nase: wahl([["klein", "Klein"], ["rund", "Rund"], ["lang", "Lang"], ["keine", "Keine"]]),
  mund: wahl([["laecheln", "Lächeln"], ["grinsen", "Grinsen"], ["neutral", "Neutral"], ["schmunzeln", "Schmunzeln"], ["staunen", "Staunen"]]),
  haut_extra: wahl([["keine", "Nichts"], ["sprossen", "Sommersprossen"], ["wangen", "Rote Wangen"]]),
  frisur: wahl([
    ["glatze", "Glatze"], ["stoppel", "Raspelkurz"], ["kurz", "Kurz"], ["scheitel", "Seitenscheitel"],
    ["tolle", "Tolle"], ["wuschel", "Wuschelig"], ["locken", "Kurze Locken"], ["afro", "Afro"],
    ["bob", "Bob"], ["pony", "Bob mit Pony"], ["lang", "Lang"], ["wellen", "Lange Wellen"],
    ["dutt", "Dutt"], ["zopf", "Pferde­schwanz"], ["zoepfe", "Zwei Zöpfe"], ["dreads", "Dreads"],
    ["iro", "Irokese"], ["kranz", "Haarkranz"],
  ]),
  bart: wahl([["kein", "Kein Bart"], ["stoppeln", "Dreitagebart"], ["schnurr", "Schnurrbart"], ["kinn", "Kinnbart"], ["kurz", "Kurzer Bart"], ["voll", "Vollbart"]]),
  brille: wahl([["keine", "Keine"], ["rund", "Rund"], ["eckig", "Eckig"], ["halb", "Halbrand"], ["sonne", "Sonnenbrille"]]),
  oberteil: wahl([["shirt", "T-Shirt"], ["ringel", "Ringelshirt"], ["pulli", "Pullover"], ["hoodie", "Hoodie"], ["hemd", "Hemd"], ["blazer", "Blazer"], ["kleid", "Kleid"], ["latz", "Latzhose"]]),
  hose: wahl([["lang", "Lang"], ["kurz", "Kurz"], ["rock", "Rock"]]),
  kopfbedeckung: wahl([["keine", "Nichts"], ["muetze", "Mütze"], ["kappe", "Kappe"], ["hut", "Hut"], ["hijab", "Hijab"], ["turban", "Turban"], ["kippa", "Kippa"], ["kopfhoerer", "Kopfhörer"], ["krone", "Krone"]]),
  extra: wahl([["keins", "Nichts"], ["schal", "Schal"], ["krawatte", "Krawatte"], ["fliege", "Fliege"], ["kette", "Kette"], ["ausweis", "Ausweis"]]),
  hilfe: wahl([["keine", "Keine"], ["hoergeraet", "Hörgerät"], ["rollstuhl", "Rollstuhl"], ["beides", "Beides"]]),
} as const

const FARBEN = {
  haut: HAUT,
  haarfarbe: HAARFARBEN,
  augenfarbe: AUGENFARBEN,
  oberteilfarbe: STOFFFARBEN,
  hosenfarbe: STOFFFARBEN,
  schuhfarbe: STOFFFARBEN,
  kopffarbe: STOFFFARBEN,
  extrafarbe: STOFFFARBEN,
} as const

export type Formfeld = keyof typeof FORMEN
export type Farbfeld = keyof typeof FARBEN
export type Avatar = { [F in Formfeld]: (typeof FORMEN)[F][number][0] } & { [F in Farbfeld]: string }

export const FORMFELDER = Object.keys(FORMEN) as Formfeld[]
export const FARBFELDER = Object.keys(FARBEN) as Farbfeld[]
export const farbenVon = (feld: Farbfeld): readonly string[] => FARBEN[feld]

/** Kleine Zufallsquelle, die für denselben Startwert immer dieselbe Folge liefert. */
export function zufallAus(text: string): () => number {
  let a = 2166136261
  for (const z of text) a = Math.imul(a ^ z.codePointAt(0)!, 16777619)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Ein stimmiger Zufallsavatar. Ohne `text` jedes Mal ein anderer. */
export function wuerfle(text = String(Math.random())): Avatar {
  const z = zufallAus(text)
  z()
  const aus = <T>(liste: readonly T[]): T => liste[Math.floor(z() * liste.length)]!
  const meist = <T>(wert: T, liste: readonly T[], anteil: number) => (z() < anteil ? wert : aus(liste))
  const avatar = {} as Record<string, string>
  for (const f of FORMFELDER) avatar[f] = aus<readonly [string, string]>(FORMEN[f])[0]
  for (const f of FARBFELDER) avatar[f] = aus(FARBEN[f])
  // Auffälliges bleibt selten, und nichts wird vergeben, was etwas über die Person behaupten würde.
  avatar.frisur = aus(FORMEN.frisur.filter(([k]) => k !== "glatze" && k !== "iro" && k !== "kranz"))[0]
  avatar.haarfarbe = aus(HAARFARBEN.slice(0, 7))
  avatar.kopfbedeckung = meist("keine", ["muetze", "kappe", "kopfhoerer"], 0.85)
  avatar.bart = "kein"
  avatar.brille = meist("keine", ["rund", "eckig", "halb"], 0.7)
  avatar.extra = meist("keins", ["schal", "ausweis"], 0.75)
  avatar.hilfe = "keine"
  avatar.haut_extra = meist("keine", ["sprossen", "wangen"], 0.6)
  avatar.mund = aus(["laecheln", "grinsen", "schmunzeln"])
  avatar.augen = aus(["punkt", "gross", "punkt"])
  avatar.brauen = aus(["sanft", "gerade"])
  avatar.hose = meist("lang", ["kurz"], 0.85)
  avatar.oberteil = aus(["shirt", "ringel", "pulli", "hoodie", "hemd", "blazer"])
  avatar.nase = aus(["klein", "rund"])
  return avatar as Avatar
}

/** Lesbare Kurzform für die Textspalte: `frisur=bob haut=#efc3a4 …`. */
export function alsText(avatar: Avatar): string {
  return [...FORMFELDER, ...FARBFELDER].map((f) => `${f}=${avatar[f]}`).join(" ")
}

/** Liest die Kurzform. Unbekanntes und Fehlendes wird aus `ersatz` ergänzt, damit auch alte Einträge lesbar bleiben. */
export function ausText(text: string, ersatz: Avatar): Avatar | null {
  const paare = new Map(
    text
      .trim()
      .split(/\s+/)
      .map((t) => t.split("=", 2) as [string, string]),
  )
  const avatar: Record<string, string> = { ...ersatz }
  let treffer = 0
  for (const f of FORMFELDER) {
    const wert = paare.get(f)
    if (FORMEN[f].some(([k]) => k === wert)) {
      avatar[f] = wert!
      treffer++
    }
  }
  for (const f of FARBFELDER) {
    const wert = paare.get(f)
    if (wert && /^#[0-9a-f]{6}$/i.test(wert)) {
      avatar[f] = wert
      treffer++
    }
  }
  return treffer ? (avatar as Avatar) : null
}

export const gleich = (a: Avatar, b: Avatar) => alsText(a) === alsText(b)
