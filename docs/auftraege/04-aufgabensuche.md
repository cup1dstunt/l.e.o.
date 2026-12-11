# Bauauftrag 04: Aufgabensuche in Strg+K („Quiz erstellen“, „Nachschreiber eintragen“ …)

Stand 11.12.2026 · Auftraggeber: Konstantin · Plan aus E228: `docs/konzept/aufgabensuche/PLAN.md` · vorgesehene Nummer
**E232**, Version **0.17**. **Setzt Auftrag 01 voraus** (Ziel „Interaktiver Unterricht“, Aktionen „Neues Quiz“, „Neue Umfrage“).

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

Eine Lehrkraft beschreibt in Strg+K eine **Tätigkeit** und landet direkt am richtigen Arbeitsschritt. Die heutige Suche nach
Schülerinnen und Schülern, Klassen und Inhalten bleibt unverändert erreichbar. Damit finden auch Kolleginnen und Kollegen, die
L.E.O. nicht kennen (Umsteiger von Papier, iDoceo, UPZ, eigenem Excel), Funktionen über ihre eigenen Worte.

## 2. Ist-Stand

- Such- und Rankinglogik: `app/src/lib/suche.ts`, Funktion `suchen(d, eingabe, opt)` liefert `SuchTreffer` (`text`, `neben`,
  `href` oder `aktion`, `sensibel`). Aktionen heute: Schnellnotiz (`notiz …`), Sichtschutz. Module über `istAn`, `MODULE`
  aus `app/src/lib/module.ts`.
- Oberfläche: `app/src/lib/ui/Suche.svelte`. Test: `app/tests/suche.test.ts`. Sichtschutz-Regeln E217/E218 gelten weiter.
- Nach Auftrag 01: Aktionen „Neues Quiz“, „Neue Umfrage“, „Neue Fragenfolge“ und Elementsuche nach Titel existieren schon;
  dieser Auftrag baut darauf auf und verdoppelt sie nicht.

## 3. Was gebaut wird

1. **Katalog** `app/src/lib/aufgaben.ts`: Liste von Tätigkeiten mit `id`, Anzeigetext, Synonymen (Kleinschreibung, ohne
   Umlaut-Probleme: „ae“ = „ä“), benötigtem Modul, benötigtem Kontext (`keiner` | `klasse` | `fall`) und Ziel-URL-Bauer.
   Erster Umfang (mindestens):
   | Tätigkeit | Synonyme (Auswahl) | Ziel | Kontext |
   |---|---|---|---|
   | Quiz erstellen | neues quiz, quiz anlegen, kahoot | Planung › Interaktiver Unterricht, neuer Quizentwurf | keiner |
   | Umfrage vorbereiten | umfrage, abstimmung, wortwolke | dito, neue Fragenfolge der Art | keiner |
   | Nachschreiber eintragen | nachschreiben, nachschreibetermin, klausur verpasst | Nachschreiben, offener Fall | Fall |
   | Sitzplan ändern | plätze tauschen, sitzordnung | Sitzplan der Klasse | Klasse |
   | Note eintragen | noten eingeben, klausur eintragen | Notenbuch der Klasse | Klasse |
   | Stunde planen | stundenblatt, unterricht vorbereiten | Planung › Woche, Stundenblatt der nächsten Stunde | Klasse |
   | Fehlzeiten ansehen | fehlstunden, abwesenheit, 30 prozent | Fehlzeiten/Konferenz der Klasse | Klasse |
   | Zeugnisliste | endnoten, notenschluss | Halbjahr | Klasse |
   Weitere nur, wenn ihr Ziel heute schon eine eigene URL hat. Keine Tätigkeit für ein ausgeschaltetes Modul.
2. **Rangfolge:** exakte Tätigkeit zuerst, dann Wortkombinationen, dann die bisherigen Namens- und Inhaltstreffer. Gruppe
   „Aufgaben“ mit eigener Überschrift über den anderen Treffern, höchstens 3 Aufgaben.
3. **Kontextwahl in `Suche.svelte`:** Braucht eine Aufgabe eine Klasse, übernimmt sie die gerade geöffnete; sonst zeigt die
   Suche in derselben Liste die zuletzt genutzten und weiteren aktiven Klassen (Klasse + Fach, damit gleichnamige
   unterscheidbar sind). Pfeiltasten, Enter, Escape geht von der Klassenwahl zurück zur Eingabe. Gibt es keinen offenen
   Nachschreibefall, öffnet sich die Übersicht mit einem Satz zur Voraussetzung.
4. Das Öffnen einer Aufgabe **schreibt keine Daten** (auch kein leerer Entwurf, bevor man tippt).
5. Suchtexte bleiben lokal, werden nicht gespeichert und nicht gesendet.

## 4. Akzeptanzkriterien

1. „quiz erstellen“, „nachschreiber eintragen“, „sitzplan ändern“ führen mit Maus und mit Tastatur zum Ziel.
2. Ausgeschaltete Module liefern keine Aufgabe.
3. Zwei Klassen mit gleichem Namen sind in der Klassenwahl unterscheidbar.
4. Escape und Abbrechen ändern keine Daten.
5. Namenssuche, Schnellnotiz und Sichtschutz verhalten sich wie vorher (bestehende Tests grün).

## 5. Tests (Pflicht)

- `app/tests/aufgaben.test.ts` (an Skript `test` anhängen): Treffer und Rangfolge je Tätigkeit und Synonym, Umlaute, Modul aus,
  Kontext-Bedarf, keine Aufgabe bei Namen, die zufällig ein Synonym enthalten (z. B. Schüler „Note“), max. 3.
- `tests/suche.test.ts` erweitern: Aufgaben stehen vor Namen, Namen bleiben vollständig.
- `tests/rundgang.mjs`: Strg+K mit „quiz erstellen“ und Klassenwahl einmal öffnen (Überlauf, axe).
- Alle Prüfungen aus den Arbeitsregeln grün.

## 6. Ausdrücklich nicht bauen

- Keine KI- oder Online-Suche, kein Sprachmodell, keine Tippfehler-Bibliothek; einfache Normalisierung reicht.
- Keine Statistik darüber, was gesucht wurde.
- Keine neuen Zielseiten; nur vorhandene Seiten anspringen.

## 7. Doku

`docs/ENTSCHEIDUNGEN.md` (E232), `docs/konzept/aufgabensuche/PLAN.md` als „gebaut (Entwurf)“ markieren, Einführungstour
(`app/src/lib/tour.ts`) im Schritt zur Suche um ein Beispiel „quiz erstellen“ ergänzen.
