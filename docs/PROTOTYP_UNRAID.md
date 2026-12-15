# L.E.O. Prototyp 0.5 auf Unraid betreiben

Stand: 18.11.2026 (E79–E93). Prototyp mit Tagesübersicht, Notenbuch, Schülerkarte, Live-Stunde, Sitzplan und einfacher Planung.
Erfundene Beispieldaten, kein WebUntis, kein IServ. Anmeldung nur lokal pro Gerät (E81).

**Erster Start:** L.E.O. fragt nach einem Passwort und legt es für dieses Gerät und diesen Browser fest. Es verlässt das Gerät nie. Ändern und automatisches Sperren unter **Mehr › Anmeldung**. Vergessen? Dann Browserdaten löschen, das löscht aber auch die Noten (vorher Sicherung herunterladen).

## So funktioniert es

- Der Container auf dem Unraid ist nur ein kleiner Webserver (nginx). Er **liefert die App aus und speichert keine Noten**.
- Alle Daten liegen **im Browser des Geräts** (IndexedDB). Jedes Gerät und jeder Browser hat seinen eigenen Stand.
- Unter **Mehr › Sicherung herunterladen** gibt es eine JSON-Datei. Damit lässt sich ein Stand sichern oder auf ein anderes Gerät bringen (**Sicherung einspielen** ersetzt alles auf dem Gerät).
- **Ohne Server mit USB-Stick (E187):** Mehr › Mit Datei arbeiten einschalten. L.E.O. erinnert beim Öffnen ans Einspielen und vor dem Schließen/Abmelden ans Speichern. An einem neuen Rechner auf der Anmeldeseite „Ich habe eine L.E.O.-Datei“ wählen.
- **WebUntis und IServ** meldest du gemeinsam unter Mehr › WebUntis und IServ an (E188).
- **Browserdaten löschen löscht auch die Noten.** Für den Test egal, später kommt ein verschlüsselter Export bzw. Abgleich (PB12, PB18).

## Installation über die Unraid-Oberfläche (Compose Manager, ohne Terminal)

GitHub baut bei jedem Update auf `main` ein fertiges Image (`.github/workflows/image.yml`) und legt es unter `ghcr.io/cup1dstunt/leo-prototyp` ab. Unraid lädt nur dieses Image.

1. **Einmalig: Paket öffentlich schalten.** GitHub › dein Profil › **Packages** › `leo-prototyp` › **Package settings** › ganz unten **Change visibility** › **Public**.
   Das Image enthält nur die App mit erfundenen Beispieldaten, keine Noten (die liegen im Browser). Dann braucht Unraid keinen Token.
2. Unraid › Reiter **Docker** › unten bei **Compose** › **Add New Stack**, Name `leo` (oder den bestehenden Stack bearbeiten).
3. Zahnrad › **Edit Stack** › **Compose File**, Inhalt unten einfügen › **Save Changes**.
4. **Compose Up**, danach `http://<Unraid-IP>:8128` öffnen.
5. **Update:** wieder **Compose Up** (holt durch `pull_policy: always` das neueste Image).

```yaml
services:
  leo:
    image: ghcr.io/cup1dstunt/leo-prototyp:latest
    pull_policy: always
    container_name: leo-prototyp
    ports:
      - "8128:80"
    environment:
      - LEO_EINLADUNG=hier-einen-eigenen-code-eintragen
    volumes:
      - /mnt/user/appdata/leo/daten:/daten
    restart: unless-stopped
```

`LEO_EINLADUNG` und `volumes` braucht nur der Abgleich zwischen Geräten (siehe unten). Ohne sie läuft alles wie bisher.
Seit 0.8 (T02): Ist `LEO_EINLADUNG` noch `bitte-aendern` oder kürzer als 12 Zeichen, legt der Server **keine neuen Konten** an und schreibt eine Warnung ins Container-Log. Vorhandene Konten und Geräte arbeiten weiter.
Der Healthcheck des Containers prüft seit 0.8 die Startseite **und** den Abgleich-Dienst (`/abgleich/status`, T13). Steht der Container in Unraid auf „unhealthy“, läuft meist der Abgleich-Dienst nicht; das Log zeigt warum.

Soll das Paket privat bleiben, braucht der Unraid einmalig im Terminal `docker login ghcr.io -u cup1dstunt` mit einem Token (classic, Recht `read:packages`).

Der Weg „bauen direkt aus der Git-Adresse“ funktioniert mit dem privaten Repo nicht zuverlässig (GitHub leitet um und verliert dabei den Token) und ist deshalb entfernt.

