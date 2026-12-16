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
import { nameNorm, nameSchluessel } from './namensnorm.ts';
import { pruefeZuordnungsplan, externeIdUntis, externeIdLusd, type ZuordnungsEintrag, type ZuordnungsKonflikt, type ZuordnungsPruefung } from './zuordnungsplan.ts';
import { zuordnungWiderspruch as identitaetsWiderspruch } from './untisimport/schuelerids.ts';

export { nameNorm, nameSchluessel };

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

const klassenVon = (k: Kurs) => klassenTeile(k.klasse);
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

export interface KonfliktZeile {
  zeile: Zeile;
  kandidaten: string[];
  grund: 'geburt' | 'kennung' | 'mehrdeutig' | 'identitaet';
  zeileNr: number;
}

export interface Vorschau {
  vorhandeneIds: string[]; // nur für die Lebensdauer der Vorschau
  zuordnung: Zuordnung;
  kopf: string[];
  gelesen: number;
  fehlt: Feld[]; // nötige Spalten, die nicht erkannt wurden
  treffer: { schuelerId: string; zeile: Zeile; zeileNr?: number }[]; // schon in L.E.O.
  neu: { kursId: string; kurs: string; zeilen: Zeile[]; zeilenNr?: number[] }[]; // in einer eigenen Klasse, aber noch nicht in L.E.O.
  ignoriert: number; // andere Klassen, nicht gespeichert
  konflikte: number; // widersprüchliche Angaben zu derselben Person
  konfliktListe: KonfliktZeile[]; // konkrete Konfliktzeilen für die Entscheidung pro Person
  kandidatenStand: Record<string, string>; // Schnappschuss der geprüften Kandidaten gegen veraltete Vorschauen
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

/** Gespeicherte Kennung derselben Quelle widerspricht der Zeile (andere ID desselben Quellsystems). */
function kennungsWiderspruchMitPerson(s: Schueler, z: Zeile): boolean {
  if (z.lusd && s.lusd && s.lusd !== z.lusd) return true;
  if (z.untisId !== undefined && s.untisId !== undefined && s.untisId !== z.untisId) return true;
  return false;
}

function direkteKennungsIds(alle: Schueler[], z: Zeile): string[] {
  const lusdTreffer = z.lusd ? alle.filter((x) => x.lusd === z.lusd) : [];
  const untisTreffer = z.untisId !== undefined ? alle.filter((x) => x.untisId === z.untisId) : [];
  const treffer = new Map<string, Schueler>();
  for (const s of [...lusdTreffer, ...untisTreffer]) treffer.set(s.id, s);
  return [...treffer.keys()];
}

function namensKandidatenIds(alle: Schueler[], z: Zeile): string[] {
  if (!z.vorname.trim() || !z.nachname.trim()) return [];
  return alle.filter((x) =>
    nameSchluessel(x.vorname) === nameSchluessel(z.vorname) &&
    nameSchluessel(x.nachname) === nameSchluessel(z.nachname)
  ).map((x) => x.id);
}

function namenAbweichend(s: Schueler, z: Zeile): boolean {
  return nameSchluessel(s.vorname) !== nameSchluessel(z.vorname) ||
    nameSchluessel(s.nachname) !== nameSchluessel(z.nachname);
}

/**
 * Widersprüchliche Kennungen in einer Zeile: WebUntis-ID und LUSD dürfen auf dieselbe Person zeigen,
 * aber nicht auf verschiedene Personen oder einer gespeicherten Kennung desselben Quellsystems widersprechen.
 */
export function kennungsWiderspruch(alle: Schueler[], z: Zeile): string[] | undefined {
  const direkte = direkteKennungsIds(alle, z);
  if (direkte.length > 1) return direkte;
  if (direkte.length === 1) {
    const s = alle.find((x) => x.id === direkte[0])!;
    return kennungsWiderspruchMitPerson(s, z) ? [s.id] : undefined;
  }
  // Unbekannte WebUntis-Nummer: Ein gleichnamiger Kandidat mit anderer gespeicherter Nummer ist ein Widerspruch.
  if (z.untisId !== undefined) {
    const namensTreffer = alle.filter((x) => x.untisId !== undefined && x.untisId !== z.untisId &&
      nameSchluessel(x.nachname) === nameSchluessel(z.nachname) && nameSchluessel(x.vorname) === nameSchluessel(z.vorname) && geburtPasst(x, z));
    if (namensTreffer.length) return namensTreffer.map((x) => x.id);
  }
  return undefined;
}

/**
 * Sucht den Schüler zu einer Zeile: zuerst über die WebUntis-Nummer, dann über Vor- und Nachname
 * (bei Gleichnamigen mit Klasse, dann mit Geburtsdatum). Ein Schüler mit anderem Geburtsdatum ist nie derselbe (R5).
 * `vergeben`: Schüler, die in diesem Durchgang schon einer anderen Zeile gehören.
 */
export function findeSchueler(alle: Schueler[], z: Zeile, vergeben?: Map<string, string>): Schueler | undefined {
  const k = kandidatenFinden(alle, z, vergeben);
  if (k.length > 1) {
    // Mehrere exakt gleichnamige und gleich geborene Personen: bisherige Regel nahm die erste.
    return k[0];
  }
  return k[0];
}

/** Alle Kandidaten nach denselben Regeln wie findeSchueler; >1 bedeutet ausdrückliche Auswahl nötig. */
export function kandidatenFinden(alle: Schueler[], z: Zeile, vergeben?: Map<string, string>): Schueler[] {
  if (kennungsWiderspruch(alle, z)) return [];
  const frei = (x: Schueler) => {
    if (!geburtPasst(x, z)) return false;
    const g = vergeben?.get(x.id);
    return g === undefined || (!!g && !!z.geburt && g === z.geburt) || (!g && !z.geburt);
  };
  const direkte = direkteKennungsIds(alle, z);
  if (direkte.length > 1) return [];
  if (direkte.length === 1) {
    const s = alle.find((x) => x.id === direkte[0]);
    if (!s || identitaetsWiderspruch(s, z)) return [];
    if (namenAbweichend(s, z) && namensKandidatenIds(alle, z).some((id) => id !== s.id)) return [];
    return frei(s) ? [s] : [];
  }
  // Ein anderer LUSD-Code heißt: anderer Schüler, auch bei gleichem Namen
  const gleich = alle.filter((x) => nameSchluessel(x.nachname) === nameSchluessel(z.nachname) && nameSchluessel(x.vorname) === nameSchluessel(z.vorname) && frei(x) && !(z.lusd && x.lusd && x.lusd !== z.lusd));
  if (!z.nachname.trim() && !z.lusd) return []; // nur Vorname: zu unsicher
  if (gleich.length <= 1) return gleich;
  const inKlasse = gleich.filter((x) => klasseGleich(x.klasse ?? '', z.klasse));
  if (inKlasse.length === 1) return inKlasse;
  // Mehrere Gleichnamige: das Geburtsdatum entscheidet, sonst ausdrückliche Auswahl.
  const auswahl = inKlasse.length ? inKlasse : gleich;
  const genau = z.geburt ? auswahl.filter((x) => x.geburt === z.geburt) : [];
  if (genau.length) return genau;
  if (inKlasse.length > 1) return inKlasse;
  return [];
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
  const v: Vorschau = { vorhandeneIds: d.schueler.map(s => s.id), zuordnung: z, kopf, gelesen: zeilen.length, fehlt, treffer: [], neu: [], ignoriert: 0, konflikte: 0, konfliktListe: [], kandidatenStand: {}, privatIgnoriert: 0, abgegangen: 0,
    quelle: z.lusd ? 'lusd' : z.id || kopf.some((k) => /^(longname|forename)$/i.test(kopfNorm(k))) ? 'untis' : 'liste' };
  if (fehlt.length) return v;
  const mailSpalte = z.mail;
  const neuJeKurs = new Map<string, Zeile[]>();
  const neuNrJeKurs = new Map<string, number[]>();
  const vergeben = new Map<string, string>(); // Schüler-Id → Geburtsdatum der Zeile, die ihn schon hat (R5)
  const kandidatenIds = new Set<string>();
  const merke = (ids: string[]) => { for (const id of ids) kandidatenIds.add(id); };
  const konflikt = (zl: Zeile, grund: KonfliktZeile['grund'], ids: string[], zeileNr: number) => {
    v.konflikte++;
    v.konfliktListe.push({ zeile: zl, kandidaten: ids, grund, zeileNr });
    merke(ids);
  };
  for (const [index, r] of zeilen.entries()) {
    const zeileNr = index + 2; // Zeile 1 ist die Kopfzeile
    const zl = zeileLesen(r, z);
    if (!zl.nachname && !zl.vorname) continue;
    if (mailSpalte && (r[mailSpalte] ?? '').includes('@') && !zl.mail) v.privatIgnoriert++;
    // Widersprüchliche Kennungen innerhalb der Zeile (auch ohne Geburtsdatum) stoppen vor jeder Zuordnung.
    const kennungsKonflikt = kennungsWiderspruch(d.schueler, zl);
    if (kennungsKonflikt) {
      konflikt(zl, 'kennung', kennungsKonflikt, zeileNr);
      continue;
    }
    // Ein Widerspruch bei gleicher Kennung darf auch nicht als neue Person angeboten werden.
    const kennung = zl.geburt ? d.schueler.filter(x =>
      (zl.lusd && x.lusd === zl.lusd) || (zl.untisId !== undefined && x.untisId === zl.untisId)) : [];
    if (kennung.length && kennung.some(x =>
      !geburtPasst(x, zl) || (vergeben.get(x.id) && vergeben.get(x.id) !== zl.geburt))) {
      const ids = [...new Set([...kennung.map(x => x.id), ...namensKandidatenIds(d.schueler, zl)])];
      konflikt(zl, 'geburt', ids, zeileNr);
      continue;
    }
    // Kennung und Name (oder Geburtstag) passen nicht eindeutig zusammen: manuelle Klärung nötig.
    const direkte = direkteKennungsIds(d.schueler, zl);
    const direkt = direkte.length === 1 ? d.schueler.find((x) => x.id === direkte[0]) : undefined;
    if (direkt && identitaetsWiderspruch(direkt, zl)) {
      const ids = [...new Set([direkt.id, ...namensKandidatenIds(d.schueler, zl)])];
      konflikt(zl, 'identitaet', ids, zeileNr);
      continue;
    }
    // Die Kennung gehört zu einer Person, der Name exakt zu einer anderen bestehenden Person.
    if (direkt && namenAbweichend(direkt, zl)) {
      const ids = [...new Set([direkt.id, ...namensKandidatenIds(d.schueler, zl)])];
      if (ids.length > 1) {
        konflikt(zl, 'identitaet', ids, zeileNr);
        continue;
      }
    }
    const kandidaten = kandidatenFinden(d.schueler, zl, vergeben);
    if (kandidaten.length > 1) {
      konflikt(zl, 'mehrdeutig', kandidaten.map(x => x.id), zeileNr);
      continue;
    }
    if (!kandidaten.length) {
      // Eine vorhandene Kennung darf trotz abweichendem Namen nicht in einer Neuanlage enden.
      const direkteNoch = direkteKennungsIds(d.schueler, zl);
      if (direkteNoch.length) {
        konflikt(zl, 'kennung', direkteNoch, zeileNr);
        continue;
      }
    }
    const s = kandidaten[0];
    if (s && identitaetsWiderspruch(s, zl)) {
      const ids = [...new Set([s.id, ...namensKandidatenIds(d.schueler, zl)])];
      konflikt(zl, 'identitaet', ids, zeileNr);
      continue;
    }
    if (s && kennungsWiderspruchMitPerson(s, zl)) {
      konflikt(zl, 'kennung', [s.id], zeileNr);
      continue;
    }
    if (s) { vergeben.set(s.id, zl.geburt); v.treffer.push({ schuelerId: s.id, zeile: zl, zeileNr }); merke([s.id]); continue; }
    // Neu nur, wenn die Klasse zu einer eigenen Klasse gehört
    const kurse = zl.klasse ? d.kurse.filter((k) => !k.archiviert && klassenVon(k).some((x) => klasseGleich(x, zl.klasse))) : [];
    if (!kurse.length) { v.ignoriert++; continue; }
    if (zl.abgang && zl.abgang <= heute) { v.abgegangen++; continue; } // hat die Schule verlassen: nicht neu aufnehmen
    for (const k of kurse) {
      if (!neuJeKurs.has(k.id)) { neuJeKurs.set(k.id, []); neuNrJeKurs.set(k.id, []); }
      neuJeKurs.get(k.id)!.push(zl);
      neuNrJeKurs.get(k.id)!.push(zeileNr);
    }
  }
  v.neu = [...neuJeKurs].map(([kursId, zeilen]) => ({ kursId, kurs: d.kurse.find((k) => k.id === kursId)!.name, zeilen, zeilenNr: neuNrJeKurs.get(kursId) ?? [] }));
  for (const id of kandidatenIds) {
    const s = d.schueler.find((x) => x.id === id);
    if (s) v.kandidatenStand[id] = standVon(s);
  }
  return v;
}

/** Schnappschuss der Felder, an die eine Entscheidung gebunden ist. */
function standVon(s: Schueler): string {
  return JSON.stringify({
    id: s.id, untisId: s.untisId ?? null, lusd: s.lusd ?? null, vorname: s.vorname, nachname: s.nachname,
    geburt: s.geburt, geschlecht: s.geschlecht, mailDienst: s.mailDienst, nta: s.nta ?? null,
    klasse: s.klasse ?? null, klasseSicher: !!s.klasseSicher, herkunft: s.herkunft ?? null
  });
}

/** Anzahl der lokalen Einträge, die bei einer Personsentscheidung an der ID hängen bleiben. */
export function personBestand(d: Daten, id: string): { noten: number; notizen: number; fehlzeiten: number; verspaetungen: number } {
  let noten = 0;
  for (const k of d.kurse) {
    for (const [key, z] of Object.entries(k.zellen ?? {})) {
      if (key.endsWith(':' + id) && (z?.wert !== undefined || z?.prozent !== undefined || z?.status !== undefined || z?.eintraege?.length)) noten++;
    }
    if (k.endnoten && k.endnoten[id] !== undefined) noten++;
  }
  return {
    noten,
    notizen: d.notizen.filter((n) => n.schuelerId === id).length,
    fehlzeiten: d.fehlzeiten.filter((f) => f.schuelerId === id).length,
    verspaetungen: (d.verspaetungen ?? []).filter((v) => v.schuelerId === id).length
  };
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
          nameSchluessel(s.nachname) === nameSchluessel(z.nachname) && nameSchluessel(s.vorname) === nameSchluessel(z.vorname))
      ))) return false;
    }
  }
  return true;
}

