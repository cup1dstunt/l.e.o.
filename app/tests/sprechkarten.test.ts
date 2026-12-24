// Sprechkarten (E290) und Warm-up-Filter (E289). Aufruf: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPRECHARTEN, satzFuer, satzFehler, ziehen, teilen, zeilen, gruppenLesen, gruppePruefen } from '../src/lib/sprechkarten.ts';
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