## Installation mit Terminal (Alternative)

Voraussetzung: Unraid mit dem Plugin **Docker Compose Manager** (Community Apps), oder ein Terminal auf dem Server mit `docker compose`.

1. Repo auf den Server holen, z. B. in `/mnt/user/appdata/leo`:
   ```sh
   cd /mnt/user/appdata
   git clone https://github.com/cup1dstunt/l.e.o.git leo
   cd leo
   ```
   Das Repo ist privat: `git clone` fragt nach GitHub-Name und einem **Personal Access Token** (GitHub › Settings › Developer settings › Tokens, Recht „Contents: read“).
2. Bauen und starten (dauert beim ersten Mal 1–3 Minuten):
   ```sh
   docker compose up -d --build
   ```
3. Im Browser öffnen: `http://<IP-des-Unraid>:8128`
   Port belegt? In `docker-compose.yml` links die `8128` ändern.

Mit dem Compose Manager: neuen Stack „leo“ anlegen, als Pfad `/mnt/user/appdata/leo` wählen (dort liegt die `docker-compose.yml`), dann „Compose Up“.

## Aktualisieren

Mit dem GHCR-Image (Weg oben): im Compose Manager **Compose Up** klicken. Mit dem Terminal-Weg:

```sh
cd /mnt/user/appdata/leo
git pull
docker compose up -d --build
```

Die Noten im Browser bleiben dabei erhalten. Falls der Browser noch die alte Version zeigt: Seite einmal neu laden (die App speichert sich für den Offline-Betrieb zwischen).

## Als App installieren (PWA) und offline nutzen

Installieren („Zum Home-Bildschirm“ auf iPad/iPhone, „App installieren“ in Chrome/Edge) und der Offline-Betrieb funktionieren **nur über HTTPS**.
Über `http://IP:8128` läuft die App normal im Browser, aber ohne Installation und ohne Offline-Speicher der App-Dateien (die Noten werden trotzdem lokal gespeichert).

Wege zu HTTPS, je nachdem, was auf dem Unraid schon läuft:
- **Nginx Proxy Manager** mit eigener (Sub-)Domain und Let's-Encrypt-Zertifikat, Anleitung unten unter „Öffentlich erreichbar“.
- **Tailscale** (Unraid-Plugin): `tailscale serve` stellt die App mit gültigem Zertifikat im eigenen Tailnet bereit, ohne Port nach außen zu öffnen.

Ungetestet: Ich konnte das fertige Image nicht komplett auf einem Unraid starten. Die Build-Stufe (Tests und App-Bau) läuft im Docker durch, das nginx-Image ließ sich in meiner Umgebung wegen einer Download-Sperre bei Docker Hub nicht laden.

## Was im Prototyp steckt

