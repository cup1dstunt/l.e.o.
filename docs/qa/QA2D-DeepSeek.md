# QA 2D · WebUntis vor unbemerktem Datenverlust schützen

Auftrag für DeepSeek in Hermes im Repository cup1dstunt/l.e.o. Erstelle einen eigenen Branch `qa2d/deepseek` vom aktuellen `origin/main` und einen Entwurfs-PR gegen main. Implementiere die Korrekturen D1 bis D3 mit Regressionstests und liefere D4 als Nachweis. Keine Zusammenführung, kein Deployment. Arbeite in einer eigenen Arbeitskopie, bewahre fremde Änderungen. Nur synthetische Daten, simulierte Antworten und lokale Tests, keine echten Konten oder Schulserver. Keine neuen Abhängigkeiten.

## Ausgangslage und Arbeitsweise

Auf main `180dbfa` nach #203–205 hat Codex die [QA-2C-Ergebnisse](qa2c-tests/BERICHT.md) mit Node 24.22.3 reproduziert, davon C01 separat. Von 197 Fällen bestanden 141, 41 schlugen fehl und 15 sind fachlich offen. Mehrere Fälle prüfen dieselbe Ursache. Ziel sind die folgenden 19 roten Prüfungen.

| Teil | Betroffene Fälle |
|---|---|
| D1 · Fehlzeiten | C05-01/02/03/06/07/10/11/13/14/16/21, C10-C05, C12-03 |
| D2 · Plan | C06-02/03/04, C10-C06 |
| D3 · Erster Abruf | C06-08/09 |

Vor jeder Korrektur zuerst einen kleinen roten App-Test schreiben. Nutze `app/tests/untisimport.test.ts`, `untisverlauf.test.ts` und bei Bedarf `untisauto.test.ts`. Untersuche die Aufrufwege von `geprueftUebernehmen` in `app/src/lib/untisimport/datencheck.ts` bis zur Speicherung und die tatsächlichen Ersetzungsbereiche in `zusammenfuehren.ts`. Je Teil einen separat prüfbaren Commit mit Tests und Korrektur. Keine Änderungen an QA 2C, Identitätsregeln, LUSD, Datenformat oder allgemeiner Oberfläche. Keine pauschale Verschärfung der von Klassen und Kursen mitgenutzten Funktion `verlust`.

## D1 · Fehlzeiten und Verspätungen

- Prüfe vor dem Schreiben, welche bisherigen WebUntis-Einträge durch das Paket tatsächlich wegfallen würden. Schon ein fehlender Eintrag zählt. Vergleiche je Kurs, Person, Datum und Beginn. Berücksichtige Mehrfacheinträge und stabile Zuordnungen. Ein Zugang in einem anderen Kurs oder bei einer anderen Person darf den Verlust nicht verdecken. Prüfe Verspätungen und getrennt die Klassenleitungsdaten, soweit sie ersetzt werden.
- Grenzfälle testen mit 1 von 16, 2 von 8, 3 von 16, genau 25 Prozent und kompletter Leerantwort. Voll- und Kurzabgleich einschließlich beider Fenstergrenzen, Halbjahreswechsel, archivierte Kurse und manuelle Einträge prüfen. Alles außerhalb des Ersetzungsbereichs bleibt erhalten.
- Gegenproben mit identischer Wiederholung, anderer Zeilenfolge, korrigierten Minuten und Wechsel zwischen entschuldigt und unentschuldigt. Keine Verlustwarnung allein durch diese Korrekturen. Prüfe die resultierenden Summen je Person.

## D2 · Plan und Termine

- Erkenne fehlende bisherige Unterrichtstermine im ersetzten Zeitraum, auch bei gleicher Gesamtzahl durch Zugänge anderswo. Entferne im Test je einen Termin am Anfang, in der Mitte und am Ende. Prüfe zusätzlich Kürzung um mehrere Termine, leeren Plan, fehlgeschlagenen Abruf und Abbruch.
- Prüfe ausdrücklich gemeldeten Ausfall, Vertretung, Raumwechsel, Ferien, Blockstunden und Doppelsteckung als gültige Gegenproben. Erkläre, woran die App eine gemeldete Änderung erkennt. Bei unklarer Löschung gilt die Rückfrage unten. Vergleiche Termine, geplante und gehaltene Stunden sowie Fehlquoten.

## D3 · Kein falscher Erfolg

- Beim ersten Vollabruf mit leerem Plan und leerem Klassenbuch sowie bei Plan ohne Personen und Klassenliste keinen Erfolg verbuchen. Prüfe den tatsächlichen Erfolgsweg einschließlich `vollAbgerufen`, Zeitstempel und nächstem Abruf. Ein späterer vollständiger Abruf muss funktionieren. Ein plausibler vollständiger Bestand ohne Fehlzeiten bleibt zulässig.
- Prüfe auch das Verhalten bei bestehendem Bestand, veraltetem Paket und zwei überlappenden Abrufen. Bewahre die Sperren aus #205. Ein technischer Fehler oder ein unbrauchbarer Erstabruf darf sich nicht durch eine allgemeine Zustimmung freischalten lassen.

## Gemeinsame Abnahme

Bei möglicher Löschung ohne eindeutigen Nachweis das bestehende Verfahren mit `Pruefstopp` verwenden. Automatisch anhalten. Manuell vor dem Schreiben verständlich zusammenfassen, was in welchem Zeitraum und Kurs fehlt. Abbrechen bewahrt den bisherigen Stand. Nach ausdrücklicher Zustimmung darf eine plausible echte Löschung im angezeigten Umfang übernommen werden. C05-99 bleibt fachlich offen, solange identische Antworten beide Ursachen zulassen.

Teste jeweils Automatik, manuelles Nein und manuelles Ja mit demselben Paket auf unabhängigen Kopien. Vergleiche beim Stopp den gesamten fachlichen Zustand einschließlich Noten, Notizen, IDs, Zählern und letztem Erfolg. Getrennte Fehleranzeigen dokumentieren. Eine beliebige Exception oder bloße Warnung bei trotzdem erfolgter automatischer Löschung zählt als Fehler. Nach Erfolg erneut abrufen und auf Duplikate prüfen.

## D4 · Nachweis im Entwurfs-PR

Führe vor und nach der Änderung aus dem Repo-Stamm mit Node 24 und verschiedenen Ausgabeordnern aus.

```sh
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2d-vorher
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C05,C06,C10,C12 --seed 20261217 --ausgabe /tmp/qa2d-varianten-vorher
```

Danach in `app/` jeweils `npm test`, `npm run check` und `npm run build` ausführen. Auch bei roten QA-Gruppen weiterprüfen. Bei C01 den historischen Commit 7331d2a und das Entpacken prüfen. Historische Sollzahlen getrennt von tatsächlichen Regressionen bewerten.

Im PR Basis- und Patch-SHA, Befehle, Exitcodes, Vorher/Nachher je Ziel-ID, neue Fehler, blockierte Fälle und verbleibende Risiken nennen. Je Ursache ein minimales Beispiel und die Gegenprobe zeigen. Keine Rohprotokolle einchecken. Bei unklarer Fachentscheidung beide möglichen Bedeutungen mit identischen Eingaben dokumentieren und den sicheren Stand erhalten. Andere Fehlergruppen für Folgeaufträge auflisten. Kein Merge.
