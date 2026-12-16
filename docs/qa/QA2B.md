# QA 2B · WebUntis

Basis [#198](https://github.com/cup1dstunt/l.e.o./pull/198), [Claude-Review](QA2A-Claude-Review.md) und [DeepSeek-Tests #200](https://github.com/cup1dstunt/l.e.o./pull/200). Die zehn fehlgeschlagenen Zusicherungen aus QA 2A sind keine zehn unabhängigen Fehler.

1. **Codex** bearbeitet zuerst A3/ID-06 im Abruf. Fehlerhafte IDs im eigenen Klassenbericht vor der Paketbildung stoppen. Den bisherigen Ersatzweg bei nicht verfügbarem Bericht erhalten. Die gezielten Regressionstests gehören in app/tests.
2. **[DeepSeek in Hermes](QA2B-DeepSeek.md)** erstellt parallel die unabhängigen Tests für alle acht Pakete, einschließlich Gegenproben und Langzeitverlauf.
3. **Claude** prüft auf einem eigenen Branch nur unter docs/qa/qa2b-claude/ den Patch gegen main. Verfolge Klassenfilter, Leitung ohne Unterricht, Transportfehler, ID-Normalisierung, Datenschutz und automatischen Wiederanlauf. Suche insbesondere nach unnötigen Sperren bei eingeschränkten Rechten. Liefere je Befund minimale synthetische Probe, Fundstelle und Schweregrad. Keine Produktänderung, kein Merge.
4. **Danach** zuerst Identitätswechsel und Dateizuordnung (B3/B4), dann unvollständige und veraltete Pakete (B5/B6) sowie Wiederholungsbremse und Reparaturweg (B7) in getrennten Änderungen behandeln. Die Sperre bei fremden IDs aus getStudents bleibt bis zum Nachweis einer sicheren Eingrenzung bestehen.

Vor Übernahme unabhängige Befunde mit den App-Tests abgleichen. Ein bestandener Teiltest gibt den Gesamtimport nicht für den Schulbetrieb frei. Echte WebUntis-Antworten und Geräte bleiben separat zu prüfen.
