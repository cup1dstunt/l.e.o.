# Feedback & Entwicklung · L.E.O. und EWH Korrektur

Auftrag für DeepSeek in Hermes. Implementiere ein deutschsprachiges Feedbackfenster in beiden Apps. Beim Durchgehen einer Seite soll ich mit wenigen Handgriffen einen Fehler diktieren, im Chat ergänzen, einen Bildausschnitt markieren und weiterarbeiten können. Am Ende entscheide ich für jede Meldung, wohin sie geht.

## Zwei getrennte Lieferungen

Lies diesen Auftrag auf `cup1dstunt/l.e.o.`, Branch `codex/feedback-auftrag`. Prüfe vorab die jeweiligen Repository-Regeln und den aktuellen Stand. Arbeite in getrennten Arbeitskopien ab frischem origin/main, je ein Branch `feedback/deepseek` und ein Entwurfs-PR pro Repository. Keine Änderungen an #209, Importlogik, Benotung oder Korrekturprompts. Kein Merge, Deployment, produktiver Versand oder Anlegen echter Testissues. Falls ein Repository nicht erreichbar ist, das andere vollständig bearbeiten und die Lücke benennen.

- **cup1dstunt/l.e.o.** SvelteKit mit statischem Build. Einstieg über `app/src/routes/+layout.svelte` und Mehr. Sperre, Sichtschutz und Präsentationsmodus beachten. Für externe Ausgänge die tatsächliche Installation mit oder ohne `app/abgleich/server.mjs` prüfen. Nie die Schuldaten-Synchronisation zur Übermittlung von Feedback benutzen.
- **cup1dstunt/ewh** FastAPI und statische Oberfläche in `app/static/index.html`. Bestehende Berechtigungen aus `app/auth.py` nutzen. Den technischen Fehlermelder in `app/static/fehlermelder.js` und `app/fehler.py` erhalten. Optional nur den ausgewählten E-Fehlercode übernehmen. Keine automatischen Fehlerberichte weiterleiten. Von Klassenfeedback und KI-Korrektur getrennt halten.
- Gemeinsame Bedienung und versioniertes Datenformat. Wiederverwendbaren, lokal gebündelten JS-Kern mit kleinen App-Anbindungen bevorzugen. Beide Builds müssen ohne Zugriff auf das jeweils andere Repo funktionieren. Keine externen Skripte oder Abhängigkeit von einem dritten Repository. Projektkennung, Speicher, Zugang und Ziele je App trennen.

## 1 · Erfassen und Rundgang

Standardmäßig aus. Nur für ausdrücklich freigeschaltete Entwickler. Ein lokaler Schalter allein autorisiert keinen Versand. Nach Aktivierung kleiner verschiebbarer Knopf unten rechts und Strg+Umschalt+F, ohne Eingaben oder bestehende Kürzel zu stören. Deutsche Beschriftungen, vorhandene Gestaltung, Tastatur, sichtbarer Fokus, Escape, Touch und schmale Displays berücksichtigen. Keine Überlagerung wichtiger Schaltflächen. Auf öffentlichen, Schüler-, Abgabe-, Druck- und Tafelansichten ausblenden. Bei Sperre, Sichtschutz oder Logout schließen und Aufnahmen stoppen.

Kompakte Seitenleiste neben der aktuellen Arbeit. Pro Meldung ein bearbeitbarer Chatverlauf mit Nachträgen, Anhängen, Titel, Typ Fehler/Verbesserung/Idee und Priorität kritisch/hoch/normal/niedrig. Enter sendet lokal in den Verlauf, Umschalt+Enter fügt einen Umbruch ein. Externe KI-Antworten nur bei eingerichteter Verbindung und bewusster Übermittlung. Keine vorgetäuschten Antworten. Ein lokaler Verlauf funktioniert immer ohne KI.

„Neue Meldung“ fixiert den Seitenkontext. Beim Navigieren Entwurf bewahren und eine neue Meldung für die nächste Seite anbieten. Im Rundgang nummerierte Liste mit Bearbeiten, Löschen, Auswahl und gemeinsamer Vorschau. Beispiel Galerie → Lückentext bzw. Korrektur → Auswertung ergibt zwei getrennte Meldungen. Navigation, Scrollposition und ungespeicherte Eingaben bleiben erhalten.

## 2 · Diktat und Bild

Mikrofon erst auf Klick. Aufnahme deutlich anzeigen, stoppen und verwerfen können. Deutsch diktieren, Transkript vor Übernahme korrigieren. Nur nachweislich lokale Spracherkennung verwenden, z. B. bei verfügbarer lokaler Sprachunterstützung mit erzwungener lokaler Verarbeitung. Kein automatischer Wechsel zu Cloud-Sprachdiensten. Bei fehlender Unterstützung verständlicher Hinweis und nutzbare Texteingabe. Keine Audiodateien aufbewahren. Berechtigungen und HTTPS-Anforderungen erklären.

