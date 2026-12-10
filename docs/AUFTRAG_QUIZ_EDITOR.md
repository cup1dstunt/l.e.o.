# Bauauftrag: Quiz-Editor mit grafischer Oberfläche (Baukasten und Quiz-Studio)

Stand 10.12.2026. Auftraggeber: Konstantin. Konzept und Entwurfsbilder: `docs/konzept/quiz-editor/variante-1-baukasten.png`,
`docs/konzept/quiz-editor/variante-2-studio.png`. Gebaut wird in **zwei Stufen**, jede als eigener Entwurfs-PR gegen `main`.
Stufe 2 baut auf Stufe 1 auf. Nicht mergen; Konstantin testet und merged selbst.

## 0. Vorher lesen (Pflicht)

- `CLAUDE.md` (Befehle, Arbeitsweise, Datenschutz, Ehrlichkeit bei Ungetestetem).
- `docs/ENTSCHEIDUNGEN.md`, vor allem E181 (Quiz-Wettkampf, Sammlung), E219 (Level, Risiko, Folienarten), E220 (Mischen),
  E221 (Avatare), E222 (KI-Bitte). Nächste freie Nummern: **E223** (Stufe 1), **E224** (Stufe 2).
- `docs/QUIZ_WETTKAMPF.md` und `docs/QUIZ_MIT_KI.md` (Schreibweise, Bedienung).
- `docs/DESIGN.md` und `design/tokens.css` (Richtung A „Papier und Petrol“). Keine neuen Farben, nur vorhandene Tokens und
  Bausteine (`.knopf`, `.chip`, `.eingabe`, `.karte` usw. aus `app/src/app.css`).
- Heutiger Editor: `app/src/lib/ui/RundeEditor.svelte` (eingebunden in `app/src/routes/interaktiv/+page.svelte`).
- Logik: `app/src/lib/wettkampf.ts` (`rundeAusText`, `rundeAlsText`, `stufenAus`, `stufeVon`, `faktorText`, `zahlLesen`,
  `MAX_FOLIEN`, `STUFEN_FAKTOR`, `WK_SEK`), Typen in `app/src/lib/typen.ts` (`MitRunde`, `MitVorlage`).

## 1. Grundidee (für beide Stufen verbindlich)

1. **Datenmodell bleibt.** Eine Runde ist `MitRunde` mit `folien: MitVorlage[]` und `stufen`. Es kommt kein neues
   Speicherformat dazu. Die Oberfläche bearbeitet eine Arbeitskopie von `folien` und `stufen`.
2. **Text bleibt das Austauschformat.** `rundeAlsText()` und `rundeAusText()` sind verlustfrei hin und zurück (Test in
   `tests/quizlevel.test.ts`, auch mit `tests/LEO_Quiz_Overtourism_voll.txt`). Jede Änderung in der Oberfläche erzeugt den
   Text neu mit `rundeAlsText`; der Reiter „Text“ zeigt immer genau diesen Text. Wer im Text tippt, sieht danach dieselbe
   Runde in der Oberfläche.
3. **Eine Prüfung für alles.** Gültig ist eine Runde genau dann, wenn `rundeAusText(rundeAlsText(runde))` keine `fehler`
   liefert. Keine zweite Prüflogik bauen. Die Meldungen aus `fehler` in der Oberfläche der passenden Frage zuordnen
   (dafür darf `rundeAusText` zusätzlich die Fragennummer je Fehler liefern, rückwärtskompatibel).
4. **Wechsel Text ↔ Oberfläche:** Hat der Text Fehler, bleibt die Oberfläche gesperrt mit dem Hinweis „Erst die Fehler im
   Text beheben“ und der Fehlerliste. Sonst Wechsel jederzeit ohne Verlust.
5. **Grenzen wie im Text** (aus `rundeAusText`): höchstens 60 Folien; Frage bis 300 Zeichen; Auswahl 2 bis 6 Antworten, genau
   eine richtig, keine doppelten, je bis 120 Zeichen; Wahr/falsch = Quizfrage mit `optionen: ['wahr','falsch']`;
   Schätzen `richtig` (Zahl) und optional `toleranz` (> 0); Reihenfolge 3 bis 8 verschiedene Schritte; Zuordnen 2 bis 10
   verschiedene Begriffe und 2 bis 5 Kategorien; Freitext 1 bis 8 Musterlösungen; Level 1 bis 5; `sek` 0 bis 300
   (fehlt = Zeit der Runde, 0 = ohne Zeit); `risiko` nur bei Auswahl und Wahr/falsch.
6. **Antippen statt eintippen, keine unterbrechenden Dialoge** (CLAUDE.md). Löschen ohne Rückfrage, dafür Rückgängig
   (Strg+Z wie im Rest der App, E217) oder ein kurzer Hinweis „Frage gelöscht · Rückgängig“.
