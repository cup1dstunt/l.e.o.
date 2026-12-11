// Aufgabensuche in Strg+K (E232, Plan docs/konzept/aufgabensuche/PLAN.md): Die Lehrkraft beschreibt eine Tätigkeit
// („quiz erstellen“, „nachschreiber eintragen“) und landet am richtigen Arbeitsschritt. Rein lokal: kein Sprachmodell,
// keine Tippfehler-Bibliothek, Suchtexte werden weder gespeichert noch gesendet. Das Öffnen schreibt keine Daten.
import { istAn, type ModulId } from './module.ts';
import { naechsterBlock } from './semester.ts';
import type { Daten, Einstellungen, Kurs } from './typen.ts';

export type AufgabenKontext = 'keiner' | 'klasse' | 'fall';

export interface Aufgabe {
  id: string;
  text: string; // Anzeigetext der Tätigkeit
  ziel: string; // wohin es geht (Nebenzeile)
  woerter: string[]; // Synonyme, beliebig geschrieben (werden normalisiert)
  modul: ModulId;
  kontext: AufgabenKontext;
}

/** Katalog. Nur Ziele, die heute schon eine eigene Seite haben. */
export const AUFGABEN: Aufgabe[] = [
  { id: 'quiz', text: 'Quiz erstellen', ziel: 'Interaktiver Unterricht · neuer Quizentwurf', modul: 'interaktiv', kontext: 'keiner',
    woerter: ['neues quiz', 'quiz anlegen', 'quiz vorbereiten', 'quiz bauen', 'kahoot', 'wettkampf erstellen'] },
  { id: 'umfrage', text: 'Umfrage vorbereiten', ziel: 'Interaktiver Unterricht · neue Umfrage', modul: 'interaktiv', kontext: 'keiner',
    woerter: ['umfrage', 'umfrage erstellen', 'neue umfrage', 'abstimmung', 'abstimmung erstellen', 'wortwolke', 'blitzumfrage'] },
  { id: 'nachschreiben', text: 'Nachschreiber eintragen', ziel: 'Nachschreiben · offener Fall', modul: 'nachschreiben', kontext: 'fall',
    woerter: ['nachschreiben', 'nachschreibetermin', 'nachschreibetermin planen', 'nachschreiber', 'klausur verpasst', 'klausur nachschreiben', 'nachholtermin'] },
  { id: 'sitzplan', text: 'Sitzplan ändern', ziel: 'Sitzplan der Klasse', modul: 'sitzplan', kontext: 'klasse',
    woerter: ['plätze tauschen', 'platz tauschen', 'sitzordnung', 'sitzordnung ändern', 'sitzplan bearbeiten', 'umsetzen'] },
  { id: 'note', text: 'Note eintragen', ziel: 'Notenbuch der Klasse', modul: 'notenbuch', kontext: 'klasse',
    woerter: ['noten eingeben', 'noten eintragen', 'note eingeben', 'klausur eintragen', 'test eintragen', 'bewerten'] },
  { id: 'stunde', text: 'Stunde planen', ziel: 'Stundenblatt der nächsten Stunde', modul: 'planung', kontext: 'klasse',
    woerter: ['stundenblatt', 'unterricht vorbereiten', 'stunde vorbereiten', 'unterricht planen', 'nächste stunde planen'] },
  { id: 'fehlzeiten', text: 'Fehlzeiten ansehen', ziel: 'Anwesenheit und Fehlzeiten der Klasse', modul: 'anwesenheit', kontext: 'klasse',
    woerter: ['fehlstunden', 'abwesenheit', 'abwesenheiten', '30 prozent', 'fehlzeitenquote', 'verspätungen ansehen'] },
  { id: 'zeugnis', text: 'Zeugnisliste', ziel: 'Halbjahresende · Zeugnisliste der Klasse', modul: 'halbjahr', kontext: 'klasse',
    woerter: ['endnoten', 'notenschluss', 'zeugnisnoten', 'zeugnis', 'halbjahresnoten']
  }
];

/** Kleinschreibung, Umlaute als ae/oe/ue/ss, Satzzeichen weg, Leerraum zusammengefasst. */
export function normal(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/%/g, ' prozent ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface AufgabenTreffer {
  aufgabe: Aufgabe;
  rang: 1 | 2 | 3; // 1 exakt, 2 Anfang einer Wendung, 3 Wortkombination
}

/**
 * Passende Tätigkeiten zur Eingabe, höchstens `max` (Standard 3).
 * `namen`: normalisierte Wörter aus Schüler- und Klassennamen. Trifft ein einzelnes Eingabewort einen Namen
 * (Schülerin „Note“), zählt nur noch die exakte Tätigkeit, damit die Namenssuche nicht überlagert wird.
 */