export type DateiAuswahl = { v: Vorschau; opt: Anwenden; name?: string };

export interface LusdKonfliktEintrag {
  datei: number;
  name?: string;
  zeile: Zeile;
  zeileNr?: number;
}

export interface LusdKonflikt {
  erste: number;
  zweite: number;
  a: Zeile;
  b: Zeile;
  felder: string[];
  alle: LusdKonfliktEintrag[];
  dateien: number[];
}

const LUSD_FELDER = ['vorname', 'nachname', 'klasse', 'geburt', 'geschlecht', 'mail', 'nta', 'untisId', 'abgang'] as const;
type LusdFeld = typeof LUSD_FELDER[number];

function lusdFeldGleich(a: Zeile, b: Zeile, f: LusdFeld): boolean {
  if (f === 'vorname' || f === 'nachname') return nameSchluessel(a[f] ?? '') === nameSchluessel(b[f] ?? '');
  if (f === 'klasse') {
    const ka = a.klasse ?? '', kb = b.klasse ?? '';
    return ka === kb || (!!ka && !!kb && klasseGleich(ka, kb));
  }
  return (a[f] ?? '') === (b[f] ?? '');
}

/** Eine LUSD-Kennung kann in mehreren Kursen oder Dateien auftreten. Widersprechen
 * sich ausgewählte Zeilen, werden alle betroffenen Dateien und Felder gemeldet. */
