# Papier und Petrol – Designpaket

Die Designsprache von L.E.O. als eigenständiges Paket für weitere Apps (z. B. EWH-Tool, Webdesign-Projekte). Ruhig, klar, übersichtlich und mit deutlicher Hierarchie. Version 1.0 vom 12.12.2026.

## So gibst du es einer KI
1. Den ganzen Ordner `papier-petrol/` (oder die ZIP-Datei) der KI geben bzw. ins Projekt kopieren.
2. Dazu schreiben:

> Gestalte die Oberfläche mit dem Designpaket im Ordner `papier-petrol`. Lies zuerst `papier-petrol/ANLEITUNG_KI.md` vollständig und halte dich an die zehn Regeln und die Prüfliste. Nutze nur die Tokens und Bausteine aus dem Paket. Schau dir `vorlagen/musterseite.html` als Vorbild an.

Für KIs, die keine Dateien lesen können (reiner Chat): den Inhalt von `ANLEITUNG_KI.md` einfügen und `tokens.css` + `bausteine.css` mitschicken.

## Zum Anschauen
`vorlagen/musterseite.html` im Browser öffnen (Doppelklick genügt, kein Server nötig). Oben rechts Hell/Dunkel umschalten. `vorlagen/arbeitsplatz.html` und `vorlagen/buehne.html` zeigen die zwei Seitenarten.

## Was gegenüber L.E.O. neu ist
Feinschliff, der Richtung A treu bleibt (freigegeben am 12.12.2026):
1. Feste Schriftstufen: 6 Größen, 3 Stärken (L.E.O. hat heute 36 Größen und 8 Stärken im Code). Rundungen: 4 statt 17.
2. Eigenes Strich-Symbolset statt Unicode-Zeichen.
3. Petrol in 9 Stufen plus Rollen (akzent, akzent-hell …), auch für Diagramme.
4. Klickbare Kacheln mit Winkel und fünf festen Zuständen.
5. Drei klare Knopfarten: haupt, zweit, still (dazu normal und gefahr).
6. Zwei Seitenvorlagen: Arbeitsplatz und Bühne (nach der Tafeluhr).
7. Einheitliche, ruhige Bewegung (150/250 ms, eine Kurve), „weniger Bewegung“ wird beachtet.
8. Neutraler Präfix `--pp-`, Tokens als CSS und JSON, Bausteine als reines HTML/CSS, Dunkelmodus gemessen (`pruefung/kontraste.md`).

L.E.O. selbst nutzt das Paket noch nicht. Ob und wie L.E.O. umgestellt wird, ist eine eigene Entscheidung.

## Lizenz der Schrift
Inter (rsms/inter), SIL Open Font License 1.1, siehe `schrift/OFL.txt`. Die Schrift wird lokal ausgeliefert, es gibt keinen Aufruf bei Google oder anderen Diensten.
