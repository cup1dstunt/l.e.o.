# Konzept: Schulweite Einführung von L.E.O.

Stand 08.12.2026. **Nur Konzept, nichts davon ist gebaut.** Konstantin will zuerst das Werkzeug selbst fertig machen (08.12.2026).
Grundlagen: PLANUNG.md Abschnitt 4, FUNDAMENT.md (F1–F4), E29/E31 (Noten nur für die Lehrkraft, Ausnahme Doppelsteckung), E79 (lokal-first), E103 (Abgleich-Dienst), E191/E193 (Stabilität, Sicherheit).

## 1 Kurzfassung

- Die **Anmeldung über IServ** ist der kleinste Teil. IServ kann OpenID Connect (OIDC) von Haus aus, **LDAP braucht es nicht**.
- Die **Datentrennung je Lehrkraft gibt es im Kern schon**: Jede Lehrkraft hat ein eigenes Abgleich-Konto, und der Server sieht nur verschlüsselte Datensätze und Dateien.
  Auch wer den Server betreibt, kann keine Noten lesen. Das ist das stärkste Argument gegenüber Schulleitung und Datenschutz.
- Wirklich neu zu bauen sind: IServ-Anmeldung am Abgleich-Dienst, ein Wiederherstellungsweg für vergessene Passwörter, der Konto-Lebenszyklus (Ausscheiden, Löschen), **Doppelsteckung** (geteiltes Notenbuch) und der Betrieb (Sicherung, Updates, Überwachung).
- Der **große Brocken ist nicht Technik**, sondern Server und Datenschutz für 100 Kolleginnen und Kollegen sowie eine Ansprechperson im Alltag.
- Die **lokale Version ohne Server bleibt** immer möglich (E79, Datei-Modus E187). Der Server ist ein Zusatz für Abgleich und Links an Schüler.

## 2 Ist-Stand im Code (geprüft 08.12.2026)

| Bereich | Heute | Für schulweit |
|---|---|---|
| Anmeldung in der App | L.E.O.-Passwort je Gerät, daraus der Schlüssel (PBKDF2, 600 000 Runden) | bleibt, siehe 4.2 |
| Daten im Gerät | IndexedDB je Objektart, AES-GCM je Datensatz (F1, F2) | passt |
| Sicherung | verschlüsselte Sicherungsdatei, 7 Tagesstände im Gerät (F3) | passt, dazu Serversicherung (4.6) |
| Abgleich | Node-Dienst `app/abgleich/server.mjs` im selben Container, ein JSON-Datei je Konto unter `/daten/konten`, Geräte-Token, Geräteliste, Abmelden nach 180 Tagen (E191, E193) | trägt 100 Konten, Lasttest fehlt (4.7) |
| Konto anlegen | nur mit Einladungscode `LEO_EINLADUNG` (ein Code für alle) | wird durch IServ ersetzt (4.1) |
| Dateiablage | verschlüsselte `.bin` je Datei, bis 2 GB je Konto (`LEO_DATEIEN_MB`) | Kontingent senken (4.6) |
| Links für Schüler und Kollegen | Vertretungsblatt, Exit-Ticket, Mitmachen, Klassensprecherwahl, Selbsteinschätzung laufen über den Dienst | prüfen, was dort im Klartext liegt (4.5) |
| WebUntis | jede Lehrkraft mit eigenem App-Schlüssel, nginx reicht `/untis/` nur durch; Klassenleitung aus WebUntis (`teacher1/teacher2`, E179) | passt, Rückfrage beim Untis-Admin (5) |
| IServ | nur CalDAV-Kalender (E120), **keine OIDC-Anmeldung** | neu (4.1) |
| Doppelsteckung | nur im Backlog (G19), nicht gebaut | neu (4.4) |
| Modulauswahl je Lehrkraft | gebaut (V15, E180) | passt, hilft beim Umstieg |
| Einführungstour, Umstiegswege Papier/Excel/UPZ/iDoceo | gebaut (E198) | passt |

