# Befunde · Architektur L.E.O. und Leo Live

Basis `f1986afa77ade8b2d71e7612c35852921f96b5a6` (0.77.0). Alle Zahlen aus zwei Builds desselben Commits, einer Browserprobe und dem Importgraphen der Quelle.
Kennzeichnung: **beobachtet** (gemessen oder im Browser gesehen), **abgeleitet** (aus Code oder Build gelesen, nicht separat zur Laufzeit geprüft), **offen** (nicht entscheidbar oder nicht geprüft).

## Übersicht

| Nr | P | Befund | Art |
|---|---|---|---|
| F-01 | P1 | Leo Live liefert 48 von 48 Routen aus; JavaScript 3080 KB von 3115 KB | beobachtet |
| F-02 | P1 | Eine gesperrte Adresse lädt ihr Seitenmodul nach, die Oberfläche zeigt nur einen Hinweis | beobachtet |
| F-03 | P1 | Beim Start lädt Live die Heute-Seite; 149 KB von 887 KB JS liegen in Chunks mit L.E.O.-Modulen | beobachtet |
| F-04 | P1 | Der Service Worker speichert alle 50 Seitenmodule und 69 CSS, auch die gesperrten | beobachtet |
| F-05 | P1 | Live schreibt in `einstellungen` derselben Datenbank `leo` (Version 9) wie L.E.O. | beobachtet |
| F-06 | P1 | Bei gleicher Herkunft löschen sich beide Ausgaben Cache und Gerätedaten | abgeleitet |
| F-07 | P2 | Live kann „Über meinen Server“ nutzen und holt dann den ganzen L.E.O.-Stand auf das Gerät | beobachtet |
| F-08 | P2 | Live braucht vom Server nur `status` und `mit/*`; der Rest ist freiwillig | beobachtet |
| F-09 | P2 | Toter Code verschwindet nur bei konstanten `LIVE`-Zweigen, nicht bei gesperrten Routen | beobachtet |
| F-10 | P2 | Kein Live-Browsertest in der CI; `pruefen.yml` ruft `leolive` nicht auf | beobachtet |
| F-11 | P2 | „Gemeinsame“ Bausteine sind keine Teilmenge: 214 von 284 `lib`-Dateien sind aus Live erreichbar | beobachtet |
| F-12 | P2 | Drei indirekte Ketten ziehen L.E.O.-Module in Live-Seiten | beobachtet |
| F-13 | P2 | Zwei Laufzeitzyklen und ein Zyklus im Modulregister | beobachtet |
| F-14 | P3 | Nach einem Routenschnitt bleibt der Hinweis, der Aufruf wird aber ein voller Seitenladen | beobachtet |
| F-15 | P3 | Statik und beide Manifeste liegen in beiden Builds; IServ-Variante erwartet `/live/`, der Build liefert wurzelabsolut | beobachtet, teils abgeleitet |

## P1

### F-01 · Live liefert alle 48 Routen aus · beobachtet

Beide Builds haben dieselbe Routentabelle (48 Einträge, 50 Seitenmodule). Die Seitenmodule sind fast gleich groß: Summe 1.444.920 Bytes in L.E.O., 1.414.477 Bytes in Live. Beispiele: `/kurs/[id]` 63.416 B in beiden, `/stunde/[id]` 96.685 B, `/klassenleitung` 108.407 B, `/planung/[id]` 116.753 B. JavaScript gesamt: L.E.O. 3.190.263 B (149 Dateien), Live 3.154.232 B (149 Dateien), also 36.031 B oder 1,1 % weniger. Das ganze Verzeichnis: 6.302.503 B gegen 6.266.201 B.

Quelle: `node docs/qa/architektur-live/pruefen.mjs --leo app/build --live app/build-live`.

Bedeutung: Die Trennung ist heute eine Oberflächenregel (`LIVE` und `livePfad()`), keine Auslieferungsgrenze.

### F-02 · Gesperrte Adresse lädt ihr Seitenmodul nach · beobachtet

Browserprobe am Live-Build (Playwright, Chromium 153, 1440 × 960, Service Worker blockiert, frisches Profil, lokales Passwort gesetzt):

