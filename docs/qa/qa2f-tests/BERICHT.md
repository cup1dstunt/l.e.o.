# QA 2F: Befundbericht Dateiimport und WebUntis

## Stand und Reproduktion

- Repository: `cup1dstunt/l.e.o.`, Branch `qa2f/deepseek`, Basis `origin/main` vom Merge `4b94a8c7bdf8a97242feecc17fca27bee037f13b` mit App-Baum `e2dd5da49873ab4f012914800318a3f7e33877b1` (Referenz, unverändert).
- Auftrag gelesen von `origin/codex/qa2f-auftrag` (`bdbb5db08e8a4effe4ecd1de74e9a1850d8df937`), `docs/qa/QA2F-DeepSeek.md`. Nur unter `docs/qa/qa2f-tests/` gearbeitet. Keine Produktänderung, keine neuen Abhängigkeiten, keine echten Daten oder Konten, keine externen Schulserver.
- Laufzeit: Node `v24.24.0`, npm `11.21.3`, `TZ=Europe/Berlin`, feste Testuhr `2026-11-13T13:00:00+01:00`. Seeds: `20261216` und `20261217` (beide vollständig ausgeführt).
- Startbefehl siehe `README.md`:
  `node --experimental-strip-types docs/qa/qa2f-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2f-20261216 --browser`
- Prüfsatz: 104 Fälle, davon 89 Funktions-/Simulationstests in F1 bis F4 und 15 echte Browserfälle `B-F2-01` bis `B-F2-15`. Sollwerte vorab in `SOLL.md` und in den Falldefinitionen festgeschrieben; Erwartungen nicht mit Zuordnungs-, Normalisierungs- oder Vergleichsfunktionen der App berechnet.

### Ergebnis beider Seeds

| Lauf | bestanden | Fehler | fachlich offen | blockiert | nicht ausführbar | Exit |
|---|---:|---:|---:|---:|---:|---:|
| Seed 20261216 | 94 | 7 | 3 | 0 | 0 | 1 |
| Seed 20261217 | 94 | 7 | 3 | 0 | 0 | 1 |

Gruppen (beide Seeds identisch):

| Gruppe | Methode | Fälle | bestanden | Fehler | fachlich offen |
|---|---|---:|---:|---:|---:|
| F1 | Funktion/Simulation | 32 | 28 | 4 (F1-19, F1-20, F1-23, F1-31) | 0 |
| F2 | Funktion/Simulation | 15 | 13 | 2 (F2-02, F2-14) | 0 |
| F2 | Browser (Chromium) | 15 | 14 | 1 (B-F2-05) | 0 |
| F3 | Funktion/Transport | 28 | 26 | 0 | 2 (F3-25, F3-26) |
| F4 | Altfallbewertung | 14 | 13 | 0 | 1 (F4-C14-02) |

Kompakte Ergebnisse: `ergebnisse/seed-20261216.json` und `ergebnisse/seed-20261217.json`. Keine Rohprotokolle und keine Sicherungen eingecheckt.

### Bestehende Prüfungen (F4, unverändert auf `4b94a8c`)

| Befehl | Ergebnis |
|---|---|
| `node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2f-alt` | 183 bestanden, 4 Fehler, 10 fachlich offen, 0 blockiert, 114077 ms, Exit 1 |
| `node --experimental-strip-types docs/qa/qa2b-tests/einstieg.mts --gruppe alle --seed 20261216 ...` | 112 bestanden, 6 Fehler, 2 fachlich offen, 0 blockiert, 7823 ms, Exit 1 |
| `cd app && npm test` (TZ Europe/Berlin) | Exit 0, alle Gruppen grün |
| `cd app && npm run check` | Exit 0, 0 errors, 0 warnings |
| `cd app && npm run build` | Exit 0, nur Rollup-Kommentarwarnungen zu `@__PURE__` in `dateimodus.svelte.ts` und `mitlauf.svelte.ts` |
| `cd app && npm run qa2e-personen` | mit `LEO_CHROMIUM` gesetzt Exit 0, „alle Prüfungen bestanden“; ohne Chromium-Pfad in dieser Umgebung Exit 1 beim Chromium-Start |

