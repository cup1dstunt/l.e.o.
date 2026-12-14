# DeepSeek · Galerie für JPG und PNG erweitern

Arbeite im GitHub-Repo cup1dstunt/l.e.o. Lies die geltenden Repo-Hinweise und prüfe den aktuellen main. Lege davon einen eigenen Branch deepseek/galerie-bilder an. Liefere die Umsetzung mit automatisierten Tests als separaten PR gegen main. Nicht mergen. Die Arbeit kann unabhängig vom Leserennen-Editor und der Fehlzeitenanalyse erfolgen.

## Ziel

Gruppen können ein Foto ihres Plakats oder einen Screenshot als bestehende Galerieabgabe einreichen. Die Lehrkraft kann die geprüfte Datei herunterladen. Nutze das vorhandene verschlüsselte Übertragungsverfahren und den bisherigen Download. Die Arbeit besteht aus Dateiprüfung, Datentypen, Integration und Tests. An der Oberfläche nur die bereits vorhandenen Formatangaben, Fehlermeldungen und den Dateifilter anpassen. Kein neues Layout, keine Vorschau, keine Bilder an der Tafel.

## Ausgangslage und Dateien

- app/static/m/index.html enthält dateiSenden und die Dateiauswahl. Derzeit werden PDF und PPTX vor dem Verschlüsseln geprüft. Die PPTX-Prüfung dekodiert das gesamte ZIP als Text. Die Lehrkraft prüft dagegen anhand des ZIP-Verzeichnisses. Prüfe, wie sich diese Abweichung ohne Regression auflösen lässt. Die Bilderweiterung hat Vorrang.
- app/src/lib/typen.ts enthält GalerieDatei. Erweitere nur die Typen der Galerie. Akzeptiere die Endungen .jpg, .jpeg und .png unabhängig von Großschreibung. Übertrage jpg und png als kanonische Typen. PDF und PPTX bleiben unverändert.
- app/src/lib/mitmachen.ts enthält wertSaeubern für Galerieantworten und galerieFormat für den zweiten Formatcheck nach der Entschlüsselung. Aktualisiere auch die generische Beschriftung von Bildabgaben ohne Text. Andere Aktivitätsarten nicht anfassen.
- app/src/lib/ui/MitErgebnis.svelte enthält herunterladen. Behalte den generierten neutralen Dateinamen, application/octet-stream, die abschließende Prüfung und das Aufräumen der Objekt-URL bei. Prüfe FolgeEditor.svelte und FrageFelder.svelte auf veraltete Formatangaben. Nur die betroffenen Texte ändern.
- app/tests/mitmachen.test.ts enthält bereits Tests mit echtem Abgleichdienst. Nutze diese sowie zusätzliche fokussierte Tests. Zusätzliche reine Hilfsdateien für die Galerie sind erlaubt. Keine neue Paketabhängigkeit, keine Änderungen an Server, Speicherformat der Projekte, Verschlüsselung, Sync, Quiz, Leserennen, Klassenleitung, Kanban, globalen Styles oder CI.

## Technische Anforderungen

1. Ausschließlich Einzeldateien bis einschließlich 10 MiB wie bisher. Größe vor dem Einlesen prüfen und nach Entschlüsselung erneut absichern. Weder Endung noch MIME-Angabe allein reichen aus. Bei fehlender MIME-Angabe müssen gültige Dateien anhand ihres Inhalts erkennbar sein. Inhalt und gewähltes Format müssen zusammenpassen.
2. Prüfe die Struktur der Bilder nachvollziehbar und mit begrenztem Aufwand. PNG braucht eine gültige Signatur, einen plausiblen IHDR mit gültigen Abmessungen, Bilddaten und Abschluss. JPEG braucht einen plausiblen Bildrahmen, Bilddaten und Abschluss. Keine unbeschränkten Allokationen anhand von Dateiangaben, keine Ausführung, kein HTML oder SVG als Bild. Fehlerhafte Eingaben kontrolliert ablehnen. Dokumentiere die Grenzen der Formatprüfung. Sie ist kein Virenscanner.
3. Verwende möglichst dieselbe Prüflogik in der statischen Schülerseite und in der Lehrkraft-App. Beachte, dass die Schülerseite in app/static unabhängig vom Svelte-Bundle läuft. Keine direkten TypeScript-Imports in der statischen Seite. Falls eine gemeinsame Quelle im Build nicht praktikabel ist, prüfe beide Implementierungen mit denselben Testdateien auf identisches Verhalten. Teste den produktiven Build.
4. Übermittle weiterhin nur verschlüsselte Bytes und die bereits vorgesehenen verschlüsselten Antwortdaten. Keine Originaldateinamen, Vorschaubilder, Binärdaten oder Bildinhalte in Logs oder dauerhaft synchronisierten Unterrichtsobjekten. Bei unveränderten Bilddateien können Metadaten enthalten sein. Ergänze einen kurzen Hinweis zur Dateiauswahl und dokumentiere dies im PR. Keine automatische Bildkonvertierung.
5. Text, Datei und kombinierte Abgabe, Ersetzen einer Datei, bestehende Gruppen- und Raumgrenzen, Abbruch, erneuter Versuch und Löschung müssen weiter funktionieren. Alte gespeicherte Galerieaktivitäten dürfen keine Migration benötigen. DOCX, ODP, HEIC und weitere Formate bleiben draußen.

## Abnahme und Lieferumfang

- Teste mit selbst erstellten kleinen, wirklich lesbaren JPEG- und PNG-Dateien ohne personenbezogene Daten. Decke .jpeg, .JPG, fehlenden MIME-Typ, falsche Endung, leere und abgeschnittene Dateien, ungültige Längen, falschen Inhalt, Übergröße, exakte Größengrenze und einen Uint8Array-Ausschnitt mit Offset ab. PDF und PPTX einschließlich vorhandener Negativtests müssen weiter funktionieren.
- Prüfe den vollständigen Browserweg für beide Bildformate in der gebauten App. Jeweils auswählen, verschlüsselt abgeben, als Lehrkraft herunterladen und die Bytes vergleichen. Zweite Gruppe darf erste Abgabe nicht abrufen. Nach Raumende ist kein Abruf möglich. Prüfe auch, dass eine abgelehnte Datei keine erfolgreiche Abgabe vortäuscht und eine anschließende gültige Datei funktioniert.
- Führe in app npm ci, npm run check, npm test, npm run build und npm run mitvorbereiten sowie den neuen Browser-Test aus. Im PR genaue Befehle, Ergebnisse, geänderte Dateien, Grenzen der Prüfung und offene Punkte nennen. Keine erfundenen Testresultate, keine Build-Artefakte, keine echten Schuldaten.
- Falls eine Erweiterung am Server oder an der Verschlüsselung nötig erscheint, beschreibe den konkreten Grund und lasse diese Änderung für ein separates Review offen. Alle unabhängigen Arbeiten fertigstellen.
