// Prüft die Sammelspalte „Einzelleistungen“ (E175). Aufruf: npm test
import { einzelDazu, einzelWeg, einzelVon, einzelSpalte } from '../src/lib/einzel.ts';
import { rechne } from '../src/lib/rechnen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
const kurs = (profil: 'FOS' | 'OSZ'): any => ({ id: 'k', profil, schueler: ['a', 'b'], leistungen: [], zellen: {}, endnoten: {},
  gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.5, sl: 0.5 } });

// FOS: Schnitt in Punkten, eine Spalte für alle
const f = kurs('FOS');
einzelDazu(f, 'a', { id: 'e1', datum: '2026-12-01', art: 'Abfrage', wert: 9 }, 'L1');
const zurueck = einzelDazu(f, 'a', { id: 'e2', datum: '2026-12-02', art: 'Kurzvortrag', wert: 12 }, 'L2');
gleich('nur eine Spalte', f.leistungen.length, 1);
gleich('Spalte heißt Einzelleistungen, Tests/Sonstiges', [f.leistungen[0].name, f.leistungen[0].gruppe, f.leistungen[0].sammel], ['Einzelleistungen', 'sl', true]);
gleich('FOS Schnitt', f.zellen['L1:a'].wert, 10.5);
gleich('Einträge lesbar', einzelVon(f, 'a').map((x) => x.art), ['Abfrage', 'Kurzvortrag']);
gleich('b ohne Eintrag bleibt leer', f.zellen['L1:b'], undefined);
gleich('zählt in der Rechnung', rechne(f, 'a').sl, 10.5);
gleich('b zählt nicht mit', rechne(f, 'b').sl, null);
zurueck();
gleich('Rückgängig', f.zellen['L1:a'].wert, 9);
einzelWeg(f, 'a', 'e1');
gleich('letzter weg = Zelle weg', f.zellen['L1:a'], undefined);
gleich('Spalte bleibt', !!einzelSpalte(f), true);

// OSZ: Prozent wie die UPZ (Mitte der Notenstufe), Note aus dem Prozent
const o = kurs('OSZ');
einzelDazu(o, 'a', { id: 'e1', datum: '2026-12-01', art: 'Abfrage', wert: 2 }, 'L1');
einzelDazu(o, 'a', { id: 'e2', datum: '2026-12-02', art: 'Abfrage', wert: 3 }, 'L1');
gleich('OSZ Prozent', o.zellen['L1:a'].prozent, 69); // (77 + 62) / 2 = 69,5 → 69
gleich('OSZ Note aus Prozent', o.zellen['L1:a'].wert, 3);

console.log(`einzel: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