| Bereich | Funktionen |
|---|---|
| Anmeldung | lokales Passwort beim Start, Sperren-Knopf, automatische Sperre nach Inaktivität (einstellbar), Passwort ändern (E81) |
| Heute | Stundenleiste des Tages (laufende Stunde hervorgehoben, vergangene blass), Kachel „Läuft gerade“ bzw. „Als Nächstes“ mit „Mitarbeit/Anwesenheit“ und „+ Leistung“ (E93), „Heute erfasst“, Offenes, Frühwarnung, Platzhalter Kalender (E82) |
| Suche | Strg+K bzw. ⌘K oder Lupe: Schüler, Klassen (Noten, Stunde, Sitzplan, Planung) und Seiten, mit Pfeiltasten und Enter (E90) |
| Klassen | Übersicht aller Klassen (statt „Kurse“, E87) |
| Notenbuch | Klausuren und AT fest 50:50 (ohne Prozentanzeige, E92), nur mündlich:Tests einstellbar (E83), „Mündliche Leistungen“ (E85), Profil FOS oder OSZ (vereinfacht), Eingabe wie Excel oder per Notenleiste, E/UE, ★ Vorbehalt, freies Einzelgewicht, Ø-Zellen öffnen eine Kachel mit Herkunft und Was-wäre-wenn (Hover am PC, Antippen am iPad), Was-wäre-wenn für alle offenen Leistungen, Gesamtnote mit Rechenweg, Monatsnote aus Smileys vorschlagen |
| Live-Stunde | Liste oder Sitzplan umschaltbar (E86), Anwesenheit nur da/fehlt, nochmal antippen erfasst Verspätung mit Uhrzeit (Vorschlag jetzt, änderbar, E84), fünf Smileys mit Bausteinen, „noch nicht bewertet“, Zufall, Gruppen, Lernstoff, Übergang |
| Sitzplan | Lehrersicht mit Lehrertisch unten (E91), Vorlagen (Reihen, U-Form, Gruppentische, Doppel-U, leer), Tische an/aus, Raster ändern, alphabetisch oder zufällig setzen, Ziehen oder Antippen zum Setzen und Tauschen (E86) |
| Planung | kommende Stunden mit Stoff und Hausaufgabe, Blöcke im Halbjahr (Beispiel-Ferien). **Ab 0.22 (E237)** Klassenplanung auf einer Seite mit Fähigkeiten zum Ziehen und Hilfe unter /planung/hilfe |
| Schülerkarte | Kacheln Klausur 1, Klausur 2, AT, mündlich Ø, Tests Ø, jede aufklappbar mit Herkunft (E89), Verlaufsgrafik mündlich, Fehlzeiten-Kacheln zeigen die Tage, Verspätungen mit Minuten, Wochentag-Auswertung für Fehltage oder Verspätungen, Mitarbeit je Monat in kräftigen Farben mit Trendpfeil, Monat antippen zeigt die Einträge (E88), Notizen |
| Interaktiv | **Ab 0.25 (E243)** Etappensieger im Quiz-Wettkampf (Etappen-Ende-Bildschirm, Pokal am Handy, Etappenübersicht im Endstand). **Ab 0.21 (E236)** Planung mit großen Reitern, „Interaktiver Unterricht“ als geführter Ablauf (Führungsband, Kommende Stunden mit „+ anhängen“, Erst-Start mit Beispiel-Probelauf), Startchips auf Heute. **Ab 0.19 (E230)** „Ausprobieren“: Probelauf mit Tafel und Handy-Rahmen, Probe-Antworten einspielen, auf Wunsch mit eigenem Handy. **Ab 0.15 (E229)** Planung › Interaktiver Unterricht: alle Arten vorab vorbereiten (Fragenfolgen), im Stundenblatt mit „+ Mitmachen“ anhängen, in der Live-Stunde oben mit einem Tipp starten. **Ab 0.13 (E227)** Studio mit Folienliste, editierbarer Tafel und lokalem Probespiel.  **Ab 0.12 (E226)** Quiz-Baukasten mit Textansicht, KI-Import und Tafelvorschau.  Mitmachen am Handy (E174), Meine Sammlung mit Quiz-Wettkampf und Leserennen (E181). **Quiz-Wettkampf seit 0.9 (E219):** bis 60 Folien, Level 1–5 mit Punktfaktor (Standard ×1, ×1, ×1,5, ×2, ×2,5) und Level-Bildschirm mit Zwischenstand an der Tafel, Folienarten Auswahl, Wahr/falsch, Schätzen (Toleranz), Reihenfolge, Zuordnen, Freitext (Lehrkraft prüft richtig/halb/falsch), Risiko-Fragen mit Einsatz 0/25/50 %, eigene Zeit je Folie, Endstand als CSV nur auf dem Gerät der Lehrkraft. Anleitung: [QUIZ_WETTKAMPF.md](QUIZ_WETTKAMPF.md) |
| Mehr | Anmeldung, Navigation links/rechts/unten, hell/dunkel, Sicherung, Beispieldaten neu laden, **WebUntis-Verbindungstest** (siehe unten) |

Noch nicht drin: Kriterienraster und Selbsteinschätzungsbogen für mündliche Leistungen (FB7), Kalender, IServ. WebUntis nur als Verbindungstest, die Daten werden noch nicht übernommen.

## WebUntis-Abgleich (V11, E96, E98)

**Mehr › WebUntis › Jetzt abgleichen** holt deinen Stundenplan, deine Klassen mit Schülern, Fehlzeiten (E/UE/offen) und Verspätungen deiner Stunden im laufenden Halbjahr. Beim ersten Mal lassen sich die Beispielklassen entfernen. Noten, mündliche Leistungen, Notizen und Sitzpläne bleiben bei jedem weiteren Abgleich erhalten. Geburtsdatum und Nachteilsausgleich: Stammdaten-Export (CSV) unter **Export einlesen**. Der Schlüssel wird nicht gespeichert, ein automatischer Abgleich im Hintergrund kommt erst mit der Verschlüsselung (FB1).

