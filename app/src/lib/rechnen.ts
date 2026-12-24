// Rechenkern des Notenbuchs: reine Logik ohne Oberfläche, deshalb einzeln testbar.
// Grundlage: docs/RECHENLOGIK.md, docs/UPZ_ANALYSE.md (E40, E41, E64, E65, E128, E154).
//
// FOS: Notenpunkte 0–15. Jede Leistung ist eine ganze Note; Klausur-Ø, Tests, mündlich, AT und Gesamt
//      werden in jeder Stufe kaufmännisch gerundet wie die UPZ-Datei (4.4). Keine Prozente (E154).
// FHR: FHR-Prüfungsfach einer KA-Klasse (E213): Noten 1–6, Notenschnitt ohne Prozente und ohne Zwischenrundung
//      (wie die KA-Notentabelle), bei genau x,50 entscheidet die Lehrkraft. Prozente/Punkte werden sofort zur Note.
// OSZ: Noten 1–6, gerechnet wird wie die UPZ mit Prozenten (E154): Klausuren und Tests über ihre Prozente
//      (eingetragene Prozente/Punkte, sonst die Mitte der Notenstufe), mündlich als Notenschnitt, der erst
//      beim Zusammenführen einmal in Prozent umgerechnet wird. Jede Stufe auf ganze Prozent abgerundet,
//      die Note kommt aus dem OSZ-Schlüssel.

import type { Gruppe, Kurs, Profil, Zelle } from './typen.ts';
import { istKA, npTendenz } from './bildungsgang.ts';

export const SKALA: Record<Profil, { min: number; max: number; werte: number[]; einheit: string }> = {
  FOS: { min: 0, max: 15, werte: [15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0], einheit: 'NP' },
  OSZ: { min: 1, max: 6, werte: [1, 2, 3, 4, 5, 6], einheit: 'Note' },
  FHR: { min: 1, max: 6, werte: [1, 2, 3, 4, 5, 6], einheit: 'Note' }
};

/** Kaufmännisch runden wie Excel RUNDEN (x,5 → aufwärts). Kleiner Zuschlag gegen Gleitkommafehler. */
export function kaufm(x: number): number {
  return Math.floor(x + 0.5 + 1e-9);
}

export function bestanden(profil: Profil, wert: number): boolean {
  if (profil === 'FHR') return wert <= 4.5 + 1e-9; // Notenschnitt: bis 4,49 wird 4, bei genau 4,50 entscheidet die Lehrkraft (E213)
  return profil === 'FOS' ? wert >= 5 - 1e-9 : wert <= 4 + 1e-9;
}

/** FOS-Notenpunkte in Note 1–6 (UPZ-Tabelle). */
export function npZuNote(np: number): number {
  const t = [6, 5, 5, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1];
  return t[Math.max(0, Math.min(15, Math.round(np)))];
}

/** Wert einer Zelle für die Rechnung: leer und E werden übersprungen, UE zählt als schlechtester Wert. */
export function zellWert(profil: Profil, z: Zelle | undefined): number | null {
  if (!z) return null;
  if (z.status === 'UE') return profil === 'FOS' ? 0 : 6;
  if (z.status === 'E' || z.status === 'offen') return null; // Nachschreiben möglich (E104)
  return z.wert ?? null;
}


// ---------- OSZ: Prozente wie in der UPZ (E154) ----------
/** OSZ-Schlüssel der UPZ: ab so vielen Prozent gilt die Note (6 … 1). */
export const OSZ_AB = [0, 9, 45, 55, 70, 85];
const OSZ_NOTE = [6, 5, 4, 3, 2, 1];
/** Prozentwert einer ganzen Note ohne Punkte: Mitte der Notenstufe, abgerundet. */
export const OSZ_MITTE: Record<number, number> = { 1: 92, 2: 77, 3: 62, 4: 50, 5: 27, 6: 4 };
// Notenschnitt → Prozent: ganze Noten liegen in der Mitte der Stufe, x,5 genau auf der Grenze
const ANKER: [number, number][] = [[1, 92], [1.5, 85], [2, 77], [2.5, 70], [3, 62], [3.5, 55], [4, 50], [4.5, 45], [5, 27], [5.5, 9], [6, 4]];

/** Ganze Prozent abschneiden wie UPZ ABRUNDEN(…; 2) auf Anteile. */
export const abrunden = (x: number | null) => (x === null ? null : Math.floor(x + 1e-9));

