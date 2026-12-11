# Bauauftrag 01: Mitmach-Elemente vorbereiten, an Stunden hängen, mit einem Tipp starten (P29, Stufe 1)

Stand 11.12.2026 · Auftraggeber: Konstantin · Backlog **P29** (M1 bis M3) · vorgesehene Nummer **E229**, Version **0.14**
Konzept und Bilder: `docs/konzept/mitmachen-vorbereiten/KONZEPT.md` mit `1-sammlung.png`, `2-fragen-vorbereiten.png`,
`3-stundenblatt-anhaengen.png`, `4-live-stunde.png`, `5-tafel.png` (Quelle `mockups.html`). Das Konzept ist verbindlich;
dieser Auftrag präzisiert es. Stufe 2 (Probelauf, M4) ist **Auftrag 02** und nicht Teil dieses PRs.

Dieses Dokument ist ein vollständiger Auftrag für eine KI ohne Vorwissen zum Projekt. Erst die Arbeitsregeln und das
Design lesen, dann den Auftrag.

## Arbeitsregeln (verbindlich, gelten für jeden Auftrag)

**Projekt in einem Satz.** L.E.O. ist ein selbst gehostetes Werkzeug für Lehrkräfte der Leopold-Ullstein-Schule (OSZ Berlin):
SvelteKit-PWA in `app/`, lokal-first und im Gerät verschlüsselt, Abgleich-Dienst `app/abgleich/server.mjs` für mehrere Geräte.
Genutzt am Schul-PC, am iPad und am Beamer/Schulmonitor; das Handy darf nicht brechen, wird aber nur bei Schülerseiten optimiert.

**Vor dem Bauen lesen:** `CLAUDE.md`, `docs/PLANUNG.md`, `docs/ENTSCHEIDUNGEN.md` (neueste Zeilen stehen oben),
`docs/BACKLOG.md`, `docs/FRAGEN_SCHULE.md`, `docs/DESIGN.md`, `design/tokens.css`.

**Ablauf**
1. Eigener Zweig von `main`, ein **Entwurfs-PR** gegen `main` je Auftrag. **Nicht mergen.** Konstantin testet und merged selbst.
2. **E-Nummer:** Jeder Auftrag nennt eine vorgesehene Nummer. Prüfe vorher in `docs/ENTSCHEIDUNGEN.md`, ob sie noch frei ist.
   Ist sie vergeben, nimm die nächste freie und schreib das in die PR-Beschreibung. Neue Zeile oben in der Tabelle mit Datum,
   was gebaut wurde, warum, und was ungetestet ist. Erledigte Backlog-Punkte in `docs/BACKLOG.md` als
   „(umgesetzt als Entwurf, E…)“ markieren.
3. **Version:** Nebenstelle in `app/package.json` um eins hochzählen (Haupt.Neben von Hand, E135; die dritte Stelle setzt
   GitHub). Ausgangsstand beim Schreiben dieses Auftrags: 0.13.0. Nimm den Stand auf `main` beim Start.
4. **Prüfungen vor dem PR, alle grün:** in `app/` `npm ci`, `npm test`, `npm run check`, `npm run build && npm run rundgang`,
   `npm run zweigeraete`, dazu die im Auftrag genannten Browser-Tests. Der Workflow „Prüfen“ (`.github/workflows/pruefen.yml`)
   prüft das bei jedem PR. Lokal braucht Playwright den vorhandenen Chromium (`LEO_CHROMIUM=/opt/pw-browsers/chromium`, falls
   gesetzt); kein zweites Playwright installieren.
5. **Neue Testdatei** `tests/x.test.ts` in `app/package.json` am Ende des Skripts `test` anhängen, sonst läuft sie nicht.
   Neuer Browser-Test `tests/x.mjs`: als Skript in `package.json` und als Schritt im Job mit dem Rundgang in `pruefen.yml`.
