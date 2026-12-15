# Zeitliche Klassenzugehörigkeit (Vorarbeit)

Stand 15.12.2026. Eigenständiger Rechenkern `app/src/lib/zugehoerigkeit.ts` mit handgerechneten Tests in
`app/tests/zugehoerigkeit.test.ts`. Keine UI, keine Speicherung, keine neuen WebUntis-Aufrufe und noch keine
Änderung sichtbarer Quoten. Alle Beispiele und Tests verwenden erfundene Daten.

## 1 Was die vorhandenen Daten belegen

### `typen.ts`

- `Schueler.klasse` und `Schueler.klasseSicher` sind eine aktuelle Zuordnung: Die Klasse stammt aus einem
  Stammdaten-Bericht oder Export, nicht aus einer Schätzung. Sie sagen aber nicht, seit wann die Person in
  dieser Klasse ist und ob sie durchgehend dort war.
- `Schueler.untisId`, `herkunft` und `lusd` ordnen Personen wiederholten Importen zu. Auch das ist eine
  Identitätsaussage, keine Zeitraumaussage.
- `Kurs.eintritt` (E163) ist ein ISO-Datum je Schüler für „später eingetreten oder gewechselt“. Der Abgleich
  setzt es auf den Tag des Imports, wenn eine Person neu in einer Klasse mit schon vorhandenem Unterricht
  auftaucht. Die Lehrkraft kann es in der Schülerkarte ändern oder entfernen. Es ist damit zunächst ein
  Bearbeitungsdatum, kein gesicherter Eintrittstag der Schule.
- `Kurs.schueler` ist die aktuelle Kursliste. `Kurs.untisStunden` enthält die tatsächlichen Unterrichtstermine
  (auch Blockwochen), nicht die Zugehörigkeit einzelner Personen.

### `klassenleitung.ts`

- `LeitungKlasse.liste` unterscheidet `'export'` (vollständige eingelesene Klassenliste) und `'klassenbuch'`
  (aus dem Klassenbuch abgeleitet).
- `listeAusExport` und `listeAusBericht` liefern eine Momentaufnahme der aktuellen Klasse. Der Stammdatenbericht
  wird bei jedem Abgleich neu gelesen; `klasseSicher` wird dabei gesetzt. Ein historischer Gültigkeitszeitraum
  je Person wird nicht gespeichert.
- Die aus dem Klassenbuch abgeleitete Liste ist ausdrücklich nur eine Schätzung: Sie verlangt mindestens zwei
  Tage und zwei Fächer, wertet nur Zeilen mit der Lehrkraft der Stunde und einen Mindestanteil von 50 Prozent
  aller Einträge aus und verwirft bekannte fremde Klassen (E186, E206). Wer nie fehlt oder nur in einem
  gekoppelten Kurs auftaucht, kann fehlen. Die Liste belegt keine Zugehörigkeit und erst recht keine
  Eintritts- oder Austrittsdaten.
- `LeitungKlasse.von` und `bis` sind der Schulhalbjahres-Zeitraum, nicht die Zugehörigkeit einer Person.
  `teilstand`, `planFehlt` und `basis` beschreiben die Vollständigkeit der Stundenbasis. `fehl`, `versp` und
  `eintraege` sind die beobachteten Ereignisse; fehlende Einträge sind keine bestätigte Anwesenheit.

### `untisimport`

- `abruf.ts` liest die Schülerliste (`getStudents`) und je Klasse den Stammdaten-Bericht (`reports.do`).
  Der Bericht liefert die aktuelle Klassenliste mit ID, Name, Geburtsdatum, Klasse und Nachteilsausgleich. Er
  enthält keine Eintritts- oder Austrittsdaten und keine Historie.
- `bausteine.ts` (`stammdatenEinlesen`) übernimmt aus dem Bericht `klasse` und `klasseSicher`, Geburtsdatum
  und Nachteilsausgleich. Mehrere Berichte in einem Lauf können sich für eine Person widersprechen; die
  Datenprüfung erkennt das, speichert aber keine Zeiträume.
