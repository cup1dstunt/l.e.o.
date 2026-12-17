# Phase 1 · Hermes / DeepSeek

Arbeite ab aktuellem main (mindestens a31cfb4) auf eigenem Branch. Lies AGENTS.md, FUNDAMENT und [QA 3](qa3-tests/BERICHT.md). Implementiere in dieser Reihenfolge, je Block separat prüfbare Commits mit Regressionstests.

1. D-01, D-02, D-07. Schnelle Änderungen vor Neuladen schützen. Wiederherstellung vor Übernahme validieren, bei Schreibfehler alten Bestand erhalten und keinen Erfolg melden. Prüfe Neustart, Abbruch, falsches Passwort, Offlinebetrieb und Speichermangel.
2. D-03 bis D-06. Unabhängige Änderungen an Personen und Einstellungen erhalten, Löschung gegen Bearbeitung sichtbar klären. Gleiche Zeitstempel, umgekehrte Reihenfolge, Wiederholungen und ältere Geräte testen. Keine stillen Überschreibungen. Kompatibilität alter Daten belegen.
3. R-01 bis R-08. Einheitliche Fehlzeitenlogik für Tabelle, Profil und Bericht. Teste Stichtage, Doppelstunden, Dubletten, Mischquellen und fehlende Nenner mit handgerechneten Beispielen. R-09 auf erreichbaren Eingabe- und Importwegen prüfen. T4-05 und T4-10 als fachliche Fragen offenhalten. Keine neue Notenregel erfinden.

Zuständig für Datenmodell, Speicherung, Abgleich, Dienst und Rechenfunktionen. UI nur für nötige Speicher- und Konflikthinweise. Kursseite, Klassenleitungskomponente, Layout, Feedback und Sichtschutz bei Codex belassen. Benötigte Übergaben im PR benennen.

AGENTS-Prüfungen einschließlich zweigeraete und QA 3 T1/T2/T4 mit Browser und beiden Seeds wiederholen. Originalprüfungen erhalten. Im PR je Fall Vorher/Nachher, verbleibende Risiken und getesteten Commit nennen. Nur Fantasiedaten. Kein Merge.
