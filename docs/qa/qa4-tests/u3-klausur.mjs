import { server, chromium, GERAETE, neuerKontext, ausDatei, shot } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const erg = []; const log = (k, v) => { erg.push({ k, v }); console.log(k, '|', typeof v === 'string' ? v : JSON.stringify(v)); };
const { s, basis } = await server();
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T10:15:00' });
await ausDatei(p, basis);
await p.goto(basis + '/kurs/f-fos12'); await p.waitForTimeout(800);
await p.locator('th').filter({ hasText: 'Klausur 2' }).first().click();
await p.getByText('Klausur auswerten').first().click(); await p.waitForTimeout(900);
log('url', p.url().replace(basis, ''));
const txt = async () => (await p.locator('main').innerText()).replace(/\s+/g, ' ');
log('auswertung', (await txt()).slice(0, 1800));
await shot(p, 'u3-klausur-fhd-2-auswertung');
await p.screenshot({ path: 'bilder/u3-klausur-fhd-2b-voll.png', fullPage: true });
log('knoepfe', await p.locator('main a, main button').evaluateAll(a => a.map(x => x.innerText.replace(/\s+/g, ' ').slice(0, 50)).filter(Boolean)));
// Einreichen / Genehmigung
for (const n of [/Zum Einreichen beilegen/, /Zur Genehmigung geben/]) {
  const c = await p.getByText(n).count(); log('form-' + n.source, c);
}
// Ausfallquote umschalten: Link "stattdessen"
const links = await p.locator('main button, main a').evaluateAll(a => a.map(x => x.innerText.replace(/\s+/g, ' ')).filter(t => /Genehmig|Einreich|stattdessen|beileg/i.test(t)));
log('form-links', links);
await b.close(); s.close();
writeFileSync('ergebnisse/u3-klausur-1.json', JSON.stringify(erg, null, 1));
