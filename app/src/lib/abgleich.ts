import { LIVE } from './edition.ts';
// Fundament F4 (docs/FUNDAMENT.md, E103): Abgleich zwischen Geräten über den Dienst auf dem Unraid.
// Hier steht nur, was ohne Browser prüfbar ist: Entscheidungsregeln, Zusammenführen einer Klasse, Aufrufe an den Dienst.
// Speichern und Einspielen macht speicher.svelte.ts.
import type { GeheimSatz, Tresor } from './tresor.ts';
import type { Kurs } from './typen.ts';
import { konfliktGrund } from './konflikte.ts';
import type { KonfliktSammler } from './konflikte.ts';

/** Ein Datensatz, wie er zwischen Gerät und Dienst wandert. Inhalt immer verschlüsselt. */
export interface FernSatz {
  art: string;
  id: string;
  geaendert: string;
  geloescht?: true;
  satz?: GeheimSatz;
  rev?: number;
}

/** Vergleichbarer Stand für `entscheiden`: `inhalt` ist eine Kennung des Inhalts (z. B. `iv|geheim`), bei Löschung leer. */
export interface VergleichsStand {
  geaendert: string;
  geloescht?: boolean;
  inhalt?: string;
  satz?: { iv?: string; geheim?: string }; // verschlüsselter Satz (FernSatz.satz)
  iv?: string; // oder ein lokaler verschlüsselter Satz (GeheimSatz)
  geheim?: string;
}
const standInhalt = (x?: VergleichsStand): string | undefined => {
  if (!x) return undefined;
  if (x.inhalt !== undefined) return x.inhalt;
  if (x.satz?.iv && x.satz?.geheim) return `${x.satz.iv}|${x.satz.geheim}`;
  if (x.iv && x.geheim) return `${x.iv}|${x.geheim}`;
  return undefined;
};

/** Was mit einem Datensatz vom Server passiert.
 *  - übernehmen: Server-Stand gilt
 *  - behalten: eigener, noch nicht gesendeter Stand ist neuer und wird gesendet
 *  - mischen: beide geändert, Klasse/Person → Zellen bzw. Felder zusammenführen
 *  - nichts: derselbe Stand (z. B. eigene Änderung kommt zurück) */
export function entscheiden(art: string, fern: VergleichsStand, lokal: VergleichsStand | undefined, ausstehend: boolean): 'uebernehmen' | 'behalten' | 'mischen' | 'nichts' {
  const fernGeloescht = !!fern.geloescht;
  const lokalGeloescht = !!lokal?.geloescht;
  const fernInhalt = standInhalt(fern);
  const lokalInhalt = standInhalt(lokal);
  if (lokal && lokal.geaendert === fern.geaendert) {
    if (fernGeloescht !== lokalGeloescht) {
      // Gleicher Zeitstempel, aber Löschung gegen Bearbeitung: Löschung gewinnt (unten).
    } else if (fernGeloescht) {
      return 'nichts'; // zwei gleich alte Tombstones
    } else if (fernInhalt !== undefined && lokalInhalt !== undefined && fernInhalt === lokalInhalt) {
      return 'nichts'; // gleicher Zeitstempel und nachweislich gleicher Inhalt
    }
    // Gleicher Zeitstempel mit anderem Inhalt: nicht pauschal „nichts“, sondern wie unten entscheiden.
  }
  if (!ausstehend || !lokal) return 'uebernehmen';
  // D-06: Eine Löschung gewinnt gegen eine Bearbeitung, in beide Richtungen und unabhängig vom Zeitstempel.
  // Ein Tombstone darf nicht durch eine gleichzeitige Bearbeitung still wiederbelebt oder verworfen werden.
  if (fernGeloescht && !lokalGeloescht) return 'uebernehmen';
  if (lokalGeloescht && !fernGeloescht) return 'behalten';
  if (fernGeloescht && lokalGeloescht) return fern.geaendert > lokal.geaendert ? 'uebernehmen' : 'behalten';
  if ((art === 'kurse' || art === 'schueler') && !fern.geloescht && !lokal.geloescht) return 'mischen';
  if (fern.geaendert > lokal.geaendert) return 'uebernehmen';
  if (fern.geaendert < lokal.geaendert) return 'behalten';
  // Gleicher Zeitstempel, unterschiedlicher Inhalt, kein Feldmischen: Der lokale ausstehende Stand bleibt
  // erhalten und wird gesendet; der Dienst nimmt ihn bei Gleichstand an und hebt den gespeicherten Zeitstempel.
  return 'behalten';
}

