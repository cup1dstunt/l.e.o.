# Kurztest im Schulnetz (höchstens 5 Minuten)

Prüft nur, was sich nicht simulieren lässt: Verbindung im Schulnetz, Zertifikat, QR-Code, Beitreten. Voraussetzung: Briefkasten läuft ([Einrichtung](BRIEFKASTEN_SCHULE.md)). Gebraucht werden der Lehr-PC und ein Handy, ein zweites ist freiwillig.

| # | Tun | Gut, wenn |
|---|---|---|
| 1 | Handy ins Schüler-WLAN, `https://leolivehandshake.osz-lus.de/abgleich/status` öffnen | Text mit `"briefkasten":true` und `"schulcode":true`, **keine** Zertifikatswarnung |
| 2 | Lehr-PC: Mehr › Daten und Geräte › Schul-Briefkasten, Schulcode eintragen (nur beim ersten Mal) | „Verbunden“ |
| 3 | Schnellstart: zwei erfundene Namen, „Umfrage“, eine Frage, „Starten und an die Tafel“ | QR-Code und sechsstelliger Code stehen an der Tafel |
| 4 | Handy: QR-Code von der Tafel scannen, Namen antippen, antworten, „Abschicken“ | Antwort erscheint in wenigen Sekunden beim Lehr-PC |
| 5 | Freiwillig, zweites Handy mit mobilen Daten: `https://leolivehandshake.osz-lus.de/m/`, sechsstelligen Code eingeben | Beitreten klappt. Wenn nicht, ist die Adresse nur im Schulnetz erreichbar, das kann gewollt sein |
| 6 | „Beenden“ | Handy zeigt, dass die Runde beendet ist |

Wenn etwas nicht geht, reicht die Nummer der Zeile und ein Foto vom Handybildschirm.

## Viele Handys: läuft ohne Menschen

`app/tests/briefkasten-handys.test.ts` spielt Runden mit simulierten Handys durch (Teil von `npm test`: 10 Klassen mit je 30 Handys gegen einen lokalen Briefkasten). Gegen den Schulserver, eine Klasse mit 30 Handys:

```sh
cd app
LEO_BK_URL=https://leolivehandshake.osz-lus.de LEO_SCHULCODE=… node --experimental-strip-types tests/briefkasten-handys.test.ts
```

Das prüft Server und Proxy unter Last, **nicht** das Schul-WLAN und keine echten Handy-Browser.
