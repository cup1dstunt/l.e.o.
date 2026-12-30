# Leo Live · Datentrennung (E322)

Konstantin hat am 30.12.2026 alle drei Entwürfe vor der Umsetzung freigegeben (E317). Rechts steht der lokale Build mit Testdaten.

| Bisher | Freigegeben | Umgesetzt |
|---|---|---|
| ![Start](start-vorher.png) | ![Entwurf](start-entwurf.png) | ![Start im Build](start-produkt.png) |
| ![Daten](daten-vorher.png) | ![Entwurf](daten-entwurf.png) | ![Daten im Build](daten-produkt.png) |
| ![Hilfe](hilfe-vorher.png) | ![Entwurf](hilfe-entwurf.png) | ![Hilfe im Build](hilfe-produkt.png) |

## Vor dem Wechsel

1. Benötigte Aktivitäten aus der bisherigen Sammlung als JSON teilen. Den persönlichen L.E.O.-Bestand in der Hauptanwendung sichern. Alte Live-Versionen können einen vollständigen Bestand enthalten. Deshalb übernimmt oder löscht die neue Ausgabe die alte Datenbank `leo` nicht. Alte Profile und verbundene Geräte einzeln prüfen. Eine alte Installation erst nach gesicherter Zuordnung bereinigen.
2. Getrennte HTTPS-Herkünfte für L.E.O. und Live bereitstellen. Die Speicherkennungen verhindern versehentliche Überschneidungen. Nur getrennte Herkünfte isolieren Skripte und Service Worker. Dem Live-Container kein persönliches Datenvolume zuweisen. Sein Dienst läuft mit `LEO_EDITION=live` im Briefkastenmodus. Bei eigener Bereitstellung den Dienst ebenso konfigurieren.
3. Im persönlichen Windows-Profil eine neue lokale Live-Sammlung einrichten, Aktivitäten importieren und den Schulbriefkasten verbinden. Die normale Unterrichtsbeendigung erhält Sammlung und Schulcode. „Fremder Rechner“ löscht beides bei der Abmeldung für diese Herkunft in diesem Browserprofil. Downloads außerhalb des Browsers bleiben bestehen.

## Prüfung vor der Verteilung

`npm run leolive` prüft in Chromium unter anderem die Konto-Sperre, Schulcode und Klassenwahl, ein zweites Fenster mit Testnamen, Rücknavigation und die Trennung von privaten Speicherwerten. Live verwendet IndexedDB `leo-live`, Schlüssel mit `live:` und Caches mit `live-leo-`. Die zufällige Kennung `live-sitzung` enthält keine Personendaten. Bei unterbrochener Löschung wartet die nächste Einrichtung auf deren Abschluss.

Ausstehend bleibt der [IServ-Pilot](../../ROADMAP_UNTERRICHT.md#iserv) mit persönlichen Windows-Profilen, Profilwechsel, möglicher Profilmitnahme und Vergleich von Edge-PWA und Windows-Paket.