Der 120er-Satz aus #202 enthält auf `4b94a8c` 112 bestandene, 6 fehlerhafte und 2 offene Fälle gegen die Referenz 89/29/2: 24 alte Fehler behoben, eine neue Regression B4-10 (Geburtsdatum-Korrektur bei gleicher Kennung wird Konflikt statt Automatik), 5 unverändert fehlerhaft (B4-07, B6-03, B6-06, B6-07, B8-V7), 2 offen (B5-99, B7-01). Die 14 auffälligen Fälle aus QA 2C sind unten einzeln bewertet.

## F4: Bewertung der 14 Altfälle

Ursprünglicher Status bleibt erhalten; daneben steht der neue Nachweis. „bestanden“ unten bedeutet: der neue Nachweis erfüllt die jeweilige Sicherheits-/Bedienanforderung, auch wenn der Altfall formal weiter als Fehler oder offen geführt wird.

| Fall | Ursprünglich | Neuer Nachweis | Neuer Status |
|---|---|---|---|
| C01-01 | Fehler | 120er-Satz 112/6/2 gegen 89/29/2: 24 behoben, nur B4-10 neue Regression; B4-10 stoppt sicher, Bestätigen nur Geburtsdatum korrigiert bei p-lara (F4-C01-01). | bestanden |
| C02-29 | Fehler | Ohne Entscheidung Stopp; Entscheidung Neu legt u5999 an, p-lara behält 5101, Notiz und Note; keine dauerhafte Sperre. | bestanden |
| C02-30 | fachlich offen | Identische Daten 5101→5999: Bestätigen = ID-Wechsel, Neu = zweite Person; beide Wege erhalten Bestand, keiner still. | bestanden |
| C04-04 | fachlich offen | Klassenwechsel mit Kennung wird übernommen; ohne Kennung ordnet App weiter automatisch „dieselbe Person“ zu, fachliche Ambiguität bleibt. | fachlich offen |
| C04-06 | fachlich offen | Beide Namen geändert: automatischer Stopp; manuelle Bestätigung nur Vor-/Nachname setzt Larissa Probe-Neu, Noten/Notizen bleiben. | bestanden |
| C05-99 | fachlich offen | Echte Löschung und gekürzte Antwort äußerlich identisch; Warnung nennt 1 von 4 fehlenden Eintrag, Automatik und Nein behalten alle 4. | fachlich offen |
| C08-04 | fachlich offen | Fremde Zeile ohne ID bricht `holen` mit Schüler-ID-Meldung ab, keine Personendaten im Text, Bestand unverändert, Folgeabruf ok. | fachlich offen |
| C13-09 | Fehler | Vorname Larissa bei einseitig bekanntem Geburtstag: Stopp; manuelle Bestätigung (nur Vorname, ggf. Geburtstag ergänzt) erfolgreich, Bestand bleibt. | bestanden |
| C13-16 | Fehler | Datei-Geburtsdatum bei gleicher Kennung: Konflikt geburt statt Automatik; Bestätigen nur Geburtsdatum setzt 2009-05-06, Bestand bleibt. | bestanden |
| C13-17 | fachlich offen | WebUntis-Geburtsdatum 2008-05-06: Stopp; manuelle Bestätigung nur Geburtsdatum übernimmt 2008-05-06, Bestand bleibt. | bestanden |
| C13-19 | fachlich offen | Identische Felder für Vornamenskorrektur/Verwechslung: automatischer Stopp; Bestätigen an p-lara bzw. Neu mit neuer Nummer sicher wählbar. | bestanden |
| C13-20 | fachlich offen | Datei-ID 5101 mit Geburt 2009-05-06: Überspringen unverändert; Bestätigen nur Geburtsdatum korrigiert p-lara. | bestanden |
| C14-02 | fachlich offen | Paket E bei 13:00, Paket UE bei 12:58: Datenstatus UE bleibt, `abgerufen` geht zurück (11:58Z). | fachlich offen |
| C16-20 | fachlich offen | `lusdKonflikt.alle` liefert alle 3 Dateien/Mails; Browser B-F2-13 zeigt alle drei und nach Abwahl Datei 1 die Dateien 2 und 3; Liste enthält 9 statt 3 Zeilen (Darstellung). | bestanden |

## Befunde, zuerst falsche Personenbindungen und stille Verluste

### Befund 1 (hoch): Dieselbe Person über Dateien mit verschiedener Kennungsart wird reihenfolgeabhängig mit anderer ID und ohne LUSD gespeichert

