# Papier und Petrol – Designpaket

Die Designsprache von L.E.O. als eigenständiges Paket für weitere Apps (z. B. EWH-Tool, Webdesign-Projekte). Ruhig, klar, übersichtlich und mit deutlicher Hierarchie. Version 1.1.2 vom 13.12.2026 (Änderungen: `AENDERUNGEN.md`).

## Einstieg für die Prüfung

Öffne zuerst [PRUEFAUFTRAG.md](PRUEFAUFTRAG.md). Die neue [Archivvorlage](vorlagen/archiv.html) zeigt Suche, Formatfilter, Sortierung, Kontextmenü und Seitenpanel. Die [Tabelle](vorlagen/tabelle.html) demonstriert die korrigierte Eingabe. [Prüfbericht](pruefung/bericht-1.1.1.md) und Vergleichsbilder liegen unter pruefung/.

## So gibst du es einer KI
1. Den ganzen Ordner `papier-petrol/` (oder die ZIP-Datei) der KI geben bzw. ins Projekt kopieren.
2. Dazu schreiben:

> Gestalte die Oberfläche mit dem Designpaket im Ordner `papier-petrol`. Lies zuerst `papier-petrol/ANLEITUNG_KI.md` vollständig und halte dich an die Leitlinie, die zehn Regeln und die Prüfliste. Verwende die Tokens und bevorzuge vorhandene Bausteine; fehlt einer, baue ihn im selben Stil und dokumentiere ihn. Keine eigenen Farben, Schriften, Rundungen oder Schatten. Wähle Arbeitsplatz, Kompakt oder Bühne nach der Entscheidungshilfe und plane lange Inhalte, leere Werte, Fehler und Tastaturbedienung von Anfang an ein. Vorbilder: `vorlagen/musterseite.html`, `arbeitsplatz.html`, `tabelle.html`, `buehne.html`.

Für KIs, die keine Dateien lesen können (reiner Chat): den Inhalt von `ANLEITUNG_KI.md` einfügen und `tokens.css` + `bausteine.css` mitschicken.

## Zum Anschauen
`vorlagen/musterseite.html` im Browser öffnen (Doppelklick genügt, kein Server, kein Internet nötig). Oben rechts Hell/Dunkel umschalten. Weitere Vorlagen: `arbeitsplatz.html` (Alltag), `tabelle.html` (Kompakt, Eintragen), `buehne.html` (Beamer), `druck.html` (Drucken/PDF).

## Was gegenüber L.E.O. neu ist
Feinschliff, der Richtung A treu bleibt (freigegeben am 12.12.2026):
1. Feste Schriftstufen: 6 Grundgrößen plus Tabellen- und Lesetext, 3 Stärken (L.E.O. hat heute 36 Grundgrößen plus Tabellen- und Lesetext und 8 Stärken im Code). Rundungen: 4 statt 17.
2. Eigenes Strich-Symbolset statt Unicode-Zeichen.
3. Petrol in 9 Stufen plus Rollen (akzent, akzent-hell …), auch für Diagramme.
4. Klickbare Kacheln mit Winkel und fünf festen Zuständen.
5. Drei klare Knopfarten: haupt, zweit, still (dazu normal und gefahr).
6. Zwei Seitenvorlagen: Arbeitsplatz und Bühne (nach der Tafeluhr).
7. Einheitliche, ruhige Bewegung (150/250 ms, eine Kurve), „weniger Bewegung“ wird beachtet.
8. Neutraler Präfix `--pp-`, Tokens als CSS und JSON, Bausteine als reines HTML/CSS, Dunkelmodus gemessen (`pruefung/kontraste.md`).

Version 1.1 (externes Feedback, nachgeprüft): siehe `AENDERUNGEN.md` und `pruefung/bericht-1.1.md`.

L.E.O. selbst nutzt das Paket noch nicht. Ob und wie L.E.O. umgestellt wird, ist eine eigene Entscheidung.

## Lizenz der Schrift
Inter (rsms/inter), SIL Open Font License 1.1, siehe `schrift/OFL.txt`. Die Schrift wird lokal ausgeliefert, es gibt keinen Aufruf bei Google oder anderen Diensten.
