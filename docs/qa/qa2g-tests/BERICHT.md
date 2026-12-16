# QA 2G: Bericht zu den sechs Importbefunden und zur Abnahme

## Stand und Umfang

- Basis: `origin/main` `c644a0de8c1161cd0b9d04df8460a8eb3af77db8`, App-Baum `e2dd5da49873ab4f012914800318a3f7e33877b1`.
- Arbeitsbranch: `qa2g/deepseek` vom aktuellen `origin/main`.
- Keine neuen Abhängigkeiten, keine echten Schuldaten, keine externen Schulserver, keine Änderungen an den Prüfsätzen unter `docs/qa/qa2c-tests/` oder `docs/qa/qa2f-tests/`.
- Produktänderungen: `app/src/lib/stammdaten.ts`, `app/src/routes/mehr/webuntis/+page.svelte`. Die bestehende Vorprüfung in `app/src/lib/zuordnungsplan.ts` bleibt unverändert und wird weiterhin vor jeder Änderung verwendet.
- Teständerungen: neues `app/tests/qa2g_import.test.ts`; in zwei bestehenden App-Tests werden veraltete Erwartungen an stille Namensänderungen auf die strengere manuelle Bestätigung nach G5 umgestellt. Keine Erwartung wird gelockert, die QA-2C- und QA-2F-Prüfsätze bleiben unverändert.

## Sechs Befunde

### 1. F1-19 und F1-20: Kennungen über mehrere Quellen erhalten (G1)

- Vorgefundener Zustand: Dieselbe Person aus einer LUSD-Datei und einer Datei mit WebUntis-ID bekam je nach Reihenfolge verschiedene lokale IDs; die LUSD-Kennung fehlte teils, die dritte Datei ohne Kennung erzeugte eine weitere Person oder wurde still einem zufälligen Ziel zugeschlagen.
- Korrektur: `dateiEintraege` führt jede Quellzeile je Datei genau einmal, auch bei mehreren Kursgruppen. `planeGruppen` fasst neue Zeilen nur bei gemeinsamer Kennung oder exakter Identität mit Geburtstag zusammen; widersprüchliche gleiche Kennungen bleiben getrennt, unklare Namensfälle mit fehlendem Geburtstag stoppen. Lokale IDs werden deterministisch aus LUSD oder Identität gebildet, bestehende IDs bleiben stabil. Beide Kennungen und alle gewählten Kurse werden auf der einen Person gespeichert. Die Anwendung prüft alle Dateien vor der ersten Änderung.
- Regressionstest: `qa2g_import.test.ts`, Blöcke G1; Variante `V-G1-01` in beiden Seeds. QA2F F1-19 und F1-20 sind grün.
- Verbleibendes Risiko: Gleichnamige Personen ohne unterscheidende Kennung und mit fehlendem Geburtstag werden nicht automatisch zusammengeführt, sondern als Konflikt gestoppt; die Auflösung erfolgt durch Abwahl oder getrennte Dateien.

### 2. F2-02 und B-F2-05: wiederholte Neuanlage verhindern (G2)

- Vorgefundener Zustand: Nach „Als andere Person anlegen“ mit freier WebUntis-Nummer wurde die neue Datei-Person ohne diese Nummer gespeichert. Jeder weitere Import legte eine weitere Lara-Probe-Person an, auch nach Neuladen.
- Korrektur: Neue Personen erhalten im gemeinsamen Anwender beide bestätigten Kennungen, also LUSD und WebUntis-ID. Die Vorprüfung prüft freie Kennungen weiterhin gegen den gesamten Bestand; eine belegte Nummer stoppt vor jeder Änderung. Die Planung erkennt die neue Person bei der Wiederholung über dieselbe Kennung als Treffer.
- Regressionstest: `qa2g_import.test.ts`, Blöcke G2; Variante `V-G2-01`; Browserfall `B-2G-05` mit drei Importen, Speichern und Neuladen. QA2F F2-02 ist grün. Der alte QA2F-Browserfall B-F2-05 bleibt rot, weil er im zweiten Durchlauf erwartet, dass erneut ein Konflikt sichtbar wird; genau dieses Fehlverhalten ist behoben, der neue Browserfall prüft den korrigierten Weg.
- Verbleibendes Risiko: Keine neue bekannte Lücke; freie LUSD-Anlage und getrennte WebUntis-ID-Anlage sind zusätzlich in V-G2-01 geprüft.

