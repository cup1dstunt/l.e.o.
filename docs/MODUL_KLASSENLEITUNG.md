# Modul Klassenleitung (E179)

Stand 02.12.2026, Entwurf. Test durch Konstantin offen. Getestet nur mit Fantasiedaten und nachgebauten WebUntis-Antworten, **nicht** gegen das echte WebUntis.

## 1 Ziel

Wer eine Klasse leitet, sieht auf einer eigenen Seite alles, was WebUntis über die **ganze Klasse in allen Fächern** weiß: offene Fehlzeiten (du entscheidest E/UE in WebUntis), Fehlzeitenquote, Verspätungen, Klassenbucheinträge, Nachteilsausgleich. **Keine Noten** (die bleiben bei der Fachlehrkraft, E29). Dazu die **geheime Klassensprecherwahl** (Mitmachen Stufe 4).

L.E.O. liest nur. E/UE setzt die Klassenleitung weiterhin selbst in WebUntis (V11).

## 2 Wer ist Klassenleitung?

1. **Aus WebUntis:** `getKlassen` liefert je Klasse `teacher1`/`teacher2`. Steht dort die eigene Lehrer-ID oder das eigene Kürzel, gilt die Klasse als erkannt („Klassenleitung laut WebUntis ✓“). Mehr › WebUntis › Verbindungstest zeigt, wie viele Klassen eine Klassenleitung gepflegt haben und welche einem selbst gehören.
2. **Rückfall „Ich bin Klassenleitung“** (Mehr › WebUntis › Klassenleitung): Klasse antippen (Vorschläge aus den eigenen Klassen) oder eintippen. Beim nächsten Abgleich holt L.E.O. die Daten genauso wie bei einer erkannten Klasse.
3. Der Punkt **Klassenleitung** in der linken Leiste (und unter Mehr auf dem Handy) erscheint nur, wenn mindestens eine Klasse bekannt ist. Mehrere Klassen bekommen **Reiter** oben auf der Seite (`?k=`).

Modul `klassenleitung` (Organisation, Standard an) ist in der Modulauswahl abschaltbar; dann holt der Abgleich auch nichts.

## 3 Was der Abgleich holt

| Daten | Weg | Anmerkung |
|---|---|---|
| Stundenplan der Klasse | `getTimetable` Element Typ 1 (Klasse) | gehaltene Stunden je Fach für die Quote, ausgefallene zählen nicht |
| Fehlzeiten, Verspätungen | die schulweite Klassenbuch-Abfrage, die L.E.O. ohnehin macht (`getTimetableWithAbsences`) | nur Zeilen aus Stunden dieser Klasse; bisher wurde alles Fremde verworfen |
| Schülerliste | Stammdaten-Export (`reports.do`, wie beim Export-Import), sonst aus dem Klassenbuch abgeleitet | abgeleitet: wer an ≥ 2 Tagen in Klassenstunden auftaucht **und** überwiegend (≥ 50 %) in Stunden dieser Klasse fehlt (E186) **und** in ≥ 2 Fächern der Klasse auftaucht; nur die Lehrkraft der Zeile zählt, nicht wer eingetragen hat; laut Export sicher andere Klasse fällt raus (E206); Bericht nur mit Klassenspalte; falsche Personen von Hand ausblenden; Hinweis auf der Seite, dann besser die Klassenliste einlesen (LUSD-Export .xlsx oder WebUntis-CSV, E206) |
| Klassenbucheinträge | `getClassregEvents` | **ungetestet**, ob das Lehrerkonto das darf; Verbindungstest prüft es jetzt |
| Nachteilsausgleich | nicht über die Schnittstelle | aus dem Export, sonst auf der Seite eintragen (gilt auch in den eigenen Klassen) |

Gespeichert in `einstellungen.leitung` (verschlüsselt mit abgeglichen, neuester Stand gewinnt). Schüler der Klassenleitung werden **nicht** in die eigene Schülerliste übernommen.

