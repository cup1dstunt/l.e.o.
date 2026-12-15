# DeepSeek · WebUntis-Abgleich mit realistischen Testfällen absichern

Arbeite im Repo cup1dstunt/l.e.o. von aktuellem main auf einem eigenen Branch. Beachte die Projektregeln und docs/ENTSCHEIDUNGEN.md. Nutze ausschließlich erfundene Testdaten. Liefere einen PR gegen main, ohne selbst zu mergen. Führe in app npm test, npm run check und npm run build aus. Dokumentiere überprüfte Fälle, Ergebnisse und Grenzen. Keine neue Abhängigkeit ohne konkreten Bedarf.

## Ziel

Bau einen reproduzierbaren Test für einen mehrwöchigen Schulbetrieb. Prüfe die vorhandenen Wege holen und geprueftUebernehmen aus app/src/lib/untisimport mit simulierten Antworten einer Sitzung. Lies auch app/tests/untisimport.test.ts und klassenleitung.test.ts. Keine echten Anmeldungen, neuen Endpunkte, Netzwerkzugriffe oder UI-Änderungen. Verändere die Warnschwellen nicht.

## Umsetzung

- Lege app/tests/untisverlauf.test.ts und kleine, lesbare Fixtures an. Ins bestehende Testskript einbinden. Verwende relative Schultage oder eine kontrollierte Uhr. Teste eine Berufsschulklasse mit Blockwochen und eine FOS-Klasse. Gleiche Namen bei verschiedenen IDs, eine Person ohne Fehlzeiten, eine Person mit Klassenwechsel und eine ohne Geburtstag.
- Spiele Vollabgleich, unveränderte Wiederholung, kurzen Abgleich und neuen Vollabgleich durch. Prüfe offene zu entschuldigter Fehlzeit, entfernten Fehleintrag, Verspätung, Doppelstunde, Ausfall und Verschiebung. Vergleiche mit handgerechneten Ergebnissen je Klasse, Kurs und Person. Kein doppelter Eintrag, keine fremden Personen, ältere Einträge außerhalb des Kurzfensters bleiben erhalten.
- Simuliere einen leeren, einen unvollständigen und einen klassenübergreifenden Bericht, doppelte Schlüssel, einen fehlenden Klassenplan und einen Fehler mitten im Abruf. Prüfe jeweils die gespeicherten Listen, Warnungen und den bisherigen Stand einschließlich Noten und Sitzplan. Automatik muss bei einer Warnung ohne Schreibzugriff auf den Datenbestand abbrechen. Prüfe manuelle Zustimmung und Ablehnung getrennt.
- Ergänze Grenzfälle direkt unter und auf der bestehenden Warnschwelle. Teste den Wechsel des Schulzeitraums. Vergleiche fachliche Werte statt zufälliger IDs oder Zeitstempel.

Falls ein Test einen echten Fehler zeigt, belege ihn zuerst mit einem minimalen Beispiel und korrigiere ihn in einem separaten Commit im Importmodul. Dokumentiere fachlich mehrdeutige Entscheidungen im PR. Keine Änderungen an Fehlzeitmustern, Sammlung oder Galerie.