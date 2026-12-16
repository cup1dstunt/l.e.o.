# QA 2A DeepSeek: Bericht zu den unabhängigen Importtests

Auftrag: `docs/qa/QA2A-DeepSeek.md` in `cup1dstunt/l.e.o.` vollständig bearbeiten. Getestet wurden `holen`, `geprueftUebernehmen` und die direkte Übernahme aus `app/src/lib/untisimport/` mit einer eigenen, deterministischen Schulwelt und einer eigenen Sitzungssimulation. Es wurden keine Produktdateien geändert.

## 1. Ausgangslage, SHAs und Befehle

| Arbeitskopie | Commit | Ergebnis |
|---|---|---|
| `main` | `43e9e1f6496f8bf0c8602998af93b7984afc57b3` | enthält den Patch bereits über PR #198, danach PR #199 mit dem Claude-Review |
| `codex/qa2a-webuntis-ids` | `2b2981826708382622870d2f92fc26a8d2528c2e` | Prüfcommit, Produktcode identisch zu `main` |
| vor dem Patch | `e6dc38a30df49e0548d3878f1264ae24020eb7b0` | Vergleichsstand für verbesserte, unveränderte und verschlechterte Fälle |

Node v24.21.0, Zeitzone `Europe/Berlin` (CET), 16.12.2026. Befehle jeweils aus dem Repo-Wurzelverzeichnis:

```bash
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2a-tests/id-regression.mts
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2a-tests/risiken-last.mts
```

Beide Befehle liefern bei jeder verletzten Zusicherung Exit-Status `1`. Die gespeicherten Protokolle liegen unter `docs/qa/qa2a-tests/ergebnisse/`. Die Sollwerte wurden vor dem Lesen des Patches aus der Auftragsbeschreibung und der eigenen Schulwelt abgeleitet. Die Schulwelt importiert keinen Produktivcode; nur die zu prüfenden Funktionen und `beispielDaten` für den vollständigen Ausgangszustand werden aufgerufen. Es gibt keine Netzaufrufe, keine echten Konten, keine echten Schülerdaten und keine neuen Abhängigkeiten.

## 2. Ergebnis in Zahlen

| Lauf | `main` / Prüfbranch | vor dem Patch |
|---|---|---|
| ID-Regression | 120 ok, 3 Fehler | 41 ok, 82 Fehler |
| Offene Risiken und Kontrollfälle | 9 ok, 7 Fehler | 9 ok, 7 Fehler |
| Last und Abnahme | 8 ok, 0 Fehler | 7 ok, 1 Fehler |
| Gesamt verletzte Zusicherungen | 7 | 8 |

Lastzählung: **30 vollständige Importläufe**, **1.000 kleinere Funktionstests**, zusammen **1.030 Varianten** mit Startwert `20261216`. Darunter 351 Varianten mit Halbjahreswechsel und 350 mit Berliner Zeitumstellung. Der zweite Befehl lief in etwa 2 Sekunden, der erste deutlich unter einer Sekunde. Es gab keinen Zeitabbruch und keinen ausgelassenen Rest.

## 3. Was der Patch verbessert

Der Patch (`schuelerids.ts`, Prüfung in `abruf.ts:343-350` und `zusammenfuehren.ts:155-171`) schließt die alten ID-Lücken:

- **Behoben:** fehlende, leere, negative, nicht ganzzahlige, unsichere und als Boolean oder Liste gelieferte IDs in `getStudents` stoppen `holen` vor jedem Index. Die Meldung ist verständlich und enthält keine Namen, Geburtstage oder Kennungen.
- **Behoben:** doppelte IDs in `getStudents`, auch Zahl und Text gemischt und in verschiedener Zeilenreihenfolge, stoppen mit eigener Meldung.
- **Behoben:** dezimale Text-IDs wie `"10051"` werden in positive Zahlen umgewandelt; gleiche Namen bei verschiedenen IDs bleiben getrennt; Wiederholung und Wiederanlauf funktionieren.
- **Behoben:** die direkte Übernahme und `geprueftUebernehmen` prüfen das Paket und den lokalen Bestand vor der ersten Änderung. Fehlende, doppelte, lokal doppelte oder durch eine belegte lokale Kennung kollidierende IDs lassen den vollständigen Ausgangsstand unverändert, auch bei tief gefrorenem Bestand und auch mit Zustimmung in einem Bestätigungsdialog.
- **Behoben:** Ein ungültiger oder doppelter Schlüssel in `getStudents` ordnet keine Fehlzeit falsch zu; ein kollidierender Schlüssel führt zu `unklar` statt zu einer willkürlichen Person.
- **Verbessert im Vergleich zum Altstand:** Die Lastvariante mit ungültigen IDs (`L-03`) scheitert vor dem Patch, nach dem Patch besteht sie. Die ID-02/03/04/05-Prüfungen und die alten Befunde DS-01 und DS-04 sind damit abgedeckt.

