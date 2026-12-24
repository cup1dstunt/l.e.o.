// Einstiegsvorlagen (E249): gültige Fragen, vollständige Hilfetexte, Kopie statt Verweis.
// Aufruf: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EINSTIEGE, einstiegAlsRunde, einstiegFolien } from '../src/lib/einstiege.ts';
import { WARMUPS } from '../src/lib/warmups.ts';
import { MIT_HILFE } from '../src/lib/mithilfe.ts';

test('jede Vorlage besteht die Prüfung der Fragenfolge', () => {
  assert.equal(EINSTIEGE.length, 5);
  for (const e of EINSTIEGE) assert.ok(einstiegFolien(e).length >= 1, e.id);
});
test('Vorlagen nutzen nur vorhandene Arten', () => {
  const arten = new Set(EINSTIEGE.flatMap((e) => e.folien.map((f) => f.art)));
  assert.deepEqual([...arten].sort(), ['fehler', 'frei', 'janein', 'schaetzen', 'wortwolke']);
});
test('Hilfetexte vollständig, mehrere Fächer, keine Links', () => {
  for (const e of EINSTIEGE) {
    assert.ok(e.hilfe.zweck.length > 20 && e.hilfe.dauer, e.id);
    assert.ok(e.hilfe.vorbereitung.length >= 1 && e.hilfe.vorbereitung.length <= 4, e.id);
    assert.ok(new Set(e.hilfe.beispiele.map((x) => x.fach)).size >= 3, e.id);
  }
  assert.ok(!/https?:\/\//.test(JSON.stringify(EINSTIEGE)));
});
test('Schätz-Beispiel hat Lösung, Fehler-Beispiel drei Fehler und drei richtige Sätze', () => {
  const s = EINSTIEGE.find((e) => e.id.endsWith('schaetzen'))!.folien[0];
  assert.equal(s.richtig, 71);
  const f = EINSTIEGE.find((e) => e.id.endsWith('fehler'))!.folien[0];
  assert.equal(f.korrekturen!.filter(Boolean).length, 3);
  assert.equal(f.korrekturen!.filter((x) => !x).length, 3);
  assert.equal(f.optionen!.length, f.korrekturen!.length);
});
test('Aktivität ist eine unabhängige Kopie mit eigener Id', () => {
  const e = EINSTIEGE[0];
  const r = einstiegAlsRunde(e, 'neu1', '2026-12-18T00:00:00.000Z');
  assert.equal(r.art, 'folge');
  assert.equal(r.id, 'neu1');
  r.folien[0].text = 'geändert';
  assert.notEqual(e.folien[0].text, 'geändert');
  assert.equal(einstiegAlsRunde(EINSTIEGE[4], 'x').titel, 'Fehlerdetektiv');
});
test('Hilfekarte des Fehlerdetektivs ist ausführlich und fachübergreifend', () => {
  const h = MIT_HILFE.fehler!;
  assert.ok(h.vorbereitung.length >= 3);
  assert.ok(new Set(h.beispiele.map((x) => x.fach)).size >= 5);
  assert.ok(h.ergebnis.length > 60);
});

test('Warm-ups bestehen die Prüfung, eigene Ids, keine Links', () => {
  assert.equal(WARMUPS.length, 12);
  for (const e of WARMUPS) assert.ok(einstiegFolien(e).length >= 1 && e.fach === 'Englisch', e.id);
  assert.equal(new Set([...EINSTIEGE, ...WARMUPS].map((e) => e.id)).size, EINSTIEGE.length + WARMUPS.length);
  assert.ok(!/https?:\/\//.test(JSON.stringify(WARMUPS)));
});
