# Claude · Interaktive Aktivitäten im Kollegium teilen

Arbeite im GitHub-Repo cup1dstunt/l.e.o. vom aktuellen main aus. Lies die Projektregeln und docs/auftraege/PLAN-BERUFSSCHULE-FOS.md. Implementiere eigenständig, liefere PRs gegen main und merge nicht selbst. Nur synthetische Testdaten. Kein neuer Live-Modus, kein allgemeines Redesign. Codex bearbeitet gerade WebUntis, Klassenleitung, Stundenplan und Kacheltexte. Keine Änderungen an deren Seiten oder am Import. Bei gemeinsamen Dateien nur gezielt ergänzen und vor Abgabe mit main abgleichen. Prüfe die verfügbaren Scripts in app/package.json, führe Typprüfung, Tests und Build aus und dokumentiere Ergebnisse und Grenzen im PR.

## Ziel

Eine Lehrkraft wählt in der Sammlung eine Aktivität, lädt sie als Datei herunter und schickt sie selbst an eine Kollegin. Diese öffnet die Datei in L.E.O., prüft eine Vorschau und erhält eine bearbeitbare Kopie. Ohne Cloud, Freigabelink, Accountwechsel oder laufende Unterrichtssitzung.

## PR 1 · Portables Format

- Prüfe MitRunde, mitmachen.ts, die tatsächlichen Speicherpfade und alle vorhandenen Formate inklusive Leserennen, Quiz und gemischter Folgen. Dokumentiere eine Matrix. Implementiere in einem eigenen Modul einen versionierten JSON-Umschlag mit Formatkennung, Version und Aktivitäten. Einzelne Aktivität zuerst, mehrere im selben Format ermöglichen.
- Schreibe pro Typ ausschließlich erlaubte Inhaltsfelder in ein neues Objekt. Behalte Reihenfolge, Aufgaben, Einstellungen, Musterlösungen und zulässiges eingebettetes Material. Keine Rundencodes, Personen, Klassen, Gruppenbesetzungen, Noten, Antworten, Galerieabgaben, Kanban-Arbeitsstände, Zeitstempel der Nutzung oder Zugangsdaten. Kein Backup-Export. Nicht portable Inhalte sichtbar melden, nichts still verlieren. Keine externen Ressourcen automatisch laden.
- Validiere vor dem Speichern Typen, Referenzen, Längen, Dateigröße, Anzahl, Verschachtelung und erlaubte Medien. Unbekannte Versionen oder Formate verständlich ablehnen. Neue IDs mit konsistenten internen Verweisen. Keine Überschreibung, keine Teilimporte bei Fehlern. Tests für alle Formate, Export–Import–Export, doppelte Titel, absichtlich markierte private Felder in Unterobjekten und ungültige Dateien.

## PR 2 · Oberfläche

In app/src/lib/ui/Sammlung.svelte nur die nötigen Anschlüsse ergänzen, den Dialog separat bauen. Codex überarbeitet die Erklärungstexte, DeepSeek die Galerie-Dateitypen. Biete „Als Datei teilen“ an der Aktivität und „Aus Datei importieren“ in der Sammlung an. Zeige vor dem Export Umfang, Lösungen, ausgeschlossene Daten und den Hinweis, selbst verfasste Texte und Bilder auf Namen und Nutzungsrechte zu prüfen. Vorschau vor Import mit Titel, Format, Anzahl und Konflikthinweis. Abbrechen verändert nichts. Nach Erfolg Kopie direkt bearbeiten. Mehrfachauswahl nach dem Einzelablauf. Keine Pflichtschritte für die normale Planung.

Prüfe in zwei getrennten Browserprofilen vom Download bis zum erneuten Öffnen. Belege Desktop und iPad mit Screenshots. Tastatur, Fokus, lange Titel, leere Sammlung und Fehlerfälle testen. Dokumentiere für Lehrkräfte den Weg zum Teilen in fünf Sätzen.
