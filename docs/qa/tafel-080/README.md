# Praxistest interaktiver Unterricht (0.80)

Stand 2. Januar 2027. Getesteter Produktstand: `main` `8b27ad6` (Merge #295, nach #294). Branch `deepseek/tafel-qa-080`, eigene Arbeitskopie. Nur Tests und Befunde unter `docs/qa/tafel-080/`; keine Produkt-, CI- oder Workflow-Änderung. Keine echten Daten, Konten, Schulserver oder externen Dienste; alle Schlüsselexperimente laufen lokal gegen den mitgelieferten Abgleich-Dienst mit erfundenen Namen.

## Kurzfassung

- 38 wählbare Formate aus `mitmachen.ts` und `formatsuche.ts` erfasst, dazu der nur interne `einsatz` als Sonderfall.
- 18 Formate im Schnellstart, 38 in der Sammlung, 20 nur in der Sammlung. In beiden Ausgaben identisch.
- Pflichtbefehle `npm run build`, `npm run leolive`, `npm run formatsuche`, `npm run tafelstandard`, `npm run quiztafel` nacheinander mit getrennten Builds: alle Exit 0. Zusätzlich `npm run check` 0/0 und `npm test` grün.
- Schnellstart-Praxislauf mit echtem Raum, Handy und Tafel: 18 Formate in L.E.O. und Leo Live je bei 1920×1080 und 3840×2160. Ergebnis: 70 von 72 Kombinationen bestanden; je einmal Schätzen bei 4K in beiden Ausgaben mit Befund F-080-01.
- Probelauf über die Sammlung: 38 von 38 Formaten in L.E.O. und 38 von 38 in Leo Live bestanden (1920×1080).
- Vertiefungen bestanden: Galerie mit Datei, mehrteilige Umfrage, Lückentext mit 20 Lücken, Quiz-Wettkampf, Gruppenbildung, PDF mit schwebendem Timer, freiwillige Phasen in Leo Live, spontaner Einstieg ohne Klasse/Phasen/Stundendatei.
- Kein Datenverlust und keine sichtbaren fremden Personendaten gefunden. Geprüft: Tafel ohne Namen, kein Originaldateiname in Lehrkraftansicht oder Download, bytegleicher Download, Datei nach dem Beenden nicht mehr abrufbar (404).
- Acht reproduzierbare Befunde, zuerst Lesbarkeit und abgeschnittene Inhalte an der Tafel. Keine Befunde zu Datenverlust oder Datenschutz.

## Umgebung und Grenzen

- Chromium 156.0.8078.149, headless, Linux; Node 24.21.0; Playwright 1.63.0.
- Getestet wurde der jeweilige Build (`build/`, `build-live/`, `build-test/`), nicht der Dev-Server.
- 4K mit 150 % Windows-Skalierung wurde als 2560 × 1440 CSS-Pixel bei `deviceScaleFactor: 1.5` simuliert. Die physische Fläche bleibt 3840 × 2160; das ist keine Messung auf einem echten Windows-Gerät.
- Keine echte Tafel, kein Touchscreen, kein Windows-PC, kein iPad/Safari/Firefox, keine Projektion aus der letzten Reihe, kein Schulnetz/IServ, kein WLAN-Ausfallversuch an einem echten Gerät. Alle Aussagen sind Browserproben mit simulierten Daten.

## Inventar

Quelle: `inventar.mjs` liest `MIT_ARTEN`, `PLAN_ARTEN`, `MIT_STANDARD`, `FORMAT_BEREICHE` und `formatTreffer` aus `app/src/lib/mitmachen.ts` und `formatsuche.ts`. `inventar-browser.mjs` prüft die tatsächlich gerenderten Einträge in beiden Builds.

Zahlen: 38 Formate, davon 18 im Schnellstart (9 Standard und 9 unter „Weitere Arten (9)“, eingeklappt) und 38 in der Sammlung (alle Kacheln sichtbar, auch die 20 ohne Schnellstart). In beiden Ausgaben 38 Sammlungskacheln und 18 Schnellstartarten. Der interne `einsatz` (Risiko-Frage) ist weder in `MIT_ARTEN` noch in `PLAN_ARTEN` und nicht direkt wählbar; er erscheint nur im Quiz-Wettkampf und ist deshalb kein eigenes Katalogformat. `wettkampf`, `lesen` und `ablauf` sind Rundenarten der Sammlung, keine `MitArt`. Beabsichtigter Unterschied: Galerie im Schnellstart nur Text, in der Sammlung Text, Text oder Datei, Datei erforderlich (E325).

| Art | Name | Bereich | Sammlung LEO | Sammlung Live | Schnellstart LEO | Schnellstart Live | Hinweis |
|---|---|---|---|---|---|---|---|
| wettkampf | Neues Quiz | Wissen testen & spielerisch üben | ja | ja | nein | nein | |
| lesen | Neues Leserennen | Lesen & Schreiben | ja | ja | nein | nein | |
| ablauf | Ablauf erstellen | Weitere Formate | ja | ja | nein | nein | mehrteilige Folge |
| umfrage | Umfrage | Meinungen & Stimmungsbilder | ja | ja | ja (Standard) | ja (Standard) | |
| janein | Ja / Nein | Meinungen & Stimmungsbilder | ja | ja | ja (Standard) | ja (Standard) | |
| skala | Skala 1–5 | Meinungen & Stimmungsbilder | ja | ja | ja (Standard) | ja (Standard) | |
| quiz | Quizfrage | Wissen testen & spielerisch üben | ja | ja | ja (Standard) | ja (Standard) | |
| schaetzen | Schätzen | Wissen testen & spielerisch üben | ja | ja | ja (Standard) | ja (Standard) | |
| reihenfolge | Reihenfolge | Ordnen & Strukturieren | ja | ja | ja | ja | |
| zuordnen | Zuordnen | Ordnen & Strukturieren | ja | ja | ja | ja | |
| graph | Triff den Graphen | Wissen testen & spielerisch üben | ja | ja | ja | ja | |
| zufall | Zufallsexperiment | Wissen testen & spielerisch üben | ja | ja | ja | ja | |
| daten | Klassendaten | Ideen sammeln & diskutieren | ja | ja | ja | ja | |
| wortwolke | Wortwolke | Ideen sammeln & diskutieren | ja | ja | ja (Standard) | ja (Standard) | |
| frei | Freie Antwort | Ideen sammeln & diskutieren | ja | ja | ja (Standard) | ja (Standard) | |
| fragen | Fragenbox | Ideen sammeln & diskutieren | ja | ja | ja | ja | |
| galerie | Galerie | Zusammenarbeit & Feedback | ja | ja | ja | ja | Schnellstart nur Text; Sammlung drei Abgabemodi |
| ampel | Verständnis-Ampel | Meinungen & Stimmungsbilder | ja | ja | ja (Standard) | ja (Standard) | |
| linie | Meinungslinie | Meinungen & Stimmungsbilder | ja | ja | ja (Standard) | ja (Standard) | |
| feedback | Feedback | Zusammenarbeit & Feedback | ja | ja | ja | ja | |
| themen | Themenvergabe | Zusammenarbeit & Feedback | ja | ja | ja | ja | |
| bildpunkt | Bildmarkierung | Ordnen & Strukturieren | ja | ja | nein | nein | |
| mindmap | Gemeinsame Mindmap | Ordnen & Strukturieren | ja | ja | nein | nein | |
| escape | Escape Room | Wissen testen & spielerisch üben | ja | ja | nein | nein | |
| duell | Vokabelduell | Wissen testen & spielerisch üben | ja | ja | nein | nein | |
| tps | Think–Pair–Share | Ideen sammeln & diskutieren | ja | ja | nein | nein | |
| interview | Partnerinterview | Ideen sammeln & diskutieren | ja | ja | nein | nein | |
| peer | Peer-Feedback | Zusammenarbeit & Feedback | ja | ja | nein | nein | |
| werkstatt | Anonyme Schreibwerkstatt | Lesen & Schreiben | ja | ja | nein | nein | |
| belege | Textmarkierung | Lesen & Schreiben | ja | ja | nein | nein | |
| fehler | Fehlerdetektiv | Lesen & Schreiben | ja | ja | nein | nein | |
| argumente | Argumentationswand | Ideen sammeln & diskutieren | ja | ja | nein | nein | |
| karten | Karten sortieren | Ordnen & Strukturieren | ja | ja | nein | nein | |
| mehrfach | Mehrfachauswahl | Wissen testen & spielerisch üben | ja | ja | nein | nein | |
| budget | Punktebudget | Meinungen & Stimmungsbilder | ja | ja | nein | nein | |
| luecken | Lückentext | Lesen & Schreiben | ja | ja | nein | nein | bis 20 Lücken |
| infogap | Info-Gap | Ideen sammeln & diskutieren | ja | ja | nein | nein | |
| rollen | Rollenspiel | Ideen sammeln & diskutieren | ja | ja | nein | nein | |

## Abdeckung

Legende: `bestanden`, `Fehler` (Befund-ID), `blockiert` heißt in dieser Matrix „nicht geprüft, kein Produktfehler, Grund in Klammern“, `entfällt` heißt „in diesem Einstieg nicht verfügbar“. `Stress` ist die Tafelprobe mit 32 Antworten, langen Aufgaben, Umlauten und langen Wörtern im Test-Build (`tafel-voll.mjs`), kein vollständiger Raumweg.

### Schnellstart: 18 Formate

Weg je Lauf: Schnellstart öffnen, gültige Eingabe, Start und Tafel, Tafel über „Beenden/Zurück“ schließen, Link kopieren, Handy tritt bei und antwortet, Lehrkraft löst auf, Ergebnis an der Tafel prüfen (Scrollen, Schrift, Tippflächen, Seitenblättern), Tafel schließen, Runde beenden.

| Format | LEO 1920 | LEO 3840 | Live 1920 | Live 3840 | Tafel-Stress 150 % | Probelauf LEO/Live 1920 | Anmerkung |
|---|---|---|---|---|---|---|---|
| umfrage | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | |
| janein | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | |
| skala | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | |
| quiz | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | |
| schaetzen | bestanden | Fehler (F-080-01) | bestanden | Fehler (F-080-01) | bestanden | bestanden/bestanden | 1080: 30 px zulässig, 4K: 30 px unter 36 px |
| reihenfolge | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | Stress bei 1080 mit F-080-02 |
| zuordnen | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | |
| graph | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | SVG-Achsenbeschriftung skaliert mit |
| zufall | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | |
| daten | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | |
| wortwolke | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | |
| frei | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | |
| fragen | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | erste Frage mit ~2 s Verzögerung, F-080-05 |
| galerie | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | Schnellstart nur Text |
| ampel | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | |
| linie | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | |
| feedback | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | |
| themen | bestanden | bestanden | bestanden | bestanden | bestanden | bestanden/bestanden | |

Abdeckungszahlen: LEO 18/18 bei 1080, 17/18 bei 4K; Leo Live 18/18 bei 1080, 17/18 bei 4K; Stress 19/19 Prüfobjekte bei 150 % (18 Schnellstartformate plus Lückentext). Der 150-%-Lauf nutzt den Test-Build; Leo Live wurde bei 150 % nicht als vollständiger Schnellstartraum wiederholt, nur Tafelkomponenten in den Vertiefungen.

### Nur Sammlung: 20 Formate

Mindestweg je Format: Beispiel über „Beispiele & Probelauf“ in der Sammlung öffnen, Probelauf starten, simulierte Klasse füllen, bis Ergebnis/Ende weitergehen, Probelauf beenden. Das ist in beiden Ausgaben bei 1920×1080 für alle 20 bestanden. Der zusätzliche echte Raumweg wurde nur für die vertieften Formate gefahren und ist sonst ausdrücklich nicht geprüft.

| Format | Probelauf LEO 1920 | Probelauf Live 1920 | Vollpfad LEO 1920 | Vollpfad LEO 4K/150 | Vollpfad Live | Grund für blockiert |
|---|---|---|---|---|---|---|
| wettkampf | bestanden | bestanden | bestanden (F-080-03) | bestanden (F-080-03) | blockiert (nur Probelauf) | keine Live-Runde gefahren |
| lesen | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | nicht vertieft, nur Probelauf |
| ablauf | bestanden | bestanden | bestanden (F-080-06) | bestanden (F-080-06) | blockiert (nur Probelauf) | Live nur Probelauf |
| bildpunkt | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| mindmap | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| escape | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| duell | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| tps | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| interview | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| peer | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| werkstatt | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| belege | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| fehler | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| argumente | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| karten | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| mehrfach | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| budget | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| luecken | bestanden | bestanden | bestanden (20 Lücken, F-080-06) | blockiert (Handy-Vollpfad; Tafel-Stress 4K/150 bestanden) | blockiert (nur Probelauf) | 4K nur Stress, nicht mit Handy |
| infogap | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |
| rollen | bestanden | bestanden | blockiert (nicht geprüft) | blockiert (nicht geprüft) | blockiert (nur Probelauf) | kein echter Raumweg |

### Vertiefung

| Prüfung | Umfang | Ergebnis | Beleg |
|---|---|---|---|
| Galerie mit Datei | LEO 1920; Sammlung „Datei erforderlich“; Handy lädt neu und steigt mit Code wieder ein; Upload wird einmal abgebrochen und neu versucht; Freigabe an der Tafel; Download; Beenden | bestanden: „Übertragung unterbrochen“ und zweiter Versuch erfolgreich; Download bytegleich (41792 Bytes, SHA256-Kurzform 336e7d8bee0f9e79); kein Originaldateiname; Tafel ohne Namen; nach Beenden 404 und kein Download-Knopf | `ergebnisse/vertiefung-galerie.json` |
| Mehrteilige Umfrage (Ablauf) | LEO 1920 und 3840; drei Umfragefragen, Fortschritt über „Als Nächstes“, Handy lädt bei Frage 2 neu und steigt mit Code ein, letzte Frage an der Tafel, Beenden; danach Abbruch mitten in einer neuen Frage | bestanden in beiden Größen; Handy zeigt nach Abbruch „Runde beendet“; F-080-06 bei der Folgeleiste | `ergebnisse/vertiefung-ablauf.json`, `vertiefung-ablauf-4k.json` |
| Lückentext | LEO 1920; 20 Lücken, 19 richtig und 1 falsch, Antwort ändern und erneut senden mit 20 von 20, Auflösen, Tafel | bestanden; Tafel zeigt „Ø 20 von 20“, Lösung und Punktestand; F-080-06 | `ergebnisse/vertiefung-luecken.json` |
| Quiz-Wettkampf | LEO 1920, 3840 und 2560×1440@1.5; zwei Fragen, Auflösen, Endstand, CSV, Beenden, erneuter Start | bestanden in allen Größen; CSV mit Anna A., 66 Bytes, 2 Zeilen; Neuversuch ohne alten Endstand; Hinweise F-080-03 | `ergebnisse/vertiefung-quiz-1080.json`, `-4k.json`, `-150.json` |
| Gruppenbildung | LEO 1920, 3840 und 2560×1440@1.5; 23 Namen, „je 3 Personen“, Gruppen an der Tafel, Rückweg, Namen ziehen | bestanden; 8 Gruppen, alle 23 Namen vollständig, kein Scrollen; effektive Schrift 19,2/38,4/25,6 px, Tippflächen ab 58/115/77 px | `ergebnisse/vertiefung-gruppen.json` |
| PDF mit schwebendem Timer | LEO 1920, 3840 und 2560×1440@1.5; Ganze Seite mit Timer daneben, Breite mit schwebendem Timer, Timer starten/pausieren | bestanden; Timer skaliert mit: schwebend 300 → 600 → 399,9 px, Zeit 64 → 128 → 85,31 px, seitlich 153,6 → 307,2 → 204,8 px; offene Tippflächen-/Schriftbefunde F-080-07 | `ergebnisse/vertiefung-pdf.json` |
| Freiwillige Phasen in Leo Live | build-live 1920, 3840 und 2560×1440@1.5; ohne Schulcode, mit Schulcode, Stundendatei `.leo-stunde` mit drei Phasen öffnen, „Ablauf begleiten“, Häkchen, Timer starten/pausieren/Fortsetzen/+2 min, Rückmeldung als Datei, Tafelauftrag, Begleitung aus, Stunde schließen | bestanden in allen Größen; Timer 20:00 → 19:59, Pause hält, +2 min ergibt 21:58; Rückmeldedatei `Unterricht.leo-rueckmeldung` mit drei Phasen, ohne Namen/Antworten; F-080-08 bei 1920 | `ergebnisse/vertiefung-live.json` |
| Spontaner Einstieg Leo Live | build-live 1920; frisches Profil ohne Klasse, Phasen oder Stundendatei; Schulcode setzen, Umfrage starten, Handy antwortet, beenden | bestanden; ohne Schulcode ist der Start gesperrt und „Schulcode fehlt“ bzw. der Briefkasten-Hinweis sichtbar; keine „Geöffnete Stunde“ | `ergebnisse/vertiefung-live.json` |

Nicht separat geprüft und daher nicht als bestanden gezählt: Abbruch und Wiedereinstieg für Lückentext, Quiz und die 16 nicht vertieften Sammlung-Formate; Lehrer-Verbindungsabbruch während des Abrufs (nur Schülerseite getestet); erneutes Öffnen einer Runde nach Server-Neustart in einem echten Raum (UI für „Runde wieder öffnen“ vorhanden, nicht durchgespielt); gleichzeitige Teilnahme mehrerer Geräte mit Namenskonflikt (durch bestehende Tests `handyrunden.mjs` abgedeckt, hier nicht wiederholt).

## Befunde

Keine Befunde zu Datenverlust oder sichtbaren fremden Personendaten. Die folgenden Befunde sind reproduzierbar am Stand `8b27ad6`. Screenshots liegen unter `bilder/`.

### F-080-01 Schätzen: Zielwert an der Tafel bei 4K nur 30 px (mittel)

- **Schritte:** Schnellstart, Schätzen, Frage und richtige Zahl eintragen, starten, Handy antwortet, „Auflösen“, „An die Tafel“ bei 3840×2160, 100 %.
- **Soll:** Tafelstandard E261: Grundschrift wächst bis 48 px, alle Größen Vielfache, Lesbarkeit mindestens 1/60 der Höhe (36 px bei 2160).
- **Ist:** Der Zielwert „86.400“ (.strahl.gross .ziel span, `app/src/lib/ui/MitErgebnis.svelte`) bleibt auf 30 px. Bei 1080 sind 30 px über der 18-px-Grenze, bei 4K darunter. Reproduziert in L.E.O. und Leo Live, je 3840×2160. 150 % (2560×1440 CSS) bleibt mit 30 px über der 24-px-Grenze.
- **Bild:** `bilder/F-080-01-schaetzen-4k-leo.png`, `bilder/F-080-01-schaetzen-4k-live.png`
- **Kleinster Regressionstest:** `LEO_CHROMIUM=/pfad/chromium LEO_AUSGABEN=leo LEO_GROESSEN=3840x2160 node docs/qa/tafel-080/proben/schnellstart-e2e.mjs --ausgabe /tmp/qa.json` → Exit 1, „FEHL leo 3840×2160 schaetzen Schrift zu klein: 30 („86.400“)“.

### F-080-02 Reihenfolge: Tafel läuft bei langer Aufgabe unten über (mittel)

- **Schritte:** Test-Build, Live-Stunde mit 32 Antworten, Reihenfolge-Frage mit der langen Frage aus `tafel-voll.mjs` und acht langen Schritten, Ansicht bei 1920×1080, 100 %. Die Tafel blättert (Seite 1 von 2), die Seite ist trotzdem 15 px höher als der Bildschirm.
- **Soll:** E261: Blättern statt Scrollen; `tafelstandard` und `tafel-voll` verlangen scrollHeight minus clientHeight ≤ 0.
- **Ist:** `scrollHeight - clientHeight = 15`; die untere Zeile „32 Antworten von 32“ ist angeschnitten. Bei 4K und bei 150 % tritt der Überlauf mit denselben Daten nicht auf.
- **Bild:** `bilder/F-080-02-reihenfolge-1080.png`
- **Kleinster Regressionstest:** `LEO_CHROMIUM=/pfad/chromium LEO_GROESSEN=1920x1080x1 node docs/qa/tafel-080/proben/tafel-voll.mjs --ausgabe /tmp/qa.json` → Exit 1, „FEHL 1920×1080@1 reihenfolge ... nichts zum Scrollen: 15/0“.

### F-080-03 Quiz-Wettkampf: Endstand mit zu kleinem CSV-Knopf und zu kleiner Adresse (mittel)

- **Schritte:** Quiz-Wettkampf aus der Sammlung starten, zwei Fragen beantworten, auflösen, „Endstand zeigen“, bei 1920×1080, 3840×2160 und 2560×1440@1.5 messen.
- **Soll:** Tafelstandard: Tippflächen mindestens 56 px, Schrift mindestens 1/60 der Höhe.
- **Ist:** Bei 1920×1080 ist der Knopf „Ergebnis herunterladen (CSV)“ 40 px hoch, die Adresse unter dem QR-Code 15,6 px (Grenze 18 px). Bei 4K bleibt die Adresse mit 31,2 px unter 36 px, der Knopf ist 60 px. Bei 150 % ist die Adresse 20,8 px (Grenze 24 px) und der Knopf 41 px (Grenze 56 px).
- **Bild:** `bilder/F-080-03-quiz-endstand-1080.png`
- **Kleinster Regressionstest:** `LEO_CHROMIUM=/pfad/chromium LEO_STRENG=1 LEO_B=3840 LEO_H=2160 node docs/qa/tafel-080/proben/vertiefung-quiz.mjs --ausgabe /tmp/qa.json` → Exit 1, Hinweis „Endstand: kleinste Schrift 31.2 px ..., Grenze 36.0 px“. Für 1080 analog mit `LEO_B=1920 LEO_H=1080`.

### F-080-04 Tafel-Reiter Klausur-Uhr, Erinnerung und Timer: viele Tippflächen unter 56 px (mittel)

- **Schritte:** Test-Build, Tafel mit laufender Mitmachen-Runde öffnen, Reiter Klausur-Uhr, Erinnerung und Timer bei 1920×1080, 3840×2160 und 2560×1440@1.5 messen. Die Messung rechnet das CSS-`zoom` der Tafel ein.
- **Soll:** E261: Tippflächen mindestens 56 px (bei 4K 100 % ist das erfüllt, bei 1080 und 150 % nicht).
- **Ist:** Bei 1920×1080 Klausur-Uhr 26 Bedienelemente unter 56 px, darunter die Vorgaben 60/75/90 min mit 48 px und Eingabefelder mit 38 px; Erinnerung 8 Elemente, darunter „in 5 min“ bis „in 45 min“ mit 34 px; Timer „Eigene Minuten“ 26 px. Bei 150 % Klausur-Uhr 7 (51 bis 53 px), Erinnerung 7 (45 bis 53 px), Timer 35 px. Bei 4K 100 % bleiben Timer „Eigene Minuten“ und Erinnerung „Eingabe Zeitpunkt“ mit 52 px unter der Grenze, Klausur-Uhr ist vollständig skaliert.
- **Bilder:** `bilder/F-080-04-klausur-uhr-1080.png`, `bilder/F-080-04-erinnerung-1080.png`, `bilder/F-080-04-klausur-uhr-150.png`
- **Kleinster Regressionstest:** `LEO_CHROMIUM=/pfad/chromium node docs/qa/tafel-080/proben/tafel-reiter.mjs` → Exit 1, Zeilen mit „kleine Knöpfe 26“ (Klausur-Uhr 1920), „kleine Knöpfe 8“ (Erinnerung 1920).

### F-080-05 Fragenbox: erste Frage erscheint erst nach dem nächsten Abruf (~2 s) (niedrig)

- **Schritte:** Schnellstart, Fragenbox, Handy stellt eine Frage, „Frage abschicken“; Lehrkraft wartet auf „1 Antwort“ und öffnet sofort die Tafel.
- **Soll:** Mit der ersten Antwort ist die Frage in Karte und Tafel sichtbar.
- **Ist:** Karte und Tafel zeigen „1 Antwort“ und „Noch keine Fragen“. Erst etwa 2,6 s später, nach dem nächsten Abruftakt, erscheint „Wird das Thema in der Klausur ausführlich vorkommen?“ samt „▲ 0“. Vermutlich die bekannte Svelte-Proxy-Falle beim erstmaligen Anlegen von `f.liste` in `fragenListe` (`const l = (f.liste ??= [])`); das ist eine Vermutung zur Ursache, der Anzeigebefund selbst ist gemessen.
- **Bild:** `bilder/F-080-05-fragenbox-sofort.png`
- **Kleinster Regressionstest:** `LEO_CHROMIUM=/pfad/chromium node docs/qa/tafel-080/proben/fragenbox-verzoegerung.mjs` reproduziert den Zustand (Status „bestanden“ bedeutet hier: Befund reproduziert; `sofort` enthält „Noch keine Fragen“, `nachWartezeit` die Frage). Nach einer Korrektur muss `sofort` die Frage enthalten.

### F-080-06 Folgeleiste der Tafel: Statuszeile nur 16,8 px, bei 4K 33,6 px (niedrig)

- **Schritte:** Sammlungseintrag mit einer Frage starten (z. B. mehrteilige Umfrage oder Lückentext), Tafel öffnen, kleinste sichtbare Schrift am unteren Rand messen.
- **Soll:** Mindestens 1/60 der Höhe: 18 px bei 1080, 36 px bei 2160 (E261, gleiche Schwelle wie `tafelstandard`).
- **Ist:** „Frage 3 von 3 · letzte Frage“ bzw. „Frage 1 von 1 · letzte Frage“ in `.folgeleiste` hat 16,8 px bei 1920×1080 und 33,6 px bei 3840×2160. Bei 150 % nicht separat gemessen, die CSS-Rechnung ergibt 22,4 px (nicht als Messung gezählt).
- **Bild:** `bilder/F-080-06-folgeleiste-1080.png`
- **Kleinster Regressionstest:** `LEO_CHROMIUM=/pfad/chromium LEO_STRENG=1 node docs/qa/tafel-080/proben/vertiefung-ablauf.mjs` → Exit 1, `hinweisSchrift` 16,8 px. Für 4K `LEO_B=3840 LEO_H=2160` → 33,6 px.

### F-080-07 PDF-Timer: Bedienflächen und Aufgabentext unter dem Tafelstandard (niedrig)

- **Schritte:** LEO-Tafel, Reiter PDF, PDF öffnen, „+ Timer“, bei „Ganze Seite“ und „Breite“ bei 1920×1080, 3840×2160 und 2560×1440@1.5 messen. Der Timer selbst läuft und pausiert.
- **Soll:** E261: Tippflächen mindestens 56 px, Schrift mindestens 1/60 der Höhe.
- **Ist:** Schwebender Timer: bei 1080 Griff/Durchsicht/Ansicht 36 px, Knöpfe 36 bis 40 px, Aufgabentext 15 px (Grenze 18 px); bei 4K Aufgabentext 30 px (Grenze 36 px), Knöpfe und Zeit skalieren (Zeit 128 px, Fenster 600 px); bei 150 % Knöpfe 48 px (Grenze 56 px), Aufgabentext 20 px (Grenze 24 px). Timer neben dem PDF: kleinster Knopf 32 px bei 1080 und 53,3 px bei 150 %. Die Zeit selbst skaliert korrekt (64/128/85,31 px; Fläche 153,6/307,2/204,8 px). Der frühere Backlog-Hinweis „schwebender Timer wächst bei 4K noch nicht mit“ bestätigt sich für die Größe des schwebenden Timers nicht, wohl aber für Schrift und Tippflächen.
- **Bilder:** `bilder/F-080-07-pdf-timer-1080.png`, `bilder/F-080-07-pdf-timer-4k.png`, `bilder/F-080-07-pdf-timer-150.png`
- **Kleinster Regressionstest:** `LEO_CHROMIUM=/pfad/chromium LEO_STRENG=1 node docs/qa/tafel-080/proben/vertiefung-pdf.mjs` → Exit 1, Hinweise zu Aufgabentext und Tippflächen.

### F-080-08 Leo Live Phasenansicht: Aktionsknöpfe nur 40 px hoch (niedrig)

- **Schritte:** Leo Live, Stundendatei mit Phasen öffnen, „Ablauf begleiten“, Knopfhöhen der geöffneten Stunde bei 1920×1080 messen.
- **Soll:** Mindestens 44 px als projektweite Touch-Untergrenze, auf der Tafel 56 px (E261).
- **Ist:** „Stunde schließen“, „Auftrag an die Tafel“, „Ablauf begleiten“, „Timer starten“ und „Rückmeldung speichern“ sind 40 px hoch. Bei 4K 80 px, bei 150 % 53 px. Kein Fehler der Funktion, aber ein zu kleines Ziel am Tafel-Touch.
- **Bild:** `bilder/F-080-08-live-phasen-1080.png`
- **Kleinster Regressionstest:** `LEO_CHROMIUM=/pfad/chromium LEO_STRENG=1 node docs/qa/tafel-080/proben/vertiefung-live.mjs` → Exit 1, Hinweis „kleinster Knopf in der Phasenansicht 40 px“.

## Priorisierte Reparaturliste

1. **F-080-02** zuerst: abgeschnittene Inhalte und unbeabsichtigtes Scrollen bei Reihenfolge mit langer Aufgabe (15 px Überlauf) beheben, weil Inhalt sichtbar fehlt.
2. **F-080-01**: Schätzen-Zielwert bei 4K an die Tafelgrundschrift koppeln (30 px auf das richtige Vielfache bringen), damit das Ergebnis aus der letzten Reihe lesbar ist.
3. **F-080-03**: Endstand des Quiz-Wettkampfs an den Tafelstandard anbinden: CSV-Knopf und QR-Adresse bei 1080/150 %, Adresse bei 4K.
4. **F-080-04**: Klausur-Uhr und Erinnerung bei 1080 und 150 % auf mindestens 56 px bringen, Timer-Eingabe mitnehmen; 4K 100 % ist bis auf zwei Eingabefelder in Ordnung.
5. **F-080-07**: Timer neben und über dem PDF: Tippflächen auf 56 px, Aufgabentext auf 1/60 der Höhe anheben.
6. **F-080-05**: Fragenbox-Liste beim ersten Eintrag sofort sichtbar machen (Proxy-Falle in `fragenListe` prüfen), damit die erste Frage nicht einen Abruftakt lang fehlt.
7. **F-080-06**: Folgeleiste von 0,7 auf mindestens 0,75 der Grundschrift anheben, prüfen bei 1080 und 4K.
8. **F-080-08**: Aktionsknöpfe der Live-Phasenansicht auf mindestens 44 px, möglichst 56 px, anheben.

## Offene Geräteprüfungen

- Echte Tafel bei 1920×1080 und 3840×2160, jeweils 100 %, mit Blick aus der letzten Reihe und Antippen mit Finger bzw. Stift.
- Echte Windows-Skalierung 150 % auf 4K (hier nur 2560×1440 CSS bei `deviceScaleFactor 1.5` simuliert).
- Windows-OPS-Tafeln, feste Tafeln mit gespiegeltem Bild, HDMI-Splitter und Presenter-Fernbedienung.
- Schulrechner mit IServ, Edge-PWA oder Windows-Paket, mehrere offene Fenster, Benutzerwechsel und WLAN-/Serverausfall. Kein Schulserver, kein Konto und kein Versand an reale Teilnehmer.
- Firefox, Safari/iPad, Touch-Bedienung ohne Maus, Screenreader und reduzierte Bewegung wurden nicht geprüft.
- Die 20 Sammlung-only-Formate sind nur über den Probelauf geprüft; echte Raumwege mit Handy fehlen für 16 davon, bei Lückentext, Galerie und Ablauf fehlen 4K/150-Vollpfade mit Handy. Leo Live wurde bei 150 % nur für die Phasenansicht und die Tafelkomponenten der Vertiefungen geprüft, nicht für alle 18 Schnellstartarten.

## Belege und Reproduktion

- Inventar: `inventar.mjs` erzeugt `inventar.json`; `proben/inventar-browser.mjs` prüft die DOM-Kacheln in beiden Builds, Ergebnis `ergebnisse/inventar-browser.json`.
- Pflichtbefehle und Exitcodes: `ergebnisse/pflichtbefehle.md`.
- Schnellstart-Praxislauf: `proben/schnellstart-e2e.mjs`, Ergebnisse `ergebnisse/schnellstart-e2e-{leo,live}-{1080,4k}.json`; je Lauf Schritte, Messung, Fehler, Bildschirmfoto bei Fehler.
- Tafel-Stress: `proben/tafel-voll.mjs`, Ergebnisse `ergebnisse/tafel-voll-{1080,4k,150}.json`.
- Tafel-Reiter: `proben/tafel-reiter.mjs`, Ergebnis `ergebnisse/tafel-reiter.json`.
- Probelauf je Format: `proben/probelauf-alle.mjs`, Ergebnisse `ergebnisse/probelauf-{leo,live}.json`.
- Vertiefungen: `proben/vertiefung-*.mjs` und `proben/fragenbox-verzoegerung.mjs`, Ergebnisse unter `ergebnisse/`.
- Alle Proben bauen nichts selbst; vorher in `app/` nacheinander `npm run build`, `npm run leolive` und mindestens einmal `npm run tafelstandard` oder `npm run quiztafel` ausführen, damit `build/`, `build-live/` und `build-test/` zum selben Stand gehören. Chromium über `LEO_CHROMIUM=/pfad/zu/chromium` setzen. `LEO_STRENG=1` macht Hinweise zu Schrift und Tippflächen in den Vertiefungsproben zum Fehlerausgang.
- Keine Build-Verzeichnisse, keine Browserprofile und keine vollständigen Rohprotokolle eingecheckt; nur Skripte, kompakte JSON-Ergebnisse und die 13 Befundbilder.
