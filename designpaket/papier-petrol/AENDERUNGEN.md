# Änderungen

## 1.1.2 (13.12.2026)

Grundlage: unabhängige Prüfung von 1.1.1 (`pruefung/pruefung-1.1.1-unabhaengig.md`), Empfehlung „Freigabe mit kleinen Auflagen“. Behoben sind die drei P1-Punkte:
- **Anleitung 3.6 Seitenkopf:** Rückschritt aus 1.1.1 korrigiert. Am Handy bleibt die Nebeninfo als zweite Zeile (so verhält sich das CSS seit 1.1).
- **Tooltips der Leiste:** stehen jetzt rechts neben dem Navigationspunkt statt darunter und verdecken keinen Nachbarpunkt mehr. Auch für andere Auslöser mit `data-tipp-seite="rechts"`.
- **Tabellendruck vollständig:** Im Druck entfallen Auswahlspalte und Sortiersymbole, Eingabefelder sind schmal, die erste Namensspalte behält ihre Mindestbreite. Note und Stand passen jetzt auf A4 hoch (vorher abgeschnitten, Fehler seit 1.1).
- Alle Textdateien mit einheitlichen Zeilenenden (LF).

Offen (P2/P3 aus der Prüfung): Tastenhinweise auf Touch-Geräten, feste Werte und seitenspezifische Regeln im neuen CSS, Fokus-Rückgabe nach Kontextmenü, kleinere Gestaltungspunkte.

## 1.1.1 (12.12.2026)

- Die Punktetabelle aktualisiert betroffene Zellen ohne Austausch des angeklickten Elements. Ungültige Texte bleiben beim Filtern erhalten. Eine Sortierung nach Summe oder Note wird bei Eingabe aufgehoben, damit die bearbeitete Zeile stehen bleibt.
- Bis 640 px Tabellenbreite wird die Namensspalte kompakter. Unter 280 px scrollen Namen und Checkboxen mit. Der Kopf bleibt oben. Fokus berücksichtigt die sichtbaren Grenzen.
- Arbeitsplatz mit kürzeren Balken, weniger vertikalem Innenabstand und einklappbarer Desktopleiste. Auf dem Handy führt der vierte Navigationspunkt ins Archiv.
- Archiv mit kombinierbaren Formaten, Suchkürzel, Menüs, Tooltips und Detailpanel. Die Musterseite verlinkt das Archiv.
- Browserprüfungen, Bildvergleiche und separater Prüfauftrag ergänzt. Die unten aufgeführten Auslassungen beziehen sich auf Version 1.1.

## 1.1 (12.12.2026)

Grundlage: externes Feedback „Papier und Petrol 1.1“. Alle P0-Befunde wurden am Original nachgeprüft und waren berechtigt. Aus P1/P2 ist eine Auswahl umgesetzt (siehe „Bewusst nicht umgesetzt“). Rückwärtskompatibel: Alle Klassen, Variablen und `PP.hinweis(text, { rueckgaengig })` aus 1.0 funktionieren unverändert.

### Behoben (P0)
- **Kennzahlen bündig:** neue Variante `.kacheln.kennzahlen` (volle Breite, gleiche Ober- und Unterkanten, `.fuss` an gemeinsamer Unterkante, keine festen Höhen; offene Detailkarte lässt Nachbarn nicht mitwachsen). In der Arbeitsplatz-Vorlage eingesetzt. Vorher blieb bei 1366 px rechts eine Spalte frei.
- **Feldrahmen:** neues Token `--pp-feld-rand` (hell 3,67:1, dunkel 4,44:1 auf Karte; vorher `--pp-linie` mit 1,33:1). Zustände Hover, Fokus, Fehler (`aria-invalid`, `aria-describedby`, Symbol), schreibgeschützt (`--pp-gesperrt`, gestrichelt) und deaktiviert.
- **Schmale Bildschirme:** Seitenkopf bricht am Handy um statt die Seite zu verbreitern; Nebeninfo bleibt als zweite Zeile sichtbar (vorher ausgeblendet). Musterseite bei 320 px ohne Überbreite (vorher 358 px). Bühne: Reiterband wird zum Wischband mit ausblendender Kante, aktiver Reiter rollt ins Bild. Zeitoptionen als `.auswahlraster` in einer Reihe mit gemeinsamer Einheit „Minuten“. Kleines Querformat: Zahl nach Höhe, Bedienung sichtbar. Sichere Ränder (`env(safe-area-inset-*)`), `scroll-padding` gegen verdeckten Fokus.
- **Kontrastbericht** prüft jetzt 38 tatsächliche Farbpaare der Bausteine (vorher 19), mit Methode; Trennlinien als bewusst dekorativ benannt.

