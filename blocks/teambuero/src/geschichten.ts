import { abstand, lokal, type Alltag, type Ding, type Lauf, type Mensch, type Szene } from "./alltag"
import type { Platz, Punkt } from "./grundriss"

/**
 * Handlungsstränge im Büro. Jede Geschichte sucht sich freie Leute und erzählt dann Schritt für Schritt, was
 * passiert. Alles ist erfunden: Texte dürfen nie nach echten Vorgängen, Terminen oder Geburtstagen klingen.
 *
 * Neue Geschichte: Eintrag in GESCHICHTEN, `beginne` gibt false zurück, wenn etwas fehlt.
 */

export interface Geschichte {
  name: string
  /** So viele Leute müssen mindestens frei sein. */
  leute: number
  beginne(a: Alltag): boolean
}

/** Richtung zur Kamera. Was dort geschieht, verdecken keine Möbel. */
const VORN = Math.PI / 4

const eben = (p: { x: number; z: number }, y: number): Punkt => ({ x: p.x, y, z: p.z })

/** Zum Gong gehen, ausholen, schlagen. Danach feiert das ganze Büro. */
function* gong(a: Alltag, s: Szene, wer: Mensch, andere: Mensch[], ruf: string): Lauf {
  const g = a.plan.fest.gong
  const ort = a.plan.orte.find((o) => o.art === "gong")
  let mitte: { x: number; z: number } = wer
  if (g && ort) {
    mitte = g
    s.ort = g
    yield* a.alle([
      a.geh(wer, ort, { mit: "schlaegel", eile: 1.35 }),
      ...andere.map((m, i) => {
        const p = a.umringe(ort, andere.length + 1, 1.3, ort.blick + Math.PI / 2)[i]
        return p ? a.kommt(m, { ...p, blick: Math.atan2(g.x - p.x, g.z - p.z) }, 0.4 + i * 0.4) : a.warte(1)
      }),
    ])
    a.zeige(wer, "gong")
    wer.seit = 0
    yield* a.warte(0.9)
    a.wirkung.schlageGong()
    a.spruehe("stern", g.x, 0.95, g.z, 16)
    a.aufsehen(g, 1.2, 60, 4, [wer])
    yield* a.warte(0.7)
    wer.haelt = null
  }
  a.sage(wer, ruf, 3)
  a.feiere(mitte)
  yield* a.alle([wer, ...andere].map((m) => a.tu(m, "jubeln", 3.4)))
  for (const [i, m] of andere.entries()) if (i < 2 && abstand(m, wer) < 2.6) {
    a.drehe(wer, m)
    a.drehe(m, wer)
    yield* a.klatscheAb(wer, m)
  }
  yield* a.alle([wer, ...andere].map((m) => a.tu(m, "lachen", 1.8)))
}

function* geschafft(a: Alltag, s: Szene, m: Mensch, freunde: Mensch[]): Lauf {
  a.bild(m, "code")
  yield* a.tu(m, "tippen", 3)
  a.bild(m, "geschafft")
  yield* a.tu(m, "staunen", 1.6)
  m.platz = { ...m.tisch, sitz: undefined }
  a.melde(m, "🎉", 3)
  a.sage(m, "Es läuft!")
  a.aufsehen(m, 1.4, 7, 3, [m])
  yield* a.tu(m, "jubeln", 2.6)
  yield* gong(a, s, m, freunde, "Geschafft!")
}

