// Sitzplan-Editor (30.11.2026): Raum aufbauen, setzen ohne automatische Verteilung
// Aufruf: npm test
import { ausVorlage, setzen, aufstellungWechseln, rasterLage, gangUmschalten, kanteUmschalten, rasterAendern, wegfallend, nurFreiePlaetze, alleUmstellen, layoutAnwenden,
  raumZuordnen, raumSpeichern, raumEntfernen, planFuer, alleSitzplaene, alsVorlage, ausEigener,
  sindNachbarn, planKosten, zufallMitRegeln, klausurSitzplan } from '../src/lib/sitzplan.ts';
import type { Kurs, Schueler, Sitzplan } from '../src/lib/typen.ts';
import { kurznameIn } from '../src/lib/hilfen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const p = ausVorlage('leer');
gleich('jedes Feld ein freier Platz (E162)', [p.tische.length, p.tische.every(Boolean)], [30, true]);
gleich('leer: niemand sitzt', p.belegung, {});
setzen(p, 'a', 5);
gleich('gesetzt', p.belegung[5], 'a');

setzen(p, 'b', 6);
setzen(p, 'a', 6);
gleich('tauschen', [p.belegung[5], p.belegung[6]], ['b', 'a']);
setzen(p, 'c', 6);
gleich('auf besetzten Platz ohne eigenen: der andere hat keinen Platz mehr', [p.belegung[6], Object.values(p.belegung).includes('a')], ['c', false]);
setzen(p, 'c', 6);
gleich('auf eigenen Platz: nichts ändert sich', p.belegung[6], 'c');
setzen(p, 'x', 999);
gleich('außerhalb: nichts', Object.values(p.belegung).includes('x'), false);

