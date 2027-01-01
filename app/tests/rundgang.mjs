// EF6: Rundgang durch alle Seiten im echten Browser, mit der Fantasie-Sicherung, auf Handy, iPad und PC.
// Prüft: kein Programmfehler, keine leere Seite, kein seitlicher Überlauf (EF7), Barrierefreiheit mit axe (WCAG 2 A/AA, am PC, EF8).
// Aufruf: npm run build && npm run rundgang   (Browser: LEO_CHROMIUM=/pfad/zu/chromium, sonst der von Playwright)
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const AXE = path.join(hier, '..', 'node_modules', 'axe-core', 'axe.min.js');
const PW = 'rundgang-1234';
const BREITEN = [{ name: 'Handy', b: 390, h: 844, hart: true }, { name: 'iPad', b: 1024, h: 768, hart: true }, { name: 'PC', b: 1440, h: 900, hart: true, axe: true }];
const SEITEN = ['/', '/klassen', '/stundenplan', '/kalender', '/woche', '/schueler', '/halbjahr', '/halbjahr/konferenz', '/halbjahr/archiv', '/mehr', '/mehr#darstellung', '/mehr#module', '/mehr#schutz', '/mehr#daten', '/mehr#untis', '/mehr#links', '/mehr#hilfe', '/mehr#erweitert', '/mehr/muendlich', '/mehr/test', '/mehr/anmeldungen', '/mehr/webuntis', '/import', '/klassenleitung', '/nachschreiben', '/planung', '/planung?reiter=klassen', '/planung?reiter=interaktiv', '/auswertung', '/tafel'];
const JE_KLASSE = ['kurs', 'stunde', 'sitzplan', 'abgaben', 'muendlich', 'anwesenheit', 'notenstand', 'planung', 'auswertung', 'kannliste', 'gruppenarbeit', 'klausur', 'einzelnote', 'halbjahr', 'gespraech', 'vertretung', 'ewh'];

