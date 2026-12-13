# Prüfbericht Version 1.1

Geprüft am 12.12.2026 mit Chromium 158 (Playwright 1.63) unter Linux, automatisch mit `werkzeug/pruefen.cjs`, dazu Sichtprüfung der Bildschirmfotos. Ergebnis: **48 von 48 automatischen Prüfungen bestanden.**

## Was geprüft wurde
| Prüfung | Umfang | Ergebnis |
|---|---|---|
| Keine waagerechte Überbreite der Seite, keine Konsolenfehler | Arbeitsplatz, Tabelle, Bühne, Musterseite, Druck bei 320, 390, 768, 1024, 1366, 1920 px, hell und dunkel | bestanden |
| 200 % Zoom (1366 px Fenster) | alle fünf Vorlagen | bestanden |
| Kennzahlen bündig mit der Karte darüber, gleiche Ober-/Unterkanten | Arbeitsplatz bei 1024, 1366, 1920 px | bestanden |
| Bühne schmal: aktiver Reiter sichtbar, Wischhinweis, Zeitoptionen in einer Reihe, Start sichtbar | 390×844, 320×640, 740×360 (Handy quer) | bestanden |
| Tastatur in der Tabelle: Enter übernimmt und geht nach unten, Esc verwirft, Tab behält Wert, Dezimalkomma | Tabelle 1366×768 | bestanden |
| Fokussiertes Feld nicht vom festen Kopf/der festen Spalte verdeckt | Tabelle | bestanden |
| Sortieren setzt `aria-sort`; „Alle auswählen“ nimmt nur sichtbare Treffer | Tabelle | bestanden |
| Druck/PDF bei aktivem Dunkelmodus: hell, 4 Seiten (Bogen hoch, Übersicht quer, Kopf wiederholt) | Druck | bestanden, Seiten angesehen |
| Kontraste | 38 Farbpaare hell und dunkel, siehe `kontraste.md` | alle über Ziel |
| Tokens CSS = JSON | beide aus `werkzeug/erzeugen.mjs` erzeugt | gleich |

## Nicht oder nur teilweise geprüft
- **Safari, Firefox, echtes iPad/iPhone:** nicht geprüft, nur Chromium.
- **Kompletter Tastatur-Durchlauf aller Vorlagen:** nur die Tabelle automatisch; Musterseite und Arbeitsplatz nur stichprobenartig.
- **Screenreader:** nicht geprüft (nur Rollen und Beschriftungen im Code gesetzt).
- **Systemeinstellung „weniger Bewegung“:** per CSS umgesetzt, nicht im Browser umgeschaltet geprüft.
- **Bildschirmtastatur am Handy:** nicht geprüft.
- **Graustufendruck auf echtem Drucker:** nur PDF angesehen.
- **ZIP ohne Netzwerk:** Vorlagen laden nur lokale Dateien (keine externen Adressen im Paket); nicht in einem getrennten Netz getestet.
