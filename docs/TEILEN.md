# Aktivitäten als Datei teilen

Stand 15.12.2026 · E241 (Format), E242 (Oberfläche) · Code: `app/src/lib/teilen.ts`, Tests: `app/tests/teilen.test.ts`

Eine Lehrkraft wählt Aktivitäten aus „Interaktiver Unterricht › Meine Sammlung“, lädt sie als Datei herunter und schickt sie selbst weiter
(Mail, IServ, USB-Stick). Die Kollegin öffnet die Datei in ihrem L.E.O., sieht eine Vorschau und bekommt eine bearbeitbare Kopie.
Es gibt keinen Server, keinen Link, keine Cloud und keinen Kontowechsel. Die Oberfläche (E242) steht im Dialog `app/src/lib/ui/TeilenDialog.svelte`, angeschlossen in `Sammlung.svelte`.

## So teilst du eine Aktivität (für Lehrkräfte, fünf Sätze)

1. Öffne „Planung › Interaktiver Unterricht“, such in „Meine Sammlung“ die Aktivität und tippe auf „Als Datei teilen“; weitere Aktivitäten kannst du im selben Fenster dazulegen.
2. Lies kurz, was in der Datei steckt (auch die richtigen Antworten) und was nicht (keine Namen, Klassen, Noten, Antworten oder Verläufe), prüfe deine Texte und Bilder auf Namen und Nutzungsrechte und tippe auf „Datei herunterladen“.
3. Schicke die Datei selbst weiter, zum Beispiel per Mail, über IServ oder auf einem Stick; L.E.O. lädt nichts hoch.
4. Deine Kollegin tippt in ihrer Sammlung auf „Aus Datei importieren“, wählt die Datei und sieht zuerst eine Vorschau mit Titel, Format, Anzahl und einem Hinweis, wenn es die Aktivität oder den Titel schon gibt.
5. Mit „In meine Sammlung übernehmen“ bekommt sie eine eigene Kopie, die sie sofort bearbeiten kann; mit „Abbrechen“ bleibt alles unverändert.

## Was die Prüfung der Speicherpfade ergeben hat

| Ort im Datenmodell | Inhalt | Teilbar? |
| --- | --- | --- |
| `einstellungen.mitRunden` (`MitRunde[]`) | Meine Sammlung: Quiz, Leserennen, Fragenfolge. Einzige Quelle für Aktivitäten. | **ja** |
| `einstellungen.mitVorlagen` | Altbestand „gemerkte Fragen“, wird beim Start in `mitRunden` umgezogen (E229). | über die Sammlung |
| `kurs.lernstoff[…].runden` / `rundenPhase` | nur Verweise (Ids) und Phasennamen einer Stunde | **nein** (Planungsdaten der Klasse) |
| `kurs.lernstoff[…].fragen` | alte Kopien im Stundenblatt (E224) | nein, erst nach Umzug in die Sammlung |
| `MitRunde.gelaufen` | Datum, Klasse, Anteil richtig je Einsatz | **nein** (Nutzung, Klassen) |
| `MitRunde.erstellt` / `geaendert` | Zeitstempel | **nein**, beim Import neu gesetzt |
| `MitRunde.favorit` / `schlagwoerter` | persönliche Markierungen der Sammlung (E244) | **nein**, gehen nie hinaus und werden aus Dateien nie gesetzt |
| `MitRaum` (Raum, Code, Token, Namen, Antworten, Wettkampfstand) | läuft nur im Arbeitsspeicher des Diensts und am Lehrergerät | **nein** |
| Projekte / Kanban (`ProjektGruppe`, Karten, Gruppenlink) | Arbeitsstände und Gruppen | **nein**, kein Format der Sammlung |
| Galerieabgaben (`GalerieDatei`, Antworten) | Abgaben von Gruppen | **nein**, nur die Aufgabe der Galerie geht mit |

Gemeinsame Folge: Es gibt genau **drei Formate** in der Sammlung. Zusätzliche Fragenarten stecken in Fragenfolgen.

