# Leo Live

Windows-Verteilung über IServ auf Schul- und Lehrerrechnern geplant. [Varianten und Pilot](ROADMAP_UNTERRICHT.md#iserv) sind offen (V22).

Leo Live ist die Ausgabe von L.E.O. nur für interaktiven Unterricht (E263): Jetzt starten, Sammlung, Methoden,
Zufall und Gruppen, Tafel,
Entscheidungsgeschichte (E282) und Schreibtrainer (E283). Kein Notenbuch, keine Klassen, keine Live-Stunde, kein WebUntis oder IServ.

## Bauen und starten

Nach dem Merge baut GitHub das Image `ghcr.io/cup1dstunt/leo-live:latest` (Workflow `image.yml`).
Selbst bauen, im Repo-Wurzelverzeichnis:

```sh
docker build -f app/Dockerfile --build-arg LEO_EDITION=live -t leo-live .
```

Lokal ohne Docker: `cd app && LEO_EDITION=live npm run build`.

Beispiel für Compose (hinter einem Reverse-Proxy mit https):

```yaml
services:
  leo-live:
    image: ghcr.io/cup1dstunt/leo-live:latest
    restart: unless-stopped
    ports:
      - "127.0.0.1:8131:80"
    volumes:
      - ./daten:/daten
```

Hat der Briefkasten Klassenlisten, wählt man beim Start eine Klasse, statt Namen einzufügen.

Damit Handys mitmachen können, braucht es den [Schul-Briefkasten](BRIEFKASTEN_SCHULE.md). Die Adresse von
Leo Live muss dort in `LEO_ERLAUBT` stehen (mehrere mit Komma). In Leo Live: Mehr › Schul-Briefkasten.

## Was gespeichert wird

Vorbereitete Runden und Methoden liegen verschlüsselt im Gerät. Eingefügte Namen werden nicht gespeichert.
Das PDF der Ergebnisse enthält Namen nur, wenn „mit Namen“ angehakt ist.

## Prüfen

`cd app && npm run leolive` baut die Ausgabe und spielt eine Runde mit einem simulierten Handy durch.

Noch nicht getestet: Docker-Image, Schulserver, echte Handys, echte Tafel.
