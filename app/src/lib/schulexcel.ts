import { isoDatum } from './hilfen.ts';
// Schul-Excel (Backlog P3, E170): die Notentabelle der Schule je Klasse (.xlsm, Blätter „Namen“, je Fach ein Blatt,
// „1. Hj“ … „6. Hj“, „Stundentafel“). L.E.O. liest die Datei nur im Gerät und nur die Werte, Makros werden nie
// ausgeführt. Daraus entsteht eine Notenspalte, die genau zu den Zeilen 4–43 des Fachblatts passt und in die
// freigegebene Spalte „Note“ des Halbjahres eingefügt wird. In die .xlsm selbst schreibt L.E.O. nicht (Blattschutz, Makros).
// Gilt nur für Klassen mit dieser Tabelle; WiKo vergibt keine Noten, IBA hat ein eigenes System (bewusst nicht dabei).
import type { Kurs, Schueler } from './typen.ts';
import { zelle, type Blatt, type Mappe } from './xlsx.ts';

export const ERSTE_ZEILE = 4;
export const LETZTE_ZEILE = 43;
/** Spalte „Note“ je Halbjahr der Ausbildung (1. bis 6. Hj); daneben liegt jeweils „min.70%“. */
export const NOTEN_SPALTEN = ['D', 'F', 'H', 'J', 'L', 'N'] as const;
/** Erlaubte Einträge laut Auswahlliste der Vorlage (Stundentafel X50:X75). */
export const KUERZEL = ['oB', 'bf', 'ne', '--', 'J', 'N'] as const;

export type Bildungsgang = 'A' | 'F' | 'X'; // Assistenten, FOS, dual

export interface ExcelFach { blatt: string; kuerzel: string; zeugnis: string }
export interface ExcelZeile { zeile: number; nachname: string; vorname: string; weg: boolean } // weg: Klassenwechsel oder Abbrecher

export interface SchulExcel {
  bildungsgang: Bildungsgang;
  bezeichnung: string; // z. B. „Kaufmännischer Assistent (…)“, leer wenn nicht lesbar
  faecher: ExcelFach[];
  halbjahre: number; // wie viele Halbjahre die Stundentafel vorsieht (Wochen > 0)
  zeilen: ExcelZeile[]; // nur belegte Zeilen
}

/** Was L.E.O. sich je Klasse merkt (Kurs.schulExcel). Namen stehen schon in L.E.O., gemerkt wird nur die Zuordnung. */
export interface SchulExcelWahl {
  datei: string;
  gelesen: string; // ISO-Datum
  bildungsgang: Bildungsgang;
  blatt: string;
  hj: number; // 1–6
  halbjahre: number;
  reihe: (string | null)[]; // je Excel-Zeile 4–43: Schüler-ID oder null (leer oder nicht zugeordnet)
  fremd: { zeile: number; name: string; weg: boolean }[]; // belegte Excel-Zeilen ohne Partner in L.E.O.
  faecher: ExcelFach[];
}

const text = (v: unknown) => (v === undefined || v === null ? '' : String(v)).trim();

/** Erkennt die Vorlage. Gibt bei fremden Dateien eine verständliche Meldung zurück. */
export function schulExcelLesen(m: Mappe): SchulExcel | { fehler: string } {
  const blatt = (n: string) => m.blaetter.find((b) => b.name.trim() === n);
  const namen = blatt('Namen');
  const tafel = blatt('Stundentafel');
  if (!namen || !tafel) return { fehler: 'Das ist nicht die Notentabelle der Schule (es fehlen die Blätter „Namen“ und „Stundentafel“).' };
  const art = text(zelle(tafel, 'D29')).toUpperCase();
  const bildungsgang: Bildungsgang = art === 'F' ? 'F' : art === 'A' ? 'A' : 'X';
  const nr = Number(zelle(tafel, 'B47'));
  const bezeichnung = Number.isFinite(nr) && nr > 0 ? text(zelle(tafel, `C${49 + nr}`)) : '';
  const faecher: ExcelFach[] = [];
  for (let r = 5; r <= 28; r++) {
    const k = text(zelle(tafel, `B${r}`));
    if (!k) continue;
    const b = m.blaetter.find((x) => x.name.trim().toLowerCase() === k.toLowerCase());
    if (b && istFachblatt(b)) faecher.push({ blatt: b.name, kuerzel: k, zeugnis: text(zelle(tafel, `C${r}`)) || k });
  }
  // Halbjahre: Wochen je Halbjahr stehen in Zeile 3 (F, H, J, L, N, P)
  let halbjahre = 0;
  ['F', 'H', 'J', 'L', 'N', 'P'].forEach((s, i) => { if (Number(zelle(tafel, `${s}3`)) > 0) halbjahre = i + 1; });
  const zeilen: ExcelZeile[] = [];
  for (let r = ERSTE_ZEILE; r <= LETZTE_ZEILE; r++) {
    const nachname = text(zelle(namen, `B${r}`)), vorname = text(zelle(namen, `C${r}`));
    if (!nachname && !vorname) continue;
    const x = (s: string) => text(zelle(namen, `${s}${r}`)).toUpperCase() === 'X';
    zeilen.push({ zeile: r, nachname, vorname, weg: x('H') || x('J') });
  }
  if (!faecher.length) return { fehler: 'In der Stundentafel der Datei stehen keine Fächer.' };
  return { bildungsgang, bezeichnung, faecher, halbjahre: halbjahre || 6, zeilen };
}