export function aufgabenFinden(e: Pick<Einstellungen, 'module'> | undefined, eingabe: string, opt?: { namen?: Set<string>; max?: number }): AufgabenTreffer[] {
  const t = normal(eingabe);
  if (t.length < 3) return [];
  const worte = t.split(' ');
  const istName = worte.length === 1 && !!opt?.namen && [...opt.namen].some((n) => n.startsWith(t));
  const liste: (AufgabenTreffer & { idx: number })[] = [];
  AUFGABEN.forEach((a, idx) => {
    if (!istAn(e, a.modul)) return;
    const wendungen = [a.text, ...a.woerter].map(normal);
    let rang: 1 | 2 | 3 | 0 = 0;
    if (wendungen.includes(t)) rang = 1;
    else if (!istName && wendungen.some((w) => w.startsWith(t))) rang = 2;
    else if (!istName) {
      // Wortkombination: jedes Eingabewort ist der Anfang eines Worts derselben Wendung („eintragen nachschreiber“)
      const passt = wendungen.some((w) => { const ww = w.split(' '); return worte.every((x) => ww.some((y) => y.startsWith(x))); });
      if (passt) rang = 3;
    }
    if (rang) liste.push({ aufgabe: a, rang, idx });
  });
  return liste.sort((a, b) => a.rang - b.rang || a.idx - b.idx).slice(0, opt?.max ?? 3).map(({ aufgabe, rang }) => ({ aufgabe, rang }));
}

/** Ziel einer Aufgabe ohne Kontext oder mit gewählter Klasse. Liest nur, schreibt nichts. */
export function aufgabeZiel(a: Aufgabe, d?: Pick<Daten, 'kurse'> & Partial<Daten>, kursId?: string, heute?: string): string {
  switch (a.id) {
    case 'quiz': return '/planung?reiter=interaktiv&neu=quiz';
    case 'umfrage': return '/planung?reiter=interaktiv&neu=umfrage';
    case 'nachschreiben': return kursId ? `/nachschreiben?kurs=${kursId}` : '/nachschreiben';
    case 'sitzplan': return `/sitzplan/${kursId}`;
    case 'note': return `/kurs/${kursId}`;
    case 'fehlzeiten': return `/anwesenheit/${kursId}`;
    case 'zeugnis': return `/halbjahr/${kursId}?ansicht=liste`;
    case 'stunde': {
      const kurs = d?.kurse.find((k) => k.id === kursId);
      let schluessel = '';
      try {
        if (kurs && heute) schluessel = naechsterBlock(d as Daten, kurs, heute)?.schluessel ?? '';
      } catch { /* ohne Stundenplan: Liste der kommenden Stunden */ }
      return `/planung/${kursId}?ansicht=stunden${schluessel ? `&stunde=${encodeURIComponent(schluessel)}` : ''}`;
    }
  }
  return '/';
}

export interface KlassenWahl {
  id: string;
  text: string; // Klasse · Fach
  neben: string; // „zuletzt genutzt“ oder Raum/Name zur Unterscheidung
}

/**
 * Klassen für die Wahl in Strg+K: zuletzt genutzte zuerst (Reihenfolge wie übergeben), dann die übrigen aktiven
 * nach Name. Gleiche „Klasse · Fach“ bekommen den Klassennamen bzw. Raum dazu, damit sie unterscheidbar bleiben.
 */
export function klassenWahl(kurse: Kurs[], zuletzt: string[] = []): KlassenWahl[] {
  const aktiv = kurse.filter((k) => !k.archiviert);
  const rang = (k: Kurs) => { const i = zuletzt.indexOf(k.id); return i < 0 ? Infinity : i; };
  const sortiert = [...aktiv].sort((a, b) => rang(a) - rang(b) || a.name.localeCompare(b.name, 'de'));
  const titel = (k: Kurs) => [k.klasse || k.name, k.fach].filter(Boolean).join(' · ');
  const gruppen = new Map<string, Kurs[]>();
  for (const k of aktiv) gruppen.set(titel(k), [...(gruppen.get(titel(k)) ?? []), k]);
  // Zusatz für Gleichnamige: das erste Merkmal, das innerhalb der Gruppe verschieden ist (Raum, Name), sonst Nummer
  const zusatz = (k: Kurs): string => {
    const g = gruppen.get(titel(k)) ?? [];
    if (g.length < 2) return '';
    for (const f of [(x: Kurs) => (x.raum ? `Raum ${x.raum}` : ''), (x: Kurs) => x.name]) {
      const werte = g.map(f);
      if (f(k) && new Set(werte).size === g.length) return f(k);
    }
    return `Nr. ${g.indexOf(k) + 1}`;
  };
  return sortiert.map((k) => ({
    id: k.id,
    text: titel(k),
    neben: [rang(k) < Infinity ? 'zuletzt genutzt' : '', zusatz(k)].filter(Boolean).join(' · ') || 'Klasse'
  }));
}
