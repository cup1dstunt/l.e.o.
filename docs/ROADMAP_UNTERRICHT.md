# Unterricht, Bedienung und Leo Live

Stand 30.12.2026 · [E317 und V22](ENTSCHEIDUNGEN.md) · [Backlog](BACKLOG.md)

**Ziel für Live** ist ein Unterrichtsstart an einem beliebigen Schulrechner ohne Einweisung. Für das persönliche L.E.O. sollen Unterrichtsvorbereitung, Durchführung und Dokumentation unmittelbar ineinandergreifen.

**Status** — Die Abnahme ist verbindlich. IServ ist der vorhandene Verteilweg. Die [UI-Auswahl und Aufträge nach E321](konzept/ui-abnahme/README.md) konkretisieren die folgenden Vorschläge. Weitere unbestätigte Punkte bleiben Vorschläge, einschließlich Reihenfolge, Zuständigkeiten und Pilotzielen. Vor jedem Paket den aktuellen Stand prüfen, vorhandene Funktionen erweitern und Fortschritt am passenden Backlog-Eintrag mit PR und Abnahmestand nachführen.

## Abnahme

Für jede sichtbare Änderung beider Ausgaben, auch kleine Korrekturen, neue Ansichten und alle Aufträge an andere KIs, gilt E317.

1. **Vorher** — Den aktuellen Stand der betroffenen Ansicht mit erfundenen Daten aufnehmen. Bei neuen Ansichten den bisherigen Einstieg zeigen.
2. **Nachher** — Vor Eingriffen in die App einen separaten visuellen Entwurf erstellen und als Screenshot kennzeichnen. Für jede betroffene Ansicht beide Bilder nebeneinander mit gleicher Aufgabe, Datenlage, Auflösung und Skalierung vorlegen. Bei Tafeländerungen Full HD und 4K berücksichtigen.
3. **Entscheidung** — Unterschiede kurz nennen und auf Konstantins ausdrückliche Freigabe der gezeigten Variante warten. Bei Änderungen erneut vorlegen. Weder ein allgemeines Lob noch ein Entwicklungsauftrag ersetzt diese Abnahme.
4. **Umsetzung** — Erst jetzt die freigegebene Variante im Produkt umsetzen. Im PR Bezug auf Entwurf und Freigabe festhalten und die echte Ansicht per Screenshot gegen den Entwurf prüfen. Abweichungen vor Übernahme erneut abstimmen. Datenschutzregeln aus [AGENTS.md](../AGENTS.md) beachten.

## 1 · Leo Live im Schulbetrieb

**Vorhanden** sind die [eigene Web-Ausgabe](LEO_LIVE.md), der Schul-Briefkasten, Klassenwahl bei eingerichteten Listen, Schnellstart, Sammlung, Methoden, Gruppen, Tafel, Sprechkarten, Schreibtrainer und Entscheidungsgeschichten. Der Windows-Rollout und die Abnahme auf echten Schulgeräten stehen aus.

**Spontaner Unterricht bleibt ein eigener Einstieg.** Leo Live lässt sich ohne L.E.O., Stundendatei, Phasen oder Abschlussmeldung nutzen. Für eine geöffnete Stunde sind die [freiwillige Begleitung und die Rückmeldung](konzept/live-ablauf/README.md) als Entwurf nach E317 vorgelegt. Zeitablauf und fachliche Erledigung sind getrennt. Auch mit geöffnetem Plan bleiben die bisherigen Werkzeuge direkt erreichbar.

### IServ

Die Schule verteilt Software auf **Schulrechner und Lehrerrechner per IServ-Softwareverteilung**. Diese Verteilung ist unabhängig von IServ-SSO oder einem IServ-Modul in Live. Für G17/P32 bleibt die Paketwahl offen. Das [ältere EXE-Konzept](konzept/windows-interaktiv/KONZEPT.md) liefert Anforderungen.

