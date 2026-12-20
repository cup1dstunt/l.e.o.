# Mitmach-Elemente vorbereiten, anhängen, aufrufen, ausprobieren

Stand 10.12.2026 · Konzept, **nichts gebaut** · Backlog-Vorschlag P29 · Bilder in diesem Ordner (`mockups.html` ist die Quelle)

Konstantin (10.12.): „Ich finde nicht, wie man ein Quiz oder andere Dinge vorbereitet … diese interaktiven Mitmach-Elemente
müssen vorbereitet werden können, um sie dann im Unterricht nur noch aufzurufen (sie sollten auch als ‚Material‘ für eine
Stunde hinzugefügt werden können) … und man sollte sie mal ausprobieren können … ich möchte die generell einfacher aufrufen
können.“

**Abgrenzung:** Eine andere KI baut gerade den Quiz-Editor nach `docs/AUFTRAG_QUIZ_EDITOR.md` (Baukasten, danach Quiz-Studio
mit Probespiel). Dieses Konzept fasst den Editor nicht an. Es regelt den Rahmen darum: wo man vorbereitet, wie alle anderen
Arten vorab angelegt werden, wie man sie an eine Stunde hängt, aufruft und ausprobiert. Gebaut wird erst, wenn der
Baukasten (Stufe 1) gemergt ist, damit die Felder je Art nur einmal existieren.

## 1. Was heute fehlt (Stand main nach PR #146/#147)

| Heute | Problem |
|---|---|
| Vorbereiten nur unter Planung › Reiter **Sammlung**, zusammen mit „Meine Reihen“. Oben steht „Mitmachen: so geht es … Starte in der Live-Stunde“. | Der Name „Sammlung“ sagt nicht, dass hier Quiz und Umfragen entstehen. Wer „Quiz“ sucht, findet es nicht. |
| Vorab anlegen geht nur für **Quiz** und **Leserennen**. | Umfrage, Wortwolke, Meinungslinie, Ampel usw. lassen sich nur in der Live-Stunde tippen und dort „für später merken“. Vorbereiten im Wortsinn geht nicht. |
| Stundenblatt: zwei Auswahllisten „+ Quiz oder Leserennen …“ und „+ gemerkte Frage …“, nur sichtbar, wenn es schon etwas gibt. | Kein „Neu“ aus der Stunde heraus, keine Suche, keine Zuordnung zur Phase. |
| Live-Stunde: Vorbereitetes steht erst **in** der Karte „Mitmachen“ („Für diese Stunde vorbereitet“). | Zwei Tipps und Suchen, obwohl es geplant war. |
| Ausprobieren: gibt es nicht. Das Quiz-Studio (Stufe 2) bringt ein Probespiel nur für Quiz. | Niemand sieht vor der Stunde, wie Tafel und Handy aussehen. |

## 2. Grundidee

**Ein Ding, ein Weg.** Alles, was Schülerinnen und Schüler am Handy machen, ist ein **Mitmach-Element** in der Sammlung:
Quiz, Leserennen oder eine **Fragenfolge** (eine oder mehrere Fragen beliebiger Art nacheinander, ohne Punkte). Eine einzelne
Umfrage ist eine Fragenfolge mit einer Frage. Jedes Element hat dieselben vier Knöpfe: **Ausprobieren**, **An Stunde hängen**,
Bearbeiten, Kopie.

Datenmodell (klein, rückwärtskompatibel): `MitRunde.art` bekommt zusätzlich `'folge'`; `folien` nimmt dann jede Blitzfrage-Art
auf (`MitVorlage` gibt es schon). Dazu optional `fach`. Gemerkte Fragen (`mitVorlagen`) werden beim ersten Start einmalig zu
Fragenfolgen mit je einer Frage. Im Stundenblatt bleibt `lernstoff.runden` (Ids); neu optional `lernstoff.rundenPhase`
(Id → Phase des Ablaufs). `lernstoff.fragen` (Kopien) wird beim Anzeigen wie eine Fragenfolge behandelt, nichts geht verloren.

## 3. Die vier Schritte

