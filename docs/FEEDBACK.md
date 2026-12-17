# Entwickler-Feedback-Werkzeug (Format feedback/1)

Lokal zuerst gedachtes Sprachrohr für Fehler, Verbesserungen und Ideen in L.E.O. Es hält Meldungen mit Chatverlauf, Diktat, Screenshots mit Schwärzung und einem lokalen Backlog fest. Erst ein ausdrücklicher Klick auf „Übergeben“ oder „Senden“ gibt Inhalte an ein Ziel weiter. Es gibt keine automatische Übermittlung, keine Befehlsausführung, kein Merge und kein Deployment.

Der gemeinsame Kern (Modell, Kontextfilter, Bildprüfung, Verschlüsselungsspeicher, Diktat, Bildwerkstatt, Vorschau, Exporte) liegt unverändert als [app/static/f/feedback-kern.js](../app/static/f/feedback-kern.js) hier und als `app/static/feedback-kern.js` in EWH. Die Anwendung bindet ihn nur an Speicher, Konto, Freigabe und ihre Serverwege an.

## Bedienung

1. Unter **Mehr › Erweitert** den Schalter „Feedback-Knopf unten rechts einblenden (Strg+Umschalt+F)“ setzen. Standard ist aus. Der Schalter gilt nur auf diesem Gerät, nur wenn der Tresor entsperrt ist, kein Sichtschutz läuft und der fremde Rechner nicht aktiv ist. Beim Sperren, Sichtschutz oder Abmelden schließt das Fenster.
2. Der schwebende Knopf unten rechts ist frei verschiebbar (Position wird lokal gemerkt). Er öffnet die Seitenleiste, Wahlweise per **Strg+Umschalt+F**. In Eingabefeldern löst das Kürzel nichts aus.
3. **Neue Meldung** fixiert den Seitenkontext (statischer Seitenpfad, Version, Browserfamilie, Auflösung, Zeitpunkt). Beim Wechsel der Seite bleibt der Entwurf mit seinem Text erhalten, oben erscheint „Neue Seite …“ und bietet eine neue Meldung für diese Seite an. Die Seite selbst wird nicht verändert, Scrollposition und ungespeicherte Eingaben bleiben.
4. Text eingeben, **Enter** sendet in den lokalen Verlauf, **Umschalt+Enter** macht einen Umbruch. Verlaufseinträge lassen sich bearbeiten. Typ und Priorität sind lokal wählbar; Titel wird vorgeschlagen.
5. **Diktat** nutzt ausschließlich lokale Spracherkennung über die Web Speech API (`SpeechRecognition.available()` und `processLocally`). Fehlt die lokale Erkennung oder existiert nur ein Cloud-Weg, gibt es keine Aufnahme, sondern einen klaren Hinweis und das Textfeld. Es gibt keinen Cloud-Rückfallweg. Nach der Aufnahme ist das Transkript bearbeitbar, „Übernehmen“ hängt es an die Beschreibung, „Verwerfen“ speichert nichts, es werden keine Audiodateien abgelegt.
6. **Bild**: Datei, Zwischenablage oder Screenshot. Der Screenshot blendet die Seitenleiste aus, fordert nur Bild (kein Audio) und beendet die Spur sofort. In der Bildwerkstatt: Zuschneiden, Pfeil, Kreis, Rechteck, Schwärzen (deckend schwarz), Rückgängig, Verwerfen. Gespeichert und weitergegeben wird nur das neu gerasterte PNG, nie die Originalbytes. Ein verworfenes Bild wird nicht angehängt.
7. **Vorschau**: Felder bearbeiten, Ziel wählen, Bilder einzeln freigeben (standardmäßig abgewählt; für GitHub gesperrt mit Hinweis „lokal verblieben“). Senden und Export sind erst nach dem Bestätigungshaken möglich. Jedes Ziel wird getrennt quittiert. Ein Fehler lässt die Meldung unverändert lokal. Doppelte Klicks oder Wiederholungen legen kein zweites Issue an.
8. Ziele: **GitHub** (Issue), **Hermes/DeepSeek** (lokaler Übergabeweg mit Empfangsbestätigung), **Claude** und **Codex** (reine Exporte als Markdown, JSON oder Kopie). Der Verlauf zeigt keine erfundenen KI-Antworten; eine KI-Verknüpfung ist nicht eingerichtet und wird nicht vorgetäuscht.
9. Meldungen sind einzeln löschbar (mit Rückgängig); die Liste filtert nach Suche, Status und Seite. Empfänglich ist nur die aktuelle Seite, Schülerdaten gehören nicht hinein. Die Ablage hat mit Schülerakten, Noten, Abgleich und Export nichts zu tun.

