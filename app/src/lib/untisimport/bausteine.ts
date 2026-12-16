// WebUntis-Übernahme: kleine, getestete Bausteine (Zeiten, Status, Stammdaten-Export)
import type { Daten, Kurs, Schueler } from '../typen.ts';
import { profilVorschlag } from '../bildungsgang.ts';
import { exportVermerken } from './zusammenfuehren.ts';
import { nameSchluessel } from '../namensnorm.ts';

// ---------- kleine, getestete Bausteine ----------

/** 20261118 → 2026-11-18 */
export const isoAusUntis = (n: number | string) => {
  const s = String(n);
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
};
/** 815 → 08:15 */
export const zeitAusUntis = (n: number | string) => {
  const s = String(n).padStart(4, '0');
  return `${s.slice(0, 2)}:${s.slice(2, 4)}`;
};
export const minutenVon = (n: number) => Math.floor(n / 100) * 60 + (n % 100);
/** Unterrichtseinheiten zu 45 Minuten (eine Doppelstunde = 2). */
export const einheiten = (start: number, ende: number) => Math.max(1, Math.round((minutenVon(ende) - minutenVon(start)) / 45));
export const untisDatumAus = (d: Date) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

export type Art = 'E' | 'UE' | 'offen' | 'verspaetung' | null;

/** Status aus WebUntis auf L.E.O. abbilden (E94, E95). null = anwesend. */
export function artAusUntis(excuseStatus?: string | null, grund?: string | null, minuten?: number | null): Art {
  const st = (excuseStatus ?? '').trim().toLowerCase();
  const g = (grund ?? '').trim();
  if (!st && !g && !minuten) return null;
  if (st.startsWith('versp') || /^V\s*\(/.test(g)) return 'verspaetung';
  if (st.startsWith('nicht')) return 'UE';
  if (st.startsWith('entsch')) return 'E';
  if (g === 'UE') return 'UE';
  return 'offen';
}

export const geschlechtAus = (g?: string): Schueler['geschlecht'] => (/^(f|w)/i.test(g ?? '') ? 'w' : /^m/i.test(g ?? '') ? 'm' : 'd');

/** Schlüssel für eine neue Klasse aus WebUntis: FOS-Klassen FOS, KA-Klassen je Fach (E213), sonst OSZ. */
export const profilAus = (klasse: string, fach = ''): Kurs['profil'] => profilVorschlag(klasse, fach);

/** Tabelle aus einem WebUntis-Export (CSV oder Tab) lesen. Trennzeichen wird erkannt, Anführungszeichen beachtet. */
export function tabelleLesen(text: string): Record<string, string>[] {
  const zeilen = text.replace(/^﻿/, '').split(/\r?\n/).filter((z) => z.trim());
  if (!zeilen.length) return [];
  const kopf = zeilen[0];
  const trenner = ['\t', ';', ','].map((t) => [t, kopf.split(t).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const teilen = (z: string) => {
    const out: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < z.length; i++) {
      const c = z[i];
      if (c === '"') { if (q && z[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (c === trenner && !q) { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out.map((x) => x.trim());
  };
  const namen = teilen(kopf);
  return zeilen.slice(1).map((z) => {
    const w = teilen(z);
    return Object.fromEntries(namen.map((n, i) => [n, w[i] ?? '']));
  });
}

export { datumLesen } from './geburtsdatum.ts';
import { geburtsdatum } from './geburtsdatum.ts';

/**
 * Geburtsdatum und Nachteilsausgleich aus dem Stammdaten-Export übernehmen.
 * Nur für Schüler, die schon in L.E.O. sind (eigene Klassen). Adressen, Telefon, Mail und alles andere werden ignoriert.
 */
export function stammdatenEinlesen(d: Daten, text: string): { gelesen: number; zugeordnet: number } {
  const zeilen = tabelleLesen(text);
  let zugeordnet = 0;
  for (const z of zeilen) {
    const id = Number(z['id']);
    const mitId = Number.isSafeInteger(id) && id > 0;
    const nachname = z['longName'] || z['name'];
    const kandidaten = mitId ? d.schueler.filter(x => x.untisId === id) : [];
    if (!kandidaten.length && nachname && z['foreName']) {
      const gleich = d.schueler.filter(x => nameSchluessel(x.nachname) === nameSchluessel(nachname) && nameSchluessel(x.vorname) === nameSchluessel(z['foreName']));
      if (gleich.length === 1 && (!mitId || !gleich[0].untisId)) kandidaten.push(gleich[0]);
    }
    if (kandidaten.length !== 1) continue;
    const s = kandidaten[0];
    zugeordnet++;
    const geb = geburtsdatum(z);
    if (geb) s.geburt = geb;
    const nta = (z['attribute.Nachteilsausgleich'] ?? '').trim();
    if (nta && !/^(nein|false|0)$/i.test(nta)) s.nta = /^(ja|true|1|x)$/i.test(nta) ? 'Nachteilsausgleich (laut WebUntis)' : nta;
    if (z['klasse.name']) { s.klasse = z['klasse.name']; s.klasseSicher = true; }
  }
  // Der Bericht ist die vollständige Klassenliste (siehe gehoertInKurs)
  const klassen = zeilen.map((z) => z['klasse.name']).filter(Boolean);
  if (klassen.length) for (const k of d.kurse) if (k.untis) exportVermerken(k, klassen);
  return { gelesen: zeilen.length, zugeordnet };
}
