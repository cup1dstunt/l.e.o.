# L.E.O. und Leo Live im gemeinsamen Repository

E319 · 29.12.2026 · Ausgangspunkt `f1986af` (0.77) · [Entscheidungen](../../ENTSCHEIDUNGEN.md)

## Ziel und Grenzen

Beide Ausgaben bleiben in einem Repository. Jede erhält schrittweise einen eigenen Einstieg, klar abgegrenzte Datenhaltung und eigene Prüf- und Veröffentlichungswege. Gemeinsame Unterrichtsfunktionen werden einmal gepflegt. Live soll ohne Notenbuch, Klausurauswertung und vertrauliche Schülerverwaltung ausgeliefert werden. Die für Unterrichtsrunden benötigte, berechtigte Klassenwahl bleibt erhalten. Der konkrete Ordnerbaum, die Paketwerkzeuge, die Versionsführung und die Windows-Hülle sind noch offen.

## Ausgangsbefund von Codex

- [Build](../../../app/svelte.config.js), [Auswahl](../../../app/src/lib/edition.ts) und [Layout](../../../app/src/routes/+layout.svelte) unterscheiden die Ausgaben. Der [Workflow](../../../.github/workflows/image.yml) erstellt bereits zwei Images. Das gemeinsame [Dockerfile](../../../app/Dockerfile) übernimmt auch den Abgleich-Dienst.
- Im lokal gebauten Live-Stand enthält die Routentabelle in `app/build-live/_app/immutable/entry/app.*.js` 48 Einträge. Die Liste LIVE_PFADE erlaubt 11. Beispielsweise verweist `/klausur/[id]` in diesem Build auf Node 24, dessen JavaScript die Klausurauswertung enthält. Das zeigt ausgelieferten Programmcode. Ein Zugriff auf echte Daten oder eine bedienbare Klausurseite folgt daraus nicht.
- Zum Nachvollziehen in `app/` nacheinander `npm ci` und `LEO_EDITION=live LEO_AUSGABE=build-live npm run build` ausführen. Die Pfade in der generierten Routentabelle mit LIVE_PFADE vergleichen und über die dortigen Nummern die Dateien in `_app/immutable/nodes/` zuordnen. Nummern und Hashes können sich ändern.

## Reihenfolge

1. **DeepSeek über Hermes** liefert den [unabhängigen Analysebericht](DEEPSEEK.md). Die Analyse darf auch vor dem Merge dieses Dokuments auf aktuellem main beginnen.
2. **Codex** prüft am gemeldeten Commit die Befunde und Gegenbeispiele. Danach begründete Wahl zwischen engerer Build-Auswahl im heutigen Projekt und getrennten App-Einstiegen. Entscheidend sind messbare Trennung, Erhalt der gemeinsamen Funktionen, Umstellungsaufwand und Rückweg.
3. **Erster technischer PR nach dem Review** dokumentiert die nachgewiesenen Grenzen mit reproduzierbaren Tests. Danach in einem separaten, rücknehmbaren PR die Klausurauswertung exemplarisch aus Live ausschließen. Nachweisen, dass sie in L.E.O. funktioniert, in Live keine eigene Route oder ausschließlich dafür nötige Module mehr ausgeliefert werden und die Unterrichtsabläufe erhalten bleiben. Erst nach dieser Probe weitere Bereiche trennen.
4. **Schulbetrieb** parallel mit Testkonten vorbereiten. Lehrerwechsel mit zwei Tabs im selben Profil getrennt vom Windows-Benutzerwechsel untersuchen. Für den IServ-Pilot beide Paketvarianten mit derselben geprüften Live-Ausgabe vergleichen. Bei Lehrerrechnern persönliche Windows-Profile, mitwandernde Profildaten und automatisch eingebundene persönliche IServ-Laufwerke berücksichtigen. Keine automatische Übernahme von Browserdaten oder Live-Anmeldung voraussetzen.
5. **Claude** kann nach Festlegung der Modulgrenzen getrennte Umsetzungspakete erhalten. Jede sichtbare Änderung unterliegt E317. Dieser Plan gibt keine UI-Änderung frei.

Bis zum Review bleiben Produktdateien und Ordnerstruktur für diesen Auftrag unverändert. Es gibt keine Entscheidung gegen Fehlerkorrekturen in separaten PRs.
