# QA 1 · DeepSeek: Import- und Berechnungswege (Bestandsaufnahme)

- **Branch:** `qa1/deepseek-daten`
- **Basis:** `main` bei `2736ced1bf396ccd2ee3d0a0e74698cb76ede471` (`Merge pull request #194 from cup1dstunt/codex/fehlzeiten-termine`)
- **Auftrag:** Bestandsaufnahme der Import- und Berechnungswege in `app/`; keine Produktänderungen, keine neuen Abhängigkeiten, keine Lockfile- oder CI-Änderungen, kein Merge, keine echten Schuldaten, keine Konten oder Anfragen an das Schulsystem. Es wurden ausschließlich `docs/qa/DeepSeek-Befunde.md` und `docs/qa/deepseek/` angelegt.
- **Abgrenzung:** Keine UI-Arbeit. Codex prüft Klassenleitungsoberfläche, Bericht, Geräteabgleich und Sicherungen. Die Proben hier arbeiten auf den darunterliegenden Import-, Idempotenz-, Zugehörigkeits- und Notenfunktionen.
- **Datum:** 16.12.2026

## Ergebnis in Kürze

Die fachlichen Kerne sind weitgehend solide: Der reproduzierbare 23-Wochen-Verlauf mit 25 Personen, zwei Klassen, drei Fächern, fünf Blockwochen und wöchentlichem FOS-Unterricht ist idempotent; gleiche Namen bleiben über die WebUntis-ID getrennt; Kurzabgleiche mischen alte und neue Zeilen wie beschrieben; die zeitliche Zugehörigkeit rechnet handgerechnet richtig mit Eintritt, Lücke, Wiedereintritt, Feiertag, Schaltjahr, Sommerzeit und gewichteter Klassenquote; die drei Notenprofile liefern die handgerechneten Beispiele.

Die wichtigsten Befunde betreffen Datenidentität und Vollständigkeit:

1. **DS-01 (P0):** Eine `getStudents`-Zeile ohne `id` verschmilzt über `untisId: undefined` mit einer vorhandenen lokalen Person ohne `untisId`; Name und Geschlecht werden überschrieben, eine Fehlzeit landet an dieser fremden Person.
2. **DS-02 (P0):** Ein abgeschnittenes Klassenbuch (3 von 15 Einträgen fehlen, 20 %) ersetzt den letzten verlässlichen Stand ohne Warnung, weil die Verlustschwelle bei 25 % oder vollständigem Verlust liegt.
3. **DS-03 (P0):** Wird eine WebUntis-ID für eine andere Person wiederverwendet, bleiben bestätigtes Geburtsdatum und lokale Note der alten Person an der neuen Person hängen; es gibt keine Warnung.
4. **DS-04 bis DS-07 (P1):** doppelte IDs in `getStudents` überschreiben Namen, geänderte IDs erzeugen doppelte Personen mit getrennten Noten, ein abgeschnittener Stundenplan verkürzt still die geplante Basis, und ein leerer Stundenplan beim ersten Import wird als erfolgreicher Vollabgleich verbucht.
5. **DS-08 und DS-11 (P1/P2):** In der OSZ werden mündliche Leistungen, die nur einen Prozentwert tragen, komplett ignoriert; UE in mündlich ergibt je nach Datenlage 0 % oder 4 %.
6. **DS-09 (P1):** Eine Fehlzeit für die heute noch laufende Stunde zählt vor Stundenende in den Zähler und kann die Quote auf 100 % treiben.
7. **DS-10 (P1):** Genau 30 % Fehlzeiten werden in der Klassenleitung als N-Stufe markiert, während E62, Konferenz und Halbjahresende erst bei mehr als 30 % greifen.

Die Einzelbelege, Soll-Ist-Werte und Regressionstests stehen in den Abschnitten 6 bis 8.

## 1. Umgebung und Arbeitsstand

| Punkt | Wert |
|---|---|
| Betriebssystem | Debian GNU/Linux 13 (trixie), Kernel 6.18.64-Unraid, Container |
| Node | v26.12.1 |
| npm | 12.2.2 |
| Browser | Google Chrome for Testing 158.0.8127.88 vorhanden, **nicht verwendet**, da QA 1 keine UI-Prüfung umfasst |
| Zeitzone der Proben | `TZ=Europe/Berlin`; Zeitzonenprobe zusätzlich `TZ=UTC` |
| Git-Basis | `2736ced1bf396ccd2ee3d0a0e74698cb76ede471` |
| Arbeitsbranch | `qa1/deepseek-daten` |
| Geänderte Pfade | nur `docs/qa/` (`git status --short`: `?? docs/qa/`) |
| Echte Daten | keine; ausschließlich erfundene Personen, Fächer, Klassen, Noten und Zeiten |

Die feste Uhr sitzt in `docs/qa/deepseek/qa.ts` (`TestUhr`) und wird in jeder Probe im `finally` zurückgesetzt. Die Proben importieren die Produktivmodule direkt mit `node --experimental-strip-types`; es gibt keine Netzwerkaufrufe, keine Anmeldung und keinen Browser.

## 2. Befehle, Ergebnisse und Wiederholungen

### 2.1 Pflichtbefehle in `app/`

| Befehl | Ergebnis |
|---|---|
| `npm ci` | Exit 0 (`node_modules` neu aufgebaut, keine Lockfile-Änderung) |
| `npm test` | Exit 0, keine `FEHLER`-Zeile in der Ausgabe; alle Testskripte bestanden |
| `npm run check` | Exit 0, `svelte-check found 0 errors and 0 warnings` |

Wiederholte Einzeltests (jeweils zwei Läufe, `TZ=Europe/Berlin`, identische Zähler):

| Test | Lauf 1 | Lauf 2 |
|---|---|---|
| `tests/untisverlauf.test.ts` | 89 ok, 0 Fehler | 89 ok, 0 Fehler |
| `tests/untisimport.test.ts` | 140 bestanden, 0 fehlgeschlagen | 140 bestanden, 0 fehlgeschlagen |
| `tests/untis.test.ts` | 17 bestanden, 0 fehlgeschlagen | 17 bestanden, 0 fehlgeschlagen |
| `tests/klassenleitung.test.ts` | 112 ok, 0 Fehler | 112 ok, 0 Fehler |
| `tests/zugehoerigkeit.test.ts` | 209 ok, 0 Fehler | 209 ok, 0 Fehler |
| `tests/rechnen.test.ts` | 128 bestanden, 0 fehlgeschlagen | 128 bestanden, 0 fehlgeschlagen |
| `tests/klausur.test.ts` | 24 ok, 0 Fehler | 24 ok, 0 Fehler |
| `tests/nachschreiben.test.ts` | 54 ok, 0 Fehler | 54 ok, 0 Fehler |

### 2.2 Eigene Proben

Alle Proben liegen unter `docs/qa/deepseek/` und laufen aus dem Repo-Wurzelverzeichnis:

```bash
bash docs/qa/deepseek/run.sh
# oder einzeln:
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-verlauf.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-import.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-berechnung.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-noten.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-zugehoerigkeit.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-bausteine.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-zeitzone.mts
TZ=UTC node --experimental-strip-types docs/qa/deepseek/probe-zeitzone.mts
```

Zwei vollständige Läufe von `run.sh` wurden mit `diff` verglichen: die Ausgaben ohne die Zeilen mit den Abschnittsüberschriften waren identisch (`PROBEN_IDENTISCH`). Zusammenfassungen:

| Probe | Ergebnis Lauf 1 und Lauf 2 |
|---|---|
| `probe-verlauf.mts` | 52 ok, 0 Abweichungen |
| `probe-noten.mts` | 40 ok, 4 Abweichungen (DS-08, DS-11, DS-16 und die UE-Zeile zu DS-11) |
| `probe-berechnung.mts` | 35 ok, 1 Abweichung (DS-09) |
| `probe-import.mts` | 29 ok, 4 Abweichungen (DS-06, DS-18, DS-01, DS-03) |
| `probe-zugehoerigkeit.mts` | 22 ok, 0 Abweichungen |
| `probe-bausteine.mts` | 22 ok, 0 Abweichungen |
| `probe-zeitzone.mts` | Berlin: `abgleichArt = voll`, `tageZurueck = 2026-10-29`; UTC: `abgleichArt = kurz`, `tageZurueck = 2026-10-28` |

`ABW` heißt: Die Probe prüft eine bewusst als Soll formulierte Erwartung an den Produktivcode und weist die Abweichung aus. Einige weitere Befunde sind in den Proben als Situationsbeschreibung mit `OK` festgehalten (zum Beispiel DS-02, DS-04, DS-05, DS-07, DS-12, DS-13, DS-15); sie sind im Bericht als Befund geführt, weil der Ist-Zustand dort nicht der gewünschten Wirkung entspricht.

## 3. Deterministische Halbjahressimulation

### 3.1 Aufbau

`docs/qa/deepseek/fixture.ts` beschreibt eine feste, erfundene Welt:

- 23 Kalenderwochen vom 24.08.2026 (Montag) bis 29.01.2027 (Freitag), Jahreswechsel 2026/2027 in den Weihnachtsferien.
- Ferien: Herbstferien 12.10. bis 23.10.2026, Weihnachtsferien 21.12.2026 bis 01.01.2027. In Ferienwochen gibt es keine Stunden.
- 25 Personen: 15 in `BFS 26-1`, 10 in `FOS 26-1`; darunter zwei `Alex Gleich` in verschiedenen Klassen und zwei `Jonas Klein` in derselben Klasse.
- Drei Fächer: Englisch, Mathematik, Lernfeld.
- `BFS 26-1`: fünf Blockwochen (14.09., 02.11., 16.11., 30.11.2026, 11.01.2027) mit Einzelstunde Englisch (08:00 bis 08:45, eine Einheit), Doppelstunde Mathematik (09:00 bis 10:30, zwei Einheiten) an jedem Blocktag und Doppelstunde Lernfeld am Mittwoch (11:00 bis 12:30, zwei Einheiten).
- `FOS 26-1`: wöchentlich Montag Englisch 08:00 bis 09:30 (zwei Einheiten), Mittwoch Mathematik 10:00 bis 11:30 (zwei Einheiten), Freitag Lernfeld 08:00 bis 08:45 (eine Einheit).
- Feste Uhr in allen Proben; Sollwerte für gehaltene Einheiten stehen unabhängig vom Produktivcode in `sollGehalten` und zusätzlich als handgerechnete Literale in der Verlaufsprobe.

