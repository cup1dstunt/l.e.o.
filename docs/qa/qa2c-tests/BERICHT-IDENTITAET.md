# QA 2C: Kurzbericht (Stand Nachprüfung)

**Zusammenfassung (Anschlussauftrag QA 2C, C01 bis C13).** Der Prüfsatz wurde auf zwei getrennten Arbeitskopien gerechnet: Basis `7331d2a4f02c83f5194b64b99f18215d274d20b3` (identisch mit `c101231`, App-Baum `b9e863ab17162936cc8a894cacd843bbf2a80f98`) und Patch `codex/qa2c-identitaet` (`defc6ffe004357057b80f28070bbdc80397aa3f6`, App-Baum `354c36c409050ddb3471ef1fe1a0c122dce0e03d`). Der 120er-Satz aus #202 (`49b526e`) reproduziert auf der Basis die historischen Sollwerte **89 bestanden, 29 Fehler, 2 fachlich offen**; auf dem Patch sind es **90 bestanden, 28 Fehler, 2 fachlich offen**. Auf dem Patch behoben: **B4-06, B8-V8**; neue Regression im 120er-Satz: **B4-10** (legitime Datei-Korrektur des Geburtsdatums bei gleicher Kennung wird still als Konflikt blockiert), unverändert bleiben 27 Fehler, 88 bestandene und 2 offene Fälle. Der erweiterte Prüfsatz umfasst 13 Gruppen, **154 Fälle**, 3.010 Variantenkombinationen, 160 Längsschnittverläufe, 5 Mutationsarten und 18 neue Gegenproben in C13. Ergebnis des vollständigen Laufs (Seed `20261216`, Node `v26.12.1`, `TZ=Europe/Berlin`): **Basis 87 bestanden / 61 Fehler / 6 fachlich offen / 0 blockiert** (16,1 s), **Patch 94 bestanden / 54 Fehler / 6 fachlich offen / 0 blockiert** (22,9 s). Neue Gegenproben zeigen weiterhin falsche Übernahmen und Doppelanlagen (gleichzeitige Dateien, mehrere gleichnamige Dateipersonen, Teilimport bei zwischenzeitlich geänderter Vorschau) sowie unnötige Sperren (geänderter Vorname mit einseitig bekanntem Geburtstag, Datei-Geburtsdatums-Korrektur). Der Patch verbessert LUSD-Konflikte, den Schutz vor stiller Vorschau-Überschreibung und die Atomarität bei fehlerhaftem letzten WebUntis-Datensatz. Keine Produktänderung, kein Merge.

## Vergleich je Fall: Basis 7331d2a gegen Patch codex/qa2c-identitaet

C01 rechnet die Basis in einer separaten Arbeitskopie und hält die historischen Sollwerte der Referenz `ergebnisse/c01-referenz.json` fest; für den Patch wird keine Fehlerzahl vorgegeben. Vollständiger Fallvergleich in `ergebnisse/vergleich-basis-patch.json` (154 Fälle sowie 120er-C01-Liste), kompakte Kennzahlen in `ergebnisse/uebersicht.json`.

| 120er-Satz aus #202 | bestanden | Fehler | fachlich offen |
|---|---:|---:|---:|
| Basis 7331d2a (Referenz, bestätigt) | 89 | 29 | 2 |
| Patch codex/qa2c-identitaet | 90 | 28 | 2 |

- **Auf dem Patch behoben (120er):** B4-06, B8-V8.
- **Neue Regression (120er):** B4-10. Datei mit id 4001 und korrigiertem Geburtsdatum 2008-05-06 gegen bekannte Person 2008-05-05: Basis zeigt Treffer und übernimmt die Korrektur, Patch zählt die Zeile als Konflikt (1) und überspringt sie still.
- **Unverändert (120er):** 88 bestanden, 27 Fehler, 2 offen.

Gesamtprüfsatz, alle geänderten Fälle zwischen Basis und Patch (13 der 154 Fälle; C01-01 ist die Folge des Vergleichs selbst):

