import { server, chromium, GERAETE, neuerKontext, ausDatei, shot } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const erg = []; const log = (k, v) => { erg.push({ k, v }); console.log(k, '|', typeof v === 'string' ? v : JSON.stringify(v)); };
const { s, basis } = await server();
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T10:15:00' });
await ausDatei(p, basis);
const seite = async () => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
// + Leistung: Abbruch, dann Speichern
await p.goto(basis + '/kurs/f-fos12'); await p.waitForTimeout(800);
const vor = (await seite()).match(/Test \d/g)?.length;
await p.getByRole('button', { name: '+ Leistung' }).click(); await p.waitForTimeout(400);
log('leistung-dialog', (await p.locator('[role=dialog], .fenster, dialog').first().innerText().catch(()=>'(kein dialog-Element)')).replace(/\s+/g, ' ').slice(0, 400));
await shot(p, 'u3-leistung-fhd-1-dialog');
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
log('esc-schliesst', !(await p.getByRole('button', { name: /^Anlegen|Hinzufügen|Speichern/ }).first().isVisible().catch(() => false)));
// Dialog bedienen
const felder = await p.locator('input, select, textarea').evaluateAll(a => a.filter(x=>x.offsetParent).map(x => x.tagName + ':' + (x.type||'') + ':' + (x.placeholder||x.name||x.getAttribute('aria-label')||'')).slice(0, 25));
log('felder-sichtbar', felder);
const dlgBtn = await p.locator('button').evaluateAll(a => a.filter(x=>x.offsetParent).map(x => x.innerText.replace(/\s+/g,' ').slice(0,30)).filter(Boolean).slice(-14));
log('buttons-sichtbar', dlgBtn);

// Abbruch: Abbrechen, nichts angelegt
await p.getByRole('button',{name:'Abbrechen'}).click(); await p.waitForTimeout(300);
log('nach-abbrechen-spalte', /Vokabeltest/.test(await seite()));
// Speichern
await p.getByRole('button', { name: '+ Leistung' }).click();
await p.getByRole('button', { name: /^Test Tests/ }).click();
await p.locator('input:visible').filter({ hasNot: p.locator('[type=date]') }).evaluateAll(()=>0).catch(()=>{});
const name = p.getByLabel('Name', { exact: false }).first();
await name.fill('Vokabeltest QA').catch(async()=>{ await p.locator('label:has-text("Name") input').fill('Vokabeltest QA'); });
await p.getByRole('button',{name:'Anlegen'}).click(); await p.waitForTimeout(600);
log('nach-anlegen-spalte', /Vokabeltest QA/.test(await seite()));
await shot(p, 'u3-leistung-fhd-2-angelegt');
// Wert eintragen in neue Spalte (erste Zelle), Speicherstand beobachten
const idx = await p.locator('th').evaluateAll(a=>a.findIndex(x=>/Vokabeltest QA/.test(x.innerText)));
const zelle = p.locator('tbody tr').first().locator('td input').last();
log('zellen', await p.locator('tbody tr').first().locator('td input').count());
await zelle.fill('11'); await zelle.press('Enter'); await p.waitForTimeout(500);
log('gesamt-nach-eintrag', (await p.locator('tbody tr').first().innerText()).replace(/\s+/g,' '));
await p.goto(basis + '/'); await p.goto(basis + '/kurs/f-fos12'); await p.waitForTimeout(800);
log('wieder-geoeffnet', { spalte: /Vokabeltest QA/.test(await seite()), zeile: (await p.locator('tbody tr').first().innerText()).replace(/\s+/g,' ') });
await shot(p, 'u3-leistung-fhd-3-wieder-geoeffnet');
// Klassenleitung / Halbjahr / Notenstand
for (const r of ['/klassenleitung','/halbjahr/f-fos12','/notenstand/f-fos12','/muendlich']) {
  await p.goto(basis + r); await p.waitForTimeout(700);
  log('route'+r, (await p.locator('main').innerText().catch(()=>'')).replace(/\s+/g,' ').slice(0, 420));
  await shot(p, 'u3'+r.replace(/\//g,'-')+'-fhd');
}
await b.close(); s.close();
writeFileSync('ergebnisse/u3-leistung-1.json', JSON.stringify(erg, null, 1));
