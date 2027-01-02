// Leo Live: spontaner Einstieg ohne Klasse, Phasen oder Stundendatei; Schulcode fehlt zuerst;
// danach eine Stundendatei mit drei Phasen öffnen, freiwillige Begleitung ein/aus, Häkchen, Timer
// starten/pausieren/+2 min, Rückmeldung als Datei, Tafelauftrag, Stunde schließen.
// Zusätzlich 4K (100 %) und 2560×1440 CSS bei deviceScaleFactor 1.5 (150 %) nur für die Phasenansicht.
// Aufruf: LEO_CHROMIUM=... node docs/qa/tafel-080/proben/vertiefung-live.mjs [--ausgabe json]
import path from 'node:path';
import { writeFileSync, readFileSync } from 'node:fs';
import {
  browserStarten, kontext, webServer, dienstProzess, geh, NAMEN_TEXT, raumCode, tafelSchliessen,
  PW, ERGEBNISSE, BILDER
} from './lib.mjs';
import { schuelerAntwort } from './formate.mjs';

const AUSGABE = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : path.join(ERGEBNISSE, 'vertiefung-live.json');
const STUNDE = {
  format: 'leo-stunde', version: 1, thema: 'QA Phasenstunde Massentourismus',
  ziel: 'Die Klasse nennt Folgen und Maßnahmen.', tafel: 'Welche drei Maßnahmen helfen Einheimischen am meisten?',
  phasen: [{ titel: 'Einstieg', min: 5 }, { titel: 'Erarbeitung', min: 20 }, { titel: 'Sicherung', min: 10 }],
  aktivitaeten: [], zuordnung: []
};
const ergebnisse = [];
const fehlerGlobal = [];
const browser = await browserStarten();

async function setupLive(p, basis, bk) {
  await p.goto(basis + '/');
  await p.locator('input[type=password]').first().fill(PW);
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: 'Festlegen und starten' }).click();
  await p.locator('.livestart').waitFor({ timeout: 15000 });
  if (bk) await schulcode(p, bk);
}
async function schulcode(p, bk) {
  await geh(p, '/mehr#briefkasten');
  const karte = p.locator('[data-test=briefkasten]');
  await karte.getByLabel('Adresse').fill(bk);
  await karte.getByLabel('Schulcode').fill(process.env.LEO_SCHULCODE_FUER_TEST ?? 'tafel-qa-080-schulcode-20270102');
  await karte.getByRole('button', { name: 'Prüfen und speichern' }).click();
  await karte.getByText('Verbunden. Neue Runden').waitFor({ timeout: 15000 });
}
async function stundeOeffnen(p) {
  await p.locator('input[type=file][accept=".leo-stunde"]').setInputFiles({ name: 'qa-stunde.leo-stunde', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(STUNDE)) });
  const dlg = p.getByRole('dialog');
  await dlg.waitFor({ timeout: 10000 });
  await dlg.getByRole('button', { name: 'Stunde öffnen', exact: true }).click();
  await p.getByRole('region', { name: 'Geöffnete Stunde' }).waitFor({ timeout: 10000 });
}
async function phasenMessen(p) {
  return p.evaluate(() => {
    const r = document.querySelector('[aria-label="Geöffnete Stunde"]');
    if (!r) return null;
    const sicht = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
    return {
      breite: document.documentElement.scrollWidth, innenBreite: innerWidth, cssBreite: innerWidth, cssHoehe: innerHeight, dpr: devicePixelRatio,
      buttons: [...r.querySelectorAll('button, a.knopf')].filter(sicht).map((e) => Math.round(e.getBoundingClientRect().height)),
      checkboxen: [...r.querySelectorAll('input[type=checkbox]')].filter(sicht).length,
      text: r.innerText.replace(/\s+/g, ' ').slice(0, 300)
    };
  });
}

