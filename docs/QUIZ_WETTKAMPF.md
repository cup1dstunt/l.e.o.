# Quiz-Wettkampf mit Leveln (E181, E219)

Kurzanleitung für ein Kahoot-ähnliches Spiel in der Stunde: Fragen an der Tafel, Antworten am Handy, Rangliste an der Tafel.
Eigenes Design (Richtung A), keine Note.

## 1. Runde anlegen

**Planung › Interaktiver Unterricht › Neu vorbereiten › Neues Quiz** (E229; im Stundenblatt auch „+ Mitmachen › Quiz“) öffnet den Baukasten. Wähle eine Frageart am Levelende, trage Frage und Antworten ein und markiere bei Auswahl den richtigen Buchstaben. Mit **+ Level** gliederst du die Runde. Der Griff verschiebt Fragen, auch zwischen Leveln. Alternativ nutze die Pfeile oder das Level-Feld. **Rückgängig** holt eine gelöschte Frage zurück.
  
Der Reiter **Studio** zeigt dieselben Fragen als Folienliste und große Tafel. Texte und Antworten bearbeitest du direkt auf der Bühne. Außerhalb von Eingabefeldern wechseln die Pfeiltasten die Folie. Strg+D doppelt sie, Entf löscht sie. Unter **Probespiel** kannst du dich selbst durch die Runde spielen. Einsatz, Antworten und Punkte der Probe bleiben nur bis zum Schließen sichtbar. Seit 0.19 (E230) öffnet „Ausprobieren“ an der Kachel dasselbe Probespiel im Probelauf-Fenster; Fragenfolgen laufen dort mit Tafel, Handy-Rahmen und eingespielten Probe-Antworten.

Im Reiter **Text** kannst du die Runde in der folgenden Schreibweise kopieren oder bearbeiten. Der Reiter **Mit KI** enthält die Bitte zum Kopieren und ein eigenes Antwortfeld. Nach dem Einfügen wählst du **In den Baukasten übernehmen**. Fehler erscheinen an der Frage und in der Übersicht.

```
# Titel der Runde
## Level 1: Warm-up            (alle Fragen bis zum nächsten ## gehören zu Level 1; ohne ## gibt es keine Level)
? Auswahlfrage
+ richtig
- falsch
? Wahr-falsch-Aussage
= wahr                         (oder = falsch)
? Schätzfrage
= 200000                       (volle Punkte bis 5 % daneben, 0 Punkte ab 50 % daneben)
= 200000 ± 50000               (eigene Grenze: ab 50 000 daneben 0 Punkte)
? Reihenfolge
> erster Schritt               (3 bis 8 Zeilen, in der richtigen Reihenfolge; die Handys sehen sie gemischt)
> zweiter Schritt
> dritter Schritt
? Zuordnen
~ Begriff = Kategorie          (2 bis 10 Zeilen, 2 bis 5 Kategorien)
? Freitext
* Musterlösung                 (eine oder mehrere)
?! Frage                       (?! statt ? = Risiko-Frage bei Auswahl oder Wahr/falsch)
@ 30                           (eigene Sekunden für diese Frage, @ 0 = ohne Zeit)
```

Zahlen: `200000`, `200.000` und `200 000` sind zweihunderttausend, `1,8` und `1.8` sind eins Komma acht.
Höchstens 60 Fragen je Runde.

**Rundeneinstellungen:** Zeit je Frage (gilt, wenn eine Frage kein `@` hat), Tempo-Bonus, Handy nur A–D oder mit Antworttexten,
**Level-Faktor** je Level (Standard ×1, ×1, ×1,5, ×2, ×2,5).
**In der Vorschau** je Frage: Risiko an/aus, Zeit, Level. Bei Auswahlfragen macht Antippen einer Antwort sie zur richtigen.

## 2. Spielen

Live-Stunde › Mitmachen › Runde aus der Sammlung › Starten. Die Tafel zeigt QR-Code und „dabei“. Schüler tippen am Handy
ihren Namen an (aus der Anwesenheit).

- **Level-Bildschirm:** Vor der ersten Frage eines Levels steht 8 Sekunden lang „Level 3 · Name · Punkte ×1,5“ mit dem
  Zwischenstand an der Tafel. „Weiter“ geht sofort.
- **Etappen (E243):** Jedes Level ist eine Etappe. Nach der Auflösung der letzten Frage eines Levels steht unten „Etappe n auswerten“
  (bei Freitext erst nach „Fertig geprüft“). Die Tafel zeigt dann „Etappe n geschafft · Name“: das Podest der Plätze 1 bis 3 nach den
  Punkten, die in genau diesem Level geholt wurden (mit Avatar und Kurzname; Einsatz-Gewinne und -Verluste zählen mit, gleiche Punkte
  = gleicher Platz, bei Gleichstand an Platz 1 gibt es mehrere Sieger, Personen ohne Punkte in der Etappe fehlen), darunter der
  Gesamtstand mit der Veränderung zum Stand vor der Etappe („▲2“, „▼1“; nach der ersten Etappe gibt es keine). Kein Zeitlimit: „Weiter“
  führt zum Level-Bildschirm der nächsten Etappe, nach der letzten heißt der Knopf „Endstand zeigen“. Die Karte der Lehrkraft zeigt
  dasselbe mit allen Namen. Am Handy steht „Etappe 2: Platz 4 von 24 · +3.200 Punkte · Gesamt Platz 3“, Etappensieger bekommen einen
  Pokal; jede Person sieht nur ihre eigenen Daten. In den Rundeneinstellungen (nur bei mindestens zwei Leveln) lässt sich
  „Etappensieger“ ausschalten, Standard an; ohne Level oder mit nur einem Level ändert sich nichts.
