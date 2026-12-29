import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

// Schul-Briefkasten (E259): die Adresse des OSZ ist fest erlaubt (lib/briefkasten.ts). Weitere Herkünfte beim Bauen
// mit LEO_BRIEFKASTEN_CSP (mit Leerzeichen oder Komma getrennt), etwa für eine andere Schule oder einen Test.
const mehrBriefkaesten = (process.env.LEO_BRIEFKASTEN_CSP ?? '').split(/[\s,]+/).filter(Boolean);

// Name und Symbole in app.html je Ausgabe (B4, E263)
const live = process.env.LEO_EDITION === 'live';
process.env.PUBLIC_LEO_NAME = live ? 'Leo Live' : 'L.E.O.';
process.env.PUBLIC_LEO_ORDNER = live ? 'live/' : '';

/** @type {import('@sveltejs/kit').Config} */
export default {
  preprocess: vitePreprocess(),
  kit: {
    // E320: Gesperrte Seiten gar nicht erst als Live-Routen ausliefern.
    files: { routes: live ? 'src/routes-live' : 'src/routes' },
    // Reine Browser-App: alle Seiten werden im Gerät gerendert, der Server liefert nur Dateien aus.
    // LEO_AUSGABE: eigener Ordner für den Test-Build mit Testhaken (npm run zweigeraete), damit build/ unberührt bleibt
    adapter: adapter({ fallback: 'index.html', pages: process.env.LEO_AUSGABE ?? 'build', assets: process.env.LEO_AUSGABE ?? 'build' }),
    // EF1: alle 5 Minuten nachsehen, ob eine neue Version auf dem Server liegt; der nächste Seitenwechsel lädt sie dann ganz
    version: { pollInterval: 5 * 60_000 },
    // T07 (E193): Content-Security-Policy. Eigentlicher Schutz des Abgleich-Schlüssels im sessionStorage gegen eingeschleustes
    // Skript: nur eigene Skripte (SvelteKit trägt die Prüfsumme seines Startskripts selbst ein), keine fremden Server außer
    // den Berliner Ferien (OpenHolidays). blob: für Material-Vorschau, PDF-Anzeige und Downloads. frame-ancestors setzt nginx.
    csp: {
      mode: 'hash',
      directives: {
        'default-src': ['self'],
        'script-src': ['self', 'wasm-unsafe-eval'],
        'style-src': ['self', 'unsafe-inline'],
        'img-src': ['self', 'data:', 'blob:'],
        'font-src': ['self', 'data:'],
        'connect-src': ['self', 'https://openholidaysapi.org', 'https://leolivehandshake.osz-lus.de', ...mehrBriefkaesten],
        'worker-src': ['self', 'blob:'],
        'frame-src': ['self', 'blob:'],
        'media-src': ['self', 'blob:'],
        'manifest-src': ['self'],
        'object-src': ['none'],
        'base-uri': ['self'],
        'form-action': ['self']
      }
    }
  }
};
