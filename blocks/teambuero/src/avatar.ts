/** Was sich am Avatar einstellen lässt. Reihenfolge und Namen gelten auch im Baukasten. */

export const HAUT = ["#f6d9c4", "#f2cdb2", "#efc3a4", "#e6b38f", "#e0a882", "#d39a70", "#c98d66", "#b97d55", "#ab7048", "#8a5636", "#6a3f29", "#4a2c20"]
export const HAARFARBEN = ["#2b211d", "#4a3024", "#6f4630", "#97643b", "#c2924f", "#e3c485", "#b4532c", "#7a2f22", "#8d8a86", "#d9d5cd", "#5d6fa8", "#c2667f", "#5c8a72"]
export const STOFFFARBEN = ["#e0813f", "#c4513a", "#d8a93f", "#7e9a6b", "#3f7f78", "#5b7fa6", "#37476b", "#8a6aa6", "#cf8f9c", "#f4ede0", "#9b9287", "#3b3531"]
export const AUGENFARBEN = ["#35261f", "#6b4526", "#96692f", "#7c7a3c", "#54733f", "#3f8078", "#4a7da0", "#7fa9c4", "#6f7a80"]
export const SCHMINKFARBEN = ["#b5574f", "#c4736b", "#a83246", "#7d2338", "#d2797f", "#c9885f", "#8a5a48", "#6d5570", "#4a4f6b", "#3b3531"]
export const BRILLENFARBEN = ["#2b2624", "#6b4428", "#8a6a3d", "#b98b3e", "#9a9da1", "#9c3b32", "#37476b", "#3f7f78", "#cfc7ba"]
export const METALLE = ["#d9ab45", "#c9ccd0", "#d59a80", "#3b3531", "#3f7f78", "#c4513a"]

type Wahl = readonly (readonly [string, string])[]

const wahl = <const T extends Wahl>(liste: T) => liste

