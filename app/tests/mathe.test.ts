// Formeln, Zahlenantworten und Mathe-Vorlagen (E308). Aufruf: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mathe, mathml, zahlWert, gleicheZahl, funktion, graphWerte, graphText } from '../static/e/mathe.js';
import { passt, wertSaeubern, auswerten } from '../src/lib/mitmachen.ts';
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
  assert.equal(MATHEVORLAGEN.length, 8);
  for (const e of MATHEVORLAGEN) assert.equal(einstiegFolien(e).length, e.folien.length, e.id);
});

test('Terme werden ohne eval gerechnet, Unlesbares bleibt Text', () => {
  const f = funktion('(x+1)^2 - 4')!;
  assert.equal(f(1), 0);
  assert.equal(funktion('2x')!(3), 6);
  assert.equal(funktion('-x^2')!(2), -4);
  assert.equal(funktion('f(x) = 0,5x + 1')!(4), 3);
  assert.equal(funktion('sqrt(x)')!(9), 3);
  for (const q of ['', 'y +', 'alert(1)', '2)', 'x x(']) assert.equal(funktion(q), null, q);
  assert.match(mathe('$graph: x^2; 2x+1$'), /^<svg class="graph"/);
  assert.ok(!mathe('$graph: <script>$').includes('<script'));
  assert.ok(!mathe('$graph: 1/x$').includes('NaN'));
});
test('„Triff den Graphen“: nur Werte von den Reglern zählen, Ergebnis zählt Treffer', () => {
  const graph = { typ: 'parabel' as const, ziel: [1, 2, -3] };
  assert.deepEqual(wertSaeubern({ art: 'graph', graph }, [1, 2, -3]), [1, 2, -3]);
  assert.equal(wertSaeubern({ art: 'graph', graph }, [1, 2.3, -3]), null);
  assert.equal(wertSaeubern({ art: 'graph', graph }, [1, 2]), null);
  assert.ok(graphWerte('gerade', [-2.5, 6]));
  assert.equal(graphText('parabel', [-1, -2, 3]), '$y = −(x + 2)^2 + 3$');
  assert.equal(graphText('gerade', [2, -1]), '$y = 2x − 1$');
  const a = (wer: number, w: number[]) => ({ wer, platz: wer, wert: w, zeit: '2026-12-25T10:00:00Z' });
  const e = auswerten({ anonym: true }, { nr: 1, art: 'graph', text: 't', graph, start: '2026-12-25T10:00:00Z', antworten: [a(1, [1, 2, -3]), a(2, [1, -2, -3])] });
  assert.equal(e.art === 'graph' && e.getroffen, 1);
});
