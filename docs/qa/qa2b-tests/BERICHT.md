# QA 2B: Kurzer Bericht

## Stand und Umfang

Geprüft wurden `43e9e1f` (Basis, zugleich `origin/main`) und `codex/qa2b-webuntis` (`0052bc7`) mit identischen Skripten. Gearbeitet wurde auf `qa2b/deepseek` ab `43e9e1f`; Produktcode wurde nicht geändert, nichts gemergt. Umgebung: Node `v24.21.0`, `TZ=Europe/Berlin`, Seed `20261216`. Der Patch wurde in einer getrennten Arbeitskopie gelesen.

120 Fälle je Stand:

| Gruppe | Basis `43e9e1f` | Patch `0052bc7` |
|---|---:|---:|
| B1 Berichts-IDs | 13 bestanden, 20 Fehler | 32 bestanden, 1 Fehler |
| B2 Klassenleitung | 8 bestanden | 8 bestanden |
| B3 Identität | 10 bestanden, 6 Fehler | 10 bestanden, 6 Fehler |
| B4 Datei/WebUntis | 7 bestanden, 3 Fehler | 7 bestanden, 3 Fehler |
| B5 Klassenbuch/Plan | 12 bestanden, 17 Fehler, 1 offen | 12 bestanden, 17 Fehler, 1 offen |
| B6 Reihenfolge | 3 bestanden, 4 Fehler | 3 bestanden, 4 Fehler |
| B7 Automatik | 5 bestanden, 1 offen | 5 bestanden, 1 offen |
| B8 Verlauf/Last | 3 bestanden, 7 Fehler | 4 bestanden, 6 Fehler |
| **Gesamt** | **61 bestanden, 57 Fehler, 2 offen** | **81 bestanden, 37 Fehler, 2 offen** |

B8-01 lief 100 vollständige Abläufe mit 200 tatsächlichen Vollimporten (100 Erst- und 100 Wiederholungsimporte), 0 Abweichungen vom Referenzmodell, 1.216 ms Laufzeit und 28,33 MB Heap (Basis) beziehungsweise 1.216 ms und 22,85 MB (Patch). B8-02 deckt vier Halbjahre, Halbjahreswechsel und Berliner Zeitumstellungen ab. Die 2.000 Varianten sind acht Kategorien mit je 250 Varianten, jeweils 125 Defektfälle und 125 gültige Gegenproben. `blockiert` kam nicht vor. Keine grünen Zähler für reproduzierte Fehler: fehlerhafte Varianten bleiben mit ihren Fehlerzahlen im Status `Fehler`.

## Urteile

**Urteil zur Übernahme des Patches: bedingt übernehmbar.** `0052bc7` behebt die 19 Berichts-ID-Fehler B1-10 bis B1-27 und B1-32 sowie die 125 Defektvarianten B8-V1, ohne neue Regression in einem der 120 Fälle. Er behebt aber nicht B1-31: Die vorhandene fremde ID 9999 wird weiter in die BFS-Klasse aufgenommen. Die schulweite Sperre bei defekter fremder Zeile (B7-01) bleibt eine dokumentierte Verfügbarkeitseinschränkung. Eine Freigabe des Gesamtimports ist damit nicht verbunden.

**Urteil zur Einsatzreife des Gesamtimports: nicht einsatzreif.** Auch nach dem Patch bleiben 37 Fehler und 2 fachlich offene Fälle. Betroffen sind Identitäts- und Geburtsdatumszuordnung mit Übertragung lokaler Noten (B3), stille Zusammenführung bei Datei/WebUntis-Widersprüchen (B4), stiller Verlust von Fehlzeiten und Planstunden (B5), Rückschritt durch verspätete Pakete (B6) und die 9999-Identitätsvermischung (B1). Der Patch ist ein sinnvoller Teilfix, keine Betriebsfreigabe.

## Behobene Fehler

| Befund | Stand | Gegenprobe | Testvorschlag |
|---|---|---|---|
| B1-10 bis B1-27: leere, fehlende, negative, gebrochene, exponentielle, doppelte, unbekannte und fremde Berichts-IDs; Tab/Komma/Semikolon, BOM, Leerzeichen, fehlende Klassenspalte, 8888 | Basis Fehler, Patch bestanden | gültiger Bericht und 8888-Kontrolle laufen nach Patch | `--gruppe B1 --fall B1-10` bis `B1-27` |
| B1-32: unbekannte ID 8888 stoppt vor der Übernahme | Basis Fehler, Patch bestanden | 9999 bleibt davon getrennt zu prüfen | `--gruppe B1 --fall B1-32` |
| B8-V1: 125 Defektvarianten der Berichts-ID, 125 Gegenproben | Basis 125 Fehler, Patch bestanden | 125 gültige Gegenproben bestanden in beiden Ständen | `--gruppe B8 --fall B8-V1` |

## Neue oder neu aufgedeckte Befunde

**B1-31: vorhandene fremde ID 9999 wird in die BFS-Klasse übernommen.** Fundstelle: `app/src/lib/untisimport/abruf.ts`, Berichtsprüfung um `berichtIds` und `geburtNachId`, sowie `app/src/lib/untisimport/zusammenfuehren.ts`, Zuordnung allein über `x.untisId === u.untisId`. Auswirkung: `9999` ist eine existierende fremde Person und wird trotzdem Mitglied der angefragten BFS-Klasse; die lokale Note von 1001 bleibt zwar bei 1001, aber Name, Klasse und Geburtstag von 9999 werden in die Klasse übernommen (`inKlasse: [1001, 1003, 1004, 1005, 9999]`). Die reine ID-Prüfung beweist keine Identität. Gegenprobe: 8888 ist wirklich unbekannt und stoppt nach dem Patch (B1-32); ein berechtigter Klassenwechsel bleibt vollständig (B1-29/B1-30). Direkt übernehmbarer Testvorschlag: Fall `B1-31`, er ersetzt in der BFS-Berichtszeile nur 1001 durch 9999 und prüft `inKlasse` ohne 9999 sowie Name, Geburtstag und Note von 1001: `TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2b-tests/einstieg.mts --gruppe B1 --fall B1-31`. Der Fall ist in beiden Ständen `Fehler`.

