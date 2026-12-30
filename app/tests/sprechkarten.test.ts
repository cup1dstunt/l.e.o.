// Sprechkarten (E290) und Warm-up-Filter (E289). Aufruf: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPRECHARTEN, satzFuer, satzFehler, ziehen, teilen, zeilen, gruppenLesen, gruppePruefen, kettenAus, naechsteSaetze, namenMischen, wortpaar, impostorKarten, klassenKarte, klassenKarten, kartenDazunehmen } from '../src/lib/sprechkarten.ts';
import { WARMUPS, warmupsGefiltert } from '../src/lib/warmups.ts';
import { einstiegFolien } from '../src/lib/einstiege.ts';

test('jede Vorgabe ist vollständig und zieht erst alles, bevor sich etwas wiederholt', () => {
  for (const a of SPRECHARTEN) {
    const s = satzFuer(a, undefined);
    assert.equal(satzFehler(s), null, a.id);
    let benutzt: string[][] = [];
    const gesehen: string[] = [];
    const n = s.listen[0].eintraege.length;
    for (let i = 0; i < n; i++) { const z = ziehen(s, benutzt); benutzt = z.benutzt; gesehen.push(z.karte[0]); }
    assert.equal(new Set(gesehen).size, n, a.id);
    assert.notEqual(ziehen(s, benutzt).karte[0], gesehen[n - 1], 'nicht zweimal nacheinander');
  }
});
test('Vier Gruppen: Treffer, knapp daneben, unvollständige Zeilen', () => {
  const s = satzFuer(SPRECHARTEN.find((a) => a.id === 'gruppen')!, undefined);
  const g = gruppenLesen(s.listen[0].eintraege);
  assert.deepEqual(gruppePruefen(g, g[2].worte), { treffer: 2, knapp: false });
  assert.deepEqual(gruppePruefen(g, [...g[0].worte.slice(0, 3), g[1].worte[0]]), { treffer: null, knapp: true });
  assert.ok(satzFehler({ ...s, listen: [{ name: 'Groups', eintraege: ['A: a, b, c, d'] }] }));
});
test('eigene Fassung geht vor, leere Liste wird gemeldet, Sperrwörter werden getrennt', () => {
  const eigen = { id: 'minute', listen: [{ name: 'Topic', eintraege: [] }], redemittel: [], sekunden: 60, geaendert: 'x' };
  assert.equal(satzFuer(SPRECHARTEN[0], [eigen]), eigen);
  assert.match(satzFehler(eigen)!, /Topic/);
  assert.deepEqual(teilen('cloud: sky, data'), { wort: 'cloud', gesperrt: ['sky', 'data'] });
  assert.deepEqual(zeilen(' a \n\n b '), ['a', 'b']);
});
test('Warm-ups sind spielbar und nach Zielgruppe und Dauer filterbar', () => {
  assert.equal(WARMUPS.length, 15);
  for (const e of WARMUPS) { assert.ok(einstiegFolien(e).length >= 1, e.id); assert.ok(e.ziel?.length && e.minuten, e.id); }
  assert.ok(warmupsGefiltert(WARMUPS, 'fos', false).every((e) => e.ziel!.includes('fos')));
  assert.ok(warmupsGefiltert(WARMUPS, 'bs', false).some((e) => e.id === 'warmup-patch-notes'));
  assert.ok(warmupsGefiltert(WARMUPS, '', true).every((e) => e.minuten! <= 5));
});
test('Kettengeschichte: Sätze wandern weiter, ausgeblendete und fehlende zählen nicht (E294)', () => {
  const a = (wer: number, wert: string, aus?: boolean) => ({ wer, wert, aus });
  const r1 = { kette: ['Start.'], ketteRunde: 1, antworten: [a(2, 'B1.'), a(1, 'A1.'), a(3, 'C1.'), a(4, 'weg', true)] };
  let g = kettenAus([r1]);
  assert.deepEqual(g.map((x) => x.at(-1)), ['A1.', 'B1.', 'C1.']);
  const kette = naechsteSaetze(g, 2);
  assert.deepEqual(kette, ['B1.', 'C1.', 'A1.']); // Handy 1 bekommt B1, also nicht den eigenen Satz
  g = kettenAus([r1, { kette, ketteRunde: 2, antworten: [a(1, 'A2.'), a(3, 'C2.'), a(4, 'zu spät dabei')] }]);
  assert.deepEqual(g, [['Start.', 'A1.', 'C2.'], ['Start.', 'B1.', 'A2.'], ['Start.', 'C1.']]);
  assert.deepEqual(kettenAus([]), []);
});
test('Who am I: jedes Handy bekommt jede Runde einen anderen Namen, ohne Doppelte (E312)', () => {
  const namen = ['A', 'B', 'C', 'A', ' '];
  const eins = namenMischen(namen);
  assert.deepEqual([...eins].sort(), ['A', 'B', 'C']);
  // Bei A C B gegenüber A B C hat jede Drehung genau einen Treffer.
  for (const vorher of [['A','C','B'], ['A','B','C'], ['B','C','A'], ['A','B','D']]) {
    const neu = namenMischen(namen, vorher, () => 0.99);
    assert.ok(neu.every((n, j) => n !== vorher[j]));
    assert.deepEqual([...neu].sort(), ['A','B','C']);
  }
  let vorher = eins;
  for (let i = 0; i < 20; i++) { const neu = namenMischen(namen, vorher); assert.ok(neu.every((n, j) => n !== vorher[j])); vorher = neu; }
  assert.deepEqual(namenMischen(['nur einer'], ['nur einer']), ['nur einer']);
});
test('Impostor: Wortpaare werden geprüft, genau eine Karte weicht ab und bleibt auch in kleinen Gruppen dabei (E313)', () => {
  assert.deepEqual(wortpaar('coffee, tea'), ['coffee', 'tea']);
  for (const z of ['coffee', 'tea, Tea', 'a, b, c']) assert.equal(wortpaar(z), null, z);
  for (const dabei of [1, 2, 3, 4, 25]) for (let n = 0; n < 40; n++) {
    const k = impostorKarten(['coffee', 'tea'], dabei);
    const texte = k.map((x) => x.text);
    const anders = texte.findIndex((t) => texte.filter((u) => u === t).length === 1);
    assert.ok(anders >= (dabei >= 4 ? 2 : 0) && anders < Math.min(4, dabei), `${dabei}: ${anders}`);
  }
});
test('Tabu-Karten der Klasse: Regeln, Doppelte, Ausgeblendete (E314)', () => {
  assert.deepEqual(klassenKarte('cloud: sky, data', 2), { wort: 'cloud', gesperrt: ['sky', 'data'] });
  for (const k of ['cloud: sky', 'cloud: sky, sky', 'cloud: sky, clouds', ': sky, data', 7]) assert.equal(klassenKarte(k, 2), null, String(k));
  const a = (wer: number, wert: string, aus?: boolean) => ({ wer, wert, aus });
  const k = klassenKarten([{ tabu: 2, antworten: [a(1, 'cloud: sky, data'), a(2, 'Cloud: rain, air'), a(3, 'bus: road, ride', true)] }, { antworten: [a(1, 'x: y, z')] }]);
  assert.deepEqual(k, ['cloud: sky, data']);
  assert.deepEqual(kartenDazunehmen(['Cloud: old, words', 'bus: a, b'], k), ['bus: a, b', 'cloud: sky, data']);
});
