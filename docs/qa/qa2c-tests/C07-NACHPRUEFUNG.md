# QA 2C · Nachprüfung C07: Aufrufwege, Reihenfolgen und Metadaten

Diese Notiz ergänzt die Fälle C07-01 bis C07-10. Sie trennt **simulierte Paketübergaben** von **über die App erreichbaren parallelen Abrufen** und hält fest, welche Zeit- oder Versionsinformation für eine Reihenfolgeentscheidung überhaupt vorliegt. Geprüfte Stände: Basis `7331d2a` (App `b9e863ab…`) und Patch `defc6ff` (App `354c36c4…`); C07 ist auf beiden gleich.

## Tatsächliche Abrufwege in der App

| Weg | Fundstelle | Schutz gegen gleichzeitige Abrufe | Übergabe an die Daten |
|---|---|---|---|
| Manuell „Jetzt abgleichen“ | `app/src/routes/mehr/webuntis/+page.svelte`, `abgleichen()` | `abgleich = true` vor dem ersten `await`; Knopf `disabled={abgleich \|\| laeuft}`. Keine Wächterprüfung am Funktionsanfang. | `holen(...)`; danach `if (app.d !== d) return;` und `geprueftUebernehmen(d, paket, …)` |
| Automatisch | `app/src/lib/untisauto.svelte.ts`, `untisAutoVersuchen()`; Auslöser in `+layout.svelte` (Intervall 60 s, `visibilitychange`, `online`, Entsperren, `leo-zugaenge`) | `faellig(lage)` prüft `untisAuto.laeuft`; `laeuft = true` wird vor dem nächsten `await` gesetzt. Kein Wissen über einen laufenden manuellen Abruf. | `holen(...)`; danach `app.d`-Vergleich und `geprueftUebernehmen(ziel, paket, …)` |
| Anmeldung „WebUntis und IServ“ | `app/src/routes/mehr/anmeldungen/+page.svelte`, `untisLos()` → `untisAnmeldenUndAbgleichen()` | eigener `untisLaeuft`-Zustand nur für diese Seite; kein gemeinsamer Schutz mit Automatik oder WebUntis-Seite. | `holen(...)`; danach `app.d`-Vergleich und `geprueftUebernehmen(d, paket, …)` |

Wichtige Folgerungen:

- **Zwei gleichzeitige Abrufe auf demselben `d` sind nachweislich möglich:** Manueller Abruf auf der WebUntis-Seite und automatischer Abruf im Hintergrund haben getrennte Sperren und prüfen sich nicht gegenseitig. Der automatische Abruf kann während eines laufenden manuellen Abrufs starten; umgekehrt kann der manuelle Abruf starten, während die Automatik läuft (der Knopf ist nur an `abgleich`/`laeuft` der Seite gebunden, nicht an `untisAuto.laeuft`).
- **Ein automatischer Abruf mit sich selbst** ist über `untisAuto.laeuft` synchron ausgeschlossen, sobald `faellig` passiert wurde; die optionale Wartezeit vorher (`untisSchluesselPruefen`) endet vor dem Setzen von `laeuft`, sodass der erste fortlaufende Aufruf `laeuft = true` setzt, bevor der zweite `faellig` prüft.
- **Drei gleichzeitige Abrufe** benötigen ein Überlappen der drei Einstiege, z. B. manueller Abruf auf der WebUntis-Seite läuft weiter, während zur Anmeldungen-Seite navigiert und dort ein zweiter Abruf gestartet wird, und die Automatik ist gleichzeitig fällig. Der manuelle Promise wird beim Komponentenwechsel nicht abgebrochen und prüft nur `app.d`. Das ist code-seitig möglich, aber kein regulärer Alltagsablauf und kein Browser-Nachweis. Mehrere Tabs/Geräte haben je eigene `app.d`-Kopien und laufen über den Geräte-Abgleich (`abgleich.ts`, Stand/Revision) zusammen, nicht über denselben Paket-Handoff.
- **Kurz und voll:** Der manuelle Weg ruft `holen` ohne `ab` (voll); die Automatik wählt mit `abgleichArt(vollAbgerufen)` einmal am Tag voll, sonst kurz (`ab: tageZurueck(KURZ_TAGE)`). Beide Varianten können parallel laufen (manuell voll + Automatik kurz oder umgekehrt).

## Die sechs Abschlussreihenfolgen aus C07-02

C07-02 startet drei `holen`-Promises mit kontrollierten Gates (Abrufstart 12:00 `alt`/offen, 12:05 `mid`/E, 12:10 `neu`/UE) und übergibt die fertigen Pakete in allen sechs Permutationen an `geprueftUebernehmen`. Das sind **simulierte Paketübergaben** an dasselbe `d`; die App selbst übergibt Pakete nur am Ende eines Abrufs an `app.d`, ohne Zwischenlager oder Sortierung.

