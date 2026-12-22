// Schul-Briefkasten ohne Konto (B1, E258): Adresse und Schulcode, die eine Lehrkraft einmal einträgt.
// Ist beides gesetzt, laufen neue Mitmach-Runden dort statt auf dem eigenen Server des Abgleichs.

/** Adresse des OSZ. Sie steht auch in der CSP der App (svelte.config.js); andere Adressen sperrt der Browser. */
export const BRIEFKASTEN_STANDARD = 'https://leolivehandshake.osz-lus.de';
export interface Briefkasten { adresse: string; code: string }

/** Eingetippte Adresse auf die Herkunft bringen: „leolive….de/m/“ → „https://leolive….de“. http nur für diesen Rechner. */
export function adresseNormal(text: string): string | null {
  const t = text.trim();
  if (!t) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : 'https://' + t);
    const hier = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    if (u.username || u.password || !(u.protocol === 'https:' || (u.protocol === 'http:' && hier))) return null;
    return u.origin;
  } catch { return null; }
}

export function briefkastenVon(e: { briefkasten?: Briefkasten }): Briefkasten | undefined {
  const b = e.briefkasten;
  return b?.adresse && b.code ? b : undefined;
}

/** Wohin geht eine neue Runde? Briefkasten, wenn eingetragen, sonst die übergebene eigene Adresse. */
export function mitZiel(e: { briefkasten?: Briefkasten }, eigene: string): { basis: string; bk?: true } {
  const b = briefkastenVon(e);
  return b ? { basis: b.adresse, bk: true } : { basis: eigene };
}
