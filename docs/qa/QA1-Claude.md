# Claude · QA 1 · Bedienbarkeit und Layout

Arbeite im GitHub-Repository `cup1dstunt/l.e.o.` ab main. Referenz ist `2736ced1bf396ccd2ee3d0a0e74698cb76ede471`. Dokumentiere Abweichungen und prüfe relevante Befunde auch auf dem neueren Stand.

QA 1 ist eine Bestandsaufnahme. Lege einen eigenen Branch und einen separaten Entwurfs-PR an. Ändere ausschließlich die genannten Berichtspfade. Keine Produktänderungen, neuen Abhängigkeiten, Lockfile- oder CI-Änderungen. Kein Merge. Keine echten Schuldaten, Konten oder Anfragen an das Schulsystem. Verwende erfundene Daten und temporäre Browserprofile.

L.E.O. wird an einer Berliner Berufsschule mit FOS genutzt. Die Klasse hat gemeinsamen Unterricht, keine Parallelklassen, keine Wahlpflicht- oder Religionsgruppen. Es gibt keinen gesicherten Zugang zur offiziellen WebUntis-API. Maßgeblich sind die vorhandenen L.E.O.-Datenwege. Neue Live-Funktionen und ein Korrekturassistent sind außer Umfang.

**Branch** `qa1/claude-bedienung`  
**Abgabe** `docs/qa/Claude-Befunde.md` und ausgewählte Screenshots, bei Bedarf lokale Prüfskripte unter `docs/qa/claude/`. Verwende CL-01 ff.

## Durchführung

Arbeite in `app/`. Prüfe die vorhandenen Skripte, installiere mit `npm ci`, erstelle den Build mit `npm run build` und nutze `npm run rundgang` sowie gezielt passende Browserläufe. Nutze die Fantasiesicherung und den Klassenleitungsfall in `tests/rundgang.mjs`. Prüfe zusätzlich manuell im Browser.

Codex prüft Datenfluss und Sichtschutz der Klassenleitung, DeepSeek die Berechnungen. Dein Schwerpunkt liegt auf Auffindbarkeit, Arbeitsaufwand und visueller Konsistenz.

## Gerätematrix

| Ansicht | Prüfschwerpunkt |
|---|---|
| 768 × 1024 und 1024 × 768 | iPad hoch und quer, Touch, Dialoge, Bildschirmtastatur soweit prüfbar |
| 1366 × 768 und 1920 × 1080 | Laptop und Full HD, primäre Aktion ohne unnötiges Scrollen |
| 2560 × 1440 und 3840 × 2160 | Spalten, Lesebreite, nutzbarer Platz, Zuordnung von Aktionen |
| Windows 125 % und 150 % | Soweit verfügbar echte Skalierung prüfen. Sonst effektive CSS-Breite simulieren und kennzeichnen. |

Erfasse Fenstergröße, Zoom, Browser und Eingabemethode. Geräteemulation und physisches Gerät getrennt ausweisen. Smartphone zuletzt. Prüfe Kernwege bei allen Größen, die vollständigen Detailwege mindestens auf Full HD und Tablet quer.

## Arbeitsabläufe

1. Heute öffnen, von Woche zu Tag und Kalender wechseln, eine Stunde finden und wieder zurückkehren. Wo verliert man Klasse, Datum oder Filter?
2. Unterrichtsreihe mit Fähigkeiten verbinden, kommende Stunden prüfen, Klausur planen und verschieben. Danach eine schnelle Methodenplanung ohne Phasenpflicht. Gruppenpuzzle, Stationenlernen und Rollenverteilung bis zur Druckansicht testen.
3. Interaktive Planung öffnen. Sind alle Formate sichtbar und in der richtigen Kategorie? Jede Kachel anklicken und Ziel abgleichen. Galerie, Leserennen, gemischte Aktivität, Sammlung, Favoriten, Export und erneuter Import gezielt prüfen. Galerie und Kanban auch aus Gruppensicht.
4. Mitarbeit, Noten, fehlende Leistung und Nachschreiben erfassen. Prüfe Rückmeldungen, Abbruch, versehentliche Änderungen und Orientierung nach dem Speichern.
5. In einer gefüllten Klassenleitung die offenen Fälle, den Klassenplan, eine steigende Quote, eine Fehlzeitenserie, Zugehörigkeit, Gesprächsbericht und Wiedervorlage finden. Notiere, was ohne vorherige Erklärung missverständlich ist. Prüfe, ob eine Unterteilung in Übersicht, Fehlzeiten, Statistik und Organisation tatsächliche Probleme löst. Keine vorgegebene Lösung umsetzen.
6. Leere Listen, fehlende Daten, sehr lange Namen, große Klassen, noch nicht synchronisierte Ansichten und Fehlermeldungen prüfen. Tastatur, Fokus nach Dialogende, Escape, Touch-Ziele, Kontrast, verständliche Beschriftungen und verdeckte Aktionen prüfen.

Erfasse Klicks ab festem Startpunkt, Umwege, Scrollen und erwartete Aktion. Belege relevante Probleme mit markierter Stelle oder präzisem Selektor und Screenshot in Originalauflösung. Prüfe eine Gegenprobe in einer zweiten Breite. Bewerte Auffindbarkeit als Experteneinschätzung, keine erfundenen Nutzertests. Empfehle konkrete Texte, wo sie helfen, und benenne überflüssige Elemente. Keine Emojis und keine zusätzlichen Kacheluntertitel.

## Ergebnis und Abnahme

Gib je Befund Kennung, Priorität, betroffene Ansicht oder Funktion, Commit und Dateistelle, Ausgangsdaten, Schritte, Soll, Ist, Auswirkung, kleinste sinnvolle Korrektur und einen konkreten Regressionstest an. Trenne reproduzierte Fehler, begründete Risiken und offene Produktentscheidungen. Markiere je Prüfpunkt bestanden, fehlgeschlagen oder ungeprüft mit Grund. Dokumentiere Betriebssystem, Node- und Browser-Versionen, Befehle und Ergebnisse inklusive Wiederholungen.

- P0 bedeutet vor Freigabe prüfen und beheben, insbesondere Datenverlust oder Offenlegung.
- P1 umfasst irreführende Berechnungen oder blockierte Kernabläufe.
- P2 umfasst Bedienungsprobleme mit funktionierendem Ausweg.
- P3 umfasst Feinschliff.

Schließe mit den wichtigsten Befunden, verbleibenden Unsicherheiten und dem PR-Link. Keine Änderungen anderer Agenten überschreiben.
