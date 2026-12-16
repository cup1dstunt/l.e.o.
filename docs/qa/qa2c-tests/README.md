# QA 2C: Unabhängiger Prüfsatz für WebUntis- und Dateiimporte

Grundlage: `docs/qa/QA2C-DeepSeek.md` (Branch `codex/qa2b-webuntis`) und `docs/qa/QA2C-Nachpruefung.md` (Branch `codex/qa2c-identitaet`).

Vergleichsstände der Nachprüfung: **Basis** `7331d2a4f02c83f5194b64b99f18215d274d20b3` (c101231, App-Baum `b9e863ab17162936cc8a894cacd843bbf2a80f98`) und **Patch** `codex/qa2c-identitaet` (`defc6ffe004357057b80f28070bbdc80397aa3f6`, App-Baum `354c36c409050ddb3471ef1fe1a0c122dce0e03d`). C01 rechnet beide getrennt: die historischen Sollwerte (89 bestanden / 29 Fehler / 2 fachlich offen) gelten für die Basis; auf dem Patch werden behobene Fälle und neue Regressionen getrennt ausgewiesen, ohne Fehlerzahl vorzugeben. Der Prüfsatz aus #202 (`49b526e`) wird nur in temporären Kopien bereitgestellt und nicht in dieses Verzeichnis kopiert.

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

`--gruppe` akzeptiert `C01` bis `C13`, eine kommagetrennte Liste oder `alle`. `--fall` führt genau eine Fall-ID aus und leitet die Gruppe aus ihrem Präfix ab. `--seed` setzt den Seed (Standard `20261216`). `--ausgabe` ist ein temporäres Ausgabeverzeichnis; ohne Angabe wird eines unter `/tmp` angelegt. Unbekannte oder leere Gruppen/Fall-IDs werden als Aufruffehler mit Exit 2 gemeldet.

**Exit-Codes:** 0 = alle Prüfungen bestanden; 1 = fachliche Fehler oder fachlich offene Fälle; 2 = Aufruffehler, unvollständiger Lauf oder Infrastrukturfehler. Nach Einzelfehlern laufen die übrigen Fälle und Gruppen weiter.

Ausgaben: je Gruppe `faelle-<GRUPPE>.jsonl` (vollständiges lokales Protokoll), `uebersicht-lauf.json`, `faelle-kompakt.json` und für C10 `varianten-paare.jsonl` mit Seed, Reihenfolge, Eingabedifferenz und Parametern je Paar. Große JSONL-Protokolle bleiben lokal; im Repo liegen nur kompakte Übersichten und minimale Beispiele.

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
- `C07` Reihenfolge: zwei/drei parallele Abrufe, alle sechs Abschlussreihenfolgen, manuell/automatisch, kurz/voll, gleiche Zeitstempel, Uhrabweichung, lokaler Eingriff. C07-09 ist der minimale Regressionstest (`c07-minimal.mts`), C07-10 prüft, welche Zeit-/Versionsinformation das Paket trägt. Aufrufwege, Erreichbarkeit und Metadaten in `C07-NACHPRUEFUNG.md`.
- `C08` Fehler und Wiederanlauf: Abbruch an jeder Abrufgrenze, Erstimport/bestehender Bestand, Tagesautomatik, Abfragezahlen, Wiederholungen, manuelle Wiederaufnahme, fremde Defektzeile als Verfügbarkeitsfrage.
- `C09` Längsschnitt: 500 Personen, 30 Klassen, zwei Schuljahre, vier Halbjahre, Wechsel/Austritt/Rückkehr/Volljährigkeit/Zeitumstellungen, 160 Verläufe mit Erstimport, Änderung, Wiederholung und Referenzvergleich.
- `C10` Varianten: mindestens 3.000 Parameterkombinationen aus C02 bis C08 über drei feste Seeds, je Gruppe mindestens 100 Fehler/Gegenprobe-Paare, Seed/Reihenfolge/Eingabedifferenz aufgezeichnet. C10-C03 prüft beim Konflikt die erwartete Zuordnungsmeldung, vollständige Zustandsgleichheit und führt die gültige Gegenprobe immer separat aus; andere Ausnahmen gelten als Fehler.
- `C11` Aussagekraft: absichtlich verfälschte Ergebnisse (Notentausch, fehlende Notiz, verschobene Fehlzeit, falscher Zeitstempel, unerwarteter Fehler statt Stopp) müssen erkannt werden; vollständiger Zustand vor/nach Stopps inklusive Einstellungen, Beispielklassen und Sitzplan.
- `C12` Übergabe an Codex: fünf minimale ausführbare Regressionstests, App-Testort, Fundstelle, Änderungsvorschlag mit Nebenwirkungen sowie kurze deutsche Meldungen und sichere nächste Bedienschritte; Details in `C12-UEBERGABE.md`.
- `C13` Nachprüfung Identität (18 Gegenproben): gleichzeitige Dateien, zwischenzeitlich geänderte Vorschau (inklusive Teilimport-Prüfung beim fehlerhaften letzten Datensatz), LUSD-Code, geänderter Vorname, fehlendes Geburtsdatum auf einer oder beiden Seiten, mehrere gleichnamige Dateipersonen, legitime Korrekturen. Unberechtigte Sperren und falsche Übernahmen werden getrennt ausgewiesen; Details in `BERICHT.md`.

## Minimaler C07-Test

```sh
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/c07-minimal.mts
```

Exit 0 = neuerer Fehlzeitenstatus bleibt erhalten (behoben), Exit 1 = älteres Paket setzt ihn zurück.

## Hinweise zur Reproduktion

- Alle Fälle sind deterministisch; Seed steuert die Variantenauswahl in C10 und die Welt in C09.
- Tests mit `--fall` schreiben ihre Ausgabe in ein temporäres Verzeichnis und lassen den globalen Zustand unberührt.
- Die Produktbasis wird nicht verändert. Kein Merge.
