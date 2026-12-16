# QA 1 · Bedienbarkeit und gemeinsame Prioritäten

16.12.2026 · [Claude, PR 197](https://github.com/cup1dstunt/l.e.o./blob/ea3d459796252c3c26a3331ec7e319bfb5ac518a/docs/qa/Claude-Befunde.md) · [DeepSeek, PR 196](QA1-Review-DeepSeek.md) · [Eigene Befunde](QA1-Befunde.md) · gemeinsamer Produktstand 2736ced1.

## Ergebnis

Claudes Bericht ist als Teilprüfung verwendbar. Die 32 Formatkacheln führten laut Chromium-Lauf zum vorgesehenen Ziel. Ob Gruppen eine Datei hochladen, ob andere Gruppen sie sehen und ob ein exportiertes Element nach dem Import funktioniert, ist damit noch offen. Der Bericht enthält 34 Belegbilder. Bei CL-19 heißen die Dateien tatsächlich [Hochformat](https://github.com/cup1dstunt/l.e.o./blob/ea3d459796252c3c26a3331ec7e319bfb5ac518a/docs/qa/bilder-claude/CL-19-stunde-aktionen-ipad-hoch-ipadh.png) und [Querformat](https://github.com/cup1dstunt/l.e.o./blob/ea3d459796252c3c26a3331ec7e319bfb5ac518a/docs/qa/bilder-claude/CL-19-stunde-aktionen-ipad-quer-ipad.png) mit zusätzlichem Gerätekürzel.

## Eigene Gegenprüfung

**CL-07 gehört zu QA-04, gemeinsam P1.** Mit [QA1-Proben.mjs](QA1-Proben.mjs) auf Windows unter Node 22.20, je 30 Personen und 600 Unterrichtsblöcke. Der einzige Unterschied zur Kontrolle ist eine zusätzliche Fehlzeit zur selben Person und Stunde.

| Fall | Personen im Vergleich | Tabellenzeilen | Profilquote der betroffenen Person |
| --- | ---: | ---: | ---: |
| 1.800 Fehlzeiten | 30 | 30 | 10 % |
| Eine exakte Kopie | kein Vergleich | 30 | nicht verfügbar |
| Eine Kopie mit abweichendem Status | kein Vergleich | 30 | nicht verfügbar |

In klassenleitung.ts liefert fehlmuster bei unsicherer Basis null, klassenvergleich.ts bricht dann ab. Die Tabelle kann gleichzeitig eine Zahl anzeigen. Für identische Duplikate einmal zählen, für widersprüchliche Einträge die betroffene Auswertung sperren und die Ursache nennen. Keine Quoten auf stillschweigend verkleinerter Klassenbasis anzeigen. Im Sichtschutz keine Namen im Hinweis ausgeben. DS-14 betrifft einen anderen Datenweg und braucht einen eigenen Test.

**CL-02 im Code bestätigt.** Die Kalenderseite gibt den Starttag nur an KalenderMonat weiter. PlanAnsichten erzeugt für Tag und Woche Links ohne Datum. Der Stundenplan liest nur die Ansicht. Test mit festgesetztem Heute am 16.12.2026 und Auswahl des 21.12.2026. Woche muss KW 52 zeigen und Tag den 21.12., auch nach Monatswechsel und nach Rückkehr aus einer Stunde. Die aktive Auswahl im Kalender muss mitgeführt werden.

**CL-04 im Code plausibel.** Die Kursdialoge setzen aria-modal. Der Escape-Handler der Stunde behandelt nur Filter, Platztausch und Werkzeug. Claudes Skript zählt Tab-Schritte mit Fokus außerhalb des Dialogs. Zehn Treffer können durch einen einzigen Fokusverlust entstehen. Je Dialog Öffnen, Tab und Umschalt+Tab, Escape und Rückkehr zum Auslöser einzeln prüfen. Das Verhalten mit Screenreader bleibt offen.

Die Browserläufe und Bildschirmmaße stammen von Claude. Eigene Prüfung hier auf Quelltext und die ausführbare Datenprobe begrenzt.

## Reihenfolge für QA 2

Vorschlag für getrennte PRs. Je Paket zuerst einen fehlschlagenden Regressionstest anlegen, danach die Korrektur und die Gegenprobe mit gültigen Daten.

| Rang | Paket | Zuständigkeit und Abnahme |
| --- | --- | --- |
| P0 | Sichtschutz QA-01 | Codex, Klassenleitung und CSS. Vollständigen Build mit aufgeklappten Details prüfen. Auch Hinweise und Klassenbuchtexte dürfen keine Person offenlegen. |
| P0 | Synchronisation QA-02 | Codex, abgleich.ts und Aufrufer. Zwei Geräte ändern unterschiedliche Personen, beide Änderungen bleiben erhalten. Konflikte derselben Person und Löschungen separat prüfen. |
| P0 | WebUntis DS-01 bis 04 | DeepSeek, untisimport und Datencheck. Fehlende, doppelte oder widersprüchliche IDs und unvollständige Pakete vor Schreibzugriff erkennen. Echte Korrektur als Gegenprobe. DS-05 bis 07 und DS-17 anschließend prüfen. |
| P1 | Fehlzeiten QA-03 bis 05, CL-07, DS-09/19 | Codex, klassenleitung.ts, klassenvergleich.ts und Anzeige. Gleiche Zeitbasis und konsistente Verfügbarkeit über Tabelle, Profil und Bericht prüfen. QA-05 bleibt separat P2. |
| P2 | Navigation und Dialoge CL-01 bis 04 | Claude, PlanAnsichten, Kalender, Stundenplan, Kurs und Stunde. Gewählten Tag erhalten, Rückweg verständlich machen und Tastaturtests automatisieren. |
| P2 | Arbeitsfläche CL-09/12/19 | Claude, Planung und Stunde. Auf großen Bildschirmen Zeitstrahl verbreitern, bei 768 und 1024 px alle häufigen Aktionen erreichbar halten. Full HD mitprüfen. |

**Empfehlungen für die Oberfläche.** In der Klassenleitung zunächst Wahl und Nachteilsausgleich unter „Organisation“ bündeln und Fehlzeitenserien bei der Tabelle sichtbar machen. Zusätzliche Reiter erst nach erneuter Prüfung der Seitenlänge entscheiden. Auf „Heute“ nur die Anzahl fälliger Wiedervorlagen mit Link zur geschützten Detailansicht zeigen. Auf großen Bildschirmen Tabellen und Zeitstrahlen verbreitern, Fließtext begrenzen. Im Dialog „Weiteres Format hinzufügen“ dieselben Kategorien und dieselbe Reihenfolge wie in der Galerie verwenden.

## Offene Abnahme vor Freigabe

- Galerie mit Gruppendatei, Kanban aus zwei Gruppenperspektiven, Leserennen, Sammlung und Export mit anschließendem Import in ein frisches Profil vollständig durchspielen.
- Klausur planen und verschieben, Nachschreiben sowie mündliche Bewertung mit Speichern, Abbruch und erneutem Öffnen prüfen.
- Leere Listen, fehlende Synchronisation, Kontrast und Tastatur prüfen. Echten iPad-Safari-Lauf, Windows-Skalierung und Firefox getrennt protokollieren.
- OSZ-Prozentwerte und UE fachlich klären. WebUntis-Vollständigkeit vor Ort prüfen. Keine echten Schuldaten in Tests oder ins Repo übernehmen.
