import test from 'node:test';
import assert from 'node:assert/strict';
import { fragenStand, vorschlag, wiederholungsquiz } from '../src/lib/wiederholung.ts';
import { rundeAlsText, rundeAusText } from '../src/lib/wettkampf.ts';
import type { MitFrage, MitWettkampf, MitVorlage } from '../src/lib/typen.ts';

const folien: MitVorlage[] = [
  { art: 'quiz', text: 'Which word means to rise?', optionen: ['increase', 'fall'], richtig: 0, stufe: 1 },
  { art: 'frei', text: 'Umsatz auf Englisch?', muster: ['revenue'], stufe: 3, sek: 45 },
  { art: 'zuordnen', text: 'Ordne zu', optionen: ['sales', 'sell'], kategorien: ['noun', 'verb'], loesung: [0, 1], stufe: 3 }
];
const wettkampf: MitWettkampf = {
  rundeId: 'original', art: 'quiz', titel: 'Business English', folien, pos: 2, ab: 2, sek: 20,
  tempo: true, knapp: false, top: 5, klasse: 'Test', datum: '2026-12-11', ende: true,
  stufen: [{ name: 'Start', faktor: 1 }, { name: 'Mitte', faktor: 1 }, { name: 'Finale', faktor: 2 }]
};
const antwort = { wer: 8, platz: -1, zeit: '', wert: 1 };
const fragen: MitFrage[] = [
  { ...folien[0], nr: 1, wk: 0, start: '', antworten: [antwort] },
  { ...folien[0], nr: 2, wk: 0, start: '', richtig: 1, optionen: ['fall', 'increase'], antworten: [antwort] },
  { art: 'einsatz', text: 'Einsatz', nr: 3, wk: 1, start: '', antworten: [antwort] },
  { ...folien[1], nr: 4, wk: 1, start: '', antworten: [{ ...antwort, wert: 'privater Text', bewertet: 0.5 }] },
  { ...folien[2], nr: 5, wk: 2, start: '', antworten: [] }
];

test('Nur die beendete Runde zählt, ohne Einsatz und ohne frühere Fragen', () => {
  const laufend = { ...wettkampf, ende: false };
  assert.deepEqual(fragenStand({ fragen, wettkampf: laufend }), []);
  assert.equal(fragenStand({ fragen, wettkampf: laufend, beendet: '2026-12-11' }).length, 3);
  assert.deepEqual(fragenStand({ fragen, wettkampf: { ...wettkampf, art: 'lesen' } }), []);
});

test('Gemischte Lösungen, Teilpunkte, strikte Grenze und unbeantwortete Fragen', () => {
  const stand = fragenStand({ fragen, wettkampf });
  assert.deepEqual(stand.map(f => [f.pos, f.anteil]), [[1, 0.5], [0, 1], [2, null]]);
  assert.deepEqual(vorschlag(stand, 60), [1]);
  assert.deepEqual(vorschlag(stand, 50), []);
  assert.ok(!JSON.stringify(stand).includes('privater Text'));
});

test('Die Kopie bleibt unabhängig, in Originalreihenfolge und im Editor lesbar', () => {
  const r = wiederholungsquiz(wettkampf, [2, 1, 1], 'Englisch', 'neu');
  assert.equal(r.id, 'neu');
  assert.deepEqual(r.folien.map(f => f.text), [folien[1].text, folien[2].text]);
  assert.deepEqual(r.stufen, [{ name: 'Finale', faktor: 2 }]);
  assert.equal(r.folien[0].stufe, 1);
  assert.equal(r.folien[0].sek, 45);
  assert.equal(r.folien[0].muster![0], 'revenue');
  assert.deepEqual(rundeAusText(rundeAlsText(r), 'quiz').fehler, []);
  r.folien[0].muster![0] = 'sales';
  assert.equal(folien[1].muster![0], 'revenue');
  assert.throws(() => wiederholungsquiz(wettkampf, [], 'Englisch', 'leer'));
});