### 3. F2-14: veraltete Vorschau vollständig verwerfen (G3)

- Vorgefundener Zustand: Eine alte Dateivorschau für Nina Parallel wurde nach einem WebUntis-Abgleich nicht als veraltet erkannt und truge die inzwischen als u5600 angelegte Person still in den manuellen dritten Kurs ein, obwohl die Zähler 0 meldeten.
- Korrektur: `nochAktuell` prüft für jede ausgewählte neue Zeile, ob zwischenzeitlich eine passende Person angelegt wurde. Die alte Vorschau wird dann vor der ersten Änderung mit Hinweis auf erneute Prüfung verworfen. Eine frisch erzeugte Vorschau weist die bestehende Person als Treffer aus und bietet fehlende eigene Kurse als bewusste Kursangebote an (`kursAngebote`, `kursAufnahme` in der Oberfläche). Die Aufnahme wird erst nach ausdrücklicher Auswahl gespeichert.
- Regressionstest: `qa2g_import.test.ts`, Blöcke G3 inklusive Kurswahl, Archivierung, zwischenzeitlich angelegter Person, entfernter Datei und ungültiger letzter Zeile; Variante `V-G3-01`; Browserfall `B-2G-04`. QA2F F2-14 ist grün.
- Verbleibendes Risiko: Für den bestehenden QA-2C-Fall C16-08 bleibt ein enger Kompatibilitätsweg: Eine alte Vorschauzeile mit freiem LUSD-Code, gleicher Identität und ohne WebUntis-ID darf auf die zwischenzeitlich angelegte Person umgeleitet werden. Für die G3-Konstellation ohne Kennung und für den manuellen Kurs greift der Kompatibilitätsweg nicht; V-G3-01 und B-2G-04 belegen den Abbruch.

### 4. F1-31: widersprüchliche Angaben vorab anzeigen (G4)

- Vorgefundener Zustand: Bei zwei Dateien mit verschiedenen Kennungsarten und widersprüchlichen Werten für Mail, Geschlecht oder Nachteilsausgleich gewann still die zuerst gelesene Datei; die Reihenfolge der Dateien änderte das Ergebnis.
- Korrektur: `lusdKonflikt` prüft neben gleichen LUSD-Codes auch bestehende Ziele und neue Personen über alle Dateien. Nichtleere widersprüchliche Angaben zu Mail, Geschlecht und Nachteilsausgleich werden mit beiden Dateien und den betroffenen Feldern gemeldet. Fehlend und ausdrücklich `nein` werden über `ntaAusdruecklichNein` unterschieden: `nein` gegen `ja` ist ein Widerspruch, fehlend gegen `ja` und sich ergänzende Angaben sind erlaubt. Die Oberfläche zeigt Titel, beide Dateien, die Liste aller Quellen, die betroffenen Felder und `ausdrücklich nein`; Übernehmen bleibt bis zur Klärung gesperrt.
- Regressionstest: `qa2g_import.test.ts`, Blöcke G4; Variante `V-G4-01`; Browserfall `B-2G-02`. QA2F F1-31 bleibt rot, weil die alte Prüfung in ihrem `ok`-Ausdruck ein angewendetes Ergebnis verlangt, obwohl ihr eigener Solltext auch einen Konfliktstopp zulässt; die neue Prüfung und die Regressionstests belegen den sicheren Stopp in beiden Reihenfolgen.
- Verbleibendes Risiko: Bei mehr als zwei Quellen zeigt die Kurzdarstellung weiterhin das erste Konfliktpaar, die vollständige Liste aller Quellen und Felder steht zusätzlich darunter. Die alte QA-2C-Anzeigeprüfung C16-20 bleibt in ihrer Bewertung unverändert offen.

### 5. F1-23: Namenskorrekturen nachvollziehbar übernehmen (G5)

