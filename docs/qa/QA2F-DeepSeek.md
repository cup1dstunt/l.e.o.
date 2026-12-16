# QA 2F · Abschlussprüfung des Imports nach #206 und #207

DeepSeek in Hermes, prüfe für L.E.O., ob eine Lehrkraft Dateiimport und WebUntis-Abgleich sicher kombinieren, korrigieren und wiederholen kann. Liefere ausführbare, eigenständig hergeleitete Prüfungen und einen Befundbericht. Keine Produktänderungen, auch bei gefundenen Fehlern.

## Arbeitsweise

- In `cup1dstunt/l.e.o.` eigene Arbeitskopie und Branch `qa2f/deepseek` vom aktuellen `origin/main`. Der Auftragsbranch dient nur zum Lesen. Ausschließlich unter `docs/qa/qa2f-tests/` committen. Entwurfs-PR gegen main, kein Merge, kein Deployment. Keine echten Daten, Konten, externen Schulserver oder neuen Abhängigkeiten. Nur lokale Simulationen und isolierte Browserprofile.
- Referenz ist der Merge `4b94a8c` mit App-Baum `e2dd5da49873ab4f012914800318a3f7e33877b1`. Falls main weiter ist, Abweichungen prüfen und bei verändertem Import beide Stände getrennt ausweisen. SHA, Node-Version, Zeitzone, Seeds und Befehle festhalten.
- Zuerst eine eigene Solltabelle mit stabilen lokalen Personen-IDs, Kursen, externen Kennungen und unterscheidbaren Werten für Note, Notiz, Sitzplatz, Fehlzeit, Verspätung, Schulmail und Nachteilsausgleich erstellen. Sollwerte vor der Ausführung festschreiben. Keine Zuordnungs-, Normalisierungs- oder Vergleichsfunktionen der App zur Berechnung der Erwartungen benutzen. Transport und Browseraufbau dürfen vorhandene Hilfen nutzen.
- In jedem Fall vorab festlegen, ob automatische Übernahme, Rückfrage oder harter Stopp erwartet wird. Je Konflikt eine gültige Gegenprobe. Nach Abbruch den gesamten fachlichen Bestand einschließlich Zählern und letztem Erfolg vergleichen. Nach Erfolg alle betroffenen und unbeteiligten Personen einzeln prüfen. Nach Speicherung neu laden und denselben Import wiederholen. Keine doppelte Person oder Buchung, keine stillen Änderungen fremder Datensätze.

## F1 · Identität über mehrere Quellen

1. Lara Probe und Lina Probe mit verschiedenen Kennungen und Geburtstagen in derselben Klasse anlegen. Vertausche einzeln WebUntis-ID, LUSD-Code, Vorname, Mail und Geburtstag. Teste beide, eine und keine Kennung, fehlende Geburtstage, identische Geburtstage und eine lokale Person ohne Kennung. Widersprüchliche belegte IDs dürfen keine automatische Zuordnung oder Übertragung fremder Kennungen erlauben. Eine Mailadresse allein beweist keine Identität.
2. Dieselbe Person über zwei gültige Dateien mit je einer anderen Kennungsart importieren. Beide Reihenfolgen müssen zum gleichen fachlichen Ergebnis führen. Vergleiche mit zwei konkurrierenden IDs derselben Quelle, einer freien Kennung für zwei Personen und zwei Quellen mit verschiedenen Werten für dasselbe Feld. Kombiniere automatische Treffer und manuelle Entscheidungen.
3. Wiederhole mit drei Dateien in allen sechs Reihenfolgen, identischen Duplikaten, Schreibvarianten, Namenskorrektur, Klassenwechsel, Schulwechsel und einer echten zweiten Person mit gleichen Merkmalen. Prüfe, dass absichtliche Neuanlagen nach dem nächsten Vollabgleich getrennt bleiben. Zeige bei identischen Eingangsdaten mit zwei möglichen Ursachen beide Interpretationen und den sicheren Bedienweg.

## F2 · Bedienung und Speicherung

In echtem Chromium die gebaute App mit synthetischen Dateien und simulierten WebUntis-Antworten bedienen. Keine direkte Änderung des App-Zustands als Ersatz für Nutzereingaben. In mindestens einem vollständigen Ablauf Datei → WebUntis → Datei und in einem zweiten die umgekehrte Reihenfolge durchspielen.

