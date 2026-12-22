// Viele simulierte Handys am Schul-Briefkasten: Runde öffnen, Namen wählen, Lage abfragen, verschlüsselt antworten,
// Antworten lesen, beenden. Ohne LEO_BK_URL gegen einen lokalen Dienst (npm test), mit LEO_BK_URL und LEO_SCHULCODE
// gegen den echten Briefkasten (siehe docs/BRIEFKASTEN_SCHULE.md). Nur erfundene Namen.
import { neueRundenId, neuerToken, linkHash, schluesselpaar, antwortLesen } from '../src/lib/selbst.ts';
// @ts-ignore – Browser-Modul der Schülerseite
import { verschluesseln } from '../static/e/krypto.js';

const extern = process.env.LEO_BK_URL?.replace(/\/+$/, '');
const CODE = extern ? (process.env.LEO_SCHULCODE ?? '') : 'schulcode-fuer-die-handyprobe-123456';
const KLASSEN = extern ? 1 : 10;
const HANDYS = 30;
let server: import('node:http').Server | undefined;
let basis = extern ?? '';
if (!extern) {
  process.env.LEO_SCHULCODE = CODE;
  process.env.LEO_NUR_BRIEFKASTEN = '1';
  const { dienst } = await import('../abgleich/server.mjs');
  server = dienst();
  await new Promise<void>((r) => server!.listen(0, '127.0.0.1', () => r()));
  basis = `http://127.0.0.1:${(server!.address() as any).port}`;
}

async function post(pfad: string, body: unknown, lehrkraft = false): Promise<any> {
  const r = await fetch(`${basis}/abgleich/mit/${pfad}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(lehrkraft ? { authorization: 'Schule ' + CODE } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
  const daten: any = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`${pfad}: ${r.status} ${daten?.fehler ?? ''}`);
  return daten;
}

async function klasse(nr: number) {
  const id = neueRundenId();
  const token = neuerToken(id);
  const paar = await schluesselpaar();
  const namen = Array.from({ length: HANDYS }, (_, i) => `Probe ${i + 1}`);
  const { code } = await post('start', { id, link: await linkHash(token), titel: `Handyprobe ${nr}`, schluessel: { kty: 'EC', crv: 'P-256', x: paar.oeffentlich.x, y: paar.oeffentlich.y }, namen }, true);
  try {
    await post('frage', { id, frage: { nr: 1, art: 'umfrage', text: 'Probe', optionen: ['a', 'b'], offen: true } }, true);
    const h = await linkHash(id);
    await Promise.all(namen.map(async (name, platz) => {
      const o = await post('oeffnen', { t: token });
      const p = await post('platz', { r: id, platz });
      const l = await post('lage', { r: id, sitz: p.sitz });
      if (p.name !== name || l.frage?.nr !== 1) throw new Error(`Handy ${platz + 1}: falscher Name oder keine Frage`);
      await post('antwort', { r: id, sitz: p.sitz, nr: 1, antwort: await verschluesseln(o.schluessel, h, { nr: 1, wert: platz % 2 }) });
      if (!(await post('lage', { r: id, sitz: p.sitz })).beantwortet) throw new Error(`Handy ${platz + 1}: Antwort nicht angekommen`);
    }));
    // Beitreten mit dem sechsstelligen Code und ein schon vergebener Name
    if ((await post('oeffnen', { c: code })).r !== id) throw new Error('Code führt nicht in die Runde');
    const doppelt = await post('platz', { r: id, platz: 0 }).then(() => '', (e: Error) => e.message);
    if (!doppelt.includes('409')) throw new Error('Vergebener Name wurde nicht gesperrt');
    const stand = await post('stand', { id, ab: 0 }, true);
    const werte = await Promise.all(stand.antworten.map(async (a: any) => ((await antwortLesen(paar.privat, a.antwort, h)) as any).wert));
    const einsen = werte.filter((w) => w === 1).length;
    if (stand.dabei !== HANDYS || werte.length !== HANDYS || einsen !== HANDYS / 2) throw new Error(`Klasse ${nr}: ${stand.dabei} dabei, ${werte.length} Antworten`);
  } finally {
    await post('beenden', { id }, true);
  }
  const zu = await post('oeffnen', { t: token }).then(() => '', (e: Error) => e.message);
  if (!zu.includes('404')) throw new Error('Beendete Runde ist noch offen');
}

try {
  const start = Date.now();
  await Promise.all(Array.from({ length: KLASSEN }, (_, i) => klasse(i + 1)));
  console.log(`briefkasten-handys: ok, ${KLASSEN} × ${HANDYS} Handys in ${((Date.now() - start) / 1000).toFixed(1)} s`);
} catch (e) {
  console.log('briefkasten-handys: FEHLER ' + (e as Error).message);
  process.exitCode = 1;
} finally {
  server?.close();
}