export function lusdKonflikt(dateien: DateiAuswahl[]): LusdKonflikt | undefined {
  const gruppen = new Map<string, LusdKonfliktEintrag[]>();
  for (const [i, { v, opt, name }] of dateien.entries()) {
    const eintraege: LusdKonfliktEintrag[] = v.treffer.map((t) => ({ datei: i, ...(name ? { name } : {}), zeile: t.zeile, ...(t.zeileNr !== undefined ? { zeileNr: t.zeileNr } : {}) }));
    for (const g of v.neu) {
      for (const j of opt.aufnehmen?.[g.kursId] ?? []) {
        const zeile = g.zeilen[j];
        if (!zeile) continue;
        const zeileNr = g.zeilenNr?.[j];
        eintraege.push({ datei: i, ...(name ? { name } : {}), zeile, ...(zeileNr !== undefined ? { zeileNr } : {}) });
      }
    }
    for (const e of eintraege) {
      if (!e.zeile?.lusd) continue;
      if (!gruppen.has(e.zeile.lusd)) gruppen.set(e.zeile.lusd, []);
      gruppen.get(e.zeile.lusd)!.push(e);
    }
  }
  let konflikt: LusdKonflikt | undefined;
  for (const [lusd, eintraege] of gruppen) {
    if (eintraege.length < 2) continue;
    let erstesPaar: { i: number; j: number; felder: string[] } | undefined;
    for (let i = 0; i < eintraege.length && !erstesPaar; i++) {
      for (let j = i + 1; j < eintraege.length; j++) {
        const felder = LUSD_FELDER.filter((f) => !lusdFeldGleich(eintraege[i].zeile, eintraege[j].zeile, f));
        if (felder.length) { erstesPaar = { i, j, felder }; break; }
      }
    }
    if (!erstesPaar) continue;
    const alle = [...eintraege];
    const dateienListe = [...new Set(alle.map((e) => e.datei))];
    if (!konflikt) {
      konflikt = {
        erste: alle[erstesPaar.i].datei, zweite: alle[erstesPaar.j].datei,
        a: alle[erstesPaar.i].zeile, b: alle[erstesPaar.j].zeile,
        felder: erstesPaar.felder, alle, dateien: dateienListe
      };
    } else {
      // Weitere widersprüchliche Kennungen vollständig mitführen.
      for (const e of alle) if (!konflikt.alle.some((x) => x.datei === e.datei && x.zeile === e.zeile)) konflikt.alle.push(e);
      for (const d of dateienListe) if (!konflikt.dateien.includes(d)) konflikt.dateien.push(d);
    }
  }
  return konflikt;
}

