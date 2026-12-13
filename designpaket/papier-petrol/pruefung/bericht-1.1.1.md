# Browserprüfung 1.1.1 · 12. Dezember 2026

Windows, Chrome 158.0.8127.108, automatisierte Browserläufe mit Playwright. Alle sechs HTML-Vorlagen wurden lokal geladen. Die zusätzlichen Regressionstests laufen mit abgeschaltetem Netzwerk und reduzierter Bewegung.

## Abdeckung

| Prüfung | Beobachtung |
|---|---|
| Breite des Dokuments und Fehlerkonsole | 320, 390, 768, 1024, 1366 und 1920 px, hell und dunkel. Kein horizontaler Seitenüberlauf. |
| Arbeitsplatz | Drei bündige Kennzahlen auf großen Bildschirmen. Leiste einklappen, Archiv-Tipp anzeigen, mit Escape ausblenden und wieder ausklappen. |
| Punktetabelle | Fokusprüfung am linken und rechten Innenrand der drei Eingaben der ersten Zeile, zusätzlich bei 660 und 720 px. Auf Desktopbreiten direktes Anklicken der Checkbox nach Eingabe sowie Umschalt+Tab, Escape, Enter, ungültige Zeichen, Null, Filtern und Sortieren. |
| Archiv | 390 und 1366 px. Suche, kombinierte Filter, Zurücksetzen, Tastatursortierung, Escape und Fokus-Rückgabe, Rechtsklick, Detailpanel und Markierung. |
| Bestehender Prüflauf | 55 zusammengefasste Prüfungen inklusive Bühnenansicht, Tabellensteuerung und PDF-Erzeugung. Vier PDF-Seiten. Zoom wird über halbe Layoutbreite und doppelte Pixeldichte angenähert. |
| Farben | Alle 38 berechneten Farbpaare erfüllen die im Bericht angegebenen Ziele. Keine vollständige Prüfung der Barrierefreiheit. |

## Nachvollziehen

Im Paketordner mit installiertem Playwright für Python und Chrome das Kommando **python werkzeug/regression.py** ausführen. Für den zweiten Lauf mit Node und dem Paket playwright **node werkzeug/pruefen.cjs --chrome** verwenden. Ohne --chrome verwendet der Node-Test das Playwright-Chromium. Hier wurde das Node-Modul aus der lokalen Playwright-Installation für Python eingebunden. Die Vorlagen selbst brauchen keine dieser Abhängigkeiten.

Die 13 PNGs unter bilder zeigen echte Browseraufnahmen. Vorher bezieht sich auf 1.1, nachher auf 1.1.1. In der Tabelle ist jeweils A3 der ersten Zeile nach zweimal Tab fokussiert. Die Bühne ist zum Vergleich enthalten. Die neue Archivansicht hat kein Vorgängerbild.

## Grenzen

Keine Tests auf realer Mobilhardware, mit Bildschirmtastatur, Screenreader, Firefox oder Safari. Keine manuelle Vollprüfung aller Zoom- und Druckvarianten. Die Demodaten bleiben nur in der geöffneten Seite. Bestehende illustrative Aktionen wie Mailversand sind nicht an Dienste angeschlossen. Die Präsentation ist ein Designpaket, keine produktive Schulverwaltung.
