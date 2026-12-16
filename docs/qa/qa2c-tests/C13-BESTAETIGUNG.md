# QA 2C · C13-09 und C13-16 auf #204: Bestätigung pro Person statt Namensgleichheit

Geprüfter Stand für diesen Abschnitt: PR #204 `codex/qa2c-identitaet`, Commit `defc6ffe004357057b80f28070bbdc80397aa3f6`, App-Baum `354c36c409050ddb3471ef1fe1a0c122dce0e03d`. Alle Daten sind synthetisch.

## Befund auf #204

| Fall | Eingabe | Ergebnis auf #204 | Bewertung |
|---|---|---|---|
| C13-09 | ID 4001, Vorname `Lara` -> `Larissa`, Nachname `Probe`; Geburtsdatum nur auf einer Seite bekannt (lokal 2008-03-04 oder WebUntis 2008-03-04) | Beide Richtungen stoppen mit `Error`: „Abgleich gestoppt. Widersprüchliche Personendaten zur selben Schüler-ID. Bitte die Zuordnung in WebUntis prüfen.“ Zustand unverändert, Note und Notiz bleiben bei der bestehenden Person. | **Unnötige Sperre:** Die legitime Vornamenskorrektur wird blockiert; sicher gegen Datenverlust, aber ohne Auflösungsweg. Testfall C13-09 ist deshalb `Fehler` (Soll: legitime Korrektur möglich). |
| C13-16 | Datei-ID 4001, Name `Lara Probe`, lokales Geburtsdatum 2008-03-04, Datei-Geburtsdatum 2008-05-06 | Vorschau: 0 Treffer, 1 Konflikt, 0 Neuanlagen; Anwenden ändert nichts (`geburt` bleibt 2008-03-04, Zustand gleich, Note/Notiz bleiben). | **Unnötige Sperre:** Die legitime Geburtsdatums-Korrektur wird still als Konflikt blockiert (gleiche Ursache wie B4-10); Testfall C13-16 ist deshalb `Fehler`. |

## Gegenüberstellung: identische Eingabefelder, zwei fachliche Welten

Die neuen Fälle C13-19 (zu C13-09) und C13-20 (zu C13-16) führen je zwei Welten mit **exakt denselben sichtbaren Eingabefeldern** aus. Die App kann die Welten nicht unterscheiden; deshalb darf weder die App noch der Test aus Namensgleichheit eine Freigabe ableiten.

| Fall | Sichtbare Eingabefelder (identisch in beiden Welten) | Welt A: legitime Korrektur | Welt B: gefährliche Verwechslung | Antwort der App |
|---|---|---|---|---|
| C13-19 | Lokale Person ID 4001, `Lara Probe`, Geburt 2008-03-04, Note 7 und Notiz; WebUntis-Paket ID 4001, `Larissa Probe`, kein Geburtstag | Vorname wurde korrigiert (Lara -> Larissa), gleiche Person | ID 4001 wurde für eine andere Person mit gleichem Nachnamen wiederverwendet oder falsch zugeordnet | In beiden Welten identische Antwort. Auf #204: sicherer Stopp, Zustand gleich, Note/Notiz bei der bestehenden ID. Keine Freigabe, aber auch keine Bestätigung. |
| C13-20 | Lokale Person ID 4001, `Lara Probe`, Geburt 2008-03-04, Note 7 und Notiz; Datei-ID 4001, `Lara Probe`, Geburt 2008-05-06 | Geburtsdatum in der Datei wurde korrigiert | Datei-ID zeigt auf eine andere Lara Probe (z.B. ID-Wiederverwendung, falsche Zeile, verwechselte Datei) | In beiden Welten identische Antwort. Auf #204: stiller Konfliktstopp, 0 Treffer, Zustand gleich, Geburt bleibt 2008-03-04, Note/Notiz bleiben. Keine Freigabe, aber auch keine Bestätigung. |

Ergebnis der Paare: `identischeAntwort = true` auf allen Ständen. Auf Basis und #205 (ohne #204) werden beide Welten automatisch freigegeben (`C13-19` und `C13-20` = `Fehler`, etwa `umbenannt: true` bzw. `geburt: 2008-05-06`). Auf #204 und der lokalen Kombination sind beide `fachlich offen`: sicherer Stopp mit erhaltenen Noten und Notizen, aber ohne explizite Bestätigung pro Person.

**Keine fachliche Freigabe aus Namensgleichheit:** Gleicher Name, gleiche ID oder gleicher Nachname sind kein Identitätsnachweis. Eine Übernahme darf nur nach ausdrücklicher Entscheidung für genau diese Person erfolgen, mit sichtbarer Gegenüberstellung der bestehenden Person und der eingehenden Zeile.

## Skizze: explizite Bestätigung pro Person (Vorschlag, nicht umgesetzt)

1. **Eine Bestätigung je betroffener Person**, nicht je Datei und nicht als Sammelbestätigung. Mehrdeutige Kandidaten werden einzeln nacheinander oder als Liste mit Einzelauswahl gezeigt; ohne Entscheidung wird nichts übernommen.
2. **Anzeige vor der Entscheidung:**
   - bestehende Person: interne ID (z.B. `u4001`), WebUntis-ID, Name, Geburtsdatum, Klasse, Herkunft, Anzahl Noten, Notizen und Fehlzeiten, Datum der letzten Änderung;
   - eingehende Zeile: Quelle (Datei mit Dateiname/Zeile oder WebUntis), ID, Name, Geburtsdatum, Klasse;
   - Unterschiede hervorgehoben (Vorname, Nachname, Geburtsdatum, Klasse), fehlende Werte ausdrücklich als „fehlt“;
   - Hinweis: „Gleicher Name oder gleiche ID ist kein Nachweis derselben Person.“
