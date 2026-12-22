# Schul-Briefkasten ohne Konto (B2, E253)

Der Abgleich-Dienst (`app/abgleich/server.mjs`) kann allein als **Briefkasten für „Mitmachen“** laufen: ein Node-Prozess im Schulnetz, ohne nginx, ohne Konten, ohne Datenspeicherung. Runden, Fragen und Antworten liegen nur im Arbeitsspeicher. Antworten sind vom Handy für die Lehrkraft verschlüsselt, der Briefkasten kann sie nicht lesen (siehe [Konzept](konzept/windows-interaktiv/KONZEPT.md), Abschnitt 2 und 4, Variante 1).

**Stand:** Dienst, Feld in der App (Mehr › Daten und Geräte › Schul-Briefkasten) und Docker-Paket (`briefkasten/`) sind gebaut und mit Tests auf einem Rechner geprüft. Auf dem Schulserver, mit dem echten Zertifikat und mit Handys im Schulnetz ist **nichts** getestet.

## Einrichten auf dem Schulserver (Linux mit Docker)

Adresse: `leolivehandshake.osz-lus.de`. Der Briefkasten belegt **nicht** Port 443, sondern läuft hinter dem Reverse-Proxy, der dort schon für die Terminverwaltung das Zertifikat verwaltet.

1. **DNS:** `leolivehandshake.osz-lus.de` auf den Schulserver zeigen lassen.
2. **Dateien holen:** Repo klonen oder nur den Ordner `briefkasten/` kopieren. Darin `env.beispiel` nach `.env` kopieren und ausfüllen:
   - `LEO_SCHULCODE`: `openssl rand -base64 32`. Diesen Wert bekommen nur die Lehrkräfte.
   - `LEO_ERLAUBT`: die Adresse der App, zum Beispiel `https://leo.kolacloud.de` (mehrere mit Komma, genau wie im Browser, ohne Pfad).
3. **Starten:** `docker compose up -d` (holt `ghcr.io/cup1dstunt/leo-briefkasten`; das Image entsteht beim Merge auf `main`. Ist das Paket auf GitHub privat, erst `docker login ghcr.io`, oder im geklonten Repo `docker compose up -d --build`). Prüfen: `curl http://127.0.0.1:8130/abgleich/status` zeigt `"briefkasten":true,"schulcode":true`.
4. **Proxy:** Im vorhandenen Proxy einen Eintrag für die Adresse anlegen, mit Zertifikat (siehe unten „Eintrag im Proxy“).
5. **App:** Mehr › Daten und Geräte › Schul-Briefkasten: Adresse ist vorausgefüllt, Schulcode eintragen, „Prüfen und speichern“. Danach laufen neue Mitmach-Runden über den Briefkasten, die QR-Codes zeigen auf ihn.

Aktualisieren: `docker compose pull && docker compose up -d`. Laufende Runden gehen dabei verloren (nur Arbeitsspeicher).

## Klassenlisten hinterlegen (freiwillig)

Damit Lehrkräfte beim Start eine Klasse wählen, statt Namen einzufügen:

1. In der App: Mehr › (Daten und Geräte ›) Schul-Briefkasten › „Klassenlisten für den Briefkasten vorbereiten“. LUSD-Export wählen (Spalten für Klasse, Vorname, Nachname), `klassen.json` herunterladen. Der Export wird nur im Browser gelesen; in der Datei stehen nur Klasse, Vorname und Nachname. Wer ein erreichtes Abgangsdatum hat („Freigabe zum“), fehlt darin.
2. Die Datei auf dem Schulserver in den Ordner `klassen/` neben `docker-compose.yml` legen, lesbar für den Container (`chmod 755 klassen; chmod 644 klassen/klassen.json`). Danach die Datei vom eigenen Rechner löschen.
3. Fertig, ohne Neustart. Zum Aktualisieren die Datei ersetzen, zum Entfernen löschen.

Wer den Briefkasten schon laufen hat, braucht die neue `docker-compose.yml` (Zeile `volumes`) und `docker compose pull && docker compose up -d`.

**Wichtig:** Mit hinterlegten Listen öffnet der Schulcode nicht nur Runden, er zeigt auch die Namen aller Klassen. Die Datei liegt unverschlüsselt auf dem Server. Ist die Adresse aus dem Internet erreichbar, sollte sie auf das Schulnetz beschränkt werden, oder man nimmt in Kauf, dass ein weitergegebener Schulcode die Listen offenlegt. Bei Verdacht den Schulcode neu setzen.

## Eintrag im Proxy

Welcher läuft, zeigt auf dem Server:

```sh
sudo docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Ports}}'
sudo ss -tlnp | grep -E ':(80|443) '
```

Steht bei den Containern `nginx-proxy-manager`, `traefik` oder `caddy` mit Port 443, ist es der. Hält laut `ss` ein Programm `nginx` oder `caddy` den Port (nicht `docker-proxy`), läuft er direkt auf dem Server.

