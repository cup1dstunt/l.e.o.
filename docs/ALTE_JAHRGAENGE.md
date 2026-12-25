# Alte Jahrgänge erst beim Öffnen laden (Y2): Plan

Stand 25.12.2026. **Nicht gebaut.** Der Umbau berührt Speicherung, Verschlüsselung, Abgleich, Sicherung und Löschen.
Ein Fehler dort kostet Noten, deshalb kommt er in einen eigenen Entwurfs-PR nach diesem Plan.

## Ausgangslage

Laut Backlog (erfundene Daten): Start 4,6 s mit einem Jahr, mit fünf Jahren in laufenden Klassen Abbruch nach 60 s.
Gemessen am 25.12.2026 (`LEO_JAHRE=5 npm run tempo`, Chromium, Prozessor vierfach gebremst, erfundene Daten mit
84.600 Smileys, 10.600 Fehlzeiten, 6.000 Verspätungen):

| Abschnitt beim Neuladen | 1 Jahr | 5 Jahre |
|---|---|---|
| Lesen und Entschlüsseln | 4,5 s | 10,5 s |
| Vergleich aller Datensätze vor der ersten Anzeige (seit dem 25.12. danach) | 0,9 s | 3,8 s |
| Erste Anzeige (Rechnen für „Heute“) | 2,4 s | 9,8 s |
| Sichtbar nach dem Neuladen, vorher → nachher | 7,3 → 6,3 s | 40 → 35 s |

Der Abbruch nach 60 s trat nicht auf. Entschlüsseln und Anzeigen wachsen beide mit den alten Einträgen, spätes
Laden (Schritte 2 bis 4) hilft also an beiden Stellen. Nachgemessen ist nur auf dem Testrechner, nicht auf einem iPad.

## Schritte

1. **Messen.** Erledigt, siehe oben. Vor dem Umbau prüfen, wie viel „Heute“ spart, wenn es alte Zeiträume überspringt.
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
