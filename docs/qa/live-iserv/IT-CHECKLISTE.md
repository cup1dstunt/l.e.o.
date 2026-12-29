# IT-Checkliste · Leo Live über IServ

Kurz, für die Abstimmung mit der Schul-IT. Ausführlich: [ISERV_VARIANTEN.md](ISERV_VARIANTEN.md), [DATENLEBENSZYKLUS.md](DATENLEBENSZYKLUS.md), [BEFUNDE.md](BEFUNDE.md).

## 1 · Einmal klären (vor dem Paket)

- [ ] **Variante** (V22): Edge-PWA über Richtlinie oder Windows-App; Paketform EXE (NSIS), MSI oder MSIX.
- [x] [Lehrerrechner](../../ROADMAP_UNTERRICHT.md#iserv) werden gemeinsam genutzt. Die Windows-Anmeldung erfolgt mit dem persönlichen IServ-Zugang.
- [x] Windows-Profildaten wandern mit. Persönliche IServ-Netzlaufwerke werden bei der Anmeldung automatisch eingebunden.
- [ ] Anmeldeart an Klassenraumrechnern getrennt erfragen.
- [ ] **Edge-Profile**: Sind sie mit einem Microsoft-Konto angemeldet? Dann greift `WebAppInstallForceList` dort nicht (Herstellerangabe „Applies to a profile that is signed in with a Microsoft account: No“).
- [ ] **Adressen**: Live unter HTTPS, gültiges Zertifikat, feste Adresse in der App; Briefkasten unter HTTPS erreichbar; in `LEO_ERLAUBT` steht die Live-Adresse; Schulcode vorhanden.
- [ ] **Klassenliste** (`klassen.json`, `LEO_KLASSEN`): wer legt sie ab, wer darf sie lesen? Sie steht im Klartext auf dem Briefkasten und wird im RAM gehalten.
- [ ] **Wer betreut den Briefkasten** im Unterricht (Neustart nur außerhalb laufender Runden, sonst neuer Code für die Handys)?

## 2 · Paket bauen

**Edge-Variante**

- [ ] Das Paket liest den vorhandenen `REG_SZ` `WebAppInstallForceList` unter `HKLM\SOFTWARE\Policies\Microsoft\Edge`, **ergänzt** das eigene Objekt und schreibt den Wert zurück. Kein festes JSON, kein `reg delete` auf den Schlüssel, kein Löschen anderer Werte (B-14).
- [ ] Deinstallation entfernt nur die eigene URL; ist die Liste leer, wird der Wert gelöscht, nicht der Schlüssel.
- [ ] Erkennung im Paket: Wert enthält die eigene URL.
- [ ] `create_desktop_shortcut`, `default_launch_container: window` gesetzt; Icon und Name aus dem Live-Manifest.
- [ ] Nach dem Entfernen auf einem Testprofil prüfen: Ist die App in `edge://apps` weg? Bleiben Websitedaten? (offen, auf Windows prüfen)

**Windows-App**

- [ ] Installer auf `perMachine` (NSIS `perMachine`, MSI) oder MSIX mit Provisioning (`Add-AppxProvisionedPackage`) ausgelegt; **nicht** `currentUser` unter dem Systemkonto von IServ/opsi.
- [ ] WebView2-Runtime: Standalone oder Bootstrapper mitgeben oder Installation prüfen; auf Offline-Installation achten.
- [ ] Code-Signatur geklärt (SmartScreen, AppLocker), Paket signiert.
- [ ] Deinstaller löscht nur eigene Dateien, eigene Registry-Einträge und eigene Verknüpfungen. Nutzerdaten (WebView2-Profil) nur nach ausdrücklicher Entscheidung löschen.
- [ ] Keine Passwörter, Tokens oder Schulcodes im Paket; Serveradresse zentral und änderbar.

## 3 · Test an je einem Muster-PC (Klassenraum und Lehrerrechner)

- [ ] Rechnerwechsel mit Testkonto A prüfen. Auf PC 1 eine Aktivität mit Fantasiedaten in der Live-Sammlung speichern und auf das persönliche IServ-Laufwerk exportieren. Nach Abmeldung auf PC 2 zuerst ohne Import prüfen, ob Sammlung, Einstellungen und Edge-Daten mitgewandert sind. Erst danach die exportierte Datei öffnen und den Ablauf testen. Mit Konto B prüfen, dass As persönliche Datei und Sammlung unzugänglich bleiben.
- [ ] Frisches Windows-Profil, Standardnutzer **ohne** lokale Adminrechte: Installation durch IServ, App in Startmenü und Desktop, eigenes Fenster, kein Browser-Rahmen.
- [ ] Erster Start online, danach WLAN aus und Rechner neu starten: App startet; Timer, Tafel, lokales PDF, Gruppenbildung gehen; ein Handy im Schülernetz kommt über HTTPS zur Runde.
- [ ] Lehrerrechner mit zwei synthetischen Konten A → B → A testen. A legt eine Beispielsammlung an. Nach Windows-Benutzerwechsel und separat nach vollständiger Windows-Abmeldung muss B Live starten können, ohne As Sammlung, Namen, Ergebnisse, Sitzung oder lokal exportierte Test-PDFs zu sehen. Bei Rückkehr zu A prüfen, ob die Daten gemäß Profilrichtlinie erhalten sind.
- [ ] `.leo-aktiv` per Doppelklick öffnen und Vorschau prüfen (falls gefordert).
- [ ] Update während einer laufenden Runde: Runde und Antworten bleiben; Timer/Anzeige prüfen; neue Version kommt an (bei Edge-PWA erst mit dem zweiten Neuladen, B-05).
- [ ] Sonderfall gemeinsames Windows- und Browserprofil: „Sperren“ lassen, dann „Fremder Rechner“ einschalten und „Abmelden“. Zweite Lehrkraft versucht zu starten. Erwartung heute: ohne Abmelden kein Neustart möglich (B-01); mit Abmelden ist der Stand weg, der Schalter danach wieder aus (B-11).
- [ ] Cache von Hand löschen (Websitedaten), offline neu laden: heute bleibt Offline weg (B-06). Für die IT wissen, damit es nicht als Netzfehler gemeldet wird.
- [ ] Briefkasten-Neustart mitten in einer Runde: neuer Code, „Runde wieder öffnen“ funktioniert, Handys müssen neu verbinden.

## 4 · Rücknahme und Entsorgung

- [ ] Edge: URL streichen, Wert zurückschreiben; prüfen, ob die App automatisch verschwindet oder in `edge://apps` von Hand entfernt werden muss; prüfen, ob Profildaten bleiben.
- [ ] Windows-App: Deinstallation über IServ/opsi (`msiexec /x`, `Uninstall.exe /S`, `Remove-AppxPackage`); prüfen, ob Verknüpfungen, Uninstall-Eintrag und WebView2-Daten weg sind.
- [ ] Downloads- und Druckordner der Lehrkraft sind **nicht** Teil der App; Löschen ist Sache der Nutzerin oder der IT.
- [ ] Nach der Rücknahme mit einem frischen Profil gegenprüfen, dass keine fremden Richtlinien oder Programme betroffen sind.

## 5 · Was die IT nicht erwarten darf

- Kein Gaststart und kein automatischer Lehrerwechsel (B-01, B-02).
- Kein Löschen von Downloads oder Druckdateien durch die App (B-10).
- Kein Weiterlaufen von Timer und Stoppuhr nach Update oder Absturz (B-05, B-13).
- Keine selbsttätige Offline-Erholung nach dem Löschen der Websitedaten (B-06).
- Keine Persistenz des Briefkastens: Neustart oder 4 Stunden ohne Zugriff löschen die Runde auf dem Server (B-07).