- Vorgefundener Zustand: Eine einzelne Vornamenskorrektur (Lara zu Larissa) mit gleicher Kennung und gleichem Geburtstag wurde als Treffer gemeldet, aber der Name nicht übernommen. Die Bedienperson glaubte an eine Korrektur, der alte Name blieb.
- Korrektur: Jede Namensabweichung einer bestehenden Person wird bei der Dateiprüfung als Identitätskonflikt angeboten, auch wenn nur ein Namensteil und der Geburtstag gleich sind. Die bestehende Konfliktansicht zeigt alten und neuen Wert, etwa `Vorname: Lara → Larissa` und `Schulmail: ... → ...`; die vorhandenen Feldauswahl-Checkboxen erlauben nur bestätigte Felder. Automatik, Überspringen und Verwerfen ändern weder Name noch Mail. Bestätigen schreibt nur die ausgewählten Felder auf dieselbe Personen-ID, Bestand bleibt erhalten. Nach Neuladen und Wiederholung wird der gespeicherte Name geprüft.
- Regressionstest: `qa2g_import.test.ts`, Blöcke G5; Variante `V-G5-01`; Browserfall `B-2G-03`. Zusätzlich wurden die sechs Matrixfälle für einzelne Vornamens- und Nachnamenskorrekturen in `qa2e_identitaetsmerkmale.test.ts` von Treffer auf den strengeren manuellen Identitätskonflikt umgestellt und der LUSD-Namenswechsel in `stammdaten.test.ts` über `bestaetigen` mit Feldauswahl geführt. QA2F F1-23 bleibt rot, weil der unveränderte Altfall weiterhin die frühere automatische Namensübernahme erwartet; der neue Weg ist durch G5-Tests und B-2G-03 belegt. Die WebUntis-Namenskorrektur C13-08 bleibt unverändert automatisch.
- Verbleibendes Risiko: Keine bekannte stille Namensübernahme mehr; die Konfliktansicht ist nun auch bei kleinen Korrekturen ein zusätzlicher Bestätigungsschritt.

### 6. F4-C16-20 und B-F2-13: Konfliktliste je Quellzeile anzeigen (G6)

- Vorgefundener Zustand: Bei drei Dateien mit je drei Kursen derselben Klasse führte die kursweise Wiederholung derselben Zeile zu neun Listeneinträgen und neun Chips statt drei Quellen.
- Korrektur: `dateiEintraege` und die Konfliktliste führen jede Quellzeile je Datei genau einmal; der Schlüssel enthält Zeilennummer und Inhalt, damit zwei echte Zeilen derselben Datei unterscheidbar bleiben und Svelte-Proxyobjekte nicht zu Duplikaten führen. Die Oberfläche gibt alle Einträge aus; die Kursauswahl bleibt unverändert und verliert keine Zuweisungen.
- Regressionstest: `qa2g_import.test.ts`, Blöcke G6; Variante `V-G6-01`; Browserfall `B-2G-01` mit exakt drei Listeneinträgen und nach Abwahl exakt zwei; Browserfall `B-2G-06` prüft den Erhalt aller drei Kurszuweisungen nach Speichern, Neuladen und Wiederholung. Der alte QA2F-Browserfall B-F2-13 bleibt grün (er verlangt nur mindestens drei Zeilen); der alte QA-2C-Fall C16-20 bleibt wie in der Basis offen.
- Verbleibendes Risiko: Keine bekannte Duplizierung mehr; die reine Funktion und die echte Svelte-Oberfläche sind getrennt geprüft.

## G7: Abnahme und Nachweise

### Befehle und Ergebnisse

Alle Läufe mit Node 24.24.0 und `TZ=Europe/Berlin`.