### M1 Finden und Vorbereiten (Bild `1-sammlung.png`, `2-fragen-vorbereiten.png`)
- Reiter **Sammlung heißt „Interaktiver Unterricht“** (Konstantin 10.12.; ist nur Interaktiv an, heißt der Leistenpunkt wie heute „Interaktiv“). „Meine
  Reihen“ zieht in den Reiter Klassen, dort gehört es zur Reihenplanung.
- Oben **„Neu vorbereiten“**: alle Arten nach den bekannten Gruppen (Wettkampf, Abfragen, Sammeln, Üben ohne Punkte, Stimmung,
  Mehrere Fragen). Ein Tipp öffnet den passenden Editor.
- Darunter die Elemente als **Kacheln** mit Suche und Filtern (Art, Fach, „noch nicht geplant“). Auf jeder Kachel: wofür
  geplant („Do 17.12. · 2FOS 25-1 · Einstieg“) oder wann zuletzt gelaufen (ohne Namen, wie heute).
- PC/iPad quer: rechts **„Nächste Stunden“**; eine Kachel auf eine Stunde ziehen hängt sie an.
- **Fragenfolge bearbeiten:** links die Fragen zum Sortieren, Mitte die Felder der Art, rechts Vorschau Tafel und Handy.
  Die Felder (Antwortzeilen A–F, Schätzen, Reihenfolge, Zuordnen) kommen aus dem Quiz-Baukasten (`QuizBaukasten`/`quizbau.ts`)
  und werden nicht neu gebaut. Je Frage: mit Namen/anonym, Zeit, Ergebnis sofort oder erst nach „Zeigen“.
- **Strg+K** findet Elemente („Linking words“) und kennt „Neues Quiz“, „Neue Umfrage“.
- Der Erklärkasten „Mitmachen: so geht es“ wird kürzer und nennt die vier Schritte.

### M2 Anhängen (Bild `3-stundenblatt-anhaengen.png`)
- Im Stundenblatt unter „Für die Stunde bereit“ ein Knopf **„+ Mitmachen“** neben „+ Material“ und „+ Methode“. Er öffnet
  eine Liste mit Suche: zuerst passendes Fach und zuletzt Bearbeitetes, „angehängt ✓“ sichtbar, darunter **„Neu für diese
  Stunde“** (Quiz, Umfrage, Wortwolke, Meinungslinie, Fragenfolge, alle Arten). Neu Angelegtes landet in der Sammlung und
  hängt sofort an der Stunde.
- Angehängte Elemente stehen in derselben Liste wie Dateien, mit **Phase** (Einstieg, Abschluss …, aus dem Ablauf) und
  „Ausprobieren“. Im Ablauf erscheint an der Phase ein kleines Zeichen „▶ Quiz Linking words“.
- Ersetzt die beiden heutigen Auswahllisten.

### M3 Aufrufen (Bild `4-live-stunde.png`, `5-tafel.png`)
- Live-Stunde: In den Werkzeugen ganz oben eine Gruppe **„Für diese Stunde vorbereitet“** (nur wenn etwas angehängt ist): je
  Element eine breite Kachel mit „▶ Starten“, Material daneben mit „Öffnen“. Läuft gerade die passende Phase, ist das Element
  hervorgehoben („Einstieg · jetzt“, aus Ablauf und Uhrzeit).
- „Starten“ öffnet den Raum und zeigt den QR-Code an der Tafel, **ohne Zwischenschritt**. Die Karte „Mitmachen“ bleibt für
  Spontanes und für die ganze Sammlung.
- An der Tafel (nur Lehrkraft-Leiste, unten): **„Als Nächstes“** mit den Fragen der Folge und den weiteren vorbereiteten
  Elementen, „Weiter“, „Ergebnis ausblenden“, „Beenden“.
- Heute: an der Stundenkachel ein Hinweis „2 Mitmachen bereit“.

### M4 Ausprobieren (Bild `6-ausprobieren.png`)