export const FORMEN = {
  kopf: wahl([["oval", "Oval"], ["rund", "Rund"], ["kantig", "Kantig"], ["breit", "Breit"], ["herz", "Herz"], ["lang", "Lang"], ["raute", "Raute"]]),
  statur: wahl([["schmal", "Schmal"], ["mittel", "Mittel"], ["kraeftig", "Kräftig"], ["sportlich", "Sportlich"], ["rundlich", "Rundlich"]]),
  figur: wahl([["gerade", "Gerade"], ["tailliert", "Tailliert"], ["breit", "Breite Schultern"]]),
  groesse: wahl([["klein", "Klein"], ["mittel", "Mittel"], ["gross", "Groß"]]),
  augen: wahl([["mandel", "Mandel"], ["gross", "Rund"], ["schmal", "Schmal"], ["katze", "Angehoben"], ["muede", "Sanft"], ["schlupf", "Schlupflid"], ["einzel", "Ohne Lidfalte"], ["tief", "Tief liegend"], ["froh", "Lachend"]]),
  wimpern: wahl([["kurz", "Natürlich"], ["lang", "Lang"], ["voll", "Dicht"], ["keine", "Kaum"]]),
  lider: wahl([["natur", "Natürlich"], ["strich", "Lidstrich"], ["schatten", "Lidschatten"], ["beides", "Beides"]]),
  brauen: wahl([["sanft", "Weich"], ["gerade", "Gerade"], ["hoch", "Geschwungen"], ["kantig", "Kantig"], ["buschig", "Buschig"], ["duenn", "Schmal"], ["keine", "Keine"]]),
  nase: wahl([["gerade", "Gerade"], ["klein", "Stups"], ["rund", "Rundlich"], ["breit", "Breit"], ["lang", "Lang"], ["adler", "Gebogen"], ["spitz", "Spitz"]]),
  mund: wahl([["laecheln", "Lächeln"], ["strahlen", "Strahlen"], ["grinsen", "Breites Grinsen"], ["lachen", "Lachen"], ["schmunzeln", "Schmunzeln"], ["neutral", "Ruhig"], ["ernst", "Ernst"], ["staunen", "Staunen"]]),
  lippen: wahl([["natur", "Natürlich"], ["voll", "Voll"], ["schmal", "Schmal"], ["bogen", "Herzförmig"], ["unten", "Volle Unterlippe"]]),
  lippenstift: wahl([["keiner", "Keiner"], ["zart", "Zart"], ["matt", "Kräftig"]]),
  zaehne: wahl([["gerade", "Gerade"], ["luecke", "Zahnlücke"], ["spange", "Zahnspange"], ["schief", "Etwas schief"], ["gold", "Goldzahn"]]),
  haut_extra: wahl([["keine", "Nichts"], ["sprossen", "Sommersprossen"], ["wangen", "Rosige Wangen"], ["leberfleck", "Leberfleck"], ["narbe", "Narbe"], ["vitiligo", "Vitiligo"]]),
  ohren: wahl([["normal", "Natürlich"], ["eng", "Anliegend"], ["ab", "Abstehend"]]),
  schmuck: wahl([["keiner", "Keiner"], ["stecker", "Stecker"], ["creolen", "Creolen"], ["haenger", "Hänger"]]),
  frisur: wahl([
    ["glatze", "Glatze"], ["stoppel", "Raspelkurz"], ["kurz", "Kurz"], ["undercut", "Undercut"], ["scheitel", "Seitenscheitel"],
    ["tolle", "Tolle"], ["zurueck", "Zurückgekämmt"], ["wuschel", "Wuschelig"], ["fransen", "Fransen"], ["locken", "Kurze Locken"], ["afro", "Afro"],
    ["bob", "Bob"], ["pony", "Bob mit Pony"], ["lang", "Lang"], ["mitte", "Mittel\u00adscheitel"], ["wellen", "Lange Wellen"], ["lockenlang", "Lange Locken"],
    ["dutt", "Dutt"], ["zopf", "Pferde\u00adschwanz"], ["zoepfe", "Zwei Zöpfe"], ["flechten", "Cornrows"], ["dreads", "Dreads"],
    ["iro", "Irokese"], ["kranz", "Haarkranz"],
  ]),
  straehnen: wahl([["keine", "Einfarbig"], ["hell", "Helle Strähnen"], ["grau", "Graumeliert"], ["spitzen", "Helle Spitzen"], ["schlaefen", "Graue Schläfen"]]),
  bart: wahl([["kein", "Kein Bart"], ["stoppeln", "Dreitagebart"], ["schnurr", "Schnurrbart"], ["zwirbel", "Zwirbelbart"], ["kinn", "Kinnbart"], ["henri", "Rund um den Mund"], ["koteletten", "Koteletten"], ["kurz", "Kurzer Vollbart"], ["voll", "Vollbart"], ["lang", "Langer Bart"]]),
  brille: wahl([["keine", "Keine"], ["rund", "Rund"], ["eckig", "Eckig"], ["halb", "Halbrand"], ["panto", "Panto"], ["katze", "Cat-Eye"], ["pilot", "Pilot"], ["sonne", "Sonnenbrille"]]),
  oberteil: wahl([["shirt", "T-Shirt"], ["ringel", "Ringelshirt"], ["pulli", "Pullover"], ["rolli", "Rollkragen"], ["hoodie", "Hoodie"], ["hemd", "Hemd"], ["blazer", "Blazer"], ["kleid", "Kleid"], ["latz", "Latzhose"]]),
  hose: wahl([["lang", "Lang"], ["kurz", "Kurz"], ["rock", "Rock"]]),
  schuhe: wahl([["turn", "Turnschuhe"], ["halb", "Halbschuhe"], ["stiefel", "Stiefel"]]),
  kopfbedeckung: wahl([["keine", "Nichts"], ["muetze", "Mütze"], ["kappe", "Kappe"], ["hut", "Hut"], ["hijab", "Hijab"], ["turban", "Turban"], ["kippa", "Kippa"], ["kopfhoerer", "Kopfhörer"], ["krone", "Krone"]]),
  extra: wahl([["keins", "Nichts"], ["schal", "Schal"], ["krawatte", "Krawatte"], ["fliege", "Fliege"], ["kette", "Kette"], ["ausweis", "Ausweis"]]),
  hilfe: wahl([["keine", "Keine"], ["hoergeraet", "Hörgerät"], ["rollstuhl", "Rollstuhl"], ["beides", "Beides"]]),
} as const

