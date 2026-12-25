import { notenTabelle } from '../src/lib/notentabelle.ts';
import { rechne, stufenText } from '../src/lib/rechnen.ts';
import { beispielDaten } from '../src/lib/beispiel.ts';
let ok = 0, fehler = 0;
function gleich(n: string, ist: unknown, soll: unknown) { if (JSON.stringify(ist) === JSON.stringify(soll)) ok++; else { fehler++; console.log(`FEHLER ${n}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`); } }
const k = structuredClone(beispielDaten().kurse[0]);
k.profil = 'FOS';
k.leistungen = [{ id: 't', name: '=Test\t1', gruppe: 'sl', art: 'Test', gewicht: 1 }, { id: 'k', name: 'Klausur 1', gruppe: 'klausuren', art: 'Klausur', gewicht: 1 }] as any;
const [a, b] = k.schueler;
k.zellen = { [`k:${a}`]: { wert: 12 }, [`t:${a}`]: { status: 'UE' } };
const t = notenTabelle(k, [{ id: a, vorname: 'Ada', nachname: 'Alt' }, { id: b, vorname: 'Ben', nachname: 'Berg' }]).split('\n').map((z) => z.split('\t'));
gleich('Kopf: Klausuren zuerst, keine Formel, kein Tabulator im Namen', t[0], ['Nachname', 'Vorname', 'Klausur 1', "'=Test 1", 'Gesamtnote']);
gleich('Werte, Status und Gesamtnote', t[1], ['Alt', 'Ada', '12', 'UE', stufenText(rechne(k, a), 'gesamt', true)]);
gleich('ohne Noten leer', t[2], ['Berg', 'Ben', '', '', '']);
console.log(`notentabelle: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
