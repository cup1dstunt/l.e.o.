# Befunde · Leo Live im Schulbetrieb mit IServ

Stand 2026-12-26 · Basis `main` `0b8eba8` (PR #270, nur Doku; App-Baum unverändert zu `9a5d1af`, 0.76.0) (App 0.76.0) · nur Analyse, keine Produktänderung.
[Datenlebenszyklus](DATENLEBENSZYKLUS.md) · [IServ-Varianten](ISERV_VARIANTEN.md) · [Ergebnismatrix](ERGEBNISSE.md) · [IT-Checkliste](IT-CHECKLISTE.md) · [Readme](README.md)

**Kennzeichnung**

- **[beobachtet]** Im Testlauf gesehen. Beleg: `ergebnisse/*.json` mit Schrittname, dazu Datei und Zeile im Code.
- **[abgeleitet]** Aus dem Code gelesen, nicht im Test ausgelöst.
- **[nur Windows]** Auf Windows, Edge oder echtem IServ zu prüfen; hier weder vorhanden noch simuliert.

**Priorität**: **P1** betrifft Lehrerwechsel, Datenversprechen oder Schulbetrieb unmittelbar. **P2** betrifft Betriebs- und Offline-Risiken. **P3** ist nachrangig.

## Offene Punkte zuerst

1. **[nur Windows]** Edge-Richtlinie: Verhalten beim Entfernen einer URL aus `WebAppInstallForceList` (Deinstallation der PWA, Reste in `edge://apps`, Verbleib der Website-Daten) ist nicht belegt, siehe [ISERV_VARIANTEN.md](ISERV_VARIANTEN.md) Offene Punkte.
2. **[nur Windows]** Windows-App: Installationskontext von IServ/opsi (SYSTEM) und Benutzerkontext (Lehrkraft) sind nicht dieselben; ob eine Per-User-Installation aus SYSTEM im falschen Profil landet, ist zu prüfen (Abschnitt 5 in ISERV_VARIANTEN.md).
3. **[nur Windows]** Wo Edge die Website-Daten einer installierten PWA ablegt und ob sie beim Entfernen der Richtlinie oder beim Deinstallieren der App verschwinden (B-14).
4. **[teilweise geklärt]** [Windows-Profile im Pilot](../../ROADMAP_UNTERRICHT.md#iserv). B-01 und B-02 betreffen den Wechsel im selben Browserprofil. Für Klassenraumrechner ist die Anmeldung noch offen.
5. **[offen]** Drucken an Schul-PCs: Wohin speichert Edge/Chrome im Druckdialog „Als PDF speichern“ (Downloads-Ordner des Windows-Benutzers)? Für die IT-Checkliste relevant, hier nicht messbar (kein Windows).

## Übersicht

| ID | P | Titel | Kennzeichnung |
|---|---|---|---|
| B-01 | P1 | Kein Gaststart, kein Neuanfang auf gemeinsamem Profil | beobachtet |
| B-02 | P1 | Löschen beim Lehrerwechsel nur mit vorher gesetztem Schalter „Fremder Rechner“ | beobachtet |
| B-03 | P1 | „Runde beenden“ entfernt Namen nicht vollständig | beobachtet (Testhaken-Build) |
| B-04 | P2 | Eingefügte und gewählte Namen liegen nur im Arbeitsspeicher | beobachtet |
| B-05 | P2 | Update während der Runde: Uhr weg, erste Alt-Hülle aus dem Cache | beobachtet |
| B-06 | P2 | Geleerter Cache bleibt leer, Offline dauerhaft weg | beobachtet |
| B-07 | P2 | Briefkasten hält alles im Arbeitsspeicher, Neustart kostet neuen Code | beobachtet |
| B-08 | P2 | Klartext in localStorage (PDF-Notizen, Erinnerungen) überlebt „Sperren“ | beobachtet |
| B-09 | P2 | Kein Hinweis und kein Zwang zum Löschen; keine Anzeige, was im Gerät bleibt | beobachtet |
| B-10 | P3 | Downloads und Druckdateien liegen außerhalb der App | beobachtet |
| B-11 | P3 | „Fremder Rechner“ schaltet sich beim Abmelden selbst aus | beobachtet |
| B-12 | P3 | Datenschlüssel liegt im sessionStorage des Tabs | abgeleitet |
| B-13 | P3 | Nach Absturz gesperrt; Antworten kommen erst mit der Mitmachen-Karte zurück | beobachtet |
| B-14 | P2 | Edge-Richtlinie: ein einziger REG_SZ-Wert, geräteweit, gilt für jedes Profil | abgeleitet, nur Windows |

---

## B-01 · P1 · Kein Gaststart, kein Neuanfang auf gemeinsamem Profil

**[beobachtet]** Lehrkraft A richtet Leo Live im gemeinsamen Browserprofil ein, startet eine Runde und schließt das Fenster (nicht abgemeldet). Lehrkraft B öffnet dasselbe Profil:

- Überschrift „Anmelden“, einziger Knopf „Entsperren“. Kein „Festlegen und starten“, kein „Neu anfangen“, kein Zurücksetzen.
- Der einzige Hinweis lautet: „Passwort vergessen? Die Daten sind verschlüsselt und lassen sich ohne Passwort nicht öffnen. Dann hilft nur: Browserdaten dieser Seite löschen und eine Sicherung einspielen.“
- Ein falsches Passwort wird mit „Passwort stimmt nicht.“ beantwortet.

Beleg: `ergebnisse/02-profil.json`, `schritte.2_B_auf_gemeinsamem_profil` (`ueberschrift`, `knoepfe`, `anmeldetext`, `neu_anfangen_moeglich: false`).

Code:

- `app/src/lib/ui/Anmeldung.svelte:184` (Hinweis „Passwort vergessen?“ mit dem Verweis auf Browserdaten löschen)
- `app/src/lib/ui/Anmeldung.svelte:174` („Neu anfangen: Passwort festlegen“ gibt es nur im Konto- oder Dateizweig eines neuen Stands, nicht im Anmeldezustand)
- `app/src/routes/mehr/+page.svelte:386` („Neu anfangen“ ist mit `{#if !LIVE}` ausgeschlossen)
- `app/src/lib/speicher.svelte.ts:327` (`laden()` liest genau einen lokalen Stand; kein Profilwechsel)

**Folge.** Ein gemeinsames Windows-Profil ist nach der ersten Nutzung für weitere Lehrkräfte gesperrt, solange A nicht löscht (B-02) oder die Seitendaten gelöscht werden. Der in `docs/ROADMAP_UNTERRICHT.md:39` beschriebene Gaststart mit temporärer Sammlung ist im Code nicht vorhanden.

**Lücke.** Kein Weg für eine zweite Lehrkraft am selben Profil; kein Hinweis, der zur Übergabe auffordert.

## B-02 · P1 · Löschen beim Lehrerwechsel nur mit vorher gesetztem Schalter

**[beobachtet]** Der Knopf in der Leiste heißt standardmäßig „Sperren“ und lässt alles im Profil: IndexedDB `leo` (3 Sätze: `einstellungen`, `staende`, `tresor`), Cache Storage `leo-<version>` mit 308 bis 309 Einträgen je Build, Service Worker aktiv. Der Schalter „Beim Abmelden alles von diesem Gerät löschen“ steht unter Mehr › Erweitert (`/mehr#erweitert`) und ist ab Werk aus.

Erst mit diesem Schalter wird aus „Sperren“ ein „Abmelden“ und löscht: IndexedDB `leo` und `leo-prototyp` (beide danach mit 0 Sätzen wieder angelegt), alle `leo*`-Schlüssel im localStorage, den sessionStorage. Cache Storage bleibt bewusst stehen (App-Hülle ohne Personenbezug).

Belege: `ergebnisse/01-speicher.json` (`6_gesperrt`, `11_abgemeldet`), `ergebnisse/02-profil.json` (`4_B_nach_abmelden`).

Code: `app/src/lib/fremd.svelte.ts:8-30` (Schalter aus localStorage `leo-fremd`, Standart aus), `app/src/routes/mehr/+page.svelte:379`, `app/src/lib/speicher.svelte.ts:463` (`sperren()`), `:1347-1376` (`geraetLeeren()`), `:1373` (localStorage `leo*`), `:1374` (IndexedDB), `:1375` (`sessionStorage.clear()`).

**Folge.** Wer im Vertretungsraum oder am Klassenraum-PC nicht vorher „Fremder Rechner“ einschaltet, hinterlässt den kompletten Stand verschlüsselt im Profil (Schulcode, Namen, Antworten). Die nächste Kraft landete in B-01. Nach dem Löschen ist der Schalter wieder aus (localStorage leer, B-11).

**Lücke.** Keine Rückfrage beim Sperren, keine Anzeige „Daten bleiben auf diesem Gerät“, keine Möglichkeit für die nächste Kraft, den Stand zu übernehmen oder zu verwerfen.

## B-03 · P1 · „Runde beenden“ entfernt Namen nicht vollständig

**[beobachtet im Testhaken-Build]** Nach einer Runde mit den Namen „Anna M.“ und „Ben B.“, einer ausgeblendeten freien Antwort und dem Beenden der Runde gilt im Zustand (`window.__leo.app.d`):

- `raum.namen` ist leer, `raum.privat` fehlt, `raum.beendet` gesetzt. Die Runde ist auf dem Briefkasten gelöscht.
- Die ausgeblendete Antwort lautet danach `{platz: -1, name: "Anna M.", aus: true, wert: "Bienenstock Antwort sieben"}`.
- Die Oberfläche meldete: „Runde beendet · 1 Frage. Auf dem Server ist nichts mehr, Namen sind entfernt.“

Beleg: `ergebnisse/01-speicher.json`, `schritte.5_runde_beendet` (Hook und `hinweis_text`).

Code: `app/src/lib/mitmachen.ts:721-728` (`namenEntfernen` setzt für ausgeblendete Antworten `a.name = nameVon(a.platz)`, bevor `platz` auf -1 gesetzt und `raum.namen` geleert wird), `app/src/lib/mitlauf.svelte.ts:284-294` (`mitBeenden`), `app/src/lib/ui/MitmachenKarte.svelte:206` (Meldung „Namen sind entfernt“).

**Folge.** Namenskürzel bleiben mit Antworttext, Fragetext und Titel verschlüsselt im Gerät, bis „Ergebnisse entfernen“ gedrückt wird (`MitmachenKarte.svelte:218-224`, `lernstoff.mitmachen = undefined`) oder bis zum Abmelden. Das widerspricht der Meldung an die Lehrkraft und der Zusage in `docs/LEO_LIVE.md:40` („Eingefügte Namen werden nicht gespeichert“).

**Lücke.** Ausgeblendete Antworten tragen weiter einen Namen; keine Prüfung, dass nach dem Beenden keine Namen mehr im Raum stehen.

## B-04 · P2 · Eingefügte und gewählte Namen liegen nur im Arbeitsspeicher

**[beobachtet]** Aus der Klassenliste des Briefkastens gewählte Namen füllen das Feld (`Muster, Anna`, `Beispiel, Ben`). Nach Neuladen der Seite ist das Feld leer; es steht nichts in localStorage, sessionStorage oder IndexedDB. Nur wenn schon eine Runde läuft, werden die Namen aus `raum.namen` wieder eingesetzt.

Belege: `ergebnisse/01-speicher.json`, `schritte.2_klassenliste` (Feld gefüllt, `klartext: []`), `2b_nach_neuladen` (Feld leer, weiter entsperrt).

Code: `app/src/lib/namen.svelte.ts:1-7` (nur `$state`), `app/src/routes/schnellstart/+page.svelte:24` (Vorbelegung aus dem Raum).

**Folge.** Vorbereitete Namenslisten (etwa für Gruppen oder eine Umfrage) sind bei Neuladen, Update oder Absturz weg, solange keine Runde läuft. Datenschutzfachlich gewollt, im Unterricht aber ein Stolperstein.

## B-05 · P2 · Update während der Runde: Uhr weg, erste Alt-Hülle aus dem Cache

**[beobachtet]** Mit einer Kopie von `build-live` als Version 2 (neue `_app/version.json`, neuer Cache-Name, Kennung im HTML) und der 5-Minuten-Prüfung von SvelteKit:

- Nach dem Seitenwechsel „Start“ lud die App neu. Die erste Anzeige hatte noch keine Kennung (alte Hülle), der Cache war aber schon der neue (`leo-…960`), der Controller aktiv. Das zweite Neuladen zeigte die neue Version.
- Der Raum lief weiter: gleicher Code `980 453`, 1 dabei, Antwort sichtbar.
- Der Tafel-Timer stand vorher auf 4:58 und nach dem Update auf 5:00.

Belege: `ergebnisse/04-update.json`, `schritte.3_update_bemerkt`, `4_nach_dem_update`, `5_runde_nach_update`, `6_timer_nachher`.

Code: `app/svelte.config.js:21` (`version: { pollInterval: 5 * 60_000 }`), `app/src/routes/+layout.svelte:118-127` (`beforeNavigate` lädt bei `updated.current` hart neu), `app/src/service-worker.ts:8-9` (`ASSETS = [...build, ...files, '/']`), `:22-31` (Cache zuerst, `/` eingeschlossen), `:13` (`skipWaiting`), `:18` (`clients.claim`), `app/src/lib/ui/Tafel.svelte:107-110` (Timer, `$state`, nicht gespeichert).

**Folge.** Mitten in der Stunde gehen laufende Uhr, Stoppuhr, Tafel-Reiter und Tafel-Dialog verloren. Für die Startseite `/` liefert das durch den Update-Hinweis ausgelöste Neuladen noch die alte Hülle; die neue Fassung kommt erst beim nächsten Neuladen. Unterrichtsraum und Antworten bleiben unberührt.

**Lücke.** Timer und Stoppuhr werden nicht gespeichert; es gibt keinen Hinweis „Neue Version verfügbar“ und keinen bewussten Zeitpunkt für das Neuladen.

## B-06 · P2 · Geleerter Cache bleibt leer, Offline dauerhaft weg

**[beobachtet]** Nach vorbereitetem Cache (308 Einträge) wurden alle Cache-Storage-Einträge im Browser gelöscht. Offline-Neuladen scheitert mit `net::ERR_FAILED`. Auch nach online-Neuladen bleibt der Cache leer (0 Einträge), der Service Worker bleibt aktiv; Offline-Abdeckung ist bis zu einer neuen Worker-Version weg.

Beleg: `ergebnisse/03-offline.json`, `schritte.8_cache_geleert`.

Code: `app/src/service-worker.ts:13` (füllt den Cache nur bei `install`), `:22-31` (bei Cache-Miss wird das Netz benutzt, aber nichts abgelegt).

**Folge.** Räumt der Browser die Websitedaten auf (Reinigung, Speicherdruck, „Alle Daten dieser Website löschen“ inklusive Cache), verlieren die Geräte die Offline-Fähigkeit, ohne dass es auffällt. Erholung nur durch eine neue Worker-Version.

## B-07 · P2 · Briefkasten hält alles im Arbeitsspeicher, Neustart kostet neuen Code

**[beobachtet]** Wird der Raum serverseitig beendet (entspricht Neustart oder 4-Stunden-Aufräumung), meldet die App „Die Runde ist auf dem Server nicht mehr da …“ und bietet „Runde wieder öffnen“ an. Nach dem Öffnen gilt ein neuer Code (vorher `235 617`, nachher `358 245`), die Antworten sind weiter da. Bei nicht erreichbarem Briefkasten steht „Server nicht erreichbar (offline?)“, die schon geholten Antworten bleiben sichtbar, nach Wiederverbindung kommen neue Antworten an.

Belege: `ergebnisse/03-offline.json`, `schritte.6_briefkasten_ausfall_und_wieder` (1 → 2 Antworten), `7_runde_weg_und_wieder`.

Code: `app/abgleich/server.mjs:688` (`MIT_HALTEN_MS = 4 * 3600_000`), `:748-753` (`mitAufraeumen`), `:743` (`raeume` im Speicher), `:982`/`:989` (Namen im Klartext im Raum), `:1037-1041` (`mit/beenden` löscht den Raum), `:39` (`schuleMaxRaeume`, Standard 60).

**Folge.** Ein Neustart des Briefkastens mitten in der Stunde verlangt einen neuen Code und Neuladen der Handys. Namen und Fragen liegen im Briefkasten im Klartext im RAM, Antworten nur verschlüsselt (E259). Nach 4 Stunden ohne Zugriff verschwindet der Raum.

## B-08 · P2 · Klartext in localStorage überlebt „Sperren“

**[beobachtet]** Eine Textnotiz auf einer Tafelfolie landete im Klartext in localStorage: Schlüssel `leo-pdf-marker:f:synthetische-folie:593` und `…:text`, Inhalt enthält „Bienenstock“. „Sperren“ entfernt nur sessionStorage-Teile, keine localStorage-Schlüssel; erst „Abmelden“ löscht `leo*`.

Belege: `ergebnisse/03-offline.json`, `schritte.4_werkzeuge_offline.pdf`; `ergebnisse/01-speicher.json`, `6_gesperrt` (localStorage dort leer, weil nichts darin war) und `11_abgemeldet`.

Code: `app/src/lib/ui/PdfTafel.svelte:168-174`, `app/src/lib/pdfmarker.ts:120-121`, `app/src/lib/speicher.svelte.ts:463-477` (Sperren), `:1373` (Abmelden entfernt `leo*`). Weitere Klartextschlüssel ähnlicher Art: `leo-erinnerungen` (`erinnerung.svelte.ts:6-12`), `leo-tafel-schwebe` (`Tafel.svelte:161-162`), `leo.quiz.ansicht` (`RundeEditor.svelte:24,85`), `leo-zuletzt` (`unterricht.ts:161-165`, auch für `/planung` in Live).

**Folge.** Wer den Rechner nur sperrt, lässt Notizen und Erinnerungen im Klartext im Profil. Das ist mit einem Blick in die Entwicklerwerkzeuge lesbar, auch ohne Passwort.

## B-09 · P2 · Kein Hinweis und kein Zwang zum Löschen

**[beobachtet]** Das Sperren zeigt keine Angabe, was im Gerät bleibt. Erst unter Mehr › Erweitert steht, was „Fremder Rechner“ bewirkt und dass ohne Abgleich die Daten danach nirgends mehr sind. Die Löschung ist ein Schalter, den man vorher kennen muss.

Belege: `ergebnisse/01-speicher.json` (`6_gesperrt`: nur sessionStorage `leo-entsperrt` und SvelteKit-Schlüssel; IDB unverändert), `ergebnisse/02-profil.json` (`2_B_auf_gemeinsamem_profil`).

## B-10 · P3 · Downloads und Druckdateien liegen außerhalb der App

**[beobachtet]** Die Sicherung heißt `leo-sicherung-2026-12-26.json` (2022 Bytes, verschlüsselt, kein Klartext der Testnamen) und liegt nach dem Abmelden weiter auf der Platte. Ergebnis-PDF und Methodenkarten entstehen über den Druckdialog (`blattDrucken` mit verstecktem Rahmen); die Datei wählt der Mensch im Browser. Die App kann weder Downloads noch Druckdateien löschen.

Belege: `ergebnisse/01-speicher.json`, `schritte.10_sicherung`, `11_abgemeldet.sicherung_noch_da`; Code: `app/src/lib/speicher.svelte.ts:626-632`, `:635-648`, `app/src/lib/ergebnisblatt.ts:66-73`.

## B-11 · P3 · „Fremder Rechner“ schaltet sich beim Abmelden selbst aus

**[beobachtet]** Nach dem Abmelden ist localStorage leer, auch `leo-fremd`. Beim nächsten Anmelden ist der Schalter wieder aus. Beleg: `ergebnisse/01-speicher.json`, `11_abgemeldet`; Code: `app/src/lib/fremd.svelte.ts:16-19`, `app/src/lib/speicher.svelte.ts:1373`.

## B-12 · P3 · Datenschlüssel im sessionStorage des Tabs

**[abgeleitet]** Der rohe Datenschlüssel liegt nach dem Entsperren in `sessionStorage['leo-schluessel']`, damit Neuladen nicht abmeldet (`app/src/lib/speicher.svelte.ts:286-307`). Er verschwindet beim Schließen des Tabs, beim Sperren und nach Ablauf der Sperrzeit. Für Skripte in derselben Herkunft (XSS) ist er damit erreichbar; das ist die Folge der Entscheidung, Neuladen ohne Passwort zu erlauben.

## B-13 · P3 · Nach Absturz gesperrt; Antworten kommen erst mit der Mitmachen-Karte zurück

**[beobachtet]** Nach einem simulierten Absturz des Seitenprozesses (`Page.crash`) ist ein neuer Tab gesperrt (sessionStorage leer), die Runde läuft weiter. Direkt nach dem Entsperren ist die Antwortliste leer; auf `/schnellstart` kommt die Antwort innerhalb weniger Sekunden zurück.

Beleg: `ergebnisse/01-speicher.json`, `schritte.9_absturz` (`sofort_nach_dem_entsperren` leer, `danach` mit Antwort). Code: `app/src/lib/mitlauf.svelte.ts:353-364` (Abruf nur über `mitBeobachten` in der Mitmachen-Karte; `ab`-Zuordnung nur im Arbeitsspeicher).

## B-14 · P2 · Edge-Richtlinie: ein REG_SZ-Wert, geräteweit, je Profil

**[abgeleitet, nur Windows]** `WebAppInstallForceList` ist laut Microsoft ein einzelner `REG_SZ`-Wert unter `SOFTWARE\Policies\Microsoft\Edge` mit einem JSON-Array. Er gilt geräteweit, wenn er unter `HKLM` steht; die Richtlinie ist „Per Profile: Yes“, also in jedem Edge-Profil wirksam, und nicht für Profile, die mit einem Microsoft-Konto angemeldet sind. Ein IServ-Paket, das diesen Wert schreibt, überschreibt fremde Einträge, wenn es nicht den vorhandenen Wert liest und nur seine eigene URL ergänzt. Näheres und Quellen in [ISERV_VARIANTEN.md](ISERV_VARIANTEN.md).
