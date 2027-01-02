# Backlog

Hier stehen Ideen, beauftragte Arbeiten und bereits umgesetzte Entwürfe. Maßgeblich sind die [Entscheidungen](ENTSCHEIDUNGEN.md). Die [QA-Übersicht](qa/QA5-Stand.md) bündelt offene Prüfungen.

[V22 · Unterricht, Bedienung und Leo Live](ROADMAP_UNTERRICHT.md) bündelt die nächsten Vorschläge. Startbildschirm und Sitzungsende sind als Entwurf umgesetzt (E318). **Vor dem Schulpilot offen** sind [Datentrennung und Abmeldung bei mehreren Tabs](qa/architektur-live/SITZUNGEN.md). Für jede UI-Änderung gilt E317.

**Herkunft:** K = Konstantin · B = Brainstorm mit anderem Agenten (08.11.2026) · C = Vorschlag von Claude
**Priorität:** G = Grundgerüst · 1 = zuerst · 2 = danach · 3 = später · ? = offen
**Aufwand:** S < 1 Tag · M 1–3 Tage · L > 3 Tage (grobe Schätzung)

---

## Klickdemos für L.E.O. und Leo Live

**Geplant für Sonntag, 03.01.2027 · Auftrag von Konstantin · offen.** Vor Beginn auf main prüfen, ob der vorgesehene Funktionsumfang beider Ausgaben vollständig ist. Andernfalls fehlende Funktionen benennen und die Demos offen lassen.

Zwei eigenständig durchklickbare Beispiele mit erfundenen Daten. Vorschlag für die Wege:

- [ ] **L.E.O.** Von „Heute“ in eine Klasse wechseln, eine Unterrichtsstunde erfassen, eine Einzelnote aus Punkten berechnen und zur Übersicht zurückkehren.
- [ ] **Leo Live** Ohne Klasse oder vorbereitete Stunde eine Umfrage starten, Beispielantworten an der Tafel zeigen und die Runde beenden. Den Einstieg mit Stundendatei und freiwilligen Phasen separat anbieten.

Die Demos sollen ohne echte Konten oder Schulverbindung funktionieren, sich zurücksetzen lassen und persönliche Bestände unberührt lassen. Die vorhandene Einführung (P16) als Grundlage prüfen. Für neue Oberflächen gilt E317 mit Vorher-/Nachher-Bildern und ausdrücklicher Freigabe vor Umsetzung.

[Heute, Navigation und Notenbuch 01–13](qa/0.80/SONNET-UMSETZUNG.md) nach E329 freigegeben, Umsetzung offen. Parallel [Noten, Raster und Wiederherstellung prüfen](qa/0.80/HERMES-NOTEN.md).

## Unterricht und Tafel

Abgleich der Wünsche von Konstantin mit main `216ea51`. Die vorhandene Kachelstruktur und Reihenfolge im interaktiven Unterricht beibehalten.

| Thema | Im Prototyp | Nächster Schritt |
|---|---|---|
| Klausurauswertung P12 | Umgesetzt. Bei genau einem Drittel oder weniger Ausfällen gilt Einreichen. Erst darüber greift die [Genehmigungspflicht](../app/src/lib/klausur.ts). Unter „Zum Einreichen beilegen“ gibt es unten „Genehmigungsformular drucken“. | In QA 4 beide Wege und den Wechsel zurück testen. Keinen zweiten Link ergänzen. |
| Galerie und Hilfen | [E321](qa/unterricht/README.md) ergänzt Filter, Methoden ohne Handys und 77 anlegbare Beispiele in der Sammlung. Hilfekarten für alle Mitmach-Arten mit Fragezeichen (E249, `lib/mithilfe.ts`), Galerie-Freigabe an der Tafel (E247). | Texte zu Escape Room, Duell, TPS, Interview, Peer, Werkstatt, Bildpunkt gegen das laufende Format lesen. iPad, Touch und Screenreader prüfen. |
| Umfrage und weitere Formate | „Weitere Umfragefrage hinzufügen“ im Einzelformat (E247). „+ Weiteres Format hinzufügen“ ab dem ersten Schritt eingeklappt (E249). | Test durch Konstantin. Gruppenreiter bleiben Vorschlag. [Direkte Treffer in Sammlung und Schnellstart](konzept/aktivitaeten-finden/README.md) nach Bildfreigabe umgesetzt (E325). |
| Lückentext | [Vorbereitung](../app/src/lib/mitvorbereiten.ts) und [Teilen](../app/src/lib/teilen.ts) begrenzen auf 20 Lücken (Konstantin 18.12.2026, vorher 8; Konstante MAX_LUECKEN). | Test mit 8, 9, 20, 21 Lücken in mitvorbereiten.test.ts und teilen.test.ts. Tafelanzeige bei 20 Lücken noch nicht auf echten Tafeln gesehen. |
| MEDIAN | [Methodenhelfer](../app/src/lib/interaktiv.ts) und [druckbare Karten](METHODENKARTEN.md) vorhanden. | Vollständigkeit mit der Referenzliste prüfen. B6, B11 und I2 bleiben eigenständige Wünsche. |
| Tafel | Tafelstandard gebaut (E261, Entwurf): Schrift wächst mit, große Tippflächen, Blättern statt Scrollen; geprüft in Chromium bei 1920×1080, 2560×1440, 3840×2160 (`npm run tafelstandard`). | An einer echten Tafel ansehen: Lesbarkeit aus der letzten Reihe, Antippen, mobile OPS-Tafel. Der PDF-Timer wächst mit, sein Text und einige Tippflächen bleiben zu klein. [Tafelentwürfe T01–T08](konzept/tafel-080/README.md) zur Abnahme, noch nicht umgesetzt. |

**Bewusst ausgeschlossen** sind ein eigener iDoceo-Import (E123, allgemeine Tabellen bleiben möglich), die Übernahme der iDoceo-Optik (E34) und private Schüler-Mailadressen im Stammdatenimport (S2).

## Mitmachen in der Live-Stunde