### 3.2 Verlauf A bis D mit frischer Übernahme

| Phase | Uhr | Quelle | Personen | Kurse | Fehlzeiten (offen) | Verspätungen | Erwartung | Ergebnis |
|---|---|---|---:|---:|---:|---:|---|---|
| A Vollimport | 25.11.2026 13:00 | Mock A | 25 | 6 | 15 (5) | 3 | 25/6/15/3, 6 Kurse neu, 25 Personen neu, unklar 1, ohnePlan 2 | erfüllt |
| B identischer Vollimport | 25.11.2026 15:00 | Mock A | 25 | 6 | 15 (5) | 3 | 0 neu, keine Dubletten, lokale Noten, Sitzplan, Mitarbeit, Notizen, eigene Fehlzeit und Verspätung erhalten | erfüllt |
| C Kurzabgleich | 09.12.2026 13:00, `ab` 11.11.2026 | Mock C, nur 28 Tage | 25 | 6 | 16 (4) | 3 | alte Zeilen vor 11.11. bleiben, neue und Statuswechsel innerhalb kommen, gelöschte Zeile innerhalb verschwindet | erfüllt; 3 Statuswechsel außerhalb des Fensters absichtlich noch nicht sichtbar |
| C2 zweiter Kurzabgleich | 09.12.2026 16:00 | Mock C2, nur 28 Tage | 25 | 6 | 16 (3) | 3 | Statuswechsel innerhalb aktualisiert, keine Dubletten | erfüllt |
| D Schlussvollimport | 20.01.2027 13:00 | Mock D mit Klassenwechsel, Namensänderung, später Rückmeldung | 25 | 6 | 19 (3) | 3 | alle alten Statuswechsel und Löschungen außerhalb des Kurzfensters korrigiert, 1015 nur in FOS, Name 1009 neu ohne Dublette, Geburtstag 1003 erhalten | erfüllt |
| Frische Übernahme D | 20.01.2027 13:00 | Mock D in leere Daten | 25 | 6 | 19 (3) | 3 | fachlicher Bestand gleich dem inkrementellen Lauf; einziger Unterschied: historisches Geburtsdatum 1003 nur im inkrementellen Lauf, dort aus dem früheren Bericht erhalten | erfüllt; lokale Bearbeitungen nur im inkrementellen Lauf erwartungsgemäß vorhanden |

Handgerechnete gehaltene Einheiten je Kurs (Soll und Ist in der Probe gleich):

| Kurs | A 25.11. | C 09.12. | D 20.01. |
|---|---:|---:|---:|
| BFS 26-1 Englisch | 14 | 19 | 23 |
| BFS 26-1 Mathematik | 30 | 40 | 50 |
| BFS 26-1 Lernfeld | 6 | 8 | 10 |
| FOS 26-1 Englisch | 24 | 28 | 36 |
| FOS 26-1 Mathematik | 24 | 26 | 34 |
| FOS 26-1 Lernfeld | 11 | 12 | 16 |

In A wurden 2026-11-05 (BFS Englisch) und 2026-11-23 (FOS Englisch) als Ausfall geführt, die FOS-Stunde vom 23.11. wurde als `irregular`/`Verlegung` am 24.11. nachgeholt. In C kam die Blocktag-Verschiebung BFS 02.12. auf 08.12. hinzu, FOS Mathematik 02.12. als Vertretung einer anderen Lehrkraft, FOS Lernfeld 04.12. als Ausfall. In D wurde BFS Englisch 14.01. zusätzlich abgesagt. Die Sollrechnung `sollGehalten` und die Handwerte stimmten in allen drei Stichtagen überein.

Weitere Prüfungen der Verlaufsprobe:

- Exakte Dubletten im Klassenbuch (`1001` 15.09., `2003` 09.11.) werden je Person, Datum und Stundenbeginn zusammengeführt.
- Gleichnamige Personen bleiben über ihre WebUntis-IDs getrennt; `Jonas Klein` zweimal in einer Klasse kollidiert nicht.
- Geburtsdaten in den Formaten `15.01.2008`, `20080115`, `2008-01-15T00:00:00.000Z`, leer, `0000-00-00` und `31.02.2008` werden richtig normalisiert oder verworfen; das aus dem Bericht bestätigte Datum `21.02.2008` bleibt in D erhalten, obwohl späterer Bericht und `getStudents` leer sind.
- Lokale Bearbeitungen (Note, Stern, Sitzplan, Lernstoff, Übergang, Mitarbeit, Notiz, eigene Fehlzeit, eigene Verspätung) bleiben über B, C, C2 und D erhalten; die lokale Note der später wechselnden Person 1015 bleibt im alten BFS-Kurs gespeichert, obwohl sie dort aus der Liste entfernt wird.
- Klassenwechsel 1015 von BFS nach FOS: nur noch in FOS-Kursen, Eintrittsdatum wird auf den Importtag 20.01.2027 gesetzt; `nichtMehrBelegtEntfernen` räumt 2 alte BFS-Kurslisten ab, `falscheKlasseEntfernen` nimmt 1 weitere BFS-Kursliste (mit lokaler Note) ab, deshalb `aufgeraeumt = 2`, `umgezogen = 1`.
- Namensänderung 1009 `Finn Mohr` zu `Finn Mohr-Neu`: ein Datensatz, keine Dublette, Noten bleiben.
- Die drei Verspätungen zählen getrennt und nicht als Fehlzeiten.
- Die zwei `ohnePlan`-Zeilen (28.10. kein eigener Unterricht, 14.10. in Ferien) werden nicht übernommen; die unbekannte Person `X999` landet als `unklar`.
- Die Ausfall-, Vertretungs-, Raum- und Verlegungszeichen erscheinen im Tagesplan der Probe; die einzelne Verlegung landet nicht als Wochenmuster.

## 4. Abgleichmatrix

| Schritt | Datenstand und Quelle | Erwarteter Bestand | Tatsächlicher Bestand | Status | Differenz |
|---|---|---|---|---|---|
| A | 25.11.2026 13:00, Mock A, Vollimport in Beispieldaten | 25 Personen, 6 Kurse, 15 Fehlzeiten (5 offen), 3 Verspätungen, BFS-Leitung 15 Personen | 25, 6, 15 (5 offen), 3, Leitung 15 mit 9 Fehlzeiten und 1 Verspätung | bestanden | 0 |
| B | 25.11.2026 15:00, Mock A, identischer Vollimport | 25, 6, 15, 3; 0 neue Kurse/Personen; lokale Bearbeitungen erhalten | 25, 6, 15, 3; 0 neu; lokale Bearbeitungen erhalten | bestanden | 0 |
| C | 09.12.2026 13:00, Mock C, Kurzabgleich ab 11.11.2026 | 25, 6, 16 (4 offen), 3; alte Zeilen vor 11.11. bleiben, innerhalb gelöscht/neu | 25, 6, 16 (4 offen), 3 | bestanden | 3 Statuswechsel außerhalb des Kurzfensters bleiben bis zum nächsten Vollabgleich alt (1001, 2001, 1004) |
| C2 | 09.12.2026 16:00, Mock C2, Kurzabgleich ab 11.11.2026 | 25, 6, 16 (3 offen), 3; Statuswechsel innerhalb aktualisiert | 25, 6, 16 (3 offen), 3 | bestanden | 0 |
| D | 20.01.2027 13:00, Mock D, Vollimport | 25, 6, 19 (3 offen), 3; Klassenwechsel und Namensänderung, Geburtstag 1003 erhalten | 25, 6, 19 (3 offen), 3; 1015 nur in FOS; 1009 einmal; Geburtstag 1003 erhalten | bestanden | 0 |
| Frische Übernahme D | 20.01.2027 13:00, Mock D in leere Daten | 25, 6, 19, 3; fachlich gleich dem inkrementellen Stand | 25, 6, 19, 3; fachlich gleich; Geburtsdatum 1003 nur im inkrementellen Lauf erhalten, lokale Bearbeitungen nur dort | bestanden | 0 fachlich; Historien- und Lokalunterschiede dokumentiert |

Zusätzlich zur Matrix: Der Kurzabgleich mit `ab = 2026-11-11` las nur den 28-Tage-Zeitraum; die Welt hatte absichtlich Statuswechsel am 15.09., 02.11. und 04.11.2026 (außerhalb) sowie 16.11. und 24.11.2026 (innerhalb). Innerhalb wurden `2004` und `2007` von offen auf E und `1010` von offen auf E gesetzt; außerhalb blieben `1001`, `2001` und `1004` auf dem alten Stand, bis der Vollimport D sie korrigierte. Das ist die erwartete Wirkung von `KURZ_TAGE = 28`, keine Abweichung der Simulation.

## 5. Prüfpunkte

Status: **bestanden**, **fehlgeschlagen**, **ungeprüft**. Mehrere Zeilen nennen den Grund und die zugehörigen Befunde.

