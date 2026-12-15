# Claude · Druckbare Methodenkarten aus der Unterrichtsplanung

Arbeite im GitHub-Repo cup1dstunt/l.e.o. auf einem eigenen Branch vom aktuellen main. Lies die Projektregeln und docs/auftraege/PLAN-BERUFSSCHULE-FOS.md. Prüfe zuerst, welche Teile es schon gibt. Implementiere eigenständig, nur mit synthetischen Testdaten. Kein Live-Modus, keine externen Dienste. Erstelle einen PR gegen main, ohne selbst zu mergen. Führe in app npm test, npm run check und npm run build sowie die betroffenen Browserprüfungen aus. Dokumentiere Ergebnisse und offene Grenzen im PR. Codex arbeitet an der grafischen Fehlzeitenanalyse. Lass die Klassenleitungsseite, FehlzeitenMuster.svelte, Tagesmuster.svelte, fehlzeitmuster.ts, fehlzeitenansicht.ts und deren Tests unangetastet.

## Ziel

Die Lehrkraft plant Stationenlernen, Gruppenpuzzle oder Gruppenarbeit mit Rollen und hat damit bereits alle Angaben für die Klasse erfasst. Aus derselben Planung sollen direkt druckbare Karten entstehen. Kein zusätzlicher Planungsschritt. Arbeite an der vorhandenen Methodenplanung im Stundenblatt, bevorzugt mit einer eigenen Vorschaukomponente und einer reinen Funktion für die Auswahl der Inhalte.

## Ablauf

- Bei den drei passenden Methoden eine zurückhaltende Aktion „Karten drucken“ anbieten. Bestehende Schnellplanung ohne Phasen und ohne Gruppenzuweisung beibehalten.
- Stationenlernen erhält je Station eine Karte mit Nummer, Titel, Pflicht oder Wahl, Auftrag, Material und Dauer, soweit vorhanden. Reihenfolge aus der Planung übernehmen.
- Beim Gruppenpuzzle pro Expertenthema einen Arbeitsauftrag erzeugen. Den Auftrag für die Rückkehr in die Stammgruppe nur anzeigen, wenn er tatsächlich hinterlegt ist.
- Bei Rollenarbeit je Rolle eine Karte mit Bezeichnung und Aufgaben erstellen. Auf Wunsch mehrere identische Sätze drucken.
- Vorschau vor dem Drucken mit Auswahl einzelner Karten und kompakter oder großer Darstellung. Browserdruck mit A4-Druckstil und PDF-Option des Browsers. Kein automatischer Druck. Fehlende Angaben weglassen, bei leerer Methode direkt zur Bearbeitung führen. Keine Inhalte erfinden.
- Positive Liste erlaubter Schülertexte. Keine Namen aus Gruppenlisten, Lehrkraftnotizen, Lösungen, internen Links, Zugangsdaten oder Freigabecodes. Selbst verfasste Texte sind in der Vorschau prüfbar. Keine automatische Übertragung nach außen.

## Abnahme

Lesbare Schwarzweißausgabe, dezente Schnittmarken, Karten möglichst zusammenhalten, überlange Aufträge vollständig umbrechen. Keine Navigation oder leeren Zusatzseiten im Ausdruck. Prüfe eine einzelne Station, sieben gemischte Stationen, sehr lange Wörter, eigene Rollen, eine leere Vorlage und erneutes Öffnen. Abbrechen verändert keine Planung. Teste Druckansicht, Tastatur, iPad und Desktop. Zeige im PR eine Bildschirmvorschau und ein anonymes Beispiel der A4-Ausgabe.
