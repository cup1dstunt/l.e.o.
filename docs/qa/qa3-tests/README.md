# QA 3: Technische Gesamtprüfung (DeepSeek)

Unabhängiger Prüfsatz zu `docs/qa/QA3-DeepSeek.md` (Branch `codex/qa3-qa4-auftraege`).
Geprüft wurde `origin/main` mit Commit `216ea5156fa6e5499b44921f8587a11a78e97d33` (App-Baum `8c8183925b29ad61a3f4f3c3380135f574215381`, nach PR #209).
Keine Produktänderung, keine Änderung an bestehenden Tests, kein Merge, kein Deployment. Alle Daten sind synthetisch; Dienste laufen lokal mit temporären Datenverzeichnissen, Browserprofile sind isoliert.

Der Teststand liegt auf dem Branch `qa3/deepseek`; der Commit-Hash dieses Ordners steht im Entwurfs-PR (Test-SHA).

## Inhalt

| Datei | Zweck |
|---|---|
| `SOLLTABELLE.md` | Vor dem ersten Lauf festgelegte Sollwerte, Testdaten und Erwartungen je Fall. |
| `daten.mts` | Zwei reproduzierbare synthetische Datensätze (Seeds `20261217`, `20261218`): zwei Klassen mit gleichnamigen Personen, unterschiedlichen IDs/Mails/NTA/Noten/Notizen, archivierter Kurs, zwei Halbjahresarchive, Klassenleitung mit zwei Personen und Zeiträumen. |
| `referenz.mts` | Unabhängige Referenzrechnung (FOS-Gewichtung/Rundung, OSZ-Prozentkette, Notenschnitt-Anker); importiert keine App-Funktionen. |
| `logik.mts` | 29 Logik-/Dienstfälle (T1: 5, T2: 5, T4: 19), u. a. Sicherung, Migration, Dienstprotokoll, handgerechnete Noten, Fehlzeiten-Konsistenz, DS-09/DS-14/DS-15/DS-19, QA-1-Lastprobe. |
| `browser.mts` | 28 echte Chromium-Fälle (T1: 10, T2: 6, T3: 10, T4: 2) gegen gebaute Oberfläche (`build/` für Oberfläche/Sichtschutz, `build-test/` mit Testhaken nur für Zustandseinblicke). |
| `einstieg.mts` | Runner mit Gruppenfilter, Seed, Einzelfall, JSONL/Übersicht und Exitcodes 0/1/2. |
| `ergebnisse/uebersicht-*.json` | Kompakte Laufergebnisse beider Seeds (keine Rohprotokolle, keine Sicherungen). |
| `bilder/` | Belegbilder zu den Sichtschutz-Befunden (jeweils mit Gegenprobe ohne Sichtschutz) und zur 0-%-Zeugnisliste. |
| `BERICHT.md` | Kurzer Prüfbericht mit Befunden, kleinsten Reproduktionen, Soll/Ist, Vorher/Nachher, Dateien, Abhilfen und Grenzen. |

## Voraussetzungen

- Node 24 (hier `v24.22.3`), `npm ci` in `app/` bereits ausgeführt.
- Zeit `TZ=Europe/Berlin`.
- Chromium für Playwright: in dieser Umgebung über `LEO_CHROMIUM=/opt/hermes/tools/chromium-1254/chrome-linux64/chrome` (sonst Playwright-Standard).
- Gebaute Oberfläche: `app/build` (Produktionsbuild) und `app/build-test` (Build mit `VITE_LEO_TESTHAKEN=1`, nur für Zustandseinblicke in T1/T2; Sichtschutzfälle laufen ausschließlich gegen `app/build`).

## Startbefehl

Aus dem Repo-Stamm:

```sh
export PATH="/opt/data/cache/scratch/node24/node-v24.22.3-linux-x64/bin:$PATH"   # oder anderes Node 24
export TZ=Europe/Berlin
export LEO_CHROMIUM=/opt/hermes/tools/chromium-1254/chrome-linux64/chrome       # optional, falls nötig

cd app
npm ci
npm run build
VITE_LEO_TESTHAKEN=1 LEO_AUSGABE=build-test npx vite build
cd ..

# kompletter Lauf, beide festen Datensätze
node --experimental-strip-types docs/qa/qa3-tests/einstieg.mts --gruppe alle --seed 20261217 --browser --ausgabe /tmp/qa3-20261217
node --experimental-strip-types docs/qa/qa3-tests/einstieg.mts --gruppe alle --seed 20261218 --browser --ausgabe /tmp/qa3-20261218

# einzelne Gruppe / einzelner Fall
node --experimental-strip-types docs/qa/qa3-tests/einstieg.mts --gruppe T4 --seed 20261217 --ausgabe /tmp/qa3-t4
node --experimental-strip-types docs/qa/qa3-tests/einstieg.mts --gruppe T3 --seed 20261217 --fall T3-B01 --browser --ausgabe /tmp/qa3-b01
```

Exitcodes: `0` nur wenn alle Fälle bestanden sind; `1` bei mindestens einem Fehler, fachlich offenen oder blockierten Fall (die übrigen Gruppen laufen trotzdem zu Ende); `2` bei Aufruf- oder Infrastrukturfehler.

## Ergebnisüberblick (17.12.2026, Node v24.22.3, TZ Europe/Berlin)

| Gruppe | Fälle | bestanden | fehlgeschlagen | fachlich offen | blockiert |
|---|---:|---:|---:|---:|---:|
| T1 Speichern/Wiederherstellen | 15 | 11 | 4 | 0 | 0 |
| T2 Zwei Geräte/Konflikte | 11 | 5 | 6 | 0 | 0 |
| T3 Sichtschutz | 10 | 5 | 5 | 0 | 0 |
| T4 Berechnungen/Konsistenz | 21 | 8 | 11 | 2 | 0 |
| **gesamt je Seed** | **57** | **29** | **26** | **2** | **0** |

Beide Seeds (`20261217`, `20261218`) liefern dieselben Zählwerte, aber nachweislich unterschiedliche Daten: Prüfsummen `567e1ab33b7ac0368d477d71e3ad60859407b12555686c0670edaa444bbad13f` und `5a87cd5b360f03b3555f4fdc16fa1a6068af42471f75ac1b7e828a0c62c31b98`; u. a. FOS-Note 11 gegen 10, OSZ-Prozent 62 gegen 50, verschiedene Mails/NTA-Marker.

Die vorhandenen Läufe in `app/` wurden einzeln unter Node 24 / `TZ=Europe/Berlin` protokolliert (Details in `BERICHT.md`): `npm test` Exit 0, `npm run check` Exit 0, `npm run build` Exit 0, `npm run zweigeraete` Exit 0 (59 Prüfungen).

## Hinweise zur Datenhaltung

- Keine echten Nutzerprofile, Konten oder Sicherungen verwendet; alle Namen, Mails, Noten und Marker sind erfunden.
- Keine vollständigen Sicherungen oder Rohprotokolle im Repo; nur die kompakte Übersicht und ausgewählte Belegbilder.
- Der Runner legt Screenshots und JSONL nur im angegebenen Ausgabeverzeichnis ab (z. B. `/tmp/qa3-…`), nicht im Repo.
