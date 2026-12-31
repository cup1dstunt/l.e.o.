# Unterricht durchführen · freiwillige Begleitung

E324 · Alle hier gezeigten Entwürfe wurden am 31.12.2026 nach E317 zur Umsetzung freigegeben. [Bedienung](../../LEO_LIVE.md#freiwillige-begleitung-e324). Ausgangsstand aus PR #290, Commit `30a38d2`. Alle Beispiele verwenden Fantasiedaten.

## Ohne Planung bleibt der Einstieg gleich

Für Umfrage, Quiz, Methoden und Tafel bleiben die bisherigen Direktwege erhalten. Wer spontan unterrichtet, braucht weder eine Stundendatei noch Phasen, Timer oder eine Abschlussmeldung. Handyteilnahme braucht wie bisher einen eingerichteten Briefkasten.

![Unveränderter Start](spontan.png)

## Mit einer geöffneten Stunde

Vorher | Entwurf
---|---
![Geöffnete Stunde](plan-vorher.png) | ![Zwei freiwillige Aktionen](plan-entwurf.png)
![Geöffnete Stunde](plan-vorher.png) | ![Begleitung nach ausdrücklichem Start](aktiv-entwurf.png)

- **Auftrag an die Tafel** erscheint nur bei vorhandenem Tafelauftrag. Alle Aktivitäten bleiben direkt erreichbar.
- **Ablauf begleiten** steht nur bei vorhandenen Phasen bereit. Die Häkchen setzt die Lehrkraft selbst. Sie kann beliebige Schritte auslassen und zurückspringen.
- **Timer starten** ist ein eigener Schritt. Ein neuer Timer ersetzt den alten. Pause, Fortsetzen und zwei zusätzliche Minuten sind möglich. Bei null bleibt die Anzeige stehen. Keine automatische Bewertung, kein Wechsel, kein Ton.
- **Begleitung aus** stoppt die Uhr und klappt die Zusatzfunktionen ein. Die Häkchen bleiben bis zum Schließen der Stunde verfügbar.

## Tafelauftrag

Der bisherige Einstieg ist die geöffnete Stunde. Auf der Tafel erscheinen nur der Auftrag, gegebenenfalls die gewählte Phase mit Zeit sowie die passenden Aktionen. Die Aktivität führt zur Vorbereitung im Schnellstart. Erst dort startet die Runde.

Auflösung | Vorher | Entwurf
---|---|---
Full HD | ![Plan](tafel-1080-vorher.png) | ![Tafelauftrag](tafel-1080-entwurf.png)
4K | ![Plan](tafel-2160-vorher.png) | ![Tafelauftrag](tafel-2160-entwurf.png)

## Freiwilliger Rückweg nach L.E.O.

Vorher | Entwurf
---|---
![Startpunkt in Live](plan-vorher.png) | ![Rückmeldung prüfen und speichern](ende-entwurf.png)
![Stundenblatt unten](blatt-vorher.png) | ![Live-Rückmeldung wählen](blatt-entwurf.png)
![Stundenblatt unten](blatt-vorher.png) | ![Ziel und Stand prüfen](uebernahme-entwurf.png)

Vor dem Unterrichtsende kann die Lehrkraft eine separate, unverschlüsselte Datei mit Thema, Phasentiteln, geplanten Minuten und Häkchen speichern. Freitexte vorher auf persönliche Angaben prüfen. Ohne Export bleibt der bisherige Unterrichtsabschluss unverändert.

In L.E.O. wählt die Lehrkraft selbst das Stundenblatt. Thema und Ablauf müssen übereinstimmen. Identische Parallelstunden lassen sich damit nicht unterscheiden, daher die Klasse in der Vorschau prüfen. Erst nach Bestätigung wird der Stand ergänzt. Keine automatische Übernahme von Ergebnissen, kein Verschieben in die nächste Stunde.

## Umsetzung in der App

[Begleitung](begleitung-app.png) · [Tafel Full HD](tafel-1080-app.png) · [Tafel 4K](tafel-2160-app.png) · [Rückmeldung speichern](rueckgabe-app.png) · [Stand ergänzen](uebernahme-app.png)

Die Bilder stammen aus zwei getrennten Chromium-Profilen mit Fantasiedaten. Die Tafel nutzt die Bildschirmfläche direkt, ohne zusätzliche Vergrößerung der Live-Navigation. Der Test prüft die Bildschirmgrenzen, die Bedienung der Pause bei 4K und die Rückkehr aus dem Schnellstart. Für die Wiederholung im Verzeichnis `app/` zuerst `npm run build` und `npm run leolive` ausführen, anschließend `npm run stundentransfer`. Die Darstellung am physischen Schulgerät bleibt zu prüfen.
