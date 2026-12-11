# Bauauftrag 05: Quiz-Feinschliff (Schonfrist für den Tempo-Bonus, Risiko-Regel sichtbar)

Stand 11.12.2026 · Auftraggeber: Konstantin · vorgesehene Nummer **E233**, Version **0.18** · unabhängig von 01 bis 04.

> **Vor dem Bau:** Zwei Regeln in Abschnitt 3 sind Vorschläge, die Konstantin noch bestätigen soll. Wenn dieser Auftrag ohne
> weitere Notiz bei dir ankommt, baue die hier beschriebene Empfehlung und schreib in die PR-Beschreibung, dass die Werte
> in einer Konstante liegen und leicht änderbar sind.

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

Der Quiz-Wettkampf (E181, E219–E222, Editor E226/E227) läuft. Zwei Punkte sind offen:
1. Der **Tempo-Bonus** (Standard aus) gibt 1000 Punkte bei sofortiger Antwort und linear bis 500 bei Ablauf der Zeit. Die
   Handys fragen den Server nur **alle 2 Sekunden** ab (`setInterval(lage, 2000)` in `app/static/m/index.html`). Wer die Frage
   zufällig 1,9 s später sieht, verliert Punkte, ohne langsamer gewesen zu sein.
2. Die **Risiko-Regel bei teilweise richtig** (Reihenfolge, Zuordnen, Schätzen, Freitext „halb“) ist eine eigene Festlegung
   (E219): Gewinn = Einsatz × (2·Anteil − 1), also halb richtig = ±0. Sie steht nirgends für Lehrkräfte oder Klasse sichtbar.

## 2. Ist-Stand

- `app/src/lib/wettkampf.ts`: `WK_PUNKTE = 1000`; `antwortPunkte(f, a, tempo)` rechnet den Faktor
  `0.5 + 0.5 * (1 - dt / f.sek)` mit `dt` aus Serverzeiten (`a.zeit` − `f.sstart ?? f.start`); Risiko in der Ranglisten-
  rechnung mit `Math.round(b * (2 * r - 1))`, `RISIKO_EINSATZ = [0, 0.25, 0.5]`, `RISIKO_SEK = 15`.
- Test: `app/tests/quizlevel.test.ts`, `app/tests/wettkampf.test.ts`; Browser: `npm run quizspiel`, `npm run quiztafel`.
- Doku: `docs/QUIZ_WETTKAMPF.md` (Abschnitt Punkte), `docs/QUIZ_MIT_KI.md`.
- Editor: Rundeneinstellungen im Baukasten/Studio (`QuizBaukasten.svelte`, `RundeEditor.svelte`), Probespiel `QuizProbe.svelte`
  (bzw. `Probelauf.svelte` nach Auftrag 02).

## 3. Was gebaut wird

1. **Schonfrist** (Empfehlung): Konstante `TEMPO_SCHONFRIST_SEK = 2` in `wettkampf.ts`. Antworten innerhalb der ersten 2 s
   nach Fragebeginn bekommen volle 1000; danach linear bis 500 bei Ablauf: `dt' = max(0, dt − 2)`, Restzeit `sek − 2`
   (bei `sek ≤ 2` keine Schonfrist). Gilt nur bei eingeschaltetem Tempo-Bonus. Keine Einstellung in der Oberfläche.
2. **Risiko-Regel bleibt** (Empfehlung: halb richtig = ±0, Einsatz ohne Level-Faktor). Sichtbar machen:
   - im Editor neben dem Risiko-Schalter ein kurzer Hilfetext „Einsatz: ganz richtig + Einsatz · halb richtig ±0 · falsch − Einsatz (die normalen Punkte kommen dazu)“;
   - an der Tafel in der Ankündigung „Risiko-Frage!“ eine Zeile mit derselben Regel (nur bei Arten mit Teilpunkten, sonst
     „Richtig: + Einsatz · falsch: − Einsatz“);
   - in `docs/QUIZ_WETTKAMPF.md` mit Rechenbeispiel.
3. **Tempo-Hinweis** im Editor neben dem Tempo-Schalter: „Schnelle Antworten bis 1000, langsame mindestens 500 Punkte; die
   ersten 2 Sekunden zählen voll.“
4. Keine Änderung am Speicherformat; alte Runden spielen gleich, nur die Tempo-Punkte ändern sich durch die Schonfrist.

## 4. Akzeptanzkriterien

1. Mit Tempo-Bonus, 20 s Zeit: Antwort nach 1,5 s = 1000, nach 2 s = 1000, nach 11 s = 750, nach 20 s = 500 (ganz richtig,
   Faktor 1).
2. Ohne Tempo-Bonus ändern sich keine Punkte.
3. Risiko (ohne Tempo-Bonus, Level-Faktor 1): Einsatz 50 % bei 400 Punkten = 200. Zuordnen halb richtig → Einsatzteil ±0,
   dazu wie immer 500 Punkte für die halbe Antwort; ganz richtig → +200 und 1000; falsch → −200 und 0. Hilfetext im Editor
   und Zeile an der Tafel sichtbar.
4. Overtourism-Runde (`app/tests/LEO_Quiz_Overtourism_voll.txt`) spielt im Quizspiel-Test bis zum Endstand.

## 5. Tests (Pflicht)

- `tests/wettkampf.test.ts` oder `tests/quizlevel.test.ts` erweitern: Tabellenwerte aus Kriterium 1 und 3, Grenzfälle
  `sek = 0`, `sek = 2`, `sek = 3`, Antwort vor Fragebeginn (Uhrabweichung, `dt < 0` → 1000).
- `npm run quizspiel` und `npm run quiztafel` grün (Tafel-Zeile per Testhaken prüfen).
- Alle Prüfungen aus den Arbeitsregeln grün.

## 6. Ausdrücklich nicht bauen

- Kein anderes Polling-Intervall, keine WebSockets, keine Änderung am Briefkasten-Server.
- Keine neue Einstellung für die Schonfrist in der Oberfläche.
- Kein CSV/Excel-Import von Fragen, kein „Runde duplizieren“ (Kopie gibt es mit Auftrag 01).
- Keine Änderung an Level-Faktoren, Avataren, Mischen.

## 7. Doku

`docs/ENTSCHEIDUNGEN.md` (E233: Schonfrist 2 s, Risiko-Regel bestätigt bzw. als Vorschlag gekennzeichnet),
`docs/QUIZ_WETTKAMPF.md` Abschnitt Punkte.
