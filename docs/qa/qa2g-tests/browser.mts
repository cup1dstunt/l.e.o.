// QA 2G: echte Browserablaeufe in Chromium gegen die gebaute Test-App (G7.3).
// Keine echten Daten, keine Netzaufrufe (WebUntis und /abgleich werden lokal
// beantwortet), keine direkten App-Zustaende als Ersatz fuer Nutzereingaben.
// Aufruf:
//   VITE_LEO_TESTHAKEN=1 LEO_AUSGABE=build-test vite build   (in app/)
//   TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2g-tests/browser.mts --seed 20261216 --ausgabe /tmp/qa2g-browser
// Optional: LEO_CHROMIUM=/pfad/zum/chrome, LEO_BUILD=build-test
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { basisDaten, kopie, dateiText, dateiZeile, personFakten, KURSE, HALBJAHR_VON, HALBJAHR_BIS, HEUTE } from '../qa2f-tests/welt.mts';

const require = createRequire(path.resolve(import.meta.dirname, '../../../app/package.json'));
const { chromium } = require('playwright');
const hier = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(hier, '../../..');
const BUILD = path.resolve(WURZEL, 'app', process.env.LEO_BUILD ?? 'build-test');
const BASIS = 'https://leo.test';
const PW = 'rundgang-1234';
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const arg = (n, std) => { const i = process.argv.indexOf('--' + n); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : std; };
const seed = Number(arg('seed', '20261216'));
const ausgabe = arg('ausgabe', mkdtempSync(path.join(tmpdir(), 'qa2g-browser-')));
mkdirSync(ausgabe, { recursive: true });
const jsonl = path.join(ausgabe, 'browser-faelle.jsonl');
writeFileSync(jsonl, '');
const tmp = mkdtempSync(path.join(tmpdir(), 'qa2g-browser-dateien-'));
let stand = 'unbekannt';
try { stand = require('node:child_process').execFileSync('git', ['rev-parse', 'HEAD'], { cwd: WURZEL, encoding: 'utf8' }).trim(); } catch { /* ohne git */ }

const FALL_IDS = ['B-2G-01', 'B-2G-02', 'B-2G-03', 'B-2G-04', 'B-2G-05', 'B-2G-06'];
let browser = null;
const fehlerAnzahl = { wert: 0 };
const BERICHT_DATEI = jsonl;

function ablegen(e) {
  const kopieE = { gruppe: '2G', methode: 'browser', stand, seed, ...e };
  writeFileSync(jsonl, JSON.stringify(kopieE) + '\n', { flag: 'a' });
  const zeichen = kopieE.status === 'bestanden' ? 'OK      ' : kopieE.status === 'Fehler' ? 'FEHLER  ' : kopieE.status === 'nicht ausführbar' ? 'N/A     ' : 'OFFEN   ';
  console.log(`${zeichen}[${kopieE.id}] ${kopieE.titel}${kopieE.status === 'bestanden' ? '' : ` | soll=${String(kopieE.soll).slice(0, 110)} | ist=${String(kopieE.ist).slice(0, 260)}`}`);
}
function befehl(id) {
  return `TZ=Europe/Berlin LEO_CHROMIUM=<chrome> node --experimental-strip-types docs/qa/qa2g-tests/browser.mts --seed ${seed} --fall ${id}`;
}
async function fall(id, titel, fn) {
  const nurFall = arg('fall');
  if (nurFall && nurFall !== id) return;
  try {
    const r = await fn();
    const status = r.status ?? (r.ok ? 'bestanden' : 'Fehler');
    ablegen({ id, titel, soll: r.soll, ist: JSON.stringify(r.ist), status, reproduktion: befehl(id), ...(r.auswirkung ? { auswirkung: r.auswirkung } : {}), ...(r.gegenprobe ? { gegenprobe: r.gegenprobe } : {}), ...(r.minimal ? { minimal: r.minimal } : {}) });
  } catch (e) {
    ablegen({ id, titel, soll: 'Fall laeuft ohne unerwartete Ausnahme durch', ist: 'unerwartete Ausnahme: ' + (e instanceof Error ? `${e.name}: ${e.message}`.split('\n')[0] : String(e)), status: 'Fehler', reproduktion: befehl(id), auswirkung: 'Test-/Infrastrukturfehler im Browserablauf; nicht als fachliches Ergebnis gewertet.' });
  }
}

// ------------------------- WebUntis-Simulation -------------------------

