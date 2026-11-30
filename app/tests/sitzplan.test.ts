// Sitzplan-Editor (30.11.2026): Raum aufbauen, setzen ohne automatische Verteilung
// Aufruf: npm test
import { ausVorlage, setzen, feldUmschalten, aufstellungWechseln } from '../src/lib/sitzplan.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const p = ausVorlage('leer');
gleich('leer: keine Tische', p.tische.some(Boolean), false);
gleich('leer: niemand sitzt', p.belegung, {});

feldUmschalten(p, 3);
gleich('Feld antippen: Platz', p.tische[3], true);
feldUmschalten(p, 3);
gleich('nochmal: wieder leer', p.tische[3], false);

// Ziehen auf ein Feld ohne Tisch legt den Platz an (Bug iPad 30.11.2026)
setzen(p, 'a', 5);
gleich('auf leeres Feld gesetzt', [p.tische[5], p.belegung[5]], [true, 'a']);
feldUmschalten(p, 5);
gleich('besetzter Platz bleibt', [p.tische[5], p.belegung[5]], [true, 'a']);

setzen(p, 'b', 6);
setzen(p, 'a', 6);
gleich('tauschen', [p.belegung[5], p.belegung[6]], ['b', 'a']);
setzen(p, 'c', 6);
gleich('auf besetzten Platz ohne eigenen: der andere hat keinen Platz mehr', [p.belegung[6], Object.values(p.belegung).includes('a')], ['c', false]);
setzen(p, 'c', 6);
gleich('auf eigenen Platz: nichts ändert sich', p.belegung[6], 'c');
setzen(p, 'x', 999);
gleich('außerhalb: nichts', Object.values(p.belegung).includes('x'), false);

// Vorlage wechseln verteilt niemanden neu
const alt = ausVorlage('reihen');
alt.belegung = { 0: 'a', 2: 'b' }; // Feld 2 ist in „Reihen“ ein Gang
const neu = aufstellungWechseln(alt, ausVorlage('reihen'));
gleich('bleibt sitzen, Gang wird frei', neu.belegung, { 0: 'a' });
gleich('andere Größe: alle ohne Platz', aufstellungWechseln(alt, ausVorlage('u')).belegung, {});

console.log(`sitzplan: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
