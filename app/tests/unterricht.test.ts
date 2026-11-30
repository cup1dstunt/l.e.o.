// Prüft die Phase „Unterricht“ (E155): Radar, Hausaufgaben, Alle füllen, Weitermachen. Aufruf: npm test
import { radar, haWeiter, haZaehler, haVon, fuellPlan, spalteFuellen, offeneSpalten, zuletztZeigen, merkenswert, istVerspaetungstest } from '../src/lib/unterricht.ts';
import { kursMischen } from '../src/lib/abgleich.ts';
import { istAn, auswahlFuer } from '../src/lib/module.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const m = (sid: string, datum: string): any => ({ id: sid + datum, kursId: 'k', schuelerId: sid, zeit: datum + 'T09:00:00', stufe: 2, bausteine: [] });

// ---------- Radar ----------
const kurs: any = { id: 'k', zufall: { protokoll: [] } };
const d: any = { mitarbeit: [m('a', '2026-11-02'), m('b', '2026-11-09'), m('a', '2026-11-16'), m('b', '2026-11-23')], fehlzeiten: [] };
gleich('vier Stunden, c nie dran', radar(d, kurs, ['a', 'b', 'c'], '2026-11-30').map((x) => x.sid), ['c']);
gleich('c: 4 Stunden', radar(d, kurs, ['c'], '2026-11-30')[0].stunden, 4);
gleich('a: zwei Stunden still reichen nicht', radar(d, kurs, ['a'], '2026-11-30'), []);
d.mitarbeit.push(m('b', '2026-11-25'), m('b', '2026-11-26'));
gleich('a: drei Stunden still', radar(d, kurs, ['a'], '2026-11-30').map((x) => [x.sid, x.stunden, x.tage, x.nie]), [['a', 3, 14, false]]);
gleich('täglich: drei Stunden reichen nicht ohne 14 Tage', radar({ mitarbeit: [m('a', '2026-11-24'), m('b', '2026-11-25'), m('b', '2026-11-26'), m('b', '2026-11-27')], fehlzeiten: [] }, { id: 'k' }, ['a'], '2026-11-30'), []);
d.fehlzeiten.push({ kursId: 'k', schuelerId: 'a', datum: '2026-11-23' });
gleich('gefehlt zählt nicht', radar(d, kurs, ['a'], '2026-11-30'), []);
kurs.zufall.protokoll.push({ schuelerId: 'c', zeit: '2026-11-25T09:10:00' });
gleich('Aufruf im Zufall ist Kontakt', radar(d, kurs, ['c'], '2026-11-30'), []);
d.mitarbeit.push(m('c', '2026-11-30'));
gleich('heute dran = nicht still', radar(d, kurs, ['c'], '2026-11-30'), []);
gleich('zu wenig Stunden', radar({ mitarbeit: [m('a', '2026-11-02')], fehlzeiten: [] }, { id: 'k' }, ['b'], '2026-11-30'), []);
gleich('nie zuerst', radar({ mitarbeit: [m('a', '2026-11-02'), m('a', '2026-11-03'), m('a', '2026-11-04'), m('b', '2026-11-05'), m('a', '2026-11-06'), m('a', '2026-11-09'), m('a', '2026-11-10')], fehlzeiten: [] }, { id: 'k' }, ['b', 'c'], '2026-11-30').map((x) => x.sid), ['c', 'b']);

// ---------- Hausaufgaben ----------
const h: any = {};
gleich('erst fehlt', haWeiter(h, '2026-11-30', 'a'), 'fehlt');
gleich('dann teils', haWeiter(h, '2026-11-30', 'a'), 'teils');
gleich('dann gemacht', haWeiter(h, '2026-11-30', 'a'), undefined);
gleich('gemacht = kein Eintrag', h.hausaufgaben, {});
haWeiter(h, '2026-11-02', 'a'); haWeiter(h, '2026-11-09', 'a'); haWeiter(h, '2026-11-16', 'a'); haWeiter(h, '2026-11-16', 'a'); haWeiter(h, '2026-09-01', 'a'); haWeiter(h, '2026-11-09', 'b');
gleich('Zähler im Zeitraum', haZaehler(h, 'a', '2026-10-01', '2026-11-30'), { fehlt: 2, teils: 1, tage: ['2026-11-02', '2026-11-09', '2026-11-16'] });
gleich('haVon', haVon(h, '2026-11-16', 'a'), 'teils');
const hm = kursMischen({ ...k0(), hausaufgaben: { '2026-11-30:a': 'fehlt' } } as any, { ...k0(), hausaufgaben: { '2026-11-30:b': 'teils' } } as any, true);
gleich('Abgleich mischt je Eintrag', hm.hausaufgaben, { '2026-11-30:a': 'fehlt', '2026-11-30:b': 'teils' });
function k0() { return { id: 'k', zellen: {}, endnoten: {}, lernstoff: {}, leistungen: [], schueler: [] }; }

