// Mehrstufiger Rückgängig-Verlauf (Strg+Z)
// Aufruf: npm test
import { undoMerken, undoAusfuehren, undoEntfernen, MAX_UNDO, type UndoEintrag } from '../src/lib/undo.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const verlauf: UndoEintrag[] = [];
let wert = 0;

undoMerken(verlauf, 'Schritt 1', () => { wert = 1; });
undoMerken(verlauf, 'Schritt 2', () => { wert = 2; });
undoMerken(verlauf, 'Schritt 3', () => { wert = 3; });
gleich('3 Einträge gemerkt', verlauf.length, 3);

// LIFO-Reihenfolge
const e1 = undoAusfuehren(verlauf);
gleich('letzter Schritt zuerst', [e1?.text, wert, verlauf.length], ['Schritt 3', 3, 2]);

// Entfernen über Toast-Klick (wenn derselbe Callback noch im Verlauf liegt)
const fn2 = verlauf[1].rueck;
gleich('entfernen gibt true zurück', undoEntfernen(verlauf, fn2), true);
gleich('nur noch 1 Eintrag übrig', verlauf.length, 1);

const e2 = undoAusfuehren(verlauf);
gleich('Schritt 1 bleibt übrig', [e2?.text, wert, verlauf.length], ['Schritt 1', 1, 0]);
gleich('leerer Verlauf liefert undefined', undoAusfuehren(verlauf), undefined);

// Begrenzung auf MAX_UNDO (15)
for (let i = 1; i <= MAX_UNDO + 5; i++) undoMerken(verlauf, `Aktion ${i}`, () => {});
gleich('Verlauf auf MAX_UNDO begrenzt', verlauf.length, MAX_UNDO);
gleich('ältester Eintrag wurde verdrängt', verlauf[0].text, 'Aktion 6');
gleich('neuester Eintrag erhalten', verlauf[verlauf.length - 1].text, `Aktion ${MAX_UNDO + 5}`);

console.log(`undo: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