**B5-99: ununterscheidbare echte Löschung.** Fachlich offen, kein neuer Datenverlustbefund. Ohne Vollständigkeitsmerkmal ist eine echte Löschung einer Zeile nicht von einer gekürzten Antwort zu unterscheiden. Fundstelle: `app/src/lib/untisimport/datencheck.ts`, `verlust` und Schwellen. Gegenprobe: erlaubte Statuskorrektur B5-23 besteht ohne falsche Sperre; Ferien B5-24 bestehen. Testvorschlag: `--gruppe B5 --fall B5-99`.

**B7-01: schulweite Sperre als Verfügbarkeitseinschränkung.** Kein Datenverlust, keine falsche Zuordnung. Fundstelle: `app/src/lib/untisimport/abruf.ts`, `gesehenIds`/`pruefeSchuelerId`; `zusammenfuehren.ts`, Eingangsprüfung. Auswirkung: Eine defekte ID nur in einer fremden Klasse blockiert den eigenen Import. Gegenprobe: B7-02 (fremde Zeile entfernt) läuft vollständig, B7-03 und B7-04 halten die Datenintegrität und die Reparatur ohne Löschen lokaler Daten. Testvorschlag: `--gruppe B7 --fall B7-01`; die Schulnote bleibt bis zur Entscheidung eine dokumentierte Einschränkung.

## Fortbestehende Fehler (Basis und Patch gleich)

| Bereich | Fälle | Fundstelle und Auswirkung | Gegenprobe und Testvorschlag |
|---|---|---|---|
| Identität, Geburtstag, lokale Noten | B3-05, B3-05M, B3-05J, B3-06, B3-07, B3-11 | `zusammenfuehren.ts`: Zuordnung nur über `untisId`; gleiche ID mit neuem Namen übernimmt Geburtstag und lokale Note; neue ID erzeugt Doppelperson `u1001` und `u1501`; abweichendes Geburtsdatum wird still auf 2009-09-09 gesetzt | Namensänderung B3-08, Zwillinge B3-09, Zustimmung B3-01/B3-02 bestehen; `--gruppe B3` |
| Datei/WebUntis-Widerspruch | B4-06, B4-07, B4-08 | `stammdaten.ts`: `geburtPasst` und `findeSchueler` behandeln Abweichungen als Treffer, Vorschau und Anwendung weichen ab; Umlaut-/Bindestrich-Schreibweise erzeugt zwei Personen (27 auf 28) | gleiche Geburtsdaten und Umbenennung B4-01 bis B4-05 bestehen; `--gruppe B4 --fall B4-06` bis `B4-08` |
| Klassenbuch- und Planverluste | B5-01 bis B5-03, B5-06, B5-08 bis B5-10, B5-16 bis B5-20, B5-25 bis B5-29 | `datencheck.ts`: unter 3 Zeilen oder unter 25 Prozent keine Warnung; Planverlust ohne Warnung; leerer Erstimport setzt `vollAbgerufen=true` | Statuskorrektur B5-23, Ferien B5-24, Grenzwerte ab 3 Zeilen und ab 25 Prozent B5-04/B5-05/B5-07/B5-11 bis B5-15 bestehen; `--gruppe B5` |
| Verspätete und überlappende Pakete | B6-01, B6-03, B6-06, B6-07 | `zusammenfuehren.ts`: kein Vergleich von Paketstand, Zeitstempel oder neuerem Status; altes Paket setzt `E` auf `offen` zurück, auch wenn Notiz und Note erhalten bleiben | richtige Reihenfolge B6-02, Abbruch/Wiederholung B6-04/B6-05 bestehen; `--gruppe B6` |
| Verlaufs- und Lastvarianten | B8-V2 (94 Fehler von 250), B8-V3 (87), B8-V4 (125), B8-V5 (125), B8-V7 (125), B8-V8 (125) | wiederholen B5/B3/B6/B7/B4 auf 500 Personen; Minimalauslöser in `minimal`; jede Kategorie enthält 125 gültige Gegenproben | B8-V6 (Schüler-IDs) besteht in beiden Ständen; B8-01 und B8-02 bestehen; `--gruppe B8` |

## Zwei Gegenproben aus dem Auftrag

Die 9999-Probe ist B1-31, die unbekannte 8888-Probe B1-32, der berechtigte Klassenwechsel B1-29/B1-30. Die 9999-Probe ist in beiden Ständen ein Fehler, 8888 wird durch den Patch gestoppt, der berechtigte Klassenwechsel bleibt grün.

Abruf und Übernahme werden in `klein.mts` über `holeUndUebernimm` getrennt erfasst: `holenFehler` und `uebernahmeFehler` stehen getrennt im Ergebnis. Akzeptiert wird nur ein erwarteter fachlicher Stopp mit unverändertem Zustand. Unerwartete Ausnahmen setzt `fall.mts` als `Fehler` mit Ausnahmetext und Stapelzeile, nicht als fachlichen Stopp.
