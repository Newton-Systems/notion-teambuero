# Teambüro für Notion

Euer Team als kleine Figuren in einem 3D-Büro, direkt auf einer Notion-Seite. Alle arbeiten, holen Kaffee,
gießen Pflanzen, plaudern und räumen auf. Und jede Person baut sich ihren eigenen Avatar.

![Ein Büro mit farbigen Flächen für fünf Abteilungen und zwölf Figuren](docs/vorschau.jpg)

## Das kannst du damit machen

- **Zusehen:** Tippen, telefonieren, besprechen, lesen, fegen, Tischtennis spielen. Dazwischen
  besuchen sich die Figuren am Tisch und unterhalten sich in Sprechblasen.
- **Kennenlernen:** Klick auf eine Figur. Sie winkt, die Kamera läuft mit, und eine Karte zeigt Position,
  Abteilung und ein paar Worte über die Person.
- **Avatar gestalten:** Gesicht, Haare, Bart, Kleidung, Brille, Kopfbedeckung, Schmuck, Statur, Hörgerät und Rollstuhl.
  Jede Auswahl siehst du vorher an deiner eigenen Figur. „Würfeln“ überrascht dich.
- **Finden:** Die Suche kennt Namen, Positionen und Abteilungen.
- **Umsehen:** ziehen zum Verschieben, zwei Finger oder Strg/⌘ und Mausrad zum Zoomen.

Das Büro wächst mit: Jede Abteilung bekommt eine eigene Fläche und jede Person einen Tisch. Das Licht folgt der
Uhrzeit, abends gehen die Lampen an. Und irgendwo läuft eine Katze herum.

| Avatar-Baukasten | Am Handy |
| --- | --- |
| ![Baukasten mit großer Figur und Auswahl der Frisuren](docs/baukasten.jpg) | ![Büro im Hochformat](docs/mobil.jpg) |

**Kein Kontrollwerkzeug:** Was die Figuren tun, ist erfunden. Der Block weiß nicht, wer gerade online ist oder
arbeitet, und zeigt es auch nicht.

## Einrichten mit der Notion-KI

Du brauchst dafür kein Terminal, keine Zugangsschlüssel und keine Verbindungen.

**Voraussetzung:** ein Workspace mit Business- oder Enterprise-Plan, in dem Workers aktiviert sind und du Workers
erstellen darfst. Das Bauen mit der Notion-KI verbraucht Notion-Credits.