**Gebaut (Entwurf, E230, 11.12.2026):** `Probelauf.svelte` mit Tafel und Handy-Rahmen, Probe-Antworten, „Mit eigenem Handy testen“. Leserennen: Probelauf seit E255 (20.12.2026, 0.35).
- Knopf **„Ausprobieren“** an jeder Kachel, im Editor und im Stundenblatt. Öffnet einen **Probelauf** auf diesem Gerät:
  links die Tafel so, wie die Klasse sie sieht, rechts ein Handy zum Selbst-Antippen. Gelbes Band „Probelauf · nichts wird
  gespeichert“.
- **Antworten einspielen:** +1 zufällig, +5, Klasse füllen (25), alle richtig, Zeit sofort ablaufen lassen. Spitznamen
  „Probe 1 …“. So sieht man Wortwolke, Balken, Rangliste, Level-Bildschirm und Auflösung ohne Klasse.
- Läuft ohne Server: die Mitmach-Logik (`mitmachen.ts`, `wettkampf.ts`) rechnet im Gerät, Tafel- und Handy-Ansicht werden
  mit einem Probe-Raum im Arbeitsspeicher gespeist. Für Quiz ist das genau das **Probespiel aus Stufe 2 des Quiz-Studios**;
  es soll als allgemeiner Baustein (z. B. `Probelauf.svelte`) entstehen, den M4 für alle Arten nutzt. Darum die andere KI
  bitten, bevor sie Stufe 2 baut.
- Zusätzlich **„Mit eigenem Handy testen“** (QR): echter Raum mit Kennung PROBE über den Briefkasten, keine Klasse, wird beim
  Beenden gelöscht, taucht nicht im Verlauf auf.

## 4. Reihenfolge und Umfang

| Stufe | Inhalt | hängt ab von |
|---|---|---|
| M1 | Reiter „Interaktiver Unterricht“, Kacheln, Suche/Filter, Strg+K, Fragenfolge (`art: 'folge'`), Umzug gemerkter Fragen | Quiz-Baukasten Stufe 1 gemergt (Felder je Art) |
| M2 | „+ Mitmachen“ im Stundenblatt, Neu aus der Stunde, Phase, Ziehen auf Stunden | M1 |
| M3 | „Für diese Stunde vorbereitet“ in der Live-Stunde, „Als Nächstes“ an der Tafel, Hinweis auf Heute | M2 |
| M4 | Probelauf auf dem Gerät für alle Arten, danach „mit eigenem Handy testen“ | Probespiel-Baustein aus Quiz-Studio (Stufe 2) oder M4 baut ihn selbst |

M1 bis M3 passen in einen Entwurfs-PR, M4 in einen zweiten. Tests: Rundlauf alte Daten (gemerkte Fragen, `lernstoff.fragen`)
→ neue Anzeige ohne Verlust; Browser-Test: Umfrage in der Sammlung anlegen, an Stunde hängen, in der Live-Stunde mit einem Tipp
starten, Probelauf mit „Klasse füllen“. Handy nicht optimieren (wie P28), darf nur nicht brechen.

## 5. Hinweis an den Bau des Quiz-Editors

- Die Nummern **E223 und E224** aus dem Bauauftrag sind inzwischen vergeben (E223 Nachschreiben, E224 Kopierknopf
  Nachschreibe-Mail, E225 Planung). Der Quiz-Editor braucht die nächsten freien Nummern.
- Felder je Art bitte als eigene kleine Komponenten anlegen (wie im Auftrag erlaubt), damit M1 sie für Fragenfolgen nutzen kann.
- Probespiel (Stufe 2) möglichst als eigener Baustein, der eine Runde ohne Server spielt und auch Nicht-Quiz-Arten aufnehmen kann.

## 6. Offene Fragen an Konstantin

1. ~~Wo soll das Vorbereiten wohnen?~~ **Entschieden 10.12.: Planung › Reiter „Interaktiver Unterricht“** (statt „Sammlung“).
2. ~~Gemerkte Fragen?~~ **Festgelegt 11.12. (E229): automatisch zu Fragenfolgen.**
3. ~~Mit eigenem Handy testen?~~ **Festgelegt 11.12.: kommt mit M4 (Auftrag 02).**
