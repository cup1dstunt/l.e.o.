# Modul Gruppenarbeit (P9, E118)

Stand 25.11.2026, im Prototyp. Bilder: Projektordner `leo/gruppenarbeit/`.

## Wofür
Gruppen, die länger als eine Stunde bestehen (Podcast, Präsentation, Projekt über 2–3 Blöcke bis ein Halbjahr), festhalten, ihren Stand notieren und am Ende benoten. Die Note ist eine ganz normale Note unter Sonstiges (FOS 15–0). Bewertet werden das **Handlungsprodukt** (einmal je Gruppe) und die **Arbeitsweise** (je Person; die Beteiligung der Einzelnen gehört dazu). Wie viel Prozent welcher Teil zählt, legt die Lehrkraft fest (Konstantin 26.11.).

## Ablauf
1. **Anlegen** im Reiter „Gruppenarbeit“ der Klasse oder in der Live-Stunde mit „Als Projekt festhalten“. Gruppen: aus der Stunde, aus gespeicherten Gruppen oder neu (ganze Klasse, je 2–6, leistungsgemischt, mit den Gruppenregeln).
2. **Während des Projekts:** Gruppen im Sitzplan zeigen (Live-Stunde zeigt „Projekt läuft“), Name und Thema je Gruppe, „Stand der Gruppe“ als datierte Notiz, Nachzügler und Wechsel per Antippen.
3. **Bewerten:** Handlungsprodukt mit dem Raster der Gruppe. Arbeitsweise: Stufe für die Gruppe als Vorgabe, je Person änderbar (z. B. Beteiligung). Anteil Handlungsprodukt : Arbeitsweise frei (Standard 50 : 50), Gewichte je Kriterium frei. Daneben: Fehlzeiten, Smileys, Verspätungen im Projektzeitraum. Eigene Raster: Bereiche mit „je Person bewerten“ zählen zur Arbeitsweise.
4. **Abschließen:** „Ins Notenbuch übernehmen“ (eine Spalte unter Tests/Sonstiges oder mündlich, wiederholbar), Rückmeldung per Mail je Schüler.

## Selbst- und Partnereinschätzung (E295)
Im Projekt aufklappen, Frist wählen, „Links erstellen“. Jedes Mitglied einer Gruppe ab zwei Personen bekommt einen eigenen Einmal-Link per Mail und schätzt sich und die anderen in den Kriterien der **Arbeitsweise** ein (Raster ohne Arbeitsweise: „Beteiligung und Zusammenarbeit“ und „Absprachen und Termine“), freiwillig mit Kommentar an die Lehrkraft. „Antworten holen“ zeigt je Mitglied den Schnitt der anderen neben dem Selbstbild, ein Antippen wer was angekreuzt hat. Die Note ändert sich nicht. Code: `app/src/lib/peer.ts`, Bogen `app/static/e/partner.js`, Tests `app/tests/peer.test.ts` und `npm run partnereinschaetzung`.

## Rechnung
Handlungsprodukt und Arbeitsweise je als gewichteter Durchschnitt der Stufen (1–4), dann nach dem Anteil zusammen; fehlt ein Teil, zählt der andere allein. Umrechnung: FOS Stufe 4 = 14, 3 = 10, 2 = 6, 1 = 2 Punkte wie Smileys (linear, kaufmännisch gerundet; 15 nur bei direkt im Notenbuch eingetragener Note); OSZ Stufe 4 = Note 1 bis Stufe 1 = Note 5. Code: `app/src/lib/projekt.ts`, Tests: `app/tests/projekt.test.ts`.

## Verzahnung
| Modul | Wie |
|---|---|
| Gruppen/Zufall (P7, P8) | Projekt nutzt einen Gruppensatz für den Sitzplan; Projektsätze werden nicht gekürzt |
| Live-Stunde | Hinweis „Projekt läuft“, Gruppen zeigen, „Als Projekt festhalten“ |
| Mündlich (FB7) | Projekt als Beleg beim Kriterium Zusammenarbeit; Projektraster getrennt von mündlichen Rastern |
| Notenbuch | eine Spalte, Art „Projekt“, Gewicht dort änderbar |
| Fehlzeiten/Mitarbeit | Belege je Mitglied im Projektzeitraum |
| Mail (E105) | nur schulische Adresse, Vorlage mit Platzhaltern, vor dem Senden änderbar |

## Offen
- Selbst- und Partnereinschätzung an echten Schülerhandys und auf Unraid testen.
- Ungetestet auf iPad; PC und Handy-Breite im Browser geprüft.
