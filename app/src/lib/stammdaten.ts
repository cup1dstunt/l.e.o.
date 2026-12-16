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
  /** Quelle sagt ausdrücklich nein zum Nachteilsausgleich; unterscheidet sich von fehlender Angabe. */
  ntaAusdruecklichNein?: boolean;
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
  /** Bestehende Personen aus Treffern, die in eigenen Kursen ihrer Klasse noch fehlen; bewusst auswählbar. */
  kursAngebote?: { schuelerId: string; kursId: string; kurs: string; zeile: Zeile; zeileNr?: number }[];
  privatIgnoriert: number; // Mailadressen außerhalb der Schule, nicht gespeichert
  abgegangen: number; // Abgang (LUSD „Freigabe zum“) erreicht: nicht neu aufgenommen
  quelle: 'lusd' | 'untis' | 'liste'; // woran die Datei erkannt wurde, nur für die Anzeige
}

export function zeileLesen(r: Record<string, string>, z: Zuordnung): Zeile {
  const w = (f: Feld) => (z[f] ? (r[z[f]!] ?? '').trim() : '');
  const mail = w('mail');
  const id = Number(w('id'));
  const ntaRoh = w('nta');
  const ntaNein = !!ntaRoh && /^(nein|false|0|-)$/i.test(ntaRoh);
  const g = w('geschlecht');
  const lusd = w('lusd');
  const abgang = datumLesen(w('abgang'));
  return {
    vorname: w('vorname'), nachname: w('nachname'), geburt: datumLesen(w('geburt')),
    geschlecht: g ? (/^(w|f|weibl)/i.test(g) ? 'w' : /^(m|maennl|männl)/i.test(g) ? 'm' : /^d/i.test(g) ? 'd' : geschlechtAus(g)) : undefined,
    klasse: w('klasse'), mail: istSchulmail(mail) ? mail.toLowerCase() : '',
    nta: ntaRoh && !ntaNein ? (/^(ja|true|1|x)$/i.test(ntaRoh) ? 'Nachteilsausgleich (laut WebUntis)' : ntaRoh) : '',
    ...(ntaNein ? { ntaAusdruecklichNein: true } : {}),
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
  const angebote = new Map<string, { schuelerId: string; kursId: string; kurs: string; zeile: Zeile; zeileNr?: number }>();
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
    // Jede Namensabweichung (auch nur ein Namensteil mit gleichem Geburtstag) wird bewusst bestätigt.
    if (s && namenAbweichend(s, zl)) {
      const ids = [...new Set([s.id, ...namensKandidatenIds(d.schueler, zl)])];
      konflikt(zl, 'identitaet', ids, zeileNr);
      continue;
    }
    if (s) {
      vergeben.set(s.id, zl.geburt);
      v.treffer.push({ schuelerId: s.id, zeile: zl, zeileNr });
      merke([s.id]);
      if (zl.klasse) {
        for (const k of d.kurse) {
          if (k.archiviert || k.schueler.includes(s.id)) continue;
          if (!klassenVon(k).some((x) => klasseGleich(x, zl.klasse))) continue;
          const key = `${k.id}|${s.id}`;
          if (!angebote.has(key)) angebote.set(key, { schuelerId: s.id, kursId: k.id, kurs: k.name, zeile: zl, zeileNr });
        }
      }
      continue;
    }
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
  if (angebote.size) v.kursAngebote = [...angebote.values()];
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
  /** bewusst ausgewählte bestehende Personen für fehlende eigene Kurse, Schlüssel `${kursId}|${schuelerId}` */
  kursAufnahme?: string[];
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
  art?: 'lusd' | 'identitaet';
}

const LUSD_FELDER = ['vorname', 'nachname', 'klasse', 'geburt', 'geschlecht', 'mail', 'nta', 'untisId', 'abgang'] as const;
type LusdFeld = typeof LUSD_FELDER[number];

const ntaWert = (z: Zeile): string => z.nta?.trim() ? z.nta.trim() : z.ntaAusdruecklichNein ? 'nein' : '';

function lusdFeldGleich(a: Zeile, b: Zeile, f: LusdFeld): boolean {
  if (f === 'vorname' || f === 'nachname') return nameSchluessel(a[f] ?? '') === nameSchluessel(b[f] ?? '');
  if (f === 'klasse') {
    const ka = a.klasse ?? '', kb = b.klasse ?? '';
    return ka === kb || (!!ka && !!kb && klasseGleich(ka, kb));
  }
  if (f === 'nta') return ntaWert(a) === ntaWert(b);
  return (a[f] ?? '') === (b[f] ?? '');
}

interface ZeilenEintrag {
  datei: number;
  name?: string;
  zeile: Zeile;
  zeileNr?: number;
  trefferId?: string;
  kursIds: string[];
}

/** Jede Quellzeile einer Datei genau einmal, auch wenn sie in mehreren Kursgruppen ausgewählt ist. */
function dateiEintraege(dateien: DateiAuswahl[]): ZeilenEintrag[] {
  const out: ZeilenEintrag[] = [];
  for (const [i, { v, opt, name }] of dateien.entries()) {
    const gesehen = new Map<string, ZeilenEintrag>();
    const merke = (zeile: Zeile, zeileNr: number | undefined, trefferId?: string) => {
      // In der Svelte-Oberfläche sind verschachtelte Vorschauobjekte Proxys; deshalb Inhalt+Zeilennummer
      // statt Objektidentität als Schlüssel verwenden. Zwei echte Zeilen haben verschiedene zeileNr.
      const key = `${zeileNr ?? ''}|${trefferId ?? ''}|${JSON.stringify(zeile)}`;
      let eintrag = gesehen.get(key);
      if (!eintrag) {
        eintrag = { datei: i, ...(name ? { name } : {}), zeile, ...(zeileNr !== undefined ? { zeileNr } : {}), ...(trefferId ? { trefferId } : {}), kursIds: [] };
        gesehen.set(key, eintrag);
        out.push(eintrag);
      }
      return eintrag;
    };
    for (const t of v.treffer) merke(t.zeile, t.zeileNr, t.schuelerId);
    for (const g of v.neu) {
      for (const j of opt.aufnehmen?.[g.kursId] ?? []) {
        const zeile = g.zeilen[j];
        if (!zeile) continue;
        const eintrag = merke(zeile, g.zeilenNr?.[j]);
        if (!eintrag.kursIds.includes(g.kursId)) eintrag.kursIds.push(g.kursId);
      }
    }
  }
  return out;
}

function eintragAus(e: ZeilenEintrag): LusdKonfliktEintrag {
  return { datei: e.datei, ...(e.name ? { name: e.name } : {}), zeile: e.zeile, ...(e.zeileNr !== undefined ? { zeileNr: e.zeileNr } : {}) };
}

function konfliktAus(gruppe: ZeilenEintrag[], felder: string[], art: LusdKonflikt['art'], alleGruppe: ZeilenEintrag[] = gruppe): LusdKonflikt {
  let erstes: { i: number; j: number; f: string[] } | undefined;
  for (let i = 0; i < alleGruppe.length && !erstes; i++) {
    for (let j = i + 1; j < alleGruppe.length; j++) {
      const f = vergleichsFelder(alleGruppe[i].zeile, alleGruppe[j].zeile).filter((x) => felder.includes(x));
      if (f.length) { erstes = { i, j, f }; break; }
    }
  }
  if (!erstes) erstes = { i: 0, j: Math.min(1, alleGruppe.length - 1), f: felder };
  const alle = alleGruppe.map(eintragAus);
  return {
    erste: alle[erstes.i]?.datei ?? 0, zweite: alle[erstes.j]?.datei ?? 0,
    a: alle[erstes.i]?.zeile ?? gruppe[0].zeile, b: alle[erstes.j]?.zeile ?? gruppe[0].zeile,
    felder: felder.length ? felder : erstes.f,
    alle, dateien: [...new Set(alle.map((e) => e.datei))], art
  };
}

function vergleichsFelder(a: Zeile, b: Zeile): string[] {
  const out: string[] = [];
  const paare: [string, string][] = [
    ['vorname', nameSchluessel(a.vorname ?? '') === nameSchluessel(b.vorname ?? '') ? '' : 'x'],
    ['nachname', nameSchluessel(a.nachname ?? '') === nameSchluessel(b.nachname ?? '') ? '' : 'x'],
    ['geburt', a.geburt && b.geburt && a.geburt !== b.geburt ? 'x' : ''],
    ['klasse', a.klasse && b.klasse && !klasseGleich(a.klasse, b.klasse) ? 'x' : ''],
    ['geschlecht', a.geschlecht && b.geschlecht && a.geschlecht !== b.geschlecht ? 'x' : ''],
    ['mail', a.mail && b.mail && a.mail.trim().toLowerCase() !== b.mail.trim().toLowerCase() ? 'x' : ''],
    ['nta', ntaWert(a) && ntaWert(b) && ntaWert(a) !== ntaWert(b) ? 'x' : ''],
    ['abgang', a.abgang && b.abgang && a.abgang !== b.abgang ? 'x' : '']
  ];
  for (const [f, w] of paare) if (w) out.push(f);
  return out;
}

function namenUndKlasseGleich(a: Zeile, b: Zeile): boolean {
  return !!a.vorname.trim() && !!b.vorname.trim() && !!a.nachname.trim() && !!b.nachname.trim() &&
    nameSchluessel(a.vorname) === nameSchluessel(b.vorname) &&
    nameSchluessel(a.nachname) === nameSchluessel(b.nachname) &&
    !!a.klasse && !!b.klasse && klasseGleich(a.klasse, b.klasse);
}

/** Zwei neue Zeilen bezeichnen dieselbe neue Person nur bei gemeinsamer Kennung oder exakter Identität mit Geburtstag. */
function gleicheNeuePerson(a: ZeilenEintrag, b: ZeilenEintrag): boolean {
  const za = a.zeile, zb = b.zeile;
  if (za.lusd && zb.lusd && za.lusd !== zb.lusd) return false;
  if (za.untisId !== undefined && zb.untisId !== undefined && za.untisId !== zb.untisId) return false;
  if (za.lusd && zb.lusd) return true;
  if (za.untisId !== undefined && zb.untisId !== undefined) return true;
  return namenUndKlasseGleich(za, zb) && !!za.geburt && !!zb.geburt && za.geburt === zb.geburt;
}

function neueZeilenUnklar(a: ZeilenEintrag, b: ZeilenEintrag): boolean {
  if (a.datei === b.datei) return false;
  if (gleicheNeuePerson(a, b)) return false;
  const za = a.zeile, zb = b.zeile;
  if (za.lusd && zb.lusd && za.lusd !== zb.lusd) return false;
  if (za.untisId !== undefined && zb.untisId !== undefined && za.untisId !== zb.untisId) return false;
  if (!namenUndKlasseGleich(za, zb)) return false;
  // Ohne unterscheidende Kennung ist dieselbe Namens-/Klassenkombination mit abweichendem
  // oder fehlendem Geburtstag zwischen zwei Dateien nicht eindeutig derselbe oder ein anderer Mensch.
  return true;
}

function gruppenIndex(laenge: number): { find: (i: number) => number; union: (a: number, b: number) => void } {
  const parent = Array.from({ length: laenge }, (_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a: number, b: number) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[rb] = ra; };
  return { find, union };
}

/**
 * Widersprüchliche Angaben über alle ausgewählten Dateien: gleiche LUSD-Kennung mit abweichenden Feldern
 * oder Zeilen, die dieselbe Person betreffen (gleiche Kennung, gleiche Identität) und sich widersprechen.
 * Fehlende Werte widersprechen nicht; ausdrücklich nein gegen ja ist ein Widerspruch.
 */
export function lusdKonflikt(dateien: DateiAuswahl[]): LusdKonflikt | undefined {
  const eintraege = dateiEintraege(dateien);
  // Bisherige LUSD-Regel vollständig erhalten, aber jede Quellzeile nur einmal führen.
  const lusdGruppen = new Map<string, ZeilenEintrag[]>();
  for (const e of eintraege) {
    if (!e.zeile.lusd) continue;
    if (!lusdGruppen.has(e.zeile.lusd)) lusdGruppen.set(e.zeile.lusd, []);
    lusdGruppen.get(e.zeile.lusd)!.push(e);
  }
  let lusdKonfliktErgebnis: LusdKonflikt | undefined;
  for (const [, gruppe] of lusdGruppen) {
    if (gruppe.length < 2) continue;
    let treffer: { i: number; j: number; felder: string[] } | undefined;
    for (let i = 0; i < gruppe.length && !treffer; i++) {
      for (let j = i + 1; j < gruppe.length; j++) {
        const felder = LUSD_FELDER.filter((f) => !lusdFeldGleich(gruppe[i].zeile, gruppe[j].zeile, f));
        if (felder.length) { treffer = { i, j, felder }; break; }
      }
    }
    if (!treffer) continue;
    const k = konfliktAus(gruppe, treffer.felder, 'lusd');
    if (!lusdKonfliktErgebnis) lusdKonfliktErgebnis = k;
    else {
      for (const e of k.alle) {
        if (!lusdKonfliktErgebnis.alle.some((x) => x.datei === e.datei && x.zeileNr === e.zeileNr && JSON.stringify(x.zeile) === JSON.stringify(e.zeile))) lusdKonfliktErgebnis.alle.push(e);
      }
      for (const d of k.dateien) if (!lusdKonfliktErgebnis.dateien.includes(d)) lusdKonfliktErgebnis.dateien.push(d);
      for (const f of k.felder) if (!lusdKonfliktErgebnis.felder.includes(f)) lusdKonfliktErgebnis.felder.push(f);
    }
  }
  if (lusdKonfliktErgebnis) return lusdKonfliktErgebnis;

  // Allgemeine Regel: bestehende Ziele und neue Personen über Dateien hinweg zusammenführen.
  const bestehend = new Map<string, ZeilenEintrag[]>();
  for (const e of eintraege) {
    if (!e.trefferId) continue;
    if (!bestehend.has(e.trefferId)) bestehend.set(e.trefferId, []);
    bestehend.get(e.trefferId)!.push(e);
  }
  for (const [, gruppe] of bestehend) {
    if (gruppe.length < 2) continue;
    const felder = new Set<string>();
    for (let i = 0; i < gruppe.length; i++) for (let j = i + 1; j < gruppe.length; j++) for (const f of vergleichsFelder(gruppe[i].zeile, gruppe[j].zeile)) felder.add(f);
    if (felder.size) return konfliktAus(gruppe, [...felder], 'identitaet');
  }
  const neue = eintraege.filter((e) => !e.trefferId);
  const uf = gruppenIndex(neue.length);
  for (let i = 0; i < neue.length; i++) for (let j = i + 1; j < neue.length; j++) if (gleicheNeuePerson(neue[i], neue[j])) uf.union(i, j);
  const gruppen = new Map<number, ZeilenEintrag[]>();
  for (let i = 0; i < neue.length; i++) {
    const r = uf.find(i);
    if (!gruppen.has(r)) gruppen.set(r, []);
    gruppen.get(r)!.push(neue[i]);
  }
  for (const [, gruppe] of gruppen) {
    if (gruppe.length < 2) continue;
    const felder = new Set<string>();
    for (let i = 0; i < gruppe.length; i++) for (let j = i + 1; j < gruppe.length; j++) for (const f of vergleichsFelder(gruppe[i].zeile, gruppe[j].zeile)) felder.add(f);
    if (felder.size) return konfliktAus(gruppe, [...felder], 'identitaet');
  }
  for (let i = 0; i < neue.length; i++) for (let j = i + 1; j < neue.length; j++) {
    if (uf.find(i) === uf.find(j)) continue;
    if (neueZeilenUnklar(neue[i], neue[j])) return konfliktAus([neue[i], neue[j]], ['geburt'], 'identitaet');
  }
  return undefined;
}

// Alle Treffer vor dem ersten Schreibzugriff prüfen. Eine neu geladene
// Vorschau darf echte gleichnamige Personen weiterhin unterscheiden (R5).
function passendeNeuePersonen(d: Daten, v: Vorschau, z: Zeile): Schueler[] {
  const bekannt = new Set(v.vorhandeneIds);
  return d.schueler.filter((s) => !bekannt.has(s.id) && (
    s.id === dateiId(z) || s.id === (z.geburt ? dateiIdMitGeburt(z) : '') ||
    (!!z.lusd && z.lusd === s.lusd) ||
    (z.untisId !== undefined && z.untisId === s.untisId) ||
    (!(z.lusd && s.lusd && z.lusd !== s.lusd) &&
     !(z.untisId !== undefined && s.untisId !== undefined && z.untisId !== s.untisId) &&
     klasseGleich(s.klasse ?? '', z.klasse) &&
     nameSchluessel(s.nachname) === nameSchluessel(z.nachname) &&
     nameSchluessel(s.vorname) === nameSchluessel(z.vorname))
  ));
}

function kompatibleFelder(s: Schueler, z: Zeile): boolean {
  if (z.vorname && nameSchluessel(z.vorname) !== nameSchluessel(s.vorname)) return false;
  if (z.nachname && nameSchluessel(z.nachname) !== nameSchluessel(s.nachname)) return false;
  if (z.geburt && z.geburt !== s.geburt) return false;
  if (z.geschlecht && z.geschlecht !== s.geschlecht) return false;
  if (z.mail && z.mail.trim().toLowerCase() !== (s.mailDienst ?? '').trim().toLowerCase()) return false;
  if (z.nta && z.nta !== (s.nta ?? '')) return false;
  if (z.ntaAusdruecklichNein && (s.nta ?? '')) return false;
  if (z.klasse && !klasseGleich(z.klasse, s.klasse ?? '')) return false;
  return true;
}

/**
 * Eine alte Vorschauzeile mit freier LUSD-Kennung darf eine zwischenzeitlich per WebUntis
 * angelegte Person nur dann als kompatible Zuordnung treffen, wenn die Identität samt
 * Geburtstag und Klasse übereinstimmt, keine Felder still geändert würden und entweder
 * alle gewählten Kurse die Person bereits enthalten oder die Person noch in keinem Kurs ist.
 * Der zweite Fall ist die historische C16-08-Kompatibilität: WebUntis hat die Person ohne
 * Kursdaten angelegt; die Datei darf ihre geplanten Kurse ergänzen, aber keine Feldwerte
 * und keine LUSD-Bindung still nachtragen.
 */
function zwischenzeitlichKompatibel(d: Daten, v: Vorschau, z: Zeile, kursIds: string[]): Schueler | undefined {
  if (!z.lusd || z.untisId !== undefined) return undefined;
  const passende = passendeNeuePersonen(d, v, z);
  if (passende.length !== 1) return undefined;
  const s = passende[0];
  if (s.lusd !== undefined && s.lusd !== z.lusd) return undefined;
  if (!kompatibleFelder(s, z)) return undefined;
  if (!s.geburt || s.geburt !== z.geburt) return undefined;
  if (!z.klasse || !klasseGleich(s.klasse ?? '', z.klasse)) return undefined;
  if (findeSchueler(d.schueler, z)?.id !== s.id) return undefined;
  const alleKurseEnthalten = kursIds.length > 0 && kursIds.every((kursId) => {
    const kurs = d.kurse.find((k) => k.id === kursId && !k.archiviert);
    return !!kurs && kurs.schueler.includes(s.id);
  });
  const keineMitgliedschaft = d.kurse.every((k) => !k.schueler.includes(s.id));
  if (!alleKurseEnthalten && !keineMitgliedschaft) return undefined;
  return s;
}

function nochAktuell(d: Daten, v: Vorschau, opt: Anwenden): boolean {
  for (const t of v.treffer) {
    const s = d.schueler.find((x) => x.id === t.schuelerId);
    if (!s || !geburtPasst(s, t.zeile) || findeSchueler(d.schueler, t.zeile)?.id !== s.id) return false;
  }
  // Dieselbe neue Zeile kann in mehreren Kursgruppen ausgewählt sein; die Kursbedingung
  // muss über alle gewählten Kurse gemeinsam geprüft werden, nicht je Gruppe einzeln.
  const gewaehlt = new Map<string, { zeile: Zeile; kursIds: string[] }>();
  for (const g of v.neu) {
    const wahl = opt.aufnehmen?.[g.kursId] ?? [];
    if (!wahl.length) continue;
    if (!d.kurse.some((k) => k.id === g.kursId && !k.archiviert)) return false;
    for (const i of wahl) {
      const z = g.zeilen[i];
      if (!z) continue;
      const kurs = d.kurse.find((k) => k.id === g.kursId && !k.archiviert);
      if (!kurs || !z.klasse || !klassenVon(kurs).some((x) => klasseGleich(x, z.klasse))) return false;
      const key = `${g.zeilenNr?.[i] ?? ''}|${JSON.stringify(z)}`;
      let eintrag = gewaehlt.get(key);
      if (!eintrag) {
        eintrag = { zeile: z, kursIds: [] };
        gewaehlt.set(key, eintrag);
      }
      if (!eintrag.kursIds.includes(g.kursId)) eintrag.kursIds.push(g.kursId);
    }
  }
  for (const { zeile, kursIds } of gewaehlt.values()) {
    const passende = passendeNeuePersonen(d, v, zeile);
    if (passende.length && !zwischenzeitlichKompatibel(d, v, zeile, kursIds)) return false;
  }
  for (const key of opt.kursAufnahme ?? []) {
    const [kursId, schuelerId] = key.split('|');
    if (!kursId || !schuelerId) return false;
    if (!(v.kursAngebote ?? []).some((a) => a.kursId === kursId && a.schuelerId === schuelerId)) return false;
    const kurs = d.kurse.find((k) => k.id === kursId && !k.archiviert);
    const s = d.schueler.find((x) => x.id === schuelerId);
    if (!kurs || !s) return false;
    if (!s.klasse || !klassenVon(kurs).some((x) => klasseGleich(x, s.klasse!))) return false;
    if (kurs.schueler.includes(schuelerId)) return false;
  }
  return true;
}

/** Auf eine frisch gebildete Vorschau: Ist die Auswahl inzwischen veraltet? */
export function vorschauVeraltet(d: Daten, v: Vorschau, opt: Anwenden = {}): boolean {
  return !nochAktuell(d, v, opt) || !pruefeVorschauStand(d, v);
}

/** Auf Kopien der veränderlichen Importfelder vorprüfen. So kann auch die letzte Datei den Vorgang stoppen. */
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
  dateiKursAufnahme?: string[][];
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
    { feld: 'nachname', wert: z.nachname ?? '' }
  ];
  if (z.geburt) a.push({ feld: 'geburt', wert: z.geburt });
  if (z.geschlecht) a.push({ feld: 'geschlecht', wert: z.geschlecht });
  if (z.mail) a.push({ feld: 'mail', wert: z.mail });
  if (z.nta) a.push({ feld: 'nta', wert: z.nta });
  if (z.klasse) a.push({ feld: 'klasse', wert: z.klasse });
  if (z.lusd) a.push({ feld: 'lusd', wert: z.lusd });
  if (z.untisId !== undefined) a.push({ feld: 'untisId', wert: String(z.untisId) });
  if (z.abgang) a.push({ feld: 'abgang', wert: z.abgang });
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
  if (z.untisId !== undefined && s.untisId === undefined) a.push({ feld: 'untisId', wert: String(z.untisId) });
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

