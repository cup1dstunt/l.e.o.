# Interaktiven Unterricht zentraler und geführter machen

Stand 12.12.2026 · Variante A und Teile 2 und 3 gebaut als E235 (Entwurfs-PR, 0.21); B und C nicht gebaut · Folgt auf P29 (`docs/konzept/mitmachen-vorbereiten/`, M1–M4 als E229/E230 gebaut)

Konstantin (11.12.): „Wir müssen die Planung des interaktiven Unterrichts irgendwie präsenter machen, oben rechts die 3 Reiter sieht man nicht so gut. Die Nutzer müssen da zentraler geführt werden.“

## Befund (Stand main, Bild im Projektordner leo/mitmachen-e229/1-interaktiv.png)

1. Die drei Ansichten (Woche, Klassen, Interaktiver Unterricht) sind kleine Knöpfe oben rechts im Seitenkopf. Neue Funktionen sind dort leicht zu übersehen.
2. Die Seite „Interaktiver Unterricht“ beginnt mit einer Textzeile „1 Vorbereiten 2 An Stunde hängen …“, die nichts tut. Danach kommt eine lange Liste aller Arten. Die eigentliche Sammlung („Vorbereitet“) steht erst nach einem Bildschirm.
3. Wer neu ist, sieht keine Handlung, sondern eine Auswahl. Wer schon etwas hat, sieht nicht, welche Stunde noch nichts hat.

## Vorschlag in drei Teilen

### 1. Eingang: Wege sichtbar machen (Entscheidung nötig, drei Varianten)
- **A: Große Reiter** (`v1-reiterband.png`): unter dem Seitenkopf drei breite Karten mit Titel, Erklärzeile und Hinweis („1 ohne“). Immer an derselben Stelle, volle Breite. Kleinster Eingriff, keine neue Leiste. **Empfehlung.**
- **B: Eigener Leistenpunkt „Interaktiv“** (`v2-leiste.png`): dauerhaft in der linken Leiste, nur wenn das Modul an ist. Widerspricht E182 vom 03.12. (damals bewusst aus der Leiste genommen).
- **C: Einstiegsseite der Planung** (`v3-einstieg.png`): Planung öffnet mit drei großen Wegen (Woche planen, Klassen und Reihen, Interaktiven Unterricht vorbereiten) und „Als Nächstes zu tun“. Führt am stärksten, kostet aber einen Klick mehr für alle.

A lässt sich später mit C kombinieren (Einstiegsseite nur beim ersten Mal).

### 2. Seite „Interaktiver Unterricht“ als geführter Ablauf (`a-interaktiv-neu.png`, `a2-neu-vorbereiten.png`)
- Oben ein **Führungsband mit den vier Schritten als Zustand und Handlung**: ① Vorbereiten (6 in der Sammlung, „+ Neu“), ② An Stunden hängen („4 von 5 kommenden Stunden haben etwas“, „Jetzt anhängen“), ③ Starten (heutige Stunde bereit, „Live-Stunde öffnen“), ④ Ausprobieren („Probelauf“). Der Schritt, der als Nächstes dran ist, ist hervorgehoben.
- **„Kommende Stunden“** direkt darunter, mit angehängten Elementen und einer deutlich markierten Zeile „noch kein Mitmach-Element“ samt „+ anhängen“. Das beantwortet „wo fehlt noch etwas?“.
- **„Meine Sammlung“** mit Suche und Filtern kommt vor die Arten-Liste und steht ohne Scrollen im Bild.
- **„+ Neu vorbereiten“** ist ein Knopf im Seitenkopf. Die Arten-Galerie klappt darunter auf (statt eine ganze Bildschirmhöhe zu belegen).
- „Arten in der Live-Stunde“ (an/aus), Rangliste und Verlauf wandern in zwei eingeklappte Zeilen am Ende („Einstellungen“, „Verlauf“).

### 3. Erster Start und Heute (`b-erster-start.png`, `c-heute.png`)
- **Noch nichts vorbereitet:** statt der Artenliste ein kurzer Satz, zwei große Knöpfe („Mein erstes Quiz anlegen“, „▶ Beispiel ausprobieren“) und die vier Schritte. Das Beispiel läuft als Probelauf ohne Klasse und ohne etwas anzulegen.
- **Heute:** auf der laufenden Stundenkachel stehen angehängte Elemente als grüne Startknöpfe („▶ Einstieg Mediation“). Stunden ohne Element zeigen „+ Interaktiv vorbereiten“, dazu ein Tipp für den nächsten Tag. So kommt man ohne Umweg aus dem Alltag hinein.

## Umfang (wenn gewählt)
Ein Entwurfs-PR: Führungsband mit Zählern aus vorhandenen Daten (`mitRunden`, `lernstoff.runden`, `lernstoff.fragen`), „Kommende Stunden“-Liste, umgebaute Seite, Leerzustand, Eingang nach Wahl, Heute-Knöpfe. Kein Datenumbau. Handy wird nicht optimiert, darf nicht brechen (wie P28).

## Offene Fragen
1. Eingang: A, B oder C? (Empfehlung A, Heute-Knöpfe aus Teil 3 jedenfalls.)
2. „Beispiel ausprobieren“ im Leerzustand gewünscht?
