# QA 2C · C16-Nachprüfung zu LUSD-Konflikten (0d622d8)

Stand: PR #204 `codex/qa2c-identitaet` bei `0d622d82300bf99ccd6ea2267c1938df69839277` (App-Baum `7aca50d37e1f8dbad3fe2283244c4c427288982b`), verglichen mit dem vorherigen Kopf `7ede65a1a02a99560776a3cca37568fe39e2d06a` (App-Baum `28a217223995d14c3f3c7e075f1d918303050c51`) und der lokalen Kombination von `0d622d8` mit #205 `06bd68d5e18ea54c7a9eba03fbb723ad7ef4e0c6` (`d8ac0fcd7a7b499b8be24c70371a66d9402b953a`, App-Baum `04ba67446b3572ea4075d126a048947c15e2196f`). Ausschließlich synthetische Daten, keine Produktänderung, kein Merge.

## Zuerst: unveränderter Prüfsatz (189 Fälle, Commit 271ce84)

Der unveränderte Satz wurde vor jeder Teständerung auf den drei Ständen ausgeführt. Wegen der im Auftrag genannten Harness-Lücke fehlen in `aufrufwege.mts` die neuen Exporte `lusdKonflikt` und `dateienAnwenden`; die C15-Seitenprüfungen brechen deshalb mit `TypeError: lusdKonflikt is not a function` ab. Die C16-Ergebnisse zeigen die beabsichtigte Verhaltensänderung: C16-12 besteht jetzt, der alte C16-04 scheitert mit widersprüchlicher Mail (er verlangte noch eine automatische Anlage).

| Stand | Commit | bestanden | Fehler | fachlich offen | C15 | C16 |
|---|---|---:|---:|---:|---|---|
| #204 vorher `7ede65a` | `7ede65a` | 113 | 62 | 14 | 5 bestanden, 4 Fehler | 10 bestanden, 1 Fehler, 1 offen |
| #204 neu `0d622d8` (unverändert) | `0d622d8` | 109 | 67 | 13 | 0/9 (Harness: `lusdKonflikt is not a function`) | 11 bestanden, 1 Fehler (C16-04) |
| lokal `0d622d8` + #205 (unverändert) | `d8ac0fc` | 127 | 49 | 13 | 1/9 (nur C15-01; 8× Harness-Fehler) | 11 bestanden, 1 Fehler |

Rohwerte: `ergebnisse/c16-baseline-unveraendert.json`.

