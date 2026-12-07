// Namen lernen (D10, E196). Aufruf: npm test
import { quizStarten, auswahl, antworten, fertig, mischen } from '../src/lib/namenlernen.ts';
let ok = 0, fehler = 0;
const gleich = (a: unknown, b: unknown, was: string) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fehler++; console.log('FEHLER', was, JSON.stringify(a), '!=', JSON.stringify(b)); } };
// fester Zufall: immer 0 → Fisher-Yates schiebt jedes Element nach vorne
const null0 = () => 0;
const belegung: Record<number, string> = { 0: 'a', 3: 'b', 5: 'c', 7: 'd' };

gleich(mischen([1, 2, 3], () => 0.999).length, 3, 'mischen behält alle');
const q = quizStarten(belegung, undefined, () => 0.999);
gleich(q.offen.slice().sort((x, y) => x - y), [0, 3, 5, 7], 'alle besetzten Plätze');
gleich(quizStarten(belegung, [3, 7]).offen.slice().sort(), [3, 7], 'nur die schweren');
gleich(quizStarten({}, undefined).offen.length, 0, 'leerer Plan');

const w = auswahl('a', ['a', 'b', 'c', 'd'], null0);
gleich([w.length, w.includes('a'), new Set(w).size], [3, true, 3], 'drei verschiedene, der richtige dabei');
gleich(auswahl('a', ['a', 'b']).slice().sort(), ['a', 'b'], 'kleine Klasse: weniger Namen');

const q2 = { offen: [0, 3, 5, 7], gekonnt: [] as number[], richtig: 0, falsch: 0, schwer: [] as number[] };
gleich(antworten(q2, belegung, 'a'), true, 'richtig');
gleich(antworten(q2, belegung, 'x'), false, 'falsch');
gleich(q2.offen, [5, 7, 3], 'falscher Platz kommt zwei Fragen später');
antworten(q2, belegung, 'c'); antworten(q2, belegung, 'd');
gleich([q2.offen, fertig(q2)], [[3], false], 'erst fertig, wenn alles einmal richtig war');
antworten(q2, belegung, 'b');
gleich([fertig(q2), q2.richtig, q2.falsch, q2.schwer], [true, 4, 1, [3]], 'Ergebnis');

console.log(`namenlernen: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
