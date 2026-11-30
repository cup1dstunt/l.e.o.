// Sitzplan-Editor (30.11.2026): Raum aufbauen, setzen ohne automatische Verteilung
// Aufruf: npm test
import { ausVorlage, setzen, feldUmschalten, aufstellungWechseln, rasterLage, gangUmschalten, kanteUmschalten, groesseAendern, layoutAnwenden,
  raumZuordnen, raumSpeichern, raumEntfernen, planFuer, alleSitzplaene, alsVorlage, ausEigener } from '../src/lib/sitzplan.ts';
import type { Kurs, Schueler, Sitzplan } from '../src/lib/typen.ts';
import { kurznameIn } from '../src/lib/hilfen.ts';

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

// ---------- Gänge, Kanten, Lage (E146) ----------
{
  const r = ausVorlage('leer'); // 8 Spalten × 6 Reihen
  gangUmschalten(r, 'spalte', 3);
  gangUmschalten(r, 'reihe', 0);
  gleich('Gang an', [r.gangSpalten, r.gangReihen], [[3], [0]]);
  gangUmschalten(r, 'spalte', 3);
  gleich('Gang aus', 'gangSpalten' in r, false);
  kanteUmschalten(r, 'links');
  gleich('Wand → Fenster', r.kanten, { links: 'fenster' });
  kanteUmschalten(r, 'links');
  gleich('Fenster → Tür', r.kanten, { links: 'tuer' });
  kanteUmschalten(r, 'links');
  gleich('Tür → Wand', 'kanten' in r, false);

  // Lage in Lehrersicht: Feld 0 (vorne, Rasterspalte 0) liegt unten rechts
  const p = ausVorlage('leer');
  p.spalten = 3; p.reihen = 2; p.tische = [true, true, true, true, true, true];
  const l = rasterLage(p);
  const spuren = (t: string) => t.match(/minmax\([^)]*\)|var\([^)]*\)|\d+px/g) ?? [];
  gleich('Spuren ohne Gang', spuren(l.spalten).length, 5);
  gleich('Feld 0 unten rechts', l.zelle(0), { spalte: 5, reihe: 3 });
  gleich('Feld 5 oben links', l.zelle(5), { spalte: 1, reihe: 1 });
  // Gang zwischen Rasterspalte 0 und 1: in Lehrersicht die Fuge vor der rechten Spalte (Spur 4)
  gangUmschalten(p, 'spalte', 0);
  const l2 = rasterLage(p);
  gleich('Gang-Fuge breit', spuren(l2.spalten)[3], 'var(--gang, 28px)');
  gleich('Gang-Schalter an', l2.spaltenGaenge.find((g) => g.g === 0), { g: 0, spalte: 4, an: true });
  gleich('mit Marken verschoben', rasterLage(p, { marken: true }).zelle(0), { spalte: 6, reihe: 4 });

  // Größe ändern: Belegung bleibt an Reihe/Spalte, zu kleine Gänge fallen weg
  const g = ausVorlage('leer');
  setzen(g, 'a', 1 * 8 + 2); // Reihe 1, Spalte 2
  gangUmschalten(g, 'spalte', 6);
  gleich('größer: bleibt sitzen', [groesseAendern(g, 10, 6), g.belegung[1 * 10 + 2]], [0, 'a']);
  gleich('kleiner: Gang 6 weg', [groesseAendern(g, 3, 6), g.gangSpalten], [0, undefined]);
  gleich('noch kleiner: ohne Platz', groesseAendern(g, 2, 2), 1);

  // eigene Vorlage nimmt Gänge und Fenster mit, aber keine Belegung
  const v = ausVorlage('leer'); gangUmschalten(v, 'reihe', 2); kanteUmschalten(v, 'rechts'); setzen(v, 'x', 0);
  const ev = alsVorlage(v, 'e1', 'Raum 204');
  gleich('Vorlage mit Gang und Fenster', [ev.gangReihen, ev.kanten, 'belegung' in ev], [[2], { rechts: 'fenster' }, false]);
  gleich('aus Vorlage', [ausEigener(ev).gangReihen, ausEigener(ev).belegung], [[2], {}]);
}