7. **Nichts geht an einen Server oder eine KI.** Speichern wie heute über den bestehenden Weg in „Meine Sammlung“.
8. Leserennen (`art: 'lesen'`) bleibt im heutigen Text-Editor. Die neue Oberfläche gilt nur für Quiz.

## 2. Stufe 1: Baukasten (E223)

Bild: `docs/konzept/quiz-editor/variante-1-baukasten.png`.

### Aufbau
- Kopf: Titel-Feld, Reiter **Baukasten | Text | Mit KI**, Knöpfe Abbrechen und Speichern. Baukasten ist Standard für neue
  und bestehende Quizze. „Text“ ist der heutige Editor (Textfeld mit Vorschau). „Mit KI“ ist der heutige Bereich
  „Fragen von einer KI erstellen lassen“ (Bitte kopieren, Antwort einfügen, danach zurück in den Baukasten).
- Hauptspalte: Fragen als Karten, nach Level gruppiert.
  - **Level-Kopf:** „Level n“, Namensfeld, Faktor als Chip (Auswahl wie im heutigen Editor), Anzahl Fragen, zuklappbar.
    Ein Quiz ohne Level ist ein Level ohne Kopf; „+ Level“ legt Level 2 an und macht Level 1 sichtbar.
  - **Fragekarte:** Ziehgriff, Nummer, Art-Umschalter (Auswahl, Wahr/falsch, Schätzen, Reihenfolge, Zuordnen, Freitext),
    Fragefeld, darunter die Felder der Art, unten Zeit (Chips: wie Runde, ohne, 10, 20, 30, 45, 60, 90 s), Risiko (nur
    Auswahl und Wahr/falsch), Level. Oben rechts Doppeln und Löschen.
  - **Felder je Art:**
    - Auswahl: Antwortzeilen mit Buchstabe A–F, Kreis = richtig (genau einer), ✕ entfernen, „+ Antwort“ bis 6.
    - Wahr/falsch: zwei große Knöpfe „wahr“ | „falsch“ = Lösung.
    - Schätzen: Lösung (Zahl, deutsches Komma erlaubt, `zahlLesen`), „0 Punkte ab ±“ (leer = 50 % der Lösung), Hinweis
      „volle Punkte bis ±5 %“ mit der ausgerechneten Zahl.
    - Reihenfolge: Schritte in richtiger Reihenfolge, per Ziehgriff sortierbar, „+ Schritt“ (3–8).
    - Zuordnen: Kategorien als bearbeitbare Chips („+ Kategorie“, 2–5), Begriffe als Zeilen mit Kategorie-Auswahl
      (Chips antippen), „+ Begriff“ (2–10).
    - Freitext: Musterlösungen als Zeilen, „+ Musterlösung“ (1–8), Hinweis „kurz, 1 bis 5 Wörter“.
  - **Art wechseln** übernimmt, was passt: Fragetext immer; Antworten, Schritte und Begriffe als Texte untereinander; sonst
    leere Vorgaben. Kein Dialog.
  - Am Ende jedes Levels: „+ Frage in Level n“ mit den sechs Arten als Chips.
- Rechte Spalte (auf schmalen Geräten unter der Hauptspalte): Rundeneinstellungen (Zeit je Frage, Tempo-Bonus, Handy nur
  A–D wie heute), Übersicht (Anzahl Fragen, Level, Risiko, Fragen je Art, Fehler oder „Bereit zum Spielen“), kleine
  Tafel-Vorschau der gerade bearbeiteten Frage.
- **Sortieren** per Ziehen (Maus und Finger, Pointer-Events, kein neues Paket ohne Grund) innerhalb und zwischen Leveln;
  zusätzlich für Tastatur und Barrierefreiheit „nach oben“/„nach unten“ im Menü der Karte.
- Fehler stehen an der betroffenen Karte (rot umrandet, Meldung darunter) und gesammelt in der Übersicht mit Sprung.
- iPad und Schul-PC: eine Spalte unter 1000 px Breite, Bedienelemente mindestens 44 px hoch.

### Technik
- Neue Komponente `app/src/lib/ui/QuizBaukasten.svelte` (bei Bedarf kleine Teilkomponenten je Art). Reine Hilfsfunktionen
  (Art wechseln, verschieben, doppeln, Level anlegen/löschen, Fehler einer Frage zuordnen) in `app/src/lib/quizbau.ts`,
  damit sie ohne Browser testbar sind.
- `RundeEditor.svelte` bekommt die Reiter; der Text-Editor bleibt dort unverändert nutzbar.
- Zustand: `folien` und `stufen` als `$state`; Text immer abgeleitet über `rundeAlsText`. Speichern schreibt wie heute die
  `MitRunde` (auch `stufen` mit Faktoren).

### Tests (Pflicht)
- `app/tests/quizbau.test.ts` (in `app/package.json` beim Skript `test` anhängen): Art wechseln für alle Paare, doppeln,
  verschieben innerhalb und zwischen Leveln, Level anlegen/löschen (Fragen eines gelöschten Levels wandern ins vorige),
  Fehler-Zuordnung je Frage, Rundlauf: Overtourism-Runde → Funktionen aus `quizbau.ts` → `rundeAlsText` → `rundeAusText`
  ohne Fehler und gleich.