| Variante | Was die Schul-IT mit einem Testpaket prüfen sollte |
|---|---|
| Edge-PWA | Kann IServ die Edge-Richtlinie WebAppInstallForceList zuverlässig setzen und entfernen? Installation bei frischem Windows-Profil, eigenes Fenster, Verknüpfungen, erster Online-Start, Cache und Rückkehr zur vorherigen Webversion prüfen. |
| Windows-App | Signierte EXE mit unbeaufsichtigtem Installer, alternativ MSI/MSIX nach IServ-Unterstützung. Bei WebView2 die Laufzeit prüfen. Paketgröße, Geräteinstallation, Erkennung, Upgrade, Rücknahme und Deinstallation erproben. |

**Bestätigt am 29.12.2026 durch Konstantin** — Es gibt keine persönlich zugewiesenen Dienstgeräte. An den gemeinsam genutzten Lehrerrechnern meldet sich jede Lehrkraft mit ihrem IServ-Benutzernamen und Passwort bei Windows an. Ihr persönliches Windows-Konto ist mit ihrem IServ-Profil verknüpft. Eine automatische Anmeldung in Leo Live (SSO) ist damit noch nicht belegt. Für den Pilot ist der Wechsel zwischen persönlichen Windows-Profilen der Regelfall. Windows-Profildaten wandern zwischen Lehrerrechnern mit. Bei der Windows-Anmeldung werden die persönlichen IServ-Netzlaufwerke automatisch eingebunden. Welche Edge- und Live-Daten mitwandern, ist noch zu prüfen. Die Anmeldung an Klassenraumrechnern und die Edge-Profilverwaltung sind separat zu klären.

**Vorschlag für vorbereitete Materialien** — Den vorhandenen Dateiexport und -import über das persönliche IServ-Laufwerk auf zwei Rechnern erproben. So lässt sich eine Unterrichtsdatei auch dann übernehmen, wenn die lokale Live-Sammlung am anderen Rechner fehlt. Keine automatische Synchronisation voraussetzen.

**Gemeinsamer Versuch** — Mit der IT Paketformate, Richtlinien, Ausführungskonto und Profilwechsel klären. Beide Wege mit identischer Live-Version auf einem Klassenraum-PC und auf demselben Lehrerrechner mit zwei verschiedenen Windows-Testkonten prüfen ([IT-Checkliste](qa/live-iserv/IT-CHECKLISTE.md)). Für jeden Lauf Aufwand der IT, nötige Nutzeraktionen, Startzeit, Fehler und verbleibende Daten protokollieren.

- Standardnutzer ohne lokale Adminrechte, Desktop- und Startmenüsymbol, zentral vorgegebene Serveradresse, keine eingebetteten Geheimnisse. Öffnen von `.leo-aktiv` per Doppelklick samt Vorschau testen.
- Erststart und Folgestart getrennt testen. WLAN abschalten, Schulserver ausfallen lassen, Benutzer wechseln und nach Absturz neu starten. Timer, Tafel, lokale PDFs und Gruppenbildung sollen verfügbar bleiben. Handyteilnahme über HTTPS im Schülernetz separat prüfen.
- Updates zentral steuern, laufende Stunden schützen, Rücknahme und vollständige Deinstallation nachweisen. Erst anhand der Ergebnisse Aufwand, Datenschutz, Zuverlässigkeit und Funktionsumfang vergleichen und die Wahl dokumentieren.

### Sitzung und Start

