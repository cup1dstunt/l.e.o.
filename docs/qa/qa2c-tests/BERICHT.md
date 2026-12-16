# QA 2C: Kurzbericht

**Zusammenfassung (Stand Etappe 3, C01–C12).** Geprüft wurde die Produktbasis `c101231` aus #201 gegen `origin/main` `7331d2a`; beide haben denselben App-Baum (`b9e863ab17162936cc8a894cacd843bbf2a80f98`), daher wurde der Stand nur einmal gerechnet. Der korrigierte Prüfsatz aus #202 (`49b526e`) reproduziert auf 120 Fällen **89 bestanden, 29 Fehler, 2 fachlich offen** in vier Ursachengruppen (Datei/Geburtstag 4, unvollständige Antworten 19, Reihenfolge 5, fremde Defektzeile 1). Der neue Prüfsatz umfasst 12 Gruppen, 134 Fälle, 3.010 Variantenkombinationen, 160 Längsschnittverläufe über 500 Personen, 5 Mutationsarten und 5 Regressionstests. Ergebnis des vollständigen Laufs (Seed `20261216`, Node `v24.21.0`, `TZ=Europe/Berlin`): **78 bestanden, 51 Fehler, 5 fachlich offen, 0 blockiert** in 15,8 s. Gefunden bleiben: stilles Überschreiben bestätigter Geburtstage, Doppelpersonen und stille Umbenennungen bei ID-Wechsel/Nummernkonflikt, dauerhafte Sperre gleicher Merkmale, stille Verluste bei Klassenbuchkürzungen unter 25 %/unter 3 Zeilen und gekürzten Plänen, leere Erstsynchronisation mit Erfolgsbuchung, Rückschritte durch veraltete Pakete sowie Doppelpersonen durch uneinheitliche Namensnormalisierung. **Urteil Patch:** Die bekannten Befunde der Produktbasis sind reproduziert, keine Regression in den 120 Fällen; der Patch behebt die neuen Ursachen nicht. **Urteil Gesamtimport:** nicht einsatzreif. Keine Produktänderung, kein Merge.

## Lauf und Abdeckung

| Gruppe | Fälle | bestanden | Fehler | fachlich offen | Dauer |
|---|---:|---:|---:|---:|---:|
| C01 Ausgangslage | 7 | 7 | 0 | 0 | 6.566 ms |
| C02 ID-Wechsel | 30 | 16 | 13 | 1 | 50 ms |
| C03 Datei/WebUntis | 14 | 10 | 4 | 0 | 94 ms |
| C04 Namen/Zuordnung | 8 | 5 | 1 | 2 | 55 ms |
| C05 Klassenbuch/Fehlzeiten | 21 | 9 | 11 | 1 | 318 ms |
| C06 Plan/Erstsynchronisation | 17 | 12 | 5 | 0 | 86 ms |
| C07 Reihenfolge | 8 | 2 | 6 | 0 | 24 ms |
| C08 Fehler/Wiederanlauf | 4 | 3 | 0 | 1 | 266 ms |
| C09 Längsschnitt | 2 | 2 | 0 | 0 | 2.710 ms |
| C10 Varianten | 8 | 2 | 6 | 0 | 5.631 ms |
| C11 Aussagekraft | 8 | 8 | 0 | 0 | 35 ms |
| C12 Übergabe | 7 | 2 | 5 | 0 | 12 ms |
| **Gesamt** | **134** | **78** | **51** | **5** | **15.848 ms** |

