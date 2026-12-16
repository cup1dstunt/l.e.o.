# QA 2C: Kurzbericht

**Zusammenfassung (Stand Etappe 2, C01–C08).** Produktbasis `c101231` (= App-Baum von `main` `7331d2a`, `b9e863ab…`). Der Prüfsatz aus #202 reproduziert **89 bestanden, 29 Fehler, 2 fachlich offen** (120 Fälle) in vier Ursachengruppen: Datei/Geburtsdatum (4), unvollständige Klassenbuch-/Planantworten (19), Reihenfolge (5), fremde Defektzeile (1). Die neuen Gruppen bestätigen: bestätigte Geburtstage werden durch Datei/WebUntis-Widersprüche überschrieben; ID-Wechsel ohne Geburtstag oder mit geändertem Namen erzeugt Doppelpersonen; fremde lokale Nummern werden still umbenannt; Unicode-Normalformen/Umschriften erzeugen Doppelpersonen. Klassenbuchkürzungen unter 3 Zeilen oder unter 25 % verschwinden still (auch bei gleicher Gesamtzahl über Kurse und im Kurzfenster); gekürzte Pläne und leere Erstsynchronisationen werden ohne Warnung bzw. als Erfolg gebucht; verspätete Pakete setzen neuere Fehlzeitenstatus zurück (nur 2 von 6 Abschlussreihenfolgen korrekt, auch manuell, kurz/voll, gleicher Zeitstempel, Uhr rückwärts); Abruf-Grenzen und Tagesautomatik halten Datenintegrität und 10-Minuten-Pause, die schulweite Sperre bei defekter fremder Zeile bleibt Verfügbarkeitsfrage. **Urteil:** Import weiterhin nicht einsatzreif; keine Produktänderung, kein Merge.

Lauf Etappe 2 (Seed `20261217`, Node `v24.21.0`, `TZ=Europe/Berlin`): `bestanden=64 Fehler=40 fachlich offen=5 blockiert=0`, 7,5 s.

| Gruppe | bestanden | Fehler | fachlich offen | Kern |
|---|---:|---:|---:|---|
| C01 Ausgangslage | 7 | 0 | 0 | 120 Fälle reproduziert, 29 Fehler in 4 Ursachen |
| C02 ID-Wechsel | 16 | 13 | 1 | Doppelanlagen, stille Umbenennung, dauerhafte Sperre, Entscheidungsvorlage offen |
| C03 Datei/WebUntis | 10 | 4 | 0 | Geburtstag überschrieben, Umlaut-Doppelperson, GH-Diagnose geklärt |
| C04 Namen | 5 | 1 | 2 | 2/10 Schreibweisen verpasst, unnötige Sperre, offene Klasse-Frage |
| C05 Klassenbuch | 9 | 11 | 1 | 11 Verlustfälle, B5-99 Entscheidungsvorlage offen |
| C06 Plan/Erstsynchronisation | 12 | 5 | 0 | 3 Planverkürzungen, 2 leere Erstimporte, Gegenproben grün |
| C07 Reihenfolge | 2 | 6 | 0 | 4/6 Reihenfolgen falsch; Feld `fehlzeiten[1001,2026-09-07].status` |
| C08 Fehler/Wiederanlauf | 3 | 0 | 1 | Grenzen und Reparatur grün; fremde Defektzeile Verfügbarkeit offen |

## Befunde nach Ursache (Priorität, Soll/Ist, kleinster Auslöser, Gegenprobe, Fundstelle)

