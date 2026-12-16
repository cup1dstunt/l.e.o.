# QA 2C · DeepSeek in Hermes · WebUntis und Dateiimport

Ziel ist eine belastbare Grundlage für die nächsten Korrekturen. Finde heraus, wann L.E.O. Personen verwechselt, gültige Daten verliert oder berechtigte Änderungen verhindert. Liefere ausführbare Tests, kleine Gegenbeispiele und konkrete Änderungsvorschläge. Bearbeite alle drei Etappen selbstständig. Warte zwischen den Etappen nicht auf eine Rückmeldung.

## Auftrag und Arbeitsbereich

- Repository `cup1dstunt/l.e.o.`. Lies die Projektregeln und [QA 2B](QA2B.md). Erstelle ab aktuellem `origin/main` den eigenen Branch `qa2c/deepseek` und einen Entwurfs-PR gegen main. Bei Wiederaufnahme denselben Branch und PR fortführen. Nur unter `docs/qa/qa2c-tests/` schreiben. Keine Produktänderungen, kein Merge, keine Änderungen an #200, #201 oder #202.
- Ausschließlich erfundene Daten, lokale Sitzungssimulation und simulierte Zeit. Kein echter Schulzugang, keine echten Exporte oder externen Dienste für die Tests. Node 24, TZ Europe/Berlin, keine neuen Abhängigkeiten. GitHub nur für Quellstände und eigene Lieferung verwenden.
- Produktbasis ist `c101231` aus [#201](https://github.com/cup1dstunt/l.e.o./pull/201). Vergleiche mit aktuellem main und dem aktuellen Produktstand von #201 in getrennten Arbeitskopien. Identische App-Stände nur einmal rechnen. Halte die vollständigen SHAs zu Beginn fest. Keine fremde Arbeitskopie umschalten.
- Den korrigierten Prüfsatz aus [#202](https://github.com/cup1dstunt/l.e.o./pull/202) bei `49b526e` separat laden. Falls die Kurz-SHAs fehlen, zuerst die entsprechenden PR-Refs abrufen. Für den Lauf das Verzeichnis `docs/qa/qa2b-tests/` nur in temporären Kopien bereitstellen. Keine Kopie des alten Prüfsatzes einchecken. Neue Tests müssen auch ohne gemergten #202 reproduzierbar sein. Bei Wiederverwendung einen dokumentierten lokalen Quellpfad unterstützen.
- Vor der Codeanalyse fachliche Sollwerte und offene Annahmen festhalten. Nutze eine unabhängige Referenztabelle mit stabilen synthetischen Personenkennungen. Ergebnisse der App sind keine Sollwerte.

## Etappe 1 · Personen und Bewertungen

**C01 – Ausgangslage.** Alle 120 Fälle von #202 auf den Vergleichsständen ausführen. Für `c101231` werden 89 bestanden, 29 Fehler, zwei fachlich offen erwartet. Pro Fall vergleichen. Bei Abweichung zuerst Ursache und minimale Reproduktion festhalten. Die 29 fehlgeschlagenen Prüfungen nach gemeinsamer Ursache gruppieren. Bereits bekannte Fälle referenzieren.

**C02 – ID-Wechsel.** B3-07 und B8-V4 vertiefen. Alte ID fehlt, beide IDs gleichzeitig vorhanden, neue ID lokal belegt, zwei mögliche Treffer, Rückkehr zur alten ID, Schulwechsel, Kurzabgleich und Wiedereintritt testen. Jeweils mit vollständigem, fehlendem und widersprüchlichem Geburtstag. Beim Stopp muss der gesamte Bestand unverändert sein. Ein erfolgreicher Lauf darf keine Note oder Notiz einer anderen Person zuordnen. Ermittle auch, ob eine echte zweite Person mit gleichen Merkmalen dauerhaft ausgesperrt wird.

**C03 – Datei und WebUntis in beiden Reihenfolgen.** B4-06/07/08 und B8-V8 über die öffentlichen Importwege nachstellen. Vergleiche Vorschau, Bestätigung, Abbruch, erneuten Import und tatsächliche Änderungen feldweise. Nutze CSV mit Semikolon, Tab und Komma, BOM, Anführungszeichen, leeren Feldern und unterschiedlichen Datumsformaten. Prüfe insbesondere, ob ein bestätigter Geburtstag ohne sichtbare Entscheidung überschrieben wird. Untersuche den bestehenden Diagnosebefund „Stammdaten GH alle Treffer: 1/17“ separat und kläre, ob er dieselbe Ursache hat.

**C04 – Falschzuordnungen und verpasste Treffer.** Teste Umlaute und Umschriften, Unicode-Normalformen, Bindestriche, Mehrfachnamen, Leerzeichen, legitime Umbenennung, Zwillinge und namensgleiche Personen verschiedener Klassen. Erzeuge jeweils ein Paar mit gleicher und mit verschiedener tatsächlicher Identität. Dokumentiere falsche Zusammenführungen, Doppelanlagen, korrekte Treffer und unnötige Stopps getrennt. Namensähnlichkeit allein rechtfertigt keine Zuordnung.

**Zwischenlieferung** – Nach C04 den Entwurfs-PR veröffentlichen und die drei gefährlichsten Befunde mit ausführbaren Einzelbefehlen oben in der Beschreibung aufführen. Danach weiterarbeiten.

## Etappe 2 · Vollständigkeit und zeitliche Reihenfolge

**C05 – Klassenbuch und Fehlzeiten.** B5 und B8-V2 auf einzelne Kurse und Zeitfenster herunterbrechen. Entferne 1, 2 und 3 Einträge sowie knapp unter, genau und knapp über 25 Prozent. Variiere Anfang, Mitte und Ende. Prüfe identische Gesamtzahl bei Verlust in einem Kurs und Zugang in einem anderen. Vergleiche echte Entschuldigung, Korrektur, Löschung und unvollständige Lieferung. Kontrolliere Minuten, Verspätungen, Status und manuelle Einträge pro Person.

**C06 – Stundenplan und Erstsynchronisation.** B8-V3 mit leeren, gekürzten, fehlenden und abgebrochenen Antworten wiederholen. Ferien, Blockwochen, Ausfall, Vertretung, Raumwechsel, Doppelsteckung und Unterricht außerhalb des Abruffensters als Gegenproben. Vergleiche geplante und gehaltene Stunden, berechnete Fehlquoten und den letzten erfolgreichen Abruf. Ein technischer Fehlschlag darf keinen gültigen Stand als erfolgreich ersetzen.

**C07 – Reihenfolge.** B6 und B8-V5 mit kontrolliert auflösbaren Promises testen. Zwei und drei parallele Abrufe, alle sechs Abschlussreihenfolgen bei drei Abrufen, manuell und automatisch, kurz und voll, gleiche Zeitstempel, Uhrabweichung und lokaler Eingriff zwischen Abruf und Übernahme. Unterscheide fachlichen Datenstand, Abrufstart und Abschlusszeit. Zeige für jeden Rückschritt exakt das betroffene Feld. Prüfe auch zulässige neuere Korrekturen in beide Richtungen.

**C08 – Fehler und Wiederanlauf.** An jeder simulierten Abrufgrenze einmal abbrechen. Ersten Import und bestehenden Bestand getrennt prüfen. Automatik mit simulierter Uhr über einen Schultag verfolgen. Prüfe Abfragezahlen, Wiederholungen, manuelle Wiederaufnahme und erfolgreiche Reparatur. B7-01 und B8-V7 gemeinsam bewerten. Defekte Zeilen außerhalb eigener Klassen als Verfügbarkeitsfrage kennzeichnen. Keine Filterung empfehlen, wenn die Zugehörigkeit nicht sicher bestimmbar ist.

**Entscheidungsvorlage** – Für B5-99 zwei von außen identische Antworten konstruieren, einmal mit berechtigter Löschung, einmal mit Datenverlust. Zeige, welche Information zur sicheren Unterscheidung fehlt. Vergleiche Beibehalten, Rückfrage und erneuten Abruf anhand derselben Beispiele. Gleiches Vorgehen für eine mehrdeutige Personenzuordnung. Unentscheidbare Fälle ausdrücklich offenlassen.

## Etappe 3 · Belastung und Übergabe

**C09 – Längsschnitt.** 500 synthetische Personen, 30 Klassen, zwei Schuljahre, vier Halbjahre, Klassenwechsel, Austritt, Rückkehr, Volljährigkeit und beide Berliner Zeitumstellungen. Auf der Produktbasis mindestens 150 unabhängige Verläufe mit je Erstimport, Änderung und Wiederholung. Zähle ausgelöste, abgeschlossene und abgebrochene Vollimporte separat. Vergleiche nach jedem Schritt mit der Referenz. Zeit und Speicher je Gruppe protokollieren.

**C10 – Varianten.** Zusätzlich mindestens 3.000 unterschiedliche Parameterkombinationen aus C02–C08 auf der Produktbasis, verteilt auf mindestens drei feste Seeds. Mindestens 100 Paare aus Fehlerfall und gültiger Gegenprobe pro Gruppe. Seed, Reihenfolge und Eingabedifferenz je Paar aufzeichnen. Identische Wiederholungen und die alten B8-Varianten zählen nicht als neue Fälle. Vergleiche jeden minimierten Befund auch auf den übrigen unterschiedlichen Produktständen.

**C11 – Aussagekraft.** Kontrolliere den Prüfsatz mit absichtlich verfälschten synthetischen Ergebnissen in der Testumgebung. Vertausche etwa Noten, entferne eine Notiz, verschiebe eine Fehlzeit, verfälsche einen Zeitstempel und ersetze einen erwarteten Stopp durch einen unerwarteten Fehler. Zeige, dass jede Verfälschung erkannt wird. Ein beliebiger Abbruch darf nie als Erfolg gelten. Prüfe vor und nach Stopps den vollständigen Zustand einschließlich Einstellungen, Beispielklassen und Sitzplan.

**C12 – Übergabe an Codex.** Liefere für die fünf wichtigsten unterschiedlichen Ursachen je einen minimalen ausführbaren Regressionstest, den passenden Ort in den App-Tests, Fundstelle und Änderungsvorschlag mit Nebenwirkungen. Falls weniger Ursachen belegt sind, keine erfinden. Entwirf kurze deutsche Meldungen und einen sicheren nächsten Bedienungsschritt für ID-Konflikt, unvollständigen Abruf und veraltetes Paket. Keine Namen, Kennungen oder Geburtstage in Diagnosemeldungen.

## Lieferformat und Abnahme

1. `README.md` mit einem vollständigen Startbefehl und je einem Beispiel für Gruppe, Fall-ID und Seed. `einstieg.mts` unterstützt `--gruppe alle`, `--fall`, `--seed` und ein temporäres Ausgabeverzeichnis. Unbekannte oder leere Auswahl als Aufruffehler melden. Exit 0 bei bestandenen Prüfungen, 1 bei fachlichen Fehlern, 2 bei unvollständigem Lauf oder Infrastrukturfehler. Nach Einzelfehlern andere Gruppen weiter ausführen.
2. `BERICHT.md` mit höchstens einer Bildschirmseite Zusammenfassung am Anfang. Danach je Ursache Priorität, betroffene Stände, Soll, Ist, kleinster Auslöser, Gegenprobe, Fundstelle und Reproduktionsbefehl. Unterscheide Datenverlust, falsche Zuordnung, unnötige Sperre, Darstellungsproblem, Testfehler und offene Fachfrage. Patch und Gesamtimport getrennt beurteilen.
3. `ergebnisse/uebersicht.json` mit SHAs, Umgebung, Seeds, Zählern und Laufzeiten. Nur kompakte Abweichungen und minimale Beispiele einchecken. Vollständige JSONL-Protokolle lokal erzeugen. Im PR die Ergebnisse des letzten Laufs und verbleibende Grenzen nennen.
4. App-Prüfungen gemäß Projektregeln dokumentieren. Zum Abschluss aktuellen Stand der Vergleichsbranches prüfen. Bei neuem Produktcode die betroffenen Gruppen nachziehen und den geprüften SHA nennen. Keine fremden Änderungen übernehmen. Bei Zeitgrenze den letzten vollständigen Stand, Restumfang und Fortsetzungsbefehl im eigenen PR festhalten.
