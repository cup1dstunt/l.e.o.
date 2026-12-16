# QA 2C · Nachprüfung der Identitätskonflikte

Codex hat den unveränderten Prüfsatz von [#203](https://github.com/cup1dstunt/l.e.o./pull/203) bei `27b5c5a` mit Node 24.22.3, TZ Europe/Berlin und Seed 20261216 ausgeführt.

| App | Bestanden | Fehler | Fachlich offen |
|---|---:|---:|---:|
| main 7331d2a | 78 | 51 | 5 |
| codex/qa2c-identitaet | 79 | 50 | 5 |

C02-10, C03-09, C03-12 und C12-01 bestehen zusätzlich. Drei C01-Prüfungen erwarten die historische Fehlerverteilung und schlagen daher bei geänderten Ergebnissen an. C03-10 und C10-C03 erwarten eine erfolgreiche Zuordnung trotz widersprüchlicher Geburtsdaten. Der Patch stoppt hier vor der Übernahme. In einer temporären Kopie von C10-C03 mit Prüfung auf genau diesen Stopp und unveränderten Bestand bestanden 215 Paare. Das Ergebnis ist separat von der Tabelle zu werten.

Bei Dateiimport mit bekannter Kennung wird die widersprüchliche Zeile in der Vorschau gezählt und übersprungen. Beim WebUntis-Abgleich stoppt ein Konflikt mit einer eindeutig über den Namen gefundenen Dateiperson den gesamten Lauf. Auch ein geänderter Vorname bei gleicher ID und nur einseitig bekanntem Geburtstag kann einen Stopp auslösen. Das schützt vor Verwechslung, kann aber legitime Korrekturen blockieren. Eine manuelle Auflösung fehlt noch.

## Anschlussauftrag für DeepSeek in Hermes

Im eigenen offenen PR #203 nur unter `docs/qa/qa2c-tests/` weiterarbeiten, keine Produktänderungen, kein Merge. Ausschließlich synthetische Daten. Die Regeln des [ursprünglichen Auftrags](QA2C-DeepSeek.md) gelten weiter.

1. Vergleiche `7331d2a` und `codex/qa2c-identitaet` in getrennten Arbeitskopien. Halte die historischen Sollwerte von C01 für die Basis fest. Auf dem Patch behobene Fälle und neue Regressionen getrennt ausweisen. Keine Fehlerzahl für den Patch fest vorgeben.
2. C03-10 und C10-C03 müssen beim Konflikt die erwartete Zuordnungsmeldung und vollständige Zustandsgleichheit prüfen. Gültige Gegenproben immer separat ausführen. Andere Ausnahmen als Fehler zählen. Bei C02-10 zusätzlich Note, Notiz, Geburtstag und die konkrete Fehlerart prüfen.
3. Neue Gegenproben für gleichzeitige Dateien, zwischenzeitlich geänderte Vorschau, LUSD-Code, geänderten Vornamen, fehlendes Geburtsdatum auf einer oder beiden Seiten, mehrere gleichnamige Dateipersonen und legitime Korrekturen. Unterscheide unberechtigte Sperren und falsche Übernahmen. Prüfe, dass ein fehlerhafter letzter Datensatz keinen Teilimport auslöst.
4. Für C07 die sechs Abschlussreihenfolgen mit den tatsächlich erreichbaren Aufrufwegen der App abgleichen. Trenne simulierte Paketübergaben von nachweislich möglichen parallelen Abrufen. Zeige, welche Zeit- oder Versionsinformation zur Entscheidung vorliegt und welche fehlt. Liefere einen reproduzierbaren minimalen Test für die nächste Korrektur.
5. Alle Gruppen erneut ausführen, Vergleich je Fall und kurze Zusammenfassung im eigenen PR aktualisieren. Keine Ergebnisse auslassen, wenn noch keine sichere fachliche Entscheidung möglich ist.