// Vorlage wechseln verteilt niemanden neu; wer an derselben Stelle weiter einen Platz hat, bleibt sitzen
const alt = ausVorlage('reihen'); // 6 × 5
alt.belegung = { 0: 'a', 5: 'b', 29: 'c' };
gleich('gleiche Größe: alle bleiben', aufstellungWechseln(alt, ausVorlage('leer')).belegung, { 0: 'a', 5: 'b', 29: 'c' });
gleich('Gruppen (6 × 6): an derselben Stelle', aufstellungWechseln(alt, ausVorlage('gruppen')).belegung, { 0: 'a', 5: 'b', 29: 'c' });
gleich('Vorlage bringt Gänge', ausVorlage('gruppen').gangReihen, [1, 3]);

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

  // Größe ändern (E162): nur leere Spalten/Reihen fallen weg, niemand verliert seinen Platz
  const g = ausVorlage('leer'); // 6 × 5
  setzen(g, 'a', 1 * 6 + 5); // Reihe 1, letzte Spalte
  gangUmschalten(g, 'spalte', 3);
  gleich('größer: neue Spalte frei, bleibt sitzen', [rasterAendern([g], 'spalte', 1), g.spalten, g.tische.every(Boolean), g.belegung[1 * 7 + 5]], ['ok', 7, true, 'a']);
  gleich('kleiner: neue leere Spalte 6 fällt weg', [wegfallend([g], 'spalte'), rasterAendern([g], 'spalte', -1), g.belegung[1 * 6 + 5]], [6, 'ok', 'a']);
  gleich('kleiner: Spalte 5 besetzt, Spalte 4 fällt weg', [wegfallend([g], 'spalte'), rasterAendern([g], 'spalte', -1), g.belegung[1 * 5 + 4], g.gangSpalten], [4, 'ok', 'a', [3]]);
  // Spalte mit Gang daneben fällt weg: der Gang bleibt an der Stelle
  setzen(g, 'b', 0); setzen(g, 'c', 1 * 5 + 2); setzen(g, 'd', 4); // Spalten 0, 2, 4 besetzt; 1 und 3 leer
  gleich('Spalte 3 fällt weg, Gang bleibt zwischen 2 und neuer 3', [rasterAendern([g], 'spalte', -1), g.spalten, g.gangSpalten, g.belegung[1 * 4 + 3], g.belegung[3]], ['ok', 4, [2], 'a', 'd']);
  gleich('Spalte 1 fällt weg', [rasterAendern([g], 'spalte', -1), g.belegung[0], g.belegung[1 * 3 + 1], g.belegung[1 * 3 + 2]], ['ok', 'b', 'c', 'a']);
  gleich('jede Spalte besetzt: bleibt', [rasterAendern([g], 'spalte', -1), g.spalten, Object.keys(g.belegung).length], ['besetzt', 3, 4]);
  setzen(g, 'e', 2 * 3 + 0); setzen(g, 'f', 3 * 3 + 0); setzen(g, 'h', 4 * 3 + 0);
  gleich('jede Reihe besetzt: nicht kleiner', [rasterAendern([g], 'reihe', -1), g.reihen], ['besetzt', 5]);
  // Mehrere Klassen im selben Raum: nur Spalten, die überall leer sind
  const x = ausVorlage('leer'), y = ausVorlage('leer');
  setzen(x, 'a', 5); setzen(y, 'b', 4);
  gleich('Raum: Spalte 3 ist in beiden leer', [rasterAendern([x, y], 'spalte', -1), x.belegung[4], y.belegung[3], x.spalten === y.spalten], ['ok', 'a', 'b', true]);

  // Umstellung alter Pläne: Leerspalten werden Gänge, alle Felder frei, Belegung bleibt
  const alt2 = { vorlage: 'reihen', spalten: 8, reihen: 2, tische: Array.from({ length: 16 }, (_, i) => i % 8 !== 2 && i % 8 !== 5), belegung: { 9: 'a', 15: 'b' } as Record<number, string> };
  alt2.tische[0] = false; // einzelnes leeres Feld wird frei
  nurFreiePlaetze(alt2);
  gleich('umgestellt', [alt2.spalten, alt2.tische.every(Boolean), (alt2 as any).gangSpalten, alt2.belegung], [6, true, [1, 3], { 7: 'a', 11: 'b' }]);
  gleich('zweimal: unverändert', nurFreiePlaetze(structuredClone(alt2)), alt2);
  const ganzLeer = { spalten: 8, reihen: 6, tische: Array(48).fill(false) };
  gleich('ganz leer: alle frei, Größe bleibt', [nurFreiePlaetze(ganzLeer).spalten, ganzLeer.tische.every(Boolean)], [8, true]);
  const dd = { einstellungen: { raeume: [{ name: 'R', spalten: 3, reihen: 2, tische: [true, false, true, true, false, true] }] }, kurse: [{ sitzplan: { vorlage: 'u', spalten: 3, reihen: 2, tische: [true, false, true, true, false, true], belegung: { 2: 's' } } }] } as any;
  alleUmstellen(dd);
  gleich('alles umgestellt', [dd.einstellungen.raeume[0].gangSpalten, dd.kurse[0].sitzplan.belegung, dd.kurse[0].sitzplan.vorlage], [[0], { 1: 's' }, 'leer']);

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
  gleich('andere Klasse: Aufbau übernommen', [pb.spalten, pb.gangSpalten], [6, [1, 3]]);

  // Aufbau ändern gilt für alle Klassen im Raum
  setzen(pb, 'y', 1);
  gangUmschalten(pa, 'reihe', 0);
  gleich('Änderung übertragen, niemand ohne Platz', raumSpeichern(d, pa), 0);
  gleich('bei b Gang, sitzt noch', [pb.gangReihen, pb.belegung[1]], [[0], 'y']);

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
  gleich('anderer Aufbau ohne Tisch', layoutAnwenden(q, { spalten: 2, reihen: 2, tische: Array(4).fill(false) }), 1);
}