/** Auf Kopien der veränderlichen Importfelder vorprüfen. So kann auch die
 * letzte Datei den gesamten Vorgang stoppen. Noten und Notizen bleiben unberührt. */
export function dateienAnwenden(d: Daten, dateien: DateiAuswahl[]) {
  if (lusdKonflikt(dateien)) return undefined;
  if (dateien.some(({ v }) => (v.konfliktListe ?? []).some((k) => k.grund === 'kennung' || k.grund === 'identitaet'))) return undefined;
  if (!pruefeZuordnungsplan(automatischeDateiOps(d, dateien), planBestand(d)).ok) return undefined;
  const probe = { ...d, schueler: d.schueler.map(s => ({ ...s })),
    kurse: d.kurse.map(k => ({ ...k, schueler: [...k.schueler] })) };
  for (const { v, opt } of dateien) {
    if (!nochAktuell(probe, v, opt)) return undefined;
    anwenden(probe, v, opt);
  }
  return dateien.map(({ v, opt }) => anwenden(d, v, opt));
}

/** Vorschau übernehmen. Vorhandene Werte werden nur durch gefüllte Werte aus der Datei ersetzt, nie geleert. */
export interface ZeilenEntscheidung {
  datei?: number;
  konflikt?: number;
  entscheidung: 'bestaetigen' | 'anderePerson' | 'ueberspringen';
  kandidat?: string;
  felder?: Feld[];
}

