# Bauauftrag 02: Ausprobieren vor der Stunde, Probelauf für alle Mitmach-Arten (P29, Stufe 2)

Stand 11.12.2026 · Auftraggeber: Konstantin · Backlog **P29** (M4) · vorgesehene Nummer **E230**, Version **0.15**
Konzept und Bild: `docs/konzept/mitmachen-vorbereiten/KONZEPT.md` (Abschnitt M4) und `6-ausprobieren.png`.
**Setzt Auftrag 01 voraus** (Reiter „Interaktiver Unterricht“, Fragenfolge `art: 'folge'`, „+ Mitmachen“ im Stundenblatt).
Erst beginnen, wenn der PR zu Auftrag 01 gemergt ist; sonst auf dessen Zweig aufsetzen und das in der PR-Beschreibung sagen.

Dieses Dokument ist ein vollständiger Auftrag für eine KI ohne Vorwissen zum Projekt. Erst die Arbeitsregeln und das
Design lesen, dann den Auftrag.

## Arbeitsregeln (verbindlich, gelten für jeden Auftrag)

**Projekt in einem Satz.** L.E.O. ist ein selbst gehostetes Werkzeug für Lehrkräfte der Leopold-Ullstein-Schule (OSZ Berlin):
SvelteKit-PWA in `app/`, lokal-first und im Gerät verschlüsselt, Abgleich-Dienst `app/abgleich/server.mjs` für mehrere Geräte.
Genutzt am Schul-PC, am iPad und am Beamer/Schulmonitor; das Handy darf nicht brechen, wird aber nur bei Schülerseiten optimiert.

**Vor dem Bauen lesen:** `CLAUDE.md`, `docs/PLANUNG.md`, `docs/ENTSCHEIDUNGEN.md` (neueste Zeilen stehen oben),
`docs/BACKLOG.md`, `docs/FRAGEN_SCHULE.md`, `docs/DESIGN.md`, `design/tokens.css`.

**Ablauf**
1. Eigener Zweig von `main`, ein **Entwurfs-PR** gegen `main` je Auftrag. **Nicht mergen.** Konstantin testet und merged selbst.
2. **E-Nummer:** Jeder Auftrag nennt eine vorgesehene Nummer. Prüfe vorher in `docs/ENTSCHEIDUNGEN.md`, ob sie noch frei ist.
   Ist sie vergeben, nimm die nächste freie und schreib das in die PR-Beschreibung. Neue Zeile oben in der Tabelle mit Datum,
   was gebaut wurde, warum, und was ungetestet ist. Erledigte Backlog-Punkte in `docs/BACKLOG.md` als
   „(umgesetzt als Entwurf, E…)“ markieren.
3. **Version:** Nebenstelle in `app/package.json` um eins hochzählen (Haupt.Neben von Hand, E135; die dritte Stelle setzt
   GitHub). Ausgangsstand beim Schreiben dieses Auftrags: 0.13.0. Nimm den Stand auf `main` beim Start.
4. **Prüfungen vor dem PR, alle grün:** in `app/` `npm ci`, `npm test`, `npm run check`, `npm run build && npm run rundgang`,
   `npm run zweigeraete`, dazu die im Auftrag genannten Browser-Tests. Der Workflow „Prüfen“ (`.github/workflows/pruefen.yml`)
   prüft das bei jedem PR. Lokal braucht Playwright den vorhandenen Chromium (`LEO_CHROMIUM=/opt/pw-browsers/chromium`, falls
   gesetzt); kein zweites Playwright installieren.
5. **Neue Testdatei** `tests/x.test.ts` in `app/package.json` am Ende des Skripts `test` anhängen, sonst läuft sie nicht.
   Neuer Browser-Test `tests/x.mjs`: als Skript in `package.json` und als Schritt im Job mit dem Rundgang in `pruefen.yml`.
6. **Dockerfile (`app/Dockerfile`):** Das Image führt die Tests beim Bauen noch einmal aus, kopiert aus `docs/` aber nur
   einzelne Pfade. Liest ein Test eine Datei aus `docs/`, braucht sie eine eigene `COPY`-Zeile, sonst ist der PR grün und der
   Image-Bau auf `main` rot.
