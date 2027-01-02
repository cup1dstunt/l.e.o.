// Verfügbarkeit in der Oberfläche: Sammlung (alle Katalogformate, auch eingeklappte) und Schnellstart
// in L.E.O.- und Leo-Live-Build. Prüft die sichtbaren Einträge und die beabsichtigten Unterschiede
// (Galerie im Schnellstart nur Text, in der Sammlung Text/Datei/beides).
// Aufruf: LEO_CHROMIUM=... node docs/qa/tafel-080/proben/inventar-browser.mjs [--ausgabe json]
import path from 'node:path';
import { writeFileSync, readFileSync } from 'node:fs';
import { browserStarten, kontext, webServer, PW, SICHERUNG, geh, ERGEBNISSE, REPO } from './lib.mjs';

const AUSGABE = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : path.join(ERGEBNISSE, 'inventar-browser.json');
const INVENTAR = JSON.parse(readFileSync(path.join(REPO, 'docs/qa/tafel-080/inventar.json'), 'utf8'));
const browser = await browserStarten();
const ergebnisse = [];
for (const ausgabe of ['leo', 'live']) {
  const live = ausgabe === 'live';
  const web = await webServer({ build: live ? 'build-live' : 'build', blockAbgleich: true });
  const ctx = await kontext(browser, { width: 1366, height: 900 });
  const p = await ctx.newPage(); p.setDefaultTimeout(15000);
  const fehler = []; p.on('pageerror', (e) => fehler.push(e.message.split('\n')[0]));
  const r = { ausgabe, fehler, status: 'Fehler' };
  try {
    await p.goto(web.url + '/');
    if (live) {
      await p.locator('input[type=password]').first().fill(PW);
      await p.locator('input[type=password]').nth(1).fill(PW);
      await p.getByRole('button', { name: 'Festlegen und starten' }).click();
      await p.locator('.livestart').waitFor({ timeout: 15000 });
    } else {
      await p.getByText('Ich habe eine L.E.O.-Datei').click();
      await p.locator('input[type=file]').setInputFiles(SICHERUNG);
      await p.locator('input[type=password]').first().fill(PW);
      await p.getByRole('button', { name: /Einspielen und starten/ }).click();
      await p.locator('input[type=password]').nth(1).fill(PW);
      await p.getByRole('button', { name: /Einspielen und starten/ }).click();
      await p.getByRole('button', { name: 'Später' }).click({ timeout: 4000 }).catch(() => {});
    }
    await geh(p, '/planung?reiter=interaktiv');
    await p.locator('#neu').waitFor();
    r.sammlung = await p.evaluate(() => {
      const alle = [...document.querySelectorAll('#neu button[data-format]')].map((b) => b.dataset.format);
      const sicht = (el) => { const q = el.getBoundingClientRect(); return q.width > 0 && q.height > 0; };
      return { alle, sichtbar: [...document.querySelectorAll('#neu button[data-format]')].filter(sicht).map((b) => b.dataset.format), weitereEingeklappt: document.querySelectorAll('#neu details:not([open]) button[data-format]').length };
    });
    if (r.sammlung.alle.length !== 38) throw new Error('Sammlung zeigt ' + r.sammlung.alle.length + ' statt 38 Formatkacheln');
    for (const f of INVENTAR.formate) if (!r.sammlung.alle.includes(f.art)) throw new Error('Format fehlt in der Sammlung: ' + f.art);
    await geh(p, '/schnellstart');
    await p.locator('.frageneditor').waitFor();
    r.schnellstart = await p.evaluate(() => {
      const bereiche = [...document.querySelectorAll('.frageneditor .arten button.chip, .frageneditor details.weitere button.chip')];
      return { anzahl: bereiche.length, namen: bereiche.map((b) => b.textContent.trim()), weitereOffen: document.querySelector('details.weitere')?.open ?? null };
    });
    if (r.schnellstart.anzahl !== 18) throw new Error('Schnellstart zeigt ' + r.schnellstart.anzahl + ' statt 18 Arten');
    // Galerie-Hinweis im Schnellstart: nur Text
    const weiter = p.locator('details.weitere');
    if (await weiter.count() && !(await weiter.evaluate((el) => el.open))) await weiter.locator('summary').click();
    await p.locator('.frageneditor').getByRole('button', { name: 'Galerie', exact: true }).click();
    r.galerieSchnellstartHinweis = (await p.locator('[data-test=galerie-hinweis]').innerText()).replace(/\s+/g, ' ');
    if (!/nur Text/.test(r.galerieSchnellstartHinweis)) throw new Error('Hinweis „nur Text“ fehlt im Schnellstart');
    // Sammlung: Galerie-Editor bietet text/beides/datei
    await geh(p, '/planung?reiter=interaktiv');
    await p.locator('#neu button[data-format=galerie]').click();
    const ed = p.locator('.editor'); await ed.waitFor();
    r.galerieSammlung = await ed.getByLabel('Abgabe pro Gruppe').locator('option').allInnerTexts();
    if (r.galerieSammlung.join('|') !== 'Text|Text oder Datei|Datei erforderlich') throw new Error('Galerie-Abgabemodi unerwartet: ' + r.galerieSammlung.join('|'));
    await ed.getByRole('button', { name: 'Abbrechen' }).click();
    r.status = 'bestanden';
  } catch (e) {
    r.fehler.push(e.message.split('\n')[0]);
  } finally {
    if (fehler.length) { r.status = 'Fehler'; r.fehler.push(...fehler); }
    ergebnisse.push(r);
    await ctx.close(); web.close();
  }
  console.log(`${r.status === 'bestanden' ? 'OK  ' : 'FEHL'} ${ausgabe}: Sammlung ${r.sammlung?.alle?.length} Kacheln (${r.sammlung?.weitereEingeklappt} eingeklappt), Schnellstart ${r.schnellstart?.anzahl} Arten, Galerie ${JSON.stringify(r.galerieSammlung)} ${r.fehler.join('; ')}`);
}
writeFileSync(AUSGABE, JSON.stringify({ ergebnisse }, null, 2));
console.log(JSON.stringify(ergebnisse, null, 2));
await browser.close();
process.exit(ergebnisse.every((r) => r.status === 'bestanden') ? 0 : 1);
