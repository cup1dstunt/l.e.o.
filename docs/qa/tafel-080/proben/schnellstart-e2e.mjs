// Praxislauf Schnellstart: jedes der 18 Formate in beiden Ausgaben bei 1920×1080 und 3840×2160.
// Weg je Lauf: Schnellstart → gültige Eingabe → Start → Tafel öffnen/schließen → Link kopieren →
// Handy /m/ tritt bei und antwortet → Ergebnis an der Tafel prüfen → Tafel schließen → Runde beenden.
// Aufruf: LEO_CHROMIUM=... node docs/qa/tafel-080/proben/schnellstart-e2e.mjs [--ausgabe datei.json]
import path from 'node:path';
import { writeFileSync, appendFileSync } from 'node:fs';
import {
  browserStarten, kontext, fehlerSammler, webServer, dienstProzess, leoEinrichten, liveEinrichten,
  geh, NAMEN_TEXT, raumCode, tafelMessen, tafelSchliessen, BILDER
} from './lib.mjs';
import { ARTEN, FORMATE, lehrerEingabe, schuelerAntwort } from './formate.mjs';

const AUSGABE = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : null;
const NUR = process.env.LEO_NUR?.split(',').filter(Boolean);
const AUSGABEN = (process.env.LEO_AUSGABEN ?? 'leo,live').split(',');
const GROESSEN = (process.env.LEO_GROESSEN ?? '1920x1080,3840x2160').split(',').map((x) => x.split('x').map(Number));

const erwartet = {
  umfrage: /Steigende Mieten/, janein: /Ja/, skala: /Skala|1|2|3|4|5/, quiz: /Auflösung|Steigende Mieten/i,
  schaetzen: /86|Schätz|Mitte/, reihenfolge: /Problem benennen/, zuordnen: /Übernachtungssteuer/,
  graph: /Graph|getroffen|Parabel/i, zufall: /Versuche|Würfel|Summe/i, daten: /Median|Boxplot|Mittel/i,
  wortwolke: /Massentourismus/i, frei: /Kurtaxe/, fragen: /Wird das Thema in der Klausur/, galerie: /Gruppe 1: Städte/,
  ampel: /Alles klar/, linie: /Zustimmung|72/, feedback: /Verständlich/, themen: /Altstadt/
};