| Schritt | Anfragen | Bytes | geladene Seitenmodule | sichtbar |
|---|---|---|---|---|
| Start `/` | 77 | 1077 KB | `0`, `1`, `2` (Heute) | „Jetzt starten …“ |
| `/klausur/1` | +2 | +32 KB | `24` (Klausur, 23.884 B) | „Nicht Teil von Leo Live“ |
| `/kurs/1` | +12 | +117 KB | `25` (Notenbuch, 63.416 B) | „Nicht Teil von Leo Live“ |
| `/schueler` | +2 | +2 KB | `41` | „Nicht Teil von Leo Live“ |
| `/auswertung` | +3 | +6 KB | `5` | „Nicht Teil von Leo Live“ |
| `/tafel` | +6 | +7 KB | `47` | Tafel, bedienbar |

Die Seite wird also geladen und ausgewertet, nur nicht gerendert (`+layout.svelte:285`). Wer eine alte Adresse öffnet oder einem Link folgt, lädt den Programmteil herunter, bevor der Hinweis erscheint.

### F-03 · Beim Start lädt Live die Heute-Seite · beobachtet, Teile abgeleitet

Der Router lädt für `/` die Knoten `0` (Layout), `1` (Fehler) und `2` (Heute). Im Live-Bild ist Knoten `2` die unveränderte L.E.O.-Heute-Seite; das Layout zeigt stattdessen `LiveStart` (`+layout.svelte:301`). Gemessen:

- Browser: 77 Anfragen, 1077 KB, davon 903 KB JavaScript, Knoten `0`, `1`, `2` geladen.
- Aus dem Build (Sourcemap-Zuordnung, Knoten `0`, `1`, `2` mit ihren Abhängigkeiten): 74 Dateien, 65 davon JavaScript, 887 KB. Darin 149 KB in Chunks, die L.E.O.-Module enthalten: `untis.ts` und `untisimport/*` 81 KB, `klassenleitung.ts` und `untisimport/geburtsdatum.ts` 34 KB, `untisimport/datencheck.ts` 13 KB, `klausurstoff.ts` 11 KB, `gespraechsbericht.ts` 4 KB, `klausurplan.ts` 3 KB, `klausur.ts` 2 KB, `abgaben.ts` 1 KB.

Die Chunks sind Rollup-Bündel; die Zuordnung stammt aus den Sourcemaps (`sources` je Chunk). 149 KB ist deshalb eine Obergrenze für „Chunks, die auch L.E.O.-Module enthalten“, keine Summe nur für L.E.O.-Code.

Kette: `routes/+page.svelte` (Heute) importiert `checkliste` aus `lib/klausurstoff.ts` (`+page.svelte:18`), `klausurstoff.ts:10` importiert `klausurErgebnis` aus `lib/klausur.ts`, `klausur.ts:7` importiert `spiegelNote` aus `lib/auswertung.ts`. `punkte()` in `klausurstoff.ts:263` ruft `klausurErgebnis` auf.

### F-04 · Service Worker speichert alles · beobachtet

`service-worker.js` legt beim `install` alle Build- und statischen Dateien an (`service-worker.ts:9-14`): 226 Einträge aus dem Build (50 Seitenmodule, 69 CSS, 7 Schriften, 100 Chunks), dazu 80 statische Adressen und `/`. Beide Ausgaben haben exakt dieselbe Anzahl; im Live-Build liegen die Knoten `24` (Klausur), `25` (Notenbuch), `45` (Live-Stunde), `23` (Klassenleitung) mit im Cache. Offline liegt also dasselbe Programm auf dem Gerät wie online ausgeliefert.

### F-05 · Gemeinsamer Speicher und gemeinsames Datenmodell · beobachtet

