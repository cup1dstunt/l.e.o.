import { ordnen, sichtbar, SICHTBAR, jetztArt, notenschlussDring, leitungAufgaben, fruehAufgaben, type Aufgabe } from '../src/lib/cockpit.ts';
let fehler = 0, ok = 0;
const gleich = (a: unknown, b: unknown, was: string) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fehler++; console.log('FEHLER', was, JSON.stringify(a), '!=', JSON.stringify(b)); } };
const a = (schluessel: string, dring: Aufgabe['dring'], ton: Aufgabe['ton']): Aufgabe => ({ schluessel, dring, ton, titel: schluessel, art: 'monat' });

// Reihenfolge: dringend zuerst, dann Rot vor Gold vor ruhig, sonst wie geliefert
gleich(ordnen([a('m', 1, 'ruhig'), a('e', 2, 'ruhig'), a('s', 3, 'hinweis'), a('n', 3, 'warn'), a('w', 2, 'ruhig')]).map((x) => x.schluessel), ['n', 's', 'e', 'w', 'm'], 'Sortierung stabil');
const sieben = Array.from({ length: 7 }, (_, i) => a(String(i), 2, 'ruhig'));
gleich(sichtbar(sieben, false).length, SICHTBAR, 'höchstens fünf Zeilen');
gleich(sichtbar(sieben, true).length, 7, 'alle zeigen');

// Zone Jetzt zeigt genau eins
const j = { stundeHeute: false, morgen: false, ersteSchritte: false, keineKurse: false };
gleich(jetztArt({ ...j, stundeHeute: true, morgen: true, ersteSchritte: true }), 'stunde', 'Stunde heute geht vor');
gleich(jetztArt({ ...j, morgen: true, ersteSchritte: true }), 'morgen', 'sonst nächster Unterrichtstag');
gleich(jetztArt({ ...j, ersteSchritte: true, keineKurse: true }), 'start', 'neue Lehrkraft: Erste Schritte');
gleich(jetztArt({ ...j, keineKurse: true }), 'leer', 'keine Klassen, Erste Schritte ausgeblendet');
gleich(jetztArt(j), null, 'nichts: Zone fällt weg');

gleich([0, 3, 4, 7, 8, 21].map(notenschlussDring), [3, 3, 2, 2, 1, 1], 'Notenschluss je näher, desto dringender');

// Klassenleitung: offene Fehltage, Frist FOS 3 Tage
const k = { name: '2FOS25-1', schueler: [{ untisId: 1, vorname: 'A', nachname: 'B' }, { untisId: 2, vorname: 'C', nachname: 'D' }],
  fehl: [{ untisId: 1, datum: '2026-12-01', stunden: 2, status: 'offen' }, { untisId: 2, datum: '2026-12-07', stunden: 1, status: 'offen' }, { untisId: 2, datum: '2026-12-02', stunden: 1, status: 'E' }],
  versp: [], eintraege: [] } as never;
const l = leitungAufgaben([{ name: '2FOS25-1', k }, { name: 'nur von Hand' }], '2026-12-07');
gleich(l.map((x) => [x.titel, x.dring, x.ton, x.quelle]), [['2 Fehltage ungeklärt', 3, 'warn', 'Klassenleitung 2FOS25-1']], 'abgelaufene Frist ist dringend, Klasse ohne Stand fehlt');

// Frühwarnung: Aufmerksamkeit einzeln, Rest je Klasse
const f = fruehAufgaben([
  { sid: 's1', name: 'Elif S.', kursId: 'k1', kurs: 'FOS12a Englisch', aufmerksam: true, rot: true, texte: ['Note fällt'] },
  { sid: 's2', name: 'X', kursId: 'k1', kurs: 'FOS12a Englisch', aufmerksam: false, rot: true, texte: [] },
  { sid: 's3', name: 'Y', kursId: 'k1', kurs: 'FOS12a Englisch', aufmerksam: false, rot: false, texte: [] },
  { sid: 's4', name: 'Z', kursId: 'k2', kurs: '11b Wirtschaft', aufmerksam: false, rot: false, texte: [] }
]);
gleich(f.map((x) => [x.titel, x.dring, x.ton]), [
  ['Elif S. braucht Aufmerksamkeit', 2, 'warn'],
  ['FOS12a Englisch: 1 unter der Grenze, 1 auf der Kippe', 2, 'warn'],
  ['11b Wirtschaft: 1 auf der Kippe', 1, 'hinweis']
], 'Frühwarnung zusammengefasst');

console.log(`cockpit: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
