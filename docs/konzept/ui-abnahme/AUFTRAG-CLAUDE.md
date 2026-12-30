# Claude Sonnet · Stundenabschluss und Methoden

Von aktuellem main starten, AGENTS.md und [E321 mit Bildpaaren](README.md) lesen. Für jede Ansicht vor dem Eingriff die ausdrückliche Freigabe der betreffenden Bilder nach E317 prüfen. Bis dahin nur Bestandsaufnahme und Testplanung. #279 dient als Vorlage. Keine Entwurfsdateien in die App kopieren.

1. Eigener PR für 2b. Den bestehenden Abschluss erweitern. Bei „Teilweise“ die erste offene Phase auswählen und den Vorschlag editierbar halten. Erst die Bestätigung schreibt den Stand und übernimmt offene Phasen genau einmal. Hausaufgaben und Rückgängig erhalten. Offene Phasen rückwärtskompatibel und optional speichern. Alte Stunden ohne diese Information bleiben gültig. Keine Änderung der Fortsetzungskarte in diesem PR.
2. Teste vollständige und teilweise Abschlüsse, Abbruch, Doppelklick, Neuladen, Rückgängig und Altbestände. Dokumentiere das Verhalten bei schon geplantem Folgetermin und fehlendem Folgetermin. Keine fremde Planung überschreiben.
3. Danach eigener PR für 3a–3c nach Freigabe einschließlich des neuen Zeitfilters. Kombinationen, Trefferzahl, Rücksetzen und Reihenfolge testen. Für neue sichtbare Zustände wie eine leere Trefferliste zuerst Bildpaare vorlegen. 3d separat mit den geprüften Inhalten von DeepSeek anbinden. Probelauf darf keine echte Unterrichtsrunde starten.
4. 1a, 1b und 2a bleiben ein eigener Folgeauftrag. Live-Speicher und Inhaltskatalog unangetastet lassen.

Je PR Tests und Svelte-Check ausführen, echte Desktop- und Tablet-Aufnahmen mit synthetischen Daten gegen die Vorlage prüfen. Abweichungen vor Übernahme erneut vorlegen. Kein eigenständiger Merge.