## 4. Fehlgeschlagene Zusicherungen nach dem Patch

### 4.1 ID-06: Ungültige oder doppelte ID im Klassenbericht wird still verworfen (Altlast, unverändert)

- **Dateistelle:** `app/src/lib/untisimport/abruf.ts:395-396`. Die neue Prüfung sitzt nur bei `getStudents` (`abruf.ts:343-350`), nicht bei den Zeilen aus `reports.do`.
- **Minimaler Fall:** Eigene Klasse `BFS 26-1` mit 20 Personen, gültiger Stundenplan. Der Klassenbericht enthält die erste Zeile doppelt oder eine Zeile mit leerer ID. Danach `holen` aufrufen.
- **Soll:** Der Bericht mit ungültiger oder doppelter ID wird nicht still verworfen. Entweder bricht der Abruf mit einer verständlichen Meldung ab, oder das Problem wird gemeldet und der wirksame Bericht bleibt erhalten.
- **Ist:** Kein Fehler. `p.stammdaten` enthält den Bericht der Klasse nicht mehr (`Bericht=false`). `datencheck` meldet keine Warnung; der Import läuft weiter. Die Kursliste bleibt in diesem Fall zufällig auf dem alten Stand, weil `klasseSicher` die Entfernung verhindert. Die zugehörige Information im Bericht fehlt jedoch ohne Hinweis.
- **Auswirkung:** Klassenlisten und Geburtsdaten aus dem Bericht fehlen still. Bei vollständigem Abgleich kann die Klassenliste unvollständig bleiben; eine Rückfrage gibt es nicht. Das ist der alte DS-12/DS-13-Pfad und durch den Patch nicht geschlossen.
- **Regressionstest:** `id-regression.mts`, Prüfungen `ID-06` (zwei Fälle: doppelt, leer) und der Gegenfall mit bestehendem Bestand. Der Gegenfall zeigt, dass die Kursliste in diesem Aufbau nicht kleiner wird, der Bericht aber trotzdem fehlt.

### 4.2 ID-07: Ungültige ID einer fremden Klasse sperrt den gesamten Import (neu durch den Patch, unnötige Sperre)

- **Dateistelle:** `app/src/lib/untisimport/abruf.ts:343-350`. Die Prüfung läuft über alle Zeilen von `getStudents`, bevor die eigenen Klassen herausgefiltert werden. Der Kommentar direkt darüber sagt, dass der Rest der Schule danach verworfen wird.
- **Minimaler Fall:** 500 Personen in `getStudents`, eigene Klassen mit 80 aktiven Personen, dazu eine fremde Person aus einer nicht unterrichteten Klasse (z.B. `BFS 26-6`). Bei dieser fremden Zeile fehlt `id`, alle eigenen Zeilen sind gültig. Danach `holen` aufrufen.
- **Soll:** Der eigene Import läuft mit den 80 eigenen Personen durch, weil die fremde Zeile weder im Plan noch im Bericht noch im Klassenbuch der eigenen Klassen vorkommt. Die fremde Zeile darf gemeldet werden, aber nicht den eigenen Abgleich sperren.
- **Ist:** `holen` wirft `Abgleich gestoppt. Eine Schüler-ID fehlt oder ist ungültig. Bitte die Schülerliste prüfen.` Der eigene Import wird nicht geliefert. In der Lastprüfung blockierten 74 von 74 Varianten mit ungültiger fremder Zeile den Lauf (`FREMDSPERREN=74`, `FREMD_DURCHGELAUFEN=0`).
- **Auswirkung:** Eine einzelne fehlerhafte Zeile irgendeiner Klasse der Schule verhindert den WebUntis-Abgleich der Lehrkraft. Es entsteht kein Datenverlust und keine falsche Zuordnung, aber eine unnötige Sperre des Kernablaufs, die sich ohne Kenntnis der fremden Klasse nicht beheben lässt.
- **Einordnung:** Im Vergleich zum Altstand vor dem Patch ist das eine Verschlechterung der Verfügbarkeit, keine Datenverlust-Regression. Die Aussage setzt voraus, dass `getStudents` die ganze Schule liefert, wie es der Produktkommentar beschreibt. Wenn WebUntis nur die eigenen Klassen liefert, ist der Fall praktisch nicht erreichbar; ohne echten Zugang ist das nicht entscheidbar.
- **Regressionstest:** `id-regression.mts`, Prüfung `ID-07`; `last.mts`, Zähler `FREMDSPERREN` in `L-03`.

