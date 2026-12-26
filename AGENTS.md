# L.E.O. · Einstieg für Codex

**Verbindlich für alle Beteiligten, auch Hermes/DeepSeek (E317)** — Vor jeder UI-Änderung in L.E.O. oder Leo Live Konstantin Vorher-Screenshot und Nachher-Screenshot eines separaten Entwurfs vorlegen. Erst nach seiner ausdrücklichen Freigabe am Produkt umsetzen. [Ablauf und Vorschläge](docs/ROADMAP_UNTERRICHT.md) in jeden UI-Auftrag übernehmen.

L.E.O. unterstützt Lehrkräfte bei Noten, Unterricht und Organisation. Der Prototyp arbeitet lokal mit verschlüsselten Daten und optionalem Geräteabgleich. Schulweiter Betrieb und IServ-SSO sind Ziele. Der Testbetrieb verwendet erfundene Daten.

## Vor der Arbeit

1. Prüfe Arbeitsbaum, Basis-Commit und offene PRs für den betroffenen Bereich. DeepSeek über Hermes, Claude und Codex arbeiten parallel. Nutze eine eigene Arbeitskopie oder einen eigenen Branch ab aktuellem main, außer der Auftrag betrifft einen bestehenden PR. Fremde Änderungen erhalten.
2. Lies den [Konsolidierungsstand](docs/qa/QA5-Stand.md) und die betreffenden Einträge in [Planung](docs/PLANUNG.md), [Entscheidungen](docs/ENTSCHEIDUNGEN.md), [Backlog](docs/BACKLOG.md) und [Schulfragen](docs/FRAGEN_SCHULE.md). Die [README](README.md) verlinkt die Fachmodule.
3. Unterscheide beschlossene Regeln (E-Nummern), Vorschläge (V-Nummern), implementierte Entwürfe und tatsächliche Abnahme. Bei Widersprüchen dokumentiere die spätere einschlägige Entscheidung und prüfe das Verhalten im aktuellen Code. Ein offener PR gehört noch nicht zum Stand auf main.

## Zusammenarbeit und Bedienung

- Deutsch, Anrede du. Im Unterricht zählen kurze Wege, Antippen statt Tippen, erkennbare nächste Schritte und ein verlässlicher Rückweg. Unterbrechungen sparsam einsetzen. Bei mehrdeutiger Personenzuordnung vor einer Änderung ausdrücklich entscheiden lassen.
- [Design](docs/DESIGN.md) und [Farben](design/tokens.css) beachten. iDoceo dient als Referenz für Aufbau und Rechenlogik. Seine Optik wurde ausdrücklich abgelehnt (E34). EWH ist eigenständig. Die Ausnahme für Klausurregeln und Vordrucke regelt E134.
- Nur synthetische Testdaten und lokale Testkonten verwenden. Keine echten Schülerdaten, Zugangsdaten, Sicherungen oder ungeschwärzten Bildschirmfotos in Git, Issues oder KI-Aufträgen. Notenzugriff gemäß E29/E31 beachten.
- Bei parallelen Aufträgen Umfang, Branch und Testnachweise trennen. Wenn Hermes als fertig gemeldet wird, den aktuellen PR-Kopf prüfen, frühere Gegenproben wiederholen und eine Merge-Empfehlung mit verbleibenden Risiken geben. Nur auf Auftrag mergen oder veröffentlichen.

## Prüfen und übergeben

In `app/` mit Node 22 wie in der CI oder einer kompatiblen neueren Version arbeiten. Abhängigkeiten mit `npm ci` installieren. Vor PRs `npm test` und `npm run check` ausführen. Neue reguläre Testdateien im passenden Skript von [package.json](app/package.json) registrieren. Die [CI](.github/workflows/pruefen.yml) hat Pfadfilter.

| Änderung | Zusätzliche Prüfung |
|---|---|
| Bedienung und Navigation | `npm run build`, danach `npm run rundgang` und den betroffenen Ablauf in einem Browser prüfen. |
| Speicherung und Abgleich | [Fundament](docs/FUNDAMENT.md) lesen, `npm run zweigeraete` ausführen. Im Dienst Konten über `ladenZumAendern()` und `sichern()` ändern (E191). |
| Import oder Personenzuordnung | Kleine Regression und gültige Gegenprobe, bei Abbruch Zustandsgleichheit, bei Erfolg lokale IDs und Zuordnungen nach Wiederholung prüfen. [QA 2G](docs/qa/qa2g-tests/README.md) enthält die Vergleichsbefehle. |
| Noten und Fehlzeiten | Handgerechnete Sollwerte, Rundungsgrenzen und leere Werte gegen null prüfen. E154 und E213 je Bildungsgang beachten. |

Berichte getesteten Commit, tatsächliche Läufe, Ausfälle und ungetestete Bereiche. Simulation und echter Geräteversuch getrennt benennen. Neue fachliche Entscheidungen mit Datum und E-Nummer dokumentieren. Im Backlog den Status am vorhandenen Punkt pflegen und auf die Entscheidung verweisen.