7. **Daten:** Kein neues Speicherformat ohne Not. Neue Felder sind optional und rückwärtskompatibel; alte Daten müssen ohne
   Umbau weiter laufen. Änderungen am Konto im Abgleich-Dienst nur über `ladenZumAendern()` und `sichern()` (E191).
   Neue Felder müssen den Zwei-Geräte-Abgleich überstehen (`npm run zweigeraete`).
8. **PR-Beschreibung auf Deutsch:** was neu ist, Testergebnisse mit Zahlen, Bildschirmfotos (PC 1920×1080, iPad quer), ehrlich
   was ungetestet ist (echtes iPad, Schulmonitor, Finger-Ziehen, echte Handys einer Klasse).

**Haltung (aus CLAUDE.md)**
- Sprache Deutsch, Anrede du. Alle Texte, Kommentare und Doku auf Deutsch.
- Funktionen nehmen Arbeit ab: **antippen statt eintippen, keine unterbrechenden Dialoge.** Löschen ohne Rückfrage, dafür
  Rückgängig (Strg+Z über `app/src/lib/undo.ts`, E217) oder Hinweisleiste „… gelöscht · Rückgängig“.
- Datenschutz: keine echten Schülerdaten im Repo, Testdaten nur erfundene (Fantasie-Klassen), **keine Schülernamen an
  KI-Dienste oder fremde Server.** Noten sieht nur die eigene Lehrkraft.
- Ideen, die beim Bauen auffallen, kommen ins Backlog (Herkunft C), nicht in den PR.
- Ehrlich sein bei Ungetestetem.

## Design (verbindlich: Richtung A „Papier und Petrol“)

Quelle: `docs/DESIGN.md`, Werte in `design/tokens.css`, Bausteine in `app/src/app.css`. **Keine neuen Farben**, keine
neuen Schriftgrößen außerhalb der Tokens, nicht an iDoceo orientieren.

- Warmes Papier `--leo-papier` als Hintergrund, weiße Karten `--leo-karte` mit feiner Linie `--leo-linie`, keine Schatten
  außer für Schwebendes (`--leo-schatten-pop`, `--leo-schatten-dialog`).
- **Eine Akzentfarbe** Petrol `--leo-akzent` (hell `--leo-akzent-hell`) für aktiv, gewählt, Hauptknopf, Fokus. Sonst nichts.
- Bedeutungsfarben reserviert: `--leo-warnung` (rot) nur für Fehler, Grenze, UE; `--leo-stern` (Gold) nur für Hinweis-Symbole,
  Text in Gold mit `--leo-stern-text`.
- Schrift Inter (mitgeliefert), Zahlen mit `tabular-nums`, Dezimalkomma. Seitentitel 22 px, Fließtext 14 px, nichts unter
  12 px.
- 4er-Raster für Abstände; Rundungen über `--leo-r-*`. Tippziele mindestens 44 px (`--leo-ziel-touch`, gilt automatisch für
  `.knopf`, `.chip`, `.eingabe` unter `pointer: coarse`).
- Bausteine wiederverwenden: `.knopf` / `.knopf.haupt`, `.chip`, `.eingabe`, `.karte`, `.umschalter`, Reiter mit
  Petrol-Unterstrich, `Seitenkopf.svelte`, `MehrMenue.svelte`, Werkzeug-Kachel, Hinweisleiste. **Höchstens ein Hauptknopf je
  Ansicht.**
- Schwebende Fenster, Blätter und Menüs schließen bei Klick daneben und mit Escape (E175).
- Begriffe: „Klasse“ (nicht Kurs), „Live-Stunde“, „mündliche Leistungen“, „Interaktiver Unterricht“.
- Neue Seiten oder Zustände müssen den Rundgang bestehen (kein Überlauf bei 390/768/1920 px, keine axe-Fehler).

---

## 1. Ziel

Konstantin (10.12.): „… und man sollte sie mal ausprobieren können.“ Niemand soll vor der Klasse zum ersten Mal sehen, wie
Tafel und Handy aussehen. Nach diesem Auftrag hat **jedes** Mitmach-Element einen Knopf **„Ausprobieren“**: ein Probelauf auf
diesem Gerät, links die Tafel, rechts ein Handy zum Selbst-Antippen, mit eingespielten Probe-Antworten. Zusätzlich kann man
mit dem eigenen Handy über einen echten Probe-Raum testen.