## 5. Offene Fälle DS-02/03/05/06/07/17 und leere Erstsynchronisation (unverändert fehlgeschlagen)

Alle diese Fälle scheitern vor und nach dem Patch identisch. Der Patch ändert an ihnen nichts.

### DS-02: Gekürztes Klassenbuch ersetzt still den letzten Stand (R-02)

- **Minimaler Fall:** Ausgangsstand mit 15 WebUntis-Fehlzeiten. Klassenbuchantwort mit 12 gültigen Zeilen, drei Zeilen fehlen (20 Prozent). `holen`, `datencheck` und `geprueftUebernehmen` ohne Rückfrage.
- **Soll:** Warnung oder `Pruefstopp`, oder die drei alten Zeilen bleiben erhalten, solange die Antwort nicht ausdrücklich vollständig ist.
- **Ist:** `datencheck.warnungen = []`, kein Stopp, danach sind nur noch 12 Fehlzeiten vorhanden. Die drei Zeilen sind verschwunden.
- **Auswirkung:** Unbemerkter Verlust von Fehlzeiten und Status; Quoten werden zu gut. Die Schwelle in `datencheck.ts:10-12` verlangt mindestens 3 fehlende bei mindestens 25 Prozent, 3 von 15 sind 20 Prozent.
- **Regressionstest:** `risiken.mts`, `R-02`.

### DS-03: Identitätswechsel auf derselben ID erbt Geburtstag und lokale Note (R-03)

- **Minimaler Fall:** Person 10051 hat bestätigtes Geburtsdatum `2008-05-06` und lokale Note `7` in Englisch. Neue Welt hat auf derselben ID eine Person `Neue Person` mit leerem Geburtsdatum. Import ohne Rückfrage.
- **Soll:** Identitätswechsel wird erkannt und gemeldet, oder die neue Person übernimmt weder das alte Geburtsdatum noch die alte Note.
- **Ist:** Name wird auf `Neue Person` geändert, `geburt` bleibt `2008-05-06`, die Note `7` bleibt an derselben lokalen Person, `warnungen = []`.
- **Auswirkung:** Falsches Geburtsdatum und fremde Note bei einer Person; Verstoß gegen die Vorgabe, bestätigte Geburtsdaten nicht einer anderen Person zuzuordnen. Die Kontrollfälle zeigen, dass eine reine Namenskorrektur korrekt übernommen und ein fehlendes Geburtsdatum nicht gelöscht wird (`K-03`, `K-04`).
- **Regressionstest:** `risiken.mts`, `R-03`, Kontrollen `K-03` und `K-04`.

### DS-05: Geänderte WebUntis-ID erzeugt doppelte Person und getrennte Noten (R-05)

- **Minimaler Fall:** Person 10051 mit lokaler Note `7` in Englisch erhält in der neuen Welt die ID `990005`, gleicher Name und gleiches Geburtsdatum, Bericht und `getStudents` tragen die neue ID.
- **Soll:** Wechsel wird erkannt und gemeldet oder die Identität wird eindeutig migriert; im Kurs steht genau eine Person mit der lokalen Note.
- **Ist:** Alte Person `u10051` und neue Person `u990005` stehen beide im Kurs (`imKursIds = ["u10051", "u990005"]`, `beideImKurs = true`), die alte Note bleibt bei `u10051`, `warnungen = []`.
- **Auswirkung:** Doppelte Person, getrennte Noten und Fehlzeiten, alte ID bleibt als Waise im Bestand.
- **Regressionstest:** `risiken.mts`, `R-05`.