| Fall | Basis | Patch | Art |
|---|---|---|---|
| C01-01 | bestanden | Fehler | Folge der neuen Regression B4-10 im 120er-Satz |
| C02-10 | Fehler | bestanden | behoben (Nummernkonflikt stoppt mit Error-Meldung) |
| C03-09 | Fehler | bestanden | behoben (Datei-Konflikt wird als Konflikt gemeldet) |
| C03-10 | Fehler | bestanden | behoben (Stoppmeldung und Zustandsgleichheit statt Überschreiben) |
| C03-12 | Fehler | bestanden | behoben (25 Varianten ohne stilles Überschreiben) |
| C10-C03 | Fehler | bestanden | behoben (215 Konfliktpaare mit Meldung und Zustandsgleichheit, Gegenproben 215/215) |
| C12-01 | Fehler | bestanden | behoben (Regressionstest widersprüchliches Datei-Geburtsdatum) |
| C13-04 | Fehler | bestanden | behoben (geänderter Geburtstag wird nicht still überschrieben) |
| C13-05 | Fehler | bestanden | behoben (LUSD-Konflikt abgelehnt) |
| C13-07 | Fehler | bestanden | behoben (fremder Name bei bekannter LUSD-Kennung stoppt) |
| C13-09 | bestanden | Fehler | neue Regression: unnötige Sperre bei geändertem Vornamen und einseitigem Geburtstag |
| C13-16 | bestanden | Fehler | neue Regression: legitime Datei-Geburtsdatums-Korrektur blockiert (gleiche Ursache wie B4-10) |
| C13-18 | Fehler | bestanden | behoben (fehlerhafter letzter WebUntis-Datensatz löst keinen Teilimport aus) |

C13-02, C13-03, C13-12 und C13-13 scheitern auf Basis und Patch (falsche Übernahmen/Doppelanlagen/Teilimport, siehe C13-Tabelle). C13-17 ist auf beiden Ständen fachlich offen (sicherer Stopp, manuelle Auflösung fehlt).

## Lauf und Abdeckung (154 Fälle)

| Gruppe | Fälle | Basis best./Fehler/offen | Patch best./Fehler/offen | Dauer Basis / Patch |
|---|---:|---:|---:|---:|
| C01 Ausgangslage | 7 | 7 / 0 / 0 | 6 / 1 / 0 | 6.559 / 13.166 ms |
| C02 ID-Wechsel | 30 | 16 / 13 / 1 | 17 / 12 / 1 | 58 / 48 ms |
| C03 Datei/WebUntis | 14 | 10 / 4 / 0 | 13 / 1 / 0 | 97 / 96 ms |
| C04 Namen/Zuordnung | 8 | 5 / 1 / 2 | 5 / 1 / 2 | 60 / 56 ms |
| C05 Klassenbuch/Fehlzeiten | 21 | 9 / 11 / 1 | 9 / 11 / 1 | 319 / 328 ms |
| C06 Plan/Erstsynchronisation | 17 | 12 / 5 / 0 | 12 / 5 / 0 | 83 / 84 ms |
| C07 Reihenfolge | 10 | 2 / 8 / 0 | 2 / 8 / 0 | 27 / 27 ms |
| C08 Fehler/Wiederanlauf | 4 | 3 / 0 / 1 | 3 / 0 / 1 | 257 / 279 ms |
| C09 Längsschnitt | 2 | 2 / 0 / 0 | 2 / 0 / 0 | 2.763 / 2.817 ms |
| C10 Varianten | 8 | 2 / 6 / 0 | 3 / 5 / 0 | 5.728 / 5.912 ms |
| C11 Aussagekraft | 8 | 8 / 0 / 0 | 8 / 0 / 0 | 33 / 31 ms |
| C12 Übergabe | 7 | 2 / 5 / 0 | 3 / 4 / 0 | 16 / 13 ms |
| C13 Nachprüfung Identität | 18 | 9 / 8 / 1 | 11 / 6 / 1 | 52 / 59 ms |
| **Gesamt** | **154** | **87 / 61 / 6** | **94 / 54 / 6** | **16.054 / 22.917 ms** |

C09 unverändert: 160 Verläufe, 496 ausgelöste, 480 abgeschlossene, 16 absichtlich abgebrochene und reparierte Vollimporte, 0 Referenzabweichungen, Welt mit 500 Personen, 30 Klassen, 232 Klassenwechseln, 79 Austritten, 268 Rückkehrern, 258 Volljährigen am 29.01.2027 und beiden Berliner Zeitumstellungen. C10: 1.505 Paare, 3.010 einzigartige Kombinationen über die Seeds 20261216/17/18; Basis 6 Gruppen mit Fehlerfällen, Patch 5 Gruppen (C10-C03 jetzt bestanden); 0 fehlerhafte Gegenproben in C10-C03, vollständige Paarprotokolle nur lokal (`varianten-paare.jsonl`). C11: alle fünf Verfälschungen erkannt, Zustand nach Stopps vollständig unverändert. C12: fünf Regressionstests, jetzt 3 bestanden / 4 Fehler auf dem Patch (vorher 2/5; C12-01 behoben).

