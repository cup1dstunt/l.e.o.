# QA 4 · Bedienung und vollständige Arbeitsabläufe für Claude

Prüfe L.E.O. aus Sicht einer Lehrkraft, die unter Zeitdruck Unterricht vorbereitet, eine Stunde hält und anschließend bewertet. Dokumentiere, welche Aufgaben ohne Vorwissen gelingen, wo die Bedienung stockt und wo ein falscher Eindruck über die Wirkung einer Aktion entsteht.

## Arbeitsbereich

Lies diesen Auftrag auf `codex/qa3-qa4-auftraege` im Repository `cup1dstunt/l.e.o.`. Erstelle eine eigene Arbeitskopie und `qa4/claude` ab frischem `origin/main`. Referenz beim Schreiben war `216ea51` nach #209. Nur unter `docs/qa/qa4-tests/` schreiben. Entwurfs-PR gegen main. Keine Produktänderungen, neuen Abhängigkeiten, Merges oder Deployments. Vollständig lokale Tests mit Fantasiedaten und getrennten Browserprofilen. Keinen echten Unterrichtsraum oder externen Dienst verwenden.

DeepSeek prüft in QA 3 Datensicherheit, Synchronisation und Rechenlogik. Konzentriere dich auf die beobachtbare Bedienung. Feedback-Tool und erneute WebUntis-Detailprüfung auslassen. Lies [bisherige Befunde](Claude-Befunde.md), [Prioritäten](QA1-Prioritaeten.md), [Design](../DESIGN.md) und [Module](../MODULE.md). Gleiche die Dokumentation mit `app/src/lib/module.ts` und den tatsächlich erreichbaren Seiten ab.

## Prüfumfang

Erstelle vorab eine Abdeckungstabelle für alle erreichbaren Module und interaktiven Formate. Je Modul mindestens eine typische Aufgabe bis zum sichtbaren Ergebnis und zum erneuten Öffnen prüfen. Bei rein lesenden Ansichten Auswahl, Anzeige und Rückweg prüfen. Einen erfolgreichen Klick auf eine Kachel allein nicht als vollständigen Ablauf zählen. Bei fehlenden Voraussetzungen die Lücke benennen.

### U1 · Einrichten und planen

Frisches Profil und gefülltes Profil vergleichen. Module ein- und ausblenden, über Schnellwahl und Suche finden, Klasse und Kurs einrichten. Von der Wochenansicht an einem anderen als dem heutigen Tag zur Planung, in eine Stunde, zum Kurs und zurück navigieren. Stunde verschieben, abbrechen und neu öffnen. Prüfe Erhalt von Tag, Kurs, Filtern und Scrollposition, Browser-Zurück und verständliche Rückwege. CL-01 bis CL-04 sowie CL-09/12/19 erneut bewerten.

### U2 · Unterricht durchführen

Anwesenheit ändern und rückgängig machen, Sitzplan verwenden, Material öffnen, Unterricht beginnen und abschließen. Tafelansicht aus der laufenden Stunde aufrufen und ohne Verlust des Arbeitsstands verlassen. Prüfe, welche Aktion als Nächstes naheliegt und ob Bedienelemente wichtige Inhalte verdecken.

Galerie mit einer synthetischen Datei einer Gruppe, Kanban aus zwei Gruppenperspektiven, Leserennen, Quiz, Umfrage und Lückentext vollständig durchspielen. Verwende getrennte Kontexte für Lehrkraft und zwei Gruppen. Abgabe, Sichtbarkeit für andere Gruppen, Freigabe, Ergebnis und Wiederöffnung nachweisen. Sammlung exportieren und in einem frischen Profil wieder importieren.

### U3 · Bewerten und auswerten

Klausur planen, verschieben, bewerten und auswerten. Nachschreiben und mündliche Bewertung jeweils mit Abbruch, Speichern und erneutem Öffnen testen. Prüfe die Wege zu Notenbuch, Klassenleitung, Bericht und Halbjahresabschluss. Auf klar unterscheidbare leere, fehlende und bereits gespeicherte Werte achten. Prüfe auch leere Listen, fehlende Verbindung und verständliche Fehlermeldungen.

### U4 · Wünsche des Nutzers als Bestandsaufnahme

Für jeden Punkt die aktuelle Funktion und ihren Zugang belegen. Als vorhanden, teilweise vorhanden, fehlend oder fachlich ungeklärt einordnen. Wünsche und nachgewiesene Fehler getrennt ausweisen.

- Klausurauswertung „Zum Einreichen beilegen“ mit und ohne Genehmigungspflicht. Wo erscheint das Formular und nach welcher dokumentierten Regel? Unklare Vorgaben kennzeichnen.
- Verständlichkeit der Galerie und der übrigen Formate, Hilfen per Klick, Touch, Fokus und Maus, Beispiele aus mehreren Fächern, Anfangszustand von „+ weiteres Format hinzufügen“.
- Mehrere Fragen pro Umfrage und tatsächliche Grenze des Lückentexts mit 8, 9 und mehr Lücken. Ursache nur bei belastbarem Codebeleg angeben.
- MEDIAN-Methoden nur anhand einer verfügbaren Referenzliste zuordnen. Bei fehlender Quelle keine Vollständigkeit behaupten.

### U5 · Geräte und Barrierefreiheit

Alle Hauptabläufe bei 1920 × 1080 prüfen. Kritische Wege zusätzlich bei 768 und 1024 CSS-Pixel Breite, 1366 × 768 und auf schmalem Mobilbildschirm. Alle Tafelansichten in 16:9 bei 1920 × 1080 und 3840 × 2160 mit 100 Prozent sowie 1920 × 1080 CSS-Pixeln bei Pixeldichte 2 vergleichen. Dokumentiere tatsächlichen Viewport, Zoom und Pixeldichte. Prüfe Lesbarkeit aus der Distanz, abgeschnittene Texte, Überlagerungen, horizontales Scrollen und Erreichbarkeit aller Hauptaktionen.

Prüfe Tastatur allein, Fokus nach Dialogschluss, Escape, Touch ohne Hover, Kontrast, lange Namen und vergrößerten Text. Chromium und wenn verfügbar Firefox sowie WebKit verwenden. Emulation, echte Windows-Skalierung und tatsächliche iPad-Safari-Läufe getrennt ausweisen. Fehlende Hardware als Prüflücke nennen.

## Abnahme und Übergabe

In `app/` die gebaute Anwendung prüfen. Vorhandene Befehle wie `npm run build`, `npm run rundgang`, `npm run galeriebilder`, `npm run sammlung` und `npm run probehandy` nutzen. Weitere passende Skripte in package.json prüfen. Für neue Abläufe wiederholbare Playwright-Tests mit dokumentiertem Startbefehl im eigenen Ordner ablegen. Auf sichtbare Ergebnisse und bestätigte Speicherung warten.

Liefere Abdeckungstabelle, Kurzbericht und gezielte, anonymisierte Screenshots. Pro Befund Ansicht, Ausgangslage, Klickfolge, Erwartung, Beobachtung, Gerätegröße, Auswirkung und kleinste sinnvolle Korrektur nennen. CL-Befunde mit aktuellem Status verknüpfen. Die fünf wichtigsten Änderungen nach Nutzen im Unterricht ordnen. Keine pauschale Neugestaltung. Nicht ausgeführte Fälle, Produktfehler und defekte Testannahmen getrennt zählen. Mit PR-Link, App-SHA, Test-SHA und offenen Entscheidungen abschließen.
