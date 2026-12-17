// Halbjahresende (E143): Notenschluss je Klasse, Zeugnisliste zum Kopieren, Halbjahreswechsel mit Archiv.
// Reine Logik ohne Oberfläche, deshalb einzeln testbar (tests/halbjahr.test.ts).
//
// Grundsätze:
// - Gerechnet wird mit dem Rechenkern des Notenbuchs (rechnen.ts), Klausuren : AT fest 50 : 50 (E83).
// - L.E.O. legt keine Note ohne die Lehrkraft fest. „Eindeutige übernehmen“ übernimmt nur Vorschläge ohne offene Frage.
// - Über 30 % Fehlzeiten (auch entschuldigt, Basis WebUntis, Verspätungen zählen nicht, E62, E95) ist nur ein Hinweis
//   auf „N“. Entscheiden tut die Zeugniskonferenz; was sie beschließt, trägt die Lehrkraft selbst ein.
//   Die Regel gilt in FOS- und KA-Klassen (E134), je Klasse umstellbar.
// - Halbjahresnoten werden nicht geteilt (E29, E33). Die Zeugnisliste ist nur zum Abschreiben bzw. Kopieren.

import type { Daten, HalbjahrArchiv, Kurs, Leistung, Schueler } from './typen.ts';
import { rechne, zellSchluessel, type Ergebnis } from './rechnen.ts';
import { fehlzeitenVon, halbjahrRaum, isoDatum, istTestKurs, laufenderRaum, naechsterRaum, schuelerVon, FEHL_GRENZE, type Zeitraum } from './hilfen.ts';

/** Klasse noch im Unterricht (nicht beendet und archiviert). */
export const istAktiv = (k: Pick<Kurs, 'archiviert'>) => !k.archiviert;
export const aktiveKurse = (d: Pick<Daten, 'kurse'>) => d.kurse.filter(istAktiv);

/** Gilt die 30-%-Regel mit Zeugniskonferenz? FOS und KA-Klassen (E134), je Klasse umstellbar. */
export function mitKonferenz(k: Pick<Kurs, 'konferenz' | 'profil' | 'klasse' | 'name'>): boolean {
  if (k.konferenz !== undefined) return k.konferenz;
  return k.profil === 'FOS' || k.profil === 'FHR' || /^KA/i.test((k.klasse || k.name || '').trim());
}

const tage = (a: string, b: string) => Math.round((new Date(b + 'T12:00').getTime() - new Date(a + 'T12:00').getTime()) / 864e5);

/**
 * Welches Halbjahr schließt die Lehrkraft gerade ab? Das laufende. Ist das 2. Halbjahr nach Datum schon da (bis sechs
 * Wochen), die Klasse hat das 1. aber noch nicht abgeschlossen und noch keine Noten aus dem neuen, dann das 1.
 */
export function abschlussRaum(d: Pick<Daten, 'einstellungen'>, kurs: Kurs, jetzt = new Date()): Zeitraum {
  const r = laufenderRaum(d, kurs, jetzt);
  const heute = isoDatum(jetzt);
  const vorher = halbjahrRaum(d, isoDatum(new Date(new Date(r.von + 'T12:00').getTime() - 864e5)));
  if (kurs.halbjahre?.some((a) => a.id === vorher.id)) return r;
  if (tage(r.von, heute) > 42) return r;
  const neueNoten = kurs.leistungen.some((l) => (l.datum ?? (l.monat ? l.monat + '-01' : '')) >= r.von &&
    Object.entries(kurs.zellen).some(([k, z]) => k.startsWith(l.id + ':') && (z.wert !== undefined || z.status)));
  const alteNoten = Object.values(kurs.zellen).some((z) => z.wert !== undefined || z.status);
  return !neueNoten && alteNoten ? vorher : r;
}

// ---------- Notenschluss je Schüler ----------

/** Hat in dieser Spalte noch niemand einen Eintrag? */
export function spalteLeer(kurs: Kurs, leistungId: string): boolean {
  return !kurs.schueler.some((sid) => { const z = kurs.zellen[zellSchluessel(leistungId, sid)]; return !!z && (z.wert !== undefined || !!z.status); });
}

