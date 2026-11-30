// Klausurauswertung (Phase 4, Backlog P12, E156): Leistungsspiegel, Drittel-Regel, Vorschlag der drei Arbeiten,
// Daten für die Vordrucke „Einreichen von Klassenarbeiten“ und „Aktenvermerk – Genehmigung“.
// Regeln und Vordrucke schlank aus EWH übernommen (Ausnahme E134): EWH app/formulare.py, formats.genehmigungspflichtig.
// Reine Funktionen ohne Speicher, getestet in tests/klausur.test.ts.
import type { Kurs, Leistung, Profil } from './typen.ts';
import { bestanden, zellSchluessel } from './rechnen.ts';
import { spiegelNote } from './auswertung.ts';

/** Spalten wie auf den Vordrucken: Notenpunkte, Note, von, bis. Ab „4–1“ beginnt der umrandete Ausfall-Bereich. */
export const SPIEGEL_SPALTEN = [
  { np: '15–13', note: 1, von: 13, bis: 15 },
  { np: '12–10', note: 2, von: 10, bis: 12 },
  { np: '9–7', note: 3, von: 7, bis: 9 },
  { np: '6–5', note: 4, von: 5, bis: 6 },
  { np: '4–1', note: 5, von: 1, bis: 4 },
  { np: '0', note: 6, von: 0, bis: 0 }
] as const;

/** Wortlaut des Vermerks der Fachbereichsleitung im Aktenvermerk. */
export const FBL_PUNKTE = [
  'Inhalte der Klassenarbeit stimmen mit dem Lehrplan überein.',
  'Umfang und Schwierigkeitsgrad der Klassenarbeit sind angemessen.',
  'Die Dauer der Behandlung des Stoffes im Unterricht ist angemessen.',
  'Die Formulierung der Aufgabenstellung ist angemessen.',
  'Die Korrektur ist nachvollziehbar.'
];

/** Muss genehmigt werden, wenn mehr als ein Drittel nicht bestanden hat (FOS 0–4 NP, OSZ Note 5/6). Genau ein Drittel = einreichen. */
export const genehmigungspflichtig = (ausfaelle: number, bewertet: number) => bewertet > 0 && ausfaelle * 3 > bewertet;

/** Höchstzahl Ausfälle, bei der noch eingereicht wird. */
export const hoechstensAusfaelle = (bewertet: number) => Math.floor(bewertet / 3);

export interface Arbeit {
  sid: string;
  wert: number; // NP bzw. Note
  art?: 'gut' | 'durchschnittlich' | 'schwach';
}

export interface KlausurErgebnis {
  spalten: number[]; // Anzahl je Vordruck-Spalte (Note 1–6)
  werte: Arbeit[]; // alle bewerteten Arbeiten
  bewertet: number;
  ausfaelle: number;
  nicht: string[]; // nicht mitgeschrieben: E, offen, UE (Nachschreiben noch nicht eingetragen)
  leer: string[]; // noch keine Note und kein Status
  schnitt: number | null;
  genehmigung: boolean;
  vollstaendig: boolean; // keine leeren Zellen und niemand mit offenem Nachschreiben (E/offen)
}

/** Ergebnis einer Klausur. Wer nachgeschrieben hat, steht mit seiner Note in derselben Zelle und zählt mit.
 *  UE zählt im Notenbuch als schlechtester Wert, auf dem Vordruck aber als „nicht mitgeschrieben“ (wie in EWH). */
export function klausurErgebnis(kurs: Pick<Kurs, 'profil' | 'zellen'>, l: Pick<Leistung, 'id'>, ids: string[]): KlausurErgebnis {
  const spalten = [0, 0, 0, 0, 0, 0];
  const werte: Arbeit[] = [];
  const nicht: string[] = [];
  const leer: string[] = [];
  let ausfaelle = 0;
  let summe = 0;
  let wartet = 0;
  for (const sid of ids) {
    const z = kurs.zellen[zellSchluessel(l.id, sid)];
    if (z?.status) {
      nicht.push(sid);
      if (z.status !== 'UE') wartet++;
      continue;
    }
    if (z?.wert === undefined) { leer.push(sid); continue; }
    werte.push({ sid, wert: z.wert });
    summe += z.wert;
    spalten[spiegelNote(kurs.profil, z.wert) - 1]++;
    if (!bestanden(kurs.profil, z.wert)) ausfaelle++;
  }
  return {
    spalten, werte, bewertet: werte.length, ausfaelle, nicht, leer,
    schnitt: werte.length ? summe / werte.length : null,
    genehmigung: genehmigungspflichtig(ausfaelle, werte.length),
    vollstaendig: !leer.length && !wartet
  };
}