- `zusammenfuehren.ts` legt neue Personen und Kurse an, übernimmt `stammdaten` und setzt bei einem Neueintritt
  in einen bereits laufenden Kurs `kurs.eintritt = heute`. Ein neuer Kurs bekommt für die ersten Personen
  keinen Eintritt. Das ist das bestehende Verhalten der Kursquote, keine historische Mitgliedschaft.
- Ein kurzer Abgleich ersetzt WebUntis-Fehlzeiten erst ab `klassenbuchAb`; ältere Einträge bleiben stehen.
  Auch daraus folgt kein bestätigter Mitgliedschaftszeitraum.

### Was ein Kursbeitritt, eine bestätigte Liste und eine abgeleitete Liste jeweils belegen

| Quelle | Was sie belegt | Was sie nicht belegt |
| --- | --- | --- |
| Kursbeitritt / `Kurs.eintritt` | Person wurde zu einem Zeitpunkt in eine L.E.O.-Kursliste aufgenommen; bei bestehendem Kurs oft der Importtag | tatsächlichen Schuleintritt, früheren Aufenthalt, Austritt, Unterbrechung oder Wiedereintritt |
| Bestätigte Klassenliste (Bericht/Export, `klasseSicher`) | aktuelle Klasse zum Zeitpunkt des Einlesens, bei Bericht nur für die gelieferte Klasse | Gültigkeit in der Vergangenheit, Beginn und Ende der Zugehörigkeit, spätere Änderung ohne neuen Import |
| Abgeleitete Liste (`liste = 'klassenbuch'`) | beobachtete Klassenbucheinträge mit den Filtern aus E186/E206 | tatsächliche Mitgliedschaft, alle Personen (wer nie fehlt, fehlt auch hier), Eintritts- oder Austrittsdaten |
| Fehlzeit / Verspätung | einzelnes beobachtetes Ereignis in einer Stunde | Anwesenheit an allen anderen Stunden; Vollständigkeit der Erfassung |

**Das erste Auftreten im Klassenbuch und das Importdatum sind keine gesicherten Eintrittsdaten.** Wer erst
im November erstmals fehlt, kann schon im August dabei sein. Wer im November importiert wird, kann bereits
länger in der Klasse sein oder erst später tatsächlich kommen. Beide Daten hängen von der Erfassung und vom
Bearbeitungstag ab und dürfen nicht als rückwirkende Zugehörigkeit ab August verwendet werden.

### Was pro Person und Zeitraum fehlt

- bestätigter Beginn und bestätigtes Ende der Zugehörigkeit je Klasse (ISO-Tag, inklusiv),
- Unterbrechungen und Wiedereintritte mit ihren Grenzen, zum Beispiel bei Klassenwechsel oder Blockunterricht,
- historische Klassenzuordnung, wenn die aktuelle Liste von einem früheren Zeitraum abweicht,
- Angabe, welche Fehlzeiten für einen Zeitraum vollständig erfasst sind und wo nur ein Teilstand vorliegt,
- bei Fachauswertungen die eindeutige Fachzuordnung eines Blocks und der Fehlzeit sowie die Frage, ob eine
  Person in einem Fach tatsächlich zur Klasse gehört,
- eindeutige Zuordnung von lokaler Personen-ID und WebUntis-Nummer, wenn Namens- oder Listenimporte kollidieren.

## 2 Rechenkern `app/src/lib/zugehoerigkeit.ts`

`berechneZugehoerigkeit(eingabe)` ist eine reine Funktion und verändert die Eingabe nicht. Die Ausgabe enthält
nur Kennungen und Zahlen, keine Namen und keine neuen personenbezogenen Stammdaten. Die Eingabe besteht aus
Klasse, Personen, bestätigten Zeitintervallen, Unterrichtsblöcken, Fehlzeiten, optional Verspätungen,
Auswertungsfenster, heutigem Tag, Erfassungsstand der Fehlzeiten (`erfassung`), Erfassungsstand der
Blockbasis (`blockbasis`) und optional Feiertagen.

