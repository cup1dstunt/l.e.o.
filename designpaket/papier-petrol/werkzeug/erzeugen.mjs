// Erzeugt tokens.css, tokens.json, symbole.svg, symbole.js, symbol-namen.txt und pruefung/kontraste.md aus einer Quelle.
// Aufruf im Paketordner: node werkzeug/erzeugen.mjs .   (Node 18+, keine Abhängigkeiten). Werte hier ändern, nicht in den erzeugten Dateien.
import { writeFileSync } from 'node:fs';
const ziel = process.argv[2];

const hell = {
  papier: '#f5f3ee', karte: '#ffffff', 'flaeche-leise': '#fbfaf7', taste: '#f1efe9',
  tinte: '#1d2125', leise: '#5f6468', berechnet: '#4a5258',
  linie: '#e3dfd6', 'linie-fein': '#ece9e2',
  'petrol-50': '#f0f6f6', 'petrol-100': '#e3eeee', 'petrol-200': '#c9dcdd', 'petrol-300': '#a3c2c4', 'petrol-400': '#64969a',
  'petrol-500': '#4a7d82', 'petrol-600': '#2f5d62', 'petrol-700': '#244a4e', 'petrol-800': '#1a3739',
  'auf-akzent': '#ffffff',
  warnung: '#b23a2a', 'warnung-hell': '#fbeae6',
  stern: '#c58b00', 'stern-text': '#8a6000', 'stern-hell': '#fff8e3',
  auswahl: '#fff6d6', gut: '#2f7a4a', 'gut-hell': '#e4f1e8',
  'feld-rand': '#8a857b', 'gesperrt': '#f3f1ec'
};
const dunkel = {
  papier: '#15181b', karte: '#1d2125', 'flaeche-leise': '#22272b', taste: '#2a3035',
  tinte: '#eceae4', leise: '#a3a9ad', berechnet: '#b9bfc3',
  linie: '#343a3f', 'linie-fein': '#2b3035',
  'petrol-50': '#1b2729', 'petrol-100': '#213335', 'petrol-200': '#2a4446', 'petrol-300': '#36595c', 'petrol-400': '#48767a',
  'petrol-500': '#5d9297', 'petrol-600': '#6fa8ad', 'petrol-700': '#9cc5c8', 'petrol-800': '#c9e0e1',
  'auf-akzent': '#15181b',
  warnung: '#ef7d6b', 'warnung-hell': '#3a2420',
  stern: '#e2b23c', 'stern-text': '#e2b23c', 'stern-hell': '#3a3220',
  auswahl: '#3a3524', gut: '#7cc794', 'gut-hell': '#1f3326',
  'feld-rand': '#7f878d', 'gesperrt': '#22272b'
};
// Rollen: verweisen auf Farben, damit Bausteine nie direkt Stufen benutzen müssen
const rollen = {
  akzent: 'petrol-600', 'akzent-stark': 'petrol-700', 'akzent-hell': 'petrol-100', 'akzent-flaeche': 'petrol-50',
  'akzent-rand': 'petrol-200', 'akzent-leise': 'petrol-400', 'akzent-symbol': 'petrol-500'
};
const fest = {
  schrift: '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif',
  'schrift-mono': 'ui-monospace, Menlo, Consolas, monospace',
  'text-xs': '12px', 'text-s': '13px', 'text-m': '15px', 'text-l': '18px', 'text-xl': '24px', 'text-zahl': '34px',
  'text-tabelle': '14px', 'text-lese': '16px', 'text-buehne-text': 'clamp(20px, 2.4vw, 32px)', 'lese-breite': '68ch',
  'text-buehne': 'clamp(96px, 20vw, 300px)',
  'gewicht-normal': '400', 'gewicht-mittel': '600', 'gewicht-fett': '700',
  'zeilenhoehe': '1.45', 'zeilenhoehe-lese': '1.55', 'zeilenhoehe-eng': '1.15',
  a1: '4px', a2: '8px', a3: '12px', a4: '16px', a5: '24px', a6: '32px', a7: '48px',
  'r-s': '6px', 'r-m': '10px', 'r-l': '14px', 'r-pill': '999px',
  'ebene-1': '0 1px 2px rgba(29,33,37,.05)', 'ebene-2': '0 4px 14px rgba(29,33,37,.08)',
  'ebene-3': '0 12px 32px rgba(0,0,0,.14)', 'ebene-4': '0 18px 44px rgba(0,0,0,.18)',
  'dauer-kurz': '150ms', dauer: '250ms', kurve: 'cubic-bezier(.2, 0, 0, 1)',
  'ziel-touch': '44px', 'knopf-hoehe': '40px', 'zeile': '44px', 'kopf-hoehe': '56px',
  'nav-breite': '92px', 'nav-hoehe-handy': '64px', 'inhalt-max': '1200px'
};
const dunkelSchatten = { 'ebene-1': '0 1px 2px rgba(0,0,0,.4)', 'ebene-2': '0 4px 14px rgba(0,0,0,.45)', 'ebene-3': '0 12px 32px rgba(0,0,0,.5)', 'ebene-4': '0 18px 44px rgba(0,0,0,.55)' };

