# QA 2B: Unabhängiger Prüfsatz für den WebUntis-Import

Grundlage sind `docs/qa/QA2B-DeepSeek.md` und die Nachprüfung in `docs/qa/QA2B.md` auf dem Branch `codex/qa2b-webuntis`. Gearbeitet wurde auf `qa2b/deepseek` ab `main` (`43e9e1f`). Geprüft werden drei Produktstände: Basis/main `43e9e1f`, erster Patch `0052bc7` und der neue Patch `60d9c18`. Die Prüfsätze sind identisch, Seed ist immer `20261216`, Zeitzone `Europe/Berlin`, Node `v24.21.0`. Es werden ausschließlich erfundene Daten verwendet, ohne Netzaufrufe, ohne neue Abhängigkeiten und ohne Produktänderungen. Kein Merge.

## Bestandteile

- `SOLL.md`: aus dem Auftrag abgeleitete Sollwerte für B1 bis B8.
- `fall.mts`: Fallregister mit Status, maschinenlesbarer JSONL-Ausgabe und reproduzierbarem Befehl je Fall.
- `welt.mts`: deterministische 500-Personen-Schulwelt mit 30 Klassen, zwei Schuljahren, vier Halbjahren, Halbjahreswechsel und Berliner Zeitumstellungen.
- `klein.mts`: kleine Sitzungssimulation auf Basis der bestehenden Fixture `app/tests/fixtures/untisverlauf.ts`; Abruf und Übernahme werden getrennt erfasst.
- `pruefung.mts`: Prüfung von Fehlertexten auf synthetische Personen- und ID-Daten, mit Wortgrenzen, damit etwa `Gleich` nicht in `Abgleich` anschlägt.
- `referenz.mts`: unabhängige Referenz für Personen, Stammdaten, Kurszugehörigkeit, Geburtsdaten, Volljährigkeit, Fehlzeiten, Verspätungen, lokale Noten und Notizen.
- `b1.mts` bis `b8.mts`: die acht Arbeitspakete. B8 enthält 100 vollständige Abläufe mit 200 tatsächlichen Vollimporten und 2.000 gezielte Varianten in acht Kategorien zu je 250 Varianten mit je 125 Defektfällen und 125 gültigen Gegenproben.
- `einstieg.mts`: Einstiegsskript mit Gruppenwahl, Seed, Fall-ID, optionaler JSONL- und Zusammenfassungsausgabe.
- `ergebnisse/faelle-43e9e1f.jsonl`, `ergebnisse/faelle-0052bc7.jsonl`, `ergebnisse/faelle-60d9c18.jsonl`: kompakte maschinenlesbare Fälle je Stand. Keine großen Rohprotokolle.
- `ergebnisse/uebersicht.json`: Zählwerte, Stände und Befehle.
- `BERICHT.md`: kurzer Bericht mit Patch- und Gesamturteil sowie der Nachprüfung.

## Befehle

```sh
cd /workspace/leo
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2b-tests/einstieg.mts --gruppe alle
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2b-tests/einstieg.mts --gruppe B1 --fall B1-31 --seed 20261216
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2b-tests/einstieg.mts --gruppe B3 --fall B3-06 --seed 20261216
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2b-tests/einstieg.mts --gruppe B8 --json /tmp/qa2b-b8.jsonl
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2b-tests/einstieg.mts --gruppe alle --seed 20261216 --summary ergebnisse/uebersicht.json
```

`--gruppe` akzeptiert `B1` bis `B8`, eine kommagetrennte Liste oder `alle`. `--fall` führt genau eine Fall-ID aus und setzt die Gruppe passend. `--json` schreibt bei `alle` je Gruppe eine Datei. `--summary` schreibt die aggregierten Fälle und Kennzahlen. Tests mit Befunden enden mit Exit 1, die übrigen Gruppen werden trotzdem ausgeführt.

## Ergebnis und Status

Jeder Fall hat die Felder `id`, `stand`, `gruppe`, `titel`, `soll`, `ist`, `status` und `reproduktion`. Statuswerte sind `bestanden`, `Fehler`, `fachlich offen` und `blockiert`. `blockiert` wurde nicht vergeben. Zufallsfälle werden in `b8.mts` auf einen kleinen Auslöser reduziert, der im Feld `minimal` steht. Erwartete fachliche Stopps werden nur mit vollständig unverändertem Zustand akzeptiert. Unerwartete Ausnahmen zählen als Testfehler, nicht als fachlicher Stopp.

Vergleichsstände:

| Stand | SHA | bestanden | Fehler | fachlich offen | blockiert |
|---|---:|---:|---:|---:|---:|
| Basis und `main` | `43e9e1f` | 61 | 57 | 2 | 0 |
| Erster Patch | `0052bc7` | 81 | 37 | 2 | 0 |
| Neuer Patch mit Identitätsprüfung | `60d9c18` | 87 | 31 | 2 | 0 |

Die Nachprüfung korrigierte B3-06 und sicherte B3-05/M/J sowie B3-11 und B1-31 ab. `QA2B.md` nennt für `60d9c18` noch 86 bestanden, 32 Fehler und 2 offen, weil B3-06 dort einen korrekten Stopp mit erhaltener Note bei der ursprünglichen Person als Fehler zählte. Mit der korrigierten Bedingung besteht B3-06 zusätzlich, daher 87 bestanden und 31 Fehler.