## 2. Ist-Stand (main nach Auftrag 01)

- Probespiel nur für Quiz: `app/src/lib/ui/QuizProbe.svelte` (E227). Spielt eine Runde lokal: Level-Bildschirm, Einsatz,
  Frage, Auflösung, Endstand; nutzt `antwortPunkte`, `anteilRichtig`, `folieFuerSpiel`, `gleichMischen` aus
  `app/src/lib/wettkampf.ts`. Eingebunden in `RundeEditor.svelte` (Studio).
- Grundsatz der Mitmach-Logik (E174): **Das Gerät der Lehrkraft rechnet** Ergebnisse, Punkte und Ranglisten; der Server
  (`app/abgleich/server.mjs`) ist nur Briefkasten für Fragen und Antworten. Raum der Stunde: `MitRaum` in
  `app/src/lib/typen.ts`, Ablauf `app/src/lib/mitlauf.svelte.ts`, Auswertung je Art `app/src/lib/mitmachen.ts`
  (`kurzErgebnis` usw.), Wettkampf `wettkampf.ts`.
- Ansichten: Tafel `MitTafel.svelte`, Ergebnisse `MitErgebnis.svelte`, Wettkampf `Wettkampf.svelte` (mit `tafel`),
  Schüler-Handyseite als statische Seite in `app/static/m/` (vom Abgleich-Dienst ausgeliefert, nginx-Regeln für `/m/`
  beachten). Für den Handy-Rahmen im Probelauf diese Seite wiederverwenden (z. B. als iframe mit Probe-Schnittstelle) oder ihre
  Darstellung in eine gemeinsame Funktion ziehen; nicht ein zweites Mal nachbauen.
- Testhaken für Browser-Tests: `app/src/lib/testhaken.ts`, Build mit `VITE_LEO_TESTHAKEN=1` (siehe Skript `quiztafel`).

## 3. Was gebaut wird

### 3.1 Baustein `Probelauf.svelte`
1. Neue Komponente `app/src/lib/ui/Probelauf.svelte`, schwebendes Vollbild-Blatt (schließt mit Escape und „Schließen“), oben
   ein Band in `--leo-stern-hell` mit „Probelauf · nichts wird gespeichert“.
2. Links die **Tafel** genau so, wie die Klasse sie sieht (dieselben Komponenten wie im Unterricht, nicht nachgebaut), rechts
   ein **Handy-Rahmen** (ca. 390 px breit) mit der Schüleransicht zum Selbst-Antippen. Am iPad hochkant untereinander.
3. Gespeist von einem **Probe-Raum im Arbeitsspeicher** (gleiches Format wie `MitRaum`), den eine reine Funktion fortschreibt.
   Diese Logik kommt nach `app/src/lib/probelauf.ts` (ohne Browser testbar): Raum anlegen, Antwort einwerfen, Zeit ablaufen
   lassen, nächste Frage. Kein Netz, kein `speichern()`, keine Änderung an `d`.
4. **Antworten einspielen** (Leiste unter der Tafel): „+1 zufällig“, „+5“, „Klasse füllen (25)“, „alle richtig“ (nur wo es
   richtig gibt), „Zeit abgelaufen“. Spitznamen „Probe 1“, „Probe 2“ … Zufall mit fester Saat je Probelauf, damit Tests
   reproduzierbar sind. Für Freitext und Wortwolke ein kleiner fester Wortvorrat (deutsch, neutral).
5. Für **Quiz** ersetzt der Baustein `QuizProbe.svelte` (Level-Bildschirm, Risiko-Einsatz, Rangliste, Avatare wie im echten
   Spiel). Verhalten des heutigen Probespiels bleibt erhalten, `QuizProbe` darf danach entfallen oder `Probelauf` nutzen.
6. Für **Leserennen** und **Fragenfolgen** aller Arten: jede Frage nacheinander, Ergebnis wie im Unterricht (Balken,
   Wortwolke, Meinungslinie, Zuordnen-Auflösung, Themenvergabe mit Warteliste).