Ungetestet mit echten Daten: Zuordnung über dein Kürzel, Dauer bei einem ganzen Halbjahr (das Klassenbuch wird in 14-Tage-Stücken geholt), Ausfälle auf „Heute“ werden noch nicht angezeigt.

### Verbindungstest

**Mehr › WebUntis › Verbindungstest öffnen.** Schule (`osz-lus`), WebUntis-Benutzername und App-Schlüssel oder Passwort eingeben, „Verbindung testen“.
Der Test meldet sich an und prüft 13 Abfragen (Schuljahr, Zeitraster, Ferien, eigener Stundenplan, Klassen, Fächer, Räume, Schüler, Fehlzeiten auf zwei Wegen, REST-Token, Stammdaten mit Geburtsdatum und Klasse).
Jede Kachel klappt auf und zeigt, wofür L.E.O. die Daten braucht, und welche Felder gefüllt sind. Er **liest nur**, trägt nichts in WebUntis ein, speichert nichts und zeigt keine Namen.
„Bericht kopieren“ erzeugt einen Text nur mit Status, Anzahlen und Feldnamen, den du Claude schicken kannst.

- **App-Schlüssel:** in WebUntis › Profil (oben rechts) › **Freigaben** › „Zugriff über Untis Mobile“ › **Anzeigen**. Der Text unter dem QR-Code ist der Schlüssel. Er wird nur für den Test im Arbeitsspeicher gehalten.
- **So kommt der Browser an WebUntis:** Der nginx im Container reicht `/WebUntis/` an `osz-lus.webuntis.com` durch (ohne Zwischenspeicher und ohne Zugriffsprotokoll). Für eine andere Schule im Compose unter `environment:` `UNTIS_SERVER=<schule>.webuntis.com` setzen.
- **Ungetestet:** Ich konnte weder WebUntis erreichen noch das nginx-Image starten. Wenn der Test „Durchreicher antwortet mit 502“ meldet, liegt es am Container (DNS oder Zertifikat), bei „Benutzer oder Schlüssel falsch“ an der Anmeldung. Die Uhr des Geräts muss stimmen, sonst passt der Einmalcode des Schlüssels nicht.

## IServ-Kalender (V17, E120)

- `ISERV_SERVER` ist im Image auf `osz-lus.de` voreingestellt, im Compose ist nichts nötig. Nur für eine andere Schule setzen, leer = aus.
- In L.E.O. unter Stundenplan › Monat › Kachel „IServ“ mit IServ-Benutzername und Passwort anmelden (holt OSZ-Info und den persönlichen Kalender). Für Ferien & Feiertage den Feed-Link des Plugins einfügen. Passwort und Links bleiben verschlüsselt auf dem Gerät.
- nginx reicht `/iserv/` nur per GET und `/iserv-caldav/` per GET/REPORT/PROPFIND an diesen einen Server durch, ohne Cookies und ohne Zugriffsprotokoll. Plan: [MODUL_KALENDER_ABGLEICH.md](MODUL_KALENDER_ABGLEICH.md).

## Sicherung und Abgleich zwischen Geräten (F3, F4, E102, E103)

**Sicherung:** Mehr › Sicherung › „Sicherung herunterladen“ gibt eine verschlüsselte Datei (über HTTPS). Auf einem anderen Gerät fragt „Sicherung einspielen …“ nach dem Passwort, das beim Herunterladen galt, und zeigt vor dem Einspielen eine Vorschau. Zusätzlich legt L.E.O. jeden Tag beim ersten Anmelden einen Stand im Gerät ab (die letzten 7) und vor jedem Einspielen den bisherigen Stand.

**Abgleich** (nur über HTTPS):
1. Im Compose-Stack `LEO_EINLADUNG` auf einen eigenen Code setzen und `/daten` auf einen Unraid-Ordner legen (siehe oben), **Compose Up**.
2. Erstes Gerät (z. B. PC): Mehr › Abgleich › Benutzername (z. B. IServ-Name) und dein L.E.O.-Passwort › Verbinden › Einladungscode › „Konto anlegen und verbinden“. Dieses Gerät bringt seine Daten mit.
3. Jedes weitere Gerät: beim ersten Öffnen „Ich nutze L.E.O. schon auf einem anderen Gerät“ und mit Benutzername + Passwort anmelden. Hat das Gerät schon eigene Daten: Mehr › Abgleich › Verbinden, dann gilt der Stand vom Server (der bisherige bleibt unter „Automatisch gesichert“).
4. Danach gleicht L.E.O. jede Minute und kurz nach jeder Änderung ab. Links unten steht „abgeglichen ✓“ oder „offline“; offline Erfasstes geht beim nächsten Mal mit.

