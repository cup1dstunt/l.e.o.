// Probelauf über alle 38 Katalogformate (Sammlung): je Format Hilfe „Beispiele & Probelauf“ → Probelauf,
// simulierte Klasse füllen, bis Ergebnis/Ende weiter, beenden. So erhält auch jede nur in der Sammlung
// verfügbare Art eine dokumentierte Browserstrecke ohne Server. Läuft für LEO- und Leo-Live-Build.
// Aufruf: LEO_CHROMIUM=... node docs/qa/tafel-080/proben/probelauf-alle.mjs [--ausgabe json]
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { browserStarten, kontext, webServer, PW, SICHERUNG, geh, ERGEBNISSE, BILDER } from './lib.mjs';

const AUSGABE = process.argv.includes('--ausgabe') ? process.argv[process.argv.indexOf('--ausgabe') + 1] : path.join(ERGEBNISSE, 'probelauf-alle.json');
const NUR = process.env.LEO_NUR?.split(',').filter(Boolean);
const AUSGABEN = (process.env.LEO_AUSGABEN ?? 'leo,live').split(',');
const NAMEN = {
  wettkampf: 'Neues Quiz', lesen: 'Neues Leserennen', ablauf: 'Ablauf erstellen',
  umfrage: 'Umfrage', janein: 'Ja / Nein', skala: 'Skala 1–5', quiz: 'Quizfrage', schaetzen: 'Schätzen',
  reihenfolge: 'Reihenfolge', zuordnen: 'Zuordnen', graph: 'Triff den Graphen', zufall: 'Zufallsexperiment',
  daten: 'Klassendaten', wortwolke: 'Wortwolke', frei: 'Freie Antwort', fragen: 'Fragenbox', galerie: 'Galerie',
  ampel: 'Verständnis-Ampel', linie: 'Meinungslinie', feedback: 'Feedback', themen: 'Themenvergabe',
  bildpunkt: 'Bildmarkierung', mindmap: 'Gemeinsame Mindmap', escape: 'Escape Room', duell: 'Vokabelduell',
  tps: 'Think–Pair–Share', interview: 'Partnerinterview', peer: 'Peer-Feedback', werkstatt: 'Anonyme Schreibwerkstatt',
  belege: 'Textmarkierung', fehler: 'Fehlerdetektiv', argumente: 'Argumentationswand', karten: 'Karten sortieren',
  mehrfach: 'Mehrfachauswahl', budget: 'Punktebudget', luecken: 'Lückentext', infogap: 'Info-Gap', rollen: 'Rollenspiel'
};
const browser = await browserStarten();
const ergebnisse = [];
const alleFehler = [];
for (const ausgabe of AUSGABEN) {
  const live = ausgabe === 'live';
  const web = await webServer({ build: live ? 'build-live' : 'build', blockAbgleich: true });
  const fehler = [];
  const ctx = await kontext(browser, { width: 1920, height: 1080 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  p.on('pageerror', (e) => fehler.push(e.message.split('\n')[0]));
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
  for (const art of Object.keys(NAMEN)) {
    if (NUR && !NUR.includes(art)) continue;
    const r = { ausgabe, art, name: NAMEN[art], status: 'Fehler', schritte: [], fehler: null, probelauf: false };
    try {
      const suche = p.locator('#neu').getByRole('searchbox', { name: 'Format suchen' });
      await suche.fill(NAMEN[art]);
      const fund = p.locator('.fund').filter({ hasText: NAMEN[art] }).first();
      await fund.waitFor({ timeout: 8000 });
      await fund.getByRole('button', { name: /Beispiele/ }).click();
      const hk = p.locator('.hkarte');
      await hk.waitFor({ timeout: 5000 });
      await hk.getByRole('button', { name: 'Probelauf', exact: true }).click();
      const pl = p.locator('[data-test=probelauf]');
      await pl.waitFor({ timeout: 8000 });
      r.probelauf = true;
      r.schritte.push('Hilfe-Dialog und Probelauf geöffnet');
      const quizModus = await pl.locator('.quiz').count();
      if (quizModus) {
        const qp = pl.locator('.quiz');
        if (await qp.getByRole('button', { name: 'Level starten' }).count()) await qp.getByRole('button', { name: 'Level starten' }).click();
        await qp.locator('.kacheln button, .wahl button').first().click();
        await qp.getByRole('button', { name: /Nächste Frage|Endstand anzeigen/ }).click();
        await qp.getByText(/Punkte/).first().waitFor({ timeout: 5000 });
        await qp.getByRole('button', { name: 'Probe beenden' }).click();
        r.schritte.push('Quiz-Probespiel: Frage beantwortet, Endstand, Probe beendet');
      } else {
        const fuellen = pl.locator('[data-test=klasse-fuellen]');
        if (await fuellen.count() && !(await fuellen.isDisabled())) { await fuellen.click(); await p.waitForTimeout(250); r.schritte.push('Klasse gefüllt'); }
        for (let i = 0; i < 4; i++) {
          if (await pl.getByRole('button', { name: 'Probelauf beenden' }).count()) break;
          const w = pl.locator('[data-test=probe-weiter]');
          if (!(await w.count())) break;
          await w.click();
          await p.waitForTimeout(200);
        }
        const ende = pl.getByRole('button', { name: 'Probelauf beenden' });
        if (await ende.count()) { await ende.click(); r.schritte.push('Probelauf bis zum Ende und beendet'); }
        else { await pl.getByRole('button', { name: 'Schließen', exact: true }).click(); r.schritte.push('Probelauf über Schließen beendet'); }
      }
      await pl.waitFor({ state: 'detached', timeout: 5000 });
      r.status = 'bestanden';
    } catch (e) {
      r.fehler = e.message.split('\n')[0];
      try {
        r.bild = path.join(BILDER, `probelauf-${ausgabe}-${art}.png`);
        await p.screenshot({ path: r.bild }).catch(() => {});
        if (await p.locator('[data-test=probelauf]').count()) await p.locator('[data-test=probelauf]').getByRole('button', { name: 'Schließen', exact: true }).click().catch(() => {});
        if (await p.getByRole('dialog').count()) await p.keyboard.press('Escape');
      } catch { /* best effort */ }
    }
    ergebnisse.push(r);
    console.log(`${r.status === 'bestanden' ? 'OK  ' : 'FEHL'} ${ausgabe} ${art.padEnd(12)} ${r.status === 'bestanden' ? r.schritte.join('; ') : r.fehler}`);
    writeFileSync(AUSGABE, JSON.stringify({ ergebnisse, seitenfehler: fehler }, null, 2));
  }
  alleFehler.push(...fehler.map((x) => `${ausgabe}: ${x}`));
  await ctx.close(); web.close();
}
console.log('Seitenfehler', alleFehler);
writeFileSync(AUSGABE, JSON.stringify({ ergebnisse, seitenfehler: alleFehler }, null, 2));
await browser.close();
process.exit(ergebnisse.every((r) => r.status === 'bestanden') ? 0 : 1);
