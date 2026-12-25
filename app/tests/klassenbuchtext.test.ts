import { klassenbuchText } from '../src/lib/klassenbuchtext.ts';
let ok = 0, fehler = 0;
function gleich(n: string, ist: unknown, soll: unknown) { if (ist === soll) ok++; else { fehler++; console.log(`FEHLER ${n}: ${ist} statt ${soll}`); } }
gleich('Stoff und Hausaufgabe', klassenbuchText({ text: ' Bilanz ', hausaufgabe: 'AB 2' }), 'Bilanz\nHausaufgabe: AB 2');
gleich('nur Stoff', klassenbuchText({ text: 'Bilanz', hausaufgabe: ' ' }), 'Bilanz');
gleich('ohne Text gilt die Reihe', klassenbuchText({ text: '' }, 'Buchführung'), 'Buchführung');
gleich('nichts', klassenbuchText(undefined), '');
console.log(`klassenbuchtext: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