Jeder Unterrichtsblock braucht neben Datum, Beginn und Stundenzahl ein ausdrückliches `ende` (tatsächliche
Endzeit aus dem Stundenplan) sowie eine bestätigte Liste `teilnehmer` der teilnehmenden Personen-IDs. Das
`ende` darf nicht aus den gerundeten Stundeneinheiten abgeleitet werden. Fehlt die Teilnehmerliste, ist die
Teilnahme unklar (`teilnahme_unklar`) und der Block liefert keine Quote; unbekannte Personen in der Liste
ergeben `block_teilnehmer_unbekannt`.

Fehlende oder falsch geformte Listen werden nicht stillschweigend durch leere Listen ersetzt. `personen`,
`intervalle`, `bloecke` und `fehlzeiten` müssen Listen sein; angegebene `feiertage` und `verspaetungen` müssen
ebenfalls Listen sein. Jede Verletzung erzeugt ein Datenproblem und keine Quote.

### Kalendertage und inklusive Grenzen

- Alle Daten sind ISO-Kalendertage `JJJJ-MM-TT` (keine Zeit, keine Zeitzone). Die Umrechnung nutzt UTC-Tage;
  Monatswechsel, Schaltjahr und Sommerzeit verändern die Tageszählung nicht.
- Ein Intervall `[von, bis]` und das Auswertungsfenster `[von, bis]` sind an beiden Enden inklusiv. Ein Block
  am `von`-Tag und am `bis`-Tag zählt, ein Block am Tag davor oder danach nicht.
- Wirksam ist höchstens `[fenster.von, min(fenster.bis, heute - 1 Tag)]`. Der laufende Tag und alle späteren
  Tage bleiben außen vor. Ist das Fenster leer oder liegt es in der Zukunft, ist die Basis leer.
- Feiertage und ausgefallene Blöcke zählen nicht zum Nenner und nicht als passender Block für Fehlzeiten.
- Ein Block zählt mit `stunden` positiven ganzen 45-Minuten-Einheiten; eine Doppelstunde ist `stunden: 2` und
  wird nur einmal gezählt. Ein Block braucht `datum`, `beginn` (HH:MM, auf HH:MM normalisiert), `ende` (HH:MM,
  tatsächliche Endzeit, größer als `beginn`), `stunden`, `teilnehmer` und optional `fach`; `ausfall` muss ein
  echtes Boolean sein, `ausfall: true` schließt den Block aus. Ein angegebener Nicht-Boolean-Ausfallwert ist
  `block_ungueltig` und wird nicht als gehaltener Block behandelt. Wird derselbe Termin gleichzeitig als
  gehalten und als ausgefallen gemeldet oder widersprechen sich Stundenzahl, Ende bzw. Fach am selben Termin,
  ist das ein `block_widerspruch` und der Block zählt nicht. Blöcke mit unterschiedlichem Beginn, aber
  überlappender Zeit am selben Tag (zum Beispiel 08:00–09:30 und 08:45–09:30) werden ebenfalls als
  `block_widerspruch` erkannt und aus der belegbaren Basis ausgeschlossen. Alle Termine werden zuerst
  normalisiert und auf solche Widersprüche geprüft, auch Termine anderer Fächer; erst danach greift ein
  Fachfilter. Ein Block mit gültigem Datum außerhalb des wirksamen Fensters wird vor der Prüfung seiner
  übrigen Felder ignoriert, damit der laufende Tag oder die Zukunft eine abgeschlossene Auswertung nicht
  verändert.
- Die Teilnahme wird je Person und Block bestätigt: Nur in `teilnehmer` genannte Personen erhalten die
  Blockstunden im Nenner. Eine Blockstunde wird nicht mehr pauschal allen Klassenmitgliedern zugerechnet;
  dadurch bleiben Wahlpflicht- und Teilungsgruppen korrekt. Ohne bestätigte Teilnehmerliste gibt es keine
  präzise Quote.

### Zugehörigkeit

- Je Person werden bestätigte Intervalle als Liste angegeben. Überlappende und direkt aneinander anschließende
  Intervalle derselben Person werden vor der Berechnung zusammengeführt; jede Person zählt an einem Tag höchstens
  einmal. Die Zahl der Zusammenführungen steht in `bereinigt.intervalleZusammengefuehrt`.
