# Zwei Wege · Vergleich an denselben Kriterien

Basis `f1986af`. Weg A begrenzt Routen und Abhängigkeiten beim Bauen im heutigen Projekt. Weg B führt zwei App-Einstiege mit gemeinsam genutzten Modulen im selben Repository. Keine Variante legt eine Ordnerstruktur vorab fest; die Messung für Weg A lief in einer eigenen Arbeitskopie außerhalb des Repos.

## Messung für Weg A (Arbeitskopie, nicht eingecheckt)

In einer Kopie des Basisstands wurden elf Live-Seiten in einen zweiten Routenordner gelegt, `svelte.config.js` wählte ihn über `kit.files.routes` nach `LEO_EDITION`, dazu kam eine eigene Live-Startseite (`+page.svelte` mit `LiveStart`). Gebaut mit `LEO_EDITION=live`, 15 s, kein Fehler.

| Stand | Routen | Knoten | JS-Dateien | JavaScript | Verzeichnis | Module im Bundle |
|---|---|---|---|---|---|---|
| L.E.O. (Basis) | 48 | 50 | 149 | 3.190.263 B | 6.302.503 B | 325 |
| Leo Live heute | 48 | 50 | 149 | 3.154.232 B | 6.266.201 B | 325 |
| A, nur Routen begrenzt (Kopien) | 11 | 13 | 56 | 1.903.549 B | 4.755.141 B | 212 |
| A, Routen und eigene Startseite (Kopien) | 11 | 13 | 56 | 1.737.187 B | 4.575.263 B | 187 |
| A, Routen und Startseite über Verweisdateien | 11 | 13 | 56 | 1.737.805 B | 4.575.839 B | 187 |

Module im Bundle aus den Sourcemaps (`sources` der `.map`-Dateien), normalisiert um den Routenordner. Mit eigener Startseite fehlen `lib/klausur.ts`, `lib/auswertung.ts`, `lib/untis.ts`, `lib/wahl.ts`, `lib/notentabelle.ts`, `lib/notenbuchFilter.ts`; enthalten bleiben `lib/stammdaten.ts`, `lib/import.ts`, `lib/beispiel.ts` und `lib/klausurstoff.ts` (nur `stoffDerStunde`). Ohne eigene Startseite bleibt die Heute-Seite im Baum und zieht über `klausurstoff.ts` weiter `klausur.ts` und `auswertung.ts` nach: die Routenwahl allein genügt also nicht.

Kosten in der Kopie: 14 Dateien, 126.275 B Quelltext doppelt (Layout 26.462 B, Mehr-Seite 30.610 B, Schreibtrainer 15.546 B, Geschichte 15.163 B, Planung 14.299 B, Sprechkarten 11.596 B, Schnellstart 5.018 B, Methoden 2.204 B, Tafel, Gruppen, Interaktiv, Fehlerseite, `+layout.ts`). Das ist der ungünstige Fall. Mit Verweisdateien statt Kopien sind es 1.233 B: je Seite drei Zeilen, die die bestehende Seite einbinden, dazu ein Layout, das das bestehende Layout mit `children` umschließt. Gemessen: gleiche Routenzahl, praktisch gleiche Größe (1.737.805 B statt 1.737.187 B), Browserprobe bestanden, `tests/leolive.mjs` läuft durch. Die Seiten bleiben dann an einer Stelle gepflegt.

## Kriterien