// ---------- Abgekürzte Namen: Vor- oder Nachname zuerst (30.11.2026) ----------
{
  const sus = [['a', 'Anna', 'Muster'], ['b', 'Anton', 'Muster'], ['c', 'Ben', 'Beispiel'], ['d', 'Anna', 'Mahler']]
    .map(([id, vorname, nachname]) => ({ id, vorname, nachname, geschlecht: 'd', geburt: '', mailDienst: '' }) as unknown as Schueler);
  const v = kurznameIn(sus), n = kurznameIn(sus, 'nachname');
  gleich('Vorname zuerst', sus.map(v), ['Anna Mu.', 'Anton M.', 'Ben B.', 'Anna Ma.']);
  gleich('Nachname zuerst', sus.map(n), ['Muster Ann.', 'Muster Ant.', 'Beispiel B.', 'Mahler A.']);
}

// ---------- Sitzplan-Generator mit Regeln, Platzwünschen & Klausur-Sitzplan ----------
{
  const g = ausVorlage('reihen'); // 6x5, gangSpalten: [1, 3]
  gleich('Nachbarn ohne Gang', sindNachbarn(g, 0, 1), 'seitlich');
  gleich('Gang trennt Spalte 1 und 2', sindNachbarn(g, 1, 2), null);
  gleich('Vorne/Hinten Nachbarn', sindNachbarn(g, 0, 6), 'vorne_hinten');

  // Fester Platz bleibt unverändert, Vorne-Wunsch landet in Reihe 0/1, nicht-zusammen wird getrennt
  const pReg = ausVorlage('reihen');
  pReg.belegung = { 29: 's1' }; // s1 hinten rechts fest
  const ids = ['s1', 's2', 's3', 's4', 's5', 's6'];
  let seed = 42;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const erg = zufallMitRegeln(pReg, ids, {
    regeln: { nicht: [['s2', 's3']], gern: [['s4', 's5']] },
    wuensche: { s1: { fest: true }, s6: { vorne: true } },
    rnd
  });
  gleich('alle 6 gesetzt', erg.gesetzt, 6);
  gleich('fester Platz s1 bleibt auf 29', pReg.belegung[29], 's1');
  const pos = (id: string) => Number(Object.entries(pReg.belegung).find(([, v]) => v === id)![0]);
  gleich('vorne sitzen s6 in Reihe 0 oder 1', Math.floor(pos('s6') / pReg.spalten) <= 1, true);
  gleich('nicht zusammen s2/s3 nicht seitlich nebeneinander', sindNachbarn(pReg, pos('s2'), pos('s3')) === 'seitlich', false);
  gleich('gern zusammen s4/s5 seitlich nebeneinander', sindNachbarn(pReg, pos('s4'), pos('s5')), 'seitlich');
  gleich('Kosten 0 bei erfüllbaren Regeln', planKosten(pReg, pReg.belegung, { nicht: [['s2', 's3']], gern: [['s4', 's5']] }, { s6: { vorne: true } }), 0);

  // Klausur-Sitzplan: Schachbrett ohne direkte Nachbarn bei ausreichend Plätzen
  const pKl = ausVorlage('leer'); // 6x5 = 30 Plätze, 15 Schachbrett-Plätze
  const klIds = Array.from({ length: 12 }, (_, i) => `k${i}`);
  const klErg = klausurSitzplan(pKl, klIds, { rnd });
  gleich('Klausur alle gesetzt', klErg, { gesetzt: 12, ohnePlatz: 0 });
  const belegt = Object.keys(pKl.belegung).map(Number);
  let hatNachbar = false;
  for (let i = 0; i < belegt.length; i++) {
    for (let j = i + 1; j < belegt.length; j++) {
      if (sindNachbarn(pKl, belegt[i], belegt[j])) hatNachbar = true;
    }
  }
  gleich('Klausur-Sitzplan hat bei 12/30 Plätzen keine direkten Nachbarn', hatNachbar, false);
}

console.log(`sitzplan: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
