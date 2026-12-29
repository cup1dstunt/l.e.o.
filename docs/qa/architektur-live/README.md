# Architekturprüfung L.E.O. und Leo Live (E319)

**Historischer Bericht zu 0.77.** [Umsetzung und Folgeaufträge ab 0.78](../../konzept/architektur/README.md).

Auftrag: `docs/konzept/architektur/DEEPSEEK.md` aus dem noch offenen PR #276 (nicht auf main) und [E319](../../ENTSCHEIDUNGEN.md) im selben PR.
Grundlage: `AGENTS.md`, [E263](../../ENTSCHEIDUNGEN.md), E317, E318 sowie der Entwurf E319 aus PR #276.
Basis: `main` `f1986afa77ade8b2d71e7612c35852921f96b5a6` (0.77.0, 29.12.2026).
Arbeitsbranch: `deepseek/architektur-live`. Nur neue Dateien unter `docs/qa/architektur-live/`, keine Änderung an Produkt, CI, Oberfläche, Lockfile oder Installation.

## Empfehlung

**Weg A, und zwar in dieser Reihenfolge: eigene Startseite für Live, dann Routenwahl beim Bauen, dann der Modulschnitt. Ein zweiter App-Einstieg (Weg B) lohnt sich erst, wenn Live einen eigenen Veröffentlichungsrhythmus oder eine eigene Version braucht.**

Begründung in drei Sätzen:

1. Die Ausgabe wird heute nur über `LIVE` und `livePfad()` begrenzt. Das wirkt auf die Oberfläche, nicht auf das Ausgelieferte: Leo Live liefert 48 von 48 Routen aus, 3080 KB JavaScript von 3115 KB (98,9 %), und beim Öffnen einer gesperrten Adresse wird deren Seitenmodul trotzdem geladen (Browserprobe: `/klausur/1` lädt 32 KB nach, zeigt dann „Nicht Teil von Leo Live“).
2. Der Hebel liegt in der Routenliste, nicht im Ordnerbaum. In einer Arbeitskopie genügten ein eigener Routenordner (`kit.files.routes`) und eine eigene Live-Startseite, um von 48 auf 11 Routen, von 325 auf 187 Quellmodule und von 3080 auf 1697 KB JavaScript zu kommen; `lib/klausur.ts`, `lib/auswertung.ts`, `lib/untis.ts` und `lib/wahl.ts` sind danach nicht mehr im Live-Build.
3. Weg B würde heute an derselben Stelle anfangen: 214 von 284 Dateien unter `$lib` sind aus Live erreichbar, darunter `stammdaten.ts`, `import.ts` und `beispiel.ts`. Eine gemeinsame Paketgrenze ist deshalb kein kleiner Schritt, sondern derselbe Schnitt plus ein zweiter Bau- und Veröffentlichungsweg.

Die Messwerte, die Befunde und die Rückwege stehen in den verlinkten Dateien; jeder Befund ist als **beobachtet**, **abgeleitet** oder **offen** gekennzeichnet.

## Kernzahlen (Basis `f1986af`, gleichzeitige Builds, Node 24.21.0)

| | L.E.O. | Leo Live |
|---|---|---|
| Routen in der erzeugten Routentabelle | 48 | 48 |
| Seitenmodule (`_app/immutable/nodes`) | 50 | 50 |
| JavaScript | 149 Dateien, 3115 KB | 149 Dateien, 3080 KB |
| Ausgeliefertes Verzeichnis | 309 Dateien, 6155 KB | 309 Dateien, 6119 KB |
| Service-Worker-Precache | 226 Einträge (50 Seitenmodule, 69 CSS) | 226 (50, 69) |
| Beim Öffnen von `/` geladen (Browser, nur `/_app/`) | 77 Anfragen, 1096 KB, davon 923 KB JS | 77 Anfragen, 1077 KB, davon 903 KB JS |

Gemessen mit [pruefen.mjs](pruefen.mjs) und einer Browserprobe (Playwright 1.63.0, Chromium 153.0.8010.12, headless). Vollständige Läufe, Kommandos und Laufzeiten: [ERGEBNISSE.md](ERGEBNISSE.md).

## Zuordnung

