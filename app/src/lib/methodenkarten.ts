// Druckbare Methodenkarten (Stationenlernen, Gruppenpuzzle, Rollenarbeit) aus der vorhandenen Methodenplanung.
// Reine Funktionen, getestet in tests/methodenkarten.test.ts. Es wird nichts erfunden: Nur Felder aus einer festen
// Positivliste (liste, auftrag, material, groesse, reihenfolge, rueckkehr) werden gelesen. Gruppenlisten, Notizen,
// Lösungen, Namen, Links und Zugangsdaten stehen nie auf einer Karte.
import type { MethodenPlan } from './typen.ts';
import { stationenLesen } from './planungshilfe.ts';

export const KARTEN_METHODEN = ['stationen', 'gruppenpuzzle', 'rollen'] as const;
export type KartenMethode = (typeof KARTEN_METHODEN)[number];
export const kartenMethode = (id: string): id is KartenMethode => (KARTEN_METHODEN as readonly string[]).includes(id);

export interface Karte {
  id: string; // stabil innerhalb einer Auswahl: Position in der Planung
  art: KartenMethode;
  kopf: string; // z. B. „Station 3“, „Expertengruppe“, „Rolle“
  titel: string;
  tag?: 'Pflicht' | 'Wahl';
  dauer?: string; // „10 Min.“
  auftrag?: string;
  material?: string;
  aufgaben?: string; // Rolle: Aufgaben
  groesse?: string;
  reihenfolge?: string; // Stationen: Hinweis zur Reihenfolge
  rueckkehr?: string; // Gruppenpuzzle: Auftrag für die Stammgruppe, nur wenn hinterlegt
}

export interface KartenErgebnis { karten: Karte[]; hinweise: string[]; leer: boolean }

const LINK = /(?:https?:\/\/|ftp:\/\/|file:\/\/|www\.)\S+|\b(?:localhost|[\w-]+\.(?:intern|local|lan|home))\b\S*|\b\d{1,3}(?:\.\d{1,3}){3}\S*/gi;
const TRENNER = ' – '; // Leerzeichen, Gedankenstrich, Leerzeichen: „Titel – Auftrag bzw. Aufgaben“

/** Bereinigt einen Text für die Karte. Links werden entfernt, Leerraum vereinheitlicht. */
export function kartenText(roh: unknown): { text: string; linkEntfernt: boolean } {
  if (typeof roh !== 'string') return { text: '', linkEntfernt: false };
  // eslint-disable-next-line no-control-regex
  let t = roh.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '');
  const mitLink = LINK.test(t);
  LINK.lastIndex = 0;
  if (mitLink) t = t.replace(LINK, '');
  t = t.split('\n').map((z) => z.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { text: t, linkEntfernt: mitLink };
}

function teilen(zeile: string) {
  const i = zeile.indexOf(TRENNER);
  return i < 0 ? { titel: zeile.trim(), rest: '' } : { titel: zeile.slice(0, i).trim(), rest: zeile.slice(i + TRENNER.length).trim() };
}

/** Baut die Karten einer Methode in der Reihenfolge der Planung. Fehlende Angaben bleiben weg. */
export function kartenAuswahl(methode: string, plan?: Partial<MethodenPlan> | null): KartenErgebnis {
  const hinweise: string[] = [];
  if (!kartenMethode(methode) || !plan) return { karten: [], hinweise, leer: true };
  const feld = (name: string, wert: unknown) => {
    const { text, linkEntfernt } = kartenText(wert);
    if (linkEntfernt) hinweise.push(`Ein Link im Feld „${name}“ wird nicht gedruckt.`);
    return text;
  };
  const auftrag = feld('Arbeitsauftrag', plan.auftrag);
  const material = feld('Material', plan.material);
  const groesse = feld('Gruppengröße', plan.groesse);
  const rueckkehr = feld('Rückkehr in die Stammgruppe', plan.rueckkehr);
  const liste = typeof plan.liste === 'string' ? plan.liste : '';
  const karten: Karte[] = [];

  if (methode === 'stationen') {
    const frei = plan.reihenfolge === 'frei' ? 'Reihenfolge frei wählbar' : plan.reihenfolge === 'fest' ? 'Reihenfolge wie nummeriert' : undefined;
    stationenLesen(liste).forEach((st, i) => {
      const { titel, rest } = teilen(kartenText(st.titel).text);
      if (!titel) return;
      const eigen = kartenText(rest).text;
      karten.push(pur({
        id: String(karten.length), art: 'stationen', kopf: 'Station ' + (i + 1), titel,
        tag: st.wahl ? 'Wahl' : 'Pflicht', dauer: st.minuten ? st.minuten + ' Min.' : undefined,
        auftrag: [eigen, auftrag].filter(Boolean).join('\n') || undefined, material, reihenfolge: frei
      }));
    });
  } else if (methode === 'gruppenpuzzle') {
    for (const zeile of liste.split('\n')) {
      const { titel, rest } = teilen(kartenText(zeile).text);
      if (!titel) continue;
      karten.push(pur({
        id: String(karten.length), art: 'gruppenpuzzle', kopf: 'Expertengruppe', titel,
        auftrag: [kartenText(rest).text, auftrag].filter(Boolean).join('\n') || undefined, material, groesse, rueckkehr
      }));
    }
  } else {
    for (const zeile of liste.split('\n')) {
      const { titel, rest } = teilen(kartenText(zeile).text);
      if (!titel) continue;
      karten.push(pur({ id: String(karten.length), art: 'rollen', kopf: 'Rolle', titel, aufgaben: kartenText(rest).text }));
    }
  }
  return { karten, hinweise: [...new Set(hinweise)], leer: !karten.length };
}

/** Leere Felder entfernen, damit nichts Leeres gedruckt wird. */
function pur(k: Karte): Karte {
  for (const key of Object.keys(k) as (keyof Karte)[]) if (k[key] === undefined || k[key] === '') delete k[key];
  return k;
}

/** Ausgewählte Karten in Planungsreihenfolge; bei Rollen mehrfach (identische Sätze, 1–10). */
export function kartenFuerDruck(karten: Karte[], gewaehlt: string[], saetze = 1): Karte[] {
  const wahl = new Set(gewaehlt);
  const n = Math.min(10, Math.max(1, Math.floor(Number(saetze)) || 1));
  const aus = karten.filter((k) => wahl.has(k.id));
  const wiederholt = aus[0]?.art === 'rollen' ? n : 1;
  const alle: Karte[] = [];
  for (let s = 0; s < wiederholt; s++) for (const k of aus) alle.push(wiederholt > 1 ? { ...k, id: k.id + '-' + (s + 1) } : k);
  return alle;
}
