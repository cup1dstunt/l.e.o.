// Browserabnahme QA 2E E3/E4: echte gebaute App, echte Bedienung, nur synthetische Daten.
// Prüft Datei-Konfliktansicht (bestätigen, Felder, veraltete Vorschau, verwerfen, überspringen, Neuanlage,
// erneuter Import, Neuladen) und den Konflikt dreier Dateien einschließlich Abwahl und erneuter Auswahl.
// Aufruf: VITE_LEO_TESTHAKEN=1 LEO_AUSGABE=build-test vite build && node tests/qa2e-personen.mjs
// (LEO_CHROMIUM=/pfad, LEO_BILDER=/ordner optional)
import { existsSync, readFileSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.resolve(hier, '..', process.env.LEO_BUILD ?? 'build-test');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const PW = 'rundgang-1234';
const BILDER = process.env.LEO_BILDER;
const BASIS = 'https://leo.test';
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error(`Erst Test-Build bauen (${BUILD})`); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
let fehlerAnzahl = 0;
const pruefe = (name, ja, info = '') => { if (!ja) { fehlerAnzahl++; console.log(`FEHLER ${name} ${info}`); } };
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' });
  const seitenfehler = [];
  let webuntisSzene = 'einzel';
  p.on('pageerror', (e) => seitenfehler.push(e.message.split('\n')[0]));
  p.on('dialog', (d) => d.accept());
  await p.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== BASIS || url.pathname.startsWith('/abgleich/') || url.pathname.startsWith('/ferien/') || url.hostname.includes('openholidays')) return route.fulfill({ status: 503, body: '{}' });
    if (url.pathname.startsWith('/WebUntis/')) {
      if (url.pathname.endsWith('/jsonrpc.do') || url.pathname.endsWith('/jsonrpc_intern.do')) {
        const body = JSON.parse(route.request().postData() ?? '{}');
        const m = body.method;
        let result = [];
        if (m === 'authenticate') result = { personType: 2, personId: 1 };
        else if (m === 'getCurrentSchoolyear') {
          const j = new Date().getMonth() >= 7 ? new Date().getFullYear() : new Date().getFullYear() - 1;
          result = { startDate: j * 10000 + 801, endDate: (j + 1) * 10000 + 731 };
        } else if (m === 'getKlassen') result = [{ id: 10, name: '2FOS 25-1' }];
        else if (m === 'getSubjects') result = [{ id: 20, name: 'Englisch', longName: 'Englisch' }];
        else if (m === 'getRooms' || m === 'getHolidays' || m === 'getExamTypes' || m === 'getExams' || m === 'getClassregEvents' || m === 'getTimetableWithAbsences') result = [];
        else if (m === 'getTimetable') {
          const daten = [7, 14, 21].map((n) => { const d = new Date(Date.now() - n * 864e5); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); });
          result = daten.map((date, i) => ({ id: i + 1, date, startTime: 800, endTime: 900, kl: [{ id: 10, name: '2FOS 25-1' }], su: [{ id: 20, name: 'Englisch', longname: 'Englisch' }], te: [{ id: 1, name: 'L' }], ro: [], lstext: 'Englisch', lstype: 'ls' }));
        } else if (m === 'getStudents') {
          result = webuntisSzene === 'doppelt'
            ? [
              { id: 1501, foreName: 'Alex', longName: 'Gleich', name: 'Gleich', gender: 'male' },
              { id: 1502, foreName: 'Alex', longName: 'Gleich', name: 'Gleich', gender: 'male' }
            ]
            : [{ id: 4001, foreName: 'Larissa', longName: 'Probe', name: 'Probe', gender: 'female', birthDate: 20080506 }];
        }
        else if (m === 'logout') result = null;
        else { console.log('Mock WebUntis undefined Methode', m); result = []; }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ jsonrpc: '2.0', id: body.id, result }) });
      }
      if (url.pathname.endsWith('/reports.do')) {
        const csvText = webuntisSzene === 'doppelt'
          ? 'id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich\n1501\tAlex\tGleich\t2FOS 25-1\t\t\n1502\tAlex\tGleich\t2FOS 25-1\t\t'
          : 'id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich\n4001\tLarissa\tProbe\t2FOS 25-1\t2008-05-06\t';
        return route.fulfill({ status: 200, contentType: 'text/csv', body: csvText });
      }
      return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    }
    let name = decodeURIComponent(url.pathname).slice(1);
    let datei = path.resolve(BUILD, name);
    if (!datei.startsWith(BUILD + path.sep) || !existsSync(datei) || statSync(datei).isDirectory()) datei = path.join(BUILD, 'index.html');
    return route.fulfill({ contentType: TYP[path.extname(datei)] ?? 'application/octet-stream', body: readFileSync(datei), headers: { 'cache-control': 'no-store' } });
  });
  const bild = async (n) => { if (BILDER) await p.screenshot({ path: path.join(BILDER, n), fullPage: true }); };
  const sichern = () => p.evaluate(async () => { const L = window.__leo; L.speichern(); await L.sofortSichern(); });

  // Einspielen der synthetischen Sicherung, entsperren.
  await p.goto(BASIS + '/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 4000 }).catch(() => {});
  await p.waitForFunction(() => window.__leo?.app?.d?.kurse?.length > 0, null, { timeout: 15000 });
  pruefe('Testhaken in gebauter Test-App vorhanden', await p.evaluate(() => !!window.__leo?.app?.d));

  // Synthetische QA-Welt in der echten App: Lara Probe mit Spur (Note, Notiz, Fehlzeit, Sitzplatz),
  // zwei gleichnamige Lea Wagner mit gleichem Geburtstag, Ben Hoffmann.
  await p.evaluate(() => {
    const L = window.__leo;
    const d = L.app.d;
    const tpl = JSON.parse(JSON.stringify(d.kurse.find((k) => k.schueler?.length) ?? d.kurse[0]));
    tpl.id = 'k-qa'; tpl.name = '2FOS 25-1 Englisch'; tpl.fach = 'Englisch'; tpl.klasse = '2FOS 25-1'; tpl.raum = '';
    tpl.schueler = ['u4001', 'lea1', 'lea2', 'ben'];
    tpl.leistungen = [{ id: 'qa-l1', name: 'Mündlich', art: 'Mündlich', gruppe: 'mitarbeit', gewicht: 1 }];
    tpl.zellen = { 'qa-l1:u4001': { wert: 7 } }; tpl.endnoten = {};
    tpl.sitzplan = { ...(tpl.sitzplan ?? {}), reihen: 4, spalten: 4, belegung: { '0': 'u4001' } };
    d.kurse = [tpl];
    d.schueler = [
      { id: 'u4001', untisId: 4001, vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', geschlecht: 'w', mailDienst: 'lara.probe@osz-lus.de', klasse: '2FOS 25-1', klasseSicher: true },
      { id: 'lea1', vorname: 'Lea', nachname: 'Wagner', geburt: '2008-08-08', geschlecht: 'w', mailDienst: '', klasse: '2FOS 25-1', klasseSicher: true, herkunft: 'datei' },
      { id: 'lea2', vorname: 'Lea', nachname: 'Wagner', geburt: '2008-08-08', geschlecht: 'w', mailDienst: '', klasse: '2FOS 25-1', klasseSicher: true, herkunft: 'datei' },
      { id: 'ben', vorname: 'Ben', nachname: 'Hoffmann', geburt: '2005-04-10', geschlecht: 'm', mailDienst: 'ben.hoffmann@osz-lus.de', klasse: '2FOS 25-1', klasseSicher: true }
    ];
    d.notizen = [{ id: 'q-3-u4001', schuelerId: 'u4001', datum: '2026-11-13', text: 'bleibt bei derselben Person' }];
    d.fehlzeiten = [{ id: 'f-u4001', kursId: 'k-qa', schuelerId: 'u4001', datum: '2026-11-10', beginn: '08:00', ende: '09:30', stunden: 2, grund: '', status: 'E', quelle: 'eigen' }];
    d.verspaetungen = []; d.mitarbeit = [];
    d.einstellungen.untisAuto = false;
    L.speichern();
  });
  await sichern();

  const csv = (name, inhalt) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(inhalt, 'utf8') });
  const dateiKarte = p.locator('section.karte', { hasText: 'Klassenliste' });
  const upload = async (...dateien) => {
    await dateiKarte.locator('input[type=file]').setInputFiles(dateien);
    await p.waitForTimeout(300);
  };
  const zustand = () => p.evaluate(() => {
    const d = window.__leo.app.d;
    const s = d.schueler.find((x) => x.id === 'u4001');
    const k = d.kurse.find((x) => x.id === 'k-qa');
    return {
      anzahl: d.schueler.length,
      lara: s ? { id: s.id, name: `${s.vorname} ${s.nachname}`, geburt: s.geburt, untisId: s.untisId ?? null, lusd: s.lusd ?? null } : null,
      laraAnzahl: d.schueler.filter((x) => x.untisId === 4001).length,
      notiz: d.notizen.some((n) => n.id === 'q-3-u4001' && n.schuelerId === 'u4001'),
      note: k?.zellen?.['qa-l1:u4001']?.wert ?? null,
      fehlzeit: d.fehlzeiten.some((f) => f.id === 'f-u4001' && f.schuelerId === 'u4001'),
      sitzplatz: Object.entries(k?.sitzplan?.belegung ?? {}).find(([, id]) => id === 'u4001')?.[0] ?? null,
      kursHatLara: k?.schueler?.includes('u4001') ?? false,
      nora: d.schueler.filter((x) => x.vorname === 'Nora' && x.nachname === 'Neu').map((x) => x.id),
      leaNeu: d.schueler.filter((x) => x.lusd === 'L-NEU').map((x) => x.id),
      lea1: d.schueler.find((x) => x.id === 'lea1')?.vorname ?? null,
      lea1Notizen: d.notizen.filter((n) => n.schuelerId === 'lea1').length
    };
  });

  await p.goto(BASIS + '/mehr/webuntis');
  await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
  await dateiKarte.waitFor();

  // ---------- 1. Stale Vorschau und Verwerfen ----------
  const larissaCsv = 'id;foreName;longName;klasse.name;birthDate\n4001;Larissa;Probe;2FOS 25-1;06.05.2008';
  await upload(csv('larissa.csv', larissaCsv));
  const konfliktBox = p.locator('.konflikt[role=group][aria-label="Person prüfen"]');
  await konfliktBox.waitFor();
  const text = await konfliktBox.innerText();
  pruefe('Konfliktansicht zeigt Datei und bestehende Person', /Datei · Zeile 2/.test(text) && /Larissa Probe/.test(text) && /Lara Probe/.test(text));
  pruefe('Konfliktansicht zeigt Bestand', /Bestand: 1 Note · 1 Notiz · 1 Fehlzeit/.test(text));
  pruefe('Konfliktansicht zeigt Abweichungen', /Abweichend: Vorname: Lara → Larissa/.test(text) && /Geburtsdatum: 2008-03-04 → 2008-05-06/.test(text));
  pruefe('Übernehmen ohne Entscheidung gesperrt', await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).isDisabled());
  await konfliktBox.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
  pruefe('Nach Entscheidung ist Übernehmen möglich', !(await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).isDisabled()));
  if (BILDER) { await bild('1-datei-konflikt.png'); await konfliktBox.screenshot({ path: path.join(BILDER, 'konflikt-datei.png') }); }
  // Zwischenzeitliche Änderung macht die Vorschau ungültig.
  await p.evaluate(() => { const L = window.__leo; L.app.d.schueler.find((x) => x.id === 'u4001').geburt = '2008-03-05'; L.speichern(); });
  await sichern();
  await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).click();
  await dateiKarte.locator('[role=alert]').waitFor();
  pruefe('veraltete Vorschau wird mit Meldung abgelehnt', /veraltet/i.test(await dateiKarte.locator('[role=alert]').innerText()));
  let z = await zustand();
  pruefe('nach stale Abbruch ist nichts geändert', z.lara?.name === 'Lara Probe' && z.lara.geburt === '2008-03-05' && z.notiz && z.note === 7 && z.fehlzeit && z.sitzplatz, JSON.stringify(z));
  await dateiKarte.getByRole('button', { name: 'Verwerfen' }).click();
  pruefe('Verwerfen schließt die Konfliktansicht', await konfliktBox.count() === 0);

  // Ausgangsstand wiederherstellen
  await p.evaluate(() => { const L = window.__leo; L.app.d.schueler.find((x) => x.id === 'u4001').geburt = '2008-03-04'; L.speichern(); });
  await sichern();

  // ---------- 2. Bestätigen pro Feld: nur Vorname, Geburtsdatum bleibt; danach Neuladen ----------
  await upload(csv('larissa.csv', larissaCsv));
  await konfliktBox.waitFor();
  await konfliktBox.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
  const geburtBox = konfliktBox.locator('label', { hasText: 'Geburtsdatum' }).locator('input[type=checkbox]');
  await geburtBox.uncheck();
  await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).click();
  await konfliktBox.waitFor({ state: 'detached' });
  z = await zustand();
  pruefe('Bestätigen mit Feldauswahl ändert nur den Vornamen', z.lara?.name === 'Larissa Probe' && z.lara.geburt === '2008-03-04' && z.lara.id === 'u4001' && z.laraAnzahl === 1);
  pruefe('Bestand bleibt bei derselben Person', z.notiz && z.note === 7 && z.fehlzeit && z.sitzplatz === '0' && z.kursHatLara, JSON.stringify(z));
  await sichern();
  await p.reload();
  await p.waitForFunction(() => window.__leo?.app?.d?.schueler?.length > 0, null, { timeout: 15000 });
  await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
  z = await zustand();
  pruefe('Neuladen behält bestätigte Person und Bestand', z.lara?.name === 'Larissa Probe' && z.lara.geburt === '2008-03-04' && z.notiz && z.note === 7 && z.fehlzeit && z.sitzplatz === '0', JSON.stringify(z));

  // ---------- 3. Geburtsdatum separat korrigieren ----------
  await dateiKarte.waitFor();
  await upload(csv('larissa.csv', larissaCsv));
  await konfliktBox.waitFor();
  await konfliktBox.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
  await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).click();
  await konfliktBox.waitFor({ state: 'detached' });
  z = await zustand();
  pruefe('Geburtsdatum wird nach Bestätigung aktualisiert, Bestand bleibt', z.lara?.name === 'Larissa Probe' && z.lara.geburt === '2008-05-06' && z.notiz && z.note === 7 && z.fehlzeit && z.sitzplatz === '0', JSON.stringify(z));

  // ---------- 4. Überspringen + gültige unabhängige Zeile ----------
  const skipCsv = 'id;foreName;longName;klasse.name;birthDate\n4001;Larissa;Probe;2FOS 25-1;01.01.2009\n4100;Nora;Neu;2FOS 25-1;02.02.2008';
  await upload(csv('skip.csv', skipCsv));
  await konfliktBox.waitFor();
  pruefe('gültige Zeile bleibt neben Konflikt sichtbar', /Nora Neu/.test(await dateiKarte.innerText()));
  await konfliktBox.getByRole('button', { name: 'Diese Zeile überspringen' }).click();
  await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).click();
  await konfliktBox.waitFor({ state: 'detached' });
  z = await zustand();
  pruefe('Überspringen lässt Konfliktperson unverändert und übernimmt gültige Zeile', z.lara?.name === 'Larissa Probe' && z.lara.geburt === '2008-05-06' && z.laraAnzahl === 1 && z.nora.length === 1 && z.notiz && z.note === 7);

  // ---------- 5. Neuanlage als andere Person + erneuter Import + Neuladen ----------
  const leaCsv = 'Nachname;Vorname;Geburtsdatum;Klasse;Lusd\nWagner;Lea;08.08.2008;2FOS 25-1;L-NEU';
  await upload(csv('lea.csv', leaCsv));
  await konfliktBox.waitFor();
  pruefe('mehrere Kandidaten werden angezeigt', (await konfliktBox.locator('.bestehend').count()) === 2, `${await konfliktBox.locator('.bestehend').count()} / ${(await konfliktBox.innerText()).slice(0, 500)}`);
  await konfliktBox.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
  pruefe('Auswahl der konkreten Person erforderlich', await konfliktBox.locator('select').count() === 1 && await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).isDisabled());
  const neuKnopf = konfliktBox.getByRole('button', { name: 'Als andere Person anlegen' });
  pruefe('Neuanlage mit freier Kennung möglich', !(await neuKnopf.isDisabled()));
  await neuKnopf.click();
  await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).click();
  await konfliktBox.waitFor({ state: 'detached' });
  z = await zustand();
  const anzahlNachNeu = z.anzahl;
  pruefe('andere Person erhält eigene lokale ID ohne Kopie', z.leaNeu.length === 1 && z.leaNeu[0] === 'l-L-NEU' && z.lea1 === 'Lea' && z.lea1Notizen === 0);
  await upload(csv('lea.csv', leaCsv));
  await p.waitForTimeout(300);
  pruefe('erneuter Import erzeugt keinen neuen Konflikt', await konfliktBox.count() === 0 && /1 schon in L\.E\.O\./.test(await dateiKarte.innerText()));
  await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).click();
  await p.waitForTimeout(400);
  z = await zustand();
  pruefe('erneuter Import erzeugt keine dritte Person', z.anzahl === anzahlNachNeu && z.leaNeu.length === 1);
  await sichern();
  await p.reload();
  await p.waitForFunction(() => window.__leo?.app?.d?.schueler?.length > 0, null, { timeout: 15000 });
  z = await zustand();
  pruefe('Neuladen behält neue Person einfach', z.leaNeu.length === 1 && z.anzahl === anzahlNachNeu && z.lara?.name === 'Larissa Probe');

  // ---------- 6. E4: drei Dateien mit gleicher LUSD-Kennung, alle Unterschiede sichtbar, Abwahl/Reselect ----------
  await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
  await dateiKarte.waitFor();
  const e4kopf = 'Nachname;Vorname;Geburtsdatum;Klasse;Lusd;Schulmail;Geschlecht;Abgang;id\n';
  const drei = [
    csv('a.csv', e4kopf + 'DreiW;Lea;05.06.2008;2FOS 25-1;L-DREI;lea.a@osz-lus.de;w;;'),
    csv('b.csv', e4kopf + 'DreiW;Lea;05.06.2008;2FOS 25-1;L-DREI;lea.b@osz-lus.de;m;01.02.2027;'),
    csv('c.csv', e4kopf + 'DreiW;Lea;05.06.2008;2FOS 25-1;L-DREI;lea.c@osz-lus.de;w;;7777')
  ];
  await upload(...drei);
  const e4box = dateiKarte.locator('.detail[role=alert]', { hasText: 'Abweichende Angaben zur gleichen LUSD-Kennung' });
  await e4box.waitFor();
  const e4text = await e4box.innerText();
  pruefe('drei Dateien und alle Unterschiede sichtbar', /Alle Konflikte: 3 Dateien betroffen/.test(e4text) && ['a.csv', 'b.csv', 'c.csv', 'lea.a@osz-lus.de', 'lea.b@osz-lus.de', 'lea.c@osz-lus.de', 'Geschlecht', 'Abgang', 'WebUntis-Nummer', 'Zeile 2'].every((x) => e4text.includes(x)), e4text.slice(0, 800));
  pruefe('widersprüchliche Dateiauswahl bleibt gesperrt', await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).isDisabled());
  if (BILDER) { await bild('2-drei-dateien-konflikt.png'); await e4box.screenshot({ path: path.join(BILDER, 'konflikt-drei-dateien.png') }); }
  const chips = dateiKarte.getByRole('button', { name: 'Lea DreiW' });
  pruefe('drei ausgewählte Zeilen', await chips.count() === 3);
  await chips.nth(1).click();
  await chips.nth(2).click();
  await p.waitForTimeout(100);
  pruefe('Abwahl lässt Konflikt verschwinden und Übernehmen zu', await e4box.count() === 0 && !(await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).isDisabled()));
  await chips.nth(1).click();
  await e4box.waitFor();
  pruefe('erneute Auswahl sperrt wieder', await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).isDisabled());
  await dateiKarte.getByRole('button', { name: 'Verwerfen' }).click();
  pruefe('Verwerfen räumt Dateivorschauen ohne Übernahme', await e4box.count() === 0 && (await p.evaluate(() => window.__leo.app.d.schueler.some((s) => s.lusd === 'L-DREI'))) === false);

  // Escape verwirft eine offene Dateivorschau sicher.
  await upload(csv('escape.csv', 'Nachname;Vorname;Geburtsdatum;Klasse;Lusd\nWagner;Lea;08.08.2008;2FOS 25-1;L-ESC'));
  await konfliktBox.waitFor();
  await p.keyboard.press('Escape');
  await p.waitForTimeout(100);
  pruefe('Escape verwirft offene Vorschau ohne Übernahme', await konfliktBox.count() === 0 && (await p.evaluate(() => window.__leo.app.d.schueler.some((s) => s.lusd === 'L-ESC'))) === false);

  // ---------- 6b. Zwei Dateien bestätigen dieselbe Person widersprüchlich: Vorprüfung und verständlicher Hinweis ----------
  await p.evaluate(() => {
    const L = window.__leo; const d = L.app.d;
    const lara = d.schueler.find((x) => x.id === 'u4001');
    lara.vorname = 'Lara'; lara.nachname = 'Probe'; lara.geburt = '2008-03-04';
    L.speichern();
  });
  await sichern();
  await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
  await dateiKarte.waitFor();
  const konfliktKopf = 'id;foreName;longName;klasse.name;birthDate\n';
  await upload(
    csv('a.csv', konfliktKopf + '4001;Larissa;Probe;2FOS 25-1;2008-05-06'),
    csv('b.csv', konfliktKopf + '4001;Lina;Probe;2FOS 25-1;2008-07-08')
  );
  const zweiBoxen = p.locator('.konflikt[role=group][aria-label="Person prüfen"]');
  await zweiBoxen.first().waitFor();
  pruefe('beide widersprüchlichen Dateivorschauen sichtbar', await zweiBoxen.count() === 2);
  for (let i = 0; i < 2; i++) await zweiBoxen.nth(i).getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
  const dateiPlanBox = dateiKarte.locator('.detail[role=alert]', { hasText: 'Vorprüfung: widersprüchliche Zuordnungen' });
  await dateiPlanBox.waitFor();
  const planText = await dateiPlanBox.innerText();
  pruefe('Datei-Vorprüfung nennt Felder und Quellen verständlich', /Vorname/.test(planText) && /Geburtsdatum/.test(planText) && /Datei 1/.test(planText) && /Datei 2/.test(planText), planText.slice(0, 500));
  const vorFilePlan = await p.evaluate(() => JSON.stringify(window.__leo.app.d));
  await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).click();
  await p.waitForTimeout(150);
  const nachFilePlan = await p.evaluate(() => JSON.stringify(window.__leo.app.d));
  const fileFehler = await dateiKarte.locator('[role=alert]').filter({ hasText: 'unterschiedlich' }).last().innerText().catch(() => '');
  pruefe('widersprüchliche Dateibestätigungen ändern nichts und werden erklärt', vorFilePlan === nachFilePlan && /unterschiedlich/.test(fileFehler), fileFehler.slice(0, 300));
  await zweiBoxen.nth(1).getByRole('button', { name: 'Diese Zeile überspringen' }).click();
  await dateiPlanBox.waitFor({ state: 'detached' });
  await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).click();
  await zweiBoxen.first().waitFor({ state: 'detached' });
  z = await zustand();
  pruefe('nach Überspringen einer widersprüchlichen Datei wird nur die gewählte Änderung übernommen', z.lara?.name === 'Larissa Probe' && z.lara.geburt === '2008-05-06' && z.laraAnzahl === 1, JSON.stringify(z));

  // ---------- 6c. Gemeinsame Dateien über WebUntis-ID und LUSD: gleiche Person, kein falscher Konflikt ----------
  await p.evaluate(() => {
    const L = window.__leo; const d = L.app.d;
    const lara = d.schueler.find((x) => x.id === 'u4001');
    lara.vorname = 'Lara'; lara.nachname = 'Probe'; lara.geburt = '2008-03-04';
    lara.lusd = 'L-4001'; lara.mailDienst = 'lara.alt@osz-lus.de';
    L.speichern();
  });
  await sichern();
  const anzahlVor6c = await p.evaluate(() => window.__leo.app.d.schueler.length);
  await upload(
    csv('id.csv', 'id;foreName;longName;klasse.name;birthDate;Schulmail\n4001;Lara;Probe;2FOS 25-1;2008-03-04;lara.neu@osz-lus.de'),
    csv('lusd.csv', 'Nachname;Vorname;Geburtsdatum;Klasse;Lusd;Schulmail\nProbe;Lara;04.03.2008;2FOS 25-1;L-4001;lara.neu@osz-lus.de')
  );
  await p.waitForTimeout(250);
  const idLusdText = await dateiKarte.innerText();
  pruefe('WebUntis-ID und LUSD gemeinsam: kein Konflikt, beide Treffer', await p.locator('.konflikt[role=group][aria-label="Person prüfen"]').count() === 0 && (idLusdText.match(/1 schon in L\.E\.O\./g) ?? []).length === 2, idLusdText.slice(0, 700));
  await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).click();
  await p.waitForTimeout(300);
  const nachIdLusd = await p.evaluate(() => { const d = window.__leo.app.d; const s = d.schueler.find((x) => x.id === 'u4001'); return { anzahl: d.schueler.length, name: `${s.vorname} ${s.nachname}`, mail: s.mailDienst, lusd: s.lusd, untisId: s.untisId, notiz: d.notizen.some((n) => n.id === 'q-3-u4001' && n.schuelerId === 'u4001') }; });
  pruefe('gemeinsame Dateien aktualisieren dieselbe Person einmal', nachIdLusd.anzahl === anzahlVor6c && nachIdLusd.name === 'Lara Probe' && nachIdLusd.mail === 'lara.neu@osz-lus.de' && nachIdLusd.lusd === 'L-4001' && nachIdLusd.untisId === 4001 && nachIdLusd.notiz, JSON.stringify(nachIdLusd));

  // ---------- 6d. Widersprüchliche Kennungen in einer Zeile: vor jeder Änderung stoppen ----------
  await p.evaluate(() => {
    const L = window.__leo; const d = L.app.d;
    if (!d.schueler.some((x) => x.id === 'u4002')) {
      d.schueler.push({ id: 'u4002', untisId: 4002, lusd: 'L-4002', vorname: 'Lina', nachname: 'Anders', geburt: '2009-05-05', geschlecht: 'w', mailDienst: 'lina.alt@osz-lus.de', klasse: '2FOS 25-1', klasseSicher: true });
      d.kurse[0].schueler.push('u4002');
    }
    L.speichern();
  });
  await sichern();
  await upload(csv('widerseitig.csv', 'id;LokalerCode;Vorname;Nachname;Klasse;Schulmail\n4002;L-4001;Lina;Anders;2FOS 25-1;lina.anders@osz-lus.de'));
  await konfliktBox.waitFor();
  const kennungsText = await konfliktBox.innerText();
  pruefe('widersprüchliche Kennungen einer Zeile werden erklärt', /Widersprüchliche Kennungen in derselben Zeile/.test(kennungsText) && /LUSD-Code: L-4001/.test(kennungsText) && /WebUntis-Nummer: 4002/.test(kennungsText) && /u4001/.test(kennungsText) && /u4002/.test(kennungsText), kennungsText.slice(0, 600));
  const vorKennung = await p.evaluate(() => JSON.stringify(window.__leo.app.d));
  await konfliktBox.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
  await konfliktBox.locator('select').selectOption('u4001');
  await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).click();
  await p.waitForTimeout(150);
  const kennungsAlarm = await dateiKarte.locator('[role=alert]').filter({ hasText: 'Widersprüchliche Kennungen' }).last().innerText().catch(() => '');
  const nachKennung = await p.evaluate(() => JSON.stringify(window.__leo.app.d));
  pruefe('widersprüchliche Kennungen ändern nichts und werden abgewiesen', /Widersprüchliche Kennungen in einer Zeile/.test(kennungsAlarm) && vorKennung === nachKennung, kennungsAlarm.slice(0, 300));
  await dateiKarte.getByRole('button', { name: 'Verwerfen' }).click();
  pruefe('Verwerfen nach Kennungskonflikt räumt die Ansicht', await konfliktBox.count() === 0);
  await p.waitForTimeout(3300);

  // ---------- 6e. Identitätskonflikt: gleiche Nachnamen, anderer Vorname, kein Geburtstag ----------
  await p.evaluate(() => {
    const L = window.__leo; const d = L.app.d;
    const lara = d.schueler.find((x) => x.id === 'u4001');
    lara.vorname = 'Lara'; lara.nachname = 'Probe'; lara.geburt = '2008-03-04'; lara.lusd = 'L-4001'; lara.untisId = 4001;
    const lina = d.schueler.find((x) => x.id === 'u4002');
    lina.vorname = 'Lina'; lina.nachname = 'Probe'; lina.geburt = '2007-03-04'; lina.lusd = 'L-4002'; lina.untisId = 4002;
    L.speichern();
  });
  await sichern();
  await p.reload();
  await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
  await dateiKarte.waitFor();
  await upload(csv('identitaet.csv', 'id;Vorname;Nachname;Klasse;Geburtsdatum;Schulmail\n4001;Lina;Probe;2FOS 25-1;;lina.probe@osz-lus.de'));
  await konfliktBox.waitFor();
  if (BILDER) await konfliktBox.screenshot({ path: path.join(BILDER, 'konflikt-identitaet.png') });
  const identText = await konfliktBox.innerText();
  pruefe('Identitätskonflikt wird mit beiden Personen und Hinweis erklärt', /Widersprüchliche Identitätsmerkmale/.test(identText) && /Lara Probe/.test(identText) && /Lina Probe/.test(identText) && /u4001/.test(identText) && /u4002/.test(identText), identText.slice(0, 700));
  const vorIdent = await p.evaluate(() => JSON.stringify(window.__leo.app.d));
  await konfliktBox.getByRole('button', { name: 'Diese Zeile überspringen' }).click();
  await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).click();
  await konfliktBox.waitFor({ state: 'detached' });
  const nachIdent = await p.evaluate(() => JSON.stringify(window.__leo.app.d));
  pruefe('Identitätskonflikt ohne Bestätigung ändert nichts', vorIdent === nachIdent);

  // ---------- 6f. Kennung gehört einer anderen Person, Namenssuche fällt auf Person ohne WebUntis-ID ----------
  await p.evaluate(() => {
    const L = window.__leo; const d = L.app.d;
    const x = d.schueler.find((s) => s.id === 'u4001');
    x.vorname = 'Lara'; x.nachname = 'Anders'; x.geburt = '2008-03-04'; x.lusd = 'L-4001'; x.untisId = 4001;
    const y = d.schueler.find((s) => s.id === 'u4002');
    y.vorname = 'Lina'; y.nachname = 'Probe'; y.geburt = '2007-03-04'; delete y.lusd; delete y.untisId;
    L.speichern();
  });
  await sichern();
  await upload(csv('fallback.csv', 'id;Vorname;Nachname;Klasse;Geburtsdatum;Schulmail\n4001;Lina;Probe;2FOS 25-1;;lina.probe@osz-lus.de'));
  await konfliktBox.waitFor();
  const fallbackText = await konfliktBox.innerText();
  const vorFallback = await p.evaluate(() => JSON.stringify(window.__leo.app.d));
  await konfliktBox.getByRole('button', { name: 'Diese Zeile überspringen' }).click();
  await dateiKarte.getByRole('button', { name: /^Übernehmen/ }).click();
  await konfliktBox.waitFor({ state: 'detached' });
  const nachFallback = await p.evaluate(() => JSON.stringify(window.__leo.app.d));
  pruefe('fremde Kennung mit Namenssuche auf Person ohne WebUntis-ID: Konflikt ohne Änderung', /Widersprüchliche Identitätsmerkmale/.test(fallbackText) && /Lara Anders/.test(fallbackText) && /Lina Probe/.test(fallbackText) && vorFallback === nachFallback, fallbackText.slice(0, 700));

  // ---------- 7. E3 WebUntis-Abgleich mit simuliertem WebUntis: Konfliktansicht echt bedienen ----------
  await p.evaluate(() => {
    const L = window.__leo; const d = L.app.d;
    const k = d.kurse[0];
    k.id = 'k-qa'; k.name = '2FOS 25-1 Englisch'; k.fach = 'Englisch'; k.klasse = '2FOS 25-1';
    k.schueler = ['u4001', 'ben'];
    k.leistungen = [{ id: 'qa-l1', name: 'Mündlich', art: 'Mündlich', gruppe: 'mitarbeit', gewicht: 1 }];
    k.zellen = { 'qa-l1:u4001': { wert: 7 } }; k.endnoten = {};
    k.sitzplan = { ...(k.sitzplan ?? {}), reihen: 4, spalten: 4, belegung: { '0': 'u4001' } };
    d.schueler = [
      { id: 'u4001', untisId: 4001, vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', geschlecht: 'w', mailDienst: 'lara.probe@osz-lus.de', klasse: '2FOS 25-1', klasseSicher: true },
      { id: 'ben', vorname: 'Ben', nachname: 'Hoffmann', geburt: '2005-04-10', geschlecht: 'm', mailDienst: 'ben.hoffmann@osz-lus.de', klasse: '2FOS 25-1', klasseSicher: true }
    ];
    d.notizen = [{ id: 'q-3-u4001', schuelerId: 'u4001', datum: '2026-11-13', text: 'bleibt bei derselben Person' }];
    d.fehlzeiten = [{ id: 'f-u4001', kursId: 'k-qa', schuelerId: 'u4001', datum: '2026-11-10', beginn: '08:00', ende: '09:30', stunden: 2, grund: '', status: 'E', quelle: 'eigen' }];
    d.verspaetungen = []; d.mitarbeit = [];
    L.speichern();
  });
  await sichern();
  await p.evaluate(async () => { try { localStorage.removeItem('leo-untis-zugang'); } catch {} await window.__leo.geheimSetzen('untis', null); });
  await p.goto(BASIS + '/mehr/webuntis');
  await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
  const form = p.locator('section.karte').first();
  if (await form.getByRole('button', { name: 'Passwort' }).count()) {
    await form.getByRole('button', { name: 'Passwort' }).click();
    await form.getByLabel(/Schule/).fill('osz-lus');
    await form.getByLabel(/Benutzername/).fill('lehrkraft');
    await form.getByLabel(/WebUntis-Passwort/).fill('Testpasswort');
  }
  await p.getByRole('button', { name: 'Jetzt abgleichen' }).click();
  const ubox = p.locator('[data-untis-konflikt]');
  await ubox.waitFor({ timeout: 20000 });
  const utext = await p.locator('section.karte', { hasText: 'Personen prüfen · Abgleich gestoppt' }).innerText();
  pruefe('WebUntis-Konflikt zeigt Quelle, Person, Bestand und Unterschied', /WebUntis · eingehend/.test(utext) && /Larissa Probe/.test(utext) && /Lara Probe/.test(utext) && /Bestand: 1 Note · 1 Notiz · 1 Fehlzeit/.test(utext) && /Abweichend/.test(utext) && /WebUntis-Nummer: 4001/.test(utext), utext.slice(0, 700));
  pruefe('WebUntis-Übernehmen ohne Entscheidung gesperrt', await p.getByRole('button', { name: 'Mit Entscheidungen übernehmen' }).isDisabled());
  if (BILDER) { await bild('3-webuntis-konflikt.png'); await p.locator('section.karte', { hasText: 'Personen prüfen · Abgleich gestoppt' }).screenshot({ path: path.join(BILDER, 'konflikt-webuntis.png') }); }
  await p.getByRole('button', { name: 'Gesamten Import verwerfen' }).click();
  pruefe('WebUntis-Konflikt verwerfen lässt alles unverändert', await ubox.count() === 0 && (await zustand()).lara?.name === 'Lara Probe');
  await p.getByRole('button', { name: 'Jetzt abgleichen' }).click();
  await ubox.waitFor({ timeout: 20000 });
  await ubox.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
  // Zwischenzeitliche Änderung: WebUntis-Vorschau wird ungültig.
  await p.evaluate(() => { const L = window.__leo; L.app.d.schueler.find((x) => x.id === 'u4001').geburt = '2008-03-05'; L.speichern(); });
  await sichern();
  await p.getByRole('button', { name: 'Mit Entscheidungen übernehmen' }).click();
  await p.locator('section.karte', { hasText: 'Personen prüfen · Abgleich gestoppt' }).locator('[role=alert]').waitFor();
  pruefe('WebUntis veraltete Vorschau wird abgelehnt', /veraltet/i.test(await p.locator('section.karte', { hasText: 'Personen prüfen · Abgleich gestoppt' }).locator('[role=alert]').innerText()) && (await zustand()).lara?.name === 'Lara Probe' && (await zustand()).lara?.geburt === '2008-03-05');
  await p.evaluate(() => { const L = window.__leo; L.app.d.schueler.find((x) => x.id === 'u4001').geburt = '2008-03-04'; L.speichern(); });
  await sichern();
  await p.getByRole('button', { name: 'Mit Entscheidungen übernehmen' }).click();
  await ubox.waitFor({ state: 'detached', timeout: 20000 });
  z = await zustand();
  pruefe('WebUntis-Bestätigung ändert Person und erhält allen Bestand', z.lara?.name === 'Larissa Probe' && z.lara?.geburt === '2008-05-06' && z.lara.id === 'u4001' && z.laraAnzahl === 1 && z.notiz && z.note === 7 && z.fehlzeit && z.sitzplatz === '0' && z.kursHatLara, JSON.stringify(z));
  await sichern();
  await p.reload();
  await p.waitForFunction(() => window.__leo?.app?.d?.schueler?.length > 0, null, { timeout: 15000 });
  z = await zustand();
  pruefe('WebUntis-Bestätigung bleibt nach Neuladen erhalten', z.lara?.name === 'Larissa Probe' && z.lara?.geburt === '2008-05-06' && z.notiz && z.note === 7 && z.fehlzeit && z.sitzplatz === '0', JSON.stringify(z));

  // ---------- 8. WebUntis: zwei neue Nummern beide derselben Person bestätigen stoppt vor jeder Änderung ----------
  await p.evaluate(() => {
    const L = window.__leo; const d = L.app.d;
    const k = d.kurse[0];
    k.id = 'k-qa'; k.name = '2FOS 25-1 Englisch'; k.fach = 'Englisch'; k.klasse = '2FOS 25-1';
    k.schueler = ['u1001']; k.leistungen = [{ id: 'qa-l1', name: 'Mündlich', art: 'Mündlich', gruppe: 'mitarbeit', gewicht: 1 }];
    k.zellen = { 'qa-l1:u1001': { wert: 7 } }; k.endnoten = {};
    k.sitzplan = { ...(k.sitzplan ?? {}), reihen: 4, spalten: 4, belegung: { '0': 'u1001' } };
    d.schueler = [{ id: 'u1001', untisId: 1001, vorname: 'Alex', nachname: 'Gleich', geburt: '2008-01-11', geschlecht: 'w', mailDienst: 'alex.gleich@osz-lus.de', klasse: '2FOS 25-1', klasseSicher: true }];
    d.notizen = [{ id: 'q-0-u1001', schuelerId: 'u1001', datum: '2026-11-13', text: 'bleibt bei derselben Person' }];
    d.fehlzeiten = [{ id: 'f-u1001', kursId: 'k-qa', schuelerId: 'u1001', datum: '2026-11-10', beginn: '08:00', ende: '09:30', stunden: 2, grund: '', status: 'E', quelle: 'eigen' }];
    d.verspaetungen = []; d.mitarbeit = [];
    L.speichern();
  });
  await sichern();
  webuntisSzene = 'doppelt';
  await p.goto(BASIS + '/mehr/webuntis');
  await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
  const form2 = p.locator('section.karte').first();
  if (await form2.getByRole('button', { name: 'Passwort' }).count()) {
    await form2.getByRole('button', { name: 'Passwort' }).click();
    await form2.getByLabel(/Schule/).fill('osz-lus');
    await form2.getByLabel(/Benutzername/).fill('lehrkraft');
    await form2.getByLabel(/WebUntis-Passwort/).fill('Testpasswort');
  }
  await p.getByRole('button', { name: 'Jetzt abgleichen' }).click();
  const doppelBoxen = p.locator('[data-untis-konflikt]');
  await p.locator('[data-untis-konflikt="1501"]').waitFor({ timeout: 20000 });
  pruefe('zwei WebUntis-Konflikte für dieselbe lokale Person sichtbar', await doppelBoxen.count() === 2 && await p.locator('[data-untis-konflikt="1502"]').count() === 1);
  await p.locator('[data-untis-konflikt="1501"]').getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
  await p.locator('[data-untis-konflikt="1502"]').getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
  const untisPlanBox = p.locator('section.karte', { hasText: 'Personen prüfen · Abgleich gestoppt' }).locator('.detail[role=alert]', { hasText: 'Vorprüfung: widersprüchliche Zuordnungen' });
  await untisPlanBox.waitFor();
  const untisPlanText = await untisPlanBox.innerText();
  pruefe('WebUntis-Vorprüfung nennt beide Quellen und mehrere Kennungen', /Mehrere externe Kennungen/.test(untisPlanText) && /WebUntis-Zeile 1501/.test(untisPlanText) && /WebUntis-Zeile 1502/.test(untisPlanText), untisPlanText.slice(0, 500));
  const vorWebDoppelt = await p.evaluate(() => JSON.stringify(window.__leo.app.d));
  await p.getByRole('button', { name: 'Mit Entscheidungen übernehmen' }).click();
  await p.waitForTimeout(150);
  const nachWebDoppelt = await p.evaluate(() => JSON.stringify(window.__leo.app.d));
  const webAlarm = await p.locator('section.karte', { hasText: 'Personen prüfen · Abgleich gestoppt' }).locator('[role=alert]').last().innerText();
  pruefe('zwei bestätigte WebUntis-Nummern für dieselbe Person ändern nichts, letzte gewinnt nicht', vorWebDoppelt === nachWebDoppelt && /Mehrere externe Kennungen/.test(webAlarm), webAlarm.slice(0, 300));
  z = await zustand();
  pruefe('lokale Person behält alte WebUntis-Nummer und keine neue Person', await p.evaluate(() => { const dd = window.__leo.app.d; return dd.schueler.length === 1 && dd.schueler[0].untisId === 1001 && dd.schueler[0].vorname === 'Alex'; }));
  await p.getByRole('button', { name: 'Gesamten Import verwerfen' }).click();
  pruefe('Verwerfen nach WebUntis-Mehrfachkonflikt räumt nur die Ansicht', await doppelBoxen.count() === 0 && (await p.evaluate(() => JSON.stringify(window.__leo.app.d))) === vorWebDoppelt);

  pruefe('keine Seitenfehler', seitenfehler.length === 0, seitenfehler.join(' | '));
  console.log(`QA 2E Browser: ${fehlerAnzahl === 0 ? 'alle Prüfungen bestanden' : `${fehlerAnzahl} Fehler`}`);
  if (fehlerAnzahl) process.exitCode = 1;
} finally {
  await browser.close();
}
