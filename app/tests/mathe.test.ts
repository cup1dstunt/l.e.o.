// Formeln, Zahlenantworten und Mathe-Vorlagen (E307). Aufruf: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mathe, mathml, zahlWert, gleicheZahl } from '../static/e/mathe.js';
import { passt } from '../src/lib/mitmachen.ts';
import { einstiegFolien } from '../src/lib/einstiege.ts';
import { MATHEVORLAGEN } from '../src/lib/mathevorlagen.ts';

test('Formeln werden MathML, Geldbeträge und HTML bleiben Text', () => {
  assert.equal(mathml('(x+1)/2'), '<math><mfrac><mrow><mi>x</mi><mo>+</mo><mn>1</mn></mrow><mrow><mn>2</mn></mrow></mfrac></math>');
  assert.match(mathml('sqrt(x^2)'), /<msqrt><mrow><msup>/);
  assert.match(mathml("f'(x)/g(x)"), /^<math><mfrac><mrow><mrow><msup><mi>f<\/mi>/);
  assert.match(mathml('h(x) = -x^2'), /<mo>=<\/mo><mo form="prefix">−<\/mo>/);
  assert.equal(mathe('Costs $5 and $10'), 'Costs $5 and $10');
  assert.equal(mathe('5 $ und 10 $'), '5 $ und 10 $');
  assert.ok(!mathe('$<img src=x>$ <b>').includes('<img'));
  assert.ok(!mathe('<b>').includes('<b>'));
});
test('kaputte Eingaben werfen nicht', () => {
  for (const q of ['(', ')', 'a^', '_', 'sqrt', '/', '1/', '^^', "'", '((((']) assert.match(mathml(q), /^<math>.*<\/math>$/);
});
test('Zahlenantworten in verschiedenen Schreibweisen', () => {
  assert.ok(gleicheZahl('0,5', '1/2'));
  assert.ok(gleicheZahl('x = -8', '−8'));
  assert.ok(gleicheZahl('1.250,5', '1250,5'));
  assert.ok(!gleicheZahl('50 %', '0,5'));
  assert.ok(!gleicheZahl('0,33', '1/3'));
  assert.equal(zahlWert('3.141')?.wert, 3.141);
  assert.equal(zahlWert('1/0'), null);
  assert.equal(zahlWert('became'), null);
  assert.ok(passt('0.5', 'ein halb|1/2'));
  assert.ok(!passt('went', 'is'));
});
test('jede Mathe-Vorlage besteht die Prüfung der Fragenfolge', () => {
  assert.equal(MATHEVORLAGEN.length, 5);
  for (const e of MATHEVORLAGEN) assert.equal(einstiegFolien(e).length, e.folien.length, e.id);
});
