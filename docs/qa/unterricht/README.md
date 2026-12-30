# Unterricht in L.E.O. · Stand der Umsetzung

30.12.2026 · [Abgenommene Entwürfe mit Vorher-Bildern](https://github.com/cup1dstunt/l.e.o./blob/d61ba6b3d22574eda5b0bdc469e5e61692b491c0/docs/konzept/ui-abnahme/README.md) · E321 · Produktstand `657a2b2`

Konstantin hat Codex nach Durchsicht der Bildpaare mit der Umsetzung einschließlich der besprochenen Korrekturen beauftragt. Die folgenden Aufnahmen zeigen die laufende Anwendung. Die Abnahme der Umsetzung und der Test an echten Geräten stehen aus.

## Unterschiede zum Entwurf

- Heute wertet ein Thema auf dem Stundenblatt oder in der Reihe als vorhanden. „Ansehen“ und „Vorbereiten“ öffnen das Stundenblatt des jeweiligen Blocks. Die Kachel für die Folgestunde zeigt die vorhandene Vorbereitung. Ablauf und Material sind freiwillig.
- Die Fortsetzung zeigt den tatsächlichen Phasenstand. „Steht heute vorn“ erscheint nur, wenn der verknüpfte Ablauf weiterhin mit den übernommenen Phasen beginnt. Die Aufnahme verwendet dafür eine ergänzte synthetische Momentaufnahme. Bei älteren Daten entfallen die Häkchen.
- Die Abschlusskarte hält Stand, Hausaufgabe und Merker bis zur Bestätigung im Entwurf. „Ohne Übernahme fertig“ speichert diesen Stand ohne Planverschiebung. Bei „Nichts davon“ kann die komplette Planung wie bisher nachrücken. Die Namen ohne Bewertung lassen sich aufklappen.
- Die Sammlung nutzt native Auswahllisten für Tastatur und Touch. „Bis 5 Min.“ zählt die obere Zeitangabe. Bei unbekannter Dauer entfällt das Format im Zeitfilter. Die fünf kurzen Angebote ohne Handy enthalten zusätzlich die Kartenabfrage. Zeit, Ziel und Sozialform sind redaktionelle Richtwerte. Die Tafel zeigt den gewählten Auftrag ohne Klassenbezug.
- Die Hilfe in der Sammlung öffnet ein bearbeitbares Beispiel oder einen Probelauf. „Vorbereiten und Ergebnis“ enthält auch die bisherigen Beispiele. Die übrigen Hilfen im Editor und in der Stunde bleiben unverändert.

## Echte Ansichten

Desktop mit 1440 × 900 und Tablet mit 1024 × 768 CSS-Pixeln, jeweils doppelte Pixeldichte. Die Bilder lassen sich einzeln öffnen.

| Desktop | Tablet |
|---|---|
| 1a · Heute [![1a · Heute, desktop](bilder/heute-laeuft-desktop.png)](bilder/heute-laeuft-desktop.png) | 1a · Heute [![1a · Heute, tablet](bilder/heute-laeuft-tablet.png)](bilder/heute-laeuft-tablet.png) |
| 1b · Nächster Unterrichtstag [![1b · Nächster Unterrichtstag, desktop](bilder/heute-frei-desktop.png)](bilder/heute-frei-desktop.png) | 1b · Nächster Unterrichtstag [![1b · Nächster Unterrichtstag, tablet](bilder/heute-frei-tablet.png)](bilder/heute-frei-tablet.png) |
| 2a · Fortsetzen [![2a · Fortsetzen, desktop](bilder/fortsetzen-desktop.png)](bilder/fortsetzen-desktop.png) | 2a · Fortsetzen [![2a · Fortsetzen, tablet](bilder/fortsetzen-tablet.png)](bilder/fortsetzen-tablet.png) |
| 2b · Abschließen [![2b · Abschließen, desktop](bilder/abschliessen-desktop.png)](bilder/abschliessen-desktop.png) | 2b · Abschließen [![2b · Abschließen, tablet](bilder/abschliessen-tablet.png)](bilder/abschliessen-tablet.png) |
| 3a · Methodensammlung [![3a · Methodensammlung, desktop](bilder/sammlung-desktop.png)](bilder/sammlung-desktop.png) | 3a · Methodensammlung [![3a · Methodensammlung, tablet](bilder/sammlung-tablet.png)](bilder/sammlung-tablet.png) |
| 3b · Zeitfilter [![3b · Zeitfilter, desktop](bilder/sammlung-zeit-desktop.png)](bilder/sammlung-zeit-desktop.png) | 3b · Zeitfilter [![3b · Zeitfilter, tablet](bilder/sammlung-zeit-tablet.png)](bilder/sammlung-zeit-tablet.png) |
| 3c · Ohne Handys [![3c · Ohne Handys, desktop](bilder/sammlung-ohne-handys-desktop.png)](bilder/sammlung-ohne-handys-desktop.png) | 3c · Ohne Handys [![3c · Ohne Handys, tablet](bilder/sammlung-ohne-handys-tablet.png)](bilder/sammlung-ohne-handys-tablet.png) |
| 3d · Galerie [![3d · Galerie, desktop](bilder/sammlung-hilfe-desktop.png)](bilder/sammlung-hilfe-desktop.png) | 3d · Galerie [![3d · Galerie, tablet](bilder/sammlung-hilfe-tablet.png)](bilder/sammlung-hilfe-tablet.png) |

## Wiederholen

In `app/` zuerst `npm run build` ausführen. Anschließend aus dem Projektstamm `node docs/qa/unterricht/pruefen.mjs` starten. Bei Bedarf den lokalen Chromium-Pfad über `LEO_CHROMIUM` angeben. Der [Browser-Test](pruefen.mjs) basiert auf dem Testprofil aus #279 und erzeugt die Aufnahmen erneut. Die regulären Tests für Planung, Stundenstand und Hilfebeispiele laufen mit `npm test`.

## Prüfergebnisse

- `657a2b2` · Build, Svelte-Check und [gezielter Browser-Test](pruefen.mjs) erfolgreich. Kein seitlicher Überlauf in den 16 Aufnahmen, keine Überdeckung der Abschlussaktionen durch die Schnellnotiz. Abbruch, Übernahme, Rückgängig, erneute Übernahme und anschließende Folgestunde geprüft. Die offene Phase erscheint genau einmal. Auch die Gegenprobe ohne Folgetermin bestand.
- `0e19d05` · Reguläre Tests erfolgreich. Der Fantasieklassen-Test meldet wie vor der Änderung zwei Befunde zu Stammdaten GH und schmalen Gängen B3.
- Während der Entwicklung liefen der Browser-Rundgang mit 195 Seitenaufrufen und der Zwei-Geräte-Abgleich mit 96 Prüfungen fehlerfrei. Beide Läufe begannen vor den letzten Anpassungen. Der Geräteabgleich ist ein allgemeiner Regressionstest. Ein gleichzeitiger Abschluss derselben Stunde auf zwei Geräten wurde nicht separat geprüft.