**Geräte (seit 0.8, T09):** Mehr › Abgleich zeigt alle verbundenen Geräte mit „Entfernen …“ (z. B. ein verlorenes iPad). Ein Passwortwechsel meldet alle anderen Geräte ab; dort einmal mit dem neuen Passwort neu verbinden.
**Tagesstand (seit 0.8, T12):** Die Speicherstand-Anzeige nennt im Tooltip den letzten Tagesstand. Ließ er sich heute nicht anlegen, steht dort „Tagesstand fehlt“.

Der Server speichert je Konto eine Datei unter `/daten/konten/`, darin nur verschlüsselte Datensätze, nicht das Passwort. Er übernimmt eine Änderung erst in den Arbeitsspeicher, wenn die Datei geschrieben ist (T05). Die Datei gehört in die Unraid-Sicherung. Passwort vergessen heißt auch hier: Daten nur über eine eigene Sicherungsdatei zurück.

**Tägliche Kopie auf dem Server (EF5, E201):** Der Dienst legt jeden Tag unter `/daten/kopien/JJJJ-MM-TT/konten/` eine Kopie aller Konten an und behält 14 Tage (`ABGLEICH_KOPIEN_TAGE`, 0 = aus). Es sind harte Links: Platz kostet nur, was sich seitdem geändert hat. Dateien aus der Dateiablage (`/daten/dateien/`) sind nicht dabei, die gehören weiter in die Unraid-Sicherung.

Zurückholen, wenn auf allen Geräten etwas fehlt (erst die Tagesstände im Gerät unter Mehr › Sicherung › „Automatisch gesichert“ versuchen, die reichen meistens):
1. Kontodatei finden: `node -e "console.log(require('crypto').createHash('sha256').update('leo-konto|'+process.argv[1].trim().toLowerCase()).digest('hex').slice(0,32))" BENUTZERNAME`
2. Container stoppen, `daten/kopien/<Tag>/konten/<id>.json` nach `daten/konten/<id>.json` kopieren, Container starten.
3. Auf jedem Gerät Mehr › Abgleich › Trennen und wieder mit Benutzername und Passwort verbinden. Dann gilt der Stand vom Server; der bisherige Stand des Geräts bleibt unter „Automatisch gesichert“.

## Öffentlich erreichbar über Nginx Proxy Manager (E100, E140)

Beispiel: `https://leo.kolacloud.de`. Browser verschlüsseln Daten (F2), gleichen ab (F4) und installieren die App nur über **HTTPS**.

**Was von außen erreichbar ist:** die App-Dateien (ohne Daten), der Abgleich-Dienst (nur mit Gerätetoken, Inhalte Ende-zu-Ende verschlüsselt), der Schülerbogen `/e/`, das Exit-Ticket `/x/` (nur Fragen ohne Namen, Antworten als Geheimtext), Mitmachen `/m/` (Fragen und Kurznamen der Liste, Antworten als Geheimtext, nur im Arbeitsspeicher), das Vertretungsblatt `/v/` (nur Geheimtext, Schlüssel im Link) und die festen Durchreicher zu WebUntis, IServ und den Ferien (gehen nur an diese eine Adresse, keine freie Weiterleitung). Ohne dein Passwort sieht niemand Noten oder Namen.

**Vorher wichtig:** Der Browser trennt Daten nach Adresse. Unter `https://leo.kolacloud.de` sieht er die Daten von `http://192.168.…:8128` **nicht**. Entweder zuerst unter der alten Adresse **Mehr › Sicherung herunterladen** und unter der neuen **Sicherung einspielen**, oder (wenn der Abgleich schon läuft) unter der neuen Adresse einfach mit Benutzername und Passwort anmelden. WebUntis-Schlüssel und IServ-Anmeldung neu eingeben.

### 1. DNS und Router

1. `leo.kolacloud.de` muss auf deine öffentliche IP zeigen (dein CNAME auf den DynDNS-Namen reicht). Prüfen: `nslookup leo.kolacloud.de` zeigt deine aktuelle IP.
2. Router: **80 und 443** an den Nginx Proxy Manager weiterleiten (bei NPM auf Unraid meist die Unraid-IP mit den NPM-Ports, z. B. 1880/18443 → 80/443, je nach Template).
3. **Port 8128 nicht weiterleiten.** L.E.O. ist von außen nur über NPM erreichbar.

### 2. Compose-Stack anpassen

