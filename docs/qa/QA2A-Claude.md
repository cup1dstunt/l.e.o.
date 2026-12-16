# QA 2A · Claude · Unabhängige Prüfung der WebUntis-Übernahme

Prüfe in cup1dstunt/l.e.o. den Branch codex/qa2a-webuntis-ids gegen aktuelles main. Halte die beiden Commit-SHAs fest. Erstelle auf eigenem Branch qa2a/claude-review ab main ausschließlich docs/qa/QA2A-Claude-Review.md und bei Bedarf synthetische Reproduktionen unter docs/qa/qa2a-claude/. Entwurfs-PR gegen main, kein Merge. Keine Produktänderungen, Schulzugänge, echten Datensätze oder externen Dienste.

## Prüfauftrag

Erarbeite zunächst eine eigene Einschätzung ohne DeepSeeks Ergebnis. Verfolge mindestens einen gültigen und einen ungültigen Import vom manuellen und automatischen Aufrufer über getStudents, Klassenbericht, Indizes, Kursliste und Datencheck bis zu Speicherung und erneutem Laden. Prüfe auch die direkte Übernahme. Führe die einschlägigen Tests, Typprüfung und nach Möglichkeit den vollständigen Build aus. Dokumentiere nicht ausführbare Schritte.

- Kann vor dem Stopp schon etwas geschrieben, gelöscht, synchronisiert oder als erfolgreich markiert werden? Kann eine Bestätigung die Sperre umgehen? Was passiert beim nächsten Start?
- Prüfe Mischformen von Zahl und Text, doppelte Schlüssel, kollidierende lokale IDs, Namensabgleich aus Datei, fremde bzw. gewechselte Schule und widersprüchliche Geburtsdaten. Prüfe insbesondere Zuordnungen außerhalb der regulären Kursliste.
- Ist der Abbruch bei einer defekten Zeile außerhalb der eigenen Klassen vertretbar? Zeige eine sichere Alternative nur mit Nachweis, dass Weglassen weder einen Austritt noch eine Löschung vortäuscht. Prüfe mögliche Auswirkungen auf bestehende lokale Daten und automatische Wiederholungen.
- Prüfe gekürzte Klassenbücher und Stundenpläne sowie überholte Pakete separat als Folgerisiken. Keine Gleichsetzung einer geringeren Anzahl mit bewiesenem Datenverlust.
- Untersuche Meldungen, Protokolle und den gemeinsamen Bildschirm auf personenbezogene Angaben. Prüfe auch, ob die Diagnoseproben trotz des neuen Abbruchs weiterhin alle späteren Fälle erreichen.

## Abgabe

Gib für jeden Befund Priorität, Datei und Zeile, konkreten Auslöser, beobachtete Folge, Gegenprobe und einen Regressionstest an. Trenne durch den Patch eingeführte Probleme von Altlasten und unbewiesenen Risiken. Schließe mit zwei getrennten Urteilen über die Mergefähigkeit dieses Patches und die Einsatzreife des gesamten Imports. Nenne ausdrücklich verbleibende Blocker. Überprüfe nach Änderungen den neuen Stand.