type PlanQuelle = {
  datei: number;
  name?: string;
  zeile: Zeile;
  zeileNr?: number;
  bestehend?: string;
  neuManuell?: boolean;
  felder?: Feld[];
  kursIds: string[];
  quelleText: string;
  istTreffer?: boolean;
  istBestaetigt?: boolean;
  nurKurse?: boolean;
  automatisch: boolean;
};

type PlanGruppe = { art: 'bestehend' | 'neu'; lokalId: string; quellen: PlanQuelle[] };

function quellKey(q: PlanQuelle): string {
  return JSON.stringify({ z: q.zeile, n: q.name ?? '', nr: q.zeileNr ?? 0, d: q.datei });
}

function geordneteQuellen(liste: PlanQuelle[]): PlanQuelle[] {
  return [...liste].sort((a, b) => quellKey(a).localeCompare(quellKey(b)));
}

function planeGruppen(d: Daten, quellen: PlanQuelle[]): { gruppen: PlanGruppe[]; pruefung: ZuordnungsPruefung } {
  const bestehend = new Map<string, PlanQuelle[]>();
  const neueAuto: PlanQuelle[] = [];
  const neueManuell: PlanQuelle[] = [];
  for (const q of quellen) {
    if (q.bestehend) {
      if (!bestehend.has(q.bestehend)) bestehend.set(q.bestehend, []);
      bestehend.get(q.bestehend)!.push(q);
    } else if (q.neuManuell) neueManuell.push(q);
    else neueAuto.push(q);
  }
  const gruppen: PlanGruppe[] = [];
  for (const [lokalId, liste] of bestehend) {
    gruppen.push({ art: 'bestehend', lokalId, quellen: geordneteQuellen(liste) });
  }
  const uf = gruppenIndex(neueAuto.length);
  const alsEintrag = (q: PlanQuelle): ZeilenEintrag => ({ datei: q.datei, ...(q.name ? { name: q.name } : {}), zeile: q.zeile, ...(q.zeileNr !== undefined ? { zeileNr: q.zeileNr } : {}), kursIds: q.kursIds });
  for (let i = 0; i < neueAuto.length; i++) for (let j = i + 1; j < neueAuto.length; j++) if (gleicheNeuePerson(alsEintrag(neueAuto[i]), alsEintrag(neueAuto[j]))) uf.union(i, j);
  const autoGruppen = new Map<number, PlanQuelle[]>();
  for (let i = 0; i < neueAuto.length; i++) {
    const r = uf.find(i);
    if (!autoGruppen.has(r)) autoGruppen.set(r, []);
    autoGruppen.get(r)!.push(neueAuto[i]);
  }
  const benutzt = new Set(d.schueler.map((s) => s.id));
  const autoListe = [...autoGruppen.values()].map((liste) => ({ liste: geordneteQuellen(liste), sortKey: geordneteQuellen(liste).map((q) => JSON.stringify(q.zeile)).join('|') }));
  autoListe.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  for (const { liste } of autoListe) {
    const rep = liste[0].zeile;
    const lusd = liste.map((q) => q.zeile.lusd).find(Boolean);
    const basis = lusd ? `l-${lusd}` : dateiId(rep);
    const kandidaten = [basis];
    if (rep.geburt) kandidaten.push(`${basis}-${rep.geburt}`);
    for (const q of liste) if (q.zeile.untisId !== undefined) kandidaten.push(`${basis}-${q.zeile.untisId}`);
    let lokalId = kandidaten.find((x) => !benutzt.has(x));
    if (!lokalId) {
      let n = 1;
      while (benutzt.has(`${basis}-${n}`)) n++;
      lokalId = `${basis}-${n}`;
    }
    benutzt.add(lokalId);
    gruppen.push({ art: 'neu', lokalId, quellen: liste });
  }
  for (const q of neueManuell) {
    const lokalId = neueIdKonflikt(d, q.zeile);
    gruppen.push({ art: 'neu', lokalId, quellen: [q] });
  }
  gruppen.sort((a, b) => `${a.art}|${a.lokalId}`.localeCompare(`${b.art}|${b.lokalId}`));

  const ops: ZuordnungsEintrag[] = [];
  for (const g of gruppen) {
    if (g.art === 'bestehend') {
      const s = d.schueler.find((x) => x.id === g.lokalId);
      if (!s) continue;
      for (const q of g.quellen) {
        const externe = q.nurKurse ? [] : externeFuerBestaetigung(d, q.zeile, g.lokalId);
        ops.push({
          art: 'bestehend', lokalId: g.lokalId, ...(externe.length ? { externeIds: externe } : {}),
          aenderungen: q.nurKurse ? [] : q.istBestaetigt ? konfliktAenderungen(d, s, q.zeile, q.felder) : automatischeAenderungen(d, s, q.zeile),
          ...(q.automatisch ? { automatisch: true } : {}), quelle: q.quelleText
        });
      }
    } else {
      for (const q of g.quellen) {
        ops.push({
          art: 'neu', lokalId: g.lokalId, externeIds: zeilenAlleExterne(q.zeile),
          aenderungen: neuePersonFelder(q.zeile), ...(q.automatisch ? { automatisch: true } : {}), quelle: q.quelleText
        });
      }
    }
  }
  return { gruppen, pruefung: pruefeZuordnungsplan(ops, planBestand(d)) };
}

