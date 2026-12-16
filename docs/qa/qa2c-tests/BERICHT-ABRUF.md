# QA 2C: Kurzbericht (Stand Abrufreihenfolge-Nachprüfung)

Auftrag: `docs/qa/QA2C-Abrufreihenfolge.md` auf Branch `codex/qa2c-abgleich`, sechs Punkte einschließlich Zusammenspiel von PR #204 und PR #205. Dieser Bericht beschreibt den Prüfstand zu PR #203 (Entwurf, keine Produktänderung, kein Merge). Die frühere Identitätsnachprüfung steht unverändert in `BERICHT-IDENTITAET.md`.

## Stände und Gesamtergebnis (173 Fälle)

| Stand | Commit | App-Baum | bestanden | Fehler | fachlich offen | blockiert |
|---|---|---|---:|---:|---:|---:|
| Basis `main` | `7331d2a4f02c83f5194b64b99f18215d274d20b3` | `b9e863ab17162936cc8a894cacd843bbf2a80f98` | 92 | 74 | 7 | 0 |
| PR #204 `codex/qa2c-identitaet` | `defc6ffe004357057b80f28070bbdc80397aa3f6` | `354c36c409050ddb3471ef1fe1a0c122dce0e03d` | 99 | 65 | 9 | 0 |
| PR #205 `codex/qa2c-abgleich` | `06bd68d5e18ea54c7a9eba03fbb723ad7ef4e0c6` | `b8c18e5398e0cc5950a6677c52a8c9a21e18b16a` | 113 | 53 | 7 | 0 |
| lokal kombiniert `deepseek/qa2c-kombi` | `35a422bbbaea73860097e1397edc444e5bc072cf` | `ad4357bf1a58869a18a0784b8155fe7922e4da1b` | 120 | 44 | 9 | 0 |

Alle Läufe: `TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe <dir>`, Node `v26.12.1`, 17 bis 24 Sekunden je Stand. Der kombinierte Stand ist nur ein lokaler Merge von #205 und #204 zur Prüfung des Zusammenspiels und wurde nicht gepusht. Vollständiger Fallvergleich und App-Bäume in `ergebnisse/abruf-vergleich.json`.

**Wichtigstes Zusammenspiel:** #205 zweigt von `main` ab und enthält #204 nicht; #204 enthält #205 nicht. Auf #205 sind deshalb alle Identitätsbefunde der Basis wieder offen (C13-09, C13-16, C13-19, C13-20 sowie die bekannten falschen Übernahmen), auf #204 alle Abruf- und Sperrbefunde. Erst der lokale Merge behebt beide Gruppen: 120 bestanden, 44 Fehler, 9 offen; die verbleibenden 44 Fehler sind die bekannten Befunde aus C02, C03, C04, C05, C06, C10 und C13, die keiner der beiden PRs adressiert.

| Gruppe | Fälle | Basis best./Fehler/offen | #204 | #205 | kombiniert |
|---|---:|---:|---:|---:|---:|
| C01 Ausgangslage | 7 | 7/0/0 | 6/1/0 | 7/0/0 | 6/1/0 |
| C02 ID-Wechsel | 30 | 16/13/1 | 17/12/1 | 16/13/1 | 17/12/1 |
| C03 Datei/WebUntis | 14 | 10/4/0 | 13/1/0 | 10/4/0 | 13/1/0 |
| C04 Namen/Zuordnung | 8 | 5/1/2 | 5/1/2 | 5/1/2 | 5/1/2 |
| C05 Klassenbuch/Fehlzeiten | 21 | 9/11/1 | 9/11/1 | 9/11/1 | 9/11/1 |
| C06 Plan/Erstsynchronisation | 17 | 12/5/0 | 12/5/0 | 12/5/0 | 12/5/0 |
| C07 Reihenfolge/Sequenz | 12 | 1/11/0 | 1/11/0 | 12/0/0 | 12/0/0 |
| C08 Fehler/Wiederanlauf | 4 | 3/0/1 | 3/0/1 | 3/0/1 | 3/0/1 |
| C09 Längsschnitt | 2 | 2/0/0 | 2/0/0 | 2/0/0 | 2/0/0 |
| C10 Varianten | 8 | 2/6/0 | 3/5/0 | 3/5/0 | 4/4/0 |
| C11 Aussagekraft | 8 | 8/0/0 | 8/0/0 | 8/0/0 | 8/0/0 |
| C12 Übergabe | 7 | 2/5/0 | 3/4/0 | 3/4/0 | 4/3/0 |
| C13 Nachprüfung Identität | 20 | 9/10/1 | 11/6/3 | 9/10/1 | 11/6/3 |
| C14 Abrufreihenfolge | 6 | 1/4/1 | 1/4/1 | 5/0/1 | 5/0/1 |
| C15 Einstiegspunkte/Sperren | 9 | 5/4/0 | 5/4/0 | 9/0/0 | 9/0/0 |

