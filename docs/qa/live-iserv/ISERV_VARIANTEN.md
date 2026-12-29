# IServ-Varianten: Edge-Richtlinie und lokal verpackte Windows-App

Stand 2026-12-26 · Basis `main` `0b8eba8` (PR #270, nur Doku; App-Baum unverändert zu `9a5d1af`, 0.76.0) · V22 und G17/P32 sind offen ([ROADMAP_UNTERRICHT.md](../../ROADMAP_UNTERRICHT.md#iserv)).
Nichts davon ist hier gebaut oder auf Windows getestet. Angaben zu Edge, Windows, MSIX, WebView2, Tauri und opsi stammen aus Herstellerquellen (Abschnitt 7); eigene Schlüsse sind mit **[abgeleitet]** markiert, Windows-Pflicht mit **[nur Windows]**. Datenflüsse und Speicherorte in Leo Live stehen in [DATENLEBENSZYKLUS.md](DATENLEBENSZYKLUS.md).

## 1 · Was in beiden Varianten gleich ist

- Die Live-Ausgabe liegt als statische Website auf einem HTTPS-Server (nginx). Sie ist eine PWA: `app/static/live/manifest.webmanifest` mit `start_url /`, `display standalone`, Icons unter `/live/`.
- Der Service Worker (`app/src/service-worker.ts`) speichert die App-Hülle im Browserprofil und arbeitet offline; Daten liegen im IndexedDB des Profils, verschlüsselt. Ein anderes Installationsformat ändert daran nichts.
- Die Runden laufen über den Schul-Briefkasten (Adresse und Schulcode in „Mehr › Daten und Geräte“), nicht über das Installationspaket.
- Beide Varianten brauchen eine Entscheidung, wie eine **neue Version** ankommt, wie eine **laufende Stunde** geschützt wird und wie ein **Lehrerwechsel** (Sperren, Abmelden, Löschen) aussieht. Für den Lehrerwechsel gelten die Befunde B-01 und B-02 unverändert, in welchem Format auch immer.

## 2 · Variante A: Edge-PWA über die Richtlinie `WebAppInstallForceList`

### Was die Richtlinie tut

Microsoft: „Setting the policy specifies a list of web apps that install silently, without user interaction. Users can't turn off the policy or uninstall these web apps.“ Die Liste ist ein JSON-Array; jeder Eintrag hat `url` (Pflicht) und optional `create_desktop_shortcut`, `default_launch_container`, `fallback_app_name`, `custom_name`, `custom_icon`, `install_as_shortcut`. Für Windows gilt: ein `REG_SZ`-Wert `WebAppInstallForceList` unter `SOFTWARE\Policies\Microsoft\Edge` (Beispielwerte in der Quelle). Weitere Angaben: „Can be mandatory: Yes“, „Dynamic Policy Refresh: Yes“, „Per Profile: Yes“, „Applies to a profile that is signed in with a Microsoft account: No“. Die Richtlinie `WebAppInstallByUserEnabled` hat keinen Einfluss darauf.

**Wichtig für die Schule:** Ein Profil, das mit einem Microsoft-Konto angemeldet ist, bekommt die App über diese Richtlinie nicht. Profile mit lokalen Schulkonten oder Domänenkonten sind gemeint. **[nur Windows]** einmal mit dem tatsächlichen Edge-Profil der Lehrkraft prüfen.

### Paketinhalt (IServ-Softwarepaket)

IServ verteilt Windows-Software über opsi (`doku.iserv.de`, Softwareverteilung): Ein Paket ist ein opsi-Produkt mit `control` und einem Installationsskript (INI-Sektionen `Initial`, `Actions`); Abschnitte `Registry_…`, `DosInAnIcon_…`, `WinBatch_…` sind dokumentiert. Registry-Abschnitte kennen `/AllNTUserDats` (alle bisher angemeldeten Benutzer), `/64Bit` und `/SysNative`.

Damit das Paket nur seine eigene URL einträgt und fremde Einträge nicht verliert, braucht es **[abgeleitet]**:

1. `Registry`- oder Skriptschritt, der den vorhandenen Wert unter `HKLM\SOFTWARE\Policies\Microsoft\Edge` **liest**, das JSON-Array parst, den Eintrag für `https://<schuladresse>/live/manifest.webmanifest` (oder die Startadresse, siehe unten) ergänzt und den Wert zurückschreibt. opsi-winst kann das über `DosInAnIcon` (Batch/PowerShell) oder `WinBatch` mit einem kleinen PowerShell-Skript; die reine `Registry`-Sektion kann einen einzelnen Wert setzen, aber keinen vorhandenen JSON-Text zusammenführen. Ein bloßes `Set "WebAppInstallForceList"` auf einen festen String würde fremde Einträge überschreiben (B-14).
2. Die URL muss auf das Manifest zeigen oder auf eine Seite, die ein Manifest einbindet; Edge holt das Manifest und legt die App danach an. `start_url` und `scope` stehen im Live-Manifest (`/`). Die Angabe `create_desktop_shortcut: true` und `default_launch_container: "window"` entsprechen der Prüfung im ROADMAP-Text (eigenes Fenster, Verknüpfungen).
3. Deinstallationsscripts mit derselben Logik rückwärts: nur den eigenen Eintrag entfernen; ist die Liste danach leer, den Wert löschen (nicht den Schlüssel `…\Microsoft\Edge`).
4. Ein Erkennungsschritt für opsi (Erfolg nur, wenn der Wert die eigene URL enthält).

### Installationskontext

- opsi-client-agent läuft auf dem Windows-Client. Das opsi-Cookbook beschreibt Installationsvorlagen, in denen die Installation „im Kontext des Benutzers System“ läuft (`docs.opsi.org`, Cook Book: „The installation runs in the context of the user System“); opsi-winst wird vom opsi-client-agent gestartet. **[abgeleitet]** Ein `Registry`-Schritt mit `/64Bit` schreibt damit nach `HKLM`; das braucht keine Interaktion und ist auf Domänen-Rechnern über IServ/opsi der normale Weg.
- **Geräte- oder Benutzerinstallation:** `HKLM` ist eine Geräteeinstellung. Edge wendet die Richtlinie auf jedes Profil an („Per Profile: Yes“), also auf alle Windows-Benutzer dieses Rechners und deren Edge-Profile, außer Profilen mit Microsoft-Konto. Das ist eine Installation für das Gerät, nicht für einen bestimmten Benutzer.
- Eine reine Benutzerinstallation ginge über `HKCU\SOFTWARE\Policies\Microsoft\Edge` mit `/AllNTUserDats` (opsi-Doku, alle bisher angemeldeten Benutzer) oder über ein Skript, das beim Anmelden des Benutzers läuft (opsi-Cookbook, Vorlagen mit Benutzeranmeldung). Damit wäre die App nur in diesem Windows-Profil wirksam. **[abgeleitet]** Das ist mit IServ nur über einen Umweg möglich und nicht die dokumentierte Standardform.
- Die App selbst wird ohne Adminrechte im Edge-Profil des jeweiligen Benutzers angelegt; die Richtlinie entscheidet, ob das ohne Zutun geschieht.

### Erkennung

- `edge://policy` zeigt `WebAppInstallForceList` und den übernommenen Wert; `edge://apps` zeigt die installierte App; im Startmenü und auf dem Desktop erscheinen die Verknüpfungen, wenn `create_desktop_shortcut` gesetzt ist.
- Für das IServ-Paket: Registry-Wert lesen und auf die eigene URL prüfen. Zusätzlich kann man `edge://version`/die Edge-Version prüfen; die Richtlinie gilt ab Edge 80. **[nur Windows]**

### Rollback und Entfernung

- Rollback ist hier dasselbe wie Entfernen: Eintrag aus der JSON-Liste nehmen, Wert zurückschreiben. Die Richtlinie wird „Dynamic Policy Refresh“ ohne Neustart gelesen; ob Edge die App dann **automatisch deinstalliert**, steht nicht in der Microsoft-Dokumentation. Für die Schwesterrichtlinie `ExtensionInstallForcelist` sagt die Doku ausdrücklich: „If a previously force-installed app or extension is removed from this list, Microsoft Edge automatically uninstalls it.“ Die Chromium-Klasse `WebAppPolicyManager` beschreibt, dass sie anhand der Richtlinie entscheidet, welche Apps installiert, deinstalliert oder aktualisiert werden („decides which apps to install, uninstall, and update“). **[abgeleitet]** Für `WebAppInstallForceList` ist das von Microsoft nicht so klar zugesagt; in Foren gibt es beide Beobachtungen. **Offener Punkt: auf Windows mit echtem Edge prüfen**, ob das Entfernen des Eintrags die App entfernt oder nur „nicht mehr erzwungen“ und damit in `edge://apps` löschbar macht. Bis das geklärt ist, gehört in das Paket ein Deinstallationsschritt, der zusätzlich `msedge`-Profilordner nicht anfasst und im Prüfprotokoll festhält, was in `edge://apps` übrig bleibt.
- Entfernen über IServ: Produktaktion „Deinstallieren“; opsi führt das Deinstallationsskript aus. „Ignorieren“ lässt die App auf dem Rechner und steuert sie nicht mehr (IServ-Doku zu Produktaktionen).
- Website-Daten der PWA (IndexedDB, Cache, localStorage) liegen im Edge-Profil des Windows-Benutzers; ob und wann Edge sie beim Entfernen der App oder der Richtlinie löscht, ist offen **[nur Windows]**.

### Fremde Richtlinieneinträge und Nutzerdaten

- Unter `HKLM\SOFTWARE\Policies\Microsoft\Edge` stehen viele Edge-Richtlinien (von GPO, Intune oder anderer Software). Der Schlüssel darf nie pauschal gelöscht werden. Innerhalb des einen Werts `WebAppInstallForceList` liegen alle zwangsinstallierten Web-Apps als Array; das Paket muss lesen, ergänzen, zurückschreiben und beim Entfernen nur sein Objekt streichen.
- Nutzerdaten (Noten, Runden, Antworten, PDF-Notizen) liegen im Profil des Windows-Benutzers und werden von der Richtlinie weder angelegt noch gelöscht. Ein Entfernen der Richtlinie ist kein Löschen der Daten. Für den Lehrerwechsel gelten B-01, B-02 und B-08.

## 3 · Variante B: lokal verpackte Windows-App

Zugrunde liegen das [ältere EXE-Konzept](../../konzept/windows-interaktiv/KONZEPT.md) (Tauri mit WebView2, alternativ Electron) und die ROADMAP (signierte EXE mit unbeaufsichtigtem Installer, alternativ MSI/MSIX).

### Paketinhalt

- **Tauri 2, NSIS-Installer (`…-setup.exe`):** Programmdateien, Ressourcen, `Uninstall.exe`; Tauri erzeugt die Verknüpfungen und einen Deinstallations-Eintrag. Der Installer kann WebView2 mitbringen oder prüfen. Tauri-v2-Doku: `nsis.installMode` ∈ `currentUser` (Standard), `perMachine`, `both`; bei `currentUser` landet die App ohne Adminrechte in einem Benutzerordner, Metadaten unter `HKCU`; bei `perMachine` in `Program Files`, Metadaten unter `HKLM`, Adminrechte nötig; `both` verlangt immer Adminrechte (Quelle: `NSISInstallerMode`).
- **MSI (WiX) oder EXE mit eigenem Installer:** gleiche Bestandteile plus WebView2-Runtime. Doku von Microsoft: WebView2-Apps brauchen die Runtime; der Evergreen-Runtime ist auf Windows 11 enthalten, auf Windows 10 in der Regel vorhanden; der Bootstrapper ist etwa 2 MB groß und lädt die Runtime aus dem Netz, der Standalone-Installer ist für Offline-Clients; seit den neuesten Fassungen unterstützen beide eine Installation pro Maschine und pro Benutzer. Die App muss die Runtime beim Installieren (empfohlen) oder beim Start prüfen. Wichtig: Die Edge-Runtime allein ist nicht zulässig, ein Produkt muss die WebView2-Runtime nutzen.
- **MSIX:** signiertes Paket mit Manifest; Installation pro Benutzer über den App Installer. `Add-AppxPackage` installiert für den aktuellen Benutzer; `Add-AppxProvisionedPackage` legt das Paket für jeden neuen Benutzer an (Microsoft: „adds an app package (.appx) that will install for each new user to a Windows image“, Beispiel: für den aktuellen und jeden neuen Benutzer). MSIX braucht Vertrauen in das Signaturzertifikat (Sideloading); das ist an Schul-PCs ein eigener Punkt.

### Installationskontext

- **IServ/opsi läuft als System.** Ein `perMachine`-Installer (NSIS `perMachine`, MSI mit `ALLUSERS=1`) passt dazu: er schreibt nach `Program Files` und `HKLM`, alle Windows-Benutzer sehen die App.
- **`currentUser` unter System wäre falsch [abgeleitet]:** Der Installer würde dann im Profil des Kontos `System` installieren, nicht bei der Lehrkraft. Wenn die Schule eine Benutzerinstallation will, müsste der Installer im angemeldeten Benutzerkontext laufen (opsi-Vorlage für Benutzeranmeldung, `opsi-template-with-userlogin`, laut opsi-Cookbook; dort wird ein `opsiSetupUser` angelegt). Ob IServ das für ein Softwarepaket vorsieht, ist offen.
- **MSIX** ist von Haus aus pro Benutzer. Für eine Geräteinstallation braucht es `Add-AppxProvisionedPackage` (Admin) oder ein Skript; im System-Kontext installiert, wäre das Paket nur für `System` registriert **[abgeleitet]**.
- **WebView2:** Hängt vom Installer ab. Ein Online-Bootstrapper braucht Internet während der Installation; ein Standalone-Installer oder eine lokale Ablage ist offline-tauglich. Die Runtime selbst wird pro Maschine oder pro Benutzer installiert (Microsoft).

### Erkennung

- NSIS: Deinstallationsschlüssel unter `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall` (currentUser) oder `HKLM\…\Uninstall` (perMachine) mit Version; Tauri schreibt die App-Version hinein **[abgeleitet aus dem Installer-Aufbau, auf Windows prüfen]**.
- MSI: ProductCode und `DisplayVersion`; `msiexec /x` als Gegenprobe.
- MSIX: Paketfamilienname und Version (`Get-AppxPackage`).
- Für IServ: Produktzustand in opsi plus eigener Erkennungsschritt (Dateiversion, Registrywert), der die tatsächlich installierte Version meldet.

### Rollback und Entfernung

- Rollback: vorherige Paketversion einspielen (NSIS-Installer darüber, MSI neu, MSIX als neues Paket). Tauri/NSIS ersetzen die Programmdateien; ob eine ältere Version ohne Deinstallation darüber geht, hängt vom Installer ab **[nur Windows]**.
- Entfernen: `Uninstall.exe /S` (NSIS), `msiexec /x {ProductCode}` (MSI), `Remove-AppxPackage` (MSIX) beziehungsweise IServ-Aktion „Deinstallieren“. Verknüpfungen und Startmenü-Einträge entfernt der Deinstaller.
- **Nutzerdaten:** Der WebView2-Benutzerordner (IndexedDB, Cache, localStorage der App) liegt üblicherweise unter `%LOCALAPPDATA%\<Hersteller>\<App>` und wird von einem normalen Deinstaller **nicht** entfernt **[abgeleitet, auf Windows prüfen]**. Soll die Deinstallation die Daten löschen, muss das Paket das ausdrücklich tun (und vorher warnen, weil Sicherungen nötig sind). Standard sollte sein: Daten behalten. Das ist der Gegenpol zur Edge-Variante, wo die Daten im Edge-Profil liegen und erst recht nicht mit der App verschwinden.

### Fremde Einträge und Nutzerdaten

- Ein eigener Installer legt nur seine Dateien, seinen Uninstall-Schlüssel und seine Verknüpfungen an. Edge-Richtlinien fasst er nicht an. Beim Entfernen löscht er nur diese eigenen Einträge.
- Ein Skript, das `%LOCALAPPDATA%` oder den Edge-Richtlinienschlüssel „aufräumt“, ist zu vermeiden; es würde fremde Programme oder andere Edge-Richtlinien treffen. Für das IServ-Paket gilt dasselbe wie bei Variante A: nur die eigenen Registry-Werte anfassen.
- Nutzerdaten anderer Programme bleiben unberührt; die Daten der Lehrkraft liegen im WebView2-Profil des Windows-Benutzers (pro Benutzer getrennt) und überleben Sperren, Schließen und Absturz wie in der Browser-Variante.

## 4 · Vergleich

| Punkt | Edge-PWA (Richtlinie) | Windows-App (Tauri/NSIS, MSI, MSIX) |
|---|---|---|
| Paketgröße | wenige KB (JSON in einem Registry-Wert) | EXE/MSI einige MB bis einige zehn MB (WebView2 nicht enthalten), MSIX ähnlich |
| Adminrechte | HKLM-Schreiben braucht Admin, opsi/SYSTEM hat sie | `perMachine`/MSI/MSIX-Provisioning brauchen Admin, opsi/SYSTEM hat sie; `currentUser` braucht keine, ist unter SYSTEM aber falsch |
| Installationsebene | Gerät (HKLM), wirkt in jedem Edge-Profil; **nicht** in Profilen mit Microsoft-Konto | Gerät (`perMachine`) oder Benutzer (`currentUser`, MSIX `Add-AppxPackage`) |
| Erkennung | Registry-Wert, `edge://policy`, `edge://apps` | Uninstall-Schlüssel oder MSI/Appx-Paket |
| Update | über den Server (Manifest, Service Worker, `version.json`), kein Paket nötig; Ausnahmen: Icon/Name/Start-URL in der Richtlinie | neues Paket nötig; App-inhalte können zusätzlich über den Server kommen |
| Rollback | Eintrag entfernen; automatische Deinstallation nicht zugesagt **[nur Windows]** | Paket deinstallieren oder alte Version installieren |
| Entfernen | Eintrag entfernen; Reste in `edge://apps` und Profildaten offen | Deinstaller/MSI/MSIX; Profildaten bleiben, wenn nicht ausdrücklich gelöscht |
| Fremde Richtlinien | hohes Risiko, wenn der eine JSON-Wert überschrieben wird | keine Berührung von Edge-Richtlinien |
| Nutzerdaten | im Edge-Profil, pro Windows-Benutzer; beim Entfernen offen | im WebView2-Profil, pro Windows-Benutzer; beim Deinstallieren offen |
| Offline | Service Worker vorhanden, sobald einmal online geladen | App-Hülle eingebettet; Briefkasten/Runden brauchen weiter den Server |
| Dateiverknüpfung `.leo-aktiv` | über Manifest-Dateihandler möglich, von Edge abhängig **[nur Windows]** | über Installer/Manifest machbar |
| SmartScreen/AppLocker | keine EXE, Edge ist vorhanden | Signatur nötig, sonst SmartScreen; AppLocker auf Schul-PCs prüfen |
| Aufwand für die IT | klein, aber Richtlinie je Profil verstehen und pflegen | Paket bauen, signieren, Updates ausrollen, deinstallieren |

## 5 · Was die IT vor der Wahl prüfen sollte (gemeinsamer Versuch)

Aus der ROADMAP, hier als Prüfliste für beide Varianten:

1. Paket mit **derselben Live-Version** auf einem geteilten Klassenraum-PC und einem gemeinsam genutzten Lehrerrechner mit zwei persönlichen Windows-Testkonten; Standardnutzer ohne lokale Adminrechte.
2. Frisches Windows-Profil: erster Start, eigenes Fenster, Verknüpfungen in Startmenü und Desktop, erste Online-Ladung, danach Flugmodus/WLAN aus und Neustart.
3. Zweiter Start und Folgestart, Benutzerwechsel (zweiter Windows-Benutzer), Abmelden/Anmelden, nach Absturz neu starten.
4. Prüfen, ob die App im Profil mit Microsoft-Konto (Edge-Variante) erscheint oder nicht.
5. `.leo-aktiv` per Doppelklick und Vorschau öffnen (beide Varianten).
6. Schulserver ausfallen lassen, WLAN abschalten: Timer, Tafel, lokale PDFs, Gruppenbildung müssen gehen; Handyteilnahme über HTTPS im Schülernetz separat.
7. Update während einer laufenden Runde (B-05): Werden Runde, Antworten, Timer sichtbar? Wann kommt die neue Version an?
8. Rücknahme: Richtlinie entfernen beziehungsweise Paket deinstallieren, prüfen was in `edge://apps`, im Startmenü, im Profil und im WebView2-Ordner übrig bleibt.
9. Vollständige Deinstallation mit Daten: Was sagt die Anleitung, was passiert wirklich?
10. Lehrerwechsel: „Sperren“ und „Abmelden (Fremder Rechner)“ einmal vorführen und prüfen, ob die nächste Lehrkraft weiterkommt (B-01, B-02).
11. Datenschutz: Wo liegen Schulcode, Klassenlisten und Antworten (lokal und im Briefkasten), wie werden sie gelöscht, wer hat Zugriff auf den Briefkasten?

## 6 · Offene Punkte

1. Entfernt Edge die App, wenn ihre URL aus `WebAppInstallForceList` gestrichen wird? **[nur Windows]**
2. Bleiben Website-Daten (IndexedDB, Cache) nach Entfernen der Richtlinie oder Deinstallation der PWA liegen? **[nur Windows]**
3. Wie verhält sich die Richtlinie in Edge-Profilen mit Microsoft-Konto an den Schul-PCs? **[nur Windows]**
4. Kann IServ/opsi ein Paket im angemeldeten Benutzerkontext ausführen (für `currentUser`-Installer oder HKCU-Richtlinie), und ist das vorgesehen? Quelle IServ/opsi nur mittelbar (Benutzeranmeldung-Vorlagen); mit der IServ-Verwaltung klären.
5. Landet ein `currentUser`-Installer unter System im System-Profil? **[nur Windows]**
6. Wo genau legt die gepackte App ihre WebView2-Daten ab, und löscht der Deinstaller sie? **[nur Windows]**
7. Welche Signaturlösung ist an der Schule zugelassen (SmartScreen, AppLocker, Zertifikat)? Offen, im Konzept genannt.
8. **[teilweise geklärt]** [Windows-Profile im Pilot](../../ROADMAP_UNTERRICHT.md#iserv). B-01 und B-02 betreffen den Wechsel im selben Browserprofil. Für Klassenraumrechner ist die Anmeldung noch offen.

## 7 · Quellen (abgerufen 2026-12-26)

- Microsoft Learn, Microsoft Edge Browser Policy Documentation, `WebAppInstallForceList`: https://learn.microsoft.com/en-us/deployedge/microsoft-edge-browser-policies/webappinstallforcelist (Beschreibung, JSON-Beispiel, `REG_SZ` unter `SOFTWARE\Policies\Microsoft\Edge`, „Per Profile: Yes“, „Applies to a profile that is signed in with a Microsoft account: No“)
- Microsoft Learn, `ExtensionInstallForcelist` (Vergleich, Satz zur automatischen Deinstallation): https://learn.microsoft.com/en-us/deployedge/microsoft-edge-browser-policies/extensioninstallforcelist
- Microsoft Learn, Configure Microsoft Edge policy settings on Windows devices (GPO, Registry-Pfad `HKLM\SOFTWARE\Policies\Microsoft\Edge`, `edge://policy`): https://learn.microsoft.com/en-us/deployedge/configure-microsoft-edge
- Chromium, `WebAppPolicyManager` (Kommentar: entscheidet, welche Apps installiert, deinstalliert und aktualisiert werden): https://chromium.googlesource.com/chromium/src/+/HEAD/chrome/browser/web_applications/policy/web_app_policy_manager.h
- Microsoft Learn, Distribute your app and the WebView2 Runtime (Evergreen, Bootstrapper etwa 2 MB, Standalone, pro Maschine oder pro Benutzer, Windows 11 enthält die Runtime): https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution
- Microsoft Learn, MSIX troubleshooting guide (per-user `Add-AppxPackage` gegen `Add-AppxProvisionedPackage` für alle Benutzer): https://learn.microsoft.com/en-us/windows/msix/msix-troubleshooting-guide
- Microsoft Learn, Add-AppxProvisionedPackage („install for each new user“): https://learn.microsoft.com/en-us/powershell/module/dism/add-appxprovisionedpackage
- Tauri, `NSISInstallerMode` (CurrentUser, PerMachine, Both; HKCU/HKLM; Adminrechte): https://docs.rs/tauri-utils/latest/tauri_utils/config/enum.NSISInstallerMode.html
- IServ-Dokumentation, Softwareverteilung (opsi, Voraussetzungen, Produktaktionen, Deinstallieren, Ignorieren): https://doku.iserv.de/manage/network/deploy
- IServ-Dokumentation, Die Installationsskripte (Sektionen `Registry`, `WinBatch`, `DosInAnIcon`, `/AllNTUserDats`, `/64Bit`): https://doku.iserv.de/development/deploy/packages/files/winst
- IServ-Dokumentation, Unbeaufsichtigte Installationen (Installer-Typen und Parameter): https://doku.iserv.de/development/deploy/packages/silent_setups
- opsi-Dokumentation, Cook Book (Installation im Kontext des Benutzers `System`, Vorlagen mit Benutzeranmeldung): https://docs.opsi.org/opsi-docs-en/4.3/opsi-script-manual/cook-book.html
