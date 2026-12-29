# Schritte · erster Trennungsschritt und Folge-PRs

Basis `f1986af`. Abnahmekriterium aus E319: „Nachweisen, dass sie in L.E.O. funktioniert, in Live keine eigene Route oder ausschließlich dafür nötige Module mehr ausgeliefert werden und die Unterrichtsabläufe erhalten bleiben.“

## Erster Trennungsschritt: Klausurauswertung (PR 1)

### Was geändert wird

1. `app/src/routes-live/` mit Verweisdateien für die elf Pfade aus `LIVE_PFADE` (`edition.ts:13`): je Seite drei Zeilen, die die bestehende Seite einbinden (`import Seite from '../../routes/<pfad>/+page.svelte'`), dazu ein `+layout.svelte`, das `routes/+layout.svelte` mit `children` umschließt, und ein `+error.svelte`, das auf `routes/+error.svelte` verweist.
2. Eigene Startseite: `routes-live/+page.svelte` rendert `LiveStart` (statt der Heute-Seite).
3. `app/svelte.config.js`: `kit.files.routes` wählt bei `LEO_EDITION=live` den Ordner `src/routes-live`, sonst `src/routes`.
4. Keine Änderung an L.E.O., an der Datenbank, am Abgleich, am Server oder an einer sichtbaren Oberfläche.

Kein zweiter Einstieg, kein zweites Paket, keine zweite Sperrliste: der Live-Ordner ist die Allow-List, die mit `LIVE_PFADE` schon existiert.

### Warum elf Routen und nicht nur `/klausur/[id]`

`lib/klausur.ts` wird von sieben Routen erreicht (`wert`-Kanten im Quellgraphen): `/`, `/kannliste/[id]`, `/klausur/[id]`, `/kurs/[id]`, `/planung`, `/planung/[id]`, `/stunde/[id]`. Zwei davon sind Live-Seiten: die Heute-Seite (`routes/+page.svelte:18` über `klausurstoff.ts`, das in `:10` `klausurErgebnis` einbindet) und die Sammlung `/planung` (`ui/WochenRaster.svelte:11`). Deshalb genügt es nicht, `/klausur/[id]` zu entfernen. Erst mit eigener Startseite und ohne die fünf Seiten, die `lib/klausur.ts` erreichen, ist das Modul aus dem Bundle (in der Arbeitskopie gemessen: `lib/klausur.ts` und `lib/notentabelle.ts` nicht mehr in den Sourcemaps, Textmarken wie „Inhalte der Klassenarbeit stimmen …“ und „Aktenvermerk“ null Treffer). `/planung` bleibt eine Live-Seite; sie behält nur `stoffDerStunde`, der Rest von `klausurstoff.ts` fällt beim Bündeln weg.

Die Allow-List (elf Pfade) ist einfacher zu prüfen als eine Ausnahmeliste von fünf Pfaden und entfernt zugleich die übrigen L.E.O.-Seiten, die ohnehin gesperrt sind. Wer den kleinsten Eingriff will: alle Routen bis auf `/klausur/[id]`, `/kurs/[id]`, `/kannliste/[id]`, `/planung/[id]`, `/stunde/[id]`, dazu die eigene Startseite. Gemessen in der Arbeitskopie: 43 Routen, 45 Knoten, 122 JS-Dateien, 2.727.761 B JavaScript, 288 Module statt 325, `lib/klausur.ts` ebenfalls weg.

### Messung (Arbeitskopie, nicht eingecheckt)

| Stand | Routen | Knoten | JS-Dateien | JavaScript | Verzeichnis | Module | `lib/klausur.ts` |
|---|---|---|---|---|---|---|---|
| heute (48 Routen) | 48 | 50 | 149 | 3.154.232 B | 6.266.201 B | 325 | drin |
| nur fünf Routen plus Startseite | 43 | 45 | 122 | 2.727.761 B | 5.732.102 B | 288 | nicht drin |
| elf Routen plus Startseite (Verweisdateien) | 11 | 13 | 56 | 1.737.805 B | 4.575.839 B | 187 | nicht drin |

