# QA 2F: vorab festgelegte Sollwerte

Diese Tabelle hält die Erwartungen fest, die in den Falldefinitionen von `f1.mts` bis `f4.mts` und `browser.mts` vor der Ausführung fest verdrahtet sind. Die Erwartungen werden nicht mit Zuordnungs-, Normalisierungs- oder Vergleichsfunktionen der App berechnet. Transportfunktionen (`holen`, `geprueftUebernehmen`, `stammdatenPruefen`, `dateienAnwenden`, `bestaetigen`) und der Browseraufbau dürfen genutzt werden.

Feste Testuhr: 2026-11-13T13:00:00+01:00, sofern ein Fall nicht ausdrücklich die Uhr verschiebt. Seeds: 20261216 und 20261217. Node 24.24.0, TZ Europe/Berlin. Referenz-App-Baum `e2dd5da49873ab4f012914800318a3f7e33877b1` (Merge `4b94a8c`).

Legende: automatisch = Übernahme ohne Rückfrage erwartet; Rückfrage = Warnung mit ausdrücklichem Ja/Nein; Stopp = harter Stopp ohne Änderung; offen = fachlich zu entscheiden, technisch nur beobachtbar.

## F1: Identität über mehrere Quellen

| Fall | Erwartung | Kernprüfung |
|---|---|---|
| F1-01 | Ausgangslage | Eigene Welt mit 6 Personen, 6 Kursen und unterscheidbaren Werten je Person/Feld. |
| F1-02 | Stopp | WebUntis-ID vertauscht, mit und ohne LUSD: Konflikt, keine Änderung, keine Übertragung fremder Kennung. |
| F1-03 | Stopp | LUSD vertauscht, mit und ohne WebUntis-ID: Konflikt, Zustand und Kennungen bleiben. |
| F1-04 | Stopp | Vorname Lina in Lara-Zeile mit Lara-Kennungen: Identitätskonflikt, keine Umbenennung. |
| F1-05 | automatisch | Mail vertauscht wird Feld der über Kennung/Name zugeordneten Person, keine Identität über Mail. |
| F1-06 | automatisch | Fremder Name mit Laras Mail: keine Zuordnung zu Lara, Lara/Lina unverändert, neue Person getrennt. |
| F1-07 | Stopp | Geburtstag vertauscht bei Lara-Kennungen: Konflikt, unverändert. |
| F1-08 | automatisch / Stopp | Gültige Lina-Zeile mit beiden Kennungen trifft Lina; widersprüchliche Kombination (Lara-LUSD + Lina-ID) stoppt. |
| F1-09 | Stopp | Identische Geburtstage: vertauschter Vorname bleibt Identitätskonflikt; eindeutige Lina-Zeile trifft Lina. |
| F1-10 | Stopp | Identische Geburtstage: LUSD Lina + WebUntis-ID Lara stoppt als Kennungskonflikt. |
| F1-11 | automatisch | Beide, eine oder keine Kennung mit passenden Daten treffen Lara, keine Neuanlage. |
| F1-12 | Stopp / automatisch | Ohne Geburtstag: fremder Vorname zu Lara-Kennung stoppt; gleicher Name mit Kennung trifft Lara. |
| F1-13 | automatisch | Lokaler Ben ohne Kennung wird getroffen, LUSD ergänzt, keine Doppelperson, Bestand bleibt. |
| F1-14 | Konflikt, dann Entscheidung | Incoming 5103 Ben Hoffmann: mehrdeutig, automatischer Stopp; Bestätigen bindet an p-ben mit Bestand; Neu legt u5103 zusätzlich an. |
| F1-15 | Stopp | Zeile mit widersprüchlichen belegten Kennungen (5101 + L-5102): Kennungskonflikt; Bestätigen abgewiesen, Überspringen unverändert. |
| F1-16 | Stopp | Freie WebUntis-Nummer 7777 an bestehender Person: Kennungskonflikt, keine Übertragung, Zustand gleich. |
| F1-17 | automatisch | Zwei verschiedene LUSD-Codes für gleiche Merkmale ergeben zwei getrennte Personen, beide Reihenfolgen gleich. |
| F1-18 | Stopp / automatisch | Gleiche freie LUSD für zwei Personen stoppt in einer und zwei Dateien; zwei verschiedene Kennungen legen beide an. |
| F1-19 | automatisch, erwartet reihenfolgeunabhängig | LUSD-Datei + WebUntis-ID-Datei derselben Person: beide Reihenfolgen eine Person `l-L-ZWEI` mit LUSD und Mail. Ist weicht ab (Befund 1). |
| F1-20 | automatisch, erwartet reihenfolgeunabhängig | Drei Dateien (LUSD, ID, ohne Kennung), alle 6 Reihenfolgen: eine Person `l-L-DREI` mit LUSD. Ist weicht ab (Befund 1). |
| F1-21 | automatisch | Zwei identische Dateien: eine Person, ein Kurseintrag je Kurs. |
| F1-22 | automatisch | Schreibvarianten Müller/Mueller/Anna-Lena/Anna Lena treffen p-mue ohne Neuanlage. |
| F1-23 | automatisch oder sichtbarer Konflikt | Einzelner Vorname Larissa bei gleicher LUSD/Geburtstag muss übernommen oder als Konflikt sichtbar werden. Ist ignoriert Namen still (Befund 5). |
| F1-24 | Stopp, dann Bestätigung | Beide Namensteile geändert: Identitätskonflikt; Bestätigen der Felder Vor-/Nachname aktualisiert nur Namen, Bestand bleibt. |
| F1-25 | automatisch | Klassenwechsel per Datei setzt Klasse, entfernt alte WebUntis-Kurse, manueller Kurs bleibt; nächster Abgleich trägt neu ein; Lina/Uwe unverändert. |
| F1-26 | Stopp | Schulwechsel mit widersprüchlicher Identität: Stopp vor Rückfrage, pauschale Zustimmung ändert nichts. |
| F1-27 | Rückfrage | Schulwechsel ohne Identitätskonflikt: Warnung; ohne Antwort Stopp, Nein behält alten Stand, Ja übernimmt. |
| F1-28 | Konflikt, dann Entscheidung | Gleiche Merkmale, 5101 fehlt/5999 neu: `id_wechsel`; Bestätigen = ID-Wechsel p-lara (Bestand bleibt), Neu = u5999 zusätzlich, p-lara mit 5101 bleibt. |
| F1-29 | automatisch | Absichtliche zweite Lara (L-9999) bleibt nach Vollabgleich mit 5101/7777 getrennt, keine dritte Person. |
| F1-30 | Konflikt, dann Entscheidung | Zwei neue Nummern 5701/5702 gleiche Merkmale ohne Geburtstag: mehrfach; ohne Entscheidung Stopp; Neu/Neu legt zwei Personen an; Überspringen gesperrt. |
| F1-31 | Konflikt oder reihenfolgeunabhängig | Zwei Quellen mit widersprüchlichen Feldwerten (Mail, Geschlecht, NTA) dürfen nicht still die erste Datei gewinnen lassen. Ist reihenfolgeabhängig (Befund 4). |
| F1-32 | automatisch / Stopp | Bestehende Person über LUSD-Datei und ID-Datei: gleiche Werte in beiden Reihenfolgen übernommen; verschiedene Mail-Werte stoppen als Feldwiderspruch. |

