// Konferenzvorbereitung (P4, E144): Klassenübersicht und ausführliches Blatt je Schüler über 30 % Fehlzeiten,
// für die Zeugniskonferenz in FOS- und KA-Klassen (E134). Reine Logik ohne Oberfläche (tests/konferenz.test.ts).
//
// Grundsätze:
// - Nur die eigenen Daten der Lehrkraft in diesem Fach (E29). Keine fremden Noten, keine Fehlzeiten anderer Fächer.
// - Fehlzeiten wie im Notenschluss: Halbjahr, auch entschuldigt, WebUntis gewinnt am selben Tag (E129, E143).
// - Verspätungen zählen nicht zur Quote (E95), stehen aber getrennt daneben.
// - L.E.O. entscheidet nichts. „N“ beschließt die Konferenz, die Lehrkraft trägt es ein.

import type { Daten, Fehlzeit, Kurs, Notiz, Schueler, Verspaetung } from './typen.ts';
import { rechne, zellSchluessel, zellWert, mittel, type Ergebnis } from './rechnen.ts';
import { fehlzeitenVon, verspaetungenVon, isoDatum, minuten, schuelerVon, istTestKurs, WOCHENTAGE, FEHL_GRENZE, type Zeitraum } from './hilfen.ts';
import { abschlussRaum, aktiveKurse, mitKonferenz } from './halbjahr.ts';

/** Ab hier gilt jemand als „knapp“: 25 % oder höchstens 4 Fehlstunden Spielraum bis 30 %. */
export const KNAPP_AB = 0.25;