**Harness korrigiert:** `aufrufwege.mts` lädt `stammdaten.ts` nun als Namespace (`import(pathToFileURL(...))`) und reicht die vorhandenen Exporte (`FELDER`, `stammdatenPruefen`, `stammdatenAnwenden`, `dateienAnwenden`, `lusdKonflikt`, `schulmailsEinlesen`, `mailStand`) in `deps` durch; ältere Stände ohne einzelne Exporte bekommen Stub-Fallbacks. Damit bestehen im kombinierten Stand alle neun C15-Prüfungen (`9 bestanden, 0 Fehler`), auf `0d622d8` weiterhin 5/9 (die vier übrigen brauchen die #205-Sperre).

## Ergebnisse nach der Erweiterung (197 Fälle, 17 Gruppen)

| Stand | Commit | bestanden | Fehler | fachlich offen |
|---|---|---:|---:|---:|
| #204 vorher `7ede65a` | `7ede65a` | 115 | 69 | 13 |
| #204 neu `0d622d8` | `0d622d8` | 120 | 62 | 15 |
| lokal `0d622d8` + #205 | `d8ac0fc` | 141 | 41 | 15 |

Alle Läufe: `TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe <dir>`, Node `v26.12.1`. Gegenüber 189 Fällen sind C16-13 bis C16-20 neu (8 Fälle); C16 hat jetzt 20 Fälle. C16-Status: auf `7ede65a` 12/8/0, auf `0d622d8` und kombiniert 17 bestanden / 1 Fehler (C16-18) / 2 fachlich offen (C16-19, C16-20). C17 bleibt auf allen Ständen 0/0/4.

## Punkt 1: C16-12 in beiden Importwegen und Gegenproben

- **C16-12 bestanden auf `0d622d8` und kombiniert; Fehler auf `7ede65a`:** WebUntis legt Nora Sync (id 9001, Geburt 2009-12-12) an, die alte Vorschau hat Nora Sync (Geburt 2008-01-01, LUSD L-SYNC). Auf `0d622d8` stoppen **beide** Importwege: `dateienAnwenden` liefert `undefined`, `stammdatenAnwenden` liefert `{zugeordnet: 0, geburt: 0, mail: 0, neu: 0}`. Zustand vollständig gleich; bestehende Person `u9001` mit Note 7 und Notiz bleibt, Kurs 2FOS enthält genau einmal `u9001`, keine zweite Person `l-L-SYNC`. Auf `7ede65a` entsteht die Doppelperson in beiden Wegen (Details im vorherigen Bericht `BERICHT-7ede65a.md`).
- **C16-15 bestanden auf allen Ständen:** Gegenproben:
  - zwei verschiedene LUSD-Kennungen (`L-WEB` an bestehender Person, `L-FILE` in Datei) bleiben bei gleichem Namen/Geburtstag/Klasse getrennt: zwei Personen, bestehende Note/Notiz bleiben, beide im Kurs;
  - bestehende Person ohne LUSD + Datei mit LUSD `L-SYNC`, gleicher Geburtstag: Treffer, eine Person, LUSD wird gesetzt, kein Duplikat;
  - bestehende Person mit LUSD `L-WEB` + Datei ohne LUSD, gleicher Geburtstag: Treffer, eine Person, LUSD bleibt `L-WEB`, Mail wird aktualisiert;
  - frische Vorschau nach dem WebUntis-Abgleich (Geburt 12.12.2009, LUSD L-SYNC) trifft `u9001` über `dateienAnwenden` und `stammdatenAnwenden`, setzt LUSD, keine Doppelperson; Note/Notiz/Kurs bleiben einmal.

## Punkt 2: C16-04 getrennt nach identischen und widersprüchlichen Zeilen

- **C16-04 identische Zeilen bestanden auf allen Ständen:** Zwei gleichzeitig geladene Vorschauen mit identischer LUSD-Kennung `L-SAME` und identischen Feldern (Name, Klasse, Geburtstag, Schulmail, NTA) ergeben in beiden Reihenfolgen genau eine Person `l-L-SAME`, genau einen Kurseintrag in 2FOS und zusammen `neu = 1, Geburtstag = 1, Mail = 1`; auf `0d622d8` ist `lusdKonflikt` leer.
- **C16-13 widersprüchliche Zeilen bestanden auf `0d622d8` und kombiniert; Fehler auf `7ede65a`:** Unterschiedliche Schulmail oder unterschiedlicher Nachteilsausgleich stoppen mit `lusdKonflikt` und `dateienAnwenden -> undefined` in beiden Reihenfolgen sowie bei Einschub einer gültigen dritten Aylin-Datei vor oder hinter dem Konflikt. Kein Lea, keine Aylin-Änderung, Zustand/Notizen gleich, Zähler 0. Der Konflikt nennt Dateiindex und beide Zeilen.
- **C16-14 Abwahl bestanden auf `0d622d8` und kombiniert; Fehler auf `7ede65a`:** Bei zwei widersprüchlichen Lea-Dateien (A Mail alt, B Mail neu + NTA) wird nach Abwahl genau die gewählte Quelle angewendet, in beiden Reihenfolgen. Nur die gewählte Datei zählt `neu=1, Geburtstag=1, Mail=1`; die nicht gewählte liefert überall 0; eine Person, ein Kurseintrag. `lusdKonflikt` ist nach Abwahl leer.
- **C16-16 vorhandene Treffer und fehlende Werte bestanden auf `0d622d8`/kombiniert; Fehler auf `7ede65a`:** Zwei vorhandene Treffer mit unterschiedlicher Mail oder fehlend vs gefüllter Mail stoppen vor jeder Änderung; Note/Notiz/Mail bleiben. Zwei identische Treffer ergeben zwei Zuordnungen, eine Mail-Aktualisierung, eine Person. Zwei identische neue Zeilen ohne Geburtstag/Mail/NTA ergeben eine Person und einen Kurseintrag.
- **C16-17 mehrere Kurse, drei Dateien, nicht ausgewählte Zeilen bestanden auf `0d622d8`/kombiniert; Fehler auf `7ede65a`:** Mit zwei Kursen derselben Klasse (`k-fos`, `k-fos2`) stoppt der Widerspruch zwischen A/B (identisch) und C (andere Mail) in allen sechs Reihenfolgen vor jeder Änderung. Nach Abwahl von C werden A und B in beiden Kursen je einmal angelegt, Zähler der abgewählten Datei 0, Summe `neu=1, Geburtstag=1, Mail=1`. Drei identische Dateien in zwei Kursen ergeben eine Person und je einen Kurseintrag.

## Punkt 3: Hinweise, Unterschiede, unnötige Sperren

- **C16-18 Fehler (neuer UI-Befund):** `lusdKonflikt` wertet auch `geschlecht`, `abgang` und `untisId` als Unterschied. Der Konflikt-Hinweis in `webuntis/+page.svelte` zeigt aber nur Geburtsdatum, Schulmail und Nachteilsausgleich sowie Dateinummer/Name/Klasse. Bei zwei Zeilen, die sich nur im Geschlecht unterscheiden (sonst identisch), sind beide Hinweiszeilen bis auf „Datei 1/2“ gleich; der Grund der Sperre ist nicht erkennbar. Quelltextprüfung: `geschlecht`, `abgang`, `untisId` werden im Hinweisblock nicht gerendert. Positiv: Dateinummern, Name/Klasse, Geburtsdatum mit „fehlt“, Schulmail mit „fehlt“, NTA „angegeben/fehlt“ und Handlungsanweisung sind vorhanden; der Übernehmen-Knopf ist bei `!!konflikt` deaktiviert.
- **C16-19 fachlich offen (mögliche unnötige Sperre):** Sonst identische Zeilen mit derselben LUSD-Kennung und Klasse `2FOS 25-1` vs `2fos 25-1` werden gesperrt, obwohl `klasseGleich` beide Schreibweisen als dieselbe Klasse behandelt. `lusdKonflikt` vergleicht den Klassenstring strikt. Zu klären, ob das eine gewollte Sicherheitsregel oder eine unnötige Sperre ist.
- **C16-20 fachlich offen (Hinweis bei drei Dateien):** Bei drei Dateien mit drei verschiedenen Schulmails liefert `lusdKonflikt` nur das erste Paar (Datei 1 und 2); die Seite gibt nur `[konflikt.a, konflikt.b]` aus. Die dritte Abweichung wird erst nach Abwahl einer Datei sichtbar. Alle drei Unterschiede sind nicht gleichzeitig erkennbar.
- **Reale Browserabdeckung (separat, nicht Teil der Node-Funktionstests):** Auf `0d622d8` (App-Baum `7aca50d3…`) die gebaute App mit Fantasie-Sicherung im echten Chromium geladen und zwei CSV-Dateien über die WebUntis-Seite eingelesen. Einzelheiten und exakte Hinweistexte in `BROWSER-C16.md`. Ergebnis: Mail-Konflikt zeigt beide Mails, deaktiviert „Übernehmen“ und verschwindet nach Abwahl einer Quelle (Knopf wieder aktiv); Geschlechts-Konflikt zeigt zwei bis auf die Dateinummer identische Zeilen, also denselben UI-Befund wie C16-18.

## Punkt 4: Vollständige Läufe, App-Tests, Abweichungen

- **Behoben in `0d622d8`:** C16-12 (beide Importwege), C16-13 (widersprüchliche Mail/NTA), C16-14 (Abwahl/Quelle/Zähler), C16-16 (vorhandene Treffer/fehlende Werte), C16-17 (mehrere Kurse/drei Dateien). C16-15 war bereits auf `7ede65a` bestanden; C16-19/C16-20 werden auf `0d622d8` als fachlich offen statt fehlendem `lusdKonflikt` ausgewiesen.
- **Neu/offen:** C16-18 (Hinweis zeigt Geschlecht/Abgang/untisId nicht), C16-19 (mögliche unnötige Klassenschreibweisen-Sperre), C16-20 (nur erstes Konfliktpaar im Hinweis). C17-01 bis C17-04 bleiben `fachlich offen` (keine Bestätigung pro Person; Option `entscheidung` wirkungslos).
- **Kombination mit #205:** Gegenüber `0d622d8` bestehen zusätzlich C07-01 bis C07-06, C07-08 bis C07-12, C10-C07, C12-04, C14-01/03/04/06 und C15-01 bis C15-04 (C15 insgesamt 9/9 mit korrigiertem Harness). C14-02 bleibt offen. Die übrigen 41 Fehler im kombinierten Stand sind die bekannten Befunde aus C02, C03, C04, C05, C06, C10, C12 und C13 (u.a. C13-09/C13-16 unnötige Sperren).
- **App-Tests auf `0d622d8` und kombiniert:** alle Exit 0; auf `0d622d8` `untisauto` 53, `untisverlauf` 110, `stammdaten` 79, `untisimport` 157, `untis` 17; auf kombiniert `untisauto` 86, `untisverlauf` 145, `stammdaten` 79, `untisimport` 157, `untis` 17.
- **Grenzen:** Synthetische Daten, keine echten Dienste/Netzaufrufe, keine Svelte-Kompilierung in den C16-Funktionstests; der Browserlauf ist separat in `BROWSER-C16.md` beschrieben. Keine Produktänderung.

## Repro

```sh
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2c-c16
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C16 --fall C16-12 --seed 20261216
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C16 --fall C16-18 --seed 20261216
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C15 --seed 20261216 --ausgabe /tmp/qa2c-c15
```