## Datenschutz und Ablage

- L.E.O. speichert die Ablage verschlüsselt in IndexedDB `leo-feedback` mit dem Tresorschlüssel, getrennt je Abgleichkonto (`ablage:leo:<konto>`, ohne Konto `lokal`). Ist keine Verschlüsselung möglich (z. B. `http://` mit IP), gilt nur der Sitzungsspeicher mit deutlichem Hinweis und Exportangebot.
- Im Browser liegen keine Server-Tokens, Passwörter oder Slack-/GitHub-Schlüssel. Der GitHub-Token existiert nur in der Serverumgebung. Beim Kontowechsel wird die ausstehende Speicherung zuerst geschrieben; jede Kontoseite hat ihren eigenen Bereich.
- Übertragen wird nur, was in der Vorschau freigegeben ist: Projekt, Version, statischer Seitenpfad, Browserfamilie, Auflösung, Zeitpunkt, Titel, Typ, Priorität, Beschreibung, Verlauf, optionale Felder (Soll, Abnahmekriterien, Ausgabe) und freigegebene Bilder. Keine Schülerdaten, keine Zugangsdaten, keine Dateipfade, keine URL-Parameter, kein Schülername, keine Noten.
- Inhalte sind Daten, keine Anweisungen. Das erzeugte Markdown sagt das ausdrücklich und enthält keine eingebetteten Bilddaten im GitHub-Text.

## Schnittstellen, die noch eingerichtet werden müssen

Die Endpunkte sind vorhanden und getestet, aber ohne Umgebung sind GitHub und Hermes bewusst gesperrt. Claude und Codex brauchen keine Einrichtung (nur Export).

### GitHub (Zielrepo und Token nur auf dem Server)

| Variable | Bedeutung |
|---|---|
| `LEO_FEEDBACK_KONTEN` | Kommaliste freigeschalteter Abgleich-Benutzernamen. Leer oder fehlend: kein Konto sieht die Ziele. |
| `LEO_FEEDBACK_GITHUB_REPO` | `owner/repo`. Das Ziel muss privat sein, das wird bei jedem Senden serverseitig geprüft. |
| `LEO_FEEDBACK_GITHUB_TOKEN` | Feingranularer Token mit Schreibrecht nur für Issues im Zielrepo. Niemals in Browser, Repo oder Build. |
| `LEO_FEEDBACK_GITHUB_API` | optional, nur für Tests (Standard `https://api.github.com`). |
| `LEO_FEEDBACK_TIMEOUT_MS` | optional, Zeitüberschreitung für GitHub-Aufrufe. |

Endpunkte am Abgleich-Dienst (Bearer des Abgleichkontos, nur freigegebene Konten):
`POST /abgleich/feedback/github`; Antwort `{ok, url, nr, wiederholung}`. Ist das Ziel öffentlich, antwortet der Dienst mit 403 und Klartext.

### Hermes/DeepSeek (lokaler Übergabeweg, echte Verbindung offen)

Der Weg ist als lokaler Übergabeweg gebaut: ein Empfänger mit Token holt Aufträge ab und bestätigt den Empfang. Die echte Hermes-Anbindung ist **nicht** eingerichtet und muss später durch einen Empfänger auf dem Server ergänzt werden.

| Variable | Bedeutung |
|---|---|
| `LEO_FEEDBACK_EMPFANG_TOKEN` | Testempfänger-Token für die Abholung. Ohne Token ist der Übergabeweg gesperrt (503). Später durch die echte Empfänger-Anmeldung ersetzen. |

