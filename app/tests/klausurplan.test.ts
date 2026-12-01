// Prüft Zeitstrahl bis zur Klausur, Klausur-Assistent und Formate-Spur (P22, P25, E169).
import { wegZurKlausur, ampelText, rechnung, reihenNachAssistent, pufferEmpfehlung, formatStaende, formatHinweis, formateFuer, beispieleFuer } from '../src/lib/klausurplan.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const A: any = { id: 'a', titel: 'Unit 7', bloecke: 2 };
const B: any = { id: 'b', titel: 'Mediation', bloecke: 3, vorKlausur: '2027-01-21' };
const blk = (datum: string, x: any = {}) => ({ datum, beginn: '08:00', ende: '09:30', einheiten: 2, zustand: 'unterricht', leistungen: [], klausur: false, ...x });
const bloecke: any[] = [
  blk('2026-11-26', { reihe: A }),
  blk('2026-12-01', { reihe: A }),
  blk('2026-12-03', { reihe: B }),
  blk('2026-12-22', { zustand: 'frei', grund: 'Weihnachtsferien' }),
  blk('2026-12-29', { zustand: 'frei', grund: 'Weihnachtsferien' }),
  blk('2027-01-05', { reihe: B }),
  blk('2027-01-07', { zustand: 'ausfall', grund: 'Ausfall laut WebUntis' }),
  blk('2027-01-12'),
  blk('2027-01-21', { klausur: true, leistungen: [{ art: 'Klausur', name: 'Klausur 2' }] }),
  blk('2027-01-26', { reihe: B })
];
const w = wegZurKlausur(bloecke, '2026-12-01')!;
gleich('Klausur', [w.klausur.datum, w.name], ['2027-01-21', 'Klausur 2']);
gleich('Spalten', w.spalten.map((s) => s.art), ['block', 'block', 'ferien', 'block', 'ausfall', 'block', 'klausur']);
gleich('Ferien zusammengefasst', [w.spalten[2].datum, w.spalten[2].bisDatum], ['2026-12-22', '2026-12-29']);
gleich('Nummern', w.spalten.filter((s) => s.nr).map((s) => s.nr), [1, 2, 3, 4]);
gleich('heute', w.spalten[0].heute, true);
gleich('Zeilen', w.zeilen.map((z) => [z.reihe?.id ?? 'puffer', z.von, z.bis]), [['a', 0, 0], ['b', 1, 3], ['puffer', 5, 5]]);
gleich('Zahlen', [w.verfuegbar, w.verplant, w.puffer], [4, 3, 1]);
gleich('zu spät: B läuft nach der Klausur weiter', [w.ampel, w.zuSpaet.map((r) => r.id)], ['rot', ['b']]);
gleich('Ampeltext', ampelText(w).includes('Mediation wird vor der Klausur nicht fertig'), true);
const ohne = bloecke.map((b) => (b.datum === '2027-01-26' ? { ...b, reihe: undefined } : b));
gleich('grün mit Puffer', ampelText(wegZurKlausur(ohne, '2026-12-01')!), 'Passt. 1 Block Puffer.');
gleich('keine Klausur', wegZurKlausur(bloecke, '2027-01-22'), null);

gleich('Puffer-Empfehlung', [pufferEmpfehlung(2), pufferEmpfehlung(5), pufferEmpfehlung(14)], [0, 1, 2]);
const themen: any[] = [
  { id: 't1', titel: 'Unit 7', bloecke: 2, an: true, herkunft: 'reihe', reihe: A },
  { id: 't2', titel: 'Diagramme', bloecke: 3, an: true, herkunft: 'neu' },
  { id: 't3', titel: 'Film', bloecke: 2, an: false, herkunft: 'vorrat' }
];
gleich('Rechnung', rechnung(themen, 7), { gewaehlt: 5, puffer: 2, ampel: 'gruen' });
gleich('Rechnung knapp', rechnung(themen, 5).ampel, 'gelb');
gleich('Rechnung zu viel', rechnung(themen, 4).ampel, 'rot');
const C: any = { id: 'c', titel: 'Alt', bloecke: 1 };
const neu = reihenNachAssistent([C, A, B], new Set(['c']), themen, '2027-01-21', (i) => 'n' + i);
gleich('Reihenfolge', neu.map((r) => [r.id, r.bloecke, r.vorKlausur ?? '']), [['c', 1, ''], ['a', 2, '2027-01-21'], ['n1', 3, '2027-01-21'], ['b', 3, '2027-01-21']]);
gleich('alte Reihe unverändert', A.vorKlausur, undefined);
const W: any = { id: 'w', titel: 'Wiederholung', bloecke: 1 };
const mitP = reihenNachAssistent([C, { id: 'altp', titel: 'Puffer', bloecke: 3, puffer: true, vorKlausur: '2027-01-21' }], new Set(['c']), [...themen, { id: 'w', titel: 'Wiederholung', bloecke: 1, an: true, herkunft: 'wiederholung', reihe: W }], '2027-01-21', (i) => 'n' + i, 2);
gleich('Puffer vor Wiederholung, alter Puffer weg', mitP.map((r) => r.id + (r.puffer ? ':P' + r.bloecke : '')), ['c', 'a', 'n1', 'n999:P2', 'w']);
const pb = bloecke.map((b) => (b.datum === '2027-01-12' ? { ...b, reihe: { id: 'p', titel: 'Puffer', bloecke: 1, puffer: true } } : b)).map((b) => (b.datum === '2027-01-26' ? { ...b, reihe: undefined } : b));
gleich('Puffer-Reihe zählt als Puffer', [wegZurKlausur(pb, '2026-12-01')!.puffer, wegZurKlausur(pb, '2026-12-01')!.zeilen.at(-1)!.reihe], [1, undefined]);

const formate: any[] = [{ id: 'f1', name: 'Mediation', fach: 'Englisch' }, { id: 'f2', name: 'Formal letter', fach: 'englisch' }, { id: 'f3', name: 'Erörterung', fach: 'Deutsch' }];
gleich('je Fach', formateFuer(formate, 'Englisch ').map((f) => f.id), ['f1', 'f2']);
gleich('Beispiele ohne vorhandene', beispieleFuer('Englisch', formate).includes('Mediation'), false);
gleich('kein Beispiel für Deutsch', beispieleFuer('Deutsch', []), []);
const kurs: any = { lernstoff: { '2026-11-10': { formate: ['f1'] }, '2026-11-20': { formate: ['f1'] }, '2026-12-10': { formate: ['f2'] } }, formatGeprueft: {} };
const st = formatStaende(formate.slice(0, 2), kurs, '2026-12-01');
gleich('Stand', st.map((s) => [s.eingefuehrt ?? '', s.geuebt, s.geplant ?? '']), [['2026-11-10', 2, ''], ['', 0, '2026-12-10']]);
gleich('Hinweise', st.map(formatHinweis), ['2-mal geübt', 'eingeplant']);
kurs.formatGeprueft.f1 = '2026-11-30';
gleich('geprüft', formatHinweis(formatStaende(formate.slice(0, 1), kurs, '2026-12-01')[0]), 'geprüft');

console.log(`klausurplan: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
