# QA 4 · Bedienung aus Lehrkraftsicht (Claude)

Bestandsaufnahme, **keine Produktänderung**. Kennungen Q4-01 ff. Auftrag: `docs/qa/QA4-Claude.md` (Branch `codex/qa3-qa4-auftraege`).
App-Stand: `216ea51` (main nach PR #209). Alle Läufe in der gebauten App (`app/build`), mit erfundenen Daten (`docs/testfaelle/fantasie-sicherung.json`, 7 Klassen, 115 Personen), je Person ein eigenes Browserprofil. Fiktive Uhr: Do 17.12.2026.

## 1. Umgebung und Grenzen

| Punkt | Wert |
|---|---|
| Browser | Chromium (Playwright 1.63.0), headless. **Firefox und WebKit sind nicht installiert** → nicht geprüft |
| Hardware | Linux-Container. **Kein echtes iPad/Safari, keine Windows-Skalierung, kein Beamer** → nicht geprüft, nur Emulation (Viewport, Touch, DPR) |
| Gerätegrößen | 1920×1080, 1366×768, 1024×768 (Touch, DPR 2), 768×1024 (Touch, DPR 2), Handy 390×844 (Touch, DPR 2) |
| Tafel | 1920×1080 DPR 1, 3840×2160 DPR 1 (100 %, Zoom 1,0), 1920×1080 CSS-px mit DPR 2 |
| Server | Für Mitmachen/Kanban: echter Abgleich-Dienst aus dem Repo, Test-Einladung, temporäres Datenverzeichnis |
| Nicht genutzt | Feedback-Werkzeug, WebUntis-Detailprüfung, echte Schul-Logins, externe Dienste |

Wiederholen: `cd app && npm ci && npm run build`, danach `cd docs/qa/qa4-tests && node <skript>.mjs` (siehe `README.md`).

## 2. Abdeckungstabelle

Stufen: **E** = selbst Ende-zu-Ende gelaufen (Ergebnis sichtbar und wieder geöffnet), **T** = nur durch vorhandenes Repo-Skript abgedeckt (von mir ausgeführt, nicht selbst durchgespielt), **A** = nur Anzeige/Auswahl/Rückweg geprüft (Rundgang 183 Seitenaufrufe, 0 Fehler), **–** nicht ausgeführt.

| Modul / Format | Stufe | Nachweis |
|---|---|---|
| Einrichten: Onboarding (5 Startpunkte), Modulwahl, Leer-Profil | E | `onboarding.mjs`, `u1-frisch.mjs`, Q4-01/02 |
| Schnellwahl/Suche Strg+K | E | `u5-tastatur.mjs` (Treffer → Klasse → Zurück) |
| Heute, Stundenplan (Woche/Tag), Wochenrückblick | E/A | `u1-planung.mjs`, `cl-recheck.mjs` |
| Planung: Woche → Stundenblatt → Klassenplanung → Zurück | E | `u1-planung.mjs`, Q4-03 |
| Stunde verschieben/absagen/neu öffnen | – | nicht ausgeführt (siehe 7) |
| Live-Stunde: Anwesenheit, Verspätung, Sitzplan, Material, Beenden | E | `u2-live.mjs`, Q4-04/05 |
| Tafel (7 Reiter, Verlassen ohne Zustandsverlust) | E | `u2-live.mjs`, `u5-tafel.mjs` |
| Mitmachen: Umfrage (2 Handys, echter Server, Verlauf) | E | `u2-umfrage.mjs` (Verlauf-Eintrag nicht bis zum Ergebnis wieder geöffnet) |
| Mitmachen: Galerie (Text, 2 Gruppen, Sichtbarkeit, Freigabe) | E | `u2-galerie.mjs`, Q4-07/08 |
| Galerie mit Datei/Bild | T | `npm run galeriebilder` (ok); Aufbau nur über Interaktiv › Galerie erstellen |
| Gruppenarbeit: Kanban (2 Gruppen, Lehrersicht, Link beenden) | E | `u2-kanban.mjs` |
| Leserennen, Quiz (Quiz-Wettkampf), Lückentext | T/E | `lesebaukasten`, `quizspiel`, `quizbaukasten` (T); Lückentext-Grenze selbst `luecken.mjs` (E) |
| Sammlung exportieren/importieren (frisches Profil) | T | `npm run sammlung`, `teilen` (ok, inkl. 5 Fehlerfälle) |
| Notenbuch, + Leistung (Abbruch, Speichern, Wieder öffnen) | E | `u3-leistung.mjs`, Q4-06 |
| Klausur planen/auswerten, Einreichen/Genehmigung | E | `u3-klausur.mjs`, `u3-genehmigung.mjs`, `u3-gh.mjs` |
| Nachschreiben (Auswahl, Termin, Wiederöffnen) | E | `u3-nach.mjs`, Q4-10 |
| Mündliche Bewertung (Schülerkarte, Smiley, Wiederöffnen) | E | `u3-muendlich.mjs` |
| Klassenleitung, Halbjahresende, Notenstand, Auswertung | A | `u3-leistung.mjs`, `u3-auswertung.mjs` |
| Klassensprecherwahl, Konferenz, Vertretung, Kann-Liste, EWH, Kalender | A | nur Rundgang |
| „Bericht“ | – | **Es gibt keine Route `/bericht`** (404 „Diese Seite gibt es nicht“). Gemeint ist wohl Auswertung bzw. Wochenrückblick; Dokumentation und Auftrag nennen es nicht eindeutig (siehe 7) |

## 3. Ergebnisse je Prüfblock

**U1 Einrichten und planen.** Ein Profil aus der Fantasiedatei funktioniert zügig. Ein frisches Profil stößt auf Q4-01 und Q4-02. Planung: Auswahl der Klasse bleibt in der URL, die Woche nicht (Q4-03). CL-01/02/03/09/12/19 sind unverändert offen (Abschnitt 5).

**U2 Unterricht.** Anwesenheit mit einem Tipp, Material, Stundenende (Panel mit Namenchips, Hausaufgabe, Tafelbild) und das Verlassen der Tafel mit der Auswahl „Tafel beendet“ sind gut: nach dem Zurückkehren steht „31 von 31 da“ unverändert. Umfrage und Kanban liefen mit zwei getrennten Handyprofilen; Zähler („2 Antworten von 31“), Gruppenseite und „Gruppenlink beendet“ stimmen. Schwächen: Q4-04, Q4-05, Q4-07, Q4-08.

**U3 Bewerten und auswerten.** Notenbuch → Klausur → Rechenweg ist nachvollziehbar. Leer, fehlend und gespeichert sind unterscheidbar: Notenbuch zeigt „·“ für leer, „E“/„UE“/„offen“ als Status und „noch keine Klausurnote, Note nur vorläufig“; Halbjahresende nennt „leer: Vokabeltest QA“ je Person und „Nachschreiben offen“. Eine neu angelegte Leistung samt Wert überlebt das Verlassen der Seite. Abbrechen legt nichts an. Nachschreiben: Termin und Raum bleiben nach Neuladen („Mails 0/2 · Noten 0/2“).

**U4 Wünsche (Einreichen, Galerie, Lückentext, Umfrage).** Siehe Abschnitt 6.

**U5 Geräte und Zugang.** Kein horizontales Scrollen der Seite in 5 Größen × 13 Seiten (`ergebnisse/u5-geraete.json`). Mit 200 % Schrift auf dem Handy (Heute, Stunde, Notenbuch) kein Seitenüberlauf, Hauptknopf bleibt sichtbar. Tastatur: Fokusring überall vorhanden, Strg+K funktioniert. Schwächen: Q4-11, Q4-12, Q4-13, Q4-14.

## 4. Befunde

Schwere: **hoch** = stört im Unterricht, **mittel** = Umweg/Missverständnis, **niedrig** = Feinschliff. Alle Befunde Chromium, außer wo anders angegeben.

### Q4-01 Import nach „Papier/iDoceo/Noch nichts“ ist aus, Klassen leer ohne Weg zur Datei — hoch
- **Ansicht/Ausgang:** frisches Profil, Onboarding.
- **Klicks:** Startpunkt „Papier und Stift“ (oder iDoceo, Noch nichts Festes) → Modulvorschlag → „Leer anfangen“ → Klassen.
- **Erwartung:** ein Weg, Klassen anzulegen oder aus Datei zu holen.
- **Beobachtung:** Import-Modul ist ausgeschaltet (Papier 15/26, iDoceo 19/26, Noch nichts 20/26 Module; nur UPZ 11/26 und Excel 13/26 lassen Import an). Klassen-Seite: „Noch keine Klassen. Unter Mehr › WebUntis und IServ holst du sie aus deinem Stundenplan.“ Die Erste-Schritte-Kachel „… oder einer Datei (UPZ, Excel, iDoceo)“ führt nur zu `/mehr/webuntis`. `/import` zeigt „Import ist ausgeschaltet … Einschalten“. Eine manuelle „Klasse anlegen“-Funktion gibt es nur im Import („+ neue Klasse“).
- **Gerät:** alle. **Auswirkung:** Lehrkräfte ohne WebUntis (und iDoceo-Umsteiger!) kommen nicht weiter.
- **Kleinster Fix:** Import bei allen Startpunkten an lassen oder auf der leeren Klassen-Seite einen Link „Klasse anlegen / Datei übernehmen“ (schaltet Import ein).
- Quelle: `ergebnisse/u1-onboarding.json`, `bilder/u1-frisch-fhd-*`.

### Q4-02 Einführungstour sperrt nach der Einrichtung alles — niedrig
- **Klicks:** Einrichtung „Fertig“ → irgendein Link.
- **Beobachtung:** 9-Schritte-Tour (`.tour .schleier`) fängt alle Klicks ab, bis sie mit Escape oder × geschlossen wird. **Erwartung:** Tour optional überspringbar sichtbar. **Fix:** „Später“-Knopf an Schritt 1 und Klick außerhalb schließt.

### Q4-03 Planung: Woche nicht in der Adresse, Zurück springt auf die aktuelle Woche — mittel (verwandt CL-02)
- **Klicks:** Planung → Woche 04.01. wählen → Stunde 07.01. (Stundenblatt) → Browser-Zurück.
- **Beobachtung:** `/planung?klasse=…` trägt die Klasse, nicht die Woche. Zurück landet auf „Woche ab 14.12.“. Das Stundenblatt ist ein Seitenpanel ohne Adresse; Zurück verlässt dann die Planung ganz (landet auf Heute). Escape schließt das Panel und gibt den Fokus an die Karte zurück (gut).
- **Fix:** `?woche=JJJJ-MM-TT` und `?stunde=` in die Adresse schreiben (replaceState).

### Q4-04 Verspätungs-Dialog der Live-Stunde: kein Abbrechen, Escape wirkt nicht — hoch (CL-04-Familie)
- **Klicks:** Live-Stunde → Schülerkarte → „kommt doch“/„verspätet …“.
- **Beobachtung:** Dialog (+5/+10/+15/+20/+30, eigene Zeit, „Fehlt doch“, „Pünktlich da“, „Verspätung speichern“) hat keinen neutralen Abbrechen-Knopf; Escape tut nichts; nur Klick auf den Hintergrund schließt; die Schülerkarte bleibt dahinter offen. Unter Zeitdruck wird versehentlich eine Verspätung gespeichert oder der Dialog „klebt“.
- **Gerät:** FHD (Maus), auf Tablet gleiche Struktur. **Fix:** Abbrechen-Knopf plus Escape; Code: `stunde/[id]/+page.svelte` um Zeile 907.

### Q4-05 Anwesenheit: kein Rückgängig, Layout springt — mittel
- **Klicks:** Platz antippen → „fehlt“.
- **Beobachtung:** Platz wird zur leeren gestrichelten Fläche; Chipzeile „Nicht im Raum: Name kommt doch“ erscheint **über** dem Plan und schiebt alle Kacheln um ca. 50 px nach unten. Kein „Rückgängig“, Strg+Z ohne Wirkung. Rückweg: „kommt doch“ → Dialog → „Pünktlich da“ (2 Klicks plus Dialog aus Q4-04).
- **Fix:** Chipzeile reservierter Platz oder unter dem Plan; „Rückgängig“-Pille nach Anwesenheitsänderung.

### Q4-06 Notenbuch „+ Leistung“: Escape schließt nicht, Fokus nicht im Dialog — mittel (CL-04 bestätigt)
- **Beobachtung:** Fokus bleibt außerhalb, Tab verlässt den Dialog (10 von 10 Versuchen), Escape ohne Wirkung; „Abbrechen“ funktioniert und legt nichts an. **Fix:** Fokusfalle und Escape wie bei anderen Fenstern (Material-Fenster macht es richtig).

### Q4-07 Galerie im Live-Schnellstart kennt nur Text, Aufgabe darf trotzdem „Foto“ verlangen — mittel
- **Klicks:** Live-Stunde → Mitmachen → Weitere Arten (6) → Galerie → Aufgabe „Zeigt … als Foto“ → Starten; Handy.
- **Beobachtung:** Handyseite: nur Textfeld („Höchstens 600 Zeichen“), **kein Dateifeld**. Bilder gehen nur über Interaktiv › Galerie erstellen › „Abgabe pro Gruppe“ = Datei (vom Repo-Test `galeriebilder` abgedeckt). Das Formular im Schnellstart sagt nicht, dass Bilder dort nicht gehen.
- **Fix:** Hinweis im Schnellstart („Nur Text. Für Bilder: Interaktiv › Galerie erstellen“) oder die Datei-Option dort anbieten.

### Q4-08 Galerie freigeben geht nicht an der Tafel — mittel
- **Klicks:** Galerie läuft, zwei Gruppen haben abgeschickt; Tafel offen.
- **Beobachtung:** Tafel zeigt „2 Ergebnisse eingegangen. Sie erscheinen, wenn deine Lehrkraft sie zeigt.“ (dazu doppelt „2 Antworten von 31“) ohne Knopf. Der Knopf „Galerie an der Tafel zeigen“ liegt nur in der Karte „Mitmachen“ der Live-Stunde, also muss man die Tafel erst beenden. Nach dem Zeigen stehen dort „Ausblenden“ je Eintrag und „An der Tafel“. Gruppe 2 sieht vor der Freigabe nichts von Gruppe 1 (gut, geprüft).
- **Fix:** „Jetzt zeigen“ auf der Tafel-Seite (Reiter Mitmachen) für die Lehrkraft; Doppelzähler zusammenführen.

### Q4-09 Lückentext: 9 oder mehr Lücken → unklare Fehlermeldung — mittel
- **Klicks:** Lückentext vorbereiten, Text mit 9 (oder 10) Lücken `___` tippen, Speichern.
- **Beobachtung:** Oben nur „Bitte vervollständige die Eingaben.“; die genaue Meldung „Bitte 1 bis 8 Lücken mit je drei Unterstrichen markieren.“ steht weit unten (y≈1076 bei 1080) außerhalb des Bildes. Es erscheinen nur 8 Lösungsfelder; die Vorschau zeigt 9 Lücken auf der Tafel, aber 8 Eingabefelder am Handy. 7 und 8 Lücken gehen. Das Limit 8 ist im Code gesetzt (`FrageFelder.svelte`, `mitvorbereiten.ts:219`, `teilen.ts:176`); eine tiefere Ursache habe ich nicht gesucht.
- **Fix:** Meldung am Feld und zum Fehler scrollen; „+ Lücke“ ist bei 8 schon deaktiviert, Tippen von Lücke 9 im Text per Zähler „8 von 8“ sichtbar machen.

### Q4-10 Nachschreiben: Terminfeld nach Auswahl unter dem Bild; Kürzel ohne Erklärung — niedrig
- **Beobachtung:** Nach Auswahl von 2 Personen liegt „Termin festlegen“ bei 1080 px Höhe außerhalb des sichtbaren Bereichs (kein automatisches Scrollen). Chips „E“, „?“, „Fehlzeit“, „N“ ohne Legende (die Überschrift erklärt nur „E und offen dürfen nachschreiben, UE nicht“). **Fix:** Panel anheften/scrollen, Legende.

### Q4-11 Notenbuch: Namenlinks nur 17 px hoch — niedrig (Erweiterung CL-12)
- 768×1024 mit Touch: 17 Namenlinks mit 17 px Höhe (Zeile höher, Tippfläche nicht). Heute zusätzlich drei Textlinks 17 px (siehe CL-12). **Fix:** Link über die ganze Zelle ziehen (`padding`).

### Q4-12 Tafel bei 4K/100 %: Bedienleiste und Hinweise bleiben klein — niedrig
- 3840×2160, Zoom 1,0: Namenrad und Namen skalieren mit, die Reiterleiste (ca. 14 px) und „Leertaste dreht · nur Anwesende“ (ca. 11 px) nicht; aus 5 m kaum lesbar. Bei 1080p und bei DPR 2 kein Überlauf, keine horizontale Bildlaufleiste. **Fix:** Tafel-Chrome mit `clamp()`/`vw`-Schrift. (Echter Beamer und Windows-Skalierung nicht geprüft.)

### Q4-13 Kein „Zum Inhalt springen“ — niedrig
- Von Heute braucht man 12 Tab-Schritte durch die Seitenleiste, bevor der Seiteninhalt erreicht wird. Fokusring ist überall sichtbar. **Fix:** Sprunglink als erstes Element.

### Q4-14 Namenrad: untere Namen stehen auf dem Kopf — niedrig
- Tafel › „Namen ziehen“: in der unteren Radhälfte ist die Schrift gedreht (siehe `bilder/u5-tafel-fhd-namenrad-1080p.png`). Das Rad öffnet als Standardreiter. Auf Distanz mühsam. **Fix:** Namen waagerecht in der Radmitte oder gewinnender Name groß einblenden (letzteres tut die App evtl. bereits, nicht getestet).

### Q4-15 Kleine Überlagerungen in der Live-Stunde — niedrig
- Zeitbalken-Nadel überdeckt „noch 85 min“ zu Stundenbeginn; „+ Notiz“ überlappt „Interaktiv einstellen“ (CL-16). Fix: Abstand/Position.

### Q4-16 Mehrere Fragen in einer Umfrage — Hinweis (kein Fehler)
- Eine Umfrage hat genau eine Frage (2–6 Antworten). Weitere Fragen entstehen, indem man ein weiteres Format hinzufügt; dann wird der Editor zum „Ablauf“ (Schritte „1 · Umfrage“, „2 · Umfrage“, leerer Schritt „Text fehlt“). Der Titel hat nur einen Platzhalter, keine Beschriftung. Die Liste „+ Weiteres Format hinzufügen“ ist flach (ca. 700 px) (CL-15). Das ist für Lehrkräfte, die „mehrere Fragen“ erwarten, nicht erkennbar.

**Positiv (belegt):** Tafel beenden mit Auswahl und Warnhinweis zur Bildschirmspiegelung; Stunde beenden als Panel; Rechenweg und Statusbegriffe im Notenbuch; „leer:“/„Nachschreiben offen“ im Halbjahresende; Klausur-Regel mit sichtbarer Quote und umschaltbarem Formular; Material-Fenster mit Escape und Fokusrückgabe; Rundgang 183 Ansichten ohne Fehler; Umfrage/Kanban/Galerie ohne Zugriff Dritter (Gruppe 2 sieht Gruppe 1 vor Freigabe nicht).

## 5. Stand der QA-1-Befunde (Referenz `216ea51`)

| ID | Status | Beleg |
|---|---|---|
| CL-01 „Woche“-Link auf Heute führt zum Wochenrückblick | offen (unverändert) | Link heißt „Woche“, Ziel `/woche` |
| CL-02 Kalender → Woche verliert den Tag | offen | `PlanAnsichten.svelte:29`, `?tag=` nur für Kalender |
| CL-03 Stunde aus dem Plan hebt „Heute“ hervor | offen | `bilder/cl03-stunde-nav-fhd.png` |
| CL-04 Fokus/Escape in Dialogen | **offen, erweitert** (Q4-04, Q4-06) | `bilder/cl04-…` |
| CL-09 Gantt zeigt 1084 von 1322 px | offen | `bilder/cl09-zeitstrahl-fhd.png` |
| CL-12 kleine Tippziele auf Heute | offen, erweitert (Q4-11) | 7 Ziele bei 768/1024/Handy |
| CL-15 flache Formatliste | teilweise verbessert (Suche, Kategorien, Symbole), Länge bleibt | Q4-16 |
| CL-16 Überlagerung „+ Notiz“ | offen (Q4-15) | |
| CL-19 Aktionsleiste Stunde läuft über | offen, auch Handy (190/273) | `bilder/cl19-*` |

## 6. Wünsche und fachliche Frage (U4), getrennt von Fehlern

| Wunsch/Frage | Stand | Anmerkung |
|---|---|---|
| Klausurauswertung „Zum Einreichen beilegen“ mit/ohne Genehmigungspflicht | **vorhanden** | Regel im Code: genehmigungspflichtig, wenn nicht Bestandene × 3 > Bewertete (mehr als ein Drittel). Dann „Zur Genehmigung geben“ (Aktenvermerk, alle korrigierten Arbeiten, Erwartungshorizont), sonst „Zum Einreichen beilegen“ (Einreichbogen plus drei Arbeiten: beste, nah am Schnitt, schwächste, per Auswahl tauschbar). Je Klasse im Lauf: 16/17 % → Einreichen, 43 % (6 von 14, GH 25-1) → Genehmigung; per Link „Trotzdem nur den Einreichbogen drucken“ bzw. „Genehmigungsformular drucken“ jederzeit wechselbar (`ergebnisse/u3-genehmigung.json`) |
| Verständlichkeit Galerie und anderer Formate | teilweise | Q4-07, Q4-08, Q4-16; Hilfe per Tipp/Fokus nicht systematisch geprüft |
| Anfangszustand „+ weiteres Format hinzufügen“ | vorhanden, aber lang | Q4-16 |
| Mehrere Fragen je Umfrage | teilweise | nur über „Ablauf“ (Q4-16) |
| Lückentext über 8 Lücken | **fehlend (bewusstes Limit 8)** | Q4-09; ob mehr als 8 fachlich gewünscht ist: **ungeklärt** |
| MEDIAN-Methoden vollständig | **fachlich ungeklärt** | Es lag keine MEDIAN-Referenzliste zum Abgleich vor, daher keine Vollständigkeitsaussage. In Gruppenarbeit gibt es u. a. „Präsentation (nach MEDIAN)“, „Präsentation mit Beobachtern“, „Arbeitsprozess“, „Podcast“, „Pitch“ |
| Rückgängig bei Anwesenheit | fehlend | Q4-05 |
| Eigene Klasse ohne WebUntis anlegen | fehlend außerhalb Import | Q4-01 |

## 7. Zahlen

- **Nicht ausgeführt:** Firefox, WebKit, echtes iPad/Safari, Windows-Skalierung und Beamer; Stunde verschieben/absagen/neu öffnen; eigener Ende-zu-Ende-Lauf von Leserennen, Quiz (nur Repo-Skripte), Sammlung-Re-Import und Bild-Galerie (nur Repo-Skripte); Wiederöffnen eines Umfrage-Ergebnisses aus dem Verlauf; Klassensprecherwahl, Konferenz, Vertretung, EWH nur als Anzeige; „Bericht“ (keine Route). Insgesamt 9 Fallgruppen.
- **Produktfehler/Auffälligkeiten:** 15 (Q4-01 … Q4-15) plus 1 Hinweis (Q4-16); davon hoch 2 (Q4-01, Q4-04).
- **Zerbrochene Testannahmen (nicht als Produktfehler gezählt):** 8. Uhrzeit ohne Zone wurde als UTC gelesen; Tour-Overlay blockierte Klicks; Namen auf Handyseiten sind gekürzt („Piotr A.“); „Beenden“ traf „Stunde beenden“; `input[type=text]` ohne type; Konto-Anlage zweistufig; „G2 sieht G1-Karten“ war kein Leck (gleiche Standardkarten); Tafel-Reiterfilter traf Elemente der Seite dahinter, deshalb sind die Reiter-Bilder für 4K/DPR 2 bis auf die beiden Namenrad-Bilder verworfen. Nicht-Produkt-Artefakte: `type=time` zeigt „11:50 AM“ in headless Chromium; „Link gültig bis 16:02“ nutzt reale Serverzeit.

## 8. Die fünf wichtigsten Änderungen nach Nutzen im Unterricht

1. **Q4-04/Q4-06** Abbrechen und Escape für den Verspätungs-Dialog und „+ Leistung“ (Fokusfalle): ein Fehlklick unter Zeitdruck darf nichts speichern.
2. **Q4-05** „Rückgängig“ für Anwesenheit und Chipzeile ohne Layoutsprung.
3. **Q4-01** Klassen anlegen oder aus Datei holen für alle Startpunkte (iDoceo-/Papier-Umsteiger).
4. **Q4-08** Galerie-Freigabe direkt an der Tafel, ohne die Tafel zu verlassen.
5. **Q4-03** Woche und Stundenblatt in die Adresse (Zurück bleibt, wo man war).

Danach: Q4-09 (Lückentext-Meldung), Q4-07 (Hinweis Text vs. Bild), Q4-12 (Tafelschrift 4K).

## 9. Abschluss

- **App-SHA:** `216ea51` (main nach #209). **Test-SHA:** Commit dieses PR, steht im PR-Kopf.
- **Branch:** lokal `qa4/claude`, gepusht auf `claude/project-thread-h9xmet` (vorgeschriebener Entwicklungszweig dieser Sitzung).
- **Offene Entscheidungen:** (a) Soll Lückentext mehr als 8 Lücken können? (b) Wo soll die Freigabe einer Galerie liegen, an der Tafel oder nur in der Karte? (c) Welche MEDIAN-Referenzliste gilt für den Methodenabgleich? (d) Was ist mit „Bericht“ gemeint? (e) Gibt es Hardware (iPad, Windows-Beamer, Firefox/WebKit) für die offenen Läufe?
