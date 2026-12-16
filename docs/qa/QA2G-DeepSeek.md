# QA 2G · Sechs Importbefunde aus #208 beheben

DeepSeek in Hermes, implementiere G1 bis G6 und liefere G7 als Nachweis im Entwurfs-PR gegen main. Lies zuerst den [QA-2F-Bericht mit Beispielen und Codepositionen](qa2f-tests/BERICHT.md). Ausgangspunkt ist der Merge `c644a0d` in `cup1dstunt/l.e.o.`.

## Arbeitsweise

- Auftrag auf `codex/qa2g-auftrag` lesen. Eigene Arbeitskopie und Branch `qa2g/deepseek` vom aktuellen `origin/main` erstellen. Fremde Arbeit erhalten. Keine echten Schuldaten, externen Schulserver, neuen Abhängigkeiten, Merges oder Deployments.
- Vor der Korrektur jeden Befund mit einem kleinen fehlschlagenden Regressionstest unter `app/tests/` festhalten. Zusammengehörige Änderungen mit ihren Tests getrennt prüfbar committen. Bestehende QA‑2C- und QA‑2F-Prüfsätze unverändert erhalten. Keine Sollwerte anpassen.
- Verfolge Vorschau, gemeinsame Vorprüfung und tatsächliche Übernahme in `app/src/lib/stammdaten.ts`, `zuordnungsplan.ts` und `app/src/routes/mehr/webuntis/+page.svelte`. Prüfe alle ausgewählten Dateien und Kurszuordnungen vor der ersten Änderung. Vorschau, Zähler und Speicherung müssen dieselben Entscheidungen verwenden.

## G1 · Kennungen über mehrere Quellen erhalten

F1-19 und F1-20. Prüfe neue und bereits vorhandene Personen mit einer LUSD-Datei, einer Datei mit WebUntis-ID und einer dritten ohne Kennung. Beide Reihenfolgen bei zwei und alle sechs bei drei Dateien müssen auf identischem Ausgangsstand dasselbe fachliche Ergebnis liefern. Bei eindeutiger Zuordnung genau eine Person, gleiche lokale ID, beide bestätigten Kennungen und alle gewählten Kurse. Bestehende lokale IDs bleiben stabil. Nach Speichern, Neuladen und erneutem Vollabgleich prüfen.

Kein Zusammenführen allein aufgrund des Namens. Bei mehreren plausiblen Kandidaten ausdrücklich entscheiden lassen. Belegte Kennungen bleiben bei ihren Inhabern. Prüfe insbesondere gleichnamige Personen mit gleichem oder fehlendem Geburtstag und vertauschte Kennungen.

## G2 · Wiederholte Neuanlage verhindern

F2-02 und B-F2-05. Nach „Als andere Person anlegen“ muss die bestätigte zweite Person beim folgenden Import wiedererkannt werden. Prüfe die freie WebUntis-ID und getrennt den LUSD-Code. Dreimal importieren, zwischendurch neu laden und einen WebUntis-Abgleich durchführen. Es bleiben genau zwei Personen. Keine Kopie von Noten, Notizen, Fehlzeiten, Sitzplatz oder Nachteilsausgleich der ersten Person. Bei einer tatsächlich belegten Nummer sicher stoppen. Ein bloßes Verbot legitimer Neuanlagen ist keine Lösung.

## G3 · Veraltete Vorschau vollständig verwerfen

F2-14. Nina Parallel zunächst als neue Person in der Dateivorschau zeigen. Dann per WebUntis als u5600 in zwei Kursen anlegen. Die alte Vorschau darf keine Mitgliedschaft im manuellen dritten Kurs erzeugen. Vergleiche den vollständigen Zustand unmittelbar nach dem WebUntis-Abgleich mit dem Zustand nach dem Übernahmeversuch. Zeige einen Hinweis zur erneuten Prüfung. Eine frisch erzeugte Vorschau muss die bewusste Kursaufnahme wieder ermöglichen und korrekt ausweisen.

Variiere Kurswahl, Archivierung, Kandidatenänderung, entfernte Datei und ungültige letzte Zeile. Bei Abbruch keine Teiländerungen an Daten, Zählern oder Abrufzeitpunkten.

## G4 · Widersprüchliche Angaben vorab anzeigen

