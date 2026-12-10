# Zwei Vereinfachungen für Mitmachen in der Live-Stunde

Die Bilder zeigen bedienungsnahe Entwürfe mit erfundenem Unterrichtsmaterial. Beide Vorschläge betreffen die Vorbereitung in der Lehrkraftansicht.

## 1. Blitzfrage „Zuordnen“

![Entwurf der Frage mit Kategorien und Handyvorschau](zuordnen.png)

**Heute.** In der Mitmachen-Karte gibt die Lehrkraft jede Zuordnung als Zeile mit Begriff und Kategorie ein. Bei vier Begriffen muss sie die beiden Kategorien wiederholt schreiben. Eine abweichende Schreibweise kann eine zusätzliche Kategorie erzeugen.

**Bedienung.** Zwei Kategorien sind vorbereitet. Die Lehrkraft benennt sie einmal, trägt die Begriffe ein und tippt je Zeile die passende Kategorie an. Im Beispiel kann sie „to decline“ mit einem Tipp von „Rise“ nach „Fall“ verschieben. Eine Vorschau rechts zeigt die Aufgabe aus Schülersicht mit unmarkierten Antwortmöglichkeiten.

**Umsetzung.** Das Zuordnungsfeld aus dem Quiz-Baukasten lässt sich für die Blitzfrage verwenden. Bestehende Vorlagen laden ihre `optionen`, `kategorien` und `loesung` in dieselben Felder. Beim Stellen gilt die bestehende Prüfung aus `frageAus`. Kategorien lassen sich erst entfernen, wenn ihre Begriffe neu zugeordnet sind. Unvollständige Zeilen erhalten einen Hinweis direkt am Feld. Grenzen sind 2 bis 10 Begriffe und 2 bis 5 Kategorien.

**Abnahme.** Eine gemerkte Vorlage mit vier Begriffen öffnen, eine Kategorie umbenennen, einen Begriff wechseln und die Frage stellen. Die Vorschau und das Handy zeigen alle Begriffe ohne ihre Lösung. Nach der Auflösung stimmt die geänderte Zuordnung.

## 2. Themenvergabe mit Platzübersicht

![Entwurf der Themenliste mit zwölf verfügbaren Plätzen](themen.png)

**Heute.** Themen stehen in einem mehrzeiligen Textfeld. Die Zahl der Plätze je Thema lässt sich bereits antippen. Wer wissen will, wie viele Plätze die Liste insgesamt anbietet, muss selbst zählen und multiplizieren.

**Bedienung.** Jedes Thema bekommt eine Zeile. Mit **Liste einfügen** lässt sich eine vorhandene Themenliste übernehmen. Darüber hinaus lassen sich einzelne Themen ergänzen oder entfernen. Die gemeinsame Platzzahl aktualisiert direkt die Übersicht. Im Beispiel ergeben vier Perspektiven mit je drei Plätzen zwölf Plätze. Eine Handyvorschau macht vor dem Start sichtbar, welche Überschriften die Lernenden lesen.

**Umsetzung.** Die Liste schreibt weiterhin `optionen` und den gemeinsamen Wert `plaetze`. Der bestehende Dienst übernimmt Wahl, Platzvergabe und Warteliste. Die Kapazität berechnet sich lokal aus der Zahl gültiger Themen und den Plätzen. Der bestehende Rahmen ist 2 bis 20 Themen mit je 1 bis 5 Plätzen. Auf schmalen Geräten steht die Übersicht unter den Themen.

**Abnahme.** Vier Titel aus der Zwischenablage einfügen, drei Plätze antippen, ein Thema entfernen und rückgängig machen. Die Übersicht zeigt nacheinander 12, 9 und wieder 12 Plätze. Eine bestehende Vorlage muss dieselben Titel und dieselbe Platzzahl ergeben.

**Reihenfolge.** Zuordnen zuerst, weil Felder aus dem Quiz-Editor bereits vorliegen. Die Themenvergabe bietet den größten unmittelbaren Gewinn beim Verteilen knapper Plätze.

Grundlage im Repository sind [MitmachenKarte.svelte](../../../app/src/lib/ui/MitmachenKarte.svelte) und [mitmachen.ts](../../../app/src/lib/mitmachen.ts).

Die Feldentwürfe ergänzen das bestehende [Konzept P29](../mitmachen-vorbereiten/KONZEPT.md) für vorbereitete Mitmach-Aktivitäten. Sie lassen sich auch im dort vorgesehenen Reiter „Interaktiver Unterricht“ einsetzen.
