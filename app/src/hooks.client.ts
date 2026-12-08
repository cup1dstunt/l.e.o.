// Programmfehler beim Laden einer Seite ins Fehlerprotokoll (EF2); die Fehlerseite zeigt dann +error.svelte.
import type { HandleClientError } from '@sveltejs/kit';
import { fehlerMerken } from '$lib/fehlerprotokoll';
import { version } from '$lib/version';

export const handleError: HandleClientError = ({ error, status }) => {
  if (status === 404) return { message: 'Seite nicht gefunden' };
  const e = fehlerMerken(error, location.pathname, version);
  return { message: e?.meldung ?? 'Unbekannter Fehler' };
};
