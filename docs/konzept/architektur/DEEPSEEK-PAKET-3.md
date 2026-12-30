# Hermes / DeepSeek · Paket 3 · Welche Teile der Hauptanwendung liefert Leo Live noch aus?

#280 hat die CSV-Helfer und die Kursanlage getrennt. Diesen Auftrag nicht wiederholen. Auf dem aktuellen main in einer eigenen Arbeitskopie starten. Basis-SHA und offene PRs prüfen, insbesondere #284. Falls #284 noch offen ist, seine Dateien unangetastet lassen und die Auswirkungen der anderen Basis im Bericht nennen.

## Auftrag für den ersten PR

Nur Analyse und reproduzierbare Messung unter `docs/qa/architektur-live/importketten/`. Kein Umbau der Anwendung und keine Änderungen an CI, Speicher, Server, Klassenwahl oder UI. AGENTS.md beachten. Jede spätere sichtbare Änderung benötigt nach E317 zuerst Vorher-Bild, separaten Nachher-Entwurf und Konstantins ausdrückliche Freigabe. Ausschließlich synthetische Daten verwenden. Kein Merge oder Deployment.

1. Mit Node 22 oder neuer in `app/` die [Prüffolge](README.md) für beide Ausgaben durchführen. Den [Ausgangsbericht](../../qa/architektur-live/SCHRITTE.md) mit dem aktuellen Stand vergleichen. Elf erwartete Live-Einstiege und keine Verwaltungsroute im Live-Build belegen. Abweichungen dokumentieren.
2. In einem separaten, lokalen Diagnose-Build die drei Importketten verfolgen. Für jede Kette den konkreten Einstieg, die Zwischenmodule, das tatsächlich ausgelieferte JavaScript und den benötigten Teil benennen. Zwischen Startseite, später geladenen Dateien und Offline-Cache unterscheiden. Ein dynamischer Import kann weiterhin ausgeliefert werden.
   - **WebUntis**. Welche Module aus Abruf, automatischer Aktualisierung, Anmeldung und Import bleiben erreichbar? Welche Typen oder kleinen Helfer braucht die Klassenwahl tatsächlich?
   - **Beispieldaten**. Wird die vollständige Fantasieschule im Live-Bundle erzeugt und erst anschließend geleert? Welche Voreinstellungen und Unterrichtsbeispiele müssen bei einem schlankeren Start erhalten bleiben?
   - **Journal**. Welche Funktionen sichern ausstehende Änderungen beim Neuladen? Welche Abhängigkeiten ziehen Verwaltungslogik nach? Schlüssel, Verschlüsselung und Wiederanlauf müssen erhalten bleiben.
3. Pro Kette Messwerte für unkomprimierte und gzip-komprimierte Dateien mit reproduzierbarem Befehl liefern. Gemeinsame Chunks nur einmal zählen. Einsparungen als Schätzung markieren, solange keine Vergleichsmessung vorliegt. Keine Quellkarten, generierten Builds oder Profile einchecken.
4. Zum Schluss eine Prioritätenliste mit kleinster sinnvoller Änderung, betroffenen Dateien, Risiko, Rückweg und Gegenproben je Kette liefern. Der Erhalt von Schulcode, Klassenwahl, eingefügten Namen, Sammlung und Offline-Start ist zwingend. Für die Vollausgabe WebUntis-Import und Wiederherstellung ungesicherter Eingaben berücksichtigen.

Einen PR mit Bericht und kleinem lokalem Messskript öffnen. Getestete SHA, Befehle, Ausfälle und Grenzen angeben. Codex prüft danach die Spitzendateien und vergibt die Umsetzung getrennt.
