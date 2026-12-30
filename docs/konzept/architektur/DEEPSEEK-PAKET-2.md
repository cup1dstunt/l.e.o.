# Folgeauftrag für Hermes · Abhängigkeiten der Schülerverwaltung

**Der erste PR ist mit #280 erledigt.** Die [weiteren Pakete](README.md#weitere-pakete) sind separat zu planen. Prüfe zuerst, dass der aktuelle Live-Build elf Routen enthält. Lies AGENTS.md, E317, E319, E320 und den [Bericht zu 0.77](../../qa/architektur-live/SCHRITTE.md). Nutze einen eigenen Branch ab aktuellem main und dokumentiere die Basis-SHA.

## Umfang des ersten PR

1. Miss mit einem lokalen Live-Build mit Sourcemaps, welche Teile von `import.ts`, `stammdaten.ts`, `xlsx.ts` und `sitzplan.ts` wirklich enthalten sind. Liefere Importketten und erkläre, welche Funktionen Live benötigt. Keine Sourcemaps veröffentlichen.
2. Trenne nur die Funktionen heraus, die Schnellstart und Klassenlisten gemeinsam mit der Hauptanwendung benötigen. Prüfe insbesondere `kursAnlegen`, `spaltenErkennen`, `zeileLesen` und `FELDER`. Vorhandene Aufrufer und externe Exporte erhalten. Keine doppelte Implementierung.
3. Belege vorher und nachher, welcher Laufzeitcode tatsächlich entfällt. Ein zusätzliches, dynamisch geladenes Modul zählt weiter zum Lieferumfang. Verbleibende Importketten dokumentieren. Unbeteiligte Bereiche unverändert lassen.

## Abnahme

- Synthetische Tests für leere und vollständige Klassenlisten, Trennzeichen, Umlaute und doppelte Namen. Gleiche Eingaben ergeben vor und nach dem Umbau dieselben Zuordnungen.
- In L.E.O. müssen Tabellenimport, Kursanlage und Sitzplan weiterhin funktionieren. Live muss ohne Klasse, mit eingefügten Namen und der Klassenwahl am Schul-Briefkasten starten.
- [Prüffolge von Paket 1](README.md) durchlaufen. Tests mit Zeitgrenzen auf kleinen Maschinen nacheinander ausführen.
- Keine sichtbaren Änderungen, kein Umbau von Datenbank, Abgleich, Schul-Briefkasten, CI oder Windows-Integration. WebUntis, Beispielbestand und Journal nur als weitere Kandidaten dokumentieren.
- Ein PR mit Dateiliste, Belegen, Rückweg und verbleibenden Risiken. Kein Merge. Codex prüft die tatsächliche PR-Spitze unabhängig.