### DS-06: Gekürzter Stundenplan verkürzt die geplante Basis still (R-06)

- **Minimaler Fall:** Ausgangsstand mit vollem Plan. Neue Planantwort endet am 30.11.2026; alle Kurse haben weiterhin mindestens drei Stunden. Import ohne Rückfrage.
- **Soll:** Warnung oder `Pruefstopp`, oder die alten zukünftigen Termine bleiben erhalten.
- **Ist:** `warnungen = []`, kein Stopp. Die geplanten Einheiten je Kurs sinken von 38 auf 24 oder 25, zukünftige Termine sind weg (`zukunftWeg = true`).
- **Auswirkung:** Geplante Stunden, Spielraum und Hochrechnung werden zu klein; die Quote wirkt besser oder schlechter als tatsächlich, ohne Hinweis.
- **Regressionstest:** `risiken.mts`, `R-06`.

### DS-07: Leerer Stundenplan beim ersten Import wird als Erfolg verbucht (R-07)

- **Minimaler Fall:** Frische Beispieldaten, `getTimetable` liefert `[]`, Schülerliste vorhanden, Klassenbuch leer, erster Import.
- **Soll:** Fehler, bisheriger Stand bleibt, `vollAbgerufen` wird nicht gesetzt.
- **Ist:** Kein Fehler, `kurse = 0`, Beispielklassen werden entfernt, `vollAbgerufen` ist gesetzt.
- **Auswirkung:** Leere App nach scheinbar erfolgreichem Abgleich; der automatische Abgleich hält den Tag für erledigt.
- **Regressionstest:** `risiken.mts`, `R-07`.

### R-07b: Leere Erstsynchronisation mit gültigem Plan, aber leerer Schülerliste (unverändert fehlgeschlagen)

- **Minimaler Fall:** Frische Beispieldaten, gültiger Plan, `getStudents = []`, leerer Bericht, leereres Klassenbuch, erster Import.
- **Soll:** Abbruch ohne Schreibzugriff.
- **Ist:** Kein Fehler, acht Kurse mit 0 Schülern, Beispieldaten entfernt, `vollAbgerufen` gesetzt.
- **Auswirkung:** Eine leere Erstsynchronisation wird als vollständiger Erfolg gespeichert.
- **Regressionstest:** `risiken.mts`, `R-07b`.

### DS-17: Älteres Paket überschreibt neueren Status (R-17)

- **Minimaler Fall:** Zwei vollständige Pakete. Neues Paket setzt eine Fehlzeit auf `E`, älteres Paket hat für dieselbe Zeile `offen`. Beide nacheinander auf denselben Bestand anwenden, neues zuerst, altes danach.
- **Soll:** Der neuere Status `E` bleibt; ein älteres Paket wird verworfen oder erkannt.
- **Ist:** Nach neuem Paket `E`, nach altem Paket wieder `offen` (`statusNachAlt = "offen"`).
- **Auswirkung:** Überlappende oder verspätete Abgleiche können Entscheidungen still zurücksetzen.
- **Regressionstest:** `risiken.mts`, `R-17`; Kontrolle `K-01` zeigt, dass eine echte Statuskorrektur ohne Warnung übernommen wird.

## 6. Bestandene Prüfungen und Kontrollfälle

- **ID-Regression:** gültige Zahlen, dezimale Text-IDs, gemischte Zahlen- und Text-IDs ohne Dublette, Namensgleichheit, Wiederholung, Wiederanlauf und Erhalt lokaler Note und Notiz bestehen. Alle ungültigen und doppelten ID-Fälle in `holen`, `geprueftUebernehmen` und direkter Übernahme stoppen; der gesamte Ausgangsstand mit Noten, Notizen, Geburtstagen, Kursen, Fehlzeiten, Zeitstempeln und Beispielklassen bleibt unverändert. Die Meldungen sind verständlich und ohne Personendaten. Der manuelle Dialog mit Zustimmung umgeht die ID-Prüfung nicht.
- **Kontrollfälle:** echte Statuskorrektur (`K-01`), reine Namensänderung (`K-03`), fehlendes Geburtsdatum löscht kein bestätigtes Datum (`K-04`), Abbruch nach Teilantwort ohne halbes Paket und mit erfolgreichem Wiederanlauf (`K-05`), Meldungen ohne Personendaten (`K-06`).
- **Last:** 14 Zeitfenster in vier Halbjahren, darunter Berliner Zeitumstellungen im Frühjahr und Herbst sowie Halbjahresgrenzen. Alle vollständigen Importe liefern die unabhängige Klassenliste, erhalten Geburtsdaten und Volljährigkeit, wiederholen sich ohne Dubletten und erhalten lokale Noten und Notizen. Der Halbjahreswechsel erhält Austritte mit Notiz, behält alle bisherigen und neuen Personen ohne Doppelung und bildet jede Kursliste wie die unabhängige Klassenliste (`L-01`, `L-02`). Die 1.000 Varianten bestehen ohne Fehler; 136 gültige und Text-ID-Varianten laufen durch, 790 ungültige oder doppelte eigene IDs stoppen, 74 ungültige fremde Zeilen blockieren unnötig (nur als Zähler gemeldet, siehe ID-07).