6. **Dockerfile (`app/Dockerfile`):** Das Image führt die Tests beim Bauen noch einmal aus, kopiert aus `docs/` aber nur
   einzelne Pfade. Liest ein Test eine Datei aus `docs/`, braucht sie eine eigene `COPY`-Zeile, sonst ist der PR grün und der
   Image-Bau auf `main` rot.
7. **Daten:** Kein neues Speicherformat ohne Not. Neue Felder sind optional und rückwärtskompatibel; alte Daten müssen ohne
   Umbau weiter laufen. Änderungen am Konto im Abgleich-Dienst nur über `ladenZumAendern()` und `sichern()` (E191).
   Neue Felder müssen den Zwei-Geräte-Abgleich überstehen (`npm run zweigeraete`).
8. **PR-Beschreibung auf Deutsch:** was neu ist, Testergebnisse mit Zahlen, Bildschirmfotos (PC 1920×1080, iPad quer), ehrlich
   was ungetestet ist (echtes iPad, Schulmonitor, Finger-Ziehen, echte Handys einer Klasse).

**Haltung (aus CLAUDE.md)**
- Sprache Deutsch, Anrede du. Alle Texte, Kommentare und Doku auf Deutsch.
- Funktionen nehmen Arbeit ab: **antippen statt eintippen, keine unterbrechenden Dialoge.** Löschen ohne Rückfrage, dafür
  Rückgängig (Strg+Z über `app/src/lib/undo.ts`, E217) oder Hinweisleiste „… gelöscht · Rückgängig“.
- Datenschutz: keine echten Schülerdaten im Repo, Testdaten nur erfundene (Fantasie-Klassen), **keine Schülernamen an
  KI-Dienste oder fremde Server.** Noten sieht nur die eigene Lehrkraft.
- Ideen, die beim Bauen auffallen, kommen ins Backlog (Herkunft C), nicht in den PR.
- Ehrlich sein bei Ungetestetem.

## Design (verbindlich: Richtung A „Papier und Petrol“)

Quelle: `docs/DESIGN.md`, Werte in `design/tokens.css`, Bausteine in `app/src/app.css`. **Keine neuen Farben**, keine
neuen Schriftgrößen außerhalb der Tokens, nicht an iDoceo orientieren.

- Warmes Papier `--leo-papier` als Hintergrund, weiße Karten `--leo-karte` mit feiner Linie `--leo-linie`, keine Schatten
  außer für Schwebendes (`--leo-schatten-pop`, `--leo-schatten-dialog`).
- **Eine Akzentfarbe** Petrol `--leo-akzent` (hell `--leo-akzent-hell`) für aktiv, gewählt, Hauptknopf, Fokus. Sonst nichts.
- Bedeutungsfarben reserviert: `--leo-warnung` (rot) nur für Fehler, Grenze, UE; `--leo-stern` (Gold) nur für Hinweis-Symbole,
  Text in Gold mit `--leo-stern-text`.
- Schrift Inter (mitgeliefert), Zahlen mit `tabular-nums`, Dezimalkomma. Seitentitel 22 px, Fließtext 14 px, nichts unter
  12 px.
- 4er-Raster für Abstände; Rundungen über `--leo-r-*`. Tippziele mindestens 44 px (`--leo-ziel-touch`, gilt automatisch für
  `.knopf`, `.chip`, `.eingabe` unter `pointer: coarse`).
- Bausteine wiederverwenden: `.knopf` / `.knopf.haupt`, `.chip`, `.eingabe`, `.karte`, `.umschalter`, Reiter mit
  Petrol-Unterstrich, `Seitenkopf.svelte`, `MehrMenue.svelte`, Werkzeug-Kachel, Hinweisleiste. **Höchstens ein Hauptknopf je
  Ansicht.**
- Schwebende Fenster, Blätter und Menüs schließen bei Klick daneben und mit Escape (E175).
- Begriffe: „Klasse“ (nicht Kurs), „Live-Stunde“, „mündliche Leistungen“, „Interaktiver Unterricht“.
- Neue Seiten oder Zustände müssen den Rundgang bestehen (kein Überlauf bei 390/768/1920 px, keine axe-Fehler).