- Vor dem ersten und nach dem letzten Intervall ist die Person nicht Mitglied dieser Klasse. Das trägt einen
  Eintritt, einen Abgang/Wechsel und einen späteren Wiedereintritt. Zwischen zwei getrennten Intervallen liegt
  eine bekannte Unterbrechung; Blöcke in dieser Lücke zählen für die Person nicht.
- Hat eine Person gar kein gültiges Intervall, wird das als Datenproblem `zugehoerigkeit_luecke` ausgegeben;
  daraus wird nicht stillschweigend „nie in der Klasse“ oder „ab August anwesend“. Ein gültiges Intervall, das
  nur außerhalb des Auswertungsfensters liegt, führt zu `status: 'leer'`.
- Die Ausgabe `personen[].intervalle` enthält die zusammengeführten, auf das wirksame Fenster zugeschnittenen
  Abschnitte.

### Personenstunden, Fehlstunden, Verspätungen

- **Personenstunden** sind die Summe der `stunden` aller gültigen, nicht ausgefallenen, nicht auf einen Feiertag
  fallenden Blöcke des gewählten Fachs, deren Datum in einem bestätigten Intervall der Person liegt. Das ist
  die tatsächlich belegbare Basis dieser Person in dieser Klasse (und optional in diesem Fach).
- **Fehlstunden** entstehen nur aus Fehlzeiten, die per Datum, Beginn und gegebenenfalls Fach genau zu einem
  solchen Block derselben Person passen. Die Fehlzeit muss innerhalb eines bestätigten Intervalls liegen;
  ihre Stundenzahl muss, wenn angegeben, der Blockstundenzahl entsprechen. Fehlstunden und Nenner betreffen
  also dieselben Blöcke. Eine Fehlzeit ohne passenden Block, auf einem Ausfall, mit widersprüchlichem Fach oder
  außerhalb der Intervalle wird als Datenproblem gemeldet und nicht in den Zähler aufgenommen. Als
  Fachwiderspruch gelten nur zwei vorhandene, unterschiedliche Fachangaben; ein Block ohne Fach ist ohne
  Fachfilter zulässig und wird nicht gegen das Fach der Fehlzeit gewertet. Eine fachlose Fehlzeit wird zuerst
  ihrem Block zugeordnet; erst danach greift der Fachfilter. Bei aktivem Fachfilter werden fachfremde Paare
  (Block und Fehlzeit außerhalb des gewählten Fachs) vor der eintragsbezogenen Prüfung übersprungen; eine
  Abweichung mit Bezug zum gewählten Fach, also eine Fehlzeit mit dem gefilterten Fach auf einem Block mit
  anderem Fach, bleibt dagegen `fehlzeit_fach_abweichung`. Fehlt die Person in `teilnehmer` des Blocks, ist
  das `fehlzeit_ohne_teilnahme`. Eine Fehlzeit mit ungültiger Stundenzahl sperrt den gesamten Personen-Termin
  wie eine abweichende positive Stundenzahl, unabhängig von der Eingabereihenfolge. Bei einem Block ohne Fach
  werden zwei Fehlzeiten derselben Person zum selben Termin mit gleichem Status und gleicher Stundenzahl, aber
  unterschiedlichen vorhandenen Fachangaben als `fehlzeit_widerspruch` behandelt. Fehlzeiten an Feiertagen
  werden vor der Personen- und Blockprüfung ignoriert und in `bereinigt.fehlzeitenAnFeiertagIgnoriert` gezählt.
- **Status E, UE und offen** werden getrennt in `eStunden`, `ueStunden`, `offenStunden` geführt;
  `fehlstunden` ist ihre Summe.
- **Verspätungen** werden getrennt als `{ anzahl, minuten }` je Person und Klasse geführt. Sie verändern
  weder `fehlstunden` noch `personenstunden` und damit nicht die Quote (E95). Verspätungen an Feiertagen
  werden nicht gezählt; ihre Zahl steht in `bereinigt.verspaetungenAnFeiertagIgnoriert`.