| # | Abschlussreihenfolge | Ergebnis im Test (Basis = Patch) | Erreichbarkeit über App-Wege |
|---|---|---|---|
| 1 | `alt > mid > neu` | UE bleibt erhalten (korrekt) | 3 parallele Abrufe nur mit Überlappung aller drei Einstiege; als 2-Abruf-Analogie (alt/manuell + neu/auto, alt zuerst) ohne Navigation erreichbar |
| 2 | `alt > neu > mid` | E statt UE (Rückschritt) | 3 parallele Abrufe nur mit Überlappung; `mid` müsste trotz späterem Start nach `neu` fertig werden (hängender Abruf) |
| 3 | `mid > alt > neu` | UE bleibt erhalten (korrekt) | 3 parallele Abrufe nur mit Überlappung; `alt` (12:00) müsste sehr lange hängen |
| 4 | `mid > neu > alt` | offen statt UE (Rückschritt) | 3 parallele Abrufe nur mit Überlappung; 2-Abruf-Analogie mit manuell/auto möglich, wenn der ältere Abruf zuletzt fertig wird |
| 5 | `neu > alt > mid` | E statt UE (Rückschritt) | 3 parallele Abrufe nur mit Überlappung; 2-Abruf-Analogie `neu` vor `alt` ist der Kern von C07-01 (manuell + auto, neuer zuerst fertig) |
| 6 | `neu > mid > alt` | offen statt UE (Rückschritt) | 3 parallele Abrufe nur mit Überlappung; 2-Abruf-Analogie wie #5 |

Fazit zur Aussagekraft: **C07-01, C07-03 und C07-04 bilden nachweislich erreichbare Konstellationen ab** (zwei Einstiege parallel, manuell/automatisch, kurz/voll). **C07-02 bleibt eine simulierte Paketübergabe**; die Überlappung von drei Abrufen ist code-seitig über die drei Einstiege konstruierbar, wurde aber nicht in einem Browser mit echten Netzantworten ausgeführt. Für die nächste Korrektur reicht der Einzelfall C07-09 bzw. `c07-minimal.mts`, weil dort bereits zwei nacheinander abgerufene Pakete den Rückschritt zeigen.

## Vorhandene und fehlende Zeit-/Versionsinformation

| Information | Wo vorhanden? | Entscheidungswert für „welches Paket ist neuer?“ |
|---|---|---|
| Abrufstart / Abrufende | **fehlt** im `Paket` (`holen` verwendet `new Date()` nur intern für Tagesfenster; kein Feld im Rückgabeobjekt) | fehlt |
| Paket-ID, Sequenz, Request-Kennung | **fehlt** | fehlt |
| Server-Datenstand / Version / Prüfsumme von WebUntis | **fehlt** | fehlt |
| `von`, `bis` | `Paket`-Felder (Schuljahresgrenzen) | nur Zeitraum, nicht Frische |
| `klassenbuchAb` | optional im Paket (Kurzabgleich-Fenster) | nur Fensterart, kein Zeitpunkt; ein späterer Vollabgleich kann älter sein als ein früherer Kurzabgleich |
| `tageVon`, `tageBis`, `prueftage` | im Paket | Tagesfenster aus Abrufzeit, kein Datenstand |
| `d.einstellungen.untis.abgerufen` | lokal, wird in `uebernehmen` erst **bei der Übernahme** auf `new Date().toISOString()` gesetzt | misst Übernahmezeit, nicht Abrufzeit; wird beim Vergleich nicht gegen das Paket geprüft |
| `vollAbgerufen` | lokal, letzter voller Abruf | nur Steuerung kurz/voll, kein Paketvergleich |
| `untisAuto.versucht` / `letzterFehler` | lokal, nach Versuch | nur UI/Backoff, nicht in Übernahmeentscheidung |
| Abgleich-Dienst (`abgleich.ts`) | `geaendert`/`rev` für Geräte-Sync | gilt nur für Gerätedaten, nicht für das WebUntis-Paket |

Damit fehlt jede Information, mit der `uebernehmen` ein älteres Paket erkennen könnte. Der neue Test C07-10 prüft genau das (erwartet mindestens ein Zeit-/Versionsfeld; aktuell keines gefunden, `ok = false`). Der Patch ändert daran nichts.

## Minimaler Regressionstest für die nächste Korrektur

`docs/qa/qa2c-tests/c07-minimal.mts` (auch als Fall `C07-09` im Prüfsatz):

```sh
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/c07-minimal.mts
```

Der Test legt einen Grundstand an, holt zwei Pakete (alt `offen` mit Uhr 12:00, neu `UE` mit Uhr 12:10), übernimmt `neu` und danach `alt` in denselben Stand und prüft genau ein Feld: `fehlzeiten[1001, 2026-09-07 08:00].status`. Soll `UE`, Ist auf Basis und Patch `offen`; Exit 1, solange das ältere Paket den neueren Status zurücksetzt. Nach der Korrektur muss `uebernehmen` bzw. das Paket den Abrufzeitpunkt/Datenstand tragen und den älteren Stand ablehnen oder erkennen; der Test benötigt dafür keine neue Testinfrastruktur.
