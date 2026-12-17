# QA 5 · Stand der Konsolidierung

Basis der Stabilisierung ist main `a31cfb4` nach #210–213. Beide Prüfberichte beziehen sich auf die App vor Integration des Feedback-Werkzeugs (`216ea51`). Eine Freigabe für echte Schuldaten steht aus.

## Was als Nächstes zu prüfen ist

| Bereich | Stand und nächste Handlung |
|---|---|
| QA 3 · Technik | [Bericht](qa3-tests/BERICHT.md) und [Reparaturauftrag Hermes](Phase1-Hermes.md). Die Fallkennungen unten bündeln die Befunde aus [QA 1](QA1-Prioritaeten.md) und QA 3. |
| QA 4 · Bedienung | [Bericht](qa4-tests/BERICHT.md) und [Reparaturauftrag Claude](Phase1-Claude.md). Q4-06, 11 und 13 liegen bei Codex. Klausurformulare im Browser geprüft. Q4-16 ist ein Bedienhinweis. [Unterrichtswünsche](../BACKLOG.md#unterricht-und-tafel) bleiben separat. |
| QA 5 · Zusammenführung | Für jeden neuen Befund Fall-ID, geprüften Commit, Reproduktion, Auswirkung und Gegenprobe verlinken. Doppelte Ursachen aus QA 1, 3 und 4 zusammenführen. Datenverlust, falsche Noten, Verwechslungen und sichtbare Personendaten zuerst behandeln. Bedienhürden und neue Wünsche getrennt führen. |
| Feedback & Entwicklung | [#210](https://github.com/cup1dstunt/l.e.o./pull/210) ist integriert. Kontowechsel, Sperre und verzögerte Medienfreigaben mit `npm run feedback` prüfen. Reale Geräte und Browserberechtigungen separat abnehmen. |

## Phase 1 · Codex

npm test, Typprüfung und Build liefen erfolgreich. Der Rundgang über 183 Seitenaufrufe und alle 99 Feedback-Prüfungen bestanden. Kontowechsel, verspätete Diktatstarts und Bildschirmfreigaben wurden mit simulierten Quellen geprüft.

Auf App-Commit `792a9b9` bestehen alle zehn T3-Browserfälle mit beiden Seeds (20261217 und 20261218). S-01 bis S-05 sind für diese Prüfwege behoben. Der Schalter bleibt beim Neuladen im selben Tab aktiv. Die zusätzliche Verdeckung in Klassenleitung und Suche setzt „Auch Fehlzeiten und Notizen“ voraus. Der visuelle Schutz ersetzt die Gerätesperre nicht.

[Browserprüfung](phase1-browser.mjs) auf `16a1d14` bestanden. Sie prüft Q4-06 (Tab, Umschalt+Tab, Escape und Fokusrückgabe), Q4-11 (mindestens 32 px hohe Namenslinks), Q4-13 (Sprung zum Inhalt) und das Umschalten bei offenem Notendialog. Nur Chromium, keine echten Touchgeräte. Zwei ältere Hinweise aus `fantasie.test.ts` bleiben separat offen (GH-Stammdaten 1/17 und B3-Sitzplangänge).

## Technische Reparaturen nach QA 3

DeepSeek meldet auf `216ea51` je Testlauf 57 Fälle, davon 29 bestanden, 26 fehlgeschlagen und zwei fachlich offen. Mehrere Fälle betreffen dieselbe Ursache. Der Bericht enthält Reproduktion und Gegenproben je Kennung. #212 liefert Tests und Nachweise. Die folgende Tabelle beschreibt den Ausgangsstand. Für S-01 bis S-05 die Gruppe T3 mit Browser wiederholen. Für Tastatur und offenen Notendialog nach dem Build zusätzlich `node docs/qa/phase1-browser.mjs` im Repo-Stamm ausführen.

Codex hat das Ergebnis mit Seed `20261217` einschließlich Chromium reproduziert. Mit Seed `20261218` wurden nur die 29 Logikfälle wiederholt (12 bestanden, 15 fehlgeschlagen, zwei fachlich offen).

| Reihenfolge | Befund | Abnahme nach der Reparatur |
|---|---|---|
| 1 · Sichtschutz (S-01 bis S-05) | Klassenleitung, Suche, Kursdialoge und Meldungen geben Personendaten preis. Neuladen deaktiviert den Schutz. | Bei aktivem Schutz mit offenen Dialogen und nach F5 auch Tooltips und zugängliche Beschriftungen auf Klarnamen und vertrauliche Angaben prüfen. |
| 2 · Speichern und Wiederherstellen (D-01, D-02, D-07) | Sofortiges Neuladen verliert Eingaben. Bei simuliertem Schreibfehler meldet die App Erfolg. Unvollständige Sicherungen lösen Ausnahmen aus. | Änderungen vor Verlust sichern oder warnen. Erfolg erst nach dauerhaftem Schreiben melden. Bei Fehlern alten Bestand nach Neustart nachweisen. |
| 3 · Geräteabgleich (D-03 bis D-06) | Unabhängige Änderungen an Einstellungen und Personen gehen verloren. Gelöschte Einträge kehren zurück. | In beiden Reihenfolgen synchronisieren, auch bei gleichem Zeitstempel. Unabhängige Änderungen erhalten und widersprüchliche Bearbeitungen oder Löschungen sichtbar klären. |
| 4 · Fehlzeiten (R-01 bis R-08) | Stichtag, Doppelstunden, Dubletten und gemischte Quellen führen zu abweichenden Quoten. | Tabelle, Profil und Bericht mit denselben Daten vergleichen. Ohne belastbaren Nenner keine 0 % ausweisen. |

**Gesondert prüfen.** R-09 zeigt bei OSZ für zwei mündliche Prozentangaben ohne `wert` ein leeres Ergebnis statt 70 %. Die [Kurseingabe](../../app/src/routes/kurs/[id]/+page.svelte) setzt bei Prozentangaben auch `wert`. Vor einer Änderung klären, ob Import oder Altbestände reine Prozentzellen liefern können. Ein Fehler im regulären Eingabeweg ist damit noch nicht belegt.

**Fachlich offen.** Für T4-05 die OSZ-Umrechnung bei einer mündlichen 2,5 klären, für T4-10 die Bezugsgruppe des Gesprächsberichts bei abgeleiteter Klassenliste.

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