function schuljahr() {
  const jetzt = new Date();
  const jahr = jetzt.getMonth() >= 7 ? jetzt.getFullYear() : jetzt.getFullYear() - 1;
  return { jahr, von: `${jahr}-08-24`, bis: `${jahr + 1}-01-29`, vonZahl: Number(`${jahr}0824`), bisZahl: Number(`${jahr + 1}0129`) };
}
function webStandard(): any {
  return {
    students: [
      { id: 5101, foreName: 'Lara', longName: 'Probe', gender: 'female', birthDate: 20080304, klasseId: 61, nta: '' },
      { id: 5102, foreName: 'Lina', longName: 'Probe', gender: 'female', birthDate: 20090506, klasseId: 61, nta: '' },
      { id: 5104, foreName: 'Nora', longName: 'Neu', gender: 'female', birthDate: 20080708, klasseId: 62, nta: '' },
      { id: 5105, foreName: 'Uwe', longName: 'Unbeteiligt', gender: 'male', birthDate: 20071112, klasseId: 63, nta: '' }
    ],
    buch: [] as any[]
  };
}
const KLASSEN = [{ id: 61, name: 'KBM 26-1' }, { id: 62, name: 'KBM 26-2' }, { id: 63, name: 'FOS 26-1' }];
const FAECHER = [{ id: 10, name: 'E', longname: 'Englisch' }, { id: 11, name: 'M', longname: 'Mathematik' }];

function planTage(): string[] {
  const out: string[] = [];
  const heute = new Date(); heute.setHours(12, 0, 0, 0);
  for (let n = 1; n <= 70 && out.length < 8; n++) {
    const d = new Date(heute.getTime() - n * 864e5);
    const wt = d.getDay();
    if (wt === 1 || wt === 3) out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  }
  return out;
}
function planStunden() {
  const tage = planTage();
  const out: any[] = [];
  for (const t of tage) {
    const wt = new Date(t + 'T12:00:00').getDay();
    const zahl = Number(t.replaceAll('-', ''));
    if (wt === 1) {
      out.push({ date: zahl, startTime: 800, endTime: 845, kl: [{ id: 61, name: 'KBM 26-1' }], su: [FAECHER[0]], te: [{ id: 77, name: 'Prf' }], ro: [{ id: 1, name: 'R101' }], lstext: 'Englisch', lstype: 'ls' });
      out.push({ date: zahl, startTime: 1000, endTime: 1045, kl: [{ id: 62, name: 'KBM 26-2' }], su: [FAECHER[0]], te: [{ id: 77, name: 'Prf' }], ro: [{ id: 2, name: 'R201' }], lstext: 'Englisch', lstype: 'ls' });
    } else {
      out.push({ date: zahl, startTime: 800, endTime: 845, kl: [{ id: 61, name: 'KBM 26-1' }], su: [FAECHER[1]], te: [{ id: 77, name: 'Prf' }], ro: [{ id: 1, name: 'R102' }], lstext: 'Mathematik', lstype: 'ls' });
      out.push({ date: zahl, startTime: 1000, endTime: 1045, kl: [{ id: 63, name: 'FOS 26-1' }], su: [FAECHER[0]], te: [{ id: 77, name: 'Prf' }], ro: [{ id: 3, name: 'R301' }], lstext: 'Englisch', lstype: 'ls' });
    }
  }
  return out;
}
function gebText(zahl: any): string {
  const s = String(zahl ?? '');
  if (s.length !== 8) return '';
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}
function berichtFuer(web: any, klasseId: number): string {
  const k = KLASSEN.find((x) => x.id === klasseId)!;
  const kopf = 'id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich';
  const zeilen = web.students.filter((s: any) => s.klasseId === klasseId).map((s: any) => [s.id, s.foreName, s.longName, k.name, gebText(s.birthDate), s.nta ?? ''].join('\t'));
  return [kopf, ...zeilen].join('\n');
}
function webAntwort(web: any, methode: string, p: any, sj: any) {
  if (methode === 'authenticate') return { personType: 2, personId: 77 };
  if (methode === 'getCurrentSchoolyear') return { startDate: sj.vonZahl, endDate: sj.bisZahl };
  if (methode === 'getKlassen') return KLASSEN.map((k) => ({ id: k.id, name: k.name }));
  if (methode === 'getSubjects') return FAECHER;
  if (methode === 'getRooms') return [{ id: 1, name: 'R101' }, { id: 2, name: 'R201' }, { id: 3, name: 'R301' }];
  if (methode === 'getHolidays' || methode === 'getExamTypes' || methode === 'getExams' || methode === 'getClassregEvents') return [];
  if (methode === 'getStudents') return web.students.map((s: any) => ({ ...s }));
  if (methode === 'getTimetable') {
    const o = p?.options ?? {};
    const el = o.element;
    const von = Number(o.startDate), bis = Number(o.endDate);
    return planStunden().filter((x: any) => (el?.type === 1 ? x.kl.some((k: any) => k.id === el.id) : true)).filter((x: any) => x.date >= von && x.date <= bis);
  }
  if (methode === 'getTimetableWithAbsences') {
    const o = p?.options ?? {};
    const von = Number(o.startDate), bis = Number(o.endDate);
    return (web.buch ?? []).filter((z: any) => z.date >= von && z.date <= bis).map((z: any) => ({ studentId: z.studentId, date: z.date, startTime: z.startTime, teacherIds: [77], excuseStatus: z.status === 'verspaetung' ? 'Verspätung' : z.status === 'E' ? 'entsch.' : z.status === 'UE' ? 'nicht entsch.' : '', absenceReason: z.status === 'verspaetung' ? 'V (z)' : z.status === 'UE' ? 'UE' : 'Abw oM', absentTime: z.minuten ?? 45 }));
  }
  throw new Error('Mock: unbekannte Methode ' + methode);
}
function routeHandeln(web: any) {
  const sj = schuljahr();
  return async (route: any) => {
    const url = new URL(route.request().url());
    if (url.origin !== BASIS || url.pathname.startsWith('/abgleich/') || url.pathname.startsWith('/ferien/') || url.hostname.includes('openholidays')) return route.fulfill({ status: 503, body: '{}' });
    if (url.pathname.startsWith('/WebUntis/')) {
      if (url.pathname.endsWith('/jsonrpc.do') || url.pathname.endsWith('/jsonrpc_intern.do')) {
        const body = JSON.parse(route.request().postData() ?? '{}');
        let result: any = [];
        try { result = webAntwort(web, body.method, body.params, sj); } catch (e) { return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ jsonrpc: '2.0', id: body.id, error: { code: -1, message: String((e as Error).message) } }) }); }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ jsonrpc: '2.0', id: body.id, result }) });
      }
      if (url.pathname.endsWith('/reports.do')) {
        const id = Number(/klasseId=(\d+)/.exec(url.search)?.[1] ?? /klasseId=(\d+)/.exec(route.request().url())?.[1]);
        return route.fulfill({ status: 200, contentType: 'text/csv', body: berichtFuer(web, id) });
      }
      if (url.pathname.startsWith('/WebUntis/api/public/timetable/weekly/data')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { result: { data: { elementPeriods: {} } } } }) });
      return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    }
    let name = decodeURIComponent(url.pathname).slice(1);
    let datei = path.resolve(BUILD, name);
    if (!datei.startsWith(BUILD + path.sep) || !existsSync(datei) || statSync(datei).isDirectory()) datei = path.join(BUILD, 'index.html');
    return route.fulfill({ contentType: TYP[path.extname(datei)] ?? 'application/octet-stream', body: readFileSync(datei), headers: { 'cache-control': 'no-store' } });
  };
}

