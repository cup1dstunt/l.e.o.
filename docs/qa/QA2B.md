# QA 2B · WebUntis

Basis [#198](https://github.com/cup1dstunt/l.e.o./pull/198), [Claude-Review](QA2A-Claude-Review.md) und [DeepSeek-Tests #200](https://github.com/cup1dstunt/l.e.o./pull/200). Die zehn fehlgeschlagenen Zusicherungen aus QA 2A sind keine zehn unabhängigen Fehler.

1. **Codex** bearbeitet zuerst A3/ID-06 im Abruf. Fehlerhafte IDs im eigenen Klassenbericht vor der Paketbildung stoppen. Den bisherigen Ersatzweg bei nicht verfügbarem Bericht erhalten. Die gezielten Regressionstests gehören in app/tests.
2. **[DeepSeek in Hermes](QA2B-DeepSeek.md)** erstellt parallel die unabhängigen Tests für alle acht Pakete, einschließlich Gegenproben und Langzeitverlauf.
3. **Claude** prüft auf einem eigenen Branch nur unter docs/qa/qa2b-claude/ den Patch gegen main. Verfolge Klassenfilter, Leitung ohne Unterricht, Transportfehler, ID-Normalisierung, Datenschutz und automatischen Wiederanlauf. Suche insbesondere nach unnötigen Sperren bei eingeschränkten Rechten. Liefere je Befund minimale synthetische Probe, Fundstelle und Schweregrad. Keine Produktänderung, kein Merge.
4. **Danach** zuerst Identitätswechsel und Dateizuordnung (B3/B4), dann unvollständige und veraltete Pakete (B5/B6) sowie Wiederholungsbremse und Reparaturweg (B7) in getrennten Änderungen behandeln. Die Sperre bei fremden IDs aus getStudents bleibt bis zum Nachweis einer sicheren Eingrenzung bestehen.

Vor Übernahme unabhängige Befunde mit den App-Tests abgleichen. Ein bestandener Teiltest gibt den Gesamtimport nicht für den Schulbetrieb frei. Echte WebUntis-Antworten und Geräte bleiben separat zu prüfen.

## Nachprüfung von PR #202 (49b526e)

Mit Node 24.22.3, TZ Europe/Berlin, Seed 20261216 und allen acht Gruppen ergaben sich bei 120 Prüfungen folgende Werte. Varianten zählen gruppiert, mehrere Prüfungen können denselben Fehler betreffen.

| Stand | Bestanden | Fehler | Fachlich offen |
|---|---:|---:|---:|
| main 43e9e1f | 61 | 57 | 2 |
| Erster ID-Patch 0052bc7 | 81 | 37 | 2 |
| Personendaten 60d9c18 | 87 | 31 | 2 |
| Zusätzlich Schutz bei möglichem ID-Wechsel | 89 | 29 | 2 |

B1-31, B3-05/M/J und B3-11 bestehen zusätzlich. Bei gleicher ID stoppen zwei widersprüchliche bekannte Geburtstage oder ein gleichzeitiger Wechsel beider bekannten Namen den Abruf bzw. die Übernahme vor dem Schreiben. Das gilt auch bei Zustimmung zum Schulwechsel. Ein einzelner Namenswechsel bleibt möglich. Diese Regel kann legitime gleichzeitige Änderungen blockieren und erkennt keine unterschiedlichen Personen mit gleichen Merkmalen. Die Klassenzugehörigkeit allein beweist keinen Identitätswechsel.

**Nachprüfung abgeschlossen.** Für alle drei historischen Stände stimmen die 120 Fallbewertungen jeweils mit PR #202 überein. B3-06 prüft nun den unveränderten Bestand nach einem Zuordnungsstopp. Die frühere Wertung 86/32 war ein Fehler der Testbedingung. B1-31 überprüft auch die ursprüngliche Note, die Notiz und den Geburtstag.

**B3-07 und B8-V4** bestehen seit der zusätzlichen Prüfung vor der Übernahme. Fehlt eine bisherige WebUntis-ID im Paket und erscheint eine neue mit gleichem normalisiertem Vor- und Nachnamen sowie gleichem bekannten Geburtstag, stoppt der Import vor jeder Änderung. Keine automatische Zusammenführung. Eine echte Namens- und Geburtstagsgleichheit kann den Import dadurch ebenfalls sperren. Bei fehlendem Geburtsdatum oder gleichzeitig geändertem Namen greift diese Erkennung nicht. Eine manuelle Auflösung in der App steht noch aus.

Weiter offen sind insbesondere Dateiabgleich B4, unvollständige Antworten B5 und veraltete Pakete B6. B8 enthält zusätzliche Varianten dieser Risiken.

Der Folgeauftrag für Hermes steht in [QA 2C](QA2C-DeepSeek.md).
