// Schülerimport vervollständigen (S1, S2, S6): Stammdaten-Export aus WebUntis und Schulmails aus IServ.
// Ohne Netz und ohne Oberfläche, damit alles testbar ist. Oberfläche: Mehr › WebUntis.
//
// Warum es das braucht: Der WebUntis-Abgleich leitet die Klassenlisten aus dem Klassenbuch ab. Dort stehen nur
// Schüler, die in einer eigenen Stunde schon einmal gefehlt haben oder zu spät kamen. Wer nie gefehlt hat, fehlt
// in L.E.O. Der Export je Klasse liefert die vollständige Liste und dazu das Geburtsdatum (E119).
//
// Datenschutz: Übernommen werden nur Schüler, die schon in L.E.O. sind oder deren Klasse zu einer eigenen Klasse
// gehört, und davon nur Name, Geburtsdatum, Geschlecht, Klasse, Nachteilsausgleich und die schulische Mailadresse.
// Private Adressen, Anschrift, Telefon und alles andere werden nicht gespeichert (Konstantin 26.11.: Schulmail reicht).
import type { Daten, Kurs, Schueler } from './typen.ts';
import { tabelleLesen, datumLesen, geschlechtAus, klassenTeile, exportVermerken } from './untisimport.ts';
import { DOMAIN, adressVorschlag } from './nachschreiben.ts';

export type Feld = 'nachname' | 'vorname' | 'geburt' | 'geschlecht' | 'klasse' | 'mail' | 'nta' | 'id' | 'lusd' | 'abgang';

export const FELDER: { feld: Feld; titel: string; noetig?: boolean }[] = [
  { feld: 'nachname', titel: 'Nachname', noetig: true },
  { feld: 'vorname', titel: 'Vorname', noetig: true },
  { feld: 'geburt', titel: 'Geburtsdatum' },
  { feld: 'klasse', titel: 'Klasse' },
  { feld: 'geschlecht', titel: 'Geschlecht' },
  { feld: 'mail', titel: 'Schulmail' },
  { feld: 'nta', titel: 'Nachteilsausgleich' },
  { feld: 'id', titel: 'WebUntis-Nummer' },
  { feld: 'lusd', titel: 'LUSD-Code (LokalerCode)' },
  { feld: 'abgang', titel: 'Abgang (Freigabe zum)' }
];

/** Spaltenköpfe vereinheitlichen: klein, ohne Umlaute, ohne Leer- und Satzzeichen. */
export const kopfNorm = (k: string) =>
  k.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]/g, '');

// Bekannte Spaltennamen, die erste passende gewinnt. Englisch = WebUntis-Bericht, Deutsch = Excel-Export und eigene Listen.
const ALIASE: Record<Feld, string[]> = {
  nachname: ['longname', 'nachname', 'familienname', 'name', 'schuelernachname'],
  vorname: ['forename', 'vorname', 'rufname', 'firstname', 'schuelervorname'],
  geburt: ['birthdate', 'geburtsdatum', 'gebdatum', 'geboren', 'geburtstag', 'dateofbirth', 'schuelergeburtsdatum'],
  geschlecht: ['gender', 'geschlecht', 'sex', 'schuelergeschlecht'],
  klasse: ['klassename', 'klasse', 'klassenname', 'class', 'stammklasse', 'klassenklassenbezeichnung', 'klassenbezeichnung'],
  mail: ['iservmail', 'schulmail', 'mailschule', 'emailschule', 'addressemail', 'email', 'emailadresse', 'mail', 'mailadresse', 'schueleremail'],
  nta: ['attributenachteilsausgleich', 'nachteilsausgleich', 'nta'],
  id: ['id', 'untisid', 'schuelerid'],
  // LUSD-Export (D12, E200): Spalten „Schueler_…“ und „Klassen_Klassenbezeichnung“
  lusd: ['schuelerlokalercode', 'lokalercode', 'lusdcode', 'lusd'],
  abgang: ['schuelerfreigabezum', 'freigabezum', 'abgang', 'abgangsdatum']
};

export type Zuordnung = Partial<Record<Feld, string>>;

