# Modul Halbjahresende (E143)

Stand: Entwurf 30.11.2026, Test durch Konstantin offen. Gebraucht im Januar 2027.

## Wozu

Am Halbjahresende muss jede Lehrkraft für jede Klasse die Endnoten festlegen, sie in die Excel der Schule übertragen und danach mit leerem Notenbuch ins neue Halbjahr gehen, ohne das alte zu verlieren. L.E.O. führt durch diese drei Schritte.

## Wo es auftaucht

- **Klassen:** Knopf „Halbjahresende“ oben, unten unauffällig „Früher: … · Archiv öffnen“.
- **Notenbuch einer Klasse:** Pillen „Notenschluss“ und „Archiv 1. Hj. …“.
- **Heute:** ab 21 Tage vor dem Notenschluss ein offener Punkt „Notenschluss in N Tagen: x von y Klassen noch offen“.
- Kernmodul, nicht abschaltbar (gehört zum Notenbuch).

## 1. Notenschluss je Klasse (`/halbjahr/[id]`)

- Datum des Notenschlusses trägt die Lehrkraft unter Halbjahresende ein (kein Standard). Ohne Datum gibt es keinen Hinweis auf Heute.
- Liste aller Schüler mit Filter Alle / Offen / Klären. Je Schüler: Gesamtnote mit Rechenweg (bisheriger Rechenkern, Klausuren : AT/Sonstige fest 50:50), Vorschlag, Fehlzeitenquote.
- Notentasten setzen die Endnote und springen zum nächsten offenen Schüler. Tastatur: ↑/↓, Enter übernimmt den Vorschlag.
- **„n eindeutige übernehmen“** nur für Schüler mit genau einem Vorschlag, mindestens einer Klausurnote, ohne offenes Nachschreiben, ohne leere Zellen und ohne Sterne. Alle anderen stehen unter „Klären“ mit dem Grund.
- Spalten, in denen noch niemand einen Eintrag hat (z. B. Klausur 2 noch nicht geschrieben), zählen nicht als „fehlt“, die Übersicht weist sie als „ganz leer“ aus.
- **30-%-Regel:** über 30 % Fehlzeiten (auch entschuldigt, Verspätungen zählen nicht) erscheint „N möglich (Konferenz)“. Nur in FOS- und KA-Klassen (E134); KA wird am Klassennamen erkannt, je Klasse umschaltbar. Den Schalter „Konferenz hat N beschlossen“ setzt die Lehrkraft; L.E.O. setzt nie von sich aus N.
- Die Endnote des Vorhalbjahres steht beim Festlegen als Richtwert (N19).

## 2. Zeugnisliste

- Reiter „Zeugnisliste“ im Notenschluss und im Archiv.
- Reihenfolge Nachname oder Vorname (wird gemerkt).
- **Nur Noten kopieren:** die Noten untereinander, passend für eine vorhandene Notenspalte in Excel.
- **Ganze Tabelle kopieren:** Nr., Nachname, Vorname, Note/Punkte, Fehlzeiten, Hinweis, Tabulator-getrennt.
- **Drucken:** schlichte Liste mit Stand.
- Fehlt eine Endnote, bleibt die Zelle leer, die Liste warnt vorher.
- Name antippen öffnet die Schülerkarte als Kachel über der Liste (Gesamt, Endnote, Fehlzeiten, Hinweis, Rechenweg; ↑/↓ blättert, Esc schließt) mit Weg zur ganzen Schülerkarte. Auch im Archiv.
- Nur für die eigene Lehrkraft (E29).
- **Ansicht „Schul-Excel“ (E170):** Notentabelle der Schule für die Klasse wählen (wird nur im Gerät gelesen). L.E.O. zeigt die Noten in der Reihenfolge der Zeilen 4–43, mit Blatt (Fach) und Halbjahr der Ausbildung zur Wahl. „Für Schul-Excel kopieren“ füllt ab der angezeigten Zelle (z. B. D4) die Spalten „Note“ und „min.70%“ (N laut Konferenz). Fehlende oder fremde Namen und unpassende Werte werden angezeigt. Code: `lib/schulexcel.ts`.

## 3. Halbjahr wechseln

- Je Klasse **Weiterführen** (neues Halbjahr) oder **Beenden** (Klasse verschwindet aus Heute, Klassen, Stundenplan, Suche). Vorschlag: im 2. Halbjahr beenden, sonst beenden nur, wenn WebUntis im nächsten Halbjahr keine Stunden hat.
- Warnung, wenn noch Endnoten fehlen. Bestätigen mit zweimal Tippen, kein Dialog.
- Vorher legt L.E.O. einen Sicherungsstand an. Rückgängig geht, solange im neuen Halbjahr noch keine Note steht.
- Neues Halbjahr: Leistungen Klausur 1, Klausur 2 und, falls die Klasse sie hatte, Monatsnoten; Gewichte bleiben.
- Das alte Halbjahr liegt im **Archiv** nur zum Lesen: Notenbuch, Rechenweg je Schüler, Zeugnisliste. Beendete Klassen lassen sich zurückholen.
- Smileys, Fehlzeiten, Verspätungen und Notizen hängen am Schüler und bleiben sichtbar.

## 4. Konferenzvorbereitung (E144, Backlog P4)

