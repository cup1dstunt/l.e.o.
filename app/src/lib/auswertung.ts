// Statistische Auswertung (Modul A1–A3, docs/MODUL_AUSWERTUNG.md): reine Rechenlogik, einzeln testbar.
// Alles rechnet das Gerät aus den eigenen Daten. Nichts verlässt das Gerät, Noten sieht nur die Lehrkraft (E29).
// Fehlzeiten und Verspätungen kommen hier nur als Kurzfassung vor, die Einzelheiten stehen im Reiter „Anwesenheit“.

import type { Daten, Einstellungen, FreieZeit, Kurs, Leistung, Profil } from './typen.ts';
import { rechne, zellWert, zellSchluessel, bestanden, npZuNote, warnungen, SKALA, spaltenGewicht, noetigeNote, OSZ_AB, zahl, prozentZuNotenschnitt, notenschnittZuProzent, zellProzent } from './rechnen.ts';
import { freiBerlin } from './ferien.ts';
import { archivAlsKurs } from './halbjahr.ts';
import { istKA, npTendenz } from './bildungsgang.ts';
import { fehlzeitenVon, verspaetungenVon } from './hilfen.ts';
import { fehlVerlauf, fehltMehr, fehltMehrText } from './alltag.ts';
import { jeSchueler } from './nachschlagen.ts';

/** Note 1–6 für den Notenspiegel. FOS-Punkte werden nach der UPZ-Tabelle umgesetzt, OSZ ganzzahlig gerundet. */
export const spiegelNote = (profil: Profil, wert: number) => (profil === 'FOS' ? npZuNote(wert) : Math.min(6, Math.max(1, Math.round(wert))));

export interface Spiegel {
  noten: number[]; // Anzahl je Note 1–6 (Index 0 = Note 1)
  werte: Record<number, string[]>; // genauer Wert (NP oder Note) → Schüler-ids
  anzahl: number;
  schnitt: number | null; // im Maß des Profils (NP bzw. Note)
  unter: number; // nicht bestanden (FOS unter 5 NP, OSZ schlechter als 4)
}

export function spiegel(profil: Profil, werte: { sid: string; wert: number }[]): Spiegel {
  const noten = [0, 0, 0, 0, 0, 0];
  const genau: Record<number, string[]> = {};
  let summe = 0;
  let unter = 0;
  for (const { sid, wert } of werte) {
    noten[spiegelNote(profil, wert) - 1]++;
    (genau[wert] ??= []).push(sid);
    summe += wert;
    if (!bestanden(profil, wert)) unter++;
  }
  return { noten, werte: genau, anzahl: werte.length, schnitt: werte.length ? summe / werte.length : null, unter };
}

export interface LeistungStat {
  leistung: Leistung;
  spiegel: Spiegel;
  E: string[];
  UE: string[];
  offen: string[];
  leer: string[];
}

/** Notenspiegel je Leistung (Klausuren, Tests, Präsentationen …). Monatsnoten der mündlichen Leistungen kommen in muendlichVerlauf. */
export function leistungsStatistik(kurs: Kurs, ids: string[]): LeistungStat[] {
  return kurs.leistungen
    .filter((l) => l.gruppe !== 'mitarbeit')
    .map((l) => {
      const st: LeistungStat = { leistung: l, spiegel: spiegel(kurs.profil, []), E: [], UE: [], offen: [], leer: [] };
      const werte: { sid: string; wert: number }[] = [];
      for (const sid of ids) {
        const z = kurs.zellen[zellSchluessel(l.id, sid)];
        if (z?.status === 'E') st.E.push(sid);
        else if (z?.status === 'offen') st.offen.push(sid);
        else if (z?.status === 'UE') st.UE.push(sid);
        else if (z?.wert === undefined) st.leer.push(sid);
        // UE zählt wie im Notenbuch als schlechtester Wert mit (zellWert)
        const w = zellWert(kurs.profil, z);
        if (w !== null) werte.push({ sid, wert: w });
      }
      st.spiegel = spiegel(kurs.profil, werte);
      return st;
    })
    .sort((a, b) => (a.leistung.datum ?? '9999').localeCompare(b.leistung.datum ?? '9999'));
}

