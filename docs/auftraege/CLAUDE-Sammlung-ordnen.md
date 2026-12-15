# Claude · Meine Sammlung mit Favoriten und Schlagwörtern organisieren

Arbeite im Repo cup1dstunt/l.e.o. von aktuellem main auf einem eigenen Branch. Beachte die Projektregeln und docs/ENTSCHEIDUNGEN.md. Nutze ausschließlich erfundene Testdaten. Liefere einen PR gegen main, ohne selbst zu mergen. Führe in app npm test, npm run check und npm run build aus. Dokumentiere überprüfte Fälle, Ergebnisse und Grenzen. Keine neue Abhängigkeit ohne konkreten Bedarf.

## Ziel

Eine Lehrkraft soll unter Planung › Interaktiver Unterricht › Meine Sammlung gespeicherte Aktivitäten schnell wiederfinden. Die sechs Kategorien für neue Aktivitäten und die Formatsuche bleiben unverändert. Falls der PR für die Kategorien noch offen ist, Änderungen auf den unteren Sammlungsteil beschränken und vor dem Merge mit main abgleichen.

## Bedienung

- Favorit direkt auf der gespeicherten Karte umschalten. Benutze ein schlichtes SVG, aria-pressed und eine verständliche Beschriftung. Keine Emojis. Neben den vorhandenen Filtern „Nur Favoriten“ anbieten. Keine doppelten Karten.
- Optionale Schlagwörter über eine kompakte Aktion bearbeiten. Beispiele sind „B1“, „Outlining“ und „Marketing“. Nur auf Wunsch sichtbar, keine neue Pflichtangabe beim Erstellen. Vorhandene Begriffe vorschlagen, Leerraum bereinigen, Groß- und Kleinschreibung für Duplikate ignorieren. Vor Escape oder Abbrechen nichts speichern.
- Schlagwörter in die Sammlungssuche aufnehmen, kombinierbar mit Fach, Format, Favoriten und Planungsstatus. Mehrere gewählte Schlagwörter müssen alle zutreffen. Trefferzahl und „Filter zurücksetzen“ anzeigen. Bei leerem Ergebnis die Filter erreichbar lassen.
- Den bestehenden Stil und die Tastaturbedienung beibehalten. Kein Umbau von Live-Stunde, Kopfbereich, Formatauswahl oder Ablaufeditor. Eigene Komponenten und getestete Filterlogik bevorzugen.

## Daten und Abnahme

Speichere die Angaben optional und abwärtskompatibel pro Sammlungseintrag. Prüfe Speicherung nach Neustart, Sicherung und Abgleich zwischen Geräten. Neue Kopien übernehmen die Schlagwörter, aber keinen Favoritenstatus. Beim Löschen keine verwaisten Daten. Persönliche Markierungen und Schlagwörter dürfen nicht in die Austauschdatei, auch nicht bei Mehrfachauswahl. Prüfe den Export explizit mit einem privaten Testbegriff. Importierte Dateien dürfen diese persönlichen Felder nicht setzen.

Liefere Unit- und Browserprüfungen für Filterkombinationen, leere Sammlung, lange Titel, Abbrechen, Duplikate, Kopie und Export/Import. Führe auch npm run teilen aus. Zeige die Sammlung im PR auf iPad und Desktop.