- Datenbankname `leo`, Version 9 (`speicher/db.ts:8`), Altbestand `leo-prototyp` (`:7`); ausgabenneutral.
- Live schreibt in `einstellungen` (`mitRunden`, `mitArten`, `mitTop`, `schnellstart`, `navigation`, `briefkasten`, `schulLinks`, `tafelUhr`), also in denselben Datensatz, den L.E.O. für Module und Darstellung nutzt (`LiveStart.svelte:18-53`, `Sammlung.svelte:44-130`).
- Dieselben Schlüsselnamen: `leo-entsperrt`, `leo-neu-geladen` (`+layout.svelte:59,92`), `leo-tafel-schwebe` (`Tafel.svelte:161`), `leo-doppelt` (`speicher.svelte.ts:126`), Cache-Präfix `leo-` (`service-worker.ts:9`).
- Jede Seite liest die ganze Datenbank: `lesen()` in `speicher.svelte.ts` geht über alle 15 Arten aus `ablage.ts:9`. Wer ein Gerät mit L.E.O.-Daten öffnet, hat in Live also den vollen Bestand im Speicher, auch wenn die Oberfläche nur Ausschnitte zeigt.

### F-06 · Eine Herkunft, zwei Ausgaben · abgeleitet

Nichts im Build verhindert, dass L.E.O. und Leo Live unter derselben Herkunft (Schema, Host, Port) liegen. Dann greifen die gemeinsamen Namen:

- IndexedDB `leo` wird von beiden geöffnet und migriert (Version 9). Ein Zugriff über die andere Ausgabe sieht dieselben verschlüsselten Sätze.
- Der Service Worker löscht beim Aktivieren alle Caches mit Präfix `leo-` außer dem eigenen (`service-worker.ts:18`). Zwei Ausgaben mit unterschiedlicher Version löschen sich also gegenseitig den Offline-Cache.
- „Abmelden und alles von diesem Gerät löschen“ entfernt alles mit Präfix `leo` (Fremder Rechner, E143). Auf einer gemeinsamen Herkunft trifft das auch die Daten der anderen Ausgabe.
- `/mehr#briefkasten` und `/mehr#daten` sind in beiden Ausgaben dieselben Anker.

Die heutige Auslieferung (eigene Images, eigene Hosts) trennt die Herkunft durch Betrieb, nicht durch Code. Für die IServ-Verteilung ist die Herkunft noch offen (siehe F-15).

## P2

### F-07 · „Über meinen Server“ ist auch in Live wählbar · beobachtet

`mehr/+page.svelte:317-320` zeigt in Live die Briefkasten-Karte und den Hinweis: „Bis der Schul-Briefkasten läuft, geht auch dein eigener L.E.O.-Server („Über meinen Server“). Dann kommt dein ganzer L.E.O.-Stand auf dieses Gerät, Leo Live zeigt davon nur Mitmachen und Methoden.“ Die Wege-Liste (`:150-154`) enthält „Über meinen Server“ auch in Live. Damit braucht Live im Betrieb entweder den Briefkasten oder den vollen Abgleich-Dienst; beides ist vorgesehen und getestet.

### F-08 · Serverbedarf Live · beobachtet

Aus dem Importgraphen der aus Live erreichbaren Module (`lib/`, `routes/` mit `livePfad`-Menge) und den Wegen in `abgleich/server.mjs`:

| Weg | Live | Beleg |
|---|---|---|
| `GET /abgleich/status` | ja | Verbindungsprüfung `speicher.svelte.ts` |
| `POST /abgleich/mit/pruefen`, `mit/klassen` | ja | `BriefkastenKarte.svelte`, `KlassenWahl.svelte` |
| `POST /abgleich/mit/start`, `mit/frage`, `mit/stand`, `mit/freigeben`, `mit/beenden` | ja | `mitlauf.svelte.ts` (Runden und Umfragen) |
| `POST /abgleich/mit/oeffnen`, `mit/platz`, `mit/antwort`, `mit/lage`, `mit/galerie-holen` | ja, von der Schülerseite | `static/m/index.html` |
| `GET/POST /abgleich/datei` | nur mit „Über meinen Server“ | `speicher/dateien.ts` (Materialablage) |
| `konto`, `anmelden`, `aenderungen`, `geraete`, `geraet/entfernen`, `rettung`, `passwort`, `abmelden` | nur mit „Über meinen Server“ | `speicher.svelte.ts`, `Anmeldung.svelte`, `SicherungKarte.svelte` |
| `feedback/*` | nur mit Konto | `feedback.ts` |
| `untis-pruefen`, `selbst/*`, `wahl/*`, `exit/*`, `vertretung/*` | nein | Module nur aus gesperrten Routen erreichbar |

