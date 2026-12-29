# Ergebnisprotokoll · Architekturprüfung L.E.O. und Leo Live

Basis `f1986afa77ade8b2d71e7612c35852921f96b5a6` (0.77.0), Branch `deepseek/architektur-live`.
Umgebung: Linux (Unraid-Container), Node v24.21.0, npm 11.19.0, Playwright 1.63.0, Chromium 153.0.8010.12 (Google Chrome for Testing, headless). Der Browser läuft über einen Wrapper mit den Laufzeitbibliotheken aus `/workspace/local/chromium`; ohne `LEO_CHROMIUM` nimmt die Probe den Standard von Playwright.
Alle Läufe in zwei getrennten Arbeitskopien desselben Commits (`git worktree`), nichts davon eingecheckt.

## Läufe

| Lauf | Kommando | Dauer | Ergebnis |
|---|---|---|---|
| Abhängigkeiten L.E.O. | `npm ci` | 2 s | ok |
| Abhängigkeiten Live | `npm ci` | 1 s | ok |
| Bau L.E.O. | `npm run build` | 15 s | `build/`, 309 Dateien |
| Bau Live | `LEO_EDITION=live LEO_AUSGABE=build-live npm run build` | 15 s | `build-live/`, 309 Dateien |
| Tests | `npm test` | 19 s | 131 Tests bestanden, 0 Fehler, 120 Testdateien |
| Typprüfung | `npm run check` | 14 s | 0 Fehler, 0 Warnungen |
| Live-Browsertest | `node tests/leolive.mjs` | 5 s | „Leo-Live-Abnahme ok“ |
| Prüfskript | `node docs/qa/architektur-live/pruefen.mjs --leo app/build --live app/build-live` | unter 1 s | Zahlen unten |
| Prüfskript mit Bau | `node docs/qa/architektur-live/pruefen.mjs --bauen` | etwa 40 s | reproduziert die Zahlen in `app/build`-Kopien |
| Browserprobe Live | `cd app && node ../docs/qa/architektur-live/browserprobe.mjs build-live` | etwa 25 s | Tabelle unten |
| Arbeitskopie Weg A | `LEO_EDITION=live npx vite build` in eigener Kopie | 15 s | 11 Routen, 56 JS-Dateien |

## Ausgeliefert (Build)

| | L.E.O. | Leo Live |
|---|---|---|
| Dateien | 309 | 309 |
| Größe | 6.302.503 B | 6.266.201 B |
| JavaScript | 149 Dateien, 3.190.263 B | 149 Dateien, 3.154.232 B |
| CSS | 471.006 B | 470.718 B |
| Seitenmodule (`nodes`) | 50, zusammen 1.444.920 B | 50, zusammen 1.414.477 B |
| Routen in der Routentabelle | 48 | 48 |
| Dateien mit gleichem SHA-256 | 173 von 309 | 173 von 309 |
| Service-Worker-Precache | 226 Einträge (50 Seitenmodule, 69 CSS, 7 Schriften, 100 Chunks) + 80 statische Adressen + `/` | identisch |

Zum Vergleich der Dateien: 173 der 309 Dateien sind in beiden Builds byte-identisch (gleicher SHA-256), darunter Schriften, Bilder und die Schülerseiten. Die JS-Dateien sind es nicht, weil die Ausgabe-Konstante in viele Module eingeht. 91 der 141 JavaScript-Dateien, die überhaupt von einer Route geladen werden, brauchen auch Live-Routen; 50 nur die gesperrten.

Größte Seitenmodule im Live-Build: `/planung/[id]` 116.753 B, `/klassenleitung` 108.407 B, `/stunde/[id]` 96.685 B, `/gruppenarbeit/[id]` 66.795 B, `/mehr/webuntis` 64.253 B, `/kurs/[id]` 63.416 B, `/mehr` 55.682 B. Alle 37 Routen außerhalb von `LIVE_PFADE` stehen im Build und im Offline-Cache.

## Beim Öffnen im Browser (nur Anfragen unter `/_app/`)

| Schritt | L.E.O. | Leo Live |
|---|---|---|
| Start `/` | 77 Anfragen, 1096 KB, davon 923 KB JS, Knoten 0, 1, 2 | 77 Anfragen, 1077 KB, davon 903 KB JS, Knoten 0, 1, 2 |
| `/klausur/1` | +2 Anfragen, +32 KB, Knoten 24 (frisches Profil zeigt in L.E.O. die Einrichtung; Seite nicht geprüft) | +2 Anfragen, +32 KB, Knoten 24, Karte „Nicht Teil von Leo Live“ |
| `/kurs/1` | +12, +117 KB, Knoten 25 | +12, +117 KB, Knoten 25, Karte |
| `/schueler` | +2, +2 KB, Knoten 41 | +2, +2 KB, Knoten 41, Karte |
| `/auswertung` | +3, +6 KB, Knoten 5 | +3, +6 KB, Knoten 5, Karte |
| `/tafel` | +1, +1 KB | +6, +7 KB, Tafel bedienbar |
| `/gruppen` | +10, +41 KB | +6, +35 KB, bedienbar |

