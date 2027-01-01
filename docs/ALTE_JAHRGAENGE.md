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

## Wiederstart am 01.01.2027

Zwischenschritt ohne Änderung des Speicherformats. Beim Neuladen mit gemerktem Schlüssel vergleicht L.E.O. den
migrierten Bestand noch vor der Übergabe an Svelte mit den geladenen Datensätzen. Stimmen Kennungen, Reihenfolge und
Inhalte überein und ist kein Journal offen, entfallen zwei weitere Durchläufe über die reaktiven Daten für Journal
und Speichern. Bei Änderungen, neuen Daten oder offenen Einträgen bleibt die Nachsicherung aktiv. Das regelmäßige
Sicherheitsnetz, der Tagesstand und der Geräteabgleich bleiben erhalten. Alle Jahrgänge werden weiterhin geladen.

Je drei Wiederstarts ab main `a441dac` und mit der Änderung, erst alle Messungen der alten, dann der neuen Version.
Chromium 156 unter Linux, 1024 × 768, ohne zusätzliche Drosselung. 230 erfundene Personen in 14 Klassen.
In `app/` für beide Builds dasselbe aktualisierte `tests/tempo.mjs` verwenden. Nach `npm run build` jeweils
`LEO_START=1 LEO_DROSSEL=1 LEO_JAHRE=1 npm run tempo` und nochmals mit `LEO_JAHRE=5` ausführen.
Optional `LEO_CHROMIUM` auf das lokale Chromium setzen.

| Umfang | Fassung | Bis Schnellnotiz auf Heute sichtbar + zwei Bildwechsel (ms) | Median (ms) | Median inkl. Ruheprüfung (ms) |
|---|---|---|---:|---:|
| 1 Jahr | vorher | 5932, 3821, 3833 | 3833 | 5307 |
| 1 Jahr | nachher | 2573, 2949, 2231 | 2573 | 2986 |
| 5 Jahre | vorher | 16385, 15787, 12672 | 15787 | 18747 |
| 5 Jahre | nachher | 12937, 14478, 12091 | 12937 | 13342 |

Die Ruheprüfung wartet mindestens 400 ms ohne neue lange Browseraufgabe. Das Ergebnis enthält diese Wartezeit.
Die kleinen Stichproben schwanken, bei fünf Jahren überlappen sich die gemessenen Zeiten. Die Zahlen gelten für
diese Umgebung und den Wiederstart im selben Tab. Ein erster Versuch mit vierfacher Drosselung und aktivem
CPU-Profiler überschritt vor der Änderung bei fünf Jahren das 60-Sekunden-Limit. Dieser Versuch ist nicht Teil
der Vergleichsreihe. Eingabezeiten (MS3), iPad und Schulrechner sind separat zu prüfen.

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