Das Schul-Briefkasten-Image ist bereits der kleine Zuschnitt: `briefkasten/Dockerfile:10` setzt `LEO_NUR_BRIEFKASTEN=1`, der Dienst beantwortet dann nur `status` und `mit/*` (`server.mjs:37,1662`). Das Live-Image enthält dagegen den vollen Dienst (106.533 B, 1.747 Zeilen, 52 Wege) und startet ihn mit (`Dockerfile:38-39`).

### F-09 · Toter Code nur bei konstanten Zweigen · beobachtet

`LIVE` ist beim Bauen eine Konstante (`edition.ts:6`). Rollup entfernt dadurch Zweige wie `{#if !LIVE}` im Layout. Textmarken aus `Tour.svelte` und `Suche.svelte` („Rundgang beenden“, „Schüler, Klasse, Stoff“) kommen im L.E.O.-Build je einmal vor, im Live-Build nullmal. Umgekehrt bleiben Klausurtexte („Klausur auswerten“) in beiden Builds zweimal erhalten. Die Laufzeitprüfung `livePfad()` entfernt nichts aus dem Bundle, weil die Seitenmodule über die Routentabelle geladen werden.

### F-10 · Kein Live-Test in der CI · beobachtet

`.github/workflows/pruefen.yml:8` filtert auf `app/**`, `briefkasten/**`, `design/**`, `docs/testfaelle/**` und den Workflow selbst, führt `npm test`, `npm run check`, den Rundgang und eine Reihe Browsertests aus. Die Live-Skripte `npm run leolive`, `npm run englisch`, `npm run partnerkarten` (`package.json:13,43,46`) stehen nicht darin. Live wird in der CI nur als Image gebaut (`.github/workflows/image.yml:42-66`). `tests/leolive.mjs` läuft am Basisstand durch (5 s, „Leo-Live-Abnahme ok“).

### F-11 · Gemeinsame Bausteine sind keine Teilmenge · beobachtet

- 132 Module importieren `speicher.svelte.ts`; 201 `typen.ts`, alle als Typimport. `typen.ts` hat keine Laufzeitfunktionen.
- Ein Chunk von 209.268 B mit 31 Modulen (`speicher.svelte.ts`, `beispiel.ts`, `sicherung.ts`, `abgleich.ts`, `konflikte.ts`, `journal.ts`, `tresor.ts`, `passkey.ts`, `briefkasten.ts`, `material.ts`, `sitzplan.ts` und weitere) wird von 46 der 48 Routen geladen (nicht von `/interaktiv` und `/planung/hilfe`). Er enthält die Beispieldaten, die Sicherung und den Abgleich, also Dinge, die Live nicht braucht.
- Von 284 Dateien unter `src/lib` sind 214 aus Live-Routen und Layout erreichbar (davon 127 UI-Komponenten). Nur 70 sind ausschließlich L.E.O.
- `speicher.svelte.ts` (73.335 B) importiert `beispiel.ts`, `sicherung.ts`, `abgleich.ts`, `briefkasten.ts`, `konflikte.ts`, `journal.ts`, `speicher/db.ts`, `migration.ts`, `speicher/dateien.ts`, `tresor.ts`, `passkey.ts`.

Damit wäre ein „gemeinsames Paket“ heute fast das ganze `$lib`. Die Trennung beginnt nicht mit dem Ordner, sondern mit dem, was der Speicher nachlädt.

### F-12 · Drei indirekte Ketten über Live-Seiten · beobachtet

Kürzeste Wege im Laufzeit-Importgraphen (`wert` und `dynamisch`), belegt mit dem Graph und der Sourcemap-Zuordnung:

