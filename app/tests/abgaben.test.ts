import { abgabeSchalten, abgabeEntfernen, faelligeAbgaben, fehlende } from '../src/lib/abgaben.ts';
import { kursMischen } from '../src/lib/abgleich.ts';
import { beispielDaten } from '../src/lib/beispiel.ts';
let ok = 0, fehler = 0;
function gleich(n: string, ist: unknown, soll: unknown) { if (JSON.stringify(ist) === JSON.stringify(soll)) ok++; else { fehler++; console.log(`FEHLER ${n}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`); } }
const k = structuredClone(beispielDaten().kurse[0]);
delete k.test; delete k.archiviert;
const [a, b] = k.schueler;
k.abgaben = [{ id: 'x', titel: 'Portfolio', frist: '2026-12-20' }, { id: 'y', titel: 'später', frist: '2027-01-10' }];
gleich('am Anfang fehlen alle', fehlende(k, k.abgaben[0]).length, k.schueler.length);
abgabeSchalten(k, k.abgaben[0], a, '2026-12-19');
gleich('einer abgehakt', fehlende(k, k.abgaben[0]).includes(a), false);
gleich('fällig: nur die mit erreichter Frist', faelligeAbgaben([k], '2026-12-25').map((x) => [x.id, x.fehlt]), [['x', k.schueler.length - 1]]);
gleich('am Tag der Frist schon fällig', faelligeAbgaben([k], '2026-12-20').length, 1);
gleich('davor nicht', faelligeAbgaben([k], '2026-12-19').length, 0);
k.abgaben[0].fertig = true;
gleich('abgeschlossen: kein Hinweis', faelligeAbgaben([k], '2026-12-25').length, 0);
delete k.abgaben[0].fertig;
const pc = structuredClone(k), ipad = structuredClone(k);
abgabeSchalten(ipad, ipad.abgaben![0], b, '2026-12-21');
abgabeSchalten(pc, pc.abgaben![0], a, '2026-12-21'); // am PC wieder zurückgenommen
const m = kursMischen(pc, ipad, true, k);
gleich('Abgleich: Häkchen vom iPad kommt dazu, Rücknahme vom PC bleibt', Object.keys(m.abgegeben ?? {}), ['x:' + b]);
const zurueck = abgabeEntfernen(k, 'x');
gleich('entfernt samt Häkchen', [k.abgaben.map((x) => x.id), Object.keys(k.abgegeben!)], [['y'], []]);
zurueck();
gleich('zurückgeholt', [k.abgaben.map((x) => x.id), Object.keys(k.abgegeben!)], [['x', 'y'], ['x:' + a]]);
console.log(`abgaben: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
