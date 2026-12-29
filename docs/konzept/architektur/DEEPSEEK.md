# Auftrag für DeepSeek über Hermes · Architekturprüfung

L.E.O. und Leo Live bleiben in einem Repository. Untersuche unabhängig, wie wir die ausgelieferten Programme schrittweise trennen und gemeinsame Unterrichtsfunktionen einmal pflegen können. Ergebnis ist eine Entscheidungsvorlage mit reproduzierbaren Belegen.

## Arbeitsrahmen

Lies AGENTS.md und die Entscheidungen E263, E317, E318 sowie E319, falls bereits gemergt. Starte einen eigenen Branch ab aktuellem main und dokumentiere die vollständige Basis-SHA. Nur neue Dateien unter `docs/qa/architektur-live/` einchecken. Analyse mit synthetischen Testdaten in isolierten Arbeitskopien. Keine Produkt-, CI-, UI-, Lockfile- oder Installationsänderungen im PR. Kein Deploy und kein Merge.

## Untersuchung

1. Baue beide Ausgaben am selben Commit in getrennte Verzeichnisse. Protokolliere Versionen, Kommandos, Laufzeiten und Größen. Vergleiche erzeugte Routen, Seitenmodule, gemeinsam genutzte JavaScript-Dateien, statische Inhalte, Service-Worker-Cache und Docker-Inhalt. Trenne ausgeliefert, beim Start geladen, offline gespeichert und über die Oberfläche erreichbar. Keine Schlüsse allein aus Dateinamen oder Texttreffern.
2. Verfolge mindestens Klausurauswertung, Notenbuch und Schülerverwaltung bis zum Build-Ergebnis. Als Gegenprobe müssen Tafel, Gruppen, Umfragen, Sammlung, Klassenwahl über den Schul-Briefkasten und Aktivitätsimport in Live verbleiben. Belege direkte und indirekte Abhängigkeiten über konkrete Importketten. Unterscheide Typimporte, Laufzeitcode und verwendete Daten.
3. Ordne Einstieg, Navigation, Datenmodell, Speicherung, Abgleich, Briefkasten, Materialtransfer, Design und Unterrichtswerkzeuge den beiden Ausgaben oder gemeinsamen Bausteinen zu. Benenne Zyklen und Risiken für bestehende lokale Daten, Backups, Offline-Updates und Nutzer des persönlichen L.E.O. Prüfe, welche Serverteile Live tatsächlich benötigt.
4. Vergleiche zwei Wege mit denselben Kriterien. A begrenzt Routen und Abhängigkeiten beim Build im aktuellen Projekt. B verwendet zwei App-Einstiege mit gemeinsam genutzten Modulen im selben Repository. Bewerte Lieferumfang, Wartung, Testbarkeit, CI-Pfadfilter, Windows-Verteilung über IServ, Migrationsrisiken und Rücknahme. Keine vorab festgelegte Ordnerstruktur.
5. Entwirf für die Klausurauswertung den kleinsten überprüfbaren ersten Trennungsschritt und eine Gegenprobe in der Hauptanwendung. Liste danach höchstens fünf weitere PRs mit Abhängigkeiten, betroffenen Dateien, Abnahmekriterien, Tests und Rückweg. Markiere Arbeiten, die parallel ohne Dateikonflikte möglich sind.

## Lieferung

Ein eigener Dokumentations-PR mit kurzer Empfehlung, Zuordnungstabelle, priorisierten Befunden, ausführbarem Prüfskript und kompaktem Ergebnisprotokoll. Keine kompletten Builds einchecken. Kennzeichne für jeden Befund beobachtet, aus Code abgeleitet oder offen. Gib im Abschluss PR-Link, Basis- und Kopf-SHA, tatsächlich ausgeführte Tests und Einschränkungen an. Codex übernimmt die unabhängige Gegenprüfung.