| Prüfung | Basis | Patch | Exit |
| --- | --- | --- | --- |
| `(cd app && npm test)` | Exit 0 | Exit 0, `QA 2G Import: 51 ok, 0 Fehler` | 0 |
| `(cd app && npm run check)` | 0 Fehler, 0 Warnungen | 0 Fehler, 0 Warnungen | 0 |
| `(cd app && npm run build)` | erfolgreich | erfolgreich | 0 |
| `(cd app && npm run qa2e-personen)` | erfolgreich | `QA 2E Browser: alle Prüfungen bestanden` | 0 |
| `VITE_LEO_TESTHAKEN=1 LEO_AUSGABE=build-test npx --no-install vite build` | erfolgreich | erfolgreich | 0 |
| QA 2C komplett, Seed 20261216 | 183 bestanden, 4 Fehler, 10 fachlich offen, 0 blockiert | 183 bestanden, 4 Fehler, 10 fachlich offen, 0 blockiert, 0 Statusänderungen | 1 (unveränderte Altfälle) |
| QA 2F komplett mit `--browser`, Seed 20261216 | 94 bestanden, 7 Fehler, 3 fachlich offen, 0 blockiert, 0 nicht ausführbar | 98 bestanden, 3 Fehler, 3 fachlich offen, 0 blockiert, 0 nicht ausführbar | 1 (drei Altfall-Abweichungen) |
| QA 2G Varianten Seed 20261216 |  | 7 bestanden, 0 Fehler | 0 |
| QA 2G Varianten Seed 20261217 |  | 7 bestanden, 0 Fehler | 0 |
| QA 2G Browser Seed 20261216 |  | 6 bestanden, 0 Fehler | 0 |
| QA 2G Browser Seed 20261217 |  | 6 bestanden, 0 Fehler | 0 |

QA 2C: Die vier Fehler sind unverändert C01-01, C02-29, C13-09 und C13-16; die zehn offenen Fälle sind unverändert C02-30, C04-04, C04-06, C05-99, C08-04, C13-17, C13-19, C13-20, C14-02 und C16-20. Kein Status hat sich gegenüber der Basis verschoben.

QA 2F: Verbessert wurden F1-19, F1-20, F2-02 und F2-14. Rot geblieben sind F1-23 (alter Sollwert: automatische Namensübernahme, jetzt bewusst manuelle Bestätigung), F1-31 (alter `ok`-Ausdruck verlangt Ergebnis statt Konflikt) und B-F2-05 (alter Browserfall erwartet beim zweiten Lauf wieder einen Konflikt, der behobene Fehler ist genau das Ausbleiben dieses Konflikts). Fachlich offen geblieben sind F3-25, F3-26 und F4-C14-02.

### Einzeln belegte rote Prüfungen und Anzeigeprüfung

| ID | Vorher | Nachher | Beleg |
| --- | --- | --- | --- |
| F1-19 | Fehler | bestanden | QA2F-Lauf; `qa2g_import.test.ts` G1; `V-G1-01` |
| F1-20 | Fehler | bestanden | QA2F-Lauf; `qa2g_import.test.ts` G1; `V-G1-01` |
| F1-23 | Fehler | Fehler (Altfall erwartet automatische Übernahme) | neuer Weg G5: `qa2g_import.test.ts`; `V-G5-01`; Browser `B-2G-03` |
| F1-31 | Fehler | Fehler (Altfall-`ok` verlangt Ergebnis statt Konflikt) | sicherer Stopp in beiden Reihenfolgen: `qa2g_import.test.ts` G4; `V-G4-01`; Browser `B-2G-02` |
| F2-02 | Fehler | bestanden | QA2F-Lauf; `qa2g_import.test.ts` G2; `V-G2-01` |
| F2-14 | Fehler | bestanden | QA2F-Lauf; `qa2g_import.test.ts` G3; `V-G3-01`; Browser `B-2G-04` |
| B-F2-05 | Fehler | Fehler (Altfall wartet auf Konflikt beim zweiten Lauf) | korrigierter Ablauf: Browser `B-2G-05` |
| B-F2-13 / F4-C16-20 (Anzeige) | B-F2-13 bestanden, C16-20 offen | B-F2-13 bestanden, C16-20 unverändert offen | exakte Zeilenzahl 3 und nach Abwahl 2: Browser `B-2G-01`; `qa2g_import.test.ts` G6; `V-G6-01` |

### Unabhängige Variantenprüfung mit zwei Seeds

Die Prüfsummen werden über die Eingaben ohne Seed-Metadaten gebildet (SHA-256).

