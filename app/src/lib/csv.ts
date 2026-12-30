// Spaltenkopf und Zeile aus einer Klassen- oder Stammdatenliste lesen.
// Gemeinsam für den Stammdatenimport (stammdaten.ts) und die Klassenlisten im Schul-Briefkasten (klassenlisten.ts).
import type { Schueler } from './typen.ts';
import { datumLesen } from './untisimport/geburtsdatum.ts';
import { geschlechtAus } from './untisimport/bausteine.ts';
import { DOMAIN } from './nachschreiben.ts';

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
