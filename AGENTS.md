# AGENTS.md

Hinweise für Coding-Agenten (Claude Code, Codex, Cursor und andere).

## Was das ist

„Teambüro“ ist ein Notion Custom Block: ein 3D-Büro, in dem die Mitglieder des Workspace als Figuren arbeiten, dazu ein
Baukasten für den eigenen Avatar. Die Oberfläche liegt in `blocks/teambuero/`, angemeldet wird sie in `src/index.ts`. Es
gibt keinen Sync, keinen API-Zugang und keinen fremden Dienst. Das soll so bleiben, damit andere den Block ohne
Technikwissen nutzen können.

Meist sollst du den Block **einrichten** oder **an eine vorhandene Datenbank anpassen**. Sprich mit der Person in ihrer
Sprache und erkläre Fachbegriffe kurz. Frag vor dem Einrichten nach Zielseite, vorhandener Team-Datenbank und Abteilungen
und warte auf die Antwort. Der Ablauf steht in `PROMPTS.md`.

## Was den Block ausmacht

Erhalte diese Punkte bei jeder Änderung und denk neue Funktionen ebenso zu Ende:

- **Idee:** ein lebendiges Puppenhaus. Rundliche Figuren mit großem Kopf, matte warme Farben, Blick schräg von oben.
- **Handlungen:** zusehen, Person anklicken (sie winkt, die Kamera folgt), suchen, Avatar gestalten, eigene Angaben ändern.
- **Alle sind immer beschäftigt:** Tätigkeiten sind erfunden. Nie anzeigen oder andeuten, wer wirklich online ist oder arbeitet.
- **Avatare für alle:** Hauttöne, Haare, Kopfbedeckungen und Rollstuhl gehören zur Grundausstattung. Nichts davon wird an ein
  Geschlecht gebunden. Zufällige Avatare tragen keine religiösen Zeichen und keinen Rollstuhl, das wählt jede Person selbst.
- **Kleinigkeiten:** Wanduhr und Licht folgen der Uhrzeit, die Katze schnurrt beim Anklicken, beim Tischtennis fliegt ein Ball.

## Zuerst lesen

Custom Blocks sind in der Beta. Verlass dich nicht auf dein Vorwissen, sondern lies nach `npm install`:

- `node_modules/@notionhq/workers/skills/custom-blocks/SKILL.md`: Anmeldung, Rechte, Grenzen, Deploy
- `node_modules/@notionhq/custom-blocks/README.md` und der Ordner `docs/` daneben: SDK
- `node_modules/@notionhq/custom-blocks-dev-shell/docs/`: Beispieldaten

## Befehle

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | Vorschau mit Beispieldaten |
| `npm run check` | Typen und Build prüfen |
| `ntn workers availability --json` | Prüfen, ob der Workspace Custom Blocks erlaubt |
| `ntn workers deploy --name teambuero` | Erster Deploy. Spätere Deploys ohne `--name` |
| `ntn workers customblocks make --key teambuero --target <Seite>` | Block auf einer Seite einfügen |

## Dateien in `blocks/teambuero/src/`

| Datei | Inhalt |
| --- | --- |
| `config.ts` | Titel, wer erscheint, wer was ändern darf, Gespräche, Katze, Tageslicht |
| `useTeam.ts`, `team.ts` | Mitglieder und Zeilen lesen, zusammenführen, speichern |
| `App.tsx`, `Buero.tsx` | Ladezustand, Oberfläche rund um das Büro |
| `Karte.tsx`, `Liste.tsx`, `Baukasten.tsx` | Karte einer Person, Suche, Avatar-Baukasten |
| `avatar.ts` | Alle Auswahlmöglichkeiten, Würfeln, Umwandlung in Text und zurück |
| `figur.ts` | Baut die Figur aus einfachen Formen |
| `grundriss.ts`, `moebel.ts` | Räume, Tische, Wegenetz, Möbel |
| `alltag.ts`, `requisiten.ts` | Was die Figuren tun, was sie in der Hand halten, die Katze |
| `buehne.ts`, `tageslicht.ts` | Zeichnen, Kamera, Eingaben, Namensschilder, Licht |
| `atelier.ts` | Porträts und Vorschaubilder für den Baukasten |
| `bau.ts`, `stil.ts` | Formen zusammenfügen, Farben |

## Benötigte Daten

