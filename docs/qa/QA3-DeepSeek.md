# QA 3 · Technische Gesamtprüfung für DeepSeek in Hermes

Prüfe in `cup1dstunt/l.e.o.`, ob die Daten einer Lehrkraft nach Speichern, Wiederherstellen und Gerätewechsel vollständig, korrekt zugeordnet und vor unbeabsichtigter Anzeige geschützt bleiben. Prüfe die Ergebnisse der Berechnungen unabhängig. Ziel ist eine belastbare Entscheidung, welche technischen Probleme die Konsolidierung noch blockieren.

## Arbeitsbereich

Lies diesen Auftrag auf `codex/qa3-qa4-auftraege`. Erstelle in eigener Arbeitskopie `qa3/deepseek` ab frischem `origin/main` und einen Entwurfs-PR gegen main. Referenz beim Schreiben war `216ea51` nach #209. Halte den tatsächlich geprüften Commit fest. Nur unter `docs/qa/qa3-tests/` schreiben. Claude bearbeitet QA 4 separat. Keine Produktänderungen, neuen Abhängigkeiten, Änderungen an bisherigen Tests, Merges oder Deployments. Das Feedback-Tool und eine erneute WebUntis-Prüfschleife sind ausgeklammert.

Lies [QA 1](QA1-Prioritaeten.md), [Rechenlogik](../RECHENLOGIK.md) und [Löschkonzept](../LOESCHKONZEPT.md). Prüfe alte Befunde auf dem aktuellen Stand. Nutze ausschließlich erfundene Daten, lokale Dienste mit temporärem Datenverzeichnis und isolierte Browserprofile. Keine bestehenden Nutzerprofile, Konten oder Sicherungen verwenden.

## Vorgehen

Vor dem ersten Lauf eine eigene Solltabelle anlegen. Zwei Klassen mit gleichnamigen Personen, unterschiedlichen IDs, einem archivierten Kurs und zwei Halbjahresgrenzen vorbereiten. Markiere je Person Note, Notiz, Fehlzeit, Sitzplatz, Schulmail und Nachteilsausgleich mit unterscheidbaren Testwerten. Vergleiche nach jedem Schritt Zuordnungen und Inhalte einschließlich gelöschter Datensätze. Prüfe neben den sichtbaren Werten den nach Neuladen gespeicherten Zustand. Berechne Sollwerte ohne Funktionen aus der App.

### T1 · Speichern und Wiederherstellen

- Lokale Bearbeitung, schnelle Folgeänderungen, Offlinebetrieb, Sperren, erneutes Öffnen und Speicherfehler prüfen. Neuladen unmittelbar nach Eingabe und nach bestätigter Speicherung getrennt bewerten. Eine Erfolgsmeldung muss nachweisbar stimmen.
- Sicherung erstellen und über die Oberfläche in einem frischen Profil wiederherstellen. Beziehungen, Anhänge, Einstellungen und archivierte Daten anhand des dokumentierten Sicherungsumfangs prüfen. Danach erneut speichern und wiederherstellen.
- Falsches Passwort, beschädigte oder abgeschnittene Kopie, Abbruch, Speicherplatzmangel und eine unterstützte ältere Version testen. Bei Ablehnung muss der vorhandene Bestand erhalten bleiben. Erkläre Abweichungen zwischen Dateimodus und Browserspeicher, soweit unterstützt.

### T2 · Zwei Geräte und Konflikte (QA-02)

Nutze zwei getrennte Browserkontexte am selben lokalen Testkonto. Beide vom gleichen Stand starten. A und B ändern verschiedene Personen, verschiedene Felder derselben Person und dasselbe Feld. Danach Bearbeiten gegen Löschen, Offlineänderung gegen neueren Stand und Verbindungsabbruch nach Empfang prüfen. Jeweils A zuerst, B zuerst und verzögerte Antworten testen. Zwei weitere Synchronisationsrunden und Neustart beider Seiten durchführen.

Erwartung sind Erhalt unabhängiger Änderungen, nachvollziehbare Konfliktbehandlung und kein stilles Wiederauftauchen gelöschter Daten. Prüfe den Wechsel zu einem zweiten Konto mit noch ausstehenden Antworten. Unterscheide reale Abläufe von künstlich vertauschten Paketen. Protokolliere vor allem, ob der Nutzer einen Verlust bemerken und beheben könnte.

### T3 · Sichtschutz (QA-01)

Im gebauten Programm mit offenen Details, Dialogen, Klassenbuchtexten, Suchtreffern, Hinweisen und Fehleranzeigen prüfen. Sichtschutz vor und nach Navigation, Neuladen, Sperre und Wechsel zur Tafel einschalten. Verwende eindeutige synthetische Suchbegriffe für Namen, Notizen und sensible Merkmale. Vergleiche tatsächliches Bild, zugängliche Beschriftungen und sichtbare Tooltips. Unterscheide Sichtschutz am Bildschirm von Kontosperre und absichtlich personenbezogenen Exporten. Zeige für jeden beanstandeten Fund die konkrete Ansicht und eine Gegenprobe ohne Sichtschutz.

### T4 · Berechnungen und Konsistenz (QA-03 bis QA-05, CL-07, DS-09/19)

- Gewichtung, Rundung, fehlende Bewertung gegenüber null Punkten, ausgeschlossene Leistungen, Nachschreiben und Halbjahreswechsel an handgerechneten Beispielen prüfen. Zwischenwerte und Endergebnisse dokumentieren.
- Fehlzeiten mit identischer Zeitbasis durch Klassenliste, Profil, Vergleich, Bericht und Export verfolgen. Prüfe Ausfall, Teilstunden, Verspätung, entschuldigt/unentschuldigt, doppelte und widersprüchliche Einträge sowie fehlenden Nenner. Wiederhole die QA-1-Probe mit 30 Personen und 600 Unterrichtsblöcken.
- Bei unklarer OSZ-Regel beide plausiblen Rechnungen und deren Auswirkung zeigen. Fachliche Fragen getrennt von nachweisbaren Rechenfehlern führen.

## Abnahme und Übergabe

In `app/` unter Node 24 mit TZ Europe/Berlin die vorhandenen Läufe `npm test`, `npm run check`, `npm run build` und `npm run zweigeraete` einzeln protokollieren. Ergänze ausführbare Gegenproben im eigenen Ordner. Prüfe die Bedienwege mindestens in Chromium. Für variierte Eingaben zwei reproduzierbare Datensätze mit nachweislich unterschiedlichen Inhalten nutzen.

Liefere README mit Startbefehl, Solltabelle, Tests und kurzen Bericht. Für jede Gruppe bestanden, fehlgeschlagen, fachlich offen und blockiert getrennt zählen. Bei Fehlern oder blockierten Pflichtfällen mit ungleich null beenden und die übrigen Gruppen trotzdem abschließen. Für jeden Befund kleinste Reproduktion, Soll/Ist, Vorher/Nachher, betroffene Datei und mögliche Abhilfe angeben. Datenverlust, falsche Zuordnung, falsche Note und offengelegte Daten zuerst. Historische Befunde mit Nachweis schließen oder offen lassen. Keine vollständigen Sicherungen oder Rohprotokolle committen. Mit PR-Link, App-SHA, Test-SHA und den wichtigsten verbleibenden Entscheidungen abschließen.