- **Ausgangsdaten:** Eigene Welt `basisDaten()`, keine Zora vorhanden. Datei A: `Zora Zwei, 01.02.2008, KBM 26-1, LUSD L-ZWEI, zora.zwei@osz-lus.de` (ohne WebUntis-ID). Datei B: gleiche Felder, `id 5200`, ohne LUSD.
- **Schritte:** Frische Welt, Datei A und B auswählen, beide übernehmen. Vergleich mit frischer Welt, zuerst B, dann A. Zusätzlich drei Dateien (LUSD, id 5301, reine Namenszeile) in allen sechs Reihenfolgen (F1-20).
- **Soll:** Beide Reihenfolgen führen zu genau einer Person `l-L-ZWEI` mit LUSD `L-ZWEI`, Mail und Geburtstag. Bei drei Dateien immer eine Person `l-L-DREI` mit LUSD.
- **Ist:** A→B ergibt `l-L-ZWEI` mit LUSD; B→A ergibt `x-kbm_26_1-zwei-zora` ohne LUSD. Bei drei Dateien ergeben nur die Reihenfolgen 012 und 021 `l-L-DREI`, die vier übrigen `x-kbm_26_1-drei-dora` ohne LUSD. Die zweite Datei wird mit `0 zugeordnet, 0 neu` gemeldet, ihre Werte werden übernommen oder verworfen, je nachdem, wer zuerst kam.
- **Reproduktion nach Neuladen:** Der jeweils entstandene Bestand bleibt nach Speichern und Neuladen unverändert; die umgekehrte Reihenfolge erzeugt in einer neuen Sitzung erneut die andere ID und den LUSD-Verlust. Identische Wiederholung derselben Datei ist idempotent.
- **Codeposition:** `app/src/lib/stammdaten.ts:843-850` (`setzen`: übernimmt weder Vor-/Nachname noch externe Kennungen), `:858-875` (Neuanlage-Zweig sucht vorhandene Person über `findeSchueler` und fügt nur den Kurs hinzu, ohne `untisId` zu binden oder die Zeile erneut anzuwenden), `:194-225` (`kandidatenFinden`).
- **Auswirkung:** Instabile lokale IDs und fehlender LUSD behindern spätere Abgleiche und manuelle Entscheidungen; bei abweichenden Schreibvarianten drohen Doppelpersonen. Belegt durch F1-19 und F1-20 (`Fehler`).

### Befund 2 (hoch): Wiederholtes „Als andere Person anlegen“ mit freier WebUntis-Nummer erzeugt jedes Mal eine weitere Person

- **Ausgangsdaten:** `basisDaten()` mit p-lara (WebUntis 5101, LUSD L-5101, 3 Noten, Notiz, Sitzplatz). Datei: `Lara Probe, 04.03.2008, KBM 26-1, id 7777` (ohne LUSD).
- **Schritte:** Datei auswählen. Konflikt `kennung`, Kandidat p-lara. „Als andere Person anlegen“, „Übernehmen“, Speichern abwarten. Gleiche Datei erneut auswählen, wieder „Als andere Person anlegen“, „Übernehmen“. Danach neu laden. Browserfall B-F2-05, Funktionsfall F2-02.
- **Soll:** Nach der ersten Anlage existiert eine neue Person mit gebundener Kennung 7777; derselbe Import erkennt sie beim zweiten Mal und legt keine weitere Person an.
- **Ist:** Nach dem ersten Lauf: p-lara sowie `x-kbm_26_1-probe-lara` ohne untisId. Nach dem zweiten Lauf zusätzlich `x-kbm_26_1-probe-lara-2008-03-04`; drei Lara-Probe-Personen. Der Konflikt erscheint beim zweiten Mal erneut, weil die freie Nummer 7777 nirgends gespeichert wurde. Nach Neuladen bleiben alle drei Personen.
- **Codeposition:** `app/src/lib/stammdaten.ts:727-731` (Entscheidung `anderePerson` erzeugt Operation `art: 'neu'` mit `neueIdKonflikt`), `:542-554` (`neuePersonFelder` enthält kein `untisId`), `:556-565` (`neueIdKonflikt` vergibt bei belegter ID eine neue), `:866-874` (Anlegen ohne Kennungsbindung).
- **Auswirkung:** Doppelte Person mit gleichem Namen und Geburtstag, wiederholbar bei jedem Import; nachfolgende Abgleiche sehen mehrere gleiche Personen. Belegt durch F2-02 und B-F2-05 (`Fehler`).

