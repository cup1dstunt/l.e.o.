// Formeln, Zahlenantworten und Mathe-Vorlagen (E308). Aufruf: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mathe, mathml, zahlWert, gleicheZahl, funktion, graphWerte, graphText, kennzahlen, ziehe, zufallWerte, haeufigkeitSvg, boxplotSvg, tabelleAus } from '../static/e/mathe.js';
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
  assert.equal(MATHEVORLAGEN.length, 11);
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

test('Kennzahlen mit empirischem Quantil, Boxplot ohne NaN auch bei lauter gleichen Werten', () => {
  const k = kennzahlen([5, 1, 3, 2, 4, 6, 8, 7])!;
  assert.deepEqual([k.min, k.q1, k.median, k.q3, k.max, k.mittel], [1, 2.5, 4.5, 6.5, 8, 4.5]);
  assert.equal(kennzahlen([1, 2, 10])!.median, 2);
  assert.equal(kennzahlen([]), null);
  assert.ok(!boxplotSvg([3, 3, 3]).includes('NaN'));
});
test('Zufallsexperiment: nur vollständige Versuchsreihen zählen', () => {
  let i = 0;
  const r = ziehe('summe', 5, () => [0, 0.99, 0.5][i++ % 3]);
  assert.equal(r.folge.length, 5);
  assert.ok(zufallWerte({ typ: 'summe', wuerfe: 5 }, r.anzahl));
  assert.equal(wertSaeubern({ art: 'zufall', zufall: { typ: 'muenze', wuerfe: 10 } }, [4, 5]), null);
  assert.deepEqual(wertSaeubern({ art: 'zufall', zufall: { typ: 'muenze', wuerfe: 10 } }, [4, 6]), [4, 6]);
  assert.equal(wertSaeubern({ art: 'daten' }, 'viel'), null);
  assert.equal(wertSaeubern({ art: 'daten' }, '12,5'), 12.5);
  assert.ok(!haeufigkeitSvg('muenze', [0, 0]).includes('NaN'));
});

test('Wertetabelle wird aus dem Term gerechnet, Unlesbares bleibt Text', () => {
  assert.match(mathe('$tabelle: 2x+1$'), /^<svg class="wertetabelle"/);
  assert.match(tabelleAus('2x+1; x 0 2'), /aria-label="Wertetabelle: x 0, 1, 2; y 1, 3, 5"/);
  assert.match(tabelleAus('x^2-4'), /y 0, −3, −4, −3, 0"/);
  assert.ok(!tabelleAus('1/x').includes('Infinity'));
  for (const q of ['<script>', 'x; 2x', '']) assert.ok(!tabelleAus(q).startsWith('<svg'), q);
});
