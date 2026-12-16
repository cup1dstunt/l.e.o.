# QA 2C: Kurzbericht (Stand Dateiimport-Nachprüfung 7ede65a)

Auftrag: letzter Abschnitt „Anschlussauftrag für Hermes nach der Prüfung der Abrufreihenfolge“ in `docs/qa/QA2C-Nachpruefung.md` auf `codex/qa2c-identitaet` bei `7ede65a`. Nur `docs/qa/qa2c-tests/` geändert, keine Produktänderung, kein Merge, ausschließlich synthetische Daten. Frühere Berichte: `BERICHT-ABRUF.md` (Abrufreihenfolge), `BERICHT-IDENTITAET.md` (erste Identitätsnachprüfung).

## Stände und Gesamtergebnis (189 Fälle, 17 Gruppen)

| Stand | Commit | App-Baum | bestanden | Fehler | fachlich offen |
|---|---|---|---:|---:|---:|
| #204 früherer Kopf `defc6ff` | `defc6ffe004357057b80f28070bbdc80397aa3f6` | `354c36c409050ddb3471ef1fe1a0c122dce0e03d` | 100 | 76 | 13 |
| #204 neuer Kopf `7ede65a` | `7ede65a1a02a99560776a3cca37568fe39e2d06a` | `28a217223995d14c3f3c7e075f1d918303050c51` | 113 | 62 | 14 |
| lokal kombiniert `7ede65a` + #205 (`0089876`) | `0089876b6ddde8df3bcbc71ea9d49b20216d9e8c` | `7e73a487f35aeffe3d37238bea6d1d2ac0ddce37` | 134 | 41 | 14 |

Alle Läufe: `TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe <dir>`, Node `v26.12.1`. Die lokale Kombination ist nur zur Prüfung gemergt und nicht veröffentlicht. Gegenüber dem letzten Stand (173 Fälle) sind C16 (12 Fälle) und C17 (4 Fälle) neu: 189 Fälle.

**Zusammenspiel:** `7ede65a` behebt C13-02, C13-03, C13-12, C13-13 und neue Dateiimportfälle. Gegenüber `7ede65a` bringt erst die lokale Kombination mit #205 die Abruf- und Sperrfälle C07, C10-C07, C12-04, C14-01/03/04/06 und C15-01 bis C15-04 auf bestanden. Der neue Fund C16-12 bleibt in beiden Ständen; auf `defc6ff` fehlt `dateienAnwenden` (C16-01 bis C16-10, C16-12 Fehler; C16-11 bestanden).

| Gruppe | defc6ff | 7ede65a | kombiniert |
|---|---:|---:|---:|
| C01 | 6/1/0 | 6/1/0 | 6/1/0 |
| C02 | 17/12/1 | 17/12/1 | 17/12/1 |
| C03 | 13/1/0 | 13/1/0 | 13/1/0 |
| C04 | 5/1/2 | 5/1/2 | 5/1/2 |
| C05 | 9/11/1 | 9/11/1 | 9/11/1 |
| C06 | 12/5/0 | 12/5/0 | 12/5/0 |
| C07 | 1/11/0 | 1/11/0 | 12/0/0 |
| C08 | 3/0/1 | 3/0/1 | 3/0/1 |
| C09 | 2/0/0 | 2/0/0 | 2/0/0 |
| C10 | 3/5/0 | 3/5/0 | 4/4/0 |
| C11 | 8/0/0 | 8/0/0 | 8/0/0 |
| C12 | 3/4/0 | 3/4/0 | 4/3/0 |
| C13 | 11/6/3 | 15/2/3 | 15/2/3 |
| C14 | 1/4/1 | 1/4/1 | 5/0/1 |
| C15 | 5/4/0 | 5/4/0 | 9/0/0 |
| C16 | 1/11/0 | 10/1/1 | 10/1/1 |
| C17 | 0/0/4 | 0/0/4 | 0/0/4 |

## Punkt 1: Unveränderte C13-Tests und dateienAnwenden

Die unveränderten Tests C13-02, C13-03, C13-12, C13-13 sind auf `defc6ff` Fehler (zwei Personen, Teilimport, dritte Person) und auf `7ede65a` sowie kombiniert bestanden. C16-01 und C16-02 prüfen die von der WebUntis-Seite verwendete Funktion `dateienAnwenden`:

