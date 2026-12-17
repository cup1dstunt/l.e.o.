// U5: Hauptwege bei 1920×1080, 1366×768, 1024×768, 768×1024 und Handy 390×844: Überlauf, abgeschnittene Texte, kleine Tippziele.
import { server, chromium, GERAETE, neuerKontext, ausDatei, shot } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const erg = []; const log = (o) => { erg.push(o); console.log(JSON.stringify(o)); };
const { s, basis } = await server();
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const SEITEN = ['/', '/stundenplan', '/planung', '/klassen', '/kurs/f-fos12', '/stunde/f-fos12', '/klausur/f-fos12?l=f-fos12-k2', '/nachschreiben', '/halbjahr/f-fos12', '/klassenleitung', '/interaktiv', '/gruppenarbeit', '/mehr'];
for (const [gn, g] of Object.entries(GERAETE)) {
  const { p } = await neuerKontext(b, basis, g, { uhr: '2026-12-17T10:15:00' });
  await ausDatei(p, basis);
  for (const r of SEITEN) {
    await p.goto(basis + r); await p.waitForTimeout(600);
    const m = await p.evaluate(() => {
      const klein = []; let abg = 0;
      for (const e of document.querySelectorAll('a,button,input,select,[role=button]')) {
        const r = e.getBoundingClientRect(); if (!r.width || !e.offsetParent) continue;
        if (r.height < 32 || r.width < 32) klein.push((e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 18));
      }
      for (const e of document.querySelectorAll('body *')) { const cs = getComputedStyle(e); if (e.offsetParent && cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) abg++; }
      return { scrollX: document.documentElement.scrollWidth > innerWidth + 1, scrollW: document.documentElement.scrollWidth, klein: klein.length, kleinBeispiele: [...new Set(klein)].slice(0, 4), abgeschnitten: abg };
    });
    log({ geraet: gn, seite: r, ...m });
    if (['fhd', 'handy'].includes(gn) && ['/', '/stunde/f-fos12', '/kurs/f-fos12'].includes(r)) await shot(p, `u5-${gn}-${r.replace(/[^a-z0-9]+/gi, '-')}`);
  }
  await p.context().close();
}
await b.close(); s.close();
writeFileSync('ergebnisse/u5-geraete.json', JSON.stringify(erg, null, 1));
