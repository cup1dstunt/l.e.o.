// Heute und Stundenplan tagesgenau aus WebUntis (E149)
// Aufruf: npm test
import { tagesplan, stundenHeute, tagGenau } from '../src/lib/hilfen.ts';
import { beispielDaten } from '../src/lib/beispiel.ts';
import { tageZuordnen } from '../src/lib/untisimport.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const d = beispielDaten(new Date('2026-11-30T09:00'));
const [a, b] = d.kurse;
for (const k of d.kurse) k.untis = { klasseId: 1, fachId: 1 };
// Wochenmuster: montags 3. Block fälschlich Klasse b (alte Vertretung), dazu a um 8:00
d.stundenplan = [
  { kursId: a.id, tag: 1, beginn: '08:00', ende: '09:30', quelle: 'untis' },
  { kursId: b.id, tag: 1, beginn: '11:45', ende: '13:15', quelle: 'untis' },
  { kursId: a.id, tag: 1, beginn: '14:00', ende: '15:30' } // eigener Eintrag
];
const muster = tagesplan(d, '2026-11-30').map((s) => `${s.beginn} ${s.kursId}`);
gleich('ohne Tagesdaten: Wochenmuster', muster, [`08:00 ${a.id}`, `11:45 ${b.id}`, `14:00 ${a.id}`]);

d.einstellungen.untis = {
  schule: 'x', benutzer: 'x', kuerzel: 'Abc', abgerufen: '', halbjahrVon: '2026-08-24', halbjahrBis: '2027-01-29', ausfaelle: [],
  tageVon: '2026-11-23', tageBis: '2026-12-21',
  tage: [
    { datum: '2026-11-30', beginn: '08:00', ende: '09:30', kursId: a.id, titel: '', ausfall: true },
    { datum: '2026-11-30', beginn: '11:45', ende: '13:15', titel: 'KA25i, KA25m Englisch', raum: '2.14', vertretung: true },
    { datum: '2026-12-01', beginn: '08:00', ende: '09:30', kursId: b.id, titel: '' }
  ]
};
gleich('Tagesdaten vorhanden', [tagGenau(d, '2026-11-30'), tagGenau(d, '2027-01-11')], [true, false]);
const heute = tagesplan(d, '2026-11-30');
gleich('Tag laut WebUntis, eigener Eintrag bleibt', heute.map((s) => `${s.beginn} ${s.kursId || s.titel}${s.ausfall ? ' Ausfall' : ''}${s.vertretung ? ' V' : ''}`),
  [`08:00 ${a.id} Ausfall`, '11:45 KA25i, KA25m Englisch V', `14:00 ${a.id}`]);
gleich('falsche Stunde aus dem Muster ist weg', heute.some((s) => s.kursId === b.id), false);
gleich('Raum der Vertretung', heute[1].raum, '2.14');

// Läuft/Als Nächstes nur mit eigener Klasse
const p = stundenHeute(d, new Date('2026-11-30T12:00'));
gleich('Vertretung ohne Klasse läuft nicht als Live-Stunde', p.laeuft, undefined);
gleich('Als Nächstes: eigener Eintrag 14:00', p.naechste?.beginn, '14:00');
gleich('Ausfall wird gemeldet', stundenHeute(d, new Date('2026-11-30T08:30')).ausfallJetzt?.kursId, a.id);

// Archivierte Klasse erscheint nicht
b.archiviert = '2026-11-30';
gleich('archiviert: Dienstag leer', tagesplan(d, '2026-12-01').length, 0);

// ---------- Zuordnung zu eigenen Klassen (E150) ----------
{
  const dd = beispielDaten(new Date('2026-11-30T09:00'));
  dd.kurse.push({ ...JSON.parse(JSON.stringify(dd.kurse[0])), id: 'k-w' });
  const [ki, km, kw] = dd.kurse;
  ki.untis = { klasseId: 11, fachId: 5 }; // KA25i Englisch
  km.untis = { klasseId: 12, fachId: 5 }; // KA25m Englisch
  kw.untis = { klasseId: 13, fachId: 7 }; // KA25w Wirtschaft
  const t = (key: string, klassen: number[], fachId: number, klasse: string) =>
    ({ key, datum: '2026-11-30', beginn: '11:45', ende: '13:15', titel: `${klasse} X`, klassen, fachId, klasse });
  const kid = new Map([['11-5', ki.id]]);
  const z = tageZuordnen(dd, [
    t('11-5', [11], 5, 'KA25i'), // eigene Klasse direkt
    t('11+12-5', [11, 12], 5, 'KA25i, KA25m'), // zusammengelegt, beide eigene Englischklassen
    t('13-5', [13], 5, 'KA25w'), // eigene Klasse, anderes Fach (Englisch statt Wirtschaft)
    t('99-5', [99], 5, 'FOS25-1') // fremde Klasse
  ], kid);
  gleich('direkt', [z[0].kursId, z[0].zusammen], [ki.id, undefined]);
  gleich('zusammengelegt: bei beiden Klassen', z.slice(1, 3).map((x) => [x.kursId, x.zusammen]), [[ki.id, 'KA25i, KA25m'], [km.id, 'KA25i, KA25m']]);
  gleich('anderes Fach: Verweis auf eigene Klasse', [z[3].kursId, z[3].eigeneKlassen], [undefined, [kw.id]]);
  gleich('fremd', [z[4].kursId, z[4].eigeneKlassen, z.length], [undefined, undefined, 5]);
}

console.log(`tagesplan: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
