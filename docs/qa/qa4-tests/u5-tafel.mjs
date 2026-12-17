// U5: alle Tafel-Reiter bei 1920×1080 (DPR 1), 3840×2160 (DPR 1) und 1920×1080 CSS-px mit DPR 2.
import { server, chromium, neuerKontext, ausDatei, shot } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const erg = []; const log = (o) => { erg.push(o); console.log(JSON.stringify(o)); };
const { s, basis } = await server();
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const KONF = { 'fhd': { viewport: { width: 1920, height: 1080 }, dsf: 1 }, 'uhd': { viewport: { width: 3840, height: 2160 }, dsf: 1 }, 'fhd-dpr2': { viewport: { width: 1920, height: 1080 }, dsf: 2 } };
for (const [kn, g] of Object.entries(KONF)) {
  const { p } = await neuerKontext(b, basis, g, { uhr: '2026-12-17T10:15:00' });
  await ausDatei(p, basis);
  await p.goto(basis + '/stunde/f-fos12'); await p.waitForTimeout(900);
  await p.getByRole('button', { name: /Tafel/ }).first().click();
  await p.waitForTimeout(800);
  const real = await p.evaluate(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, zoom: Math.round(outerWidth / innerWidth * 100) / 100 }));
  const tabs = await p.locator('button').evaluateAll(a => a.filter(x => x.offsetParent && /^(Aufgabe|PDF|Timer|Namen ziehen|Gruppen|Mitmachen|Klausur-Uhr|Erinnerung)$/.test(x.innerText.trim())).map(x => x.innerText.replace(/\s+/g, ' ').trim()));
  log({ konf: kn, real, tabs });
  for (const t of [...new Set(tabs)]) {
    await p.getByRole('button', { name: t, exact: true }).last().click().catch(() => {}); await p.waitForTimeout(500);
    const m = await p.evaluate(() => {
      const kl = [], abg = [];
      let minPx = 99;
      for (const e of document.querySelectorAll('body *')) {
        if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
        const cs = getComputedStyle(e);
        if (e.children.length === 0 && e.textContent.trim()) { const f = parseFloat(cs.fontSize); const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0 && f < minPx) minPx = f; }
        if ((cs.overflow === 'hidden' || cs.textOverflow === 'ellipsis') && e.scrollWidth > e.clientWidth + 1 && e.textContent.trim()) abg.push(e.textContent.trim().slice(0, 30));
      }
      return { scrollX: document.documentElement.scrollWidth > innerWidth, kleinsteSchrift: minPx, abgeschnitten: abg.slice(0, 5) };
    });
    log({ konf: kn, reiter: t, ...m });
    await shot(p, `u5-tafel-${kn}-${t.toLowerCase().replace(/[^a-z]+/g, '-')}`, kn === 'uhd' ? { type: 'jpeg', quality: 60 } : {});
  }
  await p.context().close();
}
await b.close(); s.close();
writeFileSync('ergebnisse/u5-tafel.json', JSON.stringify(erg, null, 1));
