# L.E.O. für Berufsschule und FOS

Arbeitsplan vom 13.12.2026 · Ausgangspunkt main 229f891 · Stand pro Paket im jeweiligen PR aktualisieren.

## Leitplanken

- Ein Unterrichtsthema, eine Methode oder eine Aktivität darf für sich stehen. Keine Pflicht zu Phasen, Lernziel, Zeitangaben, Gruppeneinteilung oder Material. Bestehende ausführliche Stundenblätter bleiben nutzbar.
- Keine Parallelklassen-Funktion und keine besonderen Abläufe für Wahlpflicht, Religion oder Ethik. Bestehende Importlogik und Doppelzählungsschutz erhalten.
- Keine neuen Bedienelemente im laufenden Unterricht für Hilferufe, Rollenwechsel, Zusatzphasen, Gruppenstatus oder Reflexion. Vorhandene Live-Funktionen erhalten. Die Teilnahme und Ergebnisanzeige der ausdrücklich gewünschten Formate gehören zum jeweiligen Format.
- Desktop und iPad zuerst. Smartphone-Optimierung der Lehreransicht zuletzt. Die Schüleransicht auf dem Handy muss bei jeder neuen Aktivität funktionieren.
- Kleine, einzeln prüfbare PRs. Bestehende Daten weiter lesbar halten, neue Felder optional einführen. Vor Änderungen an Synchronisation, Server oder Datenformat Kompatibilität, Löschung und Rückweg testen.

## 1 · Mehr Platz und schnelle Orientierung

1. Klassen, Planung, Klassenplanung und Klassenleitung bei breiten Fenstern erweitern. Mehr Karten pro Reihe und Platz für Tabellen. Fließtext und Formulare nicht pauschal über 4K strecken. Full HD und Tablets behalten ihre bisherigen Breitenregeln. Dann die übrigen Ansichten einzeln prüfen, insbesondere Notenbuch, Kalender, Stundenplan und Heute.
2. Bestehende Kacheln „Halbjahr und Stunden“ und „Woche“ in der Klasse erhalten. Aussagekräftige Zahlen und direkte Sprungziele für Klausuren und Materialien ergänzen, keine zusätzlichen kleinen Buttons rechts oben. Bei alter Ansicht installierte Version mit main vergleichen.
3. Klassenleitung nach allen vorhandenen Spalten in beide Richtungen sortieren. Sortierung sichtbar und per Tastatur bedienbar machen. Danach Fehlstunden, Minuten, Verlauf und Filter ergänzen.

Abnahme bei 768, 1024, 1366, 1920, 2048, 2560 und 3840 CSS-Pixeln, auch mit Zoom, links/rechts platzierter Leiste und großen Schriften. Kein horizontaler Seitenüberlauf. Tabellen dürfen innerhalb ihres Rahmens scrollen.

### Ergänzung zur Grobplanung der Klasse

Die Unterrichtsreihen stehen vor dem unveränderten Klausurmenü. Jede Reihe kann mehrere optionale Fähigkeiten tragen. Verschieben, Blockzahl ändern und im Vorrat ablegen erhalten die Zuordnung. Das Stundenblatt zeigt die Ziele der Reihe. Stunden werden nur durch ausdrückliche Zuordnung für den Übungsstand gezählt. Einzelmarkierungen und bisherige Nachweise bleiben über den aufklappbaren Bereich unter dem Zeitstrahl zugänglich. Der Rückblick bleibt erhalten.

## 2 · Interaktive Planung vereinfachen

