import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
export default {
  preprocess: vitePreprocess(),
  kit: {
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
        'connect-src': ['self', 'https://openholidaysapi.org'],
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
