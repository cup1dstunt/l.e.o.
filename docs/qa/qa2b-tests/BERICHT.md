# QA 2B: Kurzer Bericht mit Nachprüfung

## Stand und Umfang

Geprüft wurden drei Produktstände mit identischen Skripten: Basis/main `43e9e1f`, erster Patch `0052bc7` und der neue Patch `60d9c18` („widersprüchliche Personendaten vor WebUntis-Übernahme stoppen“). Gearbeitet wurde auf `qa2b/deepseek`; Produktcode wurde nicht geändert, nichts gemergt. Umgebung: Node `v24.21.0`, `TZ=Europe/Berlin`, Seed `20261216`. `QA2B.md` nennt Node `24.22.3`; die Abweichung der Node-Version ändert die Fallzahlen nicht, die Ergebnisse decken sich nach der Testkorrektur.

120 Fälle je Stand:

| Gruppe | Basis `43e9e1f` | Patch `0052bc7` | Neuer Patch `60d9c18` |
|---|---:|---:|---:|
| B1 Berichts-IDs | 13 bestanden, 20 Fehler | 32 bestanden, 1 Fehler | 33 bestanden, 0 Fehler |
| B2 Klassenleitung | 8 bestanden | 8 bestanden | 8 bestanden |
| B3 Identität | 10 bestanden, 6 Fehler | 10 bestanden, 6 Fehler | 15 bestanden, 1 Fehler |
| B4 Datei/WebUntis | 7 bestanden, 3 Fehler | 7 bestanden, 3 Fehler | 7 bestanden, 3 Fehler |
| B5 Klassenbuch/Plan | 12 bestanden, 17 Fehler, 1 offen | 12 bestanden, 17 Fehler, 1 offen | 12 bestanden, 17 Fehler, 1 offen |
| B6 Reihenfolge | 3 bestanden, 4 Fehler | 3 bestanden, 4 Fehler | 3 bestanden, 4 Fehler |
| B7 Automatik | 5 bestanden, 1 offen | 5 bestanden, 1 offen | 5 bestanden, 1 offen |
| B8 Verlauf/Last | 3 bestanden, 7 Fehler | 4 bestanden, 6 Fehler | 4 bestanden, 6 Fehler |
| **Gesamt** | **61 bestanden, 57 Fehler, 2 offen** | **81 bestanden, 37 Fehler, 2 offen** | **87 bestanden, 31 Fehler, 2 offen** |

`QA2B.md` dokumentiert für `60d9c18` 86 bestanden, 32 Fehler und 2 offen. Der Unterschied von einem Fall ist die hier korrigierte Bedingung für B3-06: Ein korrekter Stopp mit erhaltener Note bei der ursprünglichen Person wird nun als bestanden gewertet. Damit besteht B3-06 zusätzlich.

B8-01 lief in allen Ständen 100 vollständige Abläufe mit 200 tatsächlichen Vollimporten (100 Erst- und 100 Wiederholungsimporte), 0 Abweichungen vom Referenzmodell. Auf `60d9c18`: 1.269 ms Laufzeit, 50,92 MB Heap. B8-02 deckt vier Halbjahre, Halbjahreswechsel und Berliner Zeitumstellungen ab. Die 2.000 Varianten sind acht Kategorien mit je 250 Varianten, jeweils 125 Defektfälle und 125 gültige Gegenproben. `blockiert` kam nicht vor. Fehlerhafte Varianten bleiben mit ihren Fehlerzahlen im Status `Fehler`, keine grünen Zähler.

## Nacharbeit an den Testbedingungen

- **B3-06:** Vor dem Aufruf wird der lokale Zustand als JSON gesichert. Bei einem Stopp wird nur der erwartete Zuordnungsfehler (`Widersprüchliche Personendaten` oder `Zuordnung`) mit vollständiger Gleichheit `JSON.stringify(d) === vor` akzeptiert. Bei Erfolg wird die neue Person geprüft: Name `Neue Person`, keine übernommene Note 7, keine übernommene Notiz `b3-note`, kein übernommenes Geburtsdatum `2008-01-15`. Unerwartete Ausnahmen bestehen nicht.
- **B3-05, B3-05M, B3-05J:** Dieselbe Prüfung wie B3-06, jeweils mit automatischem Ablauf, manuellem Abbruch und manueller Zustimmung.
- **B3-11:** Erwarteter Zuordnungsstopp mit vollständiger Gleichheit oder Erhalt von Geburtsdatum, Note und Notiz.
- **B1-31:** Prüft den erwarteten Zuordnungsstopp und die vollständige Gleichheit des Bestands sowie die tatsächlich erhaltenen Werte an der ursprünglichen Person: Note 7, Geburtstag `2008-01-15`, Notiz `lokal-1001`, keine fremde Person in der BFS-Klasse.
- Alle drei Stände wurden mit unverändertem Seed `20261216` erneut verglichen.