const MONATE = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
export const monatName = (m: string) => `${MONATE[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;
const WT_LANG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag'];
const wtIndex = (iso: string) => new Date(iso + 'T12:00').getDay() - 1; // 0 = Mo … 4 = Fr, sonst außerhalb

type Fz = ReturnType<typeof fehlzeitenVon>;
export type Lage = 'drueber' | 'knapp' | '';

export function lageVon(fz: Fz): Lage {
  const q = fz.quote;
  if (q === null) return '';
  if (q > FEHL_GRENZE + 1e-9) return 'drueber';
  if (q >= KNAPP_AB || (fz.spielraum !== undefined && !fz.basis.beendet && fz.spielraum <= 4 && fz.stunden > 0)) return 'knapp';
  return '';
}

/** Stunden nach Status (nicht Tage): so rechnet auch die Quote. */
export function stundenNachStatus(liste: Pick<Fehlzeit, 'status' | 'stunden'>[]) {
  const r = { E: 0, UE: 0, offen: 0 };
  for (const f of liste) r[f.status] += f.stunden;
  return r;
}

// ---------- Klassenübersicht ----------

export interface KonferenzZeile {
  s: Schueler;
  fz: Fz;
  std: { E: number; UE: number; offen: number };
  lage: Lage;
  versp: { anzahl: number; minuten: number };
  erg: Ergebnis;
  endnote?: number;
  n: boolean; // Konferenz hat „N“ beschlossen
}

export interface KonferenzKlasse {
  kurs: Kurs;
  raum: Zeitraum;
  regel: boolean; // 30-%-Regel gilt in dieser Klasse (FOS/KA, E134)
  zeilen: KonferenzZeile[]; // nach Quote, höchste zuerst
  drueber: number;
  knapp: number;
  offenTage: number; // Fehltage, für die E/UE noch fehlt (alle Schüler)
}

export function konferenzKlasse(d: Daten, kurs: Kurs, jetzt = new Date()): KonferenzKlasse {
  const raum = abschlussRaum(d, kurs, jetzt);
  const zeilen = schuelerVon(d, kurs).map((s): KonferenzZeile => {
    const fz = fehlzeitenVon(d, kurs.id, s.id, jetzt, raum);
    const vs = verspaetungenImRaum(d, kurs.id, s.id, raum);
    return {
      s, fz, std: stundenNachStatus(fz.liste), lage: lageVon(fz),
      versp: { anzahl: vs.length, minuten: vs.reduce((a, v) => a + v.minuten, 0) },
      erg: rechne(kurs, s.id), endnote: kurs.endnoten[s.id], n: !!kurs.nVermerk?.[s.id]
    };
  }).sort((a, b) => (b.fz.quote ?? -1) - (a.fz.quote ?? -1) || a.s.nachname.localeCompare(b.s.nachname, 'de'));
  return {
    kurs, raum, regel: mitKonferenz(kurs), zeilen,
    drueber: zeilen.filter((z) => z.lage === 'drueber').length,
    knapp: zeilen.filter((z) => z.lage === 'knapp').length,
    offenTage: zeilen.reduce((a, z) => a + new Set(z.fz.liste.filter((f) => f.status === 'offen').map((f) => f.datum)).size, 0)
  };
}

/** Alle Klassen mit Konferenz (FOS/KA), Testklassen nur, solange es keine echten gibt. */
export function konferenzKlassen(d: Daten, jetzt = new Date()): KonferenzKlasse[] {
  const ks = aktiveKurse(d).filter((k) => k.schueler.length && mitKonferenz(k));
  const echt = ks.filter((k) => !istTestKurs(k));
  return (echt.length ? echt : ks).map((k) => konferenzKlasse(d, k, jetzt));
}

// ---------- Blatt je Schüler ----------

function verspaetungenImRaum(d: Daten, kursId: string, sid: string, raum: Zeitraum): Verspaetung[] {
  return verspaetungenVon(d, kursId, sid).filter((v) => v.datum >= raum.von && v.datum <= raum.bis).reverse(); // älteste zuerst
}

/** Gehaltene Unterrichtseinheiten je Monat aus den WebUntis-Terminen (wie stundenbasis, E129). Leer ohne Termine. */
export function gehaltenJeMonat(d: Daten, kurs: Kurs, raum: Zeitraum, jetzt = new Date()): Map<string, number> {
  const m = new Map<string, number>();
  if (!kurs.untisStunden?.length) return m;
  const ausfaelle = new Set(d.einstellungen?.untis?.ausfaelle ?? []);
  const heute = isoDatum(jetzt);
  const min = jetzt.getHours() * 60 + jetzt.getMinutes();
  for (const z of kurs.untisStunden) {
    const [datum, beginn, ende] = z.split('|');
    if (datum < raum.von || datum > raum.bis || ausfaelle.has(`${kurs.id}|${datum}|${beginn}`)) continue;
    if (!(datum < heute || (datum === heute && minuten(ende) <= min))) continue;
    const e = Math.max(1, Math.round((minuten(ende) - minuten(beginn)) / 45));
    m.set(datum.slice(0, 7), (m.get(datum.slice(0, 7)) ?? 0) + e);
  }
  return m;
}

export interface MonatZeile {
  monat: string; // JJJJ-MM
  name: string;
  E: number; UE: number; offen: number; // Fehlstunden
  tage: number; // Fehltage
  gehalten?: number; // gehaltene Stunden laut WebUntis
  quote?: number;
  verspaetet: number; // Anzahl
  minuten: number;
}

export interface Blatt {
  s: Schueler;
  kurs: Kurs;
  raum: Zeitraum;
  fz: Fz;
  std: { E: number; UE: number; offen: number };
  lage: Lage;
  tage: Fehlzeit[]; // alle Fehltage, älteste zuerst
  monate: MonatZeile[];
  wochentage: { name: string; tage: number; stunden: number; verspaetet: number }[];
  versp: { liste: Verspaetung[]; anzahl: number; minuten: number };
  muster: string[]; // Auffälligkeiten in Worten, ohne Wertung
  erg: Ergebnis;
  leistungen: { name: string; art: string; gruppe: string; datum?: string; anzeige: string; schnitt: number | null; stern?: string }[];
  endnote?: number;
  n: boolean;
  vorher?: { name: string; note?: number; n?: boolean; quote?: number | null };
  muendlich: { monat: string; name: string; anzahl: number; schnitt: number | null }[];
  notizen: Notiz[];
}

const tageVon = (l: { datum: string }[]) => new Set(l.map((x) => x.datum)).size;

export function konferenzBlatt(d: Daten, kurs: Kurs, sid: string, jetzt = new Date()): Blatt | null {
  const s = d.schueler.find((x) => x.id === sid);
  if (!s || !kurs.schueler.includes(sid)) return null;
  const raum = abschlussRaum(d, kurs, jetzt);
  const fz = fehlzeitenVon(d, kurs.id, sid, jetzt, raum);
  const tage = [...fz.liste].sort((a, b) => a.datum.localeCompare(b.datum) || (a.beginn ?? '').localeCompare(b.beginn ?? ''));
  const vs = verspaetungenImRaum(d, kurs.id, sid, raum);
  const gehalten = gehaltenJeMonat(d, kurs, raum, jetzt);

  // Monate vom Halbjahresbeginn bis heute bzw. Halbjahresende
  const monate: MonatZeile[] = [];
  const bis = (isoDatum(jetzt) < raum.bis ? isoDatum(jetzt) : raum.bis).slice(0, 7);
  for (let t = new Date(raum.von.slice(0, 7) + '-01T12:00'); isoDatum(t).slice(0, 7) <= bis; t.setMonth(t.getMonth() + 1)) {
    const m = isoDatum(t).slice(0, 7);
    const f = tage.filter((x) => x.datum.startsWith(m));
    const v = vs.filter((x) => x.datum.startsWith(m));
    const st = stundenNachStatus(f);
    const g = gehalten.get(m);
    monate.push({
      monat: m, name: monatName(m), ...st, tage: tageVon(f),
      ...(gehalten.size ? { gehalten: g ?? 0, quote: g ? Math.min(1, (st.E + st.UE + st.offen) / g) : undefined } : {}),
      verspaetet: v.length, minuten: v.reduce((a, x) => a + x.minuten, 0)
    });
    if (monate.length > 12) break;
  }

  const wochentage = WOCHENTAGE.map((name, i) => {
    const f = tage.filter((x) => wtIndex(x.datum) === i);
    return { name, tage: tageVon(f), stunden: f.reduce((a, x) => a + x.stunden, 0), verspaetet: vs.filter((x) => wtIndex(x.datum) === i).length };
  });

  const std = stundenNachStatus(tage);
  const muster: string[] = [];
  const ftage = tageVon(tage);
  const wtMax = Math.max(...wochentage.map((w) => w.tage));
  const wtI = wochentage.findIndex((w) => w.tage === wtMax);
  if (ftage >= 3 && wtMax >= 3 && wtMax / ftage >= 0.4) muster.push(`${wtMax} von ${ftage} Fehltagen an einem ${WT_LANG[wtI]}.`);
  const vMax = Math.max(...wochentage.map((w) => w.verspaetet));
  const vI = wochentage.findIndex((w) => w.verspaetet === vMax);
  if (vs.length >= 3 && vMax >= 3 && vMax / vs.length >= 0.4) muster.push(`${vMax} von ${vs.length} Verspätungen an einem ${WT_LANG[vI]}.`);
  // Längste Folge von Fehltagen in aufeinanderfolgenden Unterrichtstagen dieser Klasse (zusammenhängende Krankheit?)
  const folge = laengsteFolge(tage.map((x) => x.datum), kurs, raum, d.stundenplan);
  if (folge.n >= 3) muster.push(`${folge.n} Unterrichtstage am Stück gefehlt (${kurz(folge.von)} bis ${kurz(folge.bis)}).`);
  if (std.offen) muster.push(`${std.offen} Fehlstunden noch ohne E/UE (in WebUntis klären).`);
  const fehlStd = std.E + std.UE + std.offen;
  if (fehlStd && std.E / fehlStd >= 0.8 && fz.quote !== null && fz.quote > FEHL_GRENZE) muster.push('Fast alles entschuldigt; zählt trotzdem zur 30-%-Grenze.');
  const mitQuote = monate.filter((m) => m.quote !== undefined && (m.gehalten ?? 0) >= 4);
  if (mitQuote.length >= 2) {
    const max = mitQuote.reduce((a, b) => ((b.quote ?? 0) > (a.quote ?? 0) ? b : a));
    if ((max.quote ?? 0) >= 0.5) muster.push(`Im ${max.name.split(' ')[0]} ${Math.round((max.quote ?? 0) * 100)} % gefehlt.`);
  }

  const leistungen = kurs.leistungen.filter((l) => l.gruppe !== 'mitarbeit').map((l) => {
    const z = kurs.zellen[zellSchluessel(l.id, sid)];
    const schnitt = mittel(kurs.schueler.map((x) => ({ wert: zellWert(kurs.profil, kurs.zellen[zellSchluessel(l.id, x)]), gewicht: 1 })));
    return { name: l.name, art: l.art, gruppe: l.gruppe, datum: l.datum, anzeige: z?.status ?? (z?.wert !== undefined ? String(z.wert) : '·'), schnitt, stern: z?.stern };
  });

  const mm = new Map<string, number[]>();
  for (const e of d.mitarbeit) if (e.kursId === kurs.id && e.schuelerId === sid && e.zeit.slice(0, 10) >= raum.von && e.zeit.slice(0, 10) <= raum.bis) mm.set(e.zeit.slice(0, 7), [...(mm.get(e.zeit.slice(0, 7)) ?? []), e.stufe]);
  const muendlich = monate.map((m) => { const st = mm.get(m.monat) ?? []; return { monat: m.monat, name: m.name, anzahl: st.length, schnitt: st.length ? st.reduce((a, b) => a + b, 0) / st.length : null }; });

  const a = kurs.halbjahre?.[0];
  const vorher = a && a.schueler.includes(sid) ? { name: a.name, note: a.endnoten[sid], n: !!a.nVermerk?.[sid], quote: a.fehl?.[sid]?.quote } : undefined;

  return {
    s, kurs, raum, fz, std, lage: lageVon(fz), tage, monate, wochentage,
    versp: { liste: vs, anzahl: vs.length, minuten: vs.reduce((a2, v) => a2 + v.minuten, 0) },
    muster, erg: rechne(kurs, sid), leistungen,
    endnote: kurs.endnoten[sid], n: !!kurs.nVermerk?.[sid], vorher, muendlich,
    notizen: d.notizen.filter((x) => x.schuelerId === sid && x.datum >= raum.von && x.datum <= raum.bis).sort((x, y) => x.datum.localeCompare(y.datum))
  };
}

const kurz = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;

/**
 * Längste Folge von Fehltagen an direkt aufeinander folgenden Unterrichtstagen der Klasse (zusammenhängend krank?).
 * Unterrichtstage aus den WebUntis-Terminen, sonst aus den Wochentagen im Stundenplan.
 */
export function laengsteFolge(daten: string[], kurs: Kurs, raum: Zeitraum, plan: { kursId: string; tag: number }[] = []): { n: number; von: string; bis: string } {
  const fehl = [...new Set(daten)].sort();
  let best = { n: 0, von: '', bis: '' };
  if (!fehl.length) return best;
  const ut = [...new Set((kurs.untisStunden ?? []).map((z) => z.slice(0, 10)).filter((x) => x >= raum.von && x <= raum.bis))].sort();
  const nr = new Map(ut.map((x, i) => [x, i] as const));
  const wt = new Set(plan.filter((p) => p.kursId === kurs.id).map((p) => p.tag));
  const naechster = (iso: string) => {
    const t = new Date(iso + 'T12:00');
    for (let i = 0; i < 14; i++) {
      t.setDate(t.getDate() + 1);
      const g = t.getDay();
      if (wt.size ? wt.has(g) : g >= 1 && g <= 5) return isoDatum(t);
    }
    return '';
  };
  const folgt = (a: string, b: string) => (ut.length ? nr.has(a) && nr.get(b) === nr.get(a)! + 1 : naechster(a) === b);
  let start = fehl[0], n = 1;
  for (let i = 1; i <= fehl.length; i++) {
    if (i < fehl.length && folgt(fehl[i - 1], fehl[i])) { n++; continue; }
    if (n > best.n) best = { n, von: start, bis: fehl[i - 1] };
    if (i < fehl.length) { start = fehl[i]; n = 1; }
  }
  return best;
}

/** Text für die Kopie in eine Mail oder ins Protokoll (keine Noten anderer, nur diese Klasse). */
export function blattText(b: Blatt, fos: boolean): string {
  const p = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)} %`);
  const zeilen = [
    `${b.s.vorname} ${b.s.nachname} · ${b.kurs.klasse || b.kurs.name} · ${b.kurs.fach} · ${b.raum.name}`,
    `Fehlzeiten: ${p(b.fz.quote)} (${b.fz.stunden} von ${b.fz.basis.gehalten} Std.), davon E ${b.std.E}, UE ${b.std.UE}, offen ${b.std.offen} Std.`,
    `Verspätungen (zählen nicht): ${b.versp.anzahl}×, ${b.versp.minuten} Min.`,
    `Gesamt: ${b.erg.gesamt === null ? '–' : fos || Number.isInteger(b.erg.gesamt) ? b.erg.gesamt : b.erg.gesamt.toLocaleString('de-DE', { maximumFractionDigits: 2 })}${b.endnote !== undefined ? ` · Endnote ${b.endnote}` : ''}${b.n ? ' · Konferenz: N' : ''}`,
    ...b.muster
  ];
  return zeilen.join('\n');
}