export interface GesamtStat {
  spiegel: Spiegel; // vorläufige Gesamtnoten (FOS ganze Punkte, OSZ Schnitt)
  ohne: string[]; // noch keine Gesamtnote
  kippe: string[];
  unterIds: string[];
}

export function gesamtStatistik(kurs: Kurs, ids: string[]): GesamtStat {
  const werte: { sid: string; wert: number }[] = [];
  const ohne: string[] = [];
  const kippe: string[] = [];
  const unterIds: string[] = [];
  for (const sid of ids) {
    const e = rechne(kurs, sid);
    if (e.gesamt === null) { ohne.push(sid); continue; }
    werte.push({ sid, wert: e.gesamt });
    for (const w of warnungen(kurs, e)) {
      if (w.art === 'kippe') kippe.push(sid);
      if (w.art === 'unter') unterIds.push(sid);
    }
  }
  return { spiegel: spiegel(kurs.profil, werte), ohne, kippe, unterIds };
}

export interface MonatStat {
  monat: string; // JJJJ-MM
  eintraege: number;
  schnitt: number | null; // Ø Smiley (1 = sehr gut … 5)
  erreicht: number; // Schüler mit mindestens einem Eintrag
  verteilung: number[]; // Anzahl je Smiley 1–5
}

/** Mündliche Leistungen der Klasse je Monat: wie oft, wie gut, wie viele erreicht. */
export function muendlichVerlauf(d: Pick<Daten, 'mitarbeit'>, kurs: Kurs, ids: string[]): MonatStat[] {
  const set = new Set(ids);
  const m = new Map<string, { stufen: number[]; wer: Set<string> }>();
  // EF12: nur die Einträge der Klasse ansehen (je Person nachgeschlagen), nicht alle Smileys aller Klassen
  for (const sid of set) for (const e of jeSchueler(d.mitarbeit, kurs.id, sid)) {
    const k = e.zeit.slice(0, 7);
    const x = m.get(k) ?? { stufen: [], wer: new Set<string>() };
    x.stufen.push(e.stufe);
    x.wer.add(e.schuelerId);
    m.set(k, x);
  }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([monat, x]) => {
    const verteilung = [0, 0, 0, 0, 0];
    for (const s of x.stufen) verteilung[s - 1]++;
    return { monat, eintraege: x.stufen.length, schnitt: x.stufen.reduce((a, b) => a + b, 0) / x.stufen.length, erreicht: x.wer.size, verteilung };
  });
}

export interface AnwesenheitKurz {
  hoch: string[]; // über 30 %
  mittel: string[]; // 20 bis 30 %
  schnitt: number; // mittlere Fehlquote der Klasse
  verspaetungen: number;
  minuten: number;
}

export function anwesenheitKurz(d: Daten, kurs: Kurs, ids: string[], s: Schwellen = SCHWELLEN_STANDARD): AnwesenheitKurz {
  const r: AnwesenheitKurz = { hoch: [], mittel: [], schnitt: 0, verspaetungen: 0, minuten: 0 };
  let summe = 0;
  for (const sid of ids) {
    const fz = fehlzeitenVon(d, kurs.id, sid);
    const q = fz.quote ?? 0;
    summe += q;
    if (q > 0.3) r.hoch.push(sid);
    else if (q >= s.fehlzeitenAb / 100 - 1e-9) r.mittel.push(sid);
    const v = verspaetungenVon(d, kurs.id, sid);
    r.verspaetungen += v.length;
    r.minuten += v.reduce((a, x) => a + x.minuten, 0);
  }
  r.schnitt = ids.length ? summe / ids.length : 0;
  return r;
}

export type HinweisArt = 'abfall' | 'grenze' | 'verstummt' | 'fehlzeiten' | 'fehltMehr' | 'kippe' | 'unter';
export interface Hinweis { sid: string; art: HinweisArt; text: string }

const TAG = 86_400_000;

