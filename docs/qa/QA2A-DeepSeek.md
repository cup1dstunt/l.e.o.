# QA 2A · DeepSeek · Unabhängige Importtests

Arbeite in cup1dstunt/l.e.o. Erstelle ab aktuellem main einen eigenen Branch qa2a/deepseek-tests und einen Entwurfs-PR gegen main. Ändere ausschließlich docs/qa/qa2a-tests/ inklusive README und Bericht. Kein Merge. Verwende Node ohne neue Abhängigkeiten, ausschließlich erfundene Daten, keine echten Konten, Netzaufrufe oder Protokolle der Schule.

## Zuerst

Leite die Sollwerte aus den folgenden Anforderungen ab, bevor du den Patch liest. Bestehende Hilfen unter docs/qa/deepseek/ dürfen den Transport simulieren. Verwende als Sollwerte keine Ergebnisse der getesteten Funktionen. Teste mit denselben eigenen Skripten in getrennten Arbeitskopien auf main und codex/qa2a-webuntis-ids. Notiere beide Commit-SHAs, Node-Version, Zeitzone und Befehle. Führe die Tests auch gegen spätere Änderungen des Prüfbranches erneut aus.

1. Prüfe holen, geprueftUebernehmen und direkte Übernahme getrennt. IDs fehlen, sind leer, negativ, unsicher, als Zahl und Text doppelt oder lokal mehrfach vorhanden. Variiere Reihenfolge, kollidierende Schlüssel und eine bereits belegte lokale ID. Ein manueller Bestätigungsdialog darf keine falsche Zuordnung ermöglichen.
2. Vergleiche bei Abbruch den vollständigen Ausgangsstand einschließlich Noten, Notizen, Geburtstagen, Kursen, Fehlzeiten, Zeitstempeln und Beispielklassen. Prüfe, ob die Meldung verständlich und frei von Personendaten bleibt. Kontrolliere gültige Zahlen, dezimale Text-IDs, Namensgleichheit, Wiederholung, erfolgreichen Wiederanlauf und eine ungültige Zeile einer fremden Klasse. Melde unnötige Sperren gesondert.
3. Separat die offenen Fälle DS-02/03/05/06/07/17 prüfen. Echte Korrektur gegen gekürzte Antwort, Namensänderung gegen Identitätswechsel, fehlende Geburtsdaten, gewechselte ID, leere Erstsynchronisation, vertauschte Antwortreihenfolge und Abbruch nach Teilantwort. Ein gültiger Bestand darf nicht still verschwinden. Unentscheidbare Fälle als solche kennzeichnen.

## Last und Abnahme

Erzeuge eine Berufsschule mit FOS, 500 Personen über zwei Schuljahre, Klassenwechseln, Austritten und Volljährigkeit. Mindestens 1.000 reproduzierbare Varianten mit festem Startwert, darunter Halbjahreswechsel und Berliner Zeitumstellungen. Zähle vollständige Importläufe und kleinere Funktionstests getrennt. Keine produktiven Daten speichern. Bei Zeitgrenzen Umfang und Rest explizit nennen.

Ein Befehl für die ID-Regression, ein weiterer für offene Risiken und Last. Jede verletzte Zusicherung muss einen Fehlerstatus liefern. Pro Fehler einen minimalen reproduzierbaren Fall, erwartetes und tatsächliches Ergebnis sowie Auswirkung dokumentieren. Auch unveränderte oder verschlechterte Fälle berichten. Keine Produktkorrekturen durchführen.
