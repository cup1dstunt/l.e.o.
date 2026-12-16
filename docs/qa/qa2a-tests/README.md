# QA 2A DeepSeek: unabhängige Importtests

Diese Sammlung prüft den WebUntis-Import in `app/src/lib/untisimport/` unabhängig vom Patch. Alle Personen, Schulen, Konten und Kalender sind erfunden. Es gibt keine Netzwerkzugriffe, keine Anmeldung, keine echten Schuldaten und keine neuen Abhängigkeiten. Der Transport wird mit einer eigenen Sitzungssimulation in `welt.mts` nachgebildet. Die Sollwerte stehen in der eigenen Schulwelt und in den Zusicherungen der Auftragsbeschreibung, nicht in Ergebnissen der geprüften Funktionen.

## Voraussetzungen

- Node mit `--experimental-strip-types`, hier Node v24.21.0
- Zeitzone `Europe/Berlin` setzen, weil Halbjahreswechsel und Berliner Zeitumstellungen geprüft werden
- Ausführung aus dem Repo-Wurzelverzeichnis

## Zwei Befehle

```bash
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2a-tests/id-regression.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2a-tests/risiken-last.mts
```

Der erste Befehl ist die ID-Regression für `holen`, `geprueftUebernehmen` und die direkte Übernahme. Der zweite Befehl führt die offenen Fälle DS-02/03/05/06/07/17, die Kontrollfälle und die Lastprüfung mit 500 Personen, zwei Schuljahren, 14 Zeitfenstern und 1.000 Varianten mit festem Startwert aus.

Der Exit-Status ist `1`, sobald eine Zusicherung verletzt ist. Aktuell ist das auf `main` und `codex/qa2a-webuntis-ids` der Fall, weil die in `BERICHT.md` beschriebenen offenen Risiken und zwei neue Befunde nachweisbar sind. `0` bedeutet, dass alle Prüfungen dieses Laufs erfüllt sind.

## Dateien

- `welt.mts`: deterministische Schulwelt mit 500 Personen, 30 Klassen, zwei Schuljahren und vier Halbjahren, Stundenplan, Klassenbuch, Berichten, Sitzungssimulation, fester Uhr und einer kleinen Ausgangsdatenhilfe.
- `pruefung.mts`: kleine Prüfhilfe mit Fehlerzählung und Suche nach Personendaten in Meldungen.
- `id-regression.mts`: ID-Regression, ungültige und doppelte IDs, Zahl und Text, Reihenfolge, kollidierende Schlüssel, lokale Dubletten und belegte lokale Kennungen, Abbruchzustand, manueller Bestätigungsdialog, Wiederanlauf und Wiederholung.
- `risiken.mts`: DS-02, DS-03, DS-05, DS-06, DS-07, DS-17, leere Erstsynchronisation sowie Kontrollfälle für echte Korrektur, Namensänderung, fehlende Geburtsdaten und Abbruch nach Teilantwort.
- `last.mts`: 14 vollständige Importszenarien mit Wiederholung, Halbjahreswechsel mit Klassenzugehörigkeit, Austritt und lokalen Daten, Volljährigkeit sowie 1.000 kleine Funktionstests mit festem Startwert.
- `risiken-last.mts`: Einstieg für den zweiten Befehl, führt `risiken.mts` und `last.mts` aus und setzt den Fehlerstatus.
- `BERICHT.md`: Bericht mit Befunden, minimalen Fällen, Soll und Ist, Auswirkung, unveränderten und verschlechterten Fällen sowie Grenzen.
- `ergebnisse/`: gespeicherte Läufe für `main`, `codex/qa2a-webuntis-ids` und den Stand vor dem Patch als Textprotokolle.

## Arbeitskopien und Commit-SHAs

Die Tests wurden mit denselben Dateien in getrennten Arbeitskopien ausgeführt:

| Arbeitskopie | Commit | Bemerkung |
|---|---|---|
| `main` | `43e9e1f6496f8bf0c8602998af93b7984afc57b3` | aktueller main, enthält den Patch bereits über PR #198 |
| `codex/qa2a-webuntis-ids` | `2b2981826708382622870d2f92fc26a8d2528c2e` | Prüfbranch, Produktcode identisch zu main |
| vor dem Patch | `e6dc38a30df49e0548d3878f1264ae24020eb7b0` | Referenz für unveränderte, verbesserte und verschlechterte Fälle |

Die Ausführung erfolgte am 16.12.2026 mit Node v24.21.0 und `TZ=Europe/Berlin` (CET). Wenn der Prüfbranch später verändert wird, zuerst `git fetch origin` und die beiden Befehle in einer frischen Arbeitskopie wiederholen. Die Dateien unter `docs/qa/qa2a-tests/` werden dazu unverändert mitkopiert.

## Zählung und Grenzen

- Vollständige Importläufe: 30, bestehend aus 14 Szenarien mit jeweils erstem Lauf und identischer Wiederholung sowie zwei Läufen für den Halbjahreswechsel mit Bestand.
- Kleinere Funktionstests: 1.000 Varianten mit Startwert `20261216`, davon 351 mit Halbjahreswechsel und 350 mit Berliner Zeitumstellung.
- Varianten gesamt: 1.030, also mindestens 1.000.
- Laufzeit: der zweite Befehl lief hier in etwa 2 Sekunden, der erste deutlich unter einer Sekunde. Es gab keinen Zeitabbruch, keinen ausgelassenen Rest und keine gespeicherten produktiven Daten.
- Die Lastprüfung arbeitet mit einer eigenen Sitzungssimulation. Echte WebUntis-Antworten, Berechtigungen, Netzfehler, Browserbedienung und Windows sind nicht geprüft. Die Aussage zur fremden Klasse setzt voraus, dass `getStudents` die ganze Schule liefert, wie der Kommentar im Produktcode es beschreibt.