/** Von der Idee zum Ergebnis: der längste Strang, er endet am Gong. */
function* idee(a: Alltag, s: Szene, m: Mensch, partner: Mensch, runde: Mensch[]): Lauf {
  yield* a.tu(m, "denken", 3)
  a.melde(m, "💡", 4)
  a.sage(m, "Moment mal …")
  yield* a.tu(m, "staunen", 1.8)
  yield* a.geh(m, a.neben(partner, m), { eile: 1.3 })
  a.drehe(partner, m)
  yield* a.spreche(m, "Ich hab da eine Idee!", partner)
  yield* a.spreche(partner, "Zeig mal.", m)
  const tafel = a.suche(m, "tafel")
  if (tafel) {
    a.nimm(m, tafel)
    s.ort = tafel
    const daneben = lokal(tafel, tafel.blick ? 0.75 : -0.75, -0.25)
    yield* a.alle([a.geh(m, tafel), a.kommt(partner, { ...daneben, blick: tafel.blick }, 0.6)])
    a.zeige(partner, "denken")
    yield* a.tu(m, "zeigen", 4.5)
    a.melde(partner, "❓")
    yield* a.spreche(partner, "Und wenn es viele sind?", m)
    yield* a.spreche(m, "Dann so herum!", partner)
    a.melde(partner, "💡")
    yield* a.alle([a.tu(partner, "zeigen", 3), a.tu(m, "klatschen", 3)])
  }
  const tv = a.plan.fest.fernseher
  yield* a.berate(s, [m, partner, ...runde], tv, 4)
  a.sage(m, "Los geht’s!")
  for (const r of runde) a.entlasse(r)
  // Zu zweit bauen, bis es läuft.
  s.ort = m.tisch
  yield* a.alle([a.heim(m), a.geh(partner, a.neben(m, partner))])
  a.bild(m, "entwurf")
  a.zeige(partner, "zeigen")
  yield* a.tu(m, "tippen", 5)
  a.bild(m, "code")
  a.zeige(partner, "zuhoeren")
  yield* a.tu(m, "tippen", 5)
  a.bild(m, "update")
  yield* a.alle([a.tu(m, "warten", 4), a.tu(partner, "warten", 4)])
  a.bild(m, "geschafft")
  yield* a.alle([a.tu(m, "jubeln", 2.2), a.tu(partner, "jubeln", 2.2)])
  yield* gong(a, s, m, [partner], "Es ist draußen!")
}

function* druckerstreik(a: Alltag, s: Szene, m: Mensch, hilfe: Mensch): Lauf {
  const d = a.plan.fest.drucker!
  const ort = a.plan.orte.find((o) => o.art === "drucker")!
  a.nimm(m, ort)
  yield* a.geh(m, ort)
  yield* a.tu(m, "bedienen", 2)
  a.spruehe("dampf", d.x, d.y + 0.1, d.z, 4)
  a.melde(m, "❗", 3)
  yield* a.tu(m, "ratlos", 3)
  a.sage(m, "Nicht schon wieder.")
  yield* a.tu(m, "klopfen", 2.4)
  a.spruehe("papier", d.x, d.y, d.z, 3)
  yield* a.tu(m, "ratlos", 2.6)
  a.schaue(hilfe, m, 3)
  a.sage(hilfe, "Ich komme!")
  const p = a.umringe(ort, 1, 0.85, ort.blick + Math.PI * 0.6)[0] ?? ort
  yield* a.geh(hilfe, { ...p, blick: Math.atan2(d.x - p.x, d.z - p.z) }, { eile: 1.3 })
  yield* a.spreche(hilfe, "Man muss nett zu ihm sein.", m)
  a.zeige(m, "warten")
  yield* a.tu(hilfe, "streicheln", 1.6)
  yield* a.tu(hilfe, "klopfen", 1.2)
  // Jetzt will er auf einmal alles drucken.
  a.zeige(m, "staunen")
  a.zeige(hilfe, "staunen")
  a.aufsehen(d, 1, 6, 4, [m, hilfe])
  for (let i = 0; i < 9; i++) {
    a.spruehe("papier", d.x, d.y + 0.05, d.z, 3)
    yield* a.warte(0.22)
  }
  const blaetter = a.umringe(d, 6, 0.75).map((q, i) => a.stelleHin("zettel", eben(q, 0.03), i * 1.3))
  a.sage(m, "Danke, reicht!")
  yield* a.alle([a.tu(m, "lachen", 2.4), a.tu(hilfe, "lachen", 2.4)])
  for (const [i, b] of blaetter.entries()) {
    const wer = i % 2 ? hilfe : m
    a.drehe(wer, b)
    yield* a.tu(wer, "streicheln", 0.9)
    a.dinge.delete(b)
  }
  a.drehe(m, hilfe)
  a.drehe(hilfe, m)
  yield* a.klatscheAb(m, hilfe)
  yield* a.alle([a.heim(m, "blatt"), a.heim(hilfe)])
  s.ort = m
}

