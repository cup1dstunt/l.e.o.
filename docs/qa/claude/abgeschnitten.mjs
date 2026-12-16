// Sucht Elemente, deren Inhalt breiter ist als der sichtbare Kasten und die nicht scrollbar sind (overflow hidden/clip) bzw. scrollbar ohne Hinweis. Pro Seite und Breite.
import { chromium, server, start } from './lib.mjs';
const { s, basis } = await server(); const b = await chromium.launch();
const M = [['ipad-hoch', 768, 1024, true], ['ipad-quer', 1024, 768, true], ['laptop', 1366, 768, false], ['fhd', 1920, 1080, false]];
const S = ['/planung/f-fos11e', '/planung/f-bka', '/klassen', '/kurs/f-fos11e', '/stunde/f-fos11e', '/halbjahr', '/auswertung/f-fos11e', '/mehr', '/planung?reiter=interaktiv', '/stundenplan', '/schueler'];
for (const [n, w, h, t] of M) {
  const { ctx, p } = await start(b, basis, { width: w, height: h }, { touch: t, dsf: 1, ctx: { locale: 'de-DE', timezoneId: 'Europe/Berlin' } });
  for (const u of S) {
    await p.goto(basis + u); await p.waitForTimeout(800);
    const r = await p.evaluate(() => {
      const sel = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
      return [...document.querySelectorAll('main *')].filter((e) => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return r.width > 40 && e.scrollWidth > e.clientWidth + 6 && ['hidden', 'clip', 'auto', 'scroll'].includes(cs.overflowX) && cs.display !== 'inline'; })
        .map((e) => `${sel(e)} ox=${getComputedStyle(e).overflowX} sichtbar=${e.clientWidth} gesamt=${e.scrollWidth}`).slice(0, 6);
    });
    if (r.length) console.log(n, u, '\n  ' + r.join('\n  '));
  }
  await ctx.close();
}
await b.close(); s.close();
