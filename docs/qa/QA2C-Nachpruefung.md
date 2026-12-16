# QA 2C · Nachprüfung der Identitätskonflikte

Codex hat den unveränderten Prüfsatz von [#203](https://github.com/cup1dstunt/l.e.o./pull/203) bei `27b5c5a` mit Node 24.22.3, TZ Europe/Berlin und Seed 20261216 ausgeführt.

| App | Bestanden | Fehler | Fachlich offen |
|---|---:|---:|---:|
| main 7331d2a | 78 | 51 | 5 |
| codex/qa2c-identitaet | 79 | 50 | 5 |

C02-10, C03-09, C03-12 und C12-01 bestehen zusätzlich. Drei C01-Prüfungen erwarten die historische Fehlerverteilung und schlagen daher bei geänderten Ergebnissen an. C03-10 und C10-C03 erwarten eine erfolgreiche Zuordnung trotz widersprüchlicher Geburtsdaten. Der Patch stoppt hier vor der Übernahme. In einer temporären Kopie von C10-C03 mit Prüfung auf genau diesen Stopp und unveränderten Bestand bestanden 215 Paare. Das Ergebnis ist separat von der Tabelle zu werten.

Bei Dateiimport mit bekannter Kennung wird die widersprüchliche Zeile in der Vorschau gezählt und übersprungen. Beim WebUntis-Abgleich stoppt ein Konflikt mit einer eindeutig über den Namen gefundenen Dateiperson den gesamten Lauf. Auch ein geänderter Vorname bei gleicher ID und nur einseitig bekanntem Geburtstag kann einen Stopp auslösen. Das schützt vor Verwechslung, kann aber legitime Korrekturen blockieren. Eine manuelle Auflösung fehlt noch.

## Anschlussauftrag für DeepSeek in Hermes

Im eigenen offenen PR #203 nur unter `docs/qa/qa2c-tests/` weiterarbeiten, keine Produktänderungen, kein Merge. Ausschließlich synthetische Daten. Die Regeln des [ursprünglichen Auftrags](QA2C-DeepSeek.md) gelten weiter.

1. Vergleiche `7331d2a` und `codex/qa2c-identitaet` in getrennten Arbeitskopien. Halte die historischen Sollwerte von C01 für die Basis fest. Auf dem Patch behobene Fälle und neue Regressionen getrennt ausweisen. Keine Fehlerzahl für den Patch fest vorgeben.
2. C03-10 und C10-C03 müssen beim Konflikt die erwartete Zuordnungsmeldung und vollständige Zustandsgleichheit prüfen. Gültige Gegenproben immer separat ausführen. Andere Ausnahmen als Fehler zählen. Bei C02-10 zusätzlich Note, Notiz, Geburtstag und die konkrete Fehlerart prüfen.
3. Neue Gegenproben für gleichzeitige Dateien, zwischenzeitlich geänderte Vorschau, LUSD-Code, geänderten Vornamen, fehlendes Geburtsdatum auf einer oder beiden Seiten, mehrere gleichnamige Dateipersonen und legitime Korrekturen. Unterscheide unberechtigte Sperren und falsche Übernahmen. Prüfe, dass ein fehlerhafter letzter Datensatz keinen Teilimport auslöst.
4. Für C07 die sechs Abschlussreihenfolgen mit den tatsächlich erreichbaren Aufrufwegen der App abgleichen. Trenne simulierte Paketübergaben von nachweislich möglichen parallelen Abrufen. Zeige, welche Zeit- oder Versionsinformation zur Entscheidung vorliegt und welche fehlt. Liefere einen reproduzierbaren minimalen Test für die nächste Korrektur.
5. Alle Gruppen erneut ausführen, Vergleich je Fall und kurze Zusammenfassung im eigenen PR aktualisieren. Keine Ergebnisse auslassen, wenn noch keine sichere fachliche Entscheidung möglich ist.

## Nachprüfung mit #203 bei 97df63e

Der erweiterte Satz umfasst 173 Fälle. Die frühere Tabelle mit 134 Fällen ist nur historisch vergleichbar. Die vier Läufe auf main, #204, #205 und der lokalen Kombination bestätigen die Ergebnisse aus #203. Die Abrufreihenfolge ist unabhängig vom Dateiimport prüfbar.

**Korrektur in #204** – Bei widersprüchlichen, gleichzeitig geladenen Dateien und veralteten Treffern den gesamten Dateivorgang vor dem ersten Schreibzugriff prüfen. Für gleichnamige Dateipersonen nur bei vollständig bekannten Geburtsdaten und genau einem passenden Geburtstag automatisch zuordnen. Mehrdeutigkeit stoppt den Abgleich. Bei legitimer Änderung von Vorname oder Geburtstag bleibt die Entscheidung pro Person offen (C13-19/20). Eine automatische Freigabe über den Namen würde bei identischen Eingaben auch eine Verwechslung zulassen.

### Anschlussauftrag für Hermes nach der Prüfung der Abrufreihenfolge

Im eigenen PR #203 nur unter `docs/qa/qa2c-tests/` weiterarbeiten, keine Produktänderungen, kein Merge. Node 24, feste Zeit und Seeds, synthetische Daten, keine echten Dienste. Vergleiche `defc6ff`, den neuen Kopf von #204 und die nur lokal mit #205 kombinierte Fassung. App-Baum und SHA festhalten.

1. Prüfe C13-02/03/12/13 mit den unveränderten Tests. Ergänze Tests über die von der WebUntis-Seite verwendete Funktion `dateienAnwenden`. Zeige bei einem Fehler in der letzten Datei, dass die erste Datei weder E-Mail, Nachteilsausgleich, Klasse noch Exportmarkierung verändert. Lege auch eine gültige Gegenprobe mit zwei verschiedenen Dateien an.
2. Prüfe zwei und drei Vorschauen in allen Reihenfolgen mit unterschiedlichen Kurswahlen, gleicher oder verschiedener LUSD-Kennung, neuen Personen, fehlendem Geburtstag, später korrigierter Kennung, archiviertem Kurs und zwischenzeitlichem WebUntis-Abgleich. Prüfe beim Abbruch Daten und Zähler, bei Erfolg den tatsächlichen Kursbestand. Unterscheide gleichzeitig geladene von bewusst nacheinander neu geprüften Dateien.
3. Variiere gleichnamige Dateipersonen, Eingangsreihenfolge und Geburtstage (eindeutig, doppelt, unbekannt, abweichend). Vorhandene Noten und Notizen müssen ihrer lokalen Person zugeordnet bleiben. Prüfe auch zwei WebUntis-Nummern, die dieselbe Dateiperson beanspruchen.
4. Überführe die Bestätigungsskizze aus C13 in eine kleine Entscheidungstabelle mit ausführbaren Sollfällen für Bestätigen, Überspringen, Verwerfen und Änderungen nach der Bestätigung. Solange die Bedienung fehlt, als fachlich offen ausweisen. Keine Bestätigung simulieren und als bestandenen App-Test zählen.
5. Alle Gruppen erneut ausführen. Neue Abweichungen und echte Regressionen zuerst mit kleinstem Beispiel melden. Vollständigen Bericht im eigenen PR aktualisieren.

## LUSD nach einem zwischenzeitlichen WebUntis-Abgleich

Prüfsatz #203 bei `271ce84`, 189 Fälle, Seed 20261216. Auf `7ede65a` und in der Kombination mit #205 sind die vier Korrekturen C13-02/03/12/13 bestätigt. Die verbleibenden Fälle C16-12 und C16-04 betreffen unterschiedliche Situationen.

- **C16-12** – Wenn WebUntis nach der Vorschau eine gleichnamige Person derselben Klasse mit anderem Geburtstag anlegt, muss die Vorschau neu geprüft werden. Eine LUSD-Kennung nur in der Datei reicht zur Unterscheidung nicht aus. Zwei nachweislich verschiedene LUSD-Kennungen bleiben getrennt.
- **C16-04** – Bei widersprüchlichen ausgewählten Zeilen derselben LUSD-Kennung bleibt die Übernahme gesperrt. Die Vorschau zeigt beide betroffenen Dateinummern. Neue Zeilen können abgewählt werden. Bei bereits zugeordneten Treffern müssen die Quelldateien geprüft und neu geladen werden. Identische Zeilen erzeugen nur einen Datensatz. Das ist eine vorläufige Sicherheitsentscheidung. Auch eine fehlende Angabe gegenüber einem gefüllten Feld kann den Konflikt auslösen.
- **C17** bleibt offen. Die Auswahl der Quelldatei ist keine Bestätigung, dass geänderte Identitätsmerkmale zu einer bereits bewerteten Person gehören.

### Anschlussauftrag für Hermes zu C16

Arbeite im eigenen PR #203 nur in docs/qa/qa2c-tests/ mit synthetischen Daten. Kein Merge, keine Produktänderungen. Vergleiche `7ede65a` mit dem aktuellen Kopf von #204 und dessen lokaler Kombination mit #205. Halte die Ergebnisse des unveränderten Prüfsatzes zuerst fest.

1. C16-12 in beiden Importwegen einschließlich unverändertem Zustand, Noten, Notizen und Kurszugehörigkeit prüfen. Ergänze Gegenproben mit zwei verschiedenen LUSD-Kennungen, nur einseitig vorhandener Kennung und frischer Vorschau.
2. Trenne C16-04 in identische und widersprüchliche Zeilen. Identische Zeilen müssen genau eine Person und einen Kurseintrag ergeben. Bei unterschiedlicher Mail oder unterschiedlichem Nachteilsausgleich muss die Übernahme vor jeder Änderung stoppen. Beide Reihenfolgen prüfen, keine beliebige Ausnahme akzeptieren. Nach Abwahl genau die gewählte Quelle einschließlich Zählern prüfen.
3. Variiere vorhandene Treffer, mehrere Kurse, drei Dateien, fehlende Werte und nicht ausgewählte Zeilen. Unnötige Sperren gesondert ausweisen. Prüfe, ob Hinweise verständlich und alle Unterschiede erkennbar sind. Reale Browserabdeckung und reine Funktionsprüfungen getrennt ausweisen.
4. Alle Gruppen erneut ausführen und Abweichungen je Ursache im PR aktualisieren. C17-Sollfälle bis zur tatsächlichen Bestätigung pro Person offen halten.

**Hinweis zum Testaufbau** – In `aufrufwege.mts` fehlen in `deps` die neuen Funktionen `lusdKonflikt` und `dateienAnwenden`. Der unveränderte Satz meldet bei der Seiteninitialisierung „lusdKonflikt is not a function“. Lade das Stammdatenmodul als Namespace des jeweiligen Prüfstands und reiche seine Exporte in den Harness durch. Auf älteren Ständen fehlen einzelne Exporte, daher keine bedingungslosen benannten Importe für alle Stände. Mit den echten Funktionen bestehen lokal die neun C15-Prüfungen im kombinierten Stand. Beim neuen C16-04 zwischen sicherem Abbruch und fehlerhafter Doppelanlage unterscheiden. Der bisherige Test verlangt auch bei widersprüchlicher Schulmail eine automatische Anlage.
