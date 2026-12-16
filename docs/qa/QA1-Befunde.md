# L.E.O. · QA 1 · Erste Befunde

**Prüfstand** [main 2736ced1](https://github.com/cup1dstunt/l.e.o./tree/2736ced1bf396ccd2ee3d0a0e74698cb76ede471) · 16.12.2026 · Node 22.20 auf Windows · ausschließlich synthetische Daten.

## Entscheidung

Vor dem Einsatz mit sensiblen Daten am Beamer und vor paralleler Bearbeitung von Gesprächen auf mehreren Geräten zuerst QA-01 und QA-02 absichern. QA-03 betrifft die Zuverlässigkeit einer zentralen Kennzahl. Die erste Runde enthält weder Korrekturen am Produkt noch eine Freigabe.

Die beiden Prüfaufträge [Claude](QA1-Claude.md) und [DeepSeek](QA1-DeepSeek.md) sind vorbereitet. Der [Abgleich mit DeepSeek](QA1-Review-DeepSeek.md) liegt vor. Die [Gegenprüfung von Claude und gemeinsame Priorisierung](QA1-Prioritaeten.md) fasst die offenen Punkte zusammen.

## QA-01 · P0 · Erweiterter Sichtschutz lässt personenbezogene Einzelheiten sichtbar

**Nachweis** In Chrome mit dem Tabellenbereich der Klassenleitungsroute, App-CSS, synthetischer Klasse, simuliertem Speicher und ohne eingebettete Nebenkomponenten geprüft. Kein vollständiger Gerätetest. Mit beiden Sichtschutzattributen am Dokument war die Detailüberschrift um 6 px weichgezeichnet. Name, Quote, Fehlgrund, Klassenbucheintrag und Geburtstagszeile hatten weder selbst noch bei einem Vorfahren einen Filter oder eine Ausblendung.

**Stellen** `app/src/lib/typen.ts` Z. 725 beschreibt den erweiterten Schutz. `app/src/routes/+layout.svelte` Z. 164–167 setzt die Attribute. `app/src/app.css` Z. 153–160 schützt markierte Bereiche. In `app/src/routes/klassenleitung/+page.svelte` Z. 420–431 und 462–477 fehlt die entsprechende Abdeckung.

**Gegenprobe im vollständigen Build** In der Fantasieklasse aus `app/tests/rundgang.mjs` einer Fehlzeit einen erfundenen Grund und der Person eine erfundene Notiz geben. Erweiterte Option einschalten, Person aufklappen, Sichtschutz umschalten. Auch beim nachträglichen Aufklappen, bei Filterwechsel und im Klassenplan prüfen. An der Tabelle insbesondere `.zeile-klick .quote`, `.unter .tage-liste` und die Vorfahren prüfen.

**QA 2** Beim erweiterten Schutz zusammengehörige personenbezogene Bereiche einschließlich Details, Filterergebnissen und eingeblendeten Titeln abdecken. Den Standardmodus für Noten respektieren. Bei aktiver Projektion prüfen, ob eine echte Ausblendung sensibler Texte gegenüber rein optischer Unschärfe erforderlich ist. Fokus und Rückkehr nach Ausschalten testen.

## QA-02 · P0 · Parallele Änderungen an verschiedenen Personen können verloren gehen

**Nachweis** Reproduziert auf Funktionsebene mit `entscheiden` und `einstellungenMischen`. Gerät A schreibt Gespräch A und Zeiträume K. Gerät B ändert auf demselben Ausgangsstand Gespräch B, eine Minute später. Bei ausstehender lokaler Änderung wählt der Abgleich die entfernte Fassung. Im Ergebnis bleibt nur B, K fehlt. In der Gegenrichtung kann ein auf A gelöschter Eintrag durch eine spätere unabhängige Änderung auf B zurückkehren. Ein vollständiger Zwei-Geräte-Lauf genau dieses Konflikts steht aus.

**Stellen** `app/src/lib/ablage.ts` Z. 23–26 führt Einstellungen unter einem Schlüssel. `app/src/lib/abgleich.ts` Z. 22–27 und 145–154 bevorzugt den jüngeren Datensatz mit Sonderregeln für Untis und Leitung. `app/src/lib/speicher.svelte.ts` Z. 727–755 prüft beim Zusammenführen nur diese beiden Teilbereiche. Die Karten `leitungGespraeche` und `leitungZeiten` liegen daneben.

**QA 2** Gemeinsamen Ausgangsstand je Eintrag berücksichtigen. Unabhängige Änderungen erhalten, Löschungen ausdrücklich behandeln, Konflikte derselben Person sichtbar machen. Auch die Entscheidung zum erneuten Speichern und Versenden des zusammengeführten Datensatzes prüfen. Zwei isolierte Geräte offline bearbeiten, anschließend beide Reihenfolgen synchronisieren und neu laden. Keine bloße Vereinigung der Karten, die gelöschte Einträge wiederherstellt.

## QA-03 · P1 · Eine Bestätigung ändert den Stichtag der Quote

**Nachweis** Eine versäumte Stunde am Vortag, eine geplante Stunde um 14 Uhr am Abrufstag. Abgleich um 09 Uhr Berliner Zeit. Ohne bestätigte Zeiträume zählen Tabelle und Bericht 1 von 2 Stunden (50 %). Nach Bestätigung desselben ganzen Halbjahres zählen beide 1 von 1 (100 %). Der spätere Unterricht ist zum Abrufzeitpunkt noch nicht erfolgt.

**Stellen** `app/src/lib/klassenleitung.ts` Z. 103–117 zählt den ganzen Abrufstag. `app/src/lib/klassenzeiten.ts` Z. 27 und 43–47 grenzt nur die bestätigte Variante auf abgeschlossene Tage ein.

**QA 2** Einen gemeinsamen Stichtag für die Statistik festlegen. Empfehlung sind abgeschlossene Tage vor dem Berliner Abgleich. Klassenplan, offene Vorgänge und heutige Meldungen weiter aktuell lassen. Tabelle, Filter, Profil, Schwellen, Bericht und Reststunden für denselben Stand prüfen. Gegenprobe morgens, abends, im Offlinebetrieb und über den Jahreswechsel.

## QA-04 · P1 · Doppelte Fehlzeit erzeugt trotz unklarer Daten eine Tabellenquote

**Nachweis** Die synthetische Doppelung desselben Eintrags liefert bei zwei Planstunden eine Tabellenquote von 100 %. Profil und Bericht enthalten keine belastbare Quote. Die Probe belegt den Fehler bei direkter Eingabe. Ob der reguläre Import diese Dublette durchlässt, muss DeepSeek prüfen.

**Stellen** `app/src/lib/klassenleitung.ts` Z. 352–360 und 478–491 sowie `app/src/routes/klassenleitung/+page.svelte` Z. 81 und 425.

**QA 2** Validierte persönliche Kennzahlen für alle Darstellungen und Schwellen verwenden. Eindeutige Dubletten höchstens einmal zählen, bei widersprüchlichem Status keine scheinpräzise Zahl. Eine zweite, unbeteiligte Person als Kontrollfall behalten.

## QA-05 · P2 · Unterschiedliche Vertrauensregeln für die Klassenbuchliste

**Nachweis** Bei derselben Person mit eindeutiger ID und abgeleiteter Klassenbuchliste zeigen Tabelle und Einzelprofil 50 %. Der Gesprächsbericht unterdrückt die Quote, weil er einen vollständigen Export verlangt. Das ist eine offene Produktentscheidung. Die strengere Regel für den Ausdruck kann beabsichtigt sein.

**Stellen** `app/src/lib/klassenleitung.ts` Z. 491 und `app/src/lib/gespraechsbericht.ts` Z. 19–21.

**QA 2** Den Unterschied in der Vorschau verständlich erklären. Je einen Test mit abgeleiteter Liste, vollständigem Export und fehlender ID vorsehen.

## Prüfprotokoll

Die folgenden 21 vorhandenen Suiten liefen lokal einzeln mit `node --experimental-strip-types app/tests/NAME.test.ts` auf den Dateien des genannten Stands. Bei der Vorbereitung fehlten zunächst einzelne Abhängigkeiten und Binärfixtures im lokalen Auszug. Nach Ergänzung aus demselben Commit bestanden alle Läufe.

| Arbeitsbereich | Suiten | Ergebnis |
|---|---|---|
| WebUntis und Klasse | untis, untisimport, untisverlauf, klassenleitung, fehlzeiten, fehlzeitmuster, zugehoerigkeit | 7 bestanden |
| Noten und Klausuren | rechnen, auswertung, klausur, klausurplan, nachschreiben | 5 bestanden |
| Planung und Unterricht | planung, projekt, methodenkarten, mitvorbereiten, galerie, sammlung, teilen | 7 bestanden |
| Sicherung und Dateiwechsel | sicherung, dateimodus | 2 bestanden |

20 Suiten meldeten zusammen 1.505 erfolgreiche Einzelprüfungen unterschiedlicher Art. dateimodus meldete lediglich „ok“. Die Anzahl ist kein Maß für die Testabdeckung.

**Zusatzproben** Im Repo-Stamm mit Node 22.20 ausführen.

```sh
node --experimental-strip-types docs/qa/QA1-Proben.mjs
```

Die Ausgabe dokumentiert Zustände und ist kein automatischer Freigabetest. Die verschlüsselte Sicherung enthielt nach Öffnen Gespräch und Zeiträume, der Notizmarker war im verschlüsselten JSON nicht lesbar. Das Druckdokument enthielt ihn nur mit Freigabe. Die Rechenprobe mit 30 Personen, 600 Blöcken und 1.800 Fehlereignissen benötigte lokal im Median 22,9 ms, maximal 26,6 ms bei zehn Messungen nach zwei Aufwärmläufen. Gemessen wurden Klassenstand, Vergleich und Terminmuster ohne Darstellung. Das ist keine iPad- oder Gesamtlaufzeit.

**Bestehende CI** [Lauf zu PR #194](https://github.com/cup1dstunt/l.e.o./actions/runs/49644504448) war im zweiten Anlauf grün. Der vorherige Timeout in `app/tests/galeriebilder.mjs` Z. 134 bleibt ein Hinweis zur Teststabilität. Der Dateivergleich zwischen geprüftem PR-Kopf und dem hier verwendeten main-Stand ist leer. Diesen Lauf getrennt von den lokalen Tests werten.

## Noch offen

1. Im vollständigen Build Sichtschutz und Zweigerätekonflikt nachstellen. Bis dahin mit realen Daten keine Klassenleitung projizieren und Gespräche sowie Zeiträume nur auf einem Gerät bearbeiten.
2. Die [ausstehenden Unterrichtsabläufe](QA1-Prioritaeten.md) mit synthetischen Daten nachprüfen und die Ergebnisse ergänzen.
3. In QA 2 erst Regressionstests, dann getrennte Korrekturen. In QA 3 den kompletten Browserlauf, Gerätewechsel, Wiederherstellung, Update und Performance mit gefüllter Klassenleitung erneut prüfen. Eine echte iPad-Prüfung, vollständige Datenschutzprüfung und ein lokaler Vergleich mit Schul-WebUntis stehen aus. Keine echten Schülerdaten ins Repository übertragen.