Nur FOS- und KA-Klassen (E134), je Klasse umschaltbar. Erreichbar über Halbjahresende › „Konferenz“, über den Punkt „über 30 %“ auf der Klassenkarte und im Notenschluss beim Hinweis „Konferenzblatt ›“.

- **Konferenz** (`/halbjahr/konferenz`): je Klasse eine Karte mit Zahl über 30 % (Namen und Quote), Zahl „knapp“ und Fehltagen ohne E/UE. Oben die nächste Konferenz aus dem Kalender (höchstens acht Wochen voraus).
- **Klasse** (`/halbjahr/konferenz/[id]`): Übersicht nach Quote (Filter Auffällig/Alle), Balken mit 30-%-Strich, Stunden E · UE · offen, Verspätungen, Gesamt, Endnote. Knapp = ab 25 % oder höchstens 4 Fehlstunden Spielraum.
- **Blatt** je Schüler, offen für alle über 30 %, weitere per Antippen (oder `?s=` aus dem Notenschluss):
  - Kacheln: Quote, Stunden nach Status, Verspätungen (zählen nicht), Gesamt und Endnote; Rechenweg der Quote.
  - „Auffällig“, nur beschreibend: Häufung an einem Wochentag (ab 3 und 40 %), Unterrichtstage am Stück (nach WebUntis-Terminen, sonst Stundenplan), Stunden ohne E/UE, fast alles entschuldigt, Monat mit mindestens 50 %.
  - Nach Monat: Fehlstunden E/UE/offen gegen gehaltene Stunden laut WebUntis, Quote je Monat, Verspätungen. Ohne WebUntis-Termine keine Monatsquote.
  - Nach Wochentag (Fehltage, Verspätungen), alle Fehltage mit Status (L = in L.E.O. erfasst), Verspätungen mit Minuten.
  - Leistungen (ohne Monatsnoten) mit Klassenschnitt, Gesamt, Vorhalbjahr; mündlich Smiley-Schnitt je Monat; Notizen aus dem Halbjahr (Druck abschaltbar).
  - Schalter „Konferenz hat N beschlossen“ (derselbe wie im Notenschluss).
- **Drucken:** Übersicht auf Seite 1, danach ein A4-Blatt je Schüler; „Nur dieses drucken“ für ein Blatt. Unten eine Zeile für den Beschluss. „Kurzfassung kopieren“ gibt fünf Zeilen Text für Protokoll oder Mail.
- Nur eigene Daten dieses Fachs (E29). Fehlzeiten aus anderen Fächern kennt L.E.O. nicht (Klassenleitungs-Sicht A3 bleibt offen).
- Logik in `app/src/lib/konferenz.ts`, Tests `app/tests/konferenz.test.ts`, Screenshots `/mnt/project-files/leo/konferenz/`.

## Fehlzeitenquote je Halbjahr

WebUntis liefert als „Halbjahr“ eigentlich das Schuljahr. Die Quote lief deshalb bisher über das ganze Schuljahr. Jetzt gilt das Halbjahr (Grenze 1. Februar, ohne WebUntis 1.8.–31.1. und 1.2.–31.7.). Im Archiv steht die Quote vom Tag des Abschlusses.

## Fremder Rechner

- Bei der Anmeldung (Konto) und unter Mehr: „Fremder Rechner: beim Abmelden alles löschen“.
- Abmelden gleicht erst ab. Warten noch Änderungen, erscheint eine Leiste „Nochmal senden / Trotzdem löschen / Abbrechen“.
- Danach löscht L.E.O. die Datenbanken, den Schlüssel und alle eigenen Einstellungen im Browser und zeigt „Abgemeldet. Auf diesem Rechner ist nichts mehr von L.E.O. gespeichert.“
- Greift auch beim automatischen Sperren nach Inaktivität.

## Daten

- `Kurs.halbjahre[]` (`HalbjahrArchiv`: Leistungen, Zellen, Endnoten, N-Vermerke, Fehlzeiten je Schüler, Gewichte, Profil), `Kurs.archiviert`, `Kurs.nVermerk`, `Kurs.konferenz`.
- `Einstellungen.notenschluss`, `Einstellungen.zeugnisListe`.
- Abgleich: `nVermerk` wird je Schüler zusammengeführt, das Archiv wandert mit der Klasse.
- Logik in `app/src/lib/halbjahr.ts`, Tests in `app/tests/halbjahr.test.ts` (Fantasiedaten).

## Offen und ungetestet

- Konferenzblatt: Druck nur in Chromium geprüft (A4, ein Blatt je Seite), nicht in Safari/iPad-Druck. Schwellen für „knapp“ und „Auffällig“ sind Vorschläge.

- Abgleich mit dem Server beim Abmelden auf fremdem Rechner (wartende Änderungen) nur gedanklich durchgespielt, nicht mit echtem Server getestet.
- Echte WebUntis-Daten (Halbjahresgrenze, Stunden im nächsten Halbjahr) nicht getestet.
- KA-Erkennung am Klassennamen ist eine Vermutung.
- Schul-Excel (E170) nur mit den 7 Vorlagen (fast ohne Namen) und einer nachgebauten Datei getestet; Einfügen in die echte, geschützte xlsm in Excel noch nicht ausprobiert. IBA-Klassen nicht abgedeckt.
- Notenschluss-Datum könnte später aus dem IServ-/WebUntis-Kalender kommen, bisher von Hand.