---

## 1. Ziel

Konstantin (10.12.): „Ich finde nicht, wie man ein Quiz oder andere Dinge vorbereitet … sie müssen vorbereitet werden können,
um sie im Unterricht nur noch aufzurufen, und als Material an eine Stunde gehängt werden können.“

Nach diesem Auftrag gilt: **Ein Ding, ein Weg.** Alles, was Schülerinnen und Schüler am Handy machen (Quiz, Leserennen,
Umfrage, Wortwolke, Meinungslinie, Zuordnen, Themenvergabe …), ist ein **Mitmach-Element**. Man legt es unter
**Planung › Interaktiver Unterricht** vorab an, hängt es im Stundenblatt an eine Stunde und startet es in der Live-Stunde
mit **einem** Tipp.

## 2. Ist-Stand (main, 11.12.2026, Version 0.13)

- Ort heute: Planung › Reiter **„Sammlung“** (`app/src/routes/planung/+page.svelte`, `Reiter = 'woche' | 'klassen' |
  'sammlung'`, `?reiter=sammlung`). Inhalt: `app/src/lib/ui/Sammlung.svelte` mit „Meine Sammlung“ (Quiz und Leserennen),
  gemerkten Fragen, Verlauf, Arten-Schaltern und `MeineReihen.svelte`. `/interaktiv` leitet auf die Sammlung um. Ist nur das
  Modul Interaktiv an (ohne Planung), heißt der Leistenpunkt „Interaktiv“.
- Gespeicherte Runden: `d.einstellungen.mitRunden: MitRunde[]` (`app/src/lib/typen.ts`), `art: 'quiz' | 'lesen'`, `folien:
  MitVorlage[]`, `stufen`, `gelaufen` (ohne Namen). Helfer in `app/src/lib/wettkampf.ts` (`neueRunde`, `rundeKurz`,
  `rundeFehlt`, `rundeAlsText`, `rundeAusText`).
- Gemerkte Blitzfragen: `d.einstellungen.mitVorlagen: MitVorlage[]`, entstehen nur in der Live-Stunde („für später merken“).
  Arten und Gruppen: `MIT_ARTEN`, `MIT_GRUPPEN`, `artName`, `artenAn`, `optionen` in `app/src/lib/mitmachen.ts`.
- Quiz-Editor (E226/E227, gemergt): `RundeEditor.svelte` mit Reitern Baukasten | Studio | Text | Mit KI,
  `QuizBaukasten.svelte`, `QuizFelder.svelte` (Felder je Art: Auswahl, Wahr/falsch, Schätzen, Reihenfolge, Zuordnen,
  Freitext), `QuizProbe.svelte` (Probespiel nur Quiz), Logik `app/src/lib/quizbau.ts`.
- Felder für Zuordnen und Themenvergabe der Blitzfragen (E228): in `MitmachenKarte.svelte`, Doku
  `docs/konzept/mitmach-editor/README.md`, Browser-Test `tests/mitmachfelder.mjs`.
- Stundenblatt: `app/src/lib/ui/StundenBlatt.svelte`. Heute zwei Auswahllisten „+ Quiz oder Leserennen …“ (schreibt
  `lernstoff.runden: string[]`) und „+ gemerkte Frage …“ (kopiert nach `lernstoff.fragen: MitVorlage[]`). Ablauf der Stunde:
  `lernstoff.ablauf` (eine Zeile je Schritt, „10 Einstieg“), Logik `app/src/lib/ablauf.ts`. Material: `MaterialListe.svelte`.
- Live-Stunde: `app/src/routes/stunde/[id]/+page.svelte`, Werkzeug-Kacheln (`werkzeugGruppen`, E175), Karte
  `MitmachenKarte.svelte` zeigt „Für diese Stunde vorbereitet“ erst **in** der Karte (zwei Tipps). Tafel: `Tafel.svelte`,
  `MitTafel.svelte`. Die Live-Stunde zeigt schon „n vorbereitet“ am Werkzeug.
