# QA 2C · Nachprüfung C07: Abrufreihenfolge, Sperren und Metadaten

Diese Notiz dokumentiert den C07-Nachprüfungsstand zum Anschlussauftrag `docs/qa/QA2C-Abrufreihenfolge.md` (Branch `codex/qa2c-abgleich`). Geprüfte Stände (jeweils `HEAD` und App-Baum):

| Stand | Commit | App-Baum | Bedeutung |
|---|---|---|---|
| Basis `main` | `7331d2a4f02c83f5194b64b99f18215d274d20b3` | `b9e863ab17162936cc8a894cacd843bbf2a80f98` | Ausgangsstand, ohne #204 und ohne #205 |
| PR #204 `codex/qa2c-identitaet` | `defc6ffe004357057b80f28070bbdc80397aa3f6` | `354c36c409050ddb3471ef1fe1a0c122dce0e03d` | nur Identitätskonflikte |
| PR #205 `codex/qa2c-abgleich` | `06bd68d5e18ea54c7a9eba03fbb723ad7ef4e0c6` | `b8c18e5398e0cc5950a6677c52a8c9a21e18b16a` | nur Abrufreihenfolge, Sperren und Sequenz |
| lokal kombiniert `deepseek/qa2c-kombi` | `35a422bbbaea73860097e1397edc444e5bc072cf` | `ad4357bf1a58869a18a0784b8155fe7922e4da1b` | lokaler Merge #205 + #204, nicht veröffentlicht |

## 1. Unveränderter C07-Satz auf #205 (acht von zehn grün)

Der C07-Satz aus PR #203 (`bd4272e`, Fälle C07-01 bis C07-10) wurde vor jeder Anpassung auf `06bd68d` ausgeführt:

```sh
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C07 --seed 20261216 --ausgabe /tmp/qa2c-c07-vorher
```

Ergebnis: **8 bestanden, 2 Fehler** (C07-08, C07-09). C07-10 war grün, weil das Paket auf #205 das Feld `sequenz` trägt; die alte Testbedingung suchte irgendein Zeit-, Versions- oder Reihenfolgefeld und die alte Überschrift behauptete weiterhin, das Paket trage keine Zeit- oder Versionsinformation.

