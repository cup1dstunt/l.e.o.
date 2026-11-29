// Versionsnummer zum Nennen beim Testen (E133). Die Werte setzt vite.config.ts beim Bauen ein.
declare const __LEO_VERSION__: string;
declare const __LEO_COMMIT__: string;
declare const __LEO_DATUM__: string;

const v = typeof __LEO_VERSION__ === 'string' ? __LEO_VERSION__ : 'dev';
const c = typeof __LEO_COMMIT__ === 'string' ? __LEO_COMMIT__ : '';
const d = typeof __LEO_DATUM__ === 'string' ? __LEO_DATUM__ : '';

export const version = v;
/** z. B. „0.6.143 · a1b2c3d · gebaut am 29.11.2026“ */
export const versionLang = [
  `Version ${v}`,
  c,
  d ? `gebaut am ${d.split('-').reverse().join('.')}` : ''
].filter(Boolean).join(' · ');
