// Prüft die geheime Wahl (Klassensprecherwahl, E179): Codes, Auswertung mit Stichwahl, Protokoll und die Wege im
// Abgleich-Dienst (Stimme je Code einmal, keine Zwischenergebnisse, Stichwahl mit denselben Codes).
// Aufruf: npm test
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { codesErzeugen, codeNorm, codeHash, auswerten, protokoll, wahlLink, wahlAdresse, zettelAnzahl, CODE_ZEICHEN } from '../src/lib/wahl.ts';
import { neueRundenId } from '../src/lib/selbst.ts';
import { rufen } from '../src/lib/abgleich.ts';
import { einrichten, nachweis } from '../src/lib/tresor.ts';
import type { Wahl } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const status = async (f: () => Promise<unknown>) => { try { await f(); return 200; } catch (e: any) { return e.status; } };

// ---------- Codes ----------
const codes = codesErzeugen(30);
gleich('30 verschiedene Codes', new Set(codes).size, 30);
gleich('Form XXX-XXX', codes.every((c) => /^[A-Z0-9]{3}-[A-Z0-9]{3}$/.test(c)), true);
gleich('keine verwechselbaren Zeichen', codes.every((c) => !/[01OIL]/.test(c)), true);
gleich('Zeichenvorrat ohne 0/O/1/I/L', /[01OIL]/.test(CODE_ZEICHEN), false);
gleich('Code abtippen: klein, ohne Strich', codeNorm(' kx7-p2m '), 'KX7P2M');
gleich('Hash gleich bei Schreibweise', await codeHash('a'.repeat(16), 'kx7 p2m'), await codeHash('a'.repeat(16), 'KX7-P2M'));
gleich('Hash je Wahl verschieden', (await codeHash('a'.repeat(16), 'KX7-P2M')) === (await codeHash('b'.repeat(16), 'KX7-P2M')), false);
gleich('Link mit Code hinter #', wahlLink('https://leo.example/', 'ab12', 'kx7-p2m'), 'https://leo.example/w/#ab12.KX7P2M');
gleich('Adresse für die Tafel', wahlAdresse('https://leo.kolacloud.de'), 'leo.kolacloud.de/w');
gleich('Zettel: Klasse + 2', zettelAnzahl(24), 26);
gleich('Zettel: höchstens 80', zettelAnzahl(200), 80);

// ---------- Auswertung ----------
const g = (kandidaten: string[], stimmen: number[], enthaltung = 0, nr = 1) => ({ nr, kandidaten, stimmen, enthaltung });
gleich('absolute Mehrheit', auswerten(g(['A', 'B', 'C'], [13, 8, 3], 1)).gewaehlt, 'A');
const a1 = auswerten(g(['A', 'B', 'C'], [8, 11, 3], 1));
gleich('keine absolute Mehrheit: Stichwahl B gegen A', [a1.gewaehlt, a1.stichwahl, a1.noetig], [undefined, ['B', 'A'], 12]);
gleich('Enthaltungen zählen nicht mit', auswerten(g(['A', 'B'], [6, 5], 10)).gewaehlt, 'A');
gleich('Gleichstand vorn: Stichwahl', auswerten(g(['A', 'B', 'C'], [9, 9, 4])).stichwahl, ['A', 'B']);
gleich('Gleichstand auf Platz 2: alle in die Stichwahl', auswerten(g(['A', 'B', 'C', 'D'], [9, 6, 6, 1])).stichwahl, ['A', 'B', 'C']);
gleich('Stichwahl: relative Mehrheit', auswerten(g(['B', 'A'], [12, 11], 1, 2)).gewaehlt, 'B');
gleich('Stichwahl Gleichstand: Los', auswerten(g(['B', 'A'], [11, 11], 2, 2)).los, ['A', 'B']);
gleich('ein Kandidat', auswerten(g(['A'], [20], 4)).gewaehlt, 'A');
gleich('keine Stimmen', auswerten(g(['A', 'B'], [0, 0], 3)).gewaehlt, undefined);
const w: Wahl = { id: 'x'.repeat(16), klasse: '2FOS25-1', amt: 'Klassensprecher:in', codes, basis: '', erstellt: '2026-12-03T08:00:00Z', gewaehlt: 'B',
  gaenge: [{ nr: 1, kandidaten: ['A', 'B', 'C'], start: 'x', stimmen: [8, 11, 3], enthaltung: 1, abgegeben: 23 }, { nr: 2, kandidaten: ['B', 'A'], start: 'y', stimmen: [13, 10], enthaltung: 0, abgegeben: 23 }] };
const pt = protokoll(w);
gleich('Protokoll ohne Codes', codes.some((c) => pt.includes(c)), false);
gleich('Protokoll nennt Stichwahl und Ergebnis', [pt.includes('2. Wahlgang (Stichwahl)'), pt.includes('Gewählt: B'), pt.includes('Keine absolute Mehrheit (12 nötig)')], [true, true, true]);