### Befund 3 (mittel): Veraltete Dateivorschau ändert nach einem WebUntis-Abgleich still die Mitgliedschaft in einem manuellen Kurs

- **Ausgangsdaten:** `basisDaten()` mit Kursen k-eng, k-mat (WebUntis) und k-manuell (manuell). Datei: `Nina Parallel, 05.06.2008, KBM 26-1` ohne Kennung.
- **Schritte:** Dateivorschau erzeugen (3 Kurse, neu). Dann WebUntis-Abgleich mit neuer Person 5600 Nina Parallel, 05.06.2008, Klasse 61, die automatisch u5600 in k-eng und k-mat anlegt. Danach die alte Dateivorschau übernehmen (F2-14).
- **Soll:** Die alte Vorschau wird als veraltet abgewiesen oder ändert nichts; keine unbemerkte Änderung.
- **Ist:** `dateienAnwenden` meldet `zugeordnet 0, geburt 0, mail 0, neu 0`, legt keine Person an, hängt u5600 aber zusätzlich in k-manuell ein. Der Zustand ist vorher/nachher verschieden (`geaenderteKurse: ["k-manuell"]`).
- **Reproduktion nach Neuladen:** Die Kursmitgliedschaft ist gespeichert und bleibt nach Neuladen bestehen; die Datei selbst wurde nicht erneut angezeigt.
- **Codeposition:** `app/src/lib/stammdaten.ts:363-383` (`nochAktuell`: neue Person mit gleichem Namen und Geburtstag lässt die Vorschau gültig), `:866-874` (`findeSchueler` findet u5600, `kurs.schueler.push` ergänzt den manuellen Kurs).
- **Auswirkung:** Stille Änderung einer Kursbuchung trotz Nullzählern; die Lehrkraft erwartet keine Wirkung. Belegt durch F2-14 (`Fehler`).

### Befund 4 (mittel): Zwei Dateien mit verschiedener Kennungsart und widersprüchlichen Feldwerten, die zuerst gelesene Quelle gewinnt still

- **Ausgangsdaten:** `basisDaten()`. Datei A: `Quinn Quelle, 01.02.2008, KBM 26-1, LUSD L-Q, quinn.a@osz-lus.de, Geschlecht w, NTA ja`. Datei B: gleiche Person/Daten, `id 5500`, `quinn.b@osz-lus.de`, Geschlecht m, NTA nein.
- **Schritte:** Frische Welt, A und B auswählen und übernehmen; Vergleich mit frischer Welt in umgekehrter Reihenfolge (F1-31).
- **Soll:** Widersprüchliche Werte stoppen als Konflikt oder führen in beiden Reihenfolgen zum selben Ergebnis.
- **Ist:** A→B ergibt Person `l-L-Q` mit Mail a, Geschlecht w, NTA und LUSD; B→A ergibt `x-kbm_26_1-quelle-quinn` mit Mail b, Geschlecht m, ohne NTA/LUSD. In beiden Fällen meldet die zweite Datei `zugeordnet 0, neu 0`; ihre abweichenden Werte werden weder übernommen noch gemeldet.
- **Reproduktion nach Neuladen:** Das jeweilige Ergebnis bleibt gespeichert; die umgekehrte Reihenfolge erzeugt in neuer Sitzung die andere Personen-ID und die anderen Feldwerte.
- **Codeposition:** `app/src/lib/stammdaten.ts:858-875` (Neu-Zweig findet die bestehende Person und ergänzt nur den Kurs; `setzen` wird nicht erneut aufgerufen), `:577-585` (`automatischeAenderungen` nur für Treffer, nicht für diesen Pfad), `:603-630` (`automatischeDateiOps` erkennt keine feldweisen Widersprüche zwischen Dateien).
- **Auswirkung:** Stiller Verlust der zweiten Quelle und reihenfolgeabhängige Werte für Mail, Geschlecht, Nachteilsausgleich. Belegt durch F1-31 (`Fehler`).

### Befund 5 (mittel): Einzelne Vornamenskorrektur per Datei wird als Treffer gemeldet, aber still nicht übernommen

