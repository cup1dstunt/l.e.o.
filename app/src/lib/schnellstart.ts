// Schnellstart ohne Klasse (B3, E254): Interaktiv für Kolleginnen und Kollegen ohne Notenbuch und ohne Klassenliste.
// Ein Raum ohne Klasse: Titel frei, Namen aus einer eingefügten Liste (Standard) oder anonym. Nichts landet in einer Klasse.
// Der Raum liegt als eigener Lernstoff in den Einstellungen (`schnellstart`), nicht unter `kurse`, und taucht in keiner Klassenliste auf.
import { APP_NAME } from './edition.ts';
import { kursAnlegen } from './import.ts';
import { kurznameIn } from './hilfen.ts';
import type { Einstellungen, Kurs, KurznameArt, Lernstoff, Schueler } from './typen.ts';

export const SCHNELL_ID = 'schnellstart';
export const SCHNELL_TITEL = APP_NAME === 'L.E.O.' ? 'Interaktiv' : APP_NAME; // steht an der Tafel und auf den Handys
export const SCHNELL_MAX_NAMEN = 60; // wie die Raumgröße im Briefkasten (namensliste)

/** Einstellungen-Eintrag: lazily angelegt, damit alte Daten unberührt bleiben. */
export function schnellstartHolen(e: Pick<Einstellungen, 'schnellstart'>): NonNullable<Einstellungen['schnellstart']> {
  e.schnellstart ??= { titel: '', lernstoff: { text: '', hausaufgabe: '' } };
  return e.schnellstart;
}

/** Hilfs-Klasse nur für den Raum (fach = Titel, keine Schüler, nie in `kurse`). */
export function schnellKurs(titel: string): Kurs {
  const t = titel.trim().slice(0, 80) || SCHNELL_TITEL;
  return kursAnlegen(SCHNELL_ID, { name: t, fach: t, klasse: '', profil: 'OSZ' });
}

/** Eine Zeile je Person: „Anna Muster“ oder „Muster, Anna“. Doppelte, Leerzeilen und Aufzählungszeichen fallen weg. */
export function namenAusText(text: string): Schueler[] {
  const sauber = (s: string) => s.replace(/^[\s\-–*•\d.)]+(?=\p{L})/u, '').replace(/\s+/g, ' ').trim();
  const gesehen = new Set<string>();
  const aus: Schueler[] = [];
  for (const zeile of text.split(/\r?\n|;/)) {
    const z = sauber(zeile);
    if (!z) continue;
    let vor: string, nach: string;
    if (z.includes(',')) { const [n, ...v] = z.split(','); nach = sauber(n); vor = sauber(v.join(' ')); }
    else { const w = z.split(' '); vor = w[0]; nach = w.slice(1).join(' '); }
    if (!vor) { vor = nach; nach = ''; }
    const schluessel = `${vor} ${nach}`.toLowerCase();
    if (gesehen.has(schluessel)) continue;
    gesehen.add(schluessel);
    aus.push({ id: `sn${aus.length + 1}`, vorname: vor, nachname: nach, geburt: '', geschlecht: 'd', mailDienst: '' });
    if (aus.length >= SCHNELL_MAX_NAMEN) break;
  }
  return aus;
}

/** Namen für den Raum: dieselbe Kurzform wie in der Live-Stunde („Anna M.“), bei gleichen Kurznamen mit mehr Buchstaben. */
export function raumNamen(text: string, art: KurznameArt = 'vorname'): { sid: string; name: string }[] {
  const liste = namenAusText(text);
  const kn = kurznameIn(liste, art);
  return liste.map((s) => ({ sid: s.id, name: kn(s) }));
}

/** Rückweg: die Namen eines laufenden Raums als Text (Nachzügler ergänzen nach Neuladen). */
export const namenAlsText = (namen: { name: string }[]) => namen.map((n) => n.name).join('\n');

export const istSchnellRaum = (l: Lernstoff | undefined, e: Pick<Einstellungen, 'schnellstart'>) => !!l && l === e.schnellstart?.lernstoff;