Frisches Profil, lokales Passwort gesetzt, keine Daten. Die Zahlen sind reproduzierbar (drei Läufe, gleiche Werte).

## Vier Ebenen am Beispiel `/klausur/[id]` (Live)

| Ebene | Befund | Beleg |
|---|---|---|
| ausgeliefert | ja: Knoten `24` mit 23.884 B und 27 Abhängigkeiten, dazu CSS | Routentabelle, `pruefen.mjs` |
| beim Start geladen | die Seite nein, die Klausurregeln ja: `chunks/CgCUsJh0.js` (2.489 B) steckt in den Abhängigkeiten der Heute-Seite, die beim Start geladen wird | Browserprobe, Sourcemaps |
| offline gespeichert | ja: im Service-Worker-Precache (50 Seitenmodule, 69 CSS) | `service-worker.js` |
| über die Oberfläche erreichbar | nein: die Live-Leiste führt nicht hin, die Adresse zeigt „Nicht Teil von Leo Live“; das Seitenmodul wird beim Aufruf geladen | Browserprobe |

## Aus den Sourcemaps (Live-Build mit `--sourcemap`)

| Größe | Wert |
|---|---|
| Quellmodule im Bundle | 325 |
| davon aus Live-Routen und Layout erreichbar | 229 (darunter 214 von 284 Dateien unter `src/lib`) |
| Größter gemeinsamer Chunk | 209.268 B, enthält `speicher.svelte.ts`, `beispiel.ts`, `sitzplan.ts`, `briefkasten.ts`, von 46 der 48 Routen geladen |
| Start (Knoten 0, 1, 2 mit Abhängigkeiten) | 74 Dateien, 65 JS, 887 KB; davon 149 KB in Chunks mit L.E.O.-Modulen |
| Module, die Live unnötig lädt | `untis.ts` + `untisimport/*` 81 KB, `klassenleitung.ts` 34 KB, `untisimport/datencheck.ts` 13 KB, `klausurstoff.ts` 11 KB, `gespraechsbericht.ts` 4 KB, `klausurplan.ts` 3 KB, `klausur.ts` 2 KB, `abgaben.ts` 1 KB |

Die Größenangaben zu Modulen sind Chunk-Größen (Rollup bündelt mehrere Module je Chunk), deshalb ist die Summe eine Obergrenze.

## Arbeitskopie Weg A (nicht eingecheckt)

| Variante | Routen | Knoten | JS-Dateien | JavaScript | Verzeichnis | Module | Start im Browser |
|---|---|---|---|---|---|---|---|
| heute | 48 | 50 | 149 | 3.154.232 B | 6.266.201 B | 325 | 77 Anfragen, 1077 KB, 903 KB JS |
| nur Routen begrenzt | 11 | 13 | 56 | 1.903.549 B | 4.755.141 B | 212 | nicht gemessen |
| Routen und Startseite (Kopien) | 11 | 13 | 56 | 1.737.187 B | 4.575.263 B | 187 | nicht gemessen |
| Routen und Startseite (Verweisdateien) | 11 | 13 | 56 | 1.737.805 B | 4.575.839 B | 187 | 43 Anfragen, 761 KB, 601 KB JS |
| fünf Routen weniger und Startseite | 43 | 45 | 122 | 2.727.761 B | 5.732.102 B | 288 | nicht gemessen |

In der Variante mit Verweisdateien fehlen `lib/klausur.ts`, `lib/auswertung.ts`, `lib/untis.ts`, `lib/wahl.ts`, `lib/notentabelle.ts`, `lib/notenbuchFilter.ts` in den Sourcemaps; `tests/leolive.mjs` läuft durch. Öffnen einer gesperrten Adresse löst dort einen vollen Seitenladen aus (43 Anfragen, 761 KB) statt eines Seitenwechsels (2 Anfragen, 32 KB), zeigt aber weiter den Hinweis.

## Docker (nicht gebaut)

In der Prüfumgebung fehlt ein Docker-Daemon. Aus `app/Dockerfile` abgeleitet, nicht am Image gemessen: beide Ausgaben nutzen dasselbe zweistufige Dockerfile, `ARG LEO_EDITION` steuert nur `npm run build`; die Endstufe kopiert `build/` (L.E.O. 6.302.503 B, Live 6.266.201 B), `abgleich/server.mjs` (106.533 B, 1.747 Zeilen, 52 Wege), `nginx.conf.template` (11.945 B) und zwei Startskripte. Das Live-Image startet denselben Abgleich-Dienst wie L.E.O.

## Was nicht ausgeführt wurde

- Kein `docker build`, kein Start der Images (kein Daemon).
- Kein `npm run rundgang`, kein `npm run zweigeraete` (die Gegenproben für den nächsten PR; der Live-Browsertest lief).
- Kein Windows, kein Edge, kein IServ, keine echte Offline-Prüfung; die Offline-Aussagen stammen aus dem erzeugten `service-worker.js`.
- Keine echten Schülerdaten; nur frische Profile und erfundene Eingaben.