## Matrix: Format × Felder

`✓` = geht in die Datei, `–` = gehört nicht zum Format (wird bei der Prüfung abgelehnt oder als „nicht übernommen“ gemeldet).

| Feld | Quiz | Leserennen | Fragenfolge (auch gemischt, auch 1 Frage) |
| --- | --- | --- | --- |
| Titel (≤ 120), Fach (≤ 60) | ✓ | ✓ | ✓ |
| Fragen (≤ 60) mit Art, Text, Antworten, Lösungen | ✓ nur Quizarten | – | ✓ alle 30 Arten |
| Zeit je Frage, Tempo-Bonus, knapp (Handy A–D) | ✓ | – | – |
| Etappensieger ein/aus (E243, nur „aus“ wird gespeichert) | ✓ | – | – |
| Level (Namen, Faktoren), Level je Frage, Risiko, Toleranz, Musterlösungen, Zeit je Folie | ✓ | – | – |
| Lesetext (≤ 12 000), Aufgaben (≤ 30, Auswahl / Wort / wahr-falsch-nicht im Text) | – | ✓ | – |
| Lesezeit (0–10 min), Teamgröße (0–6) | – | ✓ | – |
| `id`, `erstellt`, `geaendert`, `gelaufen`, `favorit`, `schlagwoerter` | nie | nie | nie |

Fragenarten einer Fragenfolge und ihre Inhaltsfelder: Umfrage, Mindmap, TPS, Interview, Peer, Werkstatt (Antworten bzw. Impulse); Quiz (Antworten, richtig);
Schätzen (Zahl); Reihenfolge (Schritte in richtiger Folge); Zuordnen (Begriffe, Kategorien, Zuordnung); Ja/Nein, Skala, Ampel, Meinungslinie, Fragenbox, freie Antwort (nur Text);
Wortwolke (max. Wörter); Themenvergabe (Themen, Plätze); Feedback (Kriterien); Galerie (Abgabeart); Bildmarkierung (eingebettetes JPEG ≤ 50 000 Zeichen);
Escape und Duell (Rätsel, Lösungen mit `|`, Tipps); Belege (Sätze, markierte Belege); Fehlerdetektiv (Sätze, Korrekturen); Argumentationswand (Text); Karten sortieren (Karten, Kategorien);
Mehrfachauswahl (Antworten, richtige); Punktebudget (3/5/10); Lückentext (Text mit `___`, Lösungen).

## Dateiformat (Version 1)

```json
{
  "format": "leo-aktivitaeten",
  "version": 1,
  "aktivitaeten": [
    { "id": "a1", "art": "quiz", "titel": "…", "fach": "…", "sek": 20, "stufen": [{ "name": "…", "faktor": 1 }], "folien": [ … ] },
    { "id": "a2", "art": "lesen", "titel": "…", "lesetext": "…", "aufgaben": [ … ] },
    { "id": "a3", "art": "folge", "titel": "…", "folien": [ … ] }
  ]
}
```

* Eine Datei enthält 1 bis 50 Aktivitäten, höchstens 4 MB und höchstens 8 Ebenen Verschachtelung. Dateiendung `.json`, Name z. B. `leo-aktivitaet-wasser-im-alltag.json`.
* `id` gilt nur innerhalb der Datei. Beim Import vergibt L.E.O. neue Ids (Zuordnung alt → neu liefert `uebernehmen`). Verweise innerhalb einer Aktivität sind Positionen (richtige Antwort, Zuordnung, Level, Lösungsmarkierung) und werden vor dem Speichern geprüft. Zwischen Aktivitäten gibt es heute keine Verweise.
* Neuere `version` als bekannt wird mit dem Hinweis „L.E.O. aktualisieren oder neu exportieren lassen“ abgelehnt. Felder am Umschlag, die L.E.O. nicht kennt, werden nie gelesen.

## Regeln

