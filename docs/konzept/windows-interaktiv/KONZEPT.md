# „L.E.O. Interaktiv“ als Windows-Programm: Konzept

**Nachtrag zu V22** — Die EXE ist eine mögliche Variante. Vor der Wahl [IServ-Vergleich](../../ROADMAP_UNTERRICHT.md#iserv) durchführen. Den aktuellen Funktionsstand beschreibt [Leo Live](../../LEO_LIVE.md).

Stand 18.12.2026, Basis main `65efca3`. Nur Konzept, nichts gebaut. Quellen: Code (`app/abgleich/server.mjs`, `app/static/m/index.html`, `app/src/lib/mitlauf.svelte.ts`, `mitmachen.ts`, `module.ts`), [TEILEN.md](../../TEILEN.md) (E241/E242), E79, E187, [Backlog G17/PB19](../../BACKLOG.md). **Nicht getestet:** WLAN, Firewall und Schulnetz kenne ich nicht; alles dazu sind Annahmen, die Konstantin in Abschnitt 6 prüfen kann.

## 1. Was Konstantin will

- Die Interaktiv-Funktionen (Umfrage, Quiz, Wettkampf, Leserennen, Galerie, Tafel-Werkzeuge) als **Windows-EXE**, die auch Kolleginnen und Kollegen bekommen.
- **Schülerhandys machen mit.**
- Verzicht auf Notenbuch und Live-Stunde, also **keine Namen aus der Anwesenheit**.
- Kolleginnen und Kollegen **bereiten zu Hause vor** und laden die Dateien **in der Schule** in die App.
- **Ohne Internet** wäre schlecht. Konstantin ist Admin im Schulnetz und kann dort etwas einstellen.

## 2. Wie es heute technisch läuft (und was daran hängt)

| Punkt | Stand im Code | Folge für eine EXE |
|---|---|---|
| Briefkasten | Der Abgleich-Dienst (`server.mjs`, nur Node-Bordmittel, keine Pakete) hält die Runden **nur im Arbeitsspeicher**: Raum, 6-stelliger Code, Fragen, Antworten. Keine Noten, nichts auf der Platte. | Lässt sich ohne Umbau in ein anderes Gerät oder Programm stecken. |
| Verschlüsselung | Die Lehrkraft erzeugt ein Schlüsselpaar, der Briefkasten kennt nur den **öffentlichen** Teil. Handys verschlüsseln ihre Antworten dafür. Der Briefkasten kann sie nicht lesen. | Der Briefkasten braucht kein Vertrauen; er darf auf jedem Rechner im Schulnetz laufen. |
| Schülerseite | `static/m/index.html` ruft `/abgleich/mit/…` **relativ** auf, wird also vom selben Server geliefert wie der Briefkasten. Sie bricht ab, wenn `crypto.subtle` fehlt (Zeile 210). | `crypto.subtle` gibt es nur in sicherem Kontext: **https** oder `localhost`. Ein Handy, das `http://192.168.x.x` öffnet, bekommt es nicht. Das ist das eigentliche Hindernis, nicht die EXE. |
| Lehrkraft-Seite | `mitOeffnen` braucht eine **Klasse und eine Stunde** (`kurs`, `lernstoff`) und ein **verbundenes Abgleichkonto** (`dienstRufen`, `ausToken`). | Für eine Edition ohne Notenbuch muss es einen **Schnellstart ohne Klasse** und einen **Briefkasten-Zugang ohne Konto** geben. Beides fehlt heute. |
| Namen | Der Raum kennt schon den Fall `namen: null` (anonym). | Anonym ist ohne Umbau möglich. Eine eingefügte Namensliste wäre eine kleine Ergänzung (optional). |
| Module | `module.ts` kennt schon die Wahl pro Lehrkraft (V15). | „Interaktiv-Edition“ ist eine Voreinstellung dieser Auswahl, kein zweites Programm. |
| Dateien teilen | Format `leo-aktivitaeten` v1 (E241), Vorschau und Import (E242), ohne Cloud, ohne Konto. | Deckt „zu Hause vorbereiten, in der Schule laden“ schon ab. |

## 3. Bausteine, die in jeder Variante gleich sind

Diese Teile braucht jede Variante. Sie sind der größte Teil der Arbeit und ändern sich nicht, wenn sich die Wahl später ändert.

**B1 Briefkasten-Adresse einstellbar.** Die App spricht den Briefkasten über eine Adresse in den Einstellungen an (statt „derselbe Server wie die App“). Der Link und der QR-Code für die Handys entstehen aus dieser Adresse (`mitLink(basis, token)` nimmt sie heute schon als Parameter). Der Briefkasten bekommt dafür die Erlaubnis für Anfragen von der App-Herkunft (CORS) und die Content-Security-Policy erlaubt genau diese Adresse.

**B2 Briefkasten ohne Konto.** Neuer Betriebsart-Schalter im Dienst (`LEO_NUR_BRIEFKASTEN=1`): Lehrkraft-Aufrufe (`mit/start`, `frage`, `stand`, `freigeben`, `beenden`) prüfen statt eines Kontos einen **Schulcode** (langer Zufallswert, den Konstantin einmal erzeugt und in der Edition einträgt). Schüler-Aufrufe (`oeffnen`, `platz`, `antwort`) bleiben wie heute offen und begrenzt. Kein Konto, keine Datenspeicherung, kein Passwort-Mechanismus der Lehrkräfte nötig.

**B3 Schnellstart ohne Klasse.** Ein Einstieg „Jetzt starten“ in der Edition: Format wählen oder aus der Sammlung nehmen, Titel frei, anonym (Standard) oder mit eingefügter Namensliste, QR und Code an die Tafel. Technisch ein Raum ohne `kurs`/`lernstoff` (`titel` kommt aus der Aktivität). Die Ergebnisse bleiben an der Tafel und lassen sich als Datei oder PDF sichern, nichts landet in einer Klasse.

**B4 Edition „Interaktiv“.** Voreinstellung der Modulauswahl: Interaktiv, Zufall und Gruppen, Tafel (Timer, PDF), Methodenkarten, Planung nur als Methodenplaner, Sammlung und Teilen. Notenbuch, Klassen, Live-Stunde, WebUntis und IServ sind aus und tauchen nicht als leere Menüpunkte auf. Wer später mehr will, schaltet Module dazu (Projektregel Modulplanung).

**B5 Dateien für Vorbereitung und Schule.** Sammlung und Teilen (E241/E242) bleiben der Weg. Neu in der EXE: Dateiendung `.leo-aktiv` (Doppelklick öffnet die Vorschau), „Ordner mit Aktivitäten“ als Importquelle und Ablage auf einem USB-Stick (wie E187). Optional später: Abgleich der Sammlung zwischen Zuhause und Schule über ein Konto (E103), das ist **nicht** Teil dieses Konzepts.

**B6 Sicherer Rückfall.** Die Edition merkt sich zwei Adressen: Schul-Briefkasten und Cloud (`leo.kolacloud.de`). Ist der erste nicht erreichbar, bietet sie den zweiten an, und „ohne Handys weiter“ (Timer, Zufall, Gruppen, Tafel-PDF, Methodenkarten) geht immer.

## 4. Die Varianten

### Variante 1: Schul-Briefkasten im Schulnetz (Empfehlung)

Ein kleiner Server im Schulnetz hält den Briefkasten. Alle Tafel-PCs und alle Handys erreichen ihn unter **einem Namen mit gültigem Zertifikat**, zum Beispiel `leo.<eure-domain>`. Die EXE ist die Hülle der App für Lehrkräfte und spricht diesen Briefkasten an.

```
Handy (Schul-WLAN) ──https──► Schul-Briefkasten (ein Rechner, ein Name, ein Zertifikat)
Tafel-PC (EXE)    ──https──►        ▲
Lehrkraft zu Hause: EXE, Vorbereiten, Datei auf Stick / IServ
```

**Wie das Zertifikat ohne Warnung auf Schülerhandys kommt:** ein öffentlich anerkanntes Zertifikat (Let’s Encrypt) für einen Namen unter einer Domain, die Konstantin hat. Nachweis über **DNS** (DNS-01), dafür muss der Server nicht aus dem Internet erreichbar sein. Der Name zeigt im Schul-DNS (oder im öffentlichen DNS) auf die private Adresse des Servers. Auf den Handys muss **nichts installiert** werden, das ist der Vorteil gegenüber einem eigenen Schulzertifikat, das BYOD-Handys nicht kennen.

| Vorteile | Nachteile |
|---|---|
| Handys und Tafel-PCs finden den Briefkasten immer unter demselben Namen. | Ein Rechner im Schulnetz muss dauerhaft laufen (Mini-PC, vorhandener Server, VM). Wer betreibt ihn, wenn Konstantin weg ist? |
| **Eine** Firewall-Regel und **ein** Zertifikat statt eines je Raum. Der private Schlüssel liegt an einer Stelle, nicht auf jedem Lehrerrechner. | Das Zertifikat läuft alle 90 Tage ab. Erneuern geht automatisch, wenn der Server ausgehend ins Internet darf, sonst von Hand (Dateien kopieren) etwa alle 60 Tage. |
| Läuft **ohne Internet im Unterricht**. Internet nur für die Zertifikatserneuerung. | DNS: Manche Schul-DNS-Server verwerfen öffentliche Namen, die auf private Adressen zeigen (Rebind-Schutz). Dann Ausnahme oder Namen nur im Schul-DNS anlegen (Split-DNS). |
| Schülernamen und Antworten verlassen das Schulnetz nicht. Sauberer zu begründen als der private Server von Konstantin. | Setzt voraus, dass das Schüler-WLAN den Server erreichen darf (Abschnitt 6). |
| Der Briefkasten ist derselbe Dienst wie heute (Docker-Image gibt es), plus B2. | Domain, Zertifikat und Server sind Betrieb, der gepflegt werden muss. |

**Aufwand (Arbeitssitzungen, grob):** B1 1, B2 1, B3 1, B4 0,5, B5 1, EXE-Hülle (Abschnitt 5) 1 bis 2, Admin-Anleitung und Prüfliste 0,5. **Zusammen etwa 6 bis 7.** Der Test mit echten Handys im Schulnetz kommt von Konstantin dazu.

**Aufgabe für Konstantin als Admin:** (1) einen Rechner für den Briefkasten bestimmen; (2) einen Namen und ein Zertifikat einrichten; (3) im Schul-DNS den Namen auf den Server legen; (4) im WLAN-Controller oder in der Firewall erlauben, dass Schüler-WLAN und Lehrer-Netz diesen **einen** Server auf Port 443 erreichen; (5) Prüfliste in Abschnitt 6 abhaken.

### Variante 2: Briefkasten im Programm auf dem Tafel-PC (ohne Server)

Die EXE enthält den Briefkasten selbst. Beim Start einer Runde öffnet sie auf dem Tafel-PC einen Port, der QR-Code zeigt auf `http(s)://<Tafel-PC>:Port`. Kein Server, keine Domain, auch zu Hause nutzbar.

Gebaut würde sie mit **Electron**: `server.mjs` läuft ohne Änderung im Hauptprozess, weil es nur Node-Bordmittel nutzt. Tauri ginge nur mit einem mitgelieferten Node-Programm (zusätzlich etwa 40 bis 90 MB, mehr Teile, die brechen können).

Die **eine harte Frage** ist https. Zwei Wege:

- **2a Zertifikat auf dem Tafel-PC.** Jeder Raum bräuchte einen festen Namen, eine feste IP (DHCP-Reservierung) und das Zertifikat samt privatem Schlüssel auf dem PC. Das ist viel Verwaltung und ein geheimer Schlüssel auf vielen Rechnern. Nur sinnvoll für wenige Räume. Ich rate ab.
- **2b HTTP-Modus.** Die Schülerseite bekommt für `http://` einen **eigenen Verschlüsselungsweg in JavaScript** (geprüfte Bibliothek, z. B. eine der auditierten „noble“-Bibliotheken) statt `crypto.subtle`. Die Antworten blieben damit weiter für die Lehrkraft verschlüsselt, der Briefkasten sieht nichts. **Restrisiko:** Im Klartext-WLAN könnte jemand die Seite selbst verändern oder Namen mitlesen (Namensliste). Auf einem WLAN mit Benutzer-Anmeldung (WPA2/3-Enterprise) ist das schwer, bei einem gemeinsamen WLAN-Passwort einfach. Das ist ein Sicherheitsabstrich gegenüber dem bisherigen Stand und muss **Konstantin und die Schule bewusst entscheiden**; ich würde ihn nicht ungefragt einbauen.

| Vorteile | Nachteile |
|---|---|
| Kein Server, kein Betrieb, keine Domain (nur bei 2b). | Windows-Firewall: Beim ersten Start fragt Windows nach Freigabe des Ports. Das braucht **Adminrechte**; Lehrkräfte können das nicht. Ohne Regel (Gruppenrichtlinie oder Skript) erreichen die Handys den PC nicht. |
| Läuft komplett ohne Internet. | Client-Isolation und getrennte Netze (Tafel-PC im Lehrernetz, Handys im Schüler-WLAN) treffen **jeden Raum einzeln**, nicht nur einen Server. |
| Einfach zu verstehen: „Mein PC ist der Briefkasten.“ | 2a: Zertifikat und Schlüssel auf jedem Rechner. 2b: Sicherheitsabstrich und neuer Code auf der Schülerseite. |
| | Wechselnde IP des PCs: QR muss sie jedes Mal neu zeigen; bei Wechsel zwischen LAN und WLAN bricht die Runde ab. |
| | Größtes Paket (Electron etwa 100 bis 150 MB), eigener Update-Weg nötig. |

**Aufwand:** B1 bis B5 wie oben, aber B1/B2 vereinfacht (kein Schulcode, Aufruf nur lokal), dazu Electron-Hülle mit eingebautem Dienst 2 bis 3, Firewall-Regel und Installer 1, **2b** zusätzlich 1 bis 2. **Zusammen etwa 6 bis 9**, mit den meisten Unbekannten.

**Aufgabe für Konstantin als Admin:** Firewall-Regel für das Programm und den Port auf allen Tafel-PCs (Gruppenrichtlinie oder Skript); WLAN-Client-Isolation für das Schüler-WLAN ausschalten oder eine Regel „Schüler-WLAN darf Tafel-PCs auf Port X erreichen“; bei 2a Namen, feste IPs und Zertifikate.

### Variante 3: EXE als Hülle, Briefkasten wie heute in der Cloud

Die EXE bringt die Edition mit (B3 bis B5) und spricht den Briefkasten bei `leo.kolacloud.de` an, wie das heutige Browserprogramm. Das ist der **kleinste Schritt** und gleichzeitig der Rückfall für die anderen Varianten (B6).

| Vorteile | Nachteile |
|---|---|
| Funktioniert **sofort** an jeder Schule mit Internet, auch in jedem WLAN, weil der Weg über https nach außen geht. Keine Admin-Arbeit im Schulnetz. | **Braucht Internet** im Unterricht. Genau das mag Konstantin nicht. |
| Wenig Aufwand: B1 (nur Adresse), B3, B4, B5, Hülle: **etwa 3 bis 4 Sitzungen**. | Der Dienst steht auf Konstantins privatem Server; für ein Kollegium mit Schülernamen schwerer zu begründen (Namen nur mit anonym vermeiden). |
| Zertifikat und Betrieb gibt es schon. | Konstantin ist Betreiber und Ansprechpartner für alle. Fällt sein Server aus, fällt für alle das Mitmachen aus. |

**Aufgabe für Konstantin als Admin:** keine im Schulnetz; nur der Server muss erreichbar bleiben.

## 5. Die EXE selbst (gilt für alle Varianten)

| Frage | Einschätzung |
|---|---|
| **Tauri oder Electron?** | Für 1 und 3 genügt **Tauri** (etwa 10 MB, nutzt das WebView2 von Windows). Für 2 **Electron**, wegen des eingebauten Dienstes. Eine reine **PWA** (Edge → „App installieren“, G17) leistet in 1 und 3 fast dasselbe und wird wie die Website aktualisiert. Die EXE bringt: Doppelklick auf `.leo-aktiv`, Datei-Dialoge, Start ohne Browser, App-Dateien eingebettet (läuft zu Hause ohne Server). |
| **Daten** | Wie im Browser: IndexedDB des Programms, im Gerät verschlüsselt (E79/E101). Keine Schülerdaten außer eingefügten Namenslisten. Sichern über Datei (E187). |
| **Verteilung** | Download von einer Seite auf dem Schul-Briefkasten oder über IServ-Dateien; zusätzlich als ZIP ohne Installation (läuft vom Stick, ohne Adminrechte). |
| **SmartScreen** | Eine unsignierte EXE löst bei der ersten Ausführung „Der Computer wurde durch Windows geschützt“ aus (Klick auf „Weitere Informationen → Trotzdem ausführen“). Auf verwalteten Schul-PCs kann das **gesperrt** sein. Optionen: Code-Signatur (kostet laufend, Anbieter und Bedingungen vor einer Entscheidung prüfen), Freigabe per Hash oder Gruppenrichtlinie durch den Admin, oder die PWA. |
| **Adminrechte auf Schul-PCs** | Installation pro Benutzer (Ordner `%LocalAppData%`) braucht keine, kann aber durch AppLocker gesperrt sein. Das muss Konstantin an einem echten Schul-PC einmal ausprobieren, bevor irgendetwas gebaut wird. |
| **WebView2** | Auf Windows 11 und aktuellen Windows 10 vorhanden; sonst Nachinstallation nötig (Tauri). Electron bringt alles mit. |
| **macOS und Linux** | Nicht gefordert. Die Edition liefe im Browser, Tauri und Electron bauen später auch dafür. |
| **Zeitpunkt** | Projektregel (27.11.): EXE ganz am Ende bauen. Dieses Konzept ändert daran nichts; B1 bis B5 sind aber **Browser-Arbeit** und lassen sich vorher bauen und im Browser testen. Die Hülle kommt zuletzt. |

## 6. Prüfliste für Konstantin (zehn Minuten, vor jeder Entscheidung)

Diese Punkte entscheiden mehr als jede Technikwahl. Ergebnis bitte kurz zurückmelden.

1. **Handy im Schüler-WLAN erreicht einen PC im Lehrernetz?** Auf einem PC im Schulnetz im Terminal `python -m http.server 8080` starten (Windows: `py -m http.server 8080`), am Handy im Schüler-WLAN `http://<IP-des-PCs>:8080` öffnen. Kommt eine Dateiliste, geht es. Kommt nichts: Client-Isolation oder Firewall.
2. **Dasselbe mit einem Handy im Gast-WLAN**, falls es eins gibt.
3. **Welche Netze gibt es?** Lehrer, Schüler, Gast, Tafel-PCs: getrennte Netze (VLAN)? Wer verwaltet die Regeln dazwischen?
4. **Darf ein Server im Schulnetz ausgehend ins Internet?** (nur für die Zertifikatserneuerung, Port 443)
5. **Kann das Schul-DNS einen eigenen Namen auf eine private Adresse legen?** Verwirft es öffentliche Namen mit privater Adresse?
6. **Gibt es einen Rechner**, der dauerhaft laufen kann (Mini-PC, vorhandener Server, VM)? Wer betreut ihn?
7. **Dürfen Lehrkräfte auf Schul-PCs eine EXE aus dem eigenen Benutzerordner starten?** (SmartScreen, AppLocker) Einmal mit einer beliebigen kleinen EXE ausprobieren.
8. **Sind Schülerhandys im Schul-WLAN Privatgeräte oder Schulgeräte?** (Zertifikat-Vertrauen, Datenschutzbewertung)
9. **Wer entscheidet bei der Schule** über Datenschutz und Serverbetrieb (Schulleitung, Datenschutzbeauftragte, IServ-Verwaltung)? Konstantin hat entschieden, Privatgeräte und privaten Server zu nutzen; ein Schulserver im Schulnetz ist eine andere Lage und braucht wohl eine Freigabe.

## 7. Empfehlung und Reihenfolge

1. **Jetzt:** Prüfliste (Abschnitt 6) und B1 bis B5 im Browser bauen. Das nützt jeder Variante und bringt Interaktiv ohne Klasse und ohne Konto schon vor der EXE.
2. **Variante 3 als Rückfall** mitbauen (B6, kaum Mehraufwand).
3. **Ziel Variante 1**, sobald Punkt 1 bis 6 der Prüfliste positiv sind. Sie ist die einzige, die zugleich **ohne Internet im Unterricht**, **ohne Adminrechte der Lehrkräfte** und **ohne Verwaltung je Raum** funktioniert.
4. **Variante 2 nur**, wenn kein Rechner im Schulnetz bereitsteht und die Schule 2b ausdrücklich zulässt.
5. EXE-Hülle am Ende, nach einem Test der Variante im Schulnetz.

## 8. Offene Entscheidungen

- **E1:** Soll die Edition Namenslisten kennen (eingefügt oder aus Datei, nur lokal) oder bleibt sie anonym? Vorschlag: anonym als Standard, eingefügte Liste als Option.
- **E2:** Welche Variante ist das Ziel (Empfehlung 1, mit 3 als Rückfall)?
- **E3:** Wenn Variante 2: ist der HTTP-Modus 2b akzeptabel (Abschnitt 4)?
- **E4:** Signierung der EXE oder Verteilung als PWA (Abschnitt 5)?
- **E5:** Soll die Edition einen eigenen Namen tragen (z. B. „L.E.O. Interaktiv“) oder nur eine Voreinstellung der Modulauswahl sein? Vorschlag: nur Voreinstellung, ein Code, ein Programm.

## 9. Was nicht geprüft ist

Schulnetz, WLAN-Isolation, Firewall-Verhalten, SmartScreen und AppLocker auf Schul-PCs, DNS-Rebind-Schutz, Größe und Verhalten von Tauri/Electron mit diesem Code, Verfügbarkeit einer geeigneten Code-Signatur. Die Aussagen zum Code stammen aus dem Lesen von `server.mjs`, `static/m/index.html`, `mitlauf.svelte.ts` und `module.ts`; gebaut oder ausgeführt habe ich nichts.
