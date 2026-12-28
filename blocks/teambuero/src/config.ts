/** Hier passt du den Block an. Alles Weitere steht in AGENTS.md. */
export const CONFIG = {
  /** Steht oben links. */
  titel: "Teambüro",

  /** "alle" zeigt jedes Mitglied des Workspace. "eingetragene" zeigt nur Personen mit einer Zeile in der Datenbank. */
  mitglieder: "alle" as "alle" | "eingetragene",

  /** Namen, die nicht im Büro erscheinen sollen, zum Beispiel Testkonten. */
  ausblenden: [] as string[],

  /** Wer in der Spalte „Mitgliedschaft“ einen dieser Werte hat, erscheint nicht. Groß und klein ist egal. */
  ohneMitgliedschaft: ["Guest", "Gast", "Deactivated", "Deaktiviert"],

  /** "eigene" lässt jede Person im Block nur sich selbst ändern. "alle" erlaubt es bei jedem. */
  aendern: "eigene" as "eigene" | "alle",

  /** So heißt die Fläche für Personen ohne Abteilung. */
  ohneAbteilung: "Team",

  /** Licht nach Uhrzeit: morgens hell, abends warm, nachts mit Lampen. */
  tageslicht: true,

  /** Die Bürokatze. */
  katze: true,

  /** Kleine Handlungsstränge, zum Beispiel Kuchen, Tischtennis oder ein streikender Drucker. */
  geschichten: true,

  /** Was in Sprechblasen steht, wenn sich zwei unterhalten. Eine leere Liste schaltet die Blasen ab. */
  gespraeche: [
    ["Kaffee?", "Immer."],
    ["Hast du kurz Zeit?", "Klar, was gibt’s?"],
    ["Wer hat die Pflanzen gegossen?", "Heute ich."],
    ["Schönes Wochenende gehabt?", "Ja, viel zu kurz."],
    ["Die Katze saß wieder auf der Tastatur.", "Sie hat gute Ideen."],
    ["Gehen wir nachher zusammen essen?", "Gern, um halb eins."],
    ["Ich hab’s gefunden!", "Wo war es?", "Genau da, wo es hingehört."],
    ["Revanche beim Tischtennis?", "Jederzeit."],
    ["Es riecht nach Kuchen.", "In der Küche steht welcher."],
    ["Danke für deine Hilfe gestern.", "Sehr gern."],
  ],
}