## Punkt 2: Konfliktprüfungen C02-10, C03-10, C10-C03

- **C02-10** prüft jetzt zusätzlich Note (Wert 7 bei `u1001`), Notiz (`q-0-u1001` bei `u1001`), Geburtstag 2010-10-10 und Name der lokalen Person `lokal-1501`, die konkrete Fehlerart (`Error`, nicht `Pruefstopp`) und die exakte Meldung „Abgleich gestoppt. Widersprüchliche Personendaten zur selben Schüler-ID. Bitte die Zuordnung in WebUntis prüfen.“ sowie volle Zustandsgleichheit und Datenschutz der Meldung. Basis: Fehler (stille Umbenennung, `Alex Gleich`); Patch: bestanden.
- **C03-10** prüft den Konflikt Datei zuerst, danach WebUntis mit abweichendem Geburtsdatum: erwartete Zuordnungsmeldung (Error, exakte Zeichenkette), vollständige Zustandsgleichheit, unveränderte Person ohne WebUntis-Nummer. Die gültige Gegenprobe (gleiches Geburtsdatum) läuft immer separat in einem eigenen Zustand und prüft Zuordnung ohne Doppelperson. Eine unerwartete Ausnahme zählt als Fehler, nicht als bestandener Stopp. Basis: Fehler (überschreibt still, `untisId` wird gesetzt); Patch: bestanden (Meldung, Zustand gleich, Gegenprobe bestanden).
- **C10-C03** prüft in beiden Reihenfolgen beim Konflikt die erwartete Meldung bzw. den Vorschau-Konflikt (`konflikte = 1`, kein Treffer, keine Neuanlage), volle Zustandsgleichheit und führt die gültige Gegenprobe mit gleichem Geburtsdatum immer separat aus; unerwartete Ausnahmen werden als Fehler gewertet. Ergebnis über 215 Paare und drei Seeds: Basis 215/215 Fehlerfälle, 0 Gegenprobenfehler; Patch 0/215 Fehlerfälle, 0 Gegenprobenfehler.

## Punkt 3: Neue Gegenproben C13 (18 Fälle)

| Fall | Gegenprobe | Basis | Patch | Befund |
|---|---|---|---|---|
| C13-01 | Gleichzeitige Dateien, gleiche Person gleicher Geburtstag | bestanden | bestanden | eine Person, ein Kurseintrag |
| C13-02 | Gleichzeitige Dateien, gleiche Person widersprüchliches Geburtsdatum | Fehler | Fehler | falsche Übernahme: zwei Personen (2008-03-04 und 2009-05-06), kein Konflikt |
| C13-03 | Zwischenzeitlich geänderte Vorschau, letzter Datensatz widersprüchlich | Fehler | Fehler | Teilimport: erste Zeile (Mail) wird angewendet, letzte still übersprungen bzw. auf Basis überschrieben |
| C13-04 | Zwischenzeitlich geänderter Geburtstag | Fehler | bestanden | Patch überschreibt den neuen Geburtstag nicht; Basis überschreibt still |
| C13-05 | LUSD-Code mit widersprüchlichem Geburtsdatum | Fehler | bestanden | Patch meldet Konflikt (1), Zustand gleich; Basis überschreibt |
| C13-06 | LUSD-Code, legitime Klassen-/Mail-Korrektur | bestanden | bestanden | dieselbe Person, Notiz und Note bleiben |
| C13-07 | LUSD-Code A mit Name/Geburtstag von Person B | Fehler | bestanden | Patch: Konflikt, Zustand gleich; Basis überschreibt Person A |
| C13-08 | Geänderter Vorname, gleiche ID, Geburtstag beidseitig gleich | bestanden | bestanden | legitime Umbenennung, Spuren bleiben |
| C13-09 | Geänderter Vorname, Geburtstag nur einseitig bekannt | bestanden | Fehler | **unnötige Sperre auf dem Patch** (beide Richtungen stoppen mit „Widersprüchliche Personendaten“) |
| C13-10 | Fehlendes Geburtsdatum einseitig/beidseitig, gleicher Name | bestanden | bestanden | Zuordnung erlaubt, Datum bleibt bzw. wird ergänzt |
| C13-11 | Geänderter Vorname mit widersprüchlichem Geburtstag | bestanden | bestanden | Stopp vor jeder Änderung, Spuren bleiben |
| C13-12 | Zwei gleichnamige Dateipersonen, verschiedener Geburtstag | Fehler | Fehler | **Doppelanlage:** dritte Person `u4001` statt Zuordnung zur passenden Dateiperson |
| C13-13 | Zwei gleichnamige Dateipersonen, gleicher Geburtstag | Fehler | Fehler | **Doppelanlage:** dritte Person statt Stopp bei Mehrdeutigkeit |
| C13-14 | Legitime Nachnamenskorrektur, gleiche ID, gleicher Geburtstag | bestanden | bestanden | übernommen, Spuren bleiben |
| C13-15 | Datei ergänzt fehlendes Geburtsdatum ohne Kennung | bestanden | bestanden | Treffer statt Neuanlage |
| C13-16 | Datei-Geburtsdatums-Korrektur bei gleicher ID | bestanden | Fehler | **unnötige Sperre auf dem Patch** (Konflikt 1 statt Korrektur, gleiche Ursache wie B4-10) |
| C13-17 | WebUntis-Geburtsdatums-Korrektur bei gleicher ID | fachlich offen | fachlich offen | sicherer Stopp, aber keine manuelle Auflösung: Entscheidung offen |
| C13-18 | Fehlerhafter letzter Datensatz im WebUntis-Paket | Fehler | bestanden | Patch stoppt vor jeder Änderung (kein Teilimport von Ben Neu); Basis legt Ben an und überschreibt Lara |

