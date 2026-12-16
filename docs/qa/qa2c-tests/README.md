# QA 2C: Unabhängiger Prüfsatz für WebUntis- und Dateiimporte

Grundlage: `docs/qa/QA2C-DeepSeek.md` (Branch `codex/qa2b-webuntis`). Produktbasis sind `c101231` aus #201 und der aktuelle `origin/main` (`7331d2a`). Beide haben denselben App-Baum (`b9e863ab17162936cc8a894cacd843bbf2a80f98`), daher wird der Stand nur einmal gerechnet. Der Prüfsatz aus #202 (`49b526e`) wird nur in temporären Kopien bereitgestellt und nicht in dieses Verzeichnis kopiert.

Es werden ausschließlich erfundene Daten, lokale Sitzungssimulation und eine feste Uhr verwendet. Keine echten Schul- oder Schülerdaten, keine Netzaufrufe, keine neuen Abhängigkeiten. Node 24, `TZ=Europe/Berlin`.

## Vollständiger Startbefehl

```sh
cd <repo>
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2c-lauf
```

Beispiele für Gruppe, Fall-ID und Seed:

```sh
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C03 --seed 20261216 --ausgabe /tmp/qa2c-c03
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C03 --fall C03-09 --seed 20261216
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C05,C06 --seed 20261217 --ausgabe /tmp/qa2c-c05c06
```

`--gruppe` akzeptiert `C01` bis `C12`, eine kommagetrennte Liste oder `alle`. `--fall` führt genau eine Fall-ID aus und leitet die Gruppe aus ihrem Präfix ab. `--seed` setzt den Seed (Standard `20261216`). `--ausgabe` ist ein temporäres Ausgabeverzeichnis; ohne Angabe wird eines unter `/tmp` angelegt. Unbekannte oder leere Gruppen/Fall-IDs werden als Aufruffehler mit Exit 2 gemeldet.

**Exit-Codes:** 0 = alle Prüfungen bestanden; 1 = fachliche Fehler oder fachlich offene Fälle; 2 = Aufruffehler, unvollständiger Lauf oder Infrastrukturfehler. Nach Einzelfehlern laufen die übrigen Fälle und Gruppen weiter.

Ausgaben: je Gruppe `faelle-<GRUPPE>.jsonl` (vollständiges lokales Protokoll), `uebersicht-lauf.json`, `faelle-kompakt.json` und für C10 `varianten-paare.jsonl` mit Seed, Reihenfolge, Eingabedifferenz und Parametern je Paar. Große JSONL-Protokolle bleiben lokal; im Repo liegen nur kompakte Übersichten und minimale Beispiele.

## Prüfsatz aus #202 (C01)

C01 startet den unveränderten Prüfsatz aus #202 in einer temporären Kopie. Ohne gemergten #202 muss der lokale Quellpfad dokumentiert gesetzt werden:

```sh
QA2B_QUELLE=/pfad/zu/docs/qa/qa2b-tests \
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C01 --seed 20261216
```

Der Quellpfad wird nur gelesen und in ein temporäres Verzeichnis kopiert; dort wird `app/` auf den aktuellen Stand verlinkt. Fehlt der Prüfsatz, endet C01 mit Status `blockiert` und Exit 2.

## Arbeitspakete

- `C01` Ausgangslage: 120 Fälle aus #202, Vergleich c101231/main, 89 bestanden / 29 Fehler / 2 offen, Gruppierung der 29 Fehler nach Ursache.
- `C02` ID-Wechsel: alte/neue/beide IDs, lokale Belegung, zwei Treffer, Rückkehr, Schulwechsel, Kurzabgleich, Wiedereintritt; vollständiger, fehlender, widersprüchlicher Geburtstag.
- `C03` Datei und WebUntis in beiden Reihenfolgen: CSV-Formate, Vorschau/Bestätigung/Abbruch/Wiederholung, Geburtstagswiderspruch, GH-Diagnose.
- `C04` Falschzuordnungen und verpasste Treffer: Umlaute, Umschriften, Unicode, Bindestriche, Mehrfachnamen, Leerzeichen, Umbenennung, Zwillinge, gleiche Namen in verschiedenen Klassen.
- `C05` Klassenbuch und Fehlzeiten: Kürzungen 1/2/3 Zeilen und 25-Prozent-Grenzen, Kurse, Zeitfenster, Status, Minuten, Verspätungen, manuelle Einträge.
- `C06` Stundenplan und Erstsynchronisation: leere, gekürzte, fehlende, abgebrochene Antworten; Ferien, Blockwochen, Ausfall, Vertretung, Raumwechsel, Doppelsteckung, Abruffenster; geplante/gehaltene Stunden und Fehlquoten.
- `C07` Reihenfolge: zwei/drei parallele Abrufe, alle sechs Abschlussreihenfolgen, manuell/automatisch, kurz/voll, gleiche Zeitstempel, Uhrabweichung, lokaler Eingriff.
- `C08` Fehler und Wiederanlauf: Abbruch an jeder Abrufgrenze, Erstimport/bestehender Bestand, Tagesautomatik, Abfragezahlen, Wiederholungen, manuelle Wiederaufnahme, fremde Defektzeile als Verfügbarkeitsfrage.
- `C09` Längsschnitt: 500 Personen, 30 Klassen, zwei Schuljahre, vier Halbjahre, Wechsel/Austritt/Rückkehr/Volljährigkeit/Zeitumstellungen, 160 Verläufe mit Erstimport, Änderung, Wiederholung und Referenzvergleich.
- `C10` Varianten: mindestens 3.000 Parameterkombinationen aus C02–C08 über drei feste Seeds, je Gruppe mindestens 100 Fehler/Gegenprobe-Paare, Seed/Reihenfolge/Eingabedifferenz aufgezeichnet.
- `C11` Aussagekraft: absichtlich verfälschte Ergebnisse (Notentausch, fehlende Notiz, verschobene Fehlzeit, falscher Zeitstempel, unerwarteter Fehler statt Stopp) müssen erkannt werden; vollständiger Zustand vor/nach Stopps inklusive Einstellungen, Beispielklassen und Sitzplan.
- `C12` Übergabe an Codex: fünf minimale ausführbare Regressionstests, App-Testort, Fundstelle, Änderungsvorschlag mit Nebenwirkungen sowie kurze deutsche Meldungen und sichere nächste Bedienschritte; Details in `C12-UEBERGABE.md`.

## Hinweise zur Reproduktion

- Alle Fälle sind deterministisch; Seed steuert die Variantenauswahl in C10 und die Welt in C09.
- Tests mit `--fall` schreiben ihre Ausgabe in ein temporäres Verzeichnis und lassen den globalen Zustand unberührt.
- Die Produktbasis wird nicht verändert. Kein Merge.
