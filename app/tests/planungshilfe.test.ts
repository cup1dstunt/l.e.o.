// Prüft die Planungshilfen (P20, P21, E160): Umschalten, Mischung je Reihe, Namen.
import { TAETIGKEITEN, METHODEN, umschalten, reiheMischung, methodeName, taetigkeitName } from '../src/lib/planungshilfe.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

gleich('fünf Bereiche', TAETIGKEITEN.map((t) => t.id), ['ordnen', 'erkunden', 'argumentieren', 'urteilen', 'imaginieren']);
gleich('Methoden-ids eindeutig', new Set(METHODEN.map((m) => m.id)).size, METHODEN.length);
gleich('alle mit Kurztext', METHODEN.every((m) => m.kurz.length > 20), true);

const l: any = { text: '', hausaufgabe: '' };
umschalten(l, 'taetigkeiten', 'ordnen');
umschalten(l, 'methoden', 'placemat');
umschalten(l, 'methoden', 'Fishbowl');
gleich('an', [l.taetigkeiten, l.methoden], [['ordnen'], ['placemat', 'Fishbowl']]);
umschalten(l, 'taetigkeiten', 'ordnen');
gleich('leer = Feld weg', 'taetigkeiten' in l, false);
gleich('Namen', [methodeName('placemat'), methodeName('Fishbowl'), taetigkeitName('urteilen')], ['Placemat', 'Fishbowl', 'Urteilen']);

const ls: any = {
  '2026-12-01': { text: '', hausaufgabe: '', taetigkeiten: ['ordnen'] },
  '2026-12-03': { text: '', hausaufgabe: '', taetigkeiten: ['ordnen', 'erkunden'] },
  '2026-12-08': { text: '', hausaufgabe: '', taetigkeiten: ['ordnen'] },
  '2026-12-10': { text: '', hausaufgabe: '', taetigkeiten: ['ordnen'] },
  '2026-12-15': { text: '', hausaufgabe: '' }
};
const m = reiheMischung(['2026-12-01', '2026-12-03', '2026-12-08', '2026-12-10', '2026-12-15', '2026-12-15'], ls);
gleich('Zählung', [m.zahl.ordnen, m.zahl.erkunden, m.markiert, m.bloecke], [4, 1, 4, 5]);
gleich('fehlt', m.fehlt.map((t) => t.id), ['argumentieren', 'urteilen', 'imaginieren']);
gleich('einseitig', m.einseitig?.id, 'ordnen');
gleich('ohne Markierung kein Hinweis', reiheMischung(['2026-12-15'], ls).fehlt.length, 0);

console.log(`planungshilfe: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
