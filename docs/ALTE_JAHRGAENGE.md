# Alte Jahrgänge erst beim Öffnen laden (Y2): Plan

Stand 25.12.2026. **Nicht gebaut.** Der Umbau berührt Speicherung, Verschlüsselung, Abgleich, Sicherung und Löschen.
Ein Fehler dort kostet Noten, deshalb kommt er in einen eigenen Entwurfs-PR nach diesem Plan.

## Ausgangslage

Laut Backlog (erfundene Daten): Start 4,6 s mit einem Jahr, mit fünf Jahren in laufenden Klassen Abbruch nach 60 s.
Woran die Zeit hängt (Entschlüsseln, Zusammensetzen oder Rechnen und Anzeigen), ist noch nicht gemessen.

## Schritte

1. **Messen.** `tests/jahresdaten.ts` auf fünf Jahre erweitern und Start, Entsperren und erste Seite getrennt messen.
   Liegt die Zeit beim Rechnen oder Anzeigen, reicht es, dort alte Zeiträume zu überspringen. Dann entfallen 2 bis 4.
2. **Schnitt festlegen.** Kandidaten sind Smileys, Fehlzeiten, Verspätungen und Notizen vor dem laufenden Schuljahr
   sowie `kurse[].halbjahre`. Personen, Klassen und Einstellungen werden immer geladen.
3. **Speichern unterscheidet „nicht geladen“ von „gelöscht“.** Heute gilt ein fehlender Datensatz beim Speichern und
   Abgleichen als gelöscht. Das ist das Hauptrisiko. Dafür braucht es zuerst Tests, die genau das prüfen.
4. **Vollständig laden,** bevor etwas alles braucht: Sicherung, Export, Löschkonzept, Passwortwechsel, Abgleich,
   Schülerkarte über Jahre, Archiv.

## Abnahme

- Zwei-Geräte-Test mit alten Jahrgängen: nach Speichern, Abgleich und Neuladen ist kein Datensatz verschwunden.
- Sicherung vorher und nachher inhaltsgleich.
- Ein Gerät mit altem App-Stand darf mit dem neuen nichts löschen.

Bis dahin hilft das Löschkonzept (E211): fällige alte Jahrgänge entfernen.
