# Eine Stunde mitnehmen

Am 31.12.2026 nach E317 freigegeben (E323). Vorher-Bilder mit Fantasiedaten, Entwürfe separat im Browser simuliert. Die Dialoge zeigen als Inhaltsbeispiel eine ausgefüllte Biologiestunde.

## L.E.O. · Stundenblatt

Vorher | Entwurf
---|---
![Stundenblatt](planung-vorher.png) | ![Für Leo Live](planung-entwurf.png)

Vor dem Speichern die Inhalte prüfen. Die Datei kann auf dem persönlichen IServ-Laufwerk abgelegt werden.

![Export](export-entwurf.png)

## Leo Live · Start

Vorher | Entwurf
---|---
![Start](live-vorher.png) | ![Stunde öffnen](live-entwurf.png)

Die Vorschau lässt sich abbrechen. Erst nach Bestätigung erscheint die Stunde auf der Startseite.

![Vorschau](vorschau-entwurf.png)

Die Aktivität lässt sich gezielt aufrufen. Die Sammlung bleibt unverändert.

![Geöffnete Stunde](stunde-entwurf.png)

## Technischer Stand

Die Bibliothek [stundendatei.ts](../../../app/src/lib/stundendatei.ts) und [Tests](../../../app/tests/stundendatei.test.ts) sind in PR #290 mit Stundenblatt und Live-Start verbunden. [Bedienung](../../LEO_LIVE.md#eine-stunde-mitnehmen-e323) und [Windows-Pilot](../../../windows/README.md). Die Prüfung auf echten Schulrechnern steht aus. Der bisherige [Austausch einzelner Aktivitäten](../../TEILEN.md) bleibt verfügbar.

- Eine Datei mit Endung `.leo-stunde` ist unverschlüsseltes UTF-8-JSON mit Kennung `leo-stunde`, Version 1 und maximal 4 MiB. Sie enthält Thema, Ziel, Tafelauftrag, maximal 50 Phasen und 50 Aktivitäten. Der Ablauf darf leer sein. Jede vorhandene Zeile mit Inhalt braucht gültige Minuten.
- Nur angehängte Aktivitäten einschließlich älterer Fragekopien werden nach den Inhaltsregeln von E241 übernommen. Die Kennungen a1, a2 usw. gelten nur innerhalb der Datei. `zuordnung` enthält pro Aktivität die Position ihrer Phase ab 0. Bei fehlendem oder mehrdeutigem Phasennamen steht dort null. Diese Aktivitäten separat aufführen. Fehlende Sammlungsverweise stoppen den Export.
- Kurs- und Personenlisten, Datum, Hausaufgaben, Notizen zum Lernstand, Ergebnisse, externe Materialien und Zugangsdaten haben keine Felder im Format. Eingebettete Bilder, Texte und Lösungen können trotzdem sensible Angaben enthalten. Vor Weitergabe alle Inhalte manuell prüfen.
- Der Lesetest ersetzt die laufende Stunde erst nach Bestätigung der aktuellen Vorschau. Ein Abbruch oder eine defekte Datei erhält die bisherige Stunde. Nach dem Schließen werden verspätete Dateizugriffe verworfen. Für die ausgewählte Aktivität entsteht eine unabhängige Arbeitskopie mit neuer Kennung. Keine automatische Übernahme in die Sammlung.

### Umsetzung mit Fantasiedaten

[Export](export-app.png) · [Vorschau](vorschau-app.png) · [Geöffnete Stunde](live-app.png)

Automatische Gegenprobe in `app/` mit `npm run build`, `npm run leolive` und `npm run stundentransfer`. Die Browserprofile teilen keine Daten und tauschen die heruntergeladene Datei aus.

### Abnahme auf zwei Rechnern

1. Mit Fantasiedaten auf Rechner A eine Stunde mit Quiz und eine ohne Handyaktivität auf dem persönlichen IServ-Laufwerk ablegen. Keine echte Klasse verwenden.
2. Unter demselben persönlichen Windows-Konto auf Rechner B die Vorschau öffnen, abbrechen und erneut öffnen. Unveränderte Sammlung und Reihenfolge der Phasen prüfen.
3. Ohne Netzwerk eine lokal verfügbare Kopie öffnen. Start einer Handyaktivität separat mit Schulbriefkasten prüfen. Während einer laufenden Runde darf eine andere Datei diese Runde nicht ersetzen.
4. Sperren, entsperren, Unterricht beenden und Windows-Konto wechseln. Keine alte Vorschau, Arbeitskopie oder fremde Stunde darf wieder erscheinen. Die Datei selbst bleibt auf dem persönlichen Laufwerk.