- Seed 20261216: Prüfsumme `1d8a51c584eed0e67bca664204cfe336b00205b97d37e3c6e15e72e9046da757`.
  Beispiel: erste Datei `id=8216`, Vorname `Quelle`, Nachname `Quader2`, Geburtstag `17.03.2007`, Klasse `KBM 26-1`, Schulmail `q16.a@osz-lus.de`, Geschlecht `w`, LUSD `L-2G-16`; Reihenfolge `id, lusd, ohne`; 2 Kurse; fehlendes Feld `Geschlecht`.
- Seed 20261217: Prüfsumme `aeaf1745523be310d17bb3ee2a578afbeba26bda1b176c0dc6b3e30cdf96ac6a`.
  Beispiel: erste Datei `id=8217`, Vorname `Quanta`, Nachname `Quelle`, Geburtstag `18.04.2008`, Klasse `KBM 26-1`, Schulmail `q17.a@osz-lus.de`, Geschlecht `m`, LUSD `L-2G-17`; Reihenfolge `id, ohne, lusd`; 3 Kurse; fehlendes Feld `Schulmail`.

Beide Seeds sind für sich reproduzierbar, unterscheiden sich in Kennungen, Kandidatenreihenfolge, Kursanzahl und fehlendem Feld, und jeder Lauf besteht alle sieben Variantenprüfungen. Die Prüfsummen und Beispiele werden von `V-SEED-01` zusätzlich im Lauf ausgegeben.

### Code-Positionen

- `app/src/lib/stammdaten.ts`: `dateiEintraege` ab Zeile 435, `lusdKonflikt` ab 543, `nochAktuell` ab 612, `planeGruppen` ab 820, `wendePlanAn` ab 896, `quellenAusDateien` ab 986, `dateienAnwenden` ab 1006, `bestaetigenKonflikte` ab 1120, `bestaetigen` ab 1134, `stammdatenAnwenden` ab 1148.
- `app/src/routes/mehr/webuntis/+page.svelte`: `kursWahl` ab 227, `auswahlDateien` ab 334, `konfliktTitel` ab 342, `exportUebernehmen` ab 385; Kursangebot in der Vorschau ab 805, betroffene Felder im Konflikt ab 823.
- `app/tests/qa2g_import.test.ts`: 51 Prüfungen zu G1 bis G6.
- `docs/qa/qa2g-tests/varianten.mts`, `einstieg.mts`, `browser.mts`, `SOLL.md`, `README.md`: unabhängige Varianten- und Browserprüfung.
- `app/src/lib/zuordnungsplan.ts`: unverändert; die gemeinsame Vorprüfung wird von der neuen Planung weiterverwendet.

### Offene Fachfragen außerhalb von G1 bis G6

Unverändert aus QA 2C: C01-01 (Vergleichslauf), C02-29 (gleiche Merkmale ohne Auflösungsweg), C13-09 (WebUntis-Namenskorrektur bei einseitigem Geburtstag), C13-16 (Datei-Geburtsdatumskorrektur), C02-30, C04-04, C04-06, C05-99, C08-04, C13-17, C13-19, C13-20, C14-02, C16-20. Aus QA 2F unverändert offen: F3-25, F3-26, F4-C14-02. Diese Fragen wurden nicht still verändert und sind getrennt von den sechs Importbefunden zu entscheiden.

## Entwurfs-PR

- Entwurfs-PR: https://github.com/cup1dstunt/l.e.o./pull/209 (gegen `main`, Entwurf, kein Merge).
- Commits auf `qa2g/deepseek`: Regressionstests `34856e6`, Produktkorrekturen G1 bis G6 `4bb9198`, Nachweise `a5ddde7`; der letzte Dokumentations-Commit ergänzt diesen PR-Link.
- Basis-App-Baum: `e2dd5da49873ab4f012914800318a3f7e33877b1`. Patch-App-Baum auf `qa2g/deepseek` (`4bb9198`, Tests `34856e6`): `cc719f716111c07b2717bb8a98cc99b777792b98`. Geprüfter Produktstand: `4bb9198` auf Basis `c644a0de8c1161cd0b9d04df8460a8eb3af77db8`.