### 3.2 Knöpfe „Ausprobieren“
An jeder Kachel unter Interaktiver Unterricht, im Editor (Quiz, Leserennen, Fragenfolge) und an jedem angehängten Element im
Stundenblatt. Nicht in der Live-Stunde während eines laufenden Raums und nie auf der gespiegelten Tafel.

### 3.3 Mit eigenem Handy testen
1. Im Probelauf ein Nebenknopf **„Mit eigenem Handy testen“**: öffnet einen echten Raum über den Briefkasten mit Kennung
   `PROBE-…`, zeigt den QR-Code. Das eigene Handy (oder mehrere) treten bei wie Schüler.
2. Der Raum gehört zu keiner Klasse, erscheint **nicht** im Verlauf, nicht in `gelaufen`, nicht in Auswertungen, und wird beim
   Schließen des Probelaufs auf dem Server gelöscht (spätestens nach der üblichen Raumfrist).
3. Serveränderung minimal: Kennzeichen „Probe“ am Raum, das nur Verlauf/Statistik ausschließt. Keine neuen Endpunkte, wenn das
   vorhandene Raum-Protokoll reicht. Content-Security-Policy (E193) nicht aufweichen.

## 4. Akzeptanzkriterien (Abnahme durch Konstantin)

1. An einer Wortwolke „Ausprobieren“ → „Klasse füllen“ zeigt an der Tafel eine Wortwolke mit 25 Einsendungen; am Handy-Rahmen
   kann ich selbst ein Wort schicken, es erscheint.
2. Eine Fragenfolge (Umfrage, Zuordnen, Meinungslinie) läuft im Probelauf bis zum Ende, jede Frage mit Ergebnis.
3. Das Overtourism-Quiz (`app/tests/LEO_Quiz_Overtourism_voll.txt`) läuft im Probelauf mit Level-Bildschirm, Risiko-Einsatz,
   Rangliste und Endstand wie vorher das Probespiel.
4. Nach dem Schließen ist nichts gespeichert: kein Eintrag im Verlauf, `gelaufen` unverändert, Speicherstand unverändert.
5. „Mit eigenem Handy testen“: mein Handy tritt per QR bei, antwortet, die Tafel zeigt es; nach Schließen ist der Raum weg.

## 5. Tests (Pflicht)

- Unit-Test `app/tests/probelauf.test.ts`: Probe-Raum anlegen, einspielen (+1, +5, 25, alle richtig) je Art, feste Saat ergibt
  gleiche Ergebnisse, Zeit ablaufen, Fragenfolge bis Ende; `d` bleibt unverändert (tiefer Vergleich vorher/nachher).
- Browser-Test `app/tests/probelauf.mjs` (Skript `npm run probelauf`, Schritt in `pruefen.yml`): Wortwolke und Fragenfolge im
  Probelauf mit „Klasse füllen“, Quiz bis Endstand; danach Verlauf leer. Zweiter Teil mit zwei Browser-Seiten wie
  `tests/quizspiel.mjs`: Probe-Raum, „Handy“ tritt bei und antwortet, Raum nach Schließen weg.
- Alle Prüfungen aus den Arbeitsregeln grün, dazu `tests/quizbaukasten.mjs`, `tests/mitmachfelder.mjs`, `npm run quizspiel`,
  Browser-Test aus Auftrag 01.

## 6. Ausdrücklich nicht bauen

- Keine gespeicherten Probe-Ergebnisse, keine Statistik über Probeläufe.
- Kein Probelauf in der Live-Stunde während eines laufenden Raums.
- Keine neue Bewertungslogik: Probelauf nutzt ausschließlich die Rechenfunktionen aus `mitmachen.ts` und `wettkampf.ts`.
- Keine Änderung an Punkten, Risiko, Tempo-Bonus (das ist Auftrag 05).
- Keine Bilder je Frage, kein Upload.

## 7. Doku

`docs/ENTSCHEIDUNGEN.md` (E230), `docs/BACKLOG.md` P29 „M4 umgesetzt als Entwurf, E230“, Konzept P29 Abschnitt M4 auf
„gebaut“, `docs/QUIZ_WETTKAMPF.md` (Probespiel → Probelauf), `docs/PROTOTYP_UNRAID.md` Funktionsliste.
