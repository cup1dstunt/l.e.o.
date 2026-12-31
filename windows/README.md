# Leo Live · Windows-Pilot für IServ

Vergleichskandidat zur Edge-PWA. **Unsignierter Pilot für isolierte Testrechner mit erfundenen Daten.** Keine Verteilung an das Kollegium. Für den Schulbetrieb müssen Signatur, Aktualisierung, Schulnetz und Profiltrennung mit der IT geprüft werden. Der Installer enthält weder Passwort noch Schulcode.

## Was installiert wird

- Das x64-Setup installiert Leo Live mit eigener .NET-Laufzeit unter `%ProgramFiles%\LeoLivePilot` und legt Verknüpfungen im gemeinsamen Startmenü und auf dem gemeinsamen Desktop an. Die Microsoft WebView2 Evergreen Runtime muss vorher vorhanden sein. Auf einem neuen Profil die Registrierung und den praktischen Start prüfen.
- Der Client öffnet die lokal mitgelieferte Live-Ausgabe in WebView2. Dafür ist kein lokaler HTTP-Dienst nötig. Das virtuelle HTTPS-Ziel `https://leo-live.invalid` gilt innerhalb dieser Anwendung. Der Schulbriefkasten muss diese Herkunft in `LEO_ERLAUBT` zusätzlich erlauben. Die bestehenden erlaubten Adressen erhalten. Weitere Briefkastenadressen müssen schon beim Live-Build in der CSP enthalten sein.
- Start und lokale Methoden sollen ohne Netzwerk funktionieren. Handyteilnahme braucht eine Verbindung zum Schulbriefkasten. Pop-ups und externe Navigation im App-Fenster sind im Pilot gesperrt. Externe Links, Dateiablage, Downloads, Druck und Tafelbetrieb am Gerät gezielt prüfen.
- WebView2 speichert pro angemeldetem Windows-Konto unter `%LOCALAPPDATA%\LeoLivePilot\WebView2`. Edge und die Desktop-App haben getrennte Sammlungen. Weder Windows-SSO in Live noch Profilmitnahme auf einen zweiten Rechner voraussetzen. Unterrichtsaktivitäten gezielt als JSON über das persönliche IServ-Laufwerk austauschen. Eine [vorbereitete Stunde](../docs/LEO_LIVE.md#eine-stunde-mitnehmen-e323) lässt sich per Doppelklick auf eine `.leo-stunde` öffnen. Das Setup registriert den Dateityp, vorhandene Standardprogramme haben Vorrang. Beim Entfernen der App die Zuordnung mitprüfen.
- Der Pilot verarbeitet absolute Pfade auf lokalen oder über einen Laufwerksbuchstaben eingebundenen Laufwerken. Bei UNC-Pfaden die Dateiauswahl in der App verwenden. Die Webansicht erhält ausschließlich die angeforderte Datei über den lokalen virtuellen Host. Der Abruf erfolgt einmalig auf der entsperrten Startseite. Wenn bereits ein anderes Werkzeug geöffnet ist, zum Start zurückkehren. Bei laufender Runde diese zuerst abschließen und die Datei erneut öffnen.

## Testpaket und Rücknahme

Im erfolgreichen [Windows-Lauf](https://github.com/cup1dstunt/l.e.o./actions/workflows/live-windows.yml) das Artefakt **LeoLive-Pilot-x64** auswählen, entpacken und den Hash mit `SHA256.txt` vergleichen. Der Hash dient der Übertragungskontrolle. Bei blockierter Ausführung die Schutzrichtlinien unverändert lassen. Vor einer Installation die Freigabe der Schul-IT einholen.

In einem isolierten Testsystem mit geschlossener App und administrativen Rechten ausführen. Für IServ/opsi dieselben Schritte im Systemkontext der Softwareverteilung testen. Die Anwendung selbst als reguläres persönliches Windows-Konto starten.

```powershell
Get-FileHash .\LeoLive-Pilot-x64.exe -Algorithm SHA256
Start-Process .\LeoLive-Pilot-x64.exe -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-' -Wait -PassThru
(Get-Item "$env:ProgramFiles\LeoLivePilot\LeoLive.exe").VersionInfo.ProductVersion
```

Der lokale Selbsttest mit `LeoLive.exe --self-test` verwendet ein eigenes temporäres WebView2-Profil. Der Rückgabewert 0 bestätigt bei gesperrten externen Webanfragen Ersteinrichtung mit einem zufälligen Testpasswort, die Vorschau einer künstlichen Stundendatei mit Umlaut und Leerzeichen im Pfad, den Wechsel auf `/methoden` im entsperrten Zustand und den Tresoreintrag im separaten Live-Speicher. Es wird kein Schlüsselwert protokolliert. 2 steht für eine fehlende WebView2-Laufzeit, 1 für sonstige Startfehler. Keine Anmeldedaten übergeben.

```powershell
Start-Process "$env:ProgramFiles\LeoLivePilot\unins000.exe" -ArgumentList '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART' -Wait -PassThru
```

Eine Deinstallation lässt die individuellen Benutzerprofile und exportierten Dateien erhalten. Eine ältere Pilotversion nur mit einem kompatiblen Testprofil erneut installieren. Die CI richtet ein temporäres WebView2-Profil A ein, installiert dasselbe Paket erneut, richtet ein zweites leeres Profil B ein und entsperrt danach wieder den Tresor von A. Beide Profile liegen im selben Windows-Testkonto. Die zufälligen Testkennungen gelten ausschließlich für die synthetischen Testtresore. Der Wechsel zwischen zwei unterschiedlichen Versionen, ein echtes Netzwerk-Aus und der [A → B → A-Versuch auf Schulrechnern](../docs/qa/live-iserv/IT-CHECKLISTE.md) stehen aus. Die [Variantenentscheidung](../docs/ROADMAP_UNTERRICHT.md#iserv) bleibt offen.