export interface SchuelerSchluss {
  s: Schueler;
  erg: Ergebnis;
  endnote?: number; // festgelegt
  vorschlag: number[]; // eine Note, bei OSZ und genau ,50 zwei
  eindeutig: boolean; // Vorschlag ohne offene Frage, „Eindeutige übernehmen“ darf ihn setzen
  offen: string[]; // was vor dem Festlegen noch zu klären ist
  geaendert: boolean; // festgelegt, aber die Rechnung ergibt inzwischen etwas anderes
  leer: string[]; // Klausuren und Tests ohne Eintrag
  sterne: { leistung: string; text: string }[]; // Vorbehalte (E42)
  fz: { stunden: number; gehalten: number; quote: number | null; hoch: boolean };
  n: boolean; // Konferenz hat „N“ beschlossen (von der Lehrkraft eingetragen)
  vorher?: { name: string; note?: number; n?: boolean }; // Endnote im Halbjahr davor (N19)
}

export function schuelerSchluss(d: Daten, kurs: Kurs, s: Schueler, raum: Zeitraum, jetzt = new Date()): SchuelerSchluss {
  const erg = rechne(kurs, s.id);
  const endnote = kurs.endnoten[s.id];
  // Eine Spalte, in der noch niemand etwas hat (z. B. Klausur 2 noch nicht geschrieben), ist kein Fehlen des Einzelnen
  const leer = kurs.leistungen
    .filter((l) => l.gruppe !== 'mitarbeit' && !spalteLeer(kurs, l.id))
    .filter((l) => { const z = kurs.zellen[zellSchluessel(l.id, s.id)]; return !z || (z.wert === undefined && !z.status); })
    .map((l) => l.name);
  const sterne = kurs.leistungen.flatMap((l) => {
    const t = kurs.zellen[zellSchluessel(l.id, s.id)]?.stern;
    return t ? [{ leistung: l.name, text: t }] : [];
  });
  const f = fehlzeitenVon(d, kurs.id, s.id, jetzt, raum);
  const hoch = mitKonferenz(kurs) && (f.quote ?? 0) > FEHL_GRENZE + 1e-9;
  const offen: string[] = [];
  if (erg.gesamt === null) offen.push('noch keine Noten');
  else if (erg.klausuren === null) offen.push('noch keine Klausurnote');
  if (erg.nachschreiben.length) offen.push(`Nachschreiben offen: ${erg.nachschreiben.join(', ')}`);
  if (erg.vorschlag.length > 1) offen.push(`genau ,50: ${erg.vorschlag.join(' oder ')}, du entscheidest`);
  if (leer.length) offen.push(`${leer.length === 1 ? 'leer' : `${leer.length} leer`}: ${leer.join(', ')}`);
  if (sterne.length) offen.push(`${sterne.length === 1 ? 'Vorbehalt' : `${sterne.length} Vorbehalte`} (★)`);
  const a = kurs.halbjahre?.[0];
  const vorher = a && a.schueler.includes(s.id) ? { name: a.name, note: a.endnoten[s.id], n: !!a.nVermerk?.[s.id] } : undefined;
  return {
    s, erg, endnote, vorschlag: erg.vorschlag,
    eindeutig: erg.vorschlag.length === 1 && erg.klausuren !== null && !erg.nachschreiben.length && !leer.length && !sterne.length,
    offen,
    geaendert: endnote !== undefined && erg.vorschlag.length > 0 && !erg.vorschlag.includes(endnote),
    leer, sterne,
    fz: { stunden: f.stunden, gehalten: f.basis.gehalten, quote: f.quote, hoch },
    n: !!kurs.nVermerk?.[s.id],
    vorher
  };
}

export interface KlassenSchluss {
  kurs: Kurs;
  raum: Zeitraum;
  zeilen: SchuelerSchluss[];
  festgelegt: number;
  eindeutigOffen: number; // eindeutige Vorschläge, noch nicht festgelegt
  klaeren: number; // nicht festgelegt und nicht eindeutig
  nachschreiben: number; // Schüler mit offenem Nachschreiben
  hoch: number; // über 30 % Fehlzeiten
  geaendert: number;
  leereSpalten: string[]; // Klausuren und Tests ganz ohne Eintrag (vergessen oder noch nicht geschrieben?)
  fertig: boolean; // alle festgelegt
}

