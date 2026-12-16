# QA 2E · Personen sicher zuordnen und Stammdaten korrigieren

DeepSeek in Hermes, implementiere E1 bis E5 in `cup1dstunt/l.e.o.` und liefere einen Entwurfs-PR gegen `main`. Ziel ist, dass Lehrkräfte eine echte Korrektur oder eine zweite Person bewusst bestätigen können, ohne fremde Noten zuzuordnen. Die nachstehenden Bedienentscheidungen sind ein Umsetzungsvorschlag für das Review.

## Arbeitsstand

- Den Auftrag aus `codex/qa2e-auftrag` lesen. Eigene Arbeitskopie und neuen Branch `qa2e/deepseek` ab frischem `origin/main` verwenden. Keine fremden Branches verändern, kein Merge auf GitHub, kein Deployment. Nur synthetische Daten und lokale Simulationen, keine echten Konten, keine neuen Abhängigkeiten.
- Prüfe zuerst, ob [#206](https://github.com/cup1dstunt/l.e.o./pull/206) bereits enthalten ist. Falls offen, beginne unabhängig auf main. Prüfe zusätzlich den Kombinationstand mit #206 in einer temporären Arbeitskopie und melde Überschneidungen. Halte die Änderungen aus #206 aus dem eigenen Diff heraus. Wenn #206 inzwischen gemergt ist, den aktuellen main-Stand erneut einbeziehen.
- Referenz mit #206 bei `9ea0f95` sind 160 bestandene, 22 fehlgeschlagene und 15 fachlich offene Fälle. Auf main bei `180dbfa` ohne #206 waren es 141/41/15. Vergleiche jeden Patch mit seiner tatsächlichen Basis. Lies [die Testanleitung](qa2c-tests/README.md), [die Entscheidungstabelle](qa2c-tests/C13-BESTAETIGUNG.md) und [die Browserbefunde](qa2c-tests/BROWSER-C16.md).
- Erstelle pro Teil zuerst kleine fehlschlagende App-Tests, dann die Korrektur in getrennt prüfbaren Commits. Nutze die bestehenden Tests unter `app/tests/`. Unveränderte QA 2C als unabhängigen Vergleich behalten. Keine pauschale Fehlerquote als Abnahme.

## E1 · Verwechslungen und doppelte Personen verhindern

**C02-02 bis 06, 12, 13, 18, 19, 21, 22, 29 sowie C10-C02 und C12-02.** C02-30 als Gegenprobe mit zwei möglichen Ursachen behandeln.

Verfolge die Entscheidung in `app/src/lib/untisimport/schuelerids.ts`, `zusammenfuehren.ts`, `bausteine.ts` und `app/src/lib/stammdaten.ts`. Prüfe vor dem ersten Schreiben das ganze Paket einschließlich gleichzeitig geladener Dateien. Berücksichtige bereits vergebene Kennungen und mehrere Ansprüche auf dieselbe lokale Person innerhalb des Pakets.

- Spiele alte ID verschwunden, alte und neue ID gleichzeitig, zwei neue IDs und wiederverwendete ID durch. Variiere Geburtstag beidseitig bekannt, einseitig fehlend, beidseitig fehlend und widersprüchlich. Wiederhole in umgekehrter Reihenfolge, bei Kurz- und Vollabruf sowie nach Schul- oder Kontowechsel.
- Sichere, bisher funktionierende Zuordnungen und eindeutig neue Personen müssen weiter funktionieren. Bei unklarer Zuordnung die Automatik vor jeder Änderung stoppen. Manuell E3 anbieten. Eine allgemeine Zustimmung zum Schulwechsel oder Datenverlust bestätigt keine Identität.
- Eine lokale Person darf nicht still zwei verschiedene externe Identitäten erhalten. Keine Umwidmung einer belegten Kennung. Bei unauflösbaren Widersprüchen konkret erklären, was an der Quelle zu korrigieren ist. Prüfe, dass ein fehlerhafter letzter Datensatz keinen Teilimport erzeugt.

## E2 · Schreibvarianten ohne falsche Treffer

**C03-11, C04-01, C10-C04, C12-05.** C04-04 und C04-06 separat beurteilen.

Für Datei → WebUntis und WebUntis → Datei dieselben Vergleichsregeln verwenden. Prüfe Unicode-Normalisierung, Großschreibung, Leerzeichen, Umlaute und Umschriften, ß/ss, Bindestrichvarianten und mehrteilige Namen. Originalschreibweise für die Anzeige erhalten. Nutze Varianten zur Kandidatensuche. Eine Namensähnlichkeit allein darf weder eine Verknüpfung noch ein Überschreiben auslösen.

Gegenproben mit zwei real verschiedenen Personen wie Müller und Mueller, zwei gleichnamigen Personen mit gleichem Geburtstag, Klassenwechsel und fehlenden Merkmalen. Teste auch unverwandte Neuzugänge ohne unnötige Rückfrage. Prüfe neben der Anzahl immer die konkreten lokalen IDs und ihre Zuordnungen.

## E3 · Korrekturen pro Person in der App auflösen

**C13-09, C13-16, C02-29 und die offenen C13-17/19/20, C17-01 bis 04.** Verdrahte die echte Bedienung in `app/src/routes/mehr/webuntis/+page.svelte` mit der Importlogik. Prüfe auch `untisauto.svelte.ts`. Automatik darf keine Bestätigung erteilen.

Zeige vor der Übernahme Quelle, vorhandene und eingehende Daten nebeneinander, abweichende Felder, fehlende Werte und die Anzahl zugehöriger Noten, Notizen und Fehlzeiten. Bei mehreren Kandidaten muss die konkrete Person ausgewählt werden. Bestehende Gestaltung, verständliche deutsche Beschriftungen, Tastaturbedienung und sichtbaren Fokus verwenden. Keine Sammelfreigabe, keine vorausgewählte Identität.

| Entscheidung | Prüferwartung |
|---|---|
| Dieselbe Person | Nur angezeigte und bestätigte Änderungen anwenden. Lokale ID bleibt bestehen. Einen korrigierten Vornamen und Geburtstag jeweils separat prüfen. |
| Andere Person anlegen | Bei freier, eindeutiger Kennung eigene lokale ID anlegen. Keine bestehenden Leistungen kopieren. Beim erneuten Import keine dritte Person erzeugen. |
| Zeile überspringen | Bei Dateivorschauen die betreffende Zeile auslassen und gültige unabhängige Zeilen nach erneuter Prüfung übernehmen. Beim WebUntis-Vollabgleich keine Teilübernahme, die Auslassungen als Löschung werten könnte. |
| Gesamten Import verwerfen | Auch bereits bestätigte sowie konfliktfreie Zeilen unverändert lassen. Escape und Schließen verwerfen sicher. |

Entscheidungen nur für die konkrete Vorschau, Quelle, Person und die geprüften Feldwerte gelten lassen. Vor dem Schreiben erneut gegen den aktuellen Bestand prüfen. Bei Dateiwechsel, geänderter Kurswahl, zwischenzeitlichem Abgleich oder geänderten Kandidaten veraltete Entscheidungen verwerfen. Ein Fehler oder Abbruch darf weder Zähler noch den letzten erfolgreichen Abruf verändern. Keine zusätzlichen personenbezogenen Protokolle anlegen.

## E4 · Konflikte mehrerer Dateien verständlich anzeigen

**C16-18 und die offenen C16-19/20.** Bei gleicher LUSD-Kennung alle betroffenen Dateien und abweichenden Felder erkennbar machen, einschließlich Geschlecht, Abgang und ID. Zeige Dateiname und Zeile, soweit vorhanden. Prüfe drei widersprüchliche Dateien in allen Reihenfolgen sowie Abwahl und erneute Auswahl. Nutze bestehende Regeln zur Klassengleichheit für reine Schreibvarianten. Keine echten Klassenunterschiede verdecken. Eine widersprüchliche Dateiauswahl bleibt bis zur Klärung gesperrt.

## E5 · Abnahme und Übergabe

Führe vor und nach den Änderungen im Repo-Stamm mit Node 24 diese Läufe aus. Verwende je Stand einen eigenen Ausgabeordner.

```sh
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2e-basis
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe C02,C03,C04,C10,C12,C13,C16,C17 --seed 20261217 --ausgabe /tmp/qa2e-basis-varianten
```

- In `app/` zusätzlich `npm test`, `npm run check` und `npm run build` ausführen. E3 und E4 in der gebauten App im echten Browser mit synthetischen Daten testen. Prüfe Bestätigen, Neuanlage, Überspringen, Verwerfen, veraltete Vorschau, erneuten Import und Neuladen. Zeige die Konfliktansicht mit anonymen Beispielen im PR.
- Vergleiche bei Abbruch den gesamten fachlichen Zustand. Bei Erfolg prüfe die Zuordnung von Noten, Notizen, Fehlzeiten, Sitzplätzen, Kursen und Nachteilsausgleichen anhand der lokalen IDs. Prüfe insbesondere, dass eine Änderung der externen ID keine stillen Verluste auslöst und die Schutzprüfungen von #205 und #206 aktiv bleiben.
- Im PR Basis- und Patch-SHA, Befehle, Exitcodes, Status je Ziel-ID, neue Regressionen und offene Fachentscheidungen nennen. C01-01 als historischen Vergleich getrennt auswerten. C05-99, C08-04 und C14-02 bleiben außerhalb des Auftrags. Mehrere Tests können dieselbe Ursache abdecken.
- Manche alte Prüfungen erwarten automatische Übernahme oder simulieren keine Benutzerentscheidung. Falls sie weiter rot oder offen bleiben, unverändert ausweisen und den funktionierenden manuellen Weg mit eigenem ausführbarem Test belegen. Ein allgemeiner Fehler, eine Attrappe oder dauerhaftes Blockieren gilt nicht als Korrektur. Keine Rohprotokolle einchecken. Nach dem Entwurfs-PR auf Review warten.