const FARBEN = {
  haut: HAUT,
  haarfarbe: HAARFARBEN,
  bartfarbe: HAARFARBEN,
  augenfarbe: AUGENFARBEN,
  lidfarbe: SCHMINKFARBEN,
  lippenfarbe: SCHMINKFARBEN,
  brillenfarbe: BRILLENFARBEN,
  schmuckfarbe: METALLE,
  oberteilfarbe: STOFFFARBEN,
  hosenfarbe: STOFFFARBEN,
  schuhfarbe: STOFFFARBEN,
  kopffarbe: STOFFFARBEN,
  extrafarbe: STOFFFARBEN,
} as const

/** Stufenlose Feinheiten von 0 bis 100. 50 ist die Mitte, bei Falten ist 0 die Ruhestellung. */
export const REGLER = {
  gesichtsbreite: ["Gesicht", "schmal", "breit"],
  wangen: ["Wangenknochen", "weich", "markant"],
  kiefer: ["Kiefer", "schmal", "breit"],
  kinn: ["Kinn", "zart", "kräftig"],
  augengroesse: ["Größe", "klein", "groß"],
  augenabstand: ["Abstand", "eng", "weit"],
  augenhoehe: ["Höhe", "tief", "hoch"],
  augenneigung: ["Neigung", "abfallend", "ansteigend"],
  brauenhoehe: ["Höhe", "tief", "hoch"],
  brauenstaerke: ["Stärke", "fein", "kräftig"],
  nasenbreite: ["Breite", "schmal", "breit"],
  nasenlaenge: ["Länge", "kurz", "lang"],
  nasenruecken: ["Nasenrücken", "flach", "hoch"],
  mundbreite: ["Breite", "schmal", "breit"],
  mundhoehe: ["Höhe", "tief", "hoch"],
  lippenfuelle: ["Lippen", "schmal", "voll"],
  ohrgroesse: ["Größe", "klein", "groß"],
  falten: ["Falten", "keine", "deutlich"],
  haarfuelle: ["Haarfülle", "flach", "üppig"],
} as const satisfies Record<string, readonly [string, string, string]>

export type Formfeld = keyof typeof FORMEN
export type Farbfeld = keyof typeof FARBEN
export type Regler = keyof typeof REGLER
export type Avatar = { [F in Formfeld]: (typeof FORMEN)[F][number][0] } & { [F in Farbfeld]: string } & { [F in Regler]: number }

export const FORMFELDER = Object.keys(FORMEN) as Formfeld[]
export const FARBFELDER = Object.keys(FARBEN) as Farbfeld[]
export const REGLERFELDER = Object.keys(REGLER) as Regler[]
export const farbenVon = (feld: Farbfeld): readonly string[] => FARBEN[feld]
export const ruhe = (feld: Regler) => (feld === "falten" ? 0 : 50)