for (const groesse of [{ b: 1920, h: 1080, d: 1, voll: true }, { b: 3840, h: 2160, d: 1, voll: false }, { b: 2560, h: 1440, d: 1.5, voll: false }]) {
  const { b: B, h: H, d: D, voll } = groesse;
  const r = { pruefung: `Leo Live ${B}×${H}@${D}`, css: `${B}×${H}`, dpr: D, status: 'Fehler', fehler: [], schritte: [], hinweise: [] };
  let web, dienst, ctx, sctx, handy;
  try {
    web = await webServer({ build: 'build-live', blockAbgleich: true });
    dienst = await dienstProzess({ live: true, erlaubt: web.url });
    web.setCsp(dienst.url);
    ctx = await kontext(browser, { width: B, height: H }, { deviceScaleFactor: D });
    const p = await ctx.newPage(); p.setDefaultTimeout(20000);
    p.on('pageerror', (e) => r.fehler.push(e.message.split('\n')[0]));
    // 1) Frisches Profil ohne Schulcode: kein Plan, keine Phasen, kein Zwang
    await setupLive(p, web.url, null);
    if (await p.getByRole('region', { name: 'Geöffnete Stunde' }).count()) throw new Error('Ohne Datei erscheint eine geöffnete Stunde');
    if (await p.getByText(/Ablauf begleiten|Rückmeldung speichern/).count()) throw new Error('Phasen-Bedienung ohne Stundendatei sichtbar');
    await p.getByText('Schulcode fehlt', { exact: true }).waitFor();
    if (voll) {
      await geh(p, '/schnellstart');
      await p.locator('[data-test=ohne-briefkasten]').waitFor();
      await p.locator('[data-test=schnell-namen]').fill(NAMEN_TEXT);
      await p.getByRole('button', { name: 'Umfrage', exact: true }).click();
      await p.getByLabel('Frage', { exact: true }).fill('Ohne Schulcode?');
      await p.getByLabel('Antworten', { exact: true }).fill('Ja\nNein');
      if (!(await p.getByRole('button', { name: 'Starten und an die Tafel' }).isDisabled())) throw new Error('Start ohne Schulcode möglich');
      r.schritte.push('Ohne Schulcode: Hinweis sichtbar, Start gesperrt');
    }
    // 2) Schulcode eintragen
    await schulcode(p, dienst.url);
    await geh(p, '/');
    await p.getByText('Handys eingerichtet').waitFor({ timeout: 8000 });
    if (await p.getByRole('region', { name: 'Geöffnete Stunde' }).count()) throw new Error('Ohne Datei erscheint eine geöffnete Stunde');
    if (await p.getByText(/Ablauf begleiten|Rückmeldung speichern/).count()) throw new Error('Phasen-Bedienung ohne Stundendatei sichtbar');
    r.schritte.push('Schulcode gesetzt, kein Plan und keine Phasen');
    if (voll) {
      // 3) Spontan ohne Klasse/Phasen/Stundendatei starten und beenden
      await geh(p, '/schnellstart');
      await p.locator('.frageneditor').waitFor();
      await p.locator('[data-test=schnell-namen]').fill(NAMEN_TEXT);
      await p.getByRole('button', { name: 'Umfrage', exact: true }).click();
      await p.getByLabel('Frage', { exact: true }).fill('Spontan ohne Klasse: Wie geht es weiter?');
      await p.getByLabel('Antworten', { exact: true }).fill('Gut\nUnklar');
      await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
      await p.getByRole('dialog', { name: 'Tafel-Ansicht' }).waitFor();
      const code = await raumCode(p);
      await tafelSchliessen(p);
      await p.getByRole('button', { name: 'Link kopieren' }).click();
      const link = await p.evaluate(() => navigator.clipboard.readText());
      sctx = await kontext(browser, { width: 390, height: 844 }, { permissions: [] });
      handy = await sctx.newPage(); handy.setDefaultTimeout(20000);
      await handy.goto(link);
      await handy.getByText(/Wer bist du/).waitFor();
      await handy.getByRole('button', { name: 'Anna A.', exact: true }).click();
      await schuelerAntwort(handy, 'umfrage');
      await p.waitForFunction(() => /1 Antwort/.test(document.querySelector('.mit .frage')?.innerText ?? ''), null, { timeout: 15000 });
      if (await p.getByRole('region', { name: 'Geöffnete Stunde' }).count()) throw new Error('Während des Starts erscheint eine geöffnete Stunde');
      await p.locator('.mit .unten').getByRole('button', { name: 'Beenden', exact: true }).click();
      await p.getByRole('button', { name: 'Starten und an die Tafel' }).waitFor({ timeout: 10000 });
      r.schritte.push('Spontan gestartet, Handy antwortet, beendet (ohne Klasse, Phasen, Stundendatei)');
      await sctx.close(); sctx = null; handy = null;
    }
    // 4) Stundendatei öffnen und freiwillige Phasen testen
    await geh(p, '/');
    await stundeOeffnen(p);
    let m = await phasenMessen(p);
    r.vorher = m;
    if (!/Einstieg/.test(m.text) || !/Erarbeitung/.test(m.text) || !/Sicherung/.test(m.text)) throw new Error('Phasen fehlen nach dem Öffnen: ' + m.text);
    if (!/Tafelauftrag/.test(m.text)) throw new Error('Tafelauftrag fehlt');
    if (m.checkboxen !== 0) throw new Error('Häkchen ohne „Ablauf begleiten“ sichtbar');
    if (await p.getByRole('button', { name: 'Timer starten' }).count()) throw new Error('Timer startbar ohne „Ablauf begleiten“');
    if (await p.getByRole('button', { name: 'Rückmeldung speichern' }).count()) throw new Error('Rückmeldung ohne Begleitung sichtbar');
    r.schritte.push('Stundendatei geöffnet: Phasen sichtbar, Begleitung aus, keine Häkchen/Timer');
    await p.getByRole('button', { name: 'Ablauf begleiten', exact: true }).click();
    if (await p.getByLabel('Einstieg erledigt').count() !== 1) throw new Error('Häkchen für Einstieg fehlt');
    if (await p.getByRole('button', { name: 'Timer starten' }).count() !== 3) throw new Error('Timer starten nicht je Phase');
    await p.getByLabel('Einstieg erledigt').check();
    if (!(await p.getByLabel('Einstieg erledigt').isChecked())) throw new Error('Häkchen lässt sich nicht setzen');
    r.schritte.push('Begleitung eingeschaltet: Häkchen gesetzt');
    if (voll) {
      await p.getByRole('button', { name: 'Timer starten' }).nth(1).click();
      const timer = p.getByRole('region', { name: 'Geöffnete Stunde' }).locator('[role=timer]').first();
      await timer.waitFor();
      const t0 = await timer.innerText();
      await p.waitForTimeout(1300);
      const t1 = await timer.innerText();
      if (t0 === t1) throw new Error(`Timer läuft nicht: ${t0}`);
      await p.getByRole('button', { name: 'Pause' }).click();
      const p1 = await timer.innerText();
      await p.waitForTimeout(1100);
      const p2 = await timer.innerText();
      if (p1 !== p2) throw new Error(`Timer pausiert nicht: ${p1} → ${p2}`);
      await p.getByRole('button', { name: 'Fortsetzen' }).click();
      await p.waitForTimeout(1200);
      const t2 = await timer.innerText();
      if (t2 === p1) throw new Error('Timer setzt nicht fort');
      await p.getByRole('button', { name: '+2 min' }).click();
      await p.waitForTimeout(300);
      const t3 = await timer.innerText();
      const sek = (s) => { const [a, b] = s.split(':').map(Number); return a * 60 + b; };
      if (sek(t3) < sek(t2) + 110) throw new Error(`+2 min wirkt nicht: ${t2} → ${t3}`);
      r.timer = { t0, t1, p1, p2, t2, t3 };
      r.schritte.push('Timer gestartet, pausiert, fortgesetzt, +2 min');
      // Rückmeldung als Datei
      await p.getByRole('button', { name: 'Rückmeldung speichern', exact: true }).click();
      const dlg = p.getByRole('dialog');
      await dlg.waitFor();
      const [dl] = await Promise.all([p.waitForEvent('download'), dlg.getByRole('button', { name: 'Datei speichern' }).click()]);
      const inhalt = JSON.parse(readFileSync(await dl.path(), 'utf8'));
      if (inhalt.format !== 'leo-rueckmeldung' || inhalt.phasen.length !== 3 || inhalt.phasen[0].erledigt !== true || inhalt.phasen[1].erledigt !== false) throw new Error('Rückmeldedatei falsch: ' + JSON.stringify(inhalt).slice(0, 200));
      if (/Anna|Antwort/.test(JSON.stringify(inhalt))) throw new Error('Rückmeldedatei enthält Personen- oder Antwortdaten');
      r.rueckmeldung = { name: dl.suggestedFilename(), phasen: inhalt.phasen };
      r.schritte.push('Rückmeldung als Datei ohne Namen/Antworten');
      // Tafelauftrag
      await p.getByRole('button', { name: 'Auftrag an die Tafel' }).click();
      const brett = p.getByRole('dialog', { name: 'Tafelauftrag' });
      await brett.waitFor();
      if (!/Welche drei Maßnahmen/.test(await brett.innerText())) throw new Error('Tafelauftrag fehlt im Dialog');
      await brett.getByRole('button', { name: 'Zur Stunde' }).click();
      r.schritte.push('Tafelauftrag geöffnet und geschlossen');
    }
    m = await phasenMessen(p);
    r.nachher = m;
    if (m.breite > m.innenBreite + 1) throw new Error(`Seite läuft seitlich über: ${m.breite} > ${m.innenBreite}`);
    const kleinsterKnopf = Math.min(...m.buttons);
    if (kleinsterKnopf < 44) r.hinweise.push(`kleinster Knopf in der Phasenansicht ${kleinsterKnopf} px`);
    await p.screenshot({ path: path.join(BILDER, `live-phasen-${B}x${H}@${D}.png`) });
    // Begleitung aus und Stunde schließen
    await p.getByRole('button', { name: 'Begleitung aus', exact: true }).click();
    if (await p.locator('[aria-label="Geöffnete Stunde"] input[type=checkbox]').count()) throw new Error('Häkchen bleiben nach „Begleitung aus“');
    await p.getByRole('button', { name: 'Stunde schließen' }).click();
    if (await p.getByRole('region', { name: 'Geöffnete Stunde' }).count()) throw new Error('Stunde bleibt nach „Stunde schließen“ offen');
    r.schritte.push('Begleitung aus, Stunde geschlossen');
    r.status = 'bestanden';
  } catch (e) {
    r.fehler.push(e.message.split('\n')[0]);
    try {
      const p = ctx?.pages()[0];
      if (p) { r.bild = path.join(BILDER, `vertiefung-live-${B}x${H}-fehler.png`); await p.screenshot({ path: r.bild }).catch(() => {}); }
    } catch { /* best effort */ }
  } finally {
    await ctx?.close(); await sctx?.close(); if (handy) await handy.close().catch(() => {});
    web?.close(); dienst?.stop();
  }
  ergebnisse.push(r);
  console.log(`${r.status === 'bestanden' ? 'OK  ' : 'FEHL'} Live ${B}×${H}@${D}: ${r.fehler.join('; ') || r.hinweise.join('; ') || 'bestanden'}`);
}
writeFileSync(AUSGABE, JSON.stringify({ ergebnisse }, null, 2));
console.log(JSON.stringify(ergebnisse, null, 2));
const streng = process.env.LEO_STRENG === '1';
process.exit(ergebnisse.every((r) => r.status === 'bestanden' && (!streng || !r.hinweise.length)) ? 0 : 1);