## F2: Bedienung und Speicherung (reine Funktionen und simulierte Abläufe)

| Fall | Erwartung | Kernprüfung |
|---|---|---|
| F2-01 | Stopp bei fehlender/falscher Auswahl, dann Bestätigung | Zwei Lea Wagner: ohne Kandidat und mit fremdem Kandidat abgewiesen; Bestätigen für p-lea2 ändert nur p-lea2, p-lea1 mit Notiz/Note bleibt. |
| F2-02 | automatisch idempotent | `anderePerson` mit freier Kennung 7777: derselbe Import darf nach Neuladen keine weitere Person anlegen. Ist doppelt (Befund 2). |
| F2-03 | Entscheidung pro Zeile | Konfliktzeile überspringen, gültige Lina-Zeile übernehmen: Lara unverändert, Lina-Mail aktualisiert. |
| F2-04 | Verwerfen | `verwerfen` liefert verworfen=true, keine Änderung. |
| F2-05 | Stopp | Kandidat zwischen Vorschau und Bestätigung geändert: „Vorschau ist veraltet“, keine Änderung. |
| F2-06 | Stopp | Kurs nach Vorschau archiviert: weder Neuanlage noch Teilimport. |
| F2-07 | Stopp / ausdrückliches Überspringen | Letzte Zeile Kennungskonflikt: mit Bestätigen oder ohne Entscheidung kein Teilimport; erst Überspringen übernimmt gültige Zeilen. |
| F2-08 | Stopp | WebUntis-Vollabgleich: Überspringen einer Zeile wird abgewiesen (fehlende Einträge gelten als Löschung). |
| F2-09 | Bestätigung pro Feld | WebUntis-Konflikt: Feld Vorname ändert nur Vornamen, Feld Geburtstag nur Geburtsdatum, Bestand bleibt. |
| F2-10 | Bestätigung pro Feld | Datei-Konflikt: nur Mail bestätigt ändert ausschließlich Mail, keine fremde Kennung, Bestand bleibt. |
| F2-11 | Stopp | Zweite Bestätigung derselben Vorschau wird als veraltet abgewiesen, keine Doppelwirkung. |
| F2-12 | automatisch | Nach Erfolg neu laden und identische Datei wiederholen: Treffer statt Neuanlage, keine doppelte Person/Buchung. |
| F2-13 | Stopp | Zwischenzeitlicher WebUntis-Abgleich ändert NTA des Kandidaten: alte Dateientscheidung wird als veraltet abgewiesen. |
| F2-14 | Stopp oder keine Änderung | WebUntis legt gleichnamige Person an: alte Dateivorschau darf keine weitere Person und keine unbemerkte Änderung bewirken. Ist ändert k-manuell still (Befund 3). |
| F2-15 | Stopp / Erfolg | Abbruch durch Identitätskonflikt lässt Zustand inklusive Zähler und letzten Erfolg gleich; Erfolg erhält alle 6 Personen einzeln. |