**Überholt:** PLANUNG.md 4.3 sah PostgreSQL und ein FastAPI-Backend vor. Seit V12/E97 (Prototyp weiterentwickeln) und F2/F4 (Verschlüsselung im Gerät) braucht der Server keine Datenbank mit lesbaren Noten.
Für 100 Konten reichen die verschlüsselten Kontodateien. Erst wenn der Lasttest es verlangt, wäre SQLite der nächste Schritt, nicht PostgreSQL.

## 3 Zielbild

```
Lehrkraft-Gerät (PC, iPad, Handy)         Schulserver (Docker)                   Schule
┌──────────────────────────┐     HTTPS    ┌───────────────────────────┐         ┌───────────┐
│ L.E.O. (PWA), Daten       │────────────▶│ nginx + Abgleich-Dienst   │──OIDC──▶│ IServ     │
│ verschlüsselt im Gerät    │             │ sieht nur Verschlüsseltes │         └───────────┘
│ Schlüssel nur im Gerät    │──/untis/───▶│ reicht WebUntis durch     │────────▶ WebUntis
└──────────────────────────┘             └───────────────────────────┘
```

Anmelden bei IServ beweist, **wer** jemand ist. Das L.E.O.-Passwort schließt die **Daten** auf. Beides bleibt getrennt, damit der Server nie den Schlüssel kennt.

## 4 Bausteine

Aufwand wie im Backlog: **S** etwa eine Arbeitssitzung, **M** zwei bis drei, **L** vier und mehr. Ohne Schulserver lässt sich alles mit einer Test-Instanz auf dem Unraid bauen und prüfen.

### 4.1 Anmeldung über IServ (OIDC) – M

- Der Abgleich-Dienst wird OIDC-Client bei IServ (Authorization Code mit PKCE, Scopes `openid profile email iserv:uuid iserv:groups iserv:roles`).
- Konto = IServ-UUID statt Benutzername plus Einladungscode. Zugelassen sind nur Lehrkräfte (IServ-Rolle oder Gruppe, beim IServ-Admin erfragen).
- Ablauf am Gerät: „Mit IServ anmelden“ → IServ-Seite → zurück zu L.E.O. → Gerät bekommt sein Geräte-Token wie heute. Danach läuft der Abgleich unverändert.
- Der Einladungscode bleibt als Schalter für Server ohne IServ (Konstantins Unraid, andere Schulen). Ein Notfallzugang für den Admin bleibt lokal.
- Schüler kommen nie über IServ hinein. Ihre Links (Exit, Mitmachen, Selbsteinschätzung) bleiben anonyme Einmal-Links.
- **Vom IServ-Admin nötig:** L.E.O. unter Verwaltung › System › Single-Sign-On eintragen (Client-ID, Secret, Rücksprung-Adresse), Recht „OAuth verwenden“ für Lehrkräfte.

### 4.2 Schlüssel und Wiederherstellung – M

Wichtigste Designfrage. Würde der Schlüssel aus der IServ-Anmeldung kommen, müsste der Server ihn kennen. Dann könnte der Betreiber Noten lesen, das widerspricht E29.
**Vorschlag:** Das L.E.O.-Passwort bleibt der Schlüssel zu den Daten. Damit das für 100 Leute alltagstauglich ist:

- **Wiederherstellungscode** beim Einrichten (zum Ausdrucken oder Abfotografieren). Er schließt den Datenschlüssel ein zweites Mal ein. Ohne Code und ohne Passwort sind die Daten weg, auch für den Admin. Das muss jede Lehrkraft beim Start einmal klar lesen.
- Am Handy und iPad später **Entsperren per Gerätesperre** (Face ID, Fingerabdruck über Passkey mit PRF-Erweiterung), damit das Passwort nicht täglich getippt werden muss. Safari-Unterstützung vorher prüfen.
- Das neue Gerät holt den Schlüssel wie heute aus dem Konto (verpackt), nach IServ-Anmeldung plus L.E.O.-Passwort.