## Punkt 1 und 2: C07, alte und neue Testbedingung

Der unveränderte C07-Satz aus PR #203 wurde auf #205 zuerst ausgeführt: **8 bestanden, 2 Fehler** (C07-08, C07-09). Details und die alten/neuen Bedingungen je Fall stehen in `C07-NACHPRUEFUNG.md`.

- **C07-08 alt:** Im Rückweg UE(12:10) übernehmen und danach dasselbe ältere E-Paket (12:00) erneut anwenden und `UE -> E` erwarten. #205 weist das ältere Paket korrekt mit `Pruefstopp` ab, der Status bleibt UE; der alte Test wertete das als Fehler. **Neu:** Für die legitime Korrektur nach UE wird ein frisch abgerufenes E-Paket (höhere Sequenz) verwendet; die Wiederverwendung des alten E-Pakets wird getrennt als `Pruefstopp` mit Zustands- und Zeitstempelgleichheit belegt (C07-08 Teilprüfung und C07-11).
- **C07-09 / `c07-minimal.mts` alt:** Nur Zielstatus prüfen, Ausnahme galt als unerwarteter Fehler. **Neu:** Erwartet wird ausdrücklich `Pruefstopp` mit exakter Meldung „Ein neuerer WebUntis-Abgleich wurde bereits übernommen. Der bisherige Stand bleibt erhalten.“, Status UE und vollständige Zustandsgleichheit einschließlich `einstellungen.untis.abgerufen` und `vollAbgerufen`. Andere Ausnahmen als `Pruefstopp` zählen als Fehler. Einzelbefehl: `TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/c07-minimal.mts`. Auf Basis und #204 Exit 1, auf #205 und kombiniert Exit 0.
- **C07-10 alt:** Suchte irgendein Zeit-, Versions- oder Reihenfolgefeld und war auf #205 grün, obwohl die Überschrift „keine Zeit- oder Versionsinformation“ falsch war. **Neu:** Prüft `sequenz` als laufende Nummer und weist Abrufstart/-ende, Paket-ID und Server-Datenstand weiterhin als fehlend aus.
- **Neue Fälle:** C07-11 (altes Paket als Folgeabruf mit `Pruefstopp`, Zustand und Zeitstempel gleich) und C07-12 (direkte Übernahme wirft `Error`, geprüfte `Pruefstopp`, Paket ohne `sequenz` bleibt kompatibel).
- **Frühere Tests mit altem Paket als Folgeabruf, einzeln:** C07-01, C07-02 (alle sechs Reihenfolgen), C07-03, C07-04, C07-05, C07-06, C07-08, C07-11, C07-12, C10-C07 (215/215 Fehlerfälle auf Basis und #204, 0/215 auf #205 und kombiniert) und C12-04. C12-04 fing den neuen `Pruefstopp` zunächst nicht ab; die Bedingung ist jetzt auf erwarteten `Pruefstopp` mit Zustands- und Zeitstempelgleichheit umgestellt.

Ergebnis C07: auf #205 und kombiniert 12/12 bestanden; auf Basis und #204 1/12 (nur C07-07).

## Punkt 3: Reale Einstiegspunkte und Sperren (C15)

C15-01 prüft ausdrücklich nur die Hilfsfunktion `starteUntisAbgleich` aus `untisauto.ts`: neun Paarungen, Freigabe nach Erfolg und Fehler, fremder Datenbestand bleibt frei. C15-02 bis C15-09 prüfen die **tatsächlichen Aufrufwege** über `aufrufwege.mts`: die echten Funktionen aus `untisauto.svelte.ts` und dem `<script>` der WebUntis-Seite werden in temporäre Module geladen, nur die Importe werden durch synthetische Doubles (Anmeldung, Abruf, Speicherung, Abmeldung, Rückfrage) ersetzt; Promises werden kontrolliert gehalten. Gezählt werden je Lauf Anmeldung, Abruf, Speicherung und Abmeldung.

| Fall | Inhalt | Basis | #204 | #205 | kombiniert |
|---|---|---|---|---|---|
| C15-01 | nur Hilfsfunktion: 9 Paarungen, Fehlerfreigabe, fremder Bestand | Fehler (Funktion fehlt) | Fehler | bestanden | bestanden |
| C15-02 | tatsächliche Einstiegspunkte: alle 9 Paarungen mit gehaltenem Abruf | Fehler: 8 von 9 Paarungen starten parallel, Zähler 2/2 | Fehler | bestanden: 9/9, je Lauf 1/1/0/0 während, danach 1/1/1/1 | bestanden |
| C15-03 | Doppelklick auf „Jetzt abgleichen“ | Fehler: 2 Läufe | Fehler | bestanden: Meldung `ABGLEICH_LAEUFT`, 1 Lauf | bestanden |
| C15-04 | Seitenwechsel, neue Seiteninstanz mit gleichem Datenbestand | Fehler: zweite Seite läuft parallel | Fehler | bestanden: gesperrt, alter Lauf schließt mit 1/1/1/1 ab | bestanden |
| C15-05 | Abmeldung während des Abrufs (`app.d = null`) | bestanden: kein Speichern, Abmeldung der Sitzung 1 | bestanden | bestanden | bestanden |
| C15-06 | Entsperren mit neuem Datenbestand | bestanden | bestanden | bestanden | bestanden |
| C15-07 | Netzfehler bei Anmeldung und Abruf, je Weg, danach Wiederanlauf | bestanden | bestanden | bestanden | bestanden |
| C15-08 | abgelehnte Rückfrage (`Pruefstopp`), Abmeldung, Wiederanlauf | bestanden | bestanden | bestanden | bestanden |
| C15-09 | Wiederanlauf/Neustart, neuer Modulstand, Grenze der Sperre | bestanden | bestanden | bestanden | bestanden |

Zählerbeispiel C15-02 auf #205: während des gehaltenen Abrufs Anmeldung 1, Abruf 1, Speicherung 0, Abmeldung 0; zweiter Weg blockiert (manuell mit Meldung, Anmeldung mit `Error`, Automatik still); nach Freigabe Anmeldung 1, Abruf 1, Speicherung 1, Abmeldung 1, Übernahme 1. C15-05 bis C15-09 bestehen schon auf Basis und #204, weil die `app.d`-Prüfungen und Fehlerpfade älter sind; die gemeinsame Sperre ist die neue Leistung aus #205.

**Fehlende Browserabdeckung (ausdrücklich):** kein Svelte-Build, kein echter Browserklick, kein echtes WebUntis, kein `localStorage`-/IndexedDB-Reload und kein zweiter Tab. Die Sperre ist eine WeakSet im Modul und schützt nicht über Neuladen, Tabs oder Geräte; das ist aus dem Quelltext abgeleitet und in C15-09 als Grenze gemessen, nicht im Browser nachgewiesen.

## Punkt 4: Sequenz, gleiche Zeitstempel, rückwärts laufende Uhr (C14)

| Fall | Inhalt | Basis | #204 | #205 | kombiniert |
|---|---|---|---|---|---|
| C14-01 | drei Pakete, gleicher Abruf-Zeitstempel, rückwärts laufende Uhr, alle sechs Abschlussreihenfolgen | Fehler: nur 2 von 6 enden mit UE | Fehler | bestanden: 6/6 UE, ältere Versuche `Pruefstopp`, Zustand gleich | bestanden |
| C14-02 | `abgerufen`-Zeitstempel bei rückwärts laufender Uhr | fachlich offen | offen | offen | offen |
| C14-03 | Kurz-/Vollabgleich, verworfenes älteres Vollpaket, späteres neues Vollpaket | Fehler: altes Vollpaket wird nicht abgewiesen | Fehler | bestanden | bestanden |
| C14-04 | unabhängige Datenbestände d1/d2 | Fehler | Fehler | bestanden | bestanden |
| C14-05 | fehlgeschlagener neuerer Abruf blockiert älteres Paket nicht | bestanden | bestanden | bestanden | bestanden |
| C14-06 | direkte/geprüfte Übernahme, Paket ohne Sequenz | Fehler | Fehler | bestanden | bestanden |

**Antwort auf die Frage:** Nein, ein verworfenes Vollpaket nach einem Kurzabruf verhindert eine spätere vollständige Aktualisierung nicht. In C14-03 wird zuerst der Kurzabruf angenommen, das danach eintreffende ältere Vollpaket mit `Pruefstopp` abgewiesen; `vollAbgerufen` bleibt dabei unverändert. Ein danach neu abgerufenes Vollpaket mit höherer Sequenz wird angenommen und aktualisiert den vollständigen Stand (`vollAbgerufen` ändert sich). Nur erfolgreiche Übernahmen setzen die Sequenzschwelle; eine abgelehnte Rückfrage oder ein ungültiges neueres Paket blockiert ein älteres Paket nicht (C14-05).

**Offenes Risiko C14-02:** `sequenz` schützt den Datenstand, aber `einstellungen.untis.abgerufen` wird weiterhin bei der Übernahme aus der lokalen Uhr gesetzt. Werden zwei Pakete mit steigender Sequenz bei rückwärts laufender Uhr angenommen (C14-02: E um 13:00, UE um 12:58), springt `abgerufen` von 12:00Z auf 11:58Z zurück. C07-06 prüft nur den abgewiesenen alten Fall und ist grün. Ob ein monotoner Zeitstempel nötig ist, bleibt eine offene Entscheidung; kein Datenverlust, aber die Automatiksteuerung (`faellig`) kann dadurch früher wieder fällig werden.

## Punkt 5: C13-09 und C13-16 auf #204, Bestätigung pro Person

Separat auf #204 (`defc6ff`):

- **C13-09:** Beide Richtungen (Geburtstag nur lokal bzw. nur in WebUntis) stoppen mit `Error` und der Meldung „Abgleich gestoppt. Widersprüchliche Personendaten zur selben Schüler-ID. Bitte die Zuordnung in WebUntis prüfen.“, Zustand unverändert, Note und Notiz bleiben bei der bestehenden Person. Das ist eine unnötige Sperre der legitimen Vornamenskorrektur, deshalb ist C13-09 auf #204 `Fehler` (Soll: Korrektur möglich).
- **C13-16:** Datei-Geburtsdatum 2008-05-06 bei gleicher ID 4001 gegen lokal 2008-03-04: Vorschau 0 Treffer, 1 Konflikt, 0 Neuanlagen, Zustand unverändert, Geburt bleibt 2008-03-04, Note/Notiz bleiben. Ebenfalls unnötige Sperre; C13-16 auf #204 `Fehler`.

Die neuen Paare C13-19 (zu C13-09) und C13-20 (zu C13-16) führen je zwei Welten mit **identischen sichtbaren Eingabefeldern** aus: legitime Korrektur gegen gefährliche Verwechslung. Die App antwortet in beiden Welten identisch (`identischeAntwort = true`). Auf Basis und #205 werden beide automatisch freigegeben (`Fehler`, Umbenennung bzw. Geburtsdatum 2008-05-06); auf #204 und kombiniert sind beide `fachlich offen`: sicherer Stopp mit erhaltenen Noten/Notizen, aber ohne explizite Bestätigung pro Person.

**Keine fachliche Freigabe aus Namensgleichheit:** Gleicher Name, gleiche ID oder gleicher Nachname beweisen keine Identität. Die ausführliche Skizze einer expliziten Bestätigung pro Person (Anzeige der bestehenden Person mit Anzahl Noten/Notizen/Fehlzeiten, drei Entscheidungen: dieselbe Person aktualisieren / andere Person neu anlegen / nichts übernehmen, Bindung an die interne ID, keine Sammelbestätigung, Protokoll ohne Personendaten) steht in `C13-BESTAETIGUNG.md`. Sie ist ein Vorschlag, nicht umgesetzt.

## Punkt 6: Differenzen zum Ausgangsstand nach Ursache

Ausgangsstand für den Vergleich ist der Stand vor diesem Auftrag (154 Fälle, C01 bis C13): Basis 87/61/6, #204 94/54/6. Jetzt 173 Fälle (+19): C07-11/12, C13-19/20, C14 (6), C15 (9). Auf der Basis ergibt das +5 bestandene (92), +13 Fehler (74), +1 offen (7); auf #204 +5 bestandene (99), +11 Fehler (65), +3 offen (9). Ursachen getrennt:

| Ursache | Betroffene Fälle | Wirkung |
|---|---|---|
| PR #205 Abrufreihenfolge, Sperre, Sequenz | C07-01 bis C07-06, C07-08 bis C07-12, C10-C07, C12-04, C14-01, C14-03, C14-04, C14-06, C15-01 bis C15-04 | auf #205 von Fehler zu bestanden; Basis und #204 unverändert; im kombinierten Stand zusätzlich zu #204 |
| PR #204 Identitätskonflikte | C01-01, C02-10, C03-09, C03-10, C03-12, C10-C03, C12-01, C13-04, C13-05, C13-07, C13-09, C13-16, C13-18, C13-19, C13-20 | auf #204 und kombiniert; auf #205 nicht enthalten, dort gelten wieder die Basiswerte |
| Neue Fälle und Testbedingungen | C07-08, C07-09, C07-10, C10-C07, C12-04 angepasst; 19 neue Fälle | Testfehler der alten Bedingungen behoben, neue Abdeckung für Sperre, Sequenz und Bestätigung |
| Offenes Risiko | C14-02 | `abgerufen` bei rückwärts laufender Uhr rückwärts; auf allen Ständen offen |
| Unveränderte alte Befunde | 138 Fälle mit gleichem Status auf allen vier Ständen | bekannte falsche Übernahmen, Doppelanlagen, unvollständige Antworten, Teilimporte, unberechtigte Sperren aus C02 bis C13 |

Einzelbefunde der unveränderten Fälle: C02 (ID-Wechsel, fehlende/widersprüchliche Geburtsdaten), C03 (Datei-/WebUntis-Reihenfolge, Geburtstagswiderspruch), C04 (Schreibweisen/Zuordnung), C05 (gekürzte Klassenbuchantworten), C06 (gekürzte Pläne), C10-C02/C04/C05/C06, C13-02/C13-03/C13-12/C13-13 (falsche Übernahmen/Doppelanlagen/Teilimport) und C13-17 (offen). Die vollständige Tabelle steht in `BERICHT-IDENTITAET.md` und `ergebnisse/abruf-vergleich.json`.

## Befehle (einzeln wiederholbar)

```sh
# vollständiger Lauf je Stand (Basis, #204, #205, lokaler Merge)
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2c-lauf

# C07 (12 Fälle) und Minimaltest
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C07 --seed 20261216 --ausgabe /tmp/qa2c-c07
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/c07-minimal.mts

# C10-Varianten und C13 einzeln
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C10 --seed 20261216 --ausgabe /tmp/qa2c-c10
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C13 --fall C13-09 --seed 20261216
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C13 --fall C13-16 --seed 20261216

# C14 und C15
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C14 --seed 20261216 --ausgabe /tmp/qa2c-c14
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C15 --seed 20261216 --ausgabe /tmp/qa2c-c15
```

App-Tests (keine neuen Abhängigkeiten): auf #205 und kombiniert jeweils Exit 0 für `tests/untisauto.test.ts` (86), `tests/untisverlauf.test.ts` (145), `tests/stammdaten.test.ts` (56 bzw. 61), `tests/untisimport.test.ts` (157) und `tests/untis.test.ts` (17) mit `node --experimental-strip-types tests/<name>.test.ts`.

## Offene Risiken und Grenzen

1. **C14-02:** `abgerufen` kann bei rückwärts laufender Uhr rückwärts springen (offen, kein Datenverlust, beeinflusst die Fälligkeit der Automatik).
2. **Kein Schutz über Tabs, Neuladen oder Geräte:** `sequenz` und `letzterErfolg` leben im Modul bzw. in einer WeakMap; nach Neuladen beginnt die Nummer bei 1, die Sperre ist leer. C15-09 misst diese Grenze; kein Browser-Nachweis.
3. **Keine Serverfrische:** `sequenz` ordnet nur Abrufbeginn im selben Modulleben; Abrufzeit, Paket-ID und Server-Datenstand fehlen weiterhin. Ein älterer Abruf kann inhaltlich neuer sein als ein später gestarteter.
4. **Keine Browserprüfung:** C15 nutzt einen Quelltext-Harness mit echten Modulen und synthetischen Doubles, aber keinen Svelte-Build und keinen echten Klickpfad; C07-02 bleibt eine simulierte Paketübergabe dreier Pakete.
5. **Keine Produktänderung, kein Merge:** Der Patch bleibt ein Prüfsatz unter `docs/qa/qa2c-tests/`. Die fachliche Entscheidung zu Bestätigung pro Person (C13-19/C13-20) und zur Auflösung von C13-17 ist offen; #204 und #205 sind getrennt zu reviewen und erst nach Entscheidung zu integrieren.