export interface BestaetigenOptionen {
  entscheidung?: 'bestaetigen' | 'anderePerson' | 'ueberspringen' | 'verwerfen';
  entscheidungen?: ZeilenEntscheidung[];
  kandidat?: string;
  felder?: Feld[];
  aufnehmen?: Record<string, number[]>;
  dateiAufnehmen?: Record<string, number[]>[];
  kursId?: string;
}

export interface BestaetigenErgebnis {
  zugeordnet: number;
  geburt: number;
  mail: number;
  neu: number;
  bestaetigt: number;
  uebersprungen: number;
  verworfen: boolean;
}

const VERALTETE_VORSCHAU = 'Die Vorschau ist veraltet. Bitte die Datei erneut prüfen und die Entscheidung wiederholen. Es wurde nichts übernommen.';
const KEINE_FREIE_KENNUNG = 'Andere Person anlegen ist nur mit freier, eindeutiger Kennung möglich. Diese Kennung gehört bereits zu einer Person. Bitte die Quelle prüfen.';

function planBestand(d: Daten): { lokaleIds: string[]; externeIds: string[] } {
  const externeIds: string[] = [];
  for (const s of d.schueler) {
    if (s.untisId !== undefined) externeIds.push(externeIdUntis(s.untisId));
    if (s.lusd) externeIds.push(externeIdLusd(s.lusd));
  }
  return { lokaleIds: d.schueler.map((s) => s.id), externeIds };
}

function zeilenAlleExterne(z: Zeile): string[] {
  const out: string[] = [];
  if (z.lusd) out.push(externeIdLusd(z.lusd));
  if (z.untisId !== undefined) out.push(externeIdUntis(z.untisId));
  return out;
}

/** Bestätigung für ein bestehendes Ziel: keine fremde belegte Kennung auf das Ziel übertragen. */
function externeFuerBestaetigung(d: Daten, z: Zeile, zielId: string): string[] {
  const out: string[] = [];
  if (z.lusd) {
    const besitzer = d.schueler.find((x) => x.lusd === z.lusd);
    if (!besitzer || besitzer.id === zielId) out.push(externeIdLusd(z.lusd));
  }
  if (z.untisId !== undefined) {
    const besitzer = d.schueler.find((x) => x.untisId === z.untisId);
    if (!besitzer || besitzer.id === zielId) out.push(externeIdUntis(z.untisId));
  }
  return out;
}

function neuePersonFelder(z: Zeile): ZuordnungsEintrag['aenderungen'] {
  const a: NonNullable<ZuordnungsEintrag['aenderungen']> = [
    { feld: 'vorname', wert: z.vorname ?? '' },
    { feld: 'nachname', wert: z.nachname ?? '' },
    { feld: 'geburt', wert: z.geburt ?? '' },
    { feld: 'geschlecht', wert: z.geschlecht ?? 'd' }
  ];
  if (z.mail) a.push({ feld: 'mail', wert: z.mail });
  if (z.nta) a.push({ feld: 'nta', wert: z.nta });
  if (z.klasse) a.push({ feld: 'klasse', wert: z.klasse });
  if (z.lusd) a.push({ feld: 'lusd', wert: z.lusd });
  return a;
}

function neueIdKonflikt(d: Daten, z: Zeile): string {
  const ids = z.geburt ? [dateiId(z), dateiIdMitGeburt(z)] : [dateiId(z)];
  let id = ids.find((i) => !d.schueler.some((x) => x.id === i));
  if (!id) {
    let n = 1;
    while (d.schueler.some((x) => x.id === `${ids[0]}-${n}`)) n++;
    id = `${ids[0]}-${n}`;
  }
  return id;
}

function neueIdAutomatisch(d: Daten, z: Zeile): string {
  const ids = z.geburt ? [dateiId(z), dateiIdMitGeburt(z)] : [dateiId(z)];
  return ids.find((i) => !d.schueler.some((x) => x.id === i)) ?? `${dateiId(z)}-${d.schueler.length}`;
}

function klasseUebernehmenIn(d: Daten, s: Schueler, z: Zeile): boolean {
  const eigene = d.kurse.filter((k) => !k.archiviert).flatMap((k) => klassenVon(k));
  return !z.lusd || !s.klasse || eigene.some((x) => klasseGleich(x, z.klasse));
}

function automatischeAenderungen(d: Daten, s: Schueler, z: Zeile): ZuordnungsEintrag['aenderungen'] {
  const a: NonNullable<ZuordnungsEintrag['aenderungen']> = [];
  if (z.geburt) a.push({ feld: 'geburt', wert: z.geburt });
  if (z.mail) a.push({ feld: 'mail', wert: z.mail });
  if (z.nta) a.push({ feld: 'nta', wert: z.nta });
  if (z.klasse && klasseUebernehmenIn(d, s, z)) a.push({ feld: 'klasse', wert: z.klasse });
  if (z.lusd && !s.lusd) a.push({ feld: 'lusd', wert: z.lusd });
  if (z.geschlecht && s.untisId === undefined) a.push({ feld: 'geschlecht', wert: z.geschlecht });
  return a;
}

