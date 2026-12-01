// Prüft das Modul Interaktiv (P15, E167): Exit-Ticket (Fragen, Auswertung, Verschlüsselung, Endpunkte im Abgleich-Dienst
// mit echtem HTTP-Server) und die Methodenhelfer (Gruppenpuzzle, Lerntempoduett, Stationen, Laufzettel).
// Aufruf: npm test. Alle Namen erfunden.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  EXIT_STANDARD, exitFragen, exitBogen, exitBis, exitOffen, exitLink, exitAntwortSaeubern, exitAuswertung,
  puzzleVerteilen, puzzleGruppen, expertengruppen, stammgruppen, tempoTippen, tempoRest, stationenAusText, stationenText,
  laufzettelHtml, geplanteMethode
} from '../src/lib/interaktiv.ts';
import { neueRundenId, neuerToken, linkHash, schluesselpaar, antwortLesen } from '../src/lib/selbst.ts';
import { rufen } from '../src/lib/abgleich.ts';
import { einrichten, nachweis } from '../src/lib/tresor.ts';
// @ts-ignore – Browser-Modul der Schülerseiten
import { verschluesseln } from '../static/e/krypto.js';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
async function status(f: () => Promise<unknown>): Promise<number> { try { await f(); return 200; } catch (e: any) { return e.status ?? -1; } }

// ---------- Exit-Ticket: reine Funktionen ----------
gleich('Fragen: leer und doppelt raus, höchstens 3', exitFragen([' a ', '', 'a', 'b', 'c', 'd']), ['a', 'b', 'c']);
gleich('Standard: zwei Fragen', EXIT_STANDARD.length, 2);
gleich('Link mit #', exitLink('https://leo.example.de/', 'abc.def'), 'https://leo.example.de/x/#abc.def');
const bis = exitBis(new Date(2026, 11, 1, 10, 0));
gleich('gültig bis 23:59 Ortszeit', [new Date(bis).getHours(), new Date(bis).getMinutes(), new Date(bis).getDate()], [23, 59, 1]);
gleich('offen / beendet / abgelaufen', [exitOffen({ bis }, new Date(2026, 11, 1, 12)), exitOffen({ bis, beendet: 'x' }, new Date(2026, 11, 1, 12)), exitOffen({ bis }, new Date(2026, 11, 2, 0, 1))], [true, false, false]);
const paar = await schluesselpaar();
const bg = exitBogen({ fach: 'Englisch', klasse: 'FOS11a' }, '2026-12-01', ['Das nehme ich mit …', ''], true, paar.privat);
gleich('Bogen: nur öffentlicher Schlüssel, ohne Namen', ['d' in bg.schluessel, bg.fragen, bg.titel.startsWith('Englisch · FOS11a ·')], [false, ['Das nehme ich mit …'], true]);
gleich('Antwort säubern', exitAntwortSaeubern({ skala: 2, texte: [' Vokabeln ', 5] }, 2, 'z'), { skala: 2, texte: ['Vokabeln', ''], zeit: 'z' });
gleich('ungültige Skala fällt weg', exitAntwortSaeubern({ skala: 7, texte: ['x'] }, 1, 'z'), { texte: ['x'], zeit: 'z' });
gleich('leere Antwort zählt nicht', exitAntwortSaeubern({ texte: ['', '  '] }, 2, 'z'), null);
const aus = exitAuswertung({ fragen: ['F1', 'F2'], antworten: [
  { skala: 3, texte: ['a', ''], zeit: '1' }, { skala: 1, texte: ['b', 'c'], zeit: '2' }, { texte: ['', 'd'], zeit: '3' }, { skala: 3, texte: ['e', ''], zeit: '4' }
] });
gleich('Auswertung: Anzahl und Skala', [aus.anzahl, aus.skala, aus.mitSkala], [4, { 1: 1, 2: 0, 3: 2 }, 3]);
gleich('Auswertung: Texte je Frage, leere nicht', [aus.fragen[0].texte.length, [...aus.fragen[1].texte].sort()], [3, ['c', 'd']]);

