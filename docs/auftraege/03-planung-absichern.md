# Bauauftrag 03: Planung absichern (Ziehen am iPad, Abgleich der neuen Planungsfelder)

Stand 11.12.2026 · Auftraggeber: Konstantin · Nachgang zu **P28 / E225** · vorgesehene Nummer **E231**, Version **0.16**
Kann unabhängig von den Aufträgen 01 und 02 laufen, berührt aber teils dieselben Dateien (`StundenBlatt.svelte`). Am besten
**nach** dem Merge von Auftrag 01 beginnen.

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

Die Planung (Woche, Stundenblatt, Zeitstrahl mit Ziehen, Nachrücken, Soll/Ist, Meine Reihen) wurde am 10.12. als E225 gebaut
und gemergt. Zwei Dinge sind ausdrücklich **ungetestet**: echtes Ziehen per Finger am iPad und der Zwei-Geräte-Abgleich der
neuen Felder. Konstantin plant am PC und am iPad. Dieser Auftrag macht beides prüfbar und behebt, was dabei kaputt ist.
**Kein neues Feature.**

## 2. Ist-Stand

- Logik: `app/src/lib/planung.ts` (Nachrücken, Rest auf nächste, Übernehmen, Meine Reihen, Kursplan), Test
  `app/tests/planung.test.ts`, `app/tests/stundentrennen.test.ts` (Schlüssel `datum#2` für zwei Stunden am selben Tag, E208).
- Oberfläche: `app/src/routes/planung/+page.svelte` (Reiter woche | klassen | interaktiv), `app/src/routes/planung/[id]/`,
  `app/src/lib/ui/StundenBlatt.svelte`, `WochenRaster.svelte`, `ZeitStrahl.svelte`, `BlattRahmen.svelte`,
  `NachrueckFrage.svelte`, `MeineReihen.svelte`, `Uebernehmen.svelte`.
- Daten: alles im Lernstoff je Stunde `kurs.lernstoff[schluessel]` (Typ `Lernstoff` in `app/src/lib/typen.ts`: `ziel`,
  `ablauf`, `runden`, `fragen`, `ausfallOk`, `geschafft` …), Reihen in `GespeicherteReihe`. Nachrücken verschiebt Einträge
  zwischen Schlüsseln (kein Datenumbau).
- Abgleich: `app/src/lib/abgleich.ts`, Dienst `app/abgleich/server.mjs`, Test mit zwei Browsern `app/tests/zweigeraete.mjs`
  (`npm run zweigeraete`, E205) prüft heute Noten, Smileys, Eingang, aber keine Planungsfelder.
- Ziehen: Pointer-Events in `ZeitStrahl.svelte`, `StundenBlatt.svelte` (Ablauf) und `WochenRaster.svelte`.

## 3. Was gebaut wird

1. **Zwei-Geräte-Test erweitern** (`tests/zweigeraete.mjs`): Gerät A (PC) setzt Ziel, Ablauf (drei Schritte, einer per
   Ziehen umsortiert), Soll/Ist „teil“, Nachrücken „alles“ bei einer ausgefallenen Stunde, eine Reihe in „Meine Reihen“. Gerät B
   (iPad-Emulation) gleicht ab und sieht alles gleich. Danach ändern **beide** Geräte verschiedene Stunden derselben Klasse
   gleichzeitig; nach zwei Abgleichen sind beide Änderungen da, nichts doppelt, nichts verloren. Ein Fall mit derselben Stunde
   auf beiden Geräten: dokumentieren, was gewinnt (letzte Änderung), und dass es nicht abstürzt.
2. **Touch-Ziehen prüfen:** neuer Browser-Test `tests/planungziehen.mjs` (Skript `npm run planungziehen`, Schritt in
   `pruefen.yml`) mit Playwright-Gerät „iPad (gen 7) landscape“ (`hasTouch`): Ablaufschritt im Stundenblatt verschieben,
   Reihe im Zeitstrahl verlängern und umsortieren, Stunde im Wochenraster verschieben. Jeweils prüfen, dass die Seite dabei
   nicht scrollt (`touch-action` an Griffen), das Ergebnis gespeichert ist und Strg+Z bzw. „Rückgängig“ es zurücknimmt.
3. **Fehler beheben**, die die Tests finden. Typische Kandidaten: fehlendes `touch-action: none` an Ziehgriffen,
   `pointercancel` nicht behandelt, `setPointerCapture` fehlt, Ziehgriff unter 44 px, Abgleich überschreibt ein ganzes
   `lernstoff`-Objekt statt Feldern. Jeder Fix bekommt einen Test, der vorher rot war.
4. **Tastatur-Ersatz** für jedes Ziehen (falls noch nicht vorhanden): „nach oben/unten“ bzw. „früher/später“ im Menü des
   Elements (DESIGN.md Regel 6, Barrierefreiheit).

## 4. Akzeptanzkriterien

1. `npm run zweigeraete` deckt die Planungsfelder ab und ist grün.
2. `npm run planungziehen` ist grün; die drei Ziehwege funktionieren mit Touch-Emulation und lassen sich rückgängig machen.
3. Jedes Ziehen hat einen Tastatur-Ersatz.
4. In der PR-Beschreibung steht klar, was nur emuliert und was auf echtem iPad getestet ist (echtes iPad wird vermutlich
   ungetestet bleiben; dann so sagen).

## 5. Tests (Pflicht)

Neue und erweiterte Tests wie oben; alle Prüfungen aus den Arbeitsregeln grün.

## 6. Ausdrücklich nicht bauen

- Keine neuen Planungsfunktionen, keine Umgestaltung, keine Handy-Optimierung der Planung (darf nur nicht brechen).
- Kein Umbau des Datenmodells; kein neues Abgleich-Verfahren (keine CRDT o. Ä.).
- Keine neue Bibliothek für Ziehen; Pointer-Events reichen.

## 7. Doku

`docs/ENTSCHEIDUNGEN.md` (E231, mit dem Ergebnis des Gleichzeitig-Falls), Memory-taugliche Kurzfassung in der PR-Beschreibung.