- **C16-01 bestanden:** Gültige erste Datei (Aylin: E-Mail, Nachteilsausgleich, Klasse, Exportmarkierung) plus durch Geburtsänderung veraltete letzte Datei (Ben) ergibt `undefined`, keine Änderung an Daten, Aylin, Export oder Zählern; die Seite nutzt `dateienAnwenden`; Gegenprobe mit Datei 1 allein ändert alle vier Felder; `stammdatenAnwenden` mit veralteter Vorschau liefert Nullzähler.
- **C16-02 bestanden:** Zwei verschiedene gültige Dateien (Aylin und Ben) werden gemeinsam angewendet, je `zugeordnet 1, mail 1`, Exportmarkierung gesetzt, Kursbestand und Notizenzahl unverändert. Details in `C16-DATEIIMPORT.md`.

## Punkt 2: Zwei und drei Vorschauen, alle Reihenfolgen

- **C16-03 bestanden:** zwei Vorschauen in beiden Reihenfolgen, unterschiedliche Kurswahlen, neue Personen, fehlender Geburtstag; Ergebnis drei neue Personen, 2FOS = Anna + Cem, KBM = Dana, Zähler `neu = 3`.
- **C16-05 bestanden:** drei Vorschauen in allen sechs Reihenfolgen; immer vier neue Personen, 2FOS = Anna + Elif, KBM = Dana + Finn, Zähler `neu = 4`, tatsächlicher Kursbestand stimmt.
- **C16-06 bestanden:** später korrigierte LUSD-Kennung (L-ALT -> L-NEU) bricht mit gültiger zweiter Datei in beiden Reihenfolgen ohne Änderung ab; frische Vorschau mit L-NEU trifft dieselbe Person.
- **C16-07 bestanden:** nachträglich archivierter Kurs bricht in beiden Reihenfolgen ab, auch die gültige zweite Datei ändert nichts, keine Exportmarkierung.
- **C16-08 bestanden:** zwischenzeitlicher WebUntis-Abgleich ohne LUSD: abweichender Geburtstag bricht in beiden Reihenfolgen ab; gleicher Geburtstag ergibt keine zweite Person; bewusst nacheinander neu geprüfte Dateien werden beide erfolgreich angewendet.
- **C16-04 fachlich offen:** zwei Vorschauen mit derselben neuen LUSD-Kennung erzeugen genau eine Person und einen Kurseintrag, aber die erste Datei gewinnt: A>B ergibt Mail `lea.alt@osz-lus.de`, B>A `lea.neu@osz-lus.de`; die zweite Datei wird nicht angerechnet (`mail 0, neu 0`). Reihenfolgeabhängigkeit ohne Hinweis; fachliche Entscheidung offen.
- **C16-12 neuer Fehler (kleinstes Beispiel):** Vorschau Nora Sync, Geburt 2008-01-01, LUSD L-SYNC; zwischenzeitlicher WebUntis-Abgleich legt Nora Sync id 9001, Geburt 2009-12-12 an. `dateienAnwenden` liefert statt Abbruch `neu: 1` und legt eine zweite Person an: `u9001` (untisId 9001, 2009-12-12, lusd null) und `l-L-SYNC` (2008-01-01, LUSD L-SYNC), Zustand geändert und Kurs ergänzt. Ursache: In `nochAktuell` wird die Namens-/Klassenprüfung nur bei `!z.lusd` ausgeführt; bei gesetzter LUSD-Kennung prüft der Filter nur `s.id === dateiId(z)` oder `s.lusd === z.lusd`, nicht die zwischenzeitlich per WebUntis angelegte gleichnamige Person ohne LUSD; `findeSchueler` legt wegen des abweichenden Geburtstags eine neue Person an. Tritt auf `7ede65a` und kombiniert auf; auf `defc6ff` fehlt `dateienAnwenden`. Repro: `--gruppe C16 --fall C16-12 --seed 20261216`.

## Punkt 3: Gleichnamige Dateipersonen und zwei WebUntis-Nummern

- **C16-09 bestanden:** zwei gleichnamige Dateipersonen mit eindeutig verschiedenen Geburtstagen, zwei WebUntis-Nummern in beiden Eingangsreihenfolgen; korrekte Zuordnung über das Geburtsdatum, lokale IDs, Noten und Notizen bleiben bei ihrer Person, keine dritte Person.
- **C16-10 bestanden:** doppelte, unbekannte oder abweichende Geburtstage stoppen mit „Abgleich gestoppt. Mehrere gleichnamige Personen. Bitte die Zuordnung anhand der Geburtsdaten prüfen.“, Zustand gleich, keine dritte Person, Noten/Notizen bleiben.
- **C16-11 bestanden:** zwei WebUntis-Nummern (4001/4002) beanspruchen dieselbe Dateiperson; Stopp ohne Teilimport, Zustand und lokale Spur bleiben, beide Reihenfolgen. C16-11 bestand bereits auf `defc6ff`; die übrigen C16-Fälle scheiterten dort am fehlenden `dateienAnwenden`.

