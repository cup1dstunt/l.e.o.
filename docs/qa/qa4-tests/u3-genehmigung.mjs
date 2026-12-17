import { server, chromium, GERAETE, neuerKontext, ausDatei, shot } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const erg = {}; 
const { s, basis } = await server();
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T10:15:00' });
await ausDatei(p, basis);
// alle Klassen/Klausuren durchgehen: Quote und welches Formular erscheint
const klassen = await (async()=>{ await p.goto(basis+'/klassen'); await p.waitForTimeout(600); return [...new Set(await p.locator('a[href^="/kurs/"]').evaluateAll(a=>a.map(x=>x.getAttribute('href'))))]; })();
for (const k of klassen) {
  const id = k.split('/')[2];
  for (const n of [1,2]) {
    await p.goto(basis + `/klausur/${id}?l=${id}-k${n}`); await p.waitForTimeout(600);
    const t = (await p.locator('main').innerText()).replace(/\s+/g,' ');
    const m = t.match(/(\d+ von \d+ unter [^·]*\([^)]*\)[^B]{0,40}?)(?= Schnitt|$)/);
    const quote = (t.match(/\d+ von \d+ unter \d+ NP[^S]*?(?=Schnitt)/)||t.match(/\d+ von \d+ [^S]{0,60}/)||[''])[0];
    const form = /Zur Genehmigung geben/.test(t) ? 'Genehmigung' : /Zum Einreichen beilegen/.test(t) ? 'Einreichen' : 'keins';
    erg[`${id}-k${n}`] = { quote: quote.trim(), form, vorlaeufig: /Vorläufig/.test(t) };
    console.log(id, n, JSON.stringify(erg[`${id}-k${n}`]));
  }
}
await b.close(); s.close();
writeFileSync('ergebnisse/u3-genehmigung.json', JSON.stringify(erg, null, 1));
