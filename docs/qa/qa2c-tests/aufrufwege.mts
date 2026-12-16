// QA 2C: Quelltext-Harness für die tatsächlichen Einstiegspunkte.
// Lädt die echten Funktionen aus untisauto.svelte.ts und dem <script> der
// WebUntis-Seite in eine temporäre Kopie, ersetzt nur die Importe durch
// synthetische Test-Doubles (Anmeldung, Abruf, Speichern, Abmeldung, Rückfrage)
// und hält die Promises kontrolliert an. Kein Browser, kein Netz, keine echten
// Daten. Die reinen Hilfsfunktionstests stehen getrennt in C15-01.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { beispielBasis } from './hilfen.mts';

const APP = join(import.meta.dirname, '../../../app/src');
let dateiNr = 0;
const tmpRoot = mkdtempSync(join(tmpdir(), 'qa2c-aufrufwege-'));

// Svelte-Runen und Browser-Globals für den Node-Lauf neutralisieren.
(globalThis as any).$state = Object.assign((x: any) => x, { snapshot: (x: any) => x });
(globalThis as any).$derived = (x: any) => x;
(globalThis as any).$effect = () => {};
const speicher = new Map<string, string>();
const memoryStorage = {
  getItem: (k: string) => speicher.has(k) ? speicher.get(k)! : null,
  setItem: (k: string, v: string) => { speicher.set(String(k), String(v)); },
  removeItem: (k: string) => { speicher.delete(k); },
  clear: () => speicher.clear(),
  key: (i: number) => [...speicher.keys()][i] ?? null,
  get length() { return speicher.size; }
};
try { (globalThis as any).localStorage = memoryStorage; } catch { /* Node-Stub nicht überschreibbar */ }
if (typeof (globalThis as any).localStorage === 'undefined') (globalThis as any).localStorage = memoryStorage;
const bestaetigung = { antwort: true, texte: [] as string[] };
(globalThis as any).window = {
  confirm: (text: string) => { bestaetigung.texte.push(String(text)); return bestaetigung.antwort; },
  dispatchEvent: () => true
};

function rewriteImports(code: string): string {
  return code.replace(/^\s*import\s+([\s\S]*?)\s+from\s+['"][^'"]+['"];?/gm, (_m, clause) => {
    let c = String(clause).trim();
    if (c.startsWith('type ')) return '// type import entfernt';
    const lines: string[] = [];
    if (!c.startsWith('{') && !c.startsWith('*')) {
      const parts = c.split(',');
      const def = parts.shift()!.trim();
      if (def) lines.push(`const ${def} = (globalThis as any).__qaDeps[${JSON.stringify(def)}];`);
      c = parts.join(',').trim();
    }
    if (c.startsWith('* as ')) {
      const name = c.slice(5).trim();
      lines.push(`const ${name} = (globalThis as any).__qaDeps[${JSON.stringify(name)}] ?? {};`);
    } else if (c.startsWith('{')) {
      const inner = c.slice(1, c.lastIndexOf('}'));
      const names = inner.split(',').map((s) => s.trim()).filter(Boolean).filter((s) => !s.startsWith('type '));
      const specs = names.map((s) => { const mm = /^(\w+)\s+as\s+(\w+)$/.exec(s); return mm ? `${mm[1]}: ${mm[2]}` : s; });
      if (specs.length) lines.push(`const { ${specs.join(', ')} } = (globalThis as any).__qaDeps;`);
    }
    return lines.join('\n');
  });
}

async function ladeModul(srcPfad: string, deps: any, exportsZeile = ''): Promise<any> {
  const roh = readFileSync(srcPfad, 'utf8');
  const code = srcPfad.endsWith('.svelte') ? roh.match(/<script[^>]*>([\s\S]*?)<\/script>/)![1] : roh;
  let exp = exportsZeile;
  if (exp) {
    const m = /export\s*\{([^}]*)\}/.exec(exp);
    if (m) {
      const namen = m[1].split(',').map((s) => s.trim()).filter(Boolean)
        .filter((n) => new RegExp(`\\b(?:async\\s+)?function\\s+${n}\\b|\\b(?:const|let|var)\\s+${n}\\b`).test(code));
      exp = namen.length ? `export { ${namen.join(', ')} };` : '';
    }
  }
  const ziel = join(tmpRoot, `modul-${++dateiNr}.mts`);
  writeFileSync(ziel, rewriteImports(code) + '\n' + exp + '\n');
  (globalThis as any).__qaDeps = deps;
  return await import(pathToFileURL(ziel).href);
}

