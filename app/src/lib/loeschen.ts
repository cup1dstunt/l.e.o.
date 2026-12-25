// EF13: Aufbewahrung und Löschen (Löschkonzept, docs/LOESCHKONZEPT.md).
// L.E.O. löscht nie von sich aus. Es zeigt, was nach der Aufbewahrungsfrist fällig ist, und löscht erst auf Knopfdruck.
// Frist: Ende des Schuljahres (31. Juli), in dem ein Eintrag entstand, plus N Schuljahre (Einstellung, Vorschlag 1).
// Angelehnt an die Berliner Schuldatenverordnung (SchuldatenV vom 7.8.2023, § 16): löschen, sobald nicht mehr nötig;
// Sammelunterlagen laufen ab Ende des Schuljahres, in dem sie entstanden. Die verbindliche Frist legt die Schule fest.
import type { Daten, Kurs } from './typen.ts';

/** Vorschlag, bis die Schule entschieden hat: ein Schuljahr nach dem Ende des Schuljahres, in dem der Eintrag entstand. */
export const AUFBEWAHRUNG_STANDARD = 1;

/** Letzter Tag (31. Juli) des Schuljahres, zu dem ein Datum JJJJ-MM-TT gehört. */
export function schuljahrEnde(datum: string): string {
  const j = Number(datum.slice(0, 4));
  const m = Number(datum.slice(5, 7));
  return `${m >= 8 ? j + 1 : j}-07-31`;
}

/** Bis wann ein Eintrag vom Datum aufbewahrt wird (einschließlich). */
export function aufbewahrenBis(datum: string, jahre: number): string {
  const ende = schuljahrEnde(datum);
  return `${Number(ende.slice(0, 4)) + jahre}${ende.slice(4)}`;
}

/** Ist ein Eintrag vom Datum am Tag `heute` (JJJJ-MM-TT) zum Löschen fällig? */
export const faellig = (datum: string | undefined, heute: string, jahre: number) => !!datum && aufbewahrenBis(datum.slice(0, 10), jahre) < heute;

export interface LoeschPosten {
  art: 'klasse' | 'halbjahr' | 'eintraege' | 'schueler';
  kursId?: string;
  halbjahrId?: string;
  titel: string; // „BKA 24-1 Wirtschaft (beendet 2025-07-10)“
  bis: string; // aufbewahrt bis
  zahlen: { muendlich: number; fehlzeiten: number; verspaetungen: number; notizen: number; noten: number };
}

export interface LoeschPlan {
  jahre: number;
  posten: LoeschPosten[];
  summe: LoeschPosten['zahlen'] & { klassen: number; halbjahre: number; schueler: number };
}

const null5 = () => ({ muendlich: 0, fehlzeiten: 0, verspaetungen: 0, notizen: 0, noten: 0 });
const datumVon = (x: { zeit?: string; datum?: string }) => (x.zeit ?? x.datum ?? '').slice(0, 10);

/** Letztes Datum, an dem eine beendete Klasse noch Daten hatte (beendet am, sonst letzter Eintrag). */
function klasseZuletzt(d: Daten, k: Kurs): string {
  let z = (k.archiviert ?? '').slice(0, 10);
  for (const h of k.halbjahre ?? []) if (h.bis > z) z = h.bis;
  return z;
}

/**
 * Was ist am Tag `heute` fällig? Rechnet nur, ändert nichts.
 * - beendete Klassen (Archiv), deren letztes Schuljahr samt Frist vorbei ist: ganz
 * - abgeschlossene Halbjahre laufender Klassen: das Archiv-Notenbuch
 * - einzelne Einträge laufender Klassen (Smileys, Fehlzeiten, Verspätungen) und Notizen: nach ihrem Datum
 * - Schüler, die danach in keiner Klasse mehr sind und keine Einträge mehr haben
 * Testklassen (erfundene Namen) bleiben außen vor.
 */
