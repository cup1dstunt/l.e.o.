// Ergebnisblatt (E264): ohne Namen nur, was die Tafel zeigen dürfte; Texte werden maskiert.
import assert from 'node:assert/strict';
import { ergebnisHtml } from '../src/lib/ergebnisblatt.ts';
import type { MitRaum } from '../src/lib/typen.ts';

const zeit = '2026-12-22T10:00:00.000Z';
const raum = {
  id: 'r', token: 't', code: '123456', basis: '', anonym: false, erstellt: zeit,
  namen: [{ sid: 'sn1', name: 'Anna M.' }, { sid: 'sn2', name: 'Ben B.' }],
  fragen: [
    { nr: 1, art: 'umfrage', text: 'Wie war <die> Stunde?', optionen: ['gut', 'schwer'], start: zeit, antworten: [{ wer: 1, platz: 0, zeit, wert: 0 }, { wer: 2, platz: 1, zeit, wert: 0 }] },
    { nr: 2, art: 'frei', text: 'Was nimmst du mit?', start: zeit, antworten: [{ wer: 1, platz: 0, zeit, wert: '<script>x</script>' }, { wer: 2, platz: 1, zeit, wert: 'GEHEIM', aus: true }] }
  ]
} as unknown as MitRaum;

const ohne = ergebnisHtml(raum, 'Politik', '22.12.', false);
assert.ok(ohne.includes('Wie war &#60;die&#62; Stunde?'));
assert.ok(!ohne.includes('<script>'), 'Antworten werden maskiert');
assert.ok(!ohne.includes('Anna') && !ohne.includes('Ben B.'), 'ohne Namen');
assert.ok(!ohne.includes('GEHEIM'), 'Ausgeblendetes bleibt weg');
assert.ok(ohne.includes('<td>gut</td><td>2</td><td>100 %</td>'));
assert.ok(ergebnisHtml(raum, 'Politik', '22.12.', true).includes('(Anna M.)'), 'mit Namen auf Wunsch');
console.log('ergebnisblatt ok');