| Priorität | Kategorie | Soll | Ist / kleinster Auslöser | Betroffen | Fundstelle | Reproduktion |
|---|---|---|---|---|---|---|
| hoch | Datenverlust | Bestätigter Geburtstag bleibt oder Widerspruch stoppt | Datei mit gleichem ID/Name und anderem Datum überschreibt: 25/25 Varianten, auch Datei zuerst | C03-09, C03-10, C03-12, B8-V8 | `stammdaten.ts` `findeSchueler` (untisId-Kurzschluss), `stammdatenAnwenden/setzen`; `bausteine.ts` `stammdatenEinlesen` | `--gruppe C03 --fall C03-12` |
| hoch | falsche Zuordnung | ID-Wechsel stoppt oder ordnet sicher zu | Neue ID mit fehlendem/abweichendem Geburtstag legt Doppelperson an (`u1501`); Note/Notiz bleiben bei `u1001`, Identität gespalten | C02-02/03/05/06/12/13/18/19/21/22 | `schuelerids.ts` `wechselMerkmale`; `zusammenfuehren.ts` | `--gruppe C02 --fall C02-02` |
| hoch | falsche Zuordnung | Nummernkonflikt mit anderer lokaler Person stoppt | Fehlender Geburtstag + gleicher Nachname benennt `lokal-1501` still in `Alex Gleich` um (Geburt 2010 bleibt!) | C02-10 | `zusammenfuehren.ts` + `schuelerids.ts` `pruefeZuordnung` | `--gruppe C02 --fall C02-10` |
| hoch | Datenverlust | Verlust unter 25 %/unter 3 Zeilen warnt/stoppt | 1 von 16, 2 von 16, 3 von 16, 1 von 4 usw. verschwinden still; 2 von 8 im Kurzfenster; gleiche Gesamtzahl mit Zugang in Kurs B verdeckt Verlust in Kurs A (14/16 alte Zeilen bleiben) | C05-01/02/03/06/07/10/11/13/14/16/21 | `datencheck.ts` `verlust` (`weg >= 3 && weg/alt >= 0.25`), keine Kurs-/Zeilenbilanz | `--gruppe C05 --fall C05-16` |
| hoch | Datenverlust | Gekürzter Plan wird nicht still übernommen | 1/2/3 Zeilen entfernt ohne Warnung; geplante Stunden sinken 18→17/17/15 | C06-02/03/04 | `datencheck.ts` prüft nur Kursliste, nicht Plan/Termine | `--gruppe C06 --fall C06-02` |
| hoch | Datenverlust | Verspätetes Paket setzt neueren Stand nicht zurück | 4 von 6 Abschlussreihenfolgen setzen UE auf E/offen zurück; gleiches bei manuell, kurz/voll, gleichem Zeitstempel, Uhr rückwärts (`abgerufen` 12:00→11:00Z); Feld `fehlzeiten[1001,2026-09-07].status` | C07-01/02/03/04/05/06, B8-V5 | `zusammenfuehren.ts` `uebernehmen` ohne Paketstand/Zeitstempel | `--gruppe C07 --fall C07-02` |
| hoch | unnötige Sperre | Echte zweite Person nicht dauerhaft ohne Auflösung sperren | 3/3 Importe stoppen mit „Möglicherweise geänderte Schüler-ID“; keine Auflösungsfunktion | C02-29 | `schuelerids.ts` `wechselMerkmale` | `--gruppe C02 --fall C02-29` |
| mittel | Doppelanlage | Schreibweisen derselben Identität treffen eine Person | NFC/NFD und Umlaut ohne Diakritikum: 2/10 Paare verpasst, je Doppelperson | C04-01 | `stammdaten.ts` `nameNorm` (Umlaut vor NFD), `uebernehmen` Dateizuordnung | `--gruppe C04 --fall C04-01` |
| mittel | Darstellung/Testfehler | GH-Diagnose 17/17 | Test setzt einheitlich 01.02.2007; 16 bekannte Geburten weichen ab -> 1 Treffer (geburtPasst), nicht der untisId-Kurzschluss | C03-13 | `app/tests/fantasie.test.ts` | `--gruppe C03 --fall C03-13` |
| offen | Fachfrage | Echte Löschung vs. Kürzung unterscheidbar | Antwortbytes identisch; fehlende Info: Zeilenanzahl, Version, Prüfsumme, Vollständigkeitskennzeichen | B5-99, C05-99 | `datencheck.ts` | `--gruppe C05 --fall C05-99` |
| offen | Verfügbarkeit | Fremde Defektzeile sperrt nicht unnötig | Beide Wege stoppen mit Schüler-ID-Meldung, Bestand unverändert; Filterung nicht empfohlen, weil Zugehörigkeit aus `getStudents` nicht sicher ableitbar | B7-01, B8-V7, C08-04 | `abruf.ts` `getStudents` + `schuelerids.ts` `pruefeSchuelerId` | `--gruppe C08 --fall C08-04` |
| mittel | unvollständiger Erstimport | Leerer Erstimport bucht keinen Erfolg | Leerer Plan leerer Bericht oder gültiger Plan ohne Schüler: `vollAbgerufen` gesetzt | C06-08, C06-09, B5-25, B5-26 | `zusammenfuehren.ts` `vollAbgerufen` | `--gruppe C06 --fall C06-08` |

## Entscheidungsvorlagen (Etappe 2)

- **B5-99 (C05-99):** Zwei äußerlich identische Antworten (echte Löschung einer Zeile vs. gekürzte Lieferung) erzeugen dieselben Bytes. Ohne Vollständigkeitsmerkmal bleibt nur: **Beibehalten** (schützt vor Verlust, verhindert berechtigte Löschung), **Rückfrage** (zeigt Anzahl/Zeitraum, klärt Ursache nicht), **erneuter Abruf** (behebt Netzfehler, nicht wiederholte Kürzung). Entscheidung offen.
- **Mehrdeutige Personenzuordnung (C02-30):** Alt-ID fehlt, neue ID mit gleichem Namen+Geburtstag ist entweder dieselbe Person (ID-Wechsel) oder eine echte zweite Person. Antworten identisch; App stoppt beide. Fehlende Information: LUSD/stabile ID, weitere Merkmale, bestätigter Schulwechsel, manuelle Zuordnung. **Beibehalten** sperrt beide; **Rückfrage** braucht Auflösungsfunktion; **erneuter Abruf** entscheidet nichts. Offen.

## Patch- und Gesamturteil

- **Patch/Produktbasis:** Keine Regression in C01–C08 gegenüber den bekannten Befunden; die in QA2B als offen beschriebenen Risiken (B4, B5, B6) sind in C03, C05, C07 reproduziert und zusätzlich in Varianten belegt.
- **Gesamtimport:** Nicht einsatzreif. Datenverlust, falsche Zuordnung, Doppelanlagen und unnötige Sperren bleiben reproduzierbar.

## Verbleibende Grenzen

C09–C12 (Längsschnitt, Varianten, Aussagekraft, Übergabe) folgen in Etappe 3. Alles synthetisch, lokale Sitzungssimulation, keine echten WebUntis-Antworten oder Geräte. Kein Merge, keine Produktänderung.
