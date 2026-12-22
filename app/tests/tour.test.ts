import { TOUR, tourSchritte, weiter, blasenLage, imZiel, type TourSchritt } from '../src/lib/tour.ts';
let fehler = 0, ok = 0;
const gleich = (a: unknown, b: unknown, was: string) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fehler++; console.log('FEHLER', was, JSON.stringify(a), '!=', JSON.stringify(b)); } };

// Pflichtinhalte aus dem Backlog (P16, E175/E176): Daneben tippen schließt, Tafel-Ende mit Hinweis zur Spiegelung
gleich(TOUR.some((s) => /daneben tippst/.test(s.text)), true, 'Tipp „daneben tippen schließt“');
gleich(TOUR.some((s) => s.id === 'tafel' && /nicht gespiegelt/.test(s.text)), true, 'Tafel: Notenbuch nur ohne Spiegelung');
gleich(TOUR[0].ziel, undefined, 'Start ohne Ziel (Mitte)');
gleich(new Set(TOUR.map((s) => s.id)).size, TOUR.length, 'eindeutige Kennungen');

// Module filtern
const mit: TourSchritt[] = [{ id: 'a', titel: '', text: '', pfad: '/' }, { id: 'b', titel: '', text: '', pfad: '/', modul: 'sitzplan' }];
gleich(tourSchritte(() => false, mit).map((s) => s.id), ['a'], 'Schritt eines ausgeschalteten Moduls fehlt');
gleich(tourSchritte(() => true, mit).map((s) => s.id), ['a', 'b'], 'eingeschaltet: dabei');

// Weiterschalten überspringt fehlende Ziele
const st: TourSchritt[] = [
  { id: '0', titel: '', text: '', pfad: '/' },
  { id: '1', titel: '', text: '', pfad: '/', ziel: '#weg', nurMitZiel: true },
  { id: '2', titel: '', text: '', pfad: '/', ziel: '#da' },
  { id: '3', titel: '', text: '', pfad: '/', ziel: '#weg' }
];
const da = (z: string) => z === '#da';
gleich(weiter(st, 0, 1, da), 2, 'fehlendes Ziel mit nurMitZiel übersprungen');
gleich(weiter(st, 2, 1, da), 3, 'ohne nurMitZiel bleibt der Schritt (Hinweis in der Mitte)');
gleich(weiter(st, 3, 1, da), -1, 'Ende');
gleich(weiter(st, 2, -1, da), 0, 'zurück überspringt auch');
gleich(weiter(st, 0, -1, da), -1, 'vor dem ersten nichts');

// Sprechblase
const bild = { width: 1000, height: 800 }, b = { width: 300, height: 150 };
gleich(blasenLage(null, b, bild), { top: 325, left: 350 }, 'ohne Ziel mittig');
gleich(blasenLage({ top: 100, left: 300, width: 400, height: 200 }, b, bild), { top: 312, left: 350 }, 'unter einem großen Ziel');
gleich(blasenLage({ top: 600, left: 300, width: 400, height: 150 }, b, bild), { top: 438, left: 350 }, 'kein Platz unten: darüber');
gleich(blasenLage({ top: 200, left: 8, width: 80, height: 60 }, b, bild), { top: 155, left: 100 }, 'Seitenleiste: daneben');
gleich(blasenLage({ top: 730, left: 10, width: 80, height: 60 }, b, { width: 390, height: 800 }).top, 568, 'Handy-Leiste unten: darüber');
// E257: Tipp auf die hervorgehobene Stelle beendet den Rundgang nicht
const z1 = { top: 100, left: 50, width: 200, height: 80 };
gleich([imZiel(z1, 60, 120), imZiel(z1, 40, 120), imZiel(z1, 60, 181), imZiel(null, 60, 120)], [true, false, false, false], 'im Ziel');
console.log(`tour: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
