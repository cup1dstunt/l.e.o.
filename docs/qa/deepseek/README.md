# QA-1 DeepSeek: ausführbare Proben

Alle Proben sind lokal und deterministisch. Sie nutzen nur erfundene Daten aus `fixture.ts`, einen lokalen Mock (`mock.ts`) und die feste Uhr aus `qa.ts`. Keine Netzwerkzugriffe, keine echten Schuldaten, keine Anmeldung.

## Voraussetzungen

- Node mit `--experimental-strip-types` (hier Node v26.12.1)
- Für die Zeitproben `TZ=Europe/Berlin` setzen. Die Zeitzonenprobe wird zusätzlich mit `TZ=UTC` ausgeführt.

## Befehle (aus dem Repo-Wurzelverzeichnis)

```bash
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-verlauf.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-noten.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-berechnung.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-import.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-zugehoerigkeit.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-bausteine.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-zeitzone.mts
TZ=UTC node --experimental-strip-types docs/qa/deepseek/probe-zeitzone.mts
bash docs/qa/deepseek/run.sh
```

Die Proben geben je Zeile `OK` oder `ABW` aus. `ABW` bedeutet eine bewusst als Soll formulierten Erwartung an den Produktivcode, die nicht erfüllt wird; diese Zeilen sind die Belege zu den Befunden im Bericht. Der Exit-Code ist 0, solange die Probe selbst läuft.

## Dateien

- `fixture.ts`: 23 Kalenderwochen (24.08.2026 bis 29.01.2027), zwei Ferienblöcke mit Jahreswechsel, 25 erfundene Personen in zwei Klassen, drei Fächer, fünf Blockwochen und wöchentlicher FOS-Unterricht mit Einzel- und Doppelstunden. Enthält unabhängige Sollrechnung `sollGehalten`.
- `mock.ts`: WebUntis-Sitzungsmock mit Datumsfiltern, frischen Arrays, Fehler-, Verzögerungs- und Rechteausfall-Steuerung.
- `szenario.ts`: Ausgangsszenario A für die Importproben.
- `qa.ts`: feste Testuhr und kleine Prüfhilfe.
- `probe-verlauf.mts`: Vollimport, identischer zweiter Import, zwei Kurzabgleiche, Schlussvollimport und frische Übernahme mit Abgleichmatrix.
- `probe-import.mts`: Datumsformate, Vollabgleich-Takt, fehlende Rechte, leere/kaputte/verspätete Antworten, Abbruch und Wiederanlauf, IDs und Geburtsdaten.
- `probe-berechnung.mts`: `stundenbasis`, `fehlzeitenVon`, Leitungsklasse, Fristen, Schwellen, Berliner Stichtag und Sommerzeit.
- `probe-noten.mts`: FOS-, OSZ- und FHR-Handbeispiele, Gewichte, Null/leer, Nachschreiben, Klausurauswertung und Drittel-Regel.
- `probe-zugehoerigkeit.mts`: Intervalle, Eintritt/Abgang/Wiedereintritt, Personenstunden, Dubletten, Feiertage, Fachfilter, Schaltjahr und Sommerzeit.
- `probe-bausteine.mts`: Umrechner, Tabellenleser, Wochenansicht-Gegencheck, Zuordnungen und abgeleitete Klassenliste.
- `probe-zeitzone.mts`: Vergleich Berlin gegen Gerätezeitzone UTC.
