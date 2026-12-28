# Prompts

Zum Kopieren. Ersetze vorher alles in `[eckigen Klammern]`.

## 1. Einrichten mit der Notion-KI

Für das Feld der Notion-KI, das sich über `/custom`, **Custom block**, **Build new custom UI** öffnet.

```text
Richte den fertigen Custom Block „Teambüro“ aus diesem GitHub-Repo für mich ein:
https://github.com/Newton-Systems/notion-teambuero

Lies zuerst AGENTS.md im Repo. Kannst du das Repo nicht lesen, bitte mich um die ZIP-Datei und warte.

Stell mir dann diese Fragen in einer Nachricht und warte auf meine Antwort, bevor du etwas anlegst oder
änderst. Was ich schon beantwortet habe, fragst du nicht noch einmal.
1. Auf welcher Seite soll der Block stehen? Schlag die Seite vor, auf der wir gerade sind, oder biete an, eine
   neue anzulegen.
2. Haben wir schon eine Datenbank mit unserem Team, oder pflegen wir das People-Verzeichnis von Notion? Wenn ja,
   lass mich sie verlinken. Wenn nein, legst du eine neue an.
3. Welche Abteilungen oder Teams soll es im Büro geben?

Wenn ich schon eine Datenbank habe:
- Zeig mir, welche meiner Spalten zu welcher Spalte unten passt und was fehlt. Der Typ muss stimmen, der Name darf
  anders sein. Nur der Titel ist Pflicht.
- Ergänze fehlende Spalten erst nach meinem Okay. Benenne nichts um, lösche nichts und ändere keine vorhandenen
  Einträge.
- Lässt sich das People-Verzeichnis nicht mit dem Block verbinden, sag es mir und biete eine eigene Datenbank an.

Wenn ich keine habe, lege auf der gewählten Seite die Datenbank „Team“ an, mit einer Zeile für mich, in der ich
als Person verknüpft bin. Alle anderen Mitglieder erscheinen von allein. Erfinde keine Personen.

Diese Spalten nutzt der Block:
- Name: Titel
- Person: Person
- Abteilung: Auswahl (Select) mit den Abteilungen aus meiner Antwort
- Position: Text
- Über mich: Text
- Avatar: Text. Hier speichert der Block das Aussehen, lass sie leer
- Mitgliedschaft: Auswahl (Select) mit Mitglied, Gast, Deaktiviert. Freiwillig

Danach:
1. Nimm den Code aus dem Repo unverändert. Baue ihn nicht nach und gestalte nichts um.
2. Veröffentliche den Block als neuen Worker und füge ihn oben auf der gewählten Seite ein, möglichst in voller
   Breite.
3. Verbinde die Datenquelle „people“ mit der Datenbank und ordne zu: title = Name, person = Person,
   department = Abteilung, role = Position, about = Über mich, avatar = Avatar, membership = Mitgliedschaft.
4. Erinnere mich, die Datenbank für alle zum Bearbeiten freizugeben, die ihren Avatar selbst gestalten sollen.
5. Gib mir den Link zur Seite und sag mir, was du geprüft hast und was ich noch bestätigen muss.

Lege keine Verbindungen oder Zugangsschlüssel an. Der Block braucht sie nicht.
```

## 2. Einrichten mit einem Coding-Agenten

Für Claude Code, Codex, Cursor und andere.

```text
Richte den Notion Custom Block aus https://github.com/Newton-Systems/notion-teambuero in meinem Workspace ein.

1. Frag mich zuerst und warte auf die Antwort: Auf welche Seite soll der Block? Haben wir schon eine Datenbank mit
   unserem Team? Welche Abteilungen gibt es?
2. Prüfe, ob Node.js 24 oder neuer und die Notion CLI (ntn) installiert sind. Fehlt etwas, sag mir, was du
   installieren willst, und warte auf mein Okay.
3. Prüfe mit "ntn workers availability", ob mein Workspace Custom Blocks erlaubt. Bin ich nicht angemeldet, lass
   mich "ntn login" selbst ausführen. Passt der Workspace nicht, hör auf und erkläre mir, was fehlt.
4. Lege das Projekt mit "ntn workers new teambuero --template <Repo-Adresse>" an, installiere die Abhängigkeiten,
   lies AGENTS.md und führe "npm run check" aus.
5. Gibt es eine Datenbank, zeig mir, welche Spalten passen und was fehlt, und ergänze nur nach meinem Okay. Gibt es
   keine, lege „Team“ mit den Spalten aus AGENTS.md an.
6. Veröffentliche den Block erst nach meinem Okay, füge ihn auf der Seite ein, verbinde die Datenbank und gib mir
   den Link.
```

## 3. Büro anpassen

```text
Lies AGENTS.md. Ändere das Teambüro so: [z. B. Titel „Studio Nord“, eigene Sätze in den Sprechblasen, ohne Katze oder ohne Geschichten,
nur Personen mit einer Zeile in der Datenbank].

Das meiste davon steht in blocks/teambuero/src/config.ts. Führe am Ende "npm run check" aus und zeig mir das Ergebnis
mit Beispieldaten, bevor du etwas veröffentlichst.
```

## 4. Neues Kleidungsstück oder Möbel

```text
Lies AGENTS.md. Ergänze [z. B. eine Frisur mit Zopf an der Seite / einen Kicker in der Lounge].

Baue es wie die vorhandenen Teile aus einfachen Formen, ohne fremde 3D-Modelle. Prüfe Frisuren und Kleidung von vorn,
von der Seite, im Rollstuhl und mit jeder Kopfbedeckung. Prüfe Möbel im Quer- und Hochformat und dass niemand
hindurchläuft. Vorhandene Avatare dürfen sich nicht ändern.
```

## 5. Neue Geschichte

```text
Lies AGENTS.md. Erfinde im Teambüro diese kleine Geschichte: [z. B. Jemand bringt eine Pflanze mit, und alle suchen
den besten Platz].

Schreib sie wie die anderen in blocks/teambuero/src/geschichten.ts. Sie darf nicht nach einem echten Ereignis klingen,
etwa Geburtstag oder Kündigung. Prüfe sie im Quer- und Hochformat, mit 2 und mit 100 Personen und mitten im Abbruch.
```

## 6. Fehler finden

```text
Lies AGENTS.md. Beim Teambüro passiert Folgendes: [Beschreibung, Fehlermeldung oder Screenshot].
Erwartet hätte ich: [Beschreibung].

Stell den Fehler zuerst mit "npm run dev" nach, erkläre mir die Ursache und behebe sie dann. Führe am Ende
"npm run check" aus.
```
