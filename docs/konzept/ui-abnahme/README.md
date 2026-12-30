# Unterricht · UI-Abnahme

30.12.2026 · E321 · [Verfahren nach E317](../../ROADMAP_UNTERRICHT.md#abnahme)

Konstantin hat die folgende Auswahl mit den besprochenen Korrekturen zur Entwicklung durch Codex freigegeben. Die Freigabe umfasst 2b, 3a, 3c und 3d aus #279 sowie 1a, 1b, 2a und 3b in Entwurf 2. Die Bilder zeigen Entwürfe. Abweichungen vor Übernahme wieder vorlegen.

## Unverändert aus PR #279

[Originale Bildpaare für Desktop und Tablet](https://github.com/cup1dstunt/l.e.o./blob/e6ca1820b398a254eacef010811182204efd5136/docs/konzept/leo-unterricht-entwuerfe/README.md) · Nur diese vier Varianten übernehmen. Die übrigen Nachher-Bilder aus #279 sind überholt.

| Ansicht | Entscheidung |
|---|---|
| 2b · Stunde beenden | Erste offene Phase wählen, vorgeschlagenen Stand ändern können, Übernahme ausdrücklich bestätigen. Namen ohne Bewertung bleiben eingeklappt. Rückgängig erhalten. |
| 3a · Methodensammlung | Nach Ziel, Zeit, Geräten und Sozialform filtern. Das Verhalten zeigt 3b unten. |
| 3c · Kurz und ohne Handys | Alle geeigneten Methoden einbeziehen und den Rückweg zur vollständigen Sammlung erhalten. |
| 3d · Galerie | Das Politikbeispiel dient als Vorlage für alle Formate. Hilfe am Fragezeichen mit Dauer, Gruppengröße, Geräten, illustriertem Ablauf, Beispielergebnis, „Mit diesem Beispiel anlegen“ und „Probelauf“. |

## Entwurf 2

Die Vorher-Bilder stammen aus demselben Testprofil in #279. Die statischen Nachher-Entwürfe basieren auf den dortigen HTML-Vorlagen. Pro Tabelle zuerst Desktop (1440 × 900), dann Tablet (1024 × 768), jeweils zweifache Pixeldichte. Ein Klick öffnet das Bild in voller Größe.

### 1a · Heute während der Stunde

„Unterricht öffnen“ führt direkt in die Stunde. „+ Leistung“ ist eine eigene Schaltfläche. Kurs und Blockfortschritt bleiben sichtbar. Die Aufgabenliste zeigt zunächst fünf Einträge.

| Vorher | Nachher · Entwurf 2 |
|---|---|
| [![1a · Heute während der Stunde, desktop, vorher](bilder/heute-laeuft-desktop-vorher.png)](bilder/heute-laeuft-desktop-vorher.png) | [![1a · Heute während der Stunde, desktop, nachher](bilder/heute-laeuft-desktop-nachher.png)](bilder/heute-laeuft-desktop-nachher.png) |
| [![1a · Heute während der Stunde, tablet, vorher](bilder/heute-laeuft-tablet-vorher.png)](bilder/heute-laeuft-tablet-vorher.png) | [![1a · Heute während der Stunde, tablet, nachher](bilder/heute-laeuft-tablet-nachher.png)](bilder/heute-laeuft-tablet-nachher.png) |

### 1b · Heute ohne laufende Stunde

Der nächste Unterrichtstag zeigt den Fortschritt der nächsten Stunde. In beiden Heute-Ansichten ist das Thema entscheidend für die Vorbereitung. Fehlender Ablauf oder fehlendes Material lösen keine Warnung aus.

| Vorher | Nachher · Entwurf 2 |
|---|---|
| [![1b · Heute ohne laufende Stunde, desktop, vorher](bilder/heute-frei-desktop-vorher.png)](bilder/heute-frei-desktop-vorher.png) | [![1b · Heute ohne laufende Stunde, desktop, nachher](bilder/heute-frei-desktop-nachher.png)](bilder/heute-frei-desktop-nachher.png) |
| [![1b · Heute ohne laufende Stunde, tablet, vorher](bilder/heute-frei-tablet-vorher.png)](bilder/heute-frei-tablet-vorher.png) | [![1b · Heute ohne laufende Stunde, tablet, nachher](bilder/heute-frei-tablet-nachher.png)](bilder/heute-frei-tablet-nachher.png) |

### 2a · Stunde fortsetzen

Die hellgelbe Karte „Weiter, wo wir waren“ zeigt den letzten Stand und offene Phasen. Der Blockfortschritt bleibt sichtbar. Nur tatsächlich gespeicherte Phasen anzeigen.

| Vorher | Nachher · Entwurf 2 |
|---|---|
| [![2a · Stunde fortsetzen, desktop, vorher](bilder/fortsetzen-desktop-vorher.png)](bilder/fortsetzen-desktop-vorher.png) | [![2a · Stunde fortsetzen, desktop, nachher](bilder/fortsetzen-desktop-nachher.png)](bilder/fortsetzen-desktop-nachher.png) |
| [![2a · Stunde fortsetzen, tablet, vorher](bilder/fortsetzen-tablet-vorher.png)](bilder/fortsetzen-tablet-vorher.png) | [![2a · Stunde fortsetzen, tablet, nachher](bilder/fortsetzen-tablet-nachher.png)](bilder/fortsetzen-tablet-nachher.png) |

### 3b · Bis fünf Minuten

Unpassende Formate und leere Gruppen ausblenden. Die Reihenfolge bleibt erhalten. Die 14 Treffer gelten für die Beispieldaten. „Alle zeigen“ setzt die Filter zurück.

| Vorher | Nachher · Entwurf 2 |
|---|---|
| [![3b · Bis fünf Minuten, desktop, vorher](bilder/sammlung-zeit-desktop-vorher.png)](bilder/sammlung-zeit-desktop-vorher.png) | [![3b · Bis fünf Minuten, desktop, nachher](bilder/sammlung-zeit-desktop-nachher.png)](bilder/sammlung-zeit-desktop-nachher.png) |
| [![3b · Bis fünf Minuten, tablet, vorher](bilder/sammlung-zeit-tablet-vorher.png)](bilder/sammlung-zeit-tablet-vorher.png) | [![3b · Bis fünf Minuten, tablet, nachher](bilder/sammlung-zeit-tablet-nachher.png)](bilder/sammlung-zeit-tablet-nachher.png) |

## Zuständigkeit

Codex übernimmt Oberfläche und Methodeninhalte selbst. Die früheren [Arbeitspakete](https://github.com/cup1dstunt/l.e.o./tree/f0f6845aa4f79e354e8aa80bcee46fc71006e6e7/docs/konzept/ui-abnahme) für Claude und DeepSeek sind damit gegenstandslos. Keine parallele Umsetzung anstoßen. Die [Datentrennung in Leo Live](AUFTRAG-CODEX.md) bleibt ein eigener Folgeauftrag.