/** Spalten automatisch erkennen. Jede Spalte wird höchstens einem Feld zugeordnet. */
export function spaltenErkennen(kopf: string[]): Zuordnung {
  const z: Zuordnung = {};
  const belegt = new Set<string>();
  for (const { feld } of FELDER) {
    for (const a of ALIASE[feld]) {
      const treffer = kopf.find((k) => !belegt.has(k) && kopfNorm(k) === a);
      if (treffer) { z[feld] = treffer; belegt.add(treffer); break; }
    }
  }
  return z;
}

/** Namen für den Vergleich: klein, Umlaute umschrieben, Akzente weg, Bindestriche wie Leerzeichen. */
export const nameNorm = (x: string) =>
  (x ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[-‐'’]/g, ' ').replace(/\s+/g, ' ').trim();

const klassenVon = (k: Kurs) => klassenTeile(k.klasse);
/** Klassen vergleichen ohne Leerzeichen: LUSD schreibt „KBM25-2“, WebUntis mitunter „KBM 25-2“. */
// Gleiche Regel wie klNorm in untisimport.ts (klein, ohne Leerzeichen), damit falscheKlasseEntfernen dasselbe sieht.
export const klasseGleich = (a: string, b: string) => !!a && !!b && a.toLowerCase().replace(/\s+/g, '') === b.toLowerCase().replace(/\s+/g, '');
const istSchulmail = (m: string) => new RegExp(`@${DOMAIN.replace(/\./g, '\\.')}$`, 'i').test(m.trim());

export interface Zeile {
  vorname: string;
  nachname: string;
  geburt: string;
  geschlecht?: Schueler['geschlecht'];
  klasse: string;
  mail: string; // nur schulische Adresse, sonst leer
  nta: string;
  untisId?: number;
  lusd?: string; // LokalerCode aus der LUSD: bleibt gleich, auch wenn Name oder Klasse sich ändern
  abgang?: string; // ISO-Datum „Freigabe zum“ (LUSD): Schüler verlässt die Schule
}

export interface Vorschau {
  vorhandeneIds: string[]; // nur für die Lebensdauer der Vorschau
  zuordnung: Zuordnung;
  kopf: string[];
  gelesen: number;
  fehlt: Feld[]; // nötige Spalten, die nicht erkannt wurden
  treffer: { schuelerId: string; zeile: Zeile }[]; // schon in L.E.O.
  neu: { kursId: string; kurs: string; zeilen: Zeile[] }[]; // in einer eigenen Klasse, aber noch nicht in L.E.O.
  ignoriert: number; // andere Klassen, nicht gespeichert
  konflikte: number; // widersprüchliches Geburtsdatum trotz gleicher Kennung
  privatIgnoriert: number; // Mailadressen außerhalb der Schule, nicht gespeichert
  abgegangen: number; // Abgang (LUSD „Freigabe zum“) erreicht: nicht neu aufgenommen
  quelle: 'lusd' | 'untis' | 'liste'; // woran die Datei erkannt wurde, nur für die Anzeige
}

export function zeileLesen(r: Record<string, string>, z: Zuordnung): Zeile {
  const w = (f: Feld) => (z[f] ? (r[z[f]!] ?? '').trim() : '');
  const mail = w('mail');
  const id = Number(w('id'));
  const nta = w('nta');
  const g = w('geschlecht');
  const lusd = w('lusd');
  const abgang = datumLesen(w('abgang'));
  return {
    vorname: w('vorname'), nachname: w('nachname'), geburt: datumLesen(w('geburt')),
    geschlecht: g ? (/^(w|f|weibl)/i.test(g) ? 'w' : /^(m|maennl|männl)/i.test(g) ? 'm' : /^d/i.test(g) ? 'd' : geschlechtAus(g)) : undefined,
    klasse: w('klasse'), mail: istSchulmail(mail) ? mail.toLowerCase() : '',
    nta: nta && !/^(nein|false|0|-)$/i.test(nta) ? (/^(ja|true|1|x)$/i.test(nta) ? 'Nachteilsausgleich (laut WebUntis)' : nta) : '',
    untisId: Number.isFinite(id) && id > 0 ? id : undefined,
    ...(lusd ? { lusd } : {}), ...(abgang ? { abgang } : {})
  };
}

/** Geburtsdatum widerspricht nicht: eines fehlt oder beide sind gleich (R5, gleichnamige Schüler). */
const geburtPasst = (s: Schueler, z: Zeile) => !z.geburt || !s.geburt || s.geburt === z.geburt;

/**
 * Sucht den Schüler zu einer Zeile: zuerst über die WebUntis-Nummer, dann über Vor- und Nachname
 * (bei Gleichnamigen mit Klasse, dann mit Geburtsdatum). Ein Schüler mit anderem Geburtsdatum ist nie derselbe (R5).
 * `vergeben`: Schüler, die in diesem Durchgang schon einer anderen Zeile gehören.
 */
export function findeSchueler(alle: Schueler[], z: Zeile, vergeben?: Map<string, string>): Schueler | undefined {
  const frei = (x: Schueler) => {
    if (!geburtPasst(x, z)) return false;
    const g = vergeben?.get(x.id);
    return g === undefined || (!!g && !!z.geburt && g === z.geburt) || (!g && !z.geburt);
  };
  // LUSD-Code zuerst: eindeutig je Schüler, auch nach Namens- oder Klassenwechsel (D12, E200)
  if (z.lusd) {
    const s = alle.find((x) => x.lusd === z.lusd);
    if (s) return frei(s) ? s : undefined;
  }
  if (z.untisId !== undefined) {
    const s = alle.find((x) => x.untisId === z.untisId && nameNorm(x.nachname) === nameNorm(z.nachname));
    if (s) return frei(s) ? s : undefined;
  }
  // Ein anderer LUSD-Code heißt: anderer Schüler, auch bei gleichem Namen
  let gleich = alle.filter((x) => nameNorm(x.nachname) === nameNorm(z.nachname) && nameNorm(x.vorname) === nameNorm(z.vorname) && frei(x) && !(z.lusd && x.lusd && x.lusd !== z.lusd));
  if (!z.nachname.trim() && !z.lusd) return undefined; // nur Vorname: zu unsicher
  if (gleich.length <= 1) return gleich[0];
  const inKlasse = gleich.filter((x) => klasseGleich(x.klasse ?? '', z.klasse));
  if (inKlasse.length === 1) return inKlasse[0];
  // Mehrere Gleichnamige (in dieser Klasse oder ohne Klassenangabe): nur das Geburtsdatum entscheidet, sonst nicht raten
  const auswahl = inKlasse.length ? inKlasse : gleich;
  const genau = z.geburt ? auswahl.filter((x) => x.geburt === z.geburt) : [];
  if (genau.length === 1) return genau[0];
  return inKlasse.length ? inKlasse[0] : undefined;
}

/**
 * Datei prüfen, ohne etwas zu ändern. Ergebnis zeigt die Oberfläche als Vorschau: wer zugeordnet wird,
 * wer in einer eigenen Klasse noch fehlt (zum Antippen), was ignoriert wird.
 */
export function stammdatenPruefen(d: Daten, quelle: string | Record<string, string>[], zuordnung?: Zuordnung, heute = new Date().toISOString().slice(0, 10)): Vorschau {
  const zeilen = typeof quelle === 'string' ? tabelleLesen(quelle) : quelle;
  const kopf = zeilen.length ? Object.keys(zeilen[0]) : [];
  const z = zuordnung ?? spaltenErkennen(kopf);
  const fehlt = FELDER.filter((f) => f.noetig && !z[f.feld]).map((f) => f.feld);
  const v: Vorschau = { vorhandeneIds: d.schueler.map(s => s.id), zuordnung: z, kopf, gelesen: zeilen.length, fehlt, treffer: [], neu: [], ignoriert: 0, konflikte: 0, privatIgnoriert: 0, abgegangen: 0,
    quelle: z.lusd ? 'lusd' : z.id || kopf.some((k) => /^(longname|forename)$/i.test(kopfNorm(k))) ? 'untis' : 'liste' };
  if (fehlt.length) return v;
  const mailSpalte = z.mail;
  const neuJeKurs = new Map<string, Zeile[]>();
  const vergeben = new Map<string, string>(); // Schüler-Id → Geburtsdatum der Zeile, die ihn schon hat (R5)
  for (const r of zeilen) {
    const zl = zeileLesen(r, z);
    if (!zl.nachname && !zl.vorname) continue;
    if (mailSpalte && (r[mailSpalte] ?? '').includes('@') && !zl.mail) v.privatIgnoriert++;
    // Ein Widerspruch bei gleicher Kennung darf auch nicht als neue Person angeboten werden.
    if (zl.geburt && d.schueler.some(x =>
      ((zl.lusd && x.lusd === zl.lusd) || (zl.untisId !== undefined && x.untisId === zl.untisId)) &&
      (!geburtPasst(x, zl) || (vergeben.get(x.id) && vergeben.get(x.id) !== zl.geburt)))) {
      v.konflikte++;
      continue;
    }
    const s = findeSchueler(d.schueler, zl, vergeben);
    if (s) { vergeben.set(s.id, zl.geburt); v.treffer.push({ schuelerId: s.id, zeile: zl }); continue; }
    // Neu nur, wenn die Klasse zu einer eigenen Klasse gehört
    const kurse = zl.klasse ? d.kurse.filter((k) => !k.archiviert && klassenVon(k).some((x) => klasseGleich(x, zl.klasse))) : [];
    if (!kurse.length) { v.ignoriert++; continue; }
    if (zl.abgang && zl.abgang <= heute) { v.abgegangen++; continue; } // hat die Schule verlassen: nicht neu aufnehmen
    for (const k of kurse) {
      if (!neuJeKurs.has(k.id)) neuJeKurs.set(k.id, []);
      neuJeKurs.get(k.id)!.push(zl);
    }
  }
  v.neu = [...neuJeKurs].map(([kursId, zeilen]) => ({ kursId, kurs: d.kurse.find((k) => k.id === kursId)!.name, zeilen }));
  return v;
}

/** Eindeutige, gleichbleibende Nummer für Schüler aus einer Datei (damit ein zweiter Import keine Doppelten anlegt). */
export const dateiId = (z: Zeile) => z.lusd ? `l-${z.lusd}` : `x-${nameNorm(z.klasse)}-${nameNorm(z.nachname)}-${nameNorm(z.vorname)}`.replace(/\s/g, '_');

/** Kennung mit Geburtsdatum, wenn die einfache Kennung schon ein gleichnamiger Schüler mit anderem Geburtsdatum hat (R5). */
const dateiIdMitGeburt = (z: Zeile) => `${dateiId(z)}-${z.geburt}`;

export interface Anwenden {
  /** je Kurs die Schüler (Index in `neu[].zeilen`), die aufgenommen werden; fehlt ein Kurs, wird dort niemand aufgenommen */
  aufnehmen?: Record<string, number[]>;
}

// Alle Treffer vor dem ersten Schreibzugriff prüfen. Eine neu geladene
// Vorschau darf echte gleichnamige Personen weiterhin unterscheiden (R5).
function nochAktuell(d: Daten, v: Vorschau, opt: Anwenden): boolean {
  const bekannt = new Set(v.vorhandeneIds);
  const neu = d.schueler.filter(s => !bekannt.has(s.id));
  for (const t of v.treffer) {
    const s = d.schueler.find(x => x.id === t.schuelerId);
    if (!s || !geburtPasst(s, t.zeile) || findeSchueler(d.schueler, t.zeile)?.id !== s.id) return false;
  }
  for (const g of v.neu) {
    const wahl = opt.aufnehmen?.[g.kursId] ?? [];
    if (wahl.length && !d.kurse.some(k => k.id === g.kursId && !k.archiviert)) return false;
    for (const i of wahl) {
      const z = g.zeilen[i];
      if (!z || neu.some(s => !geburtPasst(s, z) && (
        s.id === dateiId(z) || (z.lusd && z.lusd === s.lusd) ||
        (z.untisId !== undefined && z.untisId === s.untisId) ||
        (!(z.lusd && s.lusd && z.lusd !== s.lusd) && klasseGleich(s.klasse ?? '', z.klasse) &&
          nameNorm(s.nachname) === nameNorm(z.nachname) && nameNorm(s.vorname) === nameNorm(z.vorname))
      ))) return false;
    }
  }
  return true;
}

type DateiAuswahl = { v: Vorschau; opt: Anwenden };

/** Eine LUSD-Kennung kann in mehreren Kursen auftreten. Widersprechen
 * sich die ausgewählten Zeilen, darf die Dateireihenfolge nicht entscheiden. */
export function lusdKonflikt(dateien: DateiAuswahl[]) {
  const gesehen = new Map<string, { zeile: Zeile; datei: number }>();
  const felder = ['vorname', 'nachname', 'klasse', 'geburt', 'geschlecht', 'mail', 'nta', 'untisId', 'abgang'] as const;
  for (const [i, { v, opt }] of dateien.entries()) {
    const zeilen = v.treffer.map(t => t.zeile);
    for (const g of v.neu) {
      for (const j of opt.aufnehmen?.[g.kursId] ?? []) zeilen.push(g.zeilen[j]);
    }
    for (const z of zeilen) {
      if (!z?.lusd) continue;
      const alt = gesehen.get(z.lusd);
      if (!alt) gesehen.set(z.lusd, { zeile: z, datei: i });
      else if (felder.some(f => alt.zeile[f] !== z[f]))
        return { erste: alt.datei, zweite: i, a: alt.zeile, b: z };
    }
  }
}

/** Auf Kopien der veränderlichen Importfelder vorprüfen. So kann auch die
 * letzte Datei den gesamten Vorgang stoppen. Noten und Notizen bleiben unberührt. */
export function dateienAnwenden(d: Daten, dateien: DateiAuswahl[]) {
  if (lusdKonflikt(dateien)) return undefined;
  const probe = { ...d, schueler: d.schueler.map(s => ({ ...s })),
    kurse: d.kurse.map(k => ({ ...k, schueler: [...k.schueler] })) };
  for (const { v, opt } of dateien) {
    if (!nochAktuell(probe, v, opt)) return undefined;
    anwenden(probe, v, opt);
  }
  return dateien.map(({ v, opt }) => anwenden(d, v, opt));
}

/** Vorschau übernehmen. Vorhandene Werte werden nur durch gefüllte Werte aus der Datei ersetzt, nie geleert. */
export function stammdatenAnwenden(d: Daten, v: Vorschau, opt: Anwenden = {}): { zugeordnet: number; geburt: number; mail: number; neu: number } {
  if (lusdKonflikt([{ v, opt }]) || !nochAktuell(d, v, opt)) return { zugeordnet: 0, geburt: 0, mail: 0, neu: 0 };
  return anwenden(d, v, opt);
}

function anwenden(d: Daten, v: Vorschau, opt: Anwenden) {
  let geburt = 0, mail = 0, neu = 0;
  // LUSD-Klassennamen, die keiner eigenen Klasse entsprechen, ändern die Klasse eines schon bekannten Schülers nicht.
  // Sonst würde ein abweichend geschriebener Name ihn aus der WebUntis-Klasse nehmen (falscheKlasseEntfernen).
  const eigene = d.kurse.filter((k) => !k.archiviert).flatMap((k) => klassenVon(k));
  const klasseUebernehmen = (s: Schueler, z: Zeile) => !z.lusd || !s.klasse || eigene.some((x) => klasseGleich(x, z.klasse));
  const setzen = (s: Schueler, z: Zeile, istNeu = false) => {
    if (z.geburt && s.geburt !== z.geburt) { s.geburt = z.geburt; geburt++; }
    if (z.mail && s.mailDienst !== z.mail) { s.mailDienst = z.mail; mail++; }
    if (z.nta) s.nta = z.nta;
    if (z.klasse && klasseUebernehmen(s, z)) { s.klasse = z.klasse; s.klasseSicher = true; }
    if (z.lusd && !s.lusd) s.lusd = z.lusd;
    if (z.geschlecht && (istNeu || s.untisId === undefined)) s.geschlecht = z.geschlecht; // WebUntis-Angabe hat Vorrang
  };
  let zugeordnet = 0;
  for (const t of v.treffer) {
    const s = d.schueler.find((x) => x.id === t.schuelerId);
    if (!s || !geburtPasst(s, t.zeile)) continue;
    setzen(s, t.zeile);
    zugeordnet++;
  }
  for (const gruppe of v.neu) {
    const kurs = d.kurse.find((k) => k.id === gruppe.kursId);
    const wahl = opt.aufnehmen?.[gruppe.kursId];
    if (!kurs || !wahl?.length) continue;
    for (const i of wahl) {
      const z = gruppe.zeilen[i];
      if (!z) continue;
      const ids = z.geburt ? [dateiId(z), dateiIdMitGeburt(z)] : [dateiId(z)];
      let s = (z.lusd ? d.schueler.find((x) => x.lusd === z.lusd) : undefined) ?? d.schueler.find((x) => ids.includes(x.id) && geburtPasst(x, z)) ?? findeSchueler(d.schueler, z);
      if (!s) {
        const id = ids.find((i) => !d.schueler.some((x) => x.id === i)) ?? `${dateiId(z)}-${d.schueler.length}`;
        s = { id, vorname: z.vorname, nachname: z.nachname, geburt: '', geschlecht: z.geschlecht ?? 'd', mailDienst: '', herkunft: 'datei' };
        d.schueler.push(s);
        neu++;
        setzen(s, z, true);
      }
      if (!kurs.schueler.includes(s.id)) kurs.schueler.push(s.id);
    }
  }
  // Export als vollständige Liste der Klasse vermerken (28.11.2026), siehe gehoertInKurs
  const klassen = [...v.treffer.map((t) => t.zeile.klasse), ...v.neu.flatMap((g) => g.zeilen.map((z) => z.klasse))].filter(Boolean);
  if (klassen.length) for (const k of d.kurse) if (k.untis) exportVermerken(k, klassen);
  return { zugeordnet, geburt, mail, neu };
}

// ---------- Schulmails aus IServ ----------

/** Mögliche Namensteile vor dem @ (v.nachname nach E106, vorname.nachname, Doppelnamen einzeln und zusammen). */
export function lokaleTeile(s: Schueler): string[] {
  const u = (x: string) => nameNorm(x).replace(/\s/g, '');
  const vor = nameNorm(s.vorname).split(' ')[0] ?? '';
  const teile = nameNorm(s.nachname).split(' ').filter(Boolean);
  const nachnamen = new Set([teile.join(''), teile.join('-'), teile.join('.'), ...teile]);
  const out = new Set<string>();
  const muster = adressVorschlag(s.vorname, s.nachname).adresse.split('@')[0];
  if (muster) out.add(muster);
  for (const n of nachnamen) if (n) { out.add(`${vor[0]}.${n}`); out.add(`${vor}.${n}`); out.add(`${u(s.vorname)}.${n}`); }
  return [...out];
}

/**
 * Schulische Adressen aus beliebigem Text übernehmen (IServ-Adressbuch, Gruppenliste, Mail-Verteiler, CSV).
 * Steht ein Name in derselben Zeile, entscheidet der Name, sonst der Teil vor dem @.
 * Zugeordnet wird nur, wenn genau ein Schüler passt. Fremde Adressen werden nicht gespeichert.
 */
export function schulmailsEinlesen(d: Daten, text: string, nur?: Set<string>): { gefunden: number; zugeordnet: number; unklar: number } {
  const re = new RegExp(`[a-z0-9._%+-]+@${DOMAIN.replace(/\./g, '\\.')}`, 'gi');
  const kandidaten = d.schueler.filter((s) => !nur || nur.has(s.id));
  const teile = new Map(kandidaten.map((s) => [s.id, lokaleTeile(s)]));
  let gefunden = 0, zugeordnet = 0, unklar = 0;
  const gesehen = new Set<string>();
  for (const zeile of text.split(/\r?\n/)) {
    for (const m of zeile.match(re) ?? []) {
      const adr = m.toLowerCase();
      if (gesehen.has(adr)) continue;
      gesehen.add(adr);
      gefunden++;
      const rest = nameNorm(zeile.replace(m, ' ').replace(/[<>",;()\t]/g, ' '));
      let passt = rest
        ? kandidaten.filter((s) => {
            const n = nameNorm(s.nachname), v = nameNorm(s.vorname).split(' ')[0];
            return n && v && rest.includes(n) && rest.includes(v);
          })
        : [];
      if (passt.length !== 1) {
        const lokal = adr.split('@')[0].replace(/\d+$/, '');
        passt = kandidaten.filter((s) => teile.get(s.id)!.includes(lokal));
      }
      if (passt.length === 1) {
        if (passt[0].mailDienst !== adr) passt[0].mailDienst = adr;
        zugeordnet++;
      } else unklar++;
    }
  }
  return { gefunden, zugeordnet, unklar };
}

/** Überblick für die Kachel „Schulmail“: hinterlegt, nur nach Muster, davon unsicher. */
export function mailStand(liste: Schueler[]): { hinterlegt: number; muster: number; pruefen: number } {
  let hinterlegt = 0, muster = 0, pruefen = 0;
  for (const s of liste) {
    if (s.mailDienst?.trim()) { hinterlegt++; continue; }
    muster++;
    if (adressVorschlag(s.vorname, s.nachname).pruefen.length) pruefen++;
  }
  return { hinterlegt, muster, pruefen };
}