- In Sammlung.svelte die Liste kommender Stunden und die dauerhafte Schrittführung entfernen. Hilfe auf Abruf. Oben Quiz, Leserennen, Galerie, Ablauf erstellen sowie „Alle Formate“. Darunter durchsuchbare eigene Aktivitäten mit Filtern nach Format, Fach, Thema, Stufe, Favoriten und Einsatzstatus.
- Bearbeiten, Probelauf und „Zur Stunde“ direkt erreichbar. Duplizieren, Export, Archiv und Löschen im Menü. Erst bei Zuordnung Klasse und Termin wählen. Phase optional, ohne stillschweigende Zuweisung zur ersten Phase. Direkt aus einem Stundenblatt die Stunde übernehmen.
- Ein Klick auf Galerie öffnet „Galerie erstellen“ mit Arbeitsauftrag, Abgabeart, Vorschau Handy/Tafel und Freigabe. Jedes vorhandene Format erhält passende Bezeichnungen, Eingaben, Validierung und Speichern-Aktion. Kein generisches „Frage 1“ für Einzelaktivitäten. Alte Links, Suche und gespeicherte Folgen testen.
- „Weiteres Format hinzufügen“ wechselt verlustfrei zum Ablauf. Schritte aus der Sammlung einfügen, verschieben, kopieren und entfernen. Bestehende Fragenfolgen unterstützen. Für Quiz und Leserennen eigene Schritttypen vorsehen und Übergänge im Probelauf prüfen.
- Leserennen um grafischen Editor, Absatznummern, Wortzahl, Sprachstufe, Vokabelhilfen, Belegaufgaben, Textsichtbarkeit, Probelauf, Aufgabenanalyse und Fehlerwiederholung ergänzen. Modi mit Tempo, ohne Tempo oder mit Gesamtzeit. Textimport erhalten.

Abnahme mit leerer und gefüllter Sammlung, Bearbeiten einer Altaktivität, Abbruch, Kopie, Mischablauf und Zuordnung ohne Phasen. Tests der bisherigen Führung durch gleichwertige Tests der neuen Wege ersetzen.

## 3 · Galerie mit Gruppenabgaben