/** Schwellen der leisen Hinweise. Die Lehrkraft kann sie in der Auswertung ändern (einstellungen.auswertung). */
export interface Schwellen {
  abfallNP: number; // FOS: letzte Note so viele Notenpunkte unter dem eigenen Schnitt davor
  abfallNote: number; // OSZ: so viele Notenstufen schlechter
  stillTage: number; // so viele Tage ohne Eintrag bei den mündlichen Leistungen
  fehlzeitenAb: number; // Fehlzeiten ab diesem Prozentwert
  grenzeNP: number; // FOS: letzte Note so viele Notenpunkte oder weniger (Vorwarnung)
  grenzeNote: number; // OSZ: letzte Note so schlecht oder schlechter
  schereNP: number; // FOS: Klausuren und mündlich liegen so viele Notenpunkte auseinander
  schereNote: number; // OSZ und FHR: so viele Noten auseinander
}
export const SCHWELLEN_STANDARD: Schwellen = { abfallNP: 3, abfallNote: 1, stillTage: 21, fehlzeitenAb: 20, grenzeNP: 5, grenzeNote: 4, schereNP: 3, schereNote: 1 };
/** Erlaubte Bereiche und Schritte für die Plus/Minus-Knöpfe. */
export const SCHWELLEN_BEREICH: Record<keyof Schwellen, { min: number; max: number; schritt: number }> = {
  abfallNP: { min: 1, max: 8, schritt: 1 },
  abfallNote: { min: 0.5, max: 3, schritt: 0.5 },
  stillTage: { min: 7, max: 60, schritt: 7 },
  fehlzeitenAb: { min: 5, max: 30, schritt: 5 },
  grenzeNP: { min: 0, max: 8, schritt: 1 },
  grenzeNote: { min: 3, max: 5, schritt: 0.5 },
  schereNP: { min: 2, max: 8, schritt: 1 },
  schereNote: { min: 0.5, max: 3, schritt: 0.5 }
};

/** Schwellen aus den Einstellungen, fehlende oder unsinnige Werte fallen auf den Standard zurück. */
export function schwellenVon(e: Pick<Einstellungen, 'auswertung'> | undefined): Schwellen {
  const raus = { ...SCHWELLEN_STANDARD };
  const eigen = e?.auswertung ?? {};
  for (const k of Object.keys(raus) as (keyof Schwellen)[]) {
    const w = eigen[k];
    const b = SCHWELLEN_BEREICH[k];
    if (typeof w === 'number' && Number.isFinite(w)) raus[k] = Math.min(b.max, Math.max(b.min, w));
  }
  return raus;
}

/** Eine Schwelle um einen Schritt verändern (Plus/Minus). Gibt den neuen, begrenzten Wert zurück. */
export function schwelleSchritt(s: Schwellen, k: keyof Schwellen, richtung: 1 | -1): number {
  const b = SCHWELLEN_BEREICH[k];
  return Math.min(b.max, Math.max(b.min, Math.round((s[k] + richtung * b.schritt) * 100) / 100));
}

export const istStandard = (s: Schwellen) => (Object.keys(SCHWELLEN_STANDARD) as (keyof Schwellen)[]).every((k) => s[k] === SCHWELLEN_STANDARD[k]);

/** Tage nach `von` bis einschließlich `bis`, Ferien und Feiertage nicht mitgezählt (Wochenenden außerhalb der Ferien zählen). */
export function tageOhneFerien(von: string, bis: string, frei: FreieZeit[]): number {
  let n = 0;
  for (let t = Date.parse(von + 'T12:00Z') + TAG; t <= Date.parse(bis + 'T12:00Z'); t += TAG) {
    const iso = new Date(t).toISOString().slice(0, 10);
    if (!frei.some((f) => iso >= f.von && iso <= f.bis)) n++;
  }
  return n;
}

