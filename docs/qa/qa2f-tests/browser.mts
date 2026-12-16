// QA 2F: echte Browserablaeufe F2 in Chromium gegen die gebaute Test-App.
// Keine echten Daten, keine Netzaufrufe (WebUntis und /abgleich werden lokal
// beantwortet), keine direkten App-Zustaende als Ersatz fuer Nutzereingaben.
// Aufruf:
//   VITE_LEO_TESTHAKEN=1 LEO_AUSGABE=build-test vite build   (in app/)
//   TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2f-tests/browser.mts --seed 20261216 --ausgabe /tmp/qa2f-browser
// Optional: LEO_CHROMIUM=/pfad/zum/chrome, LEO_BUILD=build-test
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { basisDaten, kopie, dateiText, dateiZeile, personFakten, KURSE, HALBJAHR_VON, HALBJAHR_BIS, HEUTE } from './welt.mts';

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
const ausgabe = arg('ausgabe', mkdtempSync(path.join(tmpdir(), 'qa2f-browser-')));
mkdirSync(ausgabe, { recursive: true });
const jsonl = path.join(ausgabe, 'browser-faelle.jsonl');
writeFileSync(jsonl, '');
const tmp = mkdtempSync(path.join(tmpdir(), 'qa2f-browser-dateien-'));
let stand = 'unbekannt';
try { stand = require('node:child_process').execFileSync('git', ['rev-parse', 'HEAD'], { cwd: WURZEL, encoding: 'utf8' }).trim(); } catch { /* ohne git */ }

const FALL_IDS = ['B-F2-01', 'B-F2-02', 'B-F2-03', 'B-F2-04', 'B-F2-05', 'B-F2-06', 'B-F2-07', 'B-F2-08', 'B-F2-09', 'B-F2-10', 'B-F2-11', 'B-F2-12', 'B-F2-13', 'B-F2-14', 'B-F2-15'];
let browser = null;
const fehlerAnzahl = { wert: 0 };

