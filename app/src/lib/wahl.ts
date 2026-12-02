// Geheime Wahl mit Stimmzettel-Codes (Klassensprecherwahl, Stufe 4 von Mitmachen, E179). Nur auf der Seite Klassenleitung.
// Ablauf: Codes ausdrucken und ausschneiden, jede Person zieht einen Zettel aus dem Becher. L.E.O. weiß nicht, wer welchen
// Zettel hat. Mit dem Code (QR-Code oder abtippen) wählt man am Handy, eine Stimme je Wahlgang. Ohne Handy: Papierstimme,
// die Wahlleitung tippt sie mit dem Code nach. Der Server zählt nur und zeigt die Zahlen erst nach dem Schließen.
// Reine Funktionen, getestet in tests/wahl.test.ts. Handy-Seite: static/w/index.html. Server: abgleich/server.mjs (wahl/…).
import type { Wahl, WahlGang } from './typen.ts';

/** Ohne Zeichen, die man verwechselt (0/O, 1/I/L). */
export const CODE_ZEICHEN = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const AEMTER = ['Klassensprecher:in', 'Stellvertretung'];

/** Code wie auf dem Stimmzettel: XXX-XXX. */
export function codesErzeugen(n: number, zufall: (max: number) => number = zufallsZahl): string[] {
  const out = new Set<string>();
  while (out.size < n) {
    let c = '';
    for (let i = 0; i < 6; i++) c += CODE_ZEICHEN[zufall(CODE_ZEICHEN.length)];
    out.add(`${c.slice(0, 3)}-${c.slice(3)}`);
  }
  return [...out];
}
function zufallsZahl(max: number): number {
  const a = new Uint32Array(1);
  // Gleichverteilt: Werte oberhalb des letzten vollen Vielfachen verwerfen
  const grenze = Math.floor(0x100000000 / max) * max;
  do crypto.getRandomValues(a); while (a[0] >= grenze);
  return a[0] % max;
}

export const codeNorm = (c: string) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Hash, den der Server bekommt (wie wahlHash in abgleich/server.mjs). Die Codes selbst gehen nie an den Server. */
export async function codeHash(id: string, code: string): Promise<string> {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`leo-wahl|${id}|${codeNorm(code)}`));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Link für einen Stimmzettel (Code hinter #, erreicht den Server so nicht im Protokoll) und Kurzadresse zum Abtippen. */
export const wahlLink = (basis: string, id: string, code?: string) => `${basis.replace(/\/+$/, '')}/w/#${id}${code ? '.' + codeNorm(code) : ''}`;
export const wahlAdresse = (basis: string) => `${basis.replace(/^https?:\/\//, '').replace(/\/+$/, '')}/w`;

/** Wie viele Stimmzettel: Klassenliste plus zwei Ersatz (falsch abgetippt, Nachzügler). */
export const zettelAnzahl = (schueler: number) => Math.min(80, Math.max(4, schueler + 2));

export interface Auswertung {
  reihe: { name: string; stimmen: number }[]; // absteigend
  gueltig: number; // Stimmen für Kandidaten (ohne Enthaltung)
  enthaltung: number;
  noetig: number; // absolute Mehrheit der gültigen Stimmen
  gewaehlt?: string; // eindeutig gewählt
  stichwahl?: string[]; // keine absolute Mehrheit (1. Wahlgang) oder Gleichstand
  los?: string[]; // Gleichstand in der Stichwahl: Losentscheid durch die Wahlleitung
}

/**
 * Auswertung eines Wahlgangs. Regel (Vorschlag, mit der Schule abzustimmen, FRAGEN_SCHULE):
 * 1. Wahlgang: gewählt ist, wer mehr als die Hälfte der gültigen Stimmen hat (Enthaltungen zählen nicht). Sonst Stichwahl
 *    zwischen den beiden Ersten (bei Gleichstand auf Platz 2 alle mit diesen Stimmen).
 * Stichwahl (ab 2. Wahlgang): die meisten Stimmen. Gleichstand → Los.
 * Ein einziger Kandidat: gewählt mit mehr Ja-Stimmen als Enthaltungen wäre eine andere Wahlart; hier gilt: Mehrheit der
 * gültigen Stimmen, also gewählt, sobald jemand für ihn stimmt.
 */
export function auswerten(gang: Pick<WahlGang, 'nr' | 'kandidaten' | 'stimmen' | 'enthaltung'>, stichwahl = gang.nr > 1): Auswertung {
  const st = gang.stimmen ?? gang.kandidaten.map(() => 0);
  const reihe = gang.kandidaten.map((name, i) => ({ name, stimmen: st[i] ?? 0 })).sort((a, b) => b.stimmen - a.stimmen || a.name.localeCompare(b.name, 'de'));
  const gueltig = reihe.reduce((a, x) => a + x.stimmen, 0);
  const noetig = Math.floor(gueltig / 2) + 1;
  const out: Auswertung = { reihe, gueltig, enthaltung: gang.enthaltung ?? 0, noetig };
  if (!gueltig) return out;
  const erste = reihe.filter((x) => x.stimmen === reihe[0].stimmen);
  if (stichwahl) {
    if (erste.length === 1) out.gewaehlt = erste[0].name;
    else out.los = erste.map((x) => x.name);
    return out;
  }
  if (erste.length === 1 && erste[0].stimmen >= noetig) { out.gewaehlt = erste[0].name; return out; }
  if (erste.length > 1) { out.stichwahl = erste.map((x) => x.name); return out; }
  const zweite = reihe.filter((x) => x !== erste[0] && x.stimmen === reihe[1]?.stimmen && x.stimmen > 0);
  out.stichwahl = [erste[0].name, ...zweite.map((x) => x.name)];
  if (out.stichwahl.length < 2) { delete out.stichwahl; out.gewaehlt = erste[0].name; }
  return out;
}

/** Protokoll zum Ausdrucken oder Kopieren: Wahlgänge mit Stimmen, Ergebnis. Ohne Codes. */
export function protokoll(w: Wahl, datum = new Date(w.erstellt)): string {
  const z: string[] = [`Wahlprotokoll ${w.amt}, Klasse ${w.klasse}`, `Datum: ${datum.toLocaleDateString('de-DE')}`, `Stimmzettel ausgegeben: ${w.codes.length}`, ''];
  for (const g of w.gaenge) {
    if (!g.stimmen) continue;
    const a = auswerten(g);
    z.push(`${g.nr}. Wahlgang${g.nr > 1 ? ' (Stichwahl)' : ''}: ${g.abgegeben ?? a.gueltig + a.enthaltung} Stimmen abgegeben, davon ${a.enthaltung} Enthaltung(en)`);
    for (const r of a.reihe) z.push(`  ${r.name}: ${r.stimmen}`);
    if (g.nr === 1 && !a.gewaehlt) z.push(`  Keine absolute Mehrheit (${a.noetig} nötig).`);
    if (a.los) z.push(`  Gleichstand: Losentscheid.`);
    z.push('');
  }
  z.push(`Gewählt: ${w.gewaehlt ?? 'noch offen'}`, '', 'Wahlleitung: ____________________   Unterschrift: ____________________');
  return z.join('\n');
}

/** Name für den Wahlzettel: „Vorname Nachname“, bei Kurznamen-Einstellung wie in der Klasse. */
export const kandidatName = (s: { vorname: string; nachname: string }) => `${s.vorname} ${s.nachname}`.trim();