3. **Drei ausdrückliche Entscheidungen:**
   - **„Das ist dieselbe Person: Name/Geburtstag aktualisieren“**: nur die Personenstammdaten der bestehenden internen ID werden geändert; Noten, Notizen, Fehlzeiten und Sitzplatz bleiben unverändert an dieser internen ID. Keine Kopie, keine Übertragung, kein Löschen.
   - **„Das ist eine andere Person: neu anlegen“**: neue interne ID anlegen, bestehende Person unverändert lassen; keine Noten/Notizen übertragen; Klassenzuordnung der neuen Person nach üblicher Regel.
   - **„Nicht jetzt / Nichts übernehmen“** (Standardfokus, Escape): alles bleibt unverändert, die Zeile bleibt offen markiert.
4. **Schutz von Noten und Notizen:** Vor der Entscheidung wird angezeigt, wie viele Noten, Notizen und Fehlzeiten an der bestehenden Person hängen und welche Person sie behalten. Die Bestätigung bindet an die interne Personen-ID; ein späterer Namensabgleich kann die Bindung nicht still umhängen. Ein Protokolleintrag hält Zeitpunkt, Quelle, interne ID, Feld, alten und neuen Wert fest (ohne weitere Personendaten); keine automatische Übertragung von Noten oder Notizen auf eine neu angelegte Person.
5. **Keine Abkürzungen:** kein „Alle bestätigen“, keine Vorauswahl „dieselbe Person“, keine Freigabe nur wegen gleichem Namen, gleicher ID oder gleichem Geburtstag. Bei mehreren gleichnamigen Kandidaten muss die konkrete bestehende Person gewählt werden; bei fehlendem Geburtsdatum bleibt die Bestätigung Pflicht, nicht automatisch erlaubt.
6. **Offen:** Ob `C13-09` (Vorname) und `C13-16` (Geburtsdatum Datei) in der Oberfläche als Rückfrage statt als harter Stopp erscheinen sollen, ist eine Fachentscheidung. Die sichere Voreinstellung bleibt: nichts übernehmen, bis die Person bestätigt ist. Der Vorschlag ändert kein Produktverhalten; #204 enthält diese Bestätigung nicht.

## Entscheidungstabelle C17 (ausführbar, auf 7ede65a fachlich offen)

Die Fälle C17-01 bis C17-04 führen die Skizze als ausführbare Sollfälle aus. Weil weder `stammdaten.ts` eine Bestätigungsfunktion exportiert noch die WebUntis-Seite eine Bestätigung pro Person anbietet, wird kein Fall als bestanden gezählt; alle vier sind `fachlich offen` (keine Simulation einer Bestätigung).

| Fall | Entscheidung | Eingabe / Soll | Ist auf 7ede65a | Status |
|---|---|---|---|---|
| C17-01 | **Bestätigen** | Lokaler u4001 Lara Probe 2008-03-04 mit Note und Notiz; Datei id 4001 Larissa Probe 2008-05-06. Soll: Vorname/Geburtsdatum auf Larissa/2008-05-06 aktualisieren, interne ID u4001 behalten, Note und Notiz bleiben an u4001, keine neue Person. | Keine Bestätigungs-API; `dateienAnwenden` liefert Nullzähler, Vorschau 0 Treffer/1 Konflikt, Zustand unverändert. | fachlich offen |
| C17-02 | **Überspringen** | Konflikt Lara + gültige Ben-Zeile (Mail `ben.neu@osz-lus.de`). Soll: Lara unverändert (Lara, 2008-03-04, Note/Notiz an u4001), Ben-Mail aktualisiert. | Keine wählbare Entscheidung; die Konfliktzeile wird derzeit still übersprungen, Ben wird als gültige Datei angewendet. Kein Wahlweg. | fachlich offen |
| C17-03 | **Verwerfen** | Konflikt Lara + gültige Ben-Zeile. Soll: gesamter Vorgang ohne Änderung, auch Ben bleibt unverändert, keine Speicherung/Zähler. | Keine wählbare Entscheidung; Ben wird trotz Konflikt in der ersten Datei angewendet (kein gemeinsamer Abbruch). | fachlich offen |
| C17-04 | **Änderung nach der Bestätigung** | Lara bestätigen, danach lokalen Geburtstag auf 2008-03-05 ändern, dann alte Dateivorschau anwenden. Soll: alte Bestätigung ungültig, keine stille Übernahme von 2008-05-06, Notizen unverändert, erneute Prüfung/Bestätigung. | Keine Bestätigungs-API und keine erneute Prüfung nach Bestätigung; Vorschau bleibt Konflikt, Zustand unverändert, Notizen bleiben. | fachlich offen |

Ein angehängtes Optionsfeld `entscheidung` an `dateienAnwenden`/`stammdatenAnwenden` ist wirkungslos und wird ausdrücklich nicht als Erfolg gewertet. Die Tabelle wird erst bestanden, wenn eine explizite Bedienung/API existiert und getestet werden kann. Auf `defc6ffe`, `7ede65a`, `0d622d8` und der lokalen Kombination mit #205 sind C17-01 bis C17-04 gleich `fachlich offen`.
