# QA 2C · C16: Gemeinsamer Dateiimport und gleichnamige Dateipersonen (7ede65a)

Stand: PR #204 `codex/qa2c-identitaet` bei `7ede65a1a02a99560776a3cca37568fe39e2d06a` (App-Baum `28a217223995d14c3f3c7e075f1d918303050c51`), verglichen mit dem früheren #204-Kopf `defc6ffe004357057b80f28070bbdc80397aa3f6` (App-Baum `354c36c409050ddb3471ef1fe1a0c122dce0e03d`) und der lokalen Kombination mit #205 (`0089876b6ddde8df3bcbc71ea9d49b20216d9e8c`, App-Baum `7e73a487f35aeffe3d37238bea6d1d2ac0ddce37`). Alle Daten synthetisch.

## Punkt 1: Unveränderte C13-Tests und dateienAnwenden

Unveränderte Tests C13-02, C13-03, C13-12, C13-13:

| Fall | defc6ff | 7ede65a | lokal kombiniert |
|---|---|---|---|
| C13-02 gleichzeitige Dateien, widersprüchliches Geburtsdatum | Fehler (zwei Personen) | bestanden | bestanden |
| C13-03 zwischenzeitlich geänderte Vorschau, Teilimport | Fehler | bestanden | bestanden |
| C13-12 gleichnamige Dateipersonen, verschiedener Geburtstag | Fehler (dritte Person) | bestanden | bestanden |
| C13-13 gleichnamige Dateipersonen, gleicher Geburtstag | Fehler (dritte Person) | bestanden | bestanden |

`dateienAnwenden` (C16-01, C16-02): Auf `defc6ff` fehlt die Funktion. Auf `7ede65a` und kombiniert:

- **C16-01:** Die WebUntis-Seite verwendet `dateienAnwenden` in `exportUebernehmen`. Eine gültige erste Datei (Aylin: E-Mail, Nachteilsausgleich, Klasse, `exportKlassen`) zusammen mit einer durch Geburtsänderung veralteten zweiten Datei (Ben) ergibt `undefined`; Daten, Exportmarkierung, Zähler und Kursbestand bleiben unverändert. Gegenprobe mit der ersten Datei allein ändert alle vier Felder. Einzelaufruf `stammdatenAnwenden` mit veralteter Vorschau liefert Nullzähler (`zugeordnet 0, geburt 0, mail 0, neu 0`). Status: bestanden.
- **C16-02:** Zwei verschiedene gültige Dateien (Aylin und Ben) werden gemeinsam angewendet; beide Ergebnisse zählen je `zugeordnet 1, mail 1`, Exportmarkierung wird gesetzt, Kursbestand und Notizenzahl bleiben. Status: bestanden.

## Punkt 2: Zwei und drei Vorschauen in allen Reihenfolgen

| Fall | Inhalt | defc6ff | 7ede65a | kombiniert |
|---|---|---|---|---|
| C16-03 | zwei Vorschauen, beide Reihenfolgen, unterschiedliche Kurswahlen, neue Personen, fehlender Geburtstag | Fehler | bestanden | bestanden |
| C16-04 | zwei Vorschauen mit gleicher neuer LUSD-Kennung, beide Reihenfolgen | Fehler | **fachlich offen** | fachlich offen |
| C16-05 | drei Vorschauen, alle sechs Reihenfolgen, unterschiedliche Kurswahlen | Fehler | bestanden | bestanden |
| C16-06 | später korrigierte LUSD-Kennung (L-ALT -> L-NEU), beide Reihenfolgen | Fehler | bestanden | bestanden |
| C16-07 | archivierter Kurs nach der Vorschau, beide Reihenfolgen | Fehler | bestanden | bestanden |
| C16-08 | zwischenzeitlicher WebUntis-Abgleich ohne LUSD: Konflikt bricht ab, gleicher Geburtstag bleibt eine Person, danach bewusst neu geprüft | Fehler | bestanden | bestanden |
| C16-12 | zwischenzeitlicher WebUntis-Abgleich mit LUSD in der Datei und abweichendem Geburtstag | Fehler | **Fehler** | **Fehler** |