// ---------- Räume (E146) ----------
{
  const kurs = (id: string, raum: string) => ({ id, raum, sitzplan: ausVorlage('reihen') }) as unknown as Kurs;
  const a = kurs('a', '2.14'), b = kurs('b', '2.14');
  const d = { einstellungen: {} as any, kurse: [a, b] } as any;

  // Erster Raum: Hauptplan wird der Raum, sein Aufbau der Raum für alle
  setzen(a.sitzplan, 'x', 0);
  const pa = raumZuordnen(d, a, '2.14');
  gleich('Hauptplan wird Raum', [pa === a.sitzplan, pa.raum, d.einstellungen.raeume.length], [true, '2.14', 1]);
  gleich('Belegung bleibt', pa.belegung[0], 'x');

  // Zweite Klasse im selben Raum übernimmt dessen Aufbau
  b.sitzplan = ausVorlage('leer');
  const pb = raumZuordnen(d, b, ' 2.14 ');
  gleich('andere Klasse: Aufbau übernommen', [pb.spalten, pb.tische.filter(Boolean).length], [8, a.sitzplan.tische.filter(Boolean).length]);

  // Aufbau ändern gilt für alle Klassen im Raum; wer dadurch keinen Tisch mehr hat, kommt nach „Ohne Platz“
  setzen(pb, 'y', 1);
  pa.tische[1] = false;
  gleich('Änderung übertragen, 1 ohne Platz', raumSpeichern(d, pa), 1);
  gleich('bei b weg', [pb.tische[1], pb.belegung[1]], [false, undefined]);

  // Weiterer Raum für Klasse a: eigene Sitzordnung, Live-Stunde findet sie über den Raum
  const p2 = raumZuordnen(d, a, '1.05');
  gleich('zweite Sitzordnung', [alleSitzplaene(a).length, p2.raum, Object.keys(p2.belegung).length], [2, '1.05', 0]);
  gleich('planFuer Raum', planFuer(a, '1.05') === p2, true);
  gleich('planFuer unbekannt → Hauptplan', planFuer(a, '9.99') === a.sitzplan, true);
  gleich('gleicher Raum findet vorhandenen', raumZuordnen(d, a, '1.05') === p2, true);

  // Entfernen: Hauptplan bleibt immer
  raumEntfernen(a, a.sitzplan);
  gleich('Hauptplan entfernt: zweiter rückt nach', [a.sitzplan.raum, a.sitzplaene], ['1.05', undefined]);
  raumEntfernen(a, a.sitzplan);
  gleich('letzter verliert nur den Raum', [a.sitzplan.raum, !!a.sitzplan], [undefined, true]);

  // layoutAnwenden direkt
  const q: Sitzplan = ausVorlage('leer');
  setzen(q, 'z', 0);
  gleich('anderer Aufbau ohne Tisch', layoutAnwenden(q, { spalten: 8, reihen: 6, tische: Array(48).fill(false) }), 1);
}

// ---------- Abgekürzte Namen: Vor- oder Nachname zuerst (30.11.2026) ----------
{
  const sus = [['a', 'Anna', 'Muster'], ['b', 'Anton', 'Muster'], ['c', 'Ben', 'Beispiel'], ['d', 'Anna', 'Mahler']]
    .map(([id, vorname, nachname]) => ({ id, vorname, nachname, geschlecht: 'd', geburt: '', mailDienst: '' }) as unknown as Schueler);
  const v = kurznameIn(sus), n = kurznameIn(sus, 'nachname');
  gleich('Vorname zuerst', sus.map(v), ['Anna Mu.', 'Anton M.', 'Ben B.', 'Anna Ma.']);
  gleich('Nachname zuerst', sus.map(n), ['Muster Ann.', 'Muster Ant.', 'Beispiel B.', 'Mahler A.']);
}

console.log(`sitzplan: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