// ---------- Dienst ----------
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-wahl-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = 'einladung-test';
const { dienst, wahlAufraeumen } = await import('../abgleich/server.mjs');
const server = dienst();
await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
const b = `http://127.0.0.1:${(server.address() as any).port}`;
const R = 1000;
try {
  const konto = async (benutzer: string) => {
    const t = await einrichten('pw-' + benutzer, R);
    return (await rufen<any>('konto', { basis: b, body: { benutzer, nachweis: await nachweis('pw-' + benutzer, benutzer, R), tresor: t.tresor, einladung: 'einladung-test', geraet: 'Test' } })).token as string;
  };
  const lk = await konto('lehrer');
  const andere = await konto('andere');
  const id = neueRundenId();
  const zettel = codesErzeugen(4);
  const hashes = await Promise.all(zettel.map((c) => codeHash(id, c)));
  const start = { id, titel: 'Klassensprecher:in · 2FOS25-1', gang: 1, kandidaten: ['Aylin D.', 'Ben K.', 'Can Y.'], codes: hashes };
  gleich('Start ohne Anmeldung abgelehnt', await status(() => rufen('wahl/start', { basis: b, body: start })), 401);
  gleich('Codes im Klartext abgelehnt', await status(() => rufen('wahl/start', { basis: b, token: lk, body: { ...start, codes: zettel } })), 400);
  const s0 = await rufen<any>('wahl/start', { basis: b, token: lk, body: start });
  gleich('gestartet, nichts abgegeben', [s0.offen, s0.abgegeben, s0.codes, s0.stimmen], [true, 0, 4, undefined]);
  gleich('fremdes Konto darf nicht', await status(() => rufen('wahl/stand', { basis: b, token: andere, body: { id } })), 403);

  gleich('falscher Code: 403', await status(() => rufen('wahl/oeffnen', { basis: b, body: { r: id, code: 'AAA-AAA' } })), 403);
  const o = await rufen<any>('wahl/oeffnen', { basis: b, body: { r: id, code: zettel[0].toLowerCase().replace('-', '') } });
  gleich('Handy sieht Kandidaten', [o.kandidaten, o.gang, o.offen, o.gewaehlt], [['Aylin D.', 'Ben K.', 'Can Y.'], 1, true, false]);
  await rufen('wahl/stimme', { basis: b, body: { r: id, code: zettel[0], gang: 1, wahl: 1 } });
  gleich('derselbe Code noch einmal: 409', await status(() => rufen('wahl/stimme', { basis: b, body: { r: id, code: zettel[0], gang: 1, wahl: 0 } })), 409);
  gleich('Handy: schon gewählt', (await rufen<any>('wahl/oeffnen', { basis: b, body: { r: id, code: zettel[0] } })).gewaehlt, true);
  gleich('ungültige Wahl: 400', await status(() => rufen('wahl/stimme', { basis: b, body: { r: id, code: zettel[1], gang: 1, wahl: 7 } })), 400);
  await rufen('wahl/stimme', { basis: b, body: { r: id, code: zettel[1], gang: 1, wahl: 0 } });
  await rufen('wahl/stimme', { basis: b, body: { r: id, code: zettel[2], gang: 1, wahl: -1 } });
  const s1 = await rufen<any>('wahl/stand', { basis: b, token: lk, body: { id } });
  gleich('keine Zwischenergebnisse', [s1.abgegeben, s1.stimmen, s1.enthaltung], [3, undefined, undefined]);
  const s2 = await rufen<any>('wahl/schliessen', { basis: b, token: lk, body: { id } });
  gleich('nach dem Schließen: Zahlen', [s2.offen, s2.stimmen, s2.enthaltung], [false, [1, 1, 0], 1]);
  gleich('geschlossen: keine Stimme mehr', await status(() => rufen('wahl/stimme', { basis: b, body: { r: id, code: zettel[3], gang: 1, wahl: 0 } })), 410);

  // Stichwahl mit denselben Codes
  await rufen('wahl/start', { basis: b, token: lk, body: { ...start, gang: 2, kandidaten: ['Aylin D.', 'Ben K.'] } });
  gleich('alter Wahlgang: 410', await status(() => rufen('wahl/stimme', { basis: b, body: { r: id, code: zettel[0], gang: 1, wahl: 0 } })), 410);
  await rufen('wahl/stimme', { basis: b, body: { r: id, code: zettel[0], gang: 2, wahl: 0 } });
  const s3 = await rufen<any>('wahl/schliessen', { basis: b, token: lk, body: { id } });
  gleich('Stichwahl gezählt, Code wieder gültig', [s3.stimmen, s3.abgegeben], [[1, 0], 1]);

  // Raten wird gesperrt (60 Fehlversuche je Absender)
  let gesperrt = 0;
  for (let i = 0; i < 62; i++) gesperrt = await status(() => rufen('wahl/oeffnen', { basis: b, body: { r: id, code: 'ZZZ-ZZZ' } }));
  gleich('Code raten gesperrt', gesperrt, 429);

  await rufen('wahl/beenden', { basis: b, token: lk, body: { id } });
  gleich('nach Beenden: 404', await status(() => rufen('wahl/oeffnen', { basis: b, body: { r: id, code: zettel[1] } })), 404);
  await rufen('wahl/start', { basis: b, token: lk, body: { ...start, id: neueRundenId() } });
  gleich('Aufräumen nach 6 Stunden', wahlAufraeumen(Date.now() + 7 * 3600_000), 1);
} finally {
  server.close();
  rmSync(ordner, { recursive: true, force: true });
}

console.log(`wahl: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