export function prozentZuOszNote(p: number): number {
  let n = 6;
  OSZ_AB.forEach((g, i) => { if (p >= g - 1e-9) n = OSZ_NOTE[i]; });
  return n;
}

/** Notenschnitt (1,0–6,0) in ganze Prozent, stückweise linear zwischen den Ankern. */
export function notenschnittZuProzent(n: number): number {
  const x = Math.max(1, Math.min(6, n));
  for (let i = 1; i < ANKER.length; i++) {
    const [n1, p1] = ANKER[i - 1], [n2, p2] = ANKER[i];
    if (x <= n2 + 1e-9) return Math.floor(p1 + ((x - n1) / (n2 - n1)) * (p2 - p1) + 1e-9);
  }
  return ANKER[ANKER.length - 1][1];
}

/** Umkehrung dazu: an welcher Stelle der Notenskala liegt ein Prozentwert? Nur zum Vergleichen, nie für eine Note.
 *  Prozente selbst taugen dafür nicht, weil die Stufen verschieden breit sind (die 5 reicht von 9 bis 44 %). */
export function prozentZuNotenschnitt(p: number): number {
  for (let i = 1; i < ANKER.length; i++) {
    const [n1, p1] = ANKER[i - 1], [n2, p2] = ANKER[i];
    if (p >= p2) return n2 - ((Math.min(p, p1) - p2) / (p1 - p2)) * (n2 - n1);
  }
  return ANKER[ANKER.length - 1][0];
}

/** Prozent aus Punkten wie die UPZ: erreicht ÷ Höchstpunktzahl, auf ganze Prozent abgerundet. */
export function prozentAusPunkten(erreicht: number, max: number): number | null {
  if (!(max > 0) || erreicht < 0) return null;
  return Math.floor((erreicht / max) * 100 + 1e-9);
}

/** Prozentwert einer Zelle in der OSZ: UE = 0 %, E/offen/leer zählt nicht, sonst Prozent oder Mitte der Notenstufe. */
export function zellProzent(z: Zelle | undefined): number | null {
  if (!z) return null;
  if (z.status === 'UE') return 0;
  if (z.status === 'E' || z.status === 'offen') return null;
  if (z.prozent !== undefined) return z.prozent;
  return z.wert !== undefined ? OSZ_MITTE[z.wert] ?? null : null;
}

/** Unter der Grenze? In der OSZ zählt die Note, zu der die Stufe wird: mündlich 4,50 sind 45 % und damit noch eine 4. */
export function stufeUnter(profil: Profil, wert: number | null, prozent?: number | null): boolean {
  if (wert === null) return false;
  return !bestanden(profil, profil === 'OSZ' && prozent != null ? prozentZuOszNote(prozent) : wert);
}

export interface Posten {
  wert: number | null;
  gewicht: number;
}

/** Gewichteter Mittelwert, leere Posten fallen samt Gewicht aus dem Nenner (E41, RECHENLOGIK 2). */
export function mittel(posten: Posten[]): number | null {
  let s = 0;
  let g = 0;
  for (const p of posten) {
    if (p.wert === null || p.gewicht <= 0) continue;
    s += p.wert * p.gewicht;
    g += p.gewicht;
  }
  return g > 0 ? s / g : null;
}

export interface Ergebnis {
  klausuren: number | null;
  sl: number | null;
  mitarbeit: number | null;
  sonstige: number | null;
  gesamt: number | null; // FOS: ganze Zeugnispunkte; OSZ: Note aus dem Zeugnis-Prozent
  gesamtExakt: number | null; // ohne Zwischenrundung, nur zur Information
  vorschlag: number[]; // eine Note, bei ,50 zwei (OSZ)
  weg: string[]; // Rechenweg in Worten
  fehlend: number; // leere Zellen in diesem Halbjahr
  nachschreiben: string[]; // Leistungen mit E
  schritte: Schritt[]; // Rechenweg zum Aufklappen, mit allen Zahlen
  prozent?: { klausuren: number | null; sl: number | null; mitarbeit: number | null; sonstige: number | null; gesamt: number | null }; // nur OSZ
}

/** Ein Posten im Rechenweg: was eingeht, mit welchem Gewicht, oder warum nicht. */
export interface SchrittPosten {
  name: string;
  anzeige: string; // so wie eingetragen, z. B. „8“, „UE“, „E“, „·“
  wert: number | null; // Wert für die Rechnung
  gewicht: number;
  zaehlt: boolean;
  grund?: string; // warum er nicht zählt
}