Zusammenfassung C13: **Falsche Übernahmen/Doppelanlagen** bleiben auf dem Patch bei C13-02, C13-12, C13-13 und als Teilimport bei C13-03; **unnötige Sperren** kommen auf dem Patch bei C13-09 und C13-16 hinzu; **offen** bleibt C13-17. Der Patch verbessert C13-04, C13-05, C13-07 und C13-18; die übrigen gültigen Gegenproben bestehen auf beiden Ständen.

## Punkt 4: C07 Aufrufwege, Reihenfolgen, Metadaten

Details in `C07-NACHPRUEFUNG.md`. Kurz:

- **Erreichbare Aufrufwege:** manueller Abruf (WebUntis-Seite, Knopf während des Laufs deaktiviert), automatischer Abruf (`untisAutoVersuchen`, 30-Minuten-Takt, `untisAuto.laeuft` schützt nur gegen sich selbst) und Anmeldung (Anmeldungen-Seite, eigener Zustand). Manueller und automatischer Abruf prüfen sich nicht gegenseitig; **zwei parallele Abrufe auf demselben `d` sind damit nachweislich möglich**. Drei parallele Abrufe brauchen das Überlappen der drei Einstiege, etwa manueller Abruf läuft beim Navigieren zur Anmeldungen-Seite weiter und die Automatik ist fällig; das ist code-seitig möglich, aber kein regulärer Browserablauf.
- **Sechs Abschlussreihenfolgen C07-02:** alle sechs sind als simulierte Paketübergaben mit gesteuerten Promises geprüft. Basis und Patch gleich: 2 korrekt (`alt > mid > neu`, `mid > alt > neu`), 4 Rückschritte (`alt > neu > mid`, `mid > neu > alt`, `neu > alt > mid`, `neu > mid > alt`). C07-01, C07-03 und C07-04 bilden erreichbare Konstellationen mit zwei parallelen Abrufen ab; C07-02 bleibt eine Simulation dreier paralleler Pakete.
- **Zeit-/Versionsinformation:** Das `Paket` enthält keine Abrufstart-/Abrufende-Zeit, keine Paket-ID/Sequenz, keinen Server-Datenstand und keine Version. Vorhanden sind nur Zeiträume (`von`, `bis`, `tageVon`, `tageBis`, `klassenbuchAb`, `prueftage`, `gegencheck`), die keine Frische belegen. Lokal wird `d.einstellungen.untis.abgerufen` erst bei der Übernahme auf die aktuelle Uhr gesetzt und nicht mit dem Paket verglichen. C07-10 prüft das und schlägt auf beiden Ständen fehl.
- **Minimaler Test:** `c07-minimal.mts` bzw. Fall `C07-09`: ein Zielstatus, zwei nacheinander abgerufene Pakete (alt `offen` 12:00, neu `UE` 12:10), Übernahme neu dann alt, Soll `UE`, Ist auf Basis und Patch `offen`. Einzelbefehl in `C07-NACHPRUEFUNG.md`.

