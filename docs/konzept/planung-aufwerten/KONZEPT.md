# Planung aufwerten und Leiste ordnen (Konzept, 10.12.2026)

Stand: **Gebaut als Entwurf (E225).** Konstantin hat am 10.12.2026 alles freigegeben (PL1–PL8, N1–N4); Woche auch je Klasse mit genauer Klausurmarkierung, Handy nicht optimiert. PL4 ohne Datenumbau: Nachrücken verschiebt den Lernstoff je Stunde.
Bilder: `docs/konzept/planung-aufwerten/*.png` (Quelle `mockups.html`, Fantasiedaten), Projektdateien `leo/planung-aufwerten/`.

Wunsch Konstantin (10.12.): Das Planungstool in Oberfläche und Fähigkeiten aufwerten. Den Leistenpunkt „Schüler“ braucht
es nicht mehr, weil die Suche (Strg+K) das abdeckt; an seine Stelle eher Planung oder Interaktiv (oder Interaktiv unter
„Tafel“). Vorschläge zur Ordnung der Leiste.

## Was die Planung heute kann (und wo es hakt)

Heute ist Planung ein Reiter **je Klasse** (`/planung/[id]`) und eine lange Seite aus fünf Karten: Kennzahlen mit
Kästchen-Strahl, Klausur-Karte (Weg/Stoff/Checkliste, E212), Unterrichtsreihen (Blöcke, Vorrat, Material, Curriculum,
Mischung der Tätigkeiten, E160/E169), Formate, Kommende Blöcke (Thema, Hausaufgabe, Pillen „Wie?“, „+ Klausur“,
„Material“, „fällt aus“). Der Stundenablauf mit Minuten (E164) wird in der Live-Stunde genutzt.

Was fehlt oder stört:

1. **Kein Blick über alle Klassen.** Die Frage „Was muss ich bis morgen noch vorbereiten?“ beantwortet nur die
   Morgen-Karte auf Heute, und nur für einen Tag. Wer planen will, klickt sich durch jede Klasse einzeln.
2. **Lange Seite, viele kleine Pillen.** Je Block klappen „Wie?“, „Material“ und „+ Klausur“ getrennt auf. Eine Stunde
   wirklich vorbereiten (Ziel, Ablauf, Material, Quiz) ist auf drei Stellen verteilt.
3. **Der Strahl ist nur Kästchen.** Reihen sieht man als Farbe, ändern geht nur über − / + in der Liste darunter.
4. **Themen hängen am Datum.** Fällt eine Stunde aus, rücken die Reihen weiter, das eingetragene Thema, Material und der
   Ablauf bleiben aber am ausgefallenen Tag liegen. Man muss alles von Hand umtragen.
5. **Nichts lässt sich wiederverwenden.** Parallelklasse oder nächstes Jahr: alles neu. Der Vorrat gilt nur je Klasse.
6. **Interaktiv ist nicht mit der Stunde verbunden.** Quiz und Umfragen liegen unter Mehr › Interaktiv, gestartet wird
   in der Live-Stunde, aber man kann sie nicht an eine geplante Stunde hängen.

## Vorschläge für die Planung

