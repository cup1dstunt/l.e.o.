# QA 2C: Unabhängiger Prüfsatz für WebUntis- und Dateiimporte

Grundlage: `docs/qa/QA2C-DeepSeek.md` (Branch `codex/qa2b-webuntis`), `docs/qa/QA2C-Nachpruefung.md` (Branch `codex/qa2c-identitaet`, aktueller Kopf `0d622d8`) und `docs/qa/QA2C-Abrufreihenfolge.md` (Branch `codex/qa2c-abgleich`).

Vergleichsstände der C16-Nachprüfung (197 Fälle, Stand `0d622d8`):

| Stand | Commit | App-Baum | Hinweis |
|---|---|---|---|
| #204 vorher `7ede65a` | `7ede65a1a02a99560776a3cca37568fe39e2d06a` | `28a217223995d14c3f3c7e075f1d918303050c51` | ohne lusdKonflikt |
| #204 Kopf `0d622d8` | `0d622d82300bf99ccd6ea2267c1938df69839277` | `7aca50d37e1f8dbad3fe2283244c4c427288982b` | LUSD-Konflikte, Doppelanlage verhindert |
| lokal kombiniert `0d622d8` + #205 | `d8ac0fcd7a7b499b8be24c70371a66d9402b953a` | `04ba67446b3572ea4075d126a048947c15e2196f` | nur lokal, nicht veröffentlicht |

Frühere Vergleichsstände der Dateiimport-Nachprüfung (`7ede65a`, weiterhin in `ergebnisse/dateiimport-vergleich.json`):

| Stand | Commit | App-Baum | Hinweis |
|---|---|---|---|
| #204 früher `defc6ff` | `defc6ffe004357057b80f28070bbdc80397aa3f6` | `354c36c409050ddb3471ef1fe1a0c122dce0e03d` | ohne dateienAnwenden |
| #204 `7ede65a` | `7ede65a1a02a99560776a3cca37568fe39e2d06a` | `28a217223995d14c3f3c7e075f1d918303050c51` | Dateiimporte gemeinsam vorprüfen |
| lokal kombiniert `7ede65a` + #205 | `0089876b6ddde8df3bcbc71ea9d49b20216d9e8c` | `7e73a487f35aeffe3d37238bea6d1d2ac0ddce37` | nicht veröffentlicht |

Frühere Vergleichsstände der Abrufreihenfolge-Nachprüfung (weiterhin in `ergebnisse/abruf-vergleich.json`):

| Stand | Commit | App-Baum | Hinweis |
|---|---|---|---|
| Basis `main` | `7331d2a4f02c83f5194b64b99f18215d274d20b3` | `b9e863ab17162936cc8a894cacd843bbf2a80f98` | ohne #204 und ohne #205 |
| PR #204 `defc6ff` | `defc6ffe004357057b80f28070bbdc80397aa3f6` | `354c36c409050ddb3471ef1fe1a0c122dce0e03d` | nur Identitätskonflikte |
| PR #205 `codex/qa2c-abgleich` | `06bd68d5e18ea54c7a9eba03fbb723ad7ef4e0c6` | `b8c18e5398e0cc5950a6677c52a8c9a21e18b16a` | nur Abrufreihenfolge, Sperren, Sequenz |
| lokal kombiniert `defc6ff` + #205 | `35a422bbbaea73860097e1397edc444e5bc072cf` | `ad4357bf1a58869a18a0784b8155fe7922e4da1b` | frühere Kombination |

C01 rechnet Basis und Patch getrennt: die historischen Sollwerte (89 bestanden / 29 Fehler / 2 fachlich offen) gelten für die Basis; auf dem Patch werden behobene Fälle und neue Regressionen getrennt ausgewiesen, ohne Fehlerzahl vorzugeben. Der Prüfsatz aus #202 (`49b526e`) wird nur in temporären Kopien bereitgestellt und nicht in dieses Verzeichnis kopiert.

Es werden ausschließlich erfundene Daten, lokale Sitzungssimulation und eine feste Uhr verwendet. Keine echten Schul- oder Schülerdaten, keine Netzaufrufe, keine neuen Abhängigkeiten. Node 24 (Läufe der Nachprüfung: Node v26.12.1), `TZ=Europe/Berlin`.