/** Etwas zu essen kommt auf den Tisch, und wer mag, kommt dazu. */
function* tafelrunde(a: Alltag, s: Szene, m: Mensch, was: "kuchen" | "pizza", start: Platz, tisch: Punkt, texte: [string, string]): Lauf {
  yield* a.geh(m, start)
  if (was === "kuchen") yield* a.tu(m, "bedienen", 2)
  else {
    a.melde(m, "🔔")
    yield* a.tu(m, "greifen", 1)
  }
  const plaetze = a.umringe(tisch, 7, tisch.y < 0.6 ? 0.95 : 0.8)
  yield* a.geh(m, plaetze[0] ?? start, { mit: was })
  s.ort = tisch
  yield* a.tu(m, "greifen", 0.6)
  m.haelt = null
  const ding = a.stelleHin(was, tisch, 0.4)
  a.sage(m, texte[0], 3)
  a.melde(m, was === "kuchen" ? "🍰" : "🍕", 3)
  a.aufsehen(tisch, 1, 14, 3, [m])
  yield* a.tu(m, "winken", 1.6)
  const gaeste = a.hinzu(s, Math.min(6, plaetze.length - 1), tisch)
  const alle = [m, ...gaeste]
  yield* a.alle(gaeste.map(function* (g, i) {
    yield* a.kommt(g, plaetze[i + 1]!, i * 0.7)
    a.zeige(g, "klatschen")
  }))
  if (was === "kuchen") {
    // Kerzen auspusten.
    a.zeige(m, "pusten")
    m.seit = 0
    yield* a.warte(1.5)
    a.spruehe("dampf", ding.x, ding.y + 0.2, ding.z, 5)
    a.spruehe("konfetti", ding.x, ding.y + 0.3, ding.z, 45)
    yield* a.alle(alle.map((g) => a.tu(g, "jubeln", 2)))
    ding.art = "kuchenrest"
  }
  yield* a.alle(alle.map(function* (g, i) {
    yield* a.warte(i * 0.3)
    yield* a.tu(g, "greifen", 0.7)
    yield* a.tu(g, "essen", 9 + g.zufall() * 3, { mit: was === "kuchen" ? "stueck" : "pizzastueck" })
  }))
  const satt = alle[1] ?? m
  a.sage(satt, texte[1])
  yield* a.alle(alle.map((g, i) => a.tu(g, i % 2 ? "lachen" : "reden", 2.6)))
  a.dinge.delete(ding)
  for (const g of alle) g.haelt = null
}

function* paket(a: Alltag, s: Szene, m: Mensch, wem: Mensch, tuer: Platz): Lauf {
  const wartet = a.stelleHin("paket", { ...lokal(tuer, 0, -0.35), y: 0.03 }, Math.PI / 2)
  a.melde(m, "🔔")
  a.sage(m, "Es hat geklingelt!")
  yield* a.geh(m, { ...tuer, blick: tuer.blick + Math.PI })
  yield* a.tu(m, "streicheln", 1.2)
  a.dinge.delete(wartet)
  yield* a.geh(m, a.neben(wem, m), { mit: "paket" })
  s.ort = wem
  a.drehe(wem, m)
  yield* a.spreche(m, "Für dich!", wem)
  a.melde(wem, "❓")
  m.haelt = null
  wem.platz = { ...wem.tisch, sitz: undefined }
  const auf = { ...lokal({ ...wem.tisch.mitte, blick: wem.tisch.blick }, 0.32, 0), y: wem.tisch.mitte.y }
  const kiste = a.stelleHin("paket", auf, wem.tisch.blick)
  a.schaue(m, auf, 9)
  a.schaue(wem, auf, 9)
  yield* a.tu(wem, "bedienen", 2.6)
  kiste.art = "karton"
  a.spruehe("stern", auf.x, auf.y + 0.35, auf.z, 14)
  yield* a.alle([a.tu(wem, "staunen", 1.6), a.tu(m, "klatschen", 1.6)])
  const alte = [...a.dinge].filter((d) => d.art === "ente" && abstand(d, wem.tisch.mitte) < 0.9)
  for (const d of alte) a.dinge.delete(d)
  a.stelleHin("ente", { ...lokal({ ...wem.tisch.mitte, blick: wem.tisch.blick }, -0.6, 0.12), y: wem.tisch.mitte.y }, wem.tisch.blick + Math.PI - 0.4)
  yield* a.spreche(wem, "Eine Ente!", m)
  a.spruehe("herz", wem.x, 1.75, wem.z, 3)
  yield* a.alle([a.tu(wem, "lachen", 2.4), a.tu(m, "lachen", 2.4)])
  wem.platz = wem.tisch
  // Der leere Karton landet auf dem Boden. Lange bleibt er nicht leer.
  a.dinge.delete(kiste)
  const wohin = a.umringe(m, 1, 0.9)[0] ?? m.platz!
  yield* a.geh(m, a.umringe(wohin, 1, 0.55)[0] ?? wohin, { mit: "karton" })
  a.drehe(m, wohin)
  yield* a.tu(m, "streicheln", 0.8, { mit: null })
  const leer = a.stelleHin("karton", eben(wohin, 0), 0.3)
  a.entlasse(wem)
  const k = a.katze
  if (k) {
    k.lauf = null
    s.ort = wohin
    yield* a.bis(() => k.y > 0.04 && abstand(k, wohin) < 0.1, 25)
    a.schaue(m, eben(wohin, 0.3), 5)
    a.melde(m, "😍")
    a.spruehe("herz", wohin.x, 0.6, wohin.z, 3)
    yield* a.tu(m, "streicheln", 3.4)
    yield* a.heim(m)
    yield* a.warte(14)
  } else yield* a.warte(3)
  a.dinge.delete(leer)
}