/** Wer braucht einen zweiten Blick? Leise Hinweise, keine Bewertung (PLANUNG M „Mustererkennung“).
 *  Standard (einstellbar, Schwellen):
 *  - abfall: letzte Note deutlich schlechter als der eigene Schnitt davor (FOS 3 NP, OSZ 1 Note), mindestens 2 Noten davor
 *  - grenze: letzte Note an oder unter der Grenze (FOS 5 NP oder weniger, OSZ Note 4 oder schlechter), zum Vorwarnen
 *  - verstummt: früher mündliche Einträge, dann 21 Tage (ohne Ferien und Feiertage) keiner, während die Klasse weiter
 *    welche bekam. Gezählt wird bis zum letzten Eintrag der Klasse, nicht bis heute: Sonst stünde nach Ferien oder einer
 *    Pause beim Bewerten die halbe Klasse da.
 *  - fehlzeiten: ab 20 %
 *  - unter / kippe: wie die Warnampel im Notenbuch (fest) */
export function hinweise(d: Daten, kurs: Kurs, ids: string[], heute: string, s: Schwellen = SCHWELLEN_STANDARD): Hinweis[] {
  const fos = kurs.profil === 'FOS';
  const schwelle = fos ? s.abfallNP : s.abfallNote;
  const datiert = kurs.leistungen.filter((l) => l.gruppe !== 'mitarbeit' && l.datum && spaltenGewicht(l) > 0).sort((a, b) => a.datum!.localeCompare(b.datum!));
  const raus: Hinweis[] = [];
  const zeigeNote = (x: number) => (fos ? `${Math.round(x)} NP` : x.toLocaleString('de-DE', { maximumFractionDigits: 1 }));
  const letzterTag = (sid: string) => jeSchueler(d.mitarbeit, kurs.id, sid).reduce((a, m) => (m.zeit.slice(0, 10) > a ? m.zeit.slice(0, 10) : a), '');
  const klasseZuletzt = ids.reduce((a, sid) => { const t = letzterTag(sid); return t > a && t <= heute ? t : a; }, '');
  const aeltester = ids.reduce((a, sid) => { const t = letzterTag(sid); return t && (!a || t < a) ? t : a; }, '');
  const frei = aeltester && aeltester < klasseZuletzt ? freiBerlin(aeltester, klasseZuletzt, d.einstellungen?.ferienBerlin, d.einstellungen?.ferien) : [];
  for (const sid of ids) {
    const e = rechne(kurs, sid);
    for (const w of warnungen(kurs, e)) {
      if (w.art === 'unter') raus.push({ sid, art: 'unter', text: 'Gesamtnote unter der Grenze' });
      if (w.art === 'kippe') raus.push({ sid, art: 'kippe', text: 'Gesamtnote auf der Kippe' });
    }
    const reihe = datiert.map((l) => ({ l, w: zellWert(kurs.profil, kurs.zellen[zellSchluessel(l.id, sid)]) })).filter((x) => x.w !== null) as { l: Leistung; w: number }[];
    if (reihe.length >= 3) {
      const letzte = reihe[reihe.length - 1];
      const davor = reihe.slice(0, -1).reduce((a, x) => a + x.w, 0) / (reihe.length - 1);
      const schlechter = fos ? davor - letzte.w : letzte.w - davor;
      if (schlechter >= schwelle - 1e-9) raus.push({ sid, art: 'abfall', text: `${letzte.l.name}: ${zeigeNote(letzte.w)}, vorher im Schnitt ${zeigeNote(davor)}` });
    }
    if (reihe.length) {
      const letzte = reihe[reihe.length - 1];
      const anGrenze = fos ? letzte.w <= s.grenzeNP + 1e-9 : letzte.w >= s.grenzeNote - 1e-9;
      if (anGrenze) raus.push({ sid, art: 'grenze', text: `${letzte.l.name}: ${zeigeNote(letzte.w)}` });
    }
    const zuletzt = letzterTag(sid);
    if (zuletzt && zuletzt < klasseZuletzt) {
      const tage = tageOhneFerien(zuletzt, klasseZuletzt, frei);
      if (tage >= s.stillTage) raus.push({ sid, art: 'verstummt', text: `${tage} Tage (ohne Ferien) ohne Eintrag bei den mündlichen Leistungen, während die Klasse weiter welche bekam` });
    }
    const fz = fehlzeitenVon(d, kurs.id, sid);
    if (fz.quote !== null && fz.quote >= s.fehlzeitenAb / 100 - 1e-9) raus.push({ sid, art: 'fehlzeiten', text: `Fehlzeiten ${Math.round(fz.quote * 100)} %` });
    const fv = fehlVerlauf(d, kurs.id, sid, heute);
    if (fehltMehr(fv)) raus.push({ sid, art: 'fehltMehr', text: fehltMehrText(fv) });
  }
  return raus;
}

