# QA 3 · Bericht zur technischen Gesamtprüfung

**Prüfstand:** `origin/main` Commit `216ea5156fa6e5499b44921f8587a11a78e97d33`, App-Baum `8c8183925b29ad61a3f4f3c3380135f574215381` (nach PR #209).
**Teststand:** Branch `qa3/deepseek` ab diesem Commit; Test-SHA ist der Commit dieses Ordners im Entwurfs-PR.
**Umgebung:** Linux, Node `v24.22.3`, `TZ=Europe/Berlin`, Chromium `1254` (`/opt/hermes/tools/chromium-1254/chrome-linux64/chrome`). Keine Produktänderung, keine Änderung an bestehenden Tests, kein Merge, kein Deployment.

## Entscheidung in einem Satz

Die Konsolidierung ist technisch nicht freigabefähig: Der Sichtschutz ist weiterhin nur teilweise wirksam, die Zwei-Geräte-Synchronisation verliert bei getrennten Feldern und Löschungen still Daten, ein sofortiges Neuladen verliert unbestätigte Eingaben, und mehrere Fehlzeiten- und Notenansichten zeigen scheinpräzise, untereinander widersprüchliche Werte.

## Vorhandene Läufe in `app/`

Alle vier Pflichtläufe liefen einzeln unter Node `v24.22.3` und `TZ=Europe/Berlin`:

| Befehl | Exit | Dauer | Ergebnis |
|---|---:|---:|---|
| `npm test` | 0 | 14 s | 94 Suiten aus `package.json`, alle bestanden; u. a. `sicherung: 22 ok`, `abgleich: 73 ok`, `klassenleitung` und `qa2e`/`qa2g`-Suiten ohne Fehler. Im Stabilitätstest erscheint beim Server-Umbenennen ein abgefangener `EISDIR`-Logeintrag, der Lauf endet mit Exit 0. |
| `npm run check` | 0 | 13 s | `svelte-check found 0 errors and 0 warnings` |
| `npm run build` | 0 | 15 s | `✓ built in 15.00s`, `Wrote site to "build"`, `✔ done` |
| `npm run zweigeraete` | 0 | 75 s | `build-test` gebaut (13,93 s), `Zwei-Geräte-Abgleich: 59 Prüfungen bestanden, 0 Fehler` |

Die bestehenden Läufe bestätigen den Ausgangsstand, decken die hier gefundenen Lücken aber nicht ab.

## Unabhängiger Prüfsatz

Zwei feste, vollständig synthetische Datensätze (Seeds `20261217` und `20261218`, SHA-256 `567e1ab3…bad13f` und `5a87cd5b…31b98`) mit zwei Klassen und gleichnamigen Personen (Zelda Qwertz in `qa-a-1` und `qa-b-1`), unterschiedlichen WebUntis-IDs, Geburtstagen, Mails, Nachteilsausgleichen, Noten, Notizen, Fehlzeiten und Sitzplätzen, einem archivierten Kurs, zwei Halbjahresarchiven und zwei Halbjahresgrenzen. Die Sollwerte stehen vor dem ersten Lauf in `SOLLTABELLE.md`; die Noten-Referenz in `referenz.mts` importiert keine App-Funktion.

```sh
# kompletter Lauf je Seed, aus dem Repo-Stamm
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa3-tests/einstieg.mts \
  --gruppe alle --seed 20261217 --browser --ausgabe /tmp/qa3-20261217
TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa3-tests/einstieg.mts \
  --gruppe alle --seed 20261218 --browser --ausgabe /tmp/qa3-20261218
```

Beide Läufe enden wegen der Fehler und offenen Fragen mit Exit 1; die Gruppen T1 bis T4 werden trotzdem vollständig abgeschlossen. Zählwerte je Seed:

| Gruppe | Fälle | bestanden | fehlgeschlagen | fachlich offen | blockiert |
|---|---:|---:|---:|---:|---:|
| T1 Speichern und Wiederherstellen | 15 | 11 | 4 | 0 | 0 |
| T2 Zwei Geräte und Konflikte | 11 | 5 | 6 | 0 | 0 |
| T3 Sichtschutz | 10 | 5 | 5 | 0 | 0 |
| T4 Berechnungen und Konsistenz | 21 | 8 | 11 | 2 | 0 |
| **gesamt** | **57** | **29** | **26** | **2** | **0** |

Die Status sind über beide Seeds stabil; die Daten unterscheiden sich nachweislich (u. a. FOS-Note 11 gegen 10, OSZ-Prozent 62 gegen 50, verschiedene NTA-/Mail-Marker). Kompakte Läufe: `ergebnisse/uebersicht-20261217.json` und `ergebnisse/uebersicht-20261218.json`.

## Befunde: offengelegte Daten und Sichtschutz (P0)

### S-01 · Sichtschutz lässt in der Klassenleitung Name, Quote, Grund, Text, Geburtstag und NTA sichtbar
**Fall:** T3-B01 (beide Seeds).  
**Soll:** Mit `sichtschutz` und `sichtschutzMehr` sind Name, Fehlzeitenquote, Fehlgrund, Klassenbucheintrag, Geburtsdatum und NTA-Tooltip bildlich verdeckt (SOLLTABELLE T3; QA-01).  
**Ist:** Die Attribute `data-sichtschutz="1"` und `data-sichtschutz-mehr="1"` sind gesetzt, doch in der aufgeklappten Zeile von Zelda Qwertz haben Name, `td.quote` (`20 %`), `.tage-liste` mit `GRUND-<seed>` und `TEXT-<seed>`, die Zeile `Geboren 04.03.2008` und das `title`-Attribut des NTA-Zeichens (`NTA-EXTRA-<seed>`) weder eigenen noch geerbten Filter; auch die seitliche Karte `Nachteilsausgleich` zeigt `Qwertz, Zelda` und `NTA-EXTRA-<seed>` ungefiltert. Sie sind im DOM und für Screenreader ungeschützt.  
**Vorher / Nachher:** Ohne Sichtschutz sind alle Werte sichtbar; mit Sichtschutz sind dieselben Werte weiter sichtbar, nur die Detailüberschrift `.unter h3.sensibel` ist `blur(6px)`. Die Gegenprobe ohne Sichtschutz zeigt Quote und Grund ungefiltert.

![Klassenleitung mit Sichtschutz, Name/Quote/Grund/Geburtstag sichtbar](bilder/T3-B01-sichtschutz-an.png)

![Gegenprobe ohne Sichtschutz](bilder/T3-B01-ohne-sichtschutz.png)  
**Kleinste Reproduktion:** `TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa3-tests/einstieg.mts --gruppe T3 --seed 20261217 --fall T3-B01 --browser --ausgabe /tmp/qa3-b01` (Datei `daten.mts`, Seed `20261217`, Zeile `qa-a-1`, `/klassenleitung`).  
**Betroffene Datei:** `app/src/routes/klassenleitung/+page.svelte` Zeilen 419–476 (Tabellenzellen, Detailbereich, Geburtstagszeile, `title` am `.nta`-Span).  
**Mögliche Abhilfe:** Personenbezogene Spalten und Detailbereiche mit `sensibel`/`sensibel-mehr` auszeichnen; `title` personenbezogener Werte bei Sichtschutz entfernen oder den Span in die Schutzklasse aufnehmen; den erweiterten Schutz auch auf Filterergebnisse und eingeblendete Überschriften anwenden.

### S-02 · Sichtschutz in der Suche lässt Namen, Klasse/Geburtsjahr und Notiz-Nebentext offen
**Fall:** T3-B02 (beide Seeds).  
**Soll:** Suchtreffer für Namen und Notizen sind im erweiterten Modus samt Nebentext verdeckt (SOLLTABELLE T3).  
**Ist:** Bei Suche `Zelda` sind die Trefferzeilen `Zelda Qwertz` mit Nebentext `Schüler · QA-A 26-1 · geb. 2008` und die Notiztreffer `GEHEIMNOTIZ-A-/B-<seed>` samt `Notiz · Zelda Qwertz · 10.11.` sichtbar; `b` hat im Notiztreffer zwar `blur(6px)`, `span.leise.klein` und der Namensbutton haben `filter: none` und `visibility: visible`.  
**Vorher / Nachher:** Ohne Sichtschutz `filter: none`; mit Sichtschutz bleibt der Name und der Nebentext mit Klasse und Geburtsjahr ungefiltert.

![Suche mit Sichtschutz, Name und Nebentext sichtbar](bilder/T3-B02-suche-sichtschutz-an.png)

![Gegenprobe Suche ohne Sichtschutz](bilder/T3-B02-suche-ohne-sichtschutz.png)  
**Kleinste Reproduktion:** `… --gruppe T3 --seed 20261217 --fall T3-B02 --browser --ausgabe /tmp/qa3-b02` (Suchbegriff `Zelda` und `GEHEIMNOTIZ-A-20261217`).  
**Betroffene Datei:** `app/src/lib/ui/Suche.svelte` Zeile 111 (Klassenzuweisung nur auf `b`, Nebentext ohne Schutzklasse).  
**Mögliche Abhilfe:** Die ganze Trefferzeile oder mindestens `span.leise.klein` unter `sensibel-mehr` stellen; Notiztreffer zusätzlich den Namen im Nebentext verbergen.

### S-03 · Sichtschutz auf der Kursseite: Tooltips, aria-label und offener Dialog ungeschützt
**Fall:** T3-B03 (beide Seeds).  
**Soll:** Bei aktivem Sichtschutz nennen `title`-Tooltips, `aria-label` und aus dem Sichtschutz heraus geöffnete Dialoge keine personenbezogenen Werte.  
**Ist:** Die Notenzellen und der Stern sind geblurrt (`blur(6px)`), aber das `title` des Sterns enthält `STERN-<seed>`; das `aria-label` des Noteneingabefelds lautet `Klausur 1 Berta Beispiel`; ein Klick auf den verdeckten Gesamtnotenknopf öffnet den Dialog `Berta Beispiel` mit Klausur-, AT-, mündlicher und Gesamtnote ungefiltert.  
**Vorher / Nachher:** Ohne Sichtschutz ist der Dialog erwartungsgemäß sichtbar; mit Sichtschutz bleibt der Dialoginhalt sichtbar.

![Kursdialog mit Sichtschutz, Name und Noten sichtbar](bilder/T3-B03-kurs-dialog-sichtschutz-an.png)

![Gegenprobe Kursdialog ohne Sichtschutz](bilder/T3-B03-kurs-dialog-ohne-sichtschutz.png)  
**Kleinste Reproduktion:** `… --gruppe T3 --seed 20261217 --fall T3-B03 --browser --ausgabe /tmp/qa3-b03` (`/kurs/qa-fos-a`, Sichtschutz an, `.gesb` klicken, `.stern`-Titel und `input.sensibel` prüfen).  
**Betroffene Datei:** `app/src/routes/kurs/[id]/+page.svelte` Zeilen 521–538 und 728–770.  
**Mögliche Abhilfe:** Dialoge und Tooltips bei `data-sichtschutz="1"` sperren oder verbergen; `title`/`aria-label` personenunabhängig formulieren bzw. an den Schutz koppeln.

### S-04 · Sichtschutz im Toast: ausgeblendete Person wird mit Namen gemeldet
**Fall:** T3-B05 (beide Seeds).  
**Soll:** Hinweise auf dem Bildschirm nennen bei aktivem Sichtschutz keinen Personennamen unverdeckt.  
**Ist:** Nach `Gehört nicht zu QA-A 26-1` erscheint in `.leiste` der Text `Zelda Qwertz ausgeblendet` mit `filter: none`, `visibility: visible`.  
**Vorher / Nachher:** Ohne Sichtschutz erscheint ein solcher Toast ungefiltert (Gegenprobe mit Berta Beispiel, `bilder/T3-B05-toast-ohne-sichtschutz.png`); mit Sichtschutz erscheint der Toast mit Zelda Qwertz ebenfalls ungefiltert (`bilder/T3-B05-toast-sichtschutz-an.png`).

![Toast mit Sichtschutz, Name sichtbar](bilder/T3-B05-toast-sichtschutz-an.png)

![Gegenprobe Toast ohne Sichtschutz](bilder/T3-B05-toast-ohne-sichtschutz.png)  
**Kleinste Reproduktion:** `… --gruppe T3 --seed 20261217 --fall T3-B05 --browser --ausgabe /tmp/qa3-b05`.  
**Betroffene Datei:** `app/src/lib/ui/Hinweisleiste.svelte` und `app/src/routes/klassenleitung/+page.svelte` Zeilen 54–59.  
**Mögliche Abhilfe:** Hinweisleiste bei Sichtschutz unter `sensibel-mehr` stellen oder personenbezogene Toasts neutral formulieren bzw. unterdrücken.

### S-05 · Sichtschutz verschwindet still nach Neuladen
**Fall:** T3-B07 (beide Seeds).  
**Soll:** Nach F5/Neuladen bleibt der Sichtschutz aktiv oder die App ist wieder gesperrt; keine stille Rückkehr zu sichtbaren Daten.  
**Ist:** Vor dem Neuladen ist `data-sichtschutz="1"` gesetzt; nach `page.reload()` ist das Attribut `null`, die Kursseite zeigt Noten und Schülernamen ungefiltert, und die App ist nicht gesperrt (`anmeldung: false`).  
**Vorher / Nachher:** Vorher Sichtschutz aktiv; nachher `attr: null`, `filter: none`.

![Nach Neuladen ohne Sichtschutz](bilder/T3-B07-nach-reload.png)  
**Kleinste Reproduktion:** `… --gruppe T3 --seed 20261217 --fall T3-B07 --browser --ausgabe /tmp/qa3-b07`.  
**Betroffene Datei:** `app/src/lib/sichtschutz.svelte.ts` und `app/src/routes/+layout.svelte` Zeilen 164–167.  
**Mögliche Abhilfe:** Sichtschutz-Zustand in `sessionStorage` merken oder beim Neuladen standardmäßig verdeckt/sperrend starten.

## Befunde: Datenverlust, Konflikte und irreführende Bestätigungen

### D-01 · Neuladen unmittelbar nach Eingabe verliert die Änderung
**Fall:** T1-B03 (beide Seeds).  
**Soll:** `sofortSichern()`/`pagehide` sichert eine unmittelbar vor dem Neuladen getippte Änderung ohne 300-ms-Wartezeit (SOLLTABELLE T1).  
**Ist:** Drei von drei Versuchen verlieren den neuen Notiztext: nach dem sofortigen Reload steht der alte Text, `gespeichert` ist `false`. Die App zeigt vorher weder „Gespeichert“ noch wartet sie die 300-ms-Verzögerung ab.  
**Vorher / Nachher:** Vorher `notizen[qa-n-a1].text = SOFORT-<seed>-i`; nach `speichern(); reload()` ohne Wartezeit ist der Text wieder der Ausgangswert, `istDa: false`, `gespeichert: false`.  
**Kleinste Reproduktion:** `… --gruppe T1 --seed 20261217 --fall T1-B03 --browser --ausgabe /tmp/qa3-b03` (Notiz ändern, `speichern()`, sofort `page.reload()`).  
**Betroffene Datei:** `app/src/routes/+layout.svelte` Zeilen 78–84 (`pagehide` ruft `sofortSichern()` ohne `await`/keepalive) und `app/src/lib/speicher.svelte.ts:175-183` (`sofortSichern`/`nachsichern` mit laufendem `zeitgeber`).  
**Mögliche Abhilfe:** Ausstehende Schreibvorgänge bei `pagehide`/`beforeunload` synchron oder über `navigator.sendBeacon`/`keepalive` abschließen; `sofortSichern` vor dem Verlassen vollständig abwarten und bei laufendem `zeitgeber` nicht früh zurückkehren.

### D-02 · Einspielen meldet „Stand eingespielt“ trotz Schreibfehler
**Fall:** T1-B08 (beide Seeds).  
**Soll:** Bei Quota-/Schreibfehler während des Einspielens erscheint keine Erfolgsmeldung; alter Bestand bleibt nach Neuladen erhalten.  
**Ist:** Nach einem simulierten `QuotaExceededError` beim Schreiben der Daten zeigt die App `Stand eingespielt`, navigiert auf `/`; nach dem Neuladen steht der alte Notiztext `GEHEIMNOTIZ-A-<seed>` da, nicht der neue Stand `RESTORE-NEU-<seed>`.  
**Vorher / Nachher:** Vorher alter Bestand mit `GEHEIMNOTIZ-A-<seed>`; nach vermeintlichem Einspielen Toast `Stand eingespielt`, URL `/`; nach Reload alter Text, Änderung verloren.  
**Kleinste Reproduktion:** `… --gruppe T1 --seed 20261217 --fall T1-B08 --browser --ausgabe /tmp/qa3-b08` (Datei mit neuem Notiztext in Sicherungskarte wählen, `IDBObjectStore.prototype.put` für Daten-Store scheitern lassen, `Diesen Stand einspielen`).  
**Betroffene Datei:** `app/src/lib/speicher.svelte.ts:494-507` (`einspielen` schluckt Fehler aus `jetztSpeichern`) und `app/src/lib/ui/SicherungKarte.svelte:wiederherstellen`.  
**Mögliche Abhilfe:** Schreibfehler aus `fertigSpeichern` an `einspielen` zurückgeben und dort werfen; Erfolgsmeldung und Navigation nur nach bestätigtem Schreibvorgang.

### D-03 · QA-02: Unabhängige Einstellungen gehen verloren, gelöschte Gespräche kehren zurück
**Fälle:** T2-01 und T2-02 (beide Seeds; historischer QA-02-Befund nicht geschlossen).  
**Soll:** Unabhängige Änderungen an Gesprächen und Zeiträumen bleiben erhalten; gelöschte Gespräche tauchen nicht still wieder auf.  
**Ist:** `einstellungenMischen` wählt bei lokalem Gespräch A plus Zeiträumen K und fernem Gespräch B den ferneren Satz: Ergebnis enthält nur Gespräch B, Zeiträume K fehlen. Umgekehrt kehrt ein lokal gelöschtes Gespräch A nach einer späteren unabhängigen Änderung auf B zurück (`wiederDa: true`).  
**Vorher / Nachher:** Lokal `{gespraeche: A, zeiten: K}`, fern `{gespraeche: B}`; nachher `{gespraeche: [B], zeitenK: false}` bzw. lokal leer + fern A → nachher A wieder vorhanden.  
**Kleinste Reproduktion:** `… --gruppe T2 --seed 20261217 --fall T2-01 --ausgabe /tmp/qa3-t2-01` und `--fall T2-02`.  
**Betroffene Datei:** `app/src/lib/abgleich.ts:145-155` (`einstellungenMischen`); `ablage.ts` führt Einstellungen unter einem Schlüssel.  
**Mögliche Abhilfe:** Einstellungen als einzelne Karten/Datensätze (Gespräche, Zeiträume, NTA) abgleichen oder je Schlüssel dreiseitig mischen; Lösch-Tombstones je Karte führen.

### D-04 · QA-02: Felder derselben Person überschreiben sich auf zwei Geräten
**Fälle:** T2-05 (reine Logik) und T2-B01 (Chromium, beide Seeds).  
**Soll:** A ändert die Schulmail, B den Nachteilsausgleich derselben Person; beide unabhängigen Felder bleiben erhalten.  
**Ist:** Getrennte Geräte enden beide mit `NTA-NEU-<seed>`, aber die Schulmail bleibt die alte `zelda.qwertz.<seed>@qa-a.example`; die Mail-Änderung von A ist still verloren. Verschiedene Personen und das gleiche Feld (deterministisch neuerer Wert B) funktionieren; nach Neustart und zwei Runden sind die Geräte identisch, der Server enthält keinen Klartext.  
**Vorher / Nachher:** Vorher `mail: zelda.qwertz.<seed>@qa-a.example` (A) und `nta: NTA-A-<seed>` (B); nachher `mail` alt, `nta: NTA-NEU-<seed>` auf beiden Geräten.  
**Kleinste Reproduktion:** `… --gruppe T2 --seed 20261217 --fall T2-B01 --browser --ausgabe /tmp/qa3-t2b01` (A Mail, B NTA, angleichen).  
**Betroffene Datei:** `app/src/lib/abgleich.ts:entscheiden` für `schueler` (Datensatz als Ganzes, kein Feldmischen).  
**Mögliche Abhilfe:** Personenfelder dreiseitig zusammenführen oder Konflikt sichtbar anzeigen; Basisschnappschuss je Gerät wie bei Kurszellen.

### D-05 · Dienst verwirft zweiten Satz mit gleichem Zeitstempel still
**Fall:** T2-03 (beide Seeds).  
**Soll:** Ein zweiter, inhaltlich anderer Satz mit gleichem `geaendert` wird angenommen oder ausdrücklich abgelehnt; kein stilles Verwerfen.  
**Ist:** Erster Satz `alt@example.invalid` wird angenommen (`stand 1`). Zweiter Satz `neu@example.invalid` mit gleichem Zeitstempel liefert `{stand:1, angenommen:0, abgelehnt:[]}`; gespeichert bleibt `alt@example.invalid`. Der Client sieht keinen Ablehnungsgrund und löscht den Satz aus `ausgang`.  
**Vorher / Nachher:** Vorher `alt@example.invalid`; nach zweitem POST mit gleichem `geaendert` weiterhin `alt@example.invalid`, Antwort ohne Ablehnung.  
**Kleinste Reproduktion:** `… --gruppe T2 --seed 20261217 --fall T2-03 --ausgabe /tmp/qa3-t2-03`.  
**Betroffene Datei:** `app/abgleich/server.mjs`, `POST /abgleich/aenderungen` (Vergleich nur über `geaendert`, Gleichstand verworfen).  
**Mögliche Abhilfe:** Bei gleichem `geaendert` und abweichendem Inhalt (`geheim`/`iv`/`geloescht`) `409`/`abgelehnt` melden oder den Zeitstempel serverseitig erhöhen; Client muss Ablehnung behalten.

### D-06 · Löschen gegen Bearbeiten: Notiz taucht wieder auf
**Fall:** T2-B02 (beide Seeds).  
**Soll:** Gelöschte Daten tauchen nicht still wieder auf; unabhängige Änderungen bleiben erhalten.  
**Ist:** A löscht `qa-n-a1`, B bearbeitet sie kurz danach; nach dem Abgleich steht auf beiden Geräten wieder `B-BEARBEITET`. Gegenprobe: Eine gelöschte Kurszelle bleibt gelöscht, eine unabhängige Zelländerung bleibt erhalten.  
**Vorher / Nachher:** Vorher Notiz vorhanden; nach A-Löschung lokal weg; nach B-Bearbeitung + Abgleich auf A und B wieder `B-BEARBEITET`.  
**Kleinste Reproduktion:** `… --gruppe T2 --seed 20261217 --fall T2-B02 --browser --ausgabe /tmp/qa3-t2b02`.  
**Betroffene Datei:** `app/src/lib/abgleich.ts:entscheiden` (Datensatz-LWW ohne Tombstone).  
**Mögliche Abhilfe:** Löschungen mit Zeitstempel/Tombstone je Schlüssel führen oder Konflikt sichtbar machen; Notizen feldweise abgleichen.

### D-07 · Unvollständige Sicherungsdateien lösen unbehandelte Ausnahmen aus
**Fälle:** T1-02 (reine Funktion) und T1-B09 (Chromium, beide Seeds).  
**Soll:** Beschädigte oder unvollständige Sicherungen werden verständlich abgelehnt; vorhandener Bestand bleibt unverändert.  
**Ist:** `dateiOeffnen` wirft bei fehlendem `tresor` `TypeError: Cannot read properties of undefined (reading 'salz')`. Im Browser führt eine Datei `{"version":1,"kurse":[]}` zu einer uncaught `TypeError: Cannot read properties of undefined (reading 'length')` in `dateiLesen`/`ueberblick`, ohne Fehlermeldung; der Bestand bleibt zufällig erhalten (`markerDa: true`).  
**Vorher / Nachher:** Vorher Bestand unverändert; nach Upload kein Toast, Seitenfehler im Log, dasselbe Bestandsergebnis.  
**Kleinste Reproduktion:** `… --gruppe T1 --seed 20261217 --fall T1-B09 --browser --ausgabe /tmp/qa3-b09` und `--fall T1-02`.  
**Betroffene Datei:** `app/src/lib/sicherung.ts:dateiOeffnen` und `app/src/lib/speicher.svelte.ts:dateiLesen` (Pflichtfelder nicht geprüft).  
**Mögliche Abhilfe:** Pflichtfeldprüfung (Arrays `schueler`, `kurse`, `mitarbeit`, `fehlzeiten`, `notizen`; vorhandener `tresor`) vor `ueberblick`/`dateiOeffnen`; Fehler als `{fehler: 'Das ist keine L.E.O.-Sicherung.'}` zurückgeben.

## Befunde: falsche Noten und widersprüchliche Fehlzeiten (P0/P1)

### R-01 · QA-03: Eine Bestätigung ändert weiterhin den Stichtag der Quote
**Fall:** T4-08 (beide Seeds).  
**Soll:** Tabelle und Bericht nutzen denselben Stichtag (abgeschlossene Tage); Bestätigung ändert die Quote nicht.  
**Ist:** Abruf 09:00 Berlin am 20.11., Fehlzeit am 19.11., geplanter Block am 20.11. um 14:00: vor Bestätigung `1/2 = 50 %`, nach Bestätigung `1/1 = 100 %` in Tabelle und Bericht.  
**Vorher / Nachher:** Vorher `[0.5, 0.5]` (Tabelle, Bericht); nachher `[1, 1]`.  
**Kleinste Reproduktion:** `… --gruppe T4 --seed 20261217 --fall T4-08 --ausgabe /tmp/qa3-t4-08`.  
**Betroffene Datei:** `app/src/lib/klassenleitung.ts` Zeilen 103–117 (`zahlen` zählt Abruftag mit), `app/src/lib/klassenzeiten.ts` Zeilen 27, 43–47 (`klassenstand` schneidet nur dort mit `datum < tag`).  
**Mögliche Abhilfe:** Gemeinsamen Stichtag „abgeschlossene Berliner Tage“ auch ohne Bestätigung in allen Ansichten verwenden.

### R-02 · QA-04/CL-07: Doppelte Fehlzeit erzeugt Tabellenquote, Profil und Vergleich sperren
**Fälle:** T4-09 und T4-14 (QA-1-Lastprobe, beide Seeds).  
**Soll:** Identische Dublette höchstens einmal zählen; widersprüchliche Dublette sperrt die Auswertung mit Ursache; keine scheinpräzise Quote neben der Sperre.  
**Ist:** 1/10 Einheit plus exakte Kopie: Tabelle `20 %`, Profil `null`, Bericht `null`, Vergleich `null`; bei Statuswechsel genauso. In der Lastprobe mit 30 Personen, 600 Blöcken und 1.800 Ereignissen: 30 Tabellenzeilen, 30 im Vergleich, Median 14,8 ms (Seed 17) / 14,6 ms (Seed 18), Maximum 18,0 / 17,7 ms; bei Dublette Tabelle `10 %`, Profil und Vergleich `null`.  
**Vorher / Nachher:** Vorher 1 Fehlstunde/10 = 10 %; nach Kopie Tabelle 20 % (doppelt), Profil/Bericht `null`.  
**Kleinste Reproduktion:** `… --gruppe T4 --seed 20261217 --fall T4-09 --ausgabe /tmp/qa3-t4-09` und `--fall T4-14`.  
**Betroffene Datei:** `app/src/lib/klassenleitung.ts` Zeilen 352–360 (`zahlen`) und 478–491 (`profilBasis/fehlprofil`).  
**Mögliche Abhilfe:** `zahlen()` dieselbe Validierung wie `fehlprofil()` verwenden lassen: eindeutige Dublette einmal zählen, widersprüchliche Quote sperren und Ursache in der Tabellenzeile anzeigen.

### R-03 · Teilstunde in einem Doppelblock: Tabelle 10 %, Profil/Bericht verweigern
**Fall:** T4-11 (beide Seeds).  
**Soll:** Teilstunden sind über alle Ansichten konsistent behandelt (keine scheinpräzise Quote neben gesperrter Auswertung).  
**Ist:** 10 gehaltene Einheiten, davon ein Doppelblock; 1 Stunde davon als Fehlzeit eingetragen: Tabelle `0.1` (10 %), Profil `null`, Bericht `null`. Ausfall und Verspätung sind korrekt getrennt (`[1,12]`), E/UE/offen zählen je 10 % und sind konsistent.  
**Vorher / Nachher:** Vorher 1 Stunde in 2-Stunden-Block; nachher Tabellenquote 0,1, Profil/Bericht `null`.  
**Kleinste Reproduktion:** `… --gruppe T4 --seed 20261217 --fall T4-11 --ausgabe /tmp/qa3-t4-11`.  
**Betroffene Datei:** `app/src/lib/klassenleitung.ts:352-360` (`zahlen`) und `profilBasis`.  
**Mögliche Abhilfe:** Dieselbe Stundenprüfung in `zahlen()` verwenden; Teilstunden als eigenen Status oder Sperre ausweisen.

### R-04 · Fehlender Nenner wird als 0 % gedruckt (QA-3 nennt fehlenden Nenner; entspricht DS-15)
**Fälle:** T4-12 (Logik) und T4-B02 (Chromium, beide Seeds).  
**Soll:** Ohne gehaltene Stunden ist die Quote unbekannt (leer/„–“), nicht 0 %.  
**Ist:** `fehlzeitenVon` liefert bei `stundenGehalten = 0` `{quote: 0}`; `zeugnisZeilen` gibt `quote: 0` aus, die Zeugnisliste zeigt für alle Personen `0 %`.

![Zeugnisliste zeigt 0 Prozent bei leerem Nenner](bilder/T4-B02-zeugnis-0-prozent.png)  
**Vorher / Nachher:** Vorher `basis.gehalten = 0`; nachher Export-Tabelle `0 %` statt leer, `quote` im Datenobjekt `0`.  
**Kleinste Reproduktion:** `… --gruppe T4 --seed 20261217 --fall T4-12 --ausgabe /tmp/qa3-t4-12` und `T4-B02 --browser`.  
**Betroffene Datei:** `app/src/lib/hilfen.ts:251` (`basis.gehalten ? … : 0`), `app/src/lib/ui/ZeugnisListe.svelte` Zeilen 211, 230.  
**Mögliche Abhilfe:** Bei `basis.gehalten === 0` `quote: null` liefern und in der Anzeige `–` drucken.

### R-05 · Gemischte Quellen am selben Tag ergeben verschiedene Quoten
**Fall:** T4-13 (beide Seeds).  
**Soll:** Bei WebUntis-Eintrag 08:00 und eigener Fehlzeit 09:45 desselben Tages zählen alle Ansichten dieselben Stunden.  
**Ist:** Tabelle, Profil und Bericht zählen 2 Fehlstunden von 11 (`2/11 = 18,18 %`), `fehlzeitenVon`/Export zählt nur 1 von 11 (`9,09 %`), weil die Tages-Dublettenregel die eigene Fehlzeit in einem anderen Block verwirft.  
**Vorher / Nachher:** Vorher 2 Ereignisse (08:00 E, 09:45 offen), 11 Basisstunden; nachher Klassenleitung 2/11, Export 1/11.  
**Kleinste Reproduktion:** `… --gruppe T4 --seed 20261217 --fall T4-13 --ausgabe /tmp/qa3-t4-13`.  
**Betroffene Datei:** `app/src/lib/hilfen.ts:246-248` (`ausUntis` nach `datum`).  
**Mögliche Abhilfe:** Dublettenprüfung auf `datum + beginn` (Block) statt nur Tag beziehen; Regel in allen Ansichten gleich halten.

### R-06 · DS-09: Fehlzeit der laufenden Doppelstunde zählt vor Stundenende
**Fall:** T4-16 (beide Seeds).  
**Soll:** Zähler und Nenner nutzen denselben Zeitbezug: 08:30 = 0/0, 09:30 = 0/1, 10:30 = 2/3.  
**Ist:** 08:30 `gehalten 0, stunden 2, quote 0`; 09:30 `gehalten 1, stunden 2, quote 1.0` (100 % statt 0 %); 10:30 korrekt 2/3 = 66,7 %.  
**Vorher / Nachher:** Vorher 08:30 Zähler 2 bei Nenner 0; nach 09:30 Zähler 2 bei Nenner 1, Quote 100 %.  
**Kleinste Reproduktion:** `… --gruppe T4 --seed 20261217 --fall T4-16 --ausgabe /tmp/qa3-t4-16`.  
**Betroffene Datei:** `app/src/lib/hilfen.ts:246-251` (`fehlzeitenVon`) und 224–228 (`stundenbasis`).  
**Mögliche Abhilfe:** Heutige Fehlzeiten nur zählen, wenn der zugehörige Block beendet ist; Zähler und Nenner aus derselben Blockmenge bilden.

### R-07 · DS-19: `stundenGehalten`-Fallback zählt heutige Stunden am Morgen zu früh
**Fall:** T4-17 (beide Seeds).  
**Soll:** Um 07:30 zählen 23 abgeschlossene Einheiten; auch der Fallback ohne `untisStunden` darf nicht 25 liefern.  
**Ist:** Mit `untisStunden` korrekt `gehalten: 23, geplant: 25`; ohne Termine liefert der Fallback `gehalten: 25` aus dem gespeicherten `stundenGehalten`.  
**Vorher / Nachher:** Vorher gespeicherter Wert 25 (inklusive heutiger 2 Einheiten); nachher erwartet 23, tatsächlich 25.  
**Kleinste Reproduktion:** `… --gruppe T4 --seed 20261217 --fall T4-17 --ausgabe /tmp/qa3-t4-17`.  
**Betroffene Datei:** `app/src/lib/hilfen.ts:211-212` und `app/src/lib/untisimport/abruf.ts:265`.  
**Mögliche Abhilfe:** `stundenGehalten` beim Import nur mit beendeten Blöcken zählen; ohne Termine den Fallback als unsicher markieren oder aus Terminen tagesaktuell ableiten.

### R-08 · DS-14: Eigene Fehlzeit einer anderen Stunde verdrängt, eigene Dublette doppelt gezählt
**Fall:** T4-18 (beide Seeds).  
**Soll:** Im Mischfall 1 WebUntis-Stunde 08:00 plus eigene 2 Stunden 09:00 = 3 Stunden; zwei identische eigene Einträge zum selben Block ergeben nicht 4 Stunden.  
**Ist:** Mischfall `stunden 1` (eigene 2 Stunden fehlen); Dublettenfall `stunden 4` (doppelt gezählt).  
**Vorher / Nachher:** Vorher je Ereignis 1 + 2 bzw. 2 + 2; nachher 1 bzw. 4.  
**Kleinste Reproduktion:** `… --gruppe T4 --seed 20261217 --fall T4-18 --ausgabe /tmp/qa3-t4-18`.  
**Betroffene Datei:** `app/src/lib/hilfen.ts:245-251`.  
**Mögliche Abhilfe:** Dominanz und Dublettenprüfung auf `datum + beginn` beziehen; eigene Dubletten zusammenführen oder als Datenproblem sperren.

### R-09 · OSZ: nur mit Prozentwerten erfasste mündliche Leistungen fallen still aus der Note
**Fall:** T4-19 (beide Seeds, neuer Befund zusätzlich zu DS-08/DS-11).  
**Soll:** RECHENLOGIK §9.3: Haben alle mündlichen Einträge einen Prozentwert, rechnet L.E.O. damit; 80 % und 60 % ergeben 70 %.  
**Ist:** Zellen `m1:{prozent:80}`, `m2:{prozent:60}` ohne `wert` ergeben `mitarbeit: null`, `prozent.mitarbeit: null`, `gesamt: null`, Rechenweg „Mündliche Leistungen: leer, zählt nicht“.  
**Vorher / Nachher:** Vorher Eingaben 80 %/60 %; nachher still null statt 70 %.  
**Kleinste Reproduktion:** `… --gruppe T4 --seed 20261217 --fall T4-19 --ausgabe /tmp/qa3-t4-19`.  
**Betroffene Datei:** `app/src/lib/rechnen.ts:82-88, 316-326` (`mitProzent`/`zellWert`).  
**Mögliche Abhilfe:** `mitProzent` auf `z?.prozent !== undefined` erweitern und `maP` aus `zellProzent` bilden; Test mit reinen Prozentwerten und Mischfall.

## Fachlich offen (keine Rechenfehler, Entscheidung nötig)

### O-01 · OSZ mündlich 2,5: 70 %/Note 2 gegen 69 %/Note 3
**Fall:** T4-05 (beide Seeds, Status `fachlich offen`).  
**Soll/Ist:** Die App rechnet linear zwischen den Stufenmitten mit Anker 2,5 = 70 %, Note 2. Eine alternative, ebenfalls plausible lineare Mitte der Stufenzentren 2 (77 %) und 3 (62 %) ergibt `(77+62)/2 = 69,5 → 69 %`, Note 3.  
**Vorher / Nachher:** Keine Codeabweichung; die Entscheidung verschiebt die vorläufige Note um eine Stufe.  
**Kleinste Reproduktion:** `… --gruppe T4 --seed 20261217 --fall T4-05 --ausgabe /tmp/qa3-t4-05`.  
**Datei:** `app/src/lib/rechnen.ts:notenschnittZuProzent` (dokumentiert in `docs/RECHENLOGIK.md` §9).  
**Abhilfe:** Mit der Schule entscheiden und in `RECHENLOGIK.md`/UPZ festhalten; keine Codeänderung ohne Entscheidung.

### O-02 · QA-05: Abgeleitete Klassenbuchliste zeigt in Tabelle/Profil 10 %, Bericht verweigert die Quote
**Fall:** T4-10 (beide Seeds, Status `fachlich offen`).  
**Soll/Ist:** Bei `liste: 'klassenbuch'` liefert `zahlen`/`fehlprofil` 10 %, `bericht` `null` (vollständiger Export verlangt). Die strengere Regel für den Ausdruck kann beabsichtigt sein, ist aber ohne Hinweis verwirrend.  
**Kleinste Reproduktion:** `… --gruppe T4 --seed 20261217 --fall T4-10 --ausgabe /tmp/qa3-t4-10`.  
**Datei:** `app/src/lib/klassenleitung.ts:478-491`, `app/src/lib/gespraechsbericht.ts:19-21`.  
**Abhilfe:** Unterschied in der Vorschau erklären oder gemeinsame Regel festlegen; Entscheidung der Schule/Lehrkraft.

## Historische Befunde auf diesem Stand

| Altbefund | Stand auf `216ea51` | Nachweis |
|---|---|---|
| QA-01 Sichtschutz | **nicht geschlossen (Fehler)** | T3-B01, T3-B02, T3-B03, T3-B05, T3-B07 |
| QA-02 Synchronisation | **nicht geschlossen (Fehler)** | T2-01, T2-02, T2-05, T2-B01, T2-B02, T2-03 |
| QA-03 Stichtag | **nicht geschlossen (Fehler)** | T4-08 |
| QA-04 / CL-07 doppelte Fehlzeit | **nicht geschlossen (Fehler)** | T4-09, T4-14; T4-11/Teilstunde und T4-13 als verwandte Tabellen-/Exportabweichung |
| QA-05 Klassenbuchliste | **offen (Produktentscheidung)** | T4-10 |
| DS-09 laufende Stunde | **nicht geschlossen (Fehler)** | T4-16 |
| DS-19 `stundenGehalten` morgens | **nicht geschlossen (Fehler)** | T4-17 |
| DS-14 Mischbetrieb/eigene Dublette | **nicht geschlossen (Fehler)** | T4-18 |
| DS-15 leerer Nenner | **nicht geschlossen (Fehler)** | T4-12, T4-B02 |

## Was erkennbar funktioniert

- T1: Bestätigte Speicherung, 80 schnelle Folgeänderungen, Offline-Bearbeitung, Sperren mit falschem/richtigem Passwort, Verschlüsselung/Manipulationsschutz der Sicherung, Ablehnung von Abbruch/abgeschnittener Datei/falschem Passwort, Migration einer Sicherung `version: 1` ohne neue optionale Felder, Umfang und Idempotenz der verschlüsselten Sicherung (T1-01, T1-03, T1-04, T1-05, T1-B01, T1-B02, T1-B04, T1-B05, T1-B06, T1-B07, T1-B10).
- T2: Idempotente Wiederholung nach Antwortverlust, verzögerte Antworten in beiden Sendereihenfolgen, Kontowechsel mit ausstehender Änderung und verzögerter Antwort, ältere Offline-Fassung gegen neueren Stand, Server ohne Klartext, Gerätekonvergenz nach Neustart (T2-04, T2-B03, T2-B04, T2-B05, T2-B06).
- T3: Gesprächsbericht verweigert das Öffnen bei Sichtschutz und bleibt offen verdeckt, Navigation innerhalb der App erhält den Schutz, Sperrbild ohne Daten, Tafel ohne sensible Daten, Standardmodus „Nur Noten“ trennt korrekt von erweitertem Modus (T3-B04, T3-B06, T3-B08, T3-B09, T3-B10).
- T4: Handgerechnete FOS- und OSZ-Ketten inklusive Rundung, 0 gegen leer, Gewicht 0/Einzelgewicht, E/UE/Nachschreiben, Halbjahresgrenzen und Archivierung; alle 14 FOS- und 14 OSZ-Referenzwerte der unabhängigen UPZ-Datei; identische Zeitbasis in Tabelle, Profil, Bericht, Export für den einfachen Fall; QA-1-Lastprobe vollständig auswertbar (T4-01 bis T4-07, T4-15, T4-B01; Performance der Lastprobe 14,6–14,8 ms Median, Maximum 17,7–18,0 ms).

## Dateimodus und Browserspeicher

Beide Wege nutzen denselben lokalen IndexedDB-Speicher (`datenLesen`/`schreiben` in `speicher.svelte.ts`); der Dateimodus ist kein zweiter Speicher, sondern eine Bedienform. Unterschiede, soweit unterstützt und geprüft: `dateiModus` ist eine Einstellung und reist in der Datei mit; `DateiMerk` (Fingerabdruck, Zeitpunkt, Art) liegt nur in `localStorage` (`dateimodus.ts`) und wird nicht abgeglichen. Beim Export im Dateimodus wird `zugaenge` aus dem Schnappschuss entfernt und gelangt nie im Klartext in eine Datei; verschlüsselte Sicherungen enthalten die Zugangsdaten dagegen verschlüsselt. Eine Datei wird nur über `DateiEinspielen`/`SicherungKarte` übernommen, der vorhandene Stand bleibt als „vorher“-Stand erhalten. Ohne HTTPS ist die Datei unverschlüsselt; die Oberfläche weist darauf hin. Ein Server-Abgleich ist im Dateimodus nicht aktiv; die Wege lassen sich in `/mehr#daten` nur nach „Trennen“ wechseln.

## Grenzen der Prüfung

- Nur Chromium auf Linux, kein echter iPad-/Safari-Lauf, kein Firefox, keine echte Schule, kein echter WebUntis-Abruf und keine echten Nutzerkonten. WebUntis-Aufrufe wurden auf lokale Fehlerantworten umgeleitet.
- Zeitmessungen der Lastprobe sind lokale Linux-Messungen (Median 14,6–14,8 ms, Maximum 17,7–18,0 ms), keine iPad-/Gesamtlaufzeit.
- Die `build-test`-Fälle nutzen den vorhandenen Testhaken `window.__leo` nur zur Zustandsprüfung; die Sichtschutzfälle T3 laufen ausschließlich gegen den Produktionsbuild `build/`.
- Screenshots liegen nur für die beanstandeten Sichtschutzansichten und die 0-%-Zeugnisliste bei; vollständige Sicherungen und Rohprotokolle sind bewusst nicht im Repo.
- Die Altbefunde außerhalb des engen QA-3-Auftrags (insbesondere DS-01 bis DS-13, DS-16 bis DS-18, DS-20 bis DS-23) wurden nicht neu aufgerollt; DS-14 und DS-15 wurden ergänzend nachgestellt. Die fachliche OSZ-Entscheidung O-01 und QA-05 O-02 bleiben offen.

## Verbleibende Entscheidungen

1. **Sichtschutz:** Soll die Verdeckung rein optisch bleiben oder bei aktiver Projektion eine echte Ausblendung/Textentfernung und Sperre von Dialogen, Tooltips und Toasts erzwingen? Die Befunde S-01 bis S-05 sind unabhängig davon Fehler gegen das dokumentierte Verhalten.
2. **QA-02-Konflikte:** Felder derselben Person und Löschungen benötigen eine festgelegte Konfliktregel mit sichtbarer Entscheidung oder Automatik; die bisherige Ganzsatz-LWW verliert still.
3. **DS-09/DS-19/DS-14/DS-15 und QA-03/04:** gemeinsamer Stichtag und gemeinsame Basisvalidierung für Tabelle, Profil, Vergleich, Bericht und Export festlegen; Teilstunden und gemischte Quellen ausdrücklich regeln.
4. **OSZ mündlich 2,5:** 70 % (App/Anker) oder 69 % (Mitte der Stufenzentren) fachlich festlegen und dokumentieren.
5. **QA-05:** Unterschiedliche Vertrauensregeln zwischen Klassenbuchliste und Gesprächsbericht entweder erklären oder vereinheitlichen.
