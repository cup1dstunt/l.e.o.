# Leo Live · Pilot für den Unterrichtsstart

Basis 9a5d1af · [Roadmap und Abnahme](../../ROADMAP_UNTERRICHT.md) · **Variante A zur Ansicht, Freigabe offen.** Auch ein Merge dieser Dokumentation erteilt keine UI-Freigabe.

## Start nach dem Entsperren, noch ohne Schulcode

| Größe | Vorher · Live 0.76 | Nachher · separater Entwurf A |
|---|---|---|
| Full HD | [![Ist in Full HD](vorher-1920.png)](vorher-1920.png) | [![A in Full HD](entwurf-1920.png)](entwurf-1920.png) |
| 4K | [![Ist in 4K](vorher-3840.png)](vorher-3840.png) | [![A in 4K](entwurf-3840.png)](entwurf-3840.png) |

Beide Größen mit 100 % im simulierten Browser. Originale zur Vergrößerung öffnen. Das Vorher zeigt den gebauten Live-Stand mit Testprofil. Das Nachher ist ein statischer Entwurf ohne App-Änderung.

A nutzt die Breite für sechs Ziele und verlegt die Navigation auf der Startseite nach oben. Der fehlende Schulcode ist sofort sichtbar. „Mitmachen“ führt in diesem Zustand zu Vorbereitung und Einrichtung. Darunter sind lokal nutzbare Werkzeuge vorgesehen. Sammlung bleibt direkt erreichbar. Sprechkarten wandern zu Methoden, Schreibtrainer und Entscheidungsgeschichten zu Entdecken. Diese drei Wege kosten einen zusätzlichen Klick. Prüfen, ob der Platzgewinn das rechtfertigt. „Sperren“ soll die Sitzung schützen, „Unterricht beenden“ den sicheren Wechsel einleiten. Verhalten und Datenbereinigung müssen separat spezifiziert und geprüft werden.

## Verteilung über IServ

**Zwischenergebnis** — Beide Wege sind technisch plausibel. Für einen ersten Versuch spricht der vorhandene Web-Build für Edge. Bei regelmäßig zurückgesetzten Benutzerprofilen und gefordertem Offline-Erststart ist ein lokal mitgeliefertes App-Paket besonders interessant. Beide benötigen für die Handyteilnahme weiterhin einen erreichbaren Schul-Briefkasten. Es gibt keine Entscheidung für eine Variante.

| Beleg | Konsequenz für den Pilot |
|---|---|
| IServ erlaubt [eigene Softwarepakete](https://doku.iserv.de/manage/network/software/). Der [Paketleitfaden](https://doku.iserv.de/development/deploy/packages/) beschreibt Registry, Links, Installation, Entfernung, Tests und unbeaufsichtigte Installer einschließlich MSI. | Mit der IT klären, wer eigene Pakete pflegen darf. Für beide Wege Installation, Upgrade, Rücknahme und Entfernung mit Standardnutzer am Gerät testen. |
| Microsoft dokumentiert [WebAppInstallForceList](https://learn.microsoft.com/en-us/deployedge/microsoft-edge-browser-policies/webappinstallforcelist) als profilbezogene Edge-Richtlinie. Sie unterstützt eigenes Fenster und Desktop-Verknüpfung. Bei mit persönlichem Microsoft-Konto angemeldeten Profilen gilt sie laut Microsoft nicht. | Vorab Profiltyp, zentrale Richtlinienverwaltung und bereits verteilte Webapps prüfen. Die Liste ist ein gemeinsamer Registry-Wert. Bei Installation und Entfernung fremde Einträge bewahren. Keine konkurrierenden Richtlinienquellen einrichten. |
| [Live-Manifest](../../../app/static/live/manifest.webmanifest) verwendet standalone und Startpfad /, ohne Dateizuordnung. Der [Service Worker](../../../app/src/service-worker.ts) speichert App-Dateien, nimmt Abgleich-Anfragen aus. | Eigene HTTPS-Adresse für Live vorsehen. Nach Anmeldung Edge-Richtlinie, Symbol, Startfenster, Erststart mit und ohne Netz und erneuten Start nach Profilwechsel testen. Doppelklick auf .leo-aktiv separat prüfen. |
| Im untersuchten Live-Build gibt es Webdateien. Ein Windows-Installer für diesen Build wurde nicht nachgewiesen. | Als Vergleich eine signierte Windows-Hülle mit lokal enthaltenen Dateien und unbeaufsichtigtem Installer kalkulieren. Bei WebView2 auch Laufzeit, sichere Herkunft, Speicherung, Updates und Deinstallation prüfen. Eine EXE, die nur eine URL öffnet, löst den Offline-Erststart nicht. |

**Lokaler Versuch** — In Chromium den Live-Build per localhost mit zugelassenem Service Worker und erfundenem Profil öffnen. Einrichtung abschließen, Kontrolle durch den Worker prüfen, Browserkontext offline schalten, Seite neu laden und Tafel öffnen. Ergebnis im selben Profil erfolgreich, die Tafel zeigte Aufgabe, PDF, Timer und Klausur-Uhr. Die einzelnen Werkzeuge, ein Windows-Neustart, neue Profile, Edge-Installation, IServ und echte Geräte sind ungeprüft. Der reguläre Live-Browsertest blockiert Service Worker, deshalb erfolgte dieser Versuch separat.

**Nächste Auswertung** — [Vergleichsplan für beide Rechnertypen](../../ROADMAP_UNTERRICHT.md#iserv). Insbesondere klären, ob auf den Tafeln ein gemeinsames Konto, wechselnde dauerhafte oder gelöschte Profile eingesetzt werden und ob der allererste Start ohne Netz funktionieren muss.

## Übergaben

- [DeepSeek über Hermes · Verteilung und Sitzungsschutz](DEEPSEEK.md)
- [Claude · Startbildschirm B](CLAUDE-AUFTRAG.md)