type PlanErgebnis = { zugeordnet: number; geburt: number; mail: number; neu: number };

function wendePlanAn(d: Daten, gruppen: PlanGruppe[], dateien: DateiAuswahl[]): PlanErgebnis[] {
  const ergebnisse: PlanErgebnis[] = dateien.map(() => ({ zugeordnet: 0, geburt: 0, mail: 0, neu: 0 }));
  // Bewusst ausgewählte bestehende Personen in fehlende eigene Kurse aufnehmen.
  for (const [i, { opt }] of dateien.entries()) {
    for (const key of opt.kursAufnahme ?? []) {
      const [kursId, schuelerId] = key.split('|');
      const kurs = d.kurse.find((k) => k.id === kursId && !k.archiviert);
      const s = d.schueler.find((x) => x.id === schuelerId);
      if (!kurs || !s) continue;
      if (!kurs.schueler.includes(s.id)) kurs.schueler.push(s.id);
      void i;
    }
  }
  for (const g of gruppen) {
    if (g.art === 'bestehend') {
      const s = d.schueler.find((x) => x.id === g.lokalId);
      if (!s) continue;
      for (const q of g.quellen) {
        const z = q.zeile;
        if (q.kursIds?.length) {
          for (const kursId of q.kursIds) {
            const kurs = d.kurse.find((k) => k.id === kursId && !k.archiviert);
            if (kurs && !kurs.schueler.includes(s.id)) kurs.schueler.push(s.id);
          }
        }
        if (q.nurKurse) continue;
        if (q.istTreffer) ergebnisse[q.datei].zugeordnet++;
        if (q.istBestaetigt) {
          const felder = q.felder ? new Set(q.felder) : null;
          const darf = (f: Feld) => !felder || felder.has(f);
          if (darf('vorname') && z.vorname) s.vorname = z.vorname;
          if (darf('nachname') && z.nachname) s.nachname = z.nachname;
          if (darf('geburt') && z.geburt && s.geburt !== z.geburt) { s.geburt = z.geburt; ergebnisse[q.datei].geburt++; }
          if (darf('mail') && z.mail && s.mailDienst !== z.mail) { s.mailDienst = z.mail; ergebnisse[q.datei].mail++; }
          if (darf('nta') && z.nta) s.nta = z.nta;
          if (darf('geschlecht') && z.geschlecht) s.geschlecht = z.geschlecht;
          if (darf('klasse') && z.klasse) { s.klasse = z.klasse; s.klasseSicher = true; }
          if (darf('lusd') && z.lusd && !s.lusd && !d.schueler.some((x) => x.id !== s.id && x.lusd === z.lusd)) s.lusd = z.lusd;
          continue;
        }
        if (z.geburt && s.geburt !== z.geburt) { s.geburt = z.geburt; ergebnisse[q.datei].geburt++; }
        if (z.mail && s.mailDienst !== z.mail) { s.mailDienst = z.mail; ergebnisse[q.datei].mail++; }
        if (z.nta) s.nta = z.nta;
        if (z.klasse && klasseUebernehmenIn(d, s, z) && s.klasse !== z.klasse) { s.klasse = z.klasse; s.klasseSicher = true; }
        if (z.lusd && !s.lusd && !d.schueler.some((x) => x.id !== s.id && x.lusd === z.lusd)) s.lusd = z.lusd;
        if (z.geschlecht && s.untisId === undefined && s.geschlecht !== z.geschlecht) s.geschlecht = z.geschlecht;
        if (z.untisId !== undefined && s.untisId === undefined && !d.schueler.some((x) => x.id !== s.id && x.untisId === z.untisId)) s.untisId = z.untisId;
      }
    } else {
      const quellen = geordneteQuellen(g.quellen);
      const pick = (f: (z: Zeile) => string) => quellen.map((q) => f(q.zeile)).find((v) => v !== '') ?? '';
      const lusd = pick((z) => z.lusd ?? '');
      const untisIdText = pick((z) => z.untisId !== undefined ? String(z.untisId) : '');
      const s: Schueler = {
        id: g.lokalId,
        vorname: pick((z) => z.vorname ?? ''),
        nachname: pick((z) => z.nachname ?? ''),
        geburt: pick((z) => z.geburt ?? ''),
        geschlecht: (pick((z) => z.geschlecht ?? '') || 'd') as Schueler['geschlecht'],
        mailDienst: pick((z) => z.mail ?? ''),
        herkunft: 'datei'
      };
      const nta = pick((z) => z.nta ?? '');
      if (nta) s.nta = nta;
      const klasse = pick((z) => z.klasse ?? '');
      if (klasse) { s.klasse = klasse; s.klasseSicher = true; }
      if (lusd) s.lusd = lusd;
      if (untisIdText) s.untisId = Number(untisIdText);
      d.schueler.push(s);
      ergebnisse[quellen[0].datei].neu++;
      if (g.quellen.some((q) => q.automatisch)) {
        if (s.geburt) ergebnisse[quellen[0].datei].geburt++;
        if (s.mailDienst) ergebnisse[quellen[0].datei].mail++;
      }
      const kursIds = [...new Set(quellen.flatMap((q) => q.kursIds))];
      for (const kursId of kursIds) {
        const kurs = d.kurse.find((k) => k.id === kursId && !k.archiviert);
        if (kurs && !kurs.schueler.includes(s.id)) kurs.schueler.push(s.id);
      }
    }
  }
  const hatteAutomatischeArbeit = gruppen.some((g) => g.art === 'neu' || g.quellen.some((q) => q.istTreffer));
  if (hatteAutomatischeArbeit) {
    for (const { v } of dateien) {
      const klassen = [...v.treffer.map((t) => t.zeile.klasse), ...v.neu.flatMap((g) => g.zeilen.map((z) => z.klasse))].filter(Boolean);
      if (klassen.length) for (const k of d.kurse) if (k.untis) exportVermerken(k, klassen);
    }
  }
  return ergebnisse;
}

