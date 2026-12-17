import { server, chromium, GERAETE, neuerKontext, ausDatei, shot } from './lib.mjs';
const { s, basis } = await server();
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T10:15:00' });
await ausDatei(p, basis);
for (const r of ['/auswertung', '/anwesenheit', '/woche']) {
  await p.goto(basis + r); await p.waitForTimeout(800);
  console.log(r, (await p.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 300));
  await shot(p, 'u3' + r.replace('/', '-') + '-fhd');
}
await b.close(); s.close();