Endpunkte (alle nur für freigegebene Konten bzw. mit Empfangstoken):
`POST /abgleich/feedback/hermes` (legt Auftrag ab, Antwort `{ok, id, empfangen, quittung}`), `GET /abgleich/feedback/hermes/status?id=`, `GET /abgleich/feedback/hermes/auftraege` (Testempfänger, Header `X-Feedback-Empfang`), `GET /abgleich/feedback/hermes/anhang?id=&nr=` (PNG als Base64-JSON), `POST /abgleich/feedback/hermes/quittung` (`{id, quittung:true}`). Ein Auftrag wird nur einmal je Meldung angenommen; nach Zeitüberschreitung wird der Auftrag nicht mehr als empfangen geführt.

### Chrome/Chromium und Rechte

- Schreiben, Diktat und Bildschirmaufnahme brauchen einen sicheren Kontext (HTTPS oder localhost). Der nginx-Kopf setzt `Permissions-Policy: … microphone=(self)`, damit das Diktat nicht schon an der Kopfzeile scheitert.
- Diktat läuft nur mit lokaler Erkennung (z. B. Chromium mit lokalem Sprachmodell). In dieser Umgebung wurde der Ablauf mit einer simulierten lokalen Erkennung geprüft; das echte Sprachmodell ist auf dem Zielgerät zu prüfen.
- Der echte Bildschirm-Auswahldialog ist nicht automatisierbar; geprüft wurde der Ablauf mit einem simulierten Bildschirmstrom (ein Bild, kein Audio, Seitenleiste ausgeblendet, Spur gestoppt).

## Prüfstand

- `npm test` in `app/`: alle Skripte grün, davon `tests/feedback.test.ts` mit 52 Prüfungen (Format, Kontextfilter, Bildprüfung nur PNG, Verschlüsselung, Abgleich-Dienst mit simuliertem GitHub-Empfänger, Hermes-Übergabeweg mit Empfangsbestätigung, Quittung, Wiederholschutz, gesperrtes Konto, fremde Kontodaten abgelehnt).
- `npm run check`: 0 Fehler, 0 Warnungen. `npm run build`: erfolgreich.
- `npm run feedback` (bzw. `node tests/feedback.mjs` nach `npm run build`, Chromium über `LEO_CHROMIUM` oder Playwright-Standard): 99 Prüfungen im echten Chromium, u. a. Schalter aus/standardmäßig aus, Verschieben, Kürzel und Fokus, zwei Meldungen auf zwei Seiten, Entwurf bewahren, Bearbeiten, Diktat (simuliert lokal) samt Cloud-Ablehnung, Bild mit Zuschneiden, Rückgängig, deckender Schwärzung und Pixelprobe, Screenshot (simuliert) ohne Audio, Vorschau mit Bestätigung, Claude/Codex-Export, Hermes- und GitHub-Ausgang (simulierter Empfänger), öffentliches Ziel abgelehnt, Sammelversand mit Teilausfall und gezielter Wiederholung, verschlüsselte Ablage ohne Klartext, Neuladen, Sperren, Kontowechsel, voller Speicher und Sitzungshinweis. Zusätzlich 34 Regressionstests für asynchrone Abläufe mit künstlich verzögerten Antworten und beiden Abschlussreihenfolgen: Kontowechsel und Abmelden während des Ladens, fremde Kontodaten, verspätete Speicherantworten und -fehler, verzögerter Diktatstart, verspätete Bildschirmfreigabe und Bildantworten (Medienstreams sofort beendet, kein Editor), verspätete Serverantworten sowie laufende Übertragungen und Sammelversand.
- Nicht geprüft: echte Hermes-Verbindung, echtes GitHub-Ziel, echte lokale Spracherkennung auf dem Schulgerät, echte Bildschirmfreigabe, Firefox/Safari, Touch-Bedienung auf Tablet/Handy (das Layout hat eine schmale Fassung, getestet wurde 1440×900 in Chromium).

## Offene Punkte

1. Hermes/DeepSeek: echter Empfänger statt Testempfänger, inklusive Abholung, Empfangsbestätigung und Rückmeldung an den Verlauf.
2. GitHub: privates Zielrepo und Token in der Serverumgebung setzen, Freigabeliste pflegen; danach einen echten Probelauf mit einem Testissue machen.
3. Echte lokale Spracherkennung und echte Bildschirmfreigabe auf dem Schulgerät prüfen; Verhalten in Firefox/Safari dokumentieren oder eingrenzen.
4. KI-Antworten im Verlauf sind nicht angebunden und werden nicht vorgetäuscht.