export interface Schritt {
  id: 'klausuren' | 'mitarbeit' | 'sl' | 'at' | 'gesamt';
  titel: string;
  roh: number | null;
  wert: number | null; // FOS gerundet; OSZ die Note (aus dem Prozent, mündlich der Notenschnitt)
  prozent?: number | null; // OSZ: ganze Prozent dieser Stufe
  posten: SchrittPosten[];
  formel: string; // z. B. „(8 × 1 + 6 × 0,5) : 1,5 = 7,33“
}

// EF12: Zahlformate einmal anlegen. toLocaleString mit Optionen baut jedes Mal ein neues Format; bei jedem Rechenweg im
// Notenbuch und in der Auswertung kostete das mit Ganzjahresdaten mehrere hundert Millisekunden.
const DEZ = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const FEST = new Map<number, Intl.NumberFormat>();
const fest = (stellen: number) => {
  let f = FEST.get(stellen);
  if (!f) FEST.set(stellen, (f = new Intl.NumberFormat('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen })));
  return f;
};
const dez = (x: number) => DEZ.format(x);

/** Formel eines gewichteten Mittels in Worten, so wie man sie auf Papier nachrechnet. */
export function formel(posten: SchrittPosten[], roh: number | null, gerundet: number | null, fos: boolean): string {
  const z = posten.filter((p) => p.zaehlt);
  if (roh === null || z.length === 0) return 'keine Note, zählt nicht';
  const ende = fos && gerundet !== null ? `${zahl(roh)} → ${gerundet}` : zahl(roh);
  if (z.length === 1) return `nur ${z[0].name}: ${dez(z[0].wert!)} = ${ende}`;
  const summeG = z.reduce((a, p) => a + p.gewicht, 0);
  const alleEins = z.every((p) => p.gewicht === z[0].gewicht);
  const zaehler = z.map((p) => (alleEins ? dez(p.wert!) : `${dez(p.wert!)} × ${dez(p.gewicht)}`)).join(' + ');
  const nenner = alleEins ? String(z.length) : dez(summeG);
  return `(${zaehler}) : ${nenner} = ${ende}`;
}

/** Spaltengewicht. Fehlt es (Feld war beim Tippen kurz leer, so gespeichert), zählt die Spalte normal mit 1. */
export const spaltenGewicht = (l: { gewicht?: number | null }) => l.gewicht ?? 1;

/** Zahl aus einem Gewichtsfeld („0,5“, „2“). Leer oder unsinnig = null, dann bleibt das alte Gewicht stehen. */
export function gewichtAus(roh: string): number | null {
  const t = roh.trim().replace(',', '.');
  const n = Number(t);
  return t !== '' && Number.isFinite(n) && n >= 0 ? n : null;
}

export function zellSchluessel(leistungId: string, schuelerId: string) {
  return `${leistungId}:${schuelerId}`;
}

export function gruppenPosten(kurs: Kurs, schuelerId: string, gruppe: Gruppe): Posten[] {
  return kurs.leistungen
    .filter((l) => l.gruppe === gruppe)
    .map((l) => {
      const z = kurs.zellen[zellSchluessel(l.id, schuelerId)];
      return { wert: zellWert(kurs.profil, z), gewicht: z?.gewicht ?? spaltenGewicht(l) };
    });
}

/** Gesamtwert für die Anzeige: FOS und ganze Noten ohne Komma, ein FHR-Notenschnitt mit zwei Stellen (E213). */
export const wertText = (x: number | null | undefined) => (x === null || x === undefined ? '–' : Number.isInteger(x) ? String(x) : zahl(x));
export const zahl = (x: number | null, stellen = 2) =>
  x === null ? '–' : fest(stellen).format(x);

// Ab hier nur noch FOS: OSZ rechnet seit E154 in rechneOsz (Prozentkette).
export function rechne(kurs: Kurs, schuelerId: string): Ergebnis {
  if (kurs.profil === 'OSZ') return rechneOsz(kurs, schuelerId);
  const fos = kurs.profil === 'FOS';
  const r = (x: number | null) => (x === null ? null : fos ? kaufm(x) : x);
  // Klausuren : AT ist fest 50 : 50 (E83), frei ist nur mündlich : Tests
  const g = { ...kurs.gewichte, klausuren: 0.5, sonstige: 0.5 };
  const weg: string[] = [];

  const kaRoh = mittel(gruppenPosten(kurs, schuelerId, 'klausuren'));
  const slRoh = mittel(gruppenPosten(kurs, schuelerId, 'sl'));
  const maRoh = mittel(gruppenPosten(kurs, schuelerId, 'mitarbeit'));
  const schrittPosten = (gruppe: Gruppe): SchrittPosten[] =>
    kurs.leistungen.filter((l) => l.gruppe === gruppe).map((l) => {
      const z = kurs.zellen[zellSchluessel(l.id, schuelerId)];
      const wert = zellWert(kurs.profil, z);
      const gewicht = z?.gewicht ?? spaltenGewicht(l);
      const anzeige = z?.status === 'UE' ? `UE = ${wert}` : z?.status ?? (z?.wert !== undefined ? String(z.wert) : '·');
      const grund = z?.status === 'E' ? 'E, Nachschreiben offen' : z?.status === 'offen' ? 'Status offen, Nachschreiben möglich' : wert === null ? 'noch leer' : gewicht <= 0 ? 'Gewicht 0' : undefined;
      return { name: l.name, anzeige, wert, gewicht, zaehlt: !grund, grund };
    });
  const ka = r(kaRoh);
  const sl = r(slRoh);
  const ma = r(maRoh);

  const fmt = (roh: number | null, gerundet: number | null) =>
    roh === null ? 'leer, zählt nicht' : fos ? `${zahl(roh)} → ${gerundet}` : zahl(roh);

  weg.push(`Klausuren: ${fmt(kaRoh, ka)}`);
  weg.push(`Mündliche Leistungen: ${fmt(maRoh, ma)}`);
  weg.push(`Tests und Sonstiges: ${fmt(slRoh, sl)}`);

  const sonstRoh = mittel([
    { wert: ma, gewicht: g.mitarbeit },
    { wert: sl, gewicht: g.sl }
  ]);
  const sonstige = r(sonstRoh);
  weg.push(`AT = mündlich × ${g.mitarbeit} + Tests × ${g.sl}: ${fmt(sonstRoh, sonstige)}`);

  const gesRoh = mittel([
    { wert: ka, gewicht: g.klausuren },
    { wert: sonstige, gewicht: g.sonstige }
  ]);
  // FHR: Notenschnitt auf zwei Stellen (keine langen Kommazahlen in Listen und Ausdrucken), entschieden wird bei ,50
  const gesamt = fos ? r(gesRoh) : gesRoh === null ? null : Math.round(gesRoh * 100) / 100;
  // Ohne Klausurnote ist die Gesamtnote nur eine Live-Note aus dem AT (E121): rechnen, aber ehrlich benennen und warnen
  weg.push(ka === null && sonstige !== null
    ? `Gesamt vorläufig = nur AT, weil noch keine Klausurnote: ${fmt(gesRoh, gesamt)}`
    : `Gesamt = Klausuren 50 % + AT 50 %: ${fmt(gesRoh, gesamt)}`);

  // Zum Vergleich: dieselbe Rechnung ohne Zwischenrundung
  const sonstEx = mittel([
    { wert: maRoh, gewicht: g.mitarbeit },
    { wert: slRoh, gewicht: g.sl }
  ]);
  const gesamtExakt = mittel([
    { wert: kaRoh, gewicht: g.klausuren },
    { wert: sonstEx, gewicht: g.sonstige }
  ]);

  let vorschlag: number[] = [];
  if (gesamt !== null) {
    if (fos) vorschlag = [gesamt];
    else {
      const unten = Math.floor(gesamt + 1e-9);
      const genauHalb = Math.abs(gesamt - unten - 0.5) < 0.005;
      vorschlag = genauHalb ? [unten, unten + 1] : [kaufm(gesamt)];
    }
  }
  if (fos) weg.push('FOS-Profil: jede Stufe wird kaufmännisch gerundet (wie UPZ).');
  // KA mit Punkten (E213): Halbjahresnote ist eine Note 1–6, Vorschlag aus der UPZ-Tabelle, Tendenz für die eigene Entscheidung
  if (fos && istKA(kurs.klasse) && gesamt !== null) {
    const t = npTendenz(gesamt, gesamtExakt);
    vorschlag = [t.note];
    weg.push(`KA-Klasse: Halbjahresnote als Note 1–6. ${t.text}.`);
  }
  else weg.push('FHR-Fach (KA): Notenschnitt ohne Prozente und ohne Zwischenrundung wie die KA-Notentabelle, bei ,50 entscheidest du.');

  const pk = schrittPosten('klausuren'), pm = schrittPosten('mitarbeit'), ps = schrittPosten('sl');
  const zweig = (name: string, wert: number | null, gewicht: number): SchrittPosten => ({
    name, anzeige: wert === null ? '·' : fos ? String(wert) : zahl(wert), wert, gewicht,
    zaehlt: wert !== null && gewicht > 0, grund: wert === null ? 'leer, Zweig fällt weg' : gewicht <= 0 ? 'Gewicht 0' : undefined
  });
  const pa = [zweig('mündlich', ma, g.mitarbeit), zweig('Tests', sl, g.sl)];
  const pg = [zweig('Klausuren', ka, 0.5), zweig('AT', sonstige, 0.5)];
  const schritte: Schritt[] = [
    { id: 'klausuren', titel: 'Klausuren', roh: kaRoh, wert: ka, posten: pk, formel: formel(pk, kaRoh, ka, fos) },
    { id: 'mitarbeit', titel: 'Mündliche Leistungen', roh: maRoh, wert: ma, posten: pm, formel: formel(pm, maRoh, ma, fos) },
    { id: 'sl', titel: 'Tests und Sonstiges', roh: slRoh, wert: sl, posten: ps, formel: formel(ps, slRoh, sl, fos) },
    { id: 'at', titel: 'AT (Sonstige Leistungen)', roh: sonstRoh, wert: sonstige, posten: pa, formel: formel(pa, sonstRoh, sonstige, fos) },
    { id: 'gesamt', titel: ka === null && sonstige !== null ? 'Gesamtnote (vorläufig, noch keine Klausurnote)' : 'Gesamtnote', roh: gesRoh, wert: gesamt, posten: pg, formel: formel(pg, gesRoh, gesamt, fos) }
  ];

  let fehlend = 0;
  const nachschreiben: string[] = [];
  for (const l of kurs.leistungen) {
    const z = kurs.zellen[zellSchluessel(l.id, schuelerId)];
    if (!z || (z.wert === undefined && !z.status)) fehlend++;
    if (z?.status === 'E' || z?.status === 'offen') nachschreiben.push(l.name);
  }

  return { klausuren: kaRoh, sl: slRoh, mitarbeit: maRoh, sonstige: sonstRoh, gesamt, gesamtExakt, vorschlag, weg, fehlend, nachschreiben, schritte };
}

const proz = (x: number | null) => (x === null ? '–' : `${dez(x)} %`);

/** OSZ wie die UPZ (E154): Prozentkette, mündlich als Notenschnitt, jede Stufe auf ganze Prozent abgerundet. */
function rechneOsz(kurs: Kurs, schuelerId: string): Ergebnis {
  const g = { ...kurs.gewichte, klausuren: 0.5, sonstige: 0.5 };
  const zellen = (gruppe: Gruppe) => kurs.leistungen.filter((l) => l.gruppe === gruppe).map((l) => {
    const z = kurs.zellen[zellSchluessel(l.id, schuelerId)];
    return { l, z, gewicht: z?.gewicht ?? spaltenGewicht(l) };
  });
  const grundVon = (z: Zelle | undefined, wert: number | null, gewicht: number) =>
    z?.status === 'E' ? 'E, Nachschreiben offen' : z?.status === 'offen' ? 'Status offen, Nachschreiben möglich' : wert === null ? 'noch leer' : gewicht <= 0 ? 'Gewicht 0' : undefined;

  // Klausuren und Tests: Prozente je Leistung
  const prozentPosten = (gruppe: Gruppe): SchrittPosten[] => zellen(gruppe).map(({ l, z, gewicht }) => {
    const wert = zellProzent(z);
    const anzeige = z?.status === 'UE' ? 'UE = 0 %' : z?.status ? z.status
      : z?.prozent !== undefined ? `${z.prozent} %${z.wert !== undefined ? ` (Note ${z.wert})` : ''}`
      : z?.wert !== undefined ? `Note ${z.wert} → ${OSZ_MITTE[z.wert]} %` : '·';
    const grund = grundVon(z, wert, gewicht);
    return { name: l.name, anzeige, wert, gewicht, zaehlt: !grund, grund };
  });
  const pk = prozentPosten('klausuren'), ps = prozentPosten('sl');
  const kaRoh = mittel(pk.filter((p) => p.zaehlt)), slRoh = mittel(ps.filter((p) => p.zaehlt));
  const kaP = abrunden(kaRoh), slP = abrunden(slRoh);

  // Mündlich: Notenschnitt; nur wenn alle Einträge Prozente haben (z. B. aus der UPZ übernommen), deren Mittel (R-09).
  // UE zählt wie überall als 0 % (E257): Der Notenschnitt der übrigen Einträge wird in Prozent umgerechnet und mit ihrem
  // Gewicht mit den 0 % gemittelt. Als „6“ im Notenschnitt wäre UE sonst 4 % wert und durch die Umrechnung noch milder.
  const zm = zellen('mitarbeit');
  const maWert = (z: Zelle | undefined) => (z?.status === 'UE' ? 0 : zellWert('OSZ', z)); // bei UE 0 %, sonst die Note
  const pm: SchrittPosten[] = zm.map(({ l, z, gewicht }) => {
    const wert = maWert(z);
    const p = zellProzent(z);
    const grund = z?.status === 'UE' ? (gewicht <= 0 ? 'Gewicht 0' : undefined) : z?.status === 'E' ? 'E, Nachschreiben offen' : z?.status === 'offen' ? 'Status offen, Nachschreiben möglich'
      : wert === null && p === null ? 'noch leer' : gewicht <= 0 ? 'Gewicht 0' : undefined;
    const anzeige = z?.status === 'UE' ? 'UE = 0 %' : z?.status ? z.status
      : z?.wert !== undefined ? String(z.wert) + (z.prozent !== undefined ? ` (${z.prozent} %)` : '')
      : z?.prozent !== undefined ? `${z.prozent} %` : '·';
    return { name: l.name, anzeige, wert, gewicht, zaehlt: !grund, grund };
  });
  const ueGewicht = zm.reduce((a, { z, gewicht }) => a + (z?.status === 'UE' && gewicht > 0 ? gewicht : 0), 0);
  const mitNote = pm.filter((p, i) => p.zaehlt && p.wert !== null && zm[i].z?.status !== 'UE');
  const maNote = mittel(mitNote); // Notenschnitt ohne UE
  const notenGewicht = mitNote.reduce((a, p) => a + p.gewicht, 0);
  const notenP = maNote === null ? null : notenschnittZuProzent(maNote);
  const mitProzent = zm.filter(({ z }) => maWert(z) !== null || zellProzent(z) !== null);
  const alleProzent = mitProzent.length > 0 && mitProzent.every(({ z }) => z?.prozent !== undefined || z?.status === 'UE');
  const maP = alleProzent
    ? abrunden(mittel(mitProzent.map(({ z, gewicht }) => ({ wert: zellProzent(z), gewicht }))))
    : abrunden(mittel([{ wert: notenP, gewicht: notenGewicht }, { wert: 0, gewicht: ueGewicht }]));
  // Mit UE gibt es keinen Notenschnitt mehr, angezeigt wird die Note zum Prozentwert
  const ma = ueGewicht > 0 || maNote === null ? (maP !== null ? prozentZuOszNote(maP) : null) : maNote;

  const sonstRoh = mittel([{ wert: maP, gewicht: g.mitarbeit }, { wert: slP, gewicht: g.sl }]);
  const sonstP = abrunden(sonstRoh);
  const gesRoh = mittel([{ wert: kaP, gewicht: 0.5 }, { wert: sonstP, gewicht: 0.5 }]);
  const gesP = abrunden(gesRoh);
  const note = (p: number | null) => (p === null ? null : prozentZuOszNote(p));
  const gesamt = note(gesP);

  const pformel = (posten: SchrittPosten[], roh: number | null, ab: number | null) => {
    const f = formel(posten, roh, null, false);
    return roh === null ? f : `${f.replace(/ = [^=]+$/, '')} = ${proz(roh)}${ab !== null && Math.abs(ab - roh) > 1e-9 ? ` → ${ab} %` : ''} → Note ${note(ab)}`;
  };
  const mformel = maP === null ? 'keine Note, zählt nicht'
    : alleProzent ? `Mittel der eingetragenen Prozente = ${maP} % → Note ${note(maP)}`
    : ueGewicht > 0 ? `Noten ${formel(mitNote, maNote, null, false)} → ${notenP} %, mit UE = 0 %: (${notenP} × ${dez(notenGewicht)} + 0 × ${dez(ueGewicht)}) : ${dez(notenGewicht + ueGewicht)} → ${maP} % → Note ${note(maP)}`
    : `${formel(pm, maNote, null, false)} → ${maP} % (Notenschnitt in Prozent) → Note ${note(maP)}`;
  const zweig = (name: string, p: number | null, gewicht: number): SchrittPosten => ({
    name, anzeige: p === null ? '·' : `${p} %`, wert: p, gewicht,
    zaehlt: p !== null && gewicht > 0, grund: p === null ? 'leer, Zweig fällt weg' : gewicht <= 0 ? 'Gewicht 0' : undefined
  });
  const pa = [zweig('mündlich', maP, g.mitarbeit), zweig('Tests', slP, g.sl)];
  const pg = [zweig('Klausuren', kaP, 0.5), zweig('AT', sonstP, 0.5)];
  const ohneKlausur = kaP === null && sonstP !== null;
  const schritte: Schritt[] = [
    { id: 'klausuren', titel: 'Klausuren', roh: kaRoh, wert: note(kaP), prozent: kaP, posten: pk, formel: pformel(pk, kaRoh, kaP) },
    { id: 'mitarbeit', titel: 'Mündliche Leistungen', roh: ueGewicht > 0 ? maP : maNote, wert: ma, prozent: maP, posten: pm, formel: mformel },
    { id: 'sl', titel: 'Tests und Sonstiges', roh: slRoh, wert: note(slP), prozent: slP, posten: ps, formel: pformel(ps, slRoh, slP) },
    { id: 'at', titel: 'AT (Sonstige Leistungen)', roh: sonstRoh, wert: note(sonstP), prozent: sonstP, posten: pa, formel: pformel(pa, sonstRoh, sonstP) },
    { id: 'gesamt', titel: ohneKlausur ? 'Gesamtnote (vorläufig, noch keine Klausurnote)' : 'Gesamtnote', roh: gesRoh, wert: gesamt, prozent: gesP, posten: pg, formel: pformel(pg, gesRoh, gesP) }
  ];
  const weg = [
    `Klausuren: ${proz(kaP)}`,
    `Mündliche Leistungen: ${maP === null ? 'leer, zählt nicht' : alleProzent || ueGewicht > 0 ? `${maP} %${ueGewicht > 0 ? ' (UE = 0 %)' : ''}` : `${zahl(maNote)} → ${maP} %`}`,
    `Tests und Sonstiges: ${proz(slP)}`,
    `AT = mündlich × ${g.mitarbeit} + Tests × ${g.sl}: ${proz(sonstP)}`,
    ohneKlausur ? `Gesamt vorläufig = nur AT, weil noch keine Klausurnote: ${proz(gesP)} → Note ${gesamt}`
      : `Gesamt = Klausuren 50 % + AT 50 %: ${proz(gesP)}${gesamt !== null ? ` → Note ${gesamt}` : ''}`,
    'OSZ-Profil: gerechnet wird wie die UPZ mit Prozenten, die Note kommt aus dem OSZ-Schlüssel.'
  ];

  let fehlend = 0;
  const nachschreiben: string[] = [];
  for (const l of kurs.leistungen) {
    const z = kurs.zellen[zellSchluessel(l.id, schuelerId)];
    if (!z || (z.wert === undefined && z.prozent === undefined && !z.status)) fehlend++;
    if (z?.status === 'E' || z?.status === 'offen') nachschreiben.push(l.name);
  }
  return {
    klausuren: note(kaP), sl: note(slP), mitarbeit: ma, sonstige: note(sonstP), gesamt, gesamtExakt: gesamt,
    vorschlag: gesamt === null ? [] : [gesamt], weg, fehlend, nachschreiben, schritte,
    prozent: { klausuren: kaP, sl: slP, mitarbeit: maP, sonstige: sonstP, gesamt: gesP }
  };
}

/** Kurztext einer Stufe für Listen: FOS Punkte, OSZ Note mit Prozent (mündlich der Notenschnitt). */
export function stufenText(e: Ergebnis, stufe: 'klausuren' | 'mitarbeit' | 'sl' | 'sonstige' | 'gesamt', fos: boolean): string {
  const w = e[stufe];
  if (w === null) return '–';
  if (fos) return stufe === 'gesamt' ? String(w) : zahl(w);
  const p = e.prozent?.[stufe];
  return stufe === 'mitarbeit' ? zahl(w) : p === null || p === undefined ? String(w) : `${w} (${p} %)`;
}

/** Monatsnote aus Smileys vorschlagen (E68, E72): Mittel der Stufen = Note 1–5. FOS rechnet in Notenpunkte um. */
export function monatsVorschlag(profil: Profil, stufen: number[]): { note: number; wert: number } | null {
  if (stufen.length === 0) return null;
  const note = stufen.reduce((a, b) => a + b, 0) / stufen.length;
  // FOS: Note 1 → 14, 2 → 11, 3 → 8, 4 → 5, 5 → 2 (linear, Vorschlag, mit Konstantin abzustimmen)
  const wert = profil === 'FOS' ? Math.max(0, Math.min(15, kaufm(17 - 3 * note))) : kaufm(note);
  return { note, wert };
}

/** Was-wäre-wenn (I36): kleinster Wert in einer leeren Spalte, mit dem die Gesamtnote das Ziel erreicht. Speichert nichts. */
export function noetigeNote(kurs: Kurs, schuelerId: string, leistungId: string, ziel: number): number | null | 'schon' | 'unmoeglich' {
  const fos = kurs.profil === 'FOS';
  const erreicht = (x: number | null) => x !== null && (fos ? x >= ziel - 1e-9 : x <= ziel + 1e-9);
  const key = zellSchluessel(leistungId, schuelerId);
  const probe = (w: number) => {
    const k = { ...kurs, zellen: { ...kurs.zellen, [key]: { ...kurs.zellen[key], wert: w, status: undefined, prozent: undefined } } };
    const e = rechne(k, schuelerId);
    return fos ? e.gesamt : e.vorschlag.length ? Math.min(...e.vorschlag) : null;
  };
  // Reihenfolge vom schlechtesten zum besten Wert, der erste Treffer ist die nötige Note
  const werte = [...SKALA[kurs.profil].werte].reverse();
  for (const w of werte) if (erreicht(probe(w))) return w === werte[0] ? 'schon' : w;
  return 'unmoeglich';
}

export interface Warnung { art: 'unter' | 'kippe' | 'wenig' | 'ohneKlausur'; text: string }

/** Warnampel (I37, Q6): unter der Grenze, auf der Kippe (bis 1 Punkt bzw. 0,5 Noten darüber), zu wenige Noten. */
export function warnungen(kurs: Kurs, e: Ergebnis): Warnung[] {
  const w: Warnung[] = [];
  const x = kurs.profil === 'FOS' ? e.gesamtExakt : e.gesamt;
  if (x !== null) {
    if (!bestanden(kurs.profil, kurs.profil === 'FOS' ? (e.gesamt ?? x) : x)) w.push({ art: 'unter', text: 'unter der Grenze' });
    else if (kurs.profil === 'FOS' ? x < 6 : x > 3.5) w.push({ art: 'kippe', text: 'auf der Kippe' });
  }
  if (e.gesamt !== null && e.klausuren === null) w.push({ art: 'ohneKlausur', text: 'noch keine Klausurnote, Note nur vorläufig' });
  const anzahl = kurs.leistungen.filter((l) => l.gruppe !== 'mitarbeit').length;
  if (anzahl && e.fehlend > anzahl / 2) w.push({ art: 'wenig', text: 'wenige Noten' });
  return w;
}

/** Was-wäre-wenn mit mehreren angenommenen Werten und zusätzlichen Leistungen. Speichert nichts. */
export function rechneAngenommen(
  kurs: Kurs,
  schuelerId: string,
  werte: Record<string, number>,
  extra: { gruppe: Gruppe; wert: number; gewicht: number }[] = []
): Ergebnis {
  const zellen = { ...kurs.zellen };
  for (const [lid, w] of Object.entries(werte)) {
    const k = zellSchluessel(lid, schuelerId);
    zellen[k] = { ...zellen[k], wert: w, status: undefined, prozent: undefined };
  }
  const leistungen = [...kurs.leistungen];
  extra.forEach((x, i) => {
    const id = `__annahme${i}`;
    leistungen.push({ id, name: 'angenommen', art: 'Annahme', gruppe: x.gruppe, gewicht: x.gewicht });
    zellen[zellSchluessel(id, schuelerId)] = { wert: x.wert };
  });
  return rechne({ ...kurs, zellen, leistungen }, schuelerId);
}