| Prüfpunkt | Status | Grund und Beleg |
|---|---|---|
| `npm ci`, `npm test`, `npm run check` | bestanden | Exit 0, 0 Fehler und 0 Warnungen; Wiederholungen in Abschnitt 2.1 |
| 20+ Kalenderwochen, Ferien, Jahreswechsel, 25 Personen, zwei Fächer, Block, Einzel- und Doppelstunden | bestanden | `fixture.ts`: 23 Wochen, zwei Ferienblöcke, Jahreswechsel, 25 Personen, drei Fächer, fünf Blockwochen plus Wochenunterricht |
| Feste Uhr, unabhängige Sollwerte | bestanden | `qa.ts` und `sollGehalten` plus Handwerte; `probe-verlauf.mts` 52 ok |
| Vollimport, identischer zweiter Import, Kurzabgleiche, Schlussvollimport gegen frische Übernahme | bestanden | Matrix Abschnitt 4; 0 Dubletten, lokale Bearbeitungen erhalten; frische Übernahme fachlich gleich |
| Gleichnamige Personen | bestanden | `Alex Gleich` (1001/2001) und `Jonas Klein` (2002/2003) bleiben getrennt; Namensabgleich in `auswerten` rät bei doppelten Namen nicht |
| Fehlende IDs | fehlgeschlagen | DS-01, DS-13; eine Zeile ohne ID wird mit lokaler Person verschmolzen, ein fehlender Bericht verhindert neue Kurszuordnung |
| Doppelte IDs | fehlgeschlagen | DS-04 (getStudents, letzter Eintrag gewinnt) und DS-12 (Klassenbericht wird still verworfen) |
| Geänderte IDs | fehlgeschlagen | DS-05 (doppelte Person, getrennte Noten) und DS-03 (ID-Wiederverwendung schleppt Geburtstag und Note mit) |
| Geburtsdaten in unterschiedlichen Formaten | bestanden | `datumLesen`/`geburtsdatum` in `probe-import.mts`: ISO, deutsch, kompakt, Zeitstempel, leer, ungültig; bestätigtes Datum bleibt bei leerem Feld erhalten |
| Geburtsdatum darf nicht gelöscht oder einer anderen Person zugeordnet werden | fehlgeschlagen | Löschen bei leerem Feld: bestanden; Zuordnung zu anderer Person bei ID-Wiederverwendung: DS-03; bei fehlender ID droht Personenverwechslung: DS-01 |
| Fehlende Leserechte | fehlgeschlagen | Leere `getStudents`-Liste mit Bestand bricht ab und schreibt nicht (bestanden). Fehlender BFS-Bericht erhält alte Listen, aber neue Person wird nicht in bestehende Kurse aufgenommen, `geburtsdaten` sinkt, `datencheck` warnt nicht (DS-13); doppelte Berichts-ID verwirft den ganzen Bericht still (DS-12) |
| Namensänderung | bestanden | `1009 Finn Mohr` zu `Finn Mohr-Neu` in D: ein Datensatz, keine Dublette |
| Klassenwechsel | bestanden | `1015 Lea Sturm` in D nur noch in FOS-Kursen; alte BFS-Notenzeile bleibt gespeichert und wird nicht in FOS übertragen |
| Keine Zugehörigkeit aus erstem Auftreten ableiten | bestanden mit Entscheidung | `berechneZugehoerigkeit` verlangt bestätigte Intervalle; `klassenstand` sperrt ohne Intervalle; die abgeleitete Klassenliste braucht mindestens zwei Tage und zwei Fächer. `kurs.eintritt` wird beim Import auf den Importtag gesetzt, siehe offene Entscheidung DS-23 |
| Nachträgliche Entschuldigung innerhalb und außerhalb des Kurzfensters | bestanden | In C innerhalb aktualisiert (2004, 2007), außerhalb bleibt alt (1001, 2001, 1004), in D vollständig korrigiert |
| Ausfall, Vertretung, Raumwechsel, verschobener Block, verspätete Rückmeldung | bestanden | `probe-verlauf.mts`: Ausfälle, Vertretung 02.12., Raum R102 am 19.11., Blocktag 02.12. auf 08.12., späte Statusänderung in D; verspätete Antwort wartet in `probe-import.mts` |
| Stundenplan ohne Klassenbuch | bestanden mit Befund | Tagesplan vorhanden, Buch leer: `datencheck` warnt vor Totalverlust und stoppt die Automatik; mit Zustimmung werden alle Einträge entfernt (dokumentiert) |
| Klassenbuch ohne Plan | fehlgeschlagen | Mit Bestand wirft `holen` bei leerem Plan (bestanden); beim ersten Import wird ein leerer Plan als Erfolg verbucht (DS-07). Zeilen ohne passende eigene Stunde werden als `ohnePlan` gezählt und nicht übernommen (2 in A) |
| Ab wann ist ein Vollabgleich erforderlich | bestanden mit Risiko | Erster Import und jeder neue Kalendertag sind voll; gleicher Tag nach Vollimport ist kurz (`abgleichArt`), manueller Abgleich ist immer voll. Gerätezeitzone statt Berlin: DS-18 |
| Leere, abgeschnittene, fehlerhafte und verspätete Antworten, Abbruch und Wiederanlauf | fehlgeschlagen | Kaputte Formate (zwei Listen, null, Zeile ohne Datum/ID) werfen und ändern nichts; Abbruch und Wiederanlauf funktionieren. Abgeschnittenes Klassenbuch (DS-02) und abgeschnittener Plan (DS-06) ersetzen still; verspätete Antwort wird abgewartet, aber ein älteres Paket überschreibt neueren Status (DS-17) |
| Ersetzt ein unvollständiges Paket den letzten verlässlichen Stand? | bestanden dokumentiert | Ja. Unterhalb der Schwelle ersetzt es still (DS-02, DS-06); oberhalb warnt `datencheck` und die Automatik stoppt, mit Zustimmung wird ersetzt. Ein leerer Plan beim ersten Import wird sogar als voller Erfolg verbucht (DS-07) |
| Einzelquoten, Personenstunden, Fächer, Verspätungen, Fristen | bestanden mit Befunden | `probe-berechnung.mts` und `probe-zugehoerigkeit.mts`: gewichtete Klassenquote 6/16, Einzelquoten 4/9 und 2/7; Fristen FOS 3 und OSZ/FHR 14 Tage; Verspätungen getrennt; Befunde DS-09, DS-10, DS-14, DS-15 |
| Null, leer und unklar | fehlgeschlagen | `zugehoerigkeit` unterscheidet `gueltig`, `leer`, `unklar` korrekt; `fehlzeitenVon` liefert bei 0 gehaltenen Stunden aber `quote: 0` statt leer (DS-15) |
| Eintritt, Abgang, Wiedereintritt | bestanden | `probe-berechnung.mts` und `probe-zugehoerigkeit.mts`: 1001 und 1002 mit Lücke am 04./05.11.; Personenstunden 6 und 4 in der Leitungsklasse, 9 und 7 im Handbeispiel; Lücke blockiert den Tag |
| Berliner Stichtag | bestanden mit Risiko | `klassenstand` und `fehlmuster` nutzen `Europe/Berlin`, auch unter `TZ=UTC`; `abgleichArt` und `tageZurueck` nutzen die Gerätezeitzone (DS-18) |
| Sommerzeit | bestanden | Frist 26.03.2027 plus 14 Tage = 09.04.2027; `klassenstand` 27.03.2027 23:30 UTC = 28.03.2027 Berlin; Zugehörigkeit über 25.10.2026 und 28.03.2027 stabil |
| Rundung knapp unter und über 10, 20 und 30 % | fehlgeschlagen | 10 % und 20 % in `quoteStufe`/`quotenStufe` wie definiert; genau 30 % widersprüchlich (DS-10); Anzeige rundet 29,96 % auf 30 % (`probe-berechnung.mts`) |
| Doppelte Fehlzeiten zum selben Zeitfenster | teilweise fehlgeschlagen | WebUntis-Dubletten werden beim Import zusammengeführt (bestanden, A). Eigene Dubletten werden doppelt gezählt; eigene Fehlzeit einer anderen Stunde am selben Tag wird von WebUntis verdrängt (DS-14) |
| Stunden nach dem Abruf am selben Tag | teilweise fehlgeschlagen | Klassenleitung deckelt auf `datum < Abrufdatum`, heutige Stunden erreichen die Tabelle erst nach einem Abruf an einem späteren Tag. `fehlzeitenVon` zählt heutige Stunden nach Stundenende, aber Fehlzeiten der laufenden Stunde zu früh (DS-09) |
| Notenberechnung über Profile, Gewichte, leere Leistungen, echte Nullwerte, nachträglich geänderte Ergebnisse, Nachschreiben, Teilnahme trotz Fehlzeit | bestanden mit Befunden | FOS-Handbeispiel 8, OSZ-Handbeispiel 74/62/70/66/70 und Note 2, FHR-Handbeispiel 2,70 und Vorschlag 3; Null zählt, leer fällt heraus; E offen wird übersprungen; Note trotz Fehlzeit E bleibt bewertet; `dochAnwesend` nimmt den Fall heraus. Befunde DS-08, DS-11, DS-16; Entscheidungen DS-22, DS-24 |
| Abgleichmatrix, Liste der lokal zu klärenden Punkte | bestanden | Abschnitte 4 und 10 |
| Je Befund Kennung, Priorität, Funktion, Commit, Dateistelle, Daten, Schritte, Soll, Ist, Auswirkung, Korrektur, Regressionstest | bestanden | Abschnitt 6 bis 8 |
| Echte WebUntis-Schnittstelle, echte Schuldaten, UI, Browser, Windows | ungeprüft | Auftrag verbietet echte Daten und Konten und schließt UI-Arbeit aus; alle Aussagen zu WebUntis-Feldern sind Mock-Annahmen und in Abschnitt 10 als lokal zu klären markiert |

## 6. Reproduzierte Fehler

Alle Befunde beziehen sich auf Commit `2736ced1bf396ccd2ee3d0a0e74698cb76ede471`; Dateipfade sind relativ zu `app/`. Die Commits sind im Arbeitsbranch `qa1/deepseek-daten` nicht verändert.

