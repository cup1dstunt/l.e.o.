import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

// Versionsnummer (E135): Haupt- und Nebenversion stehen in package.json und werden von Hand erhöht,
// die dritte Stelle ist die fortlaufende Build-Nummer aus GitHub (LEO_BUILD). Lokal steht dort „dev“.
const paket = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const [haupt, neben] = String(paket.version).split('.');
const build = (process.env.LEO_BUILD ?? '').trim();
const leoVersion = `${haupt}.${neben}.${build || 'dev'}`;
const leoCommit = (process.env.LEO_COMMIT ?? '').trim().slice(0, 7);
// Ausgabe (B4, E263): LEO_EDITION=live baut „Leo Live“
const edition = process.env.LEO_EDITION === 'live' ? 'live' : '';
const leoDatum = new Date().toISOString().slice(0, 10);

// design/tokens.css liegt eine Ebene höher und ist die Quelle der Farben (E48)
// /abgleich/ geht wie im nginx an den Abgleich-Dienst (F4)
// /WebUntis/ wird beim Entwickeln wie im nginx an das WebUntis der Schule durchgereicht (V11)
const untis = process.env.UNTIS_SERVER ?? 'osz-lus.webuntis.com';
export default defineConfig({
  plugins: [
    sveltekit(),
    {
      // E320: Auch indirekte Importe prüfen, unabhängig von Route und Chunknamen.
      name: 'live-ohne-klausurauswertung',
      apply: (_, env) => edition === 'live' && env.command === 'build' && !env.isSsrBuild,
      generateBundle(_, bundle) {
        for (const chunk of Object.values(bundle)) {
          if (chunk.type !== 'chunk') continue;
          for (const [id, modul] of Object.entries(chunk.modules)) {
            if (modul.renderedLength && /\/src\/lib\/(klausur|auswertung|notentabelle)\.ts$/.test(id)) {
              this.error(`Leo Live enthält Code aus ${id} in ${chunk.fileName}`);
            }
          }
        }
      }
    }
  ],
  define: {
    __LEO_EDITION__: JSON.stringify(edition),
    __LEO_VERSION__: JSON.stringify(leoVersion),
    __LEO_COMMIT__: JSON.stringify(leoCommit),
    __LEO_DATUM__: JSON.stringify(leoDatum)
  },
  server: {
    fs: { allow: ['..'] },
    proxy: {
      '/WebUntis': { target: `https://${untis}`, changeOrigin: true, cookieDomainRewrite: '', secure: true },
      // Abgleich-Dienst (F4) beim Entwickeln: node abgleich/server.mjs
      // Berliner Schulferien (E130), wie im nginx
      '/ferien': { target: 'https://openholidaysapi.org', changeOrigin: true, secure: true, rewrite: (p) => p.replace(/^\/ferien/, '') },
      '/abgleich': { target: `http://127.0.0.1:${process.env.ABGLEICH_PORT ?? 8129}` }
    }
  }
});