## F2: Browserfälle in Chromium (gebaute Test-App, simulierte WebUntis-Antworten)

| Fall | Erwartung | Kernprüfung |
|---|---|---|
| B-F2-01 | automatisch, Speichern+Neuladen | Datei legt Nina an, WebUntis ordnet 5600 zu, Datei ändert Laras Mail; Reload und Oberfläche zeigen Werte, Bestand bleibt. |
| B-F2-02 | automatisch | WebUntis legt Omar 5601 an, Datei ergänzt LUSD/Mail, zweiter Abgleich ohne Konflikt/Doppelperson, Reload erhält. |
| B-F2-03 | Konflikt, dann Feldbestätigung | Konfliktkarte zeigt beide Personen, Bestand (3 Noten, 1 Notiz, 1 Fehlzeit), Abweichung; ohne Entscheidung gesperrt, Überspringen deaktiviert; nur Vorname bestätigt, Reload zeigt Larissa. |
| B-F2-04 | Konflikt, dann Auswahl+Bestätigung | Zwei Kandidaten, Auswahl nötig; Bestätigen p-lea2 mit nur Mail ändert p-lea2, p-lea1 mit Notiz bleibt, keine dritte Person, Reload erhält. |
| B-F2-05 | automatisch idempotent | `anderePerson` mit 7777; Wiederholung darf keine dritte Person anlegen, Kennung gebunden, Reload ohne Zuwachs. Ist doppelt (Befund 2). |
| B-F2-06 | Entscheidung pro Zeile | Konfliktzeile überspringen, gültige Lina-Zeile übernehmen: Zähler sichtbar, Lara unverändert, Lina-Mail neu. |
| B-F2-07 | Verwerfen | Verwerfen und Escape schließen Vorschau, Bestand vollständig gleich. |
| B-F2-08 | automatisch | Doppelklick auf Übernehmen wendet nur einmal an, keine Doppelwirkungen, keine Fehlermeldung. |
| B-F2-09 | automatisch | Nach Entscheidung neue Datei laden: Konfliktansicht weg, alte Entscheidung gilt nicht, neue Datei ändert nur Lina. |
| B-F2-10 | Entscheidung zurücksetzen | Kurs-Chip abwählen setzt Konfliktentscheidung zurück: Übernehmen wieder gesperrt, „Noch keine Entscheidung“. |
| B-F2-11 | Stopp | WebUntis-Abgleich ändert Kandidat (NTA): alte Dateientscheidung „Vorschau ist veraltet“, keine Änderung. |
| B-F2-12 | Stopp / Überspringen | Letzte Zeile ungültig: gesperrt, Bestätigen abgewiesen ohne Teilimport; erst Überspringen legt Nora und Omar an, Lara/Lina bleiben. |
| B-F2-13 | Stopp und vollständige Anzeige | Drei widersprüchliche Dateien: alle drei Dateien, Mails, Feld Geschlecht sichtbar, gesperrt; nach Abwahl Datei 1 nur Dateien 2 und 3, weiter gesperrt. |
| B-F2-14 | Stopp / Doppelklick | Vollabgleich: Überspringen deaktiviert, Escape verwirft unverändert, Doppelklick aktualisiert genau einmal (Larissa, 2008-05-06), Bestand bleibt. |
| B-F2-15 | Speichersignal | Sofortiges Neuladen vor Signal darf keinen inkonsistenten Zustand hinterlassen (dokumentiert); nach bestätigtem Speichersignal sind Werte nach Reload erhalten. |