F1-31. Nutze Quinn Quelle aus dem Bericht. Bei widersprüchlichen nichtleeren Angaben zu Mail, Geschlecht oder Nachteilsausgleich beide Dateien und die betroffenen Felder zeigen. Keine stille Auswahl nach Reihenfolge oder Sortierung. Übernahme bis zur Klärung stoppen. Fehlend und ausdrücklich verneint unterscheiden. Gegenproben mit identischen und sich ergänzenden Daten sowie automatischen und manuell bestätigten Treffern durchführen.

## G5 · Namenskorrekturen nachvollziehbar übernehmen

F1-23. Für Lara → Larissa bei gleicher Kennung und gleichem Geburtstag die bestehende manuelle Bestätigung für die Namensänderung nutzen. Den bisherigen und den eingehenden Wert anzeigen. Nur bestätigte Felder übernehmen. Bei Abbruch weder Mail noch Name ändern. Nach Neuladen und Wiederholung den gespeicherten Namen prüfen. Gegenprobe mit Lara und Lina Probe, bei der die ID einer Person und der Name der anderen gehört. Keine automatische Übertragung fremder Daten.

## G6 · Konfliktliste je Quellzeile anzeigen

B-F2-13 und F4-C16-20. Drei Dateien mit je einer betroffenen Zeile und drei Kursen derselben Klasse ergeben genau drei Hinweise. Nach Abwahl einer Datei bleiben zwei. Zwei unterschiedliche Zeilen derselben Datei müssen unterscheidbar bleiben. Die tatsächlichen Kurszuweisungen dürfen durch die Anzeigeänderung nicht verloren gehen. Ergänze einen Browser-Test mit exakter Zeilenzahl, da der bisherige Test trotz neun Hinweisen besteht.

## G7 · Abnahme und Übergabe

1. Unveränderte Vergleichsläufe vor und nach den Korrekturen mit Node 24, TZ Europe/Berlin und eigenen Ausgabeordnern durchführen. Die Basis von QA 2F umfasst 94 bestandene, 7 fehlgeschlagene und 3 offene Fälle. QA 2C umfasst 183 bestandene, 4 fehlgeschlagene und 10 offene Fälle. Keine Gruppen bei Exit 1 auslassen. Status je ID vergleichen.
2. Zusätzlich eine unabhängige Variantenprüfung unter `docs/qa/qa2g-tests/` erstellen. Die bisherigen QA-2F-Seeds ändern nur die Protokollierung. Erzeuge für 20261216 und 20261217 tatsächlich verschiedene reproduzierbare Eingaben, etwa andere Kennungen, Kandidatenreihenfolgen, Kursanzahlen und fehlende Felder. Gleicher Seed muss gleiche Prüfdaten ergeben. Zeige die Unterschiede anhand zweier Beispiele und der Prüfsummen der Eingaben ohne Seed-Metadaten. Sollwerte unabhängig von der Produktlogik festlegen.
3. Im echten Chromium mit synthetischen Daten die Bedienwege einschließlich Speichern, Neuladen und Wiederholung prüfen. Zwischen Browser- und Funktionstests unterscheiden. Für jeden Fehler kleinstes reproduzierbares Beispiel, vorgefundenen Zustand und verbleibendes Risiko angeben.

Beispiel für einen vollständigen Lauf vom Repo-Stamm. Für die Basis und den Patch unterschiedliche Werte für `lauf` verwenden. Bei Bedarf `LEO_CHROMIUM` wie in der [Testanleitung](qa2f-tests/README.md) setzen.

```sh
export TZ=Europe/Berlin
lauf=patch
(cd app && npm test)
(cd app && npm run check)
(cd app && npm run build)
(cd app && npm run qa2e-personen)
(cd app && VITE_LEO_TESTHAKEN=1 LEO_AUSGABE=build-test npx --no-install vite build)
node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe "/tmp/qa2g-$lauf-2c"
node --experimental-strip-types docs/qa/qa2f-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe "/tmp/qa2g-$lauf-2f" --browser
```

Im PR Basis- und Patch-SHA, Befehle einschließlich Variantenprüfung, Exitcodes, Vorher/Nachher je Ziel-ID und alle neuen Abweichungen nennen. Die sieben roten Prüfungen und die gesonderte Anzeigeprüfung müssen einzeln belegt sein. Keine Rohprotokolle oder Sicherungen einchecken. Offene Fachfragen außerhalb G1 bis G6 separat melden. Mit PR-Link und geprüftem Commit abschließen. Kein Merge.