const v = (o) => Object.entries(o).map(([k, w]) => `  --pp-${k}: ${w};`).join('\n');
const r = Object.entries(rollen).map(([k, w]) => `  --pp-${k}: var(--pp-${w});`).join('\n');
const dk = v(dunkel) + '\n' + v(dunkelSchatten);
const css = `/* Papier und Petrol – Design-Tokens. Erzeugt, nicht von Hand ändern ohne tokens.json mitzuziehen.
   Ebene 1: Grundwerte (Farben, Stufen). Ebene 2: Rollen (akzent …). Bausteine benutzen möglichst Rollen. */
:root {
  color-scheme: light;
${v(hell)}
${r}
${v(fest)}
}
/* Größere Schrift, z. B. für Beamer oder schlechte Augen: <html data-groesse="gross"> */
:root[data-groesse='gross'] {
  --pp-text-xs: 13px; --pp-text-s: 14px; --pp-text-tabelle: 15px; --pp-text-m: 17px; --pp-text-lese: 18px; --pp-text-l: 20px; --pp-text-xl: 28px; --pp-text-zahl: 40px; --pp-zeile: 48px;
}
/* Dunkelmodus: folgt dem Gerät, außer <html data-theme="hell"> oder "dunkel" ist gesetzt */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme='hell']) {
  color-scheme: dark;
${dk}
  }
}
:root[data-theme='dunkel'] {
  color-scheme: dark;
${dk}
}
/* Weniger Bewegung, wenn das Gerät es wünscht */
@media (prefers-reduced-motion: reduce) {
  :root { --pp-dauer-kurz: 1ms; --pp-dauer: 1ms; }
}
`;
writeFileSync(`${ziel}/tokens.css`, css);
writeFileSync(`${ziel}/tokens.json`, JSON.stringify({
  name: 'papier-petrol', version: '1.1.2', praefix: '--pp-',
  hinweis: 'Gleiche Werte wie tokens.css. "rollen" verweisen auf Farbnamen.',
  farben: { hell, dunkel }, rollen, fest, schattenDunkel: dunkelSchatten
}, null, 2) + '\n');

