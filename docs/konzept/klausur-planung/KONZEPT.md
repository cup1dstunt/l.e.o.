# Klausur in der Planung (Konzept P27, 09.12.2026)

Stand: von Konstantin am 09.12. freigegeben (K1–K7 wie vorgeschlagen, K8: keine Einreichfrist) und als Entwurf gebaut, siehe E212. Bilder: `docs/konzept/klausur-planung/*.png`
(Quelle `mockups.html`, Fantasiedaten 2FOS 25-1 Englisch), Projektdateien `leo/klausur-planung/`.

Wunsch Konstantin (09.12.): Klausurtermine direkt in der Planung festlegen, die Inhalte der Klausur dort definieren,
daraus eine Kann-Liste ausgeben und/oder die Inhalte per Drag & Drop als Thema auf die Stunden verteilen.
„Auf die Klausur hin planen“ zusätzlich als übersichtliche Checkliste zum Abhaken.

## Grundidee: eine Klausur-Karte mit drei Reitern

Der bestehende Kasten **Weg zur Klausur** (E169) in der Planung wird zur **Klausur-Karte**. Kopf: KA-Marke mit Datum,
Name und Thema, Hinweis „steht im Notenbuch · in WebUntis gefunden“, Pillen für die weiteren Klausuren des Halbjahrs.
Darunter drei Reiter, alle auf derselben Klausur:

| Reiter | Inhalt | baut auf |
|---|---|---|
| **Weg** | Zeitstrahl wie heute (Reihen, Puffer, Ampel, Knopf „Auf die Klausur hin planen“) plus neue **Stoff-Spur**: unter jedem Block die Inhalte, die dort drankommen | E169 Zeitstrahl, Assistent |
| **Stoff** | Was kommt in der Klausur dran? Liste mit Level I/II/III, fachlich/überfachlich, Herkunft und Stand je Inhalt; rechts die Ausgaben Kann-Liste, Verteilen, Vordrucke | E161 Kann-Liste, E156 Vordrucke |
| **Checkliste** | Abhakliste vom Termin bis zur Rückgabe, vieles hakt L.E.O. selbst ab | Notenbuch, Nachschreiben, Klausur-Uhr, Klausurauswertung, Korrektur-Uhr |

Die Zahl im Reiter zeigt den Stand („Stoff 6“, „Checkliste 6/14“), damit man ohne Umschalten sieht, was fehlt.

## 1 Termin in der Planung festlegen (Bild pc-4-termin)

- In „Kommende Stunden“ und im Zeitstrahl: Stunde antippen → „Klausur an diesem Tag“, oder Knopf „+ Klausur“.
- Kleines Fenster: Art (Klausur/Test/Präsentation), Name (Vorschlag „Klausur 2“), Minuten, Thema für die Vordrucke.
- **Eine Klausur ist genau eine Notenbuch-Spalte** (`Leistung` mit `art: 'Klausur'` und `datum`). Die Planung legt sie an
  oder ändert ihr Datum; im Notenbuch angelegte Klausuren erscheinen wie heute in der Planung. Keine zweite Datenhaltung.
- Meldet WebUntis an dem Tag schon eine Prüfung, verbindet L.E.O. beide (heute zählt sie schon als Klausurblock).
- Termin verschieben: im Zeitstrahl die KA-Spalte antippen → anderes Datum. Verteilter Stoff bleibt an seinen Stunden;
  liegt danach Stoff hinter der Klausur, zeigt die Ampel das rot (wie „Reihe wird nicht fertig“).

## 2 Klausurstoff festlegen (Bild pc-2-stoff, handy-stoff)

- Ein **Inhalt** = ein Satz, was die Schüler können sollen, mit Level I/II/III und fachlich/überfachlich.
  Gleiche Form wie ein Kann-Punkt, nur ohne „Ich kann“. Höchstens 30 (wie Kann-Liste).
- Schnell übernehmen per Pille: Themen der Reihen bis zur Klausur, Kompetenzen aus dem IServ-Curriculum (E169),
  Formate des Fachs (Mediation, Comment …), Stoff der vorigen Klausur. Immer frei eintippen möglich (FOS-Prüfungsfächer).
- **Stand je Inhalt** kommt aus der Verteilung: „noch ohne Stunde“ (gelb), „geplant Do 10.12., Mo 14.12.“,
  „✓ behandelt“ (alle Stunden vorbei; fällt eine Stunde aus, wird der Inhalt wieder „geplant“ bzw. „ohne Stunde“).