export function loeschPlan(d: Daten, heute: string, jahre = d.einstellungen.aufbewahrung ?? AUFBEWAHRUNG_STANDARD): LoeschPlan {
  const posten: LoeschPosten[] = [];
  const weg = loeschAuswahl(d, heute, jahre);
  for (const k of d.kurse) {
    if (k.test) continue;
    if (weg.klassen.has(k.id)) {
      const z = null5();
      z.noten = Object.keys(k.zellen).length + (k.halbjahre ?? []).reduce((a, h) => a + Object.keys(h.zellen).length, 0);
      z.muendlich = d.mitarbeit.filter((x) => x.kursId === k.id).length;
      z.fehlzeiten = d.fehlzeiten.filter((x) => x.kursId === k.id).length;
      z.verspaetungen = d.verspaetungen.filter((x) => x.kursId === k.id).length;
      posten.push({ art: 'klasse', kursId: k.id, titel: `${k.name} (beendet)`, bis: aufbewahrenBis(klasseZuletzt(d, k), jahre), zahlen: z });
      continue;
    }
    for (const h of k.halbjahre ?? []) {
      if (!weg.halbjahre.has(`${k.id}|${h.id}`)) continue;
      const z = null5();
      z.noten = Object.keys(h.zellen).length;
      posten.push({ art: 'halbjahr', kursId: k.id, halbjahrId: h.id, titel: `${k.name}: Notenbuch ${h.name}`, bis: aufbewahrenBis(h.bis, jahre), zahlen: z });
    }
    const z = null5();
    let bis = '';
    const merke = (x: { zeit?: string; datum?: string }) => { const b = aufbewahrenBis(datumVon(x), jahre); if (b > bis) bis = b; };
    for (const x of d.mitarbeit) if (x.kursId === k.id && weg.eintraege.has(x.id)) { z.muendlich++; merke(x); }
    for (const x of d.fehlzeiten) if (x.kursId === k.id && weg.eintraege.has(x.id)) { z.fehlzeiten++; merke(x); }
    for (const x of d.verspaetungen) if (x.kursId === k.id && weg.eintraege.has(x.id)) { z.verspaetungen++; merke(x); }
    if (z.muendlich + z.fehlzeiten + z.verspaetungen) posten.push({ art: 'eintraege', kursId: k.id, titel: `${k.name}: alte Einträge`, bis, zahlen: z });
  }
  const notizen = d.notizen.filter((n) => weg.eintraege.has(n.id));
  if (notizen.length) {
    const z = null5();
    z.notizen = notizen.length;
    posten.push({ art: 'eintraege', titel: 'Notizen zu Schülern', bis: notizen.map((n) => aufbewahrenBis(n.datum, jahre)).sort().at(-1)!, zahlen: z });
  }
  if (weg.schueler.size) posten.push({ art: 'schueler', titel: `${weg.schueler.size} Schüler ohne Klasse`, bis: '', zahlen: null5() });
  const summe = { ...null5(), klassen: weg.klassen.size, halbjahre: weg.halbjahre.size, schueler: weg.schueler.size };
  for (const p of posten) for (const k of Object.keys(summe) as (keyof typeof p.zahlen)[]) if (k in p.zahlen) summe[k] += p.zahlen[k];
  return { jahre, posten, summe };
}

/** Kennungen von allem, was fällig ist. */
function loeschAuswahl(d: Daten, heute: string, jahre: number) {
  const klassen = new Set<string>();
  const halbjahre = new Set<string>();
  const eintraege = new Set<string>();
  for (const k of d.kurse) {
    if (k.test) continue;
    if (k.archiviert && faellig(klasseZuletzt(d, k), heute, jahre)) { klassen.add(k.id); continue; }
    for (const h of k.halbjahre ?? []) if (faellig(h.bis, heute, jahre)) halbjahre.add(`${k.id}|${h.id}`);
  }
  const test = new Set(d.kurse.filter((k) => k.test).map((k) => k.id));
  const alt = (x: { id: string; kursId?: string; zeit?: string; datum?: string }) => !klassen.has(x.kursId ?? '') && !test.has(x.kursId ?? '') && faellig(datumVon(x), heute, jahre);
  for (const x of d.mitarbeit) if (alt(x)) eintraege.add(x.id);
  for (const x of d.fehlzeiten) if (alt(x)) eintraege.add(x.id);
  for (const x of d.verspaetungen) if (alt(x)) eintraege.add(x.id);
  for (const x of d.notizen) if (faellig(x.datum, heute, jahre)) eintraege.add(x.id);
  // Schüler: nur wer durch dieses Löschen ohne Klasse und ohne Einträge dasteht (sonst bleiben z. B. frisch eingelesene Schüler)
  const kandidaten = new Set<string>();
  for (const k of d.kurse) if (klassen.has(k.id)) for (const s of k.schueler) kandidaten.add(s);
  for (const x of [...d.mitarbeit, ...d.fehlzeiten, ...d.verspaetungen, ...d.notizen]) if (eintraege.has(x.id)) kandidaten.add(x.schuelerId);
  const bleibt = new Set<string>();
  for (const k of d.kurse) if (!klassen.has(k.id)) for (const s of k.schueler) bleibt.add(s);
  const kursWeg = (x: { kursId?: string; id: string }) => klassen.has(x.kursId ?? '') || eintraege.has(x.id);
  for (const x of [...d.mitarbeit, ...d.fehlzeiten, ...d.verspaetungen]) if (!kursWeg(x)) bleibt.add(x.schuelerId);
  for (const x of d.notizen) if (!eintraege.has(x.id)) bleibt.add(x.schuelerId);
  const schueler = new Set<string>();
  for (const id of kandidaten) if (!bleibt.has(id) && d.schueler.some((s) => s.id === id)) schueler.add(id);
  return { klassen, halbjahre, eintraege, schueler };
}