## Ursachen und offene Punkte

| Priorität | Kategorie | Betroffene Stände/Fälle | Soll | Ist / kleinster Auslöser | Gegenprobe | Fundstelle | Reproduktion |
|---|---|---|---|---|---|---|---|
| hoch | Datenverlust / falsche Zuordnung | Basis; Patch behoben für C03-09/10/12, C10-C03, C12-01; C03-11 bleibt | Geburtstagswiderspruch verhindert Treffer oder erhält bestätigtes Datum | Basis: Datei mit gleicher ID/Name und anderem Datum überschreibt (25/25 Varianten); Patch: Konflikt/Vorschau-Stopp statt Überschreiben | gleiche Geburtstage treffen korrekt (C03-12, C10-C03) | `stammdaten.ts` `findeSchueler`, `stammdatenAnwenden`; `bausteine.ts` `stammdatenEinlesen`; `zusammenfuehren.ts` | `--gruppe C03 --fall C03-10`; `--gruppe C10 --fall C10-C03` |
| hoch | falsche Zuordnung / Doppelanlage | Basis und Patch; C02-02/03/05/06/12/13/18/19/21/22, C02-29, C10-C02, C12-02 | ID-Wechsel stoppt oder ordnet über stabilen Anker sicher zu; keine Doppelperson | Fehlender/abweichender Geburtstag erzeugt `u1501` neben `u1001`; Nummernkonflikt (C02-10) auf Patch behoben; mehrdeutige/echte zweite Person bleibt gesperrt | Namensänderung mit gleicher ID bleibt erfolgreich (C02-14/15/16, C04-05); C02-10 stoppt jetzt korrekt | `schuelerids.ts` `wechselMerkmale`, `pruefeZuordnung`; `zusammenfuehren.ts` `uebernehmen` | `--gruppe C02 --fall C02-02`; `--gruppe C02 --fall C02-10`; `--gruppe C12 --fall C12-02` |
| hoch | Datenverlust / Teilimport | Basis und Patch; C13-03, C13-02, C13-12, C13-13 | Stale Vorschau/mehrdeutige Dateipersonen stoppen vor jeder Änderung; keine dritte Person | C13-03: erste Zeile wird übernommen, letzte widersprüchliche still übersprungen; C13-02 zwei Personen; C13-12/13 dritte Person `u4001` | C13-18 zeigt korrekte Atomarität für WebUntis-Paket auf Patch; C13-01 gültige gleichzeitige Dateien bestehen | `stammdaten.ts` `stammdatenAnwenden` (Treffer-Schleife mit `continue`), `zusammenfuehren.ts` `ausDatei` (nur `passt.length === 1`) | `--gruppe C13 --fall C13-03`; `--gruppe C13 --fall C13-12` |
| hoch | unnötige Sperre | Basis und Patch; C13-09, C13-16, C04-06; Patch zusätzlich B4-10 | Legitime Korrekturen (Vorname, Geburtsdatum) ohne Widerspruch nicht sperren; Auflösung bei echter Mehrdeutigkeit | Patch blockt geänderten Vornamen mit einseitigem Geburtstag (C13-09) und Datei-Geburtsdatums-Korrektur bei gleicher ID (C13-16/B4-10); keine manuelle Auflösung | C13-08/14 legitime Namensänderungen bestehen; C13-11 beidseitiger Geburtstagswiderspruch stoppt korrekt | `schuelerids.ts` `pruefeZuordnung` (neue Bedingung `!!a.geburt !== !!b.geburt`); `stammdaten.ts` Konfliktfilter `konflikte` | `--gruppe C13 --fall C13-09`; `--gruppe C13 --fall C13-16` |
| hoch | Datenverlust | Basis und Patch; C05-01/02/03/06/07/10/11/13/14/16/21, C10-C05 (160/215), C12-03 | Jede auffällige Verkürzung warnt/stoppt oder erhält den Bestand | 1/16, 2/16, 3/16, 1/4, 2/8 verlieren still; gleiche Gesamtzahl mit Zugang in Kurs B verdeckt Verlust in Kurs A | Statuskorrektur E/UE ohne Warnung (C05-17, C05-19); leere Antwort stoppt (C05-20) | `datencheck.ts` `verlust` (`weg >= 3 && weg/alt >= 0.25`) | `--gruppe C05 --fall C05-16`; `--gruppe C12 --fall C12-03` |
| hoch | Datenverlust / falscher Erfolg | Basis und Patch; C06-02/03/04/08/09, C10-C06 (215/215) | Gekürzter Plan warnt/stoppt; leerer Erstimport bucht keinen Erfolg | 1/2/3 Planzeilen entfernt ohne Warnung; leerer Erstimport setzt `vollAbgerufen` | Ferien, Blockwoche, Ausfall, Vertretung, Raumwechsel, Doppelsteckung, Abruffenster bestehen (C06-10 bis C06-16) | `datencheck.ts` keine Plan-/Terminprüfung; `zusammenfuehren.ts` `vollAbgerufen` | `--gruppe C06 --fall C06-02`; `--gruppe C06 --fall C06-08` |
| hoch | Datenverlust | Basis und Patch; C07-01 bis C07-06, C10-C07 (215/215), C12-04 | Fachlich neuerer Datenstand bleibt erhalten; älteres Paket wird abgelehnt | 4 von 6 Abschlussreihenfolgen setzen UE auf E/offen zurück; manuell/automatisch, kurz/voll, gleicher Zeitstempel, Uhr rückwärts; Feld `fehlzeiten[1001,2026-09-07].status` | richtige Reihenfolge und beide Korrekturrichtungen E↔UE bestehen (C07-07/08); C07-09 minimaler Test | `abruf.ts` `Paket` ohne Zeit-/Versionsfeld; `zusammenfuehren.ts` `uebernehmen` | `--gruppe C07 --fall C07-09`; `--gruppe C07 --fall C07-02` |
| mittel | Doppelanlage / Normalisierung | Basis und Patch; C04-01, C03-11, C10-C04 (42/215), C12-05 | Gleiche Identität mit abweichender Schreibweise trifft eine Person | NFC/NFD und Umlaut ohne Diakritikum: 2/10 Paare verpasst; Umlaut+Bindestrich erzeugt `u4001` neben Dateiperson | Zwillinge/namensgleich getrennt über Geburtstag/Klasse (C04-02/03/07) | `stammdaten.ts` `nameNorm`; `zusammenfuehren.ts` Dateizuordnung | `--gruppe C04 --fall C04-01`; `--gruppe C12 --fall C12-05` |
| mittel | Testfehler / Diagnose | Basis und Patch; C03-13 (`fantasie.test.ts`) | GH-Diagnose 17/17 | Test setzt einheitlich 01.02.2007; 16 bekannte Geburten weichen ab, 1 Treffer | konservative `geburtPasst`-Ablehnung, nicht der untisId-Kurzschluss | `app/tests/fantasie.test.ts`, `stammdaten.ts` `geburtPasst` | `--gruppe C03 --fall C03-13` |
| offen | Fachfrage | Basis und Patch; B5-99/C05-99, C02-30, C04-04, C04-06, C08-04, C13-17 | Echte Löschung vs. Kürzung, mehrdeutige Person, Klassenwechsel ohne ID, fremde Defektzeile, manuelle Geburtsdatums-Auflösung unterscheidbar | Jeweils äußerlich identische Antworten bzw. fehlende Mitgliedschaftsquelle oder Auflösungsfunktion; App kann nicht sicher entscheiden | C13-17 zeigt sicheren Stopp ohne Datenverlust, aber ohne Auflösungsweg | `datencheck.ts`, `schuelerids.ts`, `stammdaten.ts`, `abruf.ts` `getStudents` | `--gruppe C05 --fall C05-99`; `--gruppe C02 --fall C02-30`; `--gruppe C13 --fall C13-17` |