const gleichJ = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);

/** Dreiwege-Entscheidung für einen Wert: wer ihn seit dem gemeinsamen Stand geändert hat, gewinnt; beide: der neuere.
 *  Löschen gewinnt gegen Bearbeiten; die verworfene Fassung wird über `konflikt` gemeldet, statt still zu verschwinden. */
function wahl<T>(basis: T | undefined, lokal: T | undefined, fern: T | undefined, fernNeuer: boolean, mitBasis: boolean,
  konflikt?: (verworfen: T | undefined, behalten: T | undefined) => void): T | undefined {
  if (mitBasis) {
    if (gleichJ(lokal, basis)) return fern;
    if (gleichJ(fern, basis)) return lokal;
    if (gleichJ(lokal, fern)) return lokal;
    // D-06: Hat der gemeinsame Stand einen Wert und eine Seite hat ihn entfernt, gewinnt die Löschung.
    // (Fehlt der Schlüssel schon in der Basis, ist das Fehlen auf einer Seite kein Löschen, sondern ein neues Feld.)
    const loeschungGewinnt = basis !== undefined && (lokal === undefined || fern === undefined);
    const sieger = loeschungGewinnt ? undefined : (fernNeuer ? fern : lokal);
    const verlierer = gleichJ(sieger, lokal) ? fern : lokal;
    if (konflikt && !gleichJ(sieger, verlierer)) konflikt(verlierer, sieger);
    return sieger;
  }
  if (fern === undefined || lokal === undefined) return lokal ?? fern; // ohne gemeinsamen Stand: lieber ein Eintrag zu viel als einer verloren
  if (gleichJ(lokal, fern)) return lokal;
  const sieger = fernNeuer ? fern : lokal;
  const verlierer = fernNeuer ? lokal : fern;
  if (konflikt) konflikt(verlierer, sieger);
  return sieger;
}

function mischenNachSchluessel<T>(b: Record<string, T> | undefined, l: Record<string, T> = {}, f: Record<string, T> = {}, fernNeuer: boolean,
  sammle?: (key: string, verworfen: T | undefined, behalten: T | undefined) => void): Record<string, T> {
  const out: Record<string, T> = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(f), ...Object.keys(b ?? {})])) {
    const w = wahl(b?.[k], l[k], f[k], fernNeuer, !!b, sammle ? (v, h) => sammle(k, v, h) : undefined);
    if (w !== undefined) out[k] = w;
  }
  return out;
}

function mischenListe<T>(b: T[] | undefined, l: T[], f: T[], id: (x: T) => string, fernNeuer: boolean,
  sammle?: (key: string, verworfen: T | undefined, behalten: T | undefined) => void): T[] {
  const nb = new Map((b ?? []).map((x) => [id(x), x]));
  const nl = new Map(l.map((x) => [id(x), x]));
  const nf = new Map(f.map((x) => [id(x), x]));
  const reihe = [...(fernNeuer ? f : l), ...(fernNeuer ? l : f)].map(id);
  const out: T[] = [];
  for (const k of new Set(reihe)) {
    const w = wahl(nb.get(k), nl.get(k), nf.get(k), fernNeuer, !!b, sammle ? (v, h) => sammle(k, v, h) : undefined);
    if (w !== undefined) out.push(w);
  }
  return out;
}