- **Keine Quote ohne Grundlage:** `quote` ist nur bei `status: 'gueltig'` eine Zahl zwischen 0 und 1, sonst
  `null`. `status` ist `gueltig` bei belegbarer Basis ohne Datenproblem, `leer` bei null Personenstunden ohne
  Problem und `unklar` bei mindestens einem blockierenden Datenproblem. Zähler und Nenner bleiben auch bei
  `unklar` als belegbare Zwischenwerte sichtbar.
- **Erfassungsstand:** `erfassung` muss ausdrücklich `'vollstaendig'` oder `'teilstand'` sein und bezieht sich
  nur auf die Fehlzeiten. Bei `teilstand` gibt es das Datenproblem `teilstand` und keine Quote. Fehlende
  Fehlzeiten-Einträge werden nicht als bestätigte Anwesenheit ausgegeben; die Quote ist ein Fehlzeitenanteil
  an den belegbaren Personenstunden, kein Anwesenheitsnachweis. Es gibt keine Mindestgröße und keine
  pädagogische Wertung.
- **Blockbasis:** `blockbasis` muss ausdrücklich `'vollstaendig'` oder `'teilstand'` sein und bezieht sich auf
  alle Unterrichtsblöcke im wirksamen Fenster. Nur bei `'vollstaendig'` darf eine Quote entstehen. Bei
  `'teilstand'` gibt es das Datenproblem `blockbasis_teilstand` und keine Quote, auch wenn die Fehlzeiten
  vollständig erfasst sind. Eine unvollständige Basis (etwa `planFehlt` oder `teilstand` aus der
  Klassenleitung) darf nicht als vollständig übergeben werden; die belegbaren Zwischenwerte bleiben sichtbar.

### Klassenquote

Die Klassenquote wird über Personenstunden gewichtet, nicht als Mittel der Personenquoten:

`Klassenquote = Summe Fehlstunden aller Personen / Summe Personenstunden aller Personen`

Damit zählt eine Person mit zehn belegbaren Stunden stärker als eine Person mit fünf belegbaren Stunden.
`klasse.personenstunden`, `klasse.fehlstunden` und die Statusstunden sind die Summen der Personenwerte.
Ein blockierendes Datenproblem einer Person setzt die Klassenquote auf `null`; Personen ohne eigenes Problem
behalten ihre persönliche Quote, sofern kein klassenweites Problem vorliegt.

### Datenprobleme

Alle Probleme stehen in `datenprobleme` (mit `code`, `text`, `bezug`, soweit zutreffend `klassenweit` sowie
`personId`, `datum`, `beginn`), zusätzlich bei der Klasse und bei der betroffenen Person. Ein `klassenweit`
markiertes Problem erscheint bei allen Personen, auch wenn zusätzlich eine einzelne `personId` genannt ist.
Wesentliche Codes:

- Eingaben und Listen: `klasse_ungueltig`, `fenster_ungueltig`, `heute_ungueltig`, `erfassung_ungueltig`,
  `teilstand`, `blockbasis_ungueltig`, `blockbasis_teilstand`, `personenliste_ungueltig`,
  `intervallliste_ungueltig`, `blockliste_ungueltig`, `fehlzeitenliste_ungueltig`,
  `feiertagsliste_ungueltig`, `verspaetungsliste_ungueltig`, `feiertag_ungueltig`
- Personen und IDs: `person_id_fehlt`, `person_id_doppelt`, `person_untis_id_ungueltig`,
  `person_untis_id_doppelt`, `person_id_widerspruch`, `person_unbekannt`, `person_fehlt`
- Intervalle: `intervall_ungueltig`, `intervall_person_unbekannt`, `zugehoerigkeit_luecke`
- Blöcke und Fach: `block_ungueltig`, `block_widerspruch`, `teilnahme_unklar`, `block_teilnehmer_unbekannt`, `fach_unklar`
- Fehlzeiten: `fehlzeit_ungueltig`, `fehlzeit_ohne_block`, `fehlzeit_ohne_teilnahme`, `fehlzeit_auf_ausfall`,
  `fehlzeit_ausserhalb_intervall`, `fehlzeit_stunden_abweichung`, `fehlzeit_fach_abweichung`,
  `fehlzeit_widerspruch`, `fehlzeit_ueber_basis`