## F3: Datenverlust und Abrufreihenfolge

| Fall | Erwartung | Kernprüfung |
|---|---|---|
| F3-01 | automatisch | Fehlzeit 08:00 und Verspätung 10:00 bleiben nebeneinander; erneuter Abgleich ohne Warnung, keine Duplikate. |
| F3-02 | Rückfrage | Fehlzeit entfernt: Warnung, Automatik/Nein behalten alles, Ja entfernt nur Fehlzeit, Verspätung bleibt. |
| F3-03 | Rückfrage | Verspätung entfernt: analog, Ja entfernt nur Verspätung. |
| F3-04 | Rückfrage | Beide entfernt: zwei Warnungen, Automatik/Nein behalten, Ja entfernt beide. |
| F3-05 | Rückfrage | Mehrfachzeilen: Warnung zählt je Art genau einen fehlenden Eintrag; Automatik/Nein behalten alle drei; Ja lässt nur Lina 08:00 übrig. |
| F3-06 | automatisch / Stopp | Umbuchung Fehlzeit 08:00 zu Verspätung 08:05 ohne Warnung ersetzt; Verspätung 10:05 ist keine Umbuchung, warnt und stoppt. |
| F3-07 | automatisch | Status E→UE und UE→E am selben Termin ohne Warnung, Status übernommen, kein Duplikat. |
| F3-08 | automatisch | Minutenkorrektur 5→12 am selben Termin ohne Warnung, ein Eintrag 10:12/12. |
| F3-09 | Rückfrage | Zugang in anderem Kurs ersetzt nicht still: Warnung, Automatik/Nein behalten, Ja verschiebt Eintrag in Mathematik. |
| F3-10 | Rückfrage | Plan um eine Zeile gekürzt: Warnung je Kurs, Automatik/Nein behalten, Ja kürzt nur Englisch, Mathematik bleibt. |
| F3-11 | Rückfrage | Klassenbuch um eine Zeile gekürzt: Warnung mit Anzahl/Datum, Automatik/Nein behalten, Ja entfernt genau 04.11. |
| F3-12 | Stopp (Transport) | Leere Erstsynchronisation trotz Schüler-ID bricht `holen` ab; anschließender gültiger Abruf liefert Paket und lässt sich übernehmen. |
| F3-13 | Stopp (Transport) | Abbruch bei `getTimetableWithAbsences` wirft; folgender vollständiger Abruf liefert Paket mit Sequenz. |
| F3-14 | Stopp (Transport) | Leere Schülerliste bei bekanntem Bestand bricht ab; folgender Abruf funktioniert. |
| F3-15 | Transport | Kurzabgleich-Grenze: `ab == Halbjahresbeginn` ist voll (kein klassenbuchAb), ab Folgetag kurz mit klassenbuchAb. |
| F3-16 | automatisch | Kurzabgleich ab 05.11.: 04.11. bleibt, 05.11. wird ersetzt, keine Warnung, manuelle Einträge und vollAbgerufen bleiben. |
| F3-17 | automatisch | Manuelle Fehlzeit (auch im selben Slot) und Verspätung überstehen Voll- und Kurzabgleich, keine Duplikate. |
| F3-18 | Rückfrage | Archivierter Kurs: fehlender WebUntis-Eintrag wird gewarnt, Automatik/Nein behalten `uf-alt`. |
| F3-19 | Rückfrage | Leere Klassenleitung im Abruf: Warnung, Automatikstopp, unverändert. |
| F3-20 | automatisch | Ausfall ist keine Verlustwarnung; Ferien werden gespeichert, Plan auf verbleibenden Termin gesetzt. |
| F3-21 | Rückfrage | Drei Kopien: Automatik und Nein vollständig unverändert, Ja genau definiert. |
| F3-22 | Stopp | Pauschale Zustimmung (immer true) beseitigt Identitätskonflikt nicht, Frage wird nicht gestellt, Zustand gleich. |
| F3-23 | Stopp | Zwei konkurrierende Abrufe: neueres Paket (Sequenz 2) gewinnt; altes Paket (1) als Pruefstopp abgewiesen. |
| F3-24 | automatisch / Stopp | Rückwärts laufende Uhr: neueres Paket mit höherer Sequenz setzt UE; altes Paket stoppt. |
| F3-25 | offen | Zeitstempel `abgerufen` springt bei rückwärts laufender Uhr zurück; Datenstand bleibt geschützt. |
| F3-26 | offen (nicht UI-erreichbar) | Künstlicher Klon mit altem Paket übernimmt altes Paket (WeakMap verloren); kein Ein-Fenster-UI-Weg. |
| F3-27 | automatisch | Paralleler Abgleich im Tab abgewiesen; danach erlaubt; nach Neuladen kein altes Paket vorhanden. |
| F3-28 | automatisch/Beobachtung | Kurzfenster nach Halbjahresende entfernt nichts, setzt vollAbgerufen nicht zurück, aktualisiert abgerufen. |