Zusätzlich gebaut mit Sourcemaps und im Browser geprüft: Start zeigt „Jetzt starten“ mit 43 Anfragen und 761 KB (davon 601 KB JS) gegen heute 77 Anfragen und 1077 KB (903 KB JS); `/tafel` und `/gruppen` bedienbar; `/klausur/1` zeigt den Hinweis. `tests/leolive.mjs` läuft gegen den 11-Routen-Build durch („Leo-Live-Abnahme ok“).

### Abnahme

| Prüfung | Befehl | Soll |
|---|---|---|
| Keine gesperrte Route im Live-Build | `node docs/qa/architektur-live/pruefen.mjs --leo app/build --live app/build-live --streng` | Exit 0, 11 Routen, 13 Knoten |
| Klausurmodul nicht mehr im Bundle | Sourcemap-Build, `sources` prüfen oder Textmarke „Inhalte der Klassenarbeit stimmen“ | 0 Treffer, `lib/klausur.ts` fehlt |
| Service Worker | `pruefen.mjs`, Abschnitt Service Worker | 84 Einträge statt 226, 13 Seitenmodule statt 50, keine Knoten gesperrter Routen |
| Live-Abläufe | `LEO_EDITION=live LEO_AUSGABE=build-live vite build && node tests/leolive.mjs` | „Leo-Live-Abnahme ok“ |
| L.E.O. unverändert | `npm test`, `npm run check` | wie Basis: 131 Tests, 0 Fehler, 0 Warnungen |
| L.E.O. Oberfläche | `npm run build && npm run rundgang` | besucht je Klasse auch `/klausur/<id>`, keine Fehlerseite, kein Überlauf |

### Gegenprobe in der Hauptanwendung

Die Klausurauswertung bleibt in L.E.O. unverändert; die Gegenprobe zeigt, dass die Rechnung dieselbe bleibt und nur die Lieferung sich ändert.

1. `cd app && npm test`: `tests/klausur.test.ts` prüft Drittelregel (genau ein Drittel einreichen, mehr als ein Drittel genehmigen), `hoechstensAusfaelle`, UE als „nicht mitgeschrieben“, Vorschlag der drei Arbeiten; `tests/auswertung.test.ts` prüft `spiegelNote` und die Statistik.
2. `npm run check`: 0 Fehler, 0 Warnungen.
3. `npm run build && npm run rundgang`: `rundgang.mjs:17` öffnet `/klausur/<Klasse>` für jede Klasse und meldet leere Seiten, Fehlerseiten und Überlauf.
4. Handprobe mit erfundenen Daten in L.E.O.: Klasse mit sechs Schülern, vier Arbeiten, eine UE, ein E, zwei leer. Erwartet: Spalten wie auf dem Vordruck, Drittelregel greift bei mehr als einem Drittel Ausfälle, leere Zellen werden als offen gezählt. Der Vergleich mit dem Stand vor dem PR (gleiche Eingabe, gleiche Zahlen) ist der eigentliche Nachweis.
5. `git diff` über `src/lib/klausur.ts`, `src/lib/auswertung.ts`, `src/lib/klausurstoff.ts`: 0 Zeilen. Ändert sich dort etwas, ist es kein reiner Lieferschnitt mehr.

### Rückweg

Ein Commit. `files.routes` auf `src/routes` zurück, `src/routes-live/` löschen. Kein Datenformat, keine Migration, keine Datenbankänderung, kein Server. Eine installierte Live-PWA bekommt den nächsten Bau über den Service Worker wie jedes andere Update; ein Rückweg ist ein neuer Bau, kein Sonderweg. Alte Lesezeichen auf gesperrte Adressen zeigen weiter den Hinweis, laden die App aber voll neu (F-14).