- Verspätungen: `verspaetung_ungueltig`, `verspaetung_ausserhalb_intervall`, `verspaetung_fach_unklar`

Die Verspätungsminuten werden nur als endliche Zahl akzeptiert; `null`, leere Zeichenketten, Listen oder
Booleans werden nicht in 0 oder 1 umgewandelt, sondern als `verspaetung_ungueltig` gemeldet und nicht gezählt.
Fehlzeiten an Feiertagen erhöhen weder Fehlstunden noch Datenprobleme; sie stehen zusätzlich in
`bereinigt.fehlzeitenAnFeiertagIgnoriert`. Dieselbe getrennte Zählung gilt für Verspätungen an Feiertagen.

Identische Dubletten bei Blöcken, Fehlzeiten und überlappenden Intervallen werden zusammengeführt und in
`bereinigt` gezählt; sie sind kein Datenproblem. Widersprüchliche Dubletten (andere Stundenzahl, anderes Fach,
anderer Status) sowie gleichzeitig gehalten und ausgefallen gemeldete Blöcke sind ein Datenproblem. Bei
widersprüchlichen Fehlzeiten zum selben Personen-Termin wird der gesamte Termin unklar, auch wenn eine Variante
wegen abweichender Stundenzahl verworfen wird; das gilt unabhängig von der Eingabereihenfolge. Ein
`person_id_widerspruch` blockiert beide betroffenen Personen (die genannte `personId` und die Person zur
genannten `untisId`). Ein Fehler mit ungültigem Datum bei eindeutig bekannter Person blockiert nur diese
Person; die Klassenquote bleibt unklar. Klassenweite Probleme mit `personId` bleiben für alle Personen
sichtbar. Ausgefallene Blöcke, Feiertage und Einträge außerhalb des Fensters werden ignoriert und gezählt,
nicht als Problem gemeldet. Bei aktivem Fachfilter werden Fehlzeiten und Verspätungen eines anderen Fachs
ignoriert; ein abweichendes Fach am selben Termin wie der gehaltene gefilterte Block ist dagegen ein
Datenproblem. Eine fachfremde Fehlzeit auf einem ausgefallenen Block eines anderen Fachs bleibt außerhalb der
Auswertung; nur eine zum ausgefallenen Block passende Fehlzeit wird als `fehlzeit_auf_ausfall` gemeldet.

## 3 Kleines Rechenbeispiel

Fenster 02.11.2026 bis 13.11.2026, vollständig erfasst, zehn Mathematikstunden zu je einer Einheit an zehn
Werktagen:

| Person | bestätigte Zugehörigkeit | belegbare Personenstunden | Fehlstunden | Personenquote |
| --- | --- | ---: | ---: | ---: |
| A | 02.11. bis 13.11. | 10 | 2 | 0,20 |
| B | 09.11. bis 13.11. (Eintritt) | 5 | 2 | 0,40 |
| Klasse gewichtet | beide Abschnitte | 15 | 4 | 4/15 = 0,2667 |

Das ungewichtete Mittel der beiden Personenquoten wäre 0,30 und damit falsch. Die Klassenquote gewichtet
mit den belegbaren Personenstunden. Die handgerechnete Erwartung steht im Test `Eintritt`.

## 4 Vorschlag für die spätere Integration

1. **Datenquelle für Intervalle:** Eine Lehrkraft müsste künftig je Person und Klasse Beginn, Ende und
   Unterbrechungen/Wiedereintritte bestätigen (oder aus einem verlässlichen Schulverwaltungsexport mit
   datierten Ein- und Austritten übernehmen). Der erste Klassenbucheintrag, der Tag des WebUntis-Imports und
   `kurs.eintritt` dürfen nicht automatisch als bestätigtes Intervall übernommen werden.
