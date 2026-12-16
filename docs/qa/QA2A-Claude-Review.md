# QA 2A · Unabhängige Prüfung der WebUntis-Übernahme (Claude)

Prüfgegenstand: Branch `codex/qa2a-webuntis-ids`, ein Commit „QA 2A: WebUntis-Schüler-IDs vor Indexierung und Übernahme prüfen“. Keine Produktänderung, nur diese Datei und `docs/qa/qa2a-claude/`. Die Einschätzung entstand vor dem Lesen von DeepSeeks Ergebnis, `docs/qa/QA2A-DeepSeek.md` ist nur der Auftrag und wurde nicht ausgewertet.

## 1. Stand und Umgebung

| Punkt | Wert |
|---|---|
| `main` | `e6dc38a30df49e0548d3878f1264ae24020eb7b0` (Merge PR #197), am 16.12.2026 zu Beginn und am Ende der Prüfung unverändert |
| Prüfbranch | `2b2981826708382622870d2f92fc26a8d2528c2e`, Elternteil ist genau `e6dc38a`, kein Rückstand gegenüber main |
| Änderung | `abruf.ts`, neu `schuelerids.ts`, `zusammenfuehren.ts`, `tests/untisimport.test.ts`, zwei Prüfaufträge, `docs/qa/deepseek/probe-import.mts` (zwei Proben auf den neuen Sollfall umgestellt) |
| Umgebung | Linux-Container, Node 22.23.5, TZ Europe/Berlin, `npm ci` ohne Fehler |

Ausgeführt auf dem Prüfbranch (Arbeitskopie neben main):

| Befehl | Ergebnis |
|---|---|
| Einzeltests `untis`, `untisimport` (157), `untisauto` (53), `stammdaten` (56), `klassenleitung` (112), `untisverlauf` (89), `zugehoerigkeit` (209), `abgleich` (73), `abgleichstabil` (38), `speicherstand` (18) | alle grün; `untisimport` auf main: 140, also +17 neue Prüfungen |
| `npm test` (alle Dateien) | Exitcode 0 |
| `npm run check` | 0 Fehler, 0 Warnungen, 699 Dateien |
| `npm run build` | Exitcode 0, nur die bekannte Rollup-Anmerkung zu `dateimodus.svelte.ts` und die Chunkgrößen-Warnung |
| `docs/qa/deepseek/probe-import.mts` auf beiden Ständen | je 33 Proben erreicht. Unterschied nur die zwei umgestellten Proben, 30 ok/3 Abw. (Prüfbranch) gegen 29 ok/4 Abw. (main) |
| `docs/qa/qa2a-claude/proben.mts` auf beiden Ständen | siehe Abschnitt 4 |

Nicht ausgeführt: Browserläufe (`rundgang`, `zweigeraete`), weil der Patch keine Oberfläche berührt, und alles gegen echtes WebUntis (kein Schulzugang, keine echten Daten). Die Formen echter WebUntis-Antworten (z. B. ob IDs je als Text kommen) sind deshalb unbelegt.

## 2. Weg eines Imports (verfolgt)

Manuell: `routes/mehr/webuntis/+page.svelte` (Zeile 86) und `untisAnmeldenUndAbgleichen` (`untisauto.svelte.ts`, Zeile 153, mit `window.confirm`). Automatisch: `untisAutoVersuchen` (Zeile 116, ohne Dialog). Alle drei gehen über `holen` → `geprueftUebernehmen` (`datencheck.ts:109`) → `datencheck` → Dialog bzw. `Pruefstopp` → `uebernehmen` → erst danach `speichern()`.

- Gültig: `getStudents` (neu `abruf.ts:343-349` normalisiert dezimale Text-IDs und prüft jede Zeile) → `schuelerIndex` (Klassenbuch-Nummer über `externKey/name/key/id`) → Klassenbericht je Klasse (`reports.do`, Zeilen 390-412) → `uebernehmen` (`zusammenfuehren.ts:156-166` Eingangsprüfung, dann Schüler, Kurse, Fehlzeiten) → `speichern()`. Nach JSON-Rundlauf und erneutem Import (auto, dann manuell) bleiben dieselben 25 Personen und 15 Fehlzeiten, Kennungen gleich (A1, A2).
- Ungültig: Eine Zeile mit fehlender, doppelter oder unsicherer ID wirft in `holen` vor dem Bau der Indizes. `uebernehmen` wird nie erreicht, `speichern()` nie aufgerufen.
- Direkte Übernahme (`uebernehmen(d, p, …)` ohne `holen`): die ersten Anweisungen prüfen Paket und lokalen Bestand, bevor etwas verändert wird (D5, Stand byteweise unverändert).

## 3. Beantwortung der Prüffragen

**Wird vor dem Stopp etwas geschrieben, gelöscht, synchronisiert oder als Erfolg markiert?** Nein, soweit prüfbar. In jedem Stopp-Fall der Proben ist `JSON.stringify(daten)` vor und nach dem Lauf identisch, auch bei manuell mit „Ja“ (B1-B11, D1-D5, D7). Im Code: `holen` schreibt nicht in `d`, `uebernehmen` prüft vor `beispielEntfernen` und vor jeder Zuweisung, `abgerufen` wird erst am Ende gesetzt. Die Fehlerzustände (`untisAuto.fehler`, `letzterFehler`) liegen nur im Arbeitsspeicher; `localStorage` (`leo-untis-halt`) wird nur bei Schlüssel- und Uhrfehlern geschrieben, nicht hier. Nicht gesichert: ein Abgleich-Zyklus zum Server (`/abgleich`) wurde nicht simuliert. Da `speichern()` nicht erreicht wird, entsteht kein Satz zum Senden.

**Kann eine Bestätigung die Sperre umgehen?** Den ID-Stopp nicht: alle Fälle mit „manuell+Ja“ stoppen (B1-B11, D1-D5). Die Warnungen des Datenchecks aber schon, darunter „Schule oder Benutzerkonto hat sich geändert“ (E1, Befund A1).

**Was passiert beim nächsten Start?** Der Zustand ist flüchtig, `letzterFehler` ist 0, der automatische Abgleich versucht es sofort wieder (Code `untisauto.svelte.ts:50-58`, `untisauto.ts:21-27`) und scheitert gleich. Bei einem Fehler in der Schulliste wiederholt sich das, solange sie defekt ist (Befund P2).

## 4. Befunde

Prioritäten: Hoch = kann Daten verfälschen oder legt den Import ohne Ausweg lahm; Mittel = falsches Verhalten mit Umweg; Niedrig = Verständlichkeit, Aufwand. Die Zeilen der Proben stehen in `docs/qa/qa2a-claude/proben.mts`, Ausgabe `ergebnis-main.txt` und `ergebnis-patch.txt` im selben Ordner.

### 4.1 Durch den Patch eingeführt

**P1 · Hoch · Eine einzige defekte Zeile irgendwo in der Schulliste legt den Import für alle Lehrkräfte lahm, ohne Ausweg.**
Datei `abruf.ts:343-349`. Auslöser: `getStudents` liefert (die ganze Schule, im Betrieb rund 5000 Zeilen, laut Memory-Notiz vom 18.11.) eine Person ohne ID, mit doppelter ID, mit führender Null oder `null`, auch wenn sie in keiner eigenen Klasse steht (B1-B9: eine fremde Zeile mit eigenem Schlüssel `X1`). Folge: Prüfbranch bricht ab (automatisch und manuell mit Ja, Stand unverändert), main importiert 25 Personen und 15 Fehlzeiten normal. Die Lehrkraft kann nichts tun, die Meldung nennt nicht, dass die Ursache bei der Schule liegt. Gegenprobe (C1): Lässt man diese Zeilen aus, ist das Paket identisch zu dem einer Welt ohne diese Zeilen, es ist keine lokale Person berührt. Regressionstest: B1-B9 müssen mit Auslassung durchlaufen, Paket gleich wie ohne die Zeile, plus Hinweis „n Zeilen ignoriert“; gleichzeitig muss B10 weiter stoppen. Ob echtes WebUntis so etwas überhaupt liefert, ist unbelegt (wahrscheinlich selten, die Wirkung ist trotzdem schulweit). Siehe Abschnitt 5 zur sicheren Alternative.

**P2 · Mittel · Der Abbruch wiederholt sich alle 10 Minuten mit vollem Abruf, solange die Ursache besteht.**
Datei `untisauto.svelte.ts:129`, `untisauto.ts:24` (`PAUSE_NACH_FEHLER_MIN`). Der Fehler hat keinen Code, `fehlerArt` ergibt `sonst`, `anhalten('sonst')` ist falsch. Folge (G1): Ein Fehlversuch holt 7 Klassenbuchstücke, 2 Stundenpläne und 1 `getStudents`; nach 11 Minuten ist der nächste fällig. Bei einem dauerhaften Defekt, also über Tage, und einem Vollabgleich pro Tag ergibt das viele identische Vollabrufe je Lehrkraft, bei rund 100 Lehrkräften entsprechend, obwohl `WEBUNTIS_ANBINDUNG.md` Abschnitt 4 höchstens alle 30 Minuten vorsieht (`ABSTAND_MIN`). Der ID-Fehler wird zudem erst nach den Klassenbuchabrufen festgestellt; `getStudents` könnte zuerst kommen. Regressionstest: nach einem ID-Stopp muss `faellig` mindestens 30 Minuten (besser: bis zum nächsten Entsperren oder „Erneut versuchen“) falsch bleiben.

**P3 · Mittel · Der Bestand der Lehrkraft wird zur Dauersperre, wenn lokal bereits eine Dublette, ein Textwert oder eine belegte Kennung steht.**
Datei `zusammenfuehren.ts:159-167`. Auslöser: zwei lokale Personen mit derselben `untisId` (D1), `untisId` als Text oder `null` (D2, D3), lokale Person `u1001` ohne `untisId`, während WebUntis 1001 liefert (D4). Folge: jeder Import stoppt, drei Wiederholungen ergeben dreimal „Stopp“; die Lehrkraft hat im Programm keine Funktion, die Dublette zu beheben. Auf main liefen alle Fälle durch (D1 nimmt die erste Person, D2, D3 und D4 legen dagegen still eine zweite Person mit der Kennung `u1001` an, sodass zwei Personen dieselbe Kennung tragen; beim Speichern überschreibt eine die andere, ähnlich dem früheren Fehler der doppelten Klassenkennung). Die neue Sperre ist also die ehrlichere Reaktion, aber ohne Reparaturweg ein Ausfall. Ob Dubletten in echten Beständen vorkommen, ist unbelegt; ein plausibler Weg (D7: Gerät A ordnet eine Datei-Person per Namen `untisId 1001` zu, Gerät B legt `u1001` neu an, die Vereinigung nach Kennung in `abgleich.ts:41-60` behält beide) wurde nur nachgebaut (Vereinigung von Hand), nicht mit dem echten Abgleich-Dienst. Regressionstest: D1-D4 dürfen nicht dauerhaft blockieren; sie brauchen einen angebotenen, bestätigten Reparaturschritt (Dublette zusammenführen) oder eine Meldung, die den Weg nennt.

**P4 · Niedrig · Dialog vor dem Stopp, Stopp verdeckt den eigentlichen Fehler.**
Datei `datencheck.ts:110-119`. Bei manuellem Lauf sieht die Lehrkraft zuerst „Daten trotzdem übernehmen?“, bestätigt, und bekommt dann erst den ID-Fehler (J1: ein Dialog, dann Stopp). Automatisch verdeckt eine Datenchecksperre den ID-Fehler (J2). Gegenprobe: Reihenfolge umkehren, `pruefeSchuelerId` vor dem Dialog. Regressionstest: Dialoganzahl ist 0, wenn die ID-Prüfung scheitert.

**P5 · Niedrig · Die Meldungen sagen nicht, wer handeln muss.**
Dateien `schuelerids.ts:3-7`. „Bitte die Schülerliste prüfen“: die Lehrkraft hat keinen Zugriff auf die Schulliste, `Heute` zeigt dazu „L.E.O. versucht es alle 10 Minuten wieder“. Personenbezug: keine Befunde, die 43 Meldungen der Proben enthalten keine Namen, IDs oder Klassenkürzel (H1, Wortgrenzenprüfung), die ID-Meldungen sind statisch. Die Warnkarte steht auf `Heute` (`routes/+page.svelte:367`), also bei Spiegelung auf dem gemeinsamen Bildschirm; sie zeigt nur den Meldungstext und das Datum des Stands. Die Datenchecksperre nennt allerdings Klassenkürzel mit Anzahlen (kein Personenbezug im engeren Sinn). Vorschlag: Meldung „WebUntis liefert in der Schülerliste fehlerhafte Einträge (n). Bitte der Schul-Administration melden.“ ohne Einzelangaben.

Positiv, im Patch eingeführt und belegt: Zeile ohne ID, die über den Schlüssel von der Klassenbuchzeile getroffen wird, legte auf main eine Person mit der Kennung `uundefined` und ohne `untisId` an (B10: 26 statt 25 Personen, 16 Fehlzeiten); alle IDs als dezimaler Text machten auf main aus 25 Personen still 12 (B12); gleiche ID bei zwei eigenen Personen (B11) wurde auf main angenommen. Der Patch behebt alle drei, B12 so, dass das Paket identisch zu dem mit Zahlen ist.

### 4.2 Altlasten (auf main vorhanden, vom Patch unberührt)

**A1 · Hoch · Mit „Ja“ lassen sich Schule und Benutzer wechseln; gleiche Kennungen bezeichnen dann andere Personen und überschreiben den Namen.**
Datei `datencheck.ts:112-117`, `zusammenfuehren.ts:187-202`. Auslöser: `schule` anders, `untisId 1001` gehört bei der neuen Schule zu einer anderen Person (E1). Folge: Automatisch Pruefstopp, manuell mit Ja heißt die lokale Person „Fremd Person“, Noten und Einträge hängen weiter an der Kennung `u1001`. Die Kollisionsprüfung des Patches greift nicht, weil `lokal.has(1001)` wahr ist. Die DeepSeek-Probe „Wiederverwendete ID“ (QA 1) bleibt auf beiden Ständen Abweichung. Gegenprobe: Schulwechsel nur mit Wahl „neue Kennung für alle, alte archivieren“. Regressionstest: E1 mit Ja darf Namen nicht überschreiben. Realität: setzt einen Schulwechsel im selben Datenbestand voraus, selten, aber die Folge wäre eine stille Zuordnung von Noten zu einer anderen Person.

**A2 · Mittel · Namensabgleich aus Datei ignoriert das Geburtsdatum und das Ergebnis überschreibt es ohne Warnung.**
Dateien `zusammenfuehren.ts:187-192`, `bausteine.ts:91`. Auslöser (E2): Datei-Person „Mia Ohne“, Geburt 1999-01-01, trifft die WebUntis-Person „Mia Ohne“, Geburt 2008-02-20. Folge: beide werden eine Person (`untisId 1002`), Geburtsdatum später aus dem Bericht ersetzt, null Warnungen. Gegenprobe: bei widersprechendem Geburtsdatum nicht zusammenführen (steht in `stammdaten.ts:findeSchueler` bereits als Regel R5, aber nicht hier). Regressionstest: E2 darf nicht zusammenführen oder muss warnen.

**A3 · Mittel · Der Klassenbericht wird bei defekten IDs still verworfen (Asymmetrie zum neuen Stopp).**
Datei `abruf.ts:395-399` (`new Set(ids).size !== ids.length`, `ids.some(id => !geburtNachId.has(id))`); `listeAusBericht` (`klassenleitung.ts:427-433`) akzeptiert mit `Number.isFinite` auch Bruchzahlen und unsichere Werte. Die DeepSeek-Probe „Doppelte ID im Bericht: ganzer Klassenbericht fällt still weg“ bleibt unverändert Abweichung. In C2 (Auslassung einer eigenen Person) sinkt das Paket von 25 auf 18 Personen, weil der Bericht der Klasse mit einer unbekannten ID komplett wegfällt, ohne Warnung. Dieselbe defekte Information führt also in `getStudents` zum Stopp, im Bericht zu stillem Datenverlust. Regressionstest: doppelte/unsichere ID im Bericht muss dieselbe Reaktion auslösen wie in `getStudents`.

**A4 · Mittel · Gekürzte Klassenbücher unterhalb der Warnschwelle werden übernommen.**
Datei `datencheck.ts:10-12` (`verlust`: `weg ≥ 3` und `≥ 25 %`). Probe F1-F3: letzte 3, 5, 8 Buchzeilen weggelassen, Fehlzeiten 15→14→13→12 ohne Warnung; erst bei 12 weggelassenen Zeilen (6 von 15) Pruefstopp. Das ist ein Folgerisiko: eine geringere Anzahl beweist keinen Datenverlust (die Klassenleitung kann Einträge korrigieren). Die DeepSeek-Probe „Abgeschnittener Stundenplan ersetzt geplante Stunden ohne Warnung“ bleibt Abweichung. Regressionstest: Eine auf `undefined` endende Antwort (Teilantwort) muss vom echten Rückgang unterscheidbar sein, z. B. über die Prüfung, ob das letzte angeforderte Stück Zeilen enthält. Ob WebUntis überhaupt gekürzte Antworten liefert, ist unbelegt.

**A5 · Niedrig bis unbewiesen · Überholte Pakete.** Die manuelle Seite setzt `untisAuto.laeuft` nicht (`+page.svelte`, `abgleich = true` ist nur lokal), ein automatischer und ein manueller Lauf können sich überlagern; ein Paket trägt keine Abrufzeit, `abgerufen` wird beim Einspielen gesetzt (`zusammenfuehren.ts:317-ff`). Nicht ausgelöst, nur aus dem Code gelesen.

### 4.3 Unbewiesene Risiken

- Echte WebUntis-Antworten (Textwerte als ID, zusätzliche Felder) wurden nicht gesehen. Die strikte Regel `^[1-9][0-9]*$` lehnt `1001.0`, `+1001` und Leerzeichen ab (B5), mit Stopp.
- Zwei-Geräte-Entstehung der Dublette (P3, D7) und Zusammenspiel mit dem Abgleich-Dienst nur nachgebaut.
- Meldungen auf dem gemeinsamen Bildschirm nur per Code gelesen (kein Browserlauf).
- Verhalten bei sehr großen Listen (Laufzeit der Prüfung) nicht gemessen; die Prüfung ist linear.

## 5. Sichere Alternative zum Abbruch (nur mit Nachweis, nicht gebaut)

Abbruch bei jeder defekten Zeile ist nur vertretbar, wenn die Zeile eine eigene Person treffen kann. Vorschlag: nach dem Klassenbuch (dann sind die gesuchten Nummern bekannt) die Zeilen nur dann ignorieren, wenn keine der Angaben `id`, `key`, `externKey`, `name` der Zeile (als Text) vorkommt in (1) den `studentId` der eigenen Klassenbuchzeilen und der Klassenleitungs-Sammler, (2) den IDs der Klassenberichte eigener Klassen, (3) den lokalen `untisId` (`bekanntAus(d)`). Referenzierte oder doppelt referenzierte defekte Zeilen bleiben ein Stopp. Statt Stopp bei den übrigen: Zahl der ignorierten Zeilen als ruhiger Hinweis ohne Namen.

Nachweis in den Proben:
- C1: Defekte, nicht referenzierte Fremdzeilen weggelassen → `JSON.stringify(Paket)` identisch zum Paket einer Welt ohne diese Zeilen, keine lokale `untisId` berührt. Danach ist die Übernahme per Konstruktion dieselbe wie ohne die Zeile; sie kann weder einen Austritt (kein lokaler Bezug) noch eine Löschung vortäuschen, weil `uebernehmen` Personen nie löscht (`Abgänge werden nicht gelöscht`) und `nichtMehrBelegtEntfernen` nur Personen betrifft, die lokal eine `untisId` tragen.
- C2 (Gegenprobe): dieselbe Auslassung bei einer eigenen Person (ID 1005 doppelt) lässt das Paket von 25 auf 18 Personen schrumpfen und eine Fehlzeit verschwinden, Warnungen leer. Deshalb darf Weglassen nie bei referenzierten Zeilen gelten.
- Grenzen: der Nachweis gilt für die erfundene Welt der Proben; die Referenzregel müsste gegen die `schuelerIndex`-Felder und alle Leser von `schuelerAlle` (Klassenleitung `auswerten`, `eintraegeAus`) gegengeprüft werden. Automatische Wiederholungen entfallen damit für diese Klasse von Fehlern.

## 6. Diagnoseproben

Die Proben in `docs/qa/deepseek/probe-import.mts` erreichen mit dem Patch weiterhin alle 33 Fälle; der neue Abbruch nimmt ihnen keinen späteren Fall. Das liegt daran, dass der Patch die beiden betroffenen Proben bewusst auf einen Stopp-Test umgestellt hat (`pruefeIdStopp`, fängt nur Fehler mit „Schüler-ID“ ab, andere Fehler gehen weiter). Dadurch entfällt allerdings die dokumentierte Beobachtung zum Altverhalten (zwei Abweichungen auf main werden zu Haken).

## 7. Regressionstests (Vorschlag)

1. B1-B9 ohne Referenz: weiter importieren, Paket gleich wie ohne Zeile, Hinweis mit Zahl.
2. B10, B11: weiter Stopp, Stand byteweise gleich, Dialoganzahl 0.
3. B12: dezimale Text-IDs liefern dasselbe Paket wie Zahlen (im Patch vorhanden, `tests/untisimport.test.ts`).
4. D1-D4: kein dauerhafter Stopp ohne Reparaturangebot.
5. G1: nach ID-Stopp `faellig` ≥ 30 Minuten falsch.
6. E1: bei Schulwechsel mit Ja keine Namensüberschreibung.
7. E2: Geburtsdatum widerspricht, keine Zusammenführung.
8. A3: doppelte ID im Bericht stoppt oder warnt.
9. F1-F3: Teilantwort wird erkannt (nach Festlegung der Regel).

## 8. Urteile

**Mergefähigkeit des Patches: ja, mit zwei Auflagen.** Der Patch ist klein, schreibt vor dem Stopp nichts, behebt drei belegte stille Fehler (B10, B11, B12), alle Tests, Typprüfung und Build sind grün. Keine Merge-Blocker für die Datenintegrität. Auflagen: P2 (Wiederholungsbremse und Prüfung vor dem Klassenbuch) und P3 (Reparaturweg oder zumindest eine Meldung, die den Weg nennt), sonst werden stille Fehler durch dauerhafte Ausfälle ersetzt. P1 ist eine Entscheidung von Konstantin: Abbruch bei jeder Zeile (sicher, aber schulweit lahmlegend) oder die Alternative aus Abschnitt 5.

**Einsatzreife des gesamten Imports: nein.** Verbleibende Blocker: A1 (Schulwechsel mit Bestätigung überschreibt Identitäten), A2 (Namensabgleich ignoriert Geburtsdatum), A3 (Klassenbericht verwirft defekte IDs still), kein Test gegen echte WebUntis-Antworten, kein Reparaturweg für lokale Dubletten (P3), keine Erkennung gekürzter Antworten (A4). Alles gegen echtes WebUntis bleibt ungeprüft.

## 9. Nachprüfung

Nach dem Schreiben der Datei erneut: `origin/main` = `e6dc38a`, Prüfbranch = `2b29818`, Proben auf beiden Ständen wiederholt (Ausgabe `ergebnis-main.txt`, `ergebnis-patch.txt`), keine Abweichung zur ersten Ausgabe.