### DS-01 · P0 · Fehlende WebUntis-ID verschmilzt mit lokaler Person

- **Betroffen:** Import `holen`/`uebernehmen`, Personen- und Fehlzeitenzuordnung, lokale Klassen oder Dateiimporte.
- **Dateistelle:** `src/lib/untisimport/abruf.ts:341-344, 478-480`; `src/lib/untisimport/zusammenfuehren.ts:172-189, 290-294`.
- **Ausgangsdaten:** Frische Beispieldaten mit einer zusätzlichen lokalen Person `{ id: 'lokal1', vorname: 'Eigene', nachname: 'Person', untisId: undefined }`; `getStudents` enthält die 25 regulären Personen plus eine Zusatzzeile `{ key: 'Z9', foreName: 'Ohne', longName: 'Id' }` ohne `id`; Klassenbuchzeile `Z9` am 03.11.2026 08:00 in BFS Englisch.
- **Schritte:** `TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-import.mts`, Abschnitt „Person ohne WebUntis-ID“.
- **Soll:** Eine Person ohne positive, ganzzahlige WebUntis-ID wird verworfen oder als unklar gemeldet; die lokale Person bleibt unverändert; keine Fehlzeit wird an sie gehängt.
- **Ist:** Die lokale Person heißt danach `Ohne Id`, hat die Fehlzeit des fremden Schülers (`fehlLokal.length = 1`) und die Probe meldet `e.schueler = 26`; keine Warnung. Ursache: `p.schueler` trägt `untisId: undefined`, `d.schueler.find(x => x.untisId === u.untisId)` trifft die lokale Person ohne `untisId`, `sid.set(undefined, s.id)` verbindet beide, und die Fehlzeit nutzt denselben Schlüssel.
- **Auswirkung:** Personenverwechslung, Überschreiben lokaler Stammdaten und eine Fehlzeit an falscher Person; datenschutzrechtlich und fachlich kritisch. Die Automatik läuft ohne Beispielentfernung, dann kann auch eine Beispielperson ohne `untisId` getroffen werden.
- **Kleinste sinnvolle Korrektur:** In `holen` Zeilen mit `id` nicht positiv ganzzahlig verwerfen und als `unklar` zählen; in `uebernehmen` nur `u.untisId > 0` als Schlüssel verwenden und niemals `undefined` matchen. Zusätzlich `sid` nur mit gültigen Nummern füllen.
- **Regressionstest:** In `probe-import.mts` der vorhandene Fall; als Unit-Test: `getStudents`-Zeile ohne ID plus lokale Person ohne `untisId` dürfen weder Namen ändern noch Fehlzeiten erzeugen, `unklar >= 1`.

### DS-02 · P0 · Abgeschnittenes Klassenbuch ersetzt still den letzten Stand

- **Betroffen:** Import `datencheck`, `geprueftUebernehmen`, `uebernehmen`, Fehlzeitenbestand.
- **Dateistelle:** `src/lib/untisimport/datencheck.ts:10-12, 72-75`; `src/lib/untisimport/zusammenfuehren.ts:288-295`.
- **Ausgangsdaten:** Ausgangsstand A mit 15 WebUntis-Fehlzeiten; Buchantwort mit 12 gültigen Zeilen, entfernt wurden `1001` 15.09., `1005` 17.11. und `1012` 19.11.2026 (3 von 15, 20 %); Rest identisch.
- **Schritte:** `probe-import.mts`, Abschnitt „Abgeschnittenes Klassenbuch“; `holen`, `datencheck` und `geprueftUebernehmen` mit bekanntem Bestand.
- **Soll:** Jeder Verlust einer zuvor importierten Zeile führt zu einer Rückfrage (`Pruefstopp`) oder die alte Zeile bleibt erhalten, solange die Antwort nicht ausdrücklich vollständig ist.
- **Ist:** `cTrunc.warnungen = []`; `uebernehmen` ersetzt 15 durch 12, die drei Zeilen sind weg, kein Abbruch. `verlust(15, 3)` ist `false`, weil `weg >= 3` zwar gilt, aber `3/15 = 0,20 < 0,25`.
- **Auswirkung:** Unbemerkter Verlust von Fehlzeiten, Status und Quoten; die Schule sieht im schlimmsten Fall zu gute Werte. Besonders relevant, weil die Antwort nicht als Teilstand markiert ist.
- **Kleinste sinnvolle Korrektur:** Verluste auch unterhalb der 25-%-Schwelle als Warnung behandeln, mindestens für jede fehlende bekannte ID, oder einen expliziten Vollständigkeitsnachweis verlangen. Alternativ alte Einträge bei kleinerer Antwort stehen lassen und nur hinzufügen/aktualisieren.
- **Regressionstest:** In `probe-import.mts` den Fall auf `Pruefstopp` umstellen; Unit-Test mit 15 alten und 12 neuen Zeilen erwartet Warnung und unveränderten Bestand ohne Zustimmung.

### DS-03 · P0 · Wiederverwendete ID überträgt Geburtstag und lokale Note auf neue Person

- **Betroffen:** Import `uebernehmen`, `stammdatenEinlesen`, Personenidentität und Noten.
- **Dateistelle:** `src/lib/untisimport/zusammenfuehren.ts:172-189`; `src/lib/untisimport/bausteine.ts:75-99` (Zeile 91).
- **Ausgangsdaten:** Ausgangsstand A; Person 1005 `Ben Fokus` hat bestätigtes Geburtsdatum `2008-05-06` und eine lokale Note `7` in BFS Mathematik. In der neuen Welt hat ID 1005 eine neue Person `Neue Person` mit leerem Geburtsdatum in `getStudents` und im Bericht.
- **Schritte:** `probe-import.mts`, Abschnitt „ID wird für eine andere Person wiederverwendet“.
- **Soll:** Ein Identitätswechsel auf derselben ID wird erkannt und gemeldet; das bestätigte Geburtsdatum der alten Person wird nicht an die neue Person gehängt; lokale Noten werden nicht still übertragen.
- **Ist:** `Neue Person` trägt weiter `geburt = 2008-05-06` und die lokale Note `7`; `cReuse.warnungen = []`. Ursache: `uebernehmen` aktualisiert nur Name und Geschlecht, `if (!s.geburt && u.geburt)` füllt nur, und `stammdatenEinlesen` überschreibt ein vorhandenes Datum nur bei nicht leerem Wert; die Zellen hängen an der lokalen ID `u1005`.
- **Auswirkung:** Falsches Geburtsdatum und fremde Note bei einer Person; Verstoß gegen die Vorgabe, kein bestätigtes Geburtsdatum einer anderen Person zuzuordnen. Bei ID-Recycling auch Offenlegung alter Noten.
- **Kleinste sinnvolle Korrektur:** Vor dem Überschreiben Namen, Geburtsdatum und Geschlecht vergleichen; bei abweichender Identität auf derselben ID abbrechen oder eine Warnung mit Behandlungsoption erzeugen. Altes Geburtsdatum nur bei gleicher Identität behalten. Lokale Zellen bei Identitätswechsel nicht auf die neue Person abbilden.
- **Regressionstest:** Fall in `probe-import.mts`: gleiche ID, anderer Name, leeres Geburtsdatum, lokale Note; erwartet `Pruefstopp` oder neue Person ohne altes Geburtstag und ohne alte Note.

### DS-04 · P1 · Doppelte ID in `getStudents` überschreibt Namen

- **Betroffen:** Import `holen`/`uebernehmen`, Personenliste, Namensanzeige.
- **Dateistelle:** `src/lib/untisimport/gegencheck.ts:145-158`; `src/lib/untisimport/abruf.ts:341-344, 478-480`; `src/lib/untisimport/zusammenfuehren.ts:172-185`.
- **Ausgangsdaten:** Ausgangsstand A; `getStudents` enthält zusätzlich zu ID 2002 (`Jonas Klein`) eine zweite Zeile mit derselben ID 2002 und Namen `Kopie Zwei`.
- **Schritte:** `probe-import.mts`, Abschnitt „Doppelte IDs in getStudents“.
- **Soll:** Doppelte WebUntis-IDs werden erkannt und gemeldet; keine der beiden Zeilen überschreibt die andere still.
- **Ist:** Ein Datensatz `u2002` entsteht, sein Name ist am Ende `Kopie Zwei`; `e.schueler = 25`, `cDupId.warnungen = []`. `schuelerIndex` setzt eine Dublette nur dann auf `null`, wenn die `id` der zweiten Zeile abweicht; bei gleicher `id` gewinnt der letzte Eintrag.
- **Auswirkung:** Ein Schüler verschwindet, ein anderer Name wird falsch angezeigt; Klassenlisten und Zeugnisnamen können kippen.
- **Kleinste sinnvolle Korrektur:** In `schuelerAlle` doppelte nicht leere IDs zählen; bei Dublette abbrechen oder `unklar` erhöhen und die Zeile nicht in `p.schueler` übernehmen. `schuelerIndex` muss auch gleiche IDs als mehrdeutig erkennen.
- **Regressionstest:** Fall in `probe-import.mts`; erwartet Warnung/`unklar` und unveränderte Namen.

### DS-05 · P1 · Geänderte WebUntis-ID erzeugt doppelte Person und getrennte Noten