/** Werte früherer Fassungen, die es nicht mehr gibt. */
const FRUEHER: Partial<Record<Formfeld, Record<string, string>>> = {
  augen: { punkt: "mandel", wimpern: "mandel" },
  nase: { keine: "klein" },
}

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
  const avatar = {} as Record<string, string | number>
  for (const f of FORMFELDER) avatar[f] = aus<readonly [string, string]>(FORMEN[f])[0]
  for (const f of FARBFELDER) avatar[f] = aus(FARBEN[f])
  // Feinheiten streuen um die Mitte, so gleicht kein Gesicht dem anderen und keines wirkt verzerrt.
  for (const f of REGLERFELDER) avatar[f] = Math.round(24 + (z() + z()) * 26)
  avatar.falten = z() < 0.7 ? 0 : Math.round(z() * 45)
  // Auffälliges bleibt selten, und nichts wird vergeben, was etwas über die Person behaupten würde.
  avatar.frisur = aus(FORMEN.frisur.filter(([k]) => !["glatze", "iro", "kranz", "flechten", "dreads"].includes(k)))[0]
  avatar.haarfarbe = aus(HAARFARBEN.slice(0, 7))
  avatar.bartfarbe = avatar.haarfarbe
  avatar.straehnen = meist("keine", ["hell"], 0.85)
  avatar.kopfbedeckung = meist("keine", ["muetze", "kappe", "kopfhoerer"], 0.85)
  avatar.bart = "kein"
  avatar.brille = meist("keine", ["rund", "eckig", "halb", "panto"], 0.7)
  avatar.brillenfarbe = aus(BRILLENFARBEN.slice(0, 5))
  avatar.extra = meist("keins", ["schal", "ausweis"], 0.75)
  avatar.hilfe = "keine"
  avatar.haut_extra = meist("keine", ["sprossen", "wangen"], 0.65)
  avatar.mund = aus(["laecheln", "laecheln", "strahlen", "schmunzeln", "grinsen"])
  avatar.augen = aus(["mandel", "gross", "schmal", "muede", "schlupf"])
  avatar.wimpern = "kurz"
  avatar.lider = "natur"
  avatar.lippenstift = "keiner"
  avatar.zaehne = "gerade"
  avatar.schmuck = "keiner"
  avatar.brauen = aus(["sanft", "gerade", "hoch"])
  avatar.nase = aus(["gerade", "klein", "rund", "breit"])
  avatar.ohren = "normal"
  avatar.figur = aus(["gerade", "gerade", "tailliert", "breit"])
  avatar.statur = aus(["schmal", "mittel", "mittel", "kraeftig", "sportlich"])
  avatar.hose = meist("lang", ["kurz"], 0.85)
  avatar.oberteil = aus(["shirt", "ringel", "pulli", "rolli", "hoodie", "hemd", "blazer"])
  return avatar as Avatar
}

const GRUND = {
  ...Object.fromEntries(REGLERFELDER.map((f) => [f, ruhe(f)])),
  kopf: "oval", statur: "mittel", figur: "gerade", groesse: "mittel", augen: "mandel", wimpern: "kurz", lider: "natur", brauen: "sanft",
  nase: "gerade", mund: "laecheln", lippen: "natur", lippenstift: "keiner", zaehne: "gerade", haut_extra: "keine", ohren: "normal",
  schmuck: "keiner", frisur: "kurz", straehnen: "keine", bart: "kein", brille: "keine", oberteil: "shirt", hose: "lang", schuhe: "turn",
  kopfbedeckung: "keine", extra: "keins", hilfe: "keine",
  haut: "#e6b38f", haarfarbe: "#4a3024", bartfarbe: "#4a3024", augenfarbe: "#6b4526", lidfarbe: "#8a5a48", lippenfarbe: "#b5574f",
  brillenfarbe: "#2b2624", schmuckfarbe: "#d9ab45", oberteilfarbe: "#5b7fa6", hosenfarbe: "#37476b", schuhfarbe: "#f4ede0",
  kopffarbe: "#3f7f78", extrafarbe: "#c4513a",
} as Avatar