1. Öffne eine leere, private Notion-Seite, tippe `/custom` und wähle **Custom block**.
2. Wähle **Build new custom UI**. Rechts öffnet sich die Notion-KI.
3. Kopiere den [Einrichtungs-Prompt](PROMPTS.md#1-einrichten-mit-der-notion-ki) hinein.
4. Die KI fragt, auf welche Seite der Block soll und ob ihr schon eine Team-Datenbank habt. Danach richtet sie
   alles ein. Beim ersten Öffnen fragt Notion, ob der Block Mitglieder und Datenbank lesen darf.

Custom Blocks sind bei Notion noch in der Beta. Namen und Menüs können sich ändern.

<details>
<summary><b>Alternative: mit einem Coding-Agenten oder von Hand</b></summary>

Für Claude Code, Codex oder Cursor gibt es einen [eigenen Prompt](PROMPTS.md#2-einrichten-mit-einem-coding-agenten).

Von Hand brauchst du [Node.js](https://nodejs.org) 24 oder neuer:

```bash
npm install -g ntn
ntn login
ntn workers new teambuero --template https://github.com/Newton-Systems/notion-teambuero
cd teambuero
npm install
npm run dev                              # Vorschau mit Beispielpersonen
ntn workers deploy --name teambuero      # in deinen Workspace bringen
```

Tippe dann auf einer Notion-Seite `/teambuero` und wähle in den Einstellungen des Blocks unter **Data access**
eure Datenbank.

</details>

## Wer im Büro steht

Alle Mitglieder deines Workspace erscheinen von allein. Eine Datenbank braucht es erst, damit Avatare, Abteilungen
und Angaben gespeichert werden. Nur der Titel ist Pflicht, die Namen der Spalten sind frei.

| Im Block | Typ in Notion | Wofür |
| --- | --- | --- |
| Name | Titel | Name der Person |
| Person | Person | verbindet die Zeile mit dem Mitglied. Ohne sie zählt der gleiche Name |
| Abteilung | Auswahl | farbige Fläche im Büro, in der Reihenfolge der Auswahl |
| Position | Text | steht auf der Karte |
| Über mich | Text | steht auf der Karte |
| Avatar | Text | hier speichert der Baukasten. Nicht von Hand ändern |
| Mitgliedschaft | Auswahl | freiwillig: Wer hier „Gast“ oder „Deaktiviert“ hat, erscheint nicht |

- Eine Zeile legt der Block selbst an, sobald jemand zum ersten Mal den eigenen Avatar speichert.
- Eine Zeile ohne Person wird auch zur Figur. So holst du Freie, Neue vor dem ersten Tag oder den Bürohund dazu.
- Wer noch nichts gestaltet hat, bekommt einen erwürfelten Avatar, der immer gleich bleibt.

## Gut zu wissen

- **Wer darf was:** Im Block ändert jede Person nur sich selbst, dazu Figuren ohne Notion-Konto. Das ist eine Regel
  der Oberfläche. Wer die Datenbank bearbeiten darf, kann dort alles ändern.
- **Freigabe:** Damit alle ihren Avatar speichern können, brauchen sie Bearbeitungsrechte für die Datenbank.
- **Menge:** Der Grundriss ist mit bis zu 250 Personen durchgerechnet. Notion liefert höchstens 999 Zeilen.
- **Tasten:** Pfeile verschieben, `+` und `-` zoomen, `0` zeigt alles, Esc schließt.
- **Bewegung:** Ist im Betriebssystem „Bewegung reduzieren“ an, steht das Bild still.
- **Technik:** Der Block zeichnet mit WebGL 2. Fehlt es, siehst du statt des Büros die Personenliste.

## Anpassen

Titel, Gespräche, Katze, Tageslicht und wer erscheinen soll stehen in
[`config.ts`](blocks/teambuero/src/config.ts). Fertige Prompts dafür findest du in [PROMPTS.md](PROMPTS.md).

## Wenn etwas nicht klappt

| Problem | Lösung |
| --- | --- |
| „Custom block“ fehlt im Menü | Plan prüfen und die Person fragen, die den Workspace verwaltet, ob Workers aktiviert sind. |
| Alle stehen auf einer Fläche „Team“ | Unter **Data access** die Spalte „Abteilung“ zuordnen und füllen. |
| „Avatar gestalten“ fehlt | Unter **Data access** die Datenbank sowie „Avatar“ und „Person“ zuordnen. |
| „Nicht gespeichert“ | Die Person braucht Bearbeitungsrechte für die Datenbank. |
| Jemand steht doppelt da | In der Zeile die Person verknüpfen. |
| Testkonto oder Ehemalige im Büro | Name in `config.ts` unter `ausblenden` eintragen oder „Mitgliedschaft“ setzen. |

## Datenschutz

Der Block liest Namen und Profilbild-Adressen der Mitglieder und die verbundene Datenbank, keine E-Mail-Adressen. Er
schreibt nur in diese Datenbank und sendet nichts an andere Dienste. Welche Rechte er anfordert, steht unter `grants`
in [`src/index.ts`](src/index.ts).

## Lizenz

Alle Rechte vorbehalten, siehe [LICENSE](LICENSE). Fremde Bausteine stehen in [THIRD-PARTY.md](THIRD-PARTY.md). Dieses
Projekt steht in keiner Verbindung zu Notion Labs, Inc.
