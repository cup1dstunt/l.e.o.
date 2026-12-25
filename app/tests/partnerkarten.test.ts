// Info-Gap und Rollenspiel (E281): Vorlagen, Prüfung, Verteilen im Briefkasten (jedes Handy sieht nur seine Karte), Teilen.
// Aufruf: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PARTNER_VORLAGEN } from '../src/lib/partnerkarten.ts';
import { frageGueltig, leereFrage } from '../src/lib/mitvorbereiten.ts';
import { frageOeffentlich, wertSaeubern, auswerten } from '../src/lib/mitmachen.ts';
import { probeAnlegen, probeWeiter, probeLage, ICH } from '../src/lib/probelauf.ts';
import { neueRundenId, neuerToken, linkHash, schluesselpaar } from '../src/lib/selbst.ts';
import { exportieren, lesen } from '../src/lib/teilen.ts';
import type { MitFrage, MitVorlage } from '../src/lib/typen.ts';

process.env.LEO_SCHULCODE = 'schulcode-sehr-lang-und-zufaellig-1234';
process.env.LEO_NUR_BRIEFKASTEN = '1';
const { dienst, kartenGruppen, kartenDazu } = await import('../abgleich/server.mjs');

const reklamation = PARTNER_VORLAGEN.rollen[0].v;
const termin = PARTNER_VORLAGEN.infogap[0].v;
const alsFrage = (v: MitVorlage, mehr: Partial<MitFrage> = {}): MitFrage => ({ ...structuredClone(v), nr: 1, start: '2026-12-24T10:00:00Z', antworten: [], ...mehr });

test('alle Vorlagen sind gültig und bleiben unverändert', () => {
  for (const p of [...PARTNER_VORLAGEN.infogap, ...PARTNER_VORLAGEN.rollen]) assert.deepEqual(frageGueltig(p.v), p.v, p.name);
});
test('leere und unvollständige Karten werden gemeldet', () => {
  assert.equal(typeof frageGueltig(leereFrage('infogap')), 'string');
  assert.equal(typeof frageGueltig(leereFrage('rollen')), 'string');
  const v = structuredClone(termin);
  v.karten![1].text = ' ';
  assert.match(String(frageGueltig(v)), /Partner B/);
});
test('Ziele und Lösung gehen erst nach dem Aufdecken mit', () => {
  const f = alsFrage(termin, { verteilt: true });
  assert.ok(!('aufloesung' in frageOeffentlich(f)));
  assert.equal(frageOeffentlich({ ...f, aufgeloest: true }).aufloesung, termin.aufloesung);
});
test('Gruppen: jede Rolle besetzt, niemand allein, niemand doppelt', () => {
  for (const v of [termin, reklamation]) for (let n = 2; n <= 31; n++) {
    const sitze = Array.from({ length: n }, (_, i) => 's' + i);
    const g = kartenGruppen(sitze, v.karten!);
    assert.equal(g.flatMap((x: any) => x.sitze).length, n);
    assert.equal(new Set(g.flatMap((x: any) => x.sitze)).size, n);
    for (const x of g) {
      assert.ok(x.sitze.length >= 2, `${v.art} ${n}: allein`);
      assert.ok(x.karten.includes(0) && x.karten.includes(1), `${v.art} ${n}: Rolle fehlt`);
    }
  }
});
test('Nachzügler füllen zuerst die fehlende Rolle', () => {
  const g: any[] = [];
  kartenDazu(g, 'a', reklamation.karten!);
  kartenDazu(g, 'b', reklamation.karten!);
  kartenDazu(g, 'c', reklamation.karten!);
  assert.deepEqual(g, [{ sitze: ['a', 'b', 'c'], karten: [0, 1, 2] }]);
});
test('Antworten werden geprüft', () => {
  assert.equal(wertSaeubern({ art: 'infogap' }, '  Wednesday 11  '), 'Wednesday 11');
  assert.deepEqual(wertSaeubern({ art: 'rollen' }, { p: [0, 0, 2], t: '' }), { p: [0, 2] });
  assert.equal(wertSaeubern({ art: 'rollen' }, { p: [99] }), null);
});
test('Wendung verlässt das Lehrgerät erst beim Senden, Ziel-Rückmeldung wird geprüft', () => {
  const f = alsFrage(reklamation, { verteilt: true });
  assert.ok(!('wendung' in frageOeffentlich(f)));
  assert.equal(frageOeffentlich(f).vorbereiten, true);
  assert.equal(frageOeffentlich({ ...f, los: true, gewendet: true }).wendung, reklamation.wendung);
  assert.ok(!('vorbereiten' in frageOeffentlich({ ...f, los: true })));
  assert.deepEqual(wertSaeubern({ art: 'rollen' }, { z: 1 }), { z: 1 });
  assert.equal(wertSaeubern({ art: 'rollen' }, { z: 3 }), null);
  const werte = auswerten({ anonym: true }, alsFrage(reklamation, { antworten: [{ wer: 1, platz: -1, zeit: '', wert: { z: 2 } }, { wer: 2, platz: -1, zeit: '', wert: { p: [0], t: 'Good' } }] })) as any;
  assert.equal(werte.anzahl, 1);
  assert.deepEqual(werte.ziele, [{ wer: 1, z: 2 }]);
  assert.equal(werte.punkte[0].zahl, 1);
});
test('Zweite Runde: Auftrag erst nach dem Start, Mail und Ziel in einer Antwort', () => {
  const f = alsFrage(reklamation, { verteilt: true });
  assert.ok(!('nachfass' in frageOeffentlich(f)));
  assert.equal(frageOeffentlich({ ...f, nachgefasst: true }).nachfass, reklamation.nachfass);
  assert.deepEqual(wertSaeubern({ art: 'rollen' }, { z: 2, m: '  Dear Sir  ' }), { z: 2, m: 'Dear Sir' });
  assert.equal(wertSaeubern({ art: 'rollen' }, { m: ' ' }), null);
  const werte = auswerten({ anonym: true }, alsFrage(reklamation, { antworten: [{ wer: 1, platz: -1, zeit: '', ok: true, wert: { z: 1, m: 'Dear Sir' } }] })) as any;
  assert.deepEqual(werte.mails, [{ wer: 1, text: 'Dear Sir' }]);
  assert.equal(werte.anzahl, 0);
});
test('Verhandeln: Rollentausch wechselt die Seite, die Teams bleiben zusammen', () => {
  const teams = PARTNER_VORLAGEN.rollen.filter((p) => p.gruppe === 'Verhandeln (2 gegen 2)');
  assert.equal(teams.length, 2);
  for (const p of teams) {
    const seite = p.v.karten!.map((k) => k.name.split(' · ')[0]);
    assert.equal(seite.length, 4);
    assert.ok(seite[0] === seite[2] && seite[1] === seite[3] && seite[0] !== seite[1], p.name);
  }
});
test('Probelauf zeigt die gewählte Karte', () => {
  const p = probeAnlegen({ art: 'folge', titel: 'T', folien: [reklamation] });
  if (!p.raum.fragen.length) probeWeiter(p);
  const f = probeLage(p, ICH, 1).frage as any;
  assert.equal(f.karte.name, 'Account manager');
  assert.ok(!('karten' in f) && !('alle' in f));
});

