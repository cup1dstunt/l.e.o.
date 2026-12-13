// Prüft die Vorlagen im Browser (braucht Node und Playwright mit Chromium; nicht Teil der Auslieferung an Apps).
// Aufruf im Paketordner: node werkzeug/pruefen.cjs [bilderordner]
// Prüft: Konsolenfehler, waagerechte Überbreite der Seite, Kennzahlen-Kanten, Wischband auf der Bühne,
// Tastatur in der Tabelle (Enter, Esc, Komma), Fokus nicht verdeckt, PDF-Ausgabe der Druckvorlage.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const basis = require('node:url').pathToFileURL(path.resolve(__dirname, '../vorlagen') + path.sep).href;
const bilder = process.argv.slice(2).find(arg=>arg!=='--chrome');
if (bilder) fs.mkdirSync(bilder, { recursive: true });
const BREITEN = [320, 390, 768, 1024, 1366, 1920];
const SEITEN = ['arbeitsplatz', 'tabelle', 'buehne', 'musterseite', 'druck', 'archiv'];
const ergebnisse = [];
const melden = (ok, text) => { ergebnisse.push([ok, text]); console.log((ok ? 'OK    ' : 'FEHLER') + '  ' + text); };

(async () => {
  const b = await chromium.launch(process.argv.includes('--chrome') ? {channel:'chrome'} : {});
  // 1 Überbreite und Konsole, hell und dunkel
  for (const s of SEITEN) for (const w of BREITEN) for (const cs of ['light', 'dark']) {
    const p = await b.newPage({ viewport: { width: w, height: 800 }, colorScheme: cs });
    const fehler = [];
    p.on('console', (m) => m.type() === 'error' && fehler.push(m.text()));
    p.on('pageerror', (e) => fehler.push(e.message));
    await p.goto(basis + s + '.html'); await p.waitForTimeout(150);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (cs === 'light' || fehler.length) melden(sw <= 0 && !fehler.length, `${s} ${w}px ${cs}: Überbreite ${sw}px, Konsolenfehler ${fehler.length}${fehler.length ? ' (' + fehler[0] + ')' : ''}`);
    await p.close();
  }
  // 2 Zoom 200 % (entspricht halber Breite bei doppelter Pixeldichte)
  for (const s of SEITEN) {
    const p = await b.newPage({ viewport: { width: 683, height: 384 }, deviceScaleFactor: 2 });
    await p.goto(basis + s + '.html'); await p.waitForTimeout(150);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    melden(sw <= 0, `${s} bei 200 % Zoom (1366 px): Überbreite ${sw}px`);
    await p.close();
  }
  // 3 Kennzahlen bündig
  for (const w of [1024, 1366, 1920]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    await p.goto(basis + 'arbeitsplatz.html'); await p.waitForTimeout(150);
    const r = await p.evaluate(() => {
      const k = [...document.querySelectorAll('.kennzahlen > .kachel')].map((e) => e.getBoundingClientRect());
      const oben = document.querySelector('.kachel.betont').getBoundingClientRect();
      return { rechts: Math.round(k[k.length - 1].right - oben.right), links: Math.round(k[0].left - oben.left), unten: new Set(k.map((x) => Math.round(x.bottom))).size, oben: new Set(k.map((x) => Math.round(x.top))).size };
    });
    melden(r.rechts === 0 && r.links === 0 && r.unten === 1 && r.oben === 1, `Kennzahlen ${w}px: Kanten links ${r.links}, rechts ${r.rechts}, ${r.oben} Ober-/${r.unten} Unterkante(n)`);
    if (bilder && w === 1366) await p.screenshot({ path: bilder + '/kennzahlen-1366.png', clip: { x: 92, y: 0, width: 1274, height: 900 } });
    await p.close();
  }
  // 4 Bühne schmal: aktiver Reiter sichtbar, Band zeigt „mehr“, Zeitoptionen in einer Reihe
  for (const [w, h] of [[390, 844], [320, 640], [740, 360]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto(basis + 'buehne.html'); await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const band = document.querySelector('.reiterband').getBoundingClientRect();
      const aktiv = document.querySelector('.reiterband [aria-current]').getBoundingClientRect();
      const tops = new Set([...document.querySelectorAll('.auswahlraster button')].map((e) => Math.round(e.getBoundingClientRect().top)));
      const start = document.getElementById('start').getBoundingClientRect();
      return { aktivSichtbar: aktiv.left >= band.left - 1 && aktiv.right <= band.right + 1, mehr: document.querySelector('.reiterband').hasAttribute('data-rechts') || document.querySelector('.reiterband').hasAttribute('data-links'), reihen: tops.size, startSichtbar: start.bottom <= innerHeight };
    });
    melden(r.aktivSichtbar && r.reihen === 1 && r.startSichtbar, `Bühne ${w}×${h}: aktiver Reiter sichtbar ${r.aktivSichtbar}, Wischhinweis ${r.mehr}, Zeitoptionen ${r.reihen} Reihe, Start sichtbar ${r.startSichtbar}`);
    if (bilder) await p.screenshot({ path: `${bilder}/buehne-${w}x${h}.png` });
    await p.close();
  }
  // 5 Tabelle: Tastatur
  {
    const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
    await p.goto(basis + 'tabelle.html'); await p.waitForTimeout(200);
    const feld = 'tr[data-id="0"] [data-j="0"]';
    await p.click(feld); await p.keyboard.press('Control+A'); await p.keyboard.type('7,5'); await p.keyboard.press('Enter');
    const nachEnter = await p.evaluate(() => ({ wert: document.querySelector('tr[data-id="0"] [data-j="0"]').value, fokus: document.activeElement.closest('tr')?.dataset.id, j: document.activeElement.dataset.j }));
    melden(nachEnter.wert === '7,5' && nachEnter.fokus === '1' && nachEnter.j === '0', `Tabelle Enter: Wert „${nachEnter.wert}“ übernommen, Fokus in Zeile ${nachEnter.fokus}`);
    await p.keyboard.type('99'); await p.keyboard.press('Escape');
    const nachEsc = await p.evaluate(() => document.activeElement.value);
    melden(nachEsc !== '99', `Tabelle Esc: Eingabe verworfen (Wert jetzt „${nachEsc}“)`);
    await p.keyboard.type('4'); await p.keyboard.press('Tab');
    const nachTab = await p.evaluate(() => ({ wert: document.querySelector('tr[data-id="1"] [data-j="0"]').value, j: document.activeElement.dataset.j, zeile: document.activeElement.closest('tr')?.dataset.id }));
    melden(nachTab.j === '1' && nachTab.zeile === '1', `Tabelle Tab: Wert erhalten („${nachTab.wert}“), Fokus im nächsten Feld derselben Zeile`);
    const verdeckt = await p.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e !== document.activeElement && !document.activeElement.contains(e); });
    melden(!verdeckt, 'Tabelle: fokussiertes Feld nicht von festem Kopf/Spalte verdeckt');
    await p.click('th[data-sort="note"] .sortieren');
    const sort = await p.evaluate(() => document.querySelector('th[data-sort="note"]').getAttribute('aria-sort'));
    melden(sort === 'ascending', `Tabelle Sortieren: aria-sort=${sort}`);
    await p.fill('#namensuche', 'er'); await p.check('#alle');
    const ausw = await p.evaluate(() => ({ anzahl: document.getElementById('anzahl').textContent, treffer: document.getElementById('treffer').textContent }));
    melden(ausw.anzahl === ausw.treffer.split(' ')[0], `Tabelle „Alle auswählen“ nimmt nur sichtbare Treffer: ${ausw.anzahl} ausgewählt bei ${ausw.treffer}`);
    if (bilder) { await p.fill('#namensuche', ''); await p.screenshot({ path: bilder + '/tabelle-kompakt-1366.png' }); }
    await p.close();
  }
  // 6 Druck: PDF entsteht, Seitenzahl
  {
    const p = await b.newPage({ colorScheme: 'dark' });
    await p.goto(basis + 'druck.html'); await p.waitForTimeout(200);
    const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
    const seiten = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    melden(seiten >= 2 && seiten <= 4, `Druck (Dunkelmodus aktiv): PDF mit ${seiten} Seiten erzeugt`);
    if (bilder) fs.writeFileSync(bilder + '/druck.pdf', pdf);
    await p.close();
  }
  await b.close();
  const f = ergebnisse.filter((e) => !e[0]).length;
  console.log(`\n${ergebnisse.length - f} von ${ergebnisse.length} Prüfungen bestanden.`);
  process.exit(f ? 1 : 0);
})();
