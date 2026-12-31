// Zwei unabhängige Browserprofile. Nur die heruntergeladene Datei verbindet die Ausgaben.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? {executablePath:process.env.LEO_CHROMIUM} : {});
const pw = 'Unterricht-1234';
const fehler = [];
const knopf = (el, name) => el.getByRole('button', {name, exact:true});
const bild = async (p, name) => {
  if (process.env.LEO_BILDER) await p.screenshot({path:path.join(process.env.LEO_BILDER, name+'.png')});
};
async function seite(build) {
  const p = await browser.newPage({ viewport:{width:1366,height:900}, locale:'de-DE', serviceWorkers:'block' });
  p.on('pageerror', e => fehler.push(e.message));
  await p.clock.install({ time:new Date('2026-12-14T08:05:00') });
  const basis = path.resolve(build);
  await p.route('**/*', route => {
    const u = new URL(route.request().url());
    const datei = path.resolve(basis, '.' + decodeURIComponent(u.pathname));
    if (u.origin !== 'https://leo.test' || u.pathname.startsWith('/abgleich/') || (datei !== basis && !datei.startsWith(basis+path.sep))) return route.abort();
    return route.fulfill({ path:statSync(datei,{throwIfNoEntry:false})?.isFile() ? datei : path.join(basis,'index.html') });
  });
  await p.goto('https://leo.test');
  return p;
}
try {
  const p = await seite('build');
  const daten = JSON.parse(readFileSync('../docs/testfaelle/fantasie-sicherung.json','utf8'));
  daten.einstellungen.mitRunden = [{ id:'private-id', art:'folge', titel:'Wasserfrage',
    erstellt:'2026-12-10', geaendert:'2026-12-10', folien:[{ art:'umfrage', text:'Wie entsteht Nebel?', optionen:['A','B'] }] }];
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles({name:'Test.json', mimeType:'application/json',buffer:Buffer.from(JSON.stringify(daten))});
  for (const i of [0,1]) {
    await p.locator('input[type=password]').nth(i).fill(pw);
    await knopf(p,'Einspielen und starten').click();
  }
  await p.locator('#hauptinhalt').waitFor();
  await knopf(p,'Später').click({timeout:3000}).catch(()=>{});
  await p.goto('https://leo.test/planung');
  await p.locator('button.st',{hasText:'1FOS 26-2 · Englisch'}).first().click();
  const blatt = p.locator('.blatt');
  await blatt.getByLabel('Thema',{exact:true}).fill('Der Wasserkreislauf');
  await knopf(blatt,'Einstieg · Erarbeitung · Sicherung').click();
  await blatt.locator('summary').filter({hasText:'An der Tafel'}).click();
  await blatt.getByLabel('Aufgabe an der Tafel').fill('Zeichnet den Weg eines Wassertropfens.');
  await blatt.locator('summary').filter({hasText:'Mitmachen'}).click();
  await knopf(blatt,'+ Mitmachen').click();
  await blatt.locator('.wzeile',{hasText:'Wasserfrage'}).click();
  await blatt.getByLabel('Phase für Wasserfrage').selectOption({label:'Sicherung'});
  await knopf(blatt,'Für Leo Live').click();
  await knopf(p,'Abbrechen').click();
  await knopf(blatt,'Für Leo Live').click();
  await p.locator('dialog[open]').getByText(/Wasserfrage/).waitFor();
  await bild(p,'export');
  const laden = p.waitForEvent('download');
  await knopf(p,'Datei speichern').click();
  const download = await laden;
  assert.match(download.suggestedFilename(),/\.leo-stunde$/);
  const buffer = readFileSync(await download.path());
  assert.doesNotMatch(buffer.toString(),/private-id|1FOS|Anna-Lena|hausaufgabe|gelaufen/);
  const datei = {name:download.suggestedFilename(),mimeType:'application/octet-stream',buffer};
  const live = await seite('build-live');
  for (const i of [0,1]) await live.locator('input[type=password]').nth(i).fill(pw);
  await knopf(live,'Festlegen und starten').click();
  const dialog = live.locator('dialog[open]');
  const plan = live.getByRole('region',{name:'Geöffnete Stunde'});
  async function wahl(f = datei) {
    const eingabe = live.waitForEvent('filechooser');
    await knopf(live,'Stunde öffnen').click();
    await (await eingabe).setFiles(f);
  }
  async function oeffnen() {
    await wahl();
    await knopf(dialog,'Stunde öffnen').click();
    await plan.getByText('Der Wasserkreislauf').waitFor();
  }
  await wahl();
  await dialog.getByText(/Wasserfrage/).waitFor();
  await bild(live,'vorschau');
  await knopf(dialog,'Abbrechen').click();
  assert.equal(await plan.count(),0);
  await oeffnen();
  assert.match(await plan.innerText(),/Wassertropfens/);
  assert.match(await plan.locator('.phase',{hasText:'Wasserfrage'}).innerText(),/Sicherung/);
  await bild(live,'live');
  for (const [width,height] of [[390,844],[1920,1080],[3840,2160],[1366,900]]) {
    await live.setViewportSize({width,height});
    assert.ok(await live.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Stunde passt bei '+width);
  }
  // E324: Direktwahl und Tafel funktionieren ohne Timer. Aktivieren ist ein eigener Schritt.
  assert.equal(await plan.getByRole('checkbox').count(),0);
  const brett = live.getByRole('dialog',{name:'Tafelauftrag'});
  await knopf(plan,'Auftrag an die Tafel').click();
  assert.equal(await brett.getByRole('timer').count(),0);
  await knopf(brett,'Zur Stunde').click();
  await knopf(plan,'Ablauf begleiten').click();
  assert.equal(await plan.getByRole('timer').count(),0);
  for (const name of ['Einstieg','Erarbeitung']) await plan.getByLabel(name+' erledigt').check();
  await knopf(plan.locator('.phase',{hasText:'Sicherung'}),'Timer starten').click();
  await knopf(plan,'Pause').click();
  const zeit = plan.getByRole('timer');
  const vorher = await zeit.innerText();
  await live.clock.fastForward(60000);
  assert.equal(await zeit.innerText(),vorher);
  await knopf(plan,'+2 min').click();
  assert.equal(parseInt(await zeit.innerText()),parseInt(vorher)+2);
  await knopf(plan,'Fortsetzen').click();
  await live.clock.fastForward(435000);
  await bild(live,'begleitung');
  await live.setViewportSize({width:390,height:844});
  assert.ok(await live.evaluate(() => document.documentElement.scrollWidth <= innerWidth),'Begleitung am Handy');
  await knopf(plan,'Auftrag an die Tafel').click();
  for (const [width,height] of [[1920,1080],[3840,2160]]) {
    await live.setViewportSize({width,height});
    await brett.getByText('Sicherung',{exact:true}).waitFor();
    assert.match(await brett.innerText(),/Wassertropfens/);
    assert.ok(await brett.evaluate(el => {
      const r = el.getBoundingClientRect();
      return Math.abs(r.width - innerWidth) <= 1 && Math.abs(r.height - innerHeight) <= 1;
    }), "Die Tafel muss genau in den Bildschirm passen");
    assert.ok(await brett.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight));
    await bild(live,'tafel-'+height);
  }
  await knopf(brett,'Pause').click();
  await brett.getByRole('link',{name:/Wasserfrage/}).click();
  await live.locator('.gewaehlt').getByText('Wasserfrage').waitFor();
  await live.setViewportSize({width:1366,height:900});
  await live.getByRole('navigation',{name:'Hauptnavigation'}).getByRole('link',{name:'Start',exact:true}).click();
  await knopf(plan,'Fortsetzen').waitFor();
  assert.equal(await plan.locator('input:checked').count(),2);
  await knopf(plan,'Rückmeldung speichern').click();
  await bild(live,'rueckgabe');
  const [rueck] = await Promise.all([live.waitForEvent('download'),knopf(dialog,'Datei speichern').click()]);
  const rueckDatei = {name:rueck.suggestedFilename(),mimeType:'application/octet-stream',buffer:readFileSync(await rueck.path())};
  assert.match(rueckDatei.name,/\.leo-rueckmeldung$/);
  assert.doesNotMatch(rueckDatei.buffer.toString(),/Wasserfrage|Wassertropfens|1FOS|Anna|private-id/);
  const eingang = blatt.locator('input[accept=".leo-rueckmeldung"]');
  const vorschau = p.locator('dialog[open]');
  await eingang.setInputFiles(rueckDatei);
  await vorschau.getByText(/Sicherung, Abschluss/).waitFor();
  await bild(p,'uebernahme');
  await p.keyboard.press('Escape');
  await vorschau.waitFor({state:'detached'});
  await blatt.waitFor();
  await eingang.setInputFiles(rueckDatei);
  await knopf(vorschau,'Stand ergänzen').click();
  await p.getByText('Stundenstand ergänzt',{exact:true}).first().waitFor();
  await eingang.setInputFiles(rueckDatei);
  await knopf(vorschau,'Stand ergänzen').click();
  await p.getByText(/bereits im Stundenstand/).first().waitFor();
  await knopf(plan,'Begleitung aus').click();
  await knopf(plan,'Ablauf begleiten').click();
  assert.equal(await plan.locator('input:checked').count(),2);
  assert.equal(await zeit.count(),0);
  await wahl({...datei,buffer:Buffer.from('{}')});
  await live.getByText(/Keine gültige Leo-Stundendatei/).first().waitFor();
  await plan.getByRole('link',{name:/Wasserfrage/}).click();
  await live.locator('.gewaehlt').getByText('Wasserfrage').waitFor();
  await live.getByRole('navigation',{name:'Hauptnavigation'}).getByRole('link',{name:'Start',exact:true}).click();
  await knopf(plan,'Stunde schließen').click();
  assert.equal(await live.getByText(/Wasserfrage/).count(),0);
  await oeffnen();
  assert.equal(await plan.getByRole('checkbox').count(),0);
  await knopf(live,'Unterricht beenden').click();
  await plan.waitFor({state:'detached'});
  await oeffnen();
  await live.reload();
  await knopf(live,'Stunde öffnen').waitFor();
  assert.equal(await plan.count(),0);
  await oeffnen();
  await live.getByRole('button',{name:/^Sperren/}).first().click();
  await live.locator('input[type=password]').first().fill(pw);
  await knopf(live,'Entsperren').click();
  await knopf(live,'Stunde öffnen').waitFor();
  assert.equal(await plan.count(),0);
  assert.deepEqual(fehler,[]);
  console.log('Stundentransfer, Vorschau, Abbruch, Auswahl und Lebensdauer in zwei Profilen geprüft.');
} finally { await browser.close(); }
