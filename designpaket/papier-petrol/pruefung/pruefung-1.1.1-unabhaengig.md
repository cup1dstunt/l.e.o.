# Prüfbericht Papier und Petrol 1.1.1 (unabhängig, 13.12.2026)

## Freigabeempfehlung

**Freigabe mit kleinen Auflagen.** Keine blockierenden Funktionsfehler. Die drei alten Tabellenfehler sind nachweislich behoben, keine Überbreite, keine Konsolenfehler, keine Netzanfragen. Vor der Weitergabe an andere KIs (und vor dem Skill „leo-design“) sollten die drei P1-Punkte behoben werden, vor allem die Rückschritt-Stelle in der Anleitung, weil fremde KIs genau danach bauen.

Umgebung: Linux, Chromium 158 (Playwright 1.63), eigene Skripte, nicht die mitgelieferten. Daten fiktiv. Nichts am Paket geändert.

## Die drei alten Tabellenfehler

| Fehler (1.1) | Prüfung | Ergebnis |
|---|---|---|
| Checkbox brauchte nach einer Eingabe zwei Klicks | A1 = 7,5, dann Checkbox derselben Zeile und einer anderen Zeile; auch nach „abc“ und „99“ (Fehlertext macht die Zeile höher), mit echter Mausposition; Umschalt+Tab zur Checkbox | **behoben**, ein Klick genügt immer |
| Ungültiger Text ging beim Filtern verloren | „abc“ eintragen, filtern, Filter leeren, zweimal nach Name sortieren | **behoben**, „abc“ bleibt samt Fehlermeldung |
| Zeile sprang bei Sortierung nach Summe/Note während der Eingabe weg | nach Summe sortieren, Zeile 3 ändern, Enter | **behoben**, Zeile bleibt, Fokus geht eine Zeile tiefer |

Zusätzlich geprüft und in Ordnung: Enter (nach unten, Inhalt markiert), Escape (verwirft), Tab, leer, 0, −1, 7,25 (nur halbe Punkte), 10,5 über Maximum, gesperrte Zeile, Enter in letzter gefilterter Zeile, „Alle“ mit Filter (teilweise gewählt), aria-selected.
Mobil: 320, 390, 768 und 1366 px, beide Dichten, je 99 Tab-Schritte vorwärts und rückwärts durch alle Zeilen: **kein Feld verdeckt** (weder vom Kopf noch von der festen Namensspalte), Fokusring immer sichtbar.

## Reproduzierbare Probleme nach Schweregrad

### P1 – vor Freigabe beheben

**1. Rückschritt in der Anleitung (neu in 1.1.1).** `ANLEITUNG_KI.md`, Zeile 147 (3.6 Seitenkopf).
Ist: „Am Handy entfällt die Nebeninfo.“ Soll (so verhält sich das CSS seit 1.1, auch in 1.1.1): „Am Handy steht die Nebeninfo als kompakte zweite Zeile, Knöpfe dürfen in eine eigene Zeile rutschen, ein Speicherstand zeigt nur sein Symbol.“ Ursache: 1.1.1 baut auf einem älteren Stand von 1.1 auf, die nachträgliche Korrektur fehlt. Korrektur: Satz ersetzen.

**2. Tooltip der eingeklappten Leiste verdeckt den nächsten Navigationspunkt (neu).** `verhalten.js`, `platzieren()` ab Zeile 89; Vorlage `arbeitsplatz.html`, 1366 px.
Schritte: Leiste einklappen, mit der Maus auf „Klassen“ zeigen. Ist: Tooltip erscheint unter dem Symbol, rechtsbündig zum 56-px-Punkt, links auf 8 px geklemmt, und überdeckt „Auswertung“ (Bild `leiste-tooltip-verdeckt.png`). Soll: rechts neben dem Punkt, vertikal mittig. Korrektur: Platzierung „rechts“ als Option (z. B. `data-tipp-seite="rechts"` an `.navpunkt`), Rückfall auf unten nur, wenn rechts kein Platz ist.