/** Note fällt und Fehlzeiten steigen (F6, E163): Wer hat einen Noten-Hinweis (Abfall, an oder unter der Grenze) und fehlt
 *  zuletzt deutlich öfter? Diese Schüler stehen in der Frühwarnung als „braucht Aufmerksamkeit“ oben. */
export function brauchtAufmerksamkeit(h: Hinweis[]): { sid: string; note: Hinweis[]; fehlt: Hinweis }[] {
  const raus: { sid: string; note: Hinweis[]; fehlt: Hinweis }[] = [];
  for (const sid of new Set(h.map((x) => x.sid))) {
    const eigene = h.filter((x) => x.sid === sid);
    const fehlt = eigene.find((x) => x.art === 'fehltMehr');
    const note = eigene.filter((x) => x.art === 'abfall' || x.art === 'grenze' || x.art === 'unter');
    if (fehlt && note.length) raus.push({ sid, note, fehlt });
  }
  return raus;
}

// ---------- Knapp an der nächsten Note (vor dem Notenschluss) ----------
/** Ab wann „knapp“: OSZ so viele Prozentpunkte, FOS ungerundet so weit über der geltenden Punktzahl, FHR so viel im Notenschnitt. */
export const KNAPP = { oszProzent: 3, fosExakt: 0.25, fhr: 0.2 };

export interface Knapp {
  sid: string;
  ziel: string; // „3“ bzw. „9 NP“
  text: string; // warum knapp, mit den Zahlen
  abstand: number; // zum Sortieren, kleiner = näher dran
}

/** Wem fehlt wenig zur nächstbesseren Note? Ändert keine Note und keine Rechnung, liest nur das Ergebnis von `rechne`.
 *  Gibt es für die Person noch eine leere Leistung, steht dabei, welcher Wert dort reicht (wie „Was wäre, wenn“). */