/** Die beiden Ausgangsfiguren für alle, die noch nichts gestaltet haben. */
export const FRAU: Avatar = {
  ...GRUND, statur: "schmal", figur: "tailliert", wimpern: "lang", brauen: "hoch", nase: "klein", lippen: "voll", frisur: "wellen", oberteil: "pulli",
  oberteilfarbe: "#3f7f78", kiefer: 40, brauenstaerke: 40, augengroesse: 60, nasenbreite: 38, kinn: 40, lippenfuelle: 42,
}
export const MANN: Avatar = {
  ...GRUND, kopf: "kantig", figur: "breit", brauen: "gerade", frisur: "scheitel", oberteil: "hemd", schuhe: "halb", schuhfarbe: "#3b3531",
  kiefer: 58, kinn: 58, brauenstaerke: 66, augengroesse: 44, lippenfuelle: 34, nasenruecken: 58,
}

/** Fertige Figuren zum Loslegen. Alles daran lässt sich danach ändern. */
export const VORLAGEN: readonly (readonly [string, Avatar])[] = [
  ["Standard Frau", FRAU],
  ["Standard Mann", MANN],
  ["Kurze Locken", { ...FRAU, haut: "#8a5636", haarfarbe: "#2b211d", frisur: "locken", nase: "rund", schmuck: "creolen", oberteil: "blazer", oberteilfarbe: "#8a6aa6", augenfarbe: "#35261f", mund: "laecheln" }],
  ["Vollbart", { ...MANN, haut: "#efc3a4", haarfarbe: "#b4532c", bartfarbe: "#b4532c", frisur: "undercut", bart: "voll", oberteil: "hoodie", oberteilfarbe: "#7e9a6b", augenfarbe: "#4a7da0", schuhe: "turn", statur: "kraeftig" }],
  ["Bob und Brille", { ...FRAU, haut: "#f2cdb2", haarfarbe: "#2b211d", frisur: "pony", augen: "einzel", brille: "panto", oberteil: "rolli", oberteilfarbe: "#c4513a", mund: "laecheln", augenfarbe: "#35261f" }],
  ["Graue Schläfen", { ...MANN, haut: "#e0a882", frisur: "zurueck", straehnen: "schlaefen", bart: "stoppeln", brille: "rund", falten: 55, oberteil: "blazer", oberteilfarbe: "#37476b", mund: "schmunzeln" }],
  ["Hijab", { ...FRAU, haut: "#d39a70", kopfbedeckung: "hijab", kopffarbe: "#cf8f9c", oberteil: "kleid", oberteilfarbe: "#37476b", lider: "strich", mund: "laecheln" }],
  ["Dreads", { ...MANN, haut: "#6a3f29", haarfarbe: "#2b211d", bartfarbe: "#2b211d", frisur: "dreads", bart: "henri", nase: "breit", lippen: "voll", oberteil: "shirt", oberteilfarbe: "#e0813f", augenfarbe: "#35261f", schuhe: "turn", mund: "grinsen" }],
  ["Silberner Dutt", { ...FRAU, haut: "#f6d9c4", haarfarbe: "#d9d5cd", frisur: "dutt", falten: 70, brille: "katze", brillenfarbe: "#9c3b32", schmuck: "stecker", oberteil: "pulli", oberteilfarbe: "#5b7fa6", extra: "kette", augenfarbe: "#7fa9c4", statur: "rundlich" }],
  ["Sommersprossen", { ...GRUND, haut: "#f2cdb2", haarfarbe: "#97643b", frisur: "wuschel", haut_extra: "sprossen", zaehne: "luecke", oberteil: "ringel", oberteilfarbe: "#c4513a", hose: "kurz", augenfarbe: "#54733f", nase: "klein" }],
  ["Turban", { ...MANN, haut: "#c98d66", kopfbedeckung: "turban", kopffarbe: "#d8a93f", haarfarbe: "#2b211d", bartfarbe: "#2b211d", bart: "voll", oberteil: "hemd", oberteilfarbe: "#f4ede0", augenfarbe: "#35261f" }],
  ["Zwei Zöpfe", { ...FRAU, haut: "#e0a882", haarfarbe: "#6f4630", frisur: "zoepfe", oberteil: "latz", oberteilfarbe: "#5b7fa6", schuhe: "stiefel", schuhfarbe: "#6b4428", mund: "lachen" }],
]

