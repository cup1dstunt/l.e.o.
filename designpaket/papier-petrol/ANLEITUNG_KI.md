# Anleitung für KI-Assistenten: Designsprache „Papier und Petrol“ (Version 1.1.2)

Du baust eine Oberfläche in der Designsprache „Papier und Petrol“. Diese Datei ist vollständig: Du brauchst keinen weiteren Kontext. Lies sie ganz, bevor du Code schreibst. Halte dich an die Regeln auch dann, wenn dir etwas anderes „moderner“ vorkommt. Ruhe, Klarheit und Hierarchie haben Vorrang vor Effekten.

> **Leitlinie:** Verwende die definierten Design-Tokens und bevorzuge vorhandene Bausteine. Fehlt eine benötigte Komponente, entwickle sie innerhalb der bestehenden Gestaltung und dokumentiere sie als wiederverwendbare Erweiterung. Führe keine willkürlichen Farben, Schriftarten, Rundungen oder Schatten ein. Begründete neue Tokens gehören zentral in CSS und JSON (`werkzeug/erzeugen.mjs`). Wähle je nach Aufgabe eine Liste, Tabelle, Karte oder geteilte Ansicht. Richte gleichrangige Elemente an gemeinsamen Kanten aus. Plane lange Inhalte, leere Werte, Fehler und Tastaturbedienung von Anfang an ein.

## 0 Was im Paket liegt

| Datei | Zweck |
|---|---|
| `tokens.css` | Alle Werte als CSS-Variablen mit Präfix `--pp-` (Farben, Schrift, Abstände, Rundungen, Schatten, Bewegung), hell und dunkel |
| `tokens.json` | Dieselben Werte maschinenlesbar, z. B. für Tailwind, Diagramm-Bibliotheken oder native Apps |
| `bausteine.css` | Fertige Bausteine als CSS-Klassen (Knöpfe, Kacheln, Seitenkopf, Leiste, Reiter, Felder, Tabelle …) |
| `symbole.js` / `symbole.svg` | Strich-Symbole. `symbole.js` fügt sie in die Seite ein (klappt auch ohne Server), `symbole.svg` für Build-Werkzeuge |
| `symbol-namen.txt` | Alle Symbolnamen |
| `verhalten.js` | Kleines Verhalten: Kacheln schließen bei Klick daneben, Hinweisleiste mit „Rückgängig“ |
| `schrift/` | Schrift Inter (lokal, kein Google-Aufruf), Lizenz OFL |
| `vorlagen/arbeitsplatz.html` | Seitenvorlage für Arbeitsseiten (Leiste, Seitenkopf, Kennzahlen, Liste) |
| `vorlagen/tabelle.html` | Große bearbeitbare Tabelle in Kompakt-Dichte (fester Kopf, Sortieren, Auswahl, Tastatur) |
| `vorlagen/buehne.html` | Seitenvorlage für Beamer/Tafel/Präsentation (eine Sache groß) |
| `vorlagen/druck.html` | Druck: Bewertungsbogen A4 hoch, Notenübersicht A4 quer |
| `vorlagen/musterseite.html` | Alle Bausteine auf einer Seite, mit Hell/Dunkel-Schalter |
| `pruefung/kontraste.md` | Gemessene Kontraste der tatsächlichen Farbpaare, hell und dunkel |
| `pruefung/bericht-1.1.1.md` | Was im Browser geprüft wurde und was offen ist |
| `werkzeug/erzeugen.mjs` | Erzeugt Tokens, Symbole und Kontrastbericht aus einer Quelle (Node, ohne Abhängigkeiten) |
| `werkzeug/pruefen.cjs` | Prüft die Vorlagen im Browser (braucht Playwright, nur für die Pflege des Pakets) |