export function klassenSchluss(d: Daten, kurs: Kurs, jetzt = new Date()): KlassenSchluss {
  const raum = abschlussRaum(d, kurs, jetzt);
  const zeilen = schuelerVon(d, kurs).map((s) => schuelerSchluss(d, kurs, s, raum, jetzt));
  const offenFest = zeilen.filter((z) => z.endnote === undefined);
  return {
    kurs, raum, zeilen,
    festgelegt: zeilen.length - offenFest.length,
    eindeutigOffen: offenFest.filter((z) => z.eindeutig).length,
    klaeren: offenFest.filter((z) => !z.eindeutig).length,
    nachschreiben: zeilen.filter((z) => z.erg.nachschreiben.length).length,
    hoch: zeilen.filter((z) => z.fz.hoch).length,
    geaendert: zeilen.filter((z) => z.geaendert).length,
    leereSpalten: kurs.leistungen.filter((l) => l.gruppe !== 'mitarbeit' && spalteLeer(kurs, l.id)).map((l) => l.name),
    fertig: zeilen.length > 0 && offenFest.length === 0
  };
}

/** „Eindeutige übernehmen“: setzt den Vorschlag bei allen, die noch keine Endnote haben und keine offene Frage. */
export function eindeutigeUebernehmen(kurs: Kurs, zeilen: SchuelerSchluss[]): string[] {
  const gesetzt: string[] = [];
  for (const z of zeilen) {
    if (z.endnote !== undefined || !z.eindeutig) continue;
    kurs.endnoten[z.s.id] = z.vorschlag[0];
    gesetzt.push(z.s.id);
  }
  return gesetzt;
}

// ---------- Zeugnisliste ----------

export interface ZeugnisZeile {
  nr: number;
  sid: string;
  nachname: string;
  vorname: string;
  note: string; // „9“, „N“ oder leer
  quote: number | null;
  hinweis: string;
}

export type Reihe = 'nachname' | 'vorname';

/** Zeilen der Zeugnisliste aus der laufenden Klasse oder einem abgeschlossenen Halbjahr. */
export function zeugnisZeilen(d: Daten, kurs: Kurs, archiv?: HalbjahrArchiv, reihe: Reihe = 'nachname', jetzt = new Date()): ZeugnisZeile[] {
  const ids = archiv?.schueler ?? kurs.schueler;
  const endnoten = archiv?.endnoten ?? kurs.endnoten;
  const nv = archiv ? archiv.nVermerk : kurs.nVermerk;
  const quelle = archiv ? archivAlsKurs(kurs, archiv) : kurs;
  const raum = archiv ? undefined : abschlussRaum(d, kurs, jetzt);
  const schueler = ids.map((id) => d.schueler.find((s) => s.id === id)).filter((s): s is Schueler => !!s);
  const vergleich = (a: Schueler, b: Schueler) => reihe === 'vorname'
    ? a.vorname.localeCompare(b.vorname, 'de') || a.nachname.localeCompare(b.nachname, 'de')
    : a.nachname.localeCompare(b.nachname, 'de') || a.vorname.localeCompare(b.vorname, 'de');
  const konf = mitKonferenz(quelle);
  return schueler.sort(vergleich).map((s, i) => {
    const quote = archiv ? archiv.fehl?.[s.id]?.quote ?? null : fehlzeitenVon(d, kurs.id, s.id, jetzt, raum).quote;
    const n = !!nv?.[s.id];
    const fest = endnoten[s.id];
    const hinweise: string[] = [];
    if (fest === undefined && !n) {
      const v = rechne(quelle, s.id).vorschlag;
      hinweise.push(v.length ? `noch nicht festgelegt (Vorschlag ${v.join(' oder ')})` : 'noch nicht festgelegt');
    }
    if (n && fest !== undefined) hinweise.push(`N laut Konferenz, Note wäre ${fest}`);
    else if (konf && quote !== null && quote > FEHL_GRENZE + 1e-9 && !n) hinweise.push('über 30 % Fehlzeiten, N möglich (Konferenz)');
    return { nr: i + 1, sid: s.id, nachname: s.nachname, vorname: s.vorname, note: n ? 'N' : fest !== undefined ? String(fest) : '', quote, hinweis: hinweise.join('; ') };
  });
}

