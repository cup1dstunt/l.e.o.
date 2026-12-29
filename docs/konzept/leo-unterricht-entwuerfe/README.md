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

## 2 · Unterricht fortsetzen und abschließen

### 2a · Fortsetzen (Montag, 08:02)

| Vorher | Nachher (Entwurf) |
|---|---|
| ![Vorher, Desktop](bilder/fortsetzen-desktop-vorher.png) | ![Nachher, Desktop](bilder/fortsetzen-desktop-nachher.png) |
| ![Vorher, Tablet](bilder/fortsetzen-tablet-vorher.png) | ![Nachher, Tablet](bilder/fortsetzen-tablet-nachher.png) |

**Klickweg** Heute → „Unterricht öffnen“ → Karte oben. „Hausaufgabe kontrollieren“ und „Material“ je 1 Tipp.

**Dafür** Letzte Stunde, offene Phase, Hausaufgabe und die nächsten zwei Handgriffe stehen in einer Karte.

**Dagegen** Die Karte ist auf dem Desktop etwas höher. Die gelbe Farbe und „einklappen“ entfallen, die Stand-Karte fällt damit weniger auf. „Block 15 von 24“ fehlt.

### 2b · Teilweise geschafft, Stunde beenden (Montag, 09:22)

| Vorher | Nachher (Entwurf) |
|---|---|
| ![Vorher, Desktop](bilder/abschliessen-desktop-vorher.png) | ![Nachher, Desktop](bilder/abschliessen-desktop-nachher.png) |
| ![Vorher, Tablet](bilder/abschliessen-tablet-vorher.png) | ![Nachher, Tablet](bilder/abschliessen-tablet-nachher.png) |

**Klickweg** „Stunde beenden“ → erste offene Phase („Mediation“) → „Übernehmen und fertig“. Das sind 3 Tipps, **so viele wie heute** bei „Teilweise, ab Mediation“ und „Fertig“. War die Hausaufgabe wie geplant, ist nichts weiter zu tun.

**Dafür** Die Karte ist auf dem Tablet ganz sichtbar; heute liegt „Fertig“ halb unter „+ Notiz“. Vor dem Bestätigen siehst du, was wohin wandert. Ob das in etwa zehn Sekunden klappt, ist nicht gemessen.

**Dagegen** Die Namen ohne mündliche Bewertung sind eingeklappt (ein Tipp mehr, wenn du sie bewerten willst). Der Stand wird vorgeschlagen und erst über „ändern“ frei geschrieben.

### Fehlende Daten und neue Logik

- **Übernahme erst nach Bestätigung** ist neu. Heute verschiebt „Teilweise, ab …“ sofort und bietet Rückgängig an.
- **Welche Phasen offen blieben**, speichert die App nicht. Sie merkt sich nur „teilweise“ und schreibt den Rest in den nächsten Ablauf. Die Häkchen in 2a brauchen ein neues Feld; ohne das Feld bleiben nur Stand und Ablauf.
- **Die Notiz** kann der vorhandene Merker („Nicht vergessen“) sein. Diktiert wird mit der Tastatur des Geräts, eine eigene Spracherkennung ist nicht vorgesehen.
- **Nicht gezeichnet:** letzte Stunde ohne Stand, Stunde ohne Ablauf mit Phasen (dann nur „Alles“, „Teilweise“, „Nichts“), kein weiterer Unterrichtsblock im Halbjahr.

### Deine Entscheidungen

1. Erst bestätigen, oder wie heute sofort mit Rückgängig?
2. Sollen die offenen Phasen gespeichert werden (neues Feld)?
3. Namen ohne Bewertung eingeklappt oder offen wie heute?
4. Soll die Fortsetzen-Karte gelb bleiben?

## 3 · Methodensammlung

Ausgangspunkt ist Planung → „Interaktiver Unterricht“. Kacheln und Reihenfolge bleiben in 3a und 3b unverändert.

### 3a · Filterzeile

| Vorher | Nachher (Entwurf) |
|---|---|
| ![Vorher, Desktop](bilder/sammlung-desktop-vorher.png) | ![Nachher, Desktop](bilder/sammlung-desktop-nachher.png) |
| ![Vorher, Tablet](bilder/sammlung-tablet-vorher.png) | ![Nachher, Tablet](bilder/sammlung-tablet-nachher.png) |

### 3b · Filter „Zeit: bis 5 Min.“

| Vorher | Nachher (Entwurf) |
|---|---|
| ![Vorher, Desktop](bilder/sammlung-zeit-desktop-vorher.png) | ![Nachher, Desktop](bilder/sammlung-zeit-desktop-nachher.png) |
| ![Vorher, Tablet](bilder/sammlung-zeit-tablet-vorher.png) | ![Nachher, Tablet](bilder/sammlung-zeit-tablet-nachher.png) |

