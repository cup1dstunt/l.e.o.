# Schul-Briefkasten ohne Konto (B2, E253)

Der Abgleich-Dienst (`app/abgleich/server.mjs`) kann allein als **Briefkasten für „Mitmachen“** laufen: ein Node-Prozess im Schulnetz, ohne nginx, ohne Konten, ohne Datenspeicherung. Runden, Fragen und Antworten liegen nur im Arbeitsspeicher. Antworten sind vom Handy für die Lehrkraft verschlüsselt, der Briefkasten kann sie nicht lesen (siehe [Konzept](konzept/windows-interaktiv/KONZEPT.md), Abschnitt 2 und 4, Variante 1).

**Stand:** Der Dienst ist gebaut und getestet (`app/tests/briefkasten.test.ts`). Die App kann noch keine Briefkasten-Adresse und keinen Schulcode eintragen (B1) und hat noch keinen Schnellstart ohne Klasse (B3). Bis dahin lässt sich der Dienst nur mit eigenen Aufrufen ausprobieren. Im Schulnetz ist nichts getestet.

## Starten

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
| `LEO_ERLAUBT` | Herkünfte der App, die den Briefkasten aufrufen dürfen (CORS, nur unter `/abgleich/mit/`), kommagetrennt | leer |
| `LEO_MAX_RAEUME` | Offene Runden in der ganzen Schule gleichzeitig | 60 |
| `LEO_PROXY` | Nur wenn doch ein Proxy davorsteht: dann gilt `X-Real-IP` für die Sperre bei falschen Codes | leer |

Schulcode oder Zertifikat dürfen nicht ins Repository. Das Zertifikat ist die Aufgabe von Variante 1 (Let’s Encrypt per DNS-01, Konzept Abschnitt 4); erneuern geht alle 60 bis 90 Tage und braucht einen Neustart des Dienstes.

## Was der Dienst im Modus „nur Briefkasten“ beantwortet

- `GET /m/`, `/e/krypto.js`, `/e/dateipruefung.js`, `/avatare/NN.svg`: die Schülerseite. Nur diese feste Liste, nichts anderes aus dem Ordner.
- `GET /abgleich/status` (für Gesundheitsprüfung und die App): `{ ok, briefkasten: true, schulcode: true|false }`.
- `POST /abgleich/mit/…`: Schüler-Wege (`oeffnen`, `platz`, `lage`, `antwort`, `galerie`) ohne Anmeldung wie bisher, Lehrkraft-Wege (`start`, `frage`, `stand`, `freigeben`, `beenden`, `galerie-holen`) mit `Authorization: Schule <Schulcode>`. `mit/pruefen` prüft den Schulcode beim Eintragen.
- Alles andere: 404.

Gruppenlinks (`mit/board-start`) und Wahl brauchen weiterhin ein Konto und gehen im Briefkasten nicht.

## Sicherheit

- Der Schulcode wird zeitkonstant verglichen; 10 falsche Versuche je Absender sperren 10 Minuten (auch den richtigen Code). Ohne `LEO_PROXY` zählt nur die Socket-Adresse, ein gesetztes `X-Real-IP` hilft nicht.
- Wer den Schulcode kennt, kann Runden öffnen, aber keine Antworten lesen (die sind für den Schlüssel der jeweiligen Lehrkraft verschlüsselt) und fremde Runden nur mit deren 16-stelliger Raumkennung ansprechen. Der Schulcode gehört trotzdem nur an die Kolleginnen und Kollegen; bei Verdacht neu setzen und Dienst neu starten.
- Namenslisten liegen, wenn eine Runde mit Namen startet, unverschlüsselt im Arbeitsspeicher des Dienstes (der Name muss am Handy zur Auswahl stehen). Mit Klassenlisten aus dem LUSD-Export ist das eine Entscheidung für Konstantin und die Schule, nicht für diesen Dienst; Konstantin hat die zentrale Liste (nur Vor- und Nachname) freigegeben. Die Anbindung der Listen ist ein späterer Baustein.

## Noch offen

B1 Adresse und Schulcode in der App, B3 Schnellstart ohne Klasse, B6 Rückfall auf die Cloud-Adresse, CSP der App (`connect-src`) für die Briefkasten-Adresse, Docker-Image/Compose-Beispiel für den Schulserver, Prüfliste Schulnetz (Konzept Abschnitt 6).