export const prozent = (q: number | null) => (q === null ? '' : `${Math.round(q * 100)} %`);

/**
 * Text zum Einfügen in Excel (Tabulator zwischen den Spalten, eine Zeile je Schüler).
 * `noten`: nur die Notenspalte in Listenreihenfolge, zum Einfügen in eine vorhandene Spalte.
 */
export function zeugnisText(zeilen: ZeugnisZeile[], spalten: 'alle' | 'noten', fos: boolean): string {
  if (spalten === 'noten') return zeilen.map((z) => z.note).join('\n');
  const kopf = ['Nr.', 'Nachname', 'Vorname', fos ? 'Punkte' : 'Note', 'Fehlzeiten', 'Hinweis'].join('\t');
  return [kopf, ...zeilen.map((z) => [z.nr, z.nachname, z.vorname, z.note, prozent(z.quote), z.hinweis].join('\t'))].join('\n');
}

// ---------- Halbjahreswechsel ----------

/** Archivstand als Klasse, damit Rechenweg und Tabelle mit derselben Logik lesbar sind (nur lesen, nie speichern). */
export function archivAlsKurs(kurs: Kurs, a: HalbjahrArchiv): Kurs {
  return { ...kurs, profil: a.profil, gewichte: a.gewichte, schueler: a.schueler, leistungen: a.leistungen, zellen: a.zellen, endnoten: a.endnoten, nVermerk: a.nVermerk };
}

/** Wie geht es mit der Klasse weiter? Hat sie laut WebUntis im nächsten Halbjahr keine Stunden mehr, endet sie. */
export function wechselVorschlag(d: Pick<Daten, 'einstellungen'>, kurs: Kurs, raum: Zeitraum): 'weiter' | 'beenden' {
  if (raum.nr === 2) return 'beenden'; // Schuljahresende: das neue Schuljahr kommt mit neuen Klassen aus WebUntis
  if (!kurs.untisStunden?.length) return 'weiter';
  const n = naechsterRaum(d, raum);
  return kurs.untisStunden.some((z) => { const t = z.slice(0, 10); return t >= n.von && t <= n.bis; }) ? 'weiter' : 'beenden';
}

const kopie = <T>(x: T): T => JSON.parse(JSON.stringify(x ?? null)) ?? undefined;

/** Erste Spalten im neuen Halbjahr: Klausur 1 und 2, Monatsnoten, wenn die Klasse sie bisher hatte. */
export function startLeistungen(kurs: Kurs, raum: Zeitraum, neueId: () => string): Leistung[] {
  const out: Leistung[] = [
    { id: neueId(), name: 'Klausur 1', art: 'Klausur', gruppe: 'klausuren', gewicht: 1 },
    { id: neueId(), name: 'Klausur 2', art: 'Klausur', gruppe: 'klausuren', gewicht: 1 }
  ];
  if (!kurs.leistungen.some((l) => l.monat)) return out;
  const t = new Date(raum.von.slice(0, 7) + '-01T12:00');
  while (isoDatum(t).slice(0, 7) <= raum.bis.slice(0, 7) && out.length < 9) {
    const m = isoDatum(t).slice(0, 7);
    out.push({ id: neueId(), name: t.toLocaleDateString('de-DE', { month: 'short' }).replace('.', ''), art: 'Monatsnote', gruppe: 'mitarbeit', gewicht: 1, monat: m });
    t.setMonth(t.getMonth() + 1);
  }
  return out;
}