/** Fachblatt: Kopf „Note“ in D3 (Spalten wie in der Vorlage). */
const istFachblatt = (b: Blatt) => text(zelle(b, 'D3')) === 'Note' && text(zelle(b, 'B2')) === 'Name';

/** Für den Namensvergleich: klein, ohne Akzente, ß = ss, nur Buchstaben. */
export const namenSchluessel = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/ı/g, 'i').replace(/[^a-z]/g, '');

/**
 * Ordnet die Excel-Zeilen den Schülern der Klasse zu: erst Nachname + Vorname, dann eindeutiger Nachname
 * mit passendem ersten Vornamen, zuletzt eindeutiger Nachname. Jeder Schüler höchstens einmal.
 */
export function zuordnen(zeilen: ExcelZeile[], schueler: Pick<Schueler, 'id' | 'vorname' | 'nachname'>[]): Map<number, string> {
  const frei = new Map(schueler.map((s) => [s.id, s]));
  const aus = new Map<number, string>();
  const stufen: ((z: ExcelZeile, s: Pick<Schueler, 'vorname' | 'nachname'>) => boolean)[] = [
    (z, s) => namenSchluessel(z.nachname) === namenSchluessel(s.nachname) && namenSchluessel(z.vorname) === namenSchluessel(s.vorname),
    (z, s) => namenSchluessel(z.nachname) === namenSchluessel(s.nachname) && namenSchluessel(z.vorname.split(/[\s-]/)[0]) === namenSchluessel(s.vorname.split(/[\s-]/)[0]),
    (z, s) => namenSchluessel(z.nachname) === namenSchluessel(s.nachname)
  ];
  for (const passt of stufen) {
    for (const z of zeilen) {
      if (aus.has(z.zeile)) continue;
      const treffer = [...frei.values()].filter((s) => passt(z, s));
      // eindeutig in beide Richtungen: genau ein Schüler, und keine andere offene Zeile passt auf ihn
      if (treffer.length !== 1) continue;
      const s = treffer[0];
      if (zeilen.some((y) => y !== z && !aus.has(y.zeile) && passt(y, s))) continue;
      aus.set(z.zeile, s.id);
      frei.delete(s.id);
    }
  }
  return aus;
}

/** Passendes Fachblatt zum Fach der Klasse raten (Kürzel oder Zeugnisname), sonst das erste. */
export function blattRaten(faecher: ExcelFach[], fach: string): string {
  const f = namenSchluessel(fach);
  const t = faecher.find((x) => namenSchluessel(x.kuerzel) === f)
    ?? faecher.find((x) => namenSchluessel(x.zeugnis) === f)
    ?? faecher.find((x) => f.length >= 3 && (namenSchluessel(x.zeugnis).startsWith(f) || f.startsWith(namenSchluessel(x.kuerzel))));
  return (t ?? faecher[0])?.blatt ?? '';
}

/**
 * Halbjahr der Ausbildung aus dem Klassennamen raten: „ITS26-2“ hat 2026 begonnen, im Dezember 2026 also 1. Hj,
 * ab Februar 2027 2. Hj. Ohne Jahreszahl 1. Die Lehrkraft kann es umstellen.
 */
export function hjRaten(klasse: string, halbjahre: number, jetzt = new Date()): number {
  const m = /[A-Za-zÄÖÜäöü](\d{2})(?:\D|$)/.exec(klasse);
  if (!m) return 1;
  const start = 2000 + Number(m[1]);
  const monat = jetzt.getMonth() + 1;
  const schuljahr = monat >= 8 ? jetzt.getFullYear() : jetzt.getFullYear() - 1;
  const hj = (schuljahr - start) * 2 + (monat >= 2 && monat < 8 ? 2 : 1);
  return Math.min(Math.max(hj, 1), Math.max(halbjahre, 1));
}