/** Eine Klasse, auf zwei Geräten geändert: Noten-Zellen, Endnoten, Lernstoff, Leistungen und Schülerliste je Eintrag
 *  zusammenführen, übrige Felder je Feld. Mit gemeinsamem Stand (basis) gewinnt, wer etwas geändert hat; ändern beide
 *  dieselbe Zelle, gewinnt die neuere Änderung. Ohne basis gehen keine Einträge verloren (Gelöschtes kann zurückkommen).
 *  Konkurrierende Fassungen (z. B. löschen gegen ändern) werden über `konflikte` gemeldet und bleiben wiederherstellbar. */
export function kursMischen(lokal: Kurs, fern: Kurs, fernNeuer: boolean, basis?: Kurs, konflikte?: KonfliktSammler): Kurs {
  const out: any = {};
  const b = basis as any, l = lokal as any, f = fern as any;
  const melde = (feld: string, schluessel?: string) => konflikte
    ? (verworfen: unknown, behalten: unknown) => konflikte({
      art: 'kurse', datensatzId: String((lokal as any)?.id ?? (fern as any)?.id ?? ''), feld,
      ...(schluessel !== undefined ? { schluessel } : {}),
      grund: konfliktGrund(verworfen, behalten), verworfen, behalten
    })
    : undefined;
  const verschachtelt = new Set(['zellen', 'endnoten', 'lernstoff', 'leistungen', 'schueler', 'einschaetzungen', 'merker', 'hausaufgaben', 'nVermerk', 'selbst', 'lernkarten', 'abgaben', 'abgegeben']);
  for (const k of new Set([...Object.keys(l), ...Object.keys(f)])) {
    if (verschachtelt.has(k)) continue; // werden unten eintragsweise gemischt
    const w = wahl(b?.[k], l[k], f[k], fernNeuer, !!b, melde(k));
    if (w !== undefined) out[k] = w;
  }
  out.zellen = mischenNachSchluessel(basis?.zellen, lokal.zellen, fern.zellen, fernNeuer, (key, v, h) => melde('zellen', key)?.(v, h));
  out.endnoten = mischenNachSchluessel(basis?.endnoten, lokal.endnoten, fern.endnoten, fernNeuer, (key, v, h) => melde('endnoten', key)?.(v, h));
  out.lernstoff = mischenNachSchluessel(basis?.lernstoff, lokal.lernstoff, fern.lernstoff, fernNeuer, (key, v, h) => melde('lernstoff', key)?.(v, h));
  out.leistungen = mischenListe(basis?.leistungen, lokal.leistungen, fern.leistungen, (x) => x.id, fernNeuer, (key, v, h) => melde('leistungen', key)?.(v, h));
  out.schueler = mischenListe(basis?.schueler, lokal.schueler, fern.schueler, (x) => x, fernNeuer, (key, v, h) => melde('schueler', key)?.(v, h));
  if (lokal.einschaetzungen || fern.einschaetzungen)
    out.einschaetzungen = mischenNachSchluessel(basis?.einschaetzungen, lokal.einschaetzungen, fern.einschaetzungen, fernNeuer, (key, v, h) => melde('einschaetzungen', key)?.(v, h));
  if (lokal.merker || fern.merker) // Merker für die nächste Stunde (V18): je Eintrag, Abhaken auf einem Gerät gilt überall
    out.merker = mischenListe(basis?.merker, lokal.merker ?? [], fern.merker ?? [], (x) => x.id, fernNeuer, (key, v, h) => melde('merker', key)?.(v, h));
  if (lokal.hausaufgaben || fern.hausaufgaben) // Hausaufgabenkontrolle (E155) je Stunde und Schüler
    out.hausaufgaben = mischenNachSchluessel(basis?.hausaufgaben, lokal.hausaufgaben, fern.hausaufgaben, fernNeuer, (key, v, h) => melde('hausaufgaben', key)?.(v, h));
  if (lokal.nVermerk || fern.nVermerk) // N-Vermerk der Zeugniskonferenz je Schüler (E143)
    out.nVermerk = mischenNachSchluessel(basis?.nVermerk, lokal.nVermerk, fern.nVermerk, fernNeuer, (key, v, h) => melde('nVermerk', key)?.(v, h));
  if (lokal.selbst || fern.selbst) // Selbsteinschätzung je Monat (E116)
    out.selbst = mischenNachSchluessel(basis?.selbst, lokal.selbst, fern.selbst, fernNeuer, (key, v, h) => melde('selbst', key)?.(v, h));
  if (lokal.lernkarten || fern.lernkarten) // Lernlandkarten (E278) je Karte, nicht als ein Block
    out.lernkarten = mischenListe(basis?.lernkarten, lokal.lernkarten ?? [], fern.lernkarten ?? [], (x) => x.id, fernNeuer, (key, v, h) => melde('lernkarten', key)?.(v, h));
  if (lokal.abgaben || fern.abgaben) // Abgaben (I19) je Eintrag
    out.abgaben = mischenListe(basis?.abgaben, lokal.abgaben ?? [], fern.abgaben ?? [], (x) => x.id, fernNeuer, (key, v, h) => melde('abgaben', key)?.(v, h));
  if (lokal.abgegeben || fern.abgegeben) // wer abgegeben hat: je Abgabe und Schüler, zwei Geräte können gleichzeitig abhaken
    out.abgegeben = mischenNachSchluessel(basis?.abgegeben, lokal.abgegeben, fern.abgegeben, fernNeuer, (key, v, h) => melde('abgegeben', key)?.(v, h));
  return out as Kurs;
}