// ---------- Methodenhelfer ----------
gleich('Stammgruppen: so groß wie die Themenzahl', [puzzleGruppen(24, 4), puzzleGruppen(23, 4), puzzleGruppen(10, 3), puzzleGruppen(0, 4)], [6, 6, 3, 0]);
const stamm = [['a', 'b', 'c', 'd'], ['e', 'f', 'g', 'h', 'i'], ['j', 'k', 'l']];
const pz = { art: 'puzzle' as const, themen: ['Ursachen', 'Folgen', 'Akteure', 'Quellen'], mitglieder: puzzleVerteilen(stamm, 4), phase: 'stamm' as const };
gleich('Puzzle: jede volle Gruppe hat A–D', stammgruppen(pz)[0].mitglieder.map((m) => m.thema), [0, 1, 2, 3]);
gleich('Puzzle: Fünfte teilt ein Thema (reihum)', pz.mitglieder.find((m) => m.sid === 'i')!.thema, 1);
gleich('Puzzle: Dreiergruppe ohne D', stammgruppen(pz)[2].fehlt, [3]);
gleich('Puzzle: Expertengruppen', expertengruppen(pz).map((e) => [e.thema, e.sids.length]), [[0, 3], [1, 4], [2, 3], [3, 2]]);
const gross = { ...pz, mitglieder: puzzleVerteilen(Array.from({ length: 8 }, (_, g) => ['a', 'b', 'c'].map((x) => x + g)), 3) };
gleich('Puzzle: mehr als 6 Experten werden geteilt', expertengruppen(gross).filter((e) => e.thema === 0).map((e) => [e.teil, e.teile, e.sids.length]), [[1, 2, 4], [2, 2, 4]]);

let t = { art: 'tempo' as const, wartet: [] as string[], paare: [] as string[][] };
t = tempoTippen(t, 'a');
gleich('Tempo: erste wartet', [t.wartet, t.paare], [['a'], []]);
t = tempoTippen(t, 'b');
gleich('Tempo: zweite bildet ein Paar', [t.wartet, t.paare], [[], [['a', 'b']]]);
t = tempoTippen(tempoTippen(t, 'c'), 'd');
t = tempoTippen(t, 'e');
gleich('Tempo: dritte wartet wieder', [t.wartet, t.paare.length], [['e'], 2]);
gleich('Tempo: Rest zum letzten Paar', tempoRest(t).paare[1], ['c', 'd', 'e']);
gleich('Tempo: nochmal antippen nimmt zurück', tempoTippen(t, 'e').wartet, []);
gleich('Tempo: Paar lösen, Partner wartet', (() => { const x = tempoTippen(t, 'a'); return [x.paare.length, x.wartet]; })(), [1, ['e', 'b']]);

const st = stationenAusText('Begriffe klären\n\n Text lesen \nQuiz *\nLied hören (Wahl)');
gleich('Stationen aus Text', st, [{ name: 'Begriffe klären', pflicht: true }, { name: 'Text lesen', pflicht: true }, { name: 'Quiz', pflicht: false }, { name: 'Lied hören', pflicht: false }]);
gleich('Stationen hin und zurück', stationenAusText(stationenText(st)), st);
const html = laufzettelHtml({ thema: 'Brexit <1>', datum: '2026-12-01', stationen: st, namen: ['Mia Test', 'Ben Probe'] });
gleich('Laufzettel: eine Seite je Name, Text maskiert', [(html.match(/class="seite"/g) ?? []).length, html.includes('Brexit &lt;1&gt;'), html.includes('Ben Probe'), html.includes('01.12.2026')], [2, true, true, true]);
gleich('Laufzettel: leere Vorlage', (laufzettelHtml({ thema: '', datum: '2026-12-01', stationen: st, namen: [] }).match(/class="seite"/g) ?? []).length, 1);
gleich('geplante Methode aus der Planung', [geplanteMethode(['mindmap', 'placemat']), geplanteMethode(['mindmap']), geplanteMethode()], ['placemat', undefined, undefined]);

