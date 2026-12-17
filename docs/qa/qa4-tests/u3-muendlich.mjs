import { server, chromium, GERAETE, neuerKontext, ausDatei, shot } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const erg = []; const log = (k, v) => { erg.push({ k, v }); console.log(k, '|', typeof v === 'string' ? v : JSON.stringify(v)); };
const { s, basis } = await server();
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T10:15:00' });
await ausDatei(p, basis);
const seite = async () => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
await p.goto(basis + '/stunde/f-fos12'); await p.waitForTimeout(1000);
log('stunde-url', p.url().replace(basis,''));
// ersten Platz antippen
const platz = p.locator('.sitzplan button, [class*=platz] button, [class*=sitz] button').first();
log('platz-anzahl', await p.locator('.sitzplan button, [class*=platz] button, [class*=sitz] button').count());
await platz.click(); await p.waitForTimeout(500);
const dlg = p.locator('[role=dialog], .fenster, .karte-dialog').last();
log('karte', (await seite()).slice(-700));
await shot(p, 'u3-muendlich-fhd-1-karte');
// Smiley (Stufe) antippen
const sm = p.locator('button').filter({ hasText: /^[😀🙂😐🙁☹️]$/ });
log('smileys', await sm.count());

const lab = await p.locator('button:visible').evaluateAll(a=>a.map(x=>(x.getAttribute('aria-label')||x.title||x.innerText).replace(/\s+/g,' ').slice(0,30)).slice(-14));
log('karte-buttons', lab);
const sbtn = p.locator('button[aria-label*="gut" i], button[title*="gut" i]').first();
await p.getByRole('button',{name:'schwach',exact:true}).click();
await p.waitForTimeout(400);
log('nach-smiley', (await seite()).slice((await seite()).indexOf('Mündlich heute'), (await seite()).indexOf('Mündlich heute')+420));
await shot(p, 'u3-muendlich-fhd-2-smiley');
// Escape: Karte schließen? 
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
log('karte-nach-escape-offen', await p.getByText('Mündlich heute').isVisible().catch(()=>false));
await p.getByRole('button',{name:'Fertig'}).click().catch(()=>{}); await p.waitForTimeout(300);
log('karte-nach-fertig-offen', await p.getByText('Mündlich heute').isVisible().catch(()=>false));
// Wieder öffnen -> gespeichert?
await p.goto(basis + '/schueler/f87?kurs=f-fos12'); await p.waitForTimeout(900);
log('schuelerkarte-mehr', (await p.locator('main').innerText()).replace(/\s+/g,' ').slice(0,700));
await shot(p, 'u3-muendlich-fhd-3-schueler');
await b.close(); s.close();
writeFileSync('ergebnisse/u3-muendlich-1.json', JSON.stringify(erg, null, 1));