## Vollständiger Startbefehl

```sh
cd <repo>
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2c-lauf
```

Beispiele für Gruppe, Fall-ID und Seed:

```sh
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C03 --seed 20261216 --ausgabe /tmp/qa2c-c03
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C03 --fall C03-10 --seed 20261216
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C05,C06 --seed 20261217 --ausgabe /tmp/qa2c-c05c06
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C13 --seed 20261216
```

`--gruppe` akzeptiert `C01` bis `C17`, eine kommagetrennte Liste oder `alle`. `--fall` führt genau eine Fall-ID aus und leitet die Gruppe aus ihrem Präfix ab. `--seed` setzt den Seed (Standard `20261216`). `--ausgabe` ist ein temporäres Ausgabeverzeichnis; ohne Angabe wird eines unter `/tmp` angelegt. Unbekannte oder leere Gruppen/Fall-IDs werden als Aufruffehler mit Exit 2 gemeldet.

**Exit-Codes:** 0 = alle Prüfungen bestanden; 1 = fachliche Fehler oder fachlich offene Fälle; 2 = Aufruffehler, unvollständiger Lauf oder Infrastrukturfehler. Nach Einzelfehlern laufen die übrigen Fälle und Gruppen weiter.

Ausgaben: je Gruppe `faelle-<GRUPPE>.jsonl` (vollständiges lokales Protokoll), `uebersicht-lauf.json`, `faelle-kompakt.json` und für C10 `varianten-paare.jsonl` mit Seed, Reihenfolge, Eingabedifferenz und Parametern je Paar. Große JSONL-Protokolle bleiben lokal; im Repo liegen nur kompakte Übersichten und minimale Beispiele. Für die Abrufreihenfolge-Nachprüfung: `ergebnisse/abruf-vergleich.json` (Fallstatus je Fall und Stand) und `ergebnisse/abruf-uebersicht.json` (Kennzahlen, Stände, Ursachen); für die C16-Nachprüfung: `ergebnisse/c16-vergleich.json`, `ergebnisse/c16-uebersicht.json` und `ergebnisse/c16-baseline-unveraendert.json`; für die frühere Dateiimport-Nachprüfung: `ergebnisse/dateiimport-vergleich.json` und `ergebnisse/dateiimport-uebersicht.json`.

## Prüfsatz aus #202 (C01)

C01 startet den unveränderten Prüfsatz aus #202 in temporären Kopien. Läuft HEAD auf demselben App-Baum wie `c101231`/`7331d2a`, wird nur einmal gerechnet; sonst wird der Basis-Baum aus `7331d2a` separat entpackt und gegen HEAD verglichen. Der Vergleich weist je Fall `behoben`, `neueRegressionen`, `weitereAbweichungen` und unveränderte Status getrennt aus. Ohne gemergten #202 muss der lokale Quellpfad dokumentiert gesetzt werden:

```sh
QA2B_QUELLE=/pfad/zu/docs/qa/qa2b-tests \
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C01 --seed 20261216
```

Der Quellpfad wird nur gelesen und in ein temporäres Verzeichnis kopiert; dort wird `app/` auf den aktuellen Stand verlinkt. Fehlt der Prüfsatz oder der Basis-Baum, endet C01 mit Status `blockiert` und Exit 2.

## Arbeitspakete

