# Löschkonzept (EF13, Stand 09.12.2026)

Was L.E.O. wo speichert, wie lange es bleibt und wie es gelöscht wird. Grundlage ist die Berliner Schuldatenverordnung vom 7.8.2023 (SchuldatenV, § 16: löschen, sobald nicht mehr nötig; Sammelunterlagen laufen ab Ende des Schuljahres, in dem sie entstanden). Eine eigene Frist für Aufzeichnungen der Lehrkräfte (Notenlisten, Smileys, Notizen) nennt die Verordnung nicht. **Die verbindliche Frist legt die Schule fest** (FRAGEN_SCHULE, Datenschutz Nr. 4). Bis dahin gilt der Vorschlag unten.

## Grundsätze
1. **L.E.O. löscht nie von selbst.** Es zeigt, was fällig ist, und löscht erst, wenn die Lehrkraft zweimal tippt (Mehr › Daten und Geräte › Aufbewahren und löschen).
2. **Frist je Eintrag:** Ende des Schuljahres (31. Juli), in dem der Eintrag entstand, plus N Schuljahre. Einstellbar: 0, 1 oder 2. **Vorschlag 1.**
3. **Gelöscht wird überall:** Das Löschen läuft über den normalen Abgleich auf alle Geräte und den Server.
4. **Testklassen** (erfundene Namen) bleiben außen vor.

## Was fällig wird
| Daten | Fällig ab | Beispiel (Frist 1) |
|---|---|---|
| Beendete Klasse (Archiv) ganz: Notenbuch, Halbjahre, Smileys, Fehlzeiten, Verspätungen, Material, Stundenplan, eigene Termine | Ende des Schuljahres, in dem sie beendet wurde, + N | beendet 10.7.2025 → fällig ab 1.8.2026 |
| Abgeschlossenes Halbjahr einer laufenden Klasse (Archiv-Notenbuch) | Halbjahresende → Schuljahresende + N | 1. Hj. 2024/25 → fällig ab 1.8.2026 |
| Einzelne Smileys, Fehlzeiten, Verspätungen in laufenden Klassen (z. B. 3-jährige Berufsschulklasse) | nach ihrem Datum | Smiley vom 5.11.2024 → ab 1.8.2026 |
| Notizen zu Schülern | nach ihrem Datum | |
| Schüler | wenn sie dadurch in keiner Klasse mehr sind und keine Einträge mehr haben | |

Gemeinsame Termine verlieren nur die gelöschte Klasse. Laufende Notenbücher bleiben unberührt (sie beginnen mit jedem Halbjahr neu).

## Wo Daten sonst liegen und wann sie verschwinden
| Ort | Inhalt | Wann weg |
|---|---|---|
| Gerät: Tagesstände | ganzer Datenstand | die letzten 7 Tage |
| Gerät: Stand „vor einer Änderung“ (Einspielen, Halbjahreswechsel, Löschen) | ganzer Datenstand | höchstens 3 Stück, **höchstens 30 Tage** (neu, EF13) |
| Server: Konto | nur verschlüsselte Datensätze | beim Löschen über den Abgleich |
| Server: Tageskopien (EF5) | Konto-Dateien | 14 Tage (`ABGLEICH_KOPIEN_TAGE`) |
| Server: Geräte | Geräteliste | Abmeldung nach 180 Tagen ohne Abgleich (E193) |
| Server: Vertretungslink, Exit-Ticket, Mitmachen, Selbsteinschätzung | verschlüsselt bzw. ohne Namen | nach dem Tag / beim Beenden / 4 Stunden / 60 Tage nach Frist |
| Sicherungsdateien, USB-Datei | ganzer Datenstand, verschlüsselt | liegen bei der Lehrkraft; L.E.O. kann sie nicht löschen |
| Fremder Rechner | alles | beim Abmelden (E143) |

Spätestens 30 Tage nach dem Löschen ist damit alles aus L.E.O. weg, außer in Sicherungsdateien, die die Lehrkraft selbst aufhebt.

## Erinnerung
Im August und September steht auf Heute leise „Alte Schülerdaten löschen“, wenn etwas fällig ist.

## Noch offen (mit Schule klären)
- Verbindliche Frist (0, 1 oder 2 Schuljahre, ggf. getrennt für Noten und Notizen).
- Konto-Lebenszyklus beim Ausscheiden einer Lehrkraft (Konzept in EINFUEHRUNG_SCHULWEIT.md, nicht gebaut).
- Protokoll technischer Admin-Zugriffe (G7).