Stand in [PR #168](https://github.com/cup1dstunt/l.e.o./pull/168) · Text oder verschlüsselte PDF/PPTX über ein Gerät pro Gruppe. Die Abgabe ist an den Platz im Raum gebunden. Der Gruppenname dient als Beschriftung. Die Lehrkraft lädt Dateien vor Raumende herunter, auch unter „Vorher gefragt“. Texte können an die Tafel. Der Probelauf simuliert nur Text. Maximal 10 MiB je Datei, 64 MiB je Raum und 192 MiB insgesamt im Dienst. Löschung bei Raumende, Ablauf nach vier Stunden Inaktivität oder Neustart. Noch offen sind feste Gruppenzuordnungen und weitere Formate.

- Text, Datei oder beides erlauben. Zuerst PPTX und PDF, anschließend ODP, DOCX und Bilder nach Bedarf. Download für die Lehrkraft genügt zunächst für Präsentationen. Keine automatische Office-Ausführung. Abgabe, Fortschritt, Wiederholung bei Abbruch und Austausch einer Datei vor Freigabe ermöglichen.
- Vorab Serverbetrieb, Speichergrenzen, Reverse Proxy und Löschfristen klären. Nur für einen offenen, berechtigten Raum hochladen. Pro Gruppe, Datei und Raum begrenzen. Tatsächliches Format prüfen, Makroformate ausschließen, zufällige interne Namen und private Ablage außerhalb des Webroots. Keine Binärdaten in synchronisierten Unterrichtsobjekten.
- Nur Lehrkraft und eigene Gruppe haben vor Freigabe Zugriff. Keine öffentlich erratbaren Links. Freigabe je Beitrag, Widerruf, Aufräumen auch nach Abbruch, Ablauf oder Neustart. Keine personenbezogenen Dateinamen auf der Tafel.
- Tests mit echter PPTX, defekter Datei, falschem Typ, Übergröße, parallelen Gruppen, fremdem Raum, getrennter Verbindung, abgelaufener Sitzung und Löschung. Textgalerie bleibt ohne Dateidienst nutzbar.

## 4 · Methoden ohne Planungsaufwand

Stand in [PR #169](https://github.com/cup1dstunt/l.e.o./pull/169) · Eine Kurzplanung kann über „Als vorbereitet markieren“ für die Wochenübersicht abgeschlossen werden. Im Stundenblatt genügt die Auswahl einer der 15 Methoden. Eigene Vorlagen übernehmen nur die Methodendetails. Die letzte Methode lässt sich erneut auswählen. Stationen unterstützen Pflicht und Wahl, Dauer, Verschieben und freie oder feste Reihenfolge. Ältere Listen mit Stern oder „(Wahl)“ bleiben lesbar. Material und Arbeitsauftrag gelten je Methode. Gruppeneinteilung und Phasen bleiben optional.

Direkt im Stundenblatt „Methode hinzufügen“ wählen, Methode anklicken, fertig. Ohne Unterrichtsphase speichern und erneut öffnen. Details nur bei Bedarf ausklappen. Letzte Auswahl und eigene Vorlagen anbieten. Bestehende Methodenkennzeichnungen übernehmen. Eine Konfiguration ist auch ohne Namen oder feste Gruppen möglich.

- Gruppenpuzzle mit optionalen Expertenthemen, Arbeitsaufträgen, Material und Gruppengröße.
- Stationenlernen mit schnell eingefügter Stationsliste, Pflicht/Wahl, Material, Reihenfolge und Dauer.
- Gruppenarbeit mit editierbaren Rollensätzen, etwa Moderation, Zeit, Protokoll, Präsentation und Sprachbeobachtung. Rollen zunächst als Planungsvorlage.
- Placemat und Lerntempoduett einbinden. Danach Fishbowl, Kugellager, World Café, Speed Dating, Vier Ecken, Gallery Walk, Gruppenrallye, Debatte, Mystery und Schreibgespräch als Vorlagen.
- Optional für detaillierte Planung verschiebbare Phasen, Material, Differenzierung, Zeitbudget und verknüpfte Aktivitäten. Keine neue Live-Steuerung.

Abnahme mit einer leeren Stunde, einer Stunde nur mit Methode und einer ausführlichen Planung. Schnellweg mit höchstens zwei Auswahlaktionen ab geöffnetem Stundenblatt, ohne Pflichtdialog.

## 5 · Klassenleitung und Fehlzeiten

Stand in [PR #168](https://github.com/cup1dstunt/l.e.o./pull/168) · Personen- und Klassenauswertung mit Fächern, Monat, Wochentag und Blockbeginn. Bestehende Klassen einmal vollständig abgleichen. Grundlage ist die aktuelle Klassenliste über das Halbjahr. Individuelle Ein- und Austrittsdaten fehlen. Ergänzt sind Listenfilter (offen, UE, Verspätungen, ab 20 oder 30 Prozent), Klassenmedian, Vergleich der letzten vier abgeschlossenen Unterrichtswochen mit den vier davor und eine Matrix mit Terminen je Wochentag und Blockbeginn. Die Auswertung nutzt die aktuelle sichtbare Liste unabhängig vom temporären Tabellenfilter. Die laufende Woche des Berliner Abgleichzeitpunkts sowie Wochen ohne Unterricht bleiben beim Vergleich außen vor. Färbung ab drei Terminen je Feld. Die Tagesmuster aus [PR #188](https://github.com/cup1dstunt/l.e.o./pull/188) zeigen weitere Zeitfenster und Einzeltermine. Die Verteilung oberhalb der Schülerliste filtert nach Halbjahresquote. Für den Anstieg, Gleichstand und Rückgang gelten dieselben acht abgeschlossenen Unterrichtswochen der Klasse. Mindestbasis pro Person und Vierwochenzeitraum sind zehn Einheiten an mindestens vier Tagen. Der Vergleich nutzt die angezeigten Quoten auf eine Nachkommastelle. Bei bestätigten Zeiträumen bleiben Tage außerhalb der individuellen Zugehörigkeit unberücksichtigt. Ohne Stunden gibt es keine Zuordnung zur niedrigsten Gruppe. Serien und Termine sind als Filter und in den Personendetails verfügbar. Die Entschuldigungsdauer bleibt offen.

- Ab zwei aufeinanderfolgenden vollständig versäumten Unterrichtstagen. Höchstens drei Kalendertage Abstand, keine Ferien oder unterbrochene Zugehörigkeit dazwischen.
- Letzter Unterrichtstag vor und erster nach benannten Ferien im Berliner Kalender oder WebUntis, maximal sieben Tage Abstand. Bei Unterricht während der Ferien entfällt der betreffende Ferienvergleich.
- Klausuren aus zugeordneten Kursen und sichtbare eintägige Prüfungstermine mit Kursbezug. Unterscheidung zwischen Prüfungstag und angrenzenden Unterrichtstagen bis drei Tage Abstand. Mehrere Termine am selben Tag zählen einmal je Kategorie. Die Teilnahme an der Prüfung lässt sich daraus nicht ableiten.
- Nur abgeschlossene Tage vor dem Berliner Abgleichdatum im Halbjahr. Keine automatische Bewertung, keine neuen WebUntis-Abfragen.

### Gesprächsbericht

Eine Person in der Klasse aufklappen und „Gesprächsbericht“ wählen. „Drucken / PDF“ verwendet die Vorschau. Die Notizen werden nur nach ausdrücklicher Auswahl mitgedruckt. Vereinbarungen und Wiedervorlage gehören immer zum Ausdruck. Schließen verwirft Änderungen. „Gespräch speichern“ ersetzt den Eintrag dieser Person für Klasse und Halbjahr in den L.E.O.-Einstellungen. Wiedervorlagen erscheinen in der Klassenleitung des betreffenden Halbjahres. Es gibt keine automatische Benachrichtigung.

Der Bericht zeigt Monatswerte sowie Quoten nach Fach und Wochentag. Das Szenario teilt die bisherigen Fehlstunden durch alle geplanten Einheiten. Es erscheint nur, wenn der Restplan zur Gesamtsumme passt. Keine neuen Abfragen in WebUntis. Die individuelle Zugehörigkeitsdauer bleibt offen.

### Prüfpunkte

1. WebUntis-Abruf und Klassenleitung um gehaltene Einheiten je Fach, Datum und Zeitfenster erweitern. Klassenweite Basis für Regelunterricht nutzen. Ausfälle, Doppelstunden, gekoppelte Termine, Eintritt/Austritt, kurze Abgleiche, fehlende Fächer und unvollständige Daten prüfen. Historische Daten ohne Fachbasis erst nach vollständigem Abgleich auswerten. Kein Nenner bedeutet „Keine Daten“.
2. Gesamtquote in der Tabelle belassen. Klick oder Tastatur öffnet eine Detailkarte mit Übersicht, Fächern, Entwicklung und Einzelereignissen. Quote = (E + UE + offen) / gehaltene Einheiten im selben Zeitraum. Verspätungen separat. Immer Zähler, Nenner, Stand und Zeitraum anzeigen. Sichtschutz übernehmen.
3. Filter für offene Fälle, UE, Verspätungen, Schwellen und Anstieg. Vergleich der letzten vier Schulwochen mit den vier davor, Monatsverlauf, ganze Tage, isolierte Stunden, Serien, Tagesränder, Feriennähe, bekannte Klausurtermine und Entschuldigungsdauer, soweit Daten vorhanden.
4. Klassenansicht mit Median, Durchschnitt, Verteilung, Anwesenheitsverlauf, Fächern, Verspätungen und Wochentag/Stunden-Heatmap. Nur vergleichbare Bezugsgrößen nutzen. Hinweise erst bei ausreichender Fallzahl, mit konkreten Ereignissen, ohne Motivzuschreibung. Keine automatischen Sanktionen.
5. Gesprächsbericht als PDF, Wiedervorlage, Zeitvergleich und transparentes Anwesenheitsszenario. Nur expliziter Export mit Vorschau.

## 6 · Alle 15 neuen Formate in vier prüfbaren Gruppen

Paket A · Drei Einzelaktivitäten in der Planung, auch in Fragenfolgen kombinierbar. Mehrfachauswahl mit einem Punkt pro Treffer und einem Punkt Abzug pro falscher Auswahl, mindestens null. Punktebudget mit 3, 5 oder 10 Punkten pro Gerät. Lückentext mit bis zu acht Lücken (___) und Lösungsvarianten mit |. Auflösung an der Tafel, keine Übernahme ins Notenbuch.

| Paket | Formate | Ziel |
| --- | --- | --- |
| A | Mehrere richtige Antworten mit Teilpunkten, Priorisierung mit Punktebudget, Lückentext | Bestehende Bausteine wiederverwenden |
| B | Textmarkierung mit Belegvergleich, Fehlerdetektiv, Argumentationswand, Karten sortieren | Textarbeit und Prüfungsvorbereitung |
| C | Think–Pair–Share, Partnerinterview, Peer-Feedback, anonyme Schreibwerkstatt | Austausch in Paaren und Gruppen |
| D | Bildmarkierung, gemeinsame Mindmap, Escape Room, Vokabelduell | Visuelles Arbeiten und spielerisches Üben |

Pro Format eine Beispielaktivität, passende Eingaben, Schüleransicht, Tafelansicht, Probelauf und Einbindung in Abläufe. Nach jedem Paket einzeln ausprobieren lassen. Kein Ausbau der allgemeinen Live-Werkzeugleiste. Bestehende Formate auf Überschneidungen prüfen.

### Paket B · Textarbeit und Prüfungsvorbereitung

Textmarkierung mit optionalen Musterbelegen und Fehlerdetektiv mit Korrekturvorschlägen arbeiten mit bis zu acht Abschnitten. Nur die Lehrkraft sieht individuelle Korrekturen. Auf der Argumentationswand werden Beiträge einzeln freigegeben. Bei Karten sortieren werden unterschiedliche Einordnungen verglichen. Für vorgegebene Lösungen bleibt Zuordnen verfügbar.

### Umsetzung Paket C

- Think–Pair–Share mit lokaler Denknotiz und einer gemeinsamen Abgabe. Partnerinterview mit Rollenwechsel und Peer-Feedback mit Kriterien laufen jeweils zu zweit an einem Gerät. Eine automatische Paarbildung oder Geräteverknüpfung ist nicht erforderlich.
- Schreibwerkstatt mit lokalem Entwurf und zwei Überarbeitungshinweisen. Nur die Endfassung wird übermittelt. Ein gemischter Ablauf mit Werkstatt läuft komplett ohne Namensliste. Der Server verwendet pro Aufgabe eine neue zufällige Beitragskennung. Inhalt und Zeitpunkt können dennoch Rückschlüsse zulassen.
- Alle vier Formate lassen sich mit Beispielen ausprobieren. Vor der Anzeige an der Tafel gibt die Lehrkraft jeden Beitrag frei, auch nach Änderungen. Nur die lokale Probe simuliert die Freigabe bei Zeitablauf.

### Umsetzung Paket D

„Ablauf erstellen“ → „Beispielablauf laden“ öffnet den editierbaren Englisch-Fall *The Missing Shipment*. Der Versandfehler bei #741 führt über das Vokabelduell und drei Schlösser zur Antwort an den Kunden. Erst beim Speichern entsteht ein Sammlungseintrag.

- Bildmarkierung mit einem korrigierbaren Punkt je Gerät. JPG, PNG oder WebP werden im Browser als kleines JPEG ohne Originalnamen neu kodiert. Das Bild ist Teil der Aktivität und wird im Raum geteilt. Nur freigegebenes Material verwenden und die Lesbarkeit im Probelauf prüfen.
- Gemeinsame Mindmap mit zwei bis sechs Ästen und bis zu einem Begriff pro Ast und Gerät. Die Lehrkraft gibt eine Abgabe zusammen frei. Gleiche Begriffe pro Ast werden gezählt. In der lokalen Simulation gibt der Zeitablauf die Beispiele frei.
- Escape Room mit zwei bis acht Schlössern, optionalen Hinweisen und wiederholten Versuchen. Nur das vollständig gelöste Rätsel wird nach Bestätigung gesendet.
- Vokabelduell zu zweit am selben Gerät. Beide übersetzen nacheinander dieselben zwei bis acht Wörter. Ein Punkt je Treffer. Die Tafel zeigt nach Auflösung die Treffer je Wort ohne Namen.
- Escape und Duell vergleichen auch Alternativen mit |. Die Geräte erhalten SHA-256-Prüfwerte für die Selbstkontrolle. Kurze Lösungen bleiben erratbar. Das Lehrgerät prüft die übermittelten Antworten erneut. Reine Übungsformate ohne Notenübernahme.

## 7 · Kanban-Board für Gruppenprojekte

In der Gruppenarbeit unter „Kanban“ führt jede Projektgruppe ihr eigenes Board. Vier Startaufgaben sind optional. Einzelaufgaben können für alle Gruppen als unabhängige Kopien angelegt werden. Statuswechsel funktionieren am Griff und über die Spaltenauswahl.

- Speicherung bei der Projektgruppe, schreibgeschützt nach Projektabschluss. Wieder öffnen über „Gruppen & Bewertung“. Löschen mit dem Projekt. Bestehende Sicherungen und verteilte Kopien bleiben separat erhalten.
- Offline-Gruppenkopie als HTML zum Öffnen im Browser auf einem gemeinsamen Gerät. Nur an diese Gruppe geben. Enthält Projekttitel, Gruppenname, Thema, Karten, Material und zugewiesene Kurznamen. Keine Noten, Notizen oder fremden Gruppen. Kopien nach Projektende löschen. Keine Fernlöschung, Anmeldung oder automatische Synchronisation.
- Die Gruppe speichert geänderte Statuswerte vor dem Schließen als JSON. Die Lehrkraft prüft die Quelle und Vorschau und bestätigt die Übernahme. Kartenkennung und Version müssen stimmen. Bei Konflikten bleibt die ganze Rückgabe unangetastet. Änderungen an verschiedenen Karten können nacheinander übernommen werden. Die Rückgabe ist kein Identitätsnachweis.
- Die Bearbeitung in L.E.O. nutzt den vorhandenen Projektabgleich. Für parallele Bearbeitung auf mehreren Lehrkraftgeräten gibt es keine zusätzliche Sperre. Material ist ein Hinweis oder HTTPS-Link.

### Gemeinsames Board per Gruppenlink

- Lehrkraft startet die Freigabe am verbundenen Gerät und gibt den QR-Code oder Link ausschließlich an die Gruppe weiter. Jeder mit dem Link kann diese Aufgabenkopie lesen und ihren Status ändern. Keine Prüfung der Identität. Vor Gruppenwechseln Freigabe beenden.
- Acht Stunden ab Start, vorzeitig widerrufbar. Aufgabentexte, Material, zugewiesene Kurznamen und Gruppentitel liegen AES-GCM-verschlüsselt im Arbeitsspeicher des Dienstes. Der Schlüssel steht im Linkfragment und beim Projekt. Anzahl, Spaltenpositionen und Versionszähler sind für den Dienst sichtbar. Keine Noten oder Beobachtungen. Die Schüleransicht benötigt HTTPS.
- Die Gruppe kann auf mehreren Geräten gleichzeitig arbeiten. Versionsprüfung pro Karte verhindert stilles Überschreiben. Bei Konflikten den aktuellen Stand prüfen. Die Lehrkraft sieht im geöffneten Kanban die Änderungen aller geteilten Gruppen und kann nach Beenden wieder bearbeiten.
- Vor Stundenende „Stand sichern & Link beenden“ verwenden. Ablauf und Serverneustart verwerfen den temporären Raum. Im Projekt bleibt der letzte abgerufene Stand. Während der Freigabe möglichst nur ein Lehrkraftgerät verwenden. Keine Fernlöschung bereits gelesener Inhalte.

## Abschluss pro Paket

Svelte-Check, Unit-Tests, Build und betroffene Browserabläufe aus app ausführen. Ergebnisse und offene Prüfungen im PR festhalten. Für neue Schülerformate Lehrkraft und mindestens zwei getrennte Teilnehmer testen. Vor Freigabe auf Hardware die Touch-Bedienung sowie QHD und 4K mit typischer Betriebssystemskalierung prüfen. Abschließend kleine Lehrerbildschirme nachziehen.