// ---------- Alle füllen ----------
const vk: any = { id: 'k', zellen: { 'v:d': { wert: 9 }, 'v:e': { gewicht: 0.5 } } };
const vd: any = { fehlzeiten: [{ kursId: 'k', schuelerId: 'b', datum: '2026-11-30' }], verspaetungen: [{ kursId: 'k', schuelerId: 'c', datum: '2026-11-30' }] };
const plan = fuellPlan(vd, vk, { id: 'v', datum: '2026-11-30' }, ['a', 'b', 'c', 'd', 'e']);
gleich('Plan', plan, { voll: ['a', 'e'], spaet: ['c'], fehlt: ['b'], schon: ['d'] });
const zurueck = spalteFuellen(vk, { id: 'v' }, plan, 15, 0);
gleich('gefüllt', [vk.zellen['v:a'], vk.zellen['v:c'], vk.zellen['v:b'], vk.zellen['v:d'], vk.zellen['v:e']], [{ wert: 15 }, { wert: 0 }, undefined, { wert: 9 }, { gewicht: 0.5, wert: 15 }]);
zurueck();
gleich('rückgängig', vk.zellen, { 'v:d': { wert: 9 }, 'v:e': { gewicht: 0.5 } });
gleich('ohne Datum keine Verspäteten', fuellPlan(vd, vk, { id: 'v' }, ['b', 'c']).voll, ['b', 'c']);
gleich('Art', [istVerspaetungstest({ art: 'Verspätungstest' }), istVerspaetungstest({ art: 'Test' })], [true, false]);

// ---------- Weitermachen ----------
const wk: any = { id: 'k', schueler: ['a', 'b', 'c'], zellen: { 't:a': { wert: 10 }, 'alt:a': { wert: 3 }, 'voll:a': { wert: 1 }, 'voll:b': { status: 'E' } }, leistungen: [
  { id: 't', gruppe: 'sl', datum: '2026-11-27' }, { id: 'alt', gruppe: 'sl', datum: '2026-10-01' }, { id: 'voll', gruppe: 'klausuren', datum: '2026-11-25' },
  { id: 'leer', gruppe: 'sl', datum: '2026-11-28' }, { id: 'mon', gruppe: 'mitarbeit', monat: '2026-11' }] };
gleich('offen nur angefangene, aktuelle', offeneSpalten({ kurse: [wk], fehlzeiten: [{ kursId: 'k', schuelerId: 'c', datum: '2026-11-25' }] } as any, '2026-11-30'),
  [{ kursId: 'k', leistungId: 't', eingetragen: 1, von: 3 }]);
gleich('archiviert zählt nicht', offeneSpalten({ kurse: [{ ...wk, archiviert: '2026-11-01' }], fehlzeiten: [] } as any, '2026-11-30'), []);
gleich('merkenswert', [merkenswert('/kurs/k1'), merkenswert('/'), merkenswert('/mehr'), merkenswert('/stunde/k1')], [true, false, false, true]);
const t0 = Date.parse('2026-11-30T10:00:00');
gleich('zuletzt frisch', zuletztZeigen({ pfad: '/kurs/k', titel: 'x', zeit: t0 - 3600_000 }, t0), true);
gleich('zuletzt zu alt', zuletztZeigen({ pfad: '/kurs/k', titel: 'x', zeit: t0 - 9 * 3600_000 }, t0), false);

// ---------- Module ----------
gleich('Radar braucht mündlich', istAn({ module: { muendlich: false } }, 'radar'), false);
gleich('Hausaufgaben Standard an', istAn({}, 'hausaufgaben'), true);
gleich('UPZ-Startweg ohne Radar', istAn({ module: auswahlFuer('upz') }, 'radar'), false);
gleich('Papier mit Hausaufgaben', istAn({ module: auswahlFuer('papier') }, 'hausaufgaben'), true);

console.log(`unterricht: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