**3. „Drucken“ in der Tabelle schneidet Note und Stand ab (seit 1.1, nicht neu).** `vorlagen/tabelle.html` + `bausteine.css` `@page` Zeile 404.
Schritte: Tabelle öffnen, Drucken (A4). Ist: Spalten Note und Stand fehlen, Checkboxen und Sortiersymbole werden mitgedruckt (Bild `druck-tabelle-a4.png`). Soll: alle Spalten auf dem Blatt. Korrektur: Tabelle im Druck mit `.querformat`, Auswahlspalte und Sortiersymbole im Druck ausblenden, Eingabefelder als Text.

### P2 – bald beheben

**4. Tastenhinweise verschwinden auf Touch-Geräten mitten im Satz (seit 1.1).** `bausteine.css` Zeile 314 `@media (pointer: coarse) { kbd { display:none } }`.
Ist (390 px Touch): „Zahlen mit Komma eingeben (7,5). übernimmt und springt nach unten, verwirft die Eingabe, geht zum nächsten Feld.“ (Bild `tabelle-320-kbd-fehlt.png`), im Archiv „Suche mit · Details …“. Betrifft auch iPads mit Tastatur. Korrektur: nicht `kbd`, sondern den ganzen Hinweis in eine Klasse `.nur-tastatur` setzen und diese auf Touch ausblenden.

**5. Neue Regeln brechen die eigene Regel „nur Tokens“ und sind seitenspezifisch (neu).** `bausteine.css` Zeilen 442–499.
Feste Werte: 36px, 40px, 7.5rem, 56px, 44px (= `--pp-ziel-touch`), 210px, 1040px, 420px, 3.75em, 16rem. `.archiv …` und `.punkte …` sind Regeln einer einzelnen Vorlage im allgemeinen Baukasten. `.pp-menu`/`.pp-tipp` nutzen als einzige Klassen ein Präfix. Inhaltsverzeichnis am Dateianfang endet bei Abschnitt 25. Korrektur: Werte auf Tokens, Archiv-Regeln in die Vorlage (oder als allgemeine `.filterleiste`/`.eintragsliste`), Abschnitte 26–28 (Menü, Tooltip, Seitenpanel) benennen.

**6. Fokus kehrt nach Kontextmenü nicht zum Ursprung zurück (neu).** `verhalten.js` Zeile 144 ff.
Schritte: Archiv, Titel fokussieren, Umschalt+F10 (oder Rechtsklick), Escape. Ist: Fokus landet auf dem „…“-Knopf der Zeile. Soll: zurück auf das Element, von dem aus das Menü geöffnet wurde. Korrektur: beim Öffnen per `contextmenu` `document.activeElement` merken und in `schliessen(true)` dorthin zurückgeben.

**7. Gemischte Zeilenenden (neu).** `bausteine.css`, `arbeitsplatz.html`, `archiv.html`, `musterseite.html`, `tabelle.html` mit CRLF, `verhalten.js` gemischt CRLF/LF. Folge: Im Repo erscheint jede Datei als komplett geändert (941 Diff-Zeilen statt 59 bei bausteine.css). Korrektur: alles auf LF.

### P3 – Feinschliff und gestalterische Vorlieben