// ---------- Aufrufe an den Dienst ----------
export class DienstFehler extends Error {
  status: number;
  constructor(status: number, text: string) { super(text); this.status = status; }
}

/** EF10: Wie weit geht die Uhr dieses Geräts gegenüber dem Server (ms, positiv = vor)? Aus dem Date-Kopf der Antwort. */
export function uhrAbweichung(dateKopf: string | null, vorher: number, nachher: number): number | undefined {
  const server = dateKopf ? Date.parse(dateKopf) : NaN;
  if (!Number.isFinite(server) || nachher - vorher > 10_000) return undefined; // zu langsam gemessen: lieber nichts sagen
  return Math.round((vorher + nachher) / 2 - (server + 500)); // Date-Kopf hat nur volle Sekunden
}
/** Ab dieser Abweichung kann beim Abgleich die falsche Eingabe gewinnen (Entscheidung nach Änderungszeit). */
export const UHR_GRENZE = 2 * 60_000;
export const uhr = { abweichung: 0 };

export async function rufen<T>(pfad: string, opt: { token?: string; schule?: string; body?: unknown; basis?: string } = {}): Promise<T> {
  if (LIVE && (opt.token || !/^mit\/[a-z0-9_-]+$/i.test(pfad))) throw new DienstFehler(403, 'In Leo Live ist nur der Schul-Briefkasten verfügbar.');
  let r: Response;
  const vorher = Date.now();
  try {
    r = await fetch((opt.basis ?? '') + '/abgleich/' + pfad, {
      method: opt.body === undefined ? 'GET' : 'POST',
      headers: { ...(opt.body === undefined ? {} : { 'content-type': 'application/json' }), ...(opt.token ? { authorization: 'Bearer ' + opt.token } : opt.schule ? { authorization: 'Schule ' + opt.schule } : {}) },
      body: opt.body === undefined ? undefined : JSON.stringify(opt.body),
      cache: 'no-store'
    });
  } catch {
    throw new DienstFehler(0, 'Server nicht erreichbar (offline?)');
  }
  const a = uhrAbweichung(r.headers.get('date'), vorher, Date.now());
  if (a !== undefined) uhr.abweichung = a;
  let j: any = {};
  try { j = await r.json(); } catch { /* keine JSON-Antwort, z. B. Dienst fehlt */ }
  if (!r.ok) throw new DienstFehler(r.status, j.fehler ?? (r.status === 404 || r.status === 502 ? 'Abgleich-Dienst auf dem Server nicht gefunden' : `Fehler ${r.status}`));
  return j as T;
}

export interface Anmeldung { token: string; tresor: Tresor; tresorRev: number; stand?: number }
export interface Aenderungen { stand: number; mehr: boolean; tresorRev: number; tresor: Tresor; saetze: FernSatz[] }
export interface Senden { stand: number; angenommen: number; abgelehnt: string[] }

