# QA 2C: Kurzbericht

**Zusammenfassung (Etappe 1, C01–C04).** Auf der Produktbasis `c101231` (= aktueller App-Baum von `main` `7331d2a`, Baum `b9e863ab…`) reproduziert der Prüfsatz aus #202 die erwarteten **89 bestanden, 29 Fehler, 2 fachlich offen** (120 Fälle). Die 29 Fehler zerfallen in vier Ursachengruppen: Datei/Geburtsdatum (4), unvollständige Klassenbuch-/Planantworten (19), Reihenfolge/veraltete Pakete (5) und fremde Defektzeile (1, Verfügbarkeit). C02 bis C04 zeigen zusätzlich: IDs wechseln ohne Geburtstag oder mit geändertem Namen werden als Doppelperson angelegt; eine fremde lokale Person mit derselben Nummer wird bei fehlendem Geburtstag still umbenannt; eine echte zweite Person mit gleichen Merkmalen wird dauerhaft gesperrt; Geburtstagswidersprüche zwischen Datei und WebUntis überschreiben bestätigte Daten in beide Richtungen; Unicode-Normalformen und Umlaute ohne Diakritikum erzeugen Doppelpersonen. **Urteil Patch/Import:** Der Import ist weiterhin nicht einsatzreif; keine Produktänderung, kein Merge.

## Stand der Etappen

| Etappe | Gruppen | Status |
|---|---|---|
| 1 | C01–C04 | umgesetzt und gelaufen |
| 2 | C05–C08 | in Arbeit |
| 3 | C09–C12 | in Arbeit |

Lauf Etappe 1: `bestanden=38 Fehler=18 fachlich offen=2 blockiert=0`, Seed `20261216`, Node `v24.21.0`, `TZ=Europe/Berlin`.

## Befunde Etappe 1 (Auszug)

| Priorität | Kategorie | Befund | Betroffen | Fundstelle | Reproduktion |
|---|---|---|---|---|---|
| hoch | Datenverlust / falsche Zuordnung | Bestätigter Geburtstag wird durch widersprüchliches Dateidatum überschrieben (WebUntis zuerst: 25/25 Varianten; Datei zuerst: WebUntis überschreibt ebenfalls) | C03-09, C03-10, C03-12, B8-V8 | `stammdaten.ts` `findeSchueler` (untisId-Kurzschluss ohne `geburtPasst`), `stammdatenAnwenden/setzen`, `untisimport/bausteine.ts` `stammdatenEinlesen` | `--gruppe C03 --fall C03-12` |
| hoch | falsche Zuordnung | Gleiche Person mit neuer ID und fehlendem/abweichendem Geburtstag wird doppelt angelegt; Note/Notiz bleiben zwar beim alten Datensatz, aber zwei Personen repräsentieren dieselbe Identität | C02-02, C02-03, C02-05, C02-06, C02-12, C02-13, C02-18, C02-19, C02-21, C02-22 | `schuelerids.ts` `wechselMerkmale` verlangt Geburtstag; `zusammenfuehren.ts` | `--gruppe C02 --fall C02-02` |
| hoch | falsche Zuordnung | Nummernkonflikt mit anderer lokaler Person: fehlt im neuen Paket der Geburtstag und stimmt der Nachname, wird die andere Person still umbenannt | C02-10 | `zusammenfuehren.ts` + `schuelerids.ts` `pruefeZuordnung` (prüft nur beide Geburtstage, nicht fehlenden) | `--gruppe C02 --fall C02-10` |
| hoch | unnötige Sperre | Echte zweite Person mit gleichen Merkmalen (Name + Geburtstag) wird dauerhaft ohne Auflösungsweg gesperrt | C02-29 | `schuelerids.ts` `wechselMerkmale`, `zusammenfuehren.ts` | `--gruppe C02 --fall C02-29` |
| mittel | Doppelanlage | Unicode-NFC/NFD und Umlaut ohne Diakritikum werden nicht als dieselbe Schreibweise erkannt (2 von 10 Paaren) | C04-01 | `stammdaten.ts` `nameNorm` (Umlautersetzung vor NFD), `uebernehmen` Dateizuordnung | `--gruppe C04 --fall C04-01` |
| mittel | Doppelanlage | Umlaut-/Bindestrich-Schreibweise zwischen Datei und WebUntis erzeugt Doppelperson | C03-11, B4-08 | `zusammenfuehren.ts` Dateizuordnung nur klein/getrimmt | `--gruppe C03 --fall C03-11` |
| offen | Fachfrage/Testfehler | GH-Diagnose „1/17“: Test setzt einheitlich 01.02.2007, 16 bekannte Geburtsdaten weichen ab; konservative Ablehnung, nicht der untisId-Kurzschluss | C03-13 | `app/tests/fantasie.test.ts`, `stammdaten.ts` `geburtPasst` | `--gruppe C03 --fall C03-13` |

## Offene Fachfragen

- Datei nennt nur eine andere Klasse bei gleichem Namen + Geburtstag: gleiche Person (Klassenwechsel) oder gleichnamige andere Person? Ohne ID/LUSD nicht entscheidbar (C04-04).
- Gleichzeitige Änderung von Vor- und Nachname bei gleicher ID: rechtlich möglich, aber nicht sicher von Identitätswechsel unterscheidbar (C04-06).
- Echte Löschung einer Klassenbuchzeile ist ohne Vollständigkeitsmerkmal nicht von einer Kürzung unterscheidbar (C05 folgt, B5-99).

## Verbleibende Grenzen

C05–C12 folgen in den nächsten Etappen. Der Prüfsatz vergleicht synthetische Welten und Sitzungssimulationen, keine echten WebUntis-Antworten oder Geräte. Kein Merge, keine Produktänderung.