function quellenAusDateien(dateien: DateiAuswahl[], d: Daten): PlanQuelle[] {
  const quellen: PlanQuelle[] = [];
  for (const e of dateiEintraege(dateien)) {
    const quelleText = `Datei ${e.datei + 1}${e.name ? ` (${e.name})` : ''}, Zeile ${e.zeileNr ?? '?'}`;
    if (e.trefferId) {
      quellen.push({ datei: e.datei, ...(e.name ? { name: e.name } : {}), zeile: e.zeile, ...(e.zeileNr !== undefined ? { zeileNr: e.zeileNr } : {}), bestehend: e.trefferId, kursIds: [], quelleText, istTreffer: true, automatisch: true });
    } else {
      const v = dateien[e.datei]?.v;
      const bekannt = new Set(v?.vorhandeneIds ?? []);
      const zwischenzeitlich = v ? zwischenzeitlichKompatibel(d, v, e.zeile, e.kursIds) : undefined;
      if (zwischenzeitlich && !bekannt.has(zwischenzeitlich.id)) {
        quellen.push({ datei: e.datei, ...(e.name ? { name: e.name } : {}), zeile: e.zeile, ...(e.zeileNr !== undefined ? { zeileNr: e.zeileNr } : {}), bestehend: zwischenzeitlich.id, kursIds: e.kursIds, quelleText, automatisch: false, nurKurse: true });
      } else {
        quellen.push({ datei: e.datei, ...(e.name ? { name: e.name } : {}), zeile: e.zeile, ...(e.zeileNr !== undefined ? { zeileNr: e.zeileNr } : {}), kursIds: e.kursIds, quelleText, automatisch: true });
      }
    }
  }
  return quellen;
}