if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst bauen: npm run build'); process.exit(1); }
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript' };
const server = http.createServer((q, r) => {
  const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
  let f = path.join(BUILD, p);
  if (!f.startsWith(BUILD) || !existsSync(f) || statSync(f).isDirectory()) {
    if (p.startsWith('/_app/') || p.includes('.')) { r.writeHead(404); return r.end(); }
    f = path.join(BUILD, 'index.html');
  }
  r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream' });
  r.end(readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const BASIS = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
const fehler = [], hinweise = [];
let seitenZahl = 0;

for (const g of BREITEN) {
  // Abgleich-Dienst, WebUntis und Ferien gibt es hier nicht: diese Anfragen ins Leere laufen lassen, nicht als Fehler zählen
  const ctx = await browser.newContext({ viewport: { width: g.b, height: g.h }, serviceWorkers: 'block', bypassCSP: !!g.axe });
  await ctx.route(/\/(abgleich|WebUntis)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage();
  let jetzt = '';
  p.on('pageerror', (e) => fehler.push(`${g.name} ${jetzt}: Programmfehler ${e.message.split('\n')[0]}`));
  await p.goto(BASIS + '/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).fill(PW, { timeout: 5000 }); // unverschlüsselte Datei: wiederholen (EF4)
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  // Auf den abgeschlossenen Import warten, bevor die erste Navigation den Zustand neu lädt.
  await p.locator('#hauptinhalt').or(p.getByRole('button', { name: 'Später' })).first().waitFor();
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 3000 }).catch(() => {});
  await p.goto(BASIS + '/klassen');
  await p.locator('a[href^="/kurs/"]').first().waitFor({ state: 'attached' });
  // Feste Klassen, damit der Rundgang an jedem Tag dasselbe prüft (FOS und Berufsschule); sonst die erste in der Liste
  const vorhanden = await p.evaluate(() => [...document.querySelectorAll('a[href^="/kurs/"]')].map((a) => a.getAttribute('href')?.split('/')[2]));
  const klassen = ['f-fos11w', 'f-bka'].filter((k) => vorhanden.includes(k));
  if (!klassen.length && vorhanden[0]) klassen.push(vorhanden[0]);
  await p.goto(BASIS + '/schueler');
  await p.locator('a[href^="/schueler/"]').first().waitFor({ state: 'attached' });
  const schueler = await p.evaluate(() => document.querySelector('a[href^="/schueler/"]')?.getAttribute('href'));
  if (!klassen.length || !schueler) { fehler.push(`${g.name}: Fantasie-Daten nicht geladen`); await ctx.close(); continue; }
  const ziele = [...SEITEN, ...klassen.flatMap((k) => JE_KLASSE.map((x) => `/${x}/${k}`)), schueler];
  for (const z of ziele) {
    jetzt = z;
    await p.goto(BASIS + z);
    await p.locator('#hauptinhalt').waitFor({ state: 'attached' });
    await p.waitForLoadState('networkidle').catch(() => {});
    await p.waitForTimeout(300);
    seitenZahl++;
    const info = await p.evaluate(() => ({ breit: document.documentElement.scrollWidth, text: (document.querySelector('main') ?? document.body).innerText.trim().length, fehlerseite: !!document.querySelector('.fehlerhilfe') }));
    if (info.text < 20) fehler.push(`${g.name} ${z}: Seite leer`);
    if (info.fehlerseite) fehler.push(`${g.name} ${z}: Fehlerseite`);
    if (info.breit > g.b + 2) (g.hart ? fehler : hinweise).push(`${g.name} ${z}: ${info.breit - g.b} px zu breit`);
    if (g.axe) {
      await p.addScriptTag({ path: AXE });
      const v = await p.evaluate(async () => (await window.axe.run({ runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id} ×${x.nodes.length}`));
      if (v.length) fehler.push(`PC ${z}: Barrierefreiheit ${v.join(', ')}`);
    }
  }
  // Aufgabensuche (E232): Strg+K mit „quiz erstellen“ und die Klassenwahl einmal öffnen (Überlauf, axe)
  jetzt = 'Strg+K Aufgaben';
  await p.goto(BASIS + '/'); await p.locator('#hauptinhalt').waitFor();
  const sucheZustand = async (name) => {
    seitenZahl++;
    const breit = await p.evaluate(() => document.documentElement.scrollWidth);
    if (breit > g.b + 2) fehler.push(`${g.name} ${name}: ${breit - g.b} px zu breit`);
    if (g.axe) {
      await p.addScriptTag({ path: AXE });
      const v = await p.evaluate(async () => (await window.axe.run({ runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id} ×${x.nodes.length}`));
      if (v.length) fehler.push(`PC ${name}: Barrierefreiheit ${v.join(', ')}`);
    }
  };
  await p.keyboard.press('Control+k');
  const sucheFeld = p.locator('[aria-label="Suche"] input');
  await sucheFeld.fill('quiz erstellen').catch(() => fehler.push(`${g.name}: Strg+K öffnet keine Suche`));
  await p.waitForTimeout(200);
  if ((await p.locator('[data-test=aufgabe]').first().innerText().catch(() => '')).includes('Quiz erstellen') === false) fehler.push(`${g.name}: „quiz erstellen“ ohne Aufgabe`);
  await sucheZustand('Strg+K quiz erstellen');
  await sucheFeld.fill('sitzplan ändern'); await p.waitForTimeout(200);
  await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  if (!(await p.locator('[data-test=wahl]').count())) fehler.push(`${g.name}: Klassenwahl fehlt`);
  await sucheZustand('Strg+K Klassenwahl');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  if ((await sucheFeld.inputValue().catch(() => '')) !== 'sitzplan ändern') fehler.push(`${g.name}: Escape führt nicht zur Eingabe zurück`);
  await p.keyboard.press('Escape');
  if (g.name !== 'Handy') {
    await p.goto(BASIS + '/gruppenarbeit/' + klassen[0]);
    const klick = name => p.getByRole('button',{name,exact:true}).click({timeout:6000});
    await klick('+ Neues Projekt');
    await p.getByPlaceholder('z. B. Podcast Nachhaltigkeit').fill('Testprojekt Kanban');
    await klick('Anlegen');
    await klick('Kanban');
    await klick('+ Aufgabe');
    await p.getByPlaceholder('z. B. Interview aufnehmen').fill('Intro aufnehmen');
    await klick('Aufgabe speichern');
    const status = p.getByLabel('Status für Intro aufnehmen',{exact:true});
    await status.selectOption('In Arbeit');
    await p.locator('[data-spalte="In Arbeit"] article').waitFor({timeout:4000});
    if (await p.locator('.gruppen .gruppe').count() > 1) {
      await p.locator('.gruppen .gruppe').nth(1).click();
      if (await status.count()) fehler.push('Aufgabe in anderer Gruppe sichtbar');
      await p.locator('.gruppen .gruppe').first().click();
    }
    await klick('Bearbeiten: Intro aufnehmen');
    if (!await p.getByPlaceholder('z. B. Interview aufnehmen').evaluate(x=>document.activeElement===x)) fehler.push('Kanban: Titelfeld ohne Fokus');
    await klick('Abbrechen');
    if (g.name === 'PC') {
      await p.getByText('Gruppenboard weitergeben & Rückgabe einlesen').click();
      const download = p.waitForEvent('download');
      await klick('Gruppenkopie herunterladen');
      const kopie = await ctx.newPage();
      await kopie.setContent(readFileSync(await (await download).path(),'utf8'));
      await kopie.getByLabel('Status für Intro aufnehmen').selectOption('Erledigt');
      const datei = kopie.waitForEvent('download');
      await kopie.getByRole('button',{name:'Änderungen speichern'}).click();
      const eingang = readFileSync(await (await datei).path());
      await kopie.close();
      const laden = () => p.locator('details').filter({hasText:'Gruppenboard weitergeben'}).locator('input[type=file]').setInputFiles({name:'stand.json',mimeType:'application/json',buffer:eingang});
      await laden();
      await klick('Änderungen übernehmen');
      await laden();
      await p.getByText(/Rückgabe ungültig/).waitFor({timeout:4000});
    } else await status.selectOption('Erledigt');
    await p.locator('[data-spalte="Erledigt"] article').waitFor({timeout:4000});
    if (await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)) fehler.push(g.name+' Kanban zu breit');
  }
  await ctx.close();
}
// Fachfilter, Raster und Detailansicht mit einer vollständig erfundenen Klasse.
{
  const basis = Array.from({length:56},(_,i)=>new Date(Date.UTC(2026,8,7+i))).filter(d=>d.getUTCDay()%6!==0)
    .flatMap(d=>['08:00','09:00','10:00'].map((beginn,i)=>({datum:d.toISOString().slice(0,10),beginn,ende:beginn.slice(0,2)+':45',fach:i===1?'Mathematik':'Englisch',stunden:1})));
  const klasse = {klasseId:988,name:'Test FOS',quelle:'untis',liste:'export',gehalten:basis.length,geplant:basis.length,
    von:'2026-09-01',bis:'2027-01-31',basis,versp:[],schueler:[1,2,3,4,5].map(i=>({untisId:98000+i,nachname:'Test'+i,vorname:'Ada'})),
    fehl:[...basis.filter((b,i)=>i%15===1 || i%30===12).map(b=>({...b,untisId:98001,status:'E'})),
      {...basis[92],untisId:98003,status:'UE'},...basis.slice(0,6).map(b=>({...b,untisId:98004,status:'E'}))]};
  const abgerufen='2026-11-02T09:00:00Z';
  const daten=JSON.parse(readFileSync(SICHERUNG,'utf8'));
  daten.einstellungen.leitung={abgerufen,klassen:[klasse]};
  daten.einstellungen.module={...daten.einstellungen.module,klassenleitung:true};
  const ctx=await browser.newContext({viewport:{width:1440,height:960},serviceWorkers:'block'});
  await ctx.route(/\/(abgleich|WebUntis)\/|openholidaysapi/,r=>r.fulfill({status:503,body:''}));
  const p=await ctx.newPage();
  p.setDefaultTimeout(10000);
  p.on('pageerror', e => fehler.push('Tagesmuster: '+e.message));
  await p.goto(BASIS+'/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles({name:'muster.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(daten))});
  for (const i of [0,1]) {
    await p.locator('input[type=password]').nth(i).fill(PW);
    await p.getByRole('button',{name:/Einspielen und starten/}).click();
  }
  await p.getByRole('button',{name:'Später'}).click({timeout:5000}).catch(()=>{});
  await p.goto(BASIS+'/klassenleitung');
  const verteilung=p.locator('[data-test=klassenvergleich]');
  const liste=p.getByLabel('Schülerliste filtern');
  const musterwahl=p.locator('.tabelle-karte > details.termine');
  await musterwahl.locator('summary').first().click();
  await musterwahl.getByRole('button',{name:/Ganze Fehltage in Folge/}).click();
  if(await liste.inputValue()!=='serien'||await p.locator('.zeile-klick').count()!==1) fehler.push('Serienfilter');
  await p.getByRole('button',{name:'Test4, Ada'}).click();
  await p.locator('.unter .ereignis').getByText('2 Unterrichtstage · 6 Fehlstunden').waitFor();
  await verteilung.getByRole('button',{name:/Gestiegen 1/}).click();
  if(await liste.inputValue()!=='anstieg'||await p.locator('.zeile-klick').count()!==1) fehler.push('Anstiegsfilter');
  await p.getByRole('button',{name:'Test3, Ada'}).click();
  await p.locator('.vergleichswerte').getByText(/1 \/ 60 Stunden/).waitFor();
  await verteilung.getByRole('button',{name:/10 bis unter 20 % 1/}).click();
  await p.getByRole('button',{name:'Test1, Ada'}).waitFor();
  if(await liste.inputValue()!=='10bis20'||await p.locator('.zeile-klick').count()!==1) fehler.push('Quotenfilter');
  await verteilung.getByRole('button',{name:/10 bis unter 20 % 1/}).click();
  if(await liste.inputValue()!=='alle'||await p.locator('.zeile-klick').count()!==5) fehler.push('Quotenfilter zurücksetzen');
  // E272: die Klassenleitung hat drei Reiter
  const bereich=(name)=>p.locator('.bereiche').getByRole('button',{name,exact:true}).click();
  await bereich('Statistik');
  const muster=p.locator('.bereich:visible .muster').first();
  await muster.locator('[data-test=tagesmuster]').waitFor();
  await muster.getByLabel('Fach für Tagesmuster').selectOption({label:'Mathematik'});
  await muster.getByText('Fehlzeiten nach Wochentag und Uhrzeit').click();
  await muster.getByRole('button',{name:/Mo 09:00/}).click();
  await muster.getByText(/Mo 09:00 Uhr · 4 Termine/).waitFor();
  await muster.getByLabel('Zeitraum für Tagesmuster').selectOption({label:'Letzte 8 Wochen'});
  if(await muster.locator('tbody tr').count()!==1 || await muster.locator('.wochen button').count()!==8) fehler.push('Tagesmuster: Zeitraum oder Fach');
  await bereich('Übersicht');
  await p.getByRole('button',{name:'Test1, Ada'}).click();
  const einzel=p.locator('.unter [data-test=tagesmuster]');
  await einzel.getByText('4 / 60 Stunden',{exact:true}).waitFor();
  for (const width of [768,1024,1920,2560,3840]) {
    await p.setViewportSize({width,height:1080});
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    if (await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)) {
      const breit=await p.evaluate(()=>[...document.querySelectorAll('.seite,.seite > *,.bereich > *')].map(e=>[e.className,e.clientWidth,e.scrollWidth]));
      fehler.push('Tagesmuster zu breit bei '+width+' '+JSON.stringify(breit));
    }
  }
  await bereich('Statistik');
  await p.getByRole('button',{name:'Klassenzugehörigkeit'}).click();
  const zeiten=p.getByRole('dialog',{name:'Klassenzugehörigkeit'});
  await zeiten.getByLabel('Von',{exact:true}).nth(1).fill('2026-10-05');
  await zeiten.getByRole('checkbox').check();
  await zeiten.getByRole('button',{name:'Zeiträume übernehmen'}).click();
  await p.getByText('Bestätigte Zeiträume',{exact:true}).waitFor();
  await bereich('Organisation');
  await p.getByText('Nachteilsausgleich',{exact:true}).waitFor();
  if (await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)) fehler.push('Organisation zu breit');
  await bereich('Übersicht');
  await p.getByRole('button',{name:'Test2, Ada'}).click();
  await p.locator('.unter .kennwerte').getByText('0 / 60',{exact:true}).waitFor();
  await p.getByRole('button',{name:'Test1, Ada'}).click();
  const bericht=p.getByRole('button',{name:'Gesprächsbericht',exact:true});
  await bericht.click();
  const dialog=p.getByRole('dialog',{name:'Gesprächsbericht'});
  const papier=dialog.frameLocator('iframe').locator('body');
  await papier.getByText('Ada Test1 · Test FOS').waitFor();
  await dialog.getByLabel('Gesprächsnotizen').fill('Internes Beispiel');
  await dialog.getByLabel('Vereinbarungen').fill('Am Freitag nachreichen');
  await papier.getByText('Am Freitag nachreichen').waitFor();
  if(/Internes Beispiel|Test2/.test(await papier.innerText())) fehler.push('Fremde Daten oder Notiz im Bericht');
  await dialog.getByLabel('Notizen mitdrucken').check();
  await papier.getByText('Internes Beispiel').waitFor();
  await dialog.getByLabel('Gespräch am').fill('2026-11-01');
  await dialog.getByLabel('Wiedervorlage').fill('2026-11-11');
  await dialog.getByText('Gespräch speichern').click();
  await p.getByRole('button',{name:/11.11.2026 · Test1, Ada/}).click();
  await bericht.click();
  await papier.getByText('Am Freitag nachreichen').waitFor();
  if((await papier.innerText()).includes('Internes Beispiel')) fehler.push('Druckfreigabe übernommen');
  await p.keyboard.press('Escape');
  await ctx.close();
}
await browser.close();
server.close();

if (hinweise.length) console.log('Hinweise:\n  ' + hinweise.join('\n  '));
if (fehler.length) console.log('FEHLER:\n  ' + fehler.join('\n  '));
console.log(`Rundgang: ${seitenZahl} Seitenaufrufe, ${fehler.length} Fehler, ${hinweise.length} Hinweise`);
if (fehler.length) process.exit(1);