**Einbinden (reines HTML):**
```html
<link rel="stylesheet" href="papier-petrol/tokens.css">
<link rel="stylesheet" href="papier-petrol/bausteine.css">
<script src="papier-petrol/symbole.js" defer></script>
<script src="papier-petrol/verhalten.js" defer></script>
```
**Mit Framework (React, Svelte, Vue …):** Die beiden CSS-Dateien global importieren, `schrift/` daneben lassen (Pfade in `bausteine.css` sind relativ). Bausteine als Komponenten nachbauen, aber **mit genau diesen Klassen und Tokens**. Nicht in Tailwind-Standardfarben übersetzen. Wenn Tailwind Pflicht ist: Farben, Abstände und Rundungen in der Tailwind-Konfiguration aus `tokens.json` befüllen.

## 1 Die zehn Regeln

1. **Ruhig.** Warmes Papier (`--pp-papier`) als Grund, weiße Karten mit feiner Linie (`--pp-linie`), kaum Schatten. Keine Verläufe, keine Glas-Effekte, keine Bilder als Dekoration, keine Emojis in der Bedienung.
2. **Eine Bedienfarbe: Petrol.** `--pp-akzent` für Hauptknopf, Auswahl, aktive Navigation, Fokus, Links. Für Flächen und Diagramme nur die Petrol-Stufen `--pp-petrol-50` bis `-800`. **Keine weiteren Farben erfinden.**
3. **Farbe nur mit Bedeutung.** Rot (`--pp-warnung`) = Fehler, unter einer Grenze, kritisch. Gold (`--pp-stern`, Schrift `--pp-stern-text`) = Vorbehalt, Hinweis. Grün (`--pp-gut`) = sparsam für „bestanden/besser“. Nie zur Zierde. Bedeutung nie nur über Farbe: immer Text oder Symbol dazu.
4. **Hierarchie über Schrift, nicht über Farbe.** Nur die Schriftstufen aus Abschnitt 2 (sechs Grundstufen, zwei Zweckstufen, eine Bühnenstufe) und drei Stärken (400, 600, 700). Eine Kachel liest sich immer so: kleine Überschrift `.ober` → große Zahl `.kennzahl` → Erklärung `.klein .leise`.
5. **Zahlen zuerst.** Ziffern gleich breit (`.zahl`), deutsches Komma, Einheit klein dahinter. Berechnete/vorläufige Werte mit `.berechnet` (grau, gepunktet unterstrichen), endgültige in Tinte.
6. **Kacheln sind die Grundform.** Was man anklicken kann, sieht anklickbar aus: Winkel-Symbol oben rechts und die fünf Zustände (Abschnitt 3.2). Details klappen in der Kachel auf, statt ein Fenster zu öffnen.
7. **Ein Hauptknopf je Bereich.** `.knopf.haupt` höchstens einmal pro Seitenkopf oder Kachel. Daneben `.zweit` (häufige Nebenaktion), normal oder `.still`.
8. **Nichts unterbricht.** Keine Bestätigungsdialoge für Umkehrbares: Aktion sofort ausführen und Hinweisleiste mit „Rückgängig“ zeigen (`PP.hinweis(...)`). Dialoge nur für endgültige Schritte. Hinweise stehen im Inhalt (`.hinweis`), nicht als Pop-up.
9. **Drei Darstellungen.** „Arbeitsplatz“ für den Alltag, „Kompakt“ als Dichte für große Tabellen, „Bühne“ für alles, was projiziert wird (Abschnitt 4). Bühne nie mit Arbeitsdaten mischen.
10. **Für alle Geräte und alle Menschen.** Tippziele auf Touch mindestens 44 px, Kontrast Schrift mindestens 4,5:1, Tastatur bedienbar mit sichtbarem Fokus, Dunkelmodus über Tokens (nie feste Farben), „weniger Bewegung“ wird respektiert.

## 2 Tokens (nur diese benutzen)

**Flächen und Text:** `--pp-papier` Seitengrund · `--pp-karte` Karten · `--pp-flaeche-leise` Tabellenkopf, Hover in Listen · `--pp-taste` ruhige Flächen · `--pp-tinte` Text · `--pp-leise` Nebentext · `--pp-berechnet` vorläufige Werte · `--pp-linie` / `--pp-linie-fein` Linien · `--pp-auswahl` markierte Zeile.