- Suche Strg+K: `app/src/lib/suche.ts` (`suchen`), Oberfläche `Suche.svelte`, Test `tests/suche.test.ts`.

## 3. Was gebaut wird

### M1 Reiter „Interaktiver Unterricht“ (Bilder 1 und 2)
1. Reiter „Sammlung“ heißt **„Interaktiver Unterricht“** (Kurzform am Handy „Interaktiv“). URL-Wert neu `?reiter=interaktiv`;
   `?reiter=sammlung` und `/interaktiv` leiten weiter (alte Lesezeichen). Ist nur Interaktiv an, heißt der Leistenpunkt
   weiter „Interaktiv“.
2. **„Meine Reihen“** zieht in den Reiter **Klassen** (gehört zur Reihenplanung). Funktion unverändert.
3. Oben **„Neu vorbereiten“**: alle freigeschalteten Arten (`artenAn`) als Kacheln, gruppiert wie in `MIT_GRUPPEN`
   (Abfragen, Üben, Sammeln, Stimmung, Organisieren), davor eine Gruppe **Wettkampf** (Quiz, Leserennen) und danach
   **Mehrere Fragen** (Fragenfolge). Ein Tipp öffnet den passenden Editor: Quiz und Leserennen den
   bestehenden `RundeEditor`, alle anderen Arten den neuen Fragenfolgen-Editor (Punkt 5).
4. Darunter alle Elemente als **Kacheln** mit Suche und Filtern (Art, Fach, „noch nicht geplant“), neueste zuerst. Auf jeder
   Kachel: Art, Titel, Kurzinfo (`rundeKurz`), wofür geplant („Do 17.12. · 2FOS 25-1 · Einstieg“) oder wann zuletzt gelaufen
   (ohne Namen). Knöpfe: **An Stunde hängen**, Bearbeiten, Kopie, Löschen (mit Rückgängig). Platz für „Ausprobieren“ freihalten
   (kommt in Auftrag 02; in diesem PR nur für Quiz, dort mit dem vorhandenen `QuizProbe`).
5. **Fragenfolge** als neue Art eines Elements: `MitRunde.art` wird `'quiz' | 'lesen' | 'folge'`. Eine Fragenfolge ist eine oder
   mehrere Blitzfragen beliebiger Art nacheinander, **ohne Punkte**. Eine einzelne Umfrage ist eine Fragenfolge mit einer Frage.
   Editor: links die Fragen (sortieren per Ziehen und per „nach oben/unten“), Mitte die Felder der gewählten Art, rechts Vorschau
   Tafel und Handy. **Felder nicht neu bauen:** `QuizFelder.svelte` für Auswahl, Reihenfolge, Zuordnen, Freitext; die
   E228-Felder für Zuordnen und Themenvergabe; für die übrigen Arten die Eingaben, die `MitmachenKarte.svelte` heute schon
   nutzt, als eigene kleine Komponente herauslösen und an beiden Stellen verwenden. Je Frage: mit Namen oder anonym, Zeit,
   Ergebnis sofort oder erst nach „Zeigen“ (nur, wo die Art das heute schon kann).
6. Optionales Feld `fach?: string` an `MitRunde` (Auswahl aus den Fächern der eigenen Klassen, für Filter und Vorschlag im
   Stundenblatt).
7. **Umzug der gemerkten Fragen:** Beim ersten Start nach dem Update wird jede `mitVorlagen`-Frage einmalig zu einer
   Fragenfolge mit genau dieser Frage (Titel = Fragetext gekürzt). Danach ist `mitVorlagen` leer; „für später merken“ in der
   Live-Stunde legt künftig direkt eine Fragenfolge an. Der Umzug ist idempotent (zweimal ausführen ändert nichts) und läuft
   auch auf dem zweiten Gerät nach dem Abgleich ohne Doppelte (feste Ids aus dem Inhalt ableiten oder Umzug-Merker setzen).
