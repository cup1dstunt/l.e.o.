// Prüft den Briefkasten ohne Konto per Schulcode (B2, E253): Anmeldung mit Schulcode statt Konto, Modus „nur Briefkasten“
// (keine Konten, Dateien, Noten-Routen), Schülerseite aus dem Dienst, CORS nur für erlaubte Herkünfte, Sperre bei falschem Code.
// Aufruf: npm test
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { neueRundenId, neuerToken, linkHash, schluesselpaar, antwortLesen } from '../src/lib/selbst.ts';
// @ts-ignore – Browser-Modul der Schülerseite
import { verschluesseln } from '../static/e/krypto.js';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const ordner = mkdtempSync(path.join(tmpdir(), 'leo-briefkasten-'));
const statisch = path.join(ordner, 'static');
mkdirSync(path.join(statisch, 'm'), { recursive: true });
mkdirSync(path.join(statisch, 'e'), { recursive: true });
mkdirSync(path.join(statisch, 'avatare'), { recursive: true });
writeFileSync(path.join(statisch, 'm', 'index.html'), '<!doctype html><title>Schülerseite</title>');
writeFileSync(path.join(statisch, 'e', 'krypto.js'), 'export const x = 1;');
writeFileSync(path.join(statisch, 'avatare', '01.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
writeFileSync(path.join(statisch, 'geheim.txt'), 'nicht ausliefern');
process.env.ABGLEICH_DATEN = path.join(ordner, 'daten');
process.env.LEO_EINLADUNG = 'einladung-test';
process.env.LEO_STATIC = statisch;
const CODE = 'schulcode-sehr-lang-und-zufaellig-1234';
process.env.LEO_SCHULCODE = CODE;
process.env.LEO_ERLAUBT = 'https://leo.example.de/';
process.env.LEO_NUR_BRIEFKASTEN = '1';
const { dienst, schulcodeSchwach, statischerPfad, SCHULCODE_MIN } = await import('../abgleich/server.mjs');

const server = dienst();
await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
const b = `http://127.0.0.1:${(server.address() as any).port}`;
async function post(pfad: string, body: unknown, kopf: Record<string, string> = {}) {
  const r = await fetch(b + '/abgleich/' + pfad, { method: 'POST', headers: { 'content-type': 'application/json', ...kopf }, body: JSON.stringify(body) });
  return { status: r.status, daten: await r.json().catch(() => null) as any, kopf: r.headers };
}
const schule = { authorization: 'Schule ' + CODE };

try {
  // ---------- Hilfsfunktionen ----------
  gleich('Kein Schulcode gesetzt ist nicht „schwach“', schulcodeSchwach(''), false);
  gleich('Schwacher Schulcode: Platzhalter', schulcodeSchwach('bitte-aendern'), true);
  gleich('Schwacher Schulcode: zu kurz', schulcodeSchwach('x'.repeat(SCHULCODE_MIN - 1)), true);
  gleich('Schulcode in Mindestlänge ok', schulcodeSchwach('x'.repeat(SCHULCODE_MIN)), false);
  gleich('Statische Pfade: nur Schülerseite', ['/m/', '/e/krypto.js', '/avatare/01.svg', '/geheim.txt', '/m/../geheim.txt', '/avatare/../x.svg', '/'].map(statischerPfad), ['m/index.html', 'e/krypto.js', 'avatare/01.svg', null, null, null, null]);

  // ---------- Schülerseite aus dem Dienst ----------
  const m = await fetch(b + '/m/');
  gleich('Schülerseite wird geliefert', [m.status, (await m.text()).includes('Schülerseite'), m.headers.get('cache-control')], [200, true, 'no-store']);
  gleich('Schülerseite: Sicherheitskopf', (m.headers.get('content-security-policy') ?? '').includes("frame-ancestors 'self'"), true);
  gleich('/m leitet auf /m/', (await fetch(b + '/m', { redirect: 'manual' })).status, 302);
  gleich('krypto.js wird geliefert', (await fetch(b + '/e/krypto.js')).status, 200);
  gleich('Avatar wird geliefert', (await fetch(b + '/avatare/01.svg')).headers.get('content-type'), 'image/svg+xml');
  gleich('Andere Datei: nicht ausgeliefert', (await fetch(b + '/geheim.txt')).status, 404);
  gleich('App-Seite gibt es hier nicht', (await fetch(b + '/')).status, 404);

  // ---------- Nur Briefkasten: keine Konten, Dateien, Noten ----------
  gleich('Status sagt Briefkasten, ohne Konto anlegen', await (await fetch(b + '/abgleich/status')).json(), { ok: true, kontoAnlegen: false, briefkasten: true, schulcode: true, version: 1 });
  gleich('Konto anlegen gibt es nicht', (await post('konto', { benutzer: 'x', passwort: 'yyyyyyyyyyyy', einladung: 'einladung-test' })).status, 404);
  gleich('Änderungen gibt es nicht', (await fetch(b + '/abgleich/aenderungen')).status, 404);
  gleich('Dateien gibt es nicht', (await fetch(b + '/abgleich/datei?id=abcdefgh12')).status, 404);
  gleich('Gruppenlinks brauchen ein Konto: mit Schulcode 401', (await post('mit/board-start', {}, schule)).status, 401);

  // ---------- Anmeldung ----------
  gleich('Ohne Anmeldung: 401', (await post('mit/pruefen', {})).status, 401);
  gleich('Konto-Token im Briefkasten-Modus: 401', (await post('mit/pruefen', {}, { authorization: 'Bearer ' + 'a'.repeat(32) + '.' + 'b'.repeat(43) })).status, 401);
  const gut = await post('mit/pruefen', {}, schule);
  gleich('Schulcode gültig', [gut.status, gut.daten], [200, { ok: true, art: 'schulcode', nurBriefkasten: true }]);

  // ---------- Eine Runde von der Lehrkraft bis zur Antwort ----------
  const id = neueRundenId();
  const token = neuerToken(id);
  const paar = await schluesselpaar();
  const pub = { kty: 'EC', crv: 'P-256', x: paar.oeffentlich.x, y: paar.oeffentlich.y };
  const start = { id, link: await linkHash(token), titel: 'Methodentag', schluessel: pub, namen: null };
  const s = await post('mit/start', start, schule);
  gleich('Runde ohne Klasse und ohne Konto', [s.status, /^\d{6}$/.test(s.daten.code)], [200, true]);
  const o = await post('mit/oeffnen', { t: token });
  gleich('Handy öffnet anonym', [o.status, o.daten.namen, o.daten.titel], [200, null, 'Methodentag']);
  const p = await post('mit/platz', { r: id });
  gleich('Handy bekommt eine Kennung', p.status, 200);
  const f = { nr: 1, art: 'umfrage', text: 'Wie war es?', optionen: ['gut', 'schlecht'], offen: true };
  gleich('Frage ohne Schulcode abgelehnt', (await post('mit/frage', { id, frage: f })).status, 401);
  gleich('Frage mit falschem Code abgelehnt', (await post('mit/frage', { id, frage: f }, { authorization: 'Schule falsch' })).status, 401);
  gleich('Frage mit Schulcode', (await post('mit/frage', { id, frage: f }, schule)).status, 200);
  const h = await linkHash(id);
  gleich('Handy antwortet verschlüsselt', (await post('mit/antwort', { r: id, sitz: p.daten.sitz, nr: 1, antwort: await verschluesseln(o.daten.schluessel, h, { nr: 1, wert: 1 }) })).status, 200);
  const st = await post('mit/stand', { id, ab: 0 }, schule);
  gleich('Lehrkraft holt die Antwort ab', [st.status, st.daten.antworten.length, st.daten.dabei], [200, 1, 1]);
  const roh: any = await antwortLesen(paar.privat, st.daten.antworten[0].antwort, h);
  gleich('Antwort ist für die Lehrkraft lesbar', roh.wert, 1);
  gleich('Runde beenden', (await post('mit/beenden', { id }, schule)).status, 200);
  gleich('Danach: Handy bekommt 404', (await post('mit/oeffnen', { t: token })).status, 404);

  // ---------- Räume je Schule begrenzt ----------
  process.env.LEO_MAX_RAEUME = '2';
  const ids: string[] = [];
  let letzte = 200;
  for (let i = 0; i < 3; i++) {
    const rid = neueRundenId(); ids.push(rid);
    letzte = (await post('mit/start', { ...start, id: rid, link: await linkHash(neuerToken(rid)) }, schule)).status;
  }
  gleich('Höchstens LEO_MAX_RAEUME offene Runden: dritte 429', letzte, 429);
  for (const rid of ids.slice(0, 2)) await post('mit/beenden', { id: rid }, schule);
  delete process.env.LEO_MAX_RAEUME;

  // ---------- CORS ----------
  const pre = await fetch(b + '/abgleich/mit/start', { method: 'OPTIONS', headers: { origin: 'https://leo.example.de', 'access-control-request-method': 'POST' } });
  gleich('Preflight für erlaubte Herkunft', [pre.status, pre.headers.get('access-control-allow-origin'), (pre.headers.get('access-control-allow-headers') ?? '').includes('authorization')], [204, 'https://leo.example.de', true]);
  gleich('Preflight für fremde Herkunft', (await fetch(b + '/abgleich/mit/start', { method: 'OPTIONS', headers: { origin: 'https://boese.example' } })).status, 403);
  const mitOrigin = await post('mit/pruefen', {}, { ...schule, origin: 'https://leo.example.de' });
  gleich('Antwort trägt Herkunft', mitOrigin.kopf.get('access-control-allow-origin'), 'https://leo.example.de');
  const fremd = await post('mit/pruefen', {}, { ...schule, origin: 'https://boese.example' });
  gleich('Fremde Herkunft bekommt keinen CORS-Kopf', fremd.kopf.get('access-control-allow-origin'), null);

  // ---------- Falsche Schulcodes werden gesperrt (X-Real-IP zählt ohne Proxy nicht) ----------
  let sperre = 0;
  for (let i = 0; i < 12; i++) sperre = (await post('mit/pruefen', {}, { authorization: 'Schule falsch' + i, 'x-real-ip': '10.0.0.' + i })).status;
  gleich('Nach 10 falschen Codes gesperrt, auch mit wechselnder X-Real-IP', sperre, 429);
  gleich('Gesperrt gilt auch für den richtigen Code', (await post('mit/pruefen', {}, schule)).status, 429);
} finally {
  server.close();
  rmSync(ordner, { recursive: true, force: true });
}

// ---------- Zu kurzer Schulcode: nichts für Lehrkräfte offen ----------
{
  process.env.LEO_SCHULCODE = 'kurz';
  const s2 = dienst();
  await new Promise<void>((r) => s2.listen(0, '127.0.0.1', () => r()));
  const b2 = `http://127.0.0.1:${(s2.address() as any).port}`;
  try {
    const r = await fetch(b2 + '/abgleich/mit/pruefen', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Schule kurz' }, body: '{}' });
    gleich('Zu kurzer Schulcode wird nicht angenommen', r.status, 503);
    gleich('Status: Schulcode nicht eingerichtet', (await (await fetch(b2 + '/abgleich/status')).json()).schulcode, false);
  } finally { s2.close(); }
}

// ---------- Normalbetrieb (mit Konten): Schulcode geht zusätzlich, Schülerseite liefert nginx ----------
{
  process.env.LEO_SCHULCODE = CODE;
  delete process.env.LEO_NUR_BRIEFKASTEN;
  const s3 = dienst();
  await new Promise<void>((r) => s3.listen(0, '127.0.0.1', () => r()));
  const b3 = `http://127.0.0.1:${(s3.address() as any).port}`;
  try {
    const r = await fetch(b3 + '/abgleich/mit/pruefen', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Schule ' + CODE, 'x-real-ip': '10.9.9.9' }, body: '{}' });
    gleich('Auch im Normalbetrieb geht der Schulcode für Mitmachen', [r.status, (await r.json()).nurBriefkasten], [200, false]);
    gleich('Im Normalbetrieb liefert der Dienst keine Schülerseite selbst', (await fetch(b3 + '/m/')).status, 404);
    gleich('Status im Normalbetrieb unverändert', (await (await fetch(b3 + '/abgleich/status')).json()).briefkasten, undefined);
  } finally { s3.close(); }
}

console.log(`briefkasten: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