/** Vornamen auf „a“ starten mit der weiblichen Ausgangsfigur, alle anderen mit der männlichen. */
export function istFrauenname(name: string): boolean {
  // „Muster, Anna“ und Mailadressen kommen in Workspaces vor.
  const [vor, nach] = name.split("@")[0]!.split(",")
  const erster = (nach?.trim() || vor!).trim().split(/[\s._]+/).find((t) => !/^(dr|prof|dipl|ing|frau|herr)$/i.test(t)) ?? ""
  return /a$/i.test(erster.split("-")[0]!.normalize("NFD").replace(/[^a-z]/gi, ""))
}

/**
 * Avatar für jemanden, der noch nichts gestaltet hat: immer dieselbe Ausgangsfigur. Nur Haar- und Kleiderfarbe
 * wechseln je Person, damit man sich im Büro auseinanderhält.
 */
export function standard(name: string, id: string): Avatar {
  const z = zufallAus(id)
  z()
  const aus = <T>(liste: readonly T[]): T => liste[Math.floor(z() * liste.length)]!
  const haar = aus(HAARFARBEN.slice(0, 6))
  return {
    ...(istFrauenname(name) ? FRAU : MANN),
    haarfarbe: haar, bartfarbe: haar,
    oberteilfarbe: aus(STOFFFARBEN), hosenfarbe: aus(["#37476b", "#3b3531", "#9b9287"]),
  }
}

/** Lesbare Kurzform für die Textspalte: `frisur=bob haut=#efc3a4 …`. */
export function alsText(avatar: Avatar): string {
  return [...FORMFELDER, ...FARBFELDER, ...REGLERFELDER].map((f) => `${f}=${avatar[f]}`).join(" ")
}

/**
 * Liest die Kurzform. Unbekanntes kommt aus `ersatz`. Felder, die es beim Speichern noch nicht gab, stehen in
 * Ruhestellung, damit ein alter Avatar nicht plötzlich Ohrringe oder Falten trägt.
 */
export function ausText(text: string, ersatz: Avatar): Avatar | null {
  const paare = new Map(
    text
      .trim()
      .split(/\s+/)
      .map((t) => t.split("=", 2) as [string, string]),
  )
  const avatar: Record<string, string | number> = { ...ersatz }
  let treffer = 0
  for (const f of FORMFELDER) {
    const roh = paare.get(f)
    const wert = roh && (FRUEHER[f]?.[roh] ?? roh)
    if (FORMEN[f].some(([k]) => k === wert)) {
      avatar[f] = wert!
      treffer++
    } else if (!roh) avatar[f] = NEUTRAL[f] ?? avatar[f]!
  }
  for (const f of FARBFELDER) {
    const wert = paare.get(f)
    if (wert && /^#[0-9a-f]{6}$/i.test(wert)) {
      avatar[f] = wert
      treffer++
    }
  }
  if (!paare.has("bartfarbe")) avatar.bartfarbe = avatar.haarfarbe!
  if (!paare.has("brillenfarbe")) avatar.brillenfarbe = BRILLENFARBEN[0]!
  for (const f of REGLERFELDER) {
    const wert = paare.get(f)
    avatar[f] = wert && /^\d{1,3}$/.test(wert) ? Math.min(100, Number(wert)) : ruhe(f)
  }
  // Früher waren dichte Wimpern eine Augenform.
  if (paare.get("augen") === "wimpern") avatar.wimpern = "voll"
  return treffer ? (avatar as Avatar) : null
}

const NEUTRAL: Partial<Record<Formfeld, string>> = {
  wimpern: "kurz", lider: "natur", lippen: "natur", lippenstift: "keiner", zaehne: "gerade", ohren: "normal",
  schmuck: "keiner", straehnen: "keine", schuhe: "turn",
  figur: "gerade",
}

export const gleich = (a: Avatar, b: Avatar) => alsText(a) === alsText(b)
