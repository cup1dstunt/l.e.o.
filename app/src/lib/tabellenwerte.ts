import type { Schueler } from './typen.ts';

// Ohne Zeitzonenumrechnung lesen, damit ein Geburtstag nicht um einen Tag verrutscht.
export function datumLesen(wert: unknown): string {
  const s = String(wert ?? '').trim();
  const de = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
  const kompakt = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  const iso = /^(\d{4}-\d{2}-\d{2})(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(s);
  const d = de ? de[3] + '-' + de[2].padStart(2, '0') + '-' + de[1].padStart(2, '0')
    : kompakt ? kompakt.slice(1).join('-') : iso?.[1];
  if (!d || d.startsWith('0000')) return '';
  const zeit = new Date(d + 'T12:00Z');
  return Number.isFinite(zeit.getTime()) && zeit.toISOString().slice(0, 10) === d ? d : '';
}

export const geschlechtAus = (g?: string): Schueler['geschlecht'] => (/^(f|w)/i.test(g ?? '') ? 'w' : /^m/i.test(g ?? '') ? 'm' : 'd');

/** Tabelle aus einem Export (CSV oder Tab) lesen. Trennzeichen wird erkannt, Anführungszeichen beachtet. */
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