2. **Vorhandene zuverlässige Daten:** Stundenblöcke und Ausfälle aus dem Klassenplan bzw. aus
   `getTimetable`-Daten inklusive tatsächlichem Ende und bestätigter Teilnehmerliste, Feiertage/Ferien,
   Fehlzeiten mit Datum, Beginn, Stundenzahl, Fach und Status sowie Verspätungen. Die in `leitungBasis`
   enthaltenen gerundeten Stundeneinheiten allein reichen für Ende und Teilnahme nicht aus.
3. **Erfassungsstand bestätigen:** Die Lehrkraft oder der Import muss ausdrücklich sagen, ob die Fehlzeiten für
   das Fenster vollständig sind (`erfassung: 'vollstaendig'`) und ob die Blockbasis im wirksamen Fenster
   vollständig ist (`blockbasis: 'vollstaendig'`). Für die Blockbasis gilt das nur, wenn weder `planFehlt` noch
   `teilstand` noch eine unvollständige `basis` vorliegt und alle Blöcke des Fensters übergeben werden. Ohne
   diese Bestätigung lautet der Aufruf jeweils `teilstand` und liefert keine Quote.
4. **Blockzeiten und Teilnahme:** Der Adapter muss aus dem Stundenplan die tatsächliche Endzeit `ende` je Block
   übernehmen; die in `leitungBasis` vorhandenen gerundeten Stundeneinheiten reichen dafür nicht. Zusätzlich
   muss je Block die bestätigte Teilnehmerliste übergeben werden, mindestens für Wahlpflicht-, Teilungs- und
   Religionsgruppen. Fehlt eine Bestätigung, wird der Block nicht in die belegbare Basis aufgenommen und die
   Quote bleibt unklar.
5. **Adapter, kein Eingriff in den Import:** Ein späterer Adapter bildet `LeitungKlasse`/`Kurs`, bestätigte
   Intervalle und die vorhandenen Fehlzeiten auf `ZugehoerigkeitEingabe` ab und ruft `berechneZugehoerigkeit`
   auf. Die sichtbare Quote und die bestehende Fehlzeitenanalyse bleiben zunächst unverändert; erst ein
   eigener Auftrag entscheidet über Anzeige, Datenfeld und Migration.
6. **Anzeige:** Solange `status` `unklar` ist, keine Prozentzahl zeigen, sondern die Datenprobleme und die
   belegbaren Zwischenwerte. Bei `leer` „keine belegbare Basis“ statt 0 Prozent anzeigen. Bei `gueltig`
   Zähler, Nenner, Zeitraum, Fach und Erfassungsstand gemeinsam nennen.
7. **Keine Heuristik im Import:** Die abgeleitete Klassenliste aus dem Klassenbuch bleibt eine Schätzung für
   die aktuelle Klassenleitung. Sie darf nicht in bestätigte Zugehörigkeitsintervalle umgedeutet werden.

## 5 Offene Grenzen

- Dieser PR liefert nur den Rechenkern und die Dokumentation. Es gibt keine UI, keine neuen Datenfelder, keine
  Speicherung und keine Änderung sichtbarer Quoten.
- Die Intervalle müssen von außen bestätigt kommen. Der Rechenkern prüft nicht, ob eine Bestätigung fachlich
  richtig ist; er prüft nur, ob die Angaben in sich gültig und vollständig sind.
- Die Fehlzeit muss mit ihrem Beginn genau zum Block passen. Fehlt der Beginn oder gibt es mehrere Blöcke zur
  selben Zeit, wird das als Datenproblem behandelt, nicht geraten.
- Der Fachfilter wertet jeweils ein Fach aus. Blöcke ohne Fach sind bei aktivem Filter `fach_unklar`;
  Fehlzeiten ohne Fach werden über den passenden Block zugeordnet.
- Es gibt keine automatische Mindestfallzahl und keine Signifikanzaussage. Die Quote ist nur so gut wie die
  bestätigten Intervalle und der Erfassungsstand.
- Keine echten Schülerdaten, keine echten WebUntis-Zugriffe und keine Prüfung gegen eine reale Schuldatei.