**Petrol-Rollen** (bevorzugt vor Stufen): `--pp-akzent` (600) · `--pp-akzent-stark` (700, Hover Hauptknopf, Schrift auf heller Petrolfläche) · `--pp-akzent-hell` (100, gewählte Pille, aktive Navigation) · `--pp-akzent-flaeche` (50, Zweitknopf, gedrückt) · `--pp-akzent-rand` (200, Hover-Rahmen, nur Dekoration) · `--pp-akzent-symbol` (500, Winkel und Symbole, die man anklicken kann, ≥ 4,5:1) · `--pp-akzent-leise` (400, nur große Grafik) · `--pp-auf-akzent` Schrift auf Petrol.

**Felder:** `--pp-feld-rand` (Rahmen von Eingabefeldern, mindestens 3:1, nicht `--pp-linie` nehmen) · `--pp-gesperrt` (Fläche schreibgeschützter und deaktivierter Felder). `--pp-linie` ist nur für Trennlinien und Kartenränder.

**Stufen** `--pp-petrol-50 … -800`: 50 liegt nah am Hintergrund, 800 hat den meisten Kontrast. Das gilt hell **und** dunkel (im Dunkelmodus sind die Werte vertauscht, die Bedeutung bleibt). Diagramme mit mehreren Reihen: `--pp-reihe-1` bis `-5`. Brauchst du mehr als fünf Reihen, nimm Muster oder Beschriftung statt neuer Farben.

**Bedeutung:** `--pp-warnung` / `-hell`, `--pp-stern` / `--pp-stern-text` / `--pp-stern-hell`, `--pp-gut` / `-hell`.

**Schrift:**

| Token | Größe | Stärke | Wofür |
|---|---|---|---|
| `--pp-text-zahl` | 34 px | 700 | Kennzahl in Kachel (`.kennzahl`) |
| `--pp-text-xl` | 24 px | 700 | Seitentitel (`h1`) |
| `--pp-text-l` | 18 px | 600 | Abschnitt, Kacheltitel (`h2`) |
| `--pp-text-lese` | 16 px | 400 | Zweckstufe: längere Texte (`.lesetext`, Zeilenhöhe 1,55, max. 68 Zeichen) |
| `--pp-text-m` | 15 px | 400/600 | Fließtext, Bedienung (Standard) |
| `--pp-text-tabelle` | 14 px | 400 | Zweckstufe: Tabellen und Bedienung in Kompakt-Dichte |
| `--pp-text-s` | 13 px | 400 | Nebeninfo, Erklärung (`.klein`) |
| `--pp-text-xs` | 12 px | 600 | Nur kurze Kennzeichnungen: kleine Überschrift (`.ober`), Kennzeichen, Achsen |
| `--pp-text-buehne-text` | 20–32 px | 400/600 | Nur Bühne: präsentierter Text (`.buehne-text`) |
| `--pp-text-buehne` | 96–300 px | 800 | Nur Bühne: die eine große Zahl (`.buehne-zahl`) |

Keine anderen Größen. Noten, Handlungsaufforderungen und Fehlermeldungen nie in 12 px. `data-groesse="gross"` am `<html>` vergrößert alles einheitlich.

**Abstände** (4er-Raster): `--pp-a1` 4 · `a2` 8 · `a3` 12 · `a4` 16 · `a5` 24 · `a6` 32 · `a7` 48 px. **Rundungen:** `--pp-r-s` 6 (Kennzeichen, kleine Teile) · `r-m` 10 (Knöpfe, Felder) · `r-l` 14 (Kacheln, Tabellen, Dialoge) · `r-pill` (Pillen, Reiterband). **Ebenen (Schatten):** `ebene-1` ruhende Kachel · `ebene-2` Hover · `ebene-3` Hinweisleiste, Aufklappmenü · `ebene-4` Dialog. **Bewegung:** `--pp-dauer-kurz` 150 ms (Hover, Farbe) · `--pp-dauer` 250 ms (Aufklappen, Einblenden) · immer `--pp-kurve`. Nichts federt, nichts blinkt, nichts dauert länger.