## Punkt 4: Entscheidungstabelle Bestätigung pro Person (C17)

C17-01 bis C17-04 sind ausführbare Sollfälle für **Bestätigen, Überspringen, Verwerfen und Änderungen nach der Bestätigung**. Auf allen drei Ständen sind sie `fachlich offen`: `stammdaten.ts` exportiert keine Bestätigungsfunktion und die WebUntis-Seite hat nur eine Adressbestätigung, keine Bestätigung pro Person. Keine Bestätigung wird simuliert oder als bestandener App-Test gezählt; ein angehängtes Optionsfeld `entscheidung` ist wirkungslos. Die vollständige Tabelle steht in `C13-BESTAETIGUNG.md`. Aktuell: C17-01 keine Änderung; C17-02 Konfliktzeile wird still übersprungen, gültige Ben-Datei angewendet; C17-03 gültige Ben-Datei wird trotz Konflikt in der ersten Datei angewendet (kein gemeinsamer Abbruch); C17-04 keine Bestätigung und keine erneute Prüfung.

## Punkt 5: Vollständige Läufe, Abweichungen und offene Risiken

- **Behoben in `7ede65a`:** C13-02, C13-03, C13-12, C13-13 (unveränderte Tests von Fehler zu bestanden); C16-01 bis C16-10 von Fehler zu bestanden/fachlich offen, weil `dateienAnwenden` und die gemeinsame Vorprüfung vorhanden sind. C13-09, C13-16, C13-17, C13-19, C13-20 bleiben auf `7ede65a` wie auf `defc6ff` (2 Fehler unnötige Sperre, 3 fachlich offen).
- **Neue Abweichungen:** C16-12 (kleinstes Beispiel, Doppelperson durch LUSD plus WebUntis-Zwischenabgleich) und C16-04 (Reihenfolgeabhängigkeit bei gleicher neuer LUSD-Kennung, fachlich offen). C17-01 bis C17-04 bleiben offen, solange die Bedienung fehlt.
- **Durch die lokale Kombination mit #205 zusätzlich bestanden:** C07-01 bis C07-12, C10-C07, C12-04, C14-01/03/04/06, C15-01 bis C15-04; C14-02 bleibt offen (Zeitstempel `abgerufen` bei rückwärts laufender Uhr).
- **Unverändert auf allen drei Ständen:** die bekannten Befunde aus C02, C03, C04, C05, C06, C10, C12 und C13 (41 Fehler im kombinierten Stand), einschließlich C13-09 und C13-16 unnötige Sperren, C05-Kürzungen, C06-Planverluste und C02-ID-Wechsel.
- **Grenzen:** Alles synthetisch, keine echten Dienste/Netzaufrufe, kein Browser, keine Svelte-Kompilierung. C16 nutzt die echten Funktionen aus `stammdaten.ts` und `zusammenfuehren.ts`; die App-Tests wurden zusätzlich direkt über Node ausgeführt.

### Einzelbefehle

```sh
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2c-lauf
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C13 --seed 20261216 --ausgabe /tmp/qa2c-c13
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C16 --seed 20261216 --ausgabe /tmp/qa2c-c16
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C16 --fall C16-12 --seed 20261216
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C17 --seed 20261216 --ausgabe /tmp/qa2c-c17
```

## App-Tests und Stände

App-Tests auf `7ede65a` und kombiniert (jeweils `cd app && node --experimental-strip-types tests/<name>.test.ts`), alle Exit 0: auf `7ede65a` `untisauto` 53, `untisverlauf` 110, `stammdaten` 69, `untisimport` 157, `untis` 17 Prüfungen; auf kombiniert `untisauto` 86, `untisverlauf` 145, `stammdaten` 69, `untisimport` 157, `untis` 17. Keine Produktdatei geändert; `git diff --name-only origin/main...HEAD` zeigt nur `docs/qa/qa2c-tests/`.

Vergleichsdateien: `ergebnisse/dateiimport-vergleich.json` (Fallstatus je Stand, Differenzen) und `ergebnisse/dateiimport-uebersicht.json` (Kennzahlen). Details: `C16-DATEIIMPORT.md`, `C13-BESTAETIGUNG.md`, `C07-NACHPRUEFUNG.md`.

## Urteil

`7ede65a` behebt die Datei-Atomarität und die gleichnamigen Dateipersonen aus C13-02/03/12/13 sowie C16-01 bis C16-10; der neue Fehler C16-12 (LUSD in der Datei umgeht die Konfliktprüfung nach WebUntis-Zwischenabgleich) ist vor einer Freigabe zu beheben. C16-04 und C17-01 bis C17-04 bleiben fachlich offen. Keine Produktänderung, kein Merge.