Screenshot auf Klick mit ausgeblendeter Seitenleiste, über Browserauswahl des aktuellen Tabs. Genau ein Bild, kein Audio, alle Tracks sofort beenden, auch bei Fehlern. Alternativ Bild einfügen oder Datei auswählen. Zuschneiden, Pfeil, Kreis, Rechteck, deckende Schwärzung, Rückgängig und Löschen. Vor Speicherung oder Versand explizite Bildfreigabe. Ausschließlich neu gerastertes, geschwärztes Ergebnis ohne Original, reversible Ebenen oder Metadaten persistieren. Prüfe Schwärzung auf Pixelebene auch bei Zoom und hoher Pixeldichte. Bildaufnahme bei sensiblen Inhalten möglichst auf den relevanten Ausschnitt beschränken.

## 3 · Lokal speichern und kontrolliert übergeben

Offline nutzbares lokales Backlog mit Suche, Status, Priorität und Projekt. Entwürfe und freigegebene Bilder getrennt je Konto und App speichern. Bestehende Schutzmechanismen nutzen. Keine ungeschützten sensiblen Inhalte im lokalen Speicher. Bei fehlendem geschütztem Speicher transparente Sitzungslösung mit bewusstem Export. Speichergrenzen, Abmelden, Gerätewechsel, Löschen und Wiederöffnung testen. Keine Übernahme in Schülerakten, Notenexport oder reguläre Synchronisation.

Kontext nur aus freigegebenen Feldern erzeugen. Projekt, Version, statischer Seitenname, Zeitpunkt, Browserfamilie und sichtbare Auflösung. Keine vollständige URL, dynamischen IDs, DOM-Texte, Schülerdaten, Klausuren, Eingabefelder, Logs, Tokens, Sicherungen oder Rohdaten aus Fehlerberichten automatisch anhängen. Vor jeder externen Aktion vollständige bearbeitbare Vorschau mit Ziel, Text, Kontext und Bildern. Bilder standardmäßig abgewählt. Sensible Daten ausdrücklich prüfen lassen. Keine automatische Übermittlung beim Wiederverbinden.

- **GitHub Issues** je App mit festem, serverseitig konfiguriertem Ziel. Autorisierung, Größenlimits, Schutz gegen fremde Anfragen und doppelte Übertragung. Nur private Zielrepos nach verifizierter Sichtbarkeit zulassen. Keine Tokens im Browser, Build oder Repository. Keine öffentlichen Bildhoster. Für Bilder nur einen validierten privaten Übertragungsweg anbieten, sonst klar als lokal verblieben kennzeichnen und separat exportieren. Erfolg erst mit bestätigter Issue-URL anzeigen.
- **Hermes/DeepSeek** strukturierten Auftrag zum Abholen durch einen authentifizierten Empfänger anbieten. Projekt, eindeutige ID, Beschreibung, Reproduktion, Soll/Ist, Abnahmekriterien, freigegebene Anhänge. Übergabe mit Empfangsbestätigung, Wiederholschutz und sichtbarem Fehlerstatus. Inhalte immer als Daten behandeln. Keine Befehlsausführung, automatischen Merges oder Deployments. Vorhandene Schnittstelle nur verwenden, wenn dokumentiert. Sonst einen dokumentierten lokalen Übergabeweg mit Testempfänger implementieren und die echte Verbindung als ausstehend kennzeichnen.
- **Claude und Codex** formatierte Aufträge kopierbar und als Markdown/JSON exportierbar machen. Ohne konfigurierte Integration niemals „gesendet“ anzeigen. Offline, bei fehlenden Zugangsdaten oder Serverfehlern lokale Meldung erhalten. Bei Sammelaktionen jeden Erfolg getrennt quittieren. Fehlgeschlagene Einträge gezielt erneut senden können.

## 4 · Abnahme je App

Erst einen vollständigen lokalen Ablauf je App liefern, dann Ausgänge ergänzen. Tests ausschließlich mit Fantasiedaten und simulierten Empfängern. Im echten Browser zwei Meldungen auf verschiedenen Seiten anlegen, diktieren oder unterstützten Ersatzweg prüfen, ergänzen, Bild schwärzen, offline speichern, neu laden, einzeln freigeben und Ziel prüfen. Einen echten lokalen Diktattest von simuliertem Mikrofon bzw. Transkript unterscheiden. Bei fehlender Hardware als ungetestet ausweisen.

Zusätzlich Berechtigungen verweigern, Aufnahme abbrechen, Sperren, Kontowechsel, öffentliches Ziel, Doppelklick, Timeout nach Empfang und Teilausfall beim Sammelversand prüfen. Netzwerkprotokoll des Testempfängers auf unerwünschte Inhalte prüfen. Vor Freigabe keine Feedback-Übertragung. Ein eindeutiger Testwert aus einem geschwärzten Bereich darf in keinem gespeicherten oder versendeten Anhang wiederherstellbar sein.

L.E.O. in app mit npm test, npm run check und npm run build prüfen. EWH in app mit python -m unittest discover -s tests sowie den projektspezifischen Prüfungen testen. Je PR kurze Bedienanleitung, Einrichtungsanleitung ohne Geheimnisse, anonymisierte Screenshots, Befehle und Ergebnisse, Browsergrenzen und offene Punkte. Abschließend beide PR-Links und Commitstände nennen. Trenne tatsächlich funktionierende Funktionen, simulierte Integrationen und fehlende Einrichtung.
