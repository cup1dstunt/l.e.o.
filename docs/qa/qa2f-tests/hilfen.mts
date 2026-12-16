// QA 2F: eigene Hilfen (feste Uhr, Zustandsvergleich, WebUntis-Paketvarianten).
// Keine Vergleichs-, Normalisierungs- oder Zuordnungsfunktion der App fuer Erwartungen.
import { kopie, bestand, personFakten, alleFakten, standardPaket, WEB_OPT } from './welt.mts';
export * from './welt.mts';

const ECHTE_ZEIT = Date;
let festeZeit = new ECHTE_ZEIT('2026-11-13T13:00:00+01:00').getTime();

class TestUhr extends ECHTE_ZEIT {
  constructor(...args: any[]) {
    if (args.length === 0) super(festeZeit);
    else if (args.length === 1) super(args[0] as any);
    else super(args[0] as any, args[1] as any, (args[2] ?? 1) as any, (args[3] ?? 0) as any, (args[4] ?? 0) as any, (args[5] ?? 0) as any, (args[6] ?? 0) as any);
  }
  static now() { return festeZeit; }
}
export function uhr(iso: string) {
  const neu = ECHTE_ZEIT.parse(iso);
  if (!Number.isFinite(neu)) throw new Error('Ungültige Uhrzeit: ' + iso);
  festeZeit = neu;
}
export function uhrEin() { (globalThis as any).Date = TestUhr; }
export function uhrAus() { (globalThis as any).Date = ECHTE_ZEIT; }

export const zustand = (d: unknown) => JSON.stringify(d);

export function diffZustand(soll: any, ist: any, pfad = '', out: string[] = [], max = 30): string[] {
  if (out.length >= max) return out;
  if (soll === ist) return out;
  if (typeof soll !== 'object' || typeof ist !== 'object' || soll === null || ist === null) {
    out.push(`${pfad || '(wurzel)'}: soll=${JSON.stringify(soll)} ist=${JSON.stringify(ist)}`);
    return out;
  }
  if (Array.isArray(soll) || Array.isArray(ist)) {
    if (!Array.isArray(soll) || !Array.isArray(ist)) { out.push(`${pfad}: Array-Form verschieden`); return out; }
    if (soll.length !== ist.length) out.push(`${pfad}.laenge: soll=${soll.length} ist=${ist.length}`);
    for (let i = 0; i < Math.max(soll.length, ist.length); i++) diffZustand(soll[i], ist[i], `${pfad}[${i}]`, out, max);
    return out;
  }
  const keys = new Set([...Object.keys(soll), ...Object.keys(ist)]);
  for (const k of keys) diffZustand(soll[k], ist[k], pfad ? `${pfad}.${k}` : k, out, max);
  return out;
}

export function kurz(x: unknown, max = 480): string {
  let s: string;
  try { s = typeof x === 'string' ? x : JSON.stringify(x); } catch { s = String(x); }
  if (s === undefined) s = String(x);
  return s.length > max ? s.slice(0, max) + '...' : s;
}

export function fehlerText(e: unknown): string {
  return e instanceof Error ? `${e.constructor?.name ?? e.name}: ${e.message}` : String(e);
}

/** Erwarteter fachlicher Stopp: Fehlertext und Fehlerart getrennt festhalten. */
export function versuch(fn: () => any): { ok: boolean; text: string; art: string; wert?: any } {
  try { return { ok: true, text: '', art: '', wert: fn() }; }
  catch (e) { return { ok: false, text: fehlerText(e), art: e instanceof Error ? (e.constructor?.name ?? e.name) : typeof e }; }
}

export async function versuchAsync(fn: () => Promise<any>): Promise<{ ok: boolean; text: string; art: string; wert?: any }> {
  try { return { ok: true, text: '', art: '', wert: await fn() }; }
  catch (e) { return { ok: false, text: fehlerText(e), art: e instanceof Error ? (e.constructor?.name ?? e.name) : typeof e }; }
}

/** Vollstaendiger fachlicher Vergleich zweier Kopien: Zaehler, Personen, Kurse, Einstellungen. */
export function vergleich(d1: any, d2: any) {
  const diffs = diffZustand(JSON.parse(zustand(d1)), JSON.parse(zustand(d2)), '', [], 12);
  return {
    gleich: diffs.length === 0,
    diffs,
    bestand1: bestand(d1),
    bestand2: bestand(d2)
  };
}

/** Erwartungshilfe: alle Personen einzeln als Fakten (fuer Erfolgspruefung). */
export function fakten(d: any, ids: string[]) {
  return Object.fromEntries(ids.map((id) => [id, personFakten(d, id)]));
}

export function allePersonenFakten(d: any) { return alleFakten(d); }

/** Standardpaket + Variante ohne das Original zu veraendern. */
export function paketVariante(d: any, mod: (p: any) => void, opt: any = {}) {
  const p = standardPaket(d, opt);
  mod(p);
  return p;
}

export { kopie };
