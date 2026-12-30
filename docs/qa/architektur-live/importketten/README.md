# Importketten in Leo Live: WebUntis, Beispieldaten, Journal

**Basis:** `2c543823041396a388b50ea61af14c4ed1667934` (Merge PR #284, 0.78.0, 30.12.2026).
**Arbeitskopie:** eigene Kopie auf `main`, Branch `paket3/importketten`.
**Umfang:** nur Analyse und Messung unter `docs/qa/architektur-live/importketten/`. Keine Änderung an Anwendung, CI, Speicher, Server, Klassenwahl oder Oberfläche. Kein Merge, kein Deployment. Nur synthetische Daten.

PR #280 ist auf `main` gemergt und wird hier nicht wiederholt. PR #284 war beim Beginn noch offen (Basis `34a9487`); er wurde während der Arbeit gemergt und ist in `2c54382` enthalten. Die Messung steht deshalb auf dem Stand mit #284. Die Dateien von #284 wurden nicht verändert. Ohne #284 wären die Live-Werte größer gewesen (auf `34a9487`: 1.758.436 B JavaScript, Speicher-Chunk 180.910 B, `/mehr`-Node 62.636 B); die Richtung der Befunde bleibt gleich, die konkreten Chunknamen und Bytes ändern sich mit jedem Speicher- oder Oberflächenschnitt.

## Prüffolge und Abgleich mit SCHRITTE.md

Getestet mit Node v24.21.0, npm 11.19.0, Linux. Die CI-Vorgabe Node 22 oder neuer ist erfüllt. In `app/` nacheinander:

```sh
npm ci
npm test
npm run check
npm run build
LEO_EDITION=live LEO_AUSGABE=build-live npx vite build
node ../docs/qa/architektur-live/pruefen.mjs --leo build --live build-live --streng
LEO_EDITION=live npm run check
npm run rundgang
npm run leolive
node ../docs/qa/architektur-live/gegenprobe.mjs build build-live
cd .. && node docs/qa/architektur-live/pruefen.mjs --bauen
```

Die Browserläufe brauchten in dieser Umgebung den lokalen Chromium-Wrapper mit den Bibliotheken aus `/workspace/local/chromium` (`LEO_CHROMIUM=.../chromium-leo.sh`), Chromium 156.0.8078.149, headless.

| Lauf | Ergebnis |
|---|---|
| `npm test` | Exit 0, alle Einzelsuiten bestanden, 0 Fehler |
| `npm run check` | 0 Fehler, 0 Warnungen |
| `LEO_EDITION=live npm run check` | 0 Fehler, 0 Warnungen |
| `npm run rundgang` | 195 Seitenaufrufe, 0 Fehler, 0 Hinweise |
| `npm run leolive` | `Leo-Live-Abnahme ok` |
| `pruefen.mjs --streng` | Exit 0, 0 gesperrte Routen, 0 fehlende Live-Routen |
| `pruefen.mjs --bauen` | reproduziert die Zahlen aus der direkten Messung |
| `gegenprobe.mjs` | `Zusätzliche und fehlende Routen erkannt.` |

### Ausgelieferte Builds

| Ausgabe | Routen | Seitenmodule | JS-Dateien | JavaScript | Verzeichnis | Service-Worker |
|---|---|---|---|---|---|---|
| L.E.O. | 48 | 50 | 150 | 3.215.700 B | 311 Dateien, 6.329.664 B | 228 Einträge, 50 Knoten, 70 CSS |
| Leo Live | 11 | 13 | 56 | 1.722.066 B | 167 Dateien, 4.558.095 B | 84 Einträge, 13 Knoten, 20 CSS |

Vergleich mit dem Ausgangsbericht [SCHRITTE.md](../SCHRITTE.md) auf `f1986af`:

| Wert | SCHRITTE.md | aktuell `2c54382` | Abweichung |
|---|---|---|---|
| Live Routen / Knoten / JS-Dateien | 11 / 13 / 56 | 11 / 13 / 56 | unverändert |
| Live JavaScript | 1.737.805 B | 1.722.066 B | -15.739 B (-0,9 %) |
| Live Gesamtverzeichnis | 4.575.839 B | 4.558.095 B | -17.744 B (-0,4 %) |
| Live Service-Worker | 84 Einträge, 13 Seitenmodule | 84 Einträge, 13 Seitenmodule, 20 CSS | Struktur unverändert |
| L.E.O. Routen / Knoten / JS-Dateien | 48 / 50 / 149 | 48 / 50 / 150 | +1 JS-Datei |
| L.E.O. JavaScript | 3.190.263 B | 3.215.700 B | +25.437 B (+0,8 %) |
| L.E.O. Gesamtverzeichnis | 309 Dateien, 6.302.503 B | 311 Dateien, 6.329.664 B | +2 Dateien, +27.161 B |

Die Abweichung ist durch die Commits seit `f1986af` erklärbar: 27 Commits bis `34a9487`, darunter #280 (CSV-Helfer und Kursanlage), #281 (Formatbeispiele/Formatwahl und UI), #282, #283, sowie #284 (Getrennte Live-Daten und Sitzungsschlüssel). Deshalb bleibt die Live-Routenzahl bei elf, die Dateizahl gleich, während Bytes und Modulaufteilung wandern. Die Werte sind lokale Produktionsbuilds ohne Übertragungskompression.

**Elf Live-Einstiege und keine Verwaltungsroute:** Die erzeugte Routentabelle enthält genau

`/`, `/schnellstart`, `/planung`, `/interaktiv`, `/methoden`, `/gruppen`, `/tafel`, `/mehr`, `/geschichte`, `/schreibtrainer`, `/sprechkarten`.

`pruefen.mjs --streng` meldet 0 gesperrte Routen und 0 fehlende Live-Routen. Alle 37 übrigen L.E.O.-Routen fehlen im Live-Build, darunter `/klassen`, `/kurs/[id]`, `/klausur/[id]`, `/auswertung`, `/schueler`, `/stundenplan`, `/kalender`, `/mehr/webuntis`, `/mehr/anmeldungen`, `/klassenleitung`, `/import` und `/sitzplan/[id]`. Die Gegenprobe zeigt, dass das Prüfskript eine zusätzliche und eine fehlende Route erkennt.

## Diagnose-Build und Messmethode

Der Diagnose-Build wird lokal mit Sourcemaps gebaut und danach gelöscht. Das Skript [messen.mjs](messen.mjs) erledigt Bau, Modulzuordnung, Messung und Aufräumen in einem Lauf:

```sh
cd app
npm ci
node ../docs/qa/architektur-live/importketten/messen.mjs
```

Es legt für den Lauf unter `app/.diag-live-<Zufall>/` eine eigene Vite-Konfiguration und einen Build-Ordner an, misst jeden Chunk roh und mit `node:zlib.gzipSync(..., { level: 9 })` und entfernt Build, Quellkarten, Konfiguration und Modulprotokoll danach wieder. Es werden keine Quellkarten, Builds oder Browserprofile eingecheckt.

Ausgewertet werden die erzeugte Routentabelle und ihre `__vite__mapDeps`-Listen (Startseite über Wurzel-Layout und Route `/`, spätere Seiten), die Chunk-Dateien, das Rollup-`modules`-Protokoll (tatsächlich gerenderte Längen vor der Minifizierung) und der Service-Worker-Precache. Die Modulwerte sind `renderedLength` aus Rollup, keine anteiligen Assetbytes; die Dateiwerte sind die tatsächlich ausgelieferten Bytes.

### Betroffene Dateien in Live

| Datei | Inhalt der Kette | roh | gzip | Startseite | später geladen | Offline-Cache |
|---|---|---:|---:|---|---|---|
| `chunks/T9wt7oSJ.js` | Beispieldaten, Journal, Sicherheit, Speicherkern | 168.328 B | 61.723 B | ja | viele Live-Routen | ja |
| `chunks/CTsPWkDV.js` | `untisauto.svelte.ts` (nur Zustand/Halt), UI, IServ, Schule | 10.049 B | 4.360 B | ja (Wurzel-Layout) | `/mehr` | ja |
| `chunks/BQOJSKfU.js` | `csv.ts`, `klassenlisten.ts`, `untisimport/bausteine.ts`, `untisimport/geburtsdatum.ts` | 4.267 B | 2.098 B | nein | `/gruppen`, `/mehr`, `/methoden`, `/schnellstart` | ja |
| `nodes/6.BrWSd7bd.js` | `/mehr` inkl. Briefkasten, KlassenDatei, LeitungHand, `klassenleitung.ts` (nur `klasseNorm`) | 39.165 B | 15.309 B | nein | `/mehr` | ja |

Alle vier Dateien stehen im Precache des Service Workers. Die drei Chunks der Ketten sind untereinander und mit anderen Funktionen geteilt. Ein dynamischer Import kann weiterhin als eigene Datei ausgeliefert und beim Aufruf geladen werden; er verschwindet nur, wenn der auslösende Zweig im Live-Build wirklich tot ist und der Modulcode nicht anderweitig gebraucht wird.

## Kette 1: WebUntis

### Einstieg und Zwischenmodule

1. **Startseite und jede Live-Route:** `src/routes/+layout.svelte` importiert `untisAutoVersuchen` und `untisSchluesselPruefen` aus `untisauto.svelte.ts`. Die Aufrufe stehen unter `if (!LIVE)`. Rollup entfernt die Funktionen, behält aber den Modulkopf mit `untisAuto`-Zustand und `haltLesen()` (699 bis 711 B) im gemeinsamen Chunk `CTsPWkDV.js`, der über das Wurzel-Layout auf der Startseite geladen wird. Die übrigen Module in diesem Chunk sind Sichtschutz, Modulauswahl, IServ, Schule, DateiEinspielen und Größe.
2. **`/mehr`:** `src/routes/mehr/+page.svelte` importiert `untisAuto` für die sonst ausgeblendete Kachel und `LeitungHand`; `LeitungHand` braucht `klasseNorm` aus `klassenleitung.ts` (nur 70 B in `nodes/6.BrWSd7bd.js`). Die WebUntis-Kachel wird in Live aus `kacheln` gefiltert, der Code bleibt aber im Seitenmodul.
3. **Klassenwahl und Briefkasten:** `src/lib/ui/KlassenWahl.svelte` (über `NamenFeld.svelte` in `/schnellstart`, `/gruppen`, `/methoden`) braucht nur `app`, `rufen`, `briefkastenVon`, `alsText` und `Person` aus `klassenlisten.ts`, `datumKurz` und die Namen-Zustände. `klassenlisten.ts` importiert `spaltenErkennen`, `zeileLesen`, `FELDER` aus `csv.ts`. `csv.ts` zieht heute `datumLesen` aus `untisimport/geburtsdatum.ts` und `geschlechtAus` aus `untisimport/bausteine.ts` nach. `src/lib/ui/KlassenDatei.svelte` importiert `tabelleLesen` über das Barrel `$lib/untisimport` aus `untisimport/bausteine.ts`. Dadurch landet `BQOJSKfU.js` auf `/mehr`, `/gruppen`, `/methoden` und `/schnellstart`.

### Was in Live tatsächlich bleibt

| Teil | Module in Live | Beleg |
|---|---|---|
| Abruf | `untisimport/abruf.ts`, `gegencheck.ts`: 0 B | fehlen in der Modulmessung |
| Automatische Aktualisierung | `untisauto.ts`: 0 B; `untisauto.svelte.ts`: 711 B Zustand/Halt (`leo-untis-halt`), keine Fälligkeits- oder Abgleichlogik | Modulmessung, Zeilen 36 bis 51 |
| Anmeldung | `untis.ts`: 0 B | fehlt in der Modulmessung |
| Import | `datencheck.ts`, `zusammenfuehren.ts`, `identitaet.ts`, `schuelerids.ts`, `untisimport.ts`: 0 B | fehlen in der Modulmessung |
| Kleine Helfer | `untisimport/geburtsdatum.ts`: 617 B (`datumLesen`); `untisimport/bausteine.ts`: 976 B (`geschlechtAus` und `tabelleLesen`); `klassenleitung.ts`: 70 B (`klasseNorm`) | Modulmessung, Zeilen aus Rollup |

Damit ist die eigentliche WebUntis-Import- und Anmeldelogik in Live nicht mehr erreichbar. Erreichbar bleiben nur der kleine Zustandsrest für die ausgeblendete Kachel und drei generische Helfer, die über `csv.ts` und die Klassenwahl hereingezogen werden. Die Klassenwahl braucht keine Untis-Typen, keine Sitzung und keinen Abruf; sie braucht `Person`, `alsText` und die CSV-Helfer `spaltenErkennen`, `zeileLesen`, `FELDER`, dazu `tabelleLesen` für die Klassendatei.

**Messwerte:** Kettenmodule zusammen 2.374 B Rollup-`renderedLength` (976 + 711 + 617 + 70). Die enthaltenden Dateien sind `BQOJSKfU.js` 4.267 B roh / 2.098 B gzip, `CTsPWkDV.js` 10.049 B / 4.360 B und `nodes/6.BrWSd7bd.js` 39.165 B / 15.309 B. Diese Dateien enthalten überwiegend andere Funktionen; die Summe 53.481 B roh / 21.767 B gzip ist deshalb eine Obergrenze, keine Einsparung. Geschätzte Einsparung durch Herauslösen der drei Helfer: rund 1.593 B im `BQ`-Chunk, zusammen mit dem Zustandsrest höchstens 2,4 KB roh; gzip grob rund 1 KB, erst im Vergleichsbuild zu messen.

## Kette 2: Beispieldaten

### Einstieg und Zwischenmodule

`LiveStart.svelte` und das Wurzel-Layout laden `speicher.svelte.ts`. `speicher.svelte.ts` importiert `beispielDaten` aus `src/lib/beispiel.ts` und ruft es im Erststart ohne Daten auf (`datenLesen`, `laden`, Fehlerfall), außerdem in `zuruecksetzen()`. Zusätzlich importiert `src/lib/hilfen.ts` die Konstante `BEISPIEL_KURSE` aus `beispiel.ts`. `beispiel.ts` hat 12.588 B `renderedLength` und liegt im gemeinsamen Chunk `T9wt7oSJ.js` (168.328 B roh, 61.723 B gzip), der auf der Startseite und auf allen Live-Routen geladen und offline gespeichert wird.

### Wird die vollständige Fantasieschule gebaut und dann geleert?

**Ja.** `beispielDaten()` erzeugt zuerst die komplette Schule: 26 Schüler, zwei Kurse mit Leistungen und Zellen, Mitarbeitseinträge, Fehlzeiten, Verspätungen, Notizen, Termine, Material, Gruppenprojekt, Reihen, Lernstoff, Sitzpläne und Stundenplan (Zeilen 35 bis 223). Erst am Ende steht:

```ts
// Leo Live (E263) kennt keine Klassen und Noten: leer anfangen, ohne Einrichtung
if (LIVE) {
  daten.schueler = []; daten.kurse = []; daten.mitarbeit = []; daten.fehlzeiten = []; daten.verspaetungen = [];
  daten.notizen = []; daten.termine = []; daten.material = []; daten.stundenplan = [];
  daten.einstellungen.eingerichtet = true;
}
```

Im Live-Build bleibt also der gesamte Generator im Bundle und läuft beim ersten Start, obwohl danach alle erzeugten Listen geleert werden. Sichtbar bleibt nur die Einstellungen-Hülle. Das ist die größte der drei ketteneigenen Lasten in diesem Paket.

### Was bei einem schlankeren Start erhalten bleiben muss

- **Voreinstellungen aus `beispielDaten`:** `navigation: 'links'`, `theme: 'system'`, `stundenendeHinweis: true`, `liveAnsicht: 'sitzplan'`, `liveSitzplanStandard: true`, `sperreMinuten: 15`, in Live `eingerichtet: true`; Datenform `version: 1`.
- **Leere Listen statt fehlender Felder:** `schueler`, `kurse`, `mitarbeit`, `fehlzeiten`, `verspaetungen`, `notizen`, `nachschreiben`, `termine`, `material`, `stundenplan` als leere Arrays. `einstellungen.schnellstart` und `mitRunden` bleiben optional und werden von Schnellstart und Sammlung bei Bedarf angelegt.
- **Unterrichtsbeispiele bleiben unberührt:** Die mitgelieferten Beispiele der Live-Seiten liegen nicht in `beispiel.ts`, sondern in `geschichte.ts` (`GESCHICHTEN_VORLAGEN`), `sprechkarten.ts` (`SPRECHARTEN`), `methodenkarten.ts`, `schreibaufgabe.ts` (`mitgeliefert`), `formatbeispiele.ts`, `formatwahl.ts`, `mitmachen.ts`, `mitvorbereiten.ts` und `wettkampf.ts`. Sie müssen in Live vollständig geladen und bedienbar bleiben; `tests/leolive.mjs` und die Seitenprüfungen für Sammlung, Geschichte, Schreibtrainer und Sprechkarten sind dafür die Gegenprobe.
- **Vollausgabe:** `beispielDaten` und `BEISPIEL_KURSE` bleiben für L.E.O. nötig (`Beispieldaten neu laden`, `testklasse`, `hilfen.ts`); `beispiel.ts` darf dort nicht verschwinden. `BEISPIEL_KURSE` sollte in ein kleines Modul wandern, damit `hilfen.ts` in Live nicht wieder den ganzen Generator importiert.

**Messwerte:** Modul `lib/beispiel.ts` 12.588 B `renderedLength` in `T9wt7oSJ.js` (168.328 B roh / 61.723 B gzip, Startseite ja, Offline ja). Grobe Einsparungsschätzung: bis zu 12,6 KB roh, gzip grob 3 bis 4,5 KB, je nachdem wie der gemeinsame Speicher-Chunk danach neu geschnitten wird; exakte Zahl nur mit Vergleichsbuild. `sitzplan.ts`, `rechnen.ts`, `bausteine.ts` und `bildungsgang.ts` werden auch von Speicher/Migration/anderen Live-Modulen gebraucht, zählen also nicht automatisch mit.

## Kette 3: Journal

### Einstieg und Zwischenmodule

Jede Live-Seite lädt das Wurzel-Layout und darüber `speicher.svelte.ts`. `speicher.svelte.ts` importiert `journalVerschluesseln` und `journalEntschluesseln` aus `journal.ts`; `journal.ts` importiert nur `sha256` aus `sicherheit.ts`. Beide liegen mit `speicher.svelte.ts` und 30 weiteren Modulen im gemeinsamen Chunk `T9wt7oSJ.js` (168.328 B roh, 61.723 B gzip). Der Chunk ist Startseite, auf allen Live-Routen und im Offline-Cache.

### Welche Funktionen sichern ausstehende Änderungen?

- `speichern()` ruft bei jeder Änderung `journalPlanen()` und erhöht `journalStand`.
- `journalPlanen()` plant `journalNachholen` über `setTimeout` (200 ms) und `requestAnimationFrame`. `journalNachholen()` ruft `journalSetzen()`.
- `journalSetzen()` vergleicht den aktuellen Stand über `zerlegen`/`unterschied` mit `zuletzt`, verschlüsselt die Differenz mit `rohAktiv` (32-Byte-Datenschlüssel) per ChaCha20 und HMAC-SHA256 aus `journal.ts` und legt sie unter `sessionStorage`-Schlüssel `leo-ausstehend` ab, seit #284 über `geraeteKey()` in Live als `live:leo-ausstehend`.
- Die Lauscher auf `pagehide`, `beforeunload`, `visibilitychange` (versteckt) und `freeze` rufen `journalNachholen()` synchron auf, damit ein sofortiges Neuladen die Änderung nicht verliert.
- `jetztSpeichern()` merkt `journalStand` vor dem Schreiben und löscht das Journal nur, wenn inzwischen kein neuer Stand entstanden ist; bei Fehler wird es geleert (D-02).
- Beim Start lesen `datenLesen()` und `laden()` das Journal mit `journalLesen()`, entschlüsseln mit `rohAktiv` und wenden die Einträge mit `journalAnwenden()` auf den geladenen oder migrierten Bestand an. `journalLeeren()` läuft beim Sperren, Kontowechsel und nach dem Einspielen. Schlüssel, Verschlüsselung und Wiederanlauf dürfen nicht angetastet werden.

### Welche Abhängigkeiten ziehen Verwaltungslogik nach?

`journal.ts` selbst ist klein (3.907 B `renderedLength`) und zieht nur `sicherheit.ts` (2.922 B; `sha256` wird auch von `speicher.svelte.ts` und `konflikte.ts` gebraucht). Die Verwaltungslogik kommt nicht aus `journal.ts`, sondern aus dem einzigen Importeur `speicher.svelte.ts` (35.060 B `renderedLength`). Dieser importiert `beispiel.ts` (12.588 B), `sicherung.ts`, `abgleich.ts` (13.018 B), `konflikte.ts`, `tresor.ts` (5.333 B), `passkey.ts` (5.990 B), `material.ts`, `speicher/dateien.ts` (5.455 B), `speicher/migration.ts`, `ablage.ts`, `sicherheit.ts` und mit #284 `speicher/liveSitzung.ts`. Der Chunk `T9wt7oSJ.js` enthält 34 Module und ist 168.328 B roh / 61.723 B gzip. Ein bloßes Herausnehmen von `journal.ts` würde daher fast nichts sparen und den synchronen Wiederanlauf gefährden. Eine echte Trennung müsste den Speicherkern von den Verwaltungsmodulen schneiden, was deutlich größer und risikoreicher ist als die beiden anderen Ketten.

**Messwerte:** Modul `journal.ts` 3.907 B und `sicherheit.ts` 2.922 B, beide in `T9wt7oSJ.js` (168.328 B roh / 61.723 B gzip; zählt mit Beispieldaten nur einmal). Keine sichere Einsparung durch Journal allein. Ein späterer Vergleichsbuild müsste den Speicherkern schneiden; bis dahin bleibt der Chunk unverändert.

## Prioritätenliste

| Prio | Kette | Kleinste sinnvolle Änderung | Betroffene Dateien | Risiko | Rückweg | Gegenproben |
|---|---|---|---|---|---|---|
| 1 | Beispieldaten | Kleine `startdaten.ts` mit den oben genannten Voreinstellungen und leeren Listen; `speicher.svelte.ts` nutzt sie in Live statt `beispielDaten`; `beispiel.ts` bleibt für L.E.O.; `BEISPIEL_KURSE` in eigenes kleines Modul, damit `hilfen.ts` nicht den Generator importiert. Keine sichtbare Änderung. | `src/lib/speicher.svelte.ts`, neu `src/lib/startdaten.ts`, `src/lib/beispiel.ts`, `src/lib/hilfen.ts`, ggf. `src/lib/speicher/migration.ts` und Tests | mittel-niedrig: Erststart ohne Einrichtung, Migration, Offline-Start, Journal und L.E.O.-Beispieldaten müssen gleich bleiben | ein Commit; `beispielDaten`-Aufrufe zurück, neue Datei löschen; keine Datenmigration | `npm test` (`speicherstand`, `tresor`, `sicherung`, `abgleich`, `journal`), `npm run check`, `npm run leolive`, `npm run rundgang`; frisches Live-Profil: „Jetzt starten“, kein Assistent, leere Sammlung, Neuladen, Offline-Start; L.E.O. „Beispieldaten neu laden“; Sourcemap: `lib/beispiel.ts` fehlt in Live, in L.E.O. vorhanden |
| 2 | WebUntis | `datumLesen`, `geschlechtAus` und `tabelleLesen` aus `untisimport` in `csv.ts` oder ein kleines `csvHelfer.ts` verschieben; `csv.ts` und `KlassenDatei.svelte` importieren direkt; `untisimport/bausteine.ts` und `geburtsdatum.ts` re-exportieren für Kompatibilität. Optional danach den 711-B-Zustand von `untisauto.svelte.ts` aus dem Live-Layout nehmen, wenn der tote Zweig sauber getrennt ist. Keine sichtbare Änderung. | neu `src/lib/csvHelfer.ts` oder `src/lib/csv.ts`, `src/lib/csv.ts`, `src/lib/klassenlisten.ts`, `src/lib/ui/KlassenDatei.svelte`, `src/lib/untisimport/bausteine.ts`, `src/lib/untisimport/geburtsdatum.ts`, `src/lib/untisimport.ts`, ggf. `src/lib/untisauto.svelte.ts`, `src/routes/+layout.svelte` | niedrig für die Helfer; mittel für einen zusätzlichen Layout-Schnitt | ein Commit; Re-Exporte bleiben zunächst, danach einzelne Importe zurücknehmen | `npm test` (`csv`, `klassenlisten`, `untis`, `untisimport`, `untisauto`, `klassenleitung`), `npm run check`, `npm run leolive`, `npm run rundgang`; Sourcemap: `untisimport/geburtsdatum.ts` und `untisimport/bausteine.ts` fehlen in Live; lokaler Briefkasten mit synthetischer `klassen.json`: Klassenwahl und `klassen.json`-Download in `/schnellstart`, `/methoden`, `/gruppen`, `/mehr`; L.E.O. `/mehr/webuntis` und WebUntis-Import |
| 3 | Journal | In diesem Paket keine Entfernung. `journal.ts`, `speicher.svelte.ts`-Journalteil, Schlüssel, Verschlüsselung und Lauscher unverändert lassen; nur die Tests als Wächter behalten. Ein späterer Schnitt müsste den Speicherkern von Verwaltungsmodulen trennen, nicht `journal.ts` dynamisch laden. | keine Produktdatei in diesem Schritt; später `src/lib/speicher.svelte.ts`, `src/lib/journal.ts`, `src/lib/sicherheit.ts` | hoch, wenn jetzt entfernt oder dynamisiert: synchroner `pagehide`/`beforeunload`-Pfad und Wiederanlauf brechen | kein Eingriff; falls später, eigener Commit mit Vergleichsbuild | `node tests/journal.mjs` (sofortiges Neuladen), `npm test` (`phase1_speicher.test.ts`: anderer Schlüssel, manipulierte Hülle, Klartext), `npm run check`, `npm run leolive`; Neuladen mit unverschlüsseltem und verschlüsseltem Konto, Sperren, Tab schließen, Offline-Start |

**Zwingend zu erhalten:** Schulcode und Klassenwahl über den Briefkasten, eingefügte Namen, Sammlung, Offline-Start sowie in der Vollausgabe der WebUntis-Import und die Wiederherstellung ungesicherter Eingaben. Alle drei Ketten bleiben in L.E.O. vollständig; die Gegenproben oben prüfen beides getrennt. Jede spätere sichtbare Änderung braucht nach E317 zuerst ein Vorher-Bild, einen separaten Nachher-Entwurf und Konstantins ausdrückliche Freigabe.

## Grenzen und Ausfälle

- Gemessen wurde der Live-Diagnose-Build auf `2c54382`; der L.E.O.-Build nur mit `pruefen.mjs` und für den Vergleich. Es gab keinen Docker-Build, keinen Deployment-Lauf, kein echtes WebUntis, kein IServ und keine echten Schülerdaten.
- Browserläufe waren headless Chromium 156 unter Linux mit synthetischen Daten; Windows, Edge, iPad, echte Touch-Geräte und echte Offline-Nutzung wurden nicht geprüft. Die Offline-Aussagen stammen aus dem erzeugten Service-Worker-Precache.
- `messen.mjs` nutzt Node `zlib.gzipSync` mit Stufe 9; andere gzip-Implementierungen können um wenige Byte abweichen. Modulbytes sind Rollup-`renderedLength` vor der Minifizierung, keine anteiligen Assetbytes.
- Chunknamen und Bytes hängen von Commit, Rollup und Vite ab. Nach #284 oder jedem späteren Speicher-/Oberflächenschnitt muss neu gemessen werden; die Aussagen zu Modulen und Ladepfaden sind stabiler als die Dateinamen.

## Löschschutz prüfen

Im Projektstamm führt `node --test docs/qa/architektur-live/importketten/aufraeumen.test.mjs` die Gegenproben mit fehlendem Vite und abgebrochenem Build in isolierten Testverzeichnissen aus. Das Skript entfernt beim Beenden nur seinen eigenen Zufallsordner. Die reguläre SvelteKit-Bauumgebung bleibt gemeinsam genutzt. In derselben Arbeitskopie nur einen Build gleichzeitig starten.