```yaml
services:
  leo:
    image: ghcr.io/cup1dstunt/leo-prototyp:latest
    pull_policy: always
    container_name: leo-prototyp
    ports:
      - "8128:80"
    environment:
      - LEO_EINLADUNG=langer-zufaelliger-code   # z. B. 24 Zeichen aus einem Passwortmanager
    volumes:
      - /mnt/user/appdata/leo/daten:/daten
    restart: unless-stopped
```

Optional (seit E193): `LEO_PROXY=<IP des NPM>` übernimmt die echte Absender-IP nur noch von dieser Adresse (sonst aus allen privaten Netzen, z. B. 192.168.x.x). Gemeint ist die Adresse, von der NPM bei L.E.O. ankommt: läuft NPM mit eigener IP (br0), dessen IP; läuft NPM im selben Docker-Netz, dessen Container-IP oder das ganze Netz, z. B. `172.18.0.0/16`. Bei falscher Angabe zählt die Anmeldebremse alle Anfragen als eine Adresse, die App selbst läuft weiter. `ABGLEICH_GERAET_TAGE=180` (Standard) meldet Geräte ab, die so lange nicht abgeglichen haben, `0` schaltet das ab.

**Compose Up.** Sobald dein Konto angelegt ist (Mehr › Abgleich), `LEO_EINLADUNG=` leer setzen und nochmal **Compose Up**. Dann kann niemand mehr ein Konto auf deinem Server anlegen. Für weitere Kolleginnen und Kollegen vorübergehend wieder einen Code setzen.

### 3. Proxy Host in NPM

NPM › **Hosts › Proxy Hosts › Add Proxy Host**

- Reiter **Details:** Domain Names `leo.kolacloud.de` · Scheme `http` · Forward Hostname/IP = Unraid-IP (z. B. `192.168.178.10`) · Forward Port `8128` · **Block Common Exploits** an · Websockets Support egal (L.E.O. braucht keine) · Access List „Publicly Accessible“.
- Reiter **SSL:** „Request a new SSL Certificate“ · **Force SSL** an · **HTTP/2** an · **HSTS** an · HSTS Subdomains **aus** (sonst gilt HTTPS-Zwang auch für andere kolacloud-Adressen) · E-Mail und Zustimmung · Save.
- Reiter **Advanced** (Zahnrad), Feld „Custom Nginx Configuration“:

```nginx
# Keine Zugriffsprotokolle: Der IServ-Feed-Link enthält einen geheimen Schlüssel im Pfad,
# und L.E.O. selbst protokolliert ebenfalls nichts (Datensparsamkeit).
access_log off;
```

Danach `https://leo.kolacloud.de` öffnen. Das Schloss im Browser muss geschlossen sein.

### 4. Prüfen (2 Minuten)

- `http://leo.kolacloud.de` leitet auf `https://` um.
- In einem privaten Fenster: L.E.O. zeigt nur die Anmeldung, keine Daten.
- `https://leo.kolacloud.de/abgleich/aenderungen` zeigt `{"fehler":"Nicht angemeldet"}`.
- Optional: `https://securityheaders.com` mit der Adresse. Erwartet sind HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy.

### Adresse später wechseln (z. B. von noten. auf leo.)

1. Neuen CNAME anlegen. Im NPM-Proxy-Host den Domainnamen ändern und im Reiter SSL ein **neues Zertifikat** anfordern, denn das alte gilt nur für den alten Namen.
2. Die alte Adresse entweder löschen oder als **Redirection Host** (301) auf die neue Adresse umleiten. Den alten CNAME danach entfernen.
3. Für den Browser ist die neue Adresse ein neuer Ort. Deshalb auf jedem Gerät unter der neuen Adresse einmal **mit Benutzername und Passwort über den Abgleich anmelden**. Der Einladungscode ist dafür nicht nötig, das Konto liegt ja schon auf dem Server.
4. Die installierte App (PWA) vom Home-Bildschirm löschen und unter der neuen Adresse neu installieren.
5. Neu eingeben, weil diese Angaben nur im Gerät liegen und nicht abgeglichen werden: WebUntis-Schlüssel, IServ-Anmeldung bzw. Feed-Link und, falls genutzt, die Adresse für Schülerlinks (Mündlich › Selbsteinschätzung). Bereits verschickte Schülerlinks mit der alten Adresse funktionieren danach nicht mehr.

### Was L.E.O. selbst absichert (E140)