/**
 * Halbjahr abschließen: Notenbuch, Endnoten, N-Vermerke und Fehlzeitenstand gehen ins Archiv der Klasse.
 * `weiter`: Die Klasse beginnt das nächste Halbjahr mit leerem Notenbuch (Klausur 1/2, Monatsnoten), Schüler, Sitzplan,
 *   Gewichte mündlich : Tests, Raster, Planung und Gruppen bleiben.
 * `beenden`: Die Klasse verschwindet aus Heute, Klassen, Stundenplan und Suche und steht nur noch im Archiv.
 * Smileys, Fehlzeiten und Verspätungen bleiben, wo sie sind (sie haben ein Datum).
 */
export function halbjahrAbschliessen(d: Daten, kurs: Kurs, raum: Zeitraum, art: 'weiter' | 'beenden', neueId: () => string, jetzt = new Date()): HalbjahrArchiv {
  const fehl: HalbjahrArchiv['fehl'] = {};
  for (const sid of kurs.schueler) {
    const f = fehlzeitenVon(d, kurs.id, sid, jetzt, raum);
    fehl[sid] = { stunden: f.stunden, gehalten: f.basis.gehalten, quote: f.quote };
  }
  const archiv: HalbjahrArchiv = {
    id: raum.id, name: raum.name, von: raum.von, bis: raum.bis, abgeschlossen: jetzt.toISOString(),
    profil: kurs.profil, gewichte: kopie(kurs.gewichte), schueler: [...kurs.schueler],
    leistungen: kopie(kurs.leistungen), zellen: kopie(kurs.zellen), endnoten: kopie(kurs.endnoten),
    ...(kurs.nVermerk && Object.keys(kurs.nVermerk).length ? { nVermerk: kopie(kurs.nVermerk) } : {}),
    fehl
  };
  const alteSpalten = new Set(kurs.leistungen.map((l) => l.id));
  kurs.halbjahre = [archiv, ...(kurs.halbjahre ?? []).filter((a) => a.id !== archiv.id)];
  kurs.leistungen = startLeistungen(kurs, naechsterRaum(d, raum), neueId);
  kurs.zellen = {};
  kurs.endnoten = {};
  delete kurs.nVermerk;
  kurs.stundenGehalten = 0;
  for (const p of kurs.projekte ?? []) if (p.leistungId && alteSpalten.has(p.leistungId)) p.abgeschlossen = true;
  if (art === 'beenden') kurs.archiviert = isoDatum(jetzt);
  return archiv;
}

/** Beendete Klasse zurückholen (z. B. versehentlich beendet). Das Archiv bleibt. */
export function zurueckholen(kurs: Kurs) {
  delete kurs.archiviert;
}

/** Halbjahr wieder öffnen: nur solange im neuen Halbjahr noch nichts eingetragen ist. */
export function kannWiederOeffnen(kurs: Kurs): boolean {
  return !!kurs.halbjahre?.length && !Object.keys(kurs.zellen).length && !Object.keys(kurs.endnoten).length;
}
export function wiederOeffnen(kurs: Kurs): boolean {
  if (!kannWiederOeffnen(kurs)) return false;
  const [a, ...rest] = kurs.halbjahre!;
  kurs.leistungen = kopie(a.leistungen);
  kurs.zellen = kopie(a.zellen);
  kurs.endnoten = kopie(a.endnoten);
  if (a.nVermerk) kurs.nVermerk = kopie(a.nVermerk);
  kurs.halbjahre = rest;
  delete kurs.archiviert;
  return true;
}

// ---------- Überblick für Heute ----------

/** Hinweis auf Heute: Notenschluss in höchstens 21 Tagen und noch Klassen offen. */
export function notenschlussHinweis(d: Daten, jetzt = new Date()): { tage: number; offen: number; klassen: number } | null {
  const ns = d.einstellungen.notenschluss;
  if (!ns) return null;
  const t = tage(isoDatum(jetzt), ns);
  if (t < 0 || t > 21) return null;
  const ks = aktiveKurse(d).filter((k) => !istTestKurs(k) && k.schueler.length);
  const offen = ks.filter((k) => !klassenSchluss(d, k, jetzt).fertig).length;
  return offen ? { tage: t, offen, klassen: ks.length } : null;
}