### 4.3 Konto-Lebenszyklus und Admin-Sicht – M

- **Admin-Seite ohne Inhalte:** Anzahl Konten, Speicher je Konto, letzte Nutzung, Version. Keine Namen von Schülern, keine Noten (gibt es auf dem Server auch nicht lesbar).
- **Ausscheiden:** Ist das IServ-Konto weg, meldet L.E.O. die Geräte ab. Nach einer Frist (Vorschlag: Ende des folgenden Schulhalbjahres, mit Schule klären) löscht der Dienst das Konto. Vorher kann die Lehrkraft ihre Sicherungsdatei mitnehmen (gibt es schon).
- **Löschfristen** für Noten, Fehlzeiten und Notizen nach Vorgabe der Schule (FRAGEN_SCHULE Datenschutz Nr. 4). Archiv alter Halbjahre gibt es (E143), automatisches Löschen nach Frist fehlt.
- **Protokoll** technischer Admin-Zugriffe (Backlog G7): Sicherung, Wiederherstellung, Konto gelöscht.

### 4.4 Doppelsteckung (E31, G19) – L

Heute nicht möglich, weil jedes Konto seinen eigenen Schlüssel hat. Vorschlag:

- Jede Lehrkraft bekommt beim Einrichten ein **Schlüsselpaar**; der öffentliche Teil liegt im Server-Verzeichnis (zur IServ-UUID).
- Eine geteilte Klasse bekommt einen **eigenen Klassenschlüssel**, der für jede beteiligte Lehrkraft eingepackt wird. Nur diese Klasse (Notenbuch des Fachs) liegt in einem gemeinsamen Bereich, alles andere bleibt privat.
- Einladen über die Kollegin aus derselben WebUntis-Stunde (L.E.O. kennt sie schon aus dem Stundenplan). Annehmen ist ein bewusster Schritt, Austreten jederzeit.
- Zusammenführen je Note gibt es schon (Dreiwege-Mischen, F4). Jede Eingabe bekommt das Kürzel der Lehrkraft.
- Für den Pilot verzichtbar. Wer in Doppelsteckung unterrichtet, führt das Notenbuch bis dahin bei einer der beiden Lehrkräfte.

### 4.5 Links und Klartext auf dem Server – S

Vertretungsblatt, Exit-Ticket, Mitmachen, Klassensprecherwahl und Selbsteinschätzung legen Daten auf dem Server ab, die Schüler oder Kolleginnen ohne L.E.O.-Passwort öffnen. Prüfen und festhalten:
welche Felder im Klartext liegen (z. B. Vornamen auf dem Vertretungsblatt), wie lange, und ob sie nach Ablauf automatisch verschwinden. Ergebnis gehört ins Verzeichnis der Verarbeitungstätigkeiten.

### 4.6 Betrieb – M

- **Sicherung:** nächtlich der Ordner `/daten` (ist schon verschlüsselt) auf ein zweites Ziel, 14 Tagesstände, vor jedem Update ein Stand. **Wiederherstellung einmal im Halbjahr testen.**
- **Updates:** feste Versionsnummern statt `latest`, Update nur abends oder am Wochenende, Rückweg auf die alte Version beschrieben. Die App meldet „neue Version, bitte neu laden“ (Service Worker).
- **Überwachung:** Healthcheck gibt es (E191). Dazu eine Mail an die Ansprechperson, wenn der Dienst fällt oder der Platz knapp wird.
- **Speicher:** Dateiablage-Kontingent auf etwa 500 MB je Lehrkraft senken (100 × 500 MB = 50 GB plus Sicherungen). Bei Bedarf einzeln erhöhen.
- **Anleitung für den Schulserver** analog PROTOTYP_UNRAID.md (Compose, HTTPS, `LEO_PROXY`, CSP-Ziele).

### 4.7 Lasttest – S