export function knappDavor(kurs: Kurs, ids: string[]): Knapp[] {
  const raus: Knapp[] = [];
  const dez = (x: number) => zahl(x);
  for (const sid of ids) {
    const e = rechne(kurs, sid);
    const g = e.gesamt;
    if (g === null) continue;
    let k: Omit<Knapp, 'sid'> | null = null;
    let zielWert: number | null = null; // im Maß der Rechnung, für die leere Leistung
    if (kurs.profil === 'OSZ') {
      const p = e.prozent?.gesamt;
      if (g > 1 && p != null) {
        const fehlt = OSZ_AB[7 - g] - p;
        if (fehlt <= KNAPP.oszProzent) k = { ziel: String(g - 1), abstand: fehlt / KNAPP.oszProzent, text: `${p} %, es ${fehlt === 1 ? 'fehlt 1 %-Punkt' : `fehlen ${fehlt} %-Punkte`}` };
        zielWert = g - 1;
      }
    } else if (kurs.profil === 'FHR') {
      const note = g - Math.floor(g) >= 0.5 - 1e-9 ? Math.ceil(g - 1e-9) : Math.floor(g);
      const fehlt = g - (note - 0.51);
      if (note > 1 && fehlt <= KNAPP.fhr + 1e-9) {
        const halb = Math.abs(g - (note - 0.5)) < 0.005;
        k = { ziel: String(note - 1), abstand: fehlt / KNAPP.fhr, text: halb ? `Schnitt ${dez(g)}, genau dazwischen: du entscheidest` : `Schnitt ${dez(g)}, bis ${dez(note - 0.51)} wird es die ${note - 1}` };
        zielWert = note - 0.51;
      }
    } else if (istKA(kurs.klasse)) {
      // KA mit Punkten: Halbjahresnote 1–6 mit Tendenz (E213)
      const t = npTendenz(g, e.gesamtExakt);
      if (t.tendenz !== null && t.tendenz < t.note) k = { ziel: String(t.tendenz), abstand: 0.5, text: t.text };
    } else if (g < 15 && e.gesamtExakt !== null && e.gesamtExakt - g >= KNAPP.fosExakt - 1e-9) {
      k = { ziel: `${g + 1} NP`, abstand: Math.max(0, g + 0.5 - e.gesamtExakt), text: `ungerundet ${dez(e.gesamtExakt)}, es gilt ${g}` };
      zielWert = g + 1;
    }
    if (!k) continue;
    if (zielWert !== null) {
      for (const l of kurs.leistungen) {
        const z = kurs.zellen[zellSchluessel(l.id, sid)];
        if (l.gruppe === 'mitarbeit' || l.sammel || (z?.gewicht ?? spaltenGewicht(l)) <= 0 || (z && (z.wert !== undefined || z.status === 'UE'))) continue;
        const n = noetigeNote(kurs, sid, l.id, zielWert);
        if (typeof n === 'number') { k.text += kurs.profil === 'FOS' ? ` · in ${l.name} ${n === 1 ? 'reicht 1 Punkt' : `reichen ${n} Punkte`}` : ` · in ${l.name} reicht eine ${n}`; break; }
      }
    }
    if (e.klausuren === null) k.text += ' · noch keine Klausurnote';
    raus.push({ sid, ...k });
  }
  return raus.sort((a, b) => a.abstand - b.abstand);
}

// ---------- Klausur gegen mündlich ----------
export interface Schere {
  sid: string;
  staerker: 'muendlich' | 'klausur';
  abstand: number; // FOS in Notenpunkten, sonst in Noten
  text: string; // beide Werte, mit der Anzahl der Noten dahinter
}

/** Wer ist in Klausuren oder mündlich deutlich stärker? Verglichen wird, was im Notenbuch steht: Klausurschnitt gegen
 *  Schnitt der mündlichen Noten, beide ungerundet. Tests und Sonstiges bleiben außen vor. OSZ: Die Klausurprozente
 *  werden dafür auf die Notenskala zurückgerechnet. Ändert keine Note und keine Rechnung.
 *  `ohne`: Personen, bei denen eine der beiden Seiten noch keine Note hat. */