- **Ausgangsdaten:** p-lara: Lara Probe, 04.03.2008, LUSD L-5101, WebUntis 5101, Mail lara.probe@osz-lus.de. Datei: Lara-Probe-Zeile mit gleicher LUSD und gleichem Geburtstag, Vorname `Larissa`, Mail larissa.probe@osz-lus.de.
- **Schritte:** Datei prüfen, Vorschau ansehen, übernehmen (F1-23).
- **Soll:** Die legitime Namenskorrektur wird übernommen oder als Konflikt zur Entscheidung angezeigt. Ein Treffer mit 0 Konflikten darf nicht den alten Namen behalten.
- **Ist:** Vorschau: 1 Treffer, 0 Konflikte. Übernahme: `zugeordnet 1, mail 1, geburt 0, neu 0`; Mail wird larissa.probe@, Vorname bleibt Lara. Nach Neuladen bleibt der alte Name gespeichert.
- **Codeposition:** `app/src/lib/stammdaten.ts:577-585` (`automatischeAenderungen` enthält kein `vorname`/`nachname`), `:843-850` (`setzen` ändert keine Namen). Der Konfliktpfad `:588-600` könnte Namen ändern, wird hier aber nicht erreicht.
- **Auswirkung:** Lehrkraft glaubt an eine übernommene Korrektur, weil die Zählung sie bestätigt; der Name bleibt still falsch. Belegt durch F1-23 (`Fehler`).

### Befund 6 (niedrig, Darstellung): Konfliktliste zeigt bei mehreren Kursen derselben Klasse jede Datei mehrfach

- **Ausgangsdaten/Beobachtung:** Drei Dateien mit gleicher LUSD `L-3W`, drei Mails, drei Geschlechtern; Welt mit drei Kursen der Klasse KBM 26-1. Browser B-F2-13 und F4-C16-20.
- **Ist:** Der Hinweis „Abweichende Angaben zur gleichen LUSD-Kennung“ zeigt die drei Quellen vollständig und gesperrt; die Liste `konflikt.alle` enthält aber 9 Zeilen statt 3, jede Quelle dreifach (je Kursgruppe einmal). Nach Abwahl von Datei 1 zeigt die Liste Datei 2 und 3, weiter gesperrt.
- **Codeposition:** `app/src/lib/stammdaten.ts:423-429` (Einträge je Kursgruppe im `neu`-Zweig), `:458` (Deduplizierung vergleicht Objektreferenzen), Oberfläche `app/src/routes/mehr/webuntis/+page.svelte:794-796` (Ausgabe aller `konflikt.alle`).
- **Auswirkung:** Kein Datenfehler, aber erschwerte Lesbarkeit und längere Sperrmeldungen.

## Was ohne Befund geprüft wurde

- Vertauschte WebUntis-ID, LUSD, Vorname und Geburtstag zwischen Lara und Lina stoppen als Konflikt mit vollständig unverändertem Bestand, auch bei identischen Geburtstagen; Mail allein ordnet nicht zu und überträgt keine Identität; fremde Kennungen werden nicht übertragen (F1-02 bis F1-12, F1-15, F1-16).
- Lokale Person ohne Kennung wird getroffen bzw. bei WebUntis-Konflikt nur nach ausdrücklicher Entscheidung gebunden oder getrennt angelegt; absichtliche Neuanlage bleibt nach Vollabgleich getrennt; zwei neue gleiche WebUntis-Nummern nur bewusst als zwei Personen anlegbar (F1-13, F1-14, F1-29, F1-30).
- Schulwechsel warnt und verlangt ausdrückliche Bestätigung; Identitätskonflikt wird nicht durch pauschale Zustimmung beseitigt; Klassenwechsel per Datei aktualisiert Klasse und räumt nur WebUntis-Kurse auf, Noten/Notiz bleiben (F1-25 bis F1-28, F3-22).
- Bedienung: Konfliktauswahl mit mehreren Kandidaten, Feldbestätigung (nur Vorname bzw. nur Geburtsdatum bzw. nur Mail), Verwerfen, Escape, Doppelklick, Datei ersetzen, Kurs-Chip ändert Entscheidung, zwischenzeitlicher WebUntis-Abgleich macht Vorschau veraltet, Teilimport bei ungültigem letzten Datensatz verhindert (F2-01 bis F2-13, B-F2-03, B-F2-04, B-F2-06 bis B-F2-12, B-F2-14).
- Speichern und Neuladen: gespeicherte Änderungen erscheinen nach Reload identisch; sofortiges Neuladen vor dem Speichersignal verlor die Änderung in B-F2-15, hinterließ aber einen konsistenten Bestand; mit bestätigtem Speichersignal blieben die Werte erhalten.
- WebUntis-Datenverlust: Fehlzeit/Verspätung bleiben bei gleichem Termin nebeneinander; Entfernen, Kürzen von Plan/Klassenbuch, Zugang in anderem Kurs, verlorene Einträge in archivierten Kursen und fehlende Klassenleitung lösen Warnung und Prüfstopp aus; Automatik und manuelles Nein ändern nichts, manuelles Ja genau den angezeigten Umfang; Umbuchung, Status- und Minutenkorrektur laufen ohne Warnung; manuelle Einträge bleiben erhalten; Kurzabgleich an beiden Zeitgrenzen schützt Einträge davor (F3-01 bis F3-21, F3-28).
- Abruf: leere Erstantwort ohne Plan, Abbruch bei Klassenbuch, leere Schülerliste bei bekannter ID brechen ab; anschließender gültiger Abruf funktioniert; neueres Paket mit höherer Sequenz gewinnt, altes Paket wird als Prüfstopp abgewiesen; paralleler Abgleich im Tab gesperrt (F3-12 bis F3-15, F3-23, F3-24, F3-27).
- Alle F4-Nachweise mit manueller Bestätigung: Noten, Notizen, Sitzplätze und nicht geänderte Felder bleiben bei der bestehenden Person; keine Doppelperson.

