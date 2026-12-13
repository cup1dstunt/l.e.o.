# Kontrastprüfung Version 1.1.2 (WCAG 2.1)

**Methode:** Kontrastverhältnis nach WCAG 2.1 (relative Leuchtdichte, sRGB), berechnet von `werkzeug/erzeugen.mjs` aus den Token-Werten in `tokens.json`. Geprüft sind die Farbpaare, die in den Bausteinen tatsächlich aufeinandertreffen (Komponente → Vordergrund auf Hintergrund). Schrift braucht 4,5:1 (auch kleine fette Schrift), Grafik mit Bedeutung (Feldrahmen, Symbole, Fokus) 3:1. Halbtransparente Flächen und Schatten sind nicht berechnet.

| Paar | Hell | Dunkel | Ziel |
|---|---|---|---|
| Haupttext auf Papier (`tinte` auf `papier`) | 14,61 | 14,81 | 4,5 |
| Haupttext auf Karte (`tinte` auf `karte`) | 16,20 | 13,46 | 4,5 |
| Nebentext auf Papier (`leise` auf `papier`) | 5,40 | 7,50 | 4,5 |
| Nebentext auf Karte (`leise` auf `karte`) | 5,98 | 6,82 | 4,5 |
| Nebentext auf Akzent-hell (`leise` auf `petrol-100`) | 5,05 | 5,56 | 4,5 |
| Berechneter Wert (`berechnet` auf `karte`) | 7,96 | 8,72 | 4,5 |
| Akzent als Schrift (Links, Zweitknopf-Rand) (`petrol-600` auf `karte`) | 7,34 | 6,08 | 4,5 |
| Zweitknopf-Schrift auf Akzent-Fläche (`petrol-700` auf `petrol-50`) | 8,88 | 8,21 | 4,5 |
| Schrift auf Hauptknopf (`auf-akzent` auf `petrol-600`) | 7,34 | 6,69 | 4,5 |
| Akzent auf Akzent-hell (gewählte Pille, fett) (`petrol-600` auf `petrol-100`) | 6,19 | 4,96 | 3 |
| Warnung als Schrift (`warnung` auf `karte`) | 5,95 | 6,03 | 4,5 |
| Warnung auf Warnfläche (`warnung` auf `warnung-hell`) | 5,10 | 5,38 | 4,5 |
| Hinweis-Schrift (`stern-text` auf `karte`) | 5,59 | 8,23 | 4,5 |
| Hinweis auf Hinweisfläche (`stern-text` auf `stern-hell`) | 5,27 | 6,44 | 4,5 |
| Positiv als Schrift (`gut` auf `karte`) | 5,25 | 8,06 | 4,5 |
| Positiv auf Positivfläche (`gut` auf `gut-hell`) | 4,51 | 6,70 | 4,5 |
| Symbole/Pfeile in Akzent-leise (Grafik, 3:1) (`petrol-400` auf `karte`) | 3,30 | 3,20 | 3 |
| Fokusring auf Papier (Grafik, 3:1) (`petrol-600` auf `papier`) | 6,61 | 6,69 | 3 |
| Text in markierter Zeile (`tinte` auf `auswahl`) | 14,97 | 10,18 | 4,5 |
| Feldrahmen auf Karte (Grafik, 3:1) (`feld-rand` auf `karte`) | 3,67 | 4,44 | 3 |
| Feldrahmen auf Papier (Grafik, 3:1) (`feld-rand` auf `papier`) | 3,31 | 4,88 | 3 |
| Feldrahmen in markierter Tabellenzeile (`feld-rand` auf `auswahl`) | 3,39 | 3,36 | 3 |
| Feldrahmen in Tabellen-Kopf/Fläche (`feld-rand` auf `flaeche-leise`) | 3,52 | 4,13 | 3 |
| Interaktive Symbole (Winkel, Listensymbole) (`akzent-symbol:petrol-500` auf `karte`) | 4,62 | 4,65 | 3 |
| Interaktive Symbole auf Papier (`akzent-symbol:petrol-500` auf `papier`) | 4,16 | 5,11 | 3 |
| Nebentext in markierter Zeile (`leise` auf `auswahl`) | 5,53 | 5,15 | 4,5 |
| Tabellenkopf-Schrift (`leise` auf `flaeche-leise`) | 5,73 | 6,34 | 4,5 |
| Text in schreibgeschütztem Feld (`leise` auf `gesperrt`) | 5,30 | 6,34 | 4,5 |
| Berechneter Wert in markierter Zeile (`berechnet` auf `auswahl`) | 7,35 | 6,59 | 4,5 |
| Warnwert in markierter Zeile (`warnung` auf `auswahl`) | 5,49 | 4,56 | 4,5 |
| Akzent-Schrift im Tabellenkopf (Sortierung) (`petrol-600` auf `flaeche-leise`) | 7,03 | 5,66 | 4,5 |
| Akzent-Schrift auf Akzent-Fläche (`petrol-600` auf `petrol-50`) | 6,71 | 5,76 | 4,5 |
| Hauptknopf-Hover (`auf-akzent` auf `petrol-700`) | 9,70 | 9,53 | 4,5 |
| Hinweisleiste (Papier auf Tinte) (`papier` auf `tinte`) | 14,61 | 14,81 | 4,5 |
| Text auf ruhiger Fläche (Kennzeichen neutral) (`tinte` auf `taste`) | 14,09 | 11,10 | 4,5 |
| Nebentext auf ruhiger Fläche (`leise` auf `taste`) | 5,20 | 5,62 | 4,5 |
| Aktive Navigation / gewählte Pille (Schrift) (`akzent:petrol-600` auf `akzent-hell:petrol-100`) | 6,19 | 4,96 | 4,5 |
| Fehler-Feldrahmen (Grafik) (`warnung` auf `karte`) | 5,95 | 6,03 | 3 |

**Alle 38 Paare erfüllen ihr Ziel, hell und dunkel.**

Bewusst **unter 3:1** (nur Dekoration, trägt keine Information): `linie` und `linie-fein` (Trennlinien, Kartenränder; Karten heben sich zusätzlich über Fläche und Schatten ab), `akzent-rand` (Hover-Rahmen, Zustand ist zusätzlich über Fläche erkennbar).

Diese Tabelle sagt nur etwas über Farben. Ob eine Seite barrierefrei ist, hängt außerdem von Tastaturbedienung, Beschriftungen, Zoom usw. ab, siehe `pruefung/bericht-1.1.1.md`.