function konfliktAenderungen(d: Daten, s: Schueler, z: Zeile, felder?: Feld[]): ZuordnungsEintrag['aenderungen'] {
  const darf = (f: Feld) => !felder || felder.includes(f);
  const lusdFrei = !!z.lusd && !d.schueler.some((x) => x.id !== s.id && x.lusd === z.lusd);
  const a: NonNullable<ZuordnungsEintrag['aenderungen']> = [];
  if (darf('vorname') && z.vorname) a.push({ feld: 'vorname', wert: z.vorname });
  if (darf('nachname') && z.nachname) a.push({ feld: 'nachname', wert: z.nachname });
  if (darf('geburt') && z.geburt) a.push({ feld: 'geburt', wert: z.geburt });
  if (darf('mail') && z.mail) a.push({ feld: 'mail', wert: z.mail });
  if (darf('nta') && z.nta) a.push({ feld: 'nta', wert: z.nta });
  if (darf('geschlecht') && z.geschlecht) a.push({ feld: 'geschlecht', wert: z.geschlecht });
  if (darf('klasse') && z.klasse) a.push({ feld: 'klasse', wert: z.klasse });
  if (darf('lusd') && z.lusd && !s.lusd && lusdFrei) a.push({ feld: 'lusd', wert: z.lusd });
  return a;
}

function automatischeDateiOps(d: Daten, dateien: DateiAuswahl[]): ZuordnungsEintrag[] {
  const ops: ZuordnungsEintrag[] = [];
  for (const [datei, { v, opt }] of dateien.entries()) {
    const dateiName = `Datei ${datei + 1}`;
    for (const t of v.treffer) {
      const s = d.schueler.find((x) => x.id === t.schuelerId);
      if (!s) continue;
      const externe = zeilenAlleExterne(t.zeile);
      ops.push({
        art: 'bestehend', lokalId: s.id, ...(externe.length ? { externeIds: externe } : {}),
        aenderungen: automatischeAenderungen(d, s, t.zeile), automatisch: true,
        quelle: `${dateiName}, Zeile ${t.zeileNr ?? '?'}`
      });
    }
    for (const gruppe of v.neu) {
      for (const i of opt.aufnehmen?.[gruppe.kursId] ?? []) {
        const z = gruppe.zeilen[i];
        if (!z) continue;
        const zeileNr = gruppe.zeilenNr?.[i];
        ops.push({
          art: 'neu', lokalId: neueIdAutomatisch(d, z), externeIds: zeilenAlleExterne(z),
          aenderungen: neuePersonFelder(z), automatisch: true,
          quelle: `${dateiName}, Zeile ${zeileNr ?? '?'}`
        });
      }
    }
  }
  return ops;
}

/** Einzelne Konfliktzeile bewusst einer bestehenden Person zuordnen, als andere Person neu anlegen oder auslassen. */
function pruefeVorschauStand(d: Daten, v: Vorschau): boolean {
  for (const [id, snap] of Object.entries(v.kandidatenStand ?? {})) {
    const s = d.schueler.find((x) => x.id === id);
    if (!s || standVon(s) !== snap) return false;
  }
  // Seit der Vorschau neue Kandidaten mit derselben Kennung machen die Entscheidung ebenfalls ungültig.
  const bekannt = new Set(v.vorhandeneIds);
  for (const k of v.konfliktListe ?? []) {
    for (const s of d.schueler) {
      if (bekannt.has(s.id)) continue;
      if ((k.zeile.lusd && s.lusd === k.zeile.lusd) || (k.zeile.untisId !== undefined && s.untisId === k.zeile.untisId)) return false;
    }
  }
  return true;
}

function entscheidungFuer(opt: BestaetigenOptionen, datei: number, konflikt: number): ZeilenEntscheidung | undefined {
  const konkret = opt.entscheidungen?.find((e) =>
    (e.datei === undefined || e.datei === datei) && (e.konflikt === undefined || e.konflikt === konflikt));
  if (konkret) return konkret;
  if (opt.entscheidung && opt.entscheidung !== 'verwerfen') {
    return {
      datei, konflikt, entscheidung: opt.entscheidung,
      ...(opt.felder ? { felder: opt.felder } : {}),
      ...(opt.kandidat ? { kandidat: opt.kandidat } : {})
    };
  }
  return undefined;
}

type BestaetigenPlan = {
  v: Vorschau; opt: Anwenden;
  konflikte: { index: number; k: KonfliktZeile; e: ZeilenEntscheidung; kandidat?: string; felder?: Feld[] }[];
};

