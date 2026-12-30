// Selbst- und Partnereinschätzung (E295) ohne Browser: Namen nur verschlüsselt, Antworten säubern, Schnitt,
// und der Abgleich-Dienst nimmt den Bogen an. Aufruf: npm test
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { peerRunde, peerKriterien, peerUebernehmen, peerStand, peerZahlen, peerVeraltet, peerMail, peerLink, PEER_STANDARD, PEER_MAIL } from '../src/lib/peer.ts';
import { schluesselpaar, neueRundenId, linkHash } from '../src/lib/selbst.ts';
import { PROJEKT_VORLAGEN } from '../src/lib/projekt.ts';
import { rufen } from '../src/lib/abgleich.ts';
import { einrichten, nachweis } from '../src/lib/tresor.ts';
// @ts-ignore – Browser-Modul des Schülerbogens
import { verschluesseln } from '../static/e/krypto.js';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const raster = PROJEKT_VORLAGEN[0];
gleich('Kriterien = Arbeitsweise', peerKriterien(raster).map((k) => k.id), ['p-vortrag', 'p-beteiligung']);
gleich('ohne Arbeitsweise: Standard', peerKriterien({ ...raster, bereiche: raster.bereiche.slice(0, 1) }), PEER_STANDARD);

// Kurze Namen können zufällig in Base64-Daten vorkommen. Leerzeichen können das nicht.
const namen: Record<string, string> = { a: 'Mia Testkind', b: 'Ben Beispiel', c: 'Cem Fantasie', d: 'Dana Muster' };
const kommentar = 'privater Testkommentar';
const enthaeltKlartext = (text: string) => [...Object.values(namen), kommentar].some(wert => text.includes(wert));
gleich('Zufällige Buchstabenfolge ist kein Testname', enthaeltKlartext('XBen+/MiaCem'), false);
for (const wert of [...Object.values(namen), kommentar])
  gleich('Klartext auch im Satz erkennen', enthaeltKlartext(JSON.stringify({feld: 'Test ' + wert + '!'})), true);
const p = { titel: 'Podcast', gruppen: [{ name: 'G1', mitglieder: ['a', 'b', 'c'] }, { name: 'G2', mitglieder: ['d'] }] } as any;
const paar = await schluesselpaar();
const id = neueRundenId();
const { runde, bogen, hashes } = await peerRunde(
  { id, titel: p.titel, frist: '2999-01-05', basis: 'https://leo.example.de', kurs: { fach: 'Englisch', klasse: 'BFS23a' }, p, raster, paar }, (s) => namen[s]
);
gleich('Links nur für Gruppen ab zwei', Object.keys(runde.links), ['a', 'b', 'c']);
gleich('ein Blob je Gruppe', bogen.gruppen.length, 1);
gleich('keine Namen im Bogen', enthaeltKlartext(JSON.stringify(bogen)), false);
gleich('nur öffentlicher Schlüssel', 'd' in bogen.schluessel, false);
gleich('Link: Gruppenschlüssel und eigene Stelle hinter ~', /\/e\/#[0-9a-f]{16}\.[\w-]{22}~[\w-]{43}~1$/.test(peerLink(runde, 'b')), true);
p.peer = runde;
gleich('Mail enthält den Link', peerMail(PEER_MAIL, p, { fach: 'Englisch', klasse: 'BFS23a' }, { id: 'a', vorname: 'Mia', nachname: 'T' }).text.includes(peerLink(runde, 'a')), true);

// Antworten: a und b geben ab; fremde Stufen und Kriterien fallen weg
const antwort = async (sid: string, inhalt: unknown) => {
  const h = await linkHash(runde.links[sid].token);
  return [h, { antwort: await verschluesseln(paar.oeffentlich, h, inhalt), abgegeben: '2998-12-30T10:00:00Z' }] as const;
};
const server = Object.fromEntries([
  await antwort('a', { werte: [{ 'p-vortrag': 4, 'p-beteiligung': 4 }, { 'p-vortrag': 2, 'p-beteiligung': 9, fremd: 3 }, { 'p-vortrag': 1 }, { 'p-vortrag': 4 }], kommentar: ' ' + kommentar + ' ' }),
  await antwort('b', { werte: [{ 'p-vortrag': 2 }, { 'p-vortrag': 4 }, {}] })
]);
gleich('zwei neue', await peerUebernehmen(runde, server), 2);
gleich('beim zweiten Mal nichts Neues', await peerUebernehmen(runde, server), 0);
gleich('Säubern', [runde.antworten.a.werte, runde.antworten.a.kommentar], [{ a: { 'p-vortrag': 4, 'p-beteiligung': 4 }, b: { 'p-vortrag': 2 }, c: { 'p-vortrag': 1 } }, kommentar]);
const b = peerStand(runde, 'b')[0];
gleich('Schnitt der anderen ohne sich selbst', [b.andere, b.n, b.selbst], [2, 1, 4]);
gleich('a: Gruppe 2, selbst 4', [peerStand(runde, 'a')[0].andere, peerStand(runde, 'a')[0].selbst], [2, 4]);
gleich('c ohne eigene Abgabe', [peerStand(runde, 'c')[0].andere, peerStand(runde, 'c')[0].selbst], [1, undefined]);
gleich('Zahlen', peerZahlen(runde), { gesamt: 3, zurueck: 2 });
gleich('Gruppen unverändert', peerVeraltet(runde, p), false);
p.gruppen[1].mitglieder.push('c'); p.gruppen[0].mitglieder.pop();
gleich('Gruppen geändert', peerVeraltet(runde, p), true);

// ---------- Dienst ----------
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-peer-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = 'test-einladung';
// @ts-ignore
const { dienst } = await import('../abgleich/server.mjs');
const http = dienst().listen(0, '127.0.0.1');
await new Promise((r) => http.once('listening', r));
const basis = `http://127.0.0.1:${(http.address() as any).port}`;
try {
  const R = 1000; // wenige Runden, nur für den Test
  const t = await einrichten('pw-peer', R);
  const konto: any = await rufen('konto', { basis, body: { benutzer: 'peer', nachweis: await nachweis('pw-peer', 'peer', R), tresor: t.tresor, einladung: 'test-einladung', geraet: 'test' } });
  const auf = (pfad: string, body: unknown) => rufen<any>(pfad, { basis, token: konto.token, body });
  await auf('selbst/runde', { id, bogen, links: hashes });
  const da: any = await rufen('selbst/bogen', { basis, body: { t: runde.links.a.token } });
  gleich('Schüler bekommt den Bogen', [da.art, da.gruppen.length, da.abgegeben], ['partner', 1, false]);
  await rufen('selbst/abgeben', { basis, body: { t: runde.links.a.token, antwort: server[await linkHash(runde.links.a.token)].antwort } });
  const geholt: any = await auf('selbst/antworten', { id });
  gleich('Lehrkraft holt eine Antwort', Object.keys(geholt.antworten).length, 1);
  const datei = readdirSync(path.join(ordner, 'selbst'))[0];
  gleich('auf dem Server weder Namen noch Kommentar', enthaeltKlartext(readFileSync(path.join(ordner, 'selbst', datei), 'utf8')), false);
  const abgelehnt = await auf('selbst/runde', { id: neueRundenId(), bogen: { ...bogen, gruppen: [] }, links: hashes }).then(() => 200, (e) => e.status);
  gleich('Bogen ohne Gruppen abgelehnt', abgelehnt, 400);
} finally {
  http.close();
  rmSync(ordner, { recursive: true, force: true });
}
console.log(`peer: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