## 3 Bausteine

### 3.1 Knöpfe
```html
<button class="knopf haupt"><svg class="sym"><use href="#haken"/></svg>Speichern</button>
<button class="knopf zweit">Anwesenheit</button>
<button class="knopf">Normal</button>
<button class="knopf still">Abbrechen</button>
<button class="knopf gefahr">Löschen</button>
<button class="knopf nur-symbol" aria-label="Mehr"><svg class="sym"><use href="#mehr"/></svg></button>
```
Symbol links vom Text, nur `pfeil-rechts` steht rechts („weiter“). `.gross` nur auf der Bühne.

### 3.2 Kacheln
```html
<!-- ruhende Kachel -->
<section class="kachel"><p class="ober">Fehlzeiten</p><p class="kennzahl">11,2 %</p><p class="klein leise">seit August</p></section>
<!-- führt weiter -->
<a class="kachel" href="…"><svg class="sym winkel"><use href="#winkel-rechts"/></svg><p class="ober">Nachschreiben</p><p class="kennzahl">3</p></a>
<!-- klappt auf (bevorzugt für Details wie Rechenweg) -->
<details class="kachel"><summary><svg class="sym winkel"><use href="#winkel-unten"/></svg><p class="ober">Ø mündlich</p><p class="kennzahl">2,4</p></summary>
  <div class="aufgeklappt">Rechenweg …</div></details>
<!-- hervorgehoben, z. B. „läuft gerade“ (höchstens eine je Seite) -->
<section class="kachel betont">…</section>
```
**Winkel-Regel:** `winkel-rechts` = führt auf eine andere Seite (`a.kachel`). `winkel-unten` = klappt auf (`details.kachel`, dreht sich beim Öffnen). Kein Winkel = reine Information, nicht klickbar.

**Gleichrangige Kennzahlen** nebeneinander: `<div class="kacheln kennzahlen">`. Die Karten teilen sich die ganze Breite, Ober- und Unterkanten sind gleich. Was unten an der gemeinsamen Kante stehen soll (Erklärung, Diagramm), bekommt `class="fuss"`. Nie feste Höhen setzen. Für wenige Karten mit begrenzter Breite: `.kacheln.kennzahlen.begrenzt`.

Fünf Zustände kommen automatisch: ruhend (Linie + Hauch Schatten), Hover (hebt sich 1 px, Rahmen Petrol 200), gedrückt (Petrol 50), offen (Petrol-Kante links), Tastatur (Fokusring). Mehrere Kacheln in `.kacheln` (Raster, passt sich an). Aufgeklappte Kacheln schließen per Klick daneben oder Esc (`verhalten.js`).

### 3.3 Listen
```html
<ul class="liste"><li><a class="listenzeile" href="…"><svg class="sym"><use href="#datei"/></svg>Text
  <span class="rechts"><span class="kennz">3</span><svg class="sym"><use href="#winkel-rechts"/></svg></span></a></li></ul>
```

### 3.4 Pillen, Kennzeichen, Reiter
- Filter: `<button class="pille" aria-pressed="true">Alle</button>`.
- Kennzeichen (kurz, 1–2 Wörter): `.kennz` neutral, `.kennz.akzent`, `.kennz.gut`, `.kennz.stern`, `.kennz.warn`.
- Reiter unter dem Seitenkopf: `<nav class="reiter"><a aria-current="page">…</a></nav>`.
- Umschalter und Werkzeugwahl: `<div class="reiterband"><button aria-pressed="true">Woche</button>…</div>`.

