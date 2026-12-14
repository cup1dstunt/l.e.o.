# Auftrag an DeepSeek · Grafischer Editor für das Leserennen

Arbeite im GitHub-Repository cup1dstunt/l.e.o. Erstelle vom aktuellen main einen eigenen Branch deepseek/leserennen-editor und einen Pull Request gegen main. Nicht selbst mergen. Grundlage ist der Stand nach PR #174. Prüfe vorab die geltenden Repo-Hinweise und den aktuellen Code. Keine echten Schülerdaten verwenden.

## Ziel

Eine Lehrkraft soll einen englischen Text einfügen, Aufgaben anklicken und unmittelbar ausprobieren können. Der Ablauf funktioniert ohne Kenntnis der Textsyntax, Unterrichtsphasen oder Pflichtangaben zu Klasse und Termin. Behalte den Textmodus für Poweruser und den bisherigen Import. Liefere den funktionierenden Editor, seine Tests und kurze Prüfschritte im PR.

## Dateien und Grenzen

- Einstieg in app/src/lib/ui/RundeEditor.svelte. Unterscheide das Leserennen über runde.art === 'lesen'. Die bisherige Logik des Quiz-Editors bleibt intakt, einschließlich Studio, Baukasten, KI, Leveln und gespeicherter Ansichtspräferenz.
- Lege app/src/lib/ui/LeseBaukasten.svelte an, bei Bedarf zusätzlich app/src/lib/lesebau.ts. Orientiere dich am vorhandenen QuizBaukasten und verwende die L.E.O.-Designvariablen, Svelte 5 und TypeScript.
- Lies app/src/lib/typen.ts (MitRunde, LeseAufgabe) und app/src/lib/wettkampf.ts (rundeAusText, rundeAlsText, Grenzen und WFN). Nutze den bestehenden Datenvertrag. Beachte, dass der Parser Werte abschneiden oder normalisieren kann. Verwende ihn nicht als einzigen Speicher für offene Entwürfe.
- Tests in app/tests/wettkampf.test.ts und einem neuen app/tests/lesebaukasten.mjs nach dem Muster von app/tests/quizbaukasten.mjs. Browserbefehl im PR dokumentieren. Keine Änderungen an gemeinsamen Testskripten, package.json, Lockfiles oder Workflows.
- Keine Änderungen an Klassenleitung, Fehlzeiten, Kanban, globalem CSS, Synchronisation, Server, Schüleransicht, Notenbuch oder Live-Unterricht. Kein neues Speicherformat. Falls die Aufgabe eine Schnittstellenänderung erfordert, den konkreten Fall im PR beschreiben und alle unabhängig umsetzbaren Teile fertigstellen.

## Bedienung

1. Neue Leserennen starten im Baukasten mit großem Feld für den Lesetext, Wortzahl, sichtbarer Längenbegrenzung und „Aufgabe hinzufügen“. Bestehende Leserennen vollständig laden. Titel, Lesezeit, Teams und bestehende weitere Einstellungen erhalten. Ein optionales kurzes englisches Beispiel zum Thema work placement darf nur einen leeren Entwurf füllen.
2. Zeige den Lesetext in der Vorschau mit Absatznummern anhand echter Leerzeilen. Die Nummern sind reine Darstellung. Beim Speichern, Exportieren und Starten bleibt der Text unverändert.
3. Biete die drei bestehenden Aufgabentypen direkt an. Auswahl mit genau einer richtigen Antwort, wahr/falsch/nicht im Text und Wort im Text mit bis zu fünf Lösungsvarianten. Nutze die bestehenden Grenzen für Aufgaben und Optionen. Zeige Fehler direkt an der jeweiligen Aufgabe. Keine stillen Kürzungen oder verlorenen Optionen.
4. Aufgaben können hinzugefügt, dupliziert, per Schaltfläche verschoben und entfernt werden. Beim Duplizieren Arrays unabhängig kopieren. Löschen absichern oder rückgängig machen. Tastatur und Touch unterstützen. Neue Felder in den sichtbaren Bereich bringen.
5. Zwischen Baukasten und Text wechseln. Gültige Inhalte müssen semantisch verlustfrei hin und zurück gelangen. Bei ungültigem Entwurf oder nicht darstellbaren Sonderzeichen den Wechsel mit verständlicher Fehlerstelle stoppen und alle Eingaben behalten. Teste Zeilenanfänge mit ?, +, - und = sowie Wortvarianten, Überschriften, Umlaute und Leerzeilen. Bestehende Altaktivitäten im Zweifel verlustfrei im Textmodus belassen. Speichern und Probelauf müssen denselben aktuellen Entwurf verwenden. Abbrechen verändert das gespeicherte Original nicht.
6. Bei ausreichend Platz Text und Aufgaben nebeneinander, auf schmalen Tablets untereinander oder als umschaltbare Ansichten. Keine langen Textzeilen über die gesamte 4K-Breite. Kein horizontaler Seitenüberlauf, keine neuen globalen Leisten. Bedienelemente beschriften und ausreichend große Touchflächen vorsehen.

## Abnahme

- Öffne ein altes Leserennen, ändere eine einzelne Aufgabe und vergleiche nach Speichern und erneutem Öffnen alle unberührten Werte. Prüfe auch Abbrechen, fehlerhaften Textimport, Überschreitung der Limits, Lösungsvarianten, Duplikat und Reihenfolge.
- Erstelle ein neues Leserennen mit allen drei Typen, wechsle zweimal die Ansicht und starte die vorhandene Probe. Prüfe Quiz, Baukasten und Studio auf Regressionen. Ergänze automatisierte Tests für die Umwandlung und den Browserablauf.
- In app ausführen und Ergebnis je Befehl im PR angeben. npm ci, npm run check, npm test, npm run build, node tests/lesebaukasten.mjs, npm run quizbaukasten, npm run mitvorbereiten. Fehlgeschlagene oder nicht ausführbare Tests ausdrücklich nennen.
- Screenshots mit Beispieldaten bei 1024, 1920 und 2560 CSS-Pixeln im PR zeigen. Zusätzlich 768 und 3840 auf Überlauf prüfen. Beschreibe bekannte Einschränkungen. Keine generierten Build-Dateien einchecken.

Sprachstufen, Vokabelhilfen für Schüler, neue Spielmodi, Belegaufgaben und Ergebnisanalyse bleiben einem separaten Folgeauftrag vorbehalten.
