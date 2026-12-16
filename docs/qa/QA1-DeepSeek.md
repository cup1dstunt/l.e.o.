# DeepSeek · QA 1 · WebUntis und Berechnungen

Arbeite im GitHub-Repository `cup1dstunt/l.e.o.` ab main. Referenz ist `2736ced1bf396ccd2ee3d0a0e74698cb76ede471`. Dokumentiere Abweichungen und prüfe relevante Befunde auch auf dem neueren Stand.

QA 1 ist eine Bestandsaufnahme. Lege einen eigenen Branch und einen separaten Entwurfs-PR an. Ändere ausschließlich die genannten Berichtspfade. Keine Produktänderungen, neuen Abhängigkeiten, Lockfile- oder CI-Änderungen. Kein Merge. Keine echten Schuldaten, Konten oder Anfragen an das Schulsystem. Verwende erfundene Daten und temporäre Browserprofile.

L.E.O. wird an einer Berliner Berufsschule mit FOS genutzt. Die Klasse hat gemeinsamen Unterricht, keine Parallelklassen, keine Wahlpflicht- oder Religionsgruppen. Es gibt keinen gesicherten Zugang zur offiziellen WebUntis-API. Maßgeblich sind die vorhandenen L.E.O.-Datenwege. Neue Live-Funktionen und ein Korrekturassistent sind außer Umfang.

**Branch** `qa1/deepseek-daten`  
**Abgabe** `docs/qa/DeepSeek-Befunde.md` und isoliert ausführbare Proben unter `docs/qa/deepseek/`. Verwende DS-01 ff.

## Vorgehen

Prüfe in `app/` die Skripte und führe nach `npm ci` die Tests und `npm run check` aus. Für kurze Läufe eignet sich `node --experimental-strip-types tests/untisverlauf.test.ts`. Untersuche insbesondere `src/lib/untisimport/`, `untis.ts`, `klassenleitung.ts`, `klassenzeiten.ts`, `zugehoerigkeit.ts`, `rechnen.ts`, `hilfen.ts` (fehlzeitenVon und stundenbasis), `klausur.ts` und `nachschreiben.ts`.

Codex prüft die Klassenleitungsoberfläche, Bericht, Geräteabgleich und Sicherungen. Du prüfst die darunterliegenden Import- und Berechnungswege. Keine UI-Arbeit.

## Halbjahr reproduzierbar simulieren

Nutze `tests/fixtures/untisverlauf.ts` als Ausgangspunkt. Erzeuge deterministisch mindestens 20 Kalenderwochen mit Ferien, einem Jahreswechsel, 25 erfundenen Personen, mindestens zwei Fächern, Blockunterricht, Einzel- und Doppelstunden. Halte die Uhr fest. Berechne Sollwerte unabhängig vom Produktivcode. Liefere eine feste Fixture oder einen Seed und einen ausführbaren Befehl.

1. Beginne mit einem Vollimport. Vergleiche den identischen zweiten Import, anschließende Kurzabgleiche und einen abschließenden Vollimport gegen eine frische Übernahme desselben Endstands. Prüfe Dubletten, verschwundene Informationen und erhaltene lokale Bearbeitungen.
2. Prüfe gleichnamige Personen, fehlende, doppelte und geänderte IDs, Geburtsdaten in unterschiedlichen Formaten, fehlende Leserechte, Namensänderung und Klassenwechsel. Kein bestätigtes Geburtsdatum darf durch ein fehlendes Feld gelöscht oder einer anderen Person zugeordnet werden. Keine Zugehörigkeit aus dem ersten Auftreten ableiten.
3. Simuliere nachträgliche Entschuldigung innerhalb und außerhalb des kurzen Abruffensters, Ausfall, Vertretung, Raumwechsel, verschobenen Block, verspätete Rückmeldung, Stundenplan ohne Klassenbuch und Klassenbuch ohne Plan. Ermittle genau, ab wann ein Vollabgleich erforderlich ist.
4. Spiele leere, abgeschnittene, fehlerhafte und verspätete Antworten über lokale Mocks durch. Prüfe Abbruch und Wiederanlauf. Dokumentiere, ob ein unvollständiges Paket den letzten verlässlichen Stand ersetzt.
5. Prüfe Einzelquoten, Personenstunden, Fächer, Verspätungen und Fristen. Unterscheide Null, leer und unklar. Prüfe Eintritt, Abgang und Wiedereintritt, Berliner Stichtag, Sommerzeit sowie Rundung knapp unter und über 10, 20 und 30 Prozent. Kläre, ob doppelte Fehlzeiten zum selben Zeitfenster und Stunden nach dem Abruf am selben Tag regulär die Tabelle erreichen.
6. Prüfe Notenberechnung über die vorhandenen Profile, Gewichte, leere Leistungen, tatsächliche Nullwerte, nachträglich geänderte Ergebnisse, Nachschreiben und Teilnahme trotz Fehlzeit am Klausurtag. Belege je Profil mindestens ein vollständig handgerechnetes Beispiel.

Liefere eine Abgleichmatrix mit Datenstand, Quelle, erwartetem und tatsächlichem Bestand, Status und Differenz je Schritt. Ergänze eine kurze Liste der Punkte, die nur ein späterer lokaler Vergleich mit WebUntis klären kann. Für echte Schuldaten keine Uploads anfordern.

## Ergebnis und Abnahme

Gib je Befund Kennung, Priorität, betroffene Ansicht oder Funktion, Commit und Dateistelle, Ausgangsdaten, Schritte, Soll, Ist, Auswirkung, kleinste sinnvolle Korrektur und einen konkreten Regressionstest an. Trenne reproduzierte Fehler, begründete Risiken und offene Produktentscheidungen. Markiere je Prüfpunkt bestanden, fehlgeschlagen oder ungeprüft mit Grund. Dokumentiere Betriebssystem, Node- und Browser-Versionen, Befehle und Ergebnisse inklusive Wiederholungen.

- P0 bedeutet vor Freigabe prüfen und beheben, insbesondere Datenverlust oder Offenlegung.
- P1 umfasst irreführende Berechnungen oder blockierte Kernabläufe.
- P2 umfasst Bedienungsprobleme mit funktionierendem Ausweg.
- P3 umfasst Feinschliff.

Schließe mit den wichtigsten Befunden, verbleibenden Unsicherheiten und dem PR-Link. Keine Änderungen anderer Agenten überschreiben.