## Entscheidungsvorlagen

- **B5-99 (C05-99):** Zwei äußerlich identische Antworten (echte Löschung vs. gekürzte Lieferung) erzeugen dieselben Bytes. Fehlende Information: Zeilenanzahl, Version/Stand der Quelle, Prüfsumme, Vollständigkeitskennzeichen, Abrufzeitraum-Abdeckung. **Beibehalten** schützt vor Verlust, verhindert berechtigte Löschung; **Rückfrage** zeigt Zeitraum/Anzahl, klärt Ursache nicht; **erneuter Abruf** behebt Netzfehler, nicht wiederholte Kürzung. Entscheidung offen.
- **Mehrdeutige Person (C02-30):** Alt-ID fehlt, neue ID mit gleichem Namen und Geburtstag = ID-Wechsel oder echte zweite Person. Antworten identisch, App stoppt beide. Fehlende Information: LUSD/stabile ID, Geburtsort/weitere Merkmale, bestätigter Schulwechsel, manuelle Zuordnung. **Beibehalten** sperrt beide; **Rückfrage** braucht Auflösungsfunktion; **erneuter Abruf** entscheidet nichts. Offen.
- **Klassenwechsel ohne ID (C04-04):** Gleicher Name und Geburtstag in anderer Klasse wird als dieselbe Person verschoben; ob Klassenwechsel oder gleichnamige Person, ist ohne Klassenliste/ID nicht entscheidbar. Offen.
- **Fremde Defektzeile (C08-04/B7-01/B8-V7):** Schulweite Sperre durch eine defekte Zeile außerhalb eigener Klassen. Verfügbarkeit eingeschränkt, kein Datenverlust, Datenintegrität erhalten; keine Filterung empfohlen, solange die Zugehörigkeit aus `getStudents` nicht sicher ableitbar ist. Offen.
- **Geburtsdatums-Korrektur (C13-17):** Bekannte abweichende Geburtsdaten zwischen Datei/WebUntis und L.E.O. werden auf dem Patch gestoppt. Das schützt vor Verwechslung, blockiert aber legitime Korrekturen (C13-16, B4-10) und hat keine manuelle Auflösung. Entscheidung offen.

