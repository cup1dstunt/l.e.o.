# QA 3 · Solltabelle vor dem ersten Lauf

Stand: 17.12.2026, vor dem ersten Lauf des QA-3-Prüfsatzes angelegt.
Geprüfter Produktstand: `origin/main` `216ea5156fa6e5499b44921f8587a11a78e97d33` (nach PR #209).
Alle Werte sind mit erfundenen Daten und unabhängig von den geprüften App-Funktionen abgeleitet.

## Reproduzierbare Datensätze

Zwei feste Seeds, jeweils vollständig in `daten.mts` beschrieben:

| Seed | SHA-256 des Bestands | Beispielperson A (`qa-a-1`) | Beispielperson B (`qa-b-1`) | Note A / Prozent B |
| --- | --- | --- | --- | --- |
| 20261217 | `567e1ab33b7ac0368d477d71e3ad60859407b12555686c0670edaa444bbad13f` | Zelda Qwertz, 04.03.2008, `zelda.qwertz.20261217@qa-a.example`, `NTA-A-20261217` | Zelda Qwertz, 12.09.2008, `zelda.qwertz.20261217@qa-b.example`, `NTA-B-20261217` | 11 Punkte / 62 % |
| 20261218 | `5a87cd5b360f03b3555f4fdc16fa1a6068af42471f75ac1b7e828a0c62c31b98` | Zelda Qwertz, dieselbe ID, Mail `…20261218@…`, `NTA-A-20261218` | Zelda Qwertz, dieselbe ID, Mail `…20261218@…`, `NTA-B-20261218` | 10 Punkte / 50 % |

Beide Bestände unterscheiden sich in Prüfsumme, Noten und allen Prüfmarken (`GEHEIMNOTIZ-A-<seed>`, `STERN-<seed>`, `GRUND-<seed>`, `TEXT-<seed>`, `GESPRAECH-<seed>`). Die App-Stände werden mit denselben Skripten und identischem Seed berechnet.

## Absichtlich markierte Testwerte (T1, T2, T3)

- Zwei aktive Klassen `QA-A 26-1` (Kurs `qa-fos-a`, FOS) und `QA-B 26-1` (Kurs `qa-osz-b`, OSZ) mit gleichnamigen Personen **Zelda Qwertz**, aber unterschiedlichen lokalen IDs (`qa-a-1` / `qa-b-1`), WebUntis-Nummern (91001 / 92001), Geburtstagen (04.03.2008 / 12.09.2008), Schulmails, Nachteilsausgleich (`NTA-A-…` / `NTA-B-…`), Noten (FOS 11 / OSZ 62 %), Notizen (`GEHEIMNOTIZ-A-…` / `GEHEIMNOTIZ-B-…`), Fehlzeiten, Sitzplätzen (Tisch 0 in `qa-fos-a` / Tisch 0 in `qa-osz-b` mit eigener Belegung).
- Ein archivierter Kurs `qa-archiv` (`archiviert: 2026-07-10`) mit zwei Halbjahresarchiven `2025-1` (01.08.2025–31.01.2026) und `2025-2` (01.02.2026–10.07.2026).
- Zwei Halbjahresgrenzen in den Einstellungen: `notenschluss: 2027-01-29`, `halbjahrGrenze: 2027-02-01` (1. Hj. endet 31.01.2027, 2. Hj. beginnt 01.02.2027).
- Klassenleitung `QA-A 26-1` (Klasse 9101): Fehlzeiten mit `GRUND-<seed>`, Klassenbucheintrag `TEXT-<seed>`, Gespräch `GESPRAECH-<seed>`, Nachteilsausgleich `NTA-EXTRA-<seed>`, Geburtstag 04.03.2008, Quote aus 10 Blöcken (Zelda 2 Fehlstunden = 20 %).
- Anhang-Metadaten: Link `MATERIAL-LINK-<seed>` und Datei `MATERIAL-DATEI-<seed>` mit Datei-ID `qa-datei-1` (deren Bytes absichtlich nicht im Datenbestand liegen).

## T1 · Speichern und Wiederherstellen

| Punkt | Soll |
| --- | --- |
| T1 bestätigte Speicherung | Nach `app.gespeichert === true` bzw. sichtbarem „Gespeichert“ bleibt der vollständige Bestand nach Neuladen erhalten; die Bestätigung darf erst nach erfolgreichem Schreibvorgang erscheinen. |
| T1 unmittelbar nach Eingabe | `sofortSichern()`/`pagehide` sichert eine unmittelbar vor dem Neuladen getippte Änderung ohne 300-ms-Wartezeit; ein Verlust wäre ein Datenverlustbefund. |
| T1 schnelle Folgeänderungen | Viele Änderungen in kurzer Folge ergeben den letzten Stand, keine halben Zwischenstände, nach Neuladen identisch. |
| T1 Offline/Lock | Lokale Bearbeitung ohne Netz bleibt gespeichert; Sperren entfernt Schlüssel und Daten aus dem Speicher, falsches Passwort öffnet nichts, richtiges Passwort stellt denselben Bestand her. |
| T1 Speicherfehler | Bei fehlgeschlagenem Schreibvorgang: keine Erfolgsmeldung, sichtbarer Fehler, vorhandener Bestand bleibt nach Neuladen erhalten. |
| T1 Sicherungsumfang | Verschlüsselte Sicherung enthält keine Prüfmarken im Klartext; nach Import in frischem Profil sind Personen, Kurse, Noten, Notizen, Fehlzeiten, Sitzplätze, Mails, NTA, Einstellungen, Klassenleitung und Archiv erhalten; erneutes Sichern/Wiederherstellen ist idempotent; Dateianhänge nur als Metadaten (dokumentierte Grenze). |
| T1 Ablehnung | Falsches Passwort, abgeschnittene/korrupte Datei, Abbruch und fehlende Pflichtfelder führen zu verständlicher Ablehnung ohne Zustandsänderung; keine unbehandelte Ausnahme. |
| T1 ältere Version | Ein Bestand im unterstützten Schema `version: 1` ohne die neueren optionalen Felder (`verspaetungen`, `nachschreiben`, `termine`, `material`, `eingang`, `klassenbuch`, `zugaenge`) wird wiederhergestellt und migriert. |
| T1 Speicherplatz | Bei simuliertem Quota-/Schreibfehler während des Einspielens darf weder „Stand eingespielt“ noch eine Navigation auf den neuen Stand erscheinen, wenn der Schreibvorgang nicht nachweislich geklappt hat; der alte Bestand muss nach Neuladen unverändert sein. |

## T2 · Zwei Geräte und Konflikte

| Punkt | Soll |
| --- | --- |
| T2 Start | Zwei getrennte Browserkontexte am selben lokalen Testkonto haben nach der Anmeldung denselben vollständigen Bestand. |
| T2 verschiedene Personen | Änderungen an verschiedenen Personen (Note, Notiz, Fehlzeit, Mail/NTA) auf beiden Geräten bleiben in beiden Reihenfolgen erhalten; beide Geräte konvergieren. |
| T2 verschiedene Felder derselben Person | Ändert A z. B. die Schulmail und B den Nachteilsausgleich derselben Person, bleiben beide Werte erhalten; ein stilles Überschreiben eines unabhängigen Feldes ist ein Datenverlustbefund. |
| T2 dasselbe Feld | Bei gleichzeitigem Ändern desselben Feldes gilt nachvollziehbar der neuere Zeitstempel; beide Geräte enden gleich, kein Duplikat, kein Absturz. |
| T2 Bearbeiten gegen Löschen | Ein auf B gelöschter Datensatz darf durch eine spätere unabhängige Bearbeitung auf A nicht still wieder auftauchen; im Konfliktfall ist der Verlust sichtbar und behebbar. |
| T2 Offline gegen neueren Stand | Offline-Änderung auf A gegen zwischenzeitlich synchronisierten neueren Stand auf B bleibt erhalten oder wird nachvollziehbar als Konflikt behandelt; kein stiller Verlust. |
| T2 Verbindungsabbruch nach Empfang | Geht die Antwort nach erfolgreichem Empfang verloren, wiederholt der Client idempotent; am Ende genau ein Datensatz, keine Dublette, ausstehende Änderung abgebaut. |
| T2 verzögerte Antworten | Verzögerte Antworten und beide Sendereihenfolgen (A zuerst/B zuerst) enden nach weiteren Runden in identischem Stand. |
| T2 Neustart | Nach Neuladen beider Geräte und zwei weiteren Sync-Runden: gleicher Fingerabdruck, keine doppelten Kennungen, Serverdatei enthält keine Klartextmarken. |
| T2 Kontowechsel | Wechsel mit noch nicht gesendeten Änderungen bzw. während einer laufenden Antwort auf ein zweites Konto: keine alten Daten des ersten Kontos im zweiten Konto, keine hängende Antwort, Verlust ausstehender Änderungen wird verständlich angezeigt oder verhütet. |

## T3 · Sichtschutz

| Punkt | Soll |
| --- | --- |
| T3 erweiterter Schutz | Mit Sichtschutz und `sichtschutzMehr` sind Noten, Fehlzeiten, Verspätungen, Notizen, Klassenbuchtexte, Filterergebnisse, offene Details und Geburtstagszeilen bildlich verdeckt; ein sichtbarer Rest ist ein Befund. |
| T3 Tooltips und Beschriftungen | `title`-Tooltips und zugängliche Beschriftungen (aria-label/aria-describedby) personenbezogener Werte dürfen bei aktivem Sichtschutz die verdeckten Inhalte nicht ungefiltert nennen. |
| T3 Suche | Suchtreffer für Namen, Notizen und sensible Merkmale sind im erweiterten Modus auch in der Nebenebene verdeckt; im Modus „Nur Noten“ bleibt die dokumentierte Beschränkung auf Noten zulässig. |
| T3 Dialoge und Hinweise | Offene Dialoge (z. B. Rechenweg, Einzelleistungen, Gesprächsbericht) und die Hinweisleiste zeigen bei aktivem Sichtschutz keine unverdeckten personenbezogenen Werte; der Gesprächsbericht verweigert das Öffnen bzw. bleibt verdeckt. |
| T3 Navigation/Neuladen/Sperre/Tafel | Nach Navigation bleibt der Schutz aktiv; nach Neuladen ist der Schutz weiter aktiv oder die App wieder gesperrt (keine stille Rückkehr zu sichtbaren Daten); nach Sperre ist nichts Sichtbares im DOM und nach Entsperren gilt der Schutz weiter; die Tafel zeigt keine Noten/Notizen/Fehlzeiten. |
| T3 Gegenprobe | Ohne Sichtschutz sind dieselben Ansichten unverdeckt sichtbar; personenbezogene Exporte (Gesprächsbericht mit Freigabe, Zeugnisliste) sind absichtlich ausgenommen, aber nur nach ausdrücklicher Aktion. |

## T4 · Berechnungen und Konsistenz

### Handgerechnete Rechenkern-Beispiele

FOS (`mitarbeit: 0.6`, `sl: 0.4`, Klausuren : AT fest 0.5 : 0.5):

| Fall | Eingaben | Zwischenwerte | Soll |
| --- | --- | --- | --- |
| F1 Gewichtung/Rundung | K1=7, K2=10; Ma=10,11,leer,13; Test1=12 (Gewicht 1), Test2=0 (Gewicht 0,1) | KA (7+10)/2=8,5→9; Ma (10+11+13)/3=11,333…→11; Tests (12+0×0,1)/1,1=10,909…→11; AT 11×0,6+11×0,4=11→11; Gesamt (9+11)/2=10 | Klausuren 9, Mitarbeit 11, Tests 11, AT 11, Gesamt 10 |
| F2 Null vs. leer | A: K1=0, K2=0, Ma=0, Tests=0; B: alle Zellen leer | 0 ist Wert, leer wird übersprungen | A: überall 0, Gesamt 0; B: alles leer/null, Vorschlag leer |
| F3 Ausschluss | Test mit Gewicht 0 und Wert 15 neben Test 12 (Gewicht 1); Einzelgewicht 0,5 auf K1=12 neben K2=6 | (12×0,5+6×1)/1,5=8; Gewicht 0 fällt aus Nenner | Tests 12 (ohne 15), Klausuren 8 |
| F4 Nachschreiben/UE | K1=E, K2=10; Test1=UE, Test2=14 | E wird übersprungen und als Nachschreiben gelistet; UE zählt 0 | Klausuren 10; Tests (0+14)/2=7; Nachschreiben enthält K1 und Test1; nach Nachtrag K1=8 → Klausuren 9 |
| F5 Einzelgewicht fehlt | K1=12, K2=6 ohne Einzelgewicht | (12+6)/2=9 | Klausuren 9 |
| F6 Rundungsgrenze | Klausuren 7 und 10 (Ø 8,5), AT 10 | 8,5→9 (kaufmännisch aufwärts) | Gesamt (9+10)/2=9,5→10 |

OSZ:

| Fall | Eingaben | Zwischenwerte | Soll |
| --- | --- | --- | --- |
| O1 Prozentkette | K1 `{Note 5, 9 %}`, K2 `{Note 2, 75 %}`; Ma 1 und 6; Test `{Note 3, 60 %}` | KA (9+75)/2=42→42 %→Note 5; Ma (1+6)/2=3,5→55 %; SL 60 %; AT 55×0,6+60×0,4=57→57 %→Note 3; Gesamt 0,5×42+0,5×57=49,5→49 %→Note 4 | Klausuren 5 (42 %), Mitarbeit 3,5, Tests 3 (60 %), AT 3 (57 %), Gesamt 4 (49 %) |
| O2 UE | Klausur UE, zweite Klausur 75 % | UE = 0 % | Klausuren (0+75)/2=37→37 %, Note 5 |
| O3 E/offen | Klausur E, zweite 75 % | E übersprungen, nicht 0 | Klausuren 75 %, Note 2; Nachschreiben enthält K1 |
| O4 Prozent ohne Zwischenrundung (fachlich offen) | Nur eine mündliche Note 2,5, keine Klausur/Tests | App-Regel Anker: 2,5 = 70 % → Note 2; plausible Alternative: Mitte zwischen Stufe 2 (77 %) und 3 (62 %) = 69,5→69 % → Note 3 | Beide Rechnungen dokumentieren; fachliche Entscheidung, kein Rechenfehler |
| O5 leere Basis | alle Zellen leer | — | alles null, Vorschlag leer |

Halbjahr/Klassenwechsel: Halbjahr 1 endet am eingestellten Tag vor `halbjahrGrenze` (31.01.2027), Halbjahr 2 beginnt am 01.02.2027; nach Abschluss bleiben alte Noten im Archiv, das neue Halbjahr startet leer mit denselben Schülern, Sitzplan und Gewichten; die alte Endnote ist im Archiv erhalten; ein zweiter Abschluss legt keinen doppelten Archiveintrag an.

### Fehlzeiten-Konsistenz (gleiche Zeitbasis)

Ausgangsfall: 10 einzelne Unterrichtsblöcke an 10 verschiedenen Tagen (je 1 Einheit, 08:00–08:45, Fach Englisch), eine vollständige Klassenliste mit 5 Personen, bestätigte Zeiträume, vollständiger Plan. Eine Person fehlt 2 Einheiten (einmal E, einmal UE), eine zweite Person 1 Einheit offen, die übrigen 0.

| Kennzahl | Erwartung |
| --- | --- |
| Klassenliste/Tabelle (`zahlen`) | Person 1: 2 Fehlstunden, Quote 2/10 = 20 %; Person 2: 1/10 = 10 %; Person 3–5: 0 % |
| Profil (`fehlprofil`) | dieselben Zähler/Nenner und Quoten; Gesamt der Klasse aggregiert 3/50 = 6 % bei Personen-Summen bzw. 3/10 = 30 % bei Klassenquote je nach Funktion, jeweils gleiche Zeitbasis |
| Vergleich (`klassenvergleich`) | Verteilung nutzt dieselbe Quote aus `zahlen`; Wochenvergleich nur mit validem 8-Wochen-Fenster; bei Dublette/Teilstand kein stiller Zahlenwert |
| Gesprächsbericht/Druck (`bericht`, `druckblatt`) | dieselbe Quote und dieselben Fehlstunden wie Profil/Tabelle; Druck enthält Notiz nur mit Freigabe |
| Export (`zeugnisZeilen`/`zeugnisText`) | dieselbe Quote wie `fehlzeitenVon` für dieselbe Person; Prozentformat „20 %“ |
| Ausfall | Ausgefallene Blöcke zählen weder als gehalten noch als Fehlzeit; Verspätungen sind keine Fehlzeiten und bleiben getrennt (Anzahl/Minuten). |
| Teilstunde | Eine Fehlzeit mit 1 Stunde in einem 2-Stunden-Block ist keine belegbare volle Fehlzeit; Profil/Bericht/Export dürfen keine scheinpräzise Quote zeigen, Tabellenzeile und Kennzahlen dürfen nicht widersprechen. |
| QA-1-Wiederholung | 30 Personen, 600 Blöcke, 1.800 Fehlereignisse: Tabellenzeilen 30, Vergleich 30, Kontrollquote 10 %; mit identischer Dublette oder Statuswechsel: kein grüner Vergleich und keine scheinpräzise Profilquote, Hinweis auf unklare Daten. |

### Historische QA-1-Befunde (Soll = behoben)

| Befund | Erwartung auf `216ea51` |
| --- | --- |
| QA-01 Sichtschutz | Erweiterter Sichtschutz deckt die in T3 genannten Bereiche ab. |
| QA-02 Synchronisation | Unabhängige Änderungen (auch Einstellungen/Gespräche/Zeiträume) bleiben erhalten; gelöschte Einträge tauchen nicht still wieder auf. |
| QA-03 Stichtag | Tabelle, Profil, Vergleich, Bericht und Export nutzen denselben Stichtag (abgeschlossene Tage); eine Bestätigung der Zeiträume ändert die Quote nicht. |
| QA-04 doppelte Fehlzeit | Identische Dublette zählt einmal; widersprüchliche Dublette sperrt die betroffene Auswertung mit Ursache; keine scheinpräzise Quote neben der Sperre. |
| QA-05 Klassenbuchliste | Unterschiedliche Vertrauensregeln zwischen Tabelle und Bericht sind erklärt oder behoben; keine widersprüchliche Anzeige ohne Hinweis. |
| DS-09 laufende Stunde | Um 08:30 (vor erster Stunde) 0/0; um 09:30 (1 Einheit vorbei, Doppelstunde 09:00–10:30 läuft, Fehlzeit 2 Std. offen) Zähler 0, Quote 0; um 10:30 2/3 = 66,7 %. |
| DS-19 Morgenimport | Mit Terminen um 07:30 23 gehaltene Einheiten (von 25 geplant); Fallback ohne Termine darf nicht 25 melden. |
| DS-14 Mischbetrieb/Dublette | WebUntis 08:00 1 Std. + eigene 09:00 2 Std. = 3 Std.; zwei identische eigene 2-Std-Einträge am selben Block nicht 4 Std. |
| OSZ mündlich nur Prozent | Alle mündlichen Zellen mit Prozentwert (80 %, 60 %) ergeben 70 %; kein stilles Überspringen. |

## Prüfstatus und Exitcodes

Jeder Fall erhält genau einen Status: `bestanden`, `Fehler`, `fachlich offen`, `blockiert`.
`fachlich offen` ist nur für Fragen ohne eindeutige Produktentscheidung zulässig (z. B. O4). Historische, reproduzierte Fehler bleiben `Fehler` und werden nicht als bestanden umgedeutet. Exit 0 nur wenn alle Fälle bestanden; Exit 1 bei mindestens einem Fehler/offenen/blockierten Fall; Exit 2 bei Aufruf- oder Infrastrukturfehlern.
