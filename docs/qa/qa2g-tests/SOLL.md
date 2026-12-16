# QA 2G: Sollwerte der unabhängigen Varianten- und Browserprüfung

Die Erwartungen sind vor der Korrektur aus den Variantenparametern und der Bedienbeschreibung abgeleitet. Sie werden nicht mit Zuordnungs-, Vergleichs- oder Importfunktionen der App berechnet.

## V-SEED-01

Zwei feste Seeds, 20261216 und 20261217, müssen:

- jeweils zweimal dieselbe Variante und dieselbe Prüfsumme liefern,
- verschiedene Prüfsummen ohne Seed-Metadaten liefern,
- sich in LUSD-Code, WebUntis-ID, Reihenfolge der drei Dateien, Kursanzahl und fehlendem Feld unterscheiden,
- für 20261216 und 20261217 je eine Beispielzeile ausweisen.

## V-G1-01

Drei Dateien mit derselben Person, einmal mit LUSD, einmal mit WebUntis-ID und einmal ohne Kennung, werden in allen sechs Reihenfolgen angewendet. Erwartet wird je Lauf genau eine Person mit:

- lokaler ID `l-<LUSD>` und stabilem LUSD-Code,
- beiden Kennungen, also LUSD und WebUntis-ID,
- Mail aus der Variante und allen gewählten Kursen.

Nach einem Neuladen und erneuter Anwendung derselben drei Dateien bleiben ID, LUSD, WebUntis-ID und Personenanzahl gleich.

## V-G2-01

Mit einer bestehenden Person und einer freien WebUntis-ID wird nach `anderePerson` dreimal importiert, dazwischen neu geladen. Es bleiben genau zwei Personen; die neue Person trägt die freie WebUntis-ID, keinen Bestand der alten Person und wird in den Folgerunden ohne neuen Konflikt als Treffer erkannt. Getrennt davon legt ein freier LUSD-Code bei einer bestehenden Person mit anderem LUSD-Code eine zweite Person an; Wiederholungen erkennen sie über den LUSD-Code, ohne eine dritte Person anzulegen.

## V-G3-01

Eine alte Vorschau einer neuen Person wird nach einer zwischenzeitlichen Anlage als WebUntis-Person in einem Teil der Kurse abgelehnt. Sowohl die volle alte Auswahl als auch eine Teilauswahl mit dem fehlenden manuellen Kurs liefern `undefined` und verändern den Zustand nicht. Eine archivierte Kursvariante bricht ebenfalls ohne Änderung ab. Eine frisch erzeugte Vorschau zeigt die Person als Treffer, keine neue Person und ein Kursangebot für den fehlenden manuellen Kurs. Die bewusste Aufnahme über `kursAufnahme` trägt nur in diesen Kurs ein.

## V-G4-01

Quinn Quelle mit LUSD in Datei A und WebUntis-ID in Datei B widerspricht sich bei Schulmail, Geschlecht und Nachteilsausgleich. `lusdKonflikt` liefert beide Dateien und die Felder `mail`, `geschlecht` und `nta`; `dateienAnwenden` liefert `undefined` und lässt den Zustand unverändert, in beiden Richtungen. Ausdrücklich `nein` gegen `ja` ist ein Widerspruch beim Nachteilsausgleich. Fehlend gegen `ja` sowie sich ergänzende Angaben sind erlaubt und werden zu einer Person zusammengeführt.

## V-G5-01

Eine einzelne Vornamenskorrektur bei gleicher Kennung und gleichem Geburtstag ist ein Identitätskonflikt. Automatik, Überspringen und Verwerfen ändern weder Name noch Mail. Bestätigen nur des Vornamens ändert nur den Vornamen; Nachname, Mail und Bestand bleiben bei derselben Person. Nach Neuladen ist der neue Name gespeichert, die neue Vorschau meldet keinen Konflikt und weiterhin nur diese Person.

## V-G6-01

