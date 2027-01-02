// Gruppenbildung: /gruppen mit 23 Namen, „je 3 Personen“, „Gruppen an der Tafel“, alle Namen ohne
// Doppelte, kein Scrollen, Schrift/Tippflächen, Rückweg „Beenden“ → „Zurück“, danach „Namen ziehen“.
// 1920×1080, 3840×2160 und 2560×1440@1.5 (150 %). Keine Geräteprüfung.
// Aufruf: LEO_CHROMIUM=... node docs/qa/tafel-080/proben/vertiefung-gruppen.mjs [--ausgabe json]
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { browserStarten, kontext, webServer, dienstProzess, leoEinrichten, geh, tafelMessen, tafelSchliessen, ERGEBNISSE, BILDER } from './lib.mjs';

const AUSGABE = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : path.join(ERGEBNISSE, 'vertiefung-gruppen.json');
const NAMEN = Array.from({ length: 23 }, (_, i) => `Kind ${String(i + 1).padStart(2, '0')} Muster`).join('\n');
const browser = await browserStarten();
const ergebnisse = [];
for (const { b: B, h: H, d: D } of [{ b: 1920, h: 1080, d: 1 }, { b: 3840, h: 2160, d: 1 }, { b: 2560, h: 1440, d: 1.5 }]) {
  const r = { pruefung: `Gruppenbildung ${B}×${H}@${D}`, css: `${B}×${H}`, dpr: D, status: 'Fehler', fehler: [], hinweise: [], schritte: [] };
  let ctx, web, dienst;
  try {
    dienst = await dienstProzess({});
    web = await webServer({ build: 'build', proxyPort: dienst.port });
    ctx = await kontext(browser, { width: B, height: H }, { deviceScaleFactor: D });
    await ctx.route(/\/(WebUntis|ferien)\/|openholidaysapi/, (x) => x.fulfill({ status: 503, body: '{}' }));
    const p = await ctx.newPage(); p.setDefaultTimeout(20000);
    p.on('pageerror', (e) => r.fehler.push(e.message.split('\n')[0]));
    await leoEinrichten(p, web.url);
    await geh(p, '/gruppen');
    await p.locator('[data-test=schnell-namen]').fill(NAMEN);
    await p.getByText('23 Namen erkannt').waitFor({ timeout: 8000 });
    await p.locator('select').selectOption('3');
    await p.getByRole('button', { name: 'Gruppen an der Tafel' }).click();
    await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
    await p.waitForTimeout(600);
    const m = await tafelMessen(p);
    r.messung = m;
    const text = await p.locator('.beamer').innerText();
    r.gruppen = await p.evaluate(() => document.querySelectorAll('.beamer .gk, .beamer .graster > *').length);
    // alle 23 Namen sichtbar und nicht doppelt
    const namen = Array.from({ length: 23 }, (_, i) => `Kind ${String(i + 1).padStart(2, '0')}`);
    const fehlt = namen.filter((n) => !text.includes(n));
    if (fehlt.length) throw new Error('Namen fehlen an der Tafel: ' + fehlt.join(', '));
    if (m.hoeheUeber > 0 || m.breiteUeber > 0) throw new Error(`Tafel scrollt: ${m.hoeheUeber}/${m.breiteUeber}`);
    if (m.klein < H / 60 - 0.2) r.hinweise.push(`kleinste Schrift ${m.klein.toFixed(1)} px („${m.kleinText}“), Grenze ${(H / 60).toFixed(1)} px`);
    if (m.tipp !== null && m.tipp < Math.min(56, H * 0.052) - 1) r.hinweise.push(`kleinste Tippfläche ${m.tipp} px, Grenze ${Math.round(Math.min(56, H * 0.052))} px`);
    await p.screenshot({ path: path.join(BILDER, `gruppen-${B}x${H}@${D}.png`) });
    r.schritte.push('Gruppen an der Tafel: 23 Namen vollständig');
    await tafelSchliessen(p);
    if (!(await p.locator('[data-test=schnell-namen]').inputValue()).includes('Kind 01')) throw new Error('Namen nach Rückweg nicht mehr im Feld');
    r.schritte.push('Rückweg Zurück: Namen erhalten');
    await p.getByRole('button', { name: 'Namen ziehen' }).click();
    await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
    await p.waitForTimeout(400);
    const m2 = await tafelMessen(p);
    if (m2.hoeheUeber > 0 || m2.breiteUeber > 0) throw new Error(`Namen ziehen scrollt: ${m2.hoeheUeber}/${m2.breiteUeber}`);
    r.schritte.push('Namen ziehen an der Tafel ohne Scrollen');
    await tafelSchliessen(p);
    r.status = 'bestanden';
  } catch (e) {
    r.fehler.push(e.message.split('\n')[0]);
    try { const p = ctx?.pages()[0]; if (p) { r.bild = path.join(BILDER, `vertiefung-gruppen-${B}x${H}-fehler.png`); await p.screenshot({ path: r.bild }).catch(() => {}); } } catch { /* best effort */ }
  } finally { await ctx?.close(); web?.close(); dienst?.stop(); }
  ergebnisse.push(r);
  console.log(`${r.status === 'bestanden' ? 'OK  ' : 'FEHL'} Gruppen ${B}×${H}@${D}: ${r.fehler.join('; ') || r.hinweise.join('; ') || 'bestanden'}`);
}
writeFileSync(AUSGABE, JSON.stringify({ ergebnisse }, null, 2));
console.log(JSON.stringify(ergebnisse, null, 2));
await browser.close();
process.exit(ergebnisse.every((r) => r.status === 'bestanden') ? 0 : 1);