Für alle gilt: Ziel ist `http://127.0.0.1:8130` (Proxy direkt auf dem Server) oder `http://leo-briefkasten:8129` (Proxy als Container: gemeinsames Docker-Netz, siehe Kommentar in `docker-compose.yml`). Anfragen bis 16 MB durchlassen. `X-Real-IP` immer vom Proxy setzen, sonst kann ein Absender die Sperren mit einem selbst gesetzten Kopf umgehen. Die folgenden Einträge sind **nicht auf einem Server erprobt**.

**Nginx Proxy Manager** (Container): Hosts › Proxy Hosts › Add. Domain `leolivehandshake.osz-lus.de`, Scheme `http`, Forward Hostname `leo-briefkasten`, Port `8129`. Reiter SSL: Zertifikat anfordern, „Force SSL“. Reiter Advanced: `client_max_body_size 16m;`. `X-Real-IP` setzt er selbst.

**nginx** (direkt auf dem Server), Zertifikatspfade an die vorhandenen anpassen:

```nginx
server {
  listen 443 ssl;
  server_name leolivehandshake.osz-lus.de;
  ssl_certificate     /etc/letsencrypt/live/leolivehandshake.osz-lus.de/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/leolivehandshake.osz-lus.de/privkey.pem;
  client_max_body_size 16m;
  location / {
    proxy_pass http://127.0.0.1:8130;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
}
```

**Traefik** (Container): in `docker-compose.yml` beim Dienst `briefkasten` die Zeilen `ports` durch das gemeinsame Netz ersetzen und ergänzen. `proxy`, `websecure` und `letsencrypt` heißen so, wie bei der Terminverwaltung eingetragen:

```yaml
    networks: [proxy]
    labels:
      - traefik.enable=true
      - traefik.http.routers.leobk.rule=Host(`leolivehandshake.osz-lus.de`)
      - traefik.http.routers.leobk.entrypoints=websecure
      - traefik.http.routers.leobk.tls.certresolver=letsencrypt
      - traefik.http.services.leobk.loadbalancer.server.port=8129
```

`forwardedHeaders.insecure` darf am Eingang nicht gesetzt sein, dann setzt Traefik `X-Real-Ip` selbst.

**Caddy** (Ziel je nach Aufbau, siehe oben):

```caddy
leolivehandshake.osz-lus.de {
  reverse_proxy 127.0.0.1:8130 {
    header_up X-Real-IP {remote_host}
  }
}
```

## Wenn die Adresse aus dem Internet erreichbar ist

Dann können Handys auch über mobile Daten mitmachen, aber jeder kann den Dienst ansprechen:

- Ohne Schulcode (24 Zeichen oder mehr, zufällig) lässt sich keine Runde öffnen. 10 falsche Versuche je Absender sperren 10 Minuten.
- Mitmachen geht nur mit QR-Code oder sechsstelligem Code; nach 30 falschen Codes je Absender ist 10 Minuten Pause. Raten ist möglich, aber mühsam. Bei Runden **mit Namen** sieht, wer den Code errät, die Kurznamen („Anna M.“) und könnte einen Platz belegen. Wer das ausschließen will, lässt die Adresse nur im Schulnetz zu (Firewall oder Proxy-Regel).
- Der Proxy sollte Anfragen je Absender begrenzen, aber großzügig: Im Schul-WLAN kommen alle Handys von derselben Adresse und fragen alle paar Sekunden nach.
- Der Container läuft ohne Schreibrechte und ohne Sonderrechte und speichert nichts.

## Ohne Docker oder mit eigenem https starten

```sh
LEO_NUR_BRIEFKASTEN=1 \
LEO_SCHULCODE="$(openssl rand -base64 32)" \
ABGLEICH_HOST=0.0.0.0 ABGLEICH_PORT=8443 \
LEO_TLS_KEY=/pfad/privkey.pem LEO_TLS_CERT=/pfad/fullchain.pem \
LEO_STATIC=/pfad/zu/app/static \
LEO_ERLAUBT=https://leo.kolacloud.de \
node app/abgleich/server.mjs
```

