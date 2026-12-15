# Meine Sammlung ordnen: Favoriten und Schlagwörter

Stand 15.12.2026 · E244 · Code: `app/src/lib/sammlung.ts`, `app/src/lib/ui/SammlungFilter.svelte`, `app/src/lib/ui/SchlagwortEditor.svelte`, Anschlüsse im unteren Teil von `app/src/lib/ui/Sammlung.svelte`.
Tests: `app/tests/sammlung.test.ts` (Unit, in `npm test`), `app/tests/sammlung.mjs` (`npm run sammlung`, Browser), Abschnitt 15 in `app/tests/zweigeraete.mjs` (`npm run zweigeraete`).

Ziel: Gespeicherte Aktivitäten unter „Planung › Interaktiver Unterricht › Meine Sammlung“ schnell wiederfinden. Die sechs Kategorien für neue Aktivitäten, die Formatsuche, Live-Stunde, Kopfbereich und Ablaufeditor sind nicht angefasst.

## Bedienung

* **Favorit:** Stern oben rechts an jeder Karte (schlichtes SVG, `aria-pressed`, Beschriftung „Favorit: Titel“, Tippfläche 44 px). Daneben der Filter „Nur Favoriten“. Es gibt keine zweite Liste, jede Aktivität erscheint genau einmal.
* **Schlagwörter:** Aktion „Schlagwörter“ an der Karte öffnet einen kleinen Editor unter der Karte. Eingabe mit Enter oder Komma hinzufügen, Vorschläge aus bereits benutzten Begriffen (folgen der Eingabe), „Speichern“ schreibt, „Abbrechen“ und Escape verwerfen alles (Fokus kehrt zur Aktion zurück). Ein noch nicht bestätigtes getipptes Wort wird beim Speichern mitgenommen. Beim Erstellen gibt es keine neue Angabe; ohne Schlagwörter bleibt die Karte so wie vorher und die Schlagwort-Leiste im Filter fehlt.
* **Suche und Filter** (alle gelten gemeinsam): Suchfeld (Titel, Fragen, Schlagwörter, Groß/klein egal), Format, Fach, „Nur Favoriten“, „noch nicht geplant“, Schlagwörter. Mehrere gewählte Schlagwörter müssen alle zutreffen. Ein Schlagwort auf einer Karte antippen filtert ebenfalls danach. Unter dem Filter steht die Trefferzahl („3 von 12 Aktivitäten“) und, sobald ein Filter gesetzt ist, „Filter zurücksetzen“. Bei leerem Ergebnis bleiben alle Filter sichtbar und bedienbar. Ein gewähltes Schlagwort, das es nicht mehr gibt, fällt aus dem Filter.

## Daten

* `MitRunde.favorit?: boolean` (nur `true` wird gespeichert) und `MitRunde.schlagwoerter?: string[]` (höchstens 10, je höchstens 30 Zeichen, Duplikate ohne Rücksicht auf Groß/klein, erste Schreibweise bleibt, Leerraum und Steuerzeichen bereinigt). Beides optional, alte Konten bleiben gültig, keine Migration.
* Die Felder hängen am Eintrag. Wird er gelöscht, ist alles weg; die Liste der vorhandenen Begriffe wird immer aus der Sammlung berechnet, es gibt keinen eigenen Speicher und damit nichts Verwaistes. „Rückgängig“ nach dem Löschen bringt den Eintrag samt Schlagwörtern zurück.
* Favorit oder Schlagwörter ändern `geaendert` nicht, die Reihenfolge der Sammlung (zuletzt bearbeitet zuerst) springt also nicht.
* **Kopie:** übernimmt Schlagwörter, aber keinen Favoriten und keinen Einsatzverlauf.
* **Austauschdatei:** `favorit` und `schlagwoerter` stehen nicht in der Positivliste von `teilen.ts`, gehen also in keiner Datei hinaus, auch nicht bei Mehrfachauswahl. Die Liste „weggelassen“ im Dialog nennt sie als „persönliche Markierung“ und „persönliche Schlagwörter“, ohne die Begriffe selbst. Beim Import werden sie nie gesetzt, auch wenn eine Datei sie enthält (Meldung „nicht übernommen“).
* Speicherung, Sicherung und Abgleich: Die Sammlung liegt in `einstellungen.mitRunden`, die neuen Felder reisen unverändert mit (JSON-Sicherung, verschlüsselter Abgleich, Neustart).