### 3.5 Felder
```html
<label class="feld"><span>Titel</span><input><span class="hilfe">Hilfetext</span></label>
<div class="feld fehler"><label for="d">Datum</label>
  <input id="d" aria-invalid="true" aria-describedby="d-f">
  <span class="hilfe" id="d-f"><svg class="sym klein" aria-hidden="true"><use href="#warnung"/></svg>Was falsch ist und wie es richtig geht.</span></div>
<label class="feld"><span>Klasse</span><input value="12b" readonly></label>   <!-- schreibgeschützt: gestrichelt, graue Fläche -->
<label class="feld"><span>…</span><input disabled></label>                       <!-- deaktiviert: blass -->
<label class="wahl"><input type="checkbox"> Text</label>
```
Beschriftung immer über dem Feld, nie nur als Platzhalter. Fehler immer mit `aria-invalid` und `aria-describedby` ans Feld hängen.

### 3.6 Seitenkopf
```html
<header class="seitenkopf">
  <div class="titelzeile">
    <a class="zurueck" href="…" aria-label="Zurück"><svg class="sym"><use href="#winkel-links"/></svg></a>
    <h1>Titel</h1><span class="info">Nebeninfo in einer Zeile</span>
    <div class="aktionen"><button class="knopf">…</button><button class="knopf haupt">…</button></div>
  </div>
  <nav class="reiter">…</nav> <!-- optional -->
</header>
```
Feste Höhe (56 px) am PC, Titel kürzt mit „…“, Knöpfe brechen am PC nie um, Hauptknopf steht ganz rechts. Am Handy steht die Nebeninfo als kompakte zweite Zeile, Knöpfe dürfen in eine eigene Zeile rutschen, ein Speicherstand zeigt nur sein Symbol.

### 3.7 Weitere
- Fortschritt/Zeit: `<div class="balken" style="--wert:62%"><i></i></div>`.
- Kleines Säulendiagramm: `<div class="saeulen"><i style="--wert:40%"></i><i class="hoch" style="--wert:90%"></i></div>` + `.saeulen-achse`.
- Tabelle: `<div class="tabrahmen"><table class="tabelle">…` · rechtsbündige Zahlen `.r` · feste erste Spalte `.fest` · Ergebnis-Spalte `.ergebnis` · markierte Zeile `tr.markiert`. Mehr in 3.9.
- Hinweis im Inhalt: `<div class="hinweis info|warn"><svg class="sym"><use href="#info"/></svg><span>Text</span></div>`.
- Hinweisleiste: `PP.hinweis('Gelöscht', { rueckgaengig: () => wiederherstellen() })`. Weitere Möglichkeiten: `{ art: 'fehler' }` (bleibt stehen, bis man schließt), `{ aktion: { text: 'Erneut versuchen', los: () => … } }`, `{ dauer: 8000 }`. Maus darüber oder Fokus darin hält die Zeit an. Mehrere Leisten stapeln sich; eine Leiste mit noch nutzbarer Aktion wird nicht verdrängt.
- Speicherstand im Seitenkopf: `<span class="speicherstand" data-stand="gespeichert" role="status"><svg class="sym"><use href="#haken"/></svg>Gespeichert</span>`. Zustände: `ungespeichert`, `speichert`, `gespeichert`, `lokal`, `ausstehend`, `offline`, `fehler`, `konflikt`. Bei `fehler`/`konflikt` immer einen Knopf mit Folgeaktion hineinsetzen. Nur anzeigen, was die App wirklich weiß.
- Laden: `.platzhalter` (feste Maße, pulsiert nicht bei reduzierter Bewegung), Fortschritt mit `.balken` und Text („12 von 30“). Keine Treffer und Ladefehler als `.kachel.leer` (Fehler: `.leer.fehler`, `role="alert"`, Knopf „Erneut versuchen“).
- Gleich breite Optionen mit gemeinsamer Einheit (Minuten, Punkte): `<div class="auswahlraster" role="group" aria-label="Dauer in Minuten"><button aria-pressed="true">3</button>…</div><span class="auswahlraster-einheit">Minuten</span>`. Spaltenzahl über `style="--spalten:4"`.
- Diagramme: immer Zeitraum und Einheit in der Überschrift oder in `.diagramm-text`, hervorgehobenen Wert benennen, Werte zusätzlich als Text (z. B. `aria-label` am `role="img"`). Bedeutung nie nur über Farbe.
- Dialog (nur endgültige Schritte): `<dialog class="dialog">…<div class="fuss">Abbrechen (still) · Hauptaktion (haupt)</div></dialog>`.
- Leerzustand: `<div class="kachel leer"><svg class="sym"><use href="#ordner"/></svg><h3>Noch nichts hier</h3><p class="klein">Was als Nächstes zu tun ist</p><button class="knopf haupt">…</button></div>`.

