// Tafel-Reiter (Aufgabe, Timer, Namen ziehen, Gruppen, Klausur-Uhr, Erinnerung) bei 1920×1080,
// 3840×2160 und 2560×1440@1.5: Scrollen, kleinste Schrift, alle sichtbaren Knöpfe unter der
// Tippflächen-Grenze (56 px bzw. 5,2 % der Höhe) mit Beschriftung.
// Aufruf: LEO_CHROMIUM=... node docs/qa/tafel-080/proben/tafel-reiter.mjs [--ausgabe json]
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { browserStarten, kontext, webServer, SICHERUNG, ERGEBNISSE, BILDER } from './lib.mjs';

const AUSGABE = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : path.join(ERGEBNISSE, 'tafel-reiter.json');
const PW = 'rundgang-1234';
const REITER = ['Aufgabe', 'Timer', 'Namen ziehen', 'Gruppen', 'Klausur-Uhr', 'Erinnerung'];
const browser = await browserStarten();
const web = await webServer({ build: 'build-test' });
const ergebnisse = [];
for (const { b: B, h: H, d: D } of [{ b: 1920, h: 1080, d: 1 }, { b: 3840, h: 2160, d: 1 }, { b: 2560, h: 1440, d: 1.5 }]) {
  const ctx = await kontext(browser, { width: B, height: H }, { deviceScaleFactor: D });
  await ctx.route(/\/(WebUntis|ferien)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage(); p.setDefaultTimeout(20000);
  await p.goto(web.url + '/');
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: /Einspielen und starten/ }).click();
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 5000 }).catch(() => {});
  const kursId = await p.evaluate(() => { const d = window.__leo.app.d; return (d.kurse.find((k) => k.id === 'f-fos11w') ?? d.kurse[0]).id; });
  await p.goto(`${web.url}/stunde/${kursId}?datum=2026-12-15&beginn=09:45`);
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const d = window.__leo.app.d; const k = d.kurse.find((x) => x.id === document.location.pathname.split('/')[2]);
    const key = Object.keys(k.lernstoff).sort().at(-1); const jetzt = new Date().toISOString();
    k.lernstoff[key].mitmachen = { id: 'c'.repeat(16), token: 't', code: '123456', basis: location.origin, privat: { kty: 'EC' }, anonym: false, erstellt: jetzt,
      namen: Array.from({ length: 20 }, (_, i) => ({ sid: `s${i}`, name: `Kind ${i + 1}` })), fragen: [{ nr: 1, start: jetzt, art: 'umfrage', text: 'Test', optionen: ['Ja', 'Nein'], antworten: [] }] };
    window.__leo.speichern();
  });
  await p.getByRole('button', { name: /Mitmachen/ }).first().click();
  await p.getByRole('button', { name: 'An die Tafel' }).click();
  await p.locator('.beamer').waitFor();
  for (const tab of REITER) {
    await p.locator('.beamer header button').filter({ hasText: new RegExp('^\\s*' + tab.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$') }).first().click();
    await p.waitForTimeout(350);
    const m = await p.evaluate(() => {
      const b = document.querySelector('.beamer');
      const sicht = (e) => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      const kn = [...b.querySelectorAll('main button, main a[role=button], main summary, main input')].filter(sicht).map((e) => ({ text: (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40), h: Math.round(e.getBoundingClientRect().height), cls: e.className }));
      let klein = 999, kleinText = '';
      for (const e of b.querySelectorAll('*')) {
        if (!sicht(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)) continue;
        const g = e instanceof SVGElement ? parseFloat(getComputedStyle(e).fontSize) * (() => { const m = e.getScreenCTM(); return m ? Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) : 1; })() : parseFloat(getComputedStyle(e).fontSize);
        if (g < klein) { klein = g; kleinText = e.textContent.trim().slice(0, 40); }
      }
      return { scroll: [b.scrollHeight - b.clientHeight, b.scrollWidth - b.clientWidth], klein, kleinText, kn };
    });
    const grenze = Math.min(56, H * 0.052);
    const kleinKnoepfe = m.kn.filter((x) => x.h < grenze - 1);
    ergebnisse.push({ breite: B, hoehe: H, dpr: D, reiter: tab, scroll: m.scroll, klein: m.klein, kleinText: m.kleinText, grenze: Math.round(grenze), kleinKnoepfe: kleinKnoepfe.slice(0, 8), anzahlKlein: kleinKnoepfe.length });
    console.log(`${B}×${H}@${D} ${tab.padEnd(12)} scroll ${m.scroll.join('/')} Schrift ${m.klein.toFixed(1)} („${m.kleinText.slice(0, 22)}“) kleine Knöpfe ${kleinKnoepfe.length}: ${kleinKnoepfe.slice(0, 5).map((x) => `${x.text}(${x.h})`).join(', ')}`);
    if (kleinKnoepfe.length) await p.screenshot({ path: path.join(BILDER, `tafel-reiter-${tab.replace(/ /g, '')}-${B}x${H}@${D}.png`) });
  }
  await ctx.close();
}
writeFileSync(AUSGABE, JSON.stringify({ ergebnisse }, null, 2));
await browser.close(); web.close();
process.exit(ergebnisse.some((x) => x.anzahlKlein > 0) ? 1 : 0);
