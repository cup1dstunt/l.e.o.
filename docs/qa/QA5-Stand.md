# QA 5 · Stand der Konsolidierung

Bezugsstand ist main `216ea51` nach [#209](https://github.com/cup1dstunt/l.e.o./pull/209). Dieser Überblick ordnet die vorhandenen Nachweise ein. Eine Freigabe für echte Schuldaten steht aus.

## Was als Nächstes zu prüfen ist

| Bereich | Stand und nächste Handlung |
|---|---|
| QA 3 · Technik | [Auftrag für DeepSeek](https://github.com/cup1dstunt/l.e.o./blob/63a4df47e1ac0e460fc14ebb4e8669cfa0263619/docs/qa/QA3-DeepSeek.md). Bericht ausstehend. Zuerst Sichtschutz und konkurrierende Geräteänderungen aus [QA 1](QA1-Prioritaeten.md) erneut bewerten, danach Wiederherstellung und Berechnungen. |
| QA 4 · Bedienung | [Auftrag für Claude](https://github.com/cup1dstunt/l.e.o./blob/63a4df47e1ac0e460fc14ebb4e8669cfa0263619/docs/qa/QA4-Claude.md). Bericht ausstehend. Vollständige Unterrichtsabläufe, Dialoge, Navigation und Geräte prüfen. [Offene Nutzerwünsche](../BACKLOG.md#unterricht-und-tafel) mit der Bedienung abgleichen. |
| QA 5 · Zusammenführung | Für jeden neuen Befund Fall-ID, geprüften Commit, Reproduktion, Auswirkung und Gegenprobe verlinken. Doppelte Ursachen aus QA 1, 3 und 4 zusammenführen. Datenverlust, falsche Noten, Verwechslungen und sichtbare Personendaten zuerst behandeln. Bedienhürden und neue Wünsche getrennt führen. |
| Feedback & Entwicklung | Separater Entwurf [#210](https://github.com/cup1dstunt/l.e.o./pull/210). Vor einer Übernahme verzögerte Kontoladung, Diktatstart und Bildschirmfreigabe nach Sperre oder Abmeldung mit zwei Testkonten nachprüfen. EWH hat einen [eigenen PR](https://github.com/cup1dstunt/ewh/pull/174). |

## Import nach QA 2

- **Umgesetzt im Prototyp.** #204 und #205 sichern Dateiimporte und die Abrufreihenfolge ab. #206 prüft fehlende Fehlzeiten, Verspätungen und Termine sowie unbrauchbare Erstabrufe. #207 ergänzt die manuelle Personenzuordnung. #209 behandelt mehrere Datenquellen, Wiederholungen und veraltete Vorschauen. [QA 2F](qa2f-tests/BERICHT.md) beschreibt den Zustand vor #209, [QA 2G](qa2g-tests/BERICHT.md) die Reparaturen.
- **Verbleibender Sonderfall.** Eine alte Vorschau mit freier LUSD-Kennung kann einer zwischenzeitlich angelegten Person ohne jede Kursmitgliedschaft bei passenden Stammdaten die ausgewählten Kurse hinzufügen. Im simulierten Paket blieben dabei die Änderungszähler auf null. Der normale Abruf filtert Personen ohne Kurs aus. Für C16-08 vor einer Änderung den tatsächlichen Aufrufweg klären.
- **Offen.** Bei rückwärts laufender Uhr kann der Abrufzeitpunkt zurückgehen. Der Schutz nach Neuladen bei künstlich vertauschten Paketen ist getrennt von erreichbaren Bedienwegen zu beurteilen. Vollständigkeit realer Schulberichte und lokale Vorgaben bleiben [Schulfragen](../FRAGEN_SCHULE.md).

### Vergleichsläufe auf dem in #209 geprüften Stand 83c4b9d

| Prüfsatz | Bestanden | Fehlgeschlagen | Fachlich offen |
|---|---:|---:|---:|
| [QA 2C](qa2c-tests/README.md) | 183 | 4 | 10 |
| [QA 2F](qa2f-tests/README.md) | 98 | 3 | 3 |

C01-01 vergleicht historische Ergebnisse. C02-29, C13-09 und C13-16 decken den späteren manuellen Lösungsweg nicht vollständig ab. F1-23 erwartet die direkte Namensänderung, F1-31 zählt den sicheren Konfliktstopp als Fehler und B-F2-05 wartet beim erneuten Import auf einen weiteren Konflikt. Die alten Ergebnisse bleiben sichtbar. Die neuen QA-2G-Prüfungen belegen die geänderten Wege. Zahlen verschiedener Prüfsätze wegen überlappender Fälle nicht addieren.

## Grenzen des Projektgedächtnisses

Der vollständige frühere Chat „L.E.O. Verbesserungen“ lag für diesen Abgleich nicht vor. Die übermittelte letzte Nachricht wurde mit dem Code abgeglichen. Weitere historische Vorschläge erst nach Quellenprüfung als beschlossen oder verworfen einordnen.
