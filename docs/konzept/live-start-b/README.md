# Leo Live · Startvariante B

Basis `0b8eba8` (Live 0.76, App-Code unverändert seit `9a5d1af`, der Basis von A) · [Auftrag](../live-pilot/CLAUDE-AUFTRAG.md) · [Variante A](../live-pilot/README.md) · [Abnahme nach E317](../../ROADMAP_UNTERRICHT.md#abnahme)

**Variante B zur Ansicht, Freigabe offen.** Statischer Entwurf, keine Änderung an der App. Auch ein Merge dieser Dokumentation gibt die Oberfläche nicht frei.

## Vorher und Nachher

Alle Bilder mit 100 % im simulierten Browser, Uhrzeit 08:05, erfundene Daten. Das Vorher ist der gebaute Live-Stand. Zum Vergrößern antippen.

### 1 · Nach dem Entsperren, ohne Schulcode (dieselbe Aufgabe wie A)

| Größe | Vorher | Nachher · Entwurf B |
|---|---|---|
| Full HD | [![Ist](vorher-ohne-1920.png)](vorher-ohne-1920.png) | [![Entwurf B](entwurf-ohne-1920.png)](entwurf-ohne-1920.png) |
| 4K | [![Ist](vorher-ohne-3840.png)](vorher-ohne-3840.png) | [![Entwurf B](entwurf-ohne-3840.png)](entwurf-ohne-3840.png) |

### 2 · Briefkasten verbunden, ein Ablauf vorbereitet

| Größe | Vorher | Nachher · Entwurf B |
|---|---|---|
| Full HD | [![Ist](vorher-bereit-1920.png)](vorher-bereit-1920.png) | [![Entwurf B](entwurf-bereit-1920.png)](entwurf-bereit-1920.png) |
| 4K | [![Ist](vorher-bereit-3840.png)](vorher-bereit-3840.png) | [![Entwurf B](entwurf-bereit-3840.png)](entwurf-bereit-3840.png) |

### 3 · Runde läuft

| Größe | Vorher | Nachher · Entwurf B |
|---|---|---|
| Full HD | [![Ist](vorher-laeuft-1920.png)](vorher-laeuft-1920.png) | [![Entwurf B](entwurf-laeuft-1920.png)](entwurf-laeuft-1920.png) |
| 4K | [![Ist](vorher-laeuft-3840.png)](vorher-laeuft-3840.png) | [![Entwurf B](entwurf-laeuft-3840.png)](entwurf-laeuft-3840.png) |

Der Ablauf „The Missing Shipment“ ist der mitgelieferte Beispielablauf. Der Raumcode des lokalen Testdienstes ist im Vorher durch `000 000` ersetzt.

## Was B ändert

- **Bleibt:** linke Leiste, Reihenfolge der acht Kacheln, Sprechkarten, Schreibtrainer und Entscheidungsgeschichte direkt auf dem Start.
- **Breite:** vier Kacheln je Reihe. Die Tafel ist doppelt breit und bietet Timer, Aufgabe, PDF und Klausur-Uhr direkt an. Die Startkachel nutzt ihre rechte Hälfte für den nächsten Schritt. So werden die Kacheln nicht nur in die Breite gezogen (Konstantins Hinweis in E271).
- **Ohne Handys:** Fünf Kacheln tragen „Ohne Handys“. Bei Sammlung und Schreibtrainer steht genau, wofür Handys nötig sind. Der Schreibtrainer braucht keinen Schulcode, weil die Aufgabe im QR-Code steckt.
- **Sperren und Beenden:** „Sperren“ bleibt links unten. „Unterricht beenden“ steht davon getrennt unter den Kacheln, ein Satz erklärt jeweils die Folge.
- **Kopfzeile:** Stand der Handyteilnahme und Uhrzeit.
- **Farbe und Schrift:** nur vorhandene Tokens, Petrol als einzige Bedienfarbe, Schriftstufe „Groß“, Kacheltitel 20 px. Auf 4K wächst alles auf das Doppelte, mit denselben Stufen wie die Tafel-Ansicht.

## Klickwege

Gezählt ab Start bis zum Ergebnis, ohne Tippen von Text. **Ist gemessen** im gebauten Stand. **A und B angenommen**, weil beide nur Entwürfe sind.

| Ziel | Ist | A | B | Weg in B |
|---|---|---|---|---|
| Timer, 5 Minuten läuft | 4 | 3 | 3 | Timer › 5 min › Start |
| Gruppen an der Tafel (Namen einfügen) | 2 | 2 | 2 | Zufall und Gruppen › Gruppen an der Tafel |
| Umfrage, anonym (mit Schulcode) | 3 | 3 | 3 | Umfrage › anonym › Starten |
| Sprechkarte an der Tafel | 2 | 3 | 2 | Sprechkarten › An die Tafel |
| Vorbereiteter Ablauf, anonym (mit Schulcode) | 4 | 4 | 3 | Öffnen › anonym › Starten |

**Annahmen**

- B: „Timer“ öffnet die Tafel gleich im Reiter Timer. „Umfrage“ öffnet „Jetzt starten“ mit gewählter Art, „Öffnen“ mit gewähltem Ablauf. Diese Direktwege müssten gebaut werden.
- A: „Timer“ im Schnellzugriff führt ebenfalls direkt zum Reiter. Sprechkarten liegen eine Ebene tiefer unter Methoden (so in A beschrieben). „Vorbereitet“ zeigt zuerst eine Liste.
- Bei der Umfrage spart B keinen Klick, weil sie heute schon vorgewählt ist. Bei Quizfrage oder Wortwolke wäre es einer.

## Empfehlung

**B als Grundlage.** B ist bei keinem der fünf Ziele länger als der Ist-Stand, bei Timer und Ablauf einen Klick kürzer. Die gewohnte Navigation bleibt, und „ohne Handys“ steht an jeder Kachel. A ist mit sechs großen Zielen schneller zu überblicken und hat mehr Schnellzugriffe, versteckt aber drei Formate eine Ebene tiefer und nutzt sechs Farben, die nach DESIGN.md keine Bedeutung tragen.

Aus A lohnt sich für B zu prüfen: „Zufallsauswahl“ und „Bildschirm abdunkeln“ als Schnellzugriff.

## Offene Fragen an Konstantin

1. Was genau löscht „Unterricht beenden“, und bietet es vorher die Ergebnisse als PDF an? Die Funktion gibt es noch nicht, der Text im Entwurf ist ein Vorschlag.
2. Soll der Knopf auf persönlichen Geräten überhaupt erscheinen? In der Einstellung „fremder Rechner“ heißt „Sperren“ heute „Abmelden“ und löscht schon alles vom Gerät. Beide Funktionen müssten zusammengeführt werden.
3. Sollen Leiste und Start auf 4K doppelt so groß sein? Dann müssten alle Live-Seiten mitwachsen, sonst springt die Leiste beim Seitenwechsel.
4. „Vorbereitet“ zeigt einen Eintrag. Bei mehreren den zuletzt benutzten, den neuesten oder einen angehefteten?
5. „Handys eingerichtet“ heißt nur, dass ein Schulcode gespeichert ist. Soll der Start zusätzlich prüfen, ob der Briefkasten erreichbar ist?

## Geprüft

- **Lange Texte:** [Belastungsprobe](entwurf-lang-1920.png) mit langen Titeln. Nichts läuft über oder wird abgeschnitten.
- **Größen:** 1920 × 1080, 2560 × 1440 und 3840 × 2160 passen ohne Rollen. Bei 1366 × 768, 1280 × 800 und 1024 × 768 rollt die Seite senkrecht, nie seitlich.
- **Bedienung:** Knöpfe und Leistenpunkte mindestens 44 px, auf 4K 88 px. Nichts hängt am Überfahren mit der Maus. Die automatische Prüfung mit axe meldet keine Verstöße (Kontrast, Namen, Struktur).
- **Nicht geprüft:** echte Tafel, Lesetest aus der letzten Reihe, Windows-Skalierung, Dunkelmodus, Handybreite.

## Befund im Ist-Stand, nicht behoben

**„Methoden“ stürzt in einem frischen Leo-Live-Profil ab.** Anmelden, dann „Methoden“ antippen (Kachel oder Leiste): „Hier ist etwas schiefgegangen“, technische Meldung `state_unsafe_mutation`. „Noch einmal versuchen“ hilft nicht. Vermutliche Ursache aus dem Code: `schnellstartHolen()` legt den Schnellstart in einem `$derived` an ([methoden/+page.svelte](../../../app/src/routes/methoden/+page.svelte), [schnellstart.ts](../../../app/src/lib/schnellstart.ts)). `npm run leolive` öffnet vorher „Jetzt starten“ und bemerkt es deshalb vermutlich nicht.

## Neu erzeugen

[entwurf.html](entwurf.html) braucht das Repo daneben (`?stand=ohne`, `bereit`, `laeuft`, `lang`). [bilder.mjs](bilder.mjs) erzeugt alle Bilder, zählt die Ist-Wege und führt die Prüfungen aus. Der Aufruf steht oben in der Datei.
