// Browserabnahme des Editors über Interaktiv und die echte Sammlung.
import assert from 'node:assert/strict';

import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const PW = 'rundgang-1234';
const BILDER = process.env.LEO_BILDER;
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst npm run build ausführen'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const BASIS = 'https://leo.test';
// Der Browser liest den geprüften Build lokal. Die Probe braucht weder Netz noch Abgleich-Dienst.


const browser = await chromium.launch(process.env.LEO_CHROMIUM ? {executablePath:process.env.LEO_CHROMIUM} : {});
try {
  const p = await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'});
  await p.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== BASIS || url.pathname.startsWith('/abgleich/')) return route.fulfill({status:503,body:'{}'});
    const name = decodeURIComponent(url.pathname).slice(1);
    const file = path.resolve(BUILD, name);
    if (!file.startsWith(BUILD+path.sep) && file !== BUILD) return route.abort();
    const quelle = existsSync(file) && statSync(file).isFile() ? file : path.join(BUILD,'index.html');
    return route.fulfill({contentType:TYP[path.extname(quelle)] ?? 'application/octet-stream',body:readFileSync(quelle)});
  });
  const fehler = [];
  p.on('pageerror', e => fehler.push(e.message));
  const knopf = (el, name) => el.getByRole('button',{name,exact:true});
  const klick = (el, name) => knopf(el,name).click();
  await p.goto(BASIS);
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.getByRole('button',{name:'Später'}).click({timeout:5000}).catch(() => {});
  await p.goto(BASIS+'/planung?reiter=interaktiv');
  await p.locator('[data-test=neu-knopf]').click(); // seit E236 liegt die Auswahl hinter „Neu vorbereiten“
  await p.getByRole('button',{name:/Neues Quiz/}).click();
  const editor = p.locator('.editor');
  const neu = n => editor.locator('[data-levelziel="'+n+'"]').last();
  const karte = i => editor.locator('article[data-karte="'+i+'"]');
  const speichern = knopf(editor,'Speichern').first();
  await editor.getByLabel('Titel',{exact:true}).fill('Unterrichtsquiz');
  const arten = ['Auswahl','Wahr/falsch','Schätzen','Reihenfolge','Zuordnen','Freitext'];
  const fragen = ['Which word means to rise?', 'Sales went up.', 'Wie viele Gäste?', 'Ordne den Ablauf.', 'Welche Wortart?', 'Wie heißt Umsatz auf Englisch?'];
  async function fuellen(el,i) {
    await el.getByLabel('Fragetext',{exact:true}).fill(fragen[i]);
    if (i===0) {
      await el.getByLabel('Antwort 1',{exact:true}).fill('decline');
      await el.getByLabel('Antwort 2',{exact:true}).fill('increase');
      await klick(el,'Richtig B');
    } else if (i===1) await klick(el,'falsch');
    else if (i===2) {
      await el.getByLabel('Lösung',{exact:true}).fill('12,5');
      await el.getByLabel('0 Punkte ab ±').fill('4');
    } else if (i===3) {
      for (const [j,t] of ['Planen','Bauen','Prüfen'].entries()) await el.getByLabel('Schritt '+(j+1),{exact:true}).fill(t);
    } else if (i===4) {
      for (const [j,t] of ['Nomen','Verb'].entries()) await el.getByLabel('Kategorie '+(j+1),{exact:true}).fill(t);
      await el.getByLabel('Begriff 1',{exact:true}).fill('sales');
      await el.getByLabel('Begriff 2',{exact:true}).fill('sell');
    } else await el.getByLabel('Musterlösung 1',{exact:true}).fill('revenue');
  }
  for (const [i,a] of arten.entries()) {
    if (i===3) { await klick(editor,'+ Level'); await editor.getByLabel('Name Level 2').fill('Anwendung'); }
    await klick(neu(i<3 ? 1 : 2),a);
    await fuellen(karte(i),i);
  }
  await klick(karte(0),'Risiko');
  await klick(karte(0),'45 s');
  assert.equal(await speichern.isEnabled(),true);
  async function ziehen(griff,ziel) {
    await griff.scrollIntoViewIfNeeded();
    const a=await griff.boundingBox();
    await p.mouse.move(a.x+a.width/2,a.y+a.height/2);
    await p.mouse.down();
    await ziel.scrollIntoViewIfNeeded();
    const b=await ziel.boundingBox();
    await p.mouse.move(b.x+12,b.y+12,{steps:8});
    await p.mouse.up();
  }
  await ziehen(knopf(karte(2),'Frage 3 ziehen'),neu(2));
  assert.equal(await karte(5).getByLabel('Fragetext').inputValue(),fragen[2]);
  await klick(karte(0),'Doppeln');
  await klick(karte(1),'Löschen');
  await klick(editor,'Rückgängig');
  assert.equal(await editor.locator('article').count(),7);
  await klick(karte(1),'Löschen');
  await karte(0).getByLabel('Antwort 2',{exact:true}).fill('');
  assert.match(await karte(0).innerText(),/Antwort fehlt/);
  assert.equal(await speichern.isDisabled(),true);
  await karte(0).getByLabel('Antwort 2',{exact:true}).fill('increase');
  await speichern.click();
  await klick(p.locator('article.kachel').filter({hasText:'Unterrichtsquiz'}),'Bearbeiten');
  await klick(editor,'Text');
  const quelle=editor.getByRole('textbox',{name:'Fragen',exact:true});
  const text=await quelle.inputValue();
  for (const teil of ['?! '+fragen[0],'@ 45','+ increase','= falsch','= 12.5 ± 4','> Planen','~ sell = Verb','* revenue','## Level 2: Anwendung']) assert.ok(text.includes(teil),teil);
  await quelle.fill('? Unvollständig');
  assert.equal(await knopf(editor,'Baukasten').isDisabled(),true);
  await quelle.fill(text);
  await klick(editor,'Baukasten');
  await klick(editor,'Mit KI');
  await editor.getByLabel('Antwort der KI').fill(readFileSync(path.join(hier,'LEO_Quiz_Overtourism_voll.txt'),'utf8'));
  await klick(editor,'In den Baukasten übernehmen');
  assert.equal(await editor.locator('article').count(),50);
  assert.equal(await editor.locator('header[data-levelziel]').count(),5);
  await editor.getByLabel('Fragetext').first().focus();
  await p.evaluate(() => window.scrollTo(0,0));
  await editor.getByLabel('Titel',{exact:true}).fill('Overtourism Quiz League');
  await p.getByText('„Unterrichtsquiz“ gespeichert.',{exact:false}).waitFor({state:'hidden',timeout:12000});
  if (BILDER) await p.screenshot({path:path.join(BILDER,'baukasten.png')});
  await klick(editor,'Text');
  const overtourism = await quelle.inputValue();
  await klick(editor,'Studio');
  assert.equal(await editor.locator('.minikarte').count(),50);
  await p.setViewportSize({width:1024,height:768});
  await klick(editor,'Liste einklappen'); await klick(editor,'Folienliste');
  await p.setViewportSize({width:768,height:1024});
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await p.setViewportSize({width:1440,height:960});
  await editor.locator('#mini-0').click();
  if (BILDER) await p.screenshot({path:path.join(BILDER,'studio.png')});
  await klick(editor,'Text'); assert.equal(await quelle.inputValue(),overtourism);
  await klick(editor,'Baukasten'); await klick(editor,'Studio');
  await knopf(editor,'Abbrechen').first().click();
  await p.getByRole('button',{name:/Neues Quiz/}).click();
  assert.equal(await knopf(editor,'Studio').getAttribute('aria-pressed'),'true');
  await editor.getByLabel('Titel',{exact:true}).fill('Studioprobe');
  const buehne = editor.getByRole('region',{name:'Bühne'});
  const eig = editor.locator('.eigenschaften');
  for (const [i,a] of arten.entries()) {
    if (i===3) await klick(editor,'+ Level');
    await klick(editor.locator('.minigruppe').last(),'+ Frage');
    await klick(eig,a);
    await fuellen(buehne,i);
    if (i===0) { await klick(eig,'45 s'); await klick(eig,'Risiko'); }
  }
  await ziehen(knopf(editor.locator('.minirow').nth(1),'Frage 2 ziehen'),editor.locator('.minirow').first());
  assert.equal(await buehne.getByLabel('Fragetext').inputValue(),fragen[1]);
  await editor.locator('#mini-0').focus(); await p.keyboard.press('ArrowDown');
  assert.equal(await buehne.getByLabel('Fragetext').inputValue(),fragen[0]);
  await p.keyboard.press('Control+d'); assert.equal(await editor.locator('.minikarte').count(),7);
  await p.keyboard.press('Delete'); assert.equal(await editor.locator('.minikarte').count(),6);
  await klick(editor,'Rückgängig'); assert.equal(await editor.locator('.minikarte').count(),7);
  await klick(eig,'Löschen');
  await klick(editor,'Text'); const vorher=await quelle.inputValue();
  assert.equal(await speichern.isEnabled(),true,vorher);
  await klick(editor,'Baukasten'); await klick(editor,'Studio'); await klick(editor,'Text');
  assert.equal(await quelle.inputValue(),vorher); await klick(editor,'Studio');
  await klick(editor,'▷ Probespiel');
  const probe = editor.getByRole('region',{name:'Probespiel'});
  await klick(probe,'Level starten');
  for (const [j,i] of [1,0,2,3,4,5].entries()) {
    if (i===0) await klick(probe,'0 %');
    if (i===3) await klick(probe,'Level starten');
    if (i===0) await probe.getByRole('button',{name:/increase/}).click();
    else if (i===1) await probe.getByRole('button',{name:/falsch/}).click();
    else {
      if (i===2) await probe.getByLabel('Deine Schätzung').fill('12,5');
      if (i===3) for (const t of ['Planen','Bauen','Prüfen']) await klick(probe,t);
      if (i===4) {
        await klick(probe.locator('.wahl').filter({hasText:'sales'}),'Nomen');
        await klick(probe.locator('.wahl').filter({hasText:'sell'}),'Verb');
      }
      if (i===5) await probe.getByLabel('Deine Antwort').fill('revenue');
      await klick(probe,'Antwort abgeben');
    }
    assert.match(await probe.innerText(),/100 % richtig/);
    await klick(probe,j === 5 ? 'Endstand anzeigen' : 'Nächste Frage');
  }
  assert.match(await probe.innerText(),/6.000 Punkte/);
  if (BILDER) await p.screenshot({path:path.join(BILDER,'probe.png')});
  await klick(probe,'Probe beenden');
  await speichern.click();
  console.log('Studio: 6 Fragearten, 5 Level/50 Miniaturen, Sortieren, Tastatur, beide Ausrichtungen, Ansichtswechsel und 6 Probespielfragen bis 6000 Punkte geprüft.');
  assert.deepEqual(fehler,[]);
  console.log('Quiz-Baukasten: 6 Arten, 2 Level, Sortieren, Rückgängig, Validierung, Speichern, Text und KI-Import mit 50 Fragen geprüft.');
} finally { await browser.close(); }