| Variable | Bedeutung | Standard |
|---|---|---|
| `LEO_NUR_BRIEFKASTEN` | `1`: nur Mitmachen, Schülerseite selbst ausliefern, keine Konten, Dateien, Noten | aus |
| `LEO_SCHULCODE` | Langer Zufallswert (mindestens 24 Zeichen), den Lehrkräfte einmal eintragen. Ohne ihn kann keine Lehrkraft eine Runde öffnen. Gilt auch im Normalbetrieb mit nginx. | nicht gesetzt |
| `ABGLEICH_HOST`, `ABGLEICH_PORT` | Adresse und Port, auf dem der Dienst lauscht | `127.0.0.1`, `8129` |
| `LEO_TLS_KEY`, `LEO_TLS_CERT` | PEM-Dateien für https. **Handys brauchen https**, sonst fehlt ihnen `crypto.subtle` (Konzept Abschnitt 2). | aus |
| `LEO_STATIC` | Ordner `static` der App (dort liegen `m/`, `e/`, `avatare/`) | `../static` neben `server.mjs` |
| `LEO_KLASSEN` | Pfad zu `klassen.json`; ohne Datei gibt es keine Klassenauswahl. Im Docker-Image `/klassen/klassen.json` | nicht gesetzt |
| `LEO_ERLAUBT` | Herkünfte der App, die den Briefkasten aufrufen dürfen (CORS, nur unter `/abgleich/mit/`), kommagetrennt | leer |
| `LEO_MAX_RAEUME` | Offene Runden in der ganzen Schule gleichzeitig | 60 |
| `LEO_PROXY` | Steht ein Proxy davor, auf `1`: dann gelten `X-Real-IP` oder der letzte Eintrag in `X-Forwarded-For` für die Sperren. Nur setzen, wenn der Dienst nicht direkt erreichbar ist. | leer |

Schulcode und Zertifikat dürfen nicht ins Repository. Hinter einem Proxy bleiben `LEO_TLS_KEY`/`LEO_TLS_CERT` leer. Ohne Proxy braucht der Dienst selbst ein Zertifikat (Erneuerung mit Neustart).

**Andere Adresse:** Die App darf aus Sicherheitsgründen (CSP) nur `https://leolivehandshake.osz-lus.de` ansprechen. Für eine andere Adresse muss das App-Image mit `LEO_BRIEFKASTEN_CSP=https://andere.adresse` gebaut werden.

## Was der Dienst im Modus „nur Briefkasten“ beantwortet

- `GET /m/`, `/e/krypto.js`, `/e/dateipruefung.js`, `/avatare/NN.svg`: die Schülerseite. Nur diese feste Liste, nichts anderes aus dem Ordner.
- `GET /abgleich/status` (für Gesundheitsprüfung und die App): `{ ok, briefkasten: true, schulcode: true|false }`.
- `POST /abgleich/mit/…`: Schüler-Wege (`oeffnen`, `platz`, `lage`, `antwort`, `galerie`) ohne Anmeldung wie bisher, Lehrkraft-Wege (`start`, `frage`, `stand`, `freigeben`, `beenden`, `galerie-holen`) mit `Authorization: Schule <Schulcode>`. `mit/pruefen` prüft den Schulcode beim Eintragen, `mit/klassen` liefert die hinterlegten Klassenlisten.
- Alles andere: 404.

Gruppenlinks (`mit/board-start`) und Wahl brauchen weiterhin ein Konto und gehen im Briefkasten nicht.

## Sicherheit

- Der Schulcode wird zeitkonstant verglichen; 10 falsche Versuche je Absender sperren 10 Minuten (auch den richtigen Code). Ohne `LEO_PROXY` zählt nur die Socket-Adresse, ein gesetztes `X-Real-IP` hilft nicht.
- Wer den Schulcode kennt, kann Runden öffnen und hinterlegte Klassenlisten abrufen, aber keine Antworten lesen (die sind für den Schlüssel der jeweiligen Lehrkraft verschlüsselt) und fremde Runden nur mit deren 16-stelliger Raumkennung ansprechen. Der Schulcode gehört trotzdem nur an die Kolleginnen und Kollegen; bei Verdacht neu setzen und Dienst neu starten.
- Namenslisten liegen, wenn eine Runde mit Namen startet, unverschlüsselt im Arbeitsspeicher des Dienstes (der Name muss am Handy zur Auswahl stehen). Mit Klassenlisten aus dem LUSD-Export ist das eine Entscheidung für Konstantin und die Schule, nicht für diesen Dienst; Konstantin hat die zentrale Liste (nur Vor- und Nachname) freigegeben (siehe „Klassenlisten hinterlegen“). Die Lehrkraft holt immer nur die Namen der gewählten Klasse; in die Runde und auf die Handys gelangen Kurznamen wie „Anna M.“.

## Viele Handys ohne Menschen prüfen

`app/tests/briefkasten-handys.test.ts` spielt Runden mit simulierten Handys durch (Teil von `npm test`: 10 Klassen mit je 30 Handys gegen einen lokalen Briefkasten). Gegen den Schulserver, eine Klasse mit 30 Handys:

```sh
cd app
LEO_BK_URL=https://leolivehandshake.osz-lus.de LEO_SCHULCODE=… node --experimental-strip-types tests/briefkasten-handys.test.ts
```

Das prüft Server und Proxy unter Last, **nicht** das Schul-WLAN und keine echten Handy-Browser.

## Noch offen

B6 Rückfall auf die Cloud-Adresse. Nach dem Einrichten die Handy-Punkte auf der Testseite der App (Mehr › Test) durchgehen. Gruppenlinks, Wahl, Selbsteinschätzung und Exit-Ticket laufen weiter nur über ein Konto.
