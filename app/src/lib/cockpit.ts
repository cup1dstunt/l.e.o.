// Heute-Cockpit in drei Zonen (UI-01, E192): Jetzt · Zu erledigen · Rückblick.
// Reine Hilfen ohne Svelte, damit Reihenfolge und Auswahl testbar sind.
import { offeneTage, ohneAusgeblendete, klasseNorm } from './klassenleitung.ts';
import type { LeitungKlasse } from './typen.ts';

/** Ton des Punkts vor einer Zeile. Rot nur, wo es um Grenze, UE oder verpasste Fristen geht (DESIGN 1.4). */
export type Ton = 'warn' | 'hinweis' | 'ruhig';

export interface Aufgabe {
  /** eindeutig je Zeile, auch für {#each} */
  schluessel: string;
  /** 3 = heute dran, 2 = bald, 1 = kann warten */
  dring: 1 | 2 | 3;
  ton: Ton;
  titel: string;
  unter?: string;
  href?: string;
  aktion?: string;
  /** z. B. „Klassenleitung 2FOS25-1“ */
  quelle?: string;
  /** Art für Sonderfälle in der Seite (Stand nachtragen, Eingang, Spalte ausblenden) */
  art: 'stand' | 'eingang' | 'zuletzt' | 'spalte' | 'nachschreiben' | 'frueh' | 'leitung' | 'halbjahr' | 'monat';
  /** Bezug für Sonderfälle: Kurs-ID, Eingang-ID, Spalten-Schlüssel */
  bezug?: string;
}

/** Ohne „alle zeigen“ höchstens so viele Zeilen (Zweitprüfung UI-01). */
export const SICHTBAR = 5;

const TON_RANG: Record<Ton, number> = { warn: 0, hinweis: 1, ruhig: 2 };

/** Dringendes zuerst, bei gleicher Dringlichkeit Rot vor Gold vor ruhig, sonst Reihenfolge der Quelle. */
export function ordnen(liste: Aufgabe[]): Aufgabe[] {
  return liste.map((a, i) => ({ a, i }))
    .sort((x, y) => y.a.dring - x.a.dring || TON_RANG[x.a.ton] - TON_RANG[y.a.ton] || x.i - y.i)
    .map((x) => x.a);
}

export const sichtbar = (liste: Aufgabe[], alle: boolean) => (alle ? liste : liste.slice(0, SICHTBAR));

/**
 * Was zeigt die Zone „Jetzt“? Immer genau eins (oder nichts):
 * laufende oder nächste Stunde heute › nächster Tag mit Unterricht › Erste Schritte › „noch keine Klassen“.
 */
export function jetztArt(l: { stundeHeute: boolean; morgen: boolean; ersteSchritte: boolean; keineKurse: boolean }): 'stunde' | 'morgen' | 'start' | 'leer' | null {
  if (l.stundeHeute) return 'stunde';
  if (l.morgen) return 'morgen';
  if (l.ersteSchritte) return 'start';
  if (l.keineKurse) return 'leer';
  return null;
}

/** Notenschluss: je näher, desto dringender. */
export function notenschlussDring(tage: number): Aufgabe['dring'] {
  return tage <= 3 ? 3 : tage <= 7 ? 2 : 1;
}

/** Klassenleitung (E179): offene Fehltage je geleiteter Klasse. Nur Klassen mit abgerufenem Stand. */
export function leitungAufgaben(klassen: { name: string; k?: LeitungKlasse }[], heute: string, aus: Record<string, string[]> = {}): Aufgabe[] {
  const out: Aufgabe[] = [];
  for (const { name, k } of klassen) {
    if (!k) continue;
    const offen = offeneTage(ohneAusgeblendete(k, aus), heute);
    if (!offen.length) continue;
    const ab = offen.filter((t) => t.abgelaufen).length;
    out.push({
      schluessel: `leitung|${klasseNorm(name)}`, art: 'leitung', quelle: `Klassenleitung ${name}`,
      dring: ab ? 3 : 2, ton: ab ? 'warn' : 'hinweis',
      titel: `${offen.length} ${offen.length === 1 ? 'Fehltag' : 'Fehltage'} ungeklärt`,
      unter: ab ? `${ab} mit abgelaufener Frist · E oder UE in WebUntis setzen` : 'E oder UE in WebUntis setzen',
      href: `/klassenleitung?k=${encodeURIComponent(name)}`, aktion: 'Ansehen'
    });
  }
  return out;
}

export interface FruehEintrag { sid: string; name: string; kursId: string; kurs: string; aufmerksam: boolean; rot: boolean; texte: string[] }

/** Frühwarnung: wer „Aufmerksamkeit braucht“ einzeln, alle übrigen je Klasse zusammengefasst. */
export function fruehAufgaben(f: FruehEintrag[]): Aufgabe[] {
  const out: Aufgabe[] = [];
  for (const x of f.filter((x) => x.aufmerksam))
    out.push({ schluessel: `frueh|${x.kursId}|${x.sid}`, art: 'frueh', dring: 2, ton: 'warn', titel: `${x.name} braucht Aufmerksamkeit`,
      unter: [x.kurs, ...x.texte].join(' · '), href: `/schueler/${x.sid}?kurs=${x.kursId}`, aktion: 'Ansehen' });
  const jeKurs = new Map<string, { kurs: string; unter: number; kippe: number }>();
  for (const x of f.filter((x) => !x.aufmerksam)) {
    const z = jeKurs.get(x.kursId) ?? { kurs: x.kurs, unter: 0, kippe: 0 };
    if (x.rot) z.unter++; else z.kippe++;
    jeKurs.set(x.kursId, z);
  }
  for (const [id, z] of jeKurs) {
    const teile = [z.unter && `${z.unter} unter der Grenze`, z.kippe && `${z.kippe} auf der Kippe`].filter(Boolean);
    out.push({ schluessel: `frueh|${id}`, art: 'frueh', dring: z.unter ? 2 : 1, ton: z.unter ? 'warn' : 'hinweis',
      titel: `${z.kurs}: ${teile.join(', ')}`, unter: 'Frühwarnung', href: `/kurs/${id}`, aktion: 'Noten' });
  }
  return out;
}
