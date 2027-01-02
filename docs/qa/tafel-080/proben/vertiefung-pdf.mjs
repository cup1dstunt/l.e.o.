// PDF an der Tafel mit Timer: 1920×1080, 3840×2160 (100 %) und 2560×1440 CSS bei deviceScaleFactor 1.5
// (4K, 150 % Windows-Skalierung). Prüft „Ganze Seite“ mit Timer neben dem PDF und „Breite“ mit schwebendem
// Timer: Größen, Schrift, Tippflächen, kein Scrollen, Timer läuft/pausiert. Keine Geräteprüfung.
// Aufruf: LEO_CHROMIUM=... node docs/qa/tafel-080/proben/vertiefung-pdf.mjs [--ausgabe json]
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import {
  browserStarten, kontext, webServer, dienstProzess, leoEinrichten, geh, tafelSchliessen,
  ERGEBNISSE, BILDER, REPO
} from './lib.mjs';

const AUSGABE = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : path.join(ERGEBNISSE, 'vertiefung-pdf.json');
const PDF = path.join(REPO, 'docs/konzept/methodenkarten/beispiel-gruppenpuzzle-ohne-rueckkehr.pdf');
const GROESSEN = [
  { b: 1920, h: 1080, d: 1, name: '1080' },
  { b: 3840, h: 2160, d: 1, name: '4k' },
  { b: 2560, h: 1440, d: 1.5, name: '4k150' }
];
const ergebnisse = [];
const browser = await browserStarten();
for (const { b: B, h: H, d: D, name } of GROESSEN) {
  const r = { pruefung: `PDF Timer ${name}`, css: `${B}×${H}`, dpr: D, status: 'Fehler', fehler: [], hinweise: [], schritte: [] };
  let ctx, web, dienst;
  try {
    dienst = await dienstProzess({});
    web = await webServer({ build: 'build', proxyPort: dienst.port });
    ctx = await kontext(browser, { width: B, height: H }, { deviceScaleFactor: D });
    await ctx.route(/\/(WebUntis|ferien)\/|openholidaysapi/, (x) => x.fulfill({ status: 503, body: '{}' }));
    const p = await ctx.newPage(); p.setDefaultTimeout(20000);
    p.on('pageerror', (e) => r.fehler.push(e.message.split('\n')[0]));
    await leoEinrichten(p, web.url);
    await geh(p, '/tafel?werkzeug=pdf');
    await p.locator('.beamer').waitFor();
    await p.locator('.beamer header .umschalter').getByRole('button', { name: 'PDF', exact: true }).click();
    await p.getByRole('button', { name: 'PDF öffnen …' }).waitFor();
    await p.locator('.beamer input[type=file]').setInputFiles(PDF);
    await p.locator('.pdf .blatt').waitFor({ timeout: 15000 });
    const messen = () => p.evaluate(() => {
      const b = document.querySelector('.beamer');
      const q = (s) => document.querySelector(s);
      const box = (s) => { const e = q(s); if (!e) return null; const x = e.getBoundingClientRect(); const st = getComputedStyle(e); return { w: +x.width.toFixed(1), h: +x.height.toFixed(1), x: +x.x.toFixed(1), y: +x.y.toFixed(1), font: +parseFloat(st.fontSize).toFixed(2), minH: [...e.querySelectorAll('button')].filter((y) => y.offsetParent).map((y) => +y.getBoundingClientRect().height.toFixed(1)) }; };
      const bq = b.getBoundingClientRect();
      const s = q('.schwebe');
      const inner = s ? s.getBoundingClientRect() : null;
      return {
        scroll: [b.scrollHeight - b.clientHeight, b.scrollWidth - b.clientWidth],
        daneben: box('.daneben'), danZeit: box('.dan-zeit'), danAufgabe: box('.dan-aufgabe'), schwebe: box('.schwebe'), schwebeZeit: box('.schwebe .sw-zeit'), schwebeAufgabe: box('.schwebe .sw-aufgabe'),
        schwebeKnopfMin: s ? Math.min(...[...s.querySelectorAll('button')].filter((y) => y.offsetParent).map((y) => y.getBoundingClientRect().height)) : null,
        schwebeImBild: inner ? inner.left >= bq.left - 1 && inner.right <= bq.right + 1 && inner.top >= bq.top - 1 && inner.bottom <= bq.bottom + 1 : null,
        schwebeText: s ? s.innerText.replace(/\s+/g, ' ').trim().slice(0, 80) : null
      };
    });
    // Ganze Seite + Timer (neben dem PDF)
    await p.getByRole('button', { name: '+ Timer', exact: true }).click();
    await p.locator('.daneben').waitFor({ timeout: 8000 });
    r.ganzeSeite = await messen();
    if (r.ganzeSeite.scroll[0] > 0 || r.ganzeSeite.scroll[1] > 0) throw new Error(`Tafel scrollt (Ganze Seite): ${r.ganzeSeite.scroll}`);
    if (!r.ganzeSeite.daneben || r.ganzeSeite.daneben.w < 200) throw new Error('Timer neben dem PDF fehlt oder ist zu schmal');
    r.schritte.push('Ganze Seite mit Timer neben dem PDF gemessen');
    if (name !== '1080') await p.screenshot({ path: path.join(BILDER, `pdf-timer-daneben-${name}.png`) });
    // Breite + schwebender Timer
    await p.getByRole('group', { name: 'Größe' }).getByRole('button', { name: 'Breite', exact: true }).click();
    await p.locator('.schwebe').waitFor({ timeout: 8000 });
    r.schwebe = await messen();
    if (r.schwebe.scroll[0] > 0 || r.schwebe.scroll[1] > 0) throw new Error(`Tafel scrollt (Breite): ${r.schwebe.scroll}`);
    if (!r.schwebe.schwebeImBild) throw new Error('Schwebender Timer ragt aus der Tafel heraus');
    if (r.schwebe.schwebeAufgabe && r.schwebe.schwebeAufgabe.font < H / 60 - 0.2) r.hinweise.push(`Aufgabentext im schwebenden Timer ${r.schwebe.schwebeAufgabe.font} px, Grenze ${(H / 60).toFixed(1)} px`);
    if (r.schwebe.schwebeKnopfMin < Math.min(56, H * 0.052) - 1) r.hinweise.push(`Schwebender Timer: kleinste Tippfläche ${r.schwebe.schwebeKnopfMin.toFixed(1)} px, Grenze ${Math.round(Math.min(56, H * 0.052))} px`);
    // Timer läuft und pausiert
    const zeitFeld = p.locator('.schwebe .sw-zeit');
    const vorher = (await zeitFeld.innerText()).trim();
    await p.locator('.schwebe .sw-knoepfe .knopf.haupt').click();
    await p.waitForTimeout(1300);
    const laeuft = (await zeitFeld.innerText()).trim();
    if (laeuft === vorher) throw new Error(`Timer läuft nicht: ${vorher} → ${laeuft}`);
    await p.locator('.schwebe .sw-knoepfe .knopf.haupt').click();
    const pause1 = (await zeitFeld.innerText()).trim();
    await p.waitForTimeout(1200);
    const pause2 = (await zeitFeld.innerText()).trim();
    if (pause1 !== pause2) throw new Error(`Timer pausiert nicht: ${pause1} → ${pause2}`);
    r.timer = { vorher, laeuft, pause1, pause2 };
    r.schritte.push('Schwebender Timer läuft und pausiert');
    await p.screenshot({ path: path.join(BILDER, `pdf-timer-schwebe-${name}.png`) });
    await p.locator('.beamer header button', { hasText: 'Beenden' }).first().click();
    await p.getByRole('heading', { name: 'Tafel beendet' }).waitFor();
    r.status = 'bestanden';
  } catch (e) {
    r.fehler.push(e.message.split('\n')[0]);
    try {
      const p = ctx?.pages()[0];
      if (p) { r.bild = path.join(BILDER, `vertiefung-pdf-${name}-fehler.png`); await p.screenshot({ path: r.bild }).catch(() => {}); }
    } catch { /* best effort */ }
  } finally {
    await ctx?.close(); web?.close(); dienst?.stop();
  }
  ergebnisse.push(r);
  console.log(`${r.status === 'bestanden' ? 'OK  ' : 'FEHL'} PDF ${name}: ${r.fehler.join('; ') || r.hinweise.join('; ') || 'bestanden'}`);
}
writeFileSync(AUSGABE, JSON.stringify({ ergebnisse }, null, 2));
console.log(JSON.stringify(ergebnisse, null, 2));
const streng = process.env.LEO_STRENG === '1';
process.exit(ergebnisse.every((r) => r.status === 'bestanden' && (!streng || !r.hinweise.length)) ? 0 : 1);