- Anmeldung am Abgleich: je Benutzername nach mehreren Fehlversuchen gesperrt, zusätzlich je Absender-IP höchstens 10 Versuche pro Minute (die echte IP kommt über `X-Forwarded-For` von NPM, geglaubt nur aus privaten Netzen).
- Sicherheitsköpfe auf allen Antworten, Seiten nicht in Suchmaschinen (`noindex`), keine Einbettung in fremde Seiten, keine Server-Version.
- Keine Cookies für die App. Der Abgleich nutzt ein Gerätetoken im Kopf `Authorization`, deshalb braucht es keine Cookie-Einstellungen am Proxy.

### Bewusst nicht empfohlen

- **Basic Auth / Access List mit Passwort in NPM:** bricht den Abgleich (er nutzt denselben Kopf `Authorization`), den IServ-Kalender und den Schülerbogen, und die installierte App auf dem iPad fragt ständig nach.
- **Access List nur mit IP-Freigabe** (Heimnetz + Schule): geht, wenn du L.E.O. nie unterwegs am Handy nutzt. Dann funktionieren aber auch die Schülerlinks nicht.
- **Ohne offenen Port** ginge es nur mit Tailscale (`tailscale serve`), dann allerdings ohne Schülerlinks.

### Sicherung

- Unraid: den Ordner `/mnt/user/appdata/leo/daten` in die Appdata-Sicherung aufnehmen (Plugin „Appdata Backup“). Er enthält nur verschlüsselte Datensätze und Dateien.
- Zusätzlich ab und zu **Mehr › Sicherung herunterladen** und die Datei außerhalb des Servers ablegen. Ohne dein L.E.O.-Passwort ist keine der beiden Sicherungen lesbar, auch nicht für dich. Passwort also im Passwortmanager.

### Datenschutz (keine Rechtsberatung, bitte mit der Schule klären)

- Noten, Fehlzeiten und Namen sind personenbezogene Daten von Schülerinnen und Schülern. Verantwortlich ist rechtlich die Schule. Für dienstliche Daten auf einem privat betriebenen Server braucht es nach meinem Kenntnisstand in Berlin eine **Genehmigung der Schulleitung** und die Einbindung der/des **schulischen Datenschutzbeauftragten**.
- Was hilft: Der Server sieht nur verschlüsselte Inhalte, keine Namen und Noten (Ende-zu-Ende, Schlüssel nur auf deinen Geräten). Was der Server trotzdem sieht: Benutzername, Zeitpunkte, Anzahl und Größe der Datensätze und Dateien, IP-Adressen (in L.E.O. nicht protokolliert, in NPM nur, wenn `access_log off` fehlt).
- Bis zur Klärung: nur mit erfundenen Klassen testen oder nur eigene Daten nutzen, keine Kolleginnen und Kollegen einladen. Für den Schulbetrieb mit ~100 Lehrkräften gehört der Dienst auf einen Server der Schule oder des Trägers.

Ungetestet: Ich habe keinen Zugriff auf dein Unraid und konnte das Image hier nicht starten. Wenn ein Schritt anders aussieht, schick mir einen Screenshot.

## Vertretungsblatt per Link (P13, E158)

Die Vertretung öffnet `https://<deine-adresse>/v/#<id>.<schlüssel>` ohne Anmeldung. Es gilt dieselbe Adresse wie für die Schülerlinks (Mündlich › Selbsteinschätzung › Adresse, sonst die Adresse der App). Nötig: Gerät mit dem Abgleich verbunden, Image neu gebaut (neue Seite `/v/` und neue Wege `/abgleich/vertretung/…`). Der Server legt nur Geheimtext unter `daten/vertretung/` ab und räumt ihn nach dem Tag weg. Ungetestet auf dem Unraid.

## Exit-Ticket per QR (P15, E167)

Die Klasse scannt `https://<deine-adresse>/x/#<id>.<token>` von der Tafel, ohne Anmeldung. Gleiche Adresse wie für die Schülerlinks. Nötig: Gerät mit dem Abgleich verbunden, Image neu gebaut (neue Seite `/x/`, neue Wege `/abgleich/exit/…`). Der Server legt je Ticket eine Datei unter `daten/exit/` ab (Fragen ohne Namen, Hash des Links, verschlüsselte Antworten, höchstens 60), „Beenden“ löscht sie, sonst räumt er 7 Tage nach Ablauf auf. Die Schüler-Handys brauchen Internet und müssen die Adresse erreichen (also die öffentliche Adresse, nicht die IP im Heimnetz). Ungetestet auf dem Unraid.

## Mitmachen an der Tafel (P15, E174)

