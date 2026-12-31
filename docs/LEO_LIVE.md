# Leo Live

Windows-Verteilung über IServ auf Schul- und Lehrerrechnern geplant. [Varianten und Pilot](ROADMAP_UNTERRICHT.md#iserv) sind offen (V22).

Leo Live ist die Ausgabe von L.E.O. nur für interaktiven Unterricht (E263): Jetzt starten, Sammlung, Methoden,
Zufall und Gruppen, Tafel,
Entscheidungsgeschichte (E282) und Schreibtrainer (E283). Kein Notenbuch, keine Klassen, keine Live-Stunde, kein WebUntis oder IServ.

Ab 0.78 wählt der Build die [Live-Routen](../app/src/routes-live) aus (E320). Bei neuen Seiten das Verzeichnis und `LIVE_PFADE` in [edition.ts](../app/src/lib/edition.ts) gemeinsam pflegen. Die [Architekturplanung](konzept/architektur/README.md) trennt den Lieferumfang von den noch offenen Fragen zur Datenhaltung.

## Eine Stunde mitnehmen (E323)

1. In L.E.O. unter **Planung** eine Unterrichtsstunde öffnen. Thema, Ziel, Tafelauftrag und Ablauf ausfüllen, nach Bedarf Aktivitäten anhängen und einer Phase zuweisen.
2. **Für Leo Live** wählen. Die Datei enthält auch die angehängten Fragen, Bilder und Lösungen. Die Vorschau zeigt eine Übersicht. Die vollständigen Inhalte vorab im Stundenblatt und in den Aktivitäten auf personenbezogene Angaben prüfen. **Datei speichern** erzeugt eine unverschlüsselte Datei. Auf dem persönlichen IServ-Laufwerk ablegen und beim Umbenennen die Endung `.leo-stunde` behalten.
3. Am Schulrechner in Leo Live **Stunde öffnen** wählen oder im [Windows-Pilot](../windows/README.md) die Datei doppelt anklicken. Nach dem Entsperren die Vorschau bestätigen. Die Stunde ist nur im aktuellen Fenster geöffnet. Zum Start einer Aktivität auf ihren Titel klicken und im Schnellstart bestätigen. Handyteilnahme braucht den Schulbriefkasten.
4. **Stunde schließen** entfernt den Plan. Eine bereits gestartete Runde läuft weiter und folgt den normalen Speicherregeln des Schnellstarts. Vor dem Verlassen des Rechners **Unterricht beenden** wählen. Bei Bedarf vorher die Ergebnisse sichern. Sperren oder Neuladen entfernt ebenfalls den geöffneten Plan. Die ursprüngliche Datei bleibt auf dem Laufwerk.

Die [Formatbeschreibung und Prüfliste](konzept/stundentransfer/README.md) nennen Grenzen und ausgeschlossene Inhalte. Für die dauerhafte Übernahme einzelner Aktivitäten in die Sammlung weiter den [Aktivitätenaustausch](TEILEN.md) verwenden.

## Freiwillige Begleitung (E324)

Du kannst direkt mit einer Umfrage, einem Quiz oder einem Werkzeug beginnen. Dafür brauchst du keine Stundendatei. Auch eine geöffnete Stunde lässt sich ohne Timer und Häkchen verwenden.

- **Auftrag an die Tafel** zeigt nur den Tafelauftrag und die verfügbaren Aktionen. Mit **Zur Stunde** oder Escape kommst du zurück. Über eine Aktivität gelangst du zuerst zum Schnellstart.
- **Ablauf begleiten** blendet bei vorhandenen Phasen die Häkchen und Timer ein. Wähle **Timer starten** an der gewünschten Phase. Ein neuer Timer ersetzt den alten. Pause, Fortsetzen und **+2 min** funktionieren in der Übersicht und auf der Tafel. Bei null bleibt die Uhr stehen. Du entscheidest, welche Phasen erledigt sind.
- **Begleitung aus** stoppt die Uhr. Deine Häkchen bleiben an diese geöffnete Stunde gebunden. Beim Schließen, Sperren, Neuladen und Unterrichtsende gehen sie verloren.
- **Rückmeldung speichern** vor dem Schließen erstellt nach Vorschau eine unverschlüsselte `.leo-rueckmeldung` mit Thema, Phasentiteln, geplanten Minuten und Häkchen. Keine Antworten oder tatsächlichen Bearbeitungszeiten. Prüfe die Texte auf persönliche Angaben.
- In L.E.O. das passende Stundenblatt öffnen und unten **Live-Rückmeldung** wählen. Thema und Ablauf müssen übereinstimmen. Bei parallelen Kursen mit demselben Plan die Klasse und den Termin selbst prüfen. **Stand ergänzen** fügt eine Zeile zu den bisherigen Notizen hinzu. Die nächste Stunde bleibt unverändert. Eine unveränderte Rückmeldung wird kein zweites Mal eingetragen.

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

## Unterricht beenden

Auf dem Start, getrennt von „Sperren“ (E318). Wer eine Runde oder Ergebnisse hat, bekommt vorher „Ergebnisse als PDF“ angeboten.

| | Eigenes Gerät | „Fremder Rechner“ (Mehr › Erweitert) |
|---|---|---|
| Runde, Ergebnisse, eingefügte Namen, Gruppen | entfernt | entfernt |
| Sammlung, Schulcode, Einstellungen, geplante Methoden | bleiben | vom Gerät gelöscht, abgemeldet |

Der Schalter „Fremder Rechner“ gilt nur bis zum nächsten Abmelden und muss danach neu gesetzt werden ([B-02, B-11](qa/live-iserv/BEFUNDE.md)).

Nicht erfasst sind gespeicherte PDFs und andere Downloads, Notizen im PDF und der Text der Tafelaufgabe auf dem eigenen Gerät und ältere Tagesstände:
Lief eine Runde über Nacht weiter, kann der verschlüsselte Stand des nächsten Tages sie noch enthalten.

## Prüfen

`cd app && npm run leolive` baut die Ausgabe und spielt eine Runde mit einem simulierten Handy durch.

Noch nicht getestet: Docker-Image, Schulserver, echte Handys, echte Tafel.
