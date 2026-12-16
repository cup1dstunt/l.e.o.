# QA 2G: Nachweise zu den sechs Importbefunden aus QA 2F

Dieser Ordner enthält die unabhängige Variantenprüfung und die Browserprüfungen zu den Arbeitspaketen G1 bis G7. Die vorhandenen Prüfsätze unter `docs/qa/qa2c-tests/` und `docs/qa/qa2f-tests/` bleiben unverändert.

## Vorbereitung

Alle Läufe laufen im Repo-Stamm mit Node 24 und `TZ=Europe/Berlin`. Für echte Chromium-Läufe wird die Chromium-Binary über `LEO_CHROMIUM` gesetzt, wie in `docs/qa/qa2f-tests/README.md` beschrieben.

```sh
export TZ=Europe/Berlin
export LEO_CHROMIUM=/pfad/zu/chromium
(cd app && npm test)
(cd app && npm run check)
(cd app && npm run build)
(cd app && npm run qa2e-personen)
(cd app && VITE_LEO_TESTHAKEN=1 LEO_AUSGABE=build-test npx --no-install vite build)
```

## Variantenprüfung (G7.2)

```sh
node --experimental-strip-types docs/qa/qa2g-tests/einstieg.mts --seed 20261216 --ausgabe /tmp/qa2g-varianten-20261216
node --experimental-strip-types docs/qa/qa2g-tests/einstieg.mts --seed 20261217 --ausgabe /tmp/qa2g-varianten-20261217
```

Exit 0 bedeutet alle Variantenprüfungen bestanden, Exit 1 fachliche Fehler, Exit 2 Aufruffehler. Die Ausgaben unter `/tmp` enthalten die JSON-Zusammenfassung und JSONL-Einzelfälle; sie werden nicht ins Repository eingecheckt. Der Fall `V-SEED-01` weist reproduzierbare Eingaben, zwei Beispielzeilen und die SHA-256-Prüfsummen der Eingaben ohne Seed-Metadaten aus.

## Browserprüfung (G7.3)

```sh
node --experimental-strip-types docs/qa/qa2g-tests/browser.mts --seed 20261216 --ausgabe /tmp/qa2g-browser-20261216
node --experimental-strip-types docs/qa/qa2g-tests/browser.mts --seed 20261217 --ausgabe /tmp/qa2g-browser-20261217
```

Die Browserfälle prüfen echte Bedienwege in Chromium mit synthetischen Daten: G6 mit exakter Zeilenzahl, G4 mit beiden Dateien und Feldern, G5 mit Bestätigung nur des Vornamens und Neuladen, G3 mit veralteter Vorschau und bewusster Kursaufnahme, G2 mit drei Importen und Neuladen sowie die Kurszuweisungen bei drei identischen Dateien.

## Dateien

- `einstieg.mts`: Einstieg für die Variantenprüfung mit Seed, Fallwahl und Ausgabeordner.
- `varianten.mts`: unabhängige Erzeugung der Seed-Eingaben und die Fälle V-SEED-01 und V-G1 bis V-G6.
- `browser.mts`: echte Browserfälle B-2G-01 bis B-2G-06 gegen `app/build-test`.
- `SOLL.md`: vorab festgelegte Erwartungen der Varianten- und Browserfälle.
- `BERICHT.md`: Vorher/Nachher-Vergleich, Abweichungen, Prüfsummen, Risiken und Code-Positionen.
- `app/tests/qa2g_nachtrag.test.ts`: Regressionstests zum Nachtrag auf `129de4d` (veraltete Vorschauen bestehender Personen, LUSD-Kompatibilitätspfad).

## Bestehende Prüfsätze und App-Tests

Die Abnahmeläufe aus G7 werden mit den unveränderten Aufrufen aus `docs/qa/QA2G-DeepSeek.md` ausgeführt:

```sh
node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2g-patch-2c
node --experimental-strip-types docs/qa/qa2f-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2g-patch-2f --browser
```

Die QA-2G-Regressionstests liegen zusätzlich in `app/tests/qa2g_import.test.ts` und `app/tests/qa2g_nachtrag.test.ts` und laufen mit `npm test` mit.
