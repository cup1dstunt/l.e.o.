// Mehrstufiger Rückgängig-Verlauf (Strg+Z) mit Schutz vor stillem Überschreiben
// Aufruf: npm test
import { undoMerken, undoAusfuehren, undoPerHinweis, undoAenderung, undoLeeren, MAX_UNDO, type UndoStand } from '../src/lib/undo.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// Nachbau wie in der App: jeder Schritt speichert einmal, jede Rücknahme speichert auch
const s: UndoStand = { verlauf: [], z: 0 };
let wert = 0;
const speichern = () => undoAenderung(s);
function schritt(n: number) {
  const alt = wert;
  wert = n; speichern();
  undoMerken(s, `Schritt ${n}`, () => { wert = alt; speichern(); });
}

schritt(1); schritt(2); schritt(3);
gleich('3 Einträge gemerkt', s.verlauf.length, 3);
const e1 = undoAusfuehren(s);
gleich('letzter Schritt zuerst', [typeof e1 === 'object' && e1.text, wert, s.verlauf.length], ['Schritt 3', 2, 2]);
const e2 = undoAusfuehren(s);
gleich('mehrstufig weiter', [typeof e2 === 'object' && e2.text, wert], ['Schritt 2', 1]);
const e3 = undoAusfuehren(s);
gleich('bis zum Anfang', [typeof e3 === 'object' && e3.text, wert, s.verlauf.length], ['Schritt 1', 0, 0]);
gleich('leerer Verlauf liefert undefined', undoAusfuehren(s), undefined);

// Änderung ohne Rückgängig nach dem letzten Schritt: nichts zurücknehmen
schritt(5);
wert = 99; speichern(); // z. B. Notiz getippt oder Abgleich vom zweiten Gerät
gleich('veraltet statt überschreiben', [undoAusfuehren(s), wert, s.verlauf.length], ['veraltet', 99, 0]);

// Änderung ohne Rückgängig zwischen zwei Schritten: Kette reißt, ältere Schritte fallen weg
undoLeeren(s);
schritt(6);
wert = 50; speichern();
schritt(7);
gleich('nur der neue Schritt bleibt', s.verlauf.map((e) => e.text), ['Schritt 7']);
undoAusfuehren(s);
gleich('Fremdänderung bleibt erhalten', [wert, undoAusfuehren(s)], [50, undefined]);

// Hinweisleiste: Klick nimmt den angezeigten Schritt zurück, Rest bleibt nutzbar
undoLeeren(s); wert = 0;
schritt(1); schritt(2);
undoPerHinweis(s, s.verlauf[1].rueck);
gleich('Hinweis nimmt Schritt 2 zurück', [wert, s.verlauf.length], [1, 1]);
const e4 = undoAusfuehren(s);
gleich('danach Strg+Z weiter', [typeof e4 === 'object' && e4.text, wert], ['Schritt 1', 0]);

// Hinweis-Klick, obwohl inzwischen etwas anderes geändert wurde: wie bisher zurücknehmen, Verlauf leeren
schritt(3);
const rueck3 = s.verlauf[0].rueck;
schritt(4);
undoPerHinweis(s, rueck3);
gleich('alter Hinweis leert Verlauf', s.verlauf.length, 0);

// Begrenzung auf MAX_UNDO (15)
undoLeeren(s);
for (let i = 1; i <= MAX_UNDO + 5; i++) schritt(i);
gleich('Verlauf auf MAX_UNDO begrenzt', s.verlauf.length, MAX_UNDO);
gleich('ältester Eintrag wurde verdrängt', s.verlauf[0].text, 'Schritt 6');

console.log(`undo: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