### Neu (Auswahl aus P1/P2)
- **Kompakt-Dichte** `data-dichte="kompakt"` für einen Bereich (14 px, Zeilen 34 px, Touch bleibt 44 px).
- **Schriftstufen:** zwei Zweckstufen `--pp-text-tabelle` (14 px) und `--pp-text-lese` (16 px, `.lesetext` mit Zeilenhöhe 1,55 und 68 Zeichen), Bühnentext `--pp-text-buehne-text` (20–32 px, `.buehne-text`).
- **Symbole:** „Mehr“ mit deutlich größeren Punkten; neue Rolle `--pp-akzent-symbol` (Petrol 500, ≥ 4,5:1) für Winkel und Listensymbole. Winkel-Regel: rechts = weiter, unten = klappt auf. Neu: `sortieren`, `sort-auf`, `sort-ab`, `wolke`, `wolke-aus`. Strichstärke 2 wurde verglichen und verworfen: nach dem Farbwechsel reicht 1,75.
- **Tabellen:** fester Kopf (`.tabrahmen.hoch` + `.tabelle.kopf-fest`), Markierung/Hover/Fokus auch in festen Zellen, Wertzustände (eingetragen, leer, 0, berechnet, fehlerhaft, gesperrt), Sortieren mit `aria-sort`, Mehrfachauswahl mit `.auswahlleiste`. Neue Vorlage `vorlagen/tabelle.html` mit 25 erfundenen Personen und Tastaturbedienung (Enter, Esc, Tab, Dezimalkomma).
- **Speicherstand** `.speicherstand` mit acht Zuständen, im Handy-Kopf nur als Symbol.
- **Ladezustände:** `.platzhalter`, Fortschritt, „Keine Treffer“, Ladefehler mit „Erneut versuchen“.
- **Hinweisleiste:** Zeit hält bei Maus/Fokus an, `art: 'fehler'` bleibt stehen, `aktion`, Schließen-Knopf, Stapel bis 3; Leisten mit offener Aktion werden nicht verdrängt.
- **Diagramm erklärt:** Zeitraum, Einheit, hervorgehobener Tag als Text und `aria-label`.
- **Druck:** immer hell (auch im Dunkelmodus), ohne Bedienung, Kopf wiederholt sich, Querformat über `.querformat`. Vorlage `vorlagen/druck.html` (Bewertungsbogen A4 hoch, Notenübersicht A4 quer).
- **Werkzeuge:** `werkzeug/erzeugen.mjs` (Tokens, Symbole, Kontrastbericht aus einer Quelle), `werkzeug/pruefen.cjs` (Browserprüfung).
- **Anleitung:** Leitlinie, Entscheidungshilfe Arbeitsplatz/Kompakt/Bühne, Regeln für lange Inhalte, Hinweis auf Symbol-IDs, angeglichene Zahl der Schriftstufen.

### Bewusst nicht umgesetzt (später, wenn eine App es braucht)
- EWH-Referenzseite (geteilte Korrekturansicht mit 25 Personen): gehört in das EWH-Projekt selbst.
- Einklappbare Seitenleiste, Dropdown- und Kontextmenüs, Tooltips, Suchfeld mit Tags und Filterlogik.
- Die Anleitung sagt der KI, fehlende Bausteine im Stil zu ergänzen und zu dokumentieren.

## 1.0 (12.12.2026)
Erste Fassung: Tokens, Bausteine, Symbole, Vorlagen Arbeitsplatz/Bühne/Musterseite, Anleitung.