### 3.8 Symbole
`<svg class="sym" aria-hidden="true"><use href="#name"/></svg>`. Größen `.sym.klein` (16), Standard (20), `.sym.gross` (28). Namen in `symbol-namen.txt`. Fehlt ein Symbol: im selben Stil ergänzen (24er Raster, nur Striche, runde Enden, keine Füllung) in `werkzeug/erzeugen.mjs` und neu erzeugen, damit `symbole.js`, `symbole.svg` und `symbol-namen.txt` gleich bleiben. **Die Symbolnamen sind IDs in der Seite:** eigene Elemente nie `id="suche"`, `id="kalender"` usw. nennen. Symbolknöpfe ohne Text brauchen `aria-label`, Symbole neben Text `aria-hidden="true"`. **Keine Unicode-Zeichen (›, ×, ✓, ▾, ★) und keine Emojis als Symbole**, sie sehen auf jedem Gerät anders aus.

### 3.9 Tabellen zum Eintragen (Vorlage `tabelle.html`)
- Fester Kopf: `<div class="tabrahmen hoch"><table class="tabelle kopf-fest">`, Höhe über `--tab-hoehe`. Feste Spalten mit `.fest` und `style="left:…"`.
- Namen links, Zahlen rechts (`.r`), Dezimalkomma. Spalten mit Maximalwert im Kopf („A1 /10“).
- Wertzustände: eingetragen (`input.zelle-eingabe`), leer (leeres Feld, gestrichelt, Platzhalter „–“; **0 ist ein Wert, nicht leer**), berechnet (`.berechnet`), fehlerhaft (`aria-invalid="true"` + `.zelle-fehler` mit kurzem Grund), schreibgeschützt (`readonly`).
- Tastatur: Tab/Umschalt+Tab wechseln Felder, Enter übernimmt und geht eine Zeile tiefer, Esc stellt den Wert vor der Eingabe wieder her. Verlassen eines Feldes übernimmt die Eingabe (kein stiller Verlust). Pfeiltasten bleiben im Textfeld.
- Sortieren: `<th aria-sort="ascending"><button class="sortieren">Note<svg class="sym"><use href="#sort-auf"/></svg></button></th>`.
- Mehrfachauswahl: Kontrollkästchen-Spalte `.auswahl`, darüber `.auswahlleiste` mit Anzahl und Aktionen. „Alle auswählen“ nimmt nur die **sichtbaren** Treffer und sagt das im Namen („Alle 12 sichtbaren auswählen“).

### 3.10 Kompakt-Dichte
`data-dichte="kompakt"` an einem Bereich (nicht an der ganzen Seite): 14-px-Bedienung, Zeilen 34 px, kleinere Innenabstände. Auf Touchgeräten bleiben 44 px. Daneben stehender Lesetext bleibt `.lesetext` (16 px). Farbschema und Dichte sind unabhängig.

### 3.11 Druck
Druck ist immer hell und ohne Bedienelemente (Leiste, Knöpfe, Hinweise werden ausgeblendet). Tabellenköpfe wiederholen sich auf jeder Seite, Scrollbereiche und feste Spalten lösen sich auf. Einzelbogen: A4 hoch (Standard). Breite Tabellen: Bereich mit `class="querformat"` druckt A4 quer. `.nur-druck` erscheint nur auf Papier, `.nicht-drucken` nur am Bildschirm. Werte nie nur über Farbe: im Druck ist alles schwarz.