| Kriterium | Weg A: Bau-Auswahl im heutigen Projekt | Weg B: zwei App-Einstiege, gemeinsame Module |
|---|---|---|
| Lieferumfang | 11 Routen, 1.737 KB JS (gemessen). Gemeinsamer Code bleibt im selben `$lib`; alles, was Live-Routen importieren, wird weiter mitgeliefert. | Zielbild gleich; der Unterschied ist nur die Grenze. Heute sind 214 von 284 Dateien unter `$lib` aus Live erreichbar, ein gemeinsames Paket wäre also fast das ganze `$lib`. |
| Wartung | Ein `package.json`, ein Lockfile, ein Bau, eine Version, ein Image-Workflow. Preis: ein zweiter Routenordner, der nicht auseinanderläuft. Mit Verweisdateien (3 Zeilen je Seite, gemessen) bleibt jede Seite an einer Stelle; der Wächter ist `pruefen.mjs --streng`, das jede Live-Route gegen `LIVE_PFADE` prüft. | Zwei Pakete, zwei Lockfiles, zwei Bauten, zwei Versionen; gemeinsame Module als Abhängigkeit. Klare Grenze, aber jede Änderung an gemeinsamen Modulen berührt beide Pakete und die Versionierung. |
| Testbarkeit | 120 Testdateien und `npm run check` bleiben unverändert; sie importieren `../src/lib/...`. Neuer Test ist `pruefen.mjs --streng`. `tests/leolive.mjs` läuft gegen den 11-Routen-Build unverändert durch (gemessen). | 125 von 166 Testdateien importieren `../src/lib` (360 Importe). Zieht `lib` in ein Paket um, ändern sich alle Pfade oder brauchen einen Alias; dazu kommt ein zweiter Testlauf je Ausgabe. |
| CI-Pfadfilter | `pruefen.yml:8` bleibt gültig (`app/**`). Ein zusätzlicher Schritt `pruefen.mjs --streng` nach dem Build genügt. | Filter müssen das gemeinsame Paket einschließen, sonst läuft bei Änderungen nur dort kein Test. Heute filtert die CI auf `app/**`, `briefkasten/**`, `design/**`, `docs/testfaelle/**`. |
| Windows-Verteilung über IServ | Kein Unterschied: das Paket verweist auf eine URL, ausgeliefert wird ein statischer Bau. Die Pfadfrage (F-15) bleibt. | Kein Unterschied bei der Verteilung; zwei Einstiege ändern die URL nicht. Ein eigenes Image für Live gibt es schon (`.github/workflows/image.yml:42`). |
| Migrationsrisiken | Keine Datenmigration. Datenbank `leo` (Version 9), Schlüssel und Form von `einstellungen` bleiben. Alte Lesezeichen zeigen weiter den Hinweis, laden die App aber voll neu (F-14). | Der Schnitt am Speicher ist die eigentliche Arbeit: 132 Module hängen an `speicher.svelte.ts`, das Modul lädt Beispiel-, Sicherungs- und Abgleichsdaten nach (F-11). Jede Änderung an Datenform oder Schlüsseln trifft bestehende lokale Daten und Sicherungen. |
| Rücknahme | Ein Commit, ein Bau. Routenordner und Startseite lassen sich getrennt zurücknehmen; kein Datenformat betroffen. | Rücknahme heißt, Paketgrenze und Pfade zurückzubauen; dafür müssen die gemeinsamen Module wieder zurückwandern. Größerer Rückweg. |

## Bewertung

**Weg A ist der nähere Schritt und lässt sich heute belegen.** Er braucht keinen zweiten Einstieg und keine Paketgrenze, sondern eine Routenliste, die beim Bauen gilt, und eine eigene Startseite. Gemessen sinkt JavaScript um 45 % (3.154 KB auf 1.737 KB), und die Klausurauswertung verschwindet vollständig aus dem Bundle, sobald die Heute-Seite nicht mehr dazugehört.

**Weg B ist die klarere Grenze, aber erst nach demselben Schnitt.** Ein gemeinsames Paket mit 214 von 284 Dateien wäre kein Gewinn; es wäre dieselbe Abhängigkeitsarbeit plus zwei Bau- und Veröffentlichungswege. Sinnvoll wird B, wenn Live eine eigene Version, einen eigenen Veröffentlichungsrhythmus oder einen eigenen Betreiber bekommt. Die Arbeit an den Routen ist für beide Wege gleich und muss zuerst gemacht werden.

**Rückweg und Risiko sprechen für A.** Der Schnitt bleibt bei den Dateien, die ohnehin schon getrennt gedacht sind (Routen), und fasst weder Datenbank noch Sicherung an. Weg B beginnt genau dort, wo das Risiko für bestehende lokale Daten liegt.

## Was Weg A ausdrücklich nicht löst

- Der Speicher bleibt gemeinsam: Live liest weiter alle 15 Datenarten und kann bei „Über meinen Server“ den ganzen L.E.O.-Stand auf dem Gerät haben (F-05, F-07).
- Der Service-Worker-Cache bleibt ein Namensraum (F-06), solange beide Ausgaben unter derselben Herkunft laufen.
- `schnellstart.ts` zieht weiter `import.ts` und `stammdaten.ts` nach (F-12); das ist ein Modulschnitt, kein Routenschnitt.

## Empfehlung

1. Weg A beschließen, mit dem ersten Schnitt aus [SCHRITTE.md](SCHRITTE.md) beginnen.
2. Nach dem zweiten Schnitt prüfen, ob Live noch einen eigenen Veröffentlichungsweg braucht. Falls ja, ist Weg B der nächste Schritt und die Routenliste ist bereits die Grenze, an der ein eigener Einstieg ansetzt.
3. Die Herkunftsfrage (F-06, F-15) vor der IServ-Verteilung klären, unabhängig von A oder B.