/** „besser als“ im Maß des Profils (FOS: mehr Punkte, OSZ: kleinere Note). */
const besser = (profil: Profil, a: number, b: number) => (profil === 'FOS' ? a > b : a < b);

/** Drei Arbeiten zum Einreichen: die beste, eine durchschnittliche (am nächsten am Schnitt) und die schwächste.
 *  Bei Gleichstand entscheidet der Name, damit der Vorschlag stabil bleibt (wie EWH formulare.vorschlag). */
export function vorschlag(profil: Profil, werte: Arbeit[], nameVon: (sid: string) => string): Arbeit[] {
  const kand = [...werte].sort((a, b) => nameVon(a.sid).localeCompare(nameVon(b.sid), 'de') || a.sid.localeCompare(b.sid));
  if (!kand.length) return [];
  let gut = kand[0];
  for (const a of kand) if (besser(profil, a.wert, gut.wert)) gut = a;
  const rest1 = kand.filter((a) => a !== gut);
  let schwach: Arbeit | undefined = rest1[0];
  for (const a of rest1) if (besser(profil, schwach!.wert, a.wert)) schwach = a;
  const rest = rest1.filter((a) => a !== schwach);
  const out: Arbeit[] = [{ ...gut, art: 'gut' }];
  if (rest.length) {
    const schnitt = kand.reduce((s, a) => s + a.wert, 0) / kand.length;
    let mitte = rest[0];
    for (const a of rest) if (Math.abs(a.wert - schnitt) < Math.abs(mitte.wert - schnitt)) mitte = a;
    out.push({ ...mitte, art: 'durchschnittlich' });
  }
  if (schwach) out.push({ ...schwach, art: 'schwach' });
  return out;
}

/** Eigene Auswahl der Lehrkraft (gespeichert an der Leistung) gewinnt; fehlt eine gewählte Arbeit inzwischen, gilt dort der Vorschlag. */
export function auswahl(profil: Profil, werte: Arbeit[], gewaehlt: (string | undefined)[] | undefined, nameVon: (sid: string) => string): Arbeit[] {
  const v = vorschlag(profil, werte, nameVon);
  if (!gewaehlt?.length) return v;
  return v.map((a, i) => {
    const sid = gewaehlt[i];
    const w = sid ? werte.find((x) => x.sid === sid) : undefined;
    return w ? { ...w, art: a.art } : a;
  });
}

export interface VordruckDaten {
  klasse: string;
  fach: string;
  datumNr: string; // „12.11.2026 · Nr. 1“
  lehrkraft: string;
  thema: string;
  dauer: string;
  stunden: string;
  fachsemester: string;
  spalten: number[];
  nicht: number;
  bewertet: number;
  ausfaelle: number;
}

const datumLang = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');

/** Was die Vordrucke vorausgefüllt brauchen. Fehlende Angaben bleiben leer zum Ausfüllen von Hand. */
export function vordruck(kurs: Pick<Kurs, 'klasse' | 'name' | 'fach'>, l: Leistung, erg: KlausurErgebnis, lehrkraft: string): VordruckDaten {
  const a = l.klausur ?? {};
  return {
    klasse: kurs.klasse || kurs.name,
    fach: kurs.fach,
    datumNr: [datumLang(l.datum), a.nr ? `Nr. ${a.nr}` : ''].filter(Boolean).join(' · '),
    lehrkraft,
    thema: a.thema ?? '',
    dauer: a.dauer ?? '',
    stunden: a.stunden ?? '',
    fachsemester: a.fachsemester ?? '',
    spalten: erg.spalten,
    nicht: erg.nicht.length,
    bewertet: erg.bewertet,
    ausfaelle: erg.ausfaelle
  };
}

/** Kurzer Stand für Notenbuch und Auswertung, z. B. „3 von 22 nicht bestanden · einreichen“. */
export function kurzText(profil: Profil, erg: KlausurErgebnis): string {
  if (!erg.bewertet) return 'noch keine Noten';
  const grenze = profil === 'FOS' ? 'unter 5 NP' : 'schlechter als 4';
  return `${erg.ausfaelle} von ${erg.bewertet} ${grenze} · ${erg.genehmigung ? 'Genehmigung nötig' : 'einreichen'}`;
}