test('Briefkasten: jedes Handy bekommt nur seine Karte, Tausch behält die Gruppen', async () => {
  const server = dienst();
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const basis = `http://127.0.0.1:${(server.address() as any).port}/abgleich/mit/`;
  const post = async (pfad: string, body: unknown, lehrkraft = false) => {
    const r = await fetch(basis + pfad, { method: 'POST', headers: { 'content-type': 'application/json', ...(lehrkraft ? { authorization: 'Schule ' + process.env.LEO_SCHULCODE } : {}) }, body: JSON.stringify(body) });
    const d = (await r.json()) as any;
    assert.equal(r.status, 200, `${pfad}: ${d.fehler}`);
    return d;
  };
  try {
    const id = neueRundenId();
    const token = neuerToken(id);
    const paar = await schluesselpaar();
    const p = paar.oeffentlich;
    await post('start', { id, link: await linkHash(token), titel: 'E', schluessel: { kty: p.kty, crv: p.crv, x: p.x, y: p.y }, namen: ['Ada', 'Ben', 'Cem'] }, true);
    const f = alsFrage(reklamation);
    await post('frage', { id, frage: frageOeffentlich(f) }, true);
    const sitze: string[] = [];
    for (let i = 0; i < 3; i++) sitze.push((await post('platz', { r: id, platz: i })).sitz);
    const lagen = () => Promise.all(sitze.map((sitz) => post('lage', { r: id, sitz })));
    let l = await lagen();
    assert.ok(l.every((x) => !x.frage.karte && !x.frage.karten), 'vor dem Verteilen keine Karte');
    f.verteilt = true;
    await post('frage', { id, frage: frageOeffentlich(f) }, true);
    l = await lagen();
    assert.deepEqual(l.map((x) => x.frage.karte.name).sort(), ['Account manager', 'Customer', 'Observer']);
    assert.ok(l.every((x) => !x.frage.karten && !x.frage.alle && x.frage.gruppe === 1 && x.frage.mit.length === 2));
    const stand = await post('stand', { id, ab: 0 }, true);
    assert.equal(stand.gruppen[0].length, 3);
    await post('frage', { id, frage: frageOeffentlich({ ...f, nr: 2, drehung: 1 }) }, true);
    const neu = await lagen();
    for (let i = 0; i < 3; i++) assert.notEqual(neu[i].frage.karte.name, l[i].frage.karte.name, 'Rolle getauscht');
    await post('frage', { id, frage: frageOeffentlich({ ...f, nr: 2, drehung: 1, aufgeloest: true, ende: 'x' }) }, true);
    assert.equal((await lagen())[0].frage.alle.length, 3);
  } finally { server.close(); }
});

test('Teilen als Datei nimmt die Karten mit', () => {
  const runden = [PARTNER_VORLAGEN.rollen[0], PARTNER_VORLAGEN.infogap[0]].map((p, i) => ({ id: 'r' + i, art: 'folge' as const, titel: p.name, folien: [p.v], erstellt: '2026-12-24T10:00:00Z', geaendert: '2026-12-24T10:00:00Z' }));
  const e = exportieren(runden) as any;
  const text = e.text ?? e.inhalt ?? e.json;
  const l = lesen(text) as any;
  const gelesen = l.aktivitaeten.map((a: any) => a.folien[0]);
  assert.deepEqual(gelesen, runden.map((r) => r.folien[0]));
});