**Klickweg** „Zeit ▾“ → „bis 5 Min.“. Zurück mit „Alle zeigen“.

**Dafür** Jede Kachel bleibt an ihrem Platz. 14 Formate passen.

**Dagegen** Blasse Kacheln sind schlechter lesbar und bleiben antippbar. Die Filterzeile schiebt die Sammlung nach unten.

### 3c · Kurz und ohne Handys

| Vorher | Nachher (Entwurf) |
|---|---|
| ![Vorher, Desktop](bilder/sammlung-ohne-handys-desktop-vorher.png) | ![Nachher, Desktop](bilder/sammlung-ohne-handys-desktop-nachher.png) |
| ![Vorher, Tablet](bilder/sammlung-ohne-handys-tablet-vorher.png) | ![Nachher, Tablet](bilder/sammlung-ohne-handys-tablet-nachher.png) |

**Klickweg** „Kurz und ohne Handys“ → „An die Tafel“. Zurück: „← Alle Formate zeigen“.

**Dafür** Ein Tipp führt zu etwas, das sofort geht, und der Rückweg steht oben links.

**Dagegen** Hier weicht die Ansicht von den Kacheln ab: Alle Formate der Sammlung brauchen Schülerhandys, der Filter würde sie sonst alle ausblenden. Gezeigt werden Methoden und Sprechkarten, die es schon gibt, an anderer Stelle der App.

### 3d · Hilfe am Beispiel außerhalb von Englisch (Galerie)

| Vorher | Nachher (Entwurf) |
|---|---|
| ![Vorher, Desktop](bilder/sammlung-hilfe-desktop-vorher.png) | ![Nachher, Desktop](bilder/sammlung-hilfe-desktop-nachher.png) |
| ![Vorher, Tablet](bilder/sammlung-hilfe-tablet-vorher.png) | ![Nachher, Tablet](bilder/sammlung-hilfe-tablet-nachher.png) |

**Klickweg** „?“ an der Kachel „Galerie“.

**Dafür** Ein konkreter Auftrag aus Politik, der Ablauf in drei Schritten und ein Bild der Tafel. Englisch ist eines von drei Fächern.

**Dagegen** Mehr Pflegeaufwand: je Format ein ausgearbeitetes Beispiel mit Abgaben. „Vorbereiten“ und „Ergebnis“ sind eingeklappt.

### Fehlende Daten und neue Logik

- **Zeit** ist vorhanden (Dauer in den Hilfetexten). „Bis 5 Min.“ zählt die obere Zahl; „Feedback“ (3 bis 5 je Präsentation) ist dabei. „Neues Quiz“ und „Neues Leserennen“ passen nicht (keine Angabe bzw. 10 bis 20 Min.).
- **Ziel** und **Sozialform** gibt es nicht als Daten, sie müssen je Format gepflegt werden. Die Auswahlwerte stammen aus der Roadmap.
- **Dauer und Sozialform der Methoden** in 3c sind Annahmen für den Entwurf.
- „An die Tafel“ direkt aus der Sammlung und „Mit diesem Beispiel anlegen“ sind neu.
- Nicht gezeichnet: Favoriten, zuletzt verwendet, die aufgeklappten Filtermenüs.

### Deine Entscheidungen

1. Blass an Ort und Stelle (3b) oder ausblenden?
2. Dürfen Methoden ohne Handys in der Sammlung erscheinen (3c)?
3. Wer legt Ziel und Sozialform je Format fest?
4. Galerie-Hilfe als Muster für alle Formate?

## Tafelansichten

Keiner der Entwürfe ändert eine Tafelansicht. „An die Tafel“ ist nur ein Knopf, die kleine Tafel in 3d ein Bild in der Hilfekarte. Deshalb gibt es keine Aufnahmen in Full HD oder 4K.

## Neu erzeugen

```sh
cd app && npm ci && npm run build && cd ..
node docs/konzept/leo-unterricht-entwuerfe/bauen.mjs
```

[bauen.mjs](bauen.mjs) nimmt die Vorher-Bilder aus der App auf und schreibt je Zustand eine eigenständige statische Seite (`*.html` mit [app-stile.css](app-stile.css), [entwurf.css](entwurf.css)). Die Hülle stammt aus der laufenden App, die Seiten importieren keinen Produktcode. Der zusätzliche Unterrichtsstand steht in [gemeinsam.mjs](gemeinsam.mjs).

**Nicht geprüft** echtes iPad, Bedienung durch Lehrkräfte, Dunkelmodus, Handybreite, Barrierefreiheit mit axe.