function* katzeAufDerTastatur(a: Alltag, s: Szene, m: Mensch): Lauf {
  const k = a.katze!
  k.weg = []
  k.lauf = (function* (): Lauf {
    const t = { ...m.tisch.mitte, blick: m.tisch.blick }
    yield* a.katzeGeht(k, lokal(t, 1, 0))
    yield* a.katzeSpringt(k, { ...lokal(t, 0.12, -0.12), y: m.tisch.mitte.y + 0.02 })
    k.blick = m.tisch.blick + Math.PI / 2
    k.lage = "liegt"
    k.tippt = true
    yield* a.warte(12)
    k.tippt = false
    yield* a.katzeGeht(k, a.netz.freierPunkt(a.zufall))
  })()
  yield* a.bis(() => k.tippt, 30)
  s.ort = m
  if (!k.tippt) return
  a.bild(m, "salat")
  a.melde(m, "😱")
  a.sage(m, "Nicht auf die Tastatur!")
  yield* a.tu(m, "staunen", 2.2, { schaut: eben(k, 0.9) })
  a.aufsehen(m, 1, 5, 4, [m])
  yield* a.tu(m, "ratlos", 2.4)
  k.schnurrt = 5
  a.spruehe("herz", k.x, 1.1, k.z, 4)
  yield* a.tu(m, "streicheln", 3.6, { schaut: eben(k, 0.9) })
  a.sage(m, "Na gut. Fünf Minuten.")
  yield* a.tu(m, "lachen", 2.6)
  yield* a.bis(() => !k.tippt, 12)
  a.bild(m, "code")
  yield* a.tu(m, "tippen", 3)
}

function* papierflieger(a: Alltag, s: Szene, von: Mensch, an: Mensch): Lauf {
  let [wirft, faengt] = [von, an]
  for (const m of [von, an]) m.platz = { ...m.tisch, sitz: undefined }
  yield* a.tu(von, "bedienen", 2, { mit: "blatt" })
  for (let runde = 0; runde < 3; runde++) {
    wirft.haelt = "flieger"
    a.drehe(wirft, faengt)
    a.drehe(faengt, wirft)
    a.schaue(wirft, faengt, 4)
    if (runde === 0) {
      a.sage(wirft, "Achtung, Luftpost!")
      yield* a.warte(1.4)
    }
    a.zeige(wirft, "werfen")
    wirft.seit = 0
    yield* a.warte(0.72)
    wirft.haelt = null
    const f = a.stelleHin("flieger", { x: wirft.x, y: 1.4, z: wirft.z }, Math.atan2(faengt.x - wirft.x, faengt.z - wirft.z))
    a.zeige(faengt, "fangen")
    // Beim letzten Mal dreht der Flieger ab und landet bei jemand anderem.
    const ziel = runde < 2 ? faengt : (a.freie(4, faengt).find((m) => m !== faengt) ?? faengt)
    yield* fliege(a, f, wirft, ziel, runde)
    a.dinge.delete(f)
    if (ziel === faengt) faengt.haelt = "flieger"
    else {
      const [getroffen] = a.hinzu(s, 1, ziel)
      if (getroffen) {
        s.ort = getroffen
        a.melde(getroffen, "❗")
        yield* a.tu(getroffen, "staunen", 1.2)
        a.schaue(getroffen, faengt, 3)
        a.sage(getroffen, "Hey!")
        yield* a.alle([von, an, getroffen].map((m) => a.tu(m, "lachen", 2.6)))
      }
      break
    }
    a.zeige(wirft, "klatschen")
    yield* a.warte(0.9)
    ;[wirft, faengt] = [faengt, wirft]
  }
  for (const m of [von, an]) {
    m.haelt = null
    m.platz = m.tisch
  }
}