| Nr | Vorschlag | Bild | Aufwand | Empfehlung |
|---|---|---|---|---|
| PL1 | **Planung über alle Klassen: Reiter „Woche“.** Wochenraster wie der Stundenplan, jede Stunde zeigt ihren Vorbereitungsstand: fertig (Thema und Ablauf), nur Thema, leer, fällt aus, Klausur. Oben „Bis morgen noch offen: 2 Stunden“. Leere Stunden zeigen die Reihe, in der sie liegen. Klick öffnet das Stundenblatt (PL2). Vor/zurück blättern. | pc-1-woche, handy-woche | M | ja, Kern |
| PL2 | **Stundenblatt statt Pillen.** Ein Klick auf eine Stunde öffnet rechts ein Blatt (Handy: eigene Seite) mit allem für diese Stunde: Thema, Ziel, Tätigkeiten und Klausurstoff als Chips, Ablauf mit Phasen und Minuten (Balken zählt gegen die Stundenlänge, Phasen per Ziehen ordnen, Vorlage Einstieg/Erarbeitung/Sicherung), „Für die Stunde bereit“ (Material, PDF für die Tafel, MEDIAN-Methode, Mitmachen-Frage, Quiz aus der Sammlung), Hausaufgabe, Drucken. Ersetzt „Wie?“, „Material“ und die verstreuten Felder; die Liste links wird kurz und ruhig. | pc-3-stundenblatt | M | ja, Kern |
| PL3 | **Halbjahr als echter Zeitstrahl.** Reihen als Balken über den Blöcken (Ferien schraffiert, Klausur als Spalte, Heute-Linie, Formate-Spur). PC: rechten Rand ziehen ändert die Blöcke, Balken ziehen ändert die Reihenfolge, ein Hinweis sagt sofort, was nachrückt und wie viel Puffer bleibt. iPad/Handy: Balken antippen → − / + und ↑ ↓ (wie beim Klausurstoff, E212 K4). | pc-2-halbjahr | M | ja |
| PL4 | **Nachrücken bei Ausfall.** Fällt eine geplante Stunde aus (WebUntis oder eigener Ausfall), fragt L.E.O. einmal in der Planung: „Alles nachrücken“ (Thema, Ablauf, Material, Quiz wandern eine Stunde weiter), „Nur diese Stunde auf …“ oder „Nichts verschieben“. Rückgängig per Strg+Z / Hinweisleiste. Technisch: Stundenblätter einer Reihe zählen als Stunde 1…n der Reihe, das Datum wird daraus berechnet. | pc-4-nachruecken | M | ja |
| PL5 | **Soll und Ist mit „Wo wir stehengeblieben“.** Am Ende der Live-Stunde: „Geplant war … Geschafft?“ Alles / Teilweise bis Phase 3 / Nicht. Was nicht geschafft wurde, kommt an den Anfang der nächsten Stunde der Klasse, der Satz für den Stand ist vorgeschlagen. Baut auf V18 auf, kein neues Fenster, nur drei Knöpfe. | pc-4-nachruecken | S | ja |
| PL6 | **Planung übernehmen und parallel halten.** In einer leeren Klasse „Übernehmen …“: aus Parallelklasse, Vorjahr (Archiv) oder „Meine Reihen“. Reihen mit Stundenblättern, Material und Quiz landen auf den freien Blöcken, Klausurtermine nur als Vorschlag. Noten und Schüler nie. Optional „Parallel halten“: Änderung in 2FOS 25-1 fragt „auch in 2FOS 25-2?“. | pc-5-uebernehmen | M–L | ja, nach PL1–PL4 |
| PL7 | **Sammlung mit „Meine Reihen“.** Reiter „Sammlung“ in der Planung: Quiz-Wettkämpfe, Leserennen, Mitmachen-Vorlagen, Exit-Tickets, MEDIAN-Methoden und Meine Reihen (gespeicherte Reihen mit Stundenblättern, aus jedem Stundenblatt „Als Vorlage in Meine Reihen“). Alles mit „an Stunde hängen“. Der kommende Quiz-Editor (Auftrag Quiz-Studio) zieht hier ein. Leere Stunden schlagen passende Reihen-Stunden vor („Übernehmen“). | pc-6-sammlung | M | ja, mit N2 |
| PL8 | **Kursplan für Schüler.** Halbjahr als Blatt/PDF oder Link ohne Noten: Wochen mit Themen, Klausurtermine mit Stoff (aus E212), Kann-Listen-Links. Nützlich für FOS und vor Klausuren. | – | S | später |

Bewusst **nicht** vorgeschlagen: KI-Planungsassistent (L.E.O. schickt nichts an KI-Dienste), Referendariatsmodus (P24,
nur gemeinsam konzipieren), ein zweites Kalendersystem (Planung nutzt weiter Blöcke aus WebUntis/Wochenmuster).

### Verzahnung mit den anderen Modulen
- **Live-Stunde/Tafel:** Was am Stundenblatt hängt, steht in der Live-Stunde als erste Werkzeugkachel „Vorbereitet“
  und startet mit einem Tipp (PDF an die Tafel, Quiz, Wortwolke, Methodenhelfer). Ablauf wie heute (E164).
- **Heute:** Morgen-Karte (D7) bekommt den Vorbereitungsstand je Stunde und verlinkt aufs Stundenblatt.
- **Klausur-Karte (E212):** wird in der Klasse zum Reiter „Klausuren“; Stoff-Chips stehen im Stundenblatt.
- **Wo wir stehengeblieben (V18):** liefert Ist für PL5. **Dateiablage (V14):** Material bleibt, wo es ist, das
  Stundenblatt zeigt es nur gesammelt. **Lernfeld-Export (E169):** Stundenblätter liefern Phasen für den Export.