## Danach: bis zu fünf weitere PRs

| Nr | Inhalt | hängt ab von | betroffene Dateien | Abnahme | Tests | Rückweg | parallel |
|---|---|---|---|---|---|---|---|
| 2 | Schülerverwaltung aus dem Live-Bundle lösen: `kursAnlegen` (aus `import.ts`) und die CSV-Helfer `spaltenErkennen`, `zeileLesen`, `FELDER` (aus `stammdaten.ts`) in eigene kleine Module; `import.ts` und `klassenlisten.ts` importieren von dort | 1 | `src/lib/schnellstart.ts`, `src/lib/import.ts`, `src/lib/klassenlisten.ts`, `src/lib/stammdaten.ts`, neu `src/lib/kurs.ts` und `src/lib/csv.ts`, `app/package.json` nur bei neuer Testdatei | `lib/import.ts`, `lib/stammdaten.ts`, `lib/xlsx.ts`, `lib/sitzplan.ts` fehlen in den Sourcemaps des Live-Builds; Routen unverändert 11 | `npm test` (`schnellstart`, `import`, `klassenlisten`, `klassentests`), `npm run check`, `tests/leolive.mjs` | ein Commit, Re-Export in `import.ts` bleibt bis zum Schluss | ja, zu 3, 4, 5 |
| 3 | WebUntis-Reste aus Live: `Mehr` lädt die Untis-Karte nur bei Bedarf (dynamischer Import) | 1 | `src/routes/mehr/+page.svelte`, neu `src/lib/ui/UntisKarte.svelte` | `lib/untisauto.svelte.ts`, `lib/klassenleitung.ts`, `lib/untisimport/geburtsdatum.ts` fehlen im Live-Build; `/mehr` in beiden Ausgaben gleich sichtbar | `npm test`, `npm run check`, `tests/leolive.mjs`, Handprobe `/mehr` in L.E.O. (Untis-Kachel öffnet) | ein Commit | ja, zu 2, 4, 5 (andere Dateien) |
| 4 | Beispieldaten und Journal nicht mehr in den Live-Start: `beispiel.ts` und `journal.ts` nur bei Bedarf laden | 1 | `src/lib/speicher.svelte.ts`, `src/lib/beispiel.ts`, `src/lib/journal.ts` | `lib/beispiel.ts` fehlt im Live-Build; IndexedDB `leo` Version 9 unverändert; Beispieldaten in L.E.O. weiter ladbar | `npm test` (`speicherstand`, `tresor`, `sicherung`, `abgleich`, `journal`), `npm run zweigeraete` | ein Commit, dynamische Importe einzeln zurücknehmbar | ja, zu 2, 3, 5 |
| 5 | Prüfung in die CI: `pruefen.mjs --streng` nach dem Bau, `npm run leolive` als eigener Schritt | 1 (das Skript liegt mit dem Doku-PR vor) | `.github/workflows/pruefen.yml` | CI läuft für `app/**` unverändert; der strenge Lauf endet grün; ein absichtlich gesperrter Eintrag lässt ihn rot werden | Workflow-Lauf, `pruefen.mjs --streng` lokal | Workflow-Commit zurücknehmen | ja, zu 2, 3, 4 |

Nicht als PR, sondern als Schritt mit Entscheidung:

- **Herkunft und IServ (F-06, F-15):** ob Live unter derselben Adresse wie L.E.O. läuft und ob das Manifest unter `/live/` erreichbar sein muss. Ändert Cache- und Datenlöschung; vor der Verteilung klären.
- **Serverbild Live (F-08):** ob Live weiter „Über meinen Server“ anbietet. Falls nein, genügt der Briefkasten-Zuschnitt (`LEO_NUR_BRIEFKASTEN=1`) mit `status` und `mit/*`; falls ja, bleibt der volle Dienst nötig. Diese Entscheidung steuert Image und nginx-Template, nicht die Routen.