- **Betroffen:** Import `uebernehmen`, Kurslisten, Noten, Fehlzeiten.
- **Dateistelle:** `src/lib/untisimport/zusammenfuehren.ts:170-189, 122-148, 323-327`.
- **Ausgangsdaten:** Ausgangsstand A; Person 1005 hat lokale Note `7` in BFS Mathematik. Neue Welt liefert für dieselbe Person ID 1505 (Key `B5`, gleicher Name, gleiches Geburtsdatum) in `getStudents` und im BFS-Bericht.
- **Schritte:** `probe-import.mts`, Abschnitt „Geänderte WebUntis-ID“.
- **Soll:** Ein ID-Wechsel wird erkannt und als Warnung behandelt oder die lokale Identität wird eindeutig migriert; niemand steht doppelt im Kurs.
- **Ist:** Neue Person `u1505` wird angelegt, alte `u1005` bleibt; in BFS Mathematik stehen beide (`u1005`, `u1505`, 2 Einträge mit Namen `Ben Fokus`), die lokale Note bleibt an `u1005`; aus Englisch und Lernfeld wird `u1005` entfernt (`aufgeraeumt = 2`), `e.schueler = 25` obwohl 26 Personen mit WebUntis-Nummer existieren; `cWechsel.warnungen = []`.
- **Auswirkung:** Doppelte Person, Noten und Fehlzeiten sind getrennt, alte Einträge hängen an einer ID, die WebUntis nicht mehr führt; ohne lokale Einträge bleibt die alte Person als Waise in `schueler`.
- **Kleinste sinnvolle Korrektur:** Bei unbekannter ID mit genau einem eindeutigen Treffer über Name und Geburtsdatum eine Warnung mit Übernahme anbieten oder automatisch umziehen; alten Datensatz als inaktiv führen, nicht in Kurslisten belassen.
- **Regressionstest:** Fall in `probe-import.mts`; erwartet entweder Warnung/`Pruefstopp` oder genau eine Person im Kurs mit übernommener Note.

### DS-06 · P1 · Abgeschnittener Stundenplan verkürzt die geplante Basis still

- **Betroffen:** Import `holen`/`uebernehmen`, `stundenbasis`, `fehlzeitenVon`, Spielraum bis 30 %.
- **Dateistelle:** `src/lib/untisimport/abruf.ts:162-172, 242-271, 506`; `src/lib/untisimport/zusammenfuehren.ts:259-267`; `src/lib/untisimport/datencheck.ts:44-70`.
- **Ausgangsdaten:** Ausgangsstand A (Schuljahr bis 29.01.2027); die neue Planantwort enthält nur Stunden bis 30.11.2026, alle sechs Kurse bleiben mit mindestens drei Stunden vorhanden, alle 15 Fehlzeiten liegen weiter vor.
- **Schritte:** `probe-import.mts`, Abschnitt „Abgeschnittener Stundenplan“.
- **Soll:** Ein kürzerer Plan als der bisherige oder als das Schuljahr wird erkannt; entweder Warnung/`Pruefstopp` oder die alten zukünftigen Termine bleiben erhalten.
- **Ist:** `cPlanKurz.warnungen = []`, `ePlanKurz.kurse = 6`, `ePlanKurz.fehlzeiten = 15`; die geplanten Einheiten für BFS Englisch fallen von 24 auf 15, `untisStunden` wird ersetzt. `datencheck` prüft nur Kurse, Personen, Fehlzeiten und Verspätungen, nicht die Vollständigkeit des Stundenplans.
- **Auswirkung:** Geplante Stunden, `geplant`, `spielraum` und die 30-%-Hochrechnung werden zu klein; die Quote wirkt besser oder schlechter als tatsächlich, ohne Hinweis.
- **Kleinste sinnvolle Korrektur:** Termine der neuen Antwort mit den alten `untisStunden` oder mit Schuljahresbeginn/-ende vergleichen; bei deutlich kleinerem Umfang warnen oder alte zukünftige Termine weiterführen. Zusätzlich einen `planStand`/Zähler in `datencheck` aufnehmen.
- **Regressionstest:** Fall in `probe-import.mts`: Warnung oder Erhalt von 24 geplanten Einheiten; Unit-Test in `untisimport.test.ts`.

### DS-07 · P1 · Leerer Stundenplan beim ersten Import wird als erfolgreicher Vollabgleich verbucht

- **Betroffen:** Erster Import, `holen`, `uebernehmen`, `einstellungen.untis.vollAbgerufen`, automatischer Abgleich.
- **Dateistelle:** `src/lib/untisimport/abruf.ts:174-176`; `src/lib/untisimport/zusammenfuehren.ts:309-318`.
- **Ausgangsdaten:** Leere Daten (`beispielDaten`), Mock liefert `getTimetable: []`, `getStudents` normal, Klassenbuch leer; kein `bekannt`-Parameter (erster Import).
- **Schritte:** `probe-import.mts`, Abschnitt „Erster Import mit leerem Stundenplan“.
- **Soll:** Leerer Stundenplan führt zu einem Fehler, der bisherige Stand bleibt, `vollAbgerufen` wird nicht gesetzt.
- **Ist:** `pLeerPlan.kurse.length = 0`, `eLeerPlan.kurse = 0`, `cLeerPlan.warnungen = []`, `d.einstellungen.untis.vollAbgerufen` ist gesetzt. Die Schutzbedingung `if (opt.bekannt?.size && (!sp.length || !klassen.size))` greift nur, wenn schon Kurse/Personen bekannt sind.
- **Auswirkung:** Nutzer sieht eine leere App, hält den Abgleich für erfolgreich; der automatische Abgleich hält den Tag für erledigt und zeigt keinen Fehler. Erst ein späterer Abgleich an einem neuen Tag versucht es wieder voll.
- **Kleinste sinnvolle Korrektur:** `sp.length === 0` (oder `klassen.size === 0`) unabhängig von `opt.bekannt` als Fehler behandeln; `vollAbgerufen` nur bei nicht leerem Paket setzen.
- **Regressionstest:** Fall in `probe-import.mts`; erwartet Exception und kein `vollAbgerufen`.

### DS-08 · P1 · OSZ: mündliche Leistungen nur mit Prozentwert werden ignoriert

- **Betroffen:** Notenberechnung OSZ, mündliche Leistungen, Rechenweg, `rechneOsz`.
- **Dateistelle:** `src/lib/rechnen.ts:82-88, 313-326` (Zeile 322/323).
- **Ausgangsdaten:** Kurs mit Profil OSZ; mündliche Leistungen `m1` und `m2` mit `prozent: 80` und `prozent: 60`, kein `wert`; eine Klausur mit `prozent: 80`.
- **Schritte:** `probe-noten.mts`, Fall „OSZ mündlich nur mit Prozentwerten“.
- **Soll:** Die mündlichen Prozentwerte gehen ein; bei 80 % und 60 % ergibt das 70 % (abgerundet), die Note erscheint im Ergebnis und im Rechenweg.
- **Ist:** `prozent.mitarbeit = null`, `mitarbeit = null`; die beiden Einträge werden weder als Notenschnitt noch als Prozentmittel berücksichtigt. Ursache: `mitProzent = zm.filter(({z}) => zellWert('OSZ', z) !== null)` und `zellWert` liefert ohne `wert` `null`, auch wenn `prozent` gesetzt ist.
- **Auswirkung:** Eine nur in Prozent erfasste oder importierte mündliche Leistung fällt still aus der Note; Schüler werden zu gut oder zu schlecht bewertet, je nachdem, ob noch andere mündliche Noten da sind.
- **Kleinste sinnvolle Korrektur:** `mitProzent` auf `zellWert(...) !== null || z?.prozent !== undefined` erweitern und in der Anzeige `prozent` berücksichtigen; `maP` aus `zellProzent` bilden, auch wenn kein `wert` vorliegt.
- **Regressionstest:** Fall in `probe-noten.mts`: erwartet `prozent.mitarbeit = 70`; zusätzlich Test mit gemischten Prozent- und Notenwerten.

### DS-09 · P1 · Fehlzeit der laufenden Stunde zählt vor Stundenende

- **Betroffen:** `fehlzeitenVon`, `stundenbasis`, Quoten und Spielraum in Anwesenheit, Halbjahresende und Konferenz.
- **Dateistelle:** `src/lib/hilfen.ts:236-251, 227`.
- **Ausgangsdaten:** Kurs mit einem Blocktag 04.11.2026: Englisch 08:00 bis 08:45 (1 Einheit), Mathematik 09:00 bis 10:30 (2 Einheiten), Lernfeld 11:00 bis 12:30 (2 Einheiten); Fehlzeit für Mathematik 09:00 mit 2 Einheiten offen; Uhr 09:30 (Englisch vorbei, Mathematik läuft).
- **Schritte:** `probe-berechnung.mts`, Fall „fehlzeitenVon 09:30“.
- **Soll:** Bei 09:30 sind 1 Einheit gehalten, die Mathematik-Fehlzeit der noch laufenden Stunde zählt noch nicht; Zähler 0, Quote 0.
- **Ist:** `gehalten = 1`, `stunden = 2`, `quote = 1` (100 %), weil `fehlzeitenVon` alle Fehlzeiten mit `datum <= hjBis` summiert und `Math.min(1, ...)` anwendet. Die E129-Regel „Heutige Stunden zählen erst, wenn sie vorbei sind“ wird nur auf den Nenner angewandt.
- **Auswirkung:** Vorläufig falsche 100-%-Quote und negativer Spielraum während des laufenden Unterrichts; in Konferenz- und Halbjahresansichten kann das zu früh auftauchen.
- **Kleinste sinnvolle Korrektur:** Heutige Fehlzeiten nur berücksichtigen, wenn die zugehörige Stunde beendet ist (Abgleich `beginn`/`ende` mit `untisStunden` und Uhrzeit), oder für den laufenden Tag nur abgeschlossene Blöcke zählen. Regressionstest in `probe-berechnung.mts`.

### DS-10 · P1 · Genau 30 % wird in der Klassenleitung als N-Stufe markiert