| Fall | Alte Testbedingung (PR #203) | Befund auf #205 | Neue Testbedingung (dieser Stand) |
|---|---|---|---|
| C07-08 | E(12:00) und UE(12:10) abrufen; im Rückweg UE(12:10) übernehmen, danach dasselbe ältere E-Paket erneut als Folgeabruf erwarten (`UE -> E`) | Fehler, weil #205 das ältere E-Paket mit `Pruefstopp` abweist; Status bleibt `UE` statt `E` | Für die legitime Korrektur UE zuerst anwenden und danach ein **neu abgerufenes** E-Paket (höhere Sequenz) abrufen und anwenden (`UE -> E`). Die Wiederverwendung des alten E-Pakets wird unabhängig davon als `Pruefstopp` mit Zustands- und Zeitstempelgleichheit belegt (im Fall und in C07-11). |
| C07-09 / `c07-minimal.mts` | Altes Paket anwenden und nur den Zielstatus prüfen; eine Ausnahme galt als unerwarteter Fehler | Fehler: der korrekte `Pruefstopp` wurde als unerwartete Ausnahme gewertet | Erwartet ausdrücklich `Pruefstopp` mit der Meldung „Ein neuerer WebUntis-Abgleich wurde bereits übernommen. Der bisherige Stand bleibt erhalten.“, Status `UE` sowie vollständige Zustandsgleichheit einschließlich `einstellungen.untis.abgerufen` und `vollAbgerufen`. Andere Ausnahmen oder fehlender Stopp zählen als Fehler. |
| C07-10 | Irgendein Zeit-, Versions- oder Reihenfolgefeld im Paket | Grün, obwohl die Überschrift „keine Zeit- oder Versionsinformation“ falsch war | Prüft `sequenz` als laufende Nummer und weist Abrufstart/-ende, Paket-ID und Server-Datenstand/Version getrennt als weiterhin fehlend aus. |

Ergebnis nach Anpassung auf #205: **C07-01 bis C07-12, 12 bestanden, 0 Fehler**; auf Basis und #204 bleiben C07-01 bis C07-06 und C07-08 bis C07-12 rot, nur C07-07 ist dort grün.

## 2. Älteres Paket als Folgeabruf: alte und neue Bedingung je Fall

Frühere Tests verwenden ein bereits abgerufenes älteres Paket als Folgeabruf. Auf #205 werden diese Versuche abgewiesen. Die Fälle belegen das jetzt einzeln:

| Fall | Wiederverwendetes altes Paket | Alter Stand (Basis/#204) | #205 / kombiniert |
|---|---|---|---|
| C07-01 | `alt` (offen, 12:00) nach `neu` (UE, 12:10) | Fehler: Status wird offen | bestanden: Pruefstopp, Status UE; `alterVersuchFehler` protokolliert |
| C07-02 | alle sechs Reihenfolgen mit drei Paketen; jedes ältere nach einem neueren | Fehler: 4 von 6 Rückschritte | bestanden: 6 von 6 Status UE, ältere Versuche mit Pruefstopp |
| C07-03 | `alt` nach `neu`, automatisch und manuell bestätigt | Fehler: beide überschreiben | bestanden: beide stoppen als Pruefstopp |
| C07-04 | volles `alt` nach kurzem `neu` | Fehler: volles Paket überschreibt Kurzkorrektur | bestanden: Pruefstopp, Kurzkorrektur bleibt |
| C07-05 | `alt` nach `neu` bei gleichem Zeitstempel 12:00 | Fehler: Status wird offen | bestanden: Pruefstopp, Status UE |
| C07-06 | `alt` nach `neu` bei rückwärts laufender Uhr | Fehler: Status und `abgerufen` gehen zurück | bestanden: Pruefstopp, Status UE und `abgerufen` bleiben |
| C07-08 | altes E-Paket nach UE (separate Teilprüfung im Fall) | Fehler | bestanden: Pruefstopp, Zustand und Zeitstempel bleiben |
| C07-11 | `alt` (offen) nach `neu` (UE), separates Prüfstück | Fehler | bestanden: Pruefstopp mit exakter Meldung, Zustand und Zeitstempel gleich |
| C07-12 | direktes `uebernehmen` und `geprueftUebernehmen` mit altem Paket | Fehler | bestanden: Error bzw. Pruefstopp; Paket ohne `sequenz` bleibt kompatibel |
| C10-C07 | 215 Varianten: älteres Paket nach neuerem, Gegenprobe umgekehrt | Fehler: 215/215 Fehlerfälle | bestanden: 0/215 Fehlerfälle, 0/215 Gegenprobenfehler |
| C12-04 | `alt` (offen) nach `neu` (UE) | Fehler: Status wird offen | bestanden: Pruefstopp, Zustand und Zeitstempel gleich |

`C12-04` fing den neuen `Pruefstopp` zunächst nicht ab und galt deshalb auf #205 als unerwartete Ausnahme; die Testbedingung ist jetzt auf den erwarteten Stopp mit vollständiger Zustandsgleichheit umgestellt.

## 3. Neue Mechanik in #205

- **Sequenznummer:** `holen` vergibt beim Abrufbeginn eine modulweit laufende Nummer `sequenz` (`letzteSequenz`, ab 1) und legt sie in das Paket. Sie ist unabhängig von der Geräteuhr und vom Abschlusszeitpunkt.
- **Erfolgsgrenze je Datenbestand:** `geprueftUebernehmen` und `uebernehmen` merken sich in einer WeakMap je `Daten`-Objekt die Sequenz der letzten **erfolgreichen** Übernahme. Ein Paket mit `sequenz < letzterErfolg` wird abgewiesen; gleiche Sequenz ist zulässig; Pakete ohne `sequenz` bleiben kompatibel (manuelle Paketbauart).
- **Meldungen:** direkte Übernahme wirft `Error`, geprüfte Übernahme `Pruefstopp`, jeweils mit „Ein neuerer WebUntis-Abgleich wurde bereits übernommen. Der bisherige Stand bleibt erhalten.“ Die Prüfung erfolgt vor jeder Datenänderung; Zustand, `abgerufen` und `vollAbgerufen` bleiben unverändert.
- **Nur erfolgreiche Übernahmen zählen:** Eine abgelehnte Rückfrage oder ein ungültiges neueres Paket setzt die Sequenzgrenze nicht; ein danach übernommenes älteres Paket ist weiter zulässig (C14-05).
- **Gemeinsame Sperre:** `starteUntisAbgleich(daten, lauf)` in `untisauto.ts` hält eine WeakSet-Sperre je `Daten`-Objekt. Die WebUntis-Seite (`abgleichen`, `manuellAbgleichen`), die Automatik (`untisAutoVersuchen`) und die Anmeldungen-Seite (`untisAnmeldenUndAbgleichen`) verwenden dieselbe Funktion. Ein zweiter Lauf auf demselben Datenbestand wird abgewiesen: manuell sichtbar mit „WebUntis wird gerade abgeglichen. Bitte warte, bis der Abgleich abgeschlossen ist.“, Anmeldung mit `Error`, Automatik still. Nach Erfolg und Fehler wird freigegeben. Die Sperre ist nur im Arbeitsspeicher je Tab/Modulinstanz; sie schützt nicht über Neuladen, Tabs oder Geräte hinweg (C15-04, C15-09).
- **Unabhängige Datenbestände:** Schwelle und Sperre gelten je `Daten`-Objekt, nicht global (C14-04, C15-06).
- **Kurz und Voll:** `vollAbgerufen` wird weiterhin nur bei erfolgreicher voller Übernahme gesetzt. Ein älteres, abgewiesenes Vollpaket verändert `vollAbgerufen` nicht; ein späteres neues Vollpaket mit höherer Sequenz wird angenommen. Ein verworfenes Vollpaket nach einem Kurzabruf verhindert die spätere vollständige Aktualisierung nicht (C14-03).

## 4. Vorhandene und fehlende Information im Paket

| Information | Stand #205 | Entscheidungswert |
|---|---|---|
| `sequenz` | neu, laufende lokale Nummer je Abrufbeginn | ordnet Pakete desselben Modullebens nach Abrufbeginn; nicht über Neustart, Tab oder Gerät |
| Abrufstart / Abrufende | weiterhin **fehlt** | fehlt für fachliche Frische |
| Paket-ID / Request-ID | weiterhin **fehlt** | fehlt |
| Server-Datenstand / Version / Prüfsumme | weiterhin **fehlt** | fehlt; ein älterer Abruf kann inhaltlich neuer sein als ein später gestarteter |
| `von`, `bis`, `tageVon`, `tageBis`, `klassenbuchAb`, `prueftage` | vorhanden | Zeitraum/Fenster, kein Datenstand |
| `einstellungen.untis.abgerufen` | lokal bei Übernahme gesetzt | Übernahmezeit, nicht Abrufzeit; bei rückwärts laufender Uhr kann sie bei angenommenen neueren Paketen rückwärts gehen (C14-02, offen) |
| `vollAbgerufen` | lokal, nur erfolgreiche volle Übernahme | Steuerung kurz/voll, kein Paketvergleich |

## 5. Erreichbarkeit und Grenzen

- Die sechs Abschlussreihenfolgen in C07-02 sind weiterhin **simulierte Paketübergaben** an dasselbe `d`; sie belegen die Reihenfolgeentscheidung, nicht einen Browserablauf. Die tatsächlichen Einstiegspunkte werden in C15 mit einem Quelltext-Harness (echte Handler und Module, synthetische Doubles für Anmeldung, Abruf, Speichern, Abmeldung und Rückfrage, kontrolliert gehaltene Promises) geprüft. C15-01 testet nur die Hilfsfunktion `starteUntisAbgleich`, C15-02 bis C15-09 die tatsächlichen Aufrufwege und Zähler.
- Fehlende Browserabdeckung: kein Svelte-Build, kein Klickpfad in einem echten Browser, kein echtes WebUntis, keine Prüfung von `localStorage`/IndexedDB über einen Reload oder zweiten Tab. Die Aussagen zu "kein Neuladen-/Tab-Schutz" beruhen auf dem Quelltext (WeakSet im Modul) und C15-09, nicht auf einem Browser-Nachweis.
- Einzelbefehl minimaler Test (auf #205 und kombiniert Exit 0, auf Basis und #204 Exit 1):

```sh
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/c07-minimal.mts
```

Soll auf #205: Das alte Paket `offen` (Abruf 12:00) wird nach dem neuen Paket `UE` (Abruf 12:10) als `Pruefstopp` mit exakter Meldung abgewiesen; Status `UE`, vollständiger Zustand und Zeitstempel bleiben gleich. Andere Ausnahmen als `Pruefstopp` und fehlender Stopp sind Fehler.
