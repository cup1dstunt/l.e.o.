# QA 2B: Unabhängiger Prüfsatz für den WebUntis-Import

Grundlage ist `docs/qa/QA2B-DeepSeek.md` auf dem Branch `codex/qa2b-webuntis`. Der Prüfsatz arbeitet ausschließlich mit erfundenen Daten, ohne Netzaufrufe, ohne neue Abhängigkeiten und ohne Änderungen am Produktcode. Gearbeitet wurde auf dem Branch `qa2b/deepseek` ab `main` (`43e9e1f`). Der Patch `codex/qa2b-webuntis` (`0052bc7`) wurde in einer separaten Arbeitskopie gelesen und mit denselben Skripten geprüft. `main` und `43e9e1f` sind derselbe Commit, deshalb wurde dieser Stand nur einmal ausgeführt.

## Bestandteile

- `SOLL.md`: vor dem Lesen des Patches aus dem Auftrag abgeleitete Sollwerte für B1 bis B8.
- `fall.mts`: Fallregister mit Status, maschinenlesbarer JSONL-Ausgabe und reproduzierbarem Befehl je Fall.
- `welt.mts`: deterministische 500-Personen-Schulwelt mit 30 Klassen, zwei Schuljahren, vier Halbjahren, Halbjahreswechsel und Berliner Zeitumstellungen. Die Welt ist aus QA 2A übernommen und erweitert, die alten Protokolle wurden nicht kopiert.
- `klein.mts`: kleine Sitzungssimulation auf Basis der bestehenden Fixture `app/tests/fixtures/untisverlauf.ts`, mit getrennten Transportsimulationen für Abruf und Übernahme.
- `pruefung.mts`: Prüfung von Fehlertexten auf synthetische Personen- und ID-Daten, mit Wortgrenzen, damit etwa `Gleich` nicht in `Abgleich` anschlägt.
- `referenz.mts`: unabhängige Referenz für Personen, Stammdaten, Kurszugehörigkeit, Geburtsdaten, Volljährigkeit, Fehlzeiten, Verspätungen, lokale Noten und Notizen.
- `b1.mts` bis `b8.mts`: die acht Arbeitspakete. B8 enthält 100 vollständige Abläufe mit 200 tatsächlichen Vollimporten und 2.000 gezielte Varianten in acht Kategorien zu je 250 Varianten. Jede Kategorie enthält 125 Defektfälle und 125 gültige Gegenproben mit demselben Parameter.
- `einstieg.mts`: Einstiegsskript mit Gruppenwahl, Seed, Fall-ID, optionaler JSONL- und Zusammenfassungsausgabe.
- `ergebnisse/faelle-43e9e1f.jsonl`, `ergebnisse/faelle-0052bc7.jsonl`: kompakte maschinenlesbare Fälle je Stand. Vollständige Rohprotokolle werden nicht eingecheckt.
- `ergebnisse/uebersicht.json`: Zählwerte, Stände und Befehle.
- `BERICHT.md`: kurzer Bericht mit Patch- und Gesamturteil.

## Befehle

```sh
cd /workspace/leo
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2b-tests/einstieg.mts --gruppe alle
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2b-tests/einstieg.mts --gruppe B1 --fall B1-31 --seed 20261216
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2b-tests/einstieg.mts --gruppe B8 --json /tmp/qa2b-b8.jsonl
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2b-tests/einstieg.mts --gruppe alle --seed 20261216 --json ergebnisse/faelle.jsonl --summary ergebnisse/uebersicht.json
```

`--gruppe` akzeptiert `B1` bis `B8`, eine kommagetrennte Liste oder `alle`. `--fall` führt genau eine Fall-ID aus und setzt die Gruppe passend. `--json` schreibt bei `alle` je Gruppe eine Datei. `--summary` schreibt die aggregierten Fälle und Kennzahlen. Tests mit Befunden enden mit Exit 1, die übrigen Gruppen werden trotzdem ausgeführt.

Umgebung der Läufe: Node `v24.21.0`, `TZ=Europe/Berlin`, Seed `20261216`, keine neuen Abhängigkeiten.

## Ergebnis und Status

Jeder Fall hat die Felder `id`, `stand`, `gruppe`, `titel`, `soll`, `ist`, `status` und `reproduktion`. Die Statuswerte sind `bestanden`, `Fehler`, `fachlich offen` und `blockiert`. `blockiert` wurde nicht vergeben. Zufallsfälle werden in `b8.mts` auf einen kleinen Auslöser reduziert, der im Feld `minimal` des jeweiligen Falls steht. Erwartete fachliche Stopps werden nur mit unverändertem Zustand akzeptiert. Unerwartete Ausnahmen zählen als Testfehler und werden nicht als fachlicher Stopp gewertet.

Vergleichsstände:

| Stand | SHA | bestanden | Fehler | fachlich offen | blockiert |
|---|---:|---:|---:|---:|---:|
| Basis und `main` | `43e9e1f` | 61 | 57 | 2 | 0 |
| Patch `codex/qa2b-webuntis` | `0052bc7` | 81 | 37 | 2 | 0 |