- Browser-Test `app/tests/quizbaukasten.mjs` (Skript `npm run quizbaukasten`, nach dem Muster von `tests/quiztafel.mjs`):
  neues Quiz anlegen, je Art eine Frage nur über die Oberfläche bauen, Risiko, Zeit und Level setzen, eine Frage per Ziehen
  verschieben, speichern, wieder öffnen, Text-Reiter prüfen (erwarteter Text), Fehlerfall prüfen (leere Antwort zeigt Fehler
  an der Karte, Speichern gesperrt). Bildschirmfotos für Konstantin.
- `npm test`, `npm run check`, `npm run build && npm run rundgang`, `npm run zweigeraete`, `npm run quizspiel` grün.

## 3. Stufe 2: Quiz-Studio (E224)

Bild: `docs/konzept/quiz-editor/variante-2-studio.png`. Nutzt `quizbau.ts` und die Felder je Art aus Stufe 1; es kommt eine
zweite Ansicht derselben Daten dazu (Reiter **Studio** neben Baukasten; die zuletzt genutzte Ansicht merken).

- Links **Folienliste**: Miniaturen nach Level gruppiert (Level-Kopf mit Name und Faktor), Nummer, Art, Risiko rot markiert,
  Fehler als roter Punkt. Ziehen zum Sortieren, „+ Frage“, „+ Level“.
- Mitte **Bühne**: die gewählte Folie groß im Tafel-Look (wie `app/src/lib/ui/Wettkampf.svelte` mit `tafel`): Frage groß,
  Antwortkacheln A–D im Raster. Texte direkt in der Bühne bearbeiten (Klick macht ein Eingabefeld daraus), Kreis in der
  Kachel = richtig. Für Schätzen, Reihenfolge, Zuordnen und Freitext die Felder aus Stufe 1 in Tafelgröße. Oben „Frage x
  von n“, Level, Zeit.
- Rechts **Eigenschaften**: Art, Zeit, Level, Risiko (an: „Einsatz 0/25/50 %“), Doppeln, Löschen; darunter Stand der Runde.
- **Probespiel**: Knopf oben, spielt die Runde auf diesem Gerät durch (Level-Bildschirm, Frage, Antwort antippen, Auflösung),
  ohne Server, ohne Handys, ohne gespeicherte Ergebnisse. Wiederverwenden, was `Wettkampf.svelte` schon zeigt.
- Tastatur: Pfeil hoch/runter wechselt die Folie, Strg+D doppelt, Entf löscht (mit Rückgängig).
- iPad quer: Folienliste einklappbar; Hochformat: Liste oben als waagerechter Streifen.
- Nicht in diesem Auftrag: Bilder je Frage (im Entwurf nur Platzhalter, keinen Upload bauen).

### Tests (Pflicht)
- Browser-Test erweitern: im Studio je Art eine Frage bauen, Folie per Ziehen verschieben, Probespiel bis zum Endstand,
  Wechsel Studio ↔ Baukasten ↔ Text ohne Verlust.
- Alle Prüfungen aus Stufe 1 grün.

## 4. Doku, Version, Abgabe (je Stufe)

- `docs/ENTSCHEIDUNGEN.md`: neue Zeile E223 bzw. E224 mit Datum, was gebaut wurde, warum, was ungetestet ist.
- `docs/QUIZ_WETTKAMPF.md` (Abschnitt „Runde anlegen“) und `docs/QUIZ_MIT_KI.md` (Schritt „Antwort einfügen“) anpassen.
- `docs/PROTOTYP_UNRAID.md` Funktionsliste ergänzen.
- Version: Nebenstelle in `app/package.json` hochzählen (Stufe 1: 0.11, Stufe 2: 0.12).
- Eigener Zweig, Entwurfs-PR gegen `main`, Beschreibung auf Deutsch mit: was neu ist, Testergebnisse (Zahlen),
  Bildschirmfotos, ehrlich was ungetestet ist (z. B. echtes iPad, Schulmonitor, Ziehen per Finger auf dem Handy).
- **Nicht mergen.**

## 5. Abnahme durch Konstantin

1. Overtourism-Runde öffnen: Baukasten und Studio zeigen alle 50 Fragen in 5 Leveln, Text-Reiter unverändert.
2. Neues Quiz nur mit Klicken und Tippen: je Art eine Frage, eine Risiko-Frage, eine Frage mit 45 s, zwei Level.
3. Eine Frage zwischen Leveln verschieben, eine doppeln, eine löschen und zurückholen.
4. In „Mit KI“ eine KI-Antwort einfügen, danach im Baukasten weiterbearbeiten.
5. Speichern, im Unterricht starten: läuft wie bisher (Punkte, Level, Risiko, Avatare, Mischen).