## 7. Unveränderte, verbesserte und verschlechterte Fälle

- **Verbessert:** alle ID-01-, ID-02-, ID-03-, ID-04- und ID-05-Prüfungen, 41 auf 120 bestandene Prüfungen im ID-Lauf. Die früheren Befunde DS-01 und DS-04 und die Lastvariante mit ungültigen IDs sind geschlossen.
- **Unverändert fehlgeschlagen:** DS-02, DS-03, DS-05, DS-06, DS-07, DS-17, R-07b und ID-06. Die Ergebnisse sind vor und nach dem Patch gleich.
- **Verschlechtert:** ID-07, die unnötige Sperre durch eine ungültige Zeile einer fremden Klasse, ist neu. Sie verursacht keinen Datenverlust, blockiert aber den Import.

## 8. Unentscheidbare Fälle

- **Führende Null als Text-ID (`"0501"`):** Der Patch lehnt solche Texte ab, der Altstand vor dem Patch hat sie nicht geprüft. Ob WebUntis eine führende Null als gültige alternative Schreibweise liefert, lässt sich ohne echten Abgleich nicht entscheiden. Die Ablehnung ist sicher gegen Fehlzuordnung, kann aber eine gültige Zeile sperren. Entscheidung offen.
- **Echte Korrektur gegen gekürzte Antwort:** Ohne Vollständigkeitsmerkmal im Protokoll ist eine kleinere, in sich gültige Antwort nicht von einer echten Korrektur zu unterscheiden. Deshalb ist die Forderung nach Warnung oder Erhalt alter Zeilen die sichere Prüfung; die Daten allein entscheiden den Fall nicht.
- **Namensänderung gegen Identitätswechsel:** Bei gleicher ID, neuem Namen und fehlendem Geburtsdatum ist ohne zweiten stabilen Schlüssel nicht entscheidbar, ob es eine Korrektur oder eine neue Person ist. Der Patch entscheidet still für dieselbe Person und überträgt das Erbe; das bleibt offen.
- **Gewechselte ID gegen neue Person:** Gleicher Name und gleiches Geburtsdatum auf neuer ID sind ohne externen Schlüssel nicht sicher als dieselbe Person beweisbar. Eine Migration braucht Bestätigung oder einen belastbaren Schlüssel.
- **Fremde Klasse in `getStudents`:** Hängt davon ab, ob WebUntis dort wirklich die ganze Schule liefert. Der Produktcode geht davon aus; mit einem echten Schulzugang ist das zu klären.

## 9. Grenzen und Rest

- Alle Aussagen beruhen auf einer eigenen Sitzungssimulation mit erfundenen Daten. Echte WebUntis-Antworten, Berechtigungen, Netzfehler, Timeouts, Oberfläche und Windows wurden nicht geprüft.
- Die Zeitfenster sind feste Berliner Zeiten. Andere Gerätezeitzonen und die vorhandene Altlast DS-18 sind nicht Gegenstand dieses Auftrags.
- Es wurden keine produktiven Daten gespeichert, keine Netzaufrufe ausgeführt und keine Produktdateien geändert. Der Branch enthält ausschließlich `docs/qa/qa2a-tests/`.
- Der Prüfbranch `codex/qa2a-webuntis-ids` hatte bei der Ausführung den Stand `2b2981826708382622870d2f92fc26a8d2528c2e`. Spätere Commits lagen nicht vor; bei Änderungen sind die beiden Befehle in einer frischen Arbeitskopie zu wiederholen.