- **Lehrerrechner mit persönlichen Windows-Profilen** — Live über IServ für alle vorgesehenen Benutzer bereitstellen. Sammlung und Einstellungen je Profil getrennt halten. „Unterricht beenden“ soll die laufende Stunde bereinigen. Allein die gemeinsame Nutzung der Hardware rechtfertigt keine automatische Löschung der persönlichen Sammlung. Mehrere offene Fenster im selben Profil weiterhin prüfen.
- **Gemeinsames Anmeldeprofil, falls vorhanden** — Gaststart mit temporärer Sammlung, Schulprofil und Standardfavoriten. Zugriff auf Klassenlisten nur mit Berechtigung. „Unterricht beenden“ beendet die Runde, bietet Export an, schließt Materialien, löscht temporäre Namen, Daten und Schlüssel und zeigt den neutralen Start. Auch Abmeldung, Absturz, verbliebene Downloads und Druckdateien beim Lehrerwechsel prüfen.
- **Privates Gerät außerhalb des IServ-Piloten** — Passwort, verschlüsselte dauerhafte Sammlung, eigene Favoriten, Einstellungen und Fortsetzung. Betriebsart unabhängig vom Installationsformat festlegen.
- **Startentwurf** — Sechs große Ziele „Mitmachen“, „Tafel“, „Gruppen“, „Methoden“, „Vorbereitet“, „Entdecken“. Spezialformate über Kategorien und Favoriten zugänglich halten. Schnellzugriff auf Timer, Zufall, Ja/Nein, Wortwolke, QR-Code und schwarzen Bildschirm. Uhr, Verbindung und Sitzungsende gut sichtbar.
- **Systemcheck** — Tafelwerkzeuge, Schulserver, Handyteilnahme, Listen und Version einzeln anzeigen. Bei Fehlern verfügbare Alternativen und bereinigten Diagnoseexport anbieten.
- **Pilot** — Fünf bis zehn Lehrkräfte mit unterschiedlicher Erfahrung. Ohne Einweisung je eine Umfrage, Gruppenbildung und Aufgabe mit Timer starten. Ziel je 30 Sekunden. Zeit, Hilfebedarf und Stolperstellen erfassen, anschließend Sitzungswechsel prüfen.

## 2 · Übersicht und Bedienung

### Persönliches L.E.O.

- **Heute** — Laufende Stunde mit Thema, Raum, Restzeit und direkten Wegen zu Start, Noten, Sitzplan und Material. Nächste Stunde mit Vorbereitungsstand. Aufgaben nach Dringlichkeit, Einrichtung und Rückblick einklappbar, zuletzt verwendet und anheftbare Schnellaktionen. Optional zeitabhängig zwischen Unterricht und Vorbereitung wechseln.
- **Navigation** — Linke Leiste behalten. In der Klasse zwischen Unterricht, Noten, Sitzplan, Planung, Verlauf und Materialien wechseln. Nach Rückkehr aus einer Auswertung Klasse, Filter, Sortierung und Scrollposition wiederherstellen.
- **Notenbuch** — Kompakt-, Standard- und Fokusansicht. Leistungsgruppen trennen und einklappen, aktive Zeile und Spalte hervorheben. Optional Verlaufsgrafik, Schülerdetails im Seitenbereich und Vorschau des neuen Schnitts. Korrekturmodus mit Fortschritt, Vergleichswert, Tastatur und Nummernblock.
- **Gestaltung** — Ruhigen Petrolton und bestehende Farbregeln als Grundlage behalten. Farbvorschlag prüfen (Petrol für Hauptaktionen, Blau für Planung, Grün für erledigt, Orange für Aufmerksamkeit, Rot für kritisch, Violett für Interaktion). Bedeutung zusätzlich beschriften. Kompakt-, Komfort- und Touchgröße, lesbare Hilfetexte und bessere Flächennutzung.
- **Mehr** — Einstellungssuche, zuletzt geänderte Optionen, Sicherungs- und Synchronisationsstatus, direkt erreichbare Diagnose mit Feedback. Aus Fehlermeldungen zum konkreten Protokolleintrag springen.

### Interaktiver Unterricht in beiden Ausgaben

- Kacheln und Reihenfolge erhalten. Über der Sammlung nach Einstieg, Wissenscheck, Diskussion, Erarbeitung, Übung oder Abschluss sowie Dauer, Geräten und Sozialform filtern. Favoriten, zuletzt verwendet und alle Formate anbieten.
- Fragezeichen um Ablauf, Dauer, Sozialform, Gerätebedarf, Beispiele aus Englisch, Politik und Mathematik, Schüleransicht und direkten Start erweitern. Galerie als Muster. Probelauf mit simulierten Schülern.
- Tafelprofile für Arbeitsplatz, Projektion, Touch und große Entfernung. Bei 16:9 mit 1920 × 1080 und 3840 × 2160 bei 100 % sowie realer Windows-Skalierung prüfen. Große Ziele unten, Leisten beidseitig, Linkshänderoption, hoher Kontrast, keine reine Hover-Bedienung. Lange Inhalte automatisch auf Seiten verteilen. Lesetest aus der letzten Reihe.
- Einklappbare Werkzeuge während jeder Aktivität erhalten oder ergänzen. Timer, Stoppuhr, Zufall, Würfel, Link als QR-Code, Stift, Spotlight, Vorhang, schwarzer Bildschirm, optionale Lautstärkeampel und Vollbild.
- Tafel aus Auftrag, Timer, Sozialform und Zusatzaufgabe zusammensetzen. Vorlagen für Einzel-, Partner- und Gruppenarbeit, Stationenlernen, Klausur, Vertretung, Freiarbeit und Präsentation.

