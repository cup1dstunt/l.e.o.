// Prüft das Markieren im PDF an der Tafel (E171): Zeilen bilden, Zug folgt dem Text, Radierer, Speicher, Maßstab.
// Aufruf: npm test
import { zeilen, markieren, getroffen, markierungenLesen, texteLesen, markerSchluessel, massstab, MIN_HOEHE } from '../src/lib/pdfmarker.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// Drei Zeilen Text, die erste aus zwei Stücken
const text = [
  { x: 0.1, y: 0.1, b: 0.4, h: 0.02 }, { x: 0.5, y: 0.101, b: 0.3, h: 0.02 },
  { x: 0.1, y: 0.13, b: 0.7, h: 0.02 },
  { x: 0.1, y: 0.16, b: 0.5, h: 0.02 }
];
const zs = zeilen(text);
gleich('drei Zeilen', zs.length, 3);
gleich('erste Zeile zusammengefasst', [zs[0].x0, Math.round(zs[0].x1 * 100) / 100], [0.1, 0.8]);

// Waagerechter Zug in der ersten Zeile: nur der überstrichene Teil
const eins = markieren({ x: 0.2, y: 0.11 }, { x: 0.6, y: 0.11 }, text);
gleich('eine Zeile', eins.length, 1);
gleich('eine Zeile x', [eins[0].x, Math.round(eins[0].b * 100) / 100], [0.2, 0.4]);

// Zug rückwärts ergibt dasselbe
gleich('rückwärts', markieren({ x: 0.6, y: 0.11 }, { x: 0.2, y: 0.11 }, text), eins);

// Über drei Zeilen: erste ab Start, mittlere ganz, letzte bis Ende
const drei = markieren({ x: 0.5, y: 0.11 }, { x: 0.3, y: 0.17 }, text);
gleich('drei Zeilen markiert', drei.length, 3);
gleich('erste ab Start', drei[0].x, 0.5);
gleich('mittlere ganz', [drei[1].x, drei[1].b], [0.1, 0.7]);
gleich('letzte bis Ende', [drei[2].x, Math.round(drei[2].b * 100) / 100], [0.1, 0.2]);

// Ohne Text (Scan): Balken mit Mindesthöhe
const scan = markieren({ x: 0.2, y: 0.5 }, { x: 0.6, y: 0.5 }, []);
gleich('Scan ein Balken', scan.length, 1);
gleich('Scan Höhe', scan[0].h, MIN_HOEHE);
// Weit weg vom Text: auch Balken
gleich('fern vom Text', markieren({ x: 0.2, y: 0.8 }, { x: 0.6, y: 0.8 }, text)[0].h, MIN_HOEHE);
// Über das Zeilenende hinaus gezogen: bleibt in der Zeile
const raus = markieren({ x: 0.2, y: 0.11 }, { x: 0.97, y: 0.112 }, text);
gleich('übers Ende', [raus.length, raus[0].x, Math.round((raus[0].x + raus[0].b) * 100) / 100], [1, 0.2, 0.8]);

// Zwei Spalten: die Markierung bleibt in der linken Spalte
const spalten = [
  { x: 0.05, y: 0.3, b: 0.4, h: 0.02 }, { x: 0.55, y: 0.3, b: 0.4, h: 0.02 },
  { x: 0.05, y: 0.33, b: 0.4, h: 0.02 }, { x: 0.55, y: 0.33, b: 0.4, h: 0.02 },
  { x: 0.05, y: 0.36, b: 0.4, h: 0.02 }, { x: 0.55, y: 0.36, b: 0.4, h: 0.02 }
];
gleich('Spalten getrennt', zeilen(spalten).length, 6);
const links = markieren({ x: 0.2, y: 0.31 }, { x: 0.3, y: 0.37 }, spalten);
gleich('nur linke Spalte', links.length, 3);
gleich('nichts rechts', links.every((r) => r.x + r.b <= 0.45 + 1e-9), true);

// Radierer
const liste = [{ s: 1, f: 'gelb' as const, r: eins }, { s: 2, f: 'gruen' as const, r: eins }];
gleich('getroffen Seite 1', getroffen(liste, 1, { x: 0.3, y: 0.11 }), 0);
gleich('getroffen Seite 2', getroffen(liste, 2, { x: 0.3, y: 0.11 }), 1);
gleich('daneben', getroffen(liste, 1, { x: 0.9, y: 0.5 }), -1);

// Speicher
gleich('lesen leer', markierungenLesen(null), []);
gleich('lesen kaputt', markierungenLesen('{'), []);
gleich('lesen prüft', markierungenLesen(JSON.stringify([...liste, { s: 0, f: 'gelb', r: [] }, { s: 1, f: 'lila', r: [] }])).length, 2);
gleich('Schlüssel Material', markerSchluessel({ materialId: 'm1', name: 'a.pdf', groesse: 3 }), 'leo-pdf-marker:m:m1');
gleich('Schlüssel Datei', markerSchluessel({ name: 'a.pdf', groesse: 3 }), 'leo-pdf-marker:f:a.pdf:3');

// Getippte Texte
gleich('Texte prüfen', texteLesen(JSON.stringify([{ s: 1, x: 0.1, y: 0.2, t: 'Hallo' }, { s: 1, x: 0.1, y: 0.2, t: '  ' }, { s: 1, x: 2, y: 0, t: 'x' }])).length, 1);
gleich('Texte kaputt', texteLesen('x'), []);

// Maßstab: A4 hochkant in einem Querformat-Bereich
const a4 = { b: 595, h: 842 };
gleich('ganze Seite', Math.round(massstab(a4, { b: 1600, h: 842 }, 'seite') * 100) / 100, 1);
gleich('volle Breite', Math.round(massstab(a4, { b: 1190, h: 842 }, 'breite') * 100) / 100, 2);
gleich('Zoom', Math.round(massstab(a4, { b: 1190, h: 842 }, 'breite', 1.5) * 100) / 100, 3);

console.log(`pdfmarker: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
