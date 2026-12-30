# Leo Live auf Windows · Vorprüfung für IServ

Zuerst auf einem Musterrechner unter einem persönlichen Windows-Testkonto prüfen. Für die spätere Softwareverteilung den Vergleich unter SYSTEM wiederholen. Die Prüfung liest lokale Einstellungen. Sie nimmt keinen Kontakt mit der Adresse auf, ändert keine Richtlinien, installiert nichts und nennt weder Rechner, Personen, andere Apps noch Adressen. Beide PS1-Dateien für die Prüfung zusammen bereitstellen (`Test-LeoLive.ps1` und `EdgePolicy.ps1`).

In einer 64-Bit-PowerShell ab Version 5.1 die Beispieladresse durch die eigene **Live**-Adresse ersetzen. Die Adresse muss einen eigenen HTTPS-Ursprung haben.

```powershell
.\Test-LeoLive.ps1 -LiveUrl 'https://live.example.invalid/'
```

| Ergebnis | Bedeutung und nächster Schritt |
|---|---|
| EdgeMaschine / EdgeProfil | Getrennte Prüfung der jeweiligen Richtlinie `WebAppInstallForceList`. Unter SYSTEM wird das persönliche Profil ausgelassen. |
| Fehlt | Die Zieladresse fehlt. Bei einem PWA-Test durch die Schul-IT einen eigenen Eintrag in die bestehende Liste aufnehmen. |
| Passend | Genau ein Eintrag mit eigenem Fenster und Desktopverknüpfung. Die tatsächliche Anwendung in `edge://policy` und `edge://apps` prüfen. |
| Abweichend / Doppelt / Ungueltig / Unlesbar | Vor einem Paketversuch Zuständigkeit und Richtlinie klären. Keine Liste überschreiben. |
| WebView2Maschine / WebView2Profil | „Gefunden“ bedeutet einen registrierten Evergreen-Eintrag mit Versionsnummer. „NichtNachgewiesen“ schließt eine mitgelieferte Laufzeit nicht aus. Eine Registrierung nur im Profil reicht als Nachweis für eine geräteweite Installation nicht aus. |

## Vergleich am selben Versionsstand

- **Edge-PWA** zuerst auf dem Lehrerrechner erproben, wenn die IT die Richtlinie verwalten kann. Im jeweiligen Profil die tatsächliche Installation und das Starten im Fenster nachweisen. Die Windows-Anmeldung mit IServ belegt weder eine Microsoft-Anmeldung in Edge noch eine automatische Live-Anmeldung.
- **Windows-App mit WebView2** als zweiten Weg einplanen, insbesondere wenn die Edge-Richtlinie nicht greift oder ein lokaler Erststart ohne Netz benötigt wird. Dafür braucht es ein signiertes, geräteweit installierbares Paket mit lokal enthaltenen App-Dateien für diesen Offline-Fall. Das Prüfergebnis allein belegt weder einen funktionierenden Installer noch Offline-Fähigkeit.
- Für beide Wege nach der [IT-Checkliste](../../docs/qa/live-iserv/IT-CHECKLISTE.md) denselben Ablauf A → B → A am Lehrerrechner und A auf einem zweiten Rechner testen. Am Klassenraumrechner vorher den Kontotyp klären. Protokollieren, wie viele Schritte und Sekunden bis zur startbereiten Stunde vergehen und welche Daten nach Rücknahme bleiben. Die vorhandene Aktivitätsdatei auf dem persönlichen IServ-Laufwerk getrennt von mitwandernden Profildaten testen. Ein automatischer Doppelklick-Import ist kein Bestandteil dieser Prüfung.

`Test-Pilot.ps1` prüft mit synthetischen Listen unter beiden PowerShell-Versionen, einschließlich nicht eindeutiger Einträge und ungültiger Adressen. Der Windows-CI-Lauf ersetzt den [Schulversuch](../../docs/ROADMAP_UNTERRICHT.md#iserv) nicht.