8. **Strg+K** findet Elemente nach Titel und kennt die Aktionen „Neues Quiz“, „Neue Umfrage“, „Neue Fragenfolge“ (öffnen den
   Editor unter Interaktiver Unterricht).
9. Der Erklärkasten „Mitmachen: so geht es“ wird kürzer und nennt die vier Schritte: Vorbereiten · An Stunde hängen ·
   In der Live-Stunde starten · Ausprobieren.

### M2 Anhängen im Stundenblatt (Bild 3)
1. Unter „Für die Stunde bereit“ ein Knopf **„+ Mitmachen“** neben „+ Material“ und „+ Methode“. Er öffnet eine schwebende
   Liste mit Suche: zuerst passendes Fach, dann zuletzt bearbeitet; bereits angehängte mit „angehängt ✓“; darunter
   **„Neu für diese Stunde“** mit den Arten. Neu Angelegtes landet in der Sammlung **und** hängt sofort an der Stunde.
2. Angehängte Elemente stehen in derselben Liste wie Dateien, mit **Phase** (Auswahl aus den Schritten von `lernstoff.ablauf`,
   sonst „ohne Phase“) und Knopf „Ausprobieren“ (Quiz jetzt, andere Arten ab Auftrag 02). Im Ablauf steht an der Phase ein
   kleines Zeichen „▶ Quiz Linking words“.
3. Datenmodell: `lernstoff.runden: string[]` bleibt. Neu optional `lernstoff.rundenPhase?: Record<string, string>` (Id →
   Phasenname). `lernstoff.fragen` (alte Kopien) wird beim Anzeigen wie eine Fragenfolge behandelt und bleibt erhalten; nichts
   geht verloren, nichts wird automatisch umgeschrieben.
4. Ersetzt die beiden heutigen Auswahllisten.
5. Wochenansicht/Stundenkachel in der Planung: kleines Kennzeichen „▶ 2“ für angehängte Mitmach-Elemente.

### M3 Aufrufen in der Live-Stunde und an der Tafel (Bilder 4 und 5)
1. In den Werkzeugen ganz oben eine Gruppe **„Für diese Stunde vorbereitet“**, nur wenn etwas angehängt ist: je Element eine
   breite Werkzeug-Kachel mit „▶ Starten“, Material der Stunde daneben mit „Öffnen“. Läuft gerade die passende Phase (aus
   `ablauf.ts` und Uhrzeit), ist das Element hervorgehoben („Einstieg · jetzt“, Petrol-Rand).
2. **„Starten“ öffnet den Raum und zeigt den QR-Code an der Tafel ohne Zwischenschritt.** Quiz und Leserennen starten wie
   heute; eine Fragenfolge stellt ihre erste Frage. Die Karte „Mitmachen“ bleibt für Spontanes und die ganze Sammlung.
3. An der Tafel in der Lehrkraft-Leiste unten **„Als Nächstes“**: die nächsten Fragen der Folge und die weiteren vorbereiteten
   Elemente, dazu „Weiter“, „Ergebnis ausblenden“, „Beenden“. Nie auf der gespiegelten Fläche.
4. Heute-Seite (`app/src/routes/+page.svelte`): an der Stundenkachel „2 Mitmachen bereit“.

## 4. Akzeptanzkriterien (Abnahme durch Konstantin)

1. Planung zeigt den Reiter „Interaktiver Unterricht“; alte Links `?reiter=sammlung` und `/interaktiv` landen dort. „Meine
   Reihen“ steht im Reiter Klassen.
2. Eine Umfrage, eine Wortwolke und eine Fragenfolge mit drei Fragen (Auswahl, Zuordnen, Meinungslinie) lassen sich vorab
   anlegen, ohne eine Live-Stunde zu öffnen.