100 Konten mit je 3 Geräten, Abgleich jede Minute (etwa 5 Anfragen pro Sekunde), dazu eine Klasse mit Mitmachen (30 Schüler gleichzeitig). Ziel: Antwortzeiten, Arbeitsspeicher (der Dienst hält Konten im Speicher), Verhalten nach Neustart.

### 4.8 Einführung und Unterstützung – S (Bau) plus laufend

- Einführungstour und Umstiegswege gibt es (E198). Dazu eine **Kurzanleitung auf zwei Seiten** und ein Fortbildungs-Kit (I32) für eine 45-Minuten-Einführung.
- **Hilfe:** Seite „Hilfe und Fragen“ in der App, eine Ansprechperson (plus Vertretung) und ein Kanal im IServ (Forum oder Gruppe).
- **„Fehler melden“** in Mehr: schickt Version, Gerät, Seite, aber keine Schülerdaten.
- **Busfaktor:** Heute hängt alles an Konstantin. Für den Schulbetrieb mindestens eine zweite Person, die Server und Updates bedienen kann.

## 5 Was die Schule entscheiden oder liefern muss (kein Code)

Ergänzt FRAGEN_SCHULE.md.

| Wer | Was |
|---|---|
| Schulleitung | Will die Schule L.E.O. als Angebot (freiwillig, neben Papier/Excel/UPZ)? Wer ist verantwortlich? Wer ist Ansprechperson und bekommt dafür Zeit? |
| Datenschutzbeauftragte | Verzeichnis der Verarbeitungstätigkeiten, ggf. Datenschutz-Folgenabschätzung, Löschfristen, Nutzung privater Geräte der Lehrkräfte. Argument: Server sieht keine Noten im Klartext |
| Träger / IT | Wo läuft der Server: Schulserver, Server des Trägers oder gemieteter Server in Deutschland? Konstantins privater Unraid ist für die eigenen Daten in Ordnung, für 100 Lehrkräfte vermutlich nicht |
| IServ-Admin | L.E.O. als OIDC-Anwendung eintragen, Recht „OAuth verwenden“ für Lehrkräfte, woran erkennt man Lehrkräfte |
| Untis-Admin | Ist es in Ordnung, wenn 100 Lehrkräfte über ihre App-Schlüssel abrufen (alles von einer Server-Adresse)? Später optional Untis-Platform-Anwendung |
| Personalrat | Vermutlich zu beteiligen, weil ein neues Werkzeug für Lehrkräfte eingeführt wird. Wichtig: keine Leistungs- oder Verhaltenskontrolle der Lehrkräfte, Admin sieht keine Inhalte |

## 6 Pilot und Rollout

1. **Werkzeug fertig machen** (jetzt, Konstantins Vorrang).
2. **Gespräche mit der Schule** (Abschnitt 5), parallel zum Bauen möglich.
3. **Bauen 4.1–4.3, 4.5–4.7** auf einer Test-Instanz, Doppelsteckung (4.4) danach. Grob 8 bis 12 Arbeitssitzungen.
4. **Pilot mit 5 bis 10 Lehrkräften** über ein Halbjahr, bewusst gemischt: Papier, eigenes Excel, UPZ, iDoceo; FOS und Berufsschule; Handy-, iPad- und PC-Nutzer.
   Start am besten zu Halbjahresbeginn, nicht mitten in einer Notenphase. Alle drei Wochen kurze Rückmelderunde.
   **Weiter, wenn:** kein Datenverlust, die meisten wollen weitermachen, Hilfeanfragen sind von einer Person zu schaffen.
5. **Rollout in Wellen** zum Schuljahresbeginn, nach Bildungsgängen, jeweils mit 45-Minuten-Einführung. Freiwillig, niemand muss umsteigen.

## 7 Offene Entscheidungen für Konstantin

- 4.2: L.E.O.-Passwort plus Wiederherstellungscode (Vorschlag) statt Schlüssel beim Server.
- Doppelsteckung vor oder nach dem Pilot (Vorschlag: danach).
- Pilotzeitraum: zweites Halbjahr 2026/27 oder erst Schuljahr 2027/28.