function* fliege(a: Alltag, f: Ding, von: Mensch, nach: { x: number; z: number }, runde: number): Lauf {
  const start = { x: f.x, y: f.y, z: f.z }
  const weit = Math.hypot(nach.x - start.x, nach.z - start.z)
  const dauer = Math.max(1, weit / 2.6)
  const seite = (runde % 2 ? 1 : -1) * weit * 0.14
  const quer = lokal({ x: 0, z: 0, blick: Math.atan2(nach.x - start.x, nach.z - start.z) }, 1, 0)
  const ort = (t: number) => {
    const b = Math.sin(t * Math.PI)
    return { x: start.x + (nach.x - start.x) * t + quer.x * seite * b, y: start.y + (1.35 - start.y) * t + b * (0.5 + weit * 0.08), z: start.z + (nach.z - start.z) * t + quer.z * seite * b }
  }
  const ab = a.zeit
  while (a.zeit < ab + dauer) {
    const t = (a.zeit - ab) / dauer
    const [p, q] = [ort(t), ort(t + 0.03)]
    Object.assign(f, p, { blick: Math.atan2(q.x - p.x, q.z - p.z), neigung: -Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z)) })
    a.schaue(von, p, 0.3)
    yield
  }
}

/** Aufstellung wie im Kurs: eine Person vorn, die anderen in zwei Reihen versetzt dahinter. */
const reihen = (mitte: { x: number; z: number }, anzahl: number): Platz[] =>
  Array.from({ length: anzahl }, (_, i) => {
    const reihe = i === 0 ? 0 : i < 4 ? 1 : 2
    const quer = i === 0 ? 0 : reihe === 1 ? i - 2 : (i - 4.5) * 1
    return { ...lokal({ ...mitte, blick: VORN }, quer * 0.95, 0.9 - reihe * 0.95), blick: VORN }
  })

function* bewegungspause(a: Alltag, s: Szene, leute: Mensch[], mitte: { x: number; z: number }): Lauf {
  const plaetze = reihen(mitte, leute.length)
  a.sage(leute[0]!, "Kurz strecken?", 3)
  yield* a.tu(leute[0]!, "strecken", 2.6)
  s.ort = mitte
  yield* a.alle(leute.map((m, i) => a.kommt(m, plaetze[i]!, i * 0.6)))
  yield* a.alle(leute.map((m) => a.tu(m, "dehnen", 24)))
  yield* a.alle(leute.map((m) => a.tu(m, "klatschen", 2)))
}

function* tanz(a: Alltag, s: Szene, m: Mensch, box: Punkt & { blick: number }): Lauf {
  const vorn = { ...lokal(box, 0, 0.75), blick: box.blick + Math.PI }
  yield* a.geh(m, vorn, { mit: "lautsprecher" })
  yield* a.tu(m, "greifen", 0.8, { mit: null })
  const kasten = a.stelleHin("lautsprecher", box, box.blick)
  const flaeche = a.umringe(lokal(box, 0, 2.3), 7, 0.9)
  s.ort = flaeche[0] ?? vorn
  a.sage(m, "Mein Lied!")
  const noten = function* (): Lauf {
    for (let i = 0; i < 24; i++) {
      a.spruehe("note", box.x, box.y + 0.4, box.z + 0.1, 1)
      yield* a.warte(0.9)
    }
  }
  const taenzer = function* (g: Mensch, p: Platz, nach: number, dauer: number): Lauf {
    yield* a.kommt(g, p, nach)
    yield* a.tu(g, "tanzen", dauer)
  }
  const laeufe: Lauf[] = [noten()]
  if (flaeche[0]) laeufe.push(taenzer(m, { ...flaeche[0], blick: 0.6 }, 0, 18))
  laeufe.push((function* (): Lauf {
    yield* a.warte(3.5)
    const mit = a.hinzu(s, Math.min(5, flaeche.length - 1), box)
    yield* a.alle(mit.map((g, i) => taenzer(g, { ...flaeche[i + 1]!, blick: 0.6 + (i % 3) - 1 }, i * 1.3, 13 - i * 1.3)))
    yield* a.alle(mit.map((g) => a.tu(g, "klatschen", 1.6)))
  })())
  yield* a.alle(laeufe)
  a.dinge.delete(kasten)
}