const browser = await browserStarten();
const alle = [];
let laufend = 0;
for (const ausgabe of AUSGABEN) {
  const live = ausgabe === 'live';
  for (const [B, H] of GROESSEN) {
    let web, dienst;
    if (live) {
      web = await webServer({ build: 'build-live', blockAbgleich: true });
      dienst = await dienstProzess({ live: true, erlaubt: web.url });
      web.setCsp(dienst.url);
    } else {
      dienst = await dienstProzess({});
      web = await webServer({ build: 'build', proxyPort: dienst.port });
    }
    const fehler = [];
    const tctx = await kontext(browser, { width: B, height: H });
    const p = await tctx.newPage();
    fehlerSammler(p, `${ausgabe}-${B}`, fehler);
    p.setDefaultTimeout(20000);
    const sctx = await kontext(browser, { width: 390, height: 844 }, { permissions: [] });
    const handy = await sctx.newPage();
    fehlerSammler(handy, `handy-${ausgabe}-${B}`, fehler);
    handy.setDefaultTimeout(15000);
    try {
      if (live) await liveEinrichten(p, web.url, dienst.url); else await leoEinrichten(p, web.url);
    } catch (e) {
      console.log(`SETUP FEHLER ${ausgabe} ${B}x${H}: ${e.message.split('\n')[0]}`);
      await tctx.close(); await sctx.close(); web.close(); dienst.stop();
      continue;
    }
    for (const art of ARTEN) {
      if (NUR && !NUR.includes(art)) continue;
      laufend++;
      const r = { ausgabe, breite: B, hoehe: H, art, status: 'Fehler', schritte: '', ist: '', soll: '', messung: null, bild: null };
      try {
        await geh(p, '/schnellstart');
        await p.locator('.frageneditor').waitFor();
        await p.locator('[data-test=schnell-namen]').fill(NAMEN_TEXT);
        await lehrerEingabe(p, art);
        await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
        await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
        const code = await raumCode(p);
        r.schritte += 'Start; ';
        await tafelSchliessen(p);
        r.schritte += 'Tafel-Rückweg; ';
        await p.getByRole('button', { name: 'Link kopieren' }).click();
        const link = await p.evaluate(() => navigator.clipboard.readText());
        if (!link.includes('/m/')) throw new Error('Kopierter Link ist kein Mitmach-Link: ' + link);
        await handy.goto('about:blank');
        await handy.goto(link);
        await handy.getByText(/Wer bist du/).waitFor({ timeout: 10000 });
        await handy.getByRole('button', { name: 'Anna A.', exact: true }).click();
        r.schritte += 'Handy beigetreten; ';
        await schuelerAntwort(handy, art);
        r.schritte += 'gültige Antwort; ';
        await p.locator('.mit .frage').waitFor();
        await p.waitForFunction(() => /1 Antwort/.test(document.querySelector('.mit .frage')?.innerText ?? ''), null, { timeout: 15000 });
        if (art === 'fragen') {
          // Die Fragenbox hängt ihre Liste erst beim nächsten Abruf sichtbar an (siehe Befund F-080-04).
          await p.waitForFunction(() => /Wird das Thema in der Klausur/.test(document.querySelector('.mit .frage')?.innerText ?? ''), null, { timeout: 12000 }).catch(() => {});
        }
        const aufloesen = p.locator('.mit .frage').getByRole('button', { name: 'Auflösen', exact: true });
        if (await aufloesen.count()) {
          await aufloesen.click();
          await p.locator('.mit .frage').getByText(/aufgelöst/).waitFor({ timeout: 8000 }).catch(() => {});
          r.schritte += 'aufgelöst; ';
        }
        const freigeben = p.locator('.mit .frage').getByRole('button', { name: 'Galerie an der Tafel zeigen' });
        if (await freigeben.count()) { await freigeben.click(); r.schritte += 'Galerie freigegeben; '; }
        await p.locator('.mit .frage').getByRole('button', { name: 'An die Tafel', exact: true }).click();
        await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
        await p.waitForTimeout(400);
        let m = await tafelMessen(p);
        r.messung = m;
        const text = await p.locator('.beamer').innerText();
        r.ist = `Tafel: scroll ${m.hoeheUeber}/${m.breiteUeber}, Schrift ab ${m.klein.toFixed(1)}, Tippflächen ab ${m.tipp}, CSS ${m.cssBreite}×${m.cssHoehe} @${m.dpr}`;
        if (!m || m.hoeheUeber > 0 || m.breiteUeber > 0) throw new Error(`Tafel scrollt oder läuft über: ${r.ist}`);
        if (!erwartet[art].test(text)) throw new Error(`Ergebnis nicht erwartet sichtbar (${erwartet[art]}): ${text.replace(/\s+/g, ' ').slice(0, 180)}`);
        if (text.includes('Anna A.')) throw new Error('Name der Teilnehmerin an der Tafel sichtbar');
        if (m.tipp !== null && m.tipp < Math.min(56, H * 0.052) - 1) throw new Error(`Tippfläche zu klein: ${m.tipp}`);
        if (m.klein < H / 60 - 0.1) throw new Error(`Schrift zu klein: ${m.klein} („${m.kleinText}“)`);
        r.schritte += 'Ergebnis an Tafel geprüft; ';
        // Blättern, falls die Tafel in Seiten teilt
        if (await p.locator('[data-blaettern]').count()) {
          const nav = p.locator('[data-blaettern]');
          const txt = await nav.innerText();
          const n = Number(txt.match(/von (\d+)/)?.[1] ?? 1);
          for (let i = 1; i < n; i++) await p.keyboard.press('PageDown');
          await p.waitForTimeout(250);
          if (!(await nav.innerText()).includes(`Seite ${n} von ${n}`)) throw new Error(`Letzte Seite ${n} nicht erreicht: ${await nav.innerText()}`);
          if (n > 1) {
            await nav.locator('button').first().click();
            await p.waitForTimeout(200);
            if (!(await nav.innerText()).includes(`Seite ${n - 1} von ${n}`)) throw new Error('Zurückblättern fehlgeschlagen');
          }
          r.schritte += `Seiten ${n} durchgeblättert; `;
        }
        await tafelSchliessen(p);
        r.schritte += 'Tafel geschlossen; ';
        await p.locator('.mit .unten').getByRole('button', { name: 'Beenden', exact: true }).click();
        await p.getByRole('button', { name: 'Starten und an die Tafel' }).waitFor({ timeout: 10000 });
        r.schritte += 'Runde beendet';
        r.status = 'bestanden';
      } catch (e) {
        r.fehler = e.message.split('\n')[0];
        if (process.env.LEO_DEBUG) console.log('DEBUG', r.schritte, '\n', e.stack?.split('\n').slice(0, 6).join('\n'));
        r.bild = path.join(BILDER, `${ausgabe}-${B}x${H}-${art}.png`);
        await p.screenshot({ path: r.bild }).catch(() => {});
        // Nach Fehler aufräumen: Tafel zu, Runde beenden
        try {
          if (await p.getByRole('heading', { name: 'Tafel beendet' }).count()) await p.getByRole('button', { name: /^Zurück/ }).first().click();
          else if (await p.locator('.beamer header button', { hasText: 'Beenden' }).count()) await tafelSchliessen(p);
          const b = p.locator('.mit .unten').getByRole('button', { name: 'Beenden', exact: true });
          if (await b.count()) await b.click();
        } catch { /* Aufräumen ist best effort */ }
      }
      alle.push(r);
      console.log(`${r.status === 'bestanden' ? 'OK ' : 'FEHL'} ${ausgabe} ${B}×${H} ${art.padEnd(12)} ${r.status === 'bestanden' ? '' : r.fehler}`);
      if (AUSGABE) writeFileSync(AUSGABE, JSON.stringify({ ergebnisse: alle, fehler }, null, 2));
    }
    await tctx.close(); await sctx.close(); web.close(); dienst.stop();
    console.log(`-- ${ausgabe} ${B}×${H} fertig, Fehler im Seitenkontext: ${JSON.stringify(fehler)}`);
  }
}
printSummary();
function printSummary() {
  for (const a of AUSGABEN) for (const [B, H] of GROESSEN) {
    const menge = alle.filter((x) => x.ausgabe === a && x.breite === B && x.hoehe === H);
    if (!menge.length) continue;
    console.log(`SUMMARY ${a} ${B}×${H}: ${menge.filter((x) => x.status === 'bestanden').length}/${menge.length} bestanden`);
  }
}
await browser.close();
process.exit(alle.some((r) => r.status !== 'bestanden') ? 1 : 0);