export function klausurGegenMuendlich(kurs: Kurs, ids: string[], s: Schwellen = SCHWELLEN_STANDARD) {
  const fos = kurs.profil === 'FOS';
  const schwelle = fos ? s.schereNP : s.schereNote;
  const liste: Schere[] = [];
  const ohne: string[] = [];
  let summeKa = 0, summeMu = 0, anzahl = 0;
  const einer = (x: number) => zahl(x, 1);
  for (const sid of ids) {
    const e = rechne(kurs, sid);
    let ka = e.klausuren, mu = e.mitarbeit;
    if (kurs.profil === 'OSZ') {
      const kaP = e.prozent?.klausuren, muP = e.prozent?.mitarbeit;
      ka = kaP == null ? null : prozentZuNotenschnitt(kaP);
      // Der Notenschnitt ist genauer als die abgeschnittenen Prozente. Nur mit UE oder eigenen Prozenten gelten diese.
      mu = muP == null ? null : mu !== null && notenschnittZuProzent(mu) === muP ? mu : prozentZuNotenschnitt(muP);
    }
    if (ka === null || mu === null) { ohne.push(sid); continue; }
    summeKa += ka;
    summeMu += mu;
    anzahl++;
    const vor = fos ? mu - ka : ka - mu; // positiv: mündlich stärker (OSZ: kleinere Note ist besser)
    if (Math.abs(vor) < schwelle - 1e-9) continue;
    const noten = (gruppe: 'klausuren' | 'mitarbeit') => {
      const zellen = kurs.leistungen.filter((l) => l.gruppe === gruppe && (kurs.zellen[zellSchluessel(l.id, sid)]?.gewicht ?? spaltenGewicht(l)) > 0).map((l) => kurs.zellen[zellSchluessel(l.id, sid)]);
      const n = zellen.filter((z) => (kurs.profil === 'OSZ' ? zellProzent(z) !== null || zellWert('OSZ', z) !== null : zellWert(kurs.profil, z) !== null)).length;
      const ue = zellen.some((z) => z?.status === 'UE');
      return `${n === 1 ? '1 Note' : `${n} Noten`}${ue ? ', mit UE' : ''}`;
    };
    const kaText = kurs.profil === 'OSZ' ? `${e.prozent!.klausuren} % (Note ${e.klausuren})` : fos ? `${einer(ka)} NP` : zahl(ka);
    const muText = fos ? `${einer(mu)} NP` : zahl(mu);
    liste.push({ sid, staerker: vor > 0 ? 'muendlich' : 'klausur', abstand: Math.abs(vor), text: `Klausuren ${kaText} aus ${noten('klausuren')} · mündlich ${muText} aus ${noten('mitarbeit')}` });
  }
  liste.sort((a, b) => b.abstand - a.abstand);
  return { liste, ohne, anzahl, klasse: anzahl ? { klausur: summeKa / anzahl, muendlich: summeMu / anzahl } : null };
}

// ---------- Verlauf (A2): Noten der Klasse und eines Schülers über die Zeit ----------

export interface VerlaufPunkt {
  leistung: Leistung;
  klasse: number | null; // Schnitt der Klasse (UE zählt wie im Notenbuch)
  anzahl: number;
  schueler?: number | null; // Wert des gewählten Schülers
}

/** Alle datierten Leistungen (ohne Monatsnoten der mündlichen Leistungen) nach Datum, mit Klassenschnitt
 *  und, wenn `sid` gesetzt ist, dem Wert dieses Schülers. Leistungen ohne Datum stehen nicht im Verlauf. */
export function notenVerlauf(kurs: Kurs, ids: string[], sid?: string): VerlaufPunkt[] {
  return kurs.leistungen
    .filter((l) => l.gruppe !== 'mitarbeit' && l.datum)
    .sort((a, b) => a.datum!.localeCompare(b.datum!) || a.name.localeCompare(b.name))
    .map((l) => {
      const werte = ids.map((x) => zellWert(kurs.profil, kurs.zellen[zellSchluessel(l.id, x)])).filter((w): w is number => w !== null);
      const p: VerlaufPunkt = { leistung: l, klasse: werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : null, anzahl: werte.length };
      if (sid) p.schueler = zellWert(kurs.profil, kurs.zellen[zellSchluessel(l.id, sid)]);
      return p;
    });
}

/** Mündliche Leistungen eines Schülers je Monat (Ø Smiley, Anzahl), passend zu muendlichVerlauf der Klasse. */
export function muendlichSchueler(d: Pick<Daten, 'mitarbeit'>, kurs: Kurs, sid: string): { monat: string; schnitt: number; eintraege: number }[] {
  return muendlichVerlauf(d, kurs, [sid]).map((m) => ({ monat: m.monat, schnitt: m.schnitt ?? 0, eintraege: m.eintraege }));
}

/** Maßstab der Verlaufsgrafik: y-Wert 0 (schlecht, unten) bis 1 (gut, oben). FOS 0–15 NP, OSZ Note 6–1. */
export const hoeheVon = (profil: Profil, w: number) => (profil === 'FOS' ? w / 15 : (6 - w) / 5);
/** Bestehensgrenze in der Verlaufsgrafik (FOS 5 NP, OSZ Note 4). */
export const grenzeVon = (profil: Profil) => (profil === 'FOS' ? 5 : 4);

