// Portabler Unterrichtsplan. Die Aktivitätsfelder folgen ausschließlich der Positivliste E241.
import { ablaufLesen, type Phase } from './ablauf.ts';
import { angehaengt } from './mitvorbereiten.ts';
import { exportieren, lesen, umfangOk, FORMAT, VERSION, MAX_DATEI_BYTES, MAX_AKTIVITAETEN, type Aktivitaet } from './teilen.ts';
import type { Lernstoff, MitRunde } from './typen.ts';

export interface Stunde {
  format: 'leo-stunde';
  version: 1;
  thema: string;
  ziel: string;
  tafel: string;
  phasen: Phase[];
  aktivitaeten: Aktivitaet[];
  // Parallele Liste mit nullbasierten Phasenpositionen. null steht für freie Aktivitäten.
  zuordnung: (number | null)[];
}
type Ergebnis = { ok: true; stunde: Stunde } | { ok: false; fehler: string };
const nein = (fehler: string): Ergebnis => ({ ok: false, fehler });
const zuGross = 'Die Stundendatei darf höchstens 4 MiB groß sein.';
const ungueltig = 'Keine gültige Leo-Stundendatei der Version 1.';
function satz(x: unknown, keys: string[]): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x)
    && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x, k));
}
const text = (x: unknown, max: number): x is string => typeof x === 'string' && x.length <= max;

export function stundeLesen(inhalt: string): Ergebnis {
  if (inhalt.length > MAX_DATEI_BYTES || new TextEncoder().encode(inhalt).length > MAX_DATEI_BYTES) return nein(zuGross);
  let roh: unknown;
  try { roh = JSON.parse(inhalt.replace(/^\uFEFF/, '')); } catch { return nein(ungueltig); }
  const problem = umfangOk(roh);
  if (problem) return nein(problem);
  if (!satz(roh, ['format','version','thema','ziel','tafel','phasen','aktivitaeten','zuordnung'])
      || roh.format !== 'leo-stunde' || roh.version !== 1) return nein(ungueltig);
  const { thema, ziel, tafel, phasen, aktivitaeten, zuordnung } = roh;
  if (!text(thema, 500) || !text(ziel, 4000) || !text(tafel, 16000)) return nein('Thema, Ziel oder Tafelauftrag fehlt oder ist zu lang.');
  if (!Array.isArray(phasen) || phasen.length > 50 || !phasen.every(p =>
    satz(p, ['titel','min']) && text(p.titel, 300) && p.titel.trim()
    && typeof p.min === 'number' && Number.isInteger(p.min) && p.min >= 1 && p.min <= 240))
    return nein('Ungültiger Ablauf. Erlaubt sind bis zu 50 Phasen mit je 1 bis 240 Minuten.');
  if (!Array.isArray(aktivitaeten) || aktivitaeten.length > MAX_AKTIVITAETEN
      || !Array.isArray(zuordnung) || zuordnung.length !== aktivitaeten.length
      || !zuordnung.every(i => i === null || (Number.isInteger(i) && i >= 0 && i < phasen.length)))
    return nein('Die Zuordnung der Aktivitäten zum Ablauf ist ungültig.');
  if (![thema,ziel,tafel].some(t => t.trim()) && !phasen.length && !aktivitaeten.length)
    return nein('Die Stunde hat noch keinen übertragbaren Inhalt.');
  let geprueft: Aktivitaet[] = [];
  if (aktivitaeten.length) {
    const e = lesen(JSON.stringify({ format: FORMAT, version: VERSION, aktivitaeten }));
    if (!e.ok) return nein(e.fehler.join(' '));
    if (e.ignoriert.length || e.aktivitaeten.some((a,i) => a.id !== 'a' + (i+1)))
      return nein('Eine Aktivität enthält unbekannte Angaben oder eine falsche Kennung.');
    geprueft = e.aktivitaeten;
  }
  return { ok: true, stunde: { format: 'leo-stunde', version: 1, thema, ziel, tafel, phasen, aktivitaeten: geprueft, zuordnung } };
}

export function stundePacken(e: Lernstoff, mitRunden: MitRunde[] = []): Ergebnis {
  const ids = e.runden ?? [];
  const liste = angehaengt({ mitRunden }, e);
  if (new Set(ids).size !== ids.length || liste.filter(x => !x.alt).length !== ids.length)
    return nein('Eine verknüpfte Aktivität fehlt oder ist doppelt vorhanden. Bitte die Zuordnung im Stundenblatt prüfen.');
  const phasen = ablaufLesen(e.ablauf);
  if (phasen.length !== (e.ablauf ?? '').split('\n').filter(z => z.trim()).length)
    return nein('Bitte zu jedem Schritt im Ablauf gültige Minuten eintragen.');
  const zuordnung = liste.map(({ phase }) => {
    if (!phase) return null;
    const i = phasen.findIndex(p => p.titel === phase);
    return i >= 0 && phasen.findLastIndex(p => p.titel === phase) === i ? i : null;
  });
  const a = liste.length ? exportieren(liste.map(x => x.r)) : null;
  if (a && !a.ok) return nein(a.fehler.join(' '));
  return stundeLesen(JSON.stringify({
    format: 'leo-stunde', version: 1, thema: e.text.trim(), ziel: e.ziel?.trim() ?? '', tafel: e.tafel?.trim() ?? '',
    phasen, aktivitaeten: a?.umschlag.aktivitaeten ?? [], zuordnung
  }));
}

export async function stundenDateiLesen(datei: Blob): Promise<Ergebnis> {
  if (datei.size > MAX_DATEI_BYTES) return nein(zuGross);
  try {
    return stundeLesen(new TextDecoder('utf-8', { fatal: true }).decode(await datei.arrayBuffer()));
  } catch { return nein('Die Datei konnte nicht als UTF-8 gelesen werden.'); }
}

// Pro Live-Fenster eine Sitzung. Nur die bestätigte Stunde darf Aktivitäten bereitstellen.
// Revisionen verhindern, dass späte Leseergebnisse nach Abbruch oder Sperre wieder auftauchen.
export class StundenSitzung {
  #revision = 0;
  #aktiv: Stunde | null = null;
  #vorschau: Stunde | null = null;

  get aktiv() { return this.#aktiv; }
  get vorschau() { return this.#vorschau; }

  async pruefen(datei: Blob): Promise<string | null> {
    this.abbrechen();
    const stand = this.#revision;
    const gelesen = await stundenDateiLesen(datei);
    if (stand !== this.#revision) return null;
    if (!gelesen.ok) return gelesen.fehler;
    this.#vorschau = gelesen.stunde;
    return '';
  }

  abbrechen() {
    this.#revision++;
    this.#vorschau = null;
  }

  oeffnen(vorschau: Stunde) {
    if (!this.#vorschau || vorschau !== this.#vorschau) return false;
    this.#aktiv = this.#vorschau;
    this.abbrechen();
    return true;
  }

  schliessen() {
    this.abbrechen();
    this.#aktiv = null;
  }

  // Erst bei gezielter Auswahl wird eine unabhängige Arbeitskopie angelegt.
  vorbereiten(index: number, neueId: () => string): MitRunde | undefined {
    const a = this.#aktiv?.aktivitaeten[index];
    if (!a || !Number.isInteger(index)) return;
    const jetzt = new Date().toISOString();
    return { ...structuredClone(a), id: neueId(), erstellt: jetzt, geaendert: jetzt };
  }
}