- **Frage:** Restzeit an der Tafel, schließt bei Ablauf oder wenn alle geantwortet haben. „Jetzt auflösen“ geht immer.
- **Risiko-Frage:** Erst kündigt die Tafel groß „Risiko-Frage!“ an. 15 Sekunden lang wählt jedes Handy 0, 25 oder 50 % der
  eigenen Punkte (ohne Wahl = 0). Dann kommt die Frage. Ganz richtig: normale Punkte plus Einsatz. Falsch oder keine Antwort:
  Einsatz weg. Teilweise richtig (Reihenfolge, Zuordnen, Schätzen, halb richtiger Freitext) liegt dazwischen, halb richtig = ±0.
  Niemand fällt unter 0. Rechenbeispiel: 400 Punkte, Einsatz 50 % = 200. Richtig: +200 und die normalen 1000. Falsch: −200.
  Der Editor zeigt die Regel neben dem Schalter „Risiko“ (E233).
- **Freitext:** Nach dem Schließen zeigt die Tafel nur „wird geprüft“. In der Karte Mitmachen (Live-Stunde) stehen alle Antworten
  mit Namen, L.E.O. hat vorab markiert (gestrichelt = Vorschlag). Ein Tipp auf richtig / halb / falsch ändert das Urteil, dann
  „Fertig geprüft: auflösen“. Die Tafel zeigt danach die Musterlösung und wie viele richtig waren, keine Namen. Wer nur die Tafel
  offen hat: „Vorschlag übernehmen und auflösen“.
- **Punkte:** 1000 je ganz richtige Antwort (Reihenfolge, Zuordnen, Schätzen anteilig), mal Level-Faktor, mit Tempo-Bonus
  500 bis 1000: In den ersten 2 Sekunden zählt jede richtige Antwort voll (Schonfrist, weil die Handys nur alle 2 s
  nachfragen, E233), danach sinkt der Wert gleichmäßig bis 500 bei Ablauf der Zeit. Beispiel 20 s: nach 11 s 750 Punkte.
- **Avatare (E221):** Jede Person bekommt im Quiz-Wettkampf ein zufälliges, verspieltes Bild (50 Stück: Knuddel-Monster,
  Sticker-Tiere, Snacks mit Gesicht). Bei jedem Start werden sie neu verteilt, die ersten 50 bekommen garantiert verschiedene.
  Das Handy zeigt das eigene Bild oben und groß beim Ergebnis, die Tafel neben den Namen in Zwischenstand, Level-Bildschirm
  und auf dem Podest. Nichts davon wird gespeichert.
- **Gemischte Antworten (E220):** Bei jedem Start mischt L.E.O. die Antwortmöglichkeiten jeder Quizfrage neu (Tafel und Handy
  zeigen dieselbe Reihenfolge), die Lösung wandert mit. So steht die richtige Antwort nicht immer oben, auch nicht bei Fragen
  aus einer KI. Wahr/Falsch, Richtig/Falsch und Ja/Nein bleiben in ihrer Reihenfolge. Die gespeicherte Runde ändert sich nicht.
- **Handy:** sieht nie die Lösung vorher, nach jeder Frage „Richtig! +1.500 · Platz 2 von 24 · 6.250 Punkte“.

## 3. Endstand und CSV

Nach der letzten Frage (bei Etappen nach dem Etappen-Ende der letzten Etappe) „Endstand zeigen“: Siegertreppchen mit dem
Gesamtsieger an der Tafel, alle sehen ihren Platz am Handy. Bei Runden mit Etappen steht darunter je Etappe eine Zeile
„Etappe 1 · Name: Etappensieger“ (nur Kurznamen) und, wenn es genau eine Person mit den meisten Etappensiegen gibt, „Die meisten
Etappensiege: …“.
**„Ergebnis herunterladen (CSV)“** speichert auf dem Gerät der Lehrkraft eine Datei mit Name, Punkten je Level, Gesamt,
Anzahl ganz richtig und Platz, bei Runden mit Etappen zusätzlich **Etappensiege** (öffnet sich direkt in Excel). Die Datei geht nicht an den Server und bleibt nicht in der Runde
gespeichert. Keine Note.

## Grenzen (ehrlich)

- Getestet mit zwei simulierten Handys in Chromium (`npm run quizspiel`, ganze Runde „Overtourism Quiz League“) und im Node-Test.
  Nicht getestet: echte Handys, eine ganze Klasse, Schulmonitor, iPad als Lehrergerät, Tafel und Karte auf zwei verschiedenen
  Lehrergeräten gleichzeitig (dann könnten beide weiterschalten wollen; besser ein Gerät steuern lassen).

## Schwierige Fragen wiederholen

Öffne nach dem Endstand in der Live-Stunde **Mitmachen › Wiederholungsquiz** oder später **Planung › Interaktiver Unterricht › Verlauf**. Öffne dort die Stunde. Die Auswertung nutzt das zuletzt im Raum hinterlegte Quiz. Erstelle die Wiederholung vor dem Start eines weiteren Wettkampfs im selben Raum.

Die schwierigsten Fragen stehen oben. Der Anteil zählt abgegebene Antworten einschließlich Teilpunkten und manueller Freitextbewertungen. Tempo und Einsatz spielen für diese Auswahl keine Rolle. Fragen unter 60 % sind vorausgewählt. Du kannst die Grenze ändern und einzelne Fragen an- oder abwählen. Auch Fragen ohne Antworten kannst du aufnehmen.

Mit **An nächste Stunde hängen** wählst du den angezeigten Termin der Klasse. Bei vorhandenem Ablauf hängt das Quiz an der ersten Phase. **Wiederholungsquiz erstellen** speichert eine eigene Kopie in der Sammlung. **Quiz bearbeiten oder ergänzen** öffnet den gewohnten Editor.