## Urteile

**Urteil zur Übernahme des Patches `60d9c18`: bedingt übernehmbar.** Der Patch behebt B1-31 sowie B3-05, B3-05M, B3-05J, B3-06 und B3-11, ohne neue Regression in einem der 120 Fälle. Neue Prüfung in `app/src/lib/untisimport/schuelerids.ts`: `pruefeZuordnung` stoppt bei zwei widersprüchlichen bekannten Geburtstagen oder gleichzeitigem Wechsel beider bekannten Namen, auch bei Zustimmung zum Schulwechsel. Die Regel kann legitime gleichzeitige Änderungen blockieren und erkennt keine unterschiedlichen Personen mit gleichen Merkmalen; die Klassenzugehörigkeit allein beweist keinen Identitätswechsel. B3-07 (neue ID für dieselbe Person) bleibt offen. Eine Freigabe des Gesamtimports ist damit nicht verbunden.

**Urteil zur Einsatzreife des Gesamtimports: nicht einsatzreif.** Auch nach `60d9c18` bleiben 31 Fehler und 2 fachlich offene Fälle. Betroffen sind weiterhin der ID-Wechsel B3-07, Dateiabgleich B4, unvollständige Antworten B5 und veraltete Pakete B6. B8-V4 sinkt von 125 auf 62 Fehler, weil der Identitätswechsel mit gleicher ID jetzt stoppt; die neue ID bleibt offen.

## Behobene Fehler

| Befund | Stand | Gegenprobe | Testvorschlag |
|---|---|---|---|
| B1-10 bis B1-27: leere, fehlende, negative, gebrochene, exponentielle, doppelte, unbekannte und fremde Berichts-IDs; Trennzeichen, BOM, Leerzeichen, fehlende Klassenspalte | Basis Fehler, `0052bc7` bestanden | gültiger Bericht und 8888-Kontrolle laufen | `--gruppe B1 --fall B1-10` bis `B1-27` |
| B1-32: unbekannte ID 8888 stoppt vor der Übernahme | Basis Fehler, `0052bc7` bestanden | 9999 ist getrennt zu prüfen | `--gruppe B1 --fall B1-32` |
| B8-V1: 125 Defektvarianten der Berichts-ID, 125 Gegenproben | Basis 125 Fehler, `0052bc7` bestanden | 125 gültige Gegenproben bestanden | `--gruppe B8 --fall B8-V1` |
| B1-31: vorhandene fremde ID 9999 in der BFS-Berichtszeile | `0052bc7` Fehler, `60d9c18` bestanden | 8888 stoppt, berechtigter Klassenwechsel B1-33 bleibt grün; Note, Geburtstag und Notiz an 1001 erhalten | `--gruppe B1 --fall B1-31` |
| B3-05, B3-05M, B3-05J, B3-06: Identitätswechsel mit gleicher ID | `0052bc7` Fehler, `60d9c18` bestanden | Namensänderung B3-08 und Zwillinge B3-09 bleiben grün; Stopp vor jeder Änderung, auch bei Schulwechsel und Zustimmung | `--gruppe B3 --fall B3-05` bis `B3-06` |
| B3-11: abweichendes Geburtsdatum auf gleicher ID | `0052bc7` Fehler, `60d9c18` bestanden | bestätigtes Datum `2008-01-15` bleibt erhalten | `--gruppe B3 --fall B3-11` |
| B8-V4 teilweise: Identitätswechsel mit gleicher ID | `0052bc7` 125 Fehler, `60d9c18` 62 Fehler | 63 Wechsel-Fälle bestehen jetzt, 62 Fälle mit neuer ID bleiben Fehler | `--gruppe B8 --fall B8-V4` |

## Neue oder neu aufgedeckte Befunde