- Der Assistent „Auf die Klausur hin planen“ bleibt, wie er ist, und schlägt seine Themen hier als Inhalte vor.

### Ausgaben aus dem Stoff
1. **Als Kann-Liste:** ein Klick legt die Kann-Liste der Klausur an (`leistungId` gibt es schon) und formuliert jeden
   Inhalt als „Ich kann …“. Die Kann-Liste bleibt **verknüpft**: ändert sich der Stoff, fragt die Kann-Liste beim nächsten
   Öffnen „2 Inhalte geändert, übernehmen?“. Umformulierungen in der Kann-Liste bleiben erhalten. Drucken und Link wie E161.
2. **Auf Stunden verteilen:** Drag & Drop im Reiter Weg (siehe 3) oder „Vorschlag verteilen“: L.E.O. legt jeden Inhalt auf
   die Blöcke der Reihe, aus der er kommt; Inhalte ohne Reihe bleiben „ohne Stunde“.
3. **Für die Vordrucke:** Thema und „Stoff behandelt in … Unterrichtsstunden“ der Klausurauswertung (E156,
   `KlausurAngaben.thema`/`stunden`) füllt L.E.O. vor, änderbar.

## 3 Stoff auf Stunden verteilen (Bild pc-1-verteilen, ipad-verteilen, handy-stoff)

- **PC:** Inhalt-Kärtchen aus „Noch ohne Stunde“ auf eine Blockspalte ziehen; die Zielspalte leuchtet. Zwischen Spalten
  verschieben, zurück in den Vorrat ziehen = von der Stunde nehmen. Ferien und KA-Spalte nehmen nichts an.
- **iPad:** Ziehen auf Touch ist unzuverlässig, daher **Antippen**: Inhalt antippen → jede Stunde zeigt „Hier ablegen“.
  Ziehen geht zusätzlich, wenn es auf dem Gerät klappt.
- **Handy:** Inhalt antippen → Liste der Stunden bis zur Klausur zum Anhaken (mehrere möglich).
- Ein Inhalt darf auf **mehreren** Stunden liegen (einführen, üben, wiederholen).
- Wirkung auf die Stunde: Ist das Thema der Stunde leer, wird der Inhalt ihr Thema. Sonst erscheint er als Chip
  „Klausurstoff“ unter dem Thema, in der Planung, in „Heute geplant“ und in der Live-Stunde.
- Speichern am Lernstoff der Stunde (Schlüssel seit E208 je Block, `datum` bzw. `datum#2`).

## 4 Checkliste „Auf die Klausur hin planen“ (Bild pc-3-checkliste, handy-checkliste)

Drei Gruppen. Punkte mit **auto** hakt L.E.O. selbst ab, sobald die Daten es zeigen; der Rest wird angetippt.
Jeder Punkt führt mit einem Klick an die Stelle, wo er erledigt wird.

| Gruppe | Punkt | erledigt, wenn | Fällig (Vorschlag) |
|---|---|---|---|
| Vorbereiten | Termin steht | Klausurspalte mit Datum | – |
| | Klausurstoff festgelegt | mind. 1 Inhalt | 3 Wochen vorher |
| | Zeit reicht bis zur Klausur | Ampel nicht rot (öffnet den Assistenten) | – |
| | Stoff auf Stunden verteilt | alle Inhalte haben eine Stunde (halb = teilweise) | 3 Wochen vorher |
| | Wiederholung vor der Klausur geplant | Block mit Reihe „Wiederholung“ vor der KA | – |
| | Kann-Liste an die Klasse | gedruckt oder Links erstellt | 2 Wochen vorher |
| | Stand der Kann-Liste ansehen | Ergebnis geholt | 1 Woche vorher |
| | Klausur und Erwartungshorizont fertig | von Hand | 1 Woche vorher |
| | Nachteilsausgleich bedacht | von Hand; erscheint nur, wenn Schüler der Klasse einen NTA haben | 1 Woche vorher |
| Am Klausurtag | Klausur-Uhr an die Tafel | Klausur-Uhr gestartet | Klausurtag |
| Danach | Noten eingetragen | jede Zelle hat Note oder Status (offen/E/UE) | Korrektur-Uhr |
| | Nachschreibetermin festgelegt | nur wenn jemand fehlt; Termin gesetzt (danach Mail wie bisher) | – |
| | Einreichen oder Genehmigung | `abgegeben` gesetzt (Klausurauswertung) | – |
| | Zurückgegeben und besprochen | `zurueck` gesetzt (Korrektur-Uhr) | – |

