# QA 2F: unabhängige Abschlussprüfung Dateiimport und WebUntis

Eigener, unabhängig hergeleiteter Prüfsatz zu `docs/qa/QA2F-DeepSeek.md` (Auftrag `bdbb5db`). Geprüft wurde der Merge `4b94a8c7bdf8a97242feecc17fca27bee037f13b` mit App-Baum `e2dd5da49873ab4f012914800318a3f7e33877b1`. Keine Produktänderung, keine Abschwächung bestehender Tests, kein Merge, kein Deployment.

## Inhalt

| Datei | Zweck |
|---|---|
| `SOLL.md` | Vorab festgelegte Sollwerte und Erwartungen je Fall (automatisch, Rückfrage, harter Stopp, offen). |
| `welt.mts` | Eigene synthetische Welt: lokale Personen-IDs, Kurse, WebUntis-Kennungen, unterscheidbare Werte, Paketbau für Funktionstests. |
| `hilfen.mts` | Feste Testuhr, Zustandsvergleich, Fehlerbehandlung (`versuch`, `versuchAsync`). |
| `fall.mts` | Fallsammler mit Status `bestanden`, `Fehler`, `fachlich offen`, `blockiert`, `nicht ausführbar` und JSONL-Ausgabe. |
| `f1.mts` | F1: Identität über mehrere Quellen, 32 Fälle. |
| `f2.mts` | F2: Bedienung/Speicherung als reine Funktionen und simulierte Abläufe, 15 Fälle. |
| `f3.mts` | F3: Datenverlust, Abrufreihenfolge, Kurzabgleich, 28 Fälle. |
| `f4.mts` | F4: Bewertung der 14 auffälligen Altfälle mit ursprünglichem und neuem Status. |
| `browser.mts` | F2 in echtem Chromium gegen die gebaute Test-App (lokal simuliertes WebUntis in `page.route`), 15 Fälle `B-F2-01` bis `B-F2-15`. |
| `einstieg.mts` | Startpunkt: Gruppen, Seed, Ausgabe, Browseraufruf, Zähler, Exit-Code. |
| `BERICHT.md` | Kurzer Befundbericht mit Priorisierung, kleinsten Beispielen, Codepositionen und offenen Entscheidungen. |
| `ergebnisse/seed-*.json` | Kompakte Läufe je Seed, ohne Rohprotokolle und ohne Sicherungen. |

## Voraussetzungen

- Node 24, getestet mit `v24.24.0` (npm `11.21.3`), `TZ=Europe/Berlin`.
- In `app/`: `npm ci` (nutzt die vorhandene `playwright`-Abhängigkeit aus `package.json`, keine neuen Abhängigkeiten).
- Für die Browserfälle: Chromium aus dem vorhandenen Playwright-Cache oder Pfad in `LEO_CHROMIUM`.
- Für die Browserfälle die Test-App bauen: `VITE_LEO_TESTHAKEN=1 LEO_AUSGABE=build-test vite build` in `app/` (erzeugt `app/build-test`). Fehlt der Build oder startet Chromium nicht, werden die Browserfälle als `nicht ausführbar` gezählt und der Lauf endet mit Exit 2.

## Startbefehl (vollständig, mit Browserfällen)

```sh
export TZ=Europe/Berlin
export LEO_CHROMIUM=/pfad/zu/chrome   # optional, wenn Playwright-Chromium im Cache liegt
cd app
npm ci
VITE_LEO_TESTHAKEN=1 LEO_AUSGABE=build-test npx vite build
cd ..
node --experimental-strip-types docs/qa/qa2f-tests/einstieg.mts \
  --gruppe alle --seed 20261216 --ausgabe /tmp/qa2f-20261216 --browser
```

Zweiter Seed:

```sh
node --experimental-strip-types docs/qa/qa2f-tests/einstieg.mts \
  --gruppe alle --seed 20261217 --ausgabe /tmp/qa2f-20261217 --browser
```

Ohne Browserfälle (schnell, reine Funktionen und simulierte Abläufe):

```sh
node --experimental-strip-types docs/qa/qa2f-tests/einstieg.mts \
  --gruppe alle --seed 20261216 --ausgabe /tmp/qa2f-funktion --ohne-browser
```

Einzelne Gruppe oder einzelner Fall:

```sh
node --experimental-strip-types docs/qa/qa2f-tests/einstieg.mts --gruppe F1 --seed 20261216 --ausgabe /tmp/qa2f-f1 --ohne-browser
node --experimental-strip-types docs/qa/qa2f-tests/einstieg.mts --fall F1-19 --seed 20261216 --ausgabe /tmp/qa2f-f1-19 --ohne-browser
LEO_CHROMIUM=/pfad/zu/chrome node --experimental-strip-types docs/qa/qa2f-tests/browser.mts --seed 20261216 --fall B-F2-05 --ausgabe /tmp/qa2f-b05
```

Optionen von `einstieg.mts`: `--gruppe F1|F2|F3|F4|alle|F1,F3`, `--fall <ID>`, `--seed <Zahl>`, `--ausgabe <Verzeichnis>`, `--browser` (Browserfälle in F2 ausdrücklich starten), `--ohne-browser`. Für `F2` laufen die Browserfälle bei `--gruppe alle` automatisch mit, sofern nicht `--ohne-browser` gesetzt ist.

Optionen von `browser.mts`: `--seed <Zahl>`, `--ausgabe <Verzeichnis>`, `--fall B-F2-xx`. Umgebungsvariablen: `LEO_CHROMIUM` (Chromium-Binary), `LEO_BUILD` (Standard `build-test`).

## Ausgabe und Exit-Codes

- Konsole: eine Zeile je Fall mit Status, am Ende Gruppen- und Gesamtzähler sowie Stand, App-Baum, Node-Version, TZ und Seed.
- `--ausgabe` enthält `faelle-<Gruppe>.jsonl`, `browser-faelle.jsonl`, `uebersicht-lauf.json` (vollständiger Lauf) und `faelle-kompakt.json` (nur Ergebnisübersicht). Diese Dateien sind Arbeitsausgaben unter `/tmp`; eingecheckt werden nur die kompakten Dateien unter `ergebnisse/`.
- Exit 0: alle Fälle bestanden.
- Exit 1: mindestens ein fachlicher `Fehler` oder `fachlich offen`.
- Exit 2: Aufruffehler, Gruppenfehler, `blockiert` oder `nicht ausführbar` (Pflichtprüfung nicht ausführbar).

## Abgrenzung

- Es werden nur synthetische Personen, Kurse und Dateien verwendet. Keine echten Daten, Konten, Schulserver oder Netzaufrufe; WebUntis und OpenHolidays werden in `browser.mts` lokal beantwortet, andere externe Hosts liefern 503.
- Der Browserlauf nutzt isolierte Playwright-Kontexte und ändert den App-Zustand ausschließlich über sichtbare Bedienelemente (Sicherung laden, Datei auswählen, Knöpfe, Auswahlfelder, Chips, Escape, Neuladen), nicht per direkter Zuweisung.
- Funktionstests prüfen `stammdatenPruefen`, `dateienAnwenden`, `bestaetigen`, `geprueftUebernehmen`, `datencheck`, `identitaetsKonflikte`, `holen` und `starteUntisAbgleich` als Transport; Erwartungen sind in den Fällen fest verdrahtet und nicht mit Zuordnungs-/Normalisierungsfunktionen der App berechnet (außer der ausdrücklich in F1-22 geprüften Namensnormalisierung `nameSchluessel` als Gegenstand).