**Keine neue Regression durch `60d9c18`.** Der frühere neue Befund B1-31 (9999) ist durch `60d9c18` behoben und wird jetzt mit tatsächlich erhaltener Note, Geburtstag und Notiz geprüft. B8-V4 zeigt nur noch die neue-ID-Variante als Fehler.

**B5-99: ununterscheidbare echte Löschung.** Fachlich offen. Ohne Vollständigkeitsmerkmal ist eine echte Löschung einer Zeile nicht von einer gekürzten Antwort zu unterscheiden. Fundstelle: `app/src/lib/untisimport/datencheck.ts`, `verlust` und Schwellen. Gegenprobe: Statuskorrektur B5-23 und Ferien B5-24 bestehen. Testvorschlag: `--gruppe B5 --fall B5-99`.

**B7-01: schulweite Sperre als Verfügbarkeitseinschränkung.** Kein Datenverlust, keine falsche Zuordnung. Fundstelle: `app/src/lib/untisimport/abruf.ts`, `gesehenIds`/`pruefeSchuelerId`; `zusammenfuehren.ts`, Eingangsprüfung. Gegenprobe: B7-02 läuft vollständig, B7-03 und B7-04 halten Datenintegrität und Reparatur ohne Löschen lokaler Daten. Testvorschlag: `--gruppe B7 --fall B7-01`.

## Fortbestehende Fehler nach `60d9c18`

| Bereich | Fälle | Fundstelle und Auswirkung | Gegenprobe und Testvorschlag |
|---|---|---|---|
| Identität, neue ID | B3-07 | `zusammenfuehren.ts`: gleiche Person mit neuer ID erzeugt Doppelperson `u1001` und `u1501`; Noten und Fehlzeiten verteilen sich | Namensänderung B3-08 und Zwillinge B3-09 bestehen; `--gruppe B3 --fall B3-07` |
| Datei/WebUntis-Widerspruch | B4-06, B4-07, B4-08 | `stammdaten.ts`: `geburtPasst` und `findeSchueler` behandeln Abweichungen als Treffer, Vorschau und Anwendung weichen ab; Umlaut-/Bindestrich-Schreibweise erzeugt zwei Personen (27 auf 28) | B4-01 bis B4-05, B4-09, B4-10 bestehen; `--gruppe B4 --fall B4-06` bis `B4-08` |
| Klassenbuch- und Planverluste | B5-01 bis B5-03, B5-06, B5-08 bis B5-10, B5-16 bis B5-20, B5-25 bis B5-29 | `datencheck.ts`: unter 3 Zeilen oder unter 25 Prozent keine Warnung; Planverlust ohne Warnung; leerer Erstimport setzt `vollAbgerufen=true` | Grenzwerte ab 3 Zeilen und ab 25 Prozent, Statuskorrektur, Ferien bestehen; `--gruppe B5` |
| Verspätete und überlappende Pakete | B6-01, B6-03, B6-06, B6-07 | `zusammenfuehren.ts`: kein Vergleich von Paketstand, Zeitstempel oder neuerem Status; altes Paket setzt `E` auf `offen` zurück, auch wenn Notiz und Note erhalten bleiben | richtige Reihenfolge B6-02, Abbruch/Wiederholung B6-04/B6-05 bestehen; `--gruppe B6` |
| Verlaufs- und Lastvarianten | B8-V2 (94 Fehler von 250), B8-V3 (87), B8-V4 (62), B8-V5 (125), B8-V7 (125), B8-V8 (125) | wiederholen B5/B3/B6/B7/B4 auf 500 Personen; Minimalauslöser in `minimal`; jede Kategorie enthält 125 gültige Gegenproben | B8-V6 besteht, B8-01 und B8-02 bestehen; `--gruppe B8` |

## Zwei Gegenproben aus dem Auftrag

Die 9999-Probe ist B1-31, die unbekannte 8888-Probe B1-32, der berechtigte Klassenwechsel B1-33. B1-31 besteht nun auf `60d9c18` mit erhaltenem Geburtstag, Note und Notiz an 1001; B1-32 stoppt 8888. Der berechtigte Klassenwechsel bleibt grün. Abruf und Übernahme werden in `klein.mts` über `holeUndUebernimm` getrennt mit `holenFehler` und `uebernahmeFehler` erfasst; unerwartete Ausnahmen zählen als Testfehler, nicht als fachlicher Stopp.