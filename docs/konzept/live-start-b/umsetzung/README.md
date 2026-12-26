# Leo Live · Startvariante B im Produkt

Umsetzung zu E318, Version 0.77. Freigegeben von Konstantin am 26.12.2026 anhand der [Entwürfe in PR #271](https://github.com/cup1dstunt/l.e.o./pull/271). Die Bilder zeigen das gebaute Leo Live im simulierten Chromium mit erfundenen Daten. Der Raumcode ist im Bild durch `000 000` ersetzt.

| Zustand | Full HD | 4K |
|---|---|---|
| Ohne Schulcode | [![ohne](ohne-1920.png)](ohne-1920.png) | [![ohne](ohne-3840.png)](ohne-3840.png) |
| Briefkasten eingerichtet | [![bereit](bereit-1920.png)](bereit-1920.png) | [![bereit](bereit-3840.png)](bereit-3840.png) |
| Runde läuft | [![laeuft](laeuft-1920.png)](laeuft-1920.png) | [![laeuft](laeuft-3840.png)](laeuft-3840.png) |
| Unterricht beenden, aufgeklappt | [![ende](ende-1920.png)](ende-1920.png) | [![ende](ende-3840.png)](ende-3840.png) |
| Beendet | [![beendet](beendet-1920.png)](beendet-1920.png) | [![beendet](beendet-3840.png)](beendet-3840.png) |

**Übrige Seiten in 4K:** [Anmelden](4k-anmelden.png) · [Jetzt starten](4k-jetzt-starten.png) · [Sammlung](4k-sammlung.png) · [Entscheidungsgeschichte](4k-geschichte.png) · [Schreibtrainer](4k-schreibtrainer.png) · [Sprechkarten](4k-sprechkarten.png) · [Methoden](4k-methoden.png) · [Zufall und Gruppen](4k-gruppen.png) · [Mehr](4k-mehr.png)

## Abweichungen vom Entwurf, bitte ansehen

- **Handy:** Der Entwurf zeigte keine Handybreite. [So sieht es dort aus](handy-390.png): eine Spalte, ohne Uhr und ohne den Hinweis auf „Sperren“, weil „Sperren“ dort nicht in der Leiste steht.
- **Fremder Rechner:** Statt „Bleibt“ steht dort „Danach wirst du abgemeldet …“. Der Aufklapper erscheint immer, weil alles vom Gerät gelöscht wird. [Bild](fremd-1440.png)
- **Runde ohne Antworten:** Auch dann klappt der Bereich erst auf, nur ohne PDF-Knopf. Sonst würde ein versehentlicher Tipp eine gerade gestartete Runde beenden.
- **Leere Sammlung:** Unter „Vorbereitet“ steht dann „Noch nichts in deiner Sammlung“ mit dem Knopf „Vorbereiten“.

## Neu erzeugen

Der Aufruf steht oben in [bilder.mjs](bilder.mjs). Das Skript prüft dabei Überlauf, Tippziele und Kontrast (axe). Die Abläufe prüft `npm run leolive`.
