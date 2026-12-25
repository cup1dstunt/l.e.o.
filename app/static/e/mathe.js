// Formeln und Zahlen für die Mathe-Aktivitäten (E308). Schülerseite und Lehrkraft-App nutzen dieselbe Datei.
// Formeln stehen zwischen Dollarzeichen ($x^2$, $(x+1)/2$, $sqrt(9)$) und werden als MathML gezeigt, das jeder
// aktuelle Browser ohne Bibliothek darstellt. „5 $ und 10 $“ bleibt Text: nach dem öffnenden und vor dem
// schließenden Dollarzeichen darf kein Leerzeichen stehen, und danach keine Ziffer.

const FORMEL = /\$([^\s$](?:[^$\n]*[^\s$])?)\$(?!\d)/g;

/** @param {unknown} x */
const esc = (x) => String(x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** @type {Record<string, string>} */
const ZEICHEN = { '<=': '≤', '>=': '≥', '!=': '≠', '+-': '±', '->': '→', '=>': '⇒', '~=': '≈', '*': '·', '-': '−' };
/** @type {Record<string, string>} */
const NAMEN = { pi: 'π', mu: 'μ', sigma: 'σ', alpha: 'α', beta: 'β', lambda: 'λ', Delta: 'Δ', inf: '∞', int: '∫', sum: '∑' };
const FUNKTIONEN = ['sin', 'cos', 'tan', 'ln', 'log', 'exp', 'lim', 'max', 'min'];
const TEILE = /\s+|\d+(?:[.,]\d+)?|sqrt|Delta|alpha|beta|lambda|sigma|sum|sin|cos|tan|log|exp|lim|max|min|int|inf|ln|mu|pi|<=|>=|!=|\+-|->|=>|~=|\p{L}|./gu;

/** @typedef {{ html: string, innen?: string }} Atom  innen: Inhalt ohne die umschließende Klammer */

/** @param {string[]} t */
function leser(t) {
  let i = 0;
  const leer = () => { while (i < t.length && /^\s/.test(t[i])) i++; };
  /** @param {string} s */
  const zeile = (s) => `<mrow>${s}</mrow>`;
  /** @param {Atom} a */
  const ohneKlammer = (a) => zeile(a.innen ?? a.html);

  /** Alles bis zur schließenden Klammer. */
  function klammer() {
    const auf = t[i++];
    const innen = folge(true);
    let zu = '';
    if (t[i] === ')' || t[i] === ']') zu = t[i++];
    return { html: zeile(`<mo>${esc(auf)}</mo>${innen}${zu ? `<mo>${esc(zu)}</mo>` : ''}`), innen };
  }
  /** @returns {Atom} */
  function atom() {
    leer();
    const x = t[i];
    if (x === undefined) return { html: '<mrow></mrow>' };
    if (x === '(' || x === '[') return klammer();
    i++;
    if (/^\d/.test(x)) return { html: `<mn>${x}</mn>` };
    if (x === 'sqrt') return { html: `<msqrt>${ohneKlammer(atom())}</msqrt>` };
    if (FUNKTIONEN.includes(x)) return { html: `<mi>${x}</mi>` };
    if (NAMEN[x]) return { html: x === 'int' || x === 'sum' ? `<mo>${NAMEN[x]}</mo>` : `<mi>${NAMEN[x]}</mi>` };
    if (/^\p{L}$/u.test(x)) {
      let html = `<mi>${x}</mi>`;
      if (t[i] === "'") {
        let n = 0;
        while (t[i] === "'") { n++; i++; }
        html = `<msup>${html}<mo>${'′'.repeat(n)}</mo></msup>`;
      }
      // Funktionsschreibweise f(x), P(A): Name und Klammer bleiben zusammen, auch unter einem Bruchstrich
      if ('fghFGHPKE'.includes(x) && t[i] === '(') html = zeile(html + klammer().html);
      return { html };
    }
    return { html: `<mo>${esc(ZEICHEN[x] ?? x)}</mo>` };
  }
  /** Ein Atom mit Hoch- und Tiefzahlen. @returns {Atom} */
  function glied() {
    const basis = atom();
    let unten = '', oben = '';
    while ((t[i] === '^' && !oben) || (t[i] === '_' && !unten)) {
      const hoch = t[i++] === '^';
      leer();
      let vor = '';
      if (t[i] === '-' || t[i] === '+') vor = `<mo>${t[i++] === '-' ? '−' : '+'}</mo>`;
      const a = atom();
      const wert = vor ? zeile(vor + a.html) : ohneKlammer(a);
      if (hoch) oben = wert; else unten = wert;
    }
    if (oben && unten) return { html: `<msubsup>${basis.html}${unten}${oben}</msubsup>` };
    if (oben) return { html: `<msup>${basis.html}${oben}</msup>` };
    if (unten) return { html: `<msub>${basis.html}${unten}</msub>` };
    return basis;
  }
  const istWert = () => i < t.length && /^(\d|\p{L}|\(|\[)/u.test(t[i]);
  /** Zusammengeschriebene Faktoren (2x) sind gemeinsam Zähler; der Nenner ist der nächste Faktor. */
  function folge(inKlammer = false) {
    let aus = '';
    while (i < t.length) {
      leer();
      if (i >= t.length || (inKlammer && (t[i] === ')' || t[i] === ']'))) break;
      if (!istWert()) {
        // Vorzeichen (am Anfang, nach = oder einem anderen Zeichen) ohne Abstand zur Zahl
        const vorzeichen = /^([+-]|\+-)$/.test(t[i]) && (aus === '' || aus.endsWith('</mo>'));
        const zeichen = atom().html;
        aus += vorzeichen ? zeichen.replace('<mo>', '<mo form="prefix">') : zeichen;
        continue;
      }
      const lauf = [glied()];
      while (istWert() && t[i] !== 'int' && t[i] !== 'sum') lauf.push(glied());
      let bruch = null;
      for (;;) {
        const vorher = i;
        leer();
        if (t[i] !== '/') { i = vorher; break; }
        i++;
        /** @type {string} */
        const zaehler = bruch ?? (lauf.length === 1 ? ohneKlammer(lauf[0]) : zeile(lauf.map((a) => a.html).join('')));
        bruch = `<mfrac>${zaehler}${ohneKlammer(glied())}</mfrac>`;
      }
      aus += bruch ?? lauf.map((a) => a.html).join('');
    }
    return aus;
  }
  return folge();
}

/** MathML für den Text zwischen zwei Dollarzeichen. @param {string} quelle */
export function mathml(quelle) {
  const t = quelle.slice(0, 200).match(TEILE) ?? [];
  return `<math>${leser([...t])}</math>`;
}

// ---------- Funktionsgraphen (E309): $graph: x^2 - 4$, mehrere Terme mit ; , Ausschnitt mit „fenster -2 8 -10 10“ ----------

/** Term in x als Funktion, ohne eval. Null, wenn der Term nicht lesbar ist. @param {string} quelle @returns {((x: number) => number) | null} */
export function funktion(quelle) {
  const t = (String(quelle).replace(/−/g, '-').replace(/·/g, '*').replace(/²/g, '^2').replace(/³/g, '^3').replace(/^\s*(y|[fgh]\s*\(\s*x\s*\))\s*=/, '').slice(0, 120).match(TEILE) ?? []).filter((x) => !/^\s+$/.test(x));
  let i = 0, kaputt = false;
  /** @typedef {(x: number) => number} F */
  /** @type {Record<string, (n: number) => number>} */
  const FN = { sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, ln: Math.log, log: Math.log10, exp: Math.exp };
  const beginnt = () => i < t.length && /^(\d|x$|e$|pi$|\(|sqrt|sin|cos|tan|ln|log|exp)/.test(t[i]);
  /** @returns {F} */
  function summe() {
    let a = produkt();
    while (t[i] === '+' || t[i] === '-') {
      const minus = t[i++] === '-', l = a, r = produkt();
      a = minus ? (x) => l(x) - r(x) : (x) => l(x) + r(x);
    }
    return a;
  }
  /** @returns {F} */
  function produkt() {
    let a = vorzeichen();
    for (;;) {
      const geteilt = t[i] === '/';
      if (geteilt || t[i] === '*') i++;
      else if (!beginnt()) return a;
      const l = a, r = vorzeichen();
      a = geteilt ? (x) => l(x) / r(x) : (x) => l(x) * r(x);
    }
  }
  /** @returns {F} */
  function vorzeichen() {
    if (t[i] === '-') { i++; const a = vorzeichen(); return (x) => -a(x); }
    if (t[i] === '+') { i++; return vorzeichen(); }
    const basis = wert();
    if (t[i] !== '^') return basis;
    i++;
    const hoch = vorzeichen();
    return (x) => Math.pow(basis(x), hoch(x));
  }
  /** @returns {F} */
  function wert() {
    const z = t[i++];
    if (z !== undefined && /^\d/.test(z)) { const n = Number(z.replace(',', '.')); return () => n; }
    if (z === 'x') return (x) => x;
    if (z === 'pi') return () => Math.PI;
    if (z === 'e') return () => Math.E;
    if (z === '(') { const a = summe(); if (t[i] === ')') i++; else kaputt = true; return a; }
    if (z !== undefined && FN[z]) { const a = wert(); return (x) => FN[z](a(x)); }
    kaputt = true;
    return () => NaN;
  }
  const f = summe();
  return kaputt || i < t.length ? null : f;
}

/** @typedef {{ f: (x: number) => number, art?: 'eigen' | 'ziel' | 'viele' }} Kurve */
const STRICH = [
  'stroke="#2a7f86" stroke-width="2.5"',
  'stroke="currentColor" stroke-width="2" stroke-dasharray="6 4"',
  'stroke="currentColor" stroke-width="2" stroke-dasharray="2 3"'
];
const ART = { eigen: STRICH[0], ziel: 'stroke="#c2622d" stroke-width="3" stroke-dasharray="7 4"', viele: 'stroke="#2a7f86" stroke-width="1.5" opacity="0.4"' };
/** @type {[number, number, number, number]} */
export const FENSTER = [-6, 6, -8, 8];

/** @param {Kurve[]} kurven @param {[number, number, number, number]} [fenster] */
export function graphSvg(kurven, fenster = FENSTER) {
  const [x0, x1, y0, y1] = fenster;
  const B = 240;
  const px = (/** @type {number} */ x) => Math.round(((x - x0) / (x1 - x0)) * B * 10) / 10;
  const py = (/** @type {number} */ y) => Math.round(((y1 - y) / (y1 - y0)) * B * 10) / 10;
  const schritt = (/** @type {number} */ w) => Math.max(1, Math.ceil(w / 20));
  let gitter = '', zahlen = '';
  for (let x = Math.ceil(x0); x <= x1; x += schritt(x1 - x0)) {
    gitter += `M${px(x)} 0V${B}`;
    if (x && x % (2 * schritt(x1 - x0)) === 0 && x > x0 && x < x1) zahlen += `<text x="${px(x)}" y="${Math.min(B - 3, Math.max(10, py(0) + 11))}" text-anchor="middle">${x}</text>`;
  }
  for (let y = Math.ceil(y0); y <= y1; y += schritt(y1 - y0)) {
    gitter += `M0 ${py(y)}H${B}`;
    if (y && y % (2 * schritt(y1 - y0)) === 0 && y > y0 && y < y1) zahlen += `<text x="${Math.min(B - 14, Math.max(12, px(0) - 5))}" y="${py(y) + 3}" text-anchor="end">${y}</text>`;
  }
  const rand = y1 - y0;
  const linien = kurven.map((k, nr) => {
    let d = '', offen = false, vor = NaN;
    for (let i = 0; i <= B; i++) {
      const y = k.f(x0 + ((x1 - x0) * i) / B);
      // Sprünge (Polstellen) und weit außen liegende Werte nicht verbinden
      if (!Number.isFinite(y) || y < y0 - rand || y > y1 + rand || Math.abs(y - vor) > rand) { offen = false; vor = y; continue; }
      d += `${offen ? 'L' : 'M'}${i} ${py(y)}`;
      offen = true; vor = y;
    }
    return d ? `<path d="${d}" fill="none" ${k.art ? ART[k.art] : STRICH[nr % STRICH.length]}/>` : '';
  }).join('');
  return `<svg class="graph" viewBox="0 0 ${B} ${B}" width="${B}" height="${B}" role="img" aria-label="Funktionsgraph" font-size="9" fill="currentColor">`
    + `<path d="${gitter}" stroke="currentColor" opacity="0.14" fill="none"/>`
    + `<path d="M0 ${py(0)}H${B}M${px(0)} 0V${B}" stroke="currentColor" opacity="0.6" fill="none"/>${zahlen}${linien}</svg>`;
}

/** Inhalt von $graph: …$ @param {string} quelle */
export function graphAus(quelle) {
  /** @type {[number, number, number, number]} */
  let fenster = FENSTER;
  const terme = [];
  for (const teil of quelle.split(';')) {
    const m = teil.trim().match(/^fenster\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)$/);
    if (m) {
      const [a, b, c, d] = m.slice(1).map(Number);
      if (a < b && c < d && b - a <= 100 && d - c <= 1000) fenster = [a, b, c, d];
    } else terme.push(teil);
  }
  const fs = terme.slice(0, 3).map(funktion);
  if (!fs.length || fs.some((f) => !f)) return esc(`graph: ${quelle}`);
  return graphSvg(fs.map((f) => ({ f: /** @type {(x: number) => number} */ (f) })), fenster);
}

// ---------- Wertetabelle (E316): $tabelle: 2x+1$, anderer Bereich mit „x 0 4“ ----------
/** Inhalt von $tabelle: …$ als SVG, damit keine eigenen Stilregeln nötig sind. @param {string} quelle */
export function tabelleAus(quelle) {
  let von = -2, bis = 2;
  const terme = [];
  for (const teil of quelle.split(';')) {
    const m = teil.trim().match(/^x\s+(-?\d+)\s+(-?\d+)$/);
    if (m) {
      const [a, b] = m.slice(1).map(Number);
      if (a < b && b - a <= 7) [von, bis] = [a, b];
    } else terme.push(teil);
  }
  const f = terme.length === 1 ? funktion(terme[0]) : null;
  if (!f) return esc(`tabelle: ${quelle}`);
  const xs = Array.from({ length: bis - von + 1 }, (_, i) => von + i);
  const zahl = (/** @type {number} */ v) => (Number.isFinite(v) ? zahlText(v) : '–');
  const zeilen = [['x', ...xs.map(zahl)], ['y', ...xs.map((x) => zahl(f(x)))]];
  const W = 44, H = 28, B = W * (xs.length + 1) + 2;
  const texte = zeilen.map((z, r) => z.map((t, i) => `<text x="${i * W + W / 2 + 1}" y="${r * H + 20}" text-anchor="middle"${i ? '' : ' font-style="italic"'}>${t}</text>`).join('')).join('');
  const linien = `M1 1H${B - 1}M1 ${H + 1}H${B - 1}M1 ${2 * H + 1}H${B - 1}` + Array.from({ length: xs.length + 2 }, (_, i) => `M${i * W + 1} 1V${2 * H + 1}`).join('');
  return `<svg class="wertetabelle" viewBox="0 0 ${B} ${2 * H + 2}" width="${B}" height="${2 * H + 2}" role="img" aria-label="Wertetabelle: x ${zeilen[0].slice(1).join(', ')}; y ${zeilen[1].slice(1).join(', ')}" font-size="15" fill="currentColor"><path d="${linien}" stroke="currentColor" opacity="0.45" fill="none"/>${texte}</svg>`;
}

// ---------- „Triff den Graphen“ (E309): Regler am Handy ----------
/** @typedef {{ name: string, min: number, max: number, step: number, start: number }} Regler */
/** @type {Record<'gerade' | 'parabel', { name: string, form: string, regler: Regler[] }>} */
export const GRAPH_TYPEN = {
  gerade: { name: 'Gerade', form: '$y = m x + b$', regler: [{ name: 'm', min: -5, max: 5, step: 0.5, start: 1 }, { name: 'b', min: -6, max: 6, step: 1, start: 0 }] },
  parabel: { name: 'Parabel (Scheitelform)', form: '$y = a (x - d)^2 + e$', regler: [{ name: 'a', min: -3, max: 3, step: 0.5, start: 1 }, { name: 'd', min: -5, max: 5, step: 1, start: 0 }, { name: 'e', min: -6, max: 6, step: 1, start: 0 }] }
};
/** Liegen die Werte auf den Reglern? @param {unknown} typ @param {unknown} p */
export function graphWerte(typ, p) {
  const art = typ === 'gerade' || typ === 'parabel' ? GRAPH_TYPEN[typ] : null;
  return !!art && Array.isArray(p) && p.length === art.regler.length && p.every((x, i) => {
    const r = art.regler[i];
    return typeof x === 'number' && x >= r.min && x <= r.max && Number.isInteger((x - r.min) / r.step);
  });
}
/** @param {'gerade' | 'parabel'} typ @param {number[]} p @returns {(x: number) => number} */
export const graphFunktion = (typ, p) => (typ === 'gerade' ? (x) => p[0] * x + p[1] : (x) => p[0] * (x - p[1]) ** 2 + p[2]);
/** Gleichung zum Anzeigen, z. B. $y = 2(x - 1)^2 - 3$ @param {'gerade' | 'parabel'} typ @param {number[]} p */
export function graphText(typ, p) {
  const z = (/** @type {number} */ x) => String(x).replace('.', ',').replace('-', '−');
  const plus = (/** @type {number} */ x) => (x ? ` ${x < 0 ? '−' : '+'} ${z(Math.abs(x))}` : '');
  const faktor = (/** @type {number} */ a) => (a === 1 ? '' : a === -1 ? '−' : z(a));
  if (typ === 'gerade') return p[0] ? `$y = ${faktor(p[0])}x${plus(p[1])}$` : `$y = ${z(p[1])}$`;
  if (!p[0]) return `$y = ${z(p[2])}$`;
  return `$y = ${faktor(p[0])}${p[1] ? `(x${plus(-p[1])})^2` : 'x^2'}${plus(p[2])}$`;
}

/** Text sicher als HTML, Formeln als MathML. @param {unknown} text */
export function mathe(text) {
  const s = String(text ?? '');
  let aus = '', ab = 0;
  for (const m of s.matchAll(FORMEL)) {
    aus += esc(s.slice(ab, m.index)) + (m[1].startsWith('graph:') ? graphAus(m[1].slice(6)) : m[1].startsWith('tabelle:') ? tabelleAus(m[1].slice(8)) : mathml(m[1]));
    ab = m.index + m[0].length;
  }
  return aus + esc(s.slice(ab));
}

/** Ersetzt Formeln in allen Textstellen unterhalb von wurzel (Schülerseite). @param {Node} wurzel */
export function formelnSetzen(wurzel) {
  const lauf = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
  const funde = [];
  for (let n = lauf.nextNode(); n; n = lauf.nextNode()) {
    const eltern = n.parentElement;
    FORMEL.lastIndex = 0;
    if (eltern && !eltern.closest('math, svg, textarea, option, script, style') && FORMEL.test(n.textContent ?? '')) funde.push(n);
  }
  FORMEL.lastIndex = 0;
  for (const n of funde) {
    const t = document.createElement('template');
    t.innerHTML = mathe(n.textContent);
    // ein gemeinsames span, damit Flex-Kästen den Satz nicht in Spalten zerlegen
    const span = document.createElement('span');
    span.append(t.content);
    n.parentNode?.replaceChild(span, n);
  }
}

/**
 * Zahl aus einer Antwort: „0,5“, „1/2“, „−3“, „x = 2“, „50 %“, „1.250,5“. Sonst null.
 * @param {string} text @returns {{ wert: number, prozent: boolean } | null}
 */
export function zahlWert(text) {
  let s = String(text).replace(/−/g, '-').replace(/½/g, '1/2').replace(/¼/g, '1/4').replace(/¾/g, '3/4').replace(/\$/g, '').trim();
  s = s.replace(/^[a-zA-Z]\s*=\s*/, '').replace(/\s+/g, '');
  const prozent = s.endsWith('%');
  if (prozent) s = s.slice(0, -1);
  const teile = s.split('/');
  if (teile.length > 2) return null;
  const zahlen = teile.map((x) => {
    // Punkte nur dann als Tausender, wenn es eindeutig ist (1.250,5 oder 1.250.000); „3.141“ bleibt eine Kommazahl
    if (/^[+-]?[1-9]\d{0,2}((\.\d{3})+,\d+|(\.\d{3}){2,})$/.test(x)) return Number(x.replace(/\./g, '').replace(',', '.'));
    return /^[+-]?(\d+([.,]\d+)?|[.,]\d+)$/.test(x) ? Number(x.replace(',', '.')) : NaN;
  });
  const wert = zahlen.length === 2 ? zahlen[0] / zahlen[1] : zahlen[0];
  return Number.isFinite(wert) ? { wert, prozent } : null;
}

/** Sind zwei Antworten dieselbe Zahl? @param {string} a @param {string} b */
export function gleicheZahl(a, b) {
  const x = zahlWert(a), y = zahlWert(b);
  return !!x && !!y && x.prozent === y.prozent && Math.abs(x.wert - y.wert) <= 1e-9 * Math.max(1, Math.abs(y.wert));
}

// ---------- Zufallsexperiment und Klassendaten (E310) ----------
const AUGEN = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
export const ZUFALL = {
  muenze: { name: 'Münze werfen', tun: 'werfen', felder: ['Kopf', 'Zahl'], p: [1 / 2, 1 / 2] },
  wuerfel: { name: 'Ein Würfel', tun: 'würfeln', felder: ['1', '2', '3', '4', '5', '6'], p: Array(6).fill(1 / 6) },
  summe: { name: 'Augensumme zweier Würfel', tun: 'würfeln', felder: ['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], p: [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1].map((x) => x / 36) }
};
export const WUERFE = [1, 5, 10, 20, 50];
/** @typedef {'muenze'|'wuerfel'|'summe'} ZufallTyp */
/**
 * Ein Handy führt n Versuche aus.
 * @param {ZufallTyp} typ
 * @param {number} n
 * @param {() => number} [zufall] Zahl in [0,1)
 */
export function ziehe(typ, n, zufall = Math.random) {
  const anzahl = ZUFALL[typ].felder.map(() => 0), folge = /** @type {string[]} */ ([]);
  const w6 = () => Math.floor(zufall() * 6);
  for (let i = 0; i < n; i++) {
    if (typ === 'summe') { const a = w6(), b = w6(); anzahl[a + b]++; folge.push(AUGEN[a] + AUGEN[b] + ' ' + (a + b + 2)); }
    else { const k = typ === 'muenze' ? Math.floor(zufall() * 2) : w6(); anzahl[k]++; folge.push(typ === 'muenze' ? ZUFALL.muenze.felder[k] : AUGEN[k]); }
  }
  return { anzahl, folge };
}
/**
 * Häufigkeiten eines Handys: passende Länge, ganze Zahlen, zusammen genau n.
 * @param {{typ: ZufallTyp, wuerfe: number} | undefined} z
 * @param {any} roh
 */
export function zufallWerte(z, roh) {
  const t = z && ZUFALL[z.typ];
  return !!t && Array.isArray(roh) && roh.length === t.felder.length && roh.every((x) => Number.isInteger(x) && x >= 0) && roh.reduce((s, x) => s + x, 0) === z.wuerfe;
}
export const zahlText = (/** @type {number} */ x, stellen = 2) => String(Math.round(x * 10 ** stellen) / 10 ** stellen).replace('.', ',').replace('-', '−');
/**
 * Kennzahlen mit dem empirischen Quantil: Ist n·p ganzzahlig, Mittel aus Wert n·p und n·p+1, sonst der aufgerundete Platz.
 * @param {number[]} werte
 */
export function kennzahlen(werte) {
  const s = [...werte].sort((a, b) => a - b), n = s.length;
  if (!n) return null;
  const q = (/** @type {number} */ p) => { const k = n * p; return Number.isInteger(k) ? (s[k - 1] + s[Math.min(k, n - 1)]) / 2 : s[Math.ceil(k) - 1]; };
  return { n, werte: s, min: s[0], q1: q(0.25), median: q(0.5), q3: q(0.75), max: s[n - 1], mittel: s.reduce((a, b) => a + b, 0) / n };
}
/**
 * Balken der relativen Häufigkeiten, gestrichelte Marke = Wahrscheinlichkeit.
 * @param {ZufallTyp} typ
 * @param {number[]} anzahl
 */
export function haeufigkeitSvg(typ, anzahl) {
  const t = ZUFALL[typ], summe = anzahl.reduce((a, b) => a + b, 0);
  const rel = anzahl.map((x) => (summe ? x / summe : 0));
  const hoch = Math.max(...rel, ...t.p) * 1.15, B = 360, H = 200, w = B / t.felder.length;
  const y = (/** @type {number} */ v) => Math.round((H - (v / hoch) * H) * 10) / 10 + 14;
  const teile = t.felder.map((name, i) => {
    const x = i * w;
    return `<rect x="${x + w * 0.15}" y="${y(rel[i])}" width="${w * 0.7}" height="${H + 14 - y(rel[i])}" fill="#2a7f86"/>`
      + `<path d="M${x + w * 0.05} ${y(t.p[i])}h${w * 0.9}" stroke="#c2622d" stroke-width="2.5" stroke-dasharray="5 3"/>`
      + `<text x="${x + w / 2}" y="${H + 28}" text-anchor="middle">${esc(name)}</text>`
      + `<text x="${x + w / 2}" y="${H + 42}" text-anchor="middle" font-size="9" opacity="0.75">${Math.round(rel[i] * 100)} %</text>`;
  }).join('');
  return `<svg class="graph" viewBox="0 0 ${B} ${H + 48}" width="${B}" height="${H + 48}" role="img" aria-label="Säulendiagramm der relativen Häufigkeiten" font-size="11" fill="currentColor">${teile}<path d="M0 ${H + 14}H${B}" stroke="currentColor" opacity="0.6"/></svg>`;
}
/**
 * Punktdiagramm mit Boxplot darunter.
 * @param {number[]} werte
 */
export function boxplotSvg(werte) {
  const k = kennzahlen(werte);
  if (!k) return '';
  const B = 360, R = 18, spanne = k.max - k.min || 1;
  const x = (/** @type {number} */ v) => Math.round((R + ((v - k.min) / spanne) * (B - 2 * R)) * 10) / 10;
  const hoehe = new Map();
  const punkte = k.werte.map((v) => {
    const spalte = Math.round(x(v) / 7), n = hoehe.get(spalte) ?? 0;
    hoehe.set(spalte, n + 1);
    return `<circle cx="${x(v)}" cy="${80 - Math.min(n, 11) * 6.5}" r="3" fill="#2a7f86"/>`;
  }).join('');
  const marken = [k.min, k.q1, k.median, k.q3, k.max].map((v, i) => `<text x="${x(v)}" y="${i % 2 ? 148 : 137}" text-anchor="middle">${zahlText(v)}</text>`).join('');
  const box = `<path d="M${x(k.min)} 104V120M${x(k.min)} 112H${x(k.q1)}M${x(k.q3)} 112H${x(k.max)}M${x(k.max)} 104V120" stroke="currentColor" stroke-width="1.5" fill="none"/>`
    + `<rect x="${x(k.q1)}" y="99" width="${Math.max(1, x(k.q3) - x(k.q1))}" height="26" fill="none" stroke="currentColor" stroke-width="1.5"/>`
    + `<path d="M${x(k.median)} 99V125" stroke="#c2622d" stroke-width="3"/>`;
  return `<svg class="graph" viewBox="0 0 ${B} 152" width="${B}" height="152" role="img" aria-label="Punktdiagramm und Boxplot" font-size="10" fill="currentColor">${punkte}<path d="M${R} 86H${B - R}" stroke="currentColor" opacity="0.4"/>${box}${marken}</svg>`;
}