- **Modulauswahl (V15):** Ohne Dateiablage fehlt „+ Material“, ohne Interaktiv fehlt „+ aus Sammlung“ usw.
  Ohne Semesterplanung gibt es keine Reiter Woche/Klassen, nur die Sammlung (siehe N3).

### Daten (Entwurf)
- `lernstoff[schluessel]` bleibt; neu `ziel?`, `anhang?: { art: 'material'|'mit'|'runde'|'methode'; id: string }[]`.
- Für PL4/PL6: Stundenblätter innerhalb einer Reihe bekommen eine Position (`reihe.stunden?: Stundenblatt[]`), das
  Datum folgt aus dem Plan. Bestehende datumsgebundene Einträge werden beim ersten Öffnen einmalig zugeordnet
  (mit Sicherung vorher, wie bei Datenumbauten üblich). Das ist der größte Eingriff; ohne ihn gehen PL1–PL3 und PL5 auch.
- `einstellungen.meineReihen?: Reihe[]` für PL7, abgeglichen wie die übrigen Einstellungen.

## Vorschlag zur Ordnung der Leiste

| Nr | Vorschlag | Empfehlung |
|---|---|---|
| N1 | **„Schüler“ raus aus der Leiste** (PC, iPad und Handy). `/schueler` bleibt erreichbar: über die Suche (ohne Eingabe ein Eintrag „Alle Schüler“), Klassen › Klasse › Schüler, Links aus Gespräch und WebUntis. Rundgang-Schritt der Einführungstour zeigt künftig auf die Suche. | ja |
| N2 | **„Planung“ an die freie Stelle**, direkt unter Klassen. Reiter **Woche · Klassen · Sammlung** (PL1, PL3, PL7). Der Planungs-Reiter in jeder Klasse bleibt und führt auf dieselbe Seite (Planung › Klassen › 2FOS 25-1), markiert ist dann „Planung“. | ja (Variante A) |
| N3 | **Interaktiv in die Sammlung der Planung, nicht unter Tafel.** Vorbereiten (Quiz schreiben, Vorlagen pflegen) gehört zur Planung; gestartet wird wie heute an der Tafel und in der Live-Stunde. Unter Tafel (Variante B) läge ein Quiz mit Lösungen direkt neben dem Bild, das gespiegelt wird (vgl. „Notenbuch/Mündlich nur ohne Tafelspiegelung“). Mehr › Interaktiv entfällt bzw. leitet um. Wer die Semesterplanung ausgeschaltet hat, sieht den Punkt als **„Interaktiv“** mit nur der Sammlung (Variante C automatisch). Sind beide Module aus, fehlt der Punkt. | ja |
| N4 | **Gruppen mit feinen Trennlinien:** Jetzt (Heute, Tafel) · Zeit (Stundenplan, Kalender) · Arbeit (Klassen, Planung, Klassenleitung) · Mehr, Suche. Handy unten: Heute, Klassen, Planung, Mehr, Suche (Planung öffnet dort „Woche“, also das Vorbereiten für morgen). | ja |

Bild: `leiste-varianten.png` (Heute, A, B, C nebeneinander), `pc-1-woche.png` (Leiste A im Einsatz), `handy-woche.png`.

## Offene Entscheidungen (für Konstantin)

| Nr | Frage | Vorschlag |
|---|---|---|
| E-a | Leiste Variante A (Planung statt Schüler, Interaktiv als Sammlung darin)? | ja |
| E-b | Welche PL-Punkte bauen? | Paket 1: N1–N4 + PL1 + PL2. Paket 2: PL3 + PL4 + PL5. Paket 3: PL6 + PL7. PL8 später. |
| E-c | PL4 Nachrücken: Stundenblätter an die Reihe statt ans Datum binden (Datenumbau)? | ja, aber erst in Paket 2 |
| E-d | Stundenblatt-Felder: Ziel, Ablauf, Bereit, Hausaufgabe genug? Fehlt etwas (Differenzierung, Tafelbild-Notiz)? | so starten |

## Aufwand und Reihenfolge beim Bauen
1. Paket 1 (M): Leiste neu (N1–N4, Tour anpassen), Seite `/planung` mit Woche, Stundenblatt als Seitenleiste.
2. Paket 2 (M–L): Zeitstrahl mit Ziehen, Nachrücken mit Datenumbau, Soll/Ist am Stundenende.
3. Paket 3 (M–L): Sammlung mit Meine Reihen, Übernehmen/Parallel halten.

Jedes Paket als eigener Entwurfs-PR, getestet mit `npm test`, `npm run check`, `npm run rundgang` auf PC/iPad/Handy.