function* verschuettet(a: Alltag, s: Szene, m: Mensch, hilfe: Mensch): Lauf {
  const ort = a.suche(m, "kaffee")!
  a.nimm(m, ort)
  yield* a.geh(m, ort)
  yield* a.bruehe(m, a.plan.fest.maschine!)
  a.gibFrei(m)
  const wo = { ...(a.umringe(ort, 1, 1.4, VORN)[0] ?? ort), blick: VORN + 1.1 }
  yield* a.geh(m, wo)
  s.ort = wo
  m.haelt = "leeretasse"
  const p = lokal(m, 0, 0.42)
  const pfuetze = a.stelleHin("pfuetze", eben(p, 0.03), 0.4)
  a.spruehe("tropfen", p.x, 0.7, p.z, 14)
  a.melde(m, "😳", 3)
  a.sage(m, "Hoppla!")
  a.aufsehen(m, 1, 6, 3, [m])
  yield* a.tu(m, "staunen", 2.4)
  a.sage(hilfe, "Lappen kommt!")
  const da = a.umringe(p, 1, 0.6, VORN)[0] ?? wo
  yield* a.geh(hilfe, da, { mit: "lappen", eile: 1.4 })
  yield* a.tu(hilfe, "streicheln", 3.4)
  a.dinge.delete(pfuetze)
  yield* a.spreche(m, "Du bist ein Schatz.", hilfe)
  a.spruehe("herz", hilfe.x, 1.8, hilfe.z, 2)
  yield* a.alle([a.tu(m, "lachen", 2), a.tu(hilfe, "lachen", 2)])
}

function* tischtennis(a: Alltag, s: Szene, x: Mensch, y: Mensch): Lauf {
  const orte = a.plan.orte.filter((o) => o.art === "tischtennis")
  a.nimm(x, orte[0]!)
  a.nimm(y, orte[1]!)
  s.ort = orte[0]!
  yield* a.alle([a.geh(x, orte[0]!, { mit: "schlaeger" }), a.kommt(y, orte[1]!, 0.5, "schlaeger")])
  // Beide schlagen gegengleich, dafür läuft ihre Uhr im selben Takt.
  y.takt = x.takt
  x.art = 0
  y.art = Math.PI
  a.zeige(x, "tischtennis")
  a.zeige(y, "tischtennis")
  a.spiel = [x, y]
  yield* a.warte(4)
  const mitte = { x: (x.x + y.x) / 2, z: (x.z + y.z) / 2 }
  const seiten = [1.35, -1.35].flatMap((dx) => [-0.7, 0, 0.7].map((dz) => ({ x: mitte.x + dx, z: mitte.z + dz, blick: dx > 0 ? -Math.PI / 2 : Math.PI / 2 }))).filter((p) => a.netz.begehbar(p.x, p.z))
  const fans = a.hinzu(s, Math.min(4, seiten.length), mitte)
  for (let satz = 0; satz < 3; satz++) {
    if (!satz) yield* a.alle(fans.map((f, i) => a.kommt(f, seiten[i]!, i * 0.6)))
    for (const f of fans) a.zeige(f, "zuhoeren")
    yield* a.warte(3.5)
    for (const f of fans) a.zeige(f, satz % 2 ? "klatschen" : "staunen")
    yield* a.warte(1.6)
  }
  a.spiel = null
  const [siegt, zweite] = a.zufall() < 0.5 ? [x, y] : [y, x]
  a.sage(siegt, "Ja!")
  a.melde(siegt, "🏆", 3)
  a.spruehe("konfetti", siegt.x, 1.3, siegt.z, 40)
  yield* a.alle([a.tu(siegt, "jubeln", 2.8), a.tu(zweite, "ratlos", 2.8), ...fans.map((f) => a.tu(f, "klatschen", 2.8))])
  const treff = { x: mitte.x + 0.95, z: mitte.z }
  yield* a.alle([a.geh(siegt, { ...treff, z: treff.z - 0.4, blick: 0 }), a.geh(zweite, { ...treff, z: treff.z + 0.4, blick: Math.PI })])
  yield* a.klatscheAb(siegt, zweite)
  yield* a.spreche(zweite, "Morgen Revanche.", siegt)
}

