# QA 2B · Auftrag für DeepSeek in Hermes

Arbeite in cup1dstunt/l.e.o. auf einem eigenen Branch qa2b/deepseek ab aktuellem main. Erstelle einen Entwurfs-PR gegen main. Nur docs/qa/qa2b-tests/ ändern. Kein Merge, keine Produktänderungen, keine externen Dienste im Test, keine echten Daten oder Zugangsdaten. Node 24, TZ=Europe/Berlin, keine neuen Abhängigkeiten. Repo-Regeln beachten.

## Zwei Durchläufe

1. Leite vor dem Lesen der Korrektur aus den folgenden Anforderungen unabhängige Sollwerte ab. Baue einen ausführbaren Prüfsatz mit einer eigenen Referenztabelle für Personen, Kurszugehörigkeit, Noten und Fehlzeiten. Nutze die Transportsimulation aus QA 2A bei Bedarf wieder. PR #200 ggf. in einer separaten Arbeitskopie lesen. Bestehende Fälle nur erweitern, alte Protokolle nicht kopieren.
2. Prüfe mit identischen Skripten den Stand 43e9e1f, aktuelles main und codex/qa2b-webuntis. Gleiche Commitstände nur einmal ausführen. Falls der Patch noch fehlt, zuerst die Basis liefern und den Vergleich nachholen. Protokolliere SHA, Node, Zeitzone, Befehle und Startwerte. Bei Abweichung zuerst das kleinste reproduzierbare Beispiel sichern. Tests bei Befunden mit Exit 1 beenden, weitere Gruppen trotzdem ausführen.

## Arbeitspakete in Reihenfolge

| Paket | Erzeuge und prüfe | Erwartung |
|---|---|---|
| B1 · A3/ID-06 | CSV mit Tab, Komma und Semikolon, BOM, Leerzeichen, leerer ID, fehlender Spalte, Null, negativen Zahlen, führenden Nullen, Exponenten, Brüchen, 2^53 ± 1, unbekannter ID und Dubletten am Anfang, in der Mitte und am Ende. IDs mit gleichem und unterschiedlichem Namen. | Ungültige, doppelte oder unbekannte IDs einer angefragten Klasse stoppen vor Übernahme. Kein stiller Rückfall. Fremde Klassenzeilen isolieren. Fehlender Bericht, leere Antwort, fehlende Klassenspalte und gültiger Bericht als getrennte Kontrollen. |
| B2 · Klassenleitung | Reine Leitung ohne eigenen Kurs, kombinierte Kurse, Vertretung, mehrere Berichte, gemischte Klassen, Handliste, Fehler erst in Klasse drei, danach korrigierter Abruf. | Kein Teilimport, kein Fremdzugriff, unveränderte Noten und Sitzordnung, danach genau eine erfolgreiche Übernahme. |
| B3 · A1/DS-03/05 | Schule und Konto einzeln und zusammen wechseln, gleiche Nummer für andere Person, neue Nummer für dieselbe Person, Namensänderung, Zwillinge, fehlendes oder abweichendes Geburtsdatum. Jeweils automatisch, manuell mit Abbruch und mit Zustimmung. | Keine Übertragung lokaler Bewertungen auf eine andere Person. Echte Umbenennung als Gegenprobe. Unentscheidbare Zuordnungen gesondert markieren. |
| B4 · A2 | Dieselben Personen über Datei, WebUntis und in beiden Reihenfolgen importieren. Umlaute, Bindestriche, Namensgleichheit, verschiedene Geburtsdaten, doppelte Zeilen, Wechsel und Rückkehr. | Keine stille Zusammenführung bei Widerspruch. Prüfe, ob die Vorschau exakt den späteren Änderungen entspricht. |
| B5 · DS-02/06/07 | Klassenbuch und Plan um 1, 2, 3 Zeilen sowie knapp unter, auf und über 25 % kürzen. Anfang, Mitte, Ende, leeres Zeitfenster, fehlende Antwort, erlaubte Korrektur, Ferien, erster Abruf ohne Daten. | Unvollständige Antworten dürfen den letzten gültigen Stand nicht still ersetzen. Ununterscheidbare echte Löschungen benennen. Falsche Sperren mitzählen. |
| B6 · DS-17 | Zwei überlappende Abrufe in beiden Abschlussreihenfolgen, identischer Zeitstempel, Abbruch, Wiederholung, veraltetes Paket nach manueller Korrektur. | Kein Rückschritt durch verspätete Antwort. Doppelte Übernahme ändert die fachlichen Werte nicht. |
| B7 · P1–P3 | Defekte ID nur in fremder Klasse, lokal doppelte ID, zehn automatische Versuche mit simulierter Uhr, manuelle Wiederaufnahme. Zähle Abfragen nach Art. | Verfügbarkeit und Datenintegrität getrennt bewerten. Eine schulweite Sperre bleibt bis zur Entscheidung eine dokumentierte Einschränkung. Keine Identifikatoren in Fehlern. Reparatur ohne Löschen lokaler Daten prüfen. |
| B8 · Verlauf und Last | Mindestens 500 erfundene Personen, 30 Klassen, zwei Schuljahre, Halbjahreswechsel, Berliner Zeitumstellungen. 100 vollständige Abläufe und 2.000 gezielte Varianten mit festem Seed. Reihenfolge variieren und je Fehler eine gültige Gegenprobe rechnen. | Ergebnis mit Referenzmodell vergleichen. Laufzeit, Speicher und Zahl der tatsächlichen Vollimporte getrennt ausweisen. Keine grünen Zähler für reproduzierte Fehler. |

## Lieferung

- Ein Einstiegsskript mit Gruppenwahl, Seed und einzeln wiederholbarer Fall-ID. Vor und nach einem Stopp vollständigen lokalen Zustand vergleichen, einschließlich Notizen, Zuordnungen, Zeitstempeln und Beispielklassen. Fehlertexte auf synthetische Namen und Kennungen prüfen.
- Pro Fall maschinenlesbar ID, Stand, Soll, Ist, Status und Reproduktionsbefehl. Status bestanden, Fehler, fachlich offen oder blockiert. Zufallsfälle auf den kleinsten Auslöser reduzieren. Keine großen Rohprotokolle einchecken.
- Kurzer Bericht mit neuen, fortbestehenden und behobenen Fehlern, getrennt nach Patch und Gesamtimport. Für jeden neuen Fehler Fundstelle, Auswirkung, Gegenprobe und einen direkt übernehmbaren Testvorschlag. Je ein Urteil zur Übernahme des Patches und zur Einsatzreife.
- Bei Zeitgrenze zuerst B1–B4 veröffentlichen, Rest und Fortschritt im selben PR dokumentieren. Keine Behebung im Test verstecken.

## Zwei konkrete Gegenproben für den Einstieg

- In app/tests/fixtures/untisverlauf.ts gehört 9999 zu einer existierenden fremden Person. Ersetze in der BFS-Berichtszeile nur 1001 durch 9999 und verfolge Namen, Klasse, lokale Note und Geburtstag bis nach der Übernahme. Vergleiche mit der wirklich unbekannten 8888 und einem berechtigten Klassenwechsel. Die reine ID-Prüfung beweist keine Identität.
- QA 2A ruft in id-regression.mts beim letzten ID-06 und in Claudes Probe C2 bereits vor dem Fehlerfang holen auf. Fange in den neuen Proben Abruf und Übernahme getrennt ab. Nur den erwarteten fachlichen Stopp mit unverändertem Zustand akzeptieren. Unerwartete Ausnahmen als Testfehler zählen.