export function dateienAnwenden(d: Daten, dateien: DateiAuswahl[]) {
  if (lusdKonflikt(dateien)) return undefined;
  if (dateien.some(({ v }) => (v.konfliktListe ?? []).some((k) => k.grund === 'kennung' || k.grund === 'identitaet'))) return undefined;
  for (const { v, opt } of dateien) if (vorschauVeraltet(d, v, opt)) return undefined;
  const quellen = quellenAusDateien(dateien, d);
  for (const q of quellen) if (q.bestehend && !d.schueler.some((s) => s.id === q.bestehend)) return undefined;
  const { gruppen, pruefung } = planeGruppen(d, quellen);
  if (!pruefung.ok) return undefined;
  return wendePlanAn(d, gruppen, dateien);
}

/** Einzelne Konfliktzeile bewusst einer bestehenden Person zuordnen, als andere Person neu anlegen oder auslassen. */
function pruefeVorschauStand(d: Daten, v: Vorschau): boolean {
  for (const [id, snap] of Object.entries(v.kandidatenStand ?? {})) {
    const s = d.schueler.find((x) => x.id === id);
    if (!s || standVon(s) !== snap) return false;
  }
  const bekannt = new Set(v.vorhandeneIds);
  for (const k of v.konfliktListe ?? []) {
    for (const s of d.schueler) {
      if (bekannt.has(s.id)) continue;
      if ((k.zeile.lusd && s.lusd === k.zeile.lusd) || (k.zeile.untisId !== undefined && s.untisId === k.zeile.untisId)) return false;
      if (klasseGleich(s.klasse ?? '', k.zeile.klasse) &&
          nameSchluessel(s.nachname) === nameSchluessel(k.zeile.nachname) &&
          nameSchluessel(s.vorname) === nameSchluessel(k.zeile.vorname)) return false;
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
  quellen: PlanQuelle[];
  uebersprungen: number[];
  dateiKursAufnahme: string[][];
};

function bestaetigenPlanen(d: Daten, quelle: Vorschau | Vorschau[], opt: BestaetigenOptionen): { plan: BestaetigenPlan; pruefung: ZuordnungsPruefung; gruppen: PlanGruppe[] } {
  const vorschauen = Array.isArray(quelle) ? quelle : [quelle];
  const auswahlFuerCheck: DateiAuswahl[] = vorschauen.map((v, datei) => ({
    v, opt: { aufnehmen: opt.dateiAufnehmen?.[datei] ?? opt.aufnehmen ?? {}, ...(opt.dateiKursAufnahme?.[datei] ? { kursAufnahme: opt.dateiKursAufnahme[datei] } : {}) }
  }));
  const dateiKonflikt = lusdKonflikt(auswahlFuerCheck);
  if (dateiKonflikt) throw new Error(dateiKonflikt.art === 'lusd'
    ? 'Die gewählten Dateien widersprechen sich bei einer LUSD-Kennung. Bitte die Dateien prüfen und lade sie erneut.'
    : 'Die gewählten Dateien widersprechen sich bei Angaben zu derselben Person. Bitte die Dateien prüfen und lade sie erneut.');
  const quellen: PlanQuelle[] = [];
  const uebersprungen: number[] = [];
  const dateiKursAufnahme: string[][] = [];
  for (const [datei, v] of vorschauen.entries()) {
    const vOpt: Anwenden = { aufnehmen: opt.dateiAufnehmen?.[datei] ?? opt.aufnehmen ?? {}, ...(opt.dateiKursAufnahme?.[datei] ? { kursAufnahme: opt.dateiKursAufnahme[datei] } : {}) };
    if (vorschauVeraltet(d, v, vOpt))
      throw new Error(VERALTETE_VORSCHAU);
    dateiKursAufnahme[datei] = vOpt.kursAufnahme ?? [];
    for (const [index, k] of (v.konfliktListe ?? []).entries()) {
      const e = entscheidungFuer(opt, datei, index);
      if (!e) throw new Error('Für die Konfliktzeile fehlt eine Entscheidung. Es wurde nichts übernommen.');
      const quelleText = `Datei ${datei + 1}, Zeile ${k.zeileNr ?? '?'}`;
      if (e.entscheidung === 'bestaetigen') {
        if (k.grund === 'kennung')
          throw new Error('Widersprüchliche Kennungen in einer Zeile. Bitte die Quelle prüfen und die Zeile überspringen oder den Import verwerfen. Es wurde nichts übernommen.');
        const kandidat = e.kandidat ?? opt.kandidat ?? (k.kandidaten.length === 1 ? k.kandidaten[0] : undefined);
        if (!kandidat) throw new Error('Bitte zuerst die passende bestehende Person auswählen. Es wurde nichts übernommen.');
        if (!k.kandidaten.includes(kandidat)) throw new Error('Die gewählte Person passt nicht zu dieser Konfliktzeile. Es wurde nichts übernommen.');
        const s = d.schueler.find((x) => x.id === kandidat);
        if (!s) throw new Error(VERALTETE_VORSCHAU);
        quellen.push({ datei, zeile: k.zeile, zeileNr: k.zeileNr, bestehend: kandidat, felder: e.felder ?? opt.felder, kursIds: [], quelleText, istBestaetigt: true, automatisch: false });
      } else if (e.entscheidung === 'anderePerson') {
        const zl = k.zeile;
        if ((zl.lusd && d.schueler.some((x) => x.lusd === zl.lusd)) ||
            (zl.untisId !== undefined && d.schueler.some((x) => x.untisId === zl.untisId)))
          throw new Error(KEINE_FREIE_KENNUNG);
        const kurse = opt.kursId
          ? d.kurse.filter((kk) => kk.id === opt.kursId && !kk.archiviert).map((kk) => kk.id)
          : zl.klasse ? d.kurse.filter((kk) => !kk.archiviert && klassenVon(kk).some((x) => klasseGleich(x, zl.klasse))).map((kk) => kk.id) : [];
        quellen.push({ datei, zeile: zl, zeileNr: k.zeileNr, neuManuell: true, kursIds: kurse, quelleText, automatisch: false });
      } else if (e.entscheidung === 'ueberspringen') {
        uebersprungen.push(datei);
      } else {
        throw new Error('Unbekannte Entscheidung für eine Konfliktzeile. Es wurde nichts übernommen.');
      }
    }
    for (const t of v.treffer) {
      quellen.push({ datei, zeile: t.zeile, zeileNr: t.zeileNr, bestehend: t.schuelerId, kursIds: [], quelleText: `Datei ${datei + 1}, Zeile ${t.zeileNr ?? '?'}`, istTreffer: true, automatisch: true });
    }
    for (const gruppe of v.neu) {
      for (const i of vOpt.aufnehmen?.[gruppe.kursId] ?? []) {
        const z = gruppe.zeilen[i];
        if (!z) continue;
        const bekannt = new Set(v.vorhandeneIds);
        const zwischen = findeSchueler(d.schueler, z);
        if (zwischen && !bekannt.has(zwischen.id)) {
          const schon = quellen.find((q) => q.datei === datei && q.bestehend === zwischen.id && q.nurKurse && (q.zeileNr ?? undefined) === (gruppe.zeilenNr?.[i] ?? undefined) && JSON.stringify(q.zeile) === JSON.stringify(z));
          if (schon) { if (!schon.kursIds.includes(gruppe.kursId)) schon.kursIds.push(gruppe.kursId); continue; }
          quellen.push({ datei, zeile: z, zeileNr: gruppe.zeilenNr?.[i], bestehend: zwischen.id, kursIds: [gruppe.kursId], quelleText: `Datei ${datei + 1}, Zeile ${gruppe.zeilenNr?.[i] ?? '?'}`, automatisch: false, nurKurse: true });
          continue;
        }
        const schon = quellen.find((q) => q.datei === datei && (q.zeileNr ?? undefined) === (gruppe.zeilenNr?.[i] ?? undefined) && JSON.stringify(q.zeile) === JSON.stringify(z) && !q.bestehend && !q.neuManuell);
        if (schon) { if (!schon.kursIds.includes(gruppe.kursId)) schon.kursIds.push(gruppe.kursId); continue; }
        quellen.push({ datei, zeile: z, zeileNr: gruppe.zeilenNr?.[i], kursIds: [gruppe.kursId], quelleText: `Datei ${datei + 1}, Zeile ${gruppe.zeilenNr?.[i] ?? '?'}`, automatisch: true });
      }
    }
  }
  for (const q of quellen) if (q.bestehend && !d.schueler.some((s) => s.id === q.bestehend)) throw new Error(VERALTETE_VORSCHAU);
  const { gruppen, pruefung } = planeGruppen(d, quellen);
  return { plan: { quellen: gruppen.flatMap((g) => g.quellen), uebersprungen, dateiKursAufnahme }, pruefung, gruppen };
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
  const { plan, pruefung, gruppen } = bestaetigenPlanen(d, quelle, opt);
  if (!pruefung.ok) throw new Error(pruefung.konflikte[0]?.text ?? 'Die Zuordnungen widersprechen sich. Es wurde nichts übernommen.');
  const vorschauen = Array.isArray(quelle) ? quelle : [quelle];
  const dateien: DateiAuswahl[] = vorschauen.map((v, i) => ({ v, opt: { aufnehmen: opt.dateiAufnehmen?.[i] ?? opt.aufnehmen ?? {}, ...(plan.dateiKursAufnahme[i]?.length ? { kursAufnahme: plan.dateiKursAufnahme[i] } : {}) } }));
  const ergebnisse = wendePlanAn(d, gruppen, dateien);
  for (const r of ergebnisse) { ergebnis.zugeordnet += r.zugeordnet; ergebnis.geburt += r.geburt; ergebnis.mail += r.mail; ergebnis.neu += r.neu; }
  ergebnis.bestaetigt = gruppen.reduce((summe, g) => summe + g.quellen.filter((q) => q.istBestaetigt).length, 0);
  ergebnis.uebersprungen = plan.uebersprungen.length;
  return ergebnis;
}

export function stammdatenAnwenden(d: Daten, v: Vorschau, opt: Anwenden = {}): { zugeordnet: number; geburt: number; mail: number; neu: number } {
  const r = dateienAnwenden(d, [{ v, opt }]);
  return r?.[0] ?? { zugeordnet: 0, geburt: 0, mail: 0, neu: 0 };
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