## App-Prüfungen und Stände

- `cd app && npm test`: **Exit 0** auf Basis und auf dem Patch (Node `v26.12.1`, alle Testdateien grün). `npm run check` wurde in den Arbeitskopien nicht erneut ausgeführt, weil `node_modules` dort fehlt; der Produktcode wurde nicht verändert.
- Keine Produktänderung durch diesen PR; nur `docs/qa/qa2c-tests/`.
- Geprüfte Stände: Basis `7331d2a4f02c83f5194b64b99f18215d274d20b3` (App-Baum `b9e863ab17162936cc8a894cacd843bbf2a80f98`, identisch mit `c101231`/PR #201), Patch `codex/qa2c-identitaet` `defc6ffe004357057b80f28070bbdc80397aa3f6` (App-Baum `354c36c409050ddb3471ef1fe1a0c122dce0e03d`), Prüfsatz #202 `49b526e170f666465313793a20447490bdcb8ce7` (nur temporär bereitgestellt). Getrennte Arbeitskopien: `/opt/data/workspace/leo-qa2c-base` und `/opt/data/workspace/leo-qa2c-patch`.

## Urteil

**Basis:** nicht einsatzreif; die bekannten Befunde aus C01 bis C08 bleiben reproduziert (stilles Überschreiben von Geburtsdaten, Doppelanlagen, unvollständige Antworten, Reihenfolge-Rückschritte). **Patch:** verbessert Konfliktstopps bei Geburtsdatum/LUSD, verhindert stilles Überschreiben bei stale Vorschau und macht die WebUntis-Übernahme bei fehlerhaftem letzten Datensatz atomar. Er behebt die übrigen Ursachen nicht und erzeugt neue unnötige Sperren bei legitimen Korrekturen (C13-09, C13-16/B4-10); C13-02, C13-03, C13-12 und C13-13 bleiben falsche Übernahmen/Doppelanlagen, C13-17 bleibt offen. **Gesamtimport:** nicht einsatzreif; echte WebUntis-Antworten und Geräte bleiben separat zu prüfen. Kein Merge.

## Verbleibende Grenzen

Alles synthetisch, lokale Sitzungssimulation, keine echten Schul- oder Schülerdaten, keine Netzaufrufe, keine neuen Abhängigkeiten. C10 speichert vollständige Paarprotokolle nur lokal (`varianten-paare.jsonl`); im Repo liegen kompakte Übersicht und minimale Beispiele. Die Mutationskontrolle prüft den Prüfer selbst, nicht die echte WebUntis-Quelle. Offene Fachfragen sind ausdrücklich nicht entschieden. C07-02 ist eine simulierte Paketübergabe, kein Browser-Nachweis dreier paralleler Abrufe; die Aufrufweg-Analyse steht in `C07-NACHPRUEFUNG.md`.