C09: 160 Verläufe (40 je Halbjahr), 496 ausgelöste, 480 abgeschlossene, 16 absichtlich abgebrochene und danach reparierte Vollimporte, 0 Referenzabweichungen; Welt mit 500 Personen, 30 Klassen, zwei Schuljahren, vier Halbjahren, 232 Klassenwechseln, 79 Austritten, 268 Rückkehrern, 258 Volljährigen am 29.01.2027 und beiden Berliner Zeitumstellungen. C10: 1.505 Paare (215 je Gruppe C02–C08), 3.010 einzigartige Kombinationen über die Seeds 20261216/17/18, 964 Fehlerfälle mit Abweichung, 0 fehlerhafte Gegenproben; vollständige Paarprotokolle lokal als `varianten-paare.jsonl`, nicht im Repo. C11: alle fünf Verfälschungen erkannt (Notentausch, Notiz entfernt, Fehlzeit verschoben, Zeitstempel, unerwarteter Fehler statt Stopp); vollständiger Zustand inkl. Einstellungen, Beispielklassen und Sitzplan nach Stopp unverändert. C12: fünf minimale Regressionstests, Meldungen ohne Personendaten/Ziffern, App-Testorte vorhanden.

## Ursachen (Priorität, betroffene Stände, Soll/Ist, kleinster Auslöser, Gegenprobe, Fundstelle, Reproduktion)

