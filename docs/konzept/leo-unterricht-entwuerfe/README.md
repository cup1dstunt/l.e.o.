# L.E.O. im Unterricht · Entwürfe zur Entscheidung

Vorher ist die echte App, Nachher ein **Entwurf, noch nicht gebaut**. Beide Bilder eines Paares haben dieselben erfundenen Daten, denselben Zeitpunkt, Desktop 1440 × 900 und Tablet 1024 × 768 (jeweils doppelte Pixeldichte). Ausgangs-Commit aller Paare: `5c8190c` (main, L.E.O. 0.78).

**Nichts davon ist freigegeben.** Umgesetzt wird erst, was du ausdrücklich für die gezeigte Variante freigibst (E317). App, Tests, Workflows, Version und gemeinsame Dokumente sind unverändert.

## 1 · Heute

### 1a · Die Stunde läuft (Montag, 08:35)

| Vorher | Nachher (Entwurf) |
|---|---|
| ![Vorher, Desktop](bilder/heute-laeuft-desktop-vorher.png) | ![Nachher, Desktop](bilder/heute-laeuft-desktop-nachher.png) |
| ![Vorher, Tablet](bilder/heute-laeuft-tablet-vorher.png) | ![Nachher, Tablet](bilder/heute-laeuft-tablet-nachher.png) |

**Klickweg** Heute → „Unterricht öffnen“, „Material“ oder „Noten“ (je 1 Tipp). Heute → „Vorbereiten“ bei der nächsten Stunde.

**Dafür** Die drei Wege stehen direkt unter dem Thema und sind auf dem Tablet ohne Rollen sichtbar (vorher liegt „Live-Stunde öffnen“ darunter). Das Thema ist die größte Zeile. Die nächste Stunde zeigt, was noch fehlt.

**Dagegen** „+ Leistung“ ist nur noch ein kleiner Link. „Geplant: Unit 2 · Block 15 von 24“ entfällt auf der Kachel und steht in der Planung. Die Kachel heißt nicht mehr „Live-Stunde öffnen“.

### 1b · Ohne laufende Stunde (Samstag, 10:00)

| Vorher | Nachher (Entwurf) |
|---|---|
| ![Vorher, Desktop](bilder/heute-frei-desktop-vorher.png) | ![Nachher, Desktop](bilder/heute-frei-desktop-nachher.png) |
| ![Vorher, Tablet](bilder/heute-frei-tablet-vorher.png) | ![Nachher, Tablet](bilder/heute-frei-tablet-nachher.png) |

**Klickweg** Heute → „Ansehen“ oder „Vorbereiten“ an der jeweiligen Stunde.

**Dafür** Lücken sind je Stunde auf einen Blick zu sehen, mit einem großen Knopf statt der Textlinks „ansehen“ und „ablegen“.

**Dagegen** Die Karte wird höher. „Block 15 von 24“ entfällt auch hier.

### Gleich geblieben

Linke Leiste, Petrol, Kopfzeile, Stundenleiste und „Zu erledigen“ (nach Dringlichkeit, 5 sichtbar, Rest hinter „Alle zeigen“). Der Entwurf ändert nur die Zone „Jetzt“.

### Fehlende Logik

- **Vorbereitungsstand** ist neu. Er braucht keine neuen Daten, nur eine Regel aus vorhandenen Feldern: Thema (Stundenblatt oder Reihe), Ablauf, Material. Ob Interaktives mitzählt, ist offen.
- „Material“ soll direkt die Materialliste der Stunde öffnen. Heute führt der Link nur in die Stunde; das Sprungziel fehlt.
- Die Knöpfe in den Entwurfsseiten führen nirgends hin.

### Deine Entscheidungen

1. Soll „Vorbereitet“ Thema, Ablauf und Material verlangen, oder reicht das Thema?
2. „Unterricht öffnen“ oder weiter „Live-Stunde öffnen“?
3. Reicht „+ Leistung“ als kleiner Link?
4. Bleibt „Zu erledigen“ bei 5 Zeilen, oder nur das Dringende (rot)?

## Neu erzeugen

```sh
cd app && npm ci && npm run build && cd ..
node docs/konzept/leo-unterricht-entwuerfe/bauen.mjs
```

[bauen.mjs](bauen.mjs) nimmt die Vorher-Bilder aus der App auf und schreibt je Zustand eine eigenständige statische Seite (`*.html` mit [app-stile.css](app-stile.css), [entwurf.css](entwurf.css)). Die Hülle stammt aus der laufenden App, die Seiten importieren keinen Produktcode. Der zusätzliche Unterrichtsstand steht in [gemeinsam.mjs](gemeinsam.mjs).

**Nicht geprüft** echtes iPad, Dunkelmodus, Handybreite, Barrierefreiheit mit axe.