Drei Dateien mit je einer Zeile und gleicher LUSD, aber drei verschiedenen Mails, ergeben genau drei Einträge in `lusdKonflikt.alle` und drei betroffene Dateien. Nach Abwahl einer Datei bleiben zwei Einträge und zwei Dateien. Zwei unterschiedliche Zeilen derselben Datei mit gleicher LUSD bleiben zwei unterscheidbare Einträge. Drei Dateien mit identischen Angaben ergeben ohne Konflikt genau eine Person mit allen gewählten Kursen.

## Browserfälle

- `B-2G-01`: Drei Dateien mit je drei Kursen erzeugen im Konflikthinweis exakt drei Listeneinträge, je einen pro Datei. Nach Abwahl der ersten Datei bleiben exakt zwei Einträge mit den Dateien b und c. Der Übernehmen-Knopf bleibt gesperrt.
- `B-2G-02`: Der Hinweis zu Quinn zeigt beide Dateien, die betroffenen Felder Schulmail, Geschlecht, Nachteilsausgleich und den Wert `ausdrücklich nein`. Übernehmen ist gesperrt; nach Neuladen ist keine Quinn-Person angelegt.
- `B-2G-03`: Der Konflikt zeigt alten und neuen Vornamen sowie alte und neue Schulmail. Verwerfen ändert nichts. Bestätigen mit abgewähltem Feld Schulmail übernimmt nur den Vornamen; nach Neuladen bleibt Larissa mit alter Mail gespeichert. Ein erneuter Import erkennt einen Treffer und legt keine zweite Person an.
- `B-2G-04`: Eine alte Nina-Vorschau nach WebUntis-Abgleich wird mit Hinweis auf erneute Prüfung abgewiesen und erzeugt keine Mitgliedschaft im manuellen Kurs. Eine frische Vorschau zeigt einen Treffer und genau ein Kursangebot für den manuellen Kurs; bewusste Aufnahme speichert und bleibt nach Neuladen erhalten.
- `B-2G-05`: Drei Importe mit freier WebUntis-Nummer, dazwischen Speichern und Neuladen, ergeben genau zwei Lara-Probe-Personen; die Nummer ist an genau eine neue Person gebunden, die alte Notiz bleibt.
- `B-2G-06`: Drei identische Dateien mit drei Kursen ergeben eine Person mit allen drei Kurszuweisungen; nach Speichern, Neuladen und Wiederholung bleiben eine Person und alle drei Kurse erhalten.


## Nachtrag auf 129de4d: veraltete Vorschauen

- Eine Vorschau für eine bestehende Person ist veraltet, sobald sich Schulmail, Klasse, Geschlecht, Nachteilsausgleich, LUSD, WebUntis-ID, Vorname, Nachname oder Geburtsdatum der Person zwischen Vorschau und Übernahme ändern. `vorschauVeraltet()` liefert dann `true`; `dateienAnwenden()` liefert `undefined`, `stammdatenAnwenden()` Nullzähler und `bestaetigen()` bricht mit Hinweis ab. Der Zustand bleibt vollständig gleich, auch bei mehreren Dateien in beiden Reihenfolgen.
- Eine zwischenzeitlich per WebUntis angelegte Person mit passender Identität und freier LUSD-Kennung darf eine alte Vorschau nur treffen, wenn keine Felder still geändert würden und entweder alle gewählten Kurse die Person bereits enthalten oder die Person noch in keinem Kurs ist. Im letzten Fall dürfen nur die geplanten Kurse ergänzt werden, keine Feldwerte und keine LUSD-Bindung. Der historische C16-08-Fall bleibt damit eine berechtigte kompatible Zuordnung.
- Eine alte LUSD-Vorschau, deren neue Person bereits Mitglied in mindestens einem nicht gewählten oder fehlenden Kurs ist, wird vollständig verworfen: kein `k-manuell`, keine stille LUSD- oder Mailänderung, Nullzähler, Zustand unverändert, auch mit Schulmail, ohne Schulmail, bei Teilauswahl, mit WebUntis-ID und bei mehreren Dateien.
- Frische Vorschauen treffen dieselbe Person weiterhin als Treffer und dürfen LUSD-Code, Felder und bewusst gewählte Kurse aktualisieren.