/**
 * Löscht alles Fällige aus den Daten (ändert `d`). Der Abgleich trägt das Löschen auf die anderen Geräte und den Server.
 * Gibt den Plan zurück, nach dem gelöscht wurde.
 */
export function loeschen(d: Daten, heute: string, jahre = d.einstellungen.aufbewahrung ?? AUFBEWAHRUNG_STANDARD): LoeschPlan {
  const plan = loeschPlan(d, heute, jahre);
  const weg = loeschAuswahl(d, heute, jahre);
  const raus = <T>(liste: T[], ok: (x: T) => boolean) => { for (let i = liste.length - 1; i >= 0; i--) if (!ok(liste[i])) liste.splice(i, 1); };
  const kursOk = (x: { kursId?: string; id: string }) => !weg.klassen.has(x.kursId ?? '') && !weg.eintraege.has(x.id);
  raus(d.mitarbeit, kursOk);
  raus(d.fehlzeiten, kursOk);
  raus(d.verspaetungen, kursOk);
  raus(d.notizen, (n) => !weg.eintraege.has(n.id) && !weg.schueler.has(n.schuelerId));
  raus(d.material, (m) => !weg.klassen.has(m.kursId));
  raus(d.stundenplan, (s) => !weg.klassen.has(s.kursId));
  // Termine nur dieser Klassen fallen weg, gemeinsame Termine verlieren nur die Klasse
  const terminWeg = new Set<string>();
  for (const t of d.termine) if (t.kursIds?.some((k) => weg.klassen.has(k))) {
    t.kursIds = t.kursIds.filter((k) => !weg.klassen.has(k));
    if (!t.kursIds.length && !t.quelle) terminWeg.add(t.id);
  }
  raus(d.termine, (t) => !terminWeg.has(t.id));
  for (const n of d.nachschreiben) n.faelle = n.faelle.filter((f) => !weg.klassen.has(f.split('|')[0]) && !weg.schueler.has(f.split('|')[2]));
  raus(d.nachschreiben, (n) => n.faelle.length > 0);
  raus(d.kurse, (k) => !weg.klassen.has(k.id));
  for (const k of d.kurse) if (k.halbjahre?.some((h) => weg.halbjahre.has(`${k.id}|${h.id}`))) k.halbjahre = k.halbjahre.filter((h) => !weg.halbjahre.has(`${k.id}|${h.id}`));
  // Reste zu gelöschten Schülern in den übrigen Klassen (Noten, Endnoten, Vermerke aus der Zeit vor dem Wechsel)
  for (const k of d.kurse) for (const sid of weg.schueler) {
    for (const z of Object.keys(k.zellen)) if (z.endsWith(`:${sid}`)) delete k.zellen[z];
    if (k.endnoten?.[sid] !== undefined) delete k.endnoten[sid];
    if (k.nVermerk?.[sid]) delete k.nVermerk[sid];
    if (k.eintritt?.[sid]) delete k.eintritt[sid];
    for (const z of Object.keys(k.abgegeben ?? {})) if (z.endsWith(`:${sid}`)) delete k.abgegeben![z];
  }
  raus(d.schueler, (s) => !weg.schueler.has(s.id));
  return plan;
}