// ------------------------- Browser-Sitzung -------------------------

let dateiNr = 0;
async function starte(daten: any, web: any, opt: { reloadNachSofort?: boolean } = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block', acceptDownloads: false });
  const page = await context.newPage();
  const seitenfehler: string[] = [];
  page.on('pageerror', (e: any) => seitenfehler.push(e.message.split('\n')[0]));
  page.on('dialog', (d: any) => d.accept());
  await page.route('**/*', routeHandeln(web));
  const sj = schuljahr();
  const backup = kopie(daten);
  backup.einstellungen.untis.halbjahrVon = sj.von; backup.einstellungen.untis.halbjahrBis = sj.bis;
  const datei = path.join(tmp, `backup-${++dateiNr}.json`);
  writeFileSync(datei, JSON.stringify(backup));
  await page.goto(BASIS + '/');
  await page.getByText('Ich habe eine L.E.O.-Datei').click();
  await page.locator('input[type=file]').setInputFiles(datei);
  await page.locator('input[type=password]').first().fill(PW);
  await page.getByRole('button', { name: /Einspielen und starten/ }).click();
  await page.locator('input[type=password]').nth(1).fill(PW);
  await page.getByRole('button', { name: /Einspielen und starten/ }).click();
  await page.getByRole('button', { name: 'Später' }).click({ timeout: 3000 }).catch(() => {});
  try {
    await page.waitForFunction(() => (window as any).__leo?.app?.d?.kurse?.length > 0, null, { timeout: 12000 });
  } catch (e) {
    const txt = await page.locator('body').innerText().catch(() => '');
    throw new Error('Backup laden fehlgeschlagen; URL=' + page.url() + ' Text=' + txt.slice(0, 300).replace(/\s+/g, ' '));
  }
  return { context, page, web, seitenfehler, close: () => context.close() };
}
async function zustand(page: any) {
  return page.evaluate(() => JSON.parse(JSON.stringify((window as any).__leo.app.d)));
}
async function warteGespeichert(page: any) {
  await page.waitForFunction(() => (window as any).__leo?.app?.gespeichert === true, null, { timeout: 8000 });
  await page.waitForTimeout(80);
}
async function dateiKarte(page: any) {
  return page.locator('section.karte', { hasText: 'Klassenliste' }).filter({ has: page.locator('input[type=file]') }).first();
}
async function upload(page: any, ...dateien: { name: string; inhalt: string }[]) {
  const karte = await dateiKarte(page);
  await karte.locator('input[type=file]').setInputFiles(dateien.map((d) => ({ name: d.name, mimeType: 'text/csv', buffer: Buffer.from(d.inhalt, 'utf8') })));
  await page.waitForTimeout(350);
}
async function sync(page: any, opts: { wechselErwartet?: boolean } = {}) {
  const vor = await page.evaluate(() => (window as any).__leo.app.d.einstellungen.untis?.abgerufen ?? '');
  const form = page.locator('section.karte').first();
  if (await form.getByRole('button', { name: 'Passwort' }).count()) {
    await form.getByRole('button', { name: 'Passwort' }).click();
    await form.getByLabel(/Schule/).fill('testschule');
    await form.getByLabel(/Benutzername/).fill('lehrkraft');
    await form.getByLabel(/WebUntis-Passwort/).fill('Testpasswort');
  }
  await page.getByRole('button', { name: 'Jetzt abgleichen' }).click();
  await page.waitForFunction((alt: string) => {
    const w = window as any;
    const d = w.__leo?.app?.d;
    if (!d) return false;
    if (d.einstellungen.untis?.abgerufen !== alt) return true;
    return !!document.querySelector('[data-untis-konflikt]');
  }, vor, { timeout: 25000 });
  await page.waitForTimeout(250);
}
async function neuLaden(page: any) {
  await page.reload();
  await page.waitForFunction(() => (window as any).__leo?.app?.d?.kurse?.length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(150);
}
async function dateiTextFuer(...zeilen: any[]) { return dateiText(...zeilen); }


// ------------------------- QA 2G Browserfälle -------------------------

if (!existsSync(path.join(BUILD, 'index.html'))) {
  for (const id of FALL_IDS) ablegen({ id, titel: 'Browserfall nicht ausfuehrbar: Test-Build fehlt', soll: 'app/build-test vorhanden', ist: `fehlt: ${path.join(BUILD, 'index.html')}; erst bauen mit VITE_LEO_TESTHAKEN=1 LEO_AUSGABE=build-test vite build`, status: 'nicht ausführbar', reproduktion: befehl(id) });
  console.log('Browserfaelle nicht ausfuehrbar: Test-Build fehlt.');
  process.exitCode = 2;
} else {
  try {
    browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
  } catch (e) {
    for (const id of FALL_IDS) ablegen({ id, titel: 'Browserfall nicht ausfuehrbar: Chromium-Start fehlgeschlagen', soll: 'Chromium startet', ist: String((e as Error).message).split('\n')[0], status: 'nicht ausführbar', reproduktion: befehl(id) });
    process.exitCode = 2;
  }
}

if (browser) {
  try {
    await fall('B-2G-01', 'Browser G6: drei Dateien mit je drei Kursen ergeben exakt drei Konflikthinweise und nach Abwahl genau zwei', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor(); await (await dateiKarte(p)).waitFor();
        const inhalt = async (mail: string, geschlecht: string) => dateiTextFuer(dateiZeile({ Nachname: 'DreiW', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1', Lusd: 'L-3W', Schulmail: mail, Geschlecht: geschlecht }));
        await upload(p, { name: 'a.csv', inhalt: await inhalt('lea.a@osz-lus.de', 'w') }, { name: 'b.csv', inhalt: await inhalt('lea.b@osz-lus.de', 'm') }, { name: 'c.csv', inhalt: await inhalt('lea.c@osz-lus.de', 'w') });
        const box = (await dateiKarte(p)).locator('.detail[role=alert]', { hasText: 'Abweichende Angaben zur gleichen LUSD-Kennung' });
        await box.waitFor({ timeout: 6000 });
        const text = await box.innerText();
        const alleDrei = ['a.csv', 'b.csv', 'c.csv', 'lea.a@osz-lus.de', 'lea.b@osz-lus.de', 'lea.c@osz-lus.de', '3 Dateien betroffen', 'Betroffene Felder', 'Schulmail', 'Geschlecht'].every((x) => text.includes(x));
        const zeilenVorher = await box.locator('ul li').count();
        const eintraegeVorher = await box.locator('ul li').allInnerTexts();
        const gesperrt = await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).isDisabled();
        // Erste Datei mit allen drei Kurs-Chips abwählen.
        const datei1Block = p.locator('div.detail', { has: p.locator('h3') }).first();
        const chipsDatei1 = await datei1Block.locator('.chips button').count();
        for (let i = 0; i < chipsDatei1; i++) {
          await datei1Block.locator('.chips button').nth(i).click(); await p.waitForTimeout(120);
        }
        const box2 = (await dateiKarte(p)).locator('.detail[role=alert]', { hasText: 'Abweichende Angaben zur gleichen LUSD-Kennung' });
        await box2.waitFor({ timeout: 6000 }).catch(() => {});
        const text2 = await box2.innerText().catch(() => '');
        const zeilenNachher = await box2.locator('ul li').count().catch(() => -1);
        const eintraegeNachher = await box2.locator('ul li').allInnerTexts().catch(() => []);
        const nachAbwahl = { aWeg: !text2.includes('lea.a@osz-lus.de'), bDa: text2.includes('lea.b@osz-lus.de'), cDa: text2.includes('lea.c@osz-lus.de'), zweiDateien: /2 Dateien betroffen/.test(text2), zeilen: zeilenNachher, eintraege: eintraegeNachher, gesperrt: await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).isDisabled() };
        const ok = alleDrei && zeilenVorher === 3 && eintraegeVorher.length === 3 && eintraegeVorher.every((e, i) => e.includes(['a.csv', 'b.csv', 'c.csv'][i])) && gesperrt && chipsDatei1 === 3 && nachAbwahl.aWeg && nachAbwahl.bDa && nachAbwahl.cDa && nachAbwahl.zweiDateien && zeilenNachher === 2 && eintraegeNachher.every((e) => !e.includes('a.csv')) && nachAbwahl.gesperrt && s.seitenfehler.length === 0;
        return { ok, soll: 'Drei Dateien mit je einer Zeile und drei Kursen derselben Klasse: exakt drei Konflikthinweise (je Quelle genau einer, keine 9 durch Kursvervielfachung), alle Dateien/Mails/Felder sichtbar, Übernehmen gesperrt; nach Abwahl der ersten Datei genau zwei Hinweise mit b.csv und c.csv', ist: { hinweis: { alleDreiSichtbar: alleDrei, zeilenVorher, eintraegeVorher, gesperrt, chipsDatei1 }, nachAbwahl, seitenfehler: s.seitenfehler } };
      } finally { await s.close(); }
    });

    await fall('B-2G-02', 'Browser G4: Quinn-Quelle zeigt beide Dateien und alle betroffenen Felder, inklusive ausdrücklich nein, und bleibt gesperrt', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor(); await (await dateiKarte(p)).waitFor();
        await upload(p,
          { name: 'quinn-a.csv', inhalt: await dateiTextFuer(dateiZeile({ Nachname: 'Quelle', Vorname: 'Quinn', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-Q', Schulmail: 'quinn.a@osz-lus.de', Geschlecht: 'w', Nachteilsausgleich: 'ja' })) },
          { name: 'quinn-b.csv', inhalt: await dateiTextFuer(dateiZeile({ id: '5500', Nachname: 'Quelle', Vorname: 'Quinn', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Schulmail: 'quinn.b@osz-lus.de', Geschlecht: 'm', Nachteilsausgleich: 'nein' })) });
        const box = (await dateiKarte(p)).locator('.detail[role=alert]');
        await box.waitFor({ timeout: 6000 });
        const text = await box.innerText();
        const gesperrt = await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).isDisabled();
        const merid = ['Abweichende Angaben zu derselben Person', 'quinn-a.csv', 'quinn-b.csv', 'Betroffene Felder', 'Schulmail', 'Geschlecht', 'Nachteilsausgleich', 'ausdrücklich nein', '2 Dateien betroffen'].every((x) => text.includes(x));
        const vor = JSON.stringify(await zustand(p));
        await neuLaden(p); await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        const d2 = await zustand(p); const quinns = d2.schueler.filter((x: any) => x.vorname === 'Quinn' || x.nachname === 'Quelle');
        const unveraendert = JSON.stringify(d2) === vor && quinns.length === 0 && s.seitenfehler.length === 0;
        return { ok: merid && gesperrt && unveraendert, soll: 'Widerspricht sich Quinn in zwei Dateien bei Mail, Geschlecht und Nachteilsausgleich, zeigt der Hinweis beide Dateien und alle betroffenen Felder, unterscheidet ausdrücklich nein von fehlend und sperrt die Übernahme; nach Neuladen ist keine Person angelegt', ist: { hinweis: { alleLabels: merid, gesperrt, textKurz: text.slice(0, 500) }, nachNeuladen: { unveraendert, anzahlQuinn: quinns.length, seitenfehler: s.seitenfehler } } };
      } finally { await s.close(); }
    });

    await fall('B-2G-03', 'Browser G5: Namenskorrektur zeigt alten und neuen Wert, Verwerfen ändert nichts, Bestätigen nur Vorname, nach Neuladen und Wiederholung stabil', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor(); await (await dateiKarte(p)).waitFor();
        const inhalt = await dateiTextFuer(dateiZeile({ Nachname: 'Probe', Vorname: 'Larissa', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'larissa.probe@osz-lus.de' }));
        const vor = JSON.stringify(await zustand(p));
        await upload(p, { name: 'larissa.csv', inhalt });
        const box = p.locator('.konflikt[role=group][aria-label="Person prüfen"]'); await box.waitFor({ timeout: 6000 });
        const text = await (await dateiKarte(p)).innerText();
        const zeigtWerte = text.includes('Vorname: Lara → Larissa') && text.includes('Schulmail: lara.probe@osz-lus.de → larissa.probe@osz-lus.de');
        await (await dateiKarte(p)).getByRole('button', { name: 'Verwerfen' }).click();
        const nachVerwerfen = JSON.stringify(await zustand(p)) === vor && (await box.count()) === 0;
        await upload(p, { name: 'larissa.csv', inhalt });
        await box.waitFor({ timeout: 6000 });
        await box.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
        const mailBox = box.locator('label', { hasText: 'Schulmail' }).locator('input[type=checkbox]');
        if (await mailBox.isChecked()) await mailBox.click();
        await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).click();
        await box.waitFor({ state: 'detached' }); await warteGespeichert(p);
        const d2 = await zustand(p); const lara = personFakten(d2, 'p-lara');
        const ersteBestaetigung = lara.id === 'p-lara' && lara.vorname === 'Larissa' && lara.mail === 'lara.probe@osz-lus.de' && lara.notizen.join() === 'n-lara' && lara.noten.length === 3 && d2.schueler.length === 6;
        await neuLaden(p); await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        const fNachReload = personFakten(await zustand(p), 'p-lara');
        const nachReload = fNachReload.vorname === 'Larissa' && fNachReload.mail === 'lara.probe@osz-lus.de';
        await upload(p, { name: 'larissa.csv', inhalt });
        const textFrisch = await (await dateiKarte(p)).innerText();
        await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).click();
        await p.waitForTimeout(400); await warteGespeichert(p);
        const d3 = await zustand(p); const lara3 = personFakten(d3, 'p-lara');
        const nachWiederholung = /1 schon in L\.E\.O\./.test(textFrisch) && lara3.vorname === 'Larissa' && lara3.mail === 'larissa.probe@osz-lus.de' && d3.schueler.filter((x: any) => x.vorname === 'Larissa' || x.vorname === 'Lara').length === 1 && d3.schueler.length === 6;
        const ok = zeigtWerte && nachVerwerfen && ersteBestaetigung && nachReload && nachWiederholung && s.seitenfehler.length === 0;
        return { ok, soll: 'Namenskorrektur Lara zu Larissa zeigt alten und neuen Namen sowie Schulmail; Verwerfen ändert nichts; Bestätigen mit abgewähltem Schulmail-Feld übernimmt nur den Vornamen (Mail bleibt alt, Bestand bleibt); nach Neuladen ist Larissa gespeichert; erneuter Import aktualisiert per Treffer nur die Mail und legt keine zweite Person an', ist: { zeigtWerte, nachVerwerfen, ersteBestaetigung: { name: `${lara.vorname} ${lara.nachname}`, mail: lara.mail, notizen: lara.notizen, noten: lara.noten.length, anzahl: d2.schueler.length }, nachReload: { vorname: fNachReload.vorname, mail: fNachReload.mail }, nachWiederholung: { textFrisch: /1 schon in L\.E\.O\./.test(textFrisch), name: `${lara3.vorname} ${lara3.nachname}`, mail: lara3.mail, anzahl: d3.schueler.length }, seitenfehler: s.seitenfehler } };
      } finally { await s.close(); }
    });

    await fall('B-2G-04', 'Browser G3: alte Vorschau nach WebUntis-Abgleich wird verworfen; frische Vorschau nimmt fehlenden manuellen Kurs bewusst auf', async () => {
      const d = basisDaten(); const web = webStandard();
      web.students.push({ id: 5600, foreName: 'Nina', longName: 'Parallel', gender: 'female', birthDate: 20080605, klasseId: 61, nta: '' });
      const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor(); await (await dateiKarte(p)).waitFor();
        const inhalt = await dateiTextFuer(dateiZeile({ Nachname: 'Parallel', Vorname: 'Nina', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1' }));
        await upload(p, { name: 'nina.csv', inhalt });
        const textAlt = await (await dateiKarte(p)).innerText();
        const dreiChips = (await dateiKarte(p)).locator('.chips button', { hasText: 'Nina Parallel' });
        const altChips = await dreiChips.count();
        await sync(p);
        const nachSync = await zustand(p);
        const nina = nachSync.schueler.find((x: any) => x.untisId === 5600);
        const kurseVorher = nina ? nachSync.kurse.filter((k: any) => k.schueler.includes(nina.id)).map((k: any) => k.id).sort() : [];
        const vorVersuch = JSON.stringify(nachSync);
        const uebernehmen = (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ });
        const altTextNochDa = await (await dateiKarte(p)).innerText();
        await uebernehmen.click();
        await p.waitForTimeout(400);
        const fehlerText = await (await dateiKarte(p)).locator('p[role=alert]').innerText().catch(() => '');
        const nachAltVersuch = JSON.stringify(await zustand(p));
        const u5600 = (await zustand(p)).schueler.find((x: any) => x.untisId === 5600);
        const manuellVorFrisch = u5600 ? (await zustand(p)).kurse.find((k: any) => k.id === 'k-manuell').schueler.includes(u5600.id) : null;
        // Frisch einlesen: bestehende Person, Kursangebot für den manuellen Kurs.
        await upload(p, { name: 'nina.csv', inhalt });
        const textFrisch = await (await dateiKarte(p)).innerText();
        const angebot = (await dateiKarte(p)).locator('.chips button', { hasText: 'Nina Parallel' });
        const angebotAnzahl = await angebot.count();
        await angebot.first().click(); await p.waitForTimeout(120);
        await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).click();
        await p.waitForTimeout(400); await warteGespeichert(p);
        const d2 = await zustand(p);
        const nina2 = d2.schueler.find((x: any) => x.untisId === 5600);
        const kurseNachher = nina2 ? d2.kurse.filter((k: any) => k.schueler.includes(nina2.id)).map((k: any) => k.id).sort() : [];
        await neuLaden(p); await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        const d3 = await zustand(p);
        const nina3 = d3.schueler.find((x: any) => x.untisId === 5600);
        const reloadOk = !!nina3 && d3.kurse.find((k: any) => k.id === 'k-manuell').schueler.includes(nina3.id) && d3.kurse.filter((k: any) => k.schueler.includes(nina3.id)).length === 3;
        const ok = /Nina Parallel/.test(textAlt) && altChips === 3 && !!nina && kurseVorher.join(',') === 'k-eng,k-mat' && /Vorschau ist veraltet/.test(fehlerText) && /erneut prüfen/.test(fehlerText) && nachAltVersuch === vorVersuch && manuellVorFrisch === false && /1 schon in L\.E\.O\./.test(textFrisch) && angebotAnzahl === 1 && kurseNachher.join(',') === 'k-eng,k-manuell,k-mat' && reloadOk && s.seitenfehler.length === 0;
        return { ok, soll: 'Alte Vorschau nach WebUntis-Abgleich wird vollständig mit Hinweis auf erneute Prüfung abgewiesen und erzeugt keine Mitgliedschaft im manuellen Kurs; frische Vorschau weist Nina als bestehende Person aus, bietet genau den fehlenden manuellen Kurs an, bewusste Aufnahme speichert und bleibt nach Neuladen erhalten', ist: { initial: { altText: /Nina Parallel/.test(textAlt), chips: altChips }, nachSync: { nina: nina ? { id: nina.id, untisId: nina.untisId } : null, kurse: kurseVorher }, alterVersuch: { hinweis: fehlerText, unveraendert: nachAltVersuch === vorVersuch, manuellVorFrisch, altNochDa: /Nina Parallel/.test(altTextNochDa) }, frisch: { bestehend: /1 schon in L\.E\.O\./.test(textFrisch), angebote: angebotAnzahl, kurseNachher }, reloadOk, seitenfehler: s.seitenfehler } };
      } finally { await s.close(); }
    });

    await fall('B-2G-05', 'Browser G2: freie WebUntis-Nummer bleibt nach anderePerson über drei Importe, Neuladen und Wiederholung gebunden', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor(); await (await dateiKarte(p)).waitFor();
        const inhalt = await dateiTextFuer(dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', id: '7777' }));
        const laeufe: any[] = [];
        for (let runde = 0; runde < 3; runde++) {
          await upload(p, { name: 'lara7777.csv', inhalt });
          const box = p.locator('.konflikt[role=group][aria-label="Person prüfen"]');
          if (runde === 0) {
            await box.waitFor({ timeout: 6000 });
            await box.getByRole('button', { name: 'Als andere Person anlegen' }).click();
          } else {
            if (await box.count()) throw new Error('Unerwarteter Konflikt in Runde ' + (runde + 1));
          }
          await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).click();
          if (runde === 0) await box.waitFor({ state: 'detached' });
          await warteGespeichert(p);
          const dd = await zustand(p);
          const laras = dd.schueler.filter((x: any) => x.vorname === 'Lara' && x.nachname === 'Probe').map((x: any) => ({ id: x.id, untisId: x.untisId ?? null }));
          laeufe.push({ runde: runde + 1, anzahl: laras.length, laras, notiz: dd.notizen.filter((n: any) => n.schuelerId === 'p-lara').length });
          await neuLaden(p); await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
          await (await dateiKarte(p)).waitFor();
        }
        const ddEnd = await zustand(p);
        const larasEnd = ddEnd.schueler.filter((x: any) => x.vorname === 'Lara' && x.nachname === 'Probe');
        const genauZwei = larasEnd.length === 2 && larasEnd.filter((x: any) => x.untisId === 7777).length === 1 && larasEnd.find((x: any) => x.id === 'p-lara')?.lusd === 'L-5101' && ddEnd.notizen.filter((n: any) => n.schuelerId === 'p-lara').length >= 1;
        const ok = laeufe.every((l) => l.anzahl === 2) && genauZwei && s.seitenfehler.length === 0;
        return { ok, soll: 'Nach anderePerson mit freier WebUntis-Nummer 7777 bleibt es bei drei Importen mit Speichern, Neuladen und Wiederholung bei genau zwei Lara-Probe-Personen; die Nummer 7777 ist an genau eine neue Person gebunden, die bestehende Person und ihre Notiz bleiben unverändert', ist: { laeufe, ende: { anzahl: larasEnd.length, laras: larasEnd.map((x: any) => ({ id: x.id, untisId: x.untisId ?? null, lusd: x.lusd ?? null })), notizAlt: ddEnd.notizen.filter((n: any) => n.schuelerId === 'p-lara').length }, seitenfehler: s.seitenfehler } };
      } finally { await s.close(); }
    });

    await fall('B-2G-06', 'Browser G6: drei Dateien ohne Widerspruch behalten alle Kurszuweisungen bei einer Person über Speichern und Neuladen', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor(); await (await dateiKarte(p)).waitFor();
        const inhalt = await dateiTextFuer(dateiZeile({ Nachname: 'DreiW', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1', Lusd: 'L-ASSIGN', Schulmail: 'lea.assign@osz-lus.de' }));
        await upload(p, { name: 'a.csv', inhalt }, { name: 'b.csv', inhalt }, { name: 'c.csv', inhalt });
        const text = await (await dateiKarte(p)).innerText();
        const alertCount = await (await dateiKarte(p)).locator('.detail[role=alert]').count();
        await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).click();
        await p.waitForTimeout(400); await warteGespeichert(p);
        const d2 = await zustand(p);
        const lea = d2.schueler.filter((x: any) => x.vorname === 'Lea' && x.nachname === 'DreiW');
        const kurse = lea[0] ? d2.kurse.filter((k: any) => k.schueler.includes(lea[0].id)).map((k: any) => k.id).sort() : [];
        await neuLaden(p); await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor(); await (await dateiKarte(p)).waitFor();
        await upload(p, { name: 'a.csv', inhalt }, { name: 'b.csv', inhalt }, { name: 'c.csv', inhalt });
        const text2 = await (await dateiKarte(p)).innerText();
        await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).click();
        await p.waitForTimeout(400); await warteGespeichert(p);
        const d3 = await zustand(p);
        const lea3 = d3.schueler.filter((x: any) => x.vorname === 'Lea' && x.nachname === 'DreiW');
        const kurse3 = lea3[0] ? d3.kurse.filter((k: any) => k.schueler.includes(lea3[0].id)).map((k: any) => k.id).sort() : [];
        const ok = alertCount === 0 && lea.length === 1 && lea[0].lusd === 'L-ASSIGN' && kurse.join(',') === 'k-eng,k-manuell,k-mat' && /1 schon in L\.E\.O\./.test(text2) && lea3.length === 1 && kurse3.join(',') === 'k-eng,k-manuell,k-mat' && s.seitenfehler.length === 0;
        return { ok, soll: 'Drei gleiche Dateien derselben Person mit drei Kursen ergeben keine Konfliktsperre; nach einmaliger Übernahme gibt es genau eine Person mit allen drei Kurszuweisungen; nach Neuladen und erneuter Dateiauswahl bleiben eine Person und alle drei Kurse erhalten', ist: { erste: { alertCount, text: text.slice(0, 300), personen: lea.length, kurse }, nachReload: { textHatEins: /1 schon in L\.E\.O\./.test(text2), personen: lea3.length, kurse: kurse3 }, seitenfehler: s.seitenfehler } };
      } finally { await s.close(); }
    });
  } finally {
    await browser.close();
  }
}