function* fremderBildschirm(a: Alltag, m: Mensch, hilfe: Mensch): Lauf {
  a.bild(m, "salat")
  a.melde(m, "❓", 3)
  yield* a.tu(m, "ratlos", 3)
  a.schaue(m, hilfe, 3)
  a.sage(m, "Kannst du mal schauen?")
  yield* a.tu(m, "reden", 2)
  yield* a.geh(hilfe, a.neben(m, hilfe))
  a.schaue(hilfe, m.tisch.mitte, 12)
  yield* a.tu(hilfe, "denken", 2.6)
  yield* a.spreche(hilfe, "Schon mal neu gestartet?", m)
  a.bild(m, "aus")
  yield* a.tu(m, "bedienen", 2)
  a.bild(m, "update")
  yield* a.alle([a.tu(m, "warten", 4.5), a.tu(hilfe, "warten", 4.5)])
  a.bild(m, "zahlen")
  a.melde(m, "😮")
  yield* a.tu(m, "staunen", 1.4)
  yield* a.spreche(m, "Das war’s?!", hilfe)
  yield* a.alle([a.tu(m, "lachen", 2.2), a.tu(hilfe, "lachen", 2.2)])
  a.drehe(m, hilfe)
  yield* a.klatscheAb(m, hilfe)
}