/** Hinweise je Schüler gebündelt, Schüler mit den meisten Hinweisen zuerst. */
export function hinweiseJeSchueler(h: Hinweis[]) {
  const m = new Map<string, Hinweis[]>();
  for (const x of h) m.set(x.sid, [...(m.get(x.sid) ?? []), x]);
  return [...m.entries()].map(([sid, liste]) => ({ sid, liste })).sort((a, b) => b.liste.length - a.liste.length);
}

export interface KlassenZeile {
  kurs: Kurs;
  schnitt: number | null;
  unter: number;
  kippe: number;
  ohne: number;
  hoch: number;
  muendlich: number | null; // Ø Smiley im letzten Monat mit Einträgen
  verspaetungen: number;
  leistungen: number;
}

/** Alle eigenen Klassen nebeneinander (Seite „Auswertung“). */
export function klassenVergleich(d: Daten, s: Schwellen = SCHWELLEN_STANDARD): KlassenZeile[] {
  return d.kurse.filter((k) => !k.archiviert).map((kurs) => {
    const ids = kurs.schueler;
    const g = gesamtStatistik(kurs, ids);
    const a = anwesenheitKurz(d, kurs, ids, s);
    const m = muendlichVerlauf(d, kurs, ids);
    return {
      kurs,
      schnitt: g.spiegel.schnitt,
      unter: g.unterIds.length,
      kippe: g.kippe.length,
      ohne: g.ohne.length,
      hoch: a.hoch.length,
      muendlich: m.length ? m[m.length - 1].schnitt : null,
      verspaetungen: a.verspaetungen,
      leistungen: kurs.leistungen.filter((l) => l.gruppe !== 'mitarbeit').length
    };
  });
}

/** Beschriftung der Notenspiegel-Spalten. FOS zeigt dazu den Punktebereich. */
export const SPIEGEL_BEREICH: Record<Profil, string[]> = {
  FOS: ['15–13', '12–10', '9–7', '6–5', '4–1', '0'],
  OSZ: ['1', '2', '3', '4', '5', '6'],
  FHR: ['1', '2', '3', '4', '5', '6']
};
export const einheit = (p: Profil) => SKALA[p].einheit;

// ---------- Vergleich mit dem letzten Halbjahr (A8) ----------

export interface Halbjahresvergleich {
  name: string;
  davor: number; // Ø Gesamtnote derselben Personen damals
  jetzt: number;
  anzahl: number;
  besser: { sid: string; davor: number; jetzt: number }[];
  schlechter: { sid: string; davor: number; jetzt: number }[];
}

/** Gesamtnoten heute gegen das zuletzt abgeschlossene Halbjahr, nur bei gleichem Notenprofil. */
export function halbjahresvergleich(kurs: Kurs, ids: string[]): Halbjahresvergleich | null {
  const a = kurs.halbjahre?.[0];
  if (!a || a.profil !== kurs.profil) return null;
  const alt = archivAlsKurs(kurs, a);
  const paare = ids.flatMap((sid) => {
    if (!a.schueler.includes(sid)) return [];
    const davor = rechne(alt, sid).gesamt, jetzt = rechne(kurs, sid).gesamt;
    return davor === null || jetzt === null ? [] : [{ sid, davor, jetzt }];
  });
  if (!paare.length) return null;
  const mittel = (w: number[]) => w.reduce((x, y) => x + y, 0) / w.length;
  const np = kurs.profil === 'FOS'; // Punkte: höher ist besser. Noten: niedriger ist besser.
  const gewinn = (p: { davor: number; jetzt: number }) => (np ? p.jetzt - p.davor : p.davor - p.jetzt);
  const ab = np ? 2 : 0.5;
  return {
    name: a.name, anzahl: paare.length,
    davor: mittel(paare.map((p) => p.davor)), jetzt: mittel(paare.map((p) => p.jetzt)),
    besser: paare.filter((p) => gewinn(p) >= ab - 1e-9).sort((x, y) => gewinn(y) - gewinn(x)),
    schlechter: paare.filter((p) => -gewinn(p) >= ab - 1e-9).sort((x, y) => gewinn(x) - gewinn(y))
  };
}
