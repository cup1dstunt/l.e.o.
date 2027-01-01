# Aktivitäten finden · Sammlung und Schnellstart

E325 · Beide Entwürfe nach E317 am 01.01.2027 für L.E.O. und Leo Live freigegeben. Links echte Ansichten von Leo Live auf Stand 7712031, rechts separat simulierte Entwürfe im selben Testprofil bei 1366 × 900. Die gemeinsamen Komponenten werden auch in L.E.O. verwendet.

## 1 · Sammlung

Vorher | Entwurf
---|---
![PowerPoint suchen](sammlung-vorher.png) | ![Galerie direkt unter der Suche](sammlung-entwurf.png)
![PowerPoint und fünf Minuten](leer-vorher.png) | ![Kein Treffer, Filter zurücksetzen](leer-entwurf.png)

- **PowerPoint** führt direkt zur Galerie. Der Treffer erklärt, was die Klasse abgeben kann und wann die Ergebnisse sichtbar werden. Über **Beispiele & Probelauf** öffnet sich die bestehende Hilfekarte. **Galerie erstellen** führt in den Editor.
- Bei mehreren Treffern erscheinen bis zu drei Vorschläge direkt unter der Suche. Alle Treffer sind zusätzlich an ihren Kacheln markiert. Die sechs Gruppen und die Reihenfolge der Kacheln darunter bleiben erhalten. Die Eingabetaste fokussiert weiterhin eine passende Kachel.
- Zeit, Ziel und Sozialform gelten auch für Treffer. Passt kein Format, kann die Lehrkraft Suche und Filter gemeinsam zurücksetzen. Das Angebot ohne Handys bleibt separat.

## 2 · Schnellstart

Vorher | Entwurf
---|---
![Bisherige Auswahl](schnell-vorher.png) | ![Freiwillige Suche über den gewohnten Arten](schnell-entwurf.png)
![Galerie ist eingeklappt](schnell-vorher.png) | ![Suche nach Galerie](schnell-treffer.png)

- Ohne Eingabe bleiben Direktwahl und Fragezeichen verfügbar. Die Suche findet auch die eingeklappten Arten. Sie ändert keine persönlichen Einstellungen.
- Während der Suche ist der bisherige Editor ausgeblendet. **Zurück zur Auswahl** oder Escape erhält die Eingaben. **Galerie wählen** öffnet die Texteingabe. Es startet keine Runde.
- Im Schnellstart sind nur Textabgaben möglich. Bilder und Dateien erfordern die vorbereitete Galerie in der Sammlung. „PowerPoint“ und „PDF“ sind deshalb nur in der Sammlung Suchbegriffe für die Galerie.

## Umsetzung in beiden Ausgaben

Aufnahmen aus den gebauten Apps mit Testprofilen bei 1366 × 900. Im Schnellstart wurde die Texteingabe vor dem Suchen ausgefüllt. Der Browser prüft, dass der Entwurf nach Escape und nach „Zurück zur Auswahl“ erhalten bleibt.

Ansicht | L.E.O. | Leo Live
---|---|---
PowerPoint suchen | [Sammlung](build-sammlung.png) | [Sammlung](build-live-sammlung.png)
Kein Treffer im Zeitfilter | [Filter zurücksetzen](build-leer.png) | [Filter zurücksetzen](build-live-leer.png)
Schnellstart | [Direktwahl](build-schnell.png) | [Direktwahl](build-live-schnell.png)
Eingeklappte Galerie finden | [Treffer](build-treffer.png) | [Treffer](build-live-treffer.png)

Wiederholen in `app/` mit `npm run build`, `npm run leolive` und `npm run formatsuche`. Die Tests prüfen auch den Galerie-Probelauf, den Editor, die Tastaturauswahl und den Schnellstart bei 390, 768 und 1366 Pixeln.