/** Gerätename für die Geräteliste auf dem Server, ohne persönliche Angaben. */
export function geraetName(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): string {
  const sys = /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Gerät';
  const br = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  return `${sys}, ${br}`;
}

/**
 * Eine Person (Schülerakte), auf zwei Geräten geändert: unabhängige Felder zusammenführen (QA 3, D-04).
 * Mit gemeinsamem Stand gewinnt je Feld, wer es geändert hat; ändern beide dasselbe Feld, gewinnt die neuere Änderung.
 * Ohne Basis bleibt bei abweichenden Feldern die neuere Fassung (kein Feld geht verloren, das nur eine Seite hat).
 */
export function schuelerMischen<T extends Record<string, unknown>>(lokal: T, fern: T, fernNeuer: boolean, basis?: Partial<T>, konflikte?: KonfliktSammler): T {
  const out: Record<string, unknown> = {};
  const keys = new Set<string>([...Object.keys(lokal ?? {}), ...Object.keys(fern ?? {}), ...Object.keys(basis ?? {})]);
  const melde = (feld: string) => konflikte
    ? (verworfen: unknown, behalten: unknown) => konflikte({
      art: 'schueler', datensatzId: String((lokal as any)?.id ?? (fern as any)?.id ?? ''), feld,
      grund: konfliktGrund(verworfen, behalten), verworfen, behalten
    })
    : undefined;
  for (const k of keys) {
    const w = wahl(basis?.[k], lokal?.[k], fern?.[k], fernNeuer, !!basis, melde(k));
    if (w !== undefined) out[k] = w;
  }
  return out as T;
}

const LEITUNG_KARTEN = ['leitungGespraeche', 'leitungZeiten', 'leitungNta', 'leitungAus'] as const;
const EIGENE_LISTEN = ['geschichten', 'schreibaufgaben', 'sprechkarten', 'ablaufVorlagen', 'schulLinks'] as const;
const istLeer = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x) && Object.keys(x as object).length === 0;
const hat = (o: any, k: string) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** Karten in Einstellungen (Gespräche, Zeiträume, NTA, Ausblendungen) je Schlüssel zusammenführen (QA 3, D-03). */
function kartenMischen(b: Record<string, unknown> | undefined, l: Record<string, unknown> | undefined, f: Record<string, unknown> | undefined, fernNeuer: boolean, mitBasis: boolean,
  konflikte?: KonfliktSammler, feld?: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const melde = (key: string) => konflikte
    ? (verworfen: unknown, behalten: unknown) => konflikte({
      art: 'einstellungen', datensatzId: 'einstellungen', feld: feld ?? '', schluessel: key,
      grund: konfliktGrund(verworfen, behalten), verworfen, behalten
    })
    : undefined;
  if (!mitBasis) {
    // Ohne gemeinsamen Stand: eine ausdrücklich leere Karte ist eine bewusste Leerung (Löschung) und gewinnt.
    if (istLeer(l) && !istLeer(f)) {
      for (const key of Object.keys(f ?? {})) melde(key)?.(f?.[key], undefined);
      return {};
    }
    if (istLeer(f) && !istLeer(l)) {
      for (const key of Object.keys(l ?? {})) melde(key)?.(l?.[key], undefined);
      return {};
    }
    for (const k of new Set([...Object.keys(l ?? {}), ...Object.keys(f ?? {})])) {
      const w = wahl(undefined, l?.[k], f?.[k], fernNeuer, false, melde(k));
      if (w !== undefined) out[k] = w;
    }
    return out;
  }
  const keys = new Set([...Object.keys(l ?? {}), ...Object.keys(f ?? {}), ...Object.keys(b ?? {})]);
  for (const k of keys) {
    const w = wahl(b?.[k], l?.[k], f?.[k], fernNeuer, true, melde(k));
    if (w !== undefined) out[k] = w;
  }
  return out;
}