/** Entscheidungen, Schnappschüsse und alle geplanten Zuordnungen gemeinsam prüfen, ohne zu schreiben. */
function bestaetigenPlanen(d: Daten, quelle: Vorschau | Vorschau[], opt: BestaetigenOptionen): { plaene: BestaetigenPlan[]; pruefung: ZuordnungsPruefung } {
  const vorschauen = Array.isArray(quelle) ? quelle : [quelle];
  const auswahlFuerCheck: DateiAuswahl[] = vorschauen.map((v, datei) => ({
    v, opt: { aufnehmen: opt.dateiAufnehmen?.[datei] ?? opt.aufnehmen ?? {} }
  }));
  if (lusdKonflikt(auswahlFuerCheck))
    throw new Error('Die gewählten Dateien widersprechen sich bei einer LUSD-Kennung. Bitte die Dateien prüfen und lade sie erneut.');
  const plaene: BestaetigenPlan[] = [];
  for (const [datei, v] of vorschauen.entries()) {
    const vOpt: Anwenden = { aufnehmen: opt.dateiAufnehmen?.[datei] ?? opt.aufnehmen ?? {} };
    if (!pruefeVorschauStand(d, v) || !nochAktuell(d, v, vOpt))
      throw new Error(VERALTETE_VORSCHAU);
    const konflikte: BestaetigenPlan['konflikte'] = [];
    for (const [index, k] of (v.konfliktListe ?? []).entries()) {
      const e = entscheidungFuer(opt, datei, index);
      if (!e) throw new Error('Für die Konfliktzeile fehlt eine Entscheidung. Es wurde nichts übernommen.');
      if (e.entscheidung === 'bestaetigen') {
        if (k.grund === 'kennung')
          throw new Error('Widersprüchliche Kennungen in einer Zeile. Bitte die Quelle prüfen und die Zeile überspringen oder den Import verwerfen. Es wurde nichts übernommen.');
        const kandidat = e.kandidat ?? opt.kandidat ?? (k.kandidaten.length === 1 ? k.kandidaten[0] : undefined);
        if (!kandidat) throw new Error('Bitte zuerst die passende bestehende Person auswählen. Es wurde nichts übernommen.');
        if (!k.kandidaten.includes(kandidat)) throw new Error('Die gewählte Person passt nicht zu dieser Konfliktzeile. Es wurde nichts übernommen.');
        const s = d.schueler.find((x) => x.id === kandidat);
        if (!s) throw new Error(VERALTETE_VORSCHAU);
        konflikte.push({ index, k, e, kandidat, felder: e.felder ?? opt.felder });
      } else if (e.entscheidung === 'anderePerson') {
        const zl = k.zeile;
        if ((zl.lusd && d.schueler.some((x) => x.lusd === zl.lusd)) ||
            (zl.untisId !== undefined && d.schueler.some((x) => x.untisId === zl.untisId)))
          throw new Error(KEINE_FREIE_KENNUNG);
        konflikte.push({ index, k, e });
      } else if (e.entscheidung === 'ueberspringen') {
        konflikte.push({ index, k, e });
      } else {
        throw new Error('Unbekannte Entscheidung für eine Konfliktzeile. Es wurde nichts übernommen.');
      }
    }
    plaene.push({ v, opt: vOpt, konflikte });
  }

  const ops: ZuordnungsEintrag[] = [];
  for (const [datei, plan] of plaene.entries()) {
    const dateiName = `Datei ${datei + 1}`;
    for (const c of plan.konflikte) {
      if (c.e.entscheidung === 'ueberspringen') continue;
      const zl = c.k.zeile;
      const quelleText = `${dateiName}, Zeile ${c.k.zeileNr ?? '?'}`;
      if (c.e.entscheidung === 'bestaetigen') {
        const zielId = c.kandidat;
        if (!zielId) throw new Error(VERALTETE_VORSCHAU);
        const s = d.schueler.find((x) => x.id === zielId);
        if (!s) throw new Error(VERALTETE_VORSCHAU);
        const externe = externeFuerBestaetigung(d, zl, zielId);
        ops.push({
          art: 'bestehend', lokalId: zielId, ...(externe.length ? { externeIds: externe } : {}),
          aenderungen: konfliktAenderungen(d, s, zl, c.felder), quelle: quelleText
        });
      } else if (c.e.entscheidung === 'anderePerson') {
        ops.push({
          art: 'neu', lokalId: neueIdKonflikt(d, zl), externeIds: zeilenAlleExterne(zl),
          aenderungen: neuePersonFelder(zl), quelle: quelleText
        });
      }
    }
    for (const t of plan.v.treffer) {
      const s = d.schueler.find((x) => x.id === t.schuelerId);
      if (!s) continue;
      const externe = zeilenAlleExterne(t.zeile);
      ops.push({
        art: 'bestehend', lokalId: s.id, ...(externe.length ? { externeIds: externe } : {}),
        aenderungen: automatischeAenderungen(d, s, t.zeile), automatisch: true,
        quelle: `${dateiName}, Zeile ${t.zeileNr ?? '?'}`
      });
    }
    for (const gruppe of plan.v.neu) {
      for (const i of plan.opt.aufnehmen?.[gruppe.kursId] ?? []) {
        const z = gruppe.zeilen[i];
        if (!z) continue;
        const zeileNr = gruppe.zeilenNr?.[i];
        ops.push({
          art: 'neu', lokalId: neueIdAutomatisch(d, z), externeIds: zeilenAlleExterne(z),
          aenderungen: neuePersonFelder(z), automatisch: true,
          quelle: `${dateiName}, Zeile ${zeileNr ?? '?'}`
        });
      }
    }
  }
  return { plaene, pruefung: pruefeZuordnungsplan(ops, planBestand(d)) };
}

