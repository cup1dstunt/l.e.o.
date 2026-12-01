// PDF an der Tafel (E171): Textstellen markieren wie mit einem Textmarker. Reine Rechnung ohne Browser.
// Alle Maße sind normiert (0…1 der Seitenbreite bzw. -höhe), damit Markierungen bei jedem Zoom passen.

export interface Rechteck { x: number; y: number; b: number; h: number }
export interface Punkt { x: number; y: number }
export const FARBEN = ['gelb', 'gruen', 'rosa'] as const;
export type Farbe = (typeof FARBEN)[number];
export interface Markierung { s: number; f: Farbe; r: Rechteck[] } // s = Seite (ab 1)
/** Getippter Text auf dem Blatt (E171): linke obere Ecke normiert, Schriftgröße folgt der Seitenhöhe. */
export interface TextFeld { s: number; x: number; y: number; t: string }
/** Schriftgröße getippter Texte als Anteil der Seitenhöhe (A4 hoch etwa 13 pt, an der Tafel gut lesbar). */
export const TEXT_GROESSE = 0.022;

/** Ohne Textebene (eingescanntes Blatt): so hoch ist ein waagerechter Strich mindestens. */
export const MIN_HOEHE = 0.02;

interface Zeile { y: number; h: number; x0: number; x1: number }

/** Ab dieser Lücke (Anteil der Seitenbreite) gehören Textstücke einer Höhe nicht mehr zusammen: Spalten, Tabellenzellen. */
export const SPALTEN_LUECKE = 0.025;

/**
 * Textstücke zu Zeilenstücken zusammenfassen: gleiche Höhe (Mitte weniger als eine halbe Zeile auseinander) und ohne
 * große Lücke dazwischen. So bleibt eine Markierung in ihrer Spalte bzw. Tabellenzelle.
 */
export function zeilen(stuecke: Rechteck[]): Zeile[] {
  const liste = stuecke.filter((s) => s.b > 0 && s.h > 0).sort((a, b) => a.x - b.x);
  const out: Zeile[] = [];
  for (const s of liste) {
    const m = s.y + s.h / 2;
    const z = out.find((z) => Math.abs(z.y + z.h / 2 - m) < Math.min(z.h, s.h) / 2 && s.x - z.x1 <= SPALTEN_LUECKE && s.x + s.b >= z.x0 - SPALTEN_LUECKE);
    if (z) {
      const y0 = Math.min(z.y, s.y), y1 = Math.max(z.y + z.h, s.y + s.h);
      z.y = y0; z.h = y1 - y0; z.x0 = Math.min(z.x0, s.x); z.x1 = Math.max(z.x1, s.x + s.b);
    } else out.push({ y: s.y, h: s.h, x0: s.x, x1: s.x + s.b });
  }
  return out.sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2) || a.x0 - b.x0);
}

/** Zeilenstück am Punkt: waagerecht darin (mit etwas Spiel), senkrecht höchstens anderthalb Zeilen entfernt. Sonst -1. */
function zeileBei(zs: Zeile[], p: Punkt): number {
  let best = -1, abstand = Infinity;
  zs.forEach((z, i) => {
    if (p.x < z.x0 - 0.03 || p.x > z.x1 + 0.03) return;
    const dy = p.y < z.y ? z.y - p.y : p.y > z.y + z.h ? p.y - z.y - z.h : 0;
    if (dy <= z.h * 1.5 && dy < abstand) { abstand = dy; best = i; }
  });
  return best;
}

function naechste(zs: Zeile[], p: Punkt): number {
  let best = 0, abstand = Infinity;
  zs.forEach((z, i) => {
    const dx = p.x < z.x0 ? z.x0 - p.x : p.x > z.x1 ? p.x - z.x1 : 0;
    const dy = p.y < z.y ? z.y - p.y : p.y > z.y + z.h ? p.y - z.y - z.h : 0;
    const a = Math.hypot(dx, dy * 2); // senkrecht zählt doppelt: lieber dieselbe Zeile
    if (a < abstand) { abstand = a; best = i; }
  });
  return best;
}

/**
 * Ein Zug mit dem Textmarker von `von` nach `bis`. Liegt Text unter Start oder Ende, folgt die Markierung den Zeilen
 * wie beim Auswählen: erste Zeile ab dem Startpunkt, mittlere ganz, letzte bis zum Endpunkt, und zwar nur in der
 * Spalte, in der gezogen wurde. Ohne Text (Scan, Bild, leerer Rand) wird der Zug selbst zum Balken.
 */