/** Unabhängige Einstellungen (z. B. Gespräch A gegen Zeiträume K und Gespräch B) bleiben erhalten. */
export function einstellungenMischen<T extends { untis?: { abgerufen?: string }; leitung?: { abgerufen?: string } }>(lokal: T, fern: T, fernNeuer: boolean, basis?: Partial<T>, konflikte?: KonfliktSammler): T {
  const sieger: any = fernNeuer ? fern : lokal;
  let out: any;
  if (basis) {
    // Mit gemeinsamem Stand auch die übrigen Einstellungen je Feld zusammenführen, damit unabhängige Änderungen
    // (z. B. Name hier, Sperrzeit dort) nicht still von der Gesamtfassung der anderen Seite überschrieben werden.
    out = {};
    const spezial = new Set<string>([...LEITUNG_KARTEN, 'untis', 'leitung', 'lernkarten', ...EIGENE_LISTEN]);
    const keys = new Set<string>([...Object.keys(lokal ?? {}), ...Object.keys(fern ?? {}), ...Object.keys(basis ?? {})]);
    for (const k of keys) {
      if (spezial.has(k)) continue;
      const w = wahl((basis as any)[k], (lokal as any)?.[k], (fern as any)?.[k], fernNeuer, Object.prototype.hasOwnProperty.call(basis, k),
        konflikte ? (verworfen, behalten) => konflikte({
          art: 'einstellungen', datensatzId: 'einstellungen', feld: k,
          grund: konfliktGrund(verworfen, behalten), verworfen, behalten
        }) : undefined);
      if (w !== undefined) out[k] = w;
    }
  } else out = { ...sieger };
  // D-03: Karten einzeln mischen statt als einen Block zu ersetzen
  for (const key of LEITUNG_KARTEN) {
    const hasAny = hat(lokal, key) || hat(fern, key) || hat(basis, key);
    if (!hasAny) continue;
    const lk = (lokal as any)?.[key], fk = (fern as any)?.[key], bk = (basis as any)?.[key];
    const mitBasis = hat(basis, key);
    const gemischt = kartenMischen(bk, lk, fk, fernNeuer, mitBasis, konflikte, key);
    out[key] = gemischt;
  }
  // Lernlandkarten der Sammlung (E278) je Karte zusammenführen
  if ((lokal as any)?.lernkarten || (fern as any)?.lernkarten) {
    out.lernkarten = mischenListe<{ id: string }>((basis as any)?.lernkarten, (lokal as any)?.lernkarten ?? [], (fern as any)?.lernkarten ?? [], (x) => x.id, fernNeuer,
      konflikte ? (key, verworfen, behalten) => konflikte({ art: 'einstellungen', datensatzId: 'einstellungen', feld: 'lernkarten', schluessel: key, grund: konfliktGrund(verworfen, behalten), verworfen, behalten }) : undefined);
  }
  // Entscheidungsgeschichten und Schreibaufgaben je Eintrag (E282, E283, E290)
  for (const feld of EIGENE_LISTEN) {
    const l = (lokal as any)?.[feld], f = (fern as any)?.[feld];
    if (l || f) out[feld] = mischenListe<{ id: string }>((basis as any)?.[feld], l ?? [], f ?? [], (x) => x.id, fernNeuer,
      konflikte ? (key, verworfen, behalten) => konflikte({ art: 'einstellungen', datensatzId: 'einstellungen', feld, schluessel: key, grund: konfliktGrund(verworfen, behalten), verworfen, behalten }) : undefined);
  }
  const lu = lokal?.untis?.abgerufen ?? '';
  const fu = fern?.untis?.abgerufen ?? '';
  const untis = lu > fu ? lokal.untis : fu > lu ? fern.untis : sieger.untis;
  // Klassenleitung (E179) kommt aus demselben Abruf: ebenfalls der jüngere Stand
  const ll = lokal?.leitung?.abgerufen ?? '';
  const fl = fern?.leitung?.abgerufen ?? '';
  const leitung = ll > fl ? lokal.leitung : fl > ll ? fern.leitung : sieger.leitung;
  return { ...out, ...(untis ? { untis } : {}), ...(leitung ? { leitung } : {}) };
}