## Geprüft (Stand 15.12.2026, erfundene Daten)

| Fall | Wo | Ergebnis |
| --- | --- | --- |
| Schlagwort bereinigen (Leerraum, Tab, Zeilenumbruch, 100 Zeichen, nur Leerzeichen, Komma/Semikolon-Trennung) | Unit | bestanden |
| Duplikate (B1/b1/ B1 ), Umlaute, Höchstzahl 10, „schon dabei“, „voll“ | Unit, Browser | bestanden |
| Filter einzeln und kombiniert (Suche, Format, Fach, Favoriten, Planung, 1 bis 3 Schlagwörter, Kombinationen mit leerem Ergebnis) | Unit, Browser | bestanden |
| keine doppelten Karten, Reihenfolge stabil, Eingabe unverändert | Unit, Browser | bestanden |
| leere Sammlung (kein Sammlungsteil, keine Filter), leeres Ergebnis (Filter bleiben, Zurücksetzen) | Unit, Browser | bestanden |
| lange Titel (120 Zeichen ohne Leerzeichen), langes Schlagwort (30 Zeichen) | Unit, Browser (PC, iPad quer und hoch: kein Seitwärtsscrollen) | bestanden |
| Abbrechen und Escape speichern nichts, auch nicht nach Neuladen; Fokus zurück beim Auslöser | Browser | bestanden |
| Neustart: Favorit und Schlagwörter bleiben | Browser | bestanden |
| Sicherung (JSON) und Zusammenführen der Einstellungen | Unit | bestanden |
| Abgleich zwischen PC und iPad gegen den echten Dienst: Favorit, Schlagwörter, Kopie, Löschen, nach Neuladen | Zwei-Geräte-Test Abschnitt 15 | bestanden |
| Kopie: Schlagwörter ja, Favorit nein; Original behält den Favoriten | Unit, Browser | bestanden |
| Löschen: Begriff verschwindet mit dem letzten Eintrag, gewähltes Schlagwort fällt aus dem Filter; Rückgängig stellt her | Unit, Browser | bestanden |
| Export mit privatem Testbegriff (Einzel- und Mehrfachauswahl): Begriff und Felder nicht in der Datei, nicht im Dialog | Unit, Browser | bestanden |
| Import einer Datei mit `favorit` und `schlagwoerter`: nichts davon gesetzt | Unit, Browser | bestanden |
| Tastatur: Stern per Leertaste, Schlagwörter per Tab erreichbar, Enter/Komma/Escape im Editor | Browser | bestanden |
| `npm run teilen`, `npm test`, `npm run check`, `npm run build` | siehe PR | siehe PR |

## Grenzen

* Nur in Chromium getestet; kein echtes iPad, kein Safari, kein Bildschirmleser. Die iPad-Bilder sind Chromium mit Tablet-Maßen und Touch.
* **Gleichzeitige Änderungen:** Der Abgleich-Dienst gleicht die Einstellungen (und damit die ganze Sammlung) als einen Satz ab, es gilt der neuere. Ändern zwei Geräte gleichzeitig etwas in der Sammlung, geht die Änderung des früheren Geräts verloren. Das gilt für die ganze Sammlung wie schon vorher und ist nicht neu; im Zwei-Geräte-Test wird daher nacheinander geändert. Ein feinerer Abgleich je Aktivität wäre ein eigener Auftrag.
* Beim sofortigen Neuladen der Seite innerhalb von etwa einer halben Sekunde nach einer Änderung kann diese fehlen (App-weit: Speichern nach 300 ms und beim Verlassen). Im Browsertest wird deshalb vor dem Neuladen gewartet.
* Höchstens 10 Schlagwörter je Aktivität und 30 Zeichen je Schlagwort; das gewählte Limit ist eine Annahme, kein Wunsch aus dem Auftrag.
* Schlagwörter stehen noch nicht in der globalen Suche (Strg+K) und nicht im Stundenblatt-Vorschlag; die Suche der Sammlung kennt sie.
* Vorhandene Begriffe als Filterchips: Bei sehr vielen verschiedenen Schlagwörtern wird die Leiste lang (sie bricht um, hat aber keine eigene Suche).
