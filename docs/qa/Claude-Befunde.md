# QA 1 · Bedienbarkeit und Layout (Claude)

Bestandsaufnahme, keine Produktänderung. Kennungen CL-01 ff. Referenz `2736ced1bf396ccd2ee3d0a0e74698cb76ede471` (Merge PR #194). Der Branch `qa1/claude-bedienung` geht von genau diesem Stand aus, `main` war zum Prüfzeitpunkt (16.12.2026) identisch. Abweichungen zum neueren Stand: keine, es gibt keinen neueren Stand.

## 1. Umgebung und Läufe

| Punkt | Wert |
|---|---|
| Betriebssystem | Linux 6.18 (x86_64), Container, keine Windows- oder Apple-Hardware |
| Node / npm | 22.23.5 / 10.9.9 |
| Browser | Chromium (Playwright 1.63.0, Build 1243), headless. Kein Safari, kein Firefox, kein echtes iPad |
| Daten | `docs/testfaelle/fantasie-sicherung.json` (erfunden), dazu ein erfundener Klassenleitungsfall (28 Personen, lange Namen, siehe `docs/qa/claude/lib.mjs`). Temporäre Browserprofile, `/abgleich`, WebUntis und Ferien-API per Route mit 503 abgeblockt |
| Sprache und Zeit | de-DE, Europe/Berlin. Ein erster Lauf in en-US hat Datumsfelder als `mm/dd/yyyy` gezeigt, das ist Browser-, nicht App-Verhalten |
| Eingabe | Maus für Desktop-Größen, Touch-Emulation (`hasTouch`, Skalierung 2) für iPad. Echte Touch-Gesten, Bildschirmtastatur und Apple Pencil: ungeprüft |

Befehle und Ergebnisse (je einmal, keine Wiederholung nötig):

| Befehl | Ergebnis |
|---|---|
| `npm ci` | erfolgreich |
| `npm run build` | erfolgreich (adapter-static) |
| `npm run rundgang` | 183 Seitenaufrufe, 0 Fehler, 0 Hinweise (3 min 55 s). Das enthält den Klassenleitungsfall und die axe-Prüfung (WCAG 2 A/AA, PC) |
| `node tests/methodenkarten.mjs` | grün (Stationen, Gruppenpuzzle, Rollen, leere Methode, Abbruch, Druckansicht) |
| `node tests/interaktivfuehrung.mjs` | grün (die Projektnotizen nannten ihn am 15.12. auf main rot, hier nicht reproduziert) |
| eigene Läufe `docs/qa/claude/*.mjs` | siehe README dort. Wiederholungen: Klassenleitung dreimal mit unterschiedlichen Fehlzeitmustern (Ergebnis in CL-07), Dialogprüfung zweimal (erster Lauf mit zu breitem Dialog-Selektor, zweiter bereinigt, Werte in CL-04 stammen aus dem zweiten) |

Nicht ausgeführt: `npm test` und `npm run check` (nicht Teil des Auftrags, kein Code geändert).

## 2. Gerätematrix

Windows 125 % und 150 % sind **simuliert** durch die effektive CSS-Breite (1920 geteilt durch 1,25 = 1536 × 864, durch 1,5 = 1280 × 720, Skalierung 1). Echte Windows-Skalierung (Schriftglättung, Systemschrift, Zoom des Browsers) ungeprüft. Alle iPad-Ansichten sind **Emulation** (Chromium, Touch, Skalierung 2), kein physisches Gerät.

| Ansicht | Art | Überlauf der Seite | Kernwege | Bemerkung |
|---|---|---|---|---|
| 768 × 1024 | Emulation, Touch | keiner auf 13 Seiten | bestanden | Stundenkopf scrollt seitlich (CL-19), Zielgrößen (CL-12) |
| 1024 × 768 | Emulation, Touch | keiner | bestanden | wie oben, detaillierte Wege komplett durchgespielt (Klassenleitung, Planung, Notenbuch) |
| 1366 × 768 | Desktop | keiner | bestanden | Heute zeigt den Hauptknopf „Live-Stunde öffnen“ ohne Scrollen |
| 1920 × 1080 | Desktop | keiner | bestanden | alle Detailwege durchgespielt |
| 1536 × 864 (125 %) | simuliert | keiner | bestanden | |
| 1280 × 720 (150 %) | simuliert | keiner | bestanden | Heute 978 px hoch, Hauptknopf liegt bei y≈690, also knapp sichtbar |
| 2560 × 1440 | Desktop | keiner | bestanden | Inhalt bleibt links, CL-11 |
| 3840 × 2160 | Desktop | keiner | bestanden | CL-11. Echte 4K-Monitore laufen unter Windows meist mit 150 bis 200 %, dort wirkt es wie 1920 bis 2560 |
| Smartphone | nicht geprüft | | ungeprüft | Auftrag: zuletzt. Nur über den vorhandenen Rundgang bei 390 × 844 (kein Überlauf, 0 Fehler) |

Messung je Seite und Größe: `docs/qa/claude/sweep.mjs`. Ergebnis zu kleinen Zielen (unter 44 px Höhe oder Breite bei Touch, unter 24 px bei Maus) sind in CL-12 zusammengefasst, auf allen Desktop-Größen sind es höchstens 12 Elemente auf Heute und 6 auf Klassen, sonst 0.

## 3. Ergebnis in Kürze

Es gibt keinen P0 und keinen P1 aus meiner Sicht (Berechnungen sind nicht mein Schwerpunkt, CL-10 ist als Risiko an die Berechnungsprüfung übergeben). Wichtigste Befunde:

1. **CL-04 (P2, reproduziert):** Vier Dialoge im Notenbuch und in der Stunde (Neue Leistung, Profil und Gewichte, Leistungsdetail, Schülerkarte) nehmen den Fokus nicht auf, schließen nicht mit Escape und lassen Tab in die Seite dahinter laufen.
2. **CL-02 (P2, reproduziert):** Vom Kalender zu Woche oder Tag geht das Datum verloren. Umgekehrt (Stundenplan zu Kalender) bleibt es erhalten.
3. **CL-01 (P2, reproduziert):** „Woche“ heißt an vier Stellen etwas anderes.
4. **CL-05 (P2, reproduziert):** Eine fällige Wiedervorlage aus dem Gesprächsbericht taucht nirgends außerhalb der Klassenleitungsseite auf, auch nicht unter „Zu erledigen“ auf Heute.
5. **CL-07 (P2, reproduziert):** Ein einziger doppelter Fehlzeiteintrag schaltet Verteilung und Zeitvergleich der ganzen Klasse ab, der Hinweis nennt keine Ursache.
6. **CL-09 (P2, reproduziert):** Der Zeitstrahl der Klassenplanung scrollt seitlich ohne sichtbaren Hinweis, Blöcke 43 bis 54 sind verdeckt, während rechts daneben mehr als die Hälfte des Fensters leer bleibt.

Frage zur Klassenleitung (Abschnitt 6): Eine Unterteilung in Übersicht, Fehlzeiten, Statistik und Organisation löst von den gefundenen Problemen nur einen Teil. Entscheidung offen (OP-1).

## 4. Befunde

Prioritäten wie im Auftrag. Alle Dateistellen beziehen sich auf den Referenzstand. Bilder liegen in `docs/qa/bilder-claude/`, Markierung rot, Originalauflösung des jeweiligen Fensters (iPad: Skalierung 2, also doppelte Pixelzahl).

### 4.1 Reproduzierte Fehler und Bedienprobleme

#### CL-01 · P2 · „Woche“ bedeutet an vier Stellen etwas anderes
- **Ansicht:** Heute, Stundenplan, Planung, Klassenplanung.
- **Stelle:** `app/src/routes/+page.svelte:346` (Link `/woche`), `app/src/lib/ui/PlanAnsichten.svelte:29`, Planung-Reiter in `app/src/routes/planung/+page.svelte`, Klassenreiter `app/src/routes/planung/[id]/+page.svelte:195`.
- **Ausgangsdaten:** Fantasiesicherung.
- **Schritte:** Heute öffnen, oben rechts „Woche“ wählen. Dann Stundenplan, Reiter „Woche“. Dann Planung, Reiter „Woche“. Dann eine Klasse in der Planung, Reiter „Woche“.
- **Soll:** Gleiches Wort, gleiches Ziel, oder verschiedene Wörter für verschiedene Ziele.
- **Ist:** Heute: Wochenrückblick (was erfasst wurde). Stundenplan: Wochenraster. Planung: Vorbereitung aller Klassen. Klassenplanung: Vorbereitung dieser Klasse. Der Link auf Heute erklärt sich nur über ein `title`-Attribut, das auf Touch nicht erscheint.
- **Auswirkung:** Falsche Erwartung beim ersten Klick, ein Umweg bis zum richtigen Ziel (1 bis 2 Klicks), wenig riskant.
- **Kleinste Korrektur:** Die Heute-Schaltfläche in „Rückblick“ (oder „Wochenrückblick“) umbenennen, der Planungsreiter „Woche“ in „Vorbereitung“. Stundenplan-Reiter bleibt „Woche“. Keine neuen Untertitel.
- **Regressionstest:** Playwright: auf Heute `a[href="/woche"]` hat den sichtbaren Text „Rückblick“, und die vier Beschriftungen sind paarweise verschieden (`new Set(texte).size === 4`).
- **Bilder:** `CL-01-heute-woche-fhd.png`, `CL-01-stundenplan-woche-ipad.png`, `CL-01-planung-woche-lap.png`.

#### CL-02 · P2 · Kalender zu Woche oder Tag verliert das Datum
- **Ansicht:** Stundenplan, Kalender.
- **Stelle:** `app/src/lib/ui/PlanAnsichten.svelte:29`: nur der Kalender-Link bekommt `?tag=`, Woche und Tag werden als `/stundenplan?ansicht=…` ohne Datum verlinkt.
- **Schritte:** `/stundenplan`, Reiter Tag, „Mo 14.“, „Nächste Woche“ (jetzt Mo 21.12.), Reiter Kalender (URL `/kalender?tag=2026-12-21`, korrekt), Reiter Woche.
- **Soll:** Woche zeigt KW 52 (14. bis 18.12. wäre KW 51), mindestens dieselbe Woche wie der gewählte Tag.
- **Ist:** URL `/stundenplan?ansicht=woche`, Anzeige „KW 51 · 14.12. bis 18.12.“. Das erste Stundenfeld ist dann Mo 14.12., also nicht das gewählte Datum.
- **Auswirkung:** Wer im Kalender eine Woche in der Zukunft angesehen hat und zur Wochenansicht wechselt, landet wieder in der aktuellen Woche (ein bis drei Klicks Umweg). Die Rückkehr aus einer Stunde per Browser-Zurück bewahrt die Woche, nur der Reiterwechsel verliert sie.
- **Kleinste Korrektur:** In `PlanAnsichten.svelte` das Datum an alle drei Links hängen und im Stundenplan `tag` auslesen.
- **Regressionstest:** `/kalender?tag=2026-12-21`, Reiter Woche anklicken, erwartet Text „KW 52“.
- **Bilder:** `CL-02-kalender-21-12-lap.png`, `CL-02-woche-danach-lap.png`. Gegenprobe zweite Breite: das Verhalten kommt aus der Verlinkung, nicht aus der Größe (iPad 1024 gleich, Lauf `fluss-heute.mjs` bei 1920 und Verhalten im Code identisch).

#### CL-03 · P2 · Eine Stunde aus dem Stundenplan markiert in der Navigation „Heute“, kein Weg zurück
- **Stelle:** `app/src/routes/+layout.svelte:203` (`aktiv(href)`), Stundenseite `app/src/routes/stunde/[id]/+page.svelte`.
- **Schritte:** `/stundenplan`, Reiter Woche, erste Stunde (Mo 14.12., 08:00) anklicken.
- **Soll:** Orientierung bleibt Stundenplan oder ein sichtbares „Zurück zum Stundenplan“.
- **Ist:** URL `/stunde/f-fos11e?datum=2026-12-14&beginn=08%3A00`, Navigation links hebt „Heute“ hervor, auf der Seite gibt es keinen Zurück-Link (0 Treffer für „Zurück“ oder „‹“). Nur der Browser-Zurück führt zur selben Woche. Die Stunde ist ein Nachtrag (14.12.), das Etikett „Nachtrag“ steht klein im Kopf.
- **Auswirkung:** Auf dem iPad ohne Browserleiste (installierte App) bleibt nur der Navigationspunkt „Stundenplan“, der den Tag und die Woche zurücksetzt. Klasse und Datum bleiben in der Stunde selbst erhalten.
- **Kleinste Korrektur:** `aktiv()` für `/stunde/` nach Herkunft (Parameter `von=stundenplan`) hervorheben, oder einen Rücklink im Seitenkopf der Stunde.
- **Regressionstest:** Stunde aus dem Stundenplan öffnen, erwartet `a[aria-current]` mit Text „Stundenplan“ oder einen Link „Stundenplan“ im Seitenkopf.
- **Bilder:** `CL-03-stunde-nav-lap.png`, `CL-03-stunde-nav-ipad.png`.

#### CL-04 · P2 · Dialoge im Notenbuch und in der Stunde sind für Tastatur und Bildschirmleser nicht modal
- **Stelle:** Muster: `app/src/routes/kurs/[id]/+page.svelte:650-653` (`<div class="hintergrund" role="presentation" onclick=…>` mit `role="dialog" aria-modal="true"`, aber ohne Tastatur- und Fokusbehandlung).
- **Ausgangsdaten:** Fantasiesicherung, 1FOS 26-2 Englisch.
- **Schritte:** `/kurs/f-fos11e`, Knopf „+ Leistung“ mit Tab fokussieren, Enter. Dann Escape. Gleiches für „Profil“, Spaltenkopf „Klausur 1“, und in `/stunde/…` die Schülerkarte („Kerem Yıldız“). Ablauf: `docs/qa/claude/dialoge.mjs`.
- **Soll:** Fokus wandert in den Dialog, Tab bleibt darin, Escape schließt, der Fokus kehrt zum Auslöser zurück.
- **Ist (zweiter Lauf, je 1 Messung):**

  | Auslöser | Fokus im Dialog | Escape schließt | Tab verlässt Dialog |
  |---|---|---|---|
  | + Leistung | nein | nein | 10 von 10 |
  | Profil | nein | nein | 10 von 10 |
  | Klausur 1 (Spalte) | nein | nein | 10 von 10 |
  | Schülerkarte | nein | nein | 10 von 10 |
  | Suche (Strg+K) | ja | ja, Fokus danach auf `body` statt Auslöser | 0 von 10 |
  | Aus Datei importieren (Interaktiv) | ja | ja, Fokus zurück | 3 von 10 |
  | Gesprächsbericht, Klassenzugehörigkeit | nativer Dialog, schließt, Fokus kehrt zurück | ja | |

- **Auswirkung:** Mit Maus oder Finger unauffällig (Klick auf den Hintergrund schließt). Für Tastaturnutzer und Bildschirmleser ist der Dialog nicht bedienbar, ohne in die Seite dahinter zu tippen. Das Eingabefeld „Name“ im Leistungsdialog bekommt keinen Fokus, die Tastatur öffnet am iPad also nicht von selbst.
- **Kleinste Korrektur:** Gemeinsamen Dialograhmen auf das native `<dialog>` mit `showModal()` umstellen (so wie Gesprächsbericht) oder Fokus setzen, Escape und Tab-Falle in den vier Stellen nachziehen.
- **Regressionstest:** Je Dialog: Auslöser per Tastatur öffnen, `document.activeElement` liegt im Dialog, `Escape` schließt, `activeElement` ist der Auslöser. Als Erweiterung von `tests/rundgang.mjs` für die vier Stellen.
- **Bild:** `CL-04-leistung-nach-escape-lap.png` (Dialog offen nach Escape, Auslöser mit Fokus rot markiert).
- **Grenze:** Verhalten mit VoiceOver auf iPad ungeprüft.

#### CL-05 · P2 · Fällige Wiedervorlage erscheint nur in der Klassenleitung
- **Stelle:** `app/src/routes/klassenleitung/+page.svelte:346-355` (Karte „Wiedervorlagen im Halbjahr“, Pille „Fällig · …“). In `routes/+page.svelte` (Heute) kommt kein Zugriff auf Gespräche vor.
- **Schritte:** Klassenleitungsfall, Schüler:in wählen, Gesprächsbericht, Wiedervorlage = heute, „Gespräch speichern“ (Rückmeldung „Gespräch gespeichert“ erscheint unten). Heute öffnen, „Alle zeigen“ anklicken.
- **Soll:** Fällige Wiedervorlagen erscheinen unter „Zu erledigen“, wie Nachschreiben oder Korrekturfristen.
- **Ist:** Heute enthält weder „Wiedervorlage“ noch „Fällig“ noch den Namen. Auch Klassen enthält nichts. Die Pille steht auf der Klassenleitungsseite zwischen den Aufklappern.
- **Auswirkung:** Die Wiedervorlage erfüllt ihren Zweck nur, wenn man die Klassenleitungsseite von sich aus öffnet. Vergessene Gespräche sind das wahrscheinliche Ergebnis. Der Gesprächsbericht sagt nur, dass sie „auf dem Ausdruck“ steht.
- **Kleinste Korrektur:** Fällige Wiedervorlagen als Zeile unter „Zu erledigen“ (wie „Eintragen“ bei Klausuren) mit Sprung zur Person.
- **Regressionstest:** Gespräch mit Wiedervorlage heute speichern, `/` laden, erwartet Zeile mit Namen unter „Zu erledigen“.
- **Bilder:** `CL-05-wiedervorlage-klassenleitung-fhd.png`, `CL-05-heute-ohne-wiedervorlage-fhd.png`.
- **Produktentscheidung:** Ob Heute dafür der richtige Ort ist, bleibt offen (OP-2).

#### CL-07 · P2 · Ein doppelter Fehlzeiteintrag schaltet die Verteilung der ganzen Klasse ab
- **Stelle:** `app/src/lib/klassenvergleich.ts:14-17` gibt `null` zurück, `app/src/routes/klassenleitung/+page.svelte:372-376` zeigt dann nur: „Für die Verteilung und den Zeitvergleich werden eine vollständige Klassenliste und ein eindeutiger Stundenplan mit passenden Fehlzeiten benötigt.“ Auslöser im Test: **ein** doppelter Eintrag (gleiche Person, gleiche Stunde, `docs/qa/claude/doppelt-fehlzeit.mjs`). Der Zusammenhang ist reproduziert (derselbe Fall ohne Doppelung zeigt die Verteilung), die genaue Zeile im Code, die ablehnt, habe ich nicht gesucht.
- **Soll:** Der Hinweis nennt die Ursache („1 doppelter Eintrag bei X, Stunde Y“) oder der Eintrag wird einmal gezählt.
- **Ist:** Die Karte „Fehlquote im Halbjahr“ und „Veränderung“ fehlen komplett, Tabelle und Kennzahlen bleiben. Der Hinweis ist ein Satz mit drei Bedingungen, ohne zu sagen, welche fehlt.
- **Auswirkung:** Genau die Auswertung, die Fehlzeitenserien und Anstieg sichtbar macht, verschwindet bei einem Datenfehler im Import, ohne Ausweg für die Lehrkraft.
- **Kleinste Korrektur:** Ursache benennen (welche der drei Bedingungen), oder doppelte Zeilen vor dem Vergleich zusammenführen.
- **Regressionstest:** Klassenleitungsfall mit einer doppelten Fehlzeit laden: erwartet entweder Verteilung sichtbar oder Hinweis mit Personenname.
- **Bilder:** `CL-07-hinweis-ohne-ursache-fhd.png`, `CL-07-hinweis-ohne-ursache-ipad.png`.
- **Hinweis für Codex:** Datenfluss selbst ist nicht mein Prüfgegenstand.

#### CL-09 · P2 · Zeitstrahl scrollt seitlich ohne Hinweis, daneben bleibt Platz ungenutzt
- **Stelle:** `app/src/lib/ui/ZeitStrahl.svelte:193` (`.gantt { overflow-x: auto }`), Seitenbreite `app/src/routes/planung/[id]/+page.svelte:477` (`max-width: 1200px`).
- **Schritte:** `/planung/f-fos11e` bei 1920 × 1080.
- **Soll:** Der ganze Halbjahreszeitraum ist sichtbar oder ein Scrollhinweis ist erkennbar.
- **Ist:** Sichtbar 1084 px, Inhalt 1322 px. Sichtbar sind Block 1 bis 42 und Dezember, Block 43 bis 54 und der Januar fehlen. Die Seite endet bei x≈1260, rechts sind 660 px (FHD) und 2580 px (UHD) leer. Auf iPad hoch sind 600 von 1322 px sichtbar. Die Spalte „Reihe“ kürzt Namen („Unit 2 · Digital l…“).
- **Auswirkung:** Die zukünftigen Blöcke sind unauffindbar, solange man nicht seitlich scrollt (auf dem iPad sind Überlagerungs-Scrollbalken unsichtbar). Die rote Zeile „passt nicht mehr ins Halbjahr“ steht lose unter der Tabelle.
- **Kleinste Korrektur:** Maximale Seitenbreite für diese Seite anheben oder den Zeitstrahl über die volle Breite führen, und beim Laden auf „heute“ scrollen.
- **Regressionstest:** Bei 1920 × 1080 `gantt.scrollWidth <= gantt.clientWidth + 2`, oder erwartet einen sichtbaren Scrollhinweis.
- **Bilder:** `CL-09-zeitstrahl-fhd.png`, `CL-09-zeitstrahl-uhd.png`, `CL-09-zeitstrahl-ipadh.png`.

#### CL-12 · P2 · Touch-Ziele unter 44 px bei häufigen Textlinks (iPad)
- **Ansicht:** Heute und Klassen bei 1024 × 768 und 768 × 1024 (Touch, Skalierung 2).
- **Messung:** Heute 12 Elemente unter 44 px, davon 11 Textlinks mit 15 px Höhe („in der Stunde kontrollieren ›“, „Planung“, „1 bereit“, „Teststunde“). Klassen: 6 Verweise „1 Nachschreiber ohne …“ mit 21 px. Auswertung: „‹ Klassen“ 17 px, Klassenlinks 17 bis 34 px. Stundenplan und Kalender: Pfeile 40 × 44 (knapp). Auf Desktop-Größen mit Maus ist dasselbe unkritisch (unter 24 px: 12 auf Heute, 6 auf Klassen).
- **Auswirkung:** Fehltipps im Unterricht beim Stehen mit dem iPad, gerade bei „in der Stunde kontrollieren“ (Hausaufgabe) und „Planung“.
- **Kleinste Korrektur:** Mindesthöhe 44 px für Textlinks bei `pointer: coarse` (Innenabstand statt größerer Schrift).
- **Regressionstest:** Bei Touch-Emulation 1024 × 768 darf `main a, main button` auf Heute und Klassen nicht unter 44 px Höhe liegen, Ausnahmen explizit auflisten.
- **Bilder:** `CL-12-touchziele-heute-ipad.png`, `CL-12-touchziele-klassen-ipad.png` (rot: Elemente unter 30 px).

#### CL-19 · P2 · Leiste der Stunde scrollt seitlich (iPad hoch), Aktionen liegen verdeckt
- **Stelle:** `.aktionen` auf `/stunde/…` (Selektor bei der Messung `div.aktionen`).
- **Messung:** 768 × 1024: sichtbar 612, Inhalt 914. 1024 × 768: 868 von 914. Auf Laptop und größer passt es. Der Kopf enthält „Sitzplan | A–Z“, „Antippen für Anwesenheit und Mündlich | Hausaufgaben“, „Noch nicht bewertet 31“, „Nur mündlich“.
- **Auswirkung:** Auf dem iPad hochkant sind „Noch nicht bewertet“ und „Nur mündlich“ nicht sichtbar, und nichts deutet auf weiteren Inhalt hin.
- **Kleinste Korrektur:** Umbruch statt Scrollen, oder selten genutzte Schalter in ein Menü.
- **Regressionstest:** Bei 768 × 1024 `aktionen.scrollWidth <= aktionen.clientWidth`.
- **Bilder:** `CL-19-stunde-aktionen-ipad-hoch.png`, `CL-19-stunde-aktionen-ipad-quer.png`.

### 4.2 Begründete Risiken (nicht eindeutig als Fehler reproduziert)

#### CL-10 · P2 · „Puffer“ und „zu wenig“ in der Planungsübersicht sind schwer zu deuten
- **Stelle:** `app/src/routes/planung/+page.svelte:112`, Berechnung `app/src/routes/planung/[id]/+page.svelte:213-215` und `lib/…` (puffer = Blöcke minus Summe der Reihenlängen, aus dem Code gelesen, nicht nachgerechnet).
- **Ist:** Kachel BKA 24-1: „41 von 54 Blöcken gehalten · 196 zu wenig“. 2FOS 25-1: „40 von 54 gehalten · 54 Puffer“. Beides ergibt sich aus der Summe der angelegten Reihen (Fantasiedaten), steht aber ohne Einheit „geplant“ da. 54 Puffer neben 40 gehaltenen Blöcken liest sich als Widerspruch. Jede der sieben Kacheln trägt zusätzlich dieselbe gelbe Zeile „… der nächsten zwei Wochen noch offen“, so dass keine auffällt.
- **Auswirkung:** Zahlen ohne Bezug; schlimmstenfalls ein falscher Planungsentschluss.
- **Kleinste Korrektur:** „Noch nicht verplant: N Blöcke“ und „Überplant um N Blöcke“, gehaltene Blöcke aus dem Puffer herausrechnen.
- **Regressionstest:** Klasse mit 54 Blöcken, 40 gehalten, keine Reihe: erwartet „14 noch nicht verplant“ statt „54 Puffer“.
- **Übergabe:** Rechenlogik an die Berechnungsprüfung (DeepSeek), hier nur die Anzeige.
- **Bild:** `CL-10-puffer-zu-wenig-fhd.png`.

#### CL-20 · P3 · Safari und iPad: nicht prüfbar, aber konkrete Risikostellen
Bisher fast nur Chromium. Ungeprüft und riskant: `<dialog>`-Verhalten und Fokus (Gesprächsbericht), native Datumsfelder (Format, Auswahl am iPad), Druckdialog für Methodenkarten (`mount()` an `body`, kein `@page`), `overflow-x`-Bereiche ohne sichtbare Scrollbalken (CL-09, CL-19), `position: fixed` „+ Notiz“ bei eingeblendeter Bildschirmtastatur, Dateiauswahl (`input[type=file]`) am iPad. Empfehlung: ein 30-Minuten-Lauf auf einem echten iPad mit den Schritten aus 4.1 (CL-04, CL-09, CL-19).

### 4.3 Feinschliff (P3)

| ID | Befund | Stelle | Kleinste Korrektur | Test | Bild |
|---|---|---|---|---|---|
| CL-06 | Klassenleitung, Kennzahlen: „0 ab 30 %“ in Rot bei Wert 0. „Klassenbucheinträge –“ nimmt ein Viertel der Kachelreihe ein, obwohl nicht abrufbar. „0 Tage“ bei Entschuldigungen: Einheit meint Frist, nicht Anzahl. Verspätungen: leere Wochentagsbalken bei 0. | `routes/klassenleitung/+page.svelte` (Kennzahlen) | Rot nur bei Wert > 0, Kachel „Klassenbuch“ ausblenden, wenn nicht abrufbar | Fall mit 0 Quote: kein roter Text | `CL-06-kennzahlen-fhd.png` |
| CL-08 | Klassenleitung ist bei 28 Personen 2280 px hoch (FHD), mit Klassenzugehörigkeit, zwei Aufklappern, Verteilung, Serien, Tabelle, Klassensprecherwahl und Nachteilsausgleich. Serien („Ganze Fehltage in Folge“, 1 Person) liegen in einem kleinen Aufklapper in der Tabellenkarte. Siehe Abschnitt 6 | | Entscheidung OP-1 | | `CL-08-klassenleitung-anfang-fhd.png`, `CL-08-klassenleitung-ganz-ipad.png` |
| CL-11 | Lesebreite: Inhalt bleibt links und endet bei 2560 und 3840 px bei etwa 1500 px (Heute `max-width: 1500px`, Klassenplanung 1200 px, Klassenleitung 1340 px, Interaktiv 1700 px). Stundenplan nutzt die ganze Breite, das Notenbuch ca. 700 von 2000 Bild-px bei UHD (Tabelle selbst, ohne Platzverlust). „+ Notiz“ sitzt am rechten Fensterrand, weit vom Inhalt. | `routes/+page.svelte:633` u. a. | Einheitliche Maximalbreite oder Zentrierung | UHD: Inhalt ist mittig oder füllt | `CL-11-heute-4k-uhd.png`, `CL-11-klasse-planung-4k-uhd.png`, `CL-11-stundenplan-4k-uhd.png`, `CL-11-notenbuch-4k-uhd.png` |
| CL-13 | Werkzeugkacheln der Stunde zeigen abgeschnittene Untertitel („Ansicht für die Kl…“, „Umfrage, Ja / Nei…“, „Puzzle, Placemat…“, „Inhalt, Hausaufga…“). Überflüssig, da der Titel reicht. | Werkzeugkacheln der Stundenseite (Komponente nicht ermittelt) | Untertitel entfernen | Kein Element mit `text-overflow: ellipsis` in den Kacheln | `CL-13-werkzeug-untertitel-fhd.png` |
| CL-14 | Reiter „Tag“ verspricht „Unterricht und Pausen im Tagesverlauf“, zeigt aber nur Stunden. Die Untertitel der drei Reiter (Woche, Tag, Kalender) sind entbehrlich. | `routes/stundenplan/+page.svelte` | Untertitel streichen | Reiter ohne `small`-Text | `CL-14-tag-pausen-fhd.png` |
| CL-15 | Interaktiv: „Neues Quiz“ und „Neues Leserennen“ öffnen „Quiz-Wettkampf bearbeiten“ und „Leserennen bearbeiten“. Die Liste „Weiteres Format hinzufügen“ ist flach und anders sortiert als die sechs Kategorien der Galerie. „Feedback“ neben „Peer-Feedback“ ohne Erklärung. „Bildmarkierung“ steht unter „Ordnen“, „Textmarkierung“ unter „Lesen & Schreiben“. Alle 32 Kacheln führen zum passenden Editor (siehe 5). | `lib/ui/Sammlung.svelte:217`, `FolgeEditor.svelte:112` | Titel „… erstellen“, Liste nach Kategorien gliedern | Editorüberschrift = Kachelname + „erstellen“ | `CL-15-formatliste-flach-fhd.png`, `CL-15-neues-quiz-bearbeiten-fhd.png` |
| CL-16 | „+ Notiz“ liegt über Inhalt (Stundenblatt: Pfeil in der Zeile „Hausaufgabe“, Knopfreihe „fällt aus / Reihe in Meine Reihen / Drucken / Leeren“ liegt unter der Falz, nur nach Scrollen im Seitenfenster sichtbar). | `lib/ui/Schnellnotiz.svelte` | Abstand unten im Seitenfenster, Knopf einklappen | FAB überlappt kein `button` im Stundenblatt | `CL-16-notiz-ueber-stundenblatt-fhd.png` |
| CL-17 | „Karten drucken“ ist nach 7 Klicks erreicht: Planung, Stunde, Methode, Kachel, Details ergänzen, Karten drucken, Drucken. Ohne Erklärung nicht auffindbar. Bewertung als Experteneinschätzung, kein Nutzertest. | Methodenplaner im Stundenblatt (Komponente nicht ermittelt) | „Karten drucken“ neben der gewählten Methode | Klicks ab Stundenblatt ≤ 3 | `CL-17-karten-drucken-verschachtelt-fhd.png` |
| CL-18 | „Anzeigen ▾“ erscheint im ersten Aufklapper der Klassenleitung in Petrol, im zweiten in Schwarz. | `routes/klassenleitung/+page.svelte:340-343` | gleiche Auszeichnung | gleiche `color` | `CL-18-anzeigen-stil-fhd.png` |

## 5. Ablauf-Protokoll (Klicks ab festem Startpunkt)

| Ablauf | Start | Klicks | Umwege / Scrollen | Ergebnis |
|---|---|---|---|---|
| 1 Heute, Woche, Tag, Kalender, Stunde, zurück | `/` | Stundenplan 1, Tag 2, Tag wählen 3, weiter 4, Kalender 5, Woche 6, Stunde 7 | Klasse bleibt, Datum geht vom Kalender zu Woche verloren (CL-02), Stunde ohne Rücklink (CL-03) | bestanden mit Mängeln |
| 2 Reihe, Fähigkeit, Klausur, Methode, Karten | `/planung/f-fos11e` | Fähigkeit: 1 Klick, Freitextfeld „z. B. Mediation“ | Methode erst über Planung, Woche, Stunde (siehe CL-17) | teilweise geprüft. Klausur planen/verschieben nur über den vorhandenen Test `methodenkarten.mjs` und Sichtprüfung (KA-Block im Zeitstrahl), nicht selbst durchgespielt |
| 3 Interaktiv, 32 Kacheln, Galerie, Export/Import | `/planung?reiter=interaktiv` | je Kachel 1 | keine | 32 von 32 Ziele richtig. Galerie, Leserennen, Sammlung, Favoriten, Export und Import erneut nur über die vorhandenen Tests `teilen`, `sammlung`, `galerieformate` (nicht ausgeführt), Gruppensicht Kanban (`ProjektBoard.svelte`) ungeprüft |
| 4 Noten, Mündlich, Nachschreiben | `/kurs/f-fos11e` | + Leistung: Dialog öffnet, Felder Art, Name, Datum, Gewicht, Anlegen | Escape wirkt nicht (CL-04). Zelle ändern: Klick scheitert, solange der Dialog offen ist. „fehlende Leistung“ und Nachschreiben nur gesichtet (`/nachschreiben` listet Personen mit E, UE, ?), Speichern, Abbruch, Orientierung danach ungeprüft |
| 5 Klassenleitung | `/klassenleitung` | Klassenplan 1, Fehlzeiten 2, Serien 3, Person 4, Bericht 5, speichern 8 | 0 Scrollen bis Kennzahlen, 2 Bildschirme bis Tabelle | siehe Abschnitt 6 |
| 6 Leer, lang, groß, Fehler, Tastatur | | | | Erststart: Passwort festlegen, drei Wege (Neu, Server, Datei), danach Onboarding „Womit arbeitest du bisher?“ (5 Optionen), kein Fehler. Leere Seiten nach dem Onboarding ungeprüft. Namen: 31 Personen und Doppelnamen im Notenbuch gut lesbar. Klassenleitung mit 28 Personen und Namen mit 30 Zeichen: Namen umbrechen auf bis zu 3 Zeilen, Zeilen unterschiedlich hoch (P3). Fehlermeldungen: Abgleich ausgeschaltet (503) ergibt keine Seitenfehler, „Nicht abrufbar“ steht in der Klassenbuchkachel |

Klassenleitung, verlangte Funktionen und Fundstellen:

| Gesucht | Fundort | Beurteilung |
|---|---|---|
| Offene Fälle | Kachel „Offene Entschuldigungen“ (nur Anzahl Tage) | Einheit „Tage“ missverständlich (CL-06) |
| Klassenplan | Aufklapper „Stundenplan der Klasse · Fehlzeiten und Verspätungen“ | Titel nennt den Plan nicht zuerst. Beim Öffnen steht „Für diese Woche liegen keine Unterrichtsstunden vor“ und „bitte erneut mit WebUntis abgleichen“ bei veraltetem Stand |
| Steigende Quote | Karte „Veränderung der Fehlquote“, Zeile „Gestiegen 22“ | Der Zeitvergleich „Je vier Unterrichtswochen“ erklärt sich im Text, Zahl 22 von 28 bei meiner erfundenen Reihe |
| Fehlzeitenserie | Aufklapper „Fehlzeiten · Serien, Ferien und Prüfungen“, Kachel „Ganze Fehltage in Folge“ | klein, kollabiert, im Tabellenbereich |
| Zugehörigkeit | Knopf „Klassenzugehörigkeit“ in eigener Karte | Beschreibung „Fehlquoten für das ganze Halbjahr bis zum Abgleich“ erklärt nicht, wofür |
| Gesprächsbericht | Person wählen, Knopf „Gesprächsbericht“ im aufgeklappten Bereich unter der Zeile | Dialog gut (Vorschau, Notizen mitdrucken, Escape, Fokus zurück). Datumsfelder je nach Browser-Sprache |
| Wiedervorlage | Feld im Bericht, Pille auf der Seite | CL-05 |

## 6. Klassenleitung: Unterteilung in Übersicht, Fehlzeiten, Statistik, Organisation

Was ohne Erklärung missverständlich ist: die Überschrift „Fehlzeiten der Klasse · Tagesmuster, Verlauf und Fächer“ neben „Stundenplan der Klasse · Fehlzeiten und Verspätungen“ (beide enthalten Fehlzeiten, der erste aber den Klassenplan), „Klassenzugehörigkeit“ ohne Erklärung, „0 Tage“ und „0 ab 30 %“ (CL-06), „Klassenbucheinträge –“.

Was die Unterteilung löst: Seitenlänge (2280 px bei 28 Personen), Nähe von Klassensprecherwahl und Nachteilsausgleich (gehören nicht zu Fehlzeiten, schieben aber die Tabelle nach unten), die versteckten Serien. Was sie nicht löst: CL-07 (Ursache des fehlenden Zeitvergleichs), CL-05 (Wiedervorlage nur dort sichtbar), die gleichen Begriffe „Fehlzeiten“ in zwei Titeln. Drei von vier Bereichen hätten bei meinem Fall weniger als einen Bildschirm Inhalt (Organisation, Übersicht), die Statistik wäre der einzige lange. **Offene Produktentscheidung OP-1**, keine vorgegebene Lösung umgesetzt.

## 7. Prüfpunkte

| Prüfpunkt | Status | Grund |
|---|---|---|
| Build, Rundgang, Methodenkarten, Interaktivführung | bestanden | siehe 1 |
| Überlauf aller Hauptseiten, 8 Größen | bestanden | `sweep.mjs`, kein Seitenüberlauf |
| Primäre Aktion ohne Scrollen (Heute, ab 1280 × 720) | bestanden | |
| Heute → Stunde → zurück | fehlgeschlagen (Orientierung) | CL-02, CL-03 |
| Alle 32 Interaktiv-Kacheln und Ziele | bestanden | 32 von 32, Namensabweichung CL-15 |
| Galerie, Leserennen, Sammlung, Export, Import | ungeprüft | nur vorhandene Tests (nicht ausgeführt), eigener Durchlauf fehlt |
| Galerie und Kanban aus Gruppensicht | ungeprüft | Zeitbudget |
| Klausur planen und verschieben | ungeprüft | nur Sichtprüfung des KA-Blocks |
| Mündlich erfassen, Abbruch, Rückmeldung | teilweise | Dialog öffnen/schließen geprüft, Speichern und Orientierung danach nicht |
| Nachschreiben | teilweise | Seite gesichtet (E, UE, ? je Person, Mailvorlagen), kein Durchlauf |
| Klassenleitung gefüllt | bestanden mit Mängeln | CL-05 bis CL-08 |
| Leere Listen | teilweise | Erststart ja, leere Hauptseiten nicht |
| Sehr lange Namen, große Klassen | bestanden | 28 und 31 Personen, 30-Zeichen-Namen |
| Tastatur, Fokus, Escape | fehlgeschlagen | CL-04 |
| Touch-Ziele | fehlgeschlagen | CL-12 (nur Emulation) |
| Kontrast | ungeprüft | nur axe im Rundgang (WCAG A/AA, PC, 0 Verstöße). Manuelle Prüfung kleiner heller Hilfetexte fehlt |
| Bildschirmtastatur, Stift, VoiceOver | ungeprüft | nicht emulierbar |
| Windows 125 %/150 % echt | ungeprüft | simuliert, nur CSS-Breite |
| Safari, Firefox | ungeprüft | nur Chromium vorhanden (CL-20) |
| Smartphone | ungeprüft | laut Auftrag zuletzt, nur Rundgang |

## 8. Offene Produktentscheidungen

- **OP-1:** Soll die Klassenleitungsseite unterteilt werden (siehe 6)? Meine Einschätzung: Klassensprecherwahl und Nachteilsausgleich zuerst aus dem Weg räumen, Serien sichtbarer machen, dann neu bewerten.
- **OP-2:** Soll Heute fällige Wiedervorlagen zeigen (CL-05)?
- **OP-3:** Einheitliche Seitenbreite für große Bildschirme (CL-11) oder bewusst unterschiedlich?

## 9. Unsicherheiten

Alle Messwerte stammen aus Chromium auf Linux. iPad-Befunde sind Emulation, die Wirkung echter Touch-Gesten, Bildschirmtastatur und Scrollbalken-Verhalten unter Safari kann abweichen (CL-09, CL-19 sind dort eher schlimmer, weil Scrollbalken fehlen). Die Fantasiedaten entsprechen nicht der Schule, besonders bei CL-10 und CL-07. Der Klassenleitungsfall ist selbstgebaut (angelehnt an `tests/rundgang.mjs`), echte WebUntis-Daten wurden nicht verwendet. Datums-Beobachtungen hängen vom Prüfdatum 16.12.2026 ab (Weihnachtsferien ab 21.12.).