| Priorität | Kategorie | Betroffene Stände/Fälle | Soll | Ist / kleinster Auslöser | Gegenprobe | Fundstelle | Reproduktion |
|---|---|---|---|---|---|---|---|
| hoch | Datenverlust / falsche Zuordnung | c101231/main; C03-09/10/12, C01-U1, B8-V8, C10-C03 (215/215) | Geburtstagswiderspruch verhindert Treffer oder erhält bestätigtes Datum | Datei mit gleicher ID/Name und anderem Datum überschreibt: 25/25 Varianten; auch Datei zuerst überschreibt WebUntis | gleiche Geburtstage treffen und ändern nichts (C03-12, C10-C03) | `stammdaten.ts` `findeSchueler` (untisId-Kurzschluss), `stammdatenAnwenden/setzen`; `bausteine.ts` `stammdatenEinlesen` | `--gruppe C03 --fall C03-12`; `--gruppe C12 --fall C12-01` |
| hoch | falsche Zuordnung / Doppelanlage | c101231/main; C02-02/03/05/06/10/12/13/18/19/21/22, C10-C02 (117/215), C12-02 | ID-Wechsel stoppt oder ordnet über stabilen Anker sicher zu; Nummernkonflikt stoppt | Fehlender/abweichender Geburtstag erzeugt `u1501` neben `u1001`; Nummernkonflikt benennt fremde lokale Person still um (Geburt 2010 bleibt) | Namensänderung mit gleicher ID bleibt erfolgreich (C02-14/15/16, C04-05); lokale `u1501`-Kollision stoppt | `schuelerids.ts` `wechselMerkmale`, `pruefeZuordnung`; `zusammenfuehren.ts` `uebernehmen` | `--gruppe C02 --fall C02-02`; `--gruppe C02 --fall C02-10`; `--gruppe C12 --fall C12-02` |
| hoch | Datenverlust | c101231/main; C05-01/02/03/06/07/10/11/13/14/16/21, C01-U2, B8-V2, C10-C05 (160/215), C12-03 | Jede auffällige Verkürzung warnt/stoppt oder erhält den Bestand | 1/16, 2/16, 3/16, 1/4, 2/8 verlieren still; 2/8 im Kurzfenster; gleiche Gesamtzahl mit Zugang in Kurs B verdeckt Verlust in Kurs A | Statuskorrektur E/UE ohne Warnung (C05-17, C05-19, C10-C05); leere Antwort stoppt (C05-20) | `datencheck.ts` `verlust` (`weg >= 3 && weg/alt >= 0.25`), keine Kurs-/Zeilenbilanz | `--gruppe C05 --fall C05-16`; `--gruppe C05 --fall C05-01`; `--gruppe C12 --fall C12-03` |
| hoch | Datenverlust / falscher Erfolg | c101231/main; C06-02/03/04/08/09, C01-U2, B8-V3, C10-C06 (215/215) | Gekürzter Plan warnt/stoppt; leerer Erstimport bucht keinen Erfolg | 1/2/3 Planzeilen entfernt ohne Warnung; geplant 18→17/15; leerer Erstimport setzt `vollAbgerufen` | Ferien, Blockwoche, Ausfall, Vertretung, Raumwechsel, Doppelsteckung, Abruffenster bestehen (C06-10 bis C06-16); technischer Fehlschlag erhält Stand | `datencheck.ts` keine Plan-/Terminprüfung; `zusammenfuehren.ts` `vollAbgerufen` | `--gruppe C06 --fall C06-02`; `--gruppe C06 --fall C06-08` |
| hoch | Datenverlust | c101231/main; C07-01/02/03/04/05/06, C01-U3, B8-V5, C10-C07 (215/215), C12-04 | Fachlich neuerer Datenstand bleibt erhalten; älteres Paket wird abgelehnt | 4 von 6 Abschlussreihenfolgen setzen UE auf E/offen zurück; manuell/automatisch, kurz/voll, gleicher Zeitstempel, Uhr rückwärts (`abgerufen` 12:00→11:00Z); Feld `fehlzeiten[1001,2026-09-07].status` | richtige Reihenfolge und beide Korrekturrichtungen E↔UE bestehen (C07-07/08) | `abruf.ts` `Paket` ohne Datenstand/Zeitstempel; `zusammenfuehren.ts` `uebernehmen` | `--gruppe C07 --fall C07-02`; `--gruppe C12 --fall C12-04` |
| hoch | unnötige Sperre | c101231/main; C02-29/30, C04-06 | Echte zweite Person mit gleichen Merkmalen nicht dauerhaft ohne Auflösung sperren; gleichzeitige Umbenennung handhabbar | 3/3 Importe stoppen „Möglicherweise geänderte Schüler-ID“; keine Auflösungsfunktion; beide Namen geändert stoppt | gleiche ID mit nur einem geänderten Namen bleibt erfolgreich (C04-05) | `schuelerids.ts` `wechselMerkmale`, `pruefeZuordnung` | `--gruppe C02 --fall C02-29`; `--gruppe C02 --fall C02-30` |
| mittel | Doppelanlage | c101231/main; C04-01, C03-11, C10-C04 (42/215), C12-05 | Gleiche Identität mit abweichender Schreibweise trifft eine Person | NFC/NFD und Umlaut ohne Diakritikum: 2/10 Paare verpasst; Datei/WebUntis Umlaut+Bindestrich erzeugt `u4001` neben Dateiperson | Zwillinge/namensgleich getrennt über Geburtstag/Klasse (C04-02/03/07); Vor-/Nachnamen exakt bleiben getrennt | `stammdaten.ts` `nameNorm` (Umlautersetzung vor NFD); `zusammenfuehren.ts` Dateizuordnung; `bausteine.ts` | `--gruppe C04 --fall C04-01`; `--gruppe C03 --fall C03-11`; `--gruppe C12 --fall C12-05` |
| mittel | Testfehler / Diagnose | c101231/main; C03-13 (fantasie.test.ts) | GH-Diagnose 17/17 | Test setzt einheitlich 01.02.2007; 16 bekannte Geburten weichen ab -> 1 Treffer; konservative `geburtPasst`-Ablehnung, nicht der untisId-Kurzschluss | Direkter Vergleich mit B4-06: dort ID-Kurzschluss ohne Geburtsprüfung | `app/tests/fantasie.test.ts`, `stammdaten.ts` `geburtPasst` | `--gruppe C03 --fall C03-13` |
| offen | Fachfrage | c101231/main; B5-99/C05-99, C02-30, C04-04, C08-04 | Echte Löschung vs. Kürzung, mehrdeutige Person, Klassenwechsel ohne ID, fremde Defektzeile unterscheidbar | Jeweils äußerlich identische Antworten bzw. fehlende Mitgliedschaftsquelle; App kann nicht sicher entscheiden | B7-01/B8-V7 gestoppt ohne Datenverlust; C08-04 dokumentiert Verfügbarkeit | `datencheck.ts`, `schuelerids.ts`, `stammdaten.ts`, `abruf.ts` `getStudents` | `--gruppe C05 --fall C05-99`; `--gruppe C02 --fall C02-30`; `--gruppe C08 --fall C08-04` |