- **Betroffen:** Klassenleitungsseite `quoteStufe`, Anwesenheit `quotenStufe`, Konferenz und Halbjahresende.
- **Dateistelle:** `src/lib/klassenleitung.ts:404`; `src/lib/nachschreiben.ts:303`; `src/lib/hilfen.ts:234`; `src/lib/konferenz.ts:27`; `src/lib/halbjahr.ts:79`.
- **Ausgangsdaten:** Quote `0,3` (zum Beispiel 3 von 10 Einheiten), dazu `0,2999` und `0,3001`.
- **Schritte:** `probe-berechnung.mts`, Fälle „quoteStufe an 10/15/20/30 %“ und „30 % genau“.
- **Soll:** Nach E62 gilt „mehr als 30 %“; genau 30 % darf nicht als überschritten gelten und alle Ansichten sollen dieselbe Einordnung liefern.
- **Ist:** `quoteStufe(0.3) = 'n'` (rote N-Stufe in der Klassenleitung), `quotenStufe(0.3) = 'mittel'` (Anwesenheit), `FEHL_GRENZE > FEHL_GRENZE + 1e-9` ist `false` (Konferenz und Halbjahresende warnen nicht). Zusätzlich zeigt die Anzeige `prozent(0.2996)` als `30 %`, während die Stufe noch `hoch` ist.
- **Auswirkung:** Dieselbe Fehlzeitenquote wird je nach Seite als N-gefährdet oder nicht dargestellt; bei genau 30 % ist die Klassenleitungsanzeige irreführend.
- **Kleinste sinnvolle Korrektur:** Eine gemeinsame Schwellenfunktion verwenden, zum Beispiel `ueber30 = q > FEHL_GRENZE + 1e-9`; `quoteStufe` entsprechend `q > 0.3 ? 'n' : ...`; Anzeige mit derselben Genauigkeit runden wie die Stufe. Regressionstest an 0.2999, 0.3, 0.3001 in allen drei Funktionen.

### DS-11 · P2 · OSZ: UE in mündlich ergibt je nach Datenlage 0 % oder 4 %

- **Betroffen:** Notenberechnung OSZ, mündliche Leistungen mit UE.
- **Dateistelle:** `src/lib/rechnen.ts:82-88, 316-326`.
- **Ausgangsdaten:** Einmal nur eine mündliche Leistung `{status:'UE'}`; einmal `{status:'UE'}` plus eine mündliche Note `6` (ohne Prozent).
- **Schritte:** `probe-noten.mts`, Fälle „OSZ UE in mündlich“ und „OSZ UE mündlich: gleicher schlechtester Wert“.
- **Soll:** Derselbe schlechteste Wert (Note 6, laut `OSZ_MITTE` 4 %) führt in beiden Fällen zu demselben Prozentwert; oder die Lehrkraft entscheidet bewusst, dass UE mündlich 0 % ist, dann muss es überall 0 % sein.
- **Ist:** Nur UE ergibt `prozent.mitarbeit = 0` (weil `alleProzent` UE als Prozentfall behandelt und `zellProzent` UE auf 0 % setzt); UE plus Note 6 ergibt 4 % (Notenschnitt-Weg, `notenschnittZuProzent(6) = 4`). Die Note selbst wird im ersten Fall als `6` gemeldet, der Prozentwert als `0`.
- **Auswirkung:** Die mündliche Stufe ist datenabhängig; ein einzelnes UE kann die Gesamtnote stärker senken als UE zusammen mit einer 6.
- **Kleinste sinnvolle Korrektur:** Semantik festlegen und in `alleProzent`/`zellProzent` einheitlich umsetzen, zum Beispiel UE bei mündlich wie Note 6 behandeln und nur echte Prozentzellen in den Prozentweg aufnehmen. Regressionstest in `probe-noten.mts`.

### DS-12 · P2 · Doppelte ID im Klassenbericht verwirft den ganzen Bericht still

- **Betroffen:** Import `holen` und `datencheck`, Klassenberichte, neue Personen in bestehenden Kursen.
- **Dateistelle:** `src/lib/untisimport/abruf.ts:386-391`; `src/lib/untisimport/zusammenfuehren.ts:326`; `src/lib/untisauto.ts:71-91`.
- **Ausgangsdaten:** Ausgangsstand A; FOS-Bericht enthält zusätzlich eine zweite Zeile für ID 2002.
- **Schritte:** `probe-import.mts`, Abschnitt „Doppelte ID im Klassenbericht“.
- **Soll:** Der Bericht wird als fehlerhaft gemeldet (`datencheck`-Warnung oder `Pruefstopp`), nicht still verworfen.
- **Ist:** `pRepDup.stammdaten.length = 1` (nur BFS), `eRepDup.ohneBericht = ['FOS 26-1']`, `cRepDup.warnungen = []`; die alte FOS-Liste bleibt mit 10 Personen erhalten. `ohneBericht` erscheint nur in der manuellen Ergebnisanzeige unter Mehr › WebUntis, nicht im automatischen Hinweis `meldung`.
- **Auswirkung:** Neue FOS-Schüler oder Klassenänderungen werden nicht übernommen, bis der Bericht repariert ist; der automatische Abgleich meldet keinen Fehler.
- **Kleinste sinnvolle Korrektur:** Verworfene Berichte mit Grund in `datencheck` aufnehmen (eigene Warnung „Klassenbericht wegen doppelter ID verworfen“); `ohneBericht` in `meldung` und in die Automatikwarnung übernehmen.
- **Regressionstest:** Fall in `probe-import.mts`; erwartet Warnung und unveränderte Personenlisten.

### DS-13 · P2 · Fehlender Klassenbericht verhindert neue Kurszuordnung und senkt den Geburtsdaten-Zähler

- **Betroffen:** Import bei fehlenden Leserechten für `reports.do`, bestehende Kurse, Ergebniszähler.
- **Dateistelle:** `src/lib/untisimport/zusammenfuehren.ts:245-249, 327`; `src/lib/untisimport/datencheck.ts:60-63`; `src/lib/untisimport/abruf.ts:386-391`.
- **Ausgangsdaten:** Ausgangsstand A; BFS-Bericht nicht abrufbar (`null`), FOS-Bericht normal; zusätzlich neuer Schüler 1100 mit Klassenbuchzeile in BFS Mathematik am 17.11.2026.
- **Schritte:** `probe-import.mts`, Abschnitte „Bericht fehlt“ und „Neuer Schüler ohne Klassenbericht“.
- **Soll:** Fehlende Leserechte werden deutlich gemeldet; bestehende Listen bleiben; neue, im Klassenbuch der eigenen Stunde auftauchende Schüler werden entweder mit Warnung aufgenommen oder klar als ungeprüft markiert; der Geburtsdaten-Zähler sinkt nicht allein wegen eines fehlenden Berichts.
- **Ist:** Alte BFS-Liste bleibt mit 15 Personen erhalten (bestanden), `eOhneBFS.ohneBericht = ['BFS 26-1']`, `cOhneBFS.warnungen = []`; der neue Schüler 1100 wird in `schueler` angelegt, aber nicht in den bestehenden Kurs aufgenommen (`gehoertInKurs` verlangt bei vorhandenem `exportKlassen` ein `klasseSicher`-Merkmal, das der neue Schüler noch nicht hat); `eOhneBFS.geburtsdaten` ist kleiner als 23. Der Zähler `geburtsdaten` nutzt `sid.get(s.untisId)`, also die aktuelle Paketliste, nicht den Gesamtbestand.
- **Auswirkung:** Neue Schüler fehlen unbemerkt in bestehenden Kursen; die Ergebnisanzeige suggeriert verlorene Geburtsdaten, obwohl der Bestand erhalten ist.
- **Kleinste sinnvolle Korrektur:** Fehlenden Bericht in `datencheck` als Warnung führen; neue Schüler aus eigenen Klassenbuchzeilen bei fehlendem Bericht mit `klasse`/`klasseSicher` aus der Stunde versehen oder als offen markieren; `geburtsdaten` über den Gesamtbestand zählen.
- **Regressionstest:** Fälle in `probe-import.mts`; erwartet Warnung, Aufnahme oder klare Markierung des neuen Schülers und stabilen Geburtsdaten-Zähler.

### DS-14 · P2 · Eigene Fehlzeit am selben Tag verdrängt, eigene Dubletten doppelt gezählt

- **Betroffen:** `fehlzeitenVon`, `verspaetungenVon`, eigene Erfassung und WebUntis-Mischbetrieb.
- **Dateistelle:** `src/lib/hilfen.ts:245-251, 303-307`.
- **Ausgangsdaten:** Kurs mit zwei Blöcken am 04.11.; WebUntis-Eintrag 08:00 (1 Einheit) und eigene Fehlzeit 09:00 (2 Einheiten); zweiter Fall mit zwei eigenen Einträgen 09:00 (je 2 Einheiten).
- **Schritte:** `probe-berechnung.mts`, Fälle „Eigene Fehlzeit einer anderen Stunde“ und „Zwei eigene Einträge“.
- **Soll:** Eine eigene Fehlzeit für eine andere Stunde desselben Tages wird zusätzlich gezählt; echte Dubletten zum selben Zeitfenster werden nicht doppelt summiert, sondern zusammengeführt oder als Datenproblem gemeldet.
- **Ist:** Im Mischfall bleibt nur `u1` übrig (`stunden = 1`), die eigene 2-Einheiten-Fehlzeit fällt weg, weil `ausUntis` nur das Datum vergleicht. Im Dublettenfall werden 4 Einheiten gezählt (`liste.length = 2`, `quote = 1` wegen Kappung).
- **Auswirkung:** Unterzählung bei verschiedenen Stunden desselben Tages, Überzählung bei doppelter eigener Erfassung; die Quote kann ohne Warnung auf 100 % springen.
- **Kleinste sinnvolle Korrektur:** Dominanz und Dublettenprüfung auf das Zeitfenster (`datum` plus `beginn`/Block) statt auf den Tag beziehen; eigene Dubletten zusammenführen oder als Warnung ausweisen.
- **Regressionstest:** Beide Fälle in `probe-berechnung.mts`; erwartet 3 Einheiten im Mischfall und 2 Einheiten mit Dublettenhinweis.

