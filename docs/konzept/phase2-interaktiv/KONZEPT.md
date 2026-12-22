# Phase 2 · Interaktiver Unterricht: Analyse und Verbesserungskonzept

Stand 18.12.2026, Basis main `71610bb` (nach #217). Nur Konzept, keine funktionalen Änderungen. Quellen: Code (`lib/mitmachen.ts`, `lib/interaktiv.ts`, `lib/mitvorbereiten.ts`, `lib/ui/FolgeEditor.svelte`, `Tafel.svelte`, `MitTafel.svelte`, `Wettkampf.svelte`), [QA 4](../../qa/qa4-tests/BERICHT.md), [QA 5](../../qa/QA5-Stand.md), Backlog „Unterricht und Tafel“, `material/median/`. Nicht selbst im Browser geprüft; Aussagen zu Tafelgrößen stützen sich auf Code und QA 4.

**Korrektur 18.12. (nach Bau):** A3 (Galerie: Hinweis im Schnellstart, Freigabe an der Tafel, Doppelzähler), die Lückentext-Fehlermeldung (A6) und „Weitere Umfragefrage hinzufügen“ im Einzelformat (A4, Teil) standen schon seit E247 auf main (Q4-07/08/09/16). Der Konzepttext stützte sich auf den QA-4-Bericht mit Stand `216ea51`. P2-3 entfällt deshalb als eigenes Paket und ist durch die Hilfekarten (P2-2, PR #220) abgedeckt. Gebaut als Entwurfs-PRs: P2-5 #219, P2-0/1/2 #220, P2-4 (Formatliste eingeklappt) #221.

## 1. Befund in einem Absatz

Der Funktionsumfang ist groß (rund 30 Arten, Baukasten, Probelauf, Sammlung, Wettkampf, Leserennen, 4 Methodenhelfer, druckbare Karten, 25 Planungsmethoden). Das Problem ist nicht „zu wenig“, sondern **Auffindbarkeit und Verständlichkeit**: Eine Lehrkraft sieht Namen wie „Bildmarkierung“, „Punktebudget“ oder „Galerie“ und weiß nicht, was sie tun müsste, was die Klasse sieht und was am Ende an der Tafel steht. Dazu kommt, dass die **Tafel kein einheitliches Layout** hat: Schriftgrößen sind pro Komponente teils `clamp()`, teils feste Pixel (`MitTafel` 16–22 px, `Wettkampf` 13–26 px), Bedienleisten skalieren auf 4K nicht mit (Q4-12).

## 2. Analyse aus Lehrkraftsicht

| # | Beobachtung | Beleg | Wirkung |
|---|---|---|---|
| A1 | Formatwahl ist eine Liste von Namen mit nur `title`-Tooltip (`title={a.hilfe}`). Auf Touch und per Tastatur unsichtbar. Kein Fragezeichen, keine Beispiele. | `FolgeEditor.svelte:114` | Wahl nach Bauchgefühl, Fehlstarts im Unterricht |
| A2 | `hilfe` ist ein Einzeiler je Art. Zweck, Vorbereitung, Ablauf und Ergebnis fehlen. | `MIT_ARTEN` | Neue Arten (ab `bildpunkt`) sind kaum erklärt |
| A3 | Galerie: Erklärung erst nach der Auswahl im Editor. Schnellstart kennt nur Text, die Aufgabe darf trotzdem „Foto“ verlangen (Q4-07). Freigabe nur in der Live-Karte, nicht an der Tafel (Q4-08), Doppelzähler. | QA 4 | Hohe Verwirrung, Tafel beenden nötig |
| A4 | „Mehrere Fragen“ gibt es nur als Folge von Formaten. Umfrage = genau eine Frage. Wer „Umfrage mit 5 Fragen“ erwartet, findet nichts (Q4-16). | QA 4 | Häufigster Erwartungsbruch |
| A5 | „+ Weiteres Format hinzufügen“ ist eine flache Liste (ca. 700 px) und nach dem ersten Schritt weiter offen (CL-15). | `FolgeEditor:112` | Editor wirkt überladen |
| A6 | Lückentext auf 8 Lücken begrenzt. Das Limit steckt in `mitvorbereiten.ts:219`, `teilen.ts:176`, `FrageFelder`. Fehlermeldung steht außerhalb des Sichtfelds (Q4-09). Grund der Grenze ist nirgends dokumentiert. | QA 4 | Längere Texte unmöglich, Fehler unklar |
| A7 | Anwesenheit/Verspätung in der Live-Stunde: Dialog ohne Abbrechen/Escape (Q4-04), kein Rückgängig (Q4-05). Gehört zum Unterrichtsfluss, in dem alle Aktivitäten starten. | QA 4 | Fehlbedienung unter Zeitdruck |
| A8 | Tafel: Reiter- und Hinweisleiste ca. 14/11 px bei 4K/100 % (Q4-12), Namenrad untere Hälfte kopfüber (Q4-14), Zeitnadel überdeckt Text (Q4-15). Mehrere Tafelkomponenten mit `overflow:auto` (`Tafel.svelte:475, 478, 480`, `max-height: 30vh/40vh`). | Code, QA 4 | Scrollen/Kleinschrift auf Distanz |
| A9 | Zwei Wege zum Gleichen: Schnellstart in der Live-Stunde, Baukasten in Planung › Interaktiver Unterricht, Quiz-Studio, Leserennen-Baukasten, Methodenplaner. Jeder hat eigene Erklärtexte. | Struktur | Hilfe müsste mehrfach gepflegt werden |

Positiv und beizubehalten: Kachelstruktur mit Gruppen (abfragen, üben, sammeln, stimmung, organisieren), Standard mit Namen, anonym zuschaltbar, Server nur Arbeitsspeicher, Probelauf, Sichtschutz, Tafel beenden mit Auswahl.

## 3. Leitprinzipien für Phase 2

1. **Eine Hilfequelle, viele Ausgaben.** Alle Erklärungen leben als Daten in einer Datei (`lib/mithilfe.ts`) und werden vom Fragezeichen, von der Hilfeseite, vom Probelauf und von den Methodenkarten gleich benutzt.
2. **Hilfe ist nie nur Hover.** Fragezeichen ist ein echter Knopf (Tipp, Klick, Enter/Leertaste, Fokus), öffnet eine Karte, schließt mit Escape und Tipp daneben, gibt den Fokus zurück.
3. **Tafel zuerst entwerfen.** Jede Art bekommt eine Tafelansicht nach einem gemeinsamen Raster (Kopf, Hauptfläche, Fuß), Schrift aus einer Skala, die nach Tafelgröße mitwächst.
4. **Standard schlägt Konfiguration.** Ein Format ist nach einem Tipp startklar. Optionen sind eingeklappt, keine offene Konfiguration ohne Anlass.
5. **Rückweg überall.** Jede Aktion in der laufenden Aktivität hat Rückgängig oder Abbrechen.
6. **Originalmaterial bleibt draußen.** MEDIAN dient als Anregung, Texte werden selbst formuliert (E159, README von `material/median/`).

## 4. Konzeptbausteine

### 4.1 Hilfe-System (H)

- **H1 Datenmodell** `MitHilfe { art, kurz, zweck, vorbereitung[], durchfuehrung[], ergebnis, beispiele: {fach, text}[], dauer, geraete, hinweis? }` je Art, plus eine Pflichttestung „jede Art in `MIT_ARTEN` hat vollständige Hilfe“ in `mitmachen.test.ts`.
- **H2 Fragezeichen** an jeder Kachel (Formatwahl, Sammlung, Stundenblatt „+ Mitmachen“, Live-Schnellstart, Methodenkacheln der Planung, Tafelwahl). Ein Baustein `HilfeKnopf.svelte` mit Mindestgröße 44 px Tippfläche, `aria-expanded`, Fokusfalle, Escape.
- **H3 Hilfekarte** in vier Abschnitten: **Wozu** (ein Satz), **Vorbereiten** (2–4 Punkte), **So läuft es** (Lehrkraft/Klasse/Tafel getrennt), **Ergebnis** (Bild der Tafelansicht, was gespeichert wird, was nicht). Darunter 3 Praxisbeispiele aus verschiedenen Fächern (Wirtschaft, Deutsch/Englisch, Politik, Informatik, Mathematik, Sport/Gesundheit). Knopf „Mit diesem Beispiel starten“ legt es als Vorlage an.
- **H4 Galerie besonders erklären**: Eigene dreischrittige Mini-Anleitung direkt an der Kachel („Gruppen schicken Text oder Foto → du siehst alles sofort → du gibst frei, dann sehen es alle“), Hinweis auf Textmodus im Schnellstart, Datei-Option oder klarer Verweis (Q4-07), Freigabe-Knopf an der Tafel (Q4-08).
- **H5 Fragen-Aufbau Umfrage**: „+ Frage“ innerhalb der Umfrage (bis 10, je 2–6 Antworten, Reihenfolge ziehbar); technisch weiter eine Folge, aber ohne dass die Lehrkraft das Wort „Folge/Ablauf“ lernen muss. Titel mit Beschriftung.
- **H6 „+ Weiteres Format“ eingeklappt**, nach dem ersten Schritt Standardzustand zu; geöffnet erscheint nicht die flache Liste, sondern die Gruppen als Reiter mit Suchfeld.
- **H7 Lückentext**: Limit prüfen (siehe 6, Frage F2). Bis dahin Zähler „5 von 8 Lücken“ und Fehlermeldung am Feld.

### 4.2 Tafelstandard (T)

Zielgrößen: 1920×1080 bei 100 %; 3840×2160 bei 100 %, 150 %, 200 %. Das entspricht effektiven Layoutbreiten von 1920, 3840, 2560 und 1920 CSS-Pixeln. Ein Layout, das in 1920 CSS-px sitzt, sitzt damit auch bei 4K/200 % (gleiche CSS-Fläche, doppelte Dichte). Zu klären ist 4K/100 % (3840 CSS-px, Schrift muss mitwachsen) und 4K/150 % (2560).

- **T1 Schriftskala** als CSS-Variablen im Tafelmodus: `--tafel-s/m/l/xl/xxl` mit `clamp(min, <n>vw/vmin, max)`, Basis so, dass die Hauptfrage mindestens 1/22 der Bildhöhe misst. Mindest-Schrift für alles Lesbare: ca. 1/45 der Bildhöhe (bei 1080 px = 24 px; die letzte Reihe liest ca. 1/60). Hinweise 11–16 px entfallen.
- **T2 Raster** Kopf (Art, Frage, Zähler, Zeit) / Hauptfläche / Fuß (Bedienleiste). Hauptfläche `min-height:0`, Inhalte skalieren per Container-Größe statt `overflow:auto`. Bei zu vielem Inhalt: Seitenpaare („1/2“) mit großen Pfeilen statt Scrollen, außer im Editor.
- **T3 Touchflächen** Bedienung an der Tafel mindestens 64 px, Abstände 12 px, keine Hover-Zustände als einzige Rückmeldung.
- **T4 Vollbild** ein Knopf „Vollbild“ (Fullscreen-API) plus Fallback; Leiste nach 3 s Ruhe ausblenden, Antippen am unteren Rand holt sie zurück.
- **T5 Ergebnisdarstellung** je Art ein Muster: Balken (Umfrage, Ja/Nein, Skala), Wolke (Wortwolke), Rangliste (Quiz), Kacheln (Galerie, Karten, Fragenbox), Zeitlinie/Schritte (Reihenfolge, Kanban). Zahlen immer als große Zahl plus Text.
- **T6 Prüfung**: eigene Skripte `tafelgroessen.mjs` (Playwright, Chromium) mit Matrix 1920/3840 × 100/150/200 %: kein Scrollbalken, kein abgeschnittener Text, kleinste sichtbare Schrift ≥ Schwelle, Tippziele ≥ 64 px. Echter Beamer/Windows-Skalierung getrennt als „Gerät nicht geprüft“ kennzeichnen.
- **T7 Bekannte Befunde** Q4-12, Q4-14 (Namenrad waagerecht, Gewinnername groß), Q4-15 gleich mit erledigen.

### 4.3 Bedienungs-Abbau (B)

Untersuchung jeder Art mit Klickzählung: Soll ist **Start in höchstens 3 Tipps** aus der Live-Stunde (Mitmachen › Art › Starten), **vorbereitete Aktivität in 1 Tipp**, **Beenden mit Rückfrage nur wenn Daten verloren gingen**. Zu prüfen: Zwang zur Namenswahl bei kleinen Aufgaben, Frage-Pflichttext vor dem Start, Dopplungen (Zähler zweimal, Q4-08), Wiederholung („nochmal mit anderer Frage“) ohne Neuaufbau. Ergebnis: Tabelle „Art × Tipps bis Start/Ergebnis/Ende“ als Abnahmeliste.

### 4.4 MEDIAN-Abgleich (M)

Einteilung in drei Typen, damit L.E.O. nicht alles in „Mitmachen“ presst:

| Typ | Bedeutung | Beispiele in L.E.O. heute |
|---|---|---|
| **Interaktiv** | läuft live mit Handys/Tafel | Umfrage, Quiz, Galerie, Kanban, Exit-Ticket |
| **Planungshilfe** | Ablauf, Zeit, Gruppen, Rollen, Timer an der Tafel | Methodenhelfer (4), `PLANMETHODEN` (15), Methodenkarten |
| **Druckvorlage** | Blatt/Karte zum Ausdrucken oder Selbstausfüllen | Methodenkarten, Gesprächsblatt, Kann-Liste, Raster |

Abgleich (aus `material/median/README.md`, `planungshilfe.ts`, Code; Vollprüfung der 50 Dateien ist Teil von **M1**, siehe 5):

| MEDIAN | Stand | Empfohlener Typ |
|---|---|---|
| Gruppenpuzzle, Lerntempoduett, Placemat, Stationenlernen | Methodenhelfer vorhanden | Planungshilfe |
| Lerntheke, Rollenkarten | in Planung/Methodenkarten (Rollen); Lerntheke nur Kurzbeschreibung | Planungshilfe + Druckvorlage |
| Kanban, Texterschließung, Mindmap, Infografik, Operatoren, KI, Zitieren | als Techniken in Planung; Kanban und Mindmap auch live | Technik, ggf. interaktiv |
| Exit-Tickets, Reflexion (Stunde, Projekt, Klausur) | Exit-Ticket live; Reflexionsbögen z. T. in Klausurauswertung/Selbsteinschätzung | Interaktiv + Druckvorlage |
| Feedbackburger, Hilfekarten Feedback, Peer-Feedback | Peer-Feedback und Feedback als Art vorhanden; Feedbackburger-Aufbau nicht | Interaktiv/Druckvorlage |
| **Grafiz** | **fehlt** (Raster: Titel, Name, Grafik + Notizen) | Druckvorlage, optional Foto-Abgabe über Galerie |
| **Kartenmethoden** | **fehlt** (PDF besteht aus Bildern, Inhalt prüfen) | Druckvorlage + Karten sortieren |
| Lernstrategien-Karten, Lerntagebuch | nicht erkennbar | Druckvorlage / Wiederholungs-Quiz |
| Bewertungsraster (Präsentation, Prozess, Podcast, Pitch), Kann-Liste | gebaut (P18, P19) | Raster/Planung |
| Lernprodukte (Podcast, Erklärvideo, Storyboard, Drehbuch, Checkliste) | Verweise in Planung | Druckvorlage, später |
| Arbeitsplan Grobplanung, Lernweg mitdenken | Nice-to-have | Planungsvorlage |

Regeln: alle Vorlagen **optional, frei änderbar, eigene Formulierung**, in der App mit Hinweis „angelehnt an MEDIAN“; keine PDFs/Originaltexte im Build (Prüfung: `material/` ist nicht im Docker-Image, als Test absichern).

## 5. Arbeitspakete

Legende: **C** Claude (UX, UI, Didaktik), **D** DeepSeek via Hermes (Umfang, Datenlogik, Tests), **X** Codex (Architektur, Integration, Datenschutz, Review). Jedes Paket: eigener Branch von main, Entwurfs-PR, kein Selbst-Merge, Test- und Bildnachweis.

| Paket | Inhalt | Wer | Abhängt von | Größe |
|---|---|---|---|---|
| **P2-0** | Schnitt festlegen: Hilfedatenmodell `MitHilfe`, Tafelskala (CSS-Variablen), Hilfeknopf-API. Kurzer Entwurf mit Bildern | C | | S |
| **P2-1** | Hilfe-Daten für alle Arten (Texte, Beispiele aus 6 Fächern), Pflichttest „alle Arten vollständig“ | C (Texte), D (Test, Gerüst) | P2-0 | M |
| **P2-2** | `HilfeKnopf` + Hilfekarte (Tipp, Klick, Fokus, Maus, Escape, Fokusrückgabe), Einbau in Formatwahl, Sammlung, Stundenblatt, Schnellstart, Methodenplaner | C | P2-0 | M |
| **P2-3** | Galerie: Kachel-Erklärung, Schnellstart-Hinweis/Datei, Freigabe an Tafel, Doppelzähler (Q4-07/08) | C (UI), X (Freigaberecht/Datenschutz) | P2-2 | S–M |
| **P2-4** | Umfrage mit mehreren Fragen, Editor „+ Weiteres Format“ eingeklappt, Gruppenreiter + Suche (A4–A6) | C (UI), D (Datenmodell, Migration der Folge) | P2-2 | M |
| **P2-5** | Lückentext-Limit auf 20 erweitern (entschieden 18.12.), Meldung am Feld, Tests mit 8/9/20 Lücken über Eingabe, Teilen, Tafel, Handy | D (Logik, Tests), X (Review `teilen.ts`, Importgrenze) | | S |
| **P2-6** | Tafelstandard: Skala, Raster, Seitenpaare statt Scrollen, Vollbild, Touchflächen; zuerst `MitTafel`, `Wettkampf`, `Tafel`-Leiste | C | P2-0 | L |
| **P2-7** | Tafelprüfung `tafelgroessen.mjs` (Matrix 1920/3840 × 100/150/200 %), Schwellenwerte, Bildbelege, Eingliederung in `npm run rundgang`/CI | D (Skript), X (Review, Gerätegrenzen) | P2-6 | M |
| **P2-8** | Bedienungsabbau: Klickzählung je Art, Doppelzähler, Rückgängig/Abbrechen in Live-Stunde (Q4-04/05), Namenrad (Q4-14), Überlagerungen (Q4-15) | C | | M |
| **P2-9** | MEDIAN-Volltabelle aller 50 Dateien (Typ, Stand, Entscheidung), danach Grafiz-Vorlage und Kartenmethoden-Sammlung als Druckvorlagen mit eigener Formulierung | D (Tabelle), C (Gestaltung), X (Prüfung „kein Originalmaterial im Build“) | | M |
| **P2-10** | Vorlagenmodell: Planungs-/Druckvorlagen als frei änderbare Kopie (nicht Original), optional an Stunde hängbar | X (Architektur), C (UI) | P2-9 | M |
| **P2-11** | Daten-/Datenschutzprüfung der interaktiven Wege (Server nur Speicher, Namen, anonym, Galerie-Bilder, Sichtschutz, Logs) vor Echtbetrieb | X | | M |
| **P2-12** | Abschluss: Unterrichtsabläufe mit Fantasiedaten (z. B. Stunde mit Umfrage → Galerie → Quiz → Exit-Ticket), Tabelle der Geräteprüfung, Doku/Backlog/Entscheidungen nachführen | alle, Doku C | alles | M |

Reihenfolge: P2-0 → (P2-1, P2-2, P2-6 parallel) → (P2-3, P2-4, P2-5) → (P2-7, P2-8) → (P2-9, P2-10) → (P2-11, P2-12). Konfliktgefahr: P2-2, P2-3, P2-4 berühren alle `FolgeEditor.svelte`/`MitmachenKarte.svelte`, daher eine Reihenfolge, nicht parallel; P2-6 berührt `Tafel.svelte`/`MitTafel.svelte`/`Wettkampf.svelte` und sollte nicht mit P2-8 gleichzeitig dort ändern.

### Priorität

1. **Zuerst:** P2-0, P2-2, P2-3, P2-4 (verständlicher Einstieg, Galerie, mehrere Fragen). Größter Alltagsgewinn, wenig Risiko.
2. **Dann:** P2-6, P2-7 (Tafelstandard), P2-5, P2-8.
3. **Danach:** P2-9, P2-10 (MEDIAN-Vorlagen), P2-11, P2-12.

## 6. Antworten und offene Fragen

**Beantwortet (18.12.):**
- **F1** Es gibt mehrere Räume mit vermutlich unterschiedlichen Tafeln. Konstantin recherchiert bis Dienstag 22.12., 9:30 Uhr (Erinnerung gesetzt). Bis dahin gilt die Prüfmatrix aus 4.2 unverändert, ohne Annahme über einen Raum. Die Raumliste (Auflösung, Skalierung, Rechner oder Spiegelung) bestimmt die Mindestmatrix in P2-7 und ist vor P2-6 zu klären.
- **F2** Lückentext: Limit 8 war nicht gewünscht, Obergrenze neu **20**. P2-5 ist damit entschieden, nur noch zu bauen (Test mit 8, 9, 20, 21 Lücken über Eingabe, Teilen, Tafel, Handy).
- **F3** Hilfe: Hilfetexte deutsch, Beispiele fachübergreifend aus Englisch, Deutsch, Mathematik, Politik, Wirtschaft und weiteren Fächern (keine zweisprachige Hilfe).
- **F6** Entschieden: Ergebnisse an der Tafel werden geblättert statt gescrollt (volle Seiten, „Seite x von y“, große Pfeile). Gilt für T2.
**Beantwortet (22.12.):**
- **F1** Zwei Aufbauten: feste Tafeln per Kabel am Raum-Rechner (Bild dupliziert) und mobile Tafeln mit eingebautem Windows-OPS. Pflichtgrößen sind **1920×1080 und 3840×2160, beide bei 100 %** (einige Rechner duplizieren in 4K). Der Tafelstandard rechnet die Schrift aus der Fenstergröße und ist zusätzlich bei 2560×1440 und 3840×2160 geprüft.

- **F4** Galerie darf an der Tafel freigegeben werden (ja). P2-3 wie geplant.

**Noch offen:**

- **F5** Bei Grafiz und Kartenmethoden: Die Kartenmethoden-PDF besteht nur aus Bildern. Kannst du kurz sagen, welche Karten du in der Praxis wirklich einsetzt, damit wir nicht raten?

## 7. Risiken und Grenzen

- Nicht im Browser geprüft: die Tafelaussagen stützen sich auf Code und QA 4 (Chromium). iPad/Safari, echte Touchtafel, Windows-Skalierung stehen aus.
- Hilfetexte sind Pflegeaufwand. Der Pflichttest (H1) sorgt dafür, dass neue Arten nicht ohne Hilfe erscheinen.
- 4K/150 % und 200 % unterscheiden sich in CSS-Pixeln (2560 bzw. 1920). Die Matrix prüft deshalb effektive Breite und Pixeldichte getrennt.
- Die verbleibenden Konsolidierungsaufgaben aus der Übergabe (T4-05, T4-10, GH-Stammdaten, B3-Sitzplangänge, WebUntis/LUSD-Sonderfälle, Feedback-Werkzeug, Datenschutzprüfung) sind getrennt von Phase 2 zu führen; Vorschlag: Codex führt sie als Gegenstrang „Konsolidierung K1–K8“.