export function markieren(von: Punkt, bis: Punkt, stuecke: Rechteck[]): Rechteck[] {
  const zs = zeilen(stuecke);
  let i0 = zeileBei(zs, von), i1 = zeileBei(zs, bis);
  if (i0 < 0 && i1 < 0) return [balken(von, bis)];
  // Über das Zeilenende hinaus gezogen: das andere Ende gehört zur nächstgelegenen Zeile
  if (i0 < 0) i0 = naechste(zs, von);
  if (i1 < 0) i1 = naechste(zs, bis);
  let a = von, e = bis;
  if (i1 < i0 || (i1 === i0 && bis.x < von.x)) { [i0, i1] = [i1, i0]; [a, e] = [e, a]; }
  const z0 = zs[i0], z1 = zs[i1];
  if (i0 === i1) {
    const x0 = Math.max(z0.x0, a.x), x1 = Math.min(z0.x1, e.x);
    return x1 - x0 > 0.002 ? [runden({ x: x0, y: z0.y, b: x1 - x0, h: z0.h })] : [balken(von, bis)];
  }
  // Spalte: was Start- und Endzeile waagerecht abdecken
  const s0 = Math.min(z0.x0, z1.x0), s1 = Math.max(z0.x1, z1.x1);
  const m0 = z0.y + z0.h / 2, m1 = z1.y + z1.h / 2;
  const out: Rechteck[] = [];
  zs.forEach((z, i) => {
    const m = z.y + z.h / 2;
    let x0: number, x1: number;
    if (i === i0) { x0 = Math.max(z.x0, a.x); x1 = z.x1; }
    else if (i === i1) { x0 = z.x0; x1 = Math.min(z.x1, e.x); }
    else if (m > m0 && m < m1 && z.x0 < s1 && z.x1 > s0) { x0 = Math.max(z.x0, s0); x1 = Math.min(z.x1, s1); }
    else return;
    if (x1 - x0 > 0.002) out.push(runden({ x: x0, y: z.y, b: x1 - x0, h: z.h }));
  });
  return out.length ? out : [balken(von, bis)];
}

function balken(von: Punkt, bis: Punkt): Rechteck {
  const x = Math.min(von.x, bis.x), y = Math.min(von.y, bis.y);
  let h = Math.abs(bis.y - von.y);
  const b = Math.max(Math.abs(bis.x - von.x), 0.01);
  const my = y + h / 2;
  if (h < MIN_HOEHE) h = MIN_HOEHE;
  return runden({ x: klemmen(x), y: klemmen(Math.min(y, my - h / 2)), b, h });
}
const klemmen = (v: number) => Math.min(1, Math.max(0, v));
const r4 = (v: number) => Math.round(v * 10000) / 10000;
const runden = (r: Rechteck): Rechteck => ({ x: r4(r.x), y: r4(r.y), b: r4(r.b), h: r4(r.h) });

/** Index der obersten Markierung auf der Seite, die den Punkt trifft (Radierer), sonst -1. */
export function getroffen(liste: Markierung[], seite: number, p: Punkt, toleranz = 0.006): number {
  for (let i = liste.length - 1; i >= 0; i--) {
    const m = liste[i];
    if (m.s !== seite) continue;
    if (m.r.some((r) => p.x >= r.x - toleranz && p.x <= r.x + r.b + toleranz && p.y >= r.y - toleranz && p.y <= r.y + r.h + toleranz)) return i;
  }
  return -1;
}

/** Schlüssel im Browser-Speicher: Material der Dateiablage nach Kennung, eigene Datei nach Name und Größe. */
export const markerSchluessel = (q: { materialId?: string; name: string; groesse: number }) =>
  'leo-pdf-marker:' + (q.materialId ? `m:${q.materialId}` : `f:${q.name}:${q.groesse}`);

/** Gespeicherte Markierungen prüfen (alte oder kaputte Einträge fallen weg). */
export function markierungenLesen(text: string | null): Markierung[] {
  if (!text) return [];
  try {
    const x = JSON.parse(text);
    if (!Array.isArray(x)) return [];
    return x.filter((m) => m && Number.isInteger(m.s) && m.s > 0 && (FARBEN as readonly string[]).includes(m.f) && Array.isArray(m.r) &&
      m.r.every((r: Rechteck) => [r.x, r.y, r.b, r.h].every((v) => typeof v === 'number' && Number.isFinite(v))));
  } catch { return []; }
}

/** Gespeicherte Texte prüfen; leere fallen weg. */
export function texteLesen(text: string | null): TextFeld[] {
  if (!text) return [];
  try {
    const x = JSON.parse(text);
    if (!Array.isArray(x)) return [];
    return x.filter((f) => f && Number.isInteger(f.s) && f.s > 0 && typeof f.t === 'string' && f.t.trim() &&
      [f.x, f.y].every((v) => typeof v === 'number' && v >= 0 && v <= 1));
  } catch { return []; }
}

/** Maßstab, damit die Seite in den Bereich passt: ganze Seite oder volle Breite, dazu der eigene Zoom. */
export function massstab(seite: { b: number; h: number }, bereich: { b: number; h: number }, art: 'seite' | 'breite', zoom = 1): number {
  if (seite.b <= 0 || seite.h <= 0 || bereich.b <= 0) return 1;
  const breite = bereich.b / seite.b;
  const s = art === 'breite' || bereich.h <= 0 ? breite : Math.min(breite, bereich.h / seite.h);
  return s * zoom;
}
