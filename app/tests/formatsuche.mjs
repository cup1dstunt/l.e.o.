// E325: Sammlung und Schnellstart in beiden Ausgaben mit getrennten lokalen Profilen.
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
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
  for (const build of ['build-live','build']) {
    const p = await seite(build);
    if (build === 'build-live') {
      for (const i of [0,1]) await p.locator('input[type=password]').nth(i).fill(pw);
      await knopf(p,'Festlegen und starten').click();
      await p.locator('.livestart').waitFor();
    } else {
      await p.getByText('Ich habe eine L.E.O.-Datei').click();
      await p.locator('input[type=file]').setInputFiles('../docs/testfaelle/fantasie-sicherung.json');
      for (const i of [0,1]) {
        await p.locator('input[type=password]').nth(i).fill(pw);
        await knopf(p,'Einspielen und starten').click();
      }
      await p.locator('#hauptinhalt').waitFor();
      await knopf(p,'Später').click({timeout:3000}).catch(()=>{});
    }
    const oben = async (sel) => {
      await p.locator(sel).first().waitFor();
      await p.locator(sel).first().evaluate(el => window.scrollBy(0,el.getBoundingClientRect().top-105));
      await p.waitForTimeout(500);
    };
    await p.goto('https://leo.test/planung?reiter=interaktiv');
    const katalog = p.locator('#neu');
    const suche = katalog.getByRole('searchbox',{name:'Format suchen'});
    await suche.fill('PowerPoint');
    await oben('#neu');
    const fund = katalog.locator('.fund');
    assert.match(await fund.innerText(),/Bilder oder Dateien/);
    await bild(p,build+'-sammlung');
    await fund.getByRole('button',{name:/Beispiele/}).click();
    const hilfe = p.getByRole('dialog',{name:'Galerie'});
    await knopf(hilfe,'Probelauf').waitFor();
    await p.keyboard.press('Escape');
    assert.ok(await fund.getByRole('button',{name:/Beispiele/}).evaluate(el=>el===document.activeElement));
    await fund.getByRole('button',{name:/Beispiele/}).click();
    await knopf(hilfe,'Probelauf').click();
    await knopf(p.locator('[data-test=probelauf]'),'Schließen').click();
    await suche.fill('PowerPoint');
    await katalog.getByLabel('Zeit',{exact:true}).selectOption({label:'bis 5 Min.'});
    await fund.getByText('Kein passendes Format').waitFor();
    await oben('#neu');
    await bild(p,build+'-leer');
    await knopf(katalog,'Alle zeigen').click();
    assert.equal(await suche.inputValue(),'');
    await suche.fill('Quiz');
    await suche.press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.format),'quiz');
    await suche.fill('Galerie');
    await knopf(fund,'Galerie erstellen').click();
    await p.getByRole('heading',{name:'Galerie erstellen'}).waitFor();
    await p.locator('.editor').getByRole('button',{name:'Abbrechen'}).click();

    await p.goto('https://leo.test/schnellstart');
    const feld = p.getByRole('searchbox',{name:'Art suchen'});
    await oben('.arten');
    await bild(p,build+'-schnell');
    const frage = p.getByLabel('Frage',{exact:true});
    await frage.fill('Entwurf behalten');
    await feld.fill('Galerie');
    await p.locator('.fund').getByText(/Gruppen geben Text ab/).waitFor();
    assert.ok(!await frage.isVisible());
    await bild(p,build+'-treffer');
    await feld.press('Escape');
    assert.equal(await frage.inputValue(),'Entwurf behalten');
    await feld.fill('word cloud');
    await knopf(p,'Zurück zur Auswahl').click();
    assert.equal(await frage.inputValue(),'Entwurf behalten');
    await feld.fill('xyzxyz');
    await knopf(p,'Alle zeigen').click();
    await feld.fill('Galerie');
    for (const [width,height] of [[360,800],[390,844],[768,1024],[1366,900]]) {
      await p.setViewportSize({width,height});
      // Nach dem Wechsel zur mobilen Navigation muss der gesamte Treffer sichtbar bleiben.
      await p.evaluate(async () => { await document.fonts.ready; });
      await p.waitForFunction(w => innerWidth === w && document.documentElement.scrollWidth <= w,
        width, {timeout:3000, polling:50}).catch(async err => {
          const details = await p.evaluate(() => ({
            viewport:innerWidth, seite:document.documentElement.scrollWidth,
            ueberstand:[...document.querySelectorAll('body *')]
              .filter(el => el.getBoundingClientRect().right > innerWidth + 0.5)
              .slice(0,8).map(el => [el.tagName,el.className,el.getBoundingClientRect().right])
          }));
          throw new Error('Breite '+width+' '+JSON.stringify(details), {cause:err});
        });
      for (const element of [feld, p.locator('.fund'), knopf(p,'Galerie wählen')]) {
        const box = await element.boundingBox();
        assert.ok(box && box.width > 0 && box.x >= 0 && box.x + box.width <= width,
          element+' bei '+width+' px '+JSON.stringify(box));
      }
    }
    await feld.press('Enter');
    assert.equal(await p.evaluate(()=>document.activeElement.innerText),'Galerie wählen');
    await p.keyboard.press('Enter');
    await p.locator('[data-test=galerie-hinweis]').waitFor();
    assert.equal(await feld.inputValue(),'');
    assert.equal(await frage.inputValue(),'Entwurf behalten');
    assert.equal(await p.getByRole('dialog').count(),0);
    await p.close();
    console.log(build,'Sammlung, Probelauf und Schnellstart ok');
  }
  assert.deepEqual(fehler,[]);
} finally { await browser.close(); }
