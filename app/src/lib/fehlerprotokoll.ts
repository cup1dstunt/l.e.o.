import { geraeteKey } from './edition.ts';
// Fehlerprotokoll im Gerät (EF2): die letzten 20 Programmfehler mit Zeit, Seite und Meldung, nie Daten oder Namen.
// Ansehen: Mehr › Hilfe › Fehlerprotokoll bzw. localStorage „leo-fehler“.
export interface Fehlereintrag { zeit: string; pfad: string; meldung: string; version: string }
const SCHLUESSEL = geraeteKey('leo-fehler');
const MAX = 20;

// Feste Teile der Adressen (Ordner unter routes/). Alles andere ist eine Kennung und wird zu „:id“: Schüler ohne LUSD-Code
// heißen „x-<klasse>-<nachname>-<vorname>“, der Name stünde sonst im Protokoll (E257). Neue Seite: hier ergänzen, der Test prüft es.
export const FESTE_TEILE = new Set(['abgaben', 'anmeldungen', 'anwesenheit', 'archiv', 'auswertung', 'einzelnote', 'ewh', 'gespraech', 'geschichte', 'gruppen', 'gruppenarbeit', 'halbjahr', 'hilfe', 'import', 'lernkarte',
  'interaktiv', 'kalender', 'kannliste', 'klassen', 'klassenleitung', 'klausur', 'konferenz', 'kurs', 'mehr', 'methoden', 'muendlich', 'nachschreiben', 'notenstand',
  'planung', 'schnellstart', 'schreibtrainer', 'schueler', 'sitzplan', 'sprechkarten', 'stunde', 'stundenplan', 'tafel', 'test', 'vertretung', 'webuntis', 'woche']);

/** Seitenpfad ohne Kennungen: „/schueler/x-bka-muster-anna?kurs=k1“ → „/schueler/:id“. */
export const pfadMuster = (pfad: string) => pfad.split(/[?#]/)[0].split('/').map((t) => (!t || t === ':id' || FESTE_TEILE.has(t) ? t : ':id')).join('/');

/** Meldung kürzen und Namen-artige Inhalte vermeiden: nur die erste Zeile, höchstens 200 Zeichen, Anführungszeichen-Inhalte raus. */
export function meldungKuerzen(e: unknown): string {
  const roh = e instanceof Error ? `${e.name}: ${e.message}` : typeof e === 'string' ? e : (() => { try { return JSON.stringify(e); } catch { return String(e); } })();
  return (roh ?? '').split('\n')[0].replace(/(["'`„“»«])[^"'`„“»«]{1,80}\1/g, '$1…$1').slice(0, 200);
}

export function fehlerMerken(e: unknown, pfad: string, version: string, speicher: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage): Fehlereintrag | undefined {
  const eintrag: Fehlereintrag = { zeit: new Date().toISOString(), pfad: pfadMuster(pfad), meldung: meldungKuerzen(e), version };
  try {
    const alt = fehlerListe(speicher);
    const letzter = alt[alt.length - 1];
    // gleiche Meldung an gleicher Stelle innerhalb von 10 s nur einmal (Schleifen füllen sonst das Protokoll)
    if (letzter && letzter.meldung === eintrag.meldung && letzter.pfad === eintrag.pfad && Date.parse(eintrag.zeit) - Date.parse(letzter.zeit) < 10_000) return letzter;
    speicher?.setItem(SCHLUESSEL, JSON.stringify([...alt, eintrag].slice(-MAX)));
  } catch { /* privat/voll: nur Protokoll */ }
  return eintrag;
}

export function fehlerListe(speicher: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Fehlereintrag[] {
  // Einträge aus älteren Versionen hatten noch den vollen Pfad
  try { return (JSON.parse(speicher?.getItem(SCHLUESSEL) ?? '[]') as Fehlereintrag[]).map((f) => ({ ...f, pfad: pfadMuster(f.pfad ?? '') })); } catch { return []; }
}

export const fehlerText = (liste: Fehlereintrag[]) => liste.map((f) => `${f.zeit} ${f.version} ${f.pfad}: ${f.meldung}`).join('\n');