| Schlüssel | Spaltentyp | Zugriff |
| --- | --- | --- |
| `people.title` | Titel, Pflicht | lesen, anlegen |
| `people.person` | Person | lesen, anlegen |
| `people.department` | Auswahl | lesen, ändern |
| `people.role` | Text | lesen, ändern |
| `people.about` | Text | lesen, ändern |
| `people.avatar` | Text, `schlüssel=wert` mit Leerzeichen getrennt | lesen, ändern |
| `people.membership` | Auswahl | lesen |

Dazu kommen die Mitglieder des Workspace über `listUsers()` (Recht `user.read`). Das klappt auch ohne Datenbank, dann lässt
sich nur nichts speichern. Ob sich Notions eigenes People-Verzeichnis verbinden lässt, ist ungeprüft.

Nutze vorhandene Datenbanken und Spalten der Person. Zugeordnet wird in den Block-Einstellungen unter **Data access** oder
über die Notion API. Eine neue Spalte oder Datenbank legst du nur nach Rückfrage an.

## Regeln

- Vor dem ersten Deploy und vor jeder Änderung an einer Datenbank das Okay der Person einholen. Ein Deploy ändert den Block
  auf allen Seiten, die ihn nutzen.
- Im Code nur Schlüssel verwenden, nie IDs aus Notion. Unter `grants` nur Rechte, die der Block wirklich braucht.
- Kommt eine Spalte dazu: `src/index.ts`, `data/worker_people.json` und die Tabelle oben anpassen.
- Außer dem Titel darf jede Spalte fehlen, auch die ganze Datenbank. Der Block muss dann trotzdem funktionieren.
- Werte in `avatar.ts` nie umbenennen oder entfernen, sie stehen in den Datenbanken der Nutzer. Neue Werte hinten anfügen, sonst
  ändern sich erwürfelte Avatare. Unbekannte Werte werden still ersetzt.
- Speichern läuft nacheinander (`warteschlange` in `useTeam.ts`), sonst entstehen doppelte Zeilen. Sind nicht alle Zeilen gelesen,
  wird keine neue angelegt.
- Höchstens zwei WebGL-Flächen: das Büro und das unsichtbare Atelier. Jedes weitere Bild kommt als Kopie aus `atelier.ts`.
- Figuren und Möbel sind zusammengefügte Geometrie mit Farben an den Ecken. Kein eigenes Material je Teil, sonst ruckelt es.
- Die Schattenkarte wird nur bei Lichtwechsel neu berechnet. Bewegte Figuren haben einen weichen Fleck unter sich.
- Neue Möbel brauchen ein Hindernis im Wegenetz und, wenn jemand sie nutzen soll, einen `Ort` in `grundriss.ts`.
- Das Mausrad allein gehört der Notion-Seite. Gezoomt wird mit Strg/⌘, zwei Fingern oder Knöpfen.
- Der Block richtet sich nach seiner Breite (`SCHMAL` in `Buero.tsx`), nicht nach dem Gerät. Hochkant gibt es einen eigenen
  Grundriss und eine eigene Kamera.
- Außer Sicht und bei „Bewegung reduzieren“ steht das Büro still.
- Für Finger: Ziele ab 42 Pixeln, Eingabefelder ab 16 Pixeln Schrift, nichts nur über Hover.
- Kein `<form>`, keine fremden Bilder, Schriften oder 3D-Modelle, keine Passwörter oder API-Schlüssel in `blocks/`.
- `workers.json` aufheben, aber nicht ins Repo legen. Ohne die Datei legt der nächste Deploy einen zweiten Worker an.

## Vor dem Abschluss prüfen

1. `npm run check` läuft ohne Fehler.
2. In der Vorschau: Person anklicken, suchen, Avatar würfeln, ändern und speichern, Angaben ändern, Esc mitten im Übergang, hell
   und dunkel, nur mit der Tastatur, reduzierte Bewegung.
3. Dasselbe schmal mit Touch: als Block mit 280 und 350 Pixeln, und unter **Layout > Page** mit 390 × 700 und 844 × 340.
4. Nach dem Deploy: in Notion am Desktop und in der Handy-App öffnen, einen Avatar speichern und die Zeile in der Datenbank prüfen.

Die Vorschau bildet Notions Rechte nicht vollständig ab. Sag deutlich, wenn du nur dort getestet hast.