// ---------- Dienst ----------
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-exit-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = 'einladung-test';
const { dienst, exitAufraeumen } = await import('../abgleich/server.mjs');
const server = dienst();
await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
const b = `http://127.0.0.1:${(server.address() as any).port}`;
const R = 1000;
try {
  const konto = async (benutzer: string) => {
    const k = await einrichten('pw-' + benutzer, R);
    return (await rufen<any>('konto', { basis: b, body: { benutzer, nachweis: await nachweis('pw-' + benutzer, benutzer, R), tresor: k.tresor, einladung: 'einladung-test', geraet: 'Test' } })).token as string;
  };
  const lk = await konto('lehrer');
  const andere = await konto('andere');
  const id = neueRundenId();
  const token = neuerToken(id);
  const h = await linkHash(token);
  const bis2 = new Date(Date.now() + 3600_000).toISOString();
  const start = { id, bogen: bg, link: h, bis: bis2 };
  gleich('Start ohne Anmeldung: 401', await status(() => rufen('exit/start', { basis: b, body: start })), 401);
  gleich('Start mit privatem Schlüssel: 400', await status(() => rufen('exit/start', { basis: b, token: lk, body: { ...start, bogen: { ...bg, schluessel: paar.privat } } })), 400);
  gleich('Start mit 4 Fragen: 400', await status(() => rufen('exit/start', { basis: b, token: lk, body: { ...start, bogen: { ...bg, fragen: ['1', '2', '3', '4'] } } })), 400);
  gleich('länger als 24 Stunden: 400', await status(() => rufen('exit/start', { basis: b, token: lk, body: { ...start, bis: new Date(Date.now() + 30 * 3600_000).toISOString() } })), 400);
  gleich('Start', await status(() => rufen('exit/start', { basis: b, token: lk, body: start })), 200);
  gleich('fremdes Konto liest nicht', await status(() => rufen('exit/antworten', { basis: b, token: andere, body: { id } })), 403);
  const datei = readFileSync(path.join(ordner, 'exit', id + '.json'), 'utf8');
  gleich('Server-Datei ohne Token und privaten Schlüssel', [datei.includes(token.split('.')[1]), datei.includes(String(paar.privat.d))], [false, false]);

  const geladen = await rufen<any>('exit/bogen', { basis: b, body: { t: token } });
  gleich('Schüler öffnet das Ticket', [geladen.titel, geladen.fragen, geladen.skala, geladen.offen], [bg.titel, bg.fragen, true, true]);
  gleich('falscher Link: 404', await status(() => rufen('exit/bogen', { basis: b, body: { t: id + '.' + 'x'.repeat(22) } })), 404);
  gleich('Unsinn: 404', await status(() => rufen('exit/bogen', { basis: b, body: { t: '../x' } })), 404);
  const a1 = await verschluesseln(geladen.schluessel, h, { skala: 3, texte: ['Present Perfect'] });
  const a2 = await verschluesseln(geladen.schluessel, h, { skala: 1, texte: ['since und for'] });
  gleich('Abgeben 1', await status(() => rufen('exit/abgeben', { basis: b, body: { t: token, antwort: a1 } })), 200);
  gleich('Abgeben 2 (gleicher Link, anonym)', await status(() => rufen('exit/abgeben', { basis: b, body: { t: token, antwort: a2 } })), 200);
  gleich('Abgeben ohne Verschlüsselung: 400', await status(() => rufen('exit/abgeben', { basis: b, body: { t: token, antwort: { skala: 3 } } })), 400);
  const r = await rufen<any>('exit/antworten', { basis: b, token: lk, body: { id } });
  const gelesen = await Promise.all(r.antworten.map(async (x: any) => exitAntwortSaeubern(await antwortLesen(paar.privat, x.antwort, h) as any, 1, x.zeit)!));
  gleich('Lehrkraft liest beide Antworten', gelesen.map((x) => [x.skala, x.texte[0]]), [[3, 'Present Perfect'], [1, 'since und for']]);

  // Grenze 60 Antworten
  const id2 = neueRundenId(), tok2 = neuerToken(id2), h2 = await linkHash(tok2);
  await rufen('exit/start', { basis: b, token: lk, body: { id: id2, bogen: bg, link: h2, bis: bis2 } });
  const viele = await verschluesseln(geladen.schluessel, h2, { skala: 2, texte: [''] });
  for (let i = 0; i < 60; i++) await rufen('exit/abgeben', { basis: b, body: { t: tok2, antwort: viele } });
  gleich('nach 60 Antworten: 429', await status(() => rufen('exit/abgeben', { basis: b, body: { t: tok2, antwort: viele } })), 429);
  gleich('nach 60 Antworten: Bogen sagt geschlossen', (await rufen<any>('exit/bogen', { basis: b, body: { t: tok2 } })).offen, false);

  // Beenden und Aufräumen
  gleich('fremdes Konto beendet nicht', await status(() => rufen('exit/beenden', { basis: b, token: andere, body: { id } })), 403);
  await rufen('exit/beenden', { basis: b, token: lk, body: { id } });
  gleich('nach Beenden: Link ungültig', await status(() => rufen('exit/bogen', { basis: b, body: { t: token } })), 404);
  gleich('Aufräumen lässt offene Tickets', await exitAufraeumen(), 0);
  gleich('Aufräumen 8 Tage später', await exitAufraeumen(Date.now() + 8 * 864e5), 1);
  gleich('Ordner leer', readdirSync(path.join(ordner, 'exit')).length, 0);
} finally {
  server.close();
  rmSync(ordner, { recursive: true, force: true });
}

console.log(`interaktiv: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
