# QA 2C: Kurzbericht (Stand C16-Nachprüfung 0d622d8)

Auftrag: letzter Abschnitt „Anschlussauftrag für Hermes zu C16“ in `docs/qa/QA2C-Nachpruefung.md` auf `codex/qa2c-identitaet` bei `0d622d8`, einschließlich Hinweis zum Testaufbau in `aufrufwege.mts`. Nur `docs/qa/qa2c-tests/` geändert, keine Produktänderung, kein Merge, ausschließlich synthetische Daten. Vorherige Berichte: `BERICHT-7ede65a.md`, `BERICHT-ABRUF.md`, `BERICHT-IDENTITAET.md`.

## Zuerst: unveränderter Prüfsatz (189 Fälle) und Testaufbau

Vor jeder Teständerung mit Commit 271ce84 ausgeführt:

| Stand | Commit | bestanden | Fehler | fachlich offen |
|---|---|---:|---:|---:|
| #204 vorher `7ede65a` | `7ede65a1a02a99560776a3cca37568fe39e2d06a` | 113 | 62 | 14 |
| #204 neu `0d622d8` | `0d622d82300bf99ccd6ea2267c1938df69839277` | 109 | 67 | 13 |
| lokal `0d622d8` + #205 | `d8ac0fcd7a7b499b8be24c70371a66d9402b953a` | 127 | 49 | 13 |