| Von Live-Seite | Kette | landet bei |
|---|---|---|
| `/planung` (Sammlung) | `routes/planung/+page.svelte` › `ui/WochenRaster.svelte` › `klausurstoff.ts` › `klausur.ts` › `auswertung.ts` | Klausurregeln |
| `/schnellstart` (auch `/methoden`, `/gruppen`, `/tafel`, `/geschichte`, `/sprechkarten`) | `schnellstart.ts:5` › `import.ts` › `stammdaten.ts` (1.271 Zeilen) und `xlsx.ts` | Schülerverwaltung, Import |
| `/mehr` (Briefkasten) | `ui/BriefkastenKarte.svelte` › `ui/KlassenDatei.svelte` › `klassenlisten.ts` › `stammdaten.ts` | Schülerverwaltung |

`schnellstart.ts` braucht aus `import.ts` nur `kursAnlegen` (`:5,22`), zieht damit aber den ganzen Importweg samt Tabellenleser nach. `WochenRaster.svelte` braucht aus `klausurstoff.ts` nur `stoffDerStunde`, bekommt aber die ganze Datei mit `klausurErgebnis`.

### F-13 · Zyklen · beobachtet

Laufzeitkanten im Quellgraphen (Tarjan, alle `import`-Kanten außer Typimporten):

1. `lib/speicher/dateien.ts` und `lib/speicher.svelte.ts` importieren sich gegenseitig (EF11-Auslagerung).
2. `lib/untis.ts` und `lib/untisimport/*` (Abruf, Gegencheck, Zusammenführen, Bausteine, Identität) bilden einen Ring.
3. Im Modulregister gibt es einen Bedarfszyklus, der über den Parameter `weg` abgefangen wird (`module.ts`, `istAn`). `zufall` und `interaktiv` brauchen `stunde`; deshalb steht `stunde` in `LIVE_MODULE` (`edition.ts:10`), obwohl die Seite `/stunde/[id]` in Live gesperrt ist (`LIVE_PFADE` enthält sie nicht). Wer `stunde` aus `LIVE_MODULE` entfernt, schaltet Zufall und Interaktiv mit ab.

## P3

### F-14 · Nach einem Routenschnitt: Hinweis bleibt, aber voller Seitenladen · beobachtet

In der Arbeitskopie mit 11 Routen und eigener Startseite (Spike D) geprüft:

- `/klausur/1` zeigt weiter „Nicht Teil von Leo Live“, weil das gemeinsame Layout die Prüfung `LIVE && !livePfad()` vor dem Inhalt ausführt und auch bei unbekannter Adresse gerendert wird.
- Der Aufruf ist aber kein Seitenwechsel mehr, sondern ein voller Laden: Im Fenster gesetzte Merkvariable weg, 43 Anfragen und 761 KB erneut angefordert. Heute sind es an derselben Adresse 2 Dateien und 32 KB, die Adresse steht ja in der Routentabelle.
- `tests/leolive.mjs` läuft gegen diesen Build unverändert durch („Leo-Live-Abnahme ok“), es erwartet den Hinweis auf `/klassen` und bekommt ihn.

Ein Routenschnitt kostet also keine Hinweiskarte und keine Testanpassung, wohl aber einen vollen Neuladen für alte Lesezeichen. Ob der Service Worker diesen Laden offline bedient, ist nicht gemessen.

### F-15 · Statik, Manifeste und IServ-Pfad · beobachtet, teils abgeleitet

Beide Builds enthalten die ganze Statik: `m/` (Schülerseite, 100 KB), `e/` (76 KB), `f/`, `v/` und `w/` (geheime Wahl, je 8 bzw. 12 KB), `x/` (Exit-Ticket), `schreiben/`, `stimmen/` (420 KB), `avatare/` (204 KB), `live/` (92 KB) und beide Manifeste (`manifest.webmanifest`, `live/manifest.webmanifest`). Zusammen 1.076.950 B. Live verweist über `PUBLIC_LEO_ORDNER` auf `/live/manifest.webmanifest` (`svelte.config.js:9-11`, `app.html:7-9`), liefert aber auch das L.E.O.-Manifest mit `scope /` mit.

