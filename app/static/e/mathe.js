// Formeln und Zahlen für die Mathe-Aktivitäten (E307). Schülerseite und Lehrkraft-App nutzen dieselbe Datei.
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

/** Text sicher als HTML, Formeln als MathML. @param {unknown} text */
export function mathe(text) {
  const s = String(text ?? '');
  let aus = '', ab = 0;
  for (const m of s.matchAll(FORMEL)) {
    aus += esc(s.slice(ab, m.index)) + mathml(m[1]);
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
    if (eltern && !eltern.closest('math, textarea, option, script, style') && FORMEL.test(n.textContent ?? '')) funde.push(n);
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