## F4: Unabhängige Bewertung der 14 Altfälle

Ursprünglicher Status aus dem unveränderten QA-2C-Lauf auf `4b94a8c` (Seed 20261216): 183 bestanden, 4 Fehler, 10 fachlich offen, 0 blockiert, Exit 1. Der ursprüngliche Status bleibt je Fall erhalten; der neue Status bewertet den neuen unabhängigen Nachweis.

| Fall | Ursprünglich | Erwarteter neuer Nachweis | Neuer Status |
|---|---|---|---|
| C01-01 | Fehler | 120er-Satz: 112/6/2 gegen Referenz 89/29/2, 24 behoben, 1 Regression B4-10, 5 unverändert fehlerhaft; B4-10 sicherer Stopp plus manuelle Geburtsdatum-Korrektur. | bestanden |
| C02-29 | Fehler | Ohne Entscheidung Stopp; Entscheidung Neu legt u5999 an, p-lara behält 5101/Notiz, keine dauerhafte Sperre. | bestanden |
| C02-30 | fachlich offen | Identische Eingaben: Bestätigen = ID-Wechsel, Neu = zweite Person, beide sicher, keine stille Übernahme. | bestanden |
| C04-04 | fachlich offen | Klassenwechsel mit Kennung eindeutig; ohne Kennung bleibt Annahme „dieselbe Person“ fachlich offen. | fachlich offen |
| C04-06 | fachlich offen | Beide Namen geändert: automatischer Stopp, manuelle Bestätigung der Namen bei p-lara erfolgreich. | bestanden |
| C05-99 | fachlich offen | Löschung/Kürzung nicht unterscheidbar; Warnung und Prüfstopp schützen 4 Einträge, kein stiller Verlust; fachliche Entscheidung offen. | fachlich offen |
| C08-04 | fachlich offen | Fremde Zeile ohne ID bricht schulweit ab, keine Personendaten im Fehler, Bestand unverändert, Folgeabruf ok; Filterung bleibt offen. | fachlich offen |
| C13-09 | Fehler | Vorname mit einseitigem Geburtstag: sicherer Stopp; manuelle Bestätigung setzt Vorname (und fehlendes Geburtsdatum), Bestand bleibt. | bestanden |
| C13-16 | Fehler | Datei-Geburtsdatum bei gleicher Kennung: Konflikt statt stiller Automatik; Bestätigen nur Geburtsdatum korrigiert bei p-lara. | bestanden |
| C13-17 | fachlich offen | WebUntis-Geburtsdatum abweichend: Stopp, dann manuelle Bestätigung nur Geburtsdatum, Bestand bleibt. | bestanden |
| C13-19 | fachlich offen | Identische Felder für Korrektur/Verwechslung: automatischer Stopp; Bestätigen vs. Neu sicher unterscheidbar. | bestanden |
| C13-20 | fachlich offen | Datei-Konflikt mit Feldauswahl: Überspringen unverändert, Bestätigen nur Geburtsdatum korrigiert p-lara. | bestanden |
| C14-02 | fachlich offen | Datenstand UE bleibt, `abgerufen` springt zurück (offen). | fachlich offen |
| C16-20 | fachlich offen | `lusdKonflikt.alle` enthält alle drei Dateien/Mails; Browser zeigt alle drei und berechnet nach Abwahl neu (B-F2-13); Liste zeigt 9 statt 3 Zeilen (Darstellung). | bestanden |

## F5: Übergabe und Zähler

F5 ist der Prüfsatzlauf selbst. Erwartet: beide Seeds 20261216 und 20261217 laufen vollständig; Exit-Code ist ungleich null bei Fehlern, fachlich offenen Fällen oder blockierten/nicht ausführbaren Pflichtprüfungen. Browser-, Funktions- und simulierte Abläufe werden getrennt gezählt. Keine Rohprotokolle oder vollständigen Sicherungen werden eingecheckt.