1. **Positivliste statt Entfernen.** Export und Import bauen ein neues Objekt aus den erlaubten Feldern je Art. Unbekannte Felder (auch in Unterobjekten wie Fragen, Aufgaben, Level) landen nie in der Datei oder der Kopie und werden mit Feldnamen (nie Werten) gemeldet.
2. **Nichts still verloren.** Beim Export meldet `ausgelassen`: Einsatzverlauf (Anzahl Einsätze), Zeitstempel, Teameinteilung, Bezug einer Meinungslinie auf eine Vorher-Frage, unbekannte Felder. Mischreihenfolgen der Handys (`misch`) und Laufzeitnummern (`wk`) werden beim Spiel neu gebildet.
3. **Keine Personen.** Nie: Rundencodes, Tokens, Namen, Klassen, Gruppenbesetzungen, Noten, Antworten, Galerieabgaben, Kanban-Stände, Zugangsdaten, Nutzungszeitstempel. Es gibt keinen Backup-Export (dafür gibt es die Sicherung).
4. **Nur eingebettetes Material.** Bilder sind JPEG-Data-URLs (Signatur und Länge geprüft). Alles andere (Links in Texten, SVG, andere Data-URLs) wird nicht als Bild akzeptiert; L.E.O. lädt beim Import und in der Vorschau nichts nach.
5. **Alles oder nichts.** Fehler in einer Frage, Aufgabe oder Aktivität lehnen die ganze Datei mit Fundstelle ab. Es wird nichts überschrieben: Importierte Aktivitäten sind immer neue Einträge; ein gleicher Titel bekommt ` (2)`, ` (3)` …
6. **Lösungen sind enthalten.** Die Datei enthält richtige Antworten und Musterlösungen. Sie gehört an Kolleginnen, nicht an Klassen.
7. **Rechte.** Selbst geschriebene Texte und Bilder vor dem Weitergeben auf Namen von Schülerinnen und Schülern und auf Nutzungsrechte prüfen. L.E.O. kann das nicht erkennen.

## Oberfläche (E242)

* „Als Datei teilen“ an jeder Aktivität der Sammlung, „Aus Datei importieren“ in der Kopfzeile von „Neu vorbereiten“ (auch bei leerer Sammlung). Beides sind einfache Knöpfe, kein Pflichtschritt der Planung.
* Export: Auswahl (Einzelablauf zuerst, „Weitere Aktivitäten in dieselbe Datei legen“ für Mehrfachauswahl), Umfang, Hinweis auf enthaltene Lösungen, Liste „Nicht in der Datei“ mit dem, was in der Auswahl konkret weggelassen wurde, Hinweis auf Namen und Nutzungsrechte. Nicht teilbare Aktivitäten (z. B. ein Quiz ohne Fragen) werden mit Grund gemeldet.
* Import: Datei wählen oder hineinziehen, Prüfung, Vorschau mit Auswahl je Aktivität, Konflikthinweis („schon in deiner Sammlung“, „Titel gleichen Namens“), Liste der nicht übernommenen Angaben. Erst „In meine Sammlung übernehmen“ schreibt etwas; bei genau einer Aktivität öffnet sich die Kopie im Editor.
* Natives `<dialog>`: Escape bricht ab, der Hintergrund ist gesperrt, der Fokus kehrt zum Auslöser zurück. Lange Titel brechen um.
* Browserabnahme: `npm run teilen` (zwei getrennte Browserkontexte als Profile A und B, Download, Öffnen, Fehlerfälle, Mehrfachauswahl).

## Grenzen

* Gegen Manipulation der Datei schützt nur die Prüfung der Struktur; Inhalte sind Text und werden von der Oberfläche nie als HTML ausgewertet.
* Inhaltliche Gleichheit („gleicher Inhalt schon vorhanden“) wird nur bei Zeichen-für-Zeichen-Gleichheit erkannt.
* Methoden-Vorlagen, Stundenblätter, Materialien und Kann-Listen sind keine Aktivitäten der Sammlung und gehen nicht mit.