- `C01` Ausgangslage: 120 Fälle aus #202, getrennte Arbeitskopien Basis `7331d2a` (historische Sollwerte 89 bestanden / 29 Fehler / 2 offen, Gruppierung 4/19/5/1) und Patch; behobene Fälle und neue Regressionen getrennt, keine Fehlerzahl für den Patch.
- `C02` ID-Wechsel: alte/neue/beide IDs, lokale Belegung, zwei Treffer, Rückkehr, Schulwechsel, Kurzabgleich, Wiedereintritt; vollständiger, fehlender, widersprüchlicher Geburtstag. C02-10 prüft zusätzlich Note, Notiz, Geburtstag, Zustandsgleichheit und die konkrete Fehlerart.
- `C03` Datei und WebUntis in beiden Reihenfolgen: CSV-Formate, Vorschau/Bestätigung/Abbruch/Wiederholung, Geburtstagswiderspruch, GH-Diagnose. C03-10 prüft beim Konflikt die erwartete Zuordnungsmeldung (Error, kein Pruefstopp), vollständige Zustandsgleichheit und eine separat laufende gültige Gegenprobe.
- `C04` Falschzuordnungen und verpasste Treffer: Umlaute, Umschriften, Unicode, Bindestriche, Mehrfachnamen, Leerzeichen, Umbenennung, Zwillinge, gleiche Namen in verschiedenen Klassen.
- `C05` Klassenbuch und Fehlzeiten: Kürzungen 1/2/3 Zeilen und 25-Prozent-Grenzen, Kurse, Zeitfenster, Status, Minuten, Verspätungen, manuelle Einträge.
- `C06` Stundenplan und Erstsynchronisation: leere, gekürzte, fehlende, abgebrochene Antworten; Ferien, Blockwochen, Ausfall, Vertretung, Raumwechsel, Doppelsteckung, Abruffenster; geplante/gehaltene Stunden und Fehlquoten.
- `C07` Reihenfolge und Sequenz (12 Fälle): zwei/drei parallele Abrufe, alle sechs Abschlussreihenfolgen, manuell/automatisch, kurz/voll, gleiche Zeitstempel, Uhrabweichung, lokaler Eingriff. C07-08 nutzt für die legitime Korrektur nach UE ein frisch abgerufenes E-Paket; C07-09 (`c07-minimal.mts`) und C07-11 weisen das alte Paket als `Pruefstopp` mit vollständiger Zustands- und Zeitstempelgleichheit nach; C07-10 prüft `sequenz` und fehlende Abrufzeit/Serverversion; C07-12 prüft direkte und geprüfte Übernahme sowie Kompatibilität ohne Sequenz. Aufrufwege, alte/neue Bedingungen und Metadaten in `C07-NACHPRUEFUNG.md`.
- `C08` Fehler und Wiederanlauf: Abbruch an jeder Abrufgrenze, Erstimport/bestehender Bestand, Tagesautomatik, Abfragezahlen, Wiederholungen, manuelle Wiederaufnahme, fremde Defektzeile als Verfügbarkeitsfrage.
- `C09` Längsschnitt: 500 Personen, 30 Klassen, zwei Schuljahre, vier Halbjahre, Wechsel/Austritt/Rückkehr/Volljährigkeit/Zeitumstellungen, 160 Verläufe mit Erstimport, Änderung, Wiederholung und Referenzvergleich.
- `C10` Varianten: mindestens 3.000 Parameterkombinationen aus C02 bis C08 über drei feste Seeds, je Gruppe mindestens 100 Fehler/Gegenprobe-Paare, Seed/Reihenfolge/Eingabedifferenz aufgezeichnet. C10-C03 prüft beim Konflikt die erwartete Zuordnungsmeldung, vollständige Zustandsgleichheit und führt die gültige Gegenprobe immer separat aus; andere Ausnahmen gelten als Fehler.
- `C11` Aussagekraft: absichtlich verfälschte Ergebnisse (Notentausch, fehlende Notiz, verschobene Fehlzeit, falscher Zeitstempel, unerwarteter Fehler statt Stopp) müssen erkannt werden; vollständiger Zustand vor/nach Stopps inklusive Einstellungen, Beispielklassen und Sitzplan.
- `C12` Übergabe an Codex: fünf minimale ausführbare Regressionstests, App-Testort, Fundstelle, Änderungsvorschlag mit Nebenwirkungen sowie kurze deutsche Meldungen und sichere nächste Bedienschritte; Details in `C12-UEBERGABE.md`. C12-04 erwartet auf dem Abrufbranch den `Pruefstopp` für das ältere Paket und vollständige Zustandsgleichheit.
- `C13` Nachprüfung Identität (20 Gegenproben): gleichzeitige Dateien, zwischenzeitlich geänderte Vorschau (inklusive Teilimport-Prüfung beim fehlerhaften letzten Datensatz), LUSD-Code, geänderter Vorname, fehlendes Geburtsdatum auf einer oder beiden Seiten, mehrere gleichnamige Dateipersonen, legitime Korrekturen. C13-19 und C13-20 stellen C13-09 und C13-16 mit identischen Eingabefeldern als legitime Korrektur und gefährliche Verwechslung gegenüber; die Bestätigung pro Person ist in `C13-BESTAETIGUNG.md` skizziert. Unberechtigte Sperren und falsche Übernahmen werden getrennt ausgewiesen; Details in `BERICHT.md`.
- `C14` Abrufreihenfolge und Sequenz (6 Fälle): gleicher Zeitstempel und rückwärts laufende Uhr über alle sechs Abschlussreihenfolgen für drei Pakete, `abgerufen`-Zeitstempel (offenes Risiko), Kurz-/Vollabgleich mit verworfenem Vollpaket, unabhängige Datenbestände, fehlgeschlagener neuerer Abruf, direkte und geprüfte Übernahme sowie Paket ohne Sequenz.
- `C15` Einstiegspunkte und Sperren (9 Fälle): C15-01 prüft nur die Hilfsfunktion `starteUntisAbgleich`; C15-02 bis C15-09 prüfen die tatsächlichen Aufrufwege über den Quelltext-Harness `aufrufwege.mts` (echte Handler/Module, synthetische Doubles, kontrolliert gehaltene Promises): alle neun Paarungen, Doppelklick, Seitenwechsel, Abmeldung, Entsperren, Netzfehler bei Anmeldung/Abruf, abgelehnte Rückfrage, Wiederanlauf und Neustart. Der Harness lädt `stammdaten.ts` als Namespace des jeweiligen Prüfstands und reicht vorhandene Exporte (u. a. `lusdKonflikt`, `dateienAnwenden`) durch; ältere Stände ohne Exporte erhalten Stubs. Die Seitenprüfungen laufen ohne Browser und ohne Svelte-Kompilierung.
- `C16` Gemeinsamer Dateiimport und LUSD-Konflikte (20 Fälle): prüft `dateienAnwenden` und `stammdatenAnwenden` mit gültiger/ungültiger letzter Datei, gültiger Gegenprobe mit zwei Dateien, zwei und drei Vorschauen in allen Reihenfolgen, Kurswahlen, gleicher/verschiedener/einseitiger LUSD-Kennung, fehlendem Geburtstag, später korrigierter Kennung, archiviertem Kurs, zwischenzeitlichem WebUntis-Abgleich (C16-12 in beiden Importwegen, Gegenproben C16-15), gleichnamigen Dateipersonen und zwei WebUntis-Nummern. C16-04 ist getrennt in identische Zeilen (C16-04) und widersprüchliche Zeilen (C16-13), Abwahl (C16-14), vorhandene Treffer/fehlende Werte (C16-16), mehrere Kurse/drei Dateien (C16-17) sowie Hinweis/unnötige Sperren (C16-18 bis C16-20). C16-18 ist ein UI-Befund (Geschlecht/Abgang/untisId nicht sichtbar), C16-19/C16-20 sind fachlich offen. Details in `C16-DATEIIMPORT.md`; realer Browserlauf getrennt in `BROWSER-C16.md`.
- `C17` Entscheidungstabelle Bestätigung pro Person (4 Fälle): ausführbare Sollfälle für Bestätigen, Überspringen, Verwerfen und Änderung nach der Bestätigung; ohne Bestätigungsbedienung auf allen Ständen `fachlich offen`, keine Simulation als App-Test. Details in `C13-BESTAETIGUNG.md`.

## Minimaler C07-Test

```sh
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/c07-minimal.mts
```

Exit 0 = älteres Paket wird als `Pruefstopp` mit exakter Meldung abgewiesen, Status `UE` und vollständiger Zustand einschließlich Zeitstempeln bleiben gleich (auf #205 und kombiniert); Exit 1 = kein Stopp, falsche Ausnahme oder abweichender Zustand (Basis und #204).

## Hinweise zur Reproduktion

- Alle Fälle sind deterministisch; Seed steuert die Variantenauswahl in C10 und die Welt in C09.
- Tests mit `--fall` schreiben ihre Ausgabe in ein temporäres Verzeichnis und lassen den globalen Zustand unberührt.
- Die Produktbasis wird nicht verändert. Kein Merge.