- Fehlt ein Modul (Modulauswahl V15), fällt sein Punkt weg (z. B. ohne Kann-Liste keine Kann-Listen-Punkte).
- „+ eigener Punkt“ je Klausur. „Als meine Vorlage für alle Klausuren“ speichert eigene Punkte, ausgeblendete Punkte und
  Fristen in den Einstellungen.
- Fristen sind Vorschläge relativ zum Klausurtermin und gelb, wenn sie in den nächsten 7 Tagen liegen.
- Handy zeigt oben „Als Nächstes“ (offene Punkte nach Frist), Erledigtes und „Am Klausurtag und danach“ zugeklappt.

## Datenmodell (Entwurf)

```ts
// an Leistung.klausur (KlausurAngaben) ergänzt
inhalte?: KlausurInhalt[];          // Klausurstoff
checkliste?: Record<string, string | 'aus'>; // Punkt-id → ISO-Datum abgehakt (nur Hand-Punkte) oder ausgeblendet
eigenePunkte?: { id: string; text: string; tageVorher?: number }[];
interface KlausurInhalt { id: string; text: string; level: 1 | 2 | 3; bereich: 'fach' | 'ueber'; reiheId?: string; formatId?: string }
// am Lernstoff der Stunde
klausurStoff?: string[];            // ids der Inhalte, die in dieser Stunde drankommen
// an KannPunkt
inhaltId?: string;                  // Verknüpfung zum Klausurinhalt (Nachziehen bei Änderung)
// Einstellungen
klausurVorlage?: { aus: string[]; eigene: {...}[]; tageVorher: Record<string, number> };
```

Auto-Punkte werden nicht gespeichert, sondern bei jedem Öffnen aus den Daten berechnet (reine Funktion
`lib/klausurcheck.ts`, testbar). Abgleich zwischen Geräten läuft über die bestehende Klasse, keine neue Datenart.

## Verzahnung

- **Notenbuch:** Klausurspalte = Klausur der Planung. Klick auf die Spaltenüberschrift bekommt „Planung und Checkliste“.
- **Heute:** offene Checklisten-Punkte mit Frist in den nächsten 7 Tagen als ein Hinweis je Klasse (abschaltbar).
- **Live-Stunde / Heute geplant:** Chip „Klausurstoff: Grafik beschreiben“.
- **Kann-Liste, Klausur-Uhr, Nachschreiben, Klausurauswertung, Korrektur-Uhr:** unverändert, nur als Ziel der Checkliste
  und Quelle für Auto-Haken.
- **Lernfeld-Export (E169):** Klausurinhalte gehen als Kompetenzen der Sequenz mit.

## Offene Entscheidungen (für Konstantin)

| Nr | Frage | Vorschlag |
|---|---|---|
| K1 | Klausur-Karte mit drei Reitern Weg / Stoff / Checkliste statt drei getrennter Kästen? | ja |
| K2 | Klausur in der Planung anlegen = Notenbuch-Spalte anlegen (eine Quelle)? | ja |
| K3 | Klausurstoff und Kann-Liste: eine Liste, Kann-Liste verknüpft mit Nachfrage bei Änderung (statt einmal kopieren)? | ja, verknüpft |
| K4 | Verteilen: PC ziehen, iPad/Handy antippen (statt überall nur ziehen)? | ja |
| K5 | Inhalt auf leerer Stunde wird ihr Thema, sonst Chip unter dem Thema? | ja |
| K6 | Checkliste mit den 14 Punkten oben, eigene Punkte und persönliche Vorlage? Punkte streichen/ergänzen? | ja, Liste prüfen |
| K7 | Fristen als Vorschlag (3/2/1 Wochen vorher) und Hinweis auf Heute? | ja, Hinweis abschaltbar |
| K8 | Gibt es eine Schulfrist fürs Einreichen vor der Klausur? Dann käme ein Punkt „Klausur eingereicht (vorher)“ dazu. | an Schule fragen |

## Aufwand und Reihenfolge beim Bauen

1. Termin aus der Planung + Klausur-Karte mit Reitern (S)
2. Klausurstoff mit Übernahme-Pillen, Kann-Liste verknüpft, Vordrucke vorbefüllt (M)
3. Stoff-Spur mit Ziehen/Antippen, Chips in Stunde/Heute/Live (M)
4. Checkliste mit Auto-Haken, Vorlage, Heute-Hinweis (M)

Als ein Entwurfs-PR, getestet mit `npm test`, `npm run check`, `npm run rundgang` auf PC/iPad/Handy.