export interface Tor { promise: Promise<void>; loesen: () => void }
export function tor(): Tor {
  let loesen = () => {};
  const promise = new Promise<void>((r) => { loesen = r; });
  return { promise, loesen };
}
export function warte(ms = 1): Promise<void> { return new Promise((r) => setTimeout(r, ms)); }
export async function warteAuf(zaehler: any, feld: string, soll: number, maxMs = 500): Promise<boolean> {
  const ende = performance.now() + maxMs;
  while (performance.now() < ende) {
    if ((zaehler[feld] ?? 0) >= soll) return true;
    await warte(2);
  }
  return (zaehler[feld] ?? 0) >= soll;
}

export interface AufrufUmgebung {
  d: any;
  app: any;
  autoMod: any;
  pageMod: any;
  zaehler: Record<string, any>;
  steuerung: {
    anmeldenFehler?: string;
    holenFehler?: string;
    warnung?: boolean;
    uebernahmeFehler?: string;
    halteAnmeldung?: Promise<void>;
    halteAbruf?: Promise<void>;
  };
  bestaetigung: { antwort: boolean; texte: string[] };
  deps: any;
  produkt: any;
}

/** Frische Umgebung mit eigenen Modulen, eigenem Datenbestand und Zählern. */
export async function neueAufrufUmgebung(opt: { d?: any } = {}): Promise<AufrufUmgebung> {
  const d = opt.d ?? beispielBasis();
  if (!d.einstellungen.untis) {
    d.einstellungen.untis = { schule: 'testschule', benutzer: 'lehrkraft', abgerufen: new Date(Date.now() - 3600_000).toISOString() };
  }
  d.einstellungen.untisAuto = d.einstellungen.untisAuto ?? true;
  speicher.set('leo-untis-zugang', JSON.stringify({ schule: 'testschule', benutzer: 'lehrkraft', art: 'schluessel' }));
  bestaetigung.antwort = true; bestaetigung.texte.length = 0;
  const zaehler: Record<string, any> = { anmeldung: 0, abruf: 0, speicherung: 0, abmeldung: 0, uebernahme: 0, rueckfrage: 0, zeige: [] };
  const steuerung: AufrufUmgebung['steuerung'] = {};
  const app = { d, gespeichert: true, fehler: '', bereit: true, verschluesselt: false };
  const produkt = await import(pathToFileURL(join(APP, 'lib/untisimport/datencheck.ts')).href);
  const Pruefstopp = produkt.Pruefstopp;
  const produktAuto = await import(pathToFileURL(join(APP, 'lib/untisauto.ts')).href);
  // Stammdatenmodul des jeweiligen Prüfstands als Namespace laden: neue Exporte
  // (lusdKonflikt, dateienAnwenden) werden durchgereicht, ältere Stände haben sie nicht.
  let stamm: any = {};
  try {
    stamm = await import(pathToFileURL(join(APP, 'lib/stammdaten.ts')).href);
  } catch { /* Stub-Fallbacks unten */ }
  async function anmelden(_z: any) {
    zaehler.anmeldung++;
    if (steuerung.halteAnmeldung) await steuerung.halteAnmeldung;
    if (steuerung.anmeldenFehler) throw new Error(steuerung.anmeldenFehler);
    return { abmelden: async () => { zaehler.abmeldung++; } };
  }
  async function holen(_sz: any, _melde: any, _opt: any) {
    zaehler.abruf++;
    if (steuerung.halteAbruf) await steuerung.halteAbruf;
    if (steuerung.holenFehler) throw new Error(steuerung.holenFehler);
    return { schueler: [], fehlzeiten: [], verspaetungen: [], ausfaelle: [], kurse: [], stunden: [], stammdaten: [], kuerzel: '', von: '2026-08-24', bis: '2027-01-29' };
  }
  function geprueftUebernehmen(_d: any, _p: any, _opt: any, fragen?: (t: string) => boolean) {
    zaehler.uebernahme++;
    if (steuerung.warnung) {
      zaehler.rueckfrage++;
      const antwort = fragen ? fragen('Datencheck-Warnung') : false;
      if (!antwort) throw new Pruefstopp('Bisheriger Stand beibehalten. Warnung.');
    }
    if (steuerung.uebernahmeFehler) throw new Error(steuerung.uebernahmeFehler);
    return { kurse: 1, schueler: 1, fehlzeiten: 0, offen: 0, verspaetungen: 0, stammdaten: 0, geburtsdaten: 0, ohneBericht: [], schuelerNeu: 0 };
  }
  const deps: any = {
    app, zeige: (t: string) => zaehler.zeige.push(t), speichern: () => { zaehler.speicherung++; },
    geheimHolen: async () => 'geheim', geheimSetzen: async () => {}, leerStarten: async () => {},
    abgleich: { verbunden: false }, untisZugangLesen: () => ({ schule: 'testschule', benutzer: 'lehrkraft', art: 'schluessel' }),
    untisZugangMerken: () => {}, untisFehlerWeg: () => {}, untisFehlerMerken: () => {},
    ABSTAND_MIN: 30, ABGLEICH_LAEUFT: produktAuto.ABGLEICH_LAEUFT, starteUntisAbgleich: produktAuto.starteUntisAbgleich,
    faellig: produktAuto.faellig, meldung: produktAuto.meldung, abgleichArt: produktAuto.abgleichArt,
    tageZurueck: produktAuto.tageZurueck, statusVorher: produktAuto.statusVorher,
    fehlerArt: produktAuto.fehlerArt, anhalten: produktAuto.anhalten,
    anmelden, holen, geprueftUebernehmen, Pruefstopp, fehlerMeldung: (e: any) => e?.message ?? String(e),
    fehlerCode: () => undefined, untisUhr: {}, bekanntAus: () => new Map(), leitungOpt: () => ({}),
    uhr: { abweichung: 0 }, PRUEFUNGEN: [], BEISPIEL_KURSE: [],
    UntisCheck: undefined, Seitenkopf: undefined, verbindungstest: async () => {}, bericht: () => '',
    falscheKlasseEntfernen: () => 0, tagPruefen: async () => [], tagBericht: () => '',
    istZip: () => false, istOle: () => false, textDekodieren: () => '', mappeAusDatei: () => ({ fehler: '' }), blattZeilen: () => '',
    FELDER: stamm.FELDER ?? [], stammdatenPruefen: stamm.stammdatenPruefen ?? (() => ({})),
    stammdatenAnwenden: stamm.stammdatenAnwenden ?? (() => ({})),
    dateienAnwenden: stamm.dateienAnwenden ?? (() => undefined),
    lusdKonflikt: stamm.lusdKonflikt ?? (() => undefined),
    schulmailsEinlesen: stamm.schulmailsEinlesen ?? (() => ({})),
    mailStand: stamm.mailStand ?? (() => ({})),
    name: () => '', isoDatum: () => '', schulAdresse: () => ({ adresse: '' })
  };
  const autoMod = await ladeModul(join(APP, 'lib/untisauto.svelte.ts'), deps);
  autoMod.untisAuto.schluesselHier = true;
  autoMod.untisAuto.laeuft = false;
  autoMod.untisAuto.fehler = '';
  autoMod.untisAuto.art = '';
  autoMod.untisAuto.letzterFehler = 0;
  autoMod.untisAuto.versucht = '';
  deps.untisAuto = autoMod.untisAuto;
  const pageMod = await ladeModul(join(APP, 'routes/mehr/webuntis/+page.svelte'), deps, 'export { abgleichen, manuellAbgleichen, pruefen };');
  await warte(5); // geheimHolen.then setzt das Passwortfeld
  return { d, app, autoMod, pageMod, zaehler, steuerung, bestaetigung, deps, produkt };
}