// ---------- Symbole (24er Raster, nur Striche, Strichstärke kommt aus CSS) ----------
const sym = {
  'pfeil-rechts': 'M5 12h14M13 6l6 6-6 6', 'pfeil-links': 'M19 12H5M11 6l-6 6 6 6',
  'winkel-rechts': 'M9 6l6 6-6 6', 'winkel-links': 'M15 6l-6 6 6 6', 'winkel-unten': 'M6 9l6 6 6-6', 'winkel-oben': 'M6 15l6-6 6 6',
  schliessen: 'M6 6l12 12M18 6L6 18', haken: 'M5 12l5 5 9-10', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  mehr: 'M4.2 12a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M10.7 12a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M17.2 12a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0', suche: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M20 20l-4-4',
  heute: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', uhr: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18',
  kalender: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', tafel: 'M3 4h18v12H3zM12 16v4M8 20h8',
  kacheln: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', planung: 'M5 4h14v17H5zM9 2v4M15 2v4M8 10h8M8 14h5M8 18h7',
  person: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 21c0-4 4-6 8-6s8 2 8 6',
  personen: 'M9 5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5M16 5.5a3 3 0 0 1 0 6M18 14.5c2 .6 3.5 2.3 3.5 5',
  warnung: 'M12 8v5M12 16h.01M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', info: 'M12 11v6M12 7.5h.01M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18',
  stern: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
  sprechblase: 'M4 5h16v11H8l-4 4z', datei: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  klammer: 'M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.5 3.5 0 0 1 5 5L10 17.5a2 2 0 0 1-3-3L14.5 7',
  drucken: 'M7 8V3h10v5M7 17H4v-7h16v7h-3M7 14h10v7H7z', herunterladen: 'M12 4v11M7 10l5 5 5-5M4 20h16', hochladen: 'M12 20V9M7 14l5-5 5 5M4 4h16',
  einstellungen: 'M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6',
  schloss: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', auge: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5',
  'auge-zu': 'M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.9 3.7M6.6 7.6A16 16 0 0 0 2.5 12s3.5 6.5 9.5 6.5a9 9 0 0 0 4.4-1.1M10 10a2.5 2.5 0 0 0 3.5 3.5',
  'trend-hoch': 'M7 17L17 7M9 7h8v8', 'trend-runter': 'M7 7l10 10M17 9v8H9', 'trend-gleich': 'M5 12h14M14 7l5 5-5 5',
  stift: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4', papierkorb: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  start: 'M7 4.5v15l13-7.5z', pause: 'M8 5v14M16 5v14', zuruecksetzen: 'M4 4v6h6M5.5 15a7.5 7.5 0 1 0 1.3-8.3L4 10',
  diagramm: 'M4 20h16M7 16v-4M12 16V7M17 16v-6', glocke: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  filter: 'M4 5h16l-6 7.5V19l-4 2v-8.5z', ordner: 'M3 6h6l2 2h10v11H3z', 'sortieren': 'M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4', 'sort-auf': 'M12 19V5M6 11l6-6 6 6', 'sort-ab': 'M12 5v14M6 13l6 6 6-6', wolke: 'M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5z', 'wolke-aus': 'M3 3l18 18M8.5 7.2A6 6 0 0 1 18 9.5a4 4 0 0 1 1.6 7.3M16 18H7a4.5 4.5 0 0 1-.6-9', vollbild: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'
};
const syms = Object.entries(sym).map(([id, d]) => `<symbol id="${id}" viewBox="0 0 24 24"><path d="${d}"/></symbol>`).join('\n');
writeFileSync(`${ziel}/symbole.svg`, `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${syms}\n</svg>\n`);
writeFileSync(`${ziel}/symbole.js`, `/* Papier und Petrol – Symbole. Fügt die Symbole einmal in die Seite ein (klappt auch ohne Server, file://).
   Benutzung: <svg class="sym" aria-hidden="true"><use href="#haken"/></svg> */
(function () {
  if (document.getElementById('pp-symbole')) return;
  var s = ${JSON.stringify(`<svg xmlns="http://www.w3.org/2000/svg" id="pp-symbole" style="display:none">${syms}</svg>`)};
  var d = document.createElement('div'); d.innerHTML = s;
  (document.body || document.documentElement).prepend(d.firstChild);
})();
`);
writeFileSync(`${ziel}/symbol-namen.txt`, Object.keys(sym).join('\n') + '\n');