### DS-15 · P2 · Leere Basis liefert Quote 0 statt leer oder unklar

- **Betroffen:** `fehlzeitenVon`, `stundenbasis`, Quotenanzeige vor der ersten Stunde oder ohne gültige Termine.
- **Dateistelle:** `src/lib/hilfen.ts:212, 251`.
- **Ausgangsdaten:** Kurs mit einer Terminstunde am 11.01.2027; Uhr 01.09.2026, keine Fehlzeit.
- **Schritte:** `probe-berechnung.mts`, Fall „Vor der ersten Stunde“.
- **Soll:** Keine gehaltene Stunde ist von 0 % Fehlzeiten unterscheidbar; `quote` sollte `null` oder ein eigener Status „leer“ sein, wie in `berechneZugehoerigkeit`.
- **Ist:** `basis.gehalten = 0`, `basis.geplant = 1`, `quote = 0`; die Oberfläche kann 0 % anzeigen und mit einer echten Nullquote verwechseln. `basisText` zeigt zwar „0 gehaltene Std.“, die Zahl selbst bleibt 0.
- **Auswirkung:** Vor dem ersten Unterricht oder bei fehlender Basis wirkt der Schüler fehlzeitenfrei; Entscheidungen zu Spielraum und N-Hinweis können auf falscher Grundlage laufen.
- **Kleinste sinnvolle Korrektur:** Bei `basis.gehalten === 0` `quote: null` zurückgeben oder `basisStatus: 'leer'` ergänzen und die Aufrufer zwischen 0 und leer unterscheiden lassen; Test in `probe-berechnung.mts`.

### DS-16 · P3 · FOS-Rechenweg enthält den FHR/KA-Hinweis

- **Betroffen:** `rechne`, `weg`-Texte im Rechenweg für FOS-Kurse.
- **Dateistelle:** `src/lib/rechnen.ts:253-260`.
- **Ausgangsdaten:** FOS-Handbeispiel K1=8, K2=6, M1=9, M2=8, T1=5, T2=6.
- **Schritte:** `probe-noten.mts`, Fall „FOS Handbeispiel“ und „FOS: Weg enthält keinen fremden FHR/KA-Hinweis“.
- **Soll:** Der Rechenweg eines FOS-Kurses enthält nur die FOS-Erläuterung, nicht den Hinweis für FHR-Fächer in KA-Klassen.
- **Ist:** `weg` enthält „FHR-Fach (KA): Notenschnitt ohne Prozente und ohne Zwischenrundung ...“, weil das `else` an `if (fos && istKA(kurs.klasse))` auch für normale FOS- und FHR-Kurse greift.
- **Auswirkung:** Irreführender Erklärungstext im Rechenweg, fachlich falsch für FOS.
- **Kleinste sinnvolle Korrektur:** Den `else`-Text nur für `kurs.profil === 'FHR'` oder KA-Fälle ausgeben; für FOS und OSZ eigene passende Texte oder keinen Zusatz.
- **Regressionstest:** `rf.weg.some(t => /FHR|KA/.test(t)) === false` in `probe-noten.mts`.

## 7. Begründete Risiken

### DS-17 · P2 · Kein Zeitlimit und keine Reihenfolgeprüfung: altes Paket überschreibt neuen Stand

- **Betroffen:** `rpc`/`rest` in `untis.ts`, automatischer Abgleich, manueller Abgleich, `uebernehmen`.
- **Dateistelle:** `src/lib/untis.ts:187-222`; `src/lib/untisauto.svelte.ts:101-133`; `src/lib/untisimport/zusammenfuehren.ts:154-334`.
- **Ausgangsdaten:** Ausgangsstand A; Paket alt mit Status `2004` 16.11. `offen`, Paket neu mit Status `E`, beide vollständig.
- **Schritte:** `probe-import.mts`, Fall „Älteres Paket überschreibt neueren Status“; Codeprüfung `fetch` ohne `AbortController`/Timeout.
- **Soll:** Ein älteres, verspätet eintreffendes Paket darf einen neueren Stand nicht zurücksetzen; eine hängende Anfrage darf den Abgleich nicht dauerhaft blockieren.
- **Ist:** Nach Anwenden von neu (E) und danach alt (offen) steht wieder `offen` in den Daten; `uebernehmen` prüft weder `abgerufen` noch eine Sequenz. `untisAuto.laeuft` bleibt bei einer hängenden Anfrage auf `true`, weitere automatische Versuche sind gesperrt, und es gibt keinen Abbruch nach Zeit.
- **Auswirkung:** Bei überlappenden Abgleichen (zwei Geräte, manueller und automatischer Abgleich) können Entscheidungen der Klassenleitung oder neue Fehlzeiten still zurückfallen; ein hängender Request sperrt die Automatik bis zum Neuladen.
- **Kleinste sinnvolle Korrektur:** In `rpc`/`rest` einen Timeout per `AbortController` setzen; in `uebernehmen` einen monotonen Abrufzeitpunkt/Sequenzzähler führen und ältere Pakete verwerfen; im manuellen Abgleich `untisAuto.laeuft` berücksichtigen.
- **Regressionstest:** Probe-Fall mit zwei Paketen in umgekehrter Reihenfolge erwartet `E`; dazu ein Test mit einem hängenden Mock und Timeout.

### DS-18 · P2 · `abgleichArt` und `tageZurueck` nutzen die Gerätezeitzone statt Berlin

- **Betroffen:** Automatischer Abgleich, Kurzfenster, Halbjahreswechsel am Tagesrand.
- **Dateistelle:** `src/lib/untisauto.ts:34-45`.
- **Ausgangsdaten:** Letzter Vollabgleich `2026-11-25T22:59:00.000Z` (25.11. 23:59 Berlin), jetzt `2026-11-25T23:01:00.000Z` (26.11. 00:01 Berlin).
- **Schritte:** `TZ=Europe/Berlin node ... probe-zeitzone.mts` und `TZ=UTC node ... probe-zeitzone.mts`.
- **Soll:** Der Tageswechsel richtet sich nach `Europe/Berlin`, unabhängig von der Gerätezeitzone; das Kurzfenster beginnt am Berliner Tag vor 28 Tagen.
- **Ist:** In Berlin: `abgleichArt = voll`, `tageZurueck = 2026-10-29`; in UTC: `abgleichArt = kurz`, `tageZurueck = 2026-10-28`. `abgleichArt` vergleicht `toDateString()` der lokalen Gerätezeit; `tageZurueck` nutzt lokale `Date`-Getter. `klassenstand` nutzt dagegen korrekt `Europe/Berlin` und bleibt in beiden Läufen bei `bis = 2026-11-25`.
- **Auswirkung:** Geräte mit UTC oder anderer Zeitzone schieben den täglichen Vollabgleich und das Kurzfenster; ein Vollabgleich kann bis zu einer Stunde oder länger später laufen, das Kurzfenster einen Tag danebenliegen.
- **Kleinste sinnvolle Korrektur:** Berliner Datum mit `Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' })` oder einer gemeinsamen Hilfsfunktion bilden; `tageZurueck` auf demselben Berliner Kalendertag rechnen. Test unter beiden `TZ`-Werten.

### DS-19 · P2 · `stundenGehalten` zählt heutige Stunden schon vor Unterrichtsbeginn

- **Betroffen:** `holen`, `stundenGehalten`, Fallback in `stundenbasis` für Kurse ohne `untisStunden`.
- **Dateistelle:** `src/lib/untisimport/abruf.ts:265`; `src/lib/hilfen.ts:211-212`; `src/lib/klassenleitung.ts:103-107`.
- **Ausgangsdaten:** Ausgangsplan A, Uhr 04.11.2026 07:30 (vor Unterricht), erster Vollimport.
- **Schritte:** `probe-import.mts`, Abschnitt „Morgenimport“.
- **Soll:** Nach E129 zählen heutige Stunden erst, wenn sie vorbei sind; `stundenGehalten` sollte bis 07:30 nur die 23 Einheiten bis 03.11. enthalten.
- **Ist:** `stundenGehalten` der drei BFS-Kurse zusammen ist 28 statt 23 (Englisch 8 statt 7, Mathematik 16 statt 14, Lernfeld 4 statt 2). `stundenbasis` mit vorhandenen `untisStunden` korrigiert auf 7 für BFS Englisch; ohne `untisStunden` (Fallback) bleiben 8, weil `gehalten: kurs.stundenGehalten || 0` verwendet wird. `leitungBasis`/`einheitenZaehlen` nutzen ebenfalls `datum <= heute`, werden aber in `klassenstand` durch `datum < tag` wieder auf Vortage begrenzt.
- **Auswirkung:** Kurse ohne aktuelle Termine (ältere Importe, eigene Klassen) zeigen am Morgen zu viele gehaltene Stunden und damit eine zu niedrige Quote; die Rohzahl `stundenGehalten` ist ebenfalls zu hoch.
- **Kleinste sinnvolle Korrektur:** In `holen` heutige Stunden nur zählen, wenn `ende` vor der aktuellen Uhrzeit liegt, oder `stundenGehalten` aus den Terminen mit derselben Zeitbedingung wie `stundenbasis` ableiten. Regressionstest mit Uhr 07:30 und Kurs ohne `untisStunden`.

### DS-20 · P2 · Zeile nur mit `absentTime` wird als offene Fehlzeit statt als Verspätung gelesen