- Bestehende Person auswählen, nur ein Feld bestätigen, andere Person anlegen, Dateizeile überspringen, gesamten Vorgang verwerfen, Escape und Doppelklick prüfen. Beim Vollabgleich darf das Überspringen einzelner Zeilen keine Löschung auslösen. Alle widersprüchlichen Dateien und Felder müssen erkennbar sein.
- Nach Auswahl und vor Übernahme die Datei ersetzen, den Kurs ändern, einen Kandidaten bearbeiten oder einen weiteren Abgleich ausführen. Alte Entscheidungen dürfen nicht unbemerkt weitergelten. Den letzten Datensatz absichtlich ungültig machen und auf Teilübernahme prüfen.
- Bestätigte Speicherung abwarten, neu laden und die Werte über Oberfläche oder exportierte synthetische Sicherung prüfen. Zusätzlich sofortiges Neuladen vor dem Speichersignal separat untersuchen. Ergebnisse für Browser, reine Funktionstests und simulierte Abläufe trennen.

## F3 · Datenverlust und Abrufreihenfolge

- Gleicher Kurs, gleiche Person, gleicher Tag, Fehlzeit um 08 Uhr und Verspätung um 10 Uhr. Entferne je einen Eintrag. Prüfe auch Mehrfachzeilen, echte Umbuchung am selben Termin, Status- und Minutenkorrektur sowie Ersatz durch einen Zugang in einem anderen Kurs.
- Kürze Plan oder Klassenbuch um eine Zeile, teste leere und abgebrochene Erstsynchronisation trotz vorhandener Schüler-ID sowie einen anschließenden gültigen Abruf. Prüfe Kurzabgleich an beiden Zeitgrenzen, manuelle Einträge, archivierte Kurse, Klassenleitung, Ausfall und Ferien.
- Für mögliche Löschungen jeweils Automatik, manuelles Nein und Ja auf unabhängigen Kopien prüfen. Keine pauschale Zustimmung darf einen Identitätskonflikt beseitigen. Bei zwei konkurrierenden Abrufen, rückwärts laufender Uhr und erneutem Öffnen darf ein veraltetes Paket keinen neueren Stand überschreiben. Tatsächlich erreichbare UI-Wege von künstlich vertauschten Paketen unterscheiden.

## F4 · Bestehende Prüfungen unabhängig bewerten

Im Repo-Stamm unter Node 24 mit TZ Europe/Berlin ausführen. Bei roten Gruppen fortfahren, Exitcodes dokumentieren.

```sh
export TZ=Europe/Berlin
node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe alle --seed 20261216 --ausgabe /tmp/qa2f-alt
cd app
npm test
npm run check
npm run build
npm run qa2e-personen
```

Der [unveränderte Prüfsatz](qa2c-tests/README.md) ergab auf #207 183 bestanden, vier fehlgeschlagen und zehn fachlich offen. Alle 14 separat bewerten. Den ursprünglichen Status beibehalten und daneben den neuen Nachweis nennen.

| Fälle | Zu klären |
|---|---|
| C01-01 | Einzelabweichungen der historischen Referenz nach Verbesserung, Regression oder Testproblem aufschlüsseln. |
| C02-29/30, C04-04/06 | Zweite Person, Klassen- und Namenswechsel bis zur nächsten Synchronisation prüfen. |
| C13-09/16/17/19/20 | Sicheren Stopp und erfolgreiche manuelle Korrektur getrennt nachweisen. |
| C05-99, C08-04, C14-02 | Echte Löschung oder Teilantwort, fremde defekte Zeile, Zeitrücksprung. Technisch Beobachtbares und fachliche Entscheidung trennen. |
| C16-20 | Alle drei Konfliktquellen im Browser nachweisen, auch nach Abwahl einer Datei. |

## F5 · Übergabe an Codex

Liefere README mit reproduzierbarem Startbefehl, ausführbare Tests, kompakte Ergebnistabelle je Fall und kurzen Bericht im Entwurfs-PR. Eigenen Prüfsatz mit Seeds 20261216 und 20261217 ausführen. Bei Fehlern oder blockierten Pflichtprüfungen ungleich null beenden. Offene Fachfragen und nicht ausführbare Tests separat zählen. Keine Rohprotokolle oder vollständigen Sicherungen einchecken.

Zuerst falsche Personenbindungen, stille Verluste und Teilimporte melden, danach unnötige Sperren und Bedienprobleme. Je Befund kleinstes Beispiel mit Ausgangsdaten, Schritten, Soll, Ist, Reproduktion nach Neuladen und betroffener Codeposition liefern. Keine pauschale Freigabe für echte Schuldaten. Bei einem Befund unabhängig ausführbare Gruppen abschließen. Abschlussmeldung mit PR-Link, geprüftem App-Commit, Test-Commit und offenen Entscheidungen.