// ---------- Kontraste messen (WCAG 2.1) ----------
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const kr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const paare = [
  ['tinte', 'papier', 4.5, 'Haupttext auf Papier'], ['tinte', 'karte', 4.5, 'Haupttext auf Karte'],
  ['leise', 'papier', 4.5, 'Nebentext auf Papier'], ['leise', 'karte', 4.5, 'Nebentext auf Karte'], ['leise', 'petrol-100', 4.5, 'Nebentext auf Akzent-hell'],
  ['berechnet', 'karte', 4.5, 'Berechneter Wert'],
  ['petrol-600', 'karte', 4.5, 'Akzent als Schrift (Links, Zweitknopf-Rand)'], ['petrol-700', 'petrol-50', 4.5, 'Zweitknopf-Schrift auf Akzent-Fläche'],
  ['auf-akzent', 'petrol-600', 4.5, 'Schrift auf Hauptknopf'], ['petrol-600', 'petrol-100', 3, 'Akzent auf Akzent-hell (gewählte Pille, fett)'],
  ['warnung', 'karte', 4.5, 'Warnung als Schrift'], ['warnung', 'warnung-hell', 4.5, 'Warnung auf Warnfläche'],
  ['stern-text', 'karte', 4.5, 'Hinweis-Schrift'], ['stern-text', 'stern-hell', 4.5, 'Hinweis auf Hinweisfläche'],
  ['gut', 'karte', 4.5, 'Positiv als Schrift'], ['gut', 'gut-hell', 4.5, 'Positiv auf Positivfläche'],
  ['petrol-400', 'karte', 3, 'Symbole/Pfeile in Akzent-leise (Grafik, 3:1)'], ['petrol-600', 'papier', 3, 'Fokusring auf Papier (Grafik, 3:1)'],
  ['tinte', 'auswahl', 4.5, 'Text in markierter Zeile'],
  ['feld-rand', 'karte', 3, 'Feldrahmen auf Karte (Grafik, 3:1)'], ['feld-rand', 'papier', 3, 'Feldrahmen auf Papier (Grafik, 3:1)'], ['feld-rand', 'auswahl', 3, 'Feldrahmen in markierter Tabellenzeile'],
  ['feld-rand', 'flaeche-leise', 3, 'Feldrahmen in Tabellen-Kopf/Fläche'],
  ['akzent-symbol:petrol-500', 'karte', 3, 'Interaktive Symbole (Winkel, Listensymbole)'], ['akzent-symbol:petrol-500', 'papier', 3, 'Interaktive Symbole auf Papier'],
  ['leise', 'auswahl', 4.5, 'Nebentext in markierter Zeile'], ['leise', 'flaeche-leise', 4.5, 'Tabellenkopf-Schrift'], ['leise', 'gesperrt', 4.5, 'Text in schreibgeschütztem Feld'],
  ['berechnet', 'auswahl', 4.5, 'Berechneter Wert in markierter Zeile'], ['warnung', 'auswahl', 4.5, 'Warnwert in markierter Zeile'],
  ['petrol-600', 'flaeche-leise', 4.5, 'Akzent-Schrift im Tabellenkopf (Sortierung)'], ['petrol-600', 'petrol-50', 4.5, 'Akzent-Schrift auf Akzent-Fläche'],
  ['auf-akzent', 'petrol-700', 4.5, 'Hauptknopf-Hover'], ['papier', 'tinte', 4.5, 'Hinweisleiste (Papier auf Tinte)'],
  ['tinte', 'taste', 4.5, 'Text auf ruhiger Fläche (Kennzeichen neutral)'], ['leise', 'taste', 4.5, 'Nebentext auf ruhiger Fläche'],
  ['akzent:petrol-600', 'akzent-hell:petrol-100', 4.5, 'Aktive Navigation / gewählte Pille (Schrift)'],
  ['warnung', 'karte', 3, 'Fehler-Feldrahmen (Grafik)']
];
let md = '# Kontrastprüfung Version 1.1.2 (WCAG 2.1)\n\n**Methode:** Kontrastverhältnis nach WCAG 2.1 (relative Leuchtdichte, sRGB), berechnet von `werkzeug/erzeugen.mjs` aus den Token-Werten in `tokens.json`. Geprüft sind die Farbpaare, die in den Bausteinen tatsächlich aufeinandertreffen (Komponente → Vordergrund auf Hintergrund). Schrift braucht 4,5:1 (auch kleine fette Schrift), Grafik mit Bedeutung (Feldrahmen, Symbole, Fokus) 3:1. Halbtransparente Flächen und Schatten sind nicht berechnet.\n\n| Paar | Hell | Dunkel | Ziel |\n|---|---|---|---|\n';
let fehler = 0;
const farbe = (set, n) => set[n.includes(':') ? n.split(':')[1] : n];
for (const [a, b, min, text] of paare) {
  const h = kr(farbe(hell, a), farbe(hell, b)), d = kr(farbe(dunkel, a), farbe(dunkel, b));
  const ok = (x) => (x >= min ? '' : ' ✗');
  if (h < min || d < min) fehler++;
  md += `| ${text} (\`${a}\` auf \`${b}\`) | ${h.toFixed(2).replace('.', ',')}${ok(h)} | ${d.toFixed(2).replace('.', ',')}${ok(d)} | ${String(min).replace('.', ',')} |\n`;
}
md += `\n${fehler ? `**${fehler} Paare unter dem Ziel.**` : `**Alle ${paare.length} Paare erfüllen ihr Ziel, hell und dunkel.**`}\n\nBewusst **unter 3:1** (nur Dekoration, trägt keine Information): \`linie\` und \`linie-fein\` (Trennlinien, Kartenränder; Karten heben sich zusätzlich über Fläche und Schatten ab), \`akzent-rand\` (Hover-Rahmen, Zustand ist zusätzlich über Fläche erkennbar).\n\nDiese Tabelle sagt nur etwas über Farben. Ob eine Seite barrierefrei ist, hängt außerdem von Tastaturbedienung, Beschriftungen, Zoom usw. ab, siehe \`pruefung/bericht-1.1.1.md\`.\n\n`;
writeFileSync(`${ziel}/pruefung/kontraste.md`, md);
console.log(md);