Auf `0d622d8` und kombiniert fehlten im alten Harness `lusdKonflikt` und `dateienAnwenden` in `deps`; C15-Seitenprüfungen meldeten `TypeError: lusdKonflikt is not a function`. C16 zeigte die neue Wirkung: C16-12 besteht, der alte C16-04 (widersprüchliche Mail mit Anlageerwartung) scheitert. **Harness korrigiert:** `aufrufwege.mts` lädt `stammdaten.ts` als Namespace des jeweiligen Prüfstands und reicht alle vorhandenen Exporte durch; ältere Stände ohne Exporte fallen auf Stubs zurück. Danach im kombinierten Stand C15 9/9 bestanden (auf `0d622d8` weiter 5/9, weil #205 fehlt). Rohwerte: `ergebnisse/c16-baseline-unveraendert.json`.

## Gesamtergebnis der erweiterten Suite (197 Fälle, 17 Gruppen)

| Stand | Commit | App-Baum | bestanden | Fehler | fachlich offen |
|---|---|---|---:|---:|---:|
| #204 vorher `7ede65a` | `7ede65a` | `28a217223995d14c3f3c7e075f1d918303050c51` | 115 | 69 | 13 |
| #204 neu `0d622d8` | `0d622d82…` | `7aca50d37e1f8dbad3fe2283244c4c427288982b` | 120 | 62 | 15 |
| lokal `0d622d8` + #205 `06bd68d` | `d8ac0fcd…` | `04ba67446b3572ea4075d126a048947c15e2196f` | 141 | 41 | 15 |

Node `v26.12.1`, `TZ=Europe/Berlin`, Seed 20261216, Befehl `einstieg.mts --gruppe alle --seed 20261216 --ausgabe <dir>`. Die lokale Kombination ist nur zum Prüfen gemergt und nicht veröffentlicht. C16 umfasst jetzt 20 Fälle (C16-13 bis C16-20 neu).

| Gruppe | 7ede65a | 0d622d8 | kombiniert |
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
| C13 | 15/2/3 | 15/2/3 | 15/2/3 |
| C14 | 1/4/1 | 1/4/1 | 5/0/1 |
| C15 | 5/4/0 | 5/4/0 | 9/0/0 |
| C16 | 12/8/0 | 17/1/2 | 17/1/2 |
| C17 | 0/0/4 | 0/0/4 | 0/0/4 |

## Punkt 1: C16-12 und Gegenproben

- **C16-12 behoben (bestanden auf `0d622d8` und kombiniert):** Beide Importwege stoppen: `dateienAnwenden -> undefined`, `stammdatenAnwenden -> {zugeordnet:0, geburt:0, mail:0, neu:0}`. Zustand vollständig gleich; bestehende Person `u9001` mit Note und Notiz bleibt, Kurs 2FOS enthält `u9001` genau einmal, keine zweite Person `l-L-SYNC`.
- **C16-15 Gegenproben bestanden auf allen Ständen:** Zwei verschiedene LUSD-Kennungen (`L-WEB`, `L-FILE`) bleiben bei gleichem Namen/Geburtstag getrennt; einseitig vorhandene Kennung mit gleichem Geburtstag trifft dieselbe Person (ohne Duplikat, LUSD wird gesetzt bzw. bleibt); frische Vorschau nach WebUntis-Abgleich trifft `u9001` über beide Importwege, keine Doppelperson, Note/Notiz/Kurs einmal.

## Punkt 2: C16-04 getrennt

- **C16-04 identische Zeilen bestanden auf allen Ständen:** Zwei Dateien mit identischer LUSD-Kennung und identischen Feldern ergeben genau eine Person `l-L-SAME`, einen Kurseintrag und zusammen `neu=1, Geburtstag=1, Mail=1`; beide Reihenfolgen.
- **C16-13 widersprüchliche Mail/NTA bestanden auf `0d622d8`/kombiniert (Fehler auf `7ede65a`):** Unterschiedliche Mail oder NTA stoppen mit `lusdKonflikt` und `dateienAnwenden -> undefined` in beiden Reihenfolgen sowie mit gültiger dritter Datei davor/danach; Zustand, Notizen und Aylin-Mail unverändert, Zähler 0.
- **C16-14 Abwahl bestanden (Fehler auf `7ede65a`):** Nach Abwahl genau die gewählte Quelle samt Zählern (`neu=1, Geburtstag=1, Mail=1` nur bei gewählter Datei, 0 bei abgewählter), eine Person, ein Kurs; beide Reihenfolgen.

## Punkt 3: Variationen, Hinweise, unnötige Sperren

- **C16-16 vorhandene Treffer/fehlende Werte bestanden (Fehler auf `7ede65a`):** Unterschiedliche oder fehlend vs gefüllte Mail bei zwei Treffern stoppen vor jeder Änderung, Note/Notiz/Mail bleiben; identische Treffer ergeben zwei Zuordnungen, eine Mail-Aktualisierung, eine Person; identische neue Zeilen ohne Geburtstag/Mail/NTA ergeben eine Person.
- **C16-17 mehrere Kurse/drei Dateien/nicht ausgewählte Zeilen bestanden (Fehler auf `7ede65a`):** Zwei Kurse derselben Klasse, drei Dateien (A/B identisch, C abweichend): alle sechs Reihenfolgen stoppen vor Änderung; C abgewählt: eine Person in beiden Kursen, Zähler der abgewählten Datei 0; drei identische Dateien: eine Person, je ein Eintrag in beiden Kursen.
- **C16-18 Fehler (neuer UI-Befund):** `lusdKonflikt` wertet `geschlecht`, `abgang`, `untisId` als Konflikt, der Hinweisblock zeigt aber nur Geburtsdatum, Schulmail, NTA (plus Dateinummer/Name/Klasse). Bei nur unterschiedlichem Geschlecht sind beide Hinweiszeilen bis auf „Datei 1/2“ identisch; der Sperrgrund ist nicht erkennbar.
- **C16-19 fachlich offen (mögliche unnötige Sperre):** `2FOS 25-1` vs `2fos 25-1` bei sonst identischen Zeilen wird gesperrt, obwohl `klasseGleich` beide Schreibweisen gleich behandelt.
- **C16-20 fachlich offen:** Bei drei widersprüchlichen Dateien liefert `lusdKonflikt` nur das erste Paar; die dritte Abweichung erscheint erst nach Abwahl.
- **Reale Browserabdeckung separat:** In `BROWSER-C16.md` mit gebauter App auf `0d622d8` im echten Chromium geprüft: Mail-Konflikt zeigt beide Mails und Sperre, nach Abwahl verschwindet sie und Knopf wird aktiv; Geschlechts-Konflikt zeigt bis auf Dateinummer identische Zeilen. Keine Programmfehler im Browser.
- **C17:** C17-01 bis C17-04 bleiben auf allen Ständen `fachlich offen` (keine Bestätigung pro Person; keine Simulation).

## Punkt 4: Läufe, App-Tests, Abweichungen

- **Behoben in `0d622d8`:** C16-12 (beide Importwege), C16-13, C16-14, C16-16, C16-17; C16-15 war bereits bestanden. C16-18 ist neuer UI-Befund; C16-19/C16-20 sind fachlich offen. Gegenüber `7ede65a` keine neuen Regressionen außerhalb der offenen Punkte.
- **Kombination mit #205:** zusätzlich C07-01 bis C07-06, C07-08 bis C07-12, C10-C07, C12-04, C14-01/03/04/06, C15-01 bis C15-04; C15 mit korrigiertem Harness 9/9. C14-02 bleibt offen; die bekannten 41 Fehler (C02, C03, C04, C05, C06, C10, C12, C13) bleiben unverändert.
- **App-Tests:** auf `0d622d8` und kombiniert alle Exit 0; `0d622d8`: `untisauto` 53, `untisverlauf` 110, `stammdaten` 79, `untisimport` 157, `untis` 17; kombiniert: `untisauto` 86, `untisverlauf` 145, `stammdaten` 79, `untisimport` 157, `untis` 17.
- **Grenzen:** C16/C17 rein synthetische Node-Funktionstests; C15 Quelltext-Harness ohne Browser; separater Browserlauf siehe `BROWSER-C16.md`.

## Dateien

`BERICHT.md` (dieser), `BERICHT-7ede65a.md`, `C16-DATEIIMPORT.md`, `BROWSER-C16.md`, `C13-BESTAETIGUNG.md`, `aufrufwege.mts`, `c16.mts`, `einstieg.mts`, `ergebnisse/c16-baseline-unveraendert.json`, `ergebnisse/c16-vergleich.json`, `ergebnisse/c16-uebersicht.json`. Keine Produktdatei geändert.

## Urteil

`0d622d8` behebt C16-12 in beiden Importwegen und die widersprüchlichen/ausgewählten LUSD-Fälle C16-13, C16-14, C16-16, C16-17. Offen bleiben der unvollständige Konflikthinweis C16-18 (Geschlecht/Abgang/untisId nicht sichtbar), die mögliche unnötige Klassenschreibweisen-Sperre C16-19, die eingeschränkte Drei-Dateien-Anzeige C16-20 sowie C17-01 bis C17-04. Keine Produktänderung, kein Merge.
