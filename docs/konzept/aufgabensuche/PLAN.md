# Aufgabensuche in L.E.O.

**Stand 11.12.2026: Schritte 1 und 2 gebaut (Entwurf, E232, Version 0.17).** Katalog in `app/src/lib/aufgaben.ts`. Schritt 3 (mit Kolleginnen und Kollegen erproben) steht aus.

## Ziel
Eine Lehrkraft kann eine Tätigkeit in Strg+K beschreiben und direkt am richtigen Arbeitsschritt beginnen. Die bestehende Suche nach Personen, Kursen und Inhalten bleibt erreichbar.

## Erster Umfang
| Eingabe | Ziel | Benötigter Kontext |
|---|---|---|
| Quiz erstellen, neues Quiz, Quiz anlegen | Planung › Sammlung, neuer Quizentwurf | keiner |
| Nachschreiber eintragen, Nachschreibetermin planen | Nachschreiben, passender offener Fall | Klasse oder Fall |
| Sitzplan ändern, Plätze tauschen | Sitzplan des gewählten Kurses | Kurs |

## Bedienung
Bei einer passenden Eingabe erscheint eine Gruppe „Aufgaben“ mit Tätigkeit und Ziel. Enter öffnet den gewählten Treffer. Ist bereits ein passender Kurs geöffnet, übernimmt die Suche diesen. Andernfalls zeigt sie zuletzt verwendete und weitere aktive Kurse. Escape führt von der Kurswahl zur Eingabe zurück. Gibt es keinen offenen Nachschreibefall, öffnet sich die Übersicht mit einem Hinweis auf die Voraussetzung.

## Umsetzung in drei Schritten
1. Einen lokalen Katalog aus Ziel, Synonymen, erforderlichem Modul und Kontext in der bestehenden Suchlogik pflegen. Exakte Tätigkeiten zuerst, danach passende Wortkombinationen. Bestehende Namens- und Inhaltstreffer weiter anzeigen.
2. In der Suchkomponente die Kurs- und Fallwahl ergänzen. Zielseiten über explizite Einstiege öffnen. Das Öffnen einer Aufgabe schreibt noch keine Daten. Bestehende Speicherwege verwenden.
3. Schreibvarianten, Tastaturbedienung und leere Trefferlisten mit Kolleginnen und Kollegen erproben. Weitere Tätigkeiten anhand ihrer tatsächlichen Suchbegriffe auswählen.

## Abnahme
Die drei Beispielaufgaben sind jeweils mit Maus und Tastatur erreichbar. Deaktivierte Module liefern keine Aktion. Zwei gleichnamige Kurse bleiben anhand Klasse und Fach unterscheidbar. Abbrechen verändert keine Daten. Namenssuche, Schnellnotiz und Sichtschutz bestehen ihre bisherigen Tests. Suchtexte bleiben lokal.
