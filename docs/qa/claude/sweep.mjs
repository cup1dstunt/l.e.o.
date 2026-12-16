// Reihenfolge über Gerätematrix: Überlauf, kleine Ziele, nutzbare Breite, Position des Hauptknopfs. Bilder nach /tmp/sw.
import { chromium, server, start } from './lib.mjs';
const { s, basis } = await server();
const b = await chromium.launch();
const M = [
  ['ipad-hoch', 768, 1024, 2, true], ['ipad-quer', 1024, 768, 2, true], ['laptop', 1366, 768, 1, false], ['fhd', 1920, 1080, 1, false],
  ['qhd', 2560, 1440, 1, false], ['uhd', 3840, 2160, 1, false], ['win125', 1536, 864, 1, false], ['win150', 1280, 720, 1, false],
];
const S = ['/', '/stundenplan', '/kalender', '/klassen', '/planung', '/planung?reiter=klassen', '/planung?reiter=interaktiv', '/klassenleitung', '/nachschreiben', '/mehr', '/auswertung', '/schueler', '/klassen#'];
const klassen = process.argv[2] ? process.argv[2].split(',') : null;
for (const [n, w, h, dsf, touch] of M) {
  if (klassen && !klassen.includes(n)) continue;
  const { ctx, p } = await start(b, basis, { width: w, height: h }, { touch, dsf: touch ? 2 : 1 });
  for (const u of S) {
    await p.goto(basis + u); await p.waitForTimeout(700);
    const m = await p.evaluate((touch) => {
      const de = document.documentElement;
      const sicht = [...document.querySelectorAll('a,button,input,select,textarea,[role=button],[tabindex="0"]')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden'; });
      const klein = sicht.filter((e) => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height) < (touch ? 44 : 24); });
      const main = document.querySelector('main') ?? document.body;
      const mr = main.getBoundingClientRect();
      return { ueberlauf: de.scrollWidth - de.clientWidth, hoehe: de.scrollHeight, mainB: Math.round(mr.width), mainL: Math.round(mr.left), interaktiv: sicht.length, klein: klein.length, kleinBsp: klein.slice(0, 4).map((e) => (e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 20) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)) };
    }, touch);
    console.log(n, u, JSON.stringify(m));
    if (['/', '/klassenleitung', '/planung', '/klassen'].includes(u) || (u==='/planung?reiter=interaktiv')) await p.screenshot({ path: `/tmp/sw/${n}${u.replace(/[^a-z]/g, '_')}.png` });
  }
  if (p.konsole.length) console.log(n, 'KONSOLE', p.konsole);
  await ctx.close();
}
await b.close(); s.close();