## 4 Darstellungen und Seitenvorlagen

**Entscheidungshilfe:**

| Frage | Arbeitsplatz | Kompakt | Bühne |
|---|---|---|---|
| Wer schaut? | Lehrkraft, nah | Lehrkraft, nah, lange Sitzung | Klasse, aus der Entfernung |
| Was ist es? | Übersicht, Verwaltung, Formulare | große Tabelle, Korrektur, Notenbuch | Timer, Aufgabe, Frage, Ergebnis |
| Text | 15 px | 14 px (Lesetext 16 px) | 20–32 px, Zahl 96–300 px |
| Aufbau | Seitenkopf, Kacheln, Listen | Seitenkopf, Werkzeugleiste, Tabelle | Reiterband, eine Sache groß |
| Personenbezogene Daten | ja | ja | **nein** |
| Einschalten | Standard | `data-dichte="kompakt"` am Bereich | eigene Seite `.buehne` |

**Liste, Tabelle, Karte oder geteilte Ansicht?** Liste: wenige Einträge, je einer mit Handlung. Tabelle: viele Einträge mit gleichen Spalten, Vergleich und Eintragen. Karten: wenige gleichrangige Kennzahlen oder Einstiege. Geteilte Ansicht: zwei Dinge gleichzeitig nötig (Text links, Bewertung rechts); bei Platzmangel als Umschalter (Reiterband) statt beides gequetscht.

**Lange Inhalte:** Titel und Namen in festen Spalten kürzen mit „…“ (`.kuerzen`) und vollständigem Text im `title`; Fließtext immer umbrechen (`.umbrechen`, `.lesetext` trennt automatisch); Knöpfe dürfen am Handy in eine neue Zeile rutschen, nie aus dem Bild; eine Seite rollt nie waagerecht, nur Tabellen und Reiterbänder in ihrem eigenen Rahmen. Leere Werte zeigen „–“, nie eine leere Lücke.



**Arbeitsplatz** (`vorlagen/arbeitsplatz.html`): `.app` mit `.leiste` (links 92 px, am Handy unten) und `<main>` mit `.seitenkopf` und `.inhalt`. Leiste: 4 bis 7 Punkte mit Symbol und Wort, aktiver Punkt `aria-current="page"`, Gruppen mit `.trenn`. Inhalt: wichtigste Kachel oben (ggf. `.betont`), darunter `.kacheln`, darunter Listen/Tabellen.

**Bühne** (`vorlagen/buehne.html`): `.buehne` mit `.buehne-kopf` (Titel links, `.reiterband` in der Mitte, „Beenden“ rechts) und `.buehne-mitte` mit **einer** großen Sache (`.buehne-zahl`, ein Bild, eine Frage als `.buehne-text`). Darunter wenige große Bedienelemente, Optionen als `.auswahlraster`. Keine Leiste, keine Kacheln, viel Luft, keine Namen oder Noten aus der Arbeitsansicht. Am Handy wird das Reiterband ein Wischband (aktiver Reiter rollt ins Bild, die Kante zeigt „mehr“).

**Tabelle** (`vorlagen/tabelle.html`): Kompakt-Dichte mit Werkzeugleiste (Suche mit Trefferzahl, Dichte-Umschalter), Auswahlleiste und Tabelle nach 3.9. **Druck** (`vorlagen/druck.html`): siehe 3.11.

## 5 Texte in der Oberfläche
- Deutsch, du-Form oder neutral, kurze Sätze. Knöpfe mit Verb („Speichern“, „Stunde öffnen“), nicht „OK“.
- Fehlermeldungen sagen, was passiert ist und was man tun kann.
- Leerzustände sagen, was als Nächstes zu tun ist.

