// Raster aus Word oder PDF übernehmen (FB7d, E328). Die Datei wird nur im Gerät gelesen. Aus einer Tabelle
// (Kriterium in der ersten Spalte, Stufen daneben) entsteht ein Entwurf, den die Lehrkraft prüft und erst dann speichert.
// Word: Tabellen aus word/document.xml. PDF hat keine Tabellen, dort werden die Spalten aus der Textlage geschätzt.
// Reine Funktionen, getestet in tests/rasterimport.test.ts.
import { zipLesen, xmlText, istZip } from './xlsx.ts';

export type Tabelle = string[][];
export interface EntwurfKriterium {
  name: string;
  gewicht: number;
  gewichtFehlt?: true;
  stufen: [string, string, string, string]; // wie im Raster: Stufe 4 (beste), 3, 2, 1
}
export interface RasterEntwurf {
  kriterien: EntwurfKriterium[];
  stufenZahl: number; // Stufenspalten in der Datei
  hinweise: string[];
}

const sauber = (s: string) => s.replace(/\s+/g, ' ').trim();

export async function tabellenAusDocx(b: Uint8Array): Promise<Tabelle[]> {
  if (!istZip(b)) throw new Error('Das ist keine Word-Datei (.docx). Alte .doc-Dateien bitte in Word neu als .docx speichern.');
  const dateien = await zipLesen(b, (n) => n === 'word/document.xml').catch(() => { throw new Error('Die Word-Datei ließ sich nicht öffnen.'); });
  const xml = dateien.get('word/document.xml');
  if (!xml) throw new Error('Das ist keine Word-Datei (.docx).');
  return tabellenAusXml(new TextDecoder().decode(xml));
}

export function tabellenAusXml(xml: string): Tabelle[] {
  return [...xml.matchAll(/<w:tbl>([\s\S]*?)<\/w:tbl>/g)].map((t) =>
    [...t[1].matchAll(/<w:tr[ >][\s\S]*?<\/w:tr>/g)].map((z) =>
      [...z[0].matchAll(/<w:tc>([\s\S]*?)<\/w:tc>/g)].map((c) =>
        sauber([...c[1].matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map((p) =>
          [...p[0].matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>|<w:(?:br|tab)\/>/g)].map((m) => (m[1] === undefined ? ' ' : xmlText(m[1]))).join('')
        ).join(' ')))));
}

export interface Textstueck { x: number; y: number; breite: number; hoehe: number; text: string }

/** Eine PDF-Seite: Kopfzeile mit mindestens vier getrennten Feldern suchen, danach Text den Spalten zuordnen. */
export function tabelleAusPositionen(stuecke: Textstueck[]): Tabelle {
  const s = stuecke.filter((x) => x.text.trim()).sort((a, b) => b.y - a.y || a.x - b.x); // PDF zählt y von unten
  const zeilen: Textstueck[][] = [];
  for (const x of s) {
    const letzte = zeilen[zeilen.length - 1];
    if (letzte && Math.abs(letzte[0].y - x.y) < 3) letzte.push(x); else zeilen.push([x]);
  }
  const felder = (z: Textstueck[]) => {
    const anfaenge: number[] = [];
    let ende = -Infinity;
    for (const x of [...z].sort((a, b) => a.x - b.x)) {
      if (x.x - ende > 8) anfaenge.push(x.x);
      ende = Math.max(ende, x.x + x.breite);
    }
    return anfaenge;
  };
  const kopf = zeilen.findIndex((z) => felder(z).length >= 4);
  if (kopf < 0) return [];
  const spalten = felder(zeilen[kopf]);
  const links = Math.min(...s.map((x) => x.x));
  if (spalten[0] - links > 20) spalten.unshift(links); // leere Ecke oben links
  const tab: Tabelle = [];
  let davor: Textstueck | undefined;
  for (const z of zeilen.slice(kopf)) {
    const neu = !davor || davor.y - z[0].y > 1.7 * Math.max(davor.hoehe, z[0].hoehe, 8) || tab.length === 1 && davor === zeilen[kopf][0];
    if (neu) tab.push(spalten.map(() => ''));
    const reihe = tab[tab.length - 1];
    for (const x of [...z].sort((a, b) => a.x - b.x)) {
      let i = 0;
      while (i + 1 < spalten.length && x.x >= spalten[i + 1] - 6) i++;
      reihe[i] = sauber(`${reihe[i]} ${x.text}`);
    }
    davor = z[0];
  }
  return tab;
}

const KOPF = /stufe|sehr gut|^gut|punkte|^note|level|excellent|good|poor|^\+|^-|^\d|★|\*/i;
const SCHLECHTESTE_ZUERST = /ungenügend|mangelhaft|nicht erfüllt|kaum|schwach|poor|weak|insufficient|^--|^0/i;
const GEWICHT_SPALTE = /gewicht|anteil|faktor|weight|^%$/i;
const NEBENSPALTE = /erreicht|kommentar|bemerkung|anmerkung|notizen|comment|summe|gesamt/i;