Regeln wie überall: Verspätungen zählen **nicht** zu Fehlzeiten (Minuten werden trotzdem gezählt). Status E / UE / offen, Frist FOS 3 Tage, sonst 14 Tage. Quote = Fehlstunden / gehaltene Stunden aller Fächer, Stufen ab 20 % und ab 30 %.

## 4 Seite

- Kopf „Klassenleitung 2FOS25-1“, Reiter je Klasse, Herkunft (laut WebUntis / selbst eingetragen).
- Vier Kacheln, antippen klappt Details auf: **Offen** (Frist abgelaufen zuerst), **Fehlzeiten-Quote** (mit Rechenweg), **Verspätungen** (Minuten, Wochentage), **Klassenbucheinträge**.
- Tabelle aller Schüler:innen (Name/Quote sortierbar, E, UE, offen, Verspätungen, Einträge), Zeile antippen zeigt die einzelnen Tage.
- Rechts: Klassensprecherwahl, Nachteilsausgleich, zuletzt im Klassenbuch.

## 5 Geheime Klassensprecherwahl

Ablauf: Amt wählen, Kandidat:innen antippen → **Stimmzettel erzeugen** (Anzahl Schüler + 2) → **Stimmzettel drucken** (je Zettel Code `ABC-123` und QR-Code; Zettel werden gemischt gezogen) → **Wahl starten** (Tafel zeigt Fortschritt und QR zu `/w`) → Schüler scannen, wählen, „Stimme abgeben“ → **Wahl schließen und auszählen** → Ergebnis, ggf. **Stichwahl** mit einem Tipp (dieselben Zettel) → **Protokoll drucken** → **Wahl abschließen** (auf dem Server gelöscht).

Geheim, weil:
- Codes sind nicht mit Namen verknüpft (Zettel werden gezogen). Die Codes liegen nur auf dem Gerät der Lehrkraft und auf Papier.
- Der Server bekommt nur SHA-256-Werte der Codes und zählt nur Stimmen je Kandidat. Welcher Code wen gewählt hat, wird nirgends gespeichert.
- Keine Zwischenergebnisse; ausgezählt wird erst beim Schließen. Alles nur im Arbeitsspeicher, nach 6 h Untätigkeit weg.
- Ein Code, eine Stimme je Wahlgang, nicht änderbar. Nach 60 falschen Codes je Anschluss in 10 Minuten wird gebremst.
- Wer kein Handy hat: **Papierstimme eintragen** (Code vom Zettel + Wahl).

Auszählregel (Vorschlag, mit der Schule klären, FRAGEN_SCHULE): 1. Wahlgang absolute Mehrheit der gültigen Stimmen (Enthaltungen zählen nicht mit); sonst Stichwahl der beiden Ersten (bei Gleichstand auf Platz 2 alle Gleichplatzierten). Ab dem 2. Wahlgang reicht die einfache Mehrheit, bei Gleichstand entscheidet das Los (antippen, wer gezogen wurde).

Braucht den eigenen Server (Abgleich), weil die Handys die Stimmen dorthin schicken.

## 6 Offen

- Echter Test mit Konstantins WebUntis: Ist `teacher1` bei seinen Klassen gepflegt? Darf das Lehrerkonto `getClassregEvents` und den Stammdaten-Export für die ganze Klasse?
- Wahlordnung der Schule (Mehrheit, Stichwahl, Los, Stellvertretung als eigener Wahlgang oder Platz 2?).
- Später: Fehlzeiten-Mahnstufen und PDF für die Zeugniskonferenz (F7, T-4).

Dateien: `app/src/lib/klassenleitung.ts`, `app/src/lib/wahl.ts`, `app/src/routes/klassenleitung/`, `app/src/lib/ui/WahlKarte.svelte`, `app/src/lib/ui/LeitungHand.svelte`, `app/static/w/index.html`, `app/abgleich/server.mjs` (`wahl/…`). Tests: `app/tests/klassenleitung.test.ts`, `app/tests/wahl.test.ts`.