## 6 Prüfliste vor dem Abgeben
- [ ] Keine Farbwerte (`#…`, `rgb(…)`) und keine px-Schriftgrößen außerhalb der Tokens im eigenen Code.
- [ ] Nur Petrol als Bedienfarbe, Rot/Gold/Grün nur mit Bedeutung und immer mit Text oder Symbol.
- [ ] Höchstens ein `.knopf.haupt` je Bereich.
- [ ] Klickbare Kacheln haben den Winkel und sind `a`, `button` oder `details`.
- [ ] Symbole aus dem Satz, keine Unicode-Zeichen oder Emojis.
- [ ] Gleichrangige Karten in `.kacheln.kennzahlen`, Kanten bündig mit den Elementen darüber und darunter.
- [ ] Feldrahmen mit `--pp-feld-rand`, Fehler mit `aria-invalid` + `aria-describedby`.
- [ ] Leere Werte, 0, lange Namen und Fehler einmal ausprobiert.
- [ ] Hell und dunkel angesehen (Musterseite hat einen Schalter), Breiten 320, 390 und 1366 px: keine waagerechte Überbreite der Seite.
- [ ] Alles mit Tastatur erreichbar, Fokus sichtbar, Tippziele ≥ 44 px auf Touch.

## 7 Erweitern
Neue Bausteine nur aus vorhandenen Tokens zusammensetzen. Wenn ein neuer Wert wirklich nötig ist: in `werkzeug/erzeugen.mjs` ergänzen (hell und dunkel), mit `node werkzeug/erzeugen.mjs .` neu erzeugen; das schreibt `tokens.css`, `tokens.json` und den Kontrastbericht gemeinsam. Neue Farbpaare dort in die Prüfliste aufnehmen. App-eigene Farben (z. B. für Bewertungsstufen) in der App definieren, nicht im Paket.

## Ergänzung 1.1.1

- Verwende vorlagen/archiv.html als Beispiel für Suchfeld, Formatfilter, Auswahlmenü und Seitenpanel. Die Suche wird mit den Formaten kombiniert. Standardmäßig reicht ein gewähltes Format, die Checkbox wechselt auf alle gewählten Formate. Keine Auswahl zeigt sämtliche Formate. Filter sind echte Buttons mit aria-pressed. Beim Zurücksetzen geht der Fokus ins Suchfeld.
- Für einen Menüauslöser benötigst du data-menu, aria-controls mit eindeutiger Menü-ID, aria-haspopup="menu" und aria-expanded="false". Das Ziel ist ein ausgeblendetes .pp-menu mit role="menu" und Buttons mit role="menuitem", tabindex="-1" und data-aktion. Das Ereignis pp-auswahl liefert am Auslöser die Aktion in event.detail. Ein Elternelement mit data-kontext aktiviert zusätzlich den Rechtsklick. Das Menü auf oberster Ebene außerhalb scrollender oder transformierter Container platzieren.
- Tooltips über data-tipp ergänzen. In der senkrechten Leiste erscheinen sie rechts daneben, sonst unter dem Auslöser; mit data-tipp-seite="rechts" auch anderswo rechts. Symbolbuttons brauchen immer einen eigenen zugänglichen Namen. Tastaturkürzel zusätzlich sichtbar erläutern. Keine wesentliche Information nur im Tooltip unterbringen.
- Der Schalter data-leiste sitzt in .app. Beschriftungen der .navpunkt-Elemente in span lassen, damit sie eingeklappt für Hilfstechnik erhalten bleiben. Auf schmalen Geräten bleibt die untere Navigation.
- .tabrahmen.punkte als Container für eine Punktetabelle mit Checkbox, Namen und Eingaben verwenden. Übernimm auch die Fokuslogik aus vorlagen/tabelle.html. Während der Bearbeitung nur abgeleitete Werte, Fehlermeldungen und Attribute aktualisieren. Kein Austausch des ganzen Tabellenkörpers beim Fokusverlust.
- Vor der Vergabe von IDs symbol-namen.txt prüfen. Das eingebettete SVG teilt den ID-Namensraum mit der Seite. Für neue IDs einen bereichsspezifischen Präfix wählen.