| Baustein | L.E.O. | Leo Live | gemeinsam | Beleg |
|---|---|---|---|---|
| Einstieg und Anmeldung | Heute-Seite `routes/+page.svelte` | `LiveStart.svelte`, im Layout statt der Seite (`+layout.svelte:301`), die Heute-Seite wird trotzdem geladen | `Anmeldung.svelte`, Entsperren, IndexedDB `leo` | F-03, F-05 |
| Navigation | `alleNav` (`+layout.svelte:177`) | `liveNav` (`:195`) | eine Komponente, zwei Listen | F-01, F-09 |
| Datenmodell | `typen.ts` (201 Importeure, alle Typimporte), `ablage.ts` (15 Arten) | nutzt `einstellungen` (u. a. `mitRunden`, `schnellstart`, `navigation`, `briefkasten`) | dasselbe Modell | F-05, F-11 |
| Speicherung | `speicher.svelte.ts`, `speicher/db.ts` (Datenbank `leo`, Version 9), `migration.ts` | dieselbe Datenbank, dieselbe Verschlüsselung | ja | F-05, F-06 |
| Abgleich | `abgleich.ts`, `server.mjs` (52 Wege) | optional „Über meinen Server“ (`mehr/+page.svelte:319`) | derselbe Dienst | F-07 |
| Schul-Briefkasten | `briefkasten.ts`, `mitlauf.svelte.ts`, `server.mjs` (`mit/*`), `static/m`, `static/e` | benötigt, `BriefkastenKarte`, `KlassenWahl` | ja | F-08 |
| Materialtransfer | `material.ts`, `speicher/dateien.ts`, `/abgleich/datei`, `teilen.ts` | `PdfTafel`, `MaterialListe`, Aktivitäten als Datei (`TeilenDialog`) | ja | F-08 |
| Design | `design/tokens.css` über `src/app.css`, `app.css` | dasselbe | ja | CSS in beiden Ausgaben 460 KB (L.E.O. 471.006 B, Live 470.718 B) |
| Unterrichtswerkzeuge | Tafel, Gruppen, Umfragen, Sammlung, Methoden, Zufall, Geschichte, Schreibtrainer, Sprechkarten | dieselben | ja | [ZWEI_WEGE.md](ZWEI_WEGE.md) |
| Notenbuch, Klausurauswertung, Schülerverwaltung | `kurs/[id]`, `klausur/[id]`, `auswertung`, `schueler`, `klassen`, `stammdaten.ts` | gesperrt, aber ausgeliefert | nur L.E.O. | F-01, F-02 |
| Klassenleitung, Halbjahr, Stundenplan, Kalender, WebUntis/IServ, EWH, Konferenz, Abgaben | eigene Seiten und Module | gesperrt, aber ausgeliefert | nur L.E.O. | F-01 |

Welche Serverteile Live tatsächlich braucht, steht in [BEFUNDE.md](BEFUNDE.md) F-08: für Unterrichtsrunden `GET /abgleich/status` und die `mit/*`-Wege; alles andere nur, wenn „Über meinen Server“ eingeschaltet wird.

## Inhalt

| Datei | Inhalt |
|---|---|
| [BEFUNDE.md](BEFUNDE.md) | priorisierte Befunde F-01 bis F-15 mit Beleg, Kennzeichnung beobachtet, abgeleitet, offen; Zyklen, Risiken, Serverbedarf |
| [ZWEI_WEGE.md](ZWEI_WEGE.md) | Weg A und Weg B an denselben Kriterien, mit Messwerten aus der Arbeitskopie |
| [SCHRITTE.md](SCHRITTE.md) | kleinster erster Trennungsschritt (Klausurauswertung), Gegenprobe, bis zu fünf Folge-PRs |
| [ERGEBNISSE.md](ERGEBNISSE.md) | Ergebnisprotokoll: Versionen, Kommandos, Laufzeiten, Größen, Browserlauf |
| [pruefen.mjs](pruefen.mjs) | ausführbares Prüfskript für zwei Builds, mit `--streng` als Abnahmetest |
| [browserprobe.mjs](browserprobe.mjs) | Browserprobe: misst je Schritt Anfragen, Bytes und geladene Seitenmodule |
| [ergebnisse/pruefen.json](ergebnisse/pruefen.json) | Bericht des Prüfskripts zu diesem Stand (Pfade auf `app/build` und `app/build-live` normalisiert) |

## Prüfskript

```bash
node docs/qa/architektur-live/pruefen.mjs --bauen
node docs/qa/architektur-live/pruefen.mjs --leo app/build --live app/build-live
node docs/qa/architektur-live/pruefen.mjs --leo app/build --live app/build-live --streng
```

`--bauen` kopiert das Nötige (wie im Dockerfile) in ein temporäres Verzeichnis, führt `npm ci` und `npx vite build` aus und vergleicht beide Ausgaben. `--streng` prüft seit E320 beide Richtungen gegen `LIVE_PFADE`, die Live-Seitenmodule und die Klausurroute der Hauptanwendung. Die [Gegenprobe](gegenprobe.mjs) testet eine zusätzliche und eine fehlende Route. Er liest die erzeugte Routentabelle in `_app/immutable/entry/app.*.js`, die Seitenmodule unter `_app/immutable/nodes/`, den Service-Worker und die Dateigrößen. Keine Aussage beruht allein auf Dateinamen oder Texttreffern.

## Grenzen

- Kein Docker-Daemon in der Prüfumgebung: der Image-Inhalt ist aus `app/Dockerfile` abgeleitet, nicht aus einem gebauten Image gemessen.
- Kein Windows, kein Edge, kein IServ: die Verteilung ist anhand der vorhandenen Dokumente und der Build-Ausgabe bewertet, nicht am Schulrechner.
- Eine Arbeitskopie (Weg A) wurde experimentell gebaut und gemessen; sie ist kein Vorschlag für die Dateiablage und nicht eingecheckt.
- Die Browserprobe lief in Chromium unter Linux, mit blockierten Service Workern im Messlauf; die Offline-Werte stammen aus dem erzeugten `service-worker.js`, nicht aus einem Offline-Lauf. Einen Offline-Lauf am Basisstand liefert `docs/qa/live-iserv` bereits (dort beobachtet).
