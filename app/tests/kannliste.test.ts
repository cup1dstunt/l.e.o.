// Prüft die Kann-Liste (P19, E161): Ich-kann-Sätze, Bogen ohne Namen, Antworten säubern, Stand der Klasse.
import { ichKann, vorschlaegeAusThemen, kannBogen, kannAntwortSaeubern, klassenStand, wiederholen, fragenAntworten, neueKannListe, kannMail, rundenStandKann } from '../src/lib/kannliste.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

gleich('Ich kann davor', ichKann('Texte zusammenfassen'), 'Ich kann Texte zusammenfassen');
gleich('schon da', ichKann('ich kann  Pro und Contra abwägen'), 'Ich kann Pro und Contra abwägen');
gleich('leer', ichKann('  '), '');
gleich('Vorschläge ohne Doppel', vorschlaegeAusThemen(['Unit 7 Wortschatz', 'Unit 7 Wortschatz', '', 'Mediation'], [{ id: 'x', text: 'Ich kann Mediation erklären', level: 1, bereich: 'fach' }]), ['Ich kann Unit 7 Wortschatz erklären']);

const l = neueKannListe('l1', 'Unit 7', { reiheId: 'r1' }, new Date('2026-11-30T10:00:00Z'));
gleich('neue Liste mit Standardfragen', [l.reiheId, l.fragen.length, l.punkte.length], ['r1', 3, 0]);
l.punkte = [
  { id: 'a', text: 'Ich kann A', level: 1, bereich: 'fach' },
  { id: 'b', text: 'Ich kann B', level: 3, bereich: 'ueber' },
  { id: 'c', text: '  ', level: 2, bereich: 'fach' }
];
const bg = kannBogen({ fach: 'Englisch', klasse: 'FOS-X' }, l, '2026-12-07', { kty: 'EC', crv: 'P-256', x: 'x', y: 'y', d: 'geheim' } as JsonWebKey);
gleich('Bogen: leere Punkte weg, kein privater Schlüssel', [bg.punkte.map((p) => p.id), 'd' in bg.schluessel, bg.art], [['a', 'b'], false, 'kann']);
gleich('Säubern', kannAntwortSaeubern({ kann: { a: 3, b: 7, z: 1 }, fragen: [' gut ', 5] }, ['a', 'b'], 3, 't'), { kann: { a: 3 }, fragen: ['gut', '', ''], zeit: 't' });

l.runde = { id: 'r', frist: '2026-12-07', basis: 'https://leo.example', privat: {}, erstellt: '', links: { s1: { token: 'r.t1' }, s2: { token: 'r.t2' }, s3: { token: 'r.t3' }, s4: { token: 'r.t4' } }, antworten: {
  s1: { kann: { a: 3, b: 1 }, fragen: ['Vokabeln', '', ''], zeit: '' },
  s2: { kann: { a: 2, b: 1 }, fragen: ['', 'Grammatik', ''], zeit: '' },
  s3: { kann: { a: 3, b: 2 }, fragen: ['Aussprache', '', ''], zeit: '' }
} };
const st = klassenStand(l);
gleich('Stand je Punkt', st.map((x) => [x.voll, x.teil, x.noch, x.n]), [[2, 1, 0, 3], [0, 1, 2, 3], [0, 0, 0, 0]]);
gleich('wiederholen', wiederholen(st).map((x) => x.punkt.id), ['b']);
gleich('Antworten ohne Namen, sortiert', fragenAntworten(l)[0].antworten, ['Aussprache', 'Vokabeln']);
gleich('Rundenstand', rundenStandKann(l.runde, ['s1', 's2', 's3', 's4', 's5']), { gesamt: 4, zurueck: 3, ohneMail: ['s4'], ohneLink: ['s5'] });
const m = kannMail(l, { fach: 'Englisch', klasse: 'FOS-X' }, { id: 's1', vorname: 'Ada', nachname: 'Fantasia' });
gleich('Mail mit eigenem Link', [m.betreff, m.text.includes('https://leo.example/e/#r.t1'), m.text.includes('keine Note')], ['Kann-Liste Englisch: Unit 7', true, true]);

console.log(`kannliste: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
