# L.E.O. und Leo Live im gemeinsamen Repository

E319 · 29.12.2026 · Ausgangspunkt `f1986af` (0.77) · [Entscheidungen](../../ENTSCHEIDUNGEN.md)

## Ziel und Grenzen

Beide Ausgaben bleiben in einem Repository. Jede erhält schrittweise einen eigenen Einstieg, klar abgegrenzte Datenhaltung und eigene Prüf- und Veröffentlichungswege. Gemeinsame Unterrichtsfunktionen werden einmal gepflegt. Live soll ohne Notenbuch, Klausurauswertung und vertrauliche Schülerverwaltung ausgeliefert werden. Die für Unterrichtsrunden benötigte, berechtigte Klassenwahl bleibt erhalten. Der konkrete Ordnerbaum, die Paketwerkzeuge, die Versionsführung und die Windows-Hülle sind noch offen.

## Ausgangsbefund von Codex zu 0.77

- [Build](../../../app/svelte.config.js), [Auswahl](../../../app/src/lib/edition.ts) und [Layout](../../../app/src/routes/+layout.svelte) unterscheiden die Ausgaben. Der [Workflow](../../../.github/workflows/image.yml) erstellt bereits zwei Images. Das gemeinsame [Dockerfile](../../../app/Dockerfile) übernimmt auch den Abgleich-Dienst.
- Im lokal gebauten Live-Stand enthält die Routentabelle in `app/build-live/_app/immutable/entry/app.*.js` 48 Einträge. Die Liste LIVE_PFADE erlaubt 11. Beispielsweise verweist `/klausur/[id]` in diesem Build auf Node 24, dessen JavaScript die Klausurauswertung enthält. Das zeigt ausgelieferten Programmcode. Ein Zugriff auf echte Daten oder eine bedienbare Klausurseite folgt daraus nicht.
- Zum Nachvollziehen in `app/` nacheinander `npm ci` und `LEO_EDITION=live LEO_AUSGABE=build-live npm run build` ausführen. Die Pfade in der generierten Routentabelle mit LIVE_PFADE vergleichen und über die dortigen Nummern die Dateien in `_app/immutable/nodes/` zuordnen. Nummern und Hashes können sich ändern.

## Paket 1 · Weg A (E320, 0.78)

[DeepSeeks Bericht](../../qa/architektur-live/README.md) und die unabhängige Gegenprobe zu PR #277 führten zur Wahl von Weg A. Die beiden Ausgaben bleiben in einem SvelteKit-Projekt. Ein zweites App-Projekt mit eigenen Abhängigkeiten wäre erst bei getrennten Veröffentlichungen oder weiter auseinanderlaufenden Anforderungen erneut zu bewerten.

**Erkenntnis** — Die Heute-Seite importiert Klausurlogik auch dann, wenn das Layout an ihrer Stelle die Live-Startseite anzeigt. Nur die URL der Klausurauswertung zu sperren reicht deshalb nicht. Der Live-Build verwendet jetzt [eigene Seiteneinstiege](../../../app/src/routes-live), bindet die gemeinsamen Seiten ein und lädt am Einstieg direkt LiveStart. Das gemeinsame Layout zeigt weiter den Hinweis bei alten, gesperrten Adressen. Keine neue Oberfläche oder Datenmigration.

**Gegenprobe vor der Umsetzung** — Auf Basis von `f1986af` ergab der Versuch in einer separaten Kopie mit elf Routen 1.737.805 statt 3.154.228 Byte JavaScript unter `_app/immutable` gemessen. In zwei frischen Chromium-Profilen mit aktivem Service Worker sank die Zahl aller Cache-Einträge von 307 auf 165, darunter 13 statt 50 Seitenmodule. Der alte Link `/klausur/1` zeigte offline den erwarteten Hinweis. Das sind lokale Messungen mit Fantasiedaten. Die Anzahl der Cache-Einträge umfasst auch statische Dateien und die Startadresse. Die Build-Liste im Prüfskript zählt nur den Build-Anteil.

**Messung der Umsetzung (0.78)** — Die gebaute Hauptanwendung enthält 48 Routen, darunter die Klausurauswertung. Live enthält 11 Routen, 13 Seitenmodule und 1.738.451 Byte JavaScript in 57 Dateien. Im Chromium-Cache lagen mit aktivem Service Worker 167 Einträge einschließlich 13 Seitenmodulen. Gegenüber Live 0.77 sind das rund 45 % weniger JavaScript. Werte beziehen sich auf den lokalen Produktionsbuild vor der Übertragungskompression und können je nach Build variieren.

**Schutz vor Rückfällen** — Im ursprünglichen Prüfskript blieb eine Testkopie ohne Tafelroute grün. Jetzt müssen alle erlaubten Routen vorhanden sein und alle weiteren fehlen. Die Prüfung kontrolliert zusätzlich die Klausurroute in L.E.O. und die Existenz der Live-Seitenmodule. Der Live-Build bricht bei enthaltenem Laufzeitcode aus `klausur.ts`, `auswertung.ts` oder `notentabelle.ts` ab. Der Browserlauf prüft auch den Rückweg von einem alten Offline-Lesezeichen. Das sind gezielte Prüfungen, kein Nachweis einer vollständigen Trennung aller Verwaltungsfunktionen.

Lokal in `app/` mit installiertem Playwright-Chromium nacheinander ausführen. Beide Ausgaben verwenden dasselbe Arbeitsverzeichnis `.svelte-kit`.

```sh
npm ci
npm test
npm run check
npm run build
npm run rundgang
LEO_EDITION=live npm run check
npm run leolive
node ../docs/qa/architektur-live/pruefen.mjs --leo build --live build-live --streng
node ../docs/qa/architektur-live/gegenprobe.mjs build build-live
```

## Weitere Pakete

1. **[DeepSeek nach Paket 1](DEEPSEEK-PAKET-2.md)** — Die [Importketten](../../qa/architektur-live/SCHRITTE.md) für Schülerverwaltung und Tabellenimport auf dem aktuellen Build nachprüfen. Kleine CSV-Helfer ablösen und Klassenwahl als Gegenprobe erhalten. Anschließend WebUntis, Beispieldaten und Journal jeweils getrennt untersuchen. Für jeden Schritt Vorher-/Nachher-Messung am ausgelieferten Code. Ein dynamischer Import kann weiterhin eine Datei ausliefern.
2. **Codex vor dem Schulbetrieb** — Eigene Herkunft für Live, Speichergrenzen, Abmeldung und Abgleich klären. Der bestehende Weg „Über meinen Server“ kann den vollen persönlichen L.E.O.-Bestand übertragen. Keine unkontrollierte Datenübernahme oder Löschung. Im Modus „Fremder Rechner“ blieb bei der Gegenprobe ein synthetischer Name im zweiten Tab unter Methoden sichtbar, während der erste Tab nach „Unterricht beenden“ auf das Schließen des zweiten wartete. Bereinigung aller offenen Fenster mit Regressionstest absichern.
3. **Windows und IServ** — Den Wechsel zwischen persönlichen Windows-Konten getrennt vom Wechsel innerhalb eines Browserprofils prüfen. Edge-PWA und Windows-Paket mit derselben Live-Version vergleichen. Für Profilmitnahme und persönliche Laufwerke gilt der [IServ-Pilotplan](../../ROADMAP_UNTERRICHT.md#iserv). Geräteversuche stehen aus.
4. **Claude parallel** — [Entwürfe für die Hauptanwendung](CLAUDE-ENTWUERFE.md) im eigenen Dokumentationsbereich. Jede sichtbare Änderung erfordert die vorherige Freigabe nach E317.