| Vorschlag | Herkunft | Aufwand | Entwurf |
|---|---|---|---|
| (umgesetzt) Zuordnen mit bearbeitbaren Kategorien und Lösungswahl je Begriff | K/B | S | [Abbildung und Abnahme](konzept/mitmach-editor/README.md#1-blitzfrage-zuordnen) |
| (umgesetzt) Themenvergabe mit Themenzeilen und sofort sichtbarer Gesamtplatzzahl | K/B | S | [Abbildung und Abnahme](konzept/mitmach-editor/README.md#2-themenvergabe-mit-platzübersicht) |

## Grundgerüst (schulweit, ~100 Lehrkräfte)

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| G1 | Mandantenfähiges Datenmodell (`schule_id`), Schuljahr, Halbjahre, Ferien | K, C | G | M |
| G2 | PostgreSQL, Migrationen, Testdaten-Generator (erfundene Schüler) | C | G | M |
| G3 | Anmeldung lokal + Passkey als Notfall-Zugang (Passkey zum Entsperren umgesetzt als Entwurf, E215; Passkey-Anmeldung an neuem Gerät offen) | C | G | S |
| G4 | **IServ-SSO** per OpenID Connect (Scopes `openid profile email iserv:uuid iserv:groups iserv:roles`), nur Lehrkräfte | K | G (vorbereiten), 2 (live) | M |
| G5 | Rollen: Lehrkraft, Klassenleitung (nur Fehlzeiten der Klasse), Admin ohne Notenzugriff; Noten nur für die eigene Lehrkraft (E29) | K, B, C | G | M |
| G6 | Co-Teaching: mehrere Lehrkräfte je Kurs | C | G | S |
| G7 | Protokoll technischer Admin-Zugriffe (Sicherung, Wiederherstellung) | C | G | S |
| G8 | Austauschbare Import-Adapter (`FehlzeitenQuelle`, `StundenplanQuelle`, `StammdatenQuelle`, `MailQuelle`) | B | G | M |
| G9 | Offline-Puffer mit Nachsenden, Konflikt je Zelle | B | G | M |
| G10 | Sicherung nächtlich, vor Updates, verschlüsselt, Wiederherstellung (Vorbild EWH) | B | G | M |
| G11 | Vollständiger Datenexport als Notausstieg (je Lehrkraft und gesamt) | B | G | M |
| G12 | Docker Compose für Unraid (Entwicklung) und Schulserver (Echtbetrieb) | C | G | S |
| G14 | Aktives Teilen durch die Lehrkraft: Empfänger, Umfang, Frist, jederzeit zurücknehmbar (E29) | K | 2 | M |
| G18 | **Verschlüsselung der Noten je Lehrkraft** (auch der Serverbetreiber kann nichts lesen). Bedingung: keine spürbaren Wartezeiten bei der Statistik. Einschätzung: Statistik über die eigenen Kurse rechnet das Gerät nach dem Entschlüsseln, das sind wenige tausend Werte und geht in Sekundenbruchteilen. Knifflig sind Doppelsteckung (gemeinsamer Schlüssel), Halbjahresnoten bleiben lokal (E33), also kein Sonderfall und Schlüsselverlust (Wiederherstellung) | K, C | 3 | L |
| G19 | Doppelsteckung: 2–3 Lehrkräfte im selben Fach und Kurs, ein Notenbuch, alle schreiben; jede Eingabe mit Kürzel (E31) | K | 1 | M |
| G20 | (Halb-)Jahresendnote je Kurs klar ablesbar zum Übertragen von Hand; kein Export nötig (E33) | K | 1 | S |
| G15 | Pilot-Schutz: Passkey/2FA, optional nur über VPN, App-Sperre nach Inaktivität, Sichtschutz-Knopf, verschlüsselte Sicherungen | K, C | G | M |
| G16 | Responsive für Smartphone, iPad, PC; eigene schmale Smartphone-Ansichten | K | G | M |
| G17 | [Architektur geprüft, Live-Routen getrennt (E319/E320)](konzept/architektur/README.md). [Datentrennung als Entwurf umgesetzt (E322)](konzept/live-trennung/README.md). Windows für L.E.O. allgemein wie bisher Edge-PWA prüfen. Für **Leo Live** (P32) ist die Wahl offen. [IServ-Vergleich](ROADMAP_UNTERRICHT.md#iserv) auf Schul- und Lehrerrechnern durchführen | K | 3 | M |
| G13 | Rollen-, Datenschutz-, Lösch- und Aufbewahrungskonzept ausbauen | B | 2 | M |

## Stammdaten & Import

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| S1 | Klassen/Kurse/Schüler je Semester aus WebUntis (Export-Datei als Start). Abgleich + Export ergänzt die vollständige Klassenliste (E119) | K, B | 1 | M |
| S2 | Felder: Name, Alter (aus Geburtsdatum), Geschlecht, Mail dienstlich. ~~Mail privat~~ entfällt (Konstantin 26.11.). Umgesetzt im Export-Import (E119) | K | 1 | S |
| S3 | Schalter „Bin ich Klassenleitung?“: ja → ganze Klasse, alle Fächer; nein → eigene Kurse. **Entwurf E179:** Erkennung aus WebUntis + „Ich bin Klassenleitung“, eigene Seite | B | 1 | S |
| S4 | Zentraler Import durch Admin für die ganze Schule | C | 2 | M |
| S5 | Alternativquellen: IServ, CSV/Excel mit Spaltenzuordnung | K, B | 2 | M |
| S6 | Dienstmails aus IServ: IDM-REST-API, sonst Benutzerliste, sonst Adressmuster mit Prüfliste. Für den Start reicht das Muster (E106), IServ-Anbindung optional später zusammen mit dem IServ-Login (G4). Einfügen aus IServ-Text gebaut (E119) | K, B | 2 | M |
| S7 | Offizielle Untis-Platform-API (Stammdaten, Stundenplan, Fehlzeiten) | B | 2 | L |
| S8 | Inoffizielle WebUntis-JSON-RPC mit Rückfall auf Datei-Import | B | 3 | M |
| S9 | ~~iDoceo-Import~~ entfällt (E123, 28.11.): kaum jemand nutzt iDoceo, Excel-Export geht als eigene Tabelle | B | – | – |
| S10 | **UPZ-Dateien** analysieren, Import und Vorlagen daraus | K | 1 (Analyse) | ? |
| S11 | Volljährigkeit aus dem Alter ableiten (wer bekommt Post: Schüler oder Eltern) | C | 3 | S |

## Notenbuch

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| N1 | Notenbuch **exakt nach Konstantins iDoceo-Vorlagen** (Struktur, Berechnungen, Ansicht); Grundlage Screenshots | K, B | 1 | L |
| N2 | Vorlagen als Daten, später für Kollegen teilbar | C | 2 | M |
| N3 | Projektbewertungen als Spalten (Werkstatt-Export JSON/CSV) | K, B | 2 | S |
| N4 | EWH-Klausurendnoten als Export in eine Spalte (nur Noten, keine EWH-Inhalte). **Entwurf 26.11.:** CSV aus EWH einlesen, optionales Modul (V16, [MODUL_AUSWERTUNG.md](MODUL_AUSWERTUNG.md)). **29.11.:** auch JSON „Noten für L.E.O.“ je Klasse und Halbjahr mit Abgaben (E142) | K, C | 3 | S |
| N-EN | **Modul „Einzelnote berechnen“** (V21, E128): Klassenarbeit/Test mit Aufgaben und Punkten je Aufgabe (wie UPZ, mit Aufgabenauswertung) oder nur Gesamtpunktzahl; ergibt die ganze Note fürs Notenbuch (umgesetzt als Entwurf, E327). Verwandt mit UPZ-4 | K | 2 | M |
| N5 | Rechenweg der Endnote anzeigen | C | 2 | S |
| N6 | Was-wäre-wenn / Zielnote („was braucht er in der nächsten Klausur?“) | C | 3 | S |
| N8 | Seiten je Kurs (Noten, Mitarbeit, Anwesenheit, frei ergänzbar wie Orga/Hausaufgaben) | K (Screenshots) | 1 | M |
| N9 | Berechnungsbaum: Gruppen mit gewichtetem Durchschnitt (gleich oder Einzelgewichte), „leere Zellen überspringen“, 0 zählt | K (Screenshots) | 1 | M |
| N10 | Notenarten (0–15 mit Bestehensgrenze 5, Rundung, Farben), rot unter Grenze | K (Screenshots) | 1 | S |
| N11 | Anmerkung je Zelle, Zellfarbe, Datum in der Zelle | K (Screenshots) | 1 | S |
| N12 | Überblick je Spalte: Notenspiegel, bestanden x/n, Durchschnitt | K (Screenshots) | 2 | S |
| N13 | Vorlagenklasse → „Neuer Kurs aus Vorlage“ als eigene Funktion | K (Screenshots), C | 1 | S |
| N14 | **Monatsnote Mitarbeit aus den Smileys vorschlagen**, übernehmen oder überschreiben | C | 1 | S |
| N15 | Fehlzeiten-Spalten je Halbjahr automatisch aus WebUntis | C | 2 | S |
| N16 | Alter in Jahren und Monaten an der Schülerzeile | K (Screenshots) | 1 | S |
| N17 | **Notensystem je Bildungsgang** (Berufsschule, FOS/DQ, später IBA/WK): 0–15 oder 1–6, Notenspiegel in Prozent, Bestehensgrenze | K | 1 | M |
| N18 | Standard-Vorlage nach Schulvorgabe: 50 % schriftlich, 50 % AT | K | 1 | S |
| N19 | **Kurse über Halbjahre**: Vorhalbjahresnote automatisch als Richtwert, frühere Halbjahre auf Wunsch einblendbar (Entwurf E143) | K | 1 | M |
| N20 | **Schnelltest in zwei Tipps** (z. B. Verspätungstest: Anwesende voller Wert, Verspätete 0, dann Ausnahmen) | K | 1 | S |
| N21 | **Schnelleingabe**: Zahl tippen → nächster Schüler, große Zahlentasten auf dem Handy, Tastatur am PC, kein Scrollrad | K | 1 | M |
| N22 | (umgesetzt als Entwurf, E303) Gewichtsregler je Note/Test mit Live-Vorschau der Gesamtnoten | K, C | 2 | S |
| N7 | Export der Endnoten für Zeugniskonferenz und WebUntis/LUSD | C | 2 | S |

## Anwesenheit, Mitarbeit, Hausaufgaben

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| M1 | Anwesenheit und Mitarbeit als Kategorien mit Smiley, Kommentar aus **Textbausteinen** zum Antippen | K | 1 | M |
| M8 | (umgesetzt als Entwurf, E303) Eine Anmerkung für mehrere Schüler gleichzeitig | C | 1 | S |
| M9 | Mitarbeit-Spalte mit Titel und Datum (z. B. „Jigsaw Reading“) | K (Screenshots) | 1 | S |
| M10 | **Mitarbeit im frei gewählten Rhythmus** (Stunde, Woche, Einheit, Monat, keiner). **Planungspunkt 28.11.:** Im Personalisierungsmenü einstellbar machen, wie die Lehrkraft mündliche Noten vergibt (jede Stunde, je Unterrichtseinheit, je Monat, je Halbjahr). Danach richten sich Erinnerungen (M11) und der Hinweis „mündlich still“ in der Auswertung. Konstantin überlegt noch, nicht bauen | K | 1 | S |
| M11 | Erinnerung am Ende des Zeitraums: „Mitarbeitsnoten für Oktober fehlen noch“ | K | 2 | S |
| M12 | **Selbsteinschätzung der Schüler** nach Kriterien (Link/QR, ohne Konto), danach Einschätzung der Lehrkraft daneben | K | 2 | M |
| M13 | Bericht zur Mitarbeit je Zeitraum als PDF/Mail | K | 3 | M |
| M2 | Eigene Bausteine, Favoriten, Sortierung nach Häufigkeit, Freitext | K, C | 1 | S |
| M3 | Bewerten direkt im Sitzplan | C | 1 | S |
| M4 | Zufallsaufrufe fließen optional in Mitarbeit ein | B | 2 | S |
| M5 | Hausaufgabenkontrolle: ein Tipp je Schüler, Zähler, Schwelle (3× fehlend → Hinweis) | B | 2 | S |
| M6 | Hausaufgabe verknüpft mit dem Stundenabschluss | B | 2 | S |
| M7 | Diktat/Sprachnotiz nach der Stunde, Zuordnung zu Schülern (Namen bleiben lokal) | C | 3 | M |

## Sitzplan, Zufall, Gruppen

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| P1 | Sitzplan **einfach**: Raumvorlagen, Ziehen und Ablegen, mehrere Pläne mit Gültigkeitsdatum | K, B | 1 | M |
| P2 | Raumvorlagen schulweit teilen (Räume aus WebUntis) | C | 2 | S |
| P3 | Sitzplan-Generator mit Regeln: nicht nebeneinander, weit auseinander, vorne, nah beieinander, fester Platz, Mischung Geschlecht/Leistung | B | 2 | M |
| P4 | Klausur-Sitzplan (abwechselnd, Abstand, Nachteilsausgleich) | C | 3 | S |
| P5 | Zufall ohne Wiederholung bis alle dran waren, optional gewichtet, nur Anwesende, Protokoll (gebaut 20.11., E109) | K, B | 1 | S |
| P6 | Beamer-Ansicht für Zufall und Gruppen (gebaut 20.11. mit Rad und Timer, E109; eigene Minuten E138, Klausur-Uhr E139 im Entwurf 29.11.; seit 30.11. „Tafel-Ansicht“ mit Reiter Aufgabe, E164) | C | 2 | S |
| P7 | Gruppen: zufällig, leistungsgemischt, geschlechterausgewogen, Konflikt- und Wunschlisten (gebaut 20.11., E109) | K, B | 1 | M |
| P8 | Gruppen im Sitzplan abbilden (gebaut 20.11.: G1, G2 … in der Live-Stunde, E109) | B | 2 | S |
| P9 | **Projektgruppen / Gruppenarbeitsmodul** (im Prototyp seit 25.11., E118; Selbst-/Partnereinschätzung per Link umgesetzt als Entwurf, E295) über mehrere Blöcke bis ein Semester (z. B. Präsentationen), kriteriengeleitet benotet. Vorschlag 25.11.: gespeicherten Gruppensatz zum Projekt erweitern (Titel, Zeitraum, Raster z. B. „Präsentation“, vom Kürzen auf 12 Sätze ausgenommen), Bewertung daneben speichern: Gruppennote, Abweichung je Mitglied, optional Selbst-/Peer-Einschätzung über den Link aus FB7b; Note zählt wohl unter Tests/Sonstiges (zu klären) | B, K | 1 | M |
| P10 | Namen lernen mit Fotos (Karteikarten) am Schuljahresanfang | C | 3 | S |

## Stunde

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| T1 | **Zeitleiste** mit Phasen, Countdown, Beamer-Ansicht (schlanke, optionale Fassung im Entwurf 30.11., E164) | B | 1 | M |
| T2 | [E321 · Abschluss und Fortsetzung](qa/unterricht/README.md) mit Bestätigung und Phasenstand im Entwurf. **Stundenabschluss**: Fortschrittsmarke je Kurs, Hausaufgabe ja/nein | B | 1 | S |
| T3 | (umgesetzt als Entwurf, E299) Abläufe als Vorlage speichern | C | 2 | S |
| T7 | **Kursübersicht mit Kacheln** (Noten, Mitarbeit, Anwesenheit, Hausaufgaben, Notizen, Sitzplan, Entwicklung) | K | 1 | M |
| T4 | „Heute“-Startseite mit Stunden, Hinweisen, offenen Aufgaben | C | 1 | M |
| T5 | Stundencockpit: Sitzplan, Anwesenheit, Ablauf, Zufall, Gruppen auf einem Bildschirm | C | 2 | M |
| T6 | Exit-Ticket per QR-Code (Entwurf mit P15, E167) | C | 3 | M |

## Fehlzeiten

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| F1 | Laufender Import aus WebUntis mit Status E/UE und späteren Statusänderungen (Start: Export, Upload/Watch-Ordner, täglicher Abgleich) | K, B | 1 | M |
| F2 | Dashboard: Quote je Schüler, Verlauf, Fristen für ausstehende Entschuldigungen | B | 1 | M |
| F3 | Mustererkennung: Wochentage, Fächer/Stunden, vor/nach Ferien, vor Klausuren | B | 2 | M |
| F4 | Nachschreiber-Checkliste (Nachschreibedatei, Klausur angelegt und gedruckt, Mail) | B | 1 | S |
| F5 | Status E/UE zur Klausur automatisch aus WebUntis | K | 1 | S |
| F6 | Frühwarnliste: Note fällt + Fehlzeiten steigen → „braucht Aufmerksamkeit“. Entwurf (E163) | C | 2 | M |
| F7 | (umgesetzt als Entwurf, E302) Fehlzeiten-Zusammenfassung je Klasse als PDF für die Klassenleitung | C | 3 | S |
| F8 | ✅ umgesetzt 20.11. (E107). **Nachschreiben (Modul 1, geplant 20.11.):** Nachschreibeliste je Klasse für alle, die bei einer Klausur fehlen mit Status E **oder offen** (E104). Lehrkraft wählt Schüler per Antippen und legt Termin fest (Datum, Uhrzeit, Raum; ein Termin für mehrere Schüler, auch klassenübergreifend). Erinnerung sofort, nicht erst nach Ablauf der Entschuldigungsfrist | K | 1 | M |
| F9 | ✅ umgesetzt 20.11. (E107). **Mail erst nach festgelegtem Nachschreibetermin** (nie automatisch nach dem Fehlen): Entwurf mit Textbaustein, nur an die schulische Adresse, Versand erst nach Klick der Lehrkraft (E105) | K | 1 | S |
| F10 | ✅ umgesetzt 20.11. (E107). Checkliste je Nachschreibetermin (Klausur vorbereitet, gedruckt, Mail verschickt); Note eintragen schließt den Fall. Statusänderung in WebUntis danach (z. B. offen → UE bei schon eingetragener Note) nur als Hinweis, keine automatische Änderung. Oberfläche: Kachel „Nachschreiben“ auf Heute, Klausurzelle im Notenbuch zeigt E/offen/Termin, Fall in der Schülerübersicht bei den Fehlzeiten | C | 1 | S |
| F11 | ✅ umgesetzt 20.11. (E107). 30-%-Übersicht der ganzen Klasse als zweiter Teil von Modul 1 (eigene Planung) | C | 1 | M |
| F12 | ✅ umgesetzt 25.11. (E117). **Nachschreibe-Mail individuell anpassbar:** Vorlagen je Status (E / offen) und eigene, Platzhalter antippen, Vorschau, Hinweis je Termin, Entwurf je Schüler vor dem Senden änderbar | K | 1 | S |
| F13 | ✅ umgesetzt 28.11. (E129). **Fehlzeitenquote für Blockklassen und halbjährige Lernfelder:** Nenner aus den echten WebUntis-Terminen, nur vorbei gegangene Stunden, nur dieses Halbjahr, Spielraum bis 30 % | K | 1 | S |
| F14 | **Später eingetretene oder gewechselte Schüler:** Nenner ab dem ersten Tag in der Klasse statt ab Halbjahresbeginn. Entwurf (E163): Tag vom WebUntis-Abgleich, in der Schülerkarte änderbar | C | 2 | S |

## Kalender & Organisation

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| K1 | Persönlicher Stundenplan aus WebUntis (Export/ICS als Start), mit Vertretungen | K, B | 1 | M |
| K2 | ✅ im Prototyp 25.11. (E115). Kalender: Termine, Klausuren, Abgaben, Konferenzen, Aufsichten | B | 1 | M |
| K3 | ✅ als Datei-Import im Prototyp 25.11. (E115); Abo-Link aus IServ als Entwurf 26.11. (V17). Import anderer Pläne aus IServ (iCal) | B | 2 | S |
| K4 | ✅ als Datei im Prototyp 25.11. (E115); Abo-Link offen. ICS-Export (z. B. Google Kalender) | B | 2 | S |
| K5 | Notizen je Schüler: Kürzel, Datum, Suche | B | 2 | S |
| K6 | Eltern-/Beratungsgespräche mit Vereinbarung und Wiedervorlage | B | 2 | M |
| K7 | Notizen privat oder für Klassenleitung freigeben | C | 2 | S |
| K8 | Sprechstunden über die eigene Termin-App (`easyappointments-lnu`) | C | 3 | M |
| K9 | Schuljahreswechsel-Assistent (archivieren, neue Kurse, Vorlagen übernehmen) | C | 2 | M |
| K10 | Entwurf 26.11. (V17). Kalenderabgleich: WebUntis-Prüfungen und Ausfälle, IServ-Abo, Wiederholungen, eigene Festlegungen bleiben. 27.11. Entwurf: OSZ-Kalender per CalDAV, Ferien-Plugin (E120) ([MODUL_KALENDER_ABGLEICH.md](MODUL_KALENDER_ABGLEICH.md)). Später: CalDAV, falls IServ keinen Abo-Link hat; ICS-Abo-Link aus L.E.O. heraus (K4) | K | 2 | M |

## Auswertung & Konferenz

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| A1 | Statistiken überall sammeln, übersichtlich darstellen. **Entwurf 26.11.:** Reiter „Auswertung“ je Klasse und Klassenvergleich (V16, [MODUL_AUSWERTUNG.md](MODUL_AUSWERTUNG.md)) | B | 2 | M |
| A2 | Verlaufsdiagramme je Schüler, Kurs, Klasse (Noten, Mitarbeit, Fehlzeiten, Hausaufgaben). **Entwurf 27.11.:** Notenverlauf Klasse + Schüler in der Auswertung (V19) | B | 2 | M |
| A3 | Konferenzansicht: ganze Klasse, alle Fehlzeiten aller Fächer, Kurzübersicht je Schüler | B | 2 | M |
| A6 | EWH-Noten direkt abrufen statt CSV (Weg B: Abrufschlüssel und Lese-Endpunkt in EWH). Konstantin 28.11.: später gewünscht; Aufwand je ca. ein Tag in EWH und L.E.O., siehe MODUL_AUSWERTUNG 7.1 | C | 3 | M |
| A7 | Auswertung drucken bzw. als PDF. **Entwurf 27.11.** (V19) | C | 3 | S |
| A8 | (umgesetzt als Entwurf, E302) Halbjahresvergleich je Klasse nach dem Schuljahreswechsel (K9) | C | 3 | S |
| A4 | Endnoten **aktiv** an die Klassenleitung schicken (statt Zettel/Rundmail), nur wer will (E29) | C | 2 | M |
| A5 | Leistungsstand per Knopfdruck: Diktat → KI-Text, keine Klarnamen an KI | B | 3 | M |

## Bewertungsbögen

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| B1 | Klickbarer Bogen: Bereiche mit Gewicht, Kriterien, 3–5 Stufen, Ich-Form für Schüler | K | 2 | M |
| B2 | Ausfüllen per Einmal-Link/QR ohne Konto, Erinnerung an Säumige | K, C | 2 | M |
| B3 | Selbst- und Fremdeinschätzung nebeneinander, Abweichungen markiert, Notenvorschlag ins Notenbuch | K, C | 2 | M |
| B4 | Eigene Bögen erstellen, kopieren, teilen | K | 2 | S |
| B5 | Bögen als Word/PDF hochladen und in klickbare Bögen umwandeln (KI darf helfen, leerer Bogen enthält keine Schülerdaten) | K | 3 | M |
| B6 | Bibliothek mit Bögen aus MEDIAN (nach Absprache mit dem MEDIAN-Team) | K | 3 | M |
| B7 | Verlauf Selbstbild gegen Fremdbild je Kriterium über das Jahr | C | 3 | S |
| B8 | (umgesetzt als Entwurf, E302) Daten aus L.E.O. (Hausaufgaben, Verspätungen) beim Einschätzen automatisch anzeigen | C | 2 | S |
| B9 | Bogen als PDF an den Schüler | K | 3 | S |
| B11 | **MEDIAN in der App**: Schulressourcen-Kachel und Verlinkung bei der Planung; Matrizen und Arbeitstechniken als Grundlage für Bögen und Kriterien (Link mit Schlüssel in den Schuleinstellungen, nicht im Code). Details: IDEEN I1–I6 | K | 2 | M |
| B10 | Erster Bogen: Mitarbeit Englisch (Entwurf in BEWERTUNGSBOEGEN.md, Abschnitt 6) | K | 2 | S |

## Aus der Ideensammlung übernommen (E30)

Details in [IDEEN.md](IDEEN.md). Herkunft C, von Konstantin angenommen.

| # | Punkt | Prio | Aufwand |
|---|---|---|---|
| I1 | (umgesetzt als Entwurf, E300) Schulressourcen-Kachel (MEDIAN, Notenspiegel, Formulare), je Schule gepflegt | 2 | S |
| I2 | Methode an die Stunde hängen (MEDIAN-Karte verlinkt) | 2 | S |
| I3 | Methoden-Helfer: Gruppenpuzzle (Stamm-/Expertengruppen), Lerntempoduett, Placemat, Stationen-Laufzettel (Entwurf mit P15, E167) | 2 | M |
| I4 | Bewertungsmatrix passend zum Projekt als Bogen und Notenspalte | 3 | M |
| I5 | Exit Ticket digital per QR (Entwurf mit P15, E167) | 3 | M |
| I6 | Kann-Liste je Einheit mit Klassenstand | 3 | M |
| I7 | **Schülerkarte von überall** | 1 | M |
| I8 | Verlaufslinien im Notenbuch über alle Halbjahre | 1 | S |
| I9 | Trendpfeile neben der Gesamtnote | 2 | S |
| I10 | **Aufmerksamkeitsradar** (lange nicht bewertet/aufgerufen) | 2 | S |
| I11 | Halbjahresrückblick je Kurs | 3 | M |
| I12 | **Wischgesten** in Listen | 1 | S |
| I13 | **Notenschluss-Assistent** (Entwurf E143) | 2 | M |
| I14 | Klausurrückgabe mit Genehmigungshinweis (> 1/3 unter 5) | 2 | S |
| I15 | Gesprächsvorbereitung je Schüler | 3 | S |
| I16 | Vertretungsinfo: Lesezugang auf Zeit, keine Noten | 3 | M |
| I17 | Wochenblick-Kachel | 2 | S |
| I18 | Push-Erinnerungen | 2 | M |
| I19 | (umgesetzt als Entwurf, E298) Abgaben mit Frist und „fehlt noch“ | 2 | M |
| I20–I26 | QoL: Mehrfachauswahl per Wischen, zuletzt bearbeitet, Kopieren für Excel/Word, Offline-Anzeige, Haptik, Diktat für Notizen, Spaltenarten als Vorlage | 1–3 | je S |
| I27 | **Start in zehn Minuten** | 1 | M |
| I28 | Umzugshilfe iDoceo/UPZ/Excel | 2 | M |
| I29 | Spielwiese mit Demo-Kurs | 2 | S |
| I30 | Tipps im Kontext, Trick der Woche | 3 | S |
| I31 | Vorlagen von Kollegen per Link | 2 | S |
| I32 | Fortbildungs-Kit für die Einführung | 3 | S |
| I34 | Eigener Datenexport mit einem Tipp (→ G11) | G | — |

## Zweite Ideenrunde (08.11.2026, angenommen: E35)

Beschreibung in [IDEEN](IDEEN.md) Abschnitt 7. Herkunft C.

| # | Punkt | Prio | Aufwand |
|---|---|---|---|
| I36 | **Was-wäre-wenn-Rechner** (nötige Note für 5/10) | 1 | S |
| I37 | **Frühwarnliste** vor Notenschluss und Mahnfristen | 1 | S |
| I38 | Blockunterricht: Betriebsphasen kennen, Erinnerungen pausieren | 2 | M |
| I39 | **Notenstand zum Mitgeben** (Zettel/QR, nur auf Tipp der Lehrkraft) | 2 | S |
| I40 | Mitarbeit-Schnellrunde am Stundenende | 1 | S |
| I41 | (umgesetzt als Entwurf, E297) Stoffprotokoll je Stunde, kopierbar ins WebUntis-Klassenbuch | 2 | S |
| I42 | **Nachteilsausgleich**: dezentes Symbol, Details per Mouse-over/Antippen, eingetragen von Klassenleitung oder Kurslehrkraft (E36) | 1 | S |
| I43 | Schultermine als Fristen, zentral gepflegt | 2 | S |
| I44 | Abwesend bei der **Klassenarbeit** (nicht Test) → automatisch Nachschreiberliste | 1 | S |
| I45 | Kursstart-Assistent fürs neue Halbjahr (Entwurf E143) | 1 | M |

## Themen zum Planen (08.11.2026, Herkunft C, von Konstantin ins Backlog)

| # | Punkt | Prio | Aufwand |
|---|---|---|---|
| T-1 | **„Heute“-Bildschirm**: Stunden, Nachschreiber, Fristen, Erinnerungen, offene Vorbehalte | 2 | M |
| T-2 | **Ausbildungsbetriebe**: Ansprechpartner je Azubi, Fehlzeitenmeldung an den Betrieb per Vorlage | 2 | M |
| T-3 | **Kammerprüfungen**: Termine der Zwischen- und Abschlussprüfung je Klasse, Warnung bei Klassenarbeiten in Prüfungswochen | 3 | S |
| T-4 | **Klassenleitung**: Vorbereitung der Zeugniskonferenz, Fehlzeiten-Mahnstufen, NTA-Pflege | 2 | M |
| T-5 | **Notenbuch-Bedienung** wird gerade geplant: [NOTENBUCH_BEDIENUNG](NOTENBUCH_BEDIENUNG.md) | 1 | — |

## Kleine Helfer (Quality of Life)

Konstantin: „Das sind genau die QoL-Features, die mir in iDoceo fehlen, davon gibt es sicher noch zig mehr.“ Sammlung:

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| Q1 | Monatsnote aus Smileys vorschlagen (→ N14) | C | 1 | S |
| Q2 | Ein Baustein / eine Note für mehrere Schüler auf einmal (→ M8) | C | 1 | S |
| Q3 | **Rückgängig** für jede Eingabe, ohne Nachfrage-Dialoge | C | 1 | S |
| Q4 | Spalte füllen („alle 15“) und dann nur Ausnahmen ändern | C | 1 | S |
| Q5 | Hinweis „in dieser Spalte fehlen noch 3 Werte“ | C | 2 | S |
| Q6 | Warnung beim Eintragen: „Durch diese Note fällt X unter 5 Punkte“ | C | 2 | S |
| Q7 | Spaltenstruktur (z. B. ein Test) mit einem Tipp in Parallelkurse kopieren | C | 2 | S |
| Q8 | Schnellsuche über alles (Schüler, Kurs, Notiz), am PC mit Strg+K | C | 2 | S |
| Q9 | (umgesetzt als Entwurf, E303) Kurs der aktuellen Stunde öffnet sich beim Start von selbst | C | 2 | S |
| Q10 | Bausteine mit Platzhalter (`{Vorname}`) und zuletzt benutzte oben | C | 2 | S |
| Q11 | Spracheingabe von Noten („Ali zwölf, Berta neun“), lokal verarbeitet | C | 3 | M |
| Q12 | Namensspalte fixiert, Spaltengruppen ein- und ausklappbar | C | 1 | S |
| Q13 | Zeugnisliste (alle Endnoten eines Kurses) mit einem Tipp kopieren oder exportieren (Entwurf E143) | C | 2 | S |
| Q14 | (umgesetzt als Entwurf, E298) Abgaben-Zähler mit „fehlt noch“-Liste (Arbeitsproben, Hausaufgaben) | C | 2 | S |
| Q15 | Dunkelmodus, Schriftgröße je Gerät | C | 2 | S |
| Q16 | (umgesetzt als Entwurf, E270) Geburtstagshinweis: kleine Torte am Geburtstag, auf der Schülerkachel genügt, nicht in der Notenliste (Konstantin 22.12.2026); braucht das Geburtsdatum aus dem Stammdaten-Export | C, K | 3 | S |

## E-Mail

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| E1 | Versand per SMTP (IServ), Vorlagen mit Platzhaltern, Vorschau, Protokoll | K, B | 3 | M |
| E2 | Mail nach verpasster Klausur je nach Status E/UE | K | 3 | S |
| E3 | Schulweit: zentrales Absenderkonto mit Antwort an Lehrkraft oder eigenes Postfach | C | 3 | ? |

## Aus der UX-Planung (09.11.2026)

Details: [DESIGN_SYSTEM_PROTOTYP.md](DESIGN_SYSTEM_PROTOTYP.md), Entscheidungen E49–E59.

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| U1 | Kachel **„Läuft gerade“** mit dynamischem Zeitbalken (Beginn bis Ende, „jetzt“-Marke, Restminuten), ohne Phasen (E50) | K | 1 | M |
| U2 | **Mitarbeit überall einen Tipp entfernt**: Nebenknopf neben „Stunde öffnen“, Kachel, Sitzplatz, Schülerkarte, Handy-Kopfzeile (E51) | K | 1 | M |
| U3 | **Mitarbeitsskala mit fünf Farben** und Smileys mit Hintergrund, eigener SVG-Satz, Gesichtsform trägt die Stufe mit (E52) | K | 1 | M |
| U4 | **Textbaustein-Bibliothek**, vom Admin gepflegt, eigener Kommentar je Eintrag (E53). Startsatz: 14 Bausteine in [DESIGN_SYSTEM_PROTOTYP.md](DESIGN_SYSTEM_PROTOTYP.md), Abschnitt 9.2 | K | 1 | S |
| U5 | **Mitarbeitsverlauf** in der Schülerübersicht: Anteilsbalken je Monat, häufigste Bausteine, letzte Einträge | K | 1 | M |
| U6 | **Fehlzeiten-Analyse** in der Schülerübersicht: Kennzahlen, Wochentage, Monatsverlauf, Muster-Hinweis (z. B. Montage, vor Klassenarbeiten), Klassenarbeiten mit E/UE und Nachschreib-Stand | K | 1 | M |
| U7 | **Navigation wählbar je Nutzer**: Seitenleiste, Reiterleiste, untere Leiste, links oder rechts (E54) | K | 1 | S |
| U8 | **Stundenende-Hinweis** „n Schüler ohne Mitarbeitseintrag“, später abschaltbar (E55) | K | 2 | S |
| U9 | Einstellung **Größe** (normal, groß) für Full-HD- und 4K-Bildschirme | C | 2 | S |
| U10 | **Beamer-Ansicht** mit großen Schriften für Live-Stunde, Gruppen, Zufall, Countdown | C | 2 | M |
| U11 | **Freihandzeichnen** mit dem Apple Pencil (Skizze im Sitzplan, handschriftliche Randnotiz als Bild) | K | 3 | L |
| U12 | Touch auf den 4K-Tafeln nur für Timer o. ä. | K | 3 | S |
| U13 | **Dunkelmodus** der neuen Mitarbeitsfarben ableiten (Kontrast und Rot-Grün-Schwäche sind laut Konstantin erledigt, E60) | C | 2 | S |
| U14 | **Schullogo als Vektordatei** beim Sekretariat oder auf der Schul-Webseite erfragen | K | 2 | S |
| U15 | Eigene Marken im Zeitbalken (z. B. „Gruppenarbeit bis 09:15“), nur auf Wunsch, nie als feste Phasen | C | 3 | S |

## Aus der UPZ-Analyse (09.11.2026)

Details: [UPZ_ANALYSE.md](UPZ_ANALYSE.md), Testwerte: [testfaelle/upz_referenzwerte.json](testfaelle/upz_referenzwerte.json). Ziel: möglichst alle Kollegen mitnehmen (UPZ, Papier, iDoceo, eigenes Excel).

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| UPZ-1 | **Rechenprofile OSZ und FOS** genau nach UPZ (E64), IHK nur als unauffällige Zusatzoption. **30.11.2026 umgesetzt (E154):** FOS ganze Noten mit Runden in jeder Stufe, OSZ Prozentkette, Prozent/Punkte direkt in der Zelle | K | 1 | M |
| UPZ-2 | **Notenschlüssel als Daten** je Bildungsgang (E63) | K | 1 | S |
| UPZ-3 | **UPZ-Import** (Namen, Noten, Fehlzeiten aus der Excel-Datei), siehe I28. Entwurf 27.11. (V20): Namen und Noten ja, Fehlzeiten bewusst nicht (WebUntis) | K | 2 | M |
| UPZ-4 | **Teilpunkte je Aufgabe** mit Aufgabenanalyse, Notenspiegel und Schlüssel mit halben Punkten | K | 2 | M |
| UPZ-5 | **Fehlzeiten-Logik** wie UPZ plus „N“ im Zeugnis bei über 30 % (E62, Quelle WebUntis): „x“ = nicht angerechnet, Schwellen 15/20/30 %, Datum für Infobrief, Übertrag ins 2. Halbjahr automatisch | K | 1 | M |
| UPZ-6 | **Terminrechner**: G/U-Wochen, Berliner Ferien, Stunden je Termin | K | 2 | M |
| UPZ-7 | **Unterrichtsplan / Stoffverteilung** je Termin, ohne dass Verschieben Einträge zerstört | K | 3 | M |
| UPZ-8 | **Einreichen-PDFs** (KA und Klausur) mit Notenverteilung und Anteil 5/6 | K | 2 | M |
| UPZ-9 | **Druckansichten**: Zeugnislisten für Fachlehrer (Ersatz der UPZ-Zensurenliste, Konstantin 09.11.2026) und für Kollegen mit Papier-Notenbuch | K | 3 | S |
| UPZ-10 | **Allgemeiner Excel-Import-Assistent** für eigene Dateien. Entwurf 27.11. im Modul Import (V20) | K | 3 | L |
| UPZ-11 | **Halbjahresdurchschnitt** über alle Fächer | K | 3 | S |
| UPZ-12 | **Mitarbeit:** L.E.O. bildet aus Monatsnoten eine Gesamtmitarbeit und reicht sie ins Profil weiter (die UPZ kennt nur eine Gesamtangabe), Gewichtung frei | K | 1 | S |

## Aus dem Prototyp-Feedback (09.11.2026)

Quelle: [prototyp-feedback/2026-11-09.md](prototyp-feedback/2026-11-09.md), Entscheidungen E65–E71, offene Fragen in [FRAGEN_SCHULE.md](FRAGEN_SCHULE.md). **Die Prioritäten folgen dem Vorschlag im PDF (P0 → 1, P1 → 2, P2 → 2/3) und sind nicht von Konstantin bestätigt.** Gebaut wird erst nach der Modulplanung (Notenbuch: Fr 13.11.2026, 10:00). Das Notenbuch ist ausdrücklich Teil dieser Planung, keine Umbauliste für den Prototyp.

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| PF1 | **Notenbuch: Eingabe und Anzeige als Note (OSZ) oder Notenpunkte (FOS)**, Umrechnung aus Rohpunkten nur im Rechenkern, Baum-Aufbau nach Referenz (E65) | K | 1 | L |
| PF2 | **Notenbuch-Aufbau nach altem Baum-Notenbuch:** Gruppen Klausuren / AT (Mitarbeit ½, Tests ½), Ø-Spalten, Live-Gesamtnote mit Vorschlag, „Profil & Gewichte“ bleibt (E65) | K | 1 | M |
| PF3 | **Schülerkarte ohne Rechenweg und ohne Endnote-Kachel**, Notenübersicht mit fünf Werten (Klausur 1, 2 ganz; AT, Mitarbeit, Tests/Sonstiges dezimal) (E69) | K | 1 | S |
| PF4 | **Fünf Smileys = Noten 1 bis 5** (Smiley 1 = Note 1, kein „6 − Stufe“), Durchschnitte überall als Note, Prototyp-Zählung umdrehen (E72) | K | 1 | S |
| PF5 | **Mitarbeitsübersicht verdichten:** letzte 6–8 Stunden als Smileys, davor Monatsfeld (Durchschnitts-Smiley oder eingetragene Monatsnote), rechts Trendpfeil und Durchschnitt (E67) | K | 1 | M |
| PF6 | **Monatsnote vorschlagen ausbauen** (exakter Durchschnitt als Vorschlag, Lehrkraft entscheidet, E73): Monatsauswahl, „Alle übernehmen“, Haken je Zeile, Stift je Zeile, übernommene Note erscheint im Monatsfeld (E68) | K | 1 | M |
| PF7 | **Doppelklick aufs Smiley öffnet Textbausteine und Kommentar**, Einfachklick speichert ohne Verzögerung; am Touch langer Druck statt Doppeltipp (E66, E73) | K | 1 | S |
| PF8 | **Textbausteine mit Komma trennen**, pro Kategorie 1–2 Bausteine mehr (liefert Konstantin, E53) | K | 1 | S |
| PF9 | **Lernstoff-Kachel** in der Live-Stunde: Textfeld oder Diktat, dazu wählbar Hausaufgabe (E78), pro Stunde gespeichert, in der Kurshistorie wiederfindbar (E70) | K | 2 | M |
| PF10 | **Übergang in die nächste Stunde:** kurze Notiz am Kurs („Aufgabenblock A bis Nr. 4 verglichen“), nächste Stunde zeigt „Weiter bei: …“, nur für die Lehrkraft (E70, E78); Ort der Anzeige (Kachel oder Tagesplan) noch offen | K | 2 | M |
| PF11 | **Spaltenkopf anklickbar:** Menü mit Name, Datum, Gewichtung, Typ (E71) | K | 2 | S |
| PF12 | **„Neue Leistung“ als schnelles Interaktionsmenü** (Test, Präsentation, Abgabe, Klausur), auch für zukünftige Termine; verzahnt mit NB19 in [NOTENBUCH_BEDIENUNG.md](NOTENBUCH_BEDIENUNG.md) (E71) | K | 2 | M |
| PF13 | **Kalender** (Klausurtermine, zukünftige Leistungen), **viel später, nach dem Notenbuch (E76)**, Quelle offen: lokal, IServ oder anderer; Schnittstelle zu UPZ-6, F-Kalender, U1 (E71) | K | 2 | L |
| PF14 | **Raumplan-Editor** für den Sitzplan (Tische, Reihen, Gang, Tafel, Tür, Plätze; Details offen), E7 „Sitzplan muss einfach sein“ beachten, System muss intuitiv und einfach sein, noch zu entwerfen (E71, E76); Räume, Gänge, Fenster und Tür gebaut 30.11. (E146), Tafel/Plätze offen | K | 3 | M |
| PF15 | **PDF-Report je Schüler**, eine Seite, per Mail versendbar; **3–4 Designvorschläge erstellen (E74)**, Inhalt offen, Datenschutz beachten (nur eigene Noten, E29), verzahnt mit UPZ-8 und E-Mail-Modul (E69) | K | 2 | M |
| PF16 | **Historie in der Notenübersicht:** Halbjahr und Vorjahr wählbar, nur eigene Noten (E75), alte Halbjahre fest und nur nach ausdrücklicher Warnung änderbar (mit Bestätigung und Eintrag im Verlauf), Halbjahr-ID im Datenmodell, passt zu E21 (E71) | K | 2 | M |
| PF17 | **Ruhigerer Smiley-Artstyle:** **fünf Stilvarianten entwickeln, beste wählen (E73)**, weniger expressiv, Stufen und Farben bleiben (E52, E60), auch ohne Farbe unterscheidbar | K | 2 | S |
| PF18 | **Mobil-Test** auf iPad, iPhone und Schul-PC (Navigation, 44-px-Tippziele, Handy-Notenliste, Beamer); danach Entscheidung zur Navigation (E54) | K | 2 | S |
| PF19 | **Firefox und echte 4K-Tafel testen** (E56), bisher nicht getestet | C | 3 | S |
| PF20 | **Rechenpfad prüfen:** UPZ-Referenzwerte stammen aus LibreOffice, nicht aus Excel; Gegenprüfung mit Excel der Kollegen einplanen | C | 2 | S |
| PF21 | **Schülersuche** bleibt (von Konstantin gelobt), bei Modulplanung als gemeinsame Funktion mitdenken | K | G | S |
| PF23 | **Rechenweg hinter Info-Knopf** in der Schülerkarte, freiwerdenden Platz sinnvoll nutzen (E74) | K | 1 | S |
| PF24 | **Platzhalter Startseite** mit Kachel „Kalender folgt später“ (V9, zu bestätigen) | C | 2 | S |
| PF25 | **Beamer-Modus** nur mit Gruppenauslosung, zufälligem Namenziehen (gern als Rad) und Timer (E78); verzahnt mit U10 | K | 2 | M |
| PF22 | Plan und Entwurf 26.11. (V15, [MODULE.md](MODULE.md)). **Modul-Abgrenzung:** Lernstoff/Übergang (Stunde), Kalender, Raumplan (Sitzplan), Historie (Notenbuch) so schneiden, dass Nutzer Module abwählen können (Projektregel), z. B. Notenbuch ohne Kalender | C | 1 | S |

## Aus dem Prototyp 0.4 und dem Brainstorming (17.11.2026)

Quelle: Thread „Abgespeckten Prototyp für Unraid bauen“ und Feature-Brainstorming im Projektchat. Status: **im Prototyp** = im abgespeckten Prototyp (`app/`) eingebaut, zum Testen; endgültig erst nach der Modulplanung.

| # | Punkt | Herkunft | Prio | Aufwand | Status |
|---|---|---|---|---|---|
| PB1 | **Wo sind wir stehengeblieben:** Notiz am Kurs (Klasse + Fach), erscheint in der nächsten Stunde oben und auf der Startseite (konkretisiert PF10) | K | 1 | S | im Prototyp, Stand je Tag im Rückblick (E114); eigenes Modul mit Merkern, Nachtrag und Verlauf als Entwurf (V18) |
| PB2 | **Was-wäre-wenn:** welche Note in einer offenen Leistung nötig ist, um eine Gesamtnote zu erreichen (I36) | C, K bestätigt | 1 | S | im Prototyp (Rechenweg-Fenster) |
| PB3 | **Warnampel:** unter der Grenze, auf der Kippe, zu wenige Noten; Fehlzeitengrenze in der Schülerkarte (I37, Q6) | C, K bestätigt | 1 | S | im Prototyp |
| PB4 | **Nachschreiber-Liste** bei E an Klausuren (I44), mit Namen und Termin | C, K bestätigt | 1 | S | Zähler im Prototyp, Liste offen |
| PB5 | **Trendpfeil Mitarbeit** (letzter Monat gegen Vormonat) | C, K bestätigt | 2 | S | im Prototyp (Handy-Liste) |
| PB6 | **Hinweis „heute noch nicht bewertet“** mit Filter in der Live-Stunde (erweitert E55) | C, K bestätigt | 1 | S | im Prototyp |
| PB7 | **Schnellgruppen:** zufällig oder leistungsgemischt, nur Anwesende | K | 1 | S | im Prototyp |
| PB8 | **Fairer Zufall:** nur Anwesende, niemand doppelt, bis alle dran waren | C, K bestätigt | 1 | S | im Prototyp |
| PB9 | **Gesprächsvorbereitung:** eine Seite je Schüler mit Noten, Fehlzeiten, Mitarbeit, Notizen für Eltern- oder Schülergespräch (verzahnt mit PF15 PDF-Report) | C, K bestätigt | 2 | M | offen |
| PB10 | **Bausteine zu Formulierungen:** aus gesammelten Textbausteinen Sätze für Rückmeldung oder Gespräch vorschlagen, ohne Schülernamen an KI-Dienste | C, K bestätigt | 3 | M | umgesetzt als Entwurf, E304 |
| PB11 | **Wochenrückblick:** was diese Woche erfasst wurde, wer ohne Mitarbeitseintrag blieb, offene Nachschreiber | C, K bestätigt | 2 | S | Entwurf (E163) |
| PB12 | **Verschlüsselter Export** der lokalen Daten (Passwort), weil die Daten nur im Gerät liegen (E79) | C, K bestätigt | 1 | M | gebaut 20.11. (F3, E102): verschlüsselte Datei + 7 Tagesstände |
| PB13 | **Stundenplan als Wochenübersicht oder Liste**, gekoppelt mit WebUntis/IServ | K | 1 | M | Woche/Tag umschaltbar im Prototyp (19.11., Entwurf A+B), Quelle WebUntis |
| PB14 | **Kalender** mit WebUntis/IServ gekoppelt, um Stunden dort vorzubereiten (ergänzt PF13, E76) | K | 2 | L | im Prototyp (E115): Monat im Stundenplan, ICS-Datei hin und zurück |
| PB15 | **Stundenplanung:** jede kommende Stunde planbar (Stoff, Hausaufgabe, Material), erscheint in der Live-Stunde als Lernstoff | K | 1 | M | im Prototyp (E114); Material/Dateien als Vorschlag V14 |
| PB16 | **Semesterplanung:** wie viele Blöcke habe ich mit der Klasse im Halbjahr (ohne Ferien, Feiertage, Ausfälle), damit der Unterricht danach geplant werden kann | K | 1 | M | im Prototyp (E114): WebUntis-Termine und -Ferien, Unterrichtsreihen; mit echtem WebUntis ungetestet |
| PB17 | **Live-Stunde: Werkzeuge für die Stunde** sammeln (Zufall, Gruppen, Timer, Beamer-Modus PF25, Lernstoff, Übergang); was fehlt noch? | K | 1 | M | teilweise im Prototyp |
| PB18 | **Abgleich zwischen Geräten** (Handy, iPad, PC) trotz lokaler Daten: Datei, eigener Sync-Dienst auf dem Unraid oder Ende-zu-Ende-verschlüsselt (E79, V10) | C | 1 | L | gebaut 20.11. (F4, E103): eigener Dienst auf dem Unraid, Ende-zu-Ende-verschlüsselt; ungetestet auf Unraid/iPad |
| PB19 | **App-Pakete** für Windows/macOS (Tauri) und Android/iOS (Capacitor) aus derselben Browser-App (E79) | C | 2 | M | offen |

## Aus dem Testinstanz-Feedback (18.11.2026)

Quelle: [prototyp-feedback/2026-11-18.md](prototyp-feedback/2026-11-18.md), Entscheidungen E81–E90.

| # | Punkt | Herkunft | Prio | Aufwand | Status |
|---|---|---|---|---|---|
| FB1 | Lokale Anmeldung, Sperre, später IServ-SSO und Verschlüsselung der lokalen Daten mit dem Passwort (E81) | K | 1 | M | Passwort, Sperre, Verschlüsselung (F2) und verschlüsselt gemerkter WebUntis-Schlüssel gebaut; IServ-SSO offen |
| FB2 | Tagesübersicht als Stundenleiste (E82) | K | 1 | S | in 0.5 |
| FB3 | Suche Strg+K (E90) | K | 1 | S | in 0.5 |
| FB4 | Sitzplan-Editor mit Vorlagen und Drag and Drop (E86), Raumvorlagen später je Raum teilen | K | 1 | L | Grundfassung in 0.5; eigene Vorlagen („Als Vorlage merken“, für alle Klassen) seit 19.11. |
| FB5 | Live-Stunde: Liste/Sitzplan umschaltbar (E86) | K | 1 | S | in 0.5; Liste heißt „Alphabet“, im Sitzplan Schalter Anwesenheit/Mündlich (19.11.) |
| FB6 | Anwesenheit da/fehlt, Verspätung mit Uhrzeit (E84); E/UE später aus WebUntis | K | 1 | S | in 0.5; Zeitvorschläge jetzt/+5…+30 min (19.11.) |
| FB7 | **Mündliche Leistungen kriterienorientiert:** Rasterbogen (Kriterien, Mitarbeit ist eines), Selbsteinschätzungsbogen für Schüler zum Verteilen, Vergleich Selbst-/Fremdeinschätzung (E85, verzahnt mit BEWERTUNGSBOEGEN.md) | K | 1 | L | Raster springt ein (E110) im Prototyp, 25.11.2026; Selbsteinschätzung per Link gebaut (FB7b, E116) |
| FB7b | **Selbsteinschätzung per Link** (E111): Einmal-Link per Mail an die IServ-Adresse, Formular auf dem eigenen Server, Antworten verschlüsselt ohne Namen, Erinnerung an die Fehlenden, Selbst- und Fremdbild nebeneinander mit markierten Abweichungen | K | 1 | L | gebaut 25.11.2026 (E116), ungetestet auf Unraid und echten Schülerhandys |
| FB7c | **Raster vorbefüllen** aus Smileys und Bausteinen je Kriterium (Weg 3), Lehrkraft bestätigt oder tippt um | K, C | 2 | M | gemergt (E165, PR #87) |
| FB7d | **Raster aus Word/PDF hochladen** und als Entwurf übernehmen (BEWERTUNGSBOEGEN 4) | K | 2 | M | umgesetzt als Entwurf, E328 |
| FB8 | Klausuren : AT fest 50 : 50, nur mündlich : Tests frei (E83) | K | 1 | S | in 0.5 |
| FB9 | Einzelgewicht frei eingeben | K | 1 | S | in 0.5 |
| FB10 | Ø-Kachel mit Noten und Was-wäre-wenn (E89) | K | 1 | M | in 0.5 |
| FB11 | Was-wäre-wenn für alle Leistungsarten | K | 1 | S | in 0.5 |
| FB12 | „Klassen“ statt „Kurse“ (E87) | K | 1 | S | in 0.5 |
| FB13 | Schülerkarte: Kacheln klickbar, Reihenfolge Klausur 1, Klausur 2, AT, mündlich Ø, Tests Ø; Verlaufsgraph mündliche Noten | K | 1 | M | in 0.5 |
| FB14 | Verspätungsübersicht mit Wochentagsanalyse | K | 1 | S | je Schüler in 0.5; für die ganze Klasse im Reiter „Anwesenheit“ (19.11.) |
| FB15 | Mitarbeitsverlauf kräftiger, Trendpfeil, Monat aufklappbar (E88) | K | 1 | S | in 0.5; Trendpfeil farbig, auch in Live-Stunde (19.11.) |
| FB-N1 | **Rechenweg aufklappbar mit allen Zahlen:** Klausuren, AT (darunter mündlich und Tests), Gesamt; jede Stufe zeigt Formel, Gewichte und warum ein Eintrag nicht zählt (E, leer, Gewicht 0). In Gesamtnote-Fenster und AT-Kachel der Schülerkarte. Gewichte-Fenster zeigt den Anteil an der Gesamtnote und Vorlagen 60:40, 50:50, 40:60 | K (Feedback 18.11.) | 1 | S | im Prototyp, 19.11.2026 |
| FB-N2 | Was-wäre-wenn auch mit eingetragenen Noten („Klausur 1 eine 3 statt 5?“), Umschalter; Was-wäre-wenn auch an den Klausur-Kacheln der Schülerkarte | K (Feedback 18.11.) | 1 | S | im Prototyp, 19.11.2026 |

## Aus dem WebUntis-Abgleich (19.11.2026)

| # | Punkt | Herkunft | Prio | Aufwand | Status |
|---|---|---|---|---|---|
| WU1 | **Heute: ausgefallene Stunden** aus WebUntis nicht als „läuft gerade“ zeigen, sondern als Ausfall (im Stundenplan schon so); nächste Verbesserungsrunde | K | 1 | S | erledigt 19.11. (Heute und Live-Stunde) |
| WU2 | **Automatischer Abgleich** beim Öffnen, braucht verschlüsselt gespeicherten Schlüssel (FB1) | C | 1 | M | ✅ umgesetzt 20.11. (E108): beim Entsperren, beim Zurückkehren in den Tab und alle 30 Minuten, Schalter unter Mehr › WebUntis |
| WU3 | **Doppelsteckung:** beide Lehrkräfte dürfen Abwesenheiten eintragen, meist ist eine verantwortlich; Klassenliste kommt aus Einträgen aller Lehrkräfte der Stunde | K | 1 | S | im Prototyp (PR #15) |

## Aus dem Feedback vom 28.11.2026 (Kalender und Wochenplan)

| # | Punkt | Herkunft | Prio | Aufwand | Status |
|---|---|---|---|---|---|
| KW1 | Kalender als eigener Reiter in der linken Navigation | K | 1 | S | Entwurf (E125) |
| KW2 | Stundenplan springt nach Tagesende/Wochenende zum nächsten Unterrichtstag, Woche dazu | K | 1 | S | Entwurf (E125) |
| KW3 | Wochenplan: Tag und Datum größer, Klick öffnet Tagesansicht, Tagesbalken nach Uhrzeit | K | 1 | S | Entwurf (E125) |
| KW4 | Klasse an Terminen anzeigen, z. B. „Prüfung IT-Systeme (andere Lehrkraft) · KA25-i“ | K | 1 | S | Entwurf (E125) |
| KW5 | Schülerzahl in Klammern: „Schüler (24)“ | K | 2 | S | Entwurf (E125) |
| KW6 | Wochenraster auf dem Handy: automatisch zum heutigen Tag scrollen | C | 3 | S | Entwurf (E163) |
| KW7 | Ferien und Feiertage Berlin von L.E.O. selbst, IServ-Ferien entfallen; monatlicher Abruf (OpenHolidays API), eingebaut bis 2029/30 | K | 1 | S | Entwurf (E130) |

## Aus den Vorschlägen vom 29.11.2026 (Umsetzungsplan Winter 2026/27)

Vorschlagsliste und Plan als Claude Docs („L.E.O.: Vorschläge für Features und Komfort“, „L.E.O.: Umsetzungsplan Winter 2026/27“). Konstantins Kommentare eingearbeitet. Phase = Reihenfolge im Plan. Gestrichen: Leistung in Parallelklasse kopieren (andere Inhalte), iDoceo als Umstiegsweg.

| # | Punkt | Herkunft | Phase | Aufwand | Status |
|---|---|---|---|---|---|
| P1 | Review-Befunde R5–R9 schließen (gleichnamige SuS, Klasse nach WebUntis-Trennung, eigener Stundenplan-Eintrag, Eingabe beim Abgleich, Import-Rückgängig) | C | 1 | M | Entwurf (E136) |
| P2 | Speicherstand sichtbar: „Alles gesichert“ / „offline, 3 Eingaben warten“ (I23) | C, K | 1 | S | Entwurf (E137) |
| P3 | Zeugnisliste: Endnoten einer Klasse in Form der Schul-Excel kopieren (Q13, G20) | C, K | 2 | S | Entwurf mit Schul-Excel gebaut (E170, 1.12.), Test offen; IBA offen |
| P4 | Konferenzvorbereitung (nur FOS- und KA-Klassen, E134): Klassenübersicht + gründliche Seite je SuS über 30 % (Fehlzeiten nach Monat/Wochentag mit E/UE/offen, Verspätungen getrennt, Leistungsentwicklung, Notizen), druckbar (I11) | C, K | 2 | M | Entwurf (E144) |
| P5 | Notenschluss-Assistent: Termin, Checkliste je Klasse, führt zur Stelle (I13); vorher eigens konzipieren | C, K | 2 | M | Entwurf (E143) |
| P6 | Halbjahreswechsel: Assistent fürs 2. Halbjahr, alte Klassen archiviert (unauffällig, aber abrufbar) (I45) | C, K | 2 | M | Entwurf (E143), mit „Fremder Rechner“ |
| P7 | Aufmerksamkeitsradar in der Live-Stunde und auf Heute, wahlweise im Zufall bevorzugt (I10) | C, K | 3 | S | Entwurf (E155) |
| P8 | Hausaufgabenkontrolle: durch die Reihen tippen, Zähler, Hinweis nach 3× (M5, M6), eigenes Modul | B, K | 3 | S–M | Entwurf (E155) |
| P9 | „Alle füllen“ nur bei Leistungsart Verspätungstest (Q4 eingeschränkt) | C, K | 3 | S | Entwurf (E155) |
| P10 | Weitermachen: Erinnerung auf Heute an unterbrochene Eingaben (I21) | C, K | 3 | S | Entwurf (E155) |
| P11 | Hinweise „fehlen noch n Werte“ und „damit unter 5 Punkte“ (Q5, Q6) | C | ? | S | Entwurf (E163) |
| P12 | Modul Klausurauswertung (E134): Notenspiegel, Schnitt, Drittel beim Eintragen; bis ein Drittel durchgefallen → Einreichungsbogen + Vorschlag 3 Arbeiten (gut/mittel/schlecht), mehr → Genehmigungsformular (alle Arbeiten + Erwartungshorizont); Vordrucke automatisch ausgefüllt, aus EWH übernommen | C, K | 4 | M | Entwurf (E156) |
| P13 | Modul Gespräche und Ausdrucke: Vertretungsblatt, Gesprächsblatt je SuS, Notenstand zum Mitgeben (I15, I16, I39); gemeinsame Druckvorlage | C, K | 4 | M–L | Entwurf: Gesprächsblatt + Notenstand (E157), Vertretungsblatt per Link/Mail/PDF (E158) |
| P14 | Ausbildungsbetrieb als Kontakt am Schüler | C | 4 | ? | Frage an Schule |
| P15 | Modul Interaktiv: Methodenhelfer mit TaskCards-Material (I3), Exit-Tickets (I5), später Umfrage/Wortwolke/Quiz/Klassensprecherwahl per QR über Unraid, anonym | K, C | 5 | L | Entwurf (E167): Exit-Ticket per QR, Methodenhelfer. Stufe 1 Mitmachen (E174, Entwurf): Umfrage, Ja/Nein, Skala, Wortwolke, Freitext, Schätzen, Quizfrage mit Namen oder anonym. Stufe 2 Quiz-Wettkampf und Stufe 3 Leserennen **Entwurf E181** (Sammlung unter Interaktiv, Text-Schreibweise mit KI-Vorlage); offen dazu: Runde in der Planung in eine Stunde legen; Reihenfolge/Zuordnen/Schätzen/Freitext als Quizfolie, Level, Risiko-Frage, CSV-Endstand (umgesetzt als Entwurf, E219); Stufe 4 geheime Wahl (Klassensprecher, ohne Namen, Stimmzettel einmalig) **Entwurf E179 auf der Seite Klassenleitung**; Stufe 5 Ideen (Ranking, Zuordnen, Lückentext, Fragen aus der Planung vorbereiten) |
| P15a | Mitmachen, weitere Live-Tools (02.12.): Fragenbox mit Hochstimmen (anonym), Peer-Feedback zu Präsentationen nach Raster ohne Note, Reihenfolge/Zuordnen, Themen- und Referatsvergabe (wer zuerst kommt), Gruppenergebnisse als Galerie an der Tafel. Gebaut: Arten-Auswahl, Verständnis-Ampel, Meinungslinie (E177). Geheime Wahl nur für Klassenleitung | C, K | 5 | M | Entwurf: Auswahl, Ampel, Linie (E177), Fragenbox, Feedback, Reihenfolge, Zuordnen, Themen, Galerie (E178); Quiz-Wettkampf und Leserennen Entwurf E181 |
| P17 | Willkommensklassen (WiKo): keine Noten (Konstantin 07.12.2026), Notenbuch dort nicht nötig. IBA-Klassen: Notengebung sehr komplex, klärt Konstantin später | K | ? | ? | WiKo geklärt, IBA offen |
| P18 | Raster-Vorlagen aus MEDIAN (Präsentation, Präsentation mit Beobachterrolle, Prozess, Podcast, Pitch) als optionale, anpassbare Startvorlagen für Projekt- und Leistungsraster; eigenes Raster bleibt Standard | K | 4–5 | S–M | gemergt (E159, PR #81) |
| P19 | Kann-Liste je Reihe/Klausur: Lehrkraft legt „Ich kann …“-Punkte (Level I–III, fachlich/überfachlich) an, Schüler schätzen sich per Link ein (vollständig/teilweise/noch nicht), nicht benotet; Lehrkraft sieht Klassenstand je Punkt (I6) | K | 5 | M | gemergt (E161, PR #83) |
| P20 | Kognitive Landkarte in der Planung: Tätigkeitsbereiche (Argumentieren, Erkunden, Urteilen, Ordnen …) als Hilfe, Aufgaben einer Reihe abwechslungsreich zu planen | K | 5 | S | gemergt (E160, PR #82) |
| P21 | Methoden und Arbeitstechniken aus MEDIAN an Stunde/Reihe hängen (Planung), Exit-Tickets mit MEDIAN-Satzanfängen als Fragenvorrat | K | 5 | S–M | gemergt (E160, PR #82), Exit-Tickets mit P15 |
| P16 | (umgesetzt als Entwurf, E198) Einführung: geführte Tour, Umstieg von Excel, Papier, UPZ (I28–I30). In der Tour erklären: **Antippen daneben schließt** eine Kachel oder ein Fenster (E175); in der App selbst steht dazu kein Hinweis (E176) | K | 6 | M | Entwurf (E198) |
| P22 | Planung vertiefen: einfaches Planen auf eine Klausur hin, grafische Aufbereitung bzw. Planungsassistent (gesondert brainstormen); Übertrag ins nächste Halbjahr/Schuljahr anbieten, nicht prominent | K | 5 | M–L | Entwurf (E169) |
| P23 | Import des schulinternen Curriculums aus IServ inkl. Materialien (Beispiel: exportiertes Lernfeld von Konstantin) | K | 5 | M | Entwurf (E169) |
| P24 | Referendariatsmodus (Vorbereitungsdienst Berlin, berufliche Schule): nur gemeinsam mit Konstantin konzipieren, Ablauf vorher erfragen | K | ? | L | später |
| P25 | Freie Planung ohne ausgearbeitetes Curriculum (FOS-Prüfungsfächer, wechselnde Themen): Assistent mit freien Themen und eigenem Vorrat, Formate-Spur je Fach/Bildungsgang (eingeführt/geübt/geprüft je Klasse), gehaltene Stunden als Grundlage | K | 5 | M–L | Entwurf (E169) |
| P26 | Export der gelaufenen Planung als IServ-Lernfeld (gleiches Format wie IServ-Export) mit Vorschau, damit das schulinterne Curriculum aktuell bleibt; IServ-Annahme ungetestet | K | 5 | M | Entwurf (E169) |
| P27 | Klausur in der Planung: Termin aus der Planung anlegen (= Notenbuch-Spalte), Klausurstoff mit Level festlegen, als verknüpfte Kann-Liste ausgeben, per Ziehen/Antippen auf Stunden verteilen, Checkliste „Auf die Klausur hin planen“ mit Auto-Haken. Konzept docs/konzept/klausur-planung/KONZEPT.md | K | 5 | M–L | umgesetzt als Entwurf, E212 |
| P28 | Planung aufwerten und Leiste ordnen: Planung über alle Klassen (Woche), Stundenblatt, Zeitstrahl mit Ziehen, Nachrücken bei Ausfall, Soll/Ist, Übernehmen/Parallel halten, Sammlung mit Meine Reihen; Leiste: „Schüler“ raus, „Planung“ hinein, Interaktiv als Sammlung der Planung (PL1–PL8, N1–N4). Konzept docs/konzept/planung-aufwerten/KONZEPT.md | K/C | 5 | M–L | umgesetzt als Entwurf, E225 |
| P29 | (M1–M3 umgesetzt als Entwurf, E229; M4 umgesetzt als Entwurf, E230; Probelauf fürs Leserennen E255) Mitmach-Elemente vorbereiten, an Stunden hängen, mit einem Tipp aufrufen und ausprobieren: Reiter „Interaktiver Unterricht“ in der Planung (statt „Sammlung“, entschieden 10.12.), alle Arten vorab anlegbar (Fragenfolge), „+ Mitmachen“ im Stundenblatt mit Phase, „Für diese Stunde vorbereitet“ in Live-Stunde und Tafel, Probelauf auf dem Gerät; baut auf dem Quiz-Editor (AUFTRAG_QUIZ_EDITOR.md) auf. Konzept `docs/konzept/mitmachen-vorbereiten/` | K | 5 | M | Konzept, Ort entschieden; Bau nach Quiz-Baukasten |
| P30 | Interaktiven Unterricht zentraler führen: große Reiter oder Einstieg statt kleiner Knöpfe, Seite als Ablauf (Führungsband, Kommende Stunden, Sammlung vorn), Erst-Start mit Beispiel-Probelauf, Startknöpfe auf Heute. Konzept `docs/konzept/interaktiv-fuehrung/` | K | 5 | M | Im Prototyp umgesetzt (E236), Bedienabnahme offen |
| P31 | Klassenplanung: große Reiter, Halbjahr + Stunden + Klausuren auf einer Seite, Fähigkeiten statt Formate (frei, per Ziehen auf Blöcke), Hilfeseite | K (Konstantin 12.12.) | 5 | M | umgesetzt als Entwurf, E237 (`docs/konzept/klassenplanung/`) |
| P32 | „L.E.O. Interaktiv“ als Windows-Programm: Edition ohne Notenbuch, Schnellstart ohne Klasse, Briefkasten ohne Konto, Schul-Briefkasten im Schulnetz (Konzept [windows-interaktiv](konzept/windows-interaktiv/KONZEPT.md)) | K (Konstantin 18.12.) | 3 | L | Konzept, Prüfliste Schulnetz offen; B2 Briefkasten ohne Konto als Dienst gebaut (umgesetzt als Entwurf, E253), B3 Schnellstart ohne Klasse als Entwurf (E254); B1 Adresse und Schulcode in der App + Docker-Paket (umgesetzt als Entwurf, E259), Test auf dem Schulserver offen; [Stundendatei](konzept/stundentransfer/README.md) nach Bildfreigabe in PR #290 umgesetzt (E323), Schulversuch offen. [Freiwillige Begleitung](konzept/live-ablauf/README.md) nach Bildfreigabe umgesetzt (E324), Tafelprobe am Schulgerät offen. B4 Ausgabe „Leo Live“ ([Anleitung](LEO_LIVE.md), umgesetzt als Entwurf, E263) und Ergebnisse als PDF (umgesetzt als Entwurf, E264) |

## Aus der UI-Durchsicht vom 04.12.2026 (Herkunft C, nichts davon gebaut)

Alle Seiten auf PC (1400 px), iPad hochkant (820 px) und Handy (390 px) mit Beispieldaten durchgeklickt. Klare Fehler sind in einem Entwurfs-PR behoben (Handy-Seitenkopf schob Knöpfe aus dem Bild, „Zurück zu L.E.O.“ in Weitermachen, Browser-Titel blieb auf der vorigen Seite stehen, „Vorbei vorbei“ in der Live-Stunde).

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| D1 | (umgesetzt als Entwurf, E194) Handy-Seitenkopf: Zurück-Link auf „‹“ kürzen, wenn Titel und Hauptknopf sonst nicht passen (Notenschluss zeigt nur „2F…“) | C | 3 | S |
| D2 | (umgesetzt als Entwurf, E194) Kleine Textlinks als Tippziele: „‹ Zurück“, „Schülerkarte ›“, „Archiv“, „Sitzplan bearbeiten“, „Ferien jetzt neu holen“ sind 15–17 px hoch; unsichtbare 44-px-Tippfläche drumherum | C | 3 | S |
| D3 | (umgesetzt als Entwurf, E194) Auswertung › Verlauf der Noten: Achsenbeschriftung am Handy kaum lesbar (wenige Pixel), größer und weniger Striche | C | 3 | S |
| D4 | (umgesetzt als Entwurf, E194) Werkzeugleiste der Live-Stunde am Handy: letzte Kachel („Mitmachen“) abgeschnitten ohne Wisch-Hinweis; Verlauf am Rand wie im Seitenkopf | C | 3 | S |
| D5 | (umgesetzt als Entwurf, E194) Vergangene Stunde: Untertitel sagt weiter „Live-Stunde“ und Knopf „Stunde beenden“; besser „Nachtragen“ bzw. „Stand speichern“ | C | 3 | S |
| D6 | (umgesetzt als Entwurf, E194) Interaktiv › „So geht es“: rund 150 Wörter am Stück, auf zwei Sätze kürzen, Rest aufklappbar (passt zur Einführungstour P16) | C | 2 | S |
| D7 | (umgesetzt als Entwurf, E190) Morgen-Karte auf Heute ab dem Nachmittag: Stunden von morgen mit geplantem Stoff, Material, „Nicht vergessen“, Klausuren und Nachschreibern | C | 4 | S–M |
| D8 | (umgesetzt als Entwurf, E190) Schnellnotiz überall (Knopf oder Strg+K „Notiz …“), landet in einem Eingang und wird später Schüler, Klasse oder Stunde zugeordnet | C | 3 | S–M |
| D9 | (umgesetzt als Entwurf, E195) Korrektur-Uhr: nach einer Klausur zeigt Heute „korrigiert 9 von 14 · Rückgabe in 6 Tagen“ (Frist einstellbar) | C | 3 | S |
| D10 | (umgesetzt als Entwurf, E196) Namen lernen ohne Fotos (Ergänzung zu P10): Sitzplan-Quiz, ein Platz leuchtet, Name aus drei Vorschlägen antippen | C | 2 | S |
| D11 | (umgesetzt als Entwurf, E197) Klassenbuch-Erinnerung: am Stundenende Hinweis, wenn in WebUntis für die Stunde noch keine Anwesenheit steht (nur lesen; ob der App-Schlüssel das liefert, ist ungeprüft) | C | 3 | S |
| D12 | (umgesetzt als Entwurf, E201) LUSD-Export als zweiter Weg für Stammdaten (Geburtsdatum, Geschlecht, später Ausbildungsbetrieb T-2/P14) im vorhandenen Stammdaten-Import; WebUntis bleibt die tägliche Quelle für Klassen und Fehlzeiten | K, C | 3 | S |
| D13 | (umgesetzt als Entwurf, E189; Heute seit E192 in drei Zonen) Heute: laufende Stunde direkt unter der Zeitleiste, ein Einstieg „Live-Stunde öffnen“ (bisher führen „Stunde öffnen“ und „Mündlich und Anwesenheit“ auf dieselbe Seite), „Stand fehlt“ an der vergangenen Stunde statt eigener Karte, „Erste Schritte“ als eine Zeile unten. Bild: Projektordner leo/ui-intuitiv/1-heute-handy.png | K, C | 4 | S |
| D14 | (umgesetzt als Entwurf, E189) Live-Stunde: ein Schalter „Antippen für: Anwesenheit · Mündlich · Hausaufgaben“, Sitzplan/A–Z als kleiner Ansichtsschalter, „Stunde beenden“ als Hauptknopf, leere Tischreihen gestaucht. Bild: 2-live-stunde-pc.png | K, C | 4 | S–M |
| D15 | (umgesetzt als Entwurf, E189) Schülerkarte: oben Gesamtnote, Fehlzeitquote und Trend, darunter Smiley/Notiz/Mail; Kontakt und Nachteilsausgleich eingeklappt; leere Klausur „–“ statt „·“. Bild: 3-schuelerkarte-handy.png | K, C | 4 | S |
| D16 | (umgesetzt als Entwurf, E189) Klassen-Reiter auf allen Geräten gleich: Stunde (Punkt, wenn sie läuft), Noten, Sitzplan, Planung, dahinter „Mehr“ mit Mündlich, Gruppenarbeit, Anwesenheit, Auswertung. Bild: 4-klassenreiter-handy.png | K, C | 3 | S |
| D17 | (umgesetzt als Entwurf, E189) Grundregel „aus einem Guss“: je Seite genau ein Hauptknopf an fester Stelle, dieselben Begriffe überall (Live-Stunde, Notenbuch, Schülerkarte), was im Moment zählt, ist einen Tipp entfernt | K, C | 4 | S |

## Aus der Zweitprüfung des Review-Pakets (04.12.2026, Stand 07.12.2026)

Grundlage: Claude Doc „L.E.O.: Zweitprüfung des Review-Pakets“. Konstantin folgt den Empfehlungen (07.12.). Herkunft B = Review einer anderen KI, C = Zweitprüfung, K = Konstantin.

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| T05 | (umgesetzt als Entwurf, E191) Abgleich-Dienst: Zwischenspeicher erst nach erfolgreichem Schreiben aktualisieren | B, C | 1 | S |
| T09 | (umgesetzt als Entwurf, E191) Passwortwechsel meldet andere Geräte ab, Geräteliste mit „Entfernen“ | B, C, K | 1 | S |
| T09b | (umgesetzt als Entwurf, E193) Gerätetoken ohne Ablauf: Geräte, die z. B. 180 Tage nicht abgeglichen haben, automatisch abmelden (Frist einstellbar) | B | 2 | S |
| T02 | (umgesetzt als Entwurf, E191) Startprüfung Einladungscode (Platzhalter oder < 12 Zeichen = kein Konto anlegen) | B | 1 | S |
| T12 | (umgesetzt als Entwurf, E191) Letzter Tagesstand in der Speicherstand-Anzeige, Fehler sichtbar | B | 2 | S |
| T13 | (umgesetzt als Entwurf, E191) Healthcheck auch auf `/abgleich/status` | B | 2 | S |
| T14 | (umgesetzt als Entwurf, E191) PR-Workflow mit `npm test` und `npm run check` | B | 1 | S |
| T15 | (umgesetzt als Entwurf, E191) README und CLAUDE.md aktuell | B | 1 | S |
| T03/T04 | (Tests ergänzt, E191) Uhrabweichung bei derselben Zelle bleibt Rest-Risiko; Herkunft doppelter Kennungen wird protokolliert. Auswerten, sobald „leo-doppelt“ Einträge hat | B, C | 2 | S |
| T07 | (umgesetzt als Entwurf, E193) Content-Security-Policy prüfen bzw. setzen (eigentlicher Schutz des Schlüssels im sessionStorage gegen XSS) | B, C | 2 | S |
| T08 | (umgesetzt als Entwurf, E193) Hinweis „Runde nach Server-Neustart beendet“ bei Mitmachen-Räumen | B | 3 | S |
| T10 | (umgesetzt als Entwurf, E193) X-Forwarded-For nur von der NPM-Adresse annehmen | B | 3 | S |
| T11 | (umgesetzt als Entwurf, E193) Service Worker löscht nur Caches mit L.E.O.-Präfix | B | 3 | S |
| T16 | Große Dateien (Live-Stunde, Speicher, Notenbuch, Server) nur bei konkreter Arbeit aufteilen | B | – | – |
| VK1 | **Vorlagenkatalog (Idee 20/29 der Zweitprüfung, Konstantin 07.12.):** Konstantin veröffentlicht seine Vorlagen (Raster, Kann-Listen, Quiz, Reihen) als Katalog auf seinem **eigenen Server** (nicht GitHub, das Repo wird privat). L.E.O. zeigt „Neue Vorlagen verfügbar“ zum Übernehmen an. Keine Schülerdaten, keine Konten. Nicht bauen ohne Ansage | K, C | 3 | M |
| G19b | **Doppelsteckung (Rückfrage zu G19/E31, 07.12.):** Viele Klassen sind doppelt gesteckt, meist sammelt aber eine Lehrkraft die Noten. Ob und wie zwei Lehrkräfte die Noten einer Klasse gemeinsam verwalten (ohne Chaos), ist noch in Klärung. Nicht bauen | K | ? | L |

## Aus der Durchsicht vor der Einführung (08.12.2026, Herkunft C, nichts davon gebaut)

Liste mit Begründung: Claude Doc https://claude.ai/artifact/2SVsvjH3zmDWx5o2jn3Zrq

| Nr. | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| EF1 | (umgesetzt als Entwurf, E199) Neue Version bei offener App: Hinweis „neu laden“ (nie in Live-Stunde/Tafel), Ladefehler alter Programmteile abfangen und einmal neu laden | C | muss | S |
| EF2 | (umgesetzt als Entwurf, E199) Eigene deutsche Fehlerseite + Fehlerfang („Daten sind gespeichert“, Neu laden, Zu Heute, Sicherung), Fehlerprotokoll im Gerät ohne Namen | C | muss | S |
| EF3 | (umgesetzt als Entwurf, E199) Beim Verlassen/Hintergrund immer Unterschied prüfen und schreiben, auch wenn eine Seite speichern() vergessen hat | C | muss | S |
| EF4 | (umgesetzt als Entwurf, E199) Start „Ich habe eine L.E.O.-Datei“ mit unverschlüsselter Datei: Wiederholfeld ausgeblendet, Prüfung verlangt es → Sackgasse (Anmeldung.svelte) | C | muss | S |
| EF5 | (umgesetzt als Entwurf, E201) Abgleich-Dienst: nächtliche Kopie der Konten (14 Tage) + Anleitung Zurückholen, einmal durchgespielt | C | muss | S–M |
| EF6 | (Rundgang umgesetzt als Entwurf, E201; Zwei-Browser-Abgleich umgesetzt als Entwurf, E205) Rundgang-Test aller Seiten (Fantasie-Daten, Handy/iPad/PC, Programmfehler, Überlauf, axe) im Workflow „Prüfen“ + Abgleich-Test mit zwei Browsern | C | muss | M |
| EF7 | (umgesetzt als Entwurf, E202) Handy-Überlauf: Anwesenheit 402 px, Gruppenarbeit 411 px, Auswertung Klasse 396 px (bei 390) | C | sollte | S |
| EF8 | (umgesetzt als Entwurf, E202) Kontraste: aktiver Leisten-Eintrag 4,2:1, Mündlich-Marke „wenig“ 2,8:1, gehäuft Mehr/Mündlich/Interaktiv/Stundenplan; Live-Stunde Knopf im Knopf, Ablaufbalken ohne Namen | C | sollte | S |
| EF9 | (umgesetzt als Entwurf, E202) Gemeinsamer Helfer „heute“ statt toISOString (UTC) an ca. 12 Stellen, sonst gilt 0–1 Uhr noch gestern | C | sollte | S |
| EF10 | (umgesetzt als Entwurf, E202) Abgleich: Serverzeit mitschicken, Warnung bei Gerätezeit-Abweichung > 2 Min. | C | sollte | S |
| EF11 | Große Dateien aufteilen: **erster Schritt gebaut (E218, 10.12.)**: untisimport in lib/untisimport/ (Bausteine, Abruf, Gegencheck, Zusammenführen), speicher in lib/speicher/ (db, migration, dateien) + lib/hinweis.svelte.ts, Live-Stunde › StundeStand.svelte, Notenbuch › KlasseGewichte.svelte. Weiter, wenn ohnehin angefasst | C | kann | M |
| EF12 | (umgesetzt als Entwurf, E210) Leistung mit Ganzjahresdaten (ca. 10× Fantasie) auf älterem iPad messen | C | kann | S |
| EF13 | (umgesetzt als Entwurf, E211) Lösch- und Aufbewahrungskonzept (G13) vor schulweiter Einführung klären | C | kann | – |

## Noteneingabe per Tippfeld am Tablet/Handy (08.12.2026, Herkunft K, Vorschläge, nicht gebaut)
Wunsch Konstantin: Beim Antippen einer Notenzelle nicht nur Tastatur, sondern ein Klickfeld. Drei Vorschläge als Bilder in den Projektdateien `leo/noteneingabe-tippfeld/` (iPad FOS/OSZ, Handy):
- **NE1 Ziffernblock unten (umgesetzt als Entwurf, E204; ohne Gruppierung, Punkte 0–15 als Tasten, Art „Erreicht“ mit Höchstpunktzahl):** großer Zahlenblock wie am Taschenrechner, Umschalter Note / % / Punkte (OSZ) bzw. Notenpunkte / Punkte (FOS), Anzeige „34/40 = 85 % → Note 1“, E/UE/offen/leeren, großer Knopf „Weiter ↓“. Deckt jede Eingabe ab, braucht aber 2–3 Tipper je Note.
- **NE2 Notenraster an der Zelle:** Fenster neben der Zelle, Zeilen = Noten 1–6. FOS: Notenpunkte je Note (15 14 13 | 12 11 10 …), ein Tipper. OSZ: Note (zählt als Mitte der Stufe) oder feinere Prozente der Stufe; krumme Werte/Punkte über ⌨. Springt nach dem Tipper zum Nächsten.
- **NE3 Eintragen am Stück:** Seitenleiste für eine Leistung, Schüler für Schüler mit großen Kacheln, Fortschritt „11 von 28“, OSZ mit Punkte-Schieber (± und Regler, Höchstpunktzahl einmal je Klausur), zurück/überspringen, wischen.
Mitgefunden und behoben (E203): Seit der UI-Runde vom 01.12. versteckte die Regel `@media (pointer: coarse) { .taste { display: none } }` in app.css auf Touch-Geräten die vorhandene Notenleiste (und die Endnoten-Tasten im Halbjahr sowie ± in der Auswertung). Da die Notenzelle am Tablet keine Tastatur öffnet (inputmode none), ging dort gar keine Eingabe.

## Aus der Durchsicht vom 22.12.2026 (nicht gebaut)

| # | Punkt | Herkunft | Prio | Aufwand |
|---|---|---|---|---|
| Y1 | (umgesetzt als Entwurf, E296) **Wiederherstellungscode:** beim Einrichten zum Ausdrucken, öffnet die Daten bei vergessenem Passwort. Konstantin: „klingt gut“ | C, K | 1 | M |
| Y2 | **Alte Jahrgänge erst beim Öffnen laden:** Notenlisten bleiben über Jahre nutzbar, ohne den Start zu bremsen. [Unveränderten Wiederstart beschleunigt und gemessen](ALTE_JAHRGAENGE.md#wiederstart-am-01012027). Das getrennte Laden und der Schutz vor versehentlichem Löschen bleiben offen. | K | 2 | L |

## WebUntis-Last vor schulweiter Nutzung (22.12.2026, Herkunft K, offen)

Bei schulweiter Nutzung laufen die WebUntis-Anfragen aller Lehrkräfte über eine IP. Am 22.12. wies WebUntis schon Konstantins IP ab (Ursache unbelegt, E258).

- [ ] Vor der Einführung mit Untis bzw. dem WebUntis-Admin klären, welche Abfragemenge und welche Schnittstelle erlaubt sind.
- [ ] Prüfen, ob sich schulweit gleiche Daten (Schülerliste, Klassen, Fächer, Räume, Ferien) einmal gemeinsam holen lassen, mit Datenschutz und getrennten Rechten je Lehrkraft.

## Englisch: Sprechen, Hören, Handeln und Warm-ups (24.12.2026, Herkunft C, von Konstantin ins Backlog)

Für FOS (B1–B2) und Berufsschule (B2–C1, Erwachsene; Interesse an Politik, Popkultur, Filmen, Serien, Musik, IT-Azubis an Technik und Computerspielen). Konstantin, 24.12.: alle Ideen umsetzen bzw. ins Backlog, dazu Warm-ups von etwa 3 bis 10 Minuten.

**Gilt für jede Aufgabe hier:**
- Der Editor für Lehrkräfte ist übersichtlich und ohne Anleitung verständlich (Konstantins Vorgabe). Vorschlag: fertiges Beispiel zum Überschreiben, wenige Felder, Vorschau von Handy und Tafel, Probelauf.
- Aktuelle Inhalte (Schlagzeile, Bild, Zitat, Songzeile) trägt die Lehrkraft ein. L.E.O. liefert keine fremden Texte, Bilder oder Songzeilen mit.
- Spiele sind seit 25.12. auch für die FOS erlaubt (Konstantin hat die befristete Regel gestrichen).

### Aktivitäten

| # | Idee | Für | Stand |
|---|---|---|---|
| P33 | **Info-Gap A/B:** zwei Handys mit verschiedenen Infos (Termine, Bestellung, Buchung), Lösung nur durch Reden | beide | umgesetzt als Entwurf, E281 |
| P34 | **Rollenspiel mit geheimen Rollen:** Rolle und verdecktes Ziel je Handy (Reklamation, Verhandlung, Bewerbung), dritte Person mit Beobachtungsliste | Berufsschule, FOS ruhig am Platz | umgesetzt als Entwurf, E281 |
| P35 | **Entscheidungsgeschichte:** Kundengespräch oder Kulturkonflikt (DE und UK/US) an der Tafel, Klasse stimmt über die nächste Antwort ab und sieht die Folgen | Berufsschule, FOS | umgesetzt als Entwurf, E282 |
| P36 | **Schreibtrainer FOS:** Argumente nach Point, Explanation, Example bauen; Outline mit Einleitungssatz und Wortzähler | FOS | umgesetzt als Entwurf, E283 |
| P37 | **Register-Vergleich:** dieselbe Mail an Vorgesetzte, Kollegen und Kundschaft, Klasse bewertet den Ton | Berufsschule | umgesetzt als Entwurf, E284 |
| P38 | **Mediation:** deutsche Infos für einen bestimmten Empfänger auf Englisch weitergeben (nicht in der FOS-Prüfung) | Berufsschule | umgesetzt als Entwurf, E285 |
| P39 | **Telefonnotiz:** Mailbox-Nachricht hören und notieren. Zu klären: Sprachausgabe des Geräts oder eigene Aufnahme | Berufsschule | umgesetzt als Entwurf, E286; eigene Aufnahme E287 |
| P40 | **Ballon-Debatte:** jede Rolle verteidigt ihren Platz im Ballon, Abstimmung | beide | umgesetzt als Entwurf, E291 |
| P41 | **Diktogloss:** Text zweimal hören, zu zweit rekonstruieren, mit dem Original vergleichen | beide | umgesetzt als Entwurf, E293 |
| P42 | **60-Sekunden-Sprechen:** Thema ziehen, Timer, Partnerperson hakt Redemittel ab | beide | umgesetzt als Entwurf, E290 |
| P43 | **Verbotene Wörter:** Begriff erklären, ohne die gesperrten Wörter zu nennen (eigener Name, keine Marke) | beide | umgesetzt als Entwurf, E290 |
| P44 | **Satz-Auktion:** Teams bieten auf Sätze, die sie für richtig halten | beide | umgesetzt als Entwurf, E291 |
| P45 | **Warm-up-Sammlung:** die Warm-ups unten als fertige Vorlagen mit Filter nach Zielgruppe (FOS, Berufsschule, IT) und Dauer | beide | umgesetzt als Entwurf, E289 |

### Warm-ups (3 bis 10 Minuten)

Als Ergänzung der Stundeneinstiege (E250), mit Filter nach Zielgruppe und Dauer (P45). „Vorlage“ heißt: geht mit vorhandenen Arten, es fehlen nur Text und Beispiel.

| # | Warm-up | Min. | Für | Aufwand |
|---|---|---|---|---|
| W1 | **Hot Take:** Schlagzeile oder These, Meinungslinie, dann ein Satz Begründung, nach kurzem Austausch erneut | 5–8 | beide | Vorlage (umgesetzt als Entwurf, E280) |
| W2 | **Echt oder erfunden:** drei Schlagzeilen, eine ist erfunden; abstimmen und begründen | 5 | Berufsschule | Vorlage (umgesetzt als Entwurf, E280) |
| W3 | **Emoji-Plot:** Film, Serie, Song oder Spiel aus Emojis erraten und in zwei Sätzen beschreiben | 3–5 | Berufsschule | Vorlage (umgesetzt als Entwurf, E280) |
| W4 | **Was passiert als Nächstes:** eigenes Standbild oder Plakat, Vermutung als Wortwolke oder Satz | 3–5 | beide | Vorlage (umgesetzt als Entwurf, E289) |
| W5 | **Would you rather:** zwei Möglichkeiten, wählen und begründen | 3–5 | beide | Vorlage (umgesetzt als Entwurf, E289) |
| W6 | **Wort der Woche:** neuer Ausdruck (doomscrolling, side quest), Bedeutung raten, eigener Satz | 5 | beide | Vorlage (umgesetzt als Entwurf, E289) |
| W7 | **Bug Hunt:** typische Fehler und falsche Freunde im Satz finden | 5 | beide | Vorlage (umgesetzt als Entwurf, E289) |
| W8 | **Sieben-Wörter-Schlagzeile:** ein Ereignis der Woche oder die letzte Stunde in höchstens sieben Wörtern | 3–5 | beide | Vorlage (umgesetzt als Entwurf, E289) |
| W9 | **Bild in 60 Sekunden:** Cartoon beschreiben, dann eine Deutung in einem Satz (übt die Bildanalyse) | 5 | FOS | Vorlage (umgesetzt als Entwurf, E280) |
| W10 | **Explain it simply:** Fachbegriff (cache, API, lag) ohne Fachwörter erklären, gemeinsam die klarste Erklärung wählen | 5–8 | IT | Vorlage (umgesetzt als Entwurf, E280) |
| W11 | **Patch Notes:** eine Alltagsnervigkeit als Update-Hinweise eines Spiels oder einer App formulieren | 8 | IT | Vorlage (umgesetzt als Entwurf, E280) |
| W12 | **Songzeile mit Lücke:** selbst eingetragene Zeile ergänzen und über die Aussage sprechen | 5 | beide | Vorlage (umgesetzt als Entwurf, E289) |
| W13 | **Rangfolge verteidigen:** fünf Apps, Serien oder Erfindungen ordnen, Klassenmittel zeigen, Abweichungen begründen | 5–8 | beide | umgesetzt als Entwurf, E291 |
| W14 | **Vier Gruppen:** 16 Begriffe in vier versteckte Gruppen sortieren | 5–8 | Berufsschule, IT | umgesetzt als Entwurf, E292 |
| W15 | **Kettengeschichte:** jedes Handy sieht nur den letzten Satz und schreibt weiter | 8 | beide | umgesetzt als Entwurf, E292 an der Tafel, E294 an den Handys |
| W16 | **Pitch-Würfel:** Produkt und Zielgruppe werden gezogen, 30 Sekunden Werbung | 5–10 | Berufsschule | umgesetzt als Entwurf, E290 |
| W17 | **Small-Talk-Los:** zugeloste Situation (Aufzug, Messe, Videocall vor dem Meeting), zu zweit zwei Minuten durchhalten | 5 | Berufsschule | umgesetzt als Entwurf, E290 |
| W18 | **Beschreiben und zeichnen:** Person A beschreibt Gerät, Raum oder Oberfläche, Person B zeichnet | 8 | beide | umgesetzt als Entwurf, E292 |
| W19 | **Who am I?:** den eigenen Namen nicht kennen und mit Ja-Nein-Fragen erraten, an der Tafel oder mit Handys | 5–10 | beide | umgesetzt als Entwurf, E312 |
| W20 | **Two Truths and a Lie:** drei Aussagen über sich, die anderen finden die erfundene | 5–10 | beide | umgesetzt als Entwurf, E313 |
| W21 | **Find the Impostor:** alle haben dasselbe Wort, eine Person ein anderes; reihum beschreiben und abstimmen | 8 | beide | umgesetzt als Entwurf, E313 |
| W22 | **Alibi:** zwei Verdächtige stimmen sich ab, die Klasse befragt sie einzeln und sucht Widersprüche | 10 | beide | umgesetzt als Entwurf, E313 |
| W23 | **Say it without mit eigenen Karten:** die Klasse schreibt Karten zu einem Themenbereich nach Regeln, dann wird an Tafel oder Handys gespielt | 10–15 | beide | umgesetzt als Entwurf, E314 |

## Mathe-Aktivitäten (25.12.2026, Herkunft C, von Konstantin angefragt: „auch für Mathe“)

Themen nach dem Berliner Rahmenlehrplan FOS Mathematik (Pflicht: Rechentechniken, ganzrationale Funktionen, Differential- und Integralrechnung, Stochastik). Für die Berufsschule ist der Bedarf noch offen.

| # | Idee | Stand |
|---|---|---|
| MA1 | Formeln zwischen Dollarzeichen an Tafel, Handy und Ausdruck (MathML, ohne Bibliothek) | umgesetzt als Entwurf, E308 |
| MA2 | Zahlenantworten in verschiedenen Schreibweisen (0,5 = 1/2) bei Lückentext und Schätzen | umgesetzt als Entwurf, E308 |
| MA3 | Fünf Vorlagen: Fehlerdetektiv, Lösungsschritte ordnen, Welche passt nicht?, Immer/manchmal/nie, Info-Gap Parabel | umgesetzt als Entwurf, E308 |
| MA4 | **Funktionsgraph** aus einem Term zeichnen (eigene Zeichnung, ohne fremden Dienst) | umgesetzt als Entwurf, E309 |
| MA5 | **Triff den Graphen:** Parameter am Handy einstellen, Tafel zeigt alle Kurven | umgesetzt als Entwurf, E309 (Geraden und Parabeln) |
| MA6 | **Beschreiben und einstellen:** A sieht den Graphen und beschreibt, B baut ihn nach | umgesetzt als Entwurf, E309: B skizziert auf Papier und gibt die Gleichung ein |
| MA7 | **Term, Graph, Tabelle, Situation** als Kartensatz zuordnen | umgesetzt als Entwurf, E309 und E316 |
| MA8 | **Zufallsexperiment:** jedes Handy würfelt oder zieht, gemeinsames Diagramm | umgesetzt als Entwurf, E310 (Münze, ein Würfel, Augensumme) |
| MA9 | **Klassendaten auswerten:** Mittelwert, Median, Boxplot aus anonymen Werten (Wahlthema beschreibende Statistik) | umgesetzt als Entwurf, E310 |

## Aus dem Backlog-Durchlauf vom 25.12.2026 (Vorschläge, Herkunft C, nicht gebaut)

Größe: S = klein, M = mittel, L = groß. „Empfehlung“ ist Claudes Einschätzung, entschieden ist nichts.

| # | Vorschlag | Größe | Empfehlung |
|---|---|---|---|
| BD1 | (umgesetzt als Entwurf, E305) **Abgaben: Erinnerung an alle, die fehlen,** als Mailentwurf mit Vorschau wie beim Nachschreiben | S | ja |
| BD2 | (umgesetzt als Entwurf, E305) **Wiederherstellungscode vorschlagen:** einmaliger Hinweis auf Heute, solange keiner eingerichtet ist | S | ja |
| BD3 | (umgesetzt als Entwurf, E305) **Klassenbuch in einem Rutsch:** an der Erinnerung auf Heute direkt „Lehrstoff kopieren“ | S | ja |
| BD4 | (umgesetzt als Entwurf, E305) **Schul-Links an der Tafel:** ein Link aus den Schulressourcen als großer QR-Code für die Klasse | S | ja |
| BD5 | (umgesetzt als Entwurf, E306) **Halbjahresvergleich im Gesprächsblatt:** Notenstand damals und heute auf dem Ausdruck | S | später |
| BD6 | **Abgabe als Notenspalte übernehmen,** wenn aus der Arbeitsprobe doch eine Note werden soll | S | erst nach Rückmeldung aus der Praxis |

Aus den schon vorhandenen offenen Punkten zuerst lohnend: **Y2** (alte Jahrgänge erst beim Öffnen laden, L, braucht eine eigene Planung, vor dem zweiten Schuljahr; Plan in [ALTE_JAHRGAENGE.md](ALTE_JAHRGAENGE.md), nicht gebaut), **T-3** (Warnung bei Klassenarbeiten in Prüfungswochen, braucht die Kammertermine).

## Aus der Messung zum langsamen Start (25.12.2026, Herkunft C, nicht gebaut)

| # | Vorschlag | Größe | Empfehlung |
|---|---|---|---|
| MS1 | (umgesetzt als Entwurf, E307) **Flüssiger tippen bei großem Datenbestand:** Datenvergleich erst nach dem Neuzeichnen. Kleiner Gewinn, siehe E307 | M | erledigt |
| MS2 | (umgesetzt als Entwurf, E326) **Live-Stunde beschleunigen:** Mit einem Jahr Daten brauchte eine Stunde 2,1 s (Grenze im Test 1,5 s) | S | ja |
| MS3 | **Heute nur neu rechnen, was sich geändert hat:** Mit fünf Jahren Daten dauert es nach einer Eingabe auf „Heute“ im gebremsten Test noch 3,8 s bis zum neuen Bild. Erst messen, welche Berechnung die Zeit kostet | M | später, zusammen mit Y2 |

## Offen

| # | Punkt | Herkunft | Prio |
|---|---|---|---|
| O1 | Dateiablage je Stunde: Konzept als Vorschlag V14 ([MODUL_DATEIABLAGE.md](MODUL_DATEIABLAGE.md)), Prototyp als Entwurf; EWH-Inhalte bleiben draußen | K, B | ? |
| O2 | Abiturprüfung: Excel-Tabellen mit der Gewichtung schickt Konstantin später, nicht dringend | K | 3 |

## Verworfen

| Punkt | Grund |
|---|---|
| Gutachten und Zeugnistexte | nicht benötigt (Brainstorm) |
| Monatsnoten als Pflicht | Rhythmus frei wählbar (E20) |
| I33 „Wer sieht das?“-Symbol | Noten sieht ohnehin nur die Lehrkraft (E29) |
| I35 „Wer hat meine Kurse angesehen?“ | entfällt, niemand außer der Lehrkraft sieht sie (E29) |
| Schulleitung sieht Endnoten | ersetzt durch E29 |
| EWH-Inhalte (Klausurarchiv, Bausteinkatalog für Klausuren) | L.E.O. ist eigenständig (Brainstorm) |
| Klausur-Assistent (Brainstorm 17.11.2026) | nicht benötigt (Konstantin) |
| Design-Vorschläge in der Planung | anfangs nicht gewünscht; seit E48 gibt es eine Designsprache (docs/DESIGN.md) |