export const GESCHICHTEN: Geschichte[] = [
  {
    name: "geschafft",
    leute: 1,
    beginne(a) {
      const [m, ...freunde] = a.freie(1).flatMap((x) => [x, ...a.freie(4, x).filter((y) => y !== x)])
      if (!m) return false
      a.spiele(this.name, "Da ist etwas gelungen", [m, ...freunde], m, (s) => geschafft(a, s, m, freunde))
      return true
    },
  },
  {
    name: "idee",
    leute: 3,
    beginne(a) {
      const [m] = a.freie(1)
      if (!m) return false
      const [partner, ...runde] = a.freie(4, m).filter((x) => x !== m)
      if (!partner) return false
      a.spiele(this.name, "Jemand hat eine Idee", [m, partner, ...runde], m, function* (s) {
        // Die Runde kommt erst zur Besprechung dazu und arbeitet bis dahin weiter.
        for (const r of runde) a.zeige(r, "tippen")
        yield* idee(a, s, m, partner, runde)
      })
      return true
    },
  },
  {
    name: "drucker",
    leute: 2,
    beginne(a) {
      const d = a.plan.fest.drucker
      const [m, hilfe] = d ? a.freie(2, d) : []
      if (!d || !m || !hilfe || !frei(a, m, "drucker")) return false
      a.spiele(this.name, "Der Drucker streikt", [m, hilfe], d, (s) => druckerstreik(a, s, m, hilfe))
      return true
    },
  },
  {
    name: "kuchen",
    leute: 2,
    beginne(a) {
      const tisch = a.plan.fest.sofatisch
      const schrank = a.plan.orte.find((o) => o.art === "kuehlschrank")
      const [m] = schrank ? a.freie(1, schrank) : []
      if (!tisch || !schrank || !m) return false
      a.spiele(this.name, "Es gibt Kuchen", [m], schrank, (s) => tafelrunde(a, s, m, "kuchen", schrank, tisch, ["Kuchen für alle!", "Wer hat den gebacken?"]))
      return true
    },
  },
  {
    name: "pizza",
    leute: 2,
    beginne(a) {
      const tuer = a.plan.fest.tuer
      const tisch = [...a.plan.platten.values()][0]
      const [m] = tuer ? a.freie(1, tuer) : []
      if (!tuer || !tisch || !m) return false
      a.spiele(this.name, "Die Pizza ist da", [m], tuer, (s) => tafelrunde(a, s, m, "pizza", { ...tuer, blick: tuer.blick + Math.PI }, tisch, ["Pizza ist da!", "Noch jemand Rand?"]))
      return true
    },
  },
  {
    name: "paket",
    leute: 2,
    beginne(a) {
      const tuer = a.plan.fest.tuer
      const [m] = tuer ? a.freie(1, tuer) : []
      const wem = a.freie(12).find((x) => x !== m)
      if (!tuer || !m || !wem) return false
      a.spiele(this.name, "Ein Paket ist angekommen", [m, wem], tuer, (s) => paket(a, s, m, wem, tuer))
      return true
    },
  },
  {
    name: "katze",
    leute: 1,
    beginne(a) {
      const [m] = a.katze ? a.freie(1, a.katze) : []
      if (!a.katze || !m) return false
      a.spiele(this.name, "Die Katze hat etwas vor", [m], a.katze, (s) => {
        a.zeige(m, "tippen")
        return katzeAufDerTastatur(a, s, m)
      })
      return true
    },
  },
  {
    name: "flieger",
    leute: 2,
    beginne(a) {
      const [m] = a.freie(1)
      if (!m) return false
      const an = a.freie(9, m).find((x) => x !== m && abstand(x, m) > 2.2 && abstand(x, m) < 9)
      if (!an) return false
      a.spiele(this.name, "Papierflieger im Anflug", [m, an], m, (s) => papierflieger(a, s, m, an))
      return true
    },
  },
  {
    name: "pause",
    leute: 3,
    beginne(a) {
      const [m] = a.freie(1)
      if (!m) return false
      const leute = [m, ...a.freie(7, m).filter((x) => x !== m)].slice(0, 6)
      const mitte = Array.from({ length: 60 }, () => a.netz.freierPunkt(a.zufall))
        .filter((p) => reihen(p, leute.length).every((q) => a.netz.begehbar(q.x, q.z)))
        .sort((x, y) => abstand(x, m) - abstand(y, m))[0]
      if (!mitte) return false
      a.spiele(this.name, "Kurze Bewegungspause", leute, m, (s) => bewegungspause(a, s, leute, mitte))
      return true
    },
  },
  {
    name: "tanz",
    leute: 2,
    beginne(a) {
      const box = a.plan.fest.lautsprecher
      const [m] = box ? a.freie(1, box) : []
      if (!box || !m) return false
      a.spiele(this.name, "Jemand macht Musik an", [m], box, (s) => tanz(a, s, m, box))
      return true
    },
  },
  {
    name: "verschuettet",
    leute: 2,
    beginne(a) {
      const maschine = a.plan.fest.maschine
      const [m, hilfe] = maschine ? a.freie(2, maschine) : []
      if (!maschine || !m || !hilfe || !frei(a, m, "kaffee")) return false
      a.spiele(this.name, "Kaffee auf dem Boden", [m, hilfe], maschine, (s) => {
        a.zeige(hilfe, "tippen")
        return verschuettet(a, s, m, hilfe)
      })
      return true
    },
  },
  {
    name: "tischtennis",
    leute: 2,
    beginne(a) {
      const ort = a.plan.orte.find((o) => o.art === "tischtennis")
      const [x, y] = ort ? a.freie(6, ort).sort(() => a.zufall() - 0.5) : []
      if (!ort || !x || !y) return false
      a.spiele(this.name, "Tischtennis, es wird spannend", [x, y], ort, (s) => tischtennis(a, s, x, y))
      return true
    },
  },
  {
    name: "neustart",
    leute: 2,
    beginne(a) {
      const [m] = a.freie(1)
      const hilfe = m && a.freie(3, m).find((x) => x !== m)
      if (!m || !hilfe) return false
      a.spiele(this.name, "Ein Rechner will nicht", [m, hilfe], m, () => {
        a.zeige(hilfe, "tippen")
        return fremderBildschirm(a, m, hilfe)
      })
      return true
    },
  },
]

const frei = (a: Alltag, m: Mensch, art: "drucker" | "kaffee") => !!a.suche(m, art)