8. Sortierknopf im Archiv sieht aus wie ein Aktionsknopf. Vorschlag: Winkel nach unten anhängen, damit er als Auswahl erkennbar ist.
9. Gewählte Formatpille heißt für Screenreader „Outline ×“ (das × kommt aus `::after` und wird mitgelesen). Vorschlag: Haken-Symbol mit `aria-hidden` statt Text-×; `aria-pressed` sagt den Zustand schon.
10. Seitenpanel schließt nicht per Klick daneben, nur per Knopf/Escape. Formate stehen als nummerierte Liste (`<ol>`, Zeile 58), obwohl sie keine Reihenfolge haben: `<ul>` oder Kennzeichen.
11. Zahlen-Eingabe akzeptiert „1e1“ (= 10) und „0x5“ (= 5). `tabelle.html` Zeile 75. Vorschlag: nur `^\d+([,.]\d+)?$` zulassen.
12. Nach Eingabe wird die Sortierung nach Summe/Note zurückgenommen, die Zeilen bleiben aber in der alten Reihenfolge, der Kopf zeigt „unsortiert“. Gut gelöst gegen Springen, aber ein kurzer Hinweis („Sortierung pausiert, neu sortieren“) wäre ehrlicher.
13. Arbeitsplatz: Öffnet man eine Kennzahl-Karte, schrumpfen die Nachbarkarten auf ihren Inhalt, die Unterkanten springen (seit 1.1). Vorschlag: Nachbarn behalten ihre Höhe, die offene Karte wächst nach unten.
14. Der Markenplatz (`.marke`) oben in der Leiste ist durch den Einklappknopf ersetzt. Für andere Apps fehlt damit das Beispiel, wo Logo oder App-Name hingehören. Vorschlag: Marke behalten, Einklappknopf unten über „Suche“.
15. Eingeklappter Zustand wird nicht gemerkt (nach Neuladen wieder offen). Für eine Vorlage ok, in Apps `localStorage` empfehlen.

## Bewertung Gestaltung, Konsistenz, Bedienbarkeit, Wiederverwendbarkeit

- **Gestaltung:** Archiv und Tabelle fügen sich ruhig in Papier und Petrol ein; Dunkelmodus stimmig, Fehlerfelder und gesperrte Felder klar unterscheidbar. Bei 320 px nimmt die Namensspalte fast die halbe Breite ein und lange Namen brechen auf 3–4 Zeilen; funktioniert, wirkt aber gedrängt.
- **Konsistenz:** Gut bei Farben und Zuständen, schwächer im CSS (Punkt 5) und bei Menü-Knöpfen ohne Hinweis (Punkt 8).
- **Bedienbarkeit:** Tastatur in Tabelle, Menüs (Enter, Leertaste, Pfeile mit Umlauf, Pos1/Ende, Escape, Tab) und Strg+K funktionieren. Menü bleibt am Fensterrand im Bild (390 und 320 px geprüft). Scrollen und Größenänderung schließen Menüs sauber.
- **Wiederverwendbarkeit:** Menü/Tooltip über Datenattribute ist gut übertragbar und in der Anleitung beschrieben. Seitenspezifisches CSS im Baukasten und feste Werte machen es fremden KIs schwerer, das Muster sauber zu übernehmen.

## Weitere Prüfungen

- Überbreite und Konsole: alle 6 Vorlagen, 320/360/390/600/720/721/768/1024/1366/1920 px, hell und dunkel: keine Überbreite, keine Fehler.
- Archiv: Outline+Analysis 6, „alle erforderlich“ 2, mit „12b“ 1; leeres Ergebnis mit Hinweis; Zurücksetzen setzt alles zurück und fokussiert die Suche.
- Arbeitsplatz: Kennzahlen bei 1024/1366/1920 px oben und unten bündig. Leiste per Tastatur ein- und ausklappbar, Tooltip per Fokus und Maus, Escape blendet aus. Übergang 721 → 720 px sauber auf untere Navigation (5 Punkte inkl. Archiv).
- 200 % Zoom (angenähert, 683 × 384 bei doppelter Pixeldichte) und 320 × 256: bedienbar, Tabelle zeigt dann nur 4 Zeilen (Mindesthöhe 180 px).
- Offline: keine einzige Netzanfrage. Reduzierte Bewegung: über Tokens.
- Druck: Archiv 1 Seite ohne Menüs (leerer Filterrahmen bleibt sichtbar, kosmetisch), Tabelle siehe Punkt 3.

## Nicht geprüft

Firefox und Safari (hier nur Chromium verfügbar), echte Mobilgeräte und Bildschirmtastatur, Screenreader, echter Browserzoom, echter Drucker. Die mitgelieferten Skripte `regression.py` und `pruefen.cjs` habe ich bewusst nicht ausgeführt, sondern eigene Prüfungen geschrieben.
