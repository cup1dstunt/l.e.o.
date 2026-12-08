// Fehlerprotokoll im Gerät (EF2): die letzten 20 Programmfehler mit Zeit, Seite und Meldung, nie Daten oder Namen.
// Ansehen: Mehr › Daten und Geräte › „Fehlerprotokoll kopieren“ bzw. localStorage „leo-fehler“.
export interface Fehlereintrag { zeit: string; pfad: string; meldung: string; version: string }
const SCHLUESSEL = 'leo-fehler';
const MAX = 20;

/** Meldung kürzen und Namen-artige Inhalte vermeiden: nur die erste Zeile, höchstens 200 Zeichen, Anführungszeichen-Inhalte raus. */
export function meldungKuerzen(e: unknown): string {
  const roh = e instanceof Error ? `${e.name}: ${e.message}` : typeof e === 'string' ? e : (() => { try { return JSON.stringify(e); } catch { return String(e); } })();
  return (roh ?? '').split('\n')[0].replace(/(["'„“»«])[^"'„“»«]{1,80}\1/g, '$1…$1').slice(0, 200);
}

export function fehlerMerken(e: unknown, pfad: string, version: string, speicher: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage): Fehlereintrag | undefined {
  const eintrag: Fehlereintrag = { zeit: new Date().toISOString(), pfad: pfad.split('?')[0], meldung: meldungKuerzen(e), version };
  try {
    const alt = JSON.parse(speicher?.getItem(SCHLUESSEL) ?? '[]') as Fehlereintrag[];
    const letzter = alt[alt.length - 1];
    // gleiche Meldung an gleicher Stelle innerhalb von 10 s nur einmal (Schleifen füllen sonst das Protokoll)
    if (letzter && letzter.meldung === eintrag.meldung && letzter.pfad === eintrag.pfad && Date.parse(eintrag.zeit) - Date.parse(letzter.zeit) < 10_000) return letzter;
    speicher?.setItem(SCHLUESSEL, JSON.stringify([...alt, eintrag].slice(-MAX)));
  } catch { /* privat/voll: nur Protokoll */ }
  return eintrag;
}

export function fehlerListe(speicher: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Fehlereintrag[] {
  try { return JSON.parse(speicher?.getItem(SCHLUESSEL) ?? '[]'); } catch { return []; }
}

export const fehlerText = (liste: Fehlereintrag[]) => liste.map((f) => `${f.zeit} ${f.version} ${f.pfad}: ${f.meldung}`).join('\n');