- **Betroffen:** `artAusUntis`, Fehlzeitenimport, Verspätungen.
- **Dateistelle:** `src/lib/untisimport/bausteine.ts:26-35`.
- **Ausgangsdaten:** `artAusUntis('', '', 15)`; weiter `artAusUntis('Verspätung', '', 0)`.
- **Schritte:** `probe-bausteine.mts`, Fälle „artAusUntis“.
- **Soll:** Eine Zeile mit 15 Minuten Verspätung, aber ohne Status- oder Grundtext, sollte als Verspätung erkannt werden, oder der Import muss das Feld `absentTime` allein als unklar melden; eine Verspätung mit 0 Minuten sollte nicht als volle Fehlzeit gelten.
- **Ist:** `artAusUntis('', '', 15)` liefert `offen` (volle Fehlzeit in der Doppelstunde), `artAusUntis('Verspätung', '', 0)` liefert `verspaetung` mit 0 Minuten. Welche Kombination WebUntis wirklich liefert, ist ohne echten Abgleich offen.
- **Auswirkung:** Risiko, dass reine Minutenangaben als volle Fehlstunden zählen und die Quote stark erhöhen.
- **Kleinste sinnvolle Korrektur:** Nach lokalem WebUntis-Test klären, ob `absentTime > 0` ohne Status eine Verspätung ist; bis dahin solche Zeilen als `unklar`/Prüftag behandeln und nicht als volle Fehlzeit importieren.
- **Regressionstest:** Bausteintest mit den drei Kombinationen und gewünschter Entscheidung.

## 8. Offene Produktentscheidungen

### DS-21 · P2 · Eintrittsdatum neuer Schüler in bestehenden Kursen

- **Betroffen:** `uebernehmen`, `kurs.eintritt`, Quote und Nenner.
- **Dateistelle:** `src/lib/untisimport/zusammenfuehren.ts:241-249`; `src/lib/hilfen.ts:241-243`.
- **Ausgangsdaten:** Schulwechsel 1015 in D; FOS-Kurs hatte vorher Unterricht.
- **Beobachtung:** `kurs.eintritt['u1015']` wird auf den Importtag `2027-01-20` gesetzt, nicht auf ein tatsächliches Eintrittsdatum (E163 dokumentiert dieses Verhalten). Das ist keine abgeleitete Mitgliedschaft, aber eine Momentaufnahme.
- **Entscheidung:** Soll der Importtag bleiben, soll die Lehrkraft ihn bestätigen, oder soll die erste Klassenbuchzeile nur als Vorschlag markiert werden? Regressionstest: Eintrittsdatum ist sichtbar und änderbar; ohne Bestätigung keine Quote vor dem Tag.

### DS-22 · P2 · Schwellenpolitik für Verlustwarnungen und unvollständige Pakete

- **Betroffen:** `datencheck.verlust`, `geprueftUebernehmen`, automatischer Abgleich.
- **Dateistelle:** `src/lib/untisimport/datencheck.ts:9-12, 60-63, 69-70, 72-78`.
- **Beobachtung:** Verlust wird nur bei vollständigem Verlust oder mindestens 3 fehlenden bei mindestens 25 % gemeldet. 3 von 15 (20 %) und 2 von 10 (20 %) laufen ohne Rückfrage. Umgekehrt kann jede kleine Korrektur eine Warnung auslösen, wenn sie die Schwelle trifft.
- **Entscheidung:** Soll jede fehlende bekannte Zeile eine Rückfrage auslösen, soll die Schwelle je Datenart (Personen, Kurse, Fehlzeiten, Verspätungen, Klassenleitung) getrennt konfiguriert werden, oder soll bei jeder Antwort mit `klassenbuchAb` ein Teilstand-Vermerk gesetzt werden? Vorschlag: Zeilenverlust nur bei ausdrücklicher Bestätigung ersetzen; Regressionstest mit 1, 2, 3, 4 fehlenden von 15.

### DS-23 · P2 · 15/20/30-%-Stufen der Klassenleitung

- **Betroffen:** `quoteStufe`, `quoteStufe`-CSS-Klassen, Anwesenheits- und Konferenzansichten.
- **Dateistelle:** `src/lib/klassenleitung.ts:403-404`; `src/lib/nachschreiben.ts:302-303`; `src/lib/hilfen.ts:233-234`.
- **Beobachtung:** `quoteStufe` nutzt eigene Stufen unter 15 %, ab 15 %, ab 20 %, ab 30 %. E62 nennt nur die 30-%-Regel; 15 und 20 % sind dort ausdrücklich als unbekannt notiert. Die Anwesenheit nutzt „mittel“ ab 20 % und „hoch“ erst über 30 %, die Klassenleitung „hoch“ ab 20 % und „n“ ab 30 %.
- **Entscheidung:** Eine schulisch abgestimmte Skala festlegen und dieselbe Funktion in allen Ansichten verwenden; die Grenze „mehr als 30 %“ aus E62 darf dabei nicht zu „ab 30 %“ werden (siehe DS-10).

### DS-24 · P3 · FOS-Zwischenstufen: Anzeige roh, Rechnung gerundet

- **Betroffen:** `rechne` Rückgabefelder, `stufenText`, Spalten- und Listenanzeige in FOS.
- **Dateistelle:** `src/lib/rechnen.ts:285, 381-387`.
- **Beobachtung:** Das FOS-Handbeispiel liefert `klausuren = 7`, `mitarbeit = 8.5`, `sl = 5.5`, `sonstige = 7.8`; die Schritte rechnen mit 7, 9, 6, 8 und die Gesamtnote 8. Die Tabellen- und Listenanzeige nutzt `stufenText` mit `zahl(w)` und zeigt dadurch 8,50 und 5,50, obwohl die Rechnung mit 9 und 6 weiterrechnet. Das kann Absicht sein (Rohdurchschnitt sichtbar), ist aber erklärungsbedürftig.
- **Entscheidung:** Entweder eine gerundete Stufe zusätzlich zu den Rohwerten anzeigen oder Rohwerte klar als Durchschnitt kennzeichnen; Regressionstest in `probe-noten.mts` bereits mit beiden Werten vorhanden.

## 9. Noch lokal mit WebUntis zu klären

Diese Punkte lassen sich ohne echtes WebUntis und ohne echte Schuldaten nicht abschließend beurteilen. Bitte keine echten Daten hochladen; ein späterer lokaler Vergleich an der Schule genügt.

1. Liefert `getStudents` in der Schule jemals Zeilen ohne `id`, doppelte IDs oder andere Geburtsdatumsformate als die hier geprüften? (DS-01, DS-03, DS-04)
2. Werden WebUntis-IDs jemals für eine andere Person wiederverwendet, etwa nach einem Klassenwechsel oder Schuljahreswechsel? (DS-03)
3. Welche Kombinationen aus `excuseStatus`, `absenceReason` und `absentTime` liefert das Klassenbuch bei Verspätung, bei offener Entschuldigung und bei ganztägiger Abwesenheit? Ist `absentTime` allein eine Verspätung? (DS-20)
4. Können `getStudents` oder `getTimetableWithAbsences` leere oder abgeschnittene Arrays ohne Fehler liefern, und wie groß sind die maximalen Antworten? (DS-02, DS-07)
5. Enthält `getTimetable` über Schüler ohne Stunden oder bei fehlenden Rechten ein leeres Array oder einen JSON-RPC-Fehler? Gibt es Klassen mit weniger als drei Stunden im Halbjahr, die durch den `anzahl >= 3`-Filter fallen? (DS-07)
6. Welche Felder nutzt `getTimetableWithAbsences` für die Lehrkraftkennung (`teacherIds`, `user`), und sind `teacherIds` bei ganztägigen Klassenleitungseinträgen wirklich leer? (E206, `kennungenVon`)
7. Welche Spalten und Trennzeichen hat der Bericht `reports.do?name=Student&format=csv` an der Schule, und enthält er Zeilen ohne ID oder mehrfach dieselbe ID? (DS-12, DS-13)
8. Sind `teacher1`/`teacher2` in `getKlassen` an der Schule zuverlässig gepflegt, und wie oft fehlen Klassenberichte wegen fehlender Rechte? (E179)
9. Stimmen die schulischen Halbjahresgrenzen mit `getCurrentSchoolyear` überein, oder gibt es Blockklassen mit unterbrochenen Zeiträumen, die `halbjahrRaum` nicht abbildet? (E129, E143)
10. Welche Zeitzone ist auf Schul-PCs, iPads und privaten Geräten eingestellt, und ist die Uhrzeit automatisch gestellt? (DS-18)
11. Zeigt die WebUntis-Wochenansicht (`cellState`, `is`, `is.exam`) die Vertretungs- und Prüfungszeichen in der gleichen Form wie die Mocks, und wie verhält sie sich bei Ausfällen in Ferien? (E168)
12. Wie werden `getClassregEvents`-Einträge tatsächlich geliefert: `studentid` oder `studentId`, `forname` oder `foreName`, mit `subject`/`reason`/`text`? (E179)

## 10. Geänderte Dateien

- `docs/qa/DeepSeek-Befunde.md` (dieser Bericht)
- `docs/qa/deepseek/README.md`
- `docs/qa/deepseek/run.sh`
- `docs/qa/deepseek/qa.ts`
- `docs/qa/deepseek/fixture.ts`
- `docs/qa/deepseek/mock.ts`
- `docs/qa/deepseek/szenario.ts`
- `docs/qa/deepseek/probe-verlauf.mts`
- `docs/qa/deepseek/probe-import.mts`
- `docs/qa/deepseek/probe-berechnung.mts`
- `docs/qa/deepseek/probe-noten.mts`
- `docs/qa/deepseek/probe-zugehoerigkeit.mts`
- `docs/qa/deepseek/probe-bausteine.mts`
- `docs/qa/deepseek/probe-zeitzone.mts`

Keine Änderungen unter `app/`, keine neuen Abhängigkeiten, keine Lockfile- oder CI-Änderungen, kein Merge. Der Branch `codex/qa1-bestandsaufnahme` und `codex/klassenzeiten` wurden nicht angefasst.

## 11. PR-Link

Der Entwurfs-PR gegen `main` wird nach dem Push dieses Branches angelegt; Link und Prüflauf stehen in der Antwort und im PR selbst.