/** Gewicht aus „40 %“, „x2“ oder einer Zahl. */
function gewichtAus(text: string, nurMitZeichen: boolean): { wert: number; prozent: boolean } | null {
  const p = text.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (p) return { wert: Number(p[1].replace(',', '.')), prozent: true };
  const f = text.match(/(?:^|[\s(])(?:×|x)\s*(\d+(?:[.,]\d+)?)|(?:^|[\s(])(\d+(?:[.,]\d+)?)\s*(?:×|-?fach)/i);
  if (f) return { wert: Number((f[1] ?? f[2]).replace(',', '.')), prozent: false };
  const z = !nurMitZeichen && text.match(/^\d+(?:[.,]\d+)?$/);
  return z ? { wert: Number(z[0].replace(',', '.')), prozent: false } : null;
}

export function entwurfAusTabellen(tabellen: Tabelle[]): RasterEntwurf {
  // die Tabelle mit den meisten Zeilen, die neben dem Kriterium mindestens zwei Spalten hat
  const t = tabellen.filter((x) => x.length && Math.max(...x.map((z) => z.length)) >= 3).sort((a, b) => b.length - a.length)[0];
  if (!t) throw new Error('Keine Tabelle erkannt. L.E.O. braucht eine Tabelle mit den Kriterien in der ersten Spalte und den Stufen daneben.');
  const breite = Math.max(...t.map((z) => z.length));
  const zeilen = t.map((z) => Array.from({ length: breite }, (_, i) => z[i] ?? '')).filter((z) => z.some(Boolean));
  const erste = zeilen[0];
  const hatKopf = /kriteri|criteri|bereich|aspect|aspekt/i.test(erste[0]) || erste.slice(1).filter((x) => KOPF.test(x) && x.length < 30).length >= 2;
  const kopf = hatKopf ? erste : erste.map(() => '');
  const rest = hatKopf ? zeilen.slice(1) : zeilen;
  const gewichtSpalte = kopf.findIndex((x, i) => i > 0 && GEWICHT_SPALTE.test(x));
  let stufenSpalten = kopf.map((_, i) => i).filter((i) => i > 0 && i !== gewichtSpalte && !NEBENSPALTE.test(kopf[i]) && rest.some((z) => z[i]));
  const hinweise: string[] = [];
  const zahl = stufenSpalten.length;
  if (zahl < 2) throw new Error('Keine Stufen erkannt. Neben den Kriterien braucht es mindestens zwei Spalten mit Beschreibungen.');
  if (hatKopf && SCHLECHTESTE_ZUERST.test(kopf[stufenSpalten[0]])) stufenSpalten = stufenSpalten.reverse();
  if (zahl > 4) hinweise.push(`Die Datei hat ${zahl} Stufen, übernommen sind die vier besten.`);
  if (zahl < 4) hinweise.push(`Die Datei hat nur ${zahl} Stufen, die unteren bleiben leer.`);

  const roh = rest.filter((z) => z[0] && stufenSpalten.some((i) => z[i])).map((z) => {
    const g = (gewichtSpalte > 0 ? gewichtAus(z[gewichtSpalte], false) : null) ?? gewichtAus(z[0], true);
    const name = sauber(z[0].replace(/\(?\s*(?:\d+(?:[.,]\d+)?\s*%|(?:×|x)\s*\d+|\d+\s*(?:×|-?fach))\s*\)?/gi, '')) || z[0];
    const stufen = [0, 1, 2, 3].map((k) => (stufenSpalten[k] === undefined ? '' : z[stufenSpalten[k]])) as [string, string, string, string];
    return { name, g, stufen };
  });
  if (!roh.length) throw new Error('Keine Kriterien erkannt.');
  // Prozentangaben werden zu Gewichten im Verhältnis (40/30/20/10 → 4/3/2/1). Der Rastereditor erlaubt höchstens 5.
  const kleinstes = Math.min(...roh.flatMap((r) => (r.g?.prozent && r.g.wert > 0 ? [r.g.wert] : [])));
  const verhaeltnis = (g: { wert: number; prozent: boolean }) => (g.prozent ? g.wert / kleinstes : g.wert);
  const groesstes = Math.max(0, ...roh.flatMap((r) => (r.g ? [verhaeltnis(r.g)] : [])));
  const faktor = groesstes > 5 ? 5 / groesstes : 1;
  const passend = (x: number) => (x > 0 ? Math.max(0.5, Math.round(x * faktor * 2) / 2) : 0);
  const einige = roh.some((r) => r.g);
  const kriterien = roh.map((r): EntwurfKriterium => ({
    name: r.name,
    gewicht: !r.g ? 1 : passend(verhaeltnis(r.g)),
    ...(einige && !r.g ? { gewichtFehlt: true as const } : {}),
    stufen: r.stufen
  }));
  return { kriterien, stufenZahl: zahl, hinweise };
}