## Offene fachliche Entscheidungen und technische Einschränkungen

- **C05-99 / F3-04 (Löschung oder Kürzung):** Ohne Vollständigkeitsmerkmal sind echte Löschung und unvollständige Antwort identisch. Technisch ist der Bestand durch Warnung und Prüfstopp geschützt; fachlich offen, ob eine Löschung je automatisch übernommen werden soll.
- **C08-04 / F3-14 (fremde Defektzeile):** Eine fremde Zeile ohne Schüler-ID blockiert den gesamten Abruf; kein Datenverlust, keine Personendaten im Fehler. Offen, ob solche Zeilen verfügbarkeitsseitig gefiltert werden dürfen.
- **C04-04 (Klassenwechsel ohne Kennung):** Gleiche Person mit neuem Klassenname wird ohne Kennung automatisch als dieselbe Person behandelt. Mit LUSD/ID eindeutig; ohne Kennung bleibt die Annahme fachlich offen.
- **C02-30 / C13-19 (gleiche Eingaben, zwei Ursachen):** ID-Wechsel bzw. Namenskorrektur und zweite Person sind äußerlich nicht unterscheidbar. Bedienbar über ausdrückliche Entscheidung (Bestätigen vs. Neu); die fachliche Ambiguität bleibt.
- **C14-02 / F3-25 (Zeitrücksprung):** `einstellungen.untis.abgerufen` wird aus der lokalen Uhr gesetzt (`app/src/lib/untisimport/zusammenfuehren.ts:412`) und kann bei rückwärts laufender Uhr zurückgehen; der Datenstand ist über die Sequenz geschützt. Offen, ob der Zeitstempel monoton bleiben soll.
- **F3-26 (WeakMap nach Klon):** `letzterErfolg` ist eine WeakMap am Datenobjekt (`zusammenfuehren.ts:34-36`, `:429`); ein künstlich geklontes Datenobjekt mit altem Paket verliert den Schutz. Über die Ein-Fenster-UI ist das nicht erreichbar, weil ein alter Paketstand nach Neuladen nicht existiert und parallele Abrufe gesperrt sind (F3-27). Technische Einschränkung, kein UI-Befund.
- **F1-17 (zwei LUSD für gleiche Merkmale):** Die Regel „anderer LUSD-Code = andere Person“ erzeugt zwei getrennte Personen. Keine stille Zusammenführung; fachlich zu bestätigen, ob dies immer gewünscht ist.

## Abschlussbewertung

Der Dateiimport und der WebUntis-Abgleich sind auf `4b94a8c` nicht für echte Schuldaten freizugeben. Fünf Befunde betreffen Identität, Doppelpersonen, stillen Verlust, stille Kursänderung und stille Namenskorrektur; hinzu kommt ein Darstellungsproblem der Konfliktliste. Gleichzeitig bestehen die Schutzmechanismen für vertauschte Kennungen, Geburtstags- und Namenskonflikte, Warnungen bei Datenverlust, Kurzabgleich, Archiv und manuelle Einträge sowie die manuellen Bestätigungswege. Keine Produktänderung, kein Merge, kein Deployment. Der Entwurfs-PR dient der Übergabe an Codex zur Entscheidung und Behebung.