- **C16-03:** A wählt Anna (2FOS), B wählt Cem ohne Geburtstag (2FOS) und Dana (KBM); Berta wird nicht gewählt. Beide Reihenfolgen ergeben drei neue Personen, Zähler `neu = 3`, tatsächlicher Kursbestand 2FOS = Anna + Cem, KBM = Dana. Bestanden.
- **C16-05:** drei Vorschauen A/B/C in allen sechs Permutationen, A wählt Anna, B wählt Dana, C wählt Elif und Finn; immer vier neue Personen, 2FOS = Anna + Elif, KBM = Dana + Finn, Zähler `neu = 4`. Bestanden.
- **C16-06:** s0 bekommt zwischen Vorschau und Anwendung die Kennung L-NEU; die alte Vorschau mit L-ALT bricht mit einer gültigen zweiten Datei in beiden Reihenfolgen ab (`undefined`, keine Änderung, s0.geburt/mail/lusd unverändert); die frische Vorschau mit L-NEU trifft s0. Bestanden.
- **C16-07:** Nach der Vorschau wird `k-fos.archiviert = true`; `dateienAnwenden` bricht in beiden Reihenfolgen ab, auch die gültige Aylin-Datei ändert nichts, keine Nora, keine Exportmarkierung. Bestanden.
- **C16-08:** WebUntis legt Nora Sync mit Geburt 2009-12-12 an; eine Dateivorschau ohne LUSD für dieselbe Person mit Geburt 2008-01-01 bricht mit einer gültigen zweiten Datei in beiden Reihenfolgen ab. Bei gleichem Geburtstag entsteht keine zweite Person (`u9002` bleibt, Kurs einmal). Bewusst nacheinander neu geprüfte Dateien (Lea Sequenz, dann frisch Mia Sequenz2) werden beide erfolgreich angewendet. Bestanden.
- **C16-04 (fachlich offen):** Zwei gleichzeitig geladene Vorschauen mit derselben neuen LUSD-Kennung L-SAME erzeugen genau eine Person (`l-L-SAME`) und einen Kurseintrag, Zähler `neu = 1`. Aber die **erste** Datei bestimmt die Werte: Reihenfolge A>B ergibt Mail `lea.alt@osz-lus.de`, Reihenfolge B>A `lea.neu@osz-lus.de`; die zweite Datei liefert `mail 0, neu 0` und wird an der bestehenden Person nicht angerechnet. Die sichtbare Mail hängt damit von der Reihenfolge ab. Entscheidung offen, ob eine spätere Datei aktualisieren soll oder ein sichtbarer Konflikt nötig ist.
- **C16-12 (neuer Fehler, kleinstes Beispiel):** Vorschau Nora Sync, Geburt 2008-01-01, LUSD L-SYNC; zwischenzeitlicher WebUntis-Abgleich legt Nora Sync mit id 9001 und Geburt 2009-12-12 an. `dateienAnwenden` liefert statt `undefined` ein Ergebnis (`neu: 1`) und legt eine **zweite** Person an: `u9001` (untisId 9001, Geburt 2009-12-12, lusd null) und `l-L-SYNC` (Geburt 2008-01-01, LUSD L-SYNC). Zustand geändert, Kurs um die zweite Person ergänzt. In `nochAktuell` wird die Namens-/Klassenprüfung nur bei `!z.lusd` ausgeführt; bei gesetzter LUSD-Kennung prüft der Konfliktfilter nur `s.id === dateiId(z)` oder `s.lusd === z.lusd`, nicht aber die zwischenzeitlich per WebUntis angelegte gleichnamige Person ohne LUSD. `findeSchueler` findet wegen des abweichenden Geburtstags keine bestehende Person und legt eine neue an. Der Befund tritt auf `7ede65a` und kombiniert auf; auf `defc6ff` fehlt `dateienAnwenden` (dort ebenfalls kein Schutz). Schwerpunkt: Datenverlust/Doppelperson durch veraltete Vorschau.

## Punkt 3: Gleichnamige Dateipersonen und WebUntis-Nummern

| Fall | Inhalt | defc6ff | 7ede65a | kombiniert |
|---|---|---|---|---|
| C16-09 | zwei gleichnamige Dateipersonen mit eindeutig verschiedenen Geburtstagen, zwei WebUntis-Nummern, beide Eingangsreihenfolgen | Fehler | bestanden | bestanden |
| C16-10 | gleichnamige Dateipersonen mit doppeltem, unbekanntem oder abweichendem Geburtstag | Fehler | bestanden | bestanden |
| C16-11 | zwei WebUntis-Nummern beanspruchen dieselbe Dateiperson, beide Reihenfolgen | bestanden | bestanden | bestanden |

- **C16-09:** Lara Probe 2008-03-04 (lokal A, Note 7, Notiz) und 2009-05-06 (lokal B, Note 7, Notiz); WebUntis 4002/4001 in beiden Reihenfolgen. Beide werden über das Geburtsdatum korrekt zugeordnet, lokale IDs, Noten und Notizen bleiben bei ihrer Person, keine dritte Person.
- **C16-10:** Vier Varianten (doppelt 2008-03-04/2008-03-04, eine unbekannt, beide unbekannt, abweichend 2010-06-07) stoppen mit „Abgleich gestoppt. Mehrere gleichnamige Personen. Bitte die Zuordnung anhand der Geburtsdaten prüfen.“, Zustand vollständig gleich, keine dritte Person, Noten/Notizen bleiben bei den beiden lokalen Personen.
- **C16-11:** Zwei WebUntis-Nummern (4001/4002) mit gleichem Namen und Geburtstag auf dieselbe Dateiperson: Stopp, kein Teilimport, keine Zuordnung der ersten Nummer, Zustand und lokale Spur bleiben; beide Reihenfolgen bestanden.

## Minimaler Repro-Befehl

```sh
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C16 --fall C16-12 --seed 20261216
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C16 --seed 20261216 --ausgabe /tmp/qa2c-c16
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C17 --seed 20261216 --ausgabe /tmp/qa2c-c17
```