/** Vorprüfung für die Oberfläche: liefert die gemeinsamen Konflikte, ohne zu werfen. */
export function bestaetigenKonflikte(d: Daten, quelle: Vorschau | Vorschau[], opt: BestaetigenOptionen = {}): ZuordnungsPruefung {
  if (opt.entscheidung === 'verwerfen') return { ok: true, konflikte: [] };
  try {
    return bestaetigenPlanen(d, quelle, opt).pruefung;
  } catch {
    return { ok: false, konflikte: [] };
  }
}

/**
 * Vorschau mit Konfliktzeilen anwenden. Jede Konfliktzeile braucht eine Entscheidung:
 * bestätigen (Kandidat, optional nur ausgewählte Felder), anderePerson (nur freie Kennung) oder überspringen.
 * Alle Entscheidungen werden vor der ersten Änderung gegen den aktuellen Stand und gemeinsam geprüft.
 */
export function bestaetigen(d: Daten, quelle: Vorschau | Vorschau[], opt: BestaetigenOptionen = {}): BestaetigenErgebnis {
  const ergebnis: BestaetigenErgebnis = { zugeordnet: 0, geburt: 0, mail: 0, neu: 0, bestaetigt: 0, uebersprungen: 0, verworfen: false };
  if (opt.entscheidung === 'verwerfen') { ergebnis.verworfen = true; return ergebnis; }
  const { plaene, pruefung } = bestaetigenPlanen(d, quelle, opt);
  if (!pruefung.ok) throw new Error(pruefung.konflikte[0]?.text ?? 'Die Zuordnungen widersprechen sich. Es wurde nichts übernommen.');

  for (const plan of plaene) {
    for (const c of plan.konflikte) {
      if (c.e.entscheidung === 'ueberspringen') { ergebnis.uebersprungen++; continue; }
      const zl = c.k.zeile;
      if (c.e.entscheidung === 'bestaetigen') {
        const s = d.schueler.find((x) => x.id === c.kandidat);
        if (!s) throw new Error(VERALTETE_VORSCHAU);
        const felder = c.felder ? new Set(c.felder) : null;
        const darf = (f: Feld) => !felder || felder.has(f);
        if (darf('vorname') && zl.vorname) s.vorname = zl.vorname;
        if (darf('nachname') && zl.nachname) s.nachname = zl.nachname;
        if (darf('geburt') && zl.geburt && s.geburt !== zl.geburt) { s.geburt = zl.geburt; ergebnis.geburt++; }
        if (darf('mail') && zl.mail && s.mailDienst !== zl.mail) { s.mailDienst = zl.mail; ergebnis.mail++; }
        if (darf('nta') && zl.nta) s.nta = zl.nta;
        if (darf('geschlecht') && zl.geschlecht) s.geschlecht = zl.geschlecht;
        if (darf('klasse') && zl.klasse) { s.klasse = zl.klasse; s.klasseSicher = true; }
        if (darf('lusd') && zl.lusd && !s.lusd && !d.schueler.some((x) => x.id !== s.id && x.lusd === zl.lusd)) s.lusd = zl.lusd;
        ergebnis.bestaetigt++;
      } else if (c.e.entscheidung === 'anderePerson') {
        const ids = zl.geburt ? [dateiId(zl), dateiIdMitGeburt(zl)] : [dateiId(zl)];
        let id = ids.find((i) => !d.schueler.some((x) => x.id === i));
        if (!id) {
          let n = 1;
          while (d.schueler.some((x) => x.id === `${ids[0]}-${n}`)) n++;
          id = `${ids[0]}-${n}`;
        }
        const s: Schueler = { id, vorname: zl.vorname, nachname: zl.nachname, geburt: '', geschlecht: zl.geschlecht ?? 'd', mailDienst: '', herkunft: 'datei' };
        if (zl.geburt) s.geburt = zl.geburt;
        if (zl.mail) s.mailDienst = zl.mail;
        if (zl.nta) s.nta = zl.nta;
        if (zl.klasse) { s.klasse = zl.klasse; s.klasseSicher = true; }
        if (zl.lusd) s.lusd = zl.lusd;
        d.schueler.push(s);
        ergebnis.neu++;
        const kurse = opt.kursId
          ? d.kurse.filter((k) => k.id === opt.kursId && !k.archiviert)
          : zl.klasse ? d.kurse.filter((k) => !k.archiviert && klassenVon(k).some((x) => klasseGleich(x, zl.klasse))) : [];
        for (const k of kurse) if (!k.schueler.includes(id)) k.schueler.push(id);
      }
    }
    if (plan.v.treffer.length || plan.v.neu.length) {
      const r = anwenden(d, plan.v, plan.opt);
      ergebnis.zugeordnet += r.zugeordnet;
      ergebnis.geburt += r.geburt;
      ergebnis.mail += r.mail;
      ergebnis.neu += r.neu;
    }
  }
  return ergebnis;
}

export function stammdatenAnwenden(d: Daten, v: Vorschau, opt: Anwenden = {}): { zugeordnet: number; geburt: number; mail: number; neu: number } {
  if (lusdKonflikt([{ v, opt }]) || (v.konfliktListe ?? []).some((k) => k.grund === 'kennung' || k.grund === 'identitaet') || !nochAktuell(d, v, opt)) return { zugeordnet: 0, geburt: 0, mail: 0, neu: 0 };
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