function ablegen(e) {
  const kopieE = { gruppe: 'F2', methode: 'browser', stand, seed, ...e };
  writeFileSync(jsonl, JSON.stringify(kopieE) + '\n', { flag: 'a' });
  const zeichen = kopieE.status === 'bestanden' ? 'OK      ' : kopieE.status === 'Fehler' ? 'FEHLER  ' : kopieE.status === 'nicht ausführbar' ? 'N/A     ' : 'OFFEN   ';
  console.log(`${zeichen}[${kopieE.id}] ${kopieE.titel}${kopieE.status === 'bestanden' ? '' : ` | soll=${String(kopieE.soll).slice(0, 110)} | ist=${String(kopieE.ist).slice(0, 260)}`}`);
}
function befehl(id) {
  return `TZ=Europe/Berlin LEO_CHROMIUM=<chrome> node --experimental-strip-types docs/qa/qa2f-tests/browser.mts --seed ${seed} --fall ${id}`;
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

const start = Date.now();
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
    await fall('B-F2-01', 'Browser: vollstaendiger Ablauf Datei -> WebUntis -> Datei mit Speichern, Neuladen und Oberflaechenpruefung', async () => {
      const d = basisDaten(); const web = webStandard();
      const s = await starte(d, web); let p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor(); await (await dateiKarte(p)).waitFor();
        await upload(p, { name: 'nina.csv', inhalt: await dateiTextFuer(dateiZeile({ Nachname: 'Neu', Vorname: 'Nina', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1', Lusd: 'L-NINA', Schulmail: 'nina.neu@osz-lus.de' })) });
        const text1 = await (await dateiKarte(p)).innerText();
        const kartenText1 = /Nina Neu/.test(text1) && /1 Schüler fehlt/.test(text1);
        await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).click();
        await warteGespeichert(p);
        const n1 = (await zustand(p)).schueler.find((x: any) => x.nachname === 'Neu' && x.vorname === 'Nina');
        // WebUntis kennt Nina jetzt
        web.students.push({ id: 5600, foreName: 'Nina', longName: 'Neu', gender: 'female', birthDate: 20080605, klasseId: 61, nta: '' });
        await sync(p); await warteGespeichert(p);
        const konfliktDa = await p.locator('[data-untis-konflikt]').count();
        const d2 = await zustand(p); const n2 = d2.schueler.filter((x: any) => x.vorname === 'Nina' && x.nachname === 'Neu');
        // Datei 2: Lara-Mail korrigieren
        await upload(p, { name: 'lara.csv', inhalt: await dateiTextFuer(dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'lara.zwei@osz-lus.de' })) });
        const text2 = await (await dateiKarte(p)).innerText();
        const vorschau2 = /1 schon in L\.E\.O\./.test(text2) && /Lara Probe/.test(text2);
        await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).click();
        await warteGespeichert(p);
        const d3 = await zustand(p); const fLara = personFakten(d3, 'p-lara'); const fLina = personFakten(d3, 'p-lina');
        await neuLaden(p);
        const d4 = await zustand(p);
        await p.goto(BASIS + '/schueler/p-lara'); await p.getByRole('heading', { name: /Lara|Probe/ }).first().waitFor({ timeout: 8000 }).catch(() => {}); await p.waitForTimeout(200);
        const seite = await p.locator('body').innerText();
        const eingabeWerte = await p.locator('input').evaluateAll((els: any[]) => els.map((x) => x.value));
        const ok = kartenText1 && !!n1 && n1.id === 'l-L-NINA' && n1.lusd === 'L-NINA' && n1.herkunft === 'datei' && konfliktDa === 0 &&
          n2.length === 1 && n2[0].id === 'l-L-NINA' && n2[0].untisId === 5600 && n2[0].lusd === 'L-NINA' &&
          fLara.mail === 'lara.zwei@osz-lus.de' && fLara.id === 'p-lara' && fLara.untisId === 5101 && fLara.notizen.join() === 'n-lara' && fLara.noten.length === 3 && fLara.sitzplaetze.includes('k-eng:1') &&
          fLina.mail === 'lina.probe@osz-lus.de' && fLina.notizen.join() === 'n-lina' &&
          JSON.stringify(personFakten(d4, 'p-lara')) === JSON.stringify(fLara) && JSON.stringify(personFakten(d4, 'l-L-NINA')) === JSON.stringify(personFakten(d3, 'l-L-NINA')) &&
          /Lara Probe/.test(seite) && eingabeWerte.includes('lara.zwei@osz-lus.de') && s.seitenfehler.length === 0;
        return { ok, soll: 'Datei legt Nina an, WebUntis ordnet Nina ohne Konflikt zu (ID 5600, LUSD erhalten), zweite Datei aktualisiert Laras Mail; Speichern+Neuladen erhalten alle Werte, Bestand und Oberflaeche zeigen sie', ist: { ersteKarte: kartenText1, ninaErst: n1 ? { id: n1.id, lusd: n1.lusd, herkunft: n1.herkunft } : null, konfliktNachSync: konfliktDa, ninaNachSync: n2.map((x: any) => ({ id: x.id, untisId: x.untisId ?? null, lusd: x.lusd ?? null })), vorschau2, lara: { mail: fLara.mail, notiz: fLara.notizen, noten: fLara.noten.length }, nachNeuladenGleich: JSON.stringify(personFakten(d4, 'p-lara')) === JSON.stringify(fLara), seite: { laraName: /Lara Probe/.test(seite), mailSichtbar: eingabeWerte.includes('lara.zwei@osz-lus.de') }, seitenfehler: s.seitenfehler }, minimal: 'Datei Nina (L-NINA) -> WebUntis mit 5600 Nina -> Datei Lara Mail aendern; speichern, neu laden.' };
      } finally { await s.close(); }
    });

    await fall('B-F2-02', 'Browser: umgekehrter Ablauf WebUntis -> Datei -> WebUntis', async () => {
      const d = basisDaten(); const web = webStandard();
      web.students.push({ id: 5601, foreName: 'Omar', longName: 'Test', gender: 'male', birthDate: 20080909, klasseId: 61, nta: '' });
      const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        await sync(p); await warteGespeichert(p);
        const d1 = await zustand(p); const omar1 = d1.schueler.filter((x: any) => x.vorname === 'Omar' && x.nachname === 'Test');
        await upload(p, { name: 'omar.csv', inhalt: await dateiTextFuer(dateiZeile({ Nachname: 'Test', Vorname: 'Omar', Geburtsdatum: '09.09.2008', Klasse: 'KBM 26-1', Lusd: 'L-OMAR', Schulmail: 'omar.test@osz-lus.de' })) });
        const text = await (await dateiKarte(p)).innerText();
        await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).click(); await warteGespeichert(p);
        const d2 = await zustand(p); const omar2 = d2.schueler.filter((x: any) => x.vorname === 'Omar' && x.nachname === 'Test');
        await sync(p); await warteGespeichert(p);
        const d3 = await zustand(p); const omar3 = d3.schueler.filter((x: any) => x.vorname === 'Omar' && x.nachname === 'Test');
        await neuLaden(p); const d4 = await zustand(p);
        const f = omar3[0] ? personFakten(d3, omar3[0].id) : null;
        const ok = omar1.length === 1 && omar1[0].id === 'u5601' && omar1[0].untisId === 5601 && omar1[0].lusd === undefined &&
          /1 schon in L\.E\.O\./.test(text) && omar2.length === 1 && omar2[0].id === 'u5601' && omar2[0].lusd === 'L-OMAR' && omar2[0].mailDienst === 'omar.test@osz-lus.de' &&
          omar3.length === 1 && omar3[0].id === 'u5601' && omar3[0].untisId === 5601 && omar3[0].lusd === 'L-OMAR' && !!f && f.kurse.includes('k-eng') && f.kurse.includes('k-mat') &&
          JSON.stringify(personFakten(d4, 'u5601')) === JSON.stringify(f) && d4.schueler.length === 7 && s.seitenfehler.length === 0;
        return { ok, soll: 'WebUntis legt Omar u5601 an; Datei ergaenzt LUSD und Mail an derselben Person; zweiter WebUntis-Abgleich erzeugt weder Konflikt noch Doppelperson; Neuladen erhaelt alles', ist: { erst: omar1.map((x: any) => ({ id: x.id, untisId: x.untisId ?? null, lusd: x.lusd ?? null })), dateiText: { treffer: /1 schon in L\.E\.O\./.test(text) }, nachDatei: omar2.map((x: any) => ({ id: x.id, lusd: x.lusd ?? null, mail: x.mailDienst })), nachZweitemSync: omar3.map((x: any) => ({ id: x.id, untisId: x.untisId ?? null, lusd: x.lusd ?? null })), nachNeuladenGleich: omar3[0] ? JSON.stringify(personFakten(d4, omar3[0].id)) === JSON.stringify(f) : false, anzahl: d4.schueler.length, seitenfehler: s.seitenfehler }, minimal: 'WebUntis 5601 Omar Test -> Datei Omar mit L-OMAR -> WebUntis erneut.' };
      } finally { await s.close(); }
    });

    await fall('B-F2-03', 'Browser: WebUntis-Konflikt zeigt beide Personen, Sperre ohne Entscheidung, nur Vorname bestaetigen, Neuladen', async () => {
      const d = basisDaten(); const web = webStandard();
      web.students = web.students.map((x: any) => x.id === 5101 ? { ...x, foreName: 'Larissa', birthDate: 20080506 } : x);
      const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        await sync(p);
        const box = p.locator('[data-untis-konflikt="5101"]'); await box.waitFor({ timeout: 8000 });
        const karte = p.locator('section.karte', { hasText: 'Personen prüfen · Abgleich gestoppt' });
        const text = await karte.innerText();
        const ohneEntscheidung = await p.getByRole('button', { name: 'Mit Entscheidungen übernehmen' }).isDisabled();
        const skipDisabled = await box.getByRole('button', { name: 'Überspringen' }).isDisabled();
        await box.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
        // Nur Vorname anhaken: alle anderen Kandidatenfelder abwaehlen.
        for (const feld of ['Nachname', 'Geburtsdatum', 'Geschlecht', 'Klasse', 'Nachteilsausgleich']) {
          const cb = box.locator('label', { hasText: feld }).locator('input[type=checkbox]');
          if (await cb.count()) await cb.uncheck();
        }
        await p.getByRole('button', { name: 'Mit Entscheidungen übernehmen' }).click();
        await box.waitFor({ state: 'detached', timeout: 15000 }); await warteGespeichert(p);
        const d2 = await zustand(p); const f = personFakten(d2, 'p-lara');
        await neuLaden(p); const d3 = await zustand(p); const f3 = personFakten(d3, 'p-lara');
        await p.goto(BASIS + '/schueler/p-lara'); await p.waitForTimeout(300);
        const seite = await p.locator('body').innerText();
        const eingaben = await p.locator('input').evaluateAll((els: any[]) => els.map((x) => x.value));
        const ok = /Larissa Probe/.test(text) && /Lara Probe/.test(text) && /Abweichend/.test(text) && /WebUntis-Nummer: 5101/.test(text) && /Bestand: 3 Noten · 1 Notiz · 1 Fehlzeit/.test(text) &&
          ohneEntscheidung && skipDisabled && f.vorname === 'Larissa' && f.nachname === 'Probe' && f.geburt === '2008-03-04' && f.geschlecht === 'w' && f.klasse === 'KBM 26-1' && f.mail === 'lara.probe@osz-lus.de' && f.nta === 'Zeitverlängerung 25 %' && f.untisId === 5101 && f.lusd === 'L-5101' &&
          JSON.stringify(f.notizen) === JSON.stringify(['n-lara']) && f.noten.length === 3 && f.sitzplaetze.includes('k-eng:1') &&
          JSON.stringify(f3) === JSON.stringify(f) && /Larissa Probe/.test(seite) && eingaben.includes('lara.probe@osz-lus.de') && s.seitenfehler.length === 0;
        return { ok, soll: 'Konfliktkarte zeigt WebUntis-Zeile und bestehende Person mit Bestand/Abweichung; Uebernehmen und Ueberspringen sind ohne Entscheidung gesperrt; Bestaetigen nur mit Feld Vorname aendert Vorname zu Larissa, laesst Geburtsdatum (2008-03-04), Name, Geschlecht, Klasse, Mail, NTA, Noten/Notiz/Sitzplatz unveraendert; Neuladen und Oberflaeche zeigen Larissa', ist: { karte: { beideNamen: /Larissa Probe/.test(text) && /Lara Probe/.test(text), abweichend: /Abweichend/.test(text), bestand: /Bestand: 3 Noten · 1 Notiz · 1 Fehlzeit/.test(text) }, ohneEntscheidungGesperrt: ohneEntscheidung, ueberspringenGesperrt: skipDisabled, nachBestaetigung: { vorname: f.vorname, nachname: f.nachname, geburt: f.geburt, geschlecht: f.geschlecht, klasse: f.klasse, mail: f.mail, nta: f.nta, notiz: f.notizen, noten: f.noten.length, sitzplatz: f.sitzplaetze }, nachNeuladenGleich: JSON.stringify(f3) === JSON.stringify(f), seite: { larissa: /Larissa Probe/.test(seite), mail: eingaben.includes('lara.probe@osz-lus.de') }, seitenfehler: s.seitenfehler }, minimal: 'Lokale Lara 2008-03-04 mit Bestand; WebUntis 5101 Larissa Probe 2008-05-06; nur Vorname bestaetigen.' };
      } finally { await s.close(); }
    });

    await fall('B-F2-04', 'Browser: Datei-Konflikt mit zwei Kandidaten - Auswahl erforderlich, nur Mail bestaetigen, Neuladen', async () => {
      const d = basisDaten();
      const lea1 = { id: 'p-lea1', vorname: 'Lea', nachname: 'Wagner', geburt: '2008-08-08', geschlecht: 'w', mailDienst: 'lea.eins@osz-lus.de', nta: '', klasse: 'KBM 26-1', klasseSicher: true, herkunft: 'datei' };
      const lea2 = { id: 'p-lea2', vorname: 'Lea', nachname: 'Wagner', geburt: '2008-08-08', geschlecht: 'w', mailDienst: 'lea.zwei@osz-lus.de', nta: '', klasse: 'KBM 26-1', klasseSicher: true, herkunft: 'datei' };
      d.schueler.push(lea1, lea2); d.kurse.find((k: any) => k.id === KURSE.eng).schueler.push('p-lea1', 'p-lea2'); d.notizen.push({ id: 'n-lea1', schuelerId: 'p-lea1', datum: '2026-11-10', text: 'Lea eins' });
      const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        await upload(p, { name: 'lea.csv', inhalt: await dateiTextFuer(dateiZeile({ Nachname: 'Wagner', Vorname: 'Lea', Geburtsdatum: '08.08.2008', Klasse: 'KBM 26-1', Lusd: 'L-NEU', Schulmail: 'lea.neu@osz-lus.de' })) });
        const box = p.locator('.konflikt[role=group][aria-label="Person prüfen"]'); await box.waitFor({ timeout: 6000 });
        const text = await box.innerText();
        const kandidaten = await box.locator('.bestehend').count();
        const uebernehmen = await dateiKarte(p).then((k: any) => k.getByRole('button', { name: /^Übernehmen/ }));
        const vorAuswahlDisabled = await uebernehmen.isDisabled();
        await box.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
        const selectAnzahl = await box.locator('select').count();
        const nachBestaetigenDisabled = await uebernehmen.isDisabled();
        const select = box.locator('select');
        await select.selectOption('p-lea2');
        for (const feld of ['Vorname', 'Nachname', 'Geburtsdatum', 'Klasse', 'Nachteilsausgleich', 'Geschlecht']) {
          const cb = box.locator('label', { hasText: feld }).locator('input[type=checkbox]');
          if (await cb.count()) await cb.uncheck();
        }
        const nachAuswahlDisabled = await uebernehmen.isDisabled();
        await uebernehmen.click(); await box.waitFor({ state: 'detached' }); await warteGespeichert(p);
        const d2 = await zustand(p); const f1 = personFakten(d2, 'p-lea1'), f2 = personFakten(d2, 'p-lea2');
        await neuLaden(p); const d3 = await zustand(p);
        const ok = kandidaten === 2 && selectAnzahl === 1 && vorAuswahlDisabled && nachBestaetigenDisabled && !nachAuswahlDisabled &&
          f1.mail === 'lea.eins@osz-lus.de' && f1.notizen.join() === 'n-lea1' && f2.mail === 'lea.neu@osz-lus.de' && f2.id === 'p-lea2' && f2.notizen.length === 0 &&
          d2.schueler.filter((x: any) => x.nachname === 'Wagner').length === 2 && JSON.stringify(personFakten(d3, 'p-lea2')) === JSON.stringify(f2) && s.seitenfehler.length === 0;
        return { ok, soll: 'Konflikt mit zwei Lea Wagner zeigt beide Kandidaten und eine Auswahl; ohne Auswahl bleibt Uebernehmen gesperrt; Bestaetigen mit Auswahl p-lea2 und nur Feld Mail aktualisiert p-lea2 (lea.neu@), p-lea1 mit Notiz bleibt unveraendert; keine dritte Person; Neuladen erhaelt p-lea2', ist: { textHatBeide: /Lea Wagner/.test(text), kandidaten, selectAnzahl, vorAuswahlDisabled, nachBestaetigenDisabled, nachAuswahlDisabled, lea1: { mail: f1.mail, notiz: f1.notizen }, lea2: { mail: f2.mail, id: f2.id, notiz: f2.notizen }, anzahlWagner: d2.schueler.filter((x: any) => x.nachname === 'Wagner').length, nachNeuladenGleich: JSON.stringify(personFakten(d3, 'p-lea2')) === JSON.stringify(f2), seitenfehler: s.seitenfehler }, minimal: 'Zwei Lea Wagner (p-lea1 mit Notiz, p-lea2); Datei Lea Wagner 08.08.2008 L-NEU lea.neu@; Kandidat p-lea2 waehlen, nur Mail bestaetigen.' };
      } finally { await s.close(); }
    });

    await fall('B-F2-05', 'Browser: Als andere Person anlegen mit freier WebUntis-Nummer - Wiederholung legt doppelte Person an', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        const inhalt = await dateiTextFuer(dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '04.03.2008', Klasse: 'KBM 26-1', id: '7777' }));
        const durchlauf = async () => {
          await upload(p, { name: 'lara7777.csv', inhalt });
          const box = p.locator('.konflikt[role=group][aria-label="Person prüfen"]'); await box.waitFor({ timeout: 6000 });
          await box.getByRole('button', { name: 'Als andere Person anlegen' }).click();
          const k = await dateiKarte(p); await k.getByRole('button', { name: /^Übernehmen/ }).click();
          await box.waitFor({ state: 'detached' }); await warteGespeichert(p);
          const dd = await zustand(p);
          return dd.schueler.filter((x: any) => x.vorname === 'Lara' && x.nachname === 'Probe').map((x: any) => ({ id: x.id, untisId: x.untisId ?? null }));
        };
        const nach1 = await durchlauf(); const nach2 = await durchlauf();
        await neuLaden(p);
        const nachReload = (await zustand(p)).schueler.filter((x: any) => x.vorname === 'Lara' && x.nachname === 'Probe').map((x: any) => ({ id: x.id, untisId: x.untisId ?? null }));
        const ok = nach1.length === 2 && nach2.length === 2 && nachReload.length === 2 && nach2.filter((x: any) => x.untisId === 7777).length === 1;
        return { ok, soll: 'Nach "Als andere Person anlegen" mit freier WebUntis-Nummer 7777 muss derselbe Import beim Wiederholen die neue Person erkennen und darf keine weitere Person anlegen; die Kennung 7777 muss an der neuen Person gebunden sein; nach Neuladen duerfen keine zusaetzlichen Personen entstehen', ist: { nachErstem: nach1, nachZweitem: nach2, nachNeuladen: nachReload, aktuelleAnzahl: nach2.length }, auswirkung: 'Doppelte Person nach erneutem Import: jede Wiederholung legt eine weitere Lara Probe an, weil die freie WebUntis-Nummer nicht an der neuen Datei-Person gespeichert wird. Die Dubletten bleiben nach dem Neuladen erhalten.', minimal: 'Bestehend p-lara (5101); Datei id 7777 Lara Probe 2008-03-04; zweimal anderePerson bestaetigen.' };
      } finally { await s.close(); }
    });

    await fall('B-F2-06', 'Browser: Konfliktzeile ueberspringen, gueltige Zeile uebernehmen und Bestand pruefen', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        const inhalt = await dateiTextFuer(
          dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101' }),
          dateiZeile({ Nachname: 'Probe', Vorname: 'Lina', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5102', Schulmail: 'lina.neu@osz-lus.de', id: '5102' })
        );
        await upload(p, { name: 'zwei.csv', inhalt });
        const box = p.locator('.konflikt[role=group][aria-label="Person prüfen"]'); await box.waitFor({ timeout: 6000 });
        const ktext = await (await dateiKarte(p)).innerText();
        await box.getByRole('button', { name: 'Diese Zeile überspringen' }).click();
        const k = await dateiKarte(p); await k.getByRole('button', { name: /^Übernehmen/ }).click();
        await box.waitFor({ state: 'detached' }); await warteGespeichert(p);
        const d2 = await zustand(p); const fLara = personFakten(d2, 'p-lara'), fLina = personFakten(d2, 'p-lina');
        const ok = /1 schon in L\.E\.O\./.test(ktext) && /Lara/.test(ktext) && fLara.geburt === '2008-03-04' && fLara.mail === 'lara.probe@osz-lus.de' && fLara.notizen.join() === 'n-lara' && fLina.mail === 'lina.neu@osz-lus.de' && fLina.id === 'p-lina' && d2.schueler.length === 6;
        return { ok, soll: 'Konfliktzeile Lara ueberspringen, gueltige Lina-Zeile uebernehmen: sichtbare Vorschau zaehlt den Treffer und zeigt den Konflikt; Lara bleibt vollstaendig unveraendert, Lina-Mail aktualisiert, keine neue Person', ist: { vorschauText: { trefferGezaehlt: /1 schon in L\.E\.O\./.test(ktext), laraSichtbar: /Lara/.test(ktext) }, lara: { geburt: fLara.geburt, mail: fLara.mail, notiz: fLara.notizen }, lina: { id: fLina.id, mail: fLina.mail }, anzahl: d2.schueler.length, seitenfehler: s.seitenfehler } };
      } finally { await s.close(); }
    });

    await fall('B-F2-07', 'Browser: Verwerfen und Escape verwerfen eine offene Dateivorschau ohne Uebernahme', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        const inhalt = await dateiTextFuer(dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'lara.escape@osz-lus.de' }));
        const vor = JSON.stringify(await zustand(p));
        await upload(p, { name: 'conflict.csv', inhalt });
        const box = p.locator('.konflikt[role=group][aria-label="Person prüfen"]'); await box.waitFor({ timeout: 6000 });
        await (await dateiKarte(p)).getByRole('button', { name: 'Verwerfen' }).click();
        const nachVerwerfen = await box.count() === 0 && JSON.stringify(await zustand(p)) === vor;
        await upload(p, { name: 'conflict.csv', inhalt });
        await box.waitFor({ timeout: 6000 });
        await p.keyboard.press('Escape'); await p.waitForTimeout(150);
        const nachEscape = await box.count() === 0 && JSON.stringify(await zustand(p)) === vor;
        const ok = nachVerwerfen && nachEscape && s.seitenfehler.length === 0;
        return { ok, soll: 'Verwerfen schliesst die Konfliktvorschau und laesst den Bestand vollstaendig gleich; erneutes Laden und Escape verwerfen ebenso ohne Uebernahme', ist: { nachVerwerfen, nachEscape, seitenfehler: s.seitenfehler } };
      } finally { await s.close(); }
    });

    await fall('B-F2-08', 'Browser: Doppelklick auf Uebernehmen erzeugt keine doppelte Wirkung', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        await upload(p, { name: 'lina.csv', inhalt: await dateiTextFuer(dateiZeile({ Nachname: 'Probe', Vorname: 'Lina', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5102', Schulmail: 'lina.doppel@osz-lus.de' })) });
        const k = await dateiKarte(p);
        const knopf = k.getByRole('button', { name: /^Übernehmen/ });
        await knopf.dblclick({ delay: 30 }).catch(() => {});
        await p.waitForTimeout(500); await warteGespeichert(p);
        const d2 = await zustand(p); const f = personFakten(d2, 'p-lina');
        const ok = f.mail === 'lina.doppel@osz-lus.de' && f.id === 'p-lina' && d2.schueler.length === 6 && d2.fehlzeiten.length === 2 && d2.notizen.length === 4 && s.seitenfehler.length === 0;
        return { ok, soll: 'Schneller Doppelklick auf Uebernehmen wendet die Datei nur einmal an: Lina-Mail geaendert, genau eine Person p-lina, keine doppelten Eintraege oder Fehlermeldung', ist: { lina: { id: f.id, mail: f.mail }, schueler: d2.schueler.length, fehlzeiten: d2.fehlzeiten.length, notizen: d2.notizen.length, seitenfehler: s.seitenfehler } };
      } finally { await s.close(); }
    });

    await fall('B-F2-09', 'Browser: Datei ersetzen nach getroffener Entscheidung - alte Entscheidung gilt nicht weiter', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        await upload(p, { name: 'a.csv', inhalt: await dateiTextFuer(dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'lara.a@osz-lus.de' })) });
        const box = p.locator('.konflikt[role=group][aria-label="Person prüfen"]'); await box.waitFor({ timeout: 6000 });
        await box.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
        await upload(p, { name: 'b.csv', inhalt: await dateiTextFuer(dateiZeile({ Nachname: 'Probe', Vorname: 'Lina', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5102', Schulmail: 'lina.b@osz-lus.de' })) });
        const text = await (await dateiKarte(p)).innerText();
        const boxWeg = await box.count() === 0;
        const uebernehmen = (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ });
        const enabled = !(await uebernehmen.isDisabled());
        await uebernehmen.click(); await p.waitForTimeout(400); await warteGespeichert(p);
        const d2 = await zustand(p); const fLara = personFakten(d2, 'p-lara'), fLina = personFakten(d2, 'p-lina');
        const ok = boxWeg && /1 schon in L\.E\.O\./.test(text) && enabled && fLara.geburt === '2008-03-04' && fLara.mail === 'lara.probe@osz-lus.de' && fLina.mail === 'lina.b@osz-lus.de' && d2.schueler.length === 6;
        return { ok, soll: 'Nach Entscheidung fuer Lara wird eine neue Datei geladen: die Konfliktansicht verschwindet, die alte Lara-Entscheidung wird nicht angewendet (Lara unveraendert), die neue Datei aktualisiert nur Lina', ist: { konfliktboxWeg: boxWeg, neueDateiErkannt: /1 schon in L\.E\.O\./.test(text), uebernehmenAktiv: enabled, lara: { geburt: fLara.geburt, mail: fLara.mail }, lina: { mail: fLina.mail }, anzahl: d2.schueler.length } };
      } finally { await s.close(); }
    });

    await fall('B-F2-10', 'Browser: Kursauswahl (Chip) aendern nach Entscheidung setzt Konfliktentscheidung zurueck', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        const inhalt = await dateiTextFuer(
          dateiZeile({ Nachname: 'Probe', Vorname: 'Lara', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101' }),
          dateiZeile({ Nachname: 'Neu', Vorname: 'Nina', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1', Schulmail: 'nina.neu@osz-lus.de' })
        );
        await upload(p, { name: 'zwei.csv', inhalt });
        const box = p.locator('.konflikt[role=group][aria-label="Person prüfen"]'); await box.waitFor({ timeout: 6000 });
        await box.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
        const uebernehmen = (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ });
        const vorChipAktiv = !(await uebernehmen.isDisabled());
        const chips = (await dateiKarte(p)).locator('.chips button', { hasText: 'Nina Neu' });
        const chipAnzahl = await chips.count();
        await chips.first().click(); await p.waitForTimeout(150);
        const nachChipDisabled = await uebernehmen.isDisabled();
        const text = await box.innerText();
        const ok = vorChipAktiv && chipAnzahl >= 1 && nachChipDisabled && /Noch keine Entscheidung/.test(text);
        return { ok, soll: 'Nach Entscheidung fuer die Konfliktzeile und Aenderung der Kursauswahl (Chip Nina Neu abwaehlen) darf die alte Entscheidung nicht weiter gelten: Uebernehmen ist wieder gesperrt, Konfliktzeile zeigt keine Entscheidung', ist: { uebernehmenVorChipAktiv: vorChipAktiv, chipAnzahl, uebernehmenNachChipGesperrt: nachChipDisabled, konfliktTextOhneEntscheidung: /Noch keine Entscheidung/.test(text), textAuszug: text.slice(0, 300) }, minimal: 'Datei mit Konflikt Lara + neuem Nina; Lara bestaetigen; dann Nina-Chip abwaehlen.' };
      } finally { await s.close(); }
    });

    await fall('B-F2-11', 'Browser: weiterer WebUntis-Abgleich aendert Kandidat - alte Dateientscheidung wird als veraltet abgelehnt', async () => {
      const d = basisDaten(); const web = webStandard();
      // WebUntis liefert fuer Lara einen Nachteilsausgleich; das aendert den Kandidaten nach der Dateivorschau.
      const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        await upload(p, { name: 'lara.csv', inhalt: await dateiTextFuer(dateiZeile({ Nachname: 'Probe', Vorname: 'Larissa', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101', Schulmail: 'lara.neu2@osz-lus.de' })) });
        const box = p.locator('.konflikt[role=group][aria-label="Person prüfen"]'); await box.waitFor({ timeout: 6000 });
        await box.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
        // Zwischenzeitlicher WebUntis-Abgleich mit neuem NTA in der Stammdatenliste.
        web.students = web.students.map((x: any) => x.id === 5101 ? { ...x, nta: 'Ja' } : x);
        await sync(p); await warteGespeichert(p);
        const dVor = await zustand(p); const ntaDa = dVor.schueler.find((x: any) => x.id === 'p-lara').nta;
        const uebernehmen = (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ });
        await uebernehmen.click(); await p.waitForTimeout(300);
        const alertText = await (await dateiKarte(p)).locator('[role=alert]').last().innerText().catch(() => '');
        const dNach = await zustand(p); const f = personFakten(dNach, 'p-lara');
        const ok = ntaDa === 'Nachteilsausgleich (laut WebUntis)' && /veraltet/i.test(alertText) && JSON.stringify(dNach) === JSON.stringify(dVor) && f.vorname === 'Lara' && f.geburt === '2008-03-04' && f.nota === undefined && f.nta === 'Nachteilsausgleich (laut WebUntis)';
        return { ok, soll: 'Aendert ein zwischenzeitlicher WebUntis-Abgleich den Kandidaten (hier NTA), wird die alte Dateientscheidung mit Meldung "Vorschau ist veraltet" abgelehnt und aendert nichts; die WebUntis-Aenderung bleibt erhalten', ist: { ntaNachSync: ntaDa, alert: alertText.slice(0, 240), zustandUnveraendert: JSON.stringify(dNach) === JSON.stringify(dVor), lara: { vorname: f.vorname, geburt: f.geburt, nta: f.nta } }, minimal: 'Datei-Konflikt Lara; danach WebUntis-Abgleich aendert NTA; alte Datei-Uebernahme -> veraltet.' };
      } finally { await s.close(); }
    });

    await fall('B-F2-12', 'Browser: letzter Datensatz ungueltig - kein Teilimport ohne Entscheidung, mit Ueberspringen nur gueltige Zeilen', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        const datei1 = await dateiTextFuer(dateiZeile({ Nachname: 'Eins', Vorname: 'Nora', Geburtsdatum: '01.02.2008', Klasse: 'KBM 26-1', Lusd: 'L-EINS' }));
        const datei2 = await dateiTextFuer(
          dateiZeile({ Nachname: 'Zwei', Vorname: 'Omar', Geburtsdatum: '02.03.2008', Klasse: 'KBM 26-1', Lusd: 'L-ZWEI' }),
          dateiZeile({ Nachname: 'Probe', Vorname: 'Lina', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5101', id: '5102' })
        );
        await upload(p, { name: 'eins.csv', inhalt: datei1 }, { name: 'zwei.csv', inhalt: datei2 });
        const box = p.locator('.konflikt[role=group][aria-label="Person prüfen"]'); await box.waitFor({ timeout: 6000 });
        const k = await dateiKarte(p);
        const uebernehmen = k.getByRole('button', { name: /^Übernehmen/ });
        const ohneEntscheidungGesperrt = await uebernehmen.isDisabled();
        // Bestaetigen versuchen (Kennungskonflikt -> muss abgewiesen werden, kein Teilimport)
        await box.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
        const select = box.locator('select');
        if (await select.count()) await select.selectOption('p-lara');
        await uebernehmen.click(); await p.waitForTimeout(250);
        const dNachVersuch = await zustand(p);
        const keinTeil = !dNachVersuch.schueler.some((x: any) => x.nachname === 'Eins' || x.nachname === 'Zwei') && dNachVersuch.schueler.length === 6;
        // Jetzt sauber ueberspringen und anwenden
        await k.getByRole('button', { name: 'Verwerfen' }).click();
        await upload(p, { name: 'eins.csv', inhalt: datei1 }, { name: 'zwei.csv', inhalt: datei2 });
        await box.waitFor({ timeout: 6000 });
        await box.getByRole('button', { name: 'Diese Zeile überspringen' }).click();
        await k.getByRole('button', { name: /^Übernehmen/ }).click(); await box.waitFor({ state: 'detached' }); await warteGespeichert(p);
        const d2 = await zustand(p); const namen = d2.schueler.map((x: any) => x.nachname);
        const ok = ohneEntscheidungGesperrt && keinTeil && namen.filter((n: string) => n === 'Eins').length === 1 && namen.filter((n: string) => n === 'Zwei').length === 1 && d2.schueler.length === 8 && personFakten(d2, 'p-lara').geburt === '2008-03-04' && personFakten(d2, 'p-lina').geburt === '2009-05-06';
        return { ok, soll: 'Letzte Zeile der zweiten Datei ist widerspruechlich: ohne Entscheidung ist Uebernehmen gesperrt; Bestaetigen des Kennungskonflikts wird abgewiesen und uebernimmt weder erste Datei noch gueltige Zeile; erst ausdrueckliches Ueberspringen legt Nora Eins und Omar Zwei an, Lara/Lina bleiben unveraendert', ist: { ohneEntscheidungGesperrt, keinTeilimportBeimBestaetigen: keinTeil, nachSkip: { anzahl: d2.schueler.length, eins: namen.filter((n: string) => n === 'Eins').length, zwei: namen.filter((n: string) => n === 'Zwei').length, laraGeburt: personFakten(d2, 'p-lara').geburt, linaGeburt: personFakten(d2, 'p-lina').geburt }, seitenfehler: s.seitenfehler }, minimal: 'Datei1 Nora Eins neu; Datei2 Omar Zwei neu + letzte Zeile id 5102 mit LUSD L-5101 (Kennungskonflikt).' };
      } finally { await s.close(); }
    });

    await fall('B-F2-13', 'Browser: drei widerspruechliche Dateien - alle drei Quellen und Felder sichtbar, Neuberechnung nach Abwahl', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        const kopf = async (mail: string, extra: any = {}) => dateiTextFuer(dateiZeile({ Nachname: 'DreiW', Vorname: 'Lea', Geburtsdatum: '05.06.2008', Klasse: 'KBM 26-1', Lusd: 'L-3W', Schulmail: mail, ...extra }));
        await upload(p, { name: 'a.csv', inhalt: await kopf('lea.a@osz-lus.de', { Geschlecht: 'w' }) }, { name: 'b.csv', inhalt: await kopf('lea.b@osz-lus.de', { Geschlecht: 'm' }) }, { name: 'c.csv', inhalt: await kopf('lea.c@osz-lus.de', { Geschlecht: 'w' }) });
        const box = (await dateiKarte(p)).locator('.detail[role=alert]', { hasText: 'Abweichende Angaben zur gleichen LUSD-Kennung' }); await box.waitFor({ timeout: 6000 });
        const text = await box.innerText();
        const vorDrei = ['a.csv', 'b.csv', 'c.csv', 'lea.a@osz-lus.de', 'lea.b@osz-lus.de', 'lea.c@osz-lus.de', '3 Dateien betroffen', 'Geschlecht'].every((x) => text.includes(x));
        const gesperrt = await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).isDisabled();
        const zeilenAnzahl = await box.locator('ul li').count();
        const chips = (await dateiKarte(p)).locator('.chips button', { hasText: 'Lea DreiW' });
        const chipAnzahl = await chips.count();
        // Erste Datei (drei Kurs-Chips) abwaehlen: alle Chips im Detailblock "Datei 1".
        const datei1Block = p.locator('div.detail', { has: p.locator('h3') }).first();
        const chipsDatei1 = await datei1Block.locator('.chips button').count();
        for (let i = 0; i < chipsDatei1; i++) {
          await datei1Block.locator('.chips button').nth(i).click(); await p.waitForTimeout(120);
        }
        const text2 = await (await dateiKarte(p)).locator('.detail[role=alert]', { hasText: 'Abweichende Angaben zur gleichen LUSD-Kennung' }).innerText().catch(() => '');
        const nachAbwahl = { aWeg: !text2.includes('lea.a@osz-lus.de'), bDa: text2.includes('lea.b@osz-lus.de'), cDa: text2.includes('lea.c@osz-lus.de'), zweiDateien: /2 Dateien betroffen/.test(text2), nochGesperrt: await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).isDisabled() };
        const ok = vorDrei && gesperrt && zeilenAnzahl >= 3 && nachAbwahl.aWeg && nachAbwahl.bDa && nachAbwahl.cDa && nachAbwahl.zweiDateien && nachAbwahl.nochGesperrt;
        return { ok, soll: 'Drei Dateien mit gleicher LUSD-Kennung und drei verschiedenen Mails/Geschlechtern: der Hinweis zeigt alle drei Dateien, Mails und das abweichende Feld Geschlecht und sperrt Uebernehmen. Nach Abwahl der ersten Datei verschwindet deren Mail, die verbleibenden Dateien 2 und 3 mit beiden Mails sind sichtbar, weiter gesperrt', ist: { vorAbwahl: { alleDreiSichtbar: vorDrei, gesperrt, listenZeilen: zeilenAnzahl, chips: chipAnzahl }, nachAbwahl, hinweis: 'Bei mehreren Kursen derselben Klasse erscheint jede Datei mehrfach in der Liste (hier ' + zeilenAnzahl + ' Zeilen fuer 3 Dateien x 3 Kurse).', seitenfehler: s.seitenfehler }, gegenprobe: 'F4-C16-20' };
      } finally { await s.close(); }
    });

    await fall('B-F2-14', 'Browser: WebUntis-Vollabgleich - Ueberspringen deaktiviert, Escape verwirft, Doppelklick ohne Doppelwirkung', async () => {
      const d = basisDaten(); const web = webStandard();
      web.students = web.students.map((x: any) => x.id === 5101 ? { ...x, foreName: 'Larissa', birthDate: 20080506 } : x);
      const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        await sync(p);
        const box = p.locator('[data-untis-konflikt="5101"]'); await box.waitFor({ timeout: 8000 });
        const skipDisabled = await box.getByRole('button', { name: 'Überspringen' }).isDisabled();
        const vor = JSON.stringify(await zustand(p));
        await p.keyboard.press('Escape'); await p.waitForTimeout(150);
        const escapeVerworfen = await p.locator('[data-untis-konflikt]').count() === 0 && JSON.stringify(await zustand(p)) === vor;
        await sync(p); await box.waitFor({ timeout: 8000 });
        await box.getByRole('button', { name: 'Als dieselbe Person bestätigen' }).click();
        const ueber = p.getByRole('button', { name: 'Mit Entscheidungen übernehmen' });
        await ueber.dblclick({ delay: 30 }).catch(() => {});
        await p.locator('[data-untis-konflikt]').waitFor({ state: 'detached', timeout: 15000 }).catch(() => {}); await warteGespeichert(p);
        const d2 = await zustand(p); const laras = d2.schueler.filter((x: any) => x.vorname === 'Larissa' || x.vorname === 'Lara');
        const f = personFakten(d2, 'p-lara');
        const ok = skipDisabled && escapeVerworfen && laras.length === 1 && f.vorname === 'Larissa' && f.geburt === '2008-05-06' && f.notizen.join() === 'n-lara' && f.noten.length === 3 && d2.schueler.length === 6 && s.seitenfehler.length === 0;
        return { ok, soll: 'Im WebUntis-Vollabgleich ist Ueberspringen deaktiviert; Escape verwirft den Import unveraendert; nach erneutem Abgleich und Doppelklick auf Uebernehmen wird die Person genau einmal aktualisiert (Larissa, Geburt 2008-05-06), keine Doppelperson, Bestand bleibt', ist: { ueberspringenDeaktiviert: skipDisabled, escapeVerworfen, nachDoppelklick: { anzahlLaras: laras.length, vorname: f.vorname, geburt: f.geburt, notiz: f.notizen, noten: f.noten.length, anzahl: d2.schueler.length }, seitenfehler: s.seitenfehler } };
      } finally { await s.close(); }
    });

    await fall('B-F2-15', 'Browser: Speichersignal abwarten vs. sofortiges Neuladen vor dem Signal (getrennt untersucht)', async () => {
      const d = basisDaten(); const web = webStandard(); const s = await starte(d, web); const p = s.page;
      try {
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        // 1. Sofortiges Neuladen ohne auf app.gespeichert zu warten.
        await upload(p, { name: 'lina1.csv', inhalt: await dateiTextFuer(dateiZeile({ Nachname: 'Probe', Vorname: 'Lina', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5102', Schulmail: 'lina.sofort@osz-lus.de' })) });
        await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).click();
        await p.reload();
        await p.waitForFunction(() => (window as any).__leo?.app?.d?.kurse?.length > 0, null, { timeout: 15000 }).catch(() => {});
        // Falls durch Reload das Entsperren verloren ging, wieder entsperren.
        if (await p.locator('input[type=password]').count()) { await p.locator('input[type=password]').first().fill(PW); await p.getByRole('button', { name: 'Entsperren' }).click().catch(() => {}); await p.waitForFunction(() => (window as any).__leo?.app?.d?.kurse?.length > 0, null, { timeout: 15000 }).catch(() => {}); }
        const dSofort = await zustand(p); const linaSofort = dSofort.schueler.find((x: any) => x.id === 'p-lina')?.mailDienst ?? null;
        const konsistentSofort = dSofort.schueler.length === 6 && dSofort.notizen.length === 4 && dSofort.fehlzeiten.length === 2;
        // 2. Gespeicherte Uebernahme mit Warten auf das Speichersignal.
        await p.goto(BASIS + '/mehr/webuntis'); await p.getByRole('heading', { name: 'WebUntis' }).first().waitFor();
        await upload(p, { name: 'lina2.csv', inhalt: await dateiTextFuer(dateiZeile({ Nachname: 'Probe', Vorname: 'Lina', Geburtsdatum: '06.05.2009', Klasse: 'KBM 26-1', Lusd: 'L-5102', Schulmail: 'lina.warten@osz-lus.de' })) });
        await (await dateiKarte(p)).getByRole('button', { name: /^Übernehmen/ }).click();
        await warteGespeichert(p);
        await neuLaden(p);
        const dWarten = await zustand(p); const linaWarten = dWarten.schueler.find((x: any) => x.id === 'p-lina')?.mailDienst ?? null;
        const ok = konsistentSofort && linaWarten === 'lina.warten@osz-lus.de' && dWarten.schueler.length === 6 && dWarten.notizen.length === 4 && s.seitenfehler.length === 0;
        return { ok, soll: 'Sofortiges Neuladen vor dem Speichersignal darf keinen inkonsistenten Zustand hinterlassen (dokumentiert, ob die Aenderung verloren geht oder durch pagehide gesichert wird). Nach bestaetigtem Speichersignal (app.gespeichert=true) muessen die Werte nach Neuladen erhalten sein', ist: { sofortigesNeuladen: { linaMailNachReload: linaSofort, uebernommen: linaSofort === 'lina.sofort@osz-lus.de', konsistenterBestand: konsistentSofort }, mitSpeichersignal: { linaMailNachReload: linaWarten, uebernommen: linaWarten === 'lina.warten@osz-lus.de' }, seitenfehler: s.seitenfehler }, auswirkung: linaSofort === 'lina.sofort@osz-lus.de' ? undefined : 'Beobachtung: Wird unmittelbar nach dem Klick neu geladen, geht die Aenderung verloren; das Speichersignal muss abgewartet werden (kein inkonsistenter Zustand).' };
      } finally { await s.close(); }
    });
  } finally {
    await browser.close().catch(() => {});
  }
  const dauer = Math.round((Date.now() - start) / 1000);
  console.log(`\nBrowserlauf beendet (${dauer} s), Datei: ${jsonl}`);
}
// Exit: 1 bei Fehlern/offen, 2 bei nicht ausfuehrbar (bereits gesetzt), 0 sonst.
if (!process.exitCode) {
  const zeilen = readFileSync(jsonl, 'utf8').split('\n').filter(Boolean).map((z) => { try { return JSON.parse(z); } catch { return null; } }).filter(Boolean);
  const fehler = zeilen.filter((z) => z.status === 'Fehler' || z.status === 'fachlich offen').length;
  const blockiert = zeilen.filter((z) => z.status === 'blockiert' || z.status === 'nicht ausführbar').length;
  process.exitCode = blockiert ? 2 : fehler ? 1 : 0;
}