## 3 · Unterricht verbinden

- **Fortsetzung** — Journal, Planung, offene Aufgaben, Hausaufgaben und Materialien der letzten Stunde zur nächsten zusammenführen. Beim Abschluss in etwa zehn Sekunden Fortschritt, Hausaufgabe und optional diktierte Notiz erfassen. Offene Phasen nach Bestätigung übernehmen.
- **Zeitplanung** — Bestehende Abläufe um Zeitbudget und optionale Phasen ergänzen. Beim Unterrichten verlängern, überspringen, ersetzen oder bei Verzug Kürzungen vorschlagen. Beispiel für 45 Minuten mit zwei Minuten Puffer — Wortwolke 5, Textmarkierung 10, Gruppenarbeit 15, Quiz 8, Exit-Ticket 5.
- **Parallelklassen und Woche** — Kopien an Lernstand, behandelte Inhalte, Stundenlänge und Verschiebungen anpassen. Original erhalten. Lokal berechnete Wochenvorschau mit Stunden, Vorbereitungslücken, Klausuren, Korrekturen, fehlenden Nachweisen und längeren Bewertungspausen.
- **Materialien** — Persönliche Bibliothek nach Fach, Jahrgang, Thema, Kompetenz, Zeit, Sozialform, Niveau, Geräten, letzter Nutzung und persönlicher Bewertung durchsuchen.
- **Übergabe an Live** — Freigegebene Aktivitäten und Abläufe per Datei, temporärem Code oder gekoppeltem Lehrerhandy öffnen. Übertragungsumfang vorab zeigen. Noten, Schülerdaten und private Lehrernotizen ausschließen.
- **Lehrerhandy** — Separate geschützte Kopplung, getrennt vom Schüler-QR-Code und bei Sitzungsende widerrufen. Antwortstand, private Hinweise und nächste Phase sehen. Beiträge moderieren, Ergebnisse und Lösungen zeigen, navigieren, Gruppen neu ziehen, Timer verlängern, pausieren und Tafel ausblenden.

## 4 · Erweiterungen

- Vorhandene Formate vor Neuentwicklung abgleichen. Kandidaten sind Buzzer, Teamwertung über mehrere Aktivitäten, anonyme Fragen mit Priorisierung, Tippduell mit Grafik, Kompetenzradar, Argumentationsarena, Expertenkarussell, gemeinsame Live-Korrektur, individuelles Bingo, „Wer bin ich?“ und wiederverwendbare Exit-Ticket-Serien. Fachübergreifende Nutzung mit wenig Vorbereitung bevorzugen.
- Schulinterne Bibliothek mit freiwilligem Teilen, Fachschaften, Jahrgängen, Vorschau, bearbeitbarer Kopie, Favoriten, gemeinsamen Vorlagen, Versionen und Freigabe durch die erstellende Lehrkraft. Kollaborative Vorbereitung später prüfen.

**Mögliche Arbeitsteilung** — Codex für Sitzungen, Windows, Übergabe, Fernbedienung und Stundenfortsetzung. Claude für visuelle Entwürfe zu Start, Tafel, Sammlung, Heute und Notenbuch. Hermes/DeepSeek für Fachbeispiele, Aktivitätstests, Auflösungen, Offline- und Fehlerfälle sowie spätere Spiele. Schulbibliothek gemeinsam planen. Keine Aufträge erteilt.