Die Klasse scannt `https://<deine-adresse>/m/#<raum>` von der Tafel oder tippt den 6-stelligen Code unter `https://<deine-adresse>/m` ein. Nötig: Gerät mit dem Abgleich verbunden, Image neu gebaut (neue Seite `/m/`, neue Wege `/abgleich/mit/…`). Im Nginx Proxy Manager ist nichts extra einzustellen: die Handys fragen alle 2 Sekunden nach, es gibt keine stehende Verbindung. Der Server hält die Räume nur im Arbeitsspeicher (Neustart des Containers beendet laufende Runden, die schon geholten Antworten bleiben auf dem Gerät der Lehrkraft). Er sieht Titel, Fragen und die Kurznamen der Liste, Antworten nur verschlüsselt. Nach 30 falschen Codes in 10 Minuten sperrt er eine Adresse kurz. Ungetestet auf dem Unraid und mit echten Handys.

## Quiz-Wettkampf mit Leveln (E219)

Läuft über dieselben Wege wie Mitmachen, nur das Image muss neu gebaut sein (Server kennt die Einsatz-Phase und erlaubt bis 5000 Antworten je Runde). Bedienung: [QUIZ_WETTKAMPF.md](QUIZ_WETTKAMPF.md). **Etappensieger (E243, 0.25):** Der Abgleich-Dienst erlaubt das neue Feld `etappe` an der Frage (Level, Etappenplatz, Gesamtplatz je Teilnehmer-Nummer, ohne Namen), das Image muss dafür neu gebaut sein. `npm run quizspiel` spielt alle fünf Etappen mit zwei Handys und prüft Sieger, Platz und Pokal je Handy, `npm run quiztafel` Tafel und Karte. Getestet mit zwei simulierten Handys in Chromium (`npm run quizspiel`), ungetestet auf dem Unraid, mit echten Handys und mit einer ganzen Klasse.

## Selbsteinschätzung der Schüler per Link (FB7b, E116)

Schüler öffnen den Bogen unter `https://<deine-adresse>/e/#<token>`. Dafür muss L.E.O. aus dem Internet über HTTPS erreichbar sein, und das Gerät der Lehrkraft muss mit dem Abgleich verbunden sein. Der Server sieht keine Namen und kann die Antworten nicht lesen.

Empfohlen: eine **eigene Domain nur für Schüler** (z. B. `bogen.deine-domain.de`), die nur den Bogen freigibt, nicht die ganze App. Im Nginx Proxy Manager einen zweiten Proxy-Host anlegen (gleiches Ziel wie L.E.O., Port 8128, SSL wie gehabt) und unter „Advanced“ eintragen:

```
location = / { return 404; }
location ~ ^/(?!e/|abgleich/selbst/(bogen|abgeben)$) { return 404; }
```

In L.E.O. dann unter Mündlich › Selbsteinschätzung › Mailtext und Adresse die Adresse `https://bogen.deine-domain.de` eintragen. Ungetestet auf dem Unraid.

## Bekannte Grenzen (ehrlich)

- **OSZ-Rechnung vereinfacht:** Die UPZ rechnet in der Berufsschule mit Prozenten aus Rohpunkten. Weil wir ganze Noten eintragen (E65), rechnet der Prototyp mit dem Notenschnitt. Die FOS-Rechnung stimmt mit allen 14 UPZ-Referenzschülern überein (`npm test` in `app/`).
- **Monatsnote FOS:** Umrechnung Smiley-Note in Notenpunkte (1 = 14, 2 = 11, 3 = 8, 4 = 5, 5 = 2) ist mein Vorschlag, noch nicht abgestimmt.
- **Halbjahr und Ferien** in der Planung sind Beispielwerte (Berlin 2026/27 bitte prüfen), Feiertage fehlen.
- Ältere Daten aus 0.4 werden beim ersten Start übernommen; dabei werden Klausuren:AT auf 50:50 gesetzt und alte E/UE in der Live-Stunde zu „fehlt“.
- Getestet in Chromium (PC und iPhone-Größe). **Safari, Firefox, echtes iPad und Apple Pencil sind nicht getestet.**

## Entwickeln

```sh
cd app
npm install
npm run dev      # http://localhost:5173
npm test         # alle Tests (Rechenkern, Abgleich-Dienst, Module)
npm run check    # Typprüfung (svelte-check); läuft mit npm test bei jedem Pull Request (.github/workflows/pruefen.yml)
npm run build    # statische Dateien in app/build
```