export const ABGLEICH_LAEUFT_TEXT = 'WebUntis wird gerade abgeglichen. Bitte warte, bis der Abgleich abgeschlossen ist.';
export const anmeldedaten = { schule: 'testschule', benutzer: 'lehrkraft', art: 'schluessel' as const, geheim: 'geheim' };

export async function starteManuell(u: AufrufUmgebung): Promise<any> {
  return u.pageMod.abgleichen({ preventDefault() {} });
}
export async function starteAutomatisch(u: AufrufUmgebung, erzwingen = false): Promise<any> {
  return u.autoMod.untisAutoVersuchen(erzwingen);
}
export async function starteAnmeldung(u: AufrufUmgebung): Promise<any> {
  return u.autoMod.untisAnmeldenUndAbgleichen(anmeldedaten as any, true, false);
}
export async function starteWeg(u: AufrufUmgebung, weg: 'manuell' | 'automatisch' | 'Anmeldung', erzwingen = false): Promise<any> {
  if (weg === 'manuell') return starteManuell(u);
  if (weg === 'automatisch') return starteAutomatisch(u, erzwingen);
  return starteAnmeldung(u);
}
export function zaehlerKurz(z: Record<string, any>): any {
  return { anmeldung: z.anmeldung, abruf: z.abruf, speicherung: z.speicherung, abmeldung: z.abmeldung, uebernahme: z.uebernahme, rueckfrage: z.rueckfrage, zeige: [...z.zeige] };
}
