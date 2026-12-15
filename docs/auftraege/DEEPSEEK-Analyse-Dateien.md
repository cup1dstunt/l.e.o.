# DeepSeek · Fehlzeiten und Galerie

Arbeite im GitHub-Repo cup1dstunt/l.e.o. vom aktuellen main aus. Lies die Projektregeln und docs/auftraege/PLAN-BERUFSSCHULE-FOS.md. Implementiere eigenständig, liefere PRs gegen main und merge nicht selbst. Nur synthetische Testdaten. Kein neuer Live-Modus, kein allgemeines Redesign. Codex bearbeitet gerade WebUntis, Klassenleitung, Stundenplan und Kacheltexte. Keine Änderungen an deren Seiten oder am Import. Bei gemeinsamen Dateien nur gezielt ergänzen und vor Abgabe mit main abgleichen. Prüfe die verfügbaren Scripts in app/package.json, führe Typprüfung, Tests und Build aus und dokumentiere Ergebnisse und Grenzen im PR.

## PR 1 · Aussagekräftige Muster

Erweitere die Auswertung durch ein eigenständiges, getestetes Modul app/src/lib/fehlzeitmuster.ts. Lies klassenleitung.ts und typen.ts, inventarisiere vorhandene Kennzahlen und vermeide Dopplungen. Nutze bestehende Typen und die gehaltenen Stunden aus basis. Keine Änderung der Datenbeschaffung oder UI. Liefere den Aufruf für die spätere Integration als Beispiel im PR.

- Berechne je Person und Klasse für den gewählten Zeitraum isolierte Fehlstunden zwischen besuchten Stunden, Häufungen am Tagesanfang und -ende sowie Veränderungen gegenüber dem vorherigen gleich langen Zeitraum. Optional nach Fach filtern. Die Tagesgrenzen bestimmt der ganze tatsächliche Schultag.
- Zeige Zähler, Nenner, Zeitfenster und Datenlücken je Kennzahl. Vergleiche Quoten in Prozentpunkten. Keine Bewertung oder Rangliste. Bei zu kleiner Basis oder unklarer Klassenmitgliedschaft keine scheinbar exakte Aussage. Dokumentiere Mindestwerte. Niemals bei unvollständiger Erfassung Anwesenheit unterstellen.
- Achte auf Doppelstunden, Ausfälle, Feiertage, Statuswechsel, Teilzeiträume, Dubletten und Verspätungen. Zähle pro Person und Stunde höchstens einmal. Nutze keine künftigen Termine. Unterscheide unbekannt und null. Tests mit handgerechneten Ergebnissen und unsortierten Eingaben. Keine Namen in Logs.

## PR 2 · Abgabe von ODP und DOCX in der Galerie

Verfolge die vorhandene PPTX-Prüfung von app/static/e/dateipruefung.js über app/static/m/index.html bis zur Speicherung und zum Download. Erweitere alle relevanten Typen, Größenprüfungen, Auswahlfelder und verständlichen Fehlertexte für ODP und DOCX. Keine Aufweichung der bisherigen Prüfung. Prüfe Inhalt und Containerstruktur, keine Makros, keine aktiven Vorschauen. Behalte Gruppenbezug, Berechtigungen und bestehende Dateilimits bei. Keine allgemeinen Änderungen an Sammlung.svelte oder am Export von Claude.

Teste echte minimal gültige Beispieldateien, falsche Endung, defektes Archiv, Überschreitung der Limits, Gruppenabgabe, Wiederöffnen und Download. Bestehende Formate müssen weiter funktionieren. Liste verbleibende Grenzen klar auf.