## Entscheidungsvorlagen

- **B5-99 (C05-99):** Zwei äußerlich identische Antworten (echte Löschung vs. gekürzte Lieferung) erzeugen dieselben Bytes. Fehlende Information: Zeilenanzahl, Version/Stand der Quelle, Prüfsumme, Vollständigkeitskennzeichen, Abrufzeitraum-Abdeckung. **Beibehalten** schützt vor Verlust, verhindert berechtigte Löschung; **Rückfrage** zeigt Zeitraum/Anzahl, klärt Ursache nicht; **erneuter Abruf** behebt Netzfehler, nicht wiederholte Kürzung. Entscheidung offen.
- **Mehrdeutige Person (C02-30):** Alt-ID fehlt, neue ID mit gleichem Namen+Geburtstag = ID-Wechsel oder echte zweite Person. Antworten identisch, App stoppt beide. Fehlende Information: LUSD/stabile ID, Geburtsort/weitere Merkmale, bestätigter Schulwechsel, manuelle Zuordnung. **Beibehalten** sperrt beide; **Rückfrage** braucht Auflösungsfunktion; **erneuter Abruf** entscheidet nichts. Offen.
- **Klassenwechsel ohne ID (C04-04):** Gleicher Name+Geburtstag in anderer Klasse wird als dieselbe Person verschoben; ob Klassenwechsel oder gleichnamige Person, ist ohne Klassenliste/ID nicht entscheidbar. Offen.
- **Fremde Defektzeile (C08-04/B7-01/B8-V7):** Schulweite Sperre durch eine defekte Zeile außerhalb eigener Klassen. Verfügbarkeit eingeschränkt, kein Datenverlust, Datenintegrität erhalten; keine Filterung empfohlen, solange die Zugehörigkeit aus `getStudents` nicht sicher ableitbar ist. Offen.

## App-Prüfungen und Stände

- `cd app && npm test`: **Exit 0** (alle Tests grün; `fantasie.test.ts` meldet weiterhin die bekannten zwei Befunde ohne Fehler-Exit).
- `cd app && npm run check`: **Exit 0**, `svelte-check found 0 errors and 0 warnings`.
- Keine Produktänderung; nur `docs/qa/qa2c-tests/`.
- Geprüfte Stände: Produktbasis `c101231c3fd4ce8359adff3286cc5ffe21e36ff8` (PR #201, App-Baum `b9e863ab17162936cc8a894cacd843bbf2a80f98`), `origin/main` `7331d2a4f02c83f5194b64b99f18215d274d20b3` (identischer App-Baum), Prüfsatz #202 `49b526e170f666465313793a20447490bdcb8ce7` (nur temporär bereitgestellt). Am Ende geprüft: `origin/main` unverändert, kein neuer Produktcode; identische App-Stände nur einmal gerechnet.

## Urteil

**Patch:** Keine Regression in C01–C08; die bekannten B4/B5/B6-Risiken sind reproduziert und in Varianten belegt. Der Patch löst die neuen Ursachen (Geburtstagswiderspruch, ID-Wechsel/Nummernkonflikt, Plan-/Klassenbuchvollständigkeit, Reihenfolge, Normalisierung) nicht. **Gesamtimport:** nicht einsatzreif; Datenverlust, falsche Zuordnung, Doppelanlagen und unnötige Sperren bleiben reproduzierbar. Echte WebUntis-Antworten und Geräte bleiben separat zu prüfen.

## Verbleibende Grenzen

Alles synthetisch, lokale Sitzungssimulation, keine echten Schul-/Schülerdaten, keine Netzaufrufe, keine neuen Abhängigkeiten. C10 speichert vollständige Paarprotokolle nur lokal (`varianten-paare.jsonl`); im Repo liegen kompakte Übersicht und minimale Beispiele. Die Mutationskontrolle prüft den Prüfer selbst, nicht die echte WebUntis-Quelle. Offene Fachfragen sind ausdrücklich nicht entschieden.