3. Vorhandene gemerkte Fragen erscheinen nach dem Update als Fragenfolgen, jede genau einmal, auch nach Abgleich mit einem
   zweiten Gerät.
4. Im Stundenblatt hängt „+ Mitmachen“ ein Quiz an (Phase Einstieg) und legt aus der Stunde heraus eine neue Umfrage an, die
   danach auch in der Sammlung steht.
5. In der Live-Stunde steht „Für diese Stunde vorbereitet“ oben; ein Tipp auf „Starten“ zeigt den QR-Code an der Tafel.
6. An der Tafel führt „Als Nächstes“ durch die Fragenfolge bis „Beenden“.
7. Alte Stunden mit `lernstoff.fragen` oder `lernstoff.runden` zeigen ihre Elemente weiter an und starten sie.
8. Quiz-Editor, Probespiel, Quizspiel mit Handys, Avatare und Mischen laufen wie vorher.

## 5. Tests (Pflicht)

- Neuer Unit-Test `app/tests/mitvorbereiten.test.ts`: Umzug `mitVorlagen` → Fragenfolgen (einmal, zweimal, zwei Geräte mit
  gleichen Vorlagen, leere Liste); Anzeige alter `lernstoff.fragen` als Folge ohne Verlust; `rundenPhase` an- und abhängen;
  Filter „noch nicht geplant“; Suche nach Titel.
- Neuer Browser-Test `app/tests/mitvorbereiten.mjs` (Skript `npm run mitvorbereiten`, Schritt in `pruefen.yml`): Umfrage unter
  Interaktiver Unterricht anlegen → im Stundenblatt anhängen (Phase) → Live-Stunde öffnen → mit einem Tipp starten → QR an der
  Tafel sichtbar → „Als Nächstes“ → Beenden. Dazu Neu aus dem Stundenblatt. Bildschirmfotos PC und iPad quer.
- `tests/rundgang.mjs`: in `SEITEN` `/planung?reiter=sammlung` durch `/planung?reiter=interaktiv` ersetzen und den
  Fragenfolgen-Editor sowie die „+ Mitmachen“-Liste offen prüfen (Überlauf, axe).
- `npm run zweigeraete` um ein angehängtes Element mit Phase erweitern (beide Geräte sehen es nach dem Abgleich).
- Alle Prüfungen aus den Arbeitsregeln grün, dazu `tests/quizbaukasten.mjs`, `tests/mitmachfelder.mjs`, `npm run quizspiel`.

## 6. Ausdrücklich nicht bauen

- Keinen Probelauf für Nicht-Quiz-Arten und kein „Mit eigenem Handy testen“ (Auftrag 02).
- Keine Änderung an Punkten, Leveln, Risiko oder Tempo-Bonus des Quiz.
- Keine Bilder je Frage, keinen Upload, keinen Vorlagenkatalog (VK1), keinen Austausch zwischen Lehrkräften.
- Keine Optimierung der Planungsseiten fürs Handy (darf nur nicht brechen). Schülerseiten am Handy bleiben wie sie sind.
- Keine Ergebnisse je Person speichern; `gelaufen` bleibt ohne Namen.
- Nichts an KI-Dienste senden.

## 7. Doku

`docs/ENTSCHEIDUNGEN.md` (E229), `docs/BACKLOG.md` P29 „M1–M3 umgesetzt als Entwurf, E229“, `docs/konzept/mitmachen-vorbereiten/
KONZEPT.md` Abschnitt 6 (offene Fragen 2 und 3 als entschieden markieren, siehe unten), `docs/QUIZ_WETTKAMPF.md` (wo man
vorbereitet), `docs/PROTOTYP_UNRAID.md` Funktionsliste, Einführungstour (`app/src/lib/tour.ts`) Schritt Planung anpassen.

**Festlegungen für die offenen Fragen im Konzept:** Gemerkte Fragen werden automatisch zu Fragenfolgen (Empfehlung des
Konzepts). „Mit eigenem Handy testen“ kommt erst mit Auftrag 02.