/** Wahl für eine Klasse aus der gelesenen Datei (vorige Wahl von Blatt und Halbjahr bleibt, wenn möglich). */
export function wahlBilden(x: SchulExcel, datei: string, kurs: Pick<Kurs, 'fach' | 'klasse' | 'name'>, schueler: Pick<Schueler, 'id' | 'vorname' | 'nachname'>[], vorher?: SchulExcelWahl, heute = new Date()): SchulExcelWahl {
  const zu = zuordnen(x.zeilen, schueler);
  const reihe: (string | null)[] = [];
  for (let r = ERSTE_ZEILE; r <= LETZTE_ZEILE; r++) reihe.push(zu.get(r) ?? null);
  const blatt = vorher && x.faecher.some((f) => f.blatt === vorher.blatt) ? vorher.blatt : blattRaten(x.faecher, kurs.fach);
  const hj = vorher && vorher.hj <= x.halbjahre ? vorher.hj : hjRaten(kurs.klasse || kurs.name, x.halbjahre, heute);
  return {
    datei, gelesen: isoDatum(heute), bildungsgang: x.bildungsgang, blatt, hj, halbjahre: x.halbjahre, reihe,
    fremd: x.zeilen.filter((z) => !zu.has(z.zeile)).map((z) => ({ zeile: z.zeile, name: `${z.nachname}, ${z.vorname}`.replace(/^, |, $/g, ''), weg: z.weg })),
    faecher: x.faecher
  };
}

/** Zelle, in die eingefügt wird, z. B. „D4“. */
export const zielZelle = (hj: number) => `${NOTEN_SPALTEN[Math.min(Math.max(hj, 1), 6) - 1]}${ERSTE_ZEILE}`;

/** Ist der Eintrag in der Auswahlliste der Vorlage erlaubt? FOS 0–15, sonst 1–6, dazu die Kürzel. */
export function erlaubt(note: string, bg: Bildungsgang): boolean {
  if (note === '' || (KUERZEL as readonly string[]).includes(note)) return true;
  if (!/^\d+$/.test(note)) return false;
  const n = Number(note);
  return bg === 'F' ? n >= 0 && n <= 15 : n >= 1 && n <= 6;
}

export interface ExcelSpaltenZeile { zeile: number; sid: string | null; name: string; note: string; min70: string; hinweis: string }
export interface ExcelNote { note: string; n: boolean } // note: festgelegte Endnote („9“) oder leer; n: Konferenz hat N beschlossen

/**
 * Zeilen in der Reihenfolge der Schul-Excel (4 bis zur letzten belegten Zeile), je Zeile „Note“ und „min.70%“.
 * In „min.70%“ steht N, wenn die Zeugniskonferenz wegen über 30 % Fehlzeiten N beschlossen hat (Konstantin 1.12.2026);
 * die Note bleibt dann trotzdem stehen. Fremde Zeilen bleiben leer, damit nichts falsch belegt wird.
 */
export function excelSpalte(w: SchulExcelWahl, noten: Map<string, ExcelNote>, name: (sid: string) => string): ExcelSpaltenZeile[] {
  const belegt = new Map(w.fremd.map((f) => [f.zeile, f]));
  let letzte = ERSTE_ZEILE - 1;
  w.reihe.forEach((sid, i) => { if (sid || belegt.has(ERSTE_ZEILE + i)) letzte = ERSTE_ZEILE + i; });
  const aus: ExcelSpaltenZeile[] = [];
  for (let r = ERSTE_ZEILE; r <= letzte; r++) {
    const sid = w.reihe[r - ERSTE_ZEILE];
    if (sid) {
      const e = noten.get(sid);
      const note = e?.note ?? '';
      const ok = erlaubt(note, w.bildungsgang);
      const hinweis = !e ? 'nicht mehr in der Klasse' : !ok ? `„${note}“ passt nicht zur Tabelle` : note === '' && !e.n ? 'Endnote fehlt' : '';
      aus.push({ zeile: r, sid, name: name(sid), note: ok ? note : '', min70: e?.n ? 'N' : '', hinweis });
    } else {
      const f = belegt.get(r);
      aus.push({ zeile: r, sid: null, name: f?.name ?? '', note: '', min70: '', hinweis: f ? (f.weg ? 'verlassen (laut Excel)' : 'nicht in L.E.O. gefunden') : '' });
    }
  }
  return aus;
}

/** Text zum Einfügen ab der Zielzelle: je Excel-Zeile „Note“ Tab „min.70%“ (füllt die beiden Spalten des Halbjahres). */
export const excelSpaltenText = (z: ExcelSpaltenZeile[]) => z.map((x) => `${x.note}\t${x.min70}`).join('\n');

/** Schüler der Klasse, die in der Excel fehlen. */
export const ohneExcel = (w: SchulExcelWahl, ids: string[]) => ids.filter((id) => !w.reihe.includes(id));