`docs/qa/live-iserv/ISERV_VARIANTEN.md` nennt als Manifest-Adresse `https://<schuladresse>/live/manifest.webmanifest`. Der Build schreibt aber wurzelabsolute Pfade (`/_app/immutable/...`), und `nginx.conf.template` hat `root /` ohne Unterpfad. Ein Betrieb unter `/live/` auf derselben Herkunft wie L.E.O. bräuchte `paths.base` oder einen eigenen Host. Mit eigener Herkunft gilt F-06 nicht.

## Welche Serverteile Live braucht

| Teil | Live | Begründung |
|---|---|---|
| `GET /abgleich/status` | ja | Verbindungsprüfung vor jeder Runde |
| `mit/pruefen`, `mit/klassen` | ja | Schulcode prüfen, Klassenwahl über den Briefkasten |
| `mit/start`, `mit/frage`, `mit/stand`, `mit/freigeben`, `mit/beenden` | ja | Runde, Umfrage, Quiz, Wortwolke, Galerie |
| Schülerseite `m/` und `e/` | ja, vom Briefkasten ausgeliefert | Handys treten über Link oder Code bei |
| `/abgleich/datei` | optional | Materialablage, nur mit eigenem Server |
| Kontowege (`konto`, `anmelden`, `aenderungen`, `geraete`, `rettung`, `passwort`, `abmelden`, `geraet/entfernen`) | optional | „Über meinen Server“, dann liegt der ganze L.E.O.-Stand auf dem Gerät |
| `feedback/*` | optional | nur mit Konto |
| `untis-pruefen`, `selbst/*`, `wahl/*`, `exit/*`, `vertretung/*` | nein | aus Live nicht erreichbar |

## Risiken für Bestand, Sicherung, Offline und persönliches L.E.O.

| Risiko | Auslöser | Wirkung | Beleg |
|---|---|---|---|
| Lokale Daten der Lehrkraft | Umzug von Live auf eine eigene Datenbank oder neue Schlüsselnamen | Vorhandene Runden, Sammlung und Einstellungen sind weg oder nicht mehr sichtbar | F-05 |
| Gemeinsame Herkunft | L.E.O. und Live unter derselben Adresse | Cache und Gerätedaten der anderen Ausgabe werden mitgelöscht (F-06) | `service-worker.ts:18`, `fremd.svelte.ts` |
| Sicherungen | Neue Datenart oder geänderte Form von `einstellungen` | Alte Sicherungen lassen sich weiter öffnen, neue nicht in alten Ständen; `SicherungKarte` exportiert den ganzen Bestand | `sicherung.ts`, `speicher.svelte.ts` |
| Offline-Update | Zwei Ausgaben teilen den Cache-Namen | Die zuletzt aktivierte löscht den Cache der anderen; die andere lädt beim nächsten Start alles neu | F-06 |
| Persönliches L.E.O. | Live auf demselben Profil wie L.E.O. (Lehrergerät, gleiches Passwort) | Live liest und migriert die L.E.O.-Datenbank; Löschen trifft beide | F-05, F-06 |
| Alte Links | Routenschnitt | Der Hinweis bleibt, der Aufruf wird aber ein voller Seitenladen (43 Anfragen, 761 KB statt 2, 32 KB) | F-14 |

## Offene Fragen

1. Sollen L.E.O. und Live dauerhaft unter derselben Herkunft laufen (etwa auf dem Schulserver unter `/` und `/live/`)? Davon hängen F-06 und F-15 ab. **offen**
2. Soll Live den Weg „Über meinen Server“ behalten, oder genügt der Schul-Briefkasten? **offen** (E263 regelt es nicht; die Oberfläche bietet beides an)
3. Braucht Live einen eigenen Veröffentlichungsrhythmus oder eine eigene Versionsnummer? Das entscheidet zwischen Weg A und B. **offen**
4. Soll der Live-Routenordner von Hand gepflegt oder beim Bauen aus `routes/` und einer Liste erzeugt werden? Vorschlag in [SCHRITTE.md](SCHRITTE.md), nicht entschieden. **offen**
5. Wie geht IServ mit einer zweiten Adresse um, wenn L.E.O. schon im Schulnetz läuft (Zertifikat, DNS, gleiche Briefkastenadresse)? **offen**, nur am Schulserver zu klären.
