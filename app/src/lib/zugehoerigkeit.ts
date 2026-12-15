// Zeitliche Klassenzugehörigkeit (Vorarbeit, reine Berechnung):
// Beantwortet, welche Person in welchen Unterrichtsblöcken überhaupt zur Klasse gehörte und wie viele
// Personenstunden und Fehlstunden daraus belegbar sind. Keine UI, keine Speicherung, keine WebUntis-Aufrufe.
//
// Grundsätze:
// - Alle Datumsangaben sind ISO-Kalendertage (JJJJ-MM-TT) ohne Uhrzeit und ohne Zeitzone. Intervalle und
//   das Auswertungsfenster sind an beiden Enden inklusiv: [von, bis]. Der laufende Tag und alle späteren Tage
//   bleiben außen vor; wirksam ist höchstens [fenster.von, min(fenster.bis, heute - 1 Tag)].
// - Eine bestätigte Zugehörigkeit ist ein explizites Intervall je Person. Überlappende oder direkt aneinander
//   anschließende Intervalle derselben Person werden zusammengeführt und nie doppelt gezählt. Zwischen zwei
//   getrennten Intervallen liegt eine bekannte Unterbrechung (Wiedereintritt); vor dem ersten und nach dem
//   letzten Intervall ist die Person nicht Mitglied dieser Klasse. Fehlt für eine Person jedes gültige Intervall,
//   ist die Grundlage unklar (Datenproblem), nicht automatisch „nie da“.
// - Der Nenner sind Personenstunden: gehaltene, nicht ausgefallene und nicht auf einen Feiertag fallende
//   Unterrichtsblöcke des gewählten Fachs, die in ein bestätigtes Intervall der Person fallen. Eine Doppelstunde
//   zählt mit ihren Einheiten (z. B. 2). Fehlstunden werden nur aus Fehlzeiten gebildet, die genau zu einem
//   solchen Block derselben Person gehören. Fehlstunden und Nenner betreffen also dieselben Blöcke.
// - Verspätungen werden getrennt als Anzahl und Minuten geführt und weder dem Zähler noch dem Nenner zugerechnet.
// - Ohne ausdrücklich vollständige Erfassung (`erfassung: 'vollstaendig'`) oder bei irgendeinem Datenproblem
//   gibt es keine präzise Quote (`quote: null`, `status: 'unklar'`). Fehlende Fehlzeiten-Einträge werden nie
//   stillschweigend als bestätigte Anwesenheit ausgegeben; die Quote ist ein Fehlzeitenanteil an den belegbaren
//   Personenstunden, kein Anwesenheitsnachweis.
// - Die Eingabe wird nie verändert. Ausgaben enthalten nur Kennungen, keine Namen oder neuen Stammdaten.

export interface KlasseEingabe {
  id: string;
  name?: string;
}

export interface PersonEingabe {
  id: string; // lokale, stabile Kennung der Person
  untisId?: number; // vorhandene WebUntis-Nummer, falls Zuordnung darüber erfolgen soll
}

export interface BestaetigtesIntervall {
  personId: string;
  von: string; // ISO-Kalendertag, inklusiv
  bis: string; // ISO-Kalendertag, inklusiv
}

export interface Unterrichtsblock {
  id?: string;
  datum: string; // ISO-Kalendertag
  beginn: string; // HH:MM
  ende: string; // HH:MM; muss ausdrücklich übergeben werden, nicht aus gerundeten Einheiten abgeleitet
  stunden: number; // positive ganze Zahl in 45-Minuten-Einheiten; Doppelstunde = 2
  fach?: string;
  ausfall?: boolean; // true = ausgefallen, zählt nicht als Nenner und nicht als Block für Fehlzeiten
  teilnehmer: string[]; // bestätigte Personen-IDs dieses Blocks; fehlt die Liste, ist die Teilnahme unklar
}

export type FehlzeitStatus = 'E' | 'UE' | 'offen';

export interface FehlzeitEingabe {
  id?: string;
  personId?: string;
  untisId?: number;
  datum: string; // ISO-Kalendertag
  beginn?: string; // HH:MM des Unterrichtsblocks
  stunden?: number; // wenn angegeben, muss sie zur Blockstunde passen
  status: FehlzeitStatus;
  fach?: string;
}

export interface VerspaetungEingabe {
  id?: string;
  personId?: string;
  untisId?: number;
  datum: string; // ISO-Kalendertag
  beginn?: string; // HH:MM, optional
  fach?: string;
  minuten: number;
}

export interface Auswertungsfenster {
  von: string; // ISO-Kalendertag, inklusiv
  bis: string; // ISO-Kalendertag, inklusiv
  fach?: string; // optionaler Fachfilter, Schreibweise und Leerzeichen egal
}

export interface ZugehoerigkeitEingabe {
  klasse: KlasseEingabe;
  personen: PersonEingabe[];
  intervalle: BestaetigtesIntervall[];
  bloecke: Unterrichtsblock[];
  fehlzeiten: FehlzeitEingabe[];
  verspaetungen?: VerspaetungEingabe[];
  fenster: Auswertungsfenster;
  heute: string; // ISO-Kalendertag; heute und Zukunft bleiben außen vor
  erfassung: 'vollstaendig' | 'teilstand'; // ausdrücklich vollständig oder nur Teilstand der Fehlzeiten
  blockbasis: 'vollstaendig' | 'teilstand'; // ausdrücklich vollständige oder nur Teil-Blockbasis im Fenster
  feiertage?: string[]; // ISO-Kalendertage, an denen Unterrichtsblöcke nicht zählen
}

export type DatenproblemCode =
  | 'klasse_ungueltig'
  | 'fenster_ungueltig'
  | 'heute_ungueltig'
  | 'erfassung_ungueltig'
  | 'teilstand'
  | 'blockbasis_ungueltig'
  | 'blockbasis_teilstand'
  | 'personenliste_ungueltig'
  | 'intervallliste_ungueltig'
  | 'blockliste_ungueltig'
  | 'fehlzeitenliste_ungueltig'
  | 'feiertagsliste_ungueltig'
  | 'verspaetungsliste_ungueltig'
  | 'feiertag_ungueltig'
  | 'person_id_fehlt'
  | 'person_id_doppelt'
  | 'person_untis_id_ungueltig'
  | 'person_untis_id_doppelt'
  | 'person_id_widerspruch'
  | 'person_unbekannt'
  | 'person_fehlt'
  | 'intervall_ungueltig'
  | 'intervall_person_unbekannt'
  | 'zugehoerigkeit_luecke'
  | 'block_ungueltig'
  | 'block_widerspruch'
  | 'teilnahme_unklar'
  | 'block_teilnehmer_unbekannt'
  | 'fach_unklar'
  | 'fehlzeit_ungueltig'
  | 'fehlzeit_ohne_block'
  | 'fehlzeit_ohne_teilnahme'
  | 'fehlzeit_auf_ausfall'
  | 'fehlzeit_ausserhalb_intervall'
  | 'fehlzeit_stunden_abweichung'
  | 'fehlzeit_fach_abweichung'
  | 'fehlzeit_widerspruch'
  | 'fehlzeit_ueber_basis'
  | 'verspaetung_ungueltig'
  | 'verspaetung_ausserhalb_intervall'
  | 'verspaetung_fach_unklar';

export const PROBLEM_TEXT: Record<DatenproblemCode, string> = {
  klasse_ungueltig: 'Klasse hat keine gültige Kennung',
  fenster_ungueltig: 'Auswertungsfenster enthält ungültige oder verdrehte Grenzen',
  heute_ungueltig: 'Heutiger Tag ist kein gültiger ISO-Kalendertag',
  erfassung_ungueltig: 'Erfassungsstand ist weder vollständig noch Teilstand',
  teilstand: 'Nur Teilstand der Erfassung liegt vor',
  blockbasis_ungueltig: 'Blockbasis ist weder vollständig noch Teilstand',
  blockbasis_teilstand: 'Nur Teilstand der Blockbasis liegt vor',
  personenliste_ungueltig: 'Personenliste ist keine Liste',
  intervallliste_ungueltig: 'Intervallliste ist keine Liste',
  blockliste_ungueltig: 'Blockliste ist keine Liste',
  fehlzeitenliste_ungueltig: 'Fehlzeitenliste ist keine Liste',
  feiertagsliste_ungueltig: 'Feiertagsliste ist keine Liste',
  verspaetungsliste_ungueltig: 'Verspätungsliste ist keine Liste',
  feiertag_ungueltig: 'Feiertagsliste enthält einen ungültigen Kalendertag',
  person_id_fehlt: 'Person hat keine Kennung',
  person_id_doppelt: 'Personenkennung kommt mehrfach vor',
  person_untis_id_ungueltig: 'WebUntis-Nummer einer Person ist ungültig',
  person_untis_id_doppelt: 'WebUntis-Nummer kommt bei mehreren Personen vor',
  person_id_widerspruch: 'Personenkennung und WebUntis-Nummer widersprechen sich',
  person_unbekannt: 'Person ist nicht in der Klassenliste',
  person_fehlt: 'Eintrag nennt keine Person',
  intervall_ungueltig: 'Zugehörigkeitsintervall hat ungültige oder verdrehte Grenzen',
  intervall_person_unbekannt: 'Zugehörigkeitsintervall verweist auf eine unbekannte Person',
  zugehoerigkeit_luecke: 'Für die Person liegt kein gültiges bestätigtes Zugehörigkeitsintervall vor',
  block_ungueltig: 'Unterrichtsblock enthält ungültige Angaben',
  block_widerspruch: 'Doppelte Unterrichtsblöcke am selben Termin widersprechen sich',
  teilnahme_unklar: 'Teilnahme am Unterrichtsblock ist nicht bestätigt',
  block_teilnehmer_unbekannt: 'Unterrichtsblock nennt eine unbekannte teilnehmende Person',
  fach_unklar: 'Fach ist für diese Auswertung nicht eindeutig',
  fehlzeit_ungueltig: 'Fehlzeiteneintrag enthält ungültige Angaben',
  fehlzeit_ohne_block: 'Fehlzeit passt zu keinem gehaltenen Unterrichtsblock',
  fehlzeit_ohne_teilnahme: 'Person ist für diesen Unterrichtsblock nicht als Teilnehmerin bestätigt',
  fehlzeit_auf_ausfall: 'Fehlzeit liegt auf einem ausgefallenen Unterrichtsblock',
  fehlzeit_ausserhalb_intervall: 'Fehlzeit liegt außerhalb der bestätigten Zugehörigkeit',
  fehlzeit_stunden_abweichung: 'Stundenzahl der Fehlzeit weicht vom Unterrichtsblock ab',
  fehlzeit_fach_abweichung: 'Fach der Fehlzeit weicht vom Unterrichtsblock ab',
  fehlzeit_widerspruch: 'Doppelte Fehlzeiten zum selben Block widersprechen sich',
  fehlzeit_ueber_basis: 'Fehlstunden überschreiten die belegbaren Personenstunden',
  verspaetung_ungueltig: 'Verspätung enthält ungültige Angaben',
  verspaetung_ausserhalb_intervall: 'Verspätung liegt außerhalb der bestätigten Zugehörigkeit',
  verspaetung_fach_unklar: 'Fach der Verspätung ist für den Fachfilter nicht eindeutig'
};

export interface Datenproblem {
  code: DatenproblemCode;
  text: string;
  bezug: 'klasse' | 'fenster' | 'person' | 'intervall' | 'block' | 'fehlzeit' | 'verspaetung';
  personId?: string;
  weiterePersonen?: string[];
  klassenweit?: boolean;
  datum?: string;
  beginn?: string;
}

export interface IntervallAusgabe {
  von: string;
  bis: string;
}

export interface PersonenKennzahl {
  personId: string;
  untisId?: number;
  intervalle: IntervallAusgabe[];
  personenstunden: number;
  fehlstunden: number;
  eStunden: number;
  ueStunden: number;
  offenStunden: number;
  verspaetungen: { anzahl: number; minuten: number };
  quote: number | null;
  status: 'gueltig' | 'leer' | 'unklar';
  datenprobleme: Datenproblem[];
}

export interface KlassenKennzahl {
  klasseId: string;
  klasseName?: string;
  fach: string | null;
  personen: number;
  personenstunden: number;
  fehlstunden: number;
  eStunden: number;
  ueStunden: number;
  offenStunden: number;
  verspaetungen: { anzahl: number; minuten: number };
  quote: number | null;
  status: 'gueltig' | 'leer' | 'unklar';
  datenprobleme: Datenproblem[];
}

export interface BereinigteAngaben {
  intervalleZusammengefuehrt: number;
  dublettenBloecke: number;
  dublettenFehlzeiten: number;
  ausfaelleIgnoriert: number;
  feiertageIgnoriert: number;
  bloeckeAusserhalbFenster: number;
  fehlzeitenAusserhalbFenster: number;
  fehlzeitenAnFeiertagIgnoriert: number;
  verspaetungenAusserhalbFenster: number;
  verspaetungenAnFeiertagIgnoriert: number;
}

export interface ZugehoerigkeitErgebnis {
  klasse: KlassenKennzahl;
  personen: PersonenKennzahl[];
  fenster: {
    angefragt: { von: string; bis: string };
    wirksam: { von: string; bis: string } | null;
    heute: string;
    fach: string | null;
  };
  bereinigt: BereinigteAngaben;
  datenprobleme: Datenproblem[];
}

const TAG_MS = 86400000;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

function tagNr(iso: unknown): number | null {
  if (typeof iso !== 'string' || !ISO.test(iso)) return null;
  const [j, m, t] = iso.split('-').map(Number);
  if (j < 1000 || m < 1 || m > 12 || t < 1 || t > 31) return null;
  const ms = Date.UTC(j, m - 1, t);
  const d = new Date(ms);
  if (d.getUTCFullYear() !== j || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== t) return null;
  return Math.floor(ms / TAG_MS);
}

const isoTag = (nr: number) => new Date(nr * TAG_MS).toISOString().slice(0, 10);

function zeitMin(wert: unknown): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(wert ?? '').trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}
const zeitText = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const fachNorm = (s: unknown) => String(s ?? '').trim().toLocaleLowerCase('de');
const text = (s: unknown) => String(s ?? '').trim();

interface BlockNorm {
  datum: string;
  datumNr: number;
  beginn: string;
  beginnMin: number;
  ende: string;
  endMin: number;
  stunden: number;
  fach: string; // normalisiert
  teilnehmer: string[];
  slot: string;
}
interface IntervallNorm { vonNr: number; bisNr: number; von: string; bis: string }
interface FehlzeitTreffer { personId: string; datum: string; beginn: string; stunden: number; status: FehlzeitStatus; fachAngaben: string[]; slot: string; konflikt: boolean }

/**
 * Reine Berechnung der zeitlichen Klassenzugehörigkeit. Die Eingabe wird nicht verändert.
 * Alle Intervalle und Fenster sind inklusiv; `heute` und Zukunft zählen nicht mit.
 */
export function berechneZugehoerigkeit(eingabe: ZugehoerigkeitEingabe): ZugehoerigkeitErgebnis {
  const probleme: Datenproblem[] = [];
  const bereinigt: BereinigteAngaben = {
    intervalleZusammengefuehrt: 0,
    dublettenBloecke: 0,
    dublettenFehlzeiten: 0,
    ausfaelleIgnoriert: 0,
    feiertageIgnoriert: 0,
    bloeckeAusserhalbFenster: 0,
    fehlzeitenAusserhalbFenster: 0,
    fehlzeitenAnFeiertagIgnoriert: 0,
    verspaetungenAusserhalbFenster: 0,
    verspaetungenAnFeiertagIgnoriert: 0
  };
  let allePersonenBlockiert = false;
  const personenBlockiert = new Set<string>();

  const melde = (code: DatenproblemCode, bezug: Datenproblem['bezug'], extra: Omit<Partial<Datenproblem>, 'code' | 'text' | 'bezug'> = {}, alle = false, eigenerText?: string) => {
    const klassenweit = alle || !extra.personId;
    probleme.push({ code, bezug, ...extra, ...(klassenweit ? { klassenweit: true } : {}), text: eigenerText ?? PROBLEM_TEXT[code] });
    if (extra.personId) personenBlockiert.add(extra.personId);
    for (const id of extra.weiterePersonen ?? []) if (id) personenBlockiert.add(id);
    if (klassenweit) allePersonenBlockiert = true;
  };

  const klasseId = text(eingabe?.klasse?.id);
  if (!klasseId) melde('klasse_ungueltig', 'klasse', {}, true);
  const klasseName = eingabe?.klasse?.name ? text(eingabe.klasse.name) : undefined;
  const fachFilter = text(eingabe?.fenster?.fach);
  const filterNorm = fachNorm(fachFilter);

  // ----- Fenster, heute, Erfassung, Feiertage -----
  const fensterVon = text(eingabe?.fenster?.von);
  const fensterBis = text(eingabe?.fenster?.bis);
  const vonNr = tagNr(fensterVon);
  const bisNr = tagNr(fensterBis);
  const heute = text(eingabe?.heute);
  const heuteNr = tagNr(heute);
  let wirksamVonNr: number | null = null;
  let wirksamBisNr: number | null = null;
  if (vonNr === null || bisNr === null || vonNr > bisNr) melde('fenster_ungueltig', 'fenster', {}, true);
  if (heuteNr === null) melde('heute_ungueltig', 'fenster', {}, true);
  if (vonNr !== null && bisNr !== null && vonNr <= bisNr && heuteNr !== null) {
    const wBis = Math.min(bisNr, heuteNr - 1);
    if (wBis >= vonNr) {
      wirksamVonNr = vonNr;
      wirksamBisNr = wBis;
    }
  }
  if (eingabe?.erfassung !== 'vollstaendig' && eingabe?.erfassung !== 'teilstand') {
    melde('erfassung_ungueltig', 'klasse', {}, true);
  } else if (eingabe.erfassung === 'teilstand') {
    melde('teilstand', 'klasse', {}, true);
  }
  if (eingabe?.blockbasis !== 'vollstaendig' && eingabe?.blockbasis !== 'teilstand') {
    melde('blockbasis_ungueltig', 'klasse', {}, true);
  } else if (eingabe.blockbasis === 'teilstand') {
    melde('blockbasis_teilstand', 'klasse', {}, true);
  }
  const feiertageRoh = eingabe?.feiertage;
  if (feiertageRoh !== undefined && !Array.isArray(feiertageRoh)) {
    melde('feiertagsliste_ungueltig', 'fenster', {}, true);
  }
  const feiertage = new Set<number>();
  for (const roh of Array.isArray(feiertageRoh) ? feiertageRoh : []) {
    const nr = tagNr(roh);
    if (nr === null) melde('feiertag_ungueltig', 'fenster', { datum: text(roh) }, true);
    else feiertage.add(nr);
  }
  const imFenster = (nr: number) => wirksamVonNr !== null && wirksamBisNr !== null && nr >= wirksamVonNr && nr <= wirksamBisNr;

  // ----- Personen und IDs -----
  const personenRoh = eingabe?.personen;
  if (!Array.isArray(personenRoh)) melde('personenliste_ungueltig', 'person', {}, true);
  const personenById = new Map<string, PersonEingabe>();
  const untisZaeger = new Map<number, string[]>();
  for (const roh of Array.isArray(personenRoh) ? personenRoh : []) {
    const id = text(roh?.id);
    if (!id) {
      melde('person_id_fehlt', 'person', {}, true);
      continue;
    }
    if (personenById.has(id)) {
      melde('person_id_doppelt', 'person', { personId: id }, true);
      continue;
    }
    let untisId: number | undefined;
    if (roh?.untisId !== undefined && roh?.untisId !== null) {
      if (typeof roh.untisId !== 'number' || !Number.isSafeInteger(roh.untisId) || roh.untisId <= 0) {
        melde('person_untis_id_ungueltig', 'person', { personId: id }, true);
      } else {
        untisId = roh.untisId;
        const liste = untisZaeger.get(untisId) ?? [];
        liste.push(id);
        untisZaeger.set(untisId, liste);
      }
    }
    personenById.set(id, { id, ...(untisId !== undefined ? { untisId } : {}) });
  }
  const untisZuId = new Map<number, string | null>();
  for (const [untisId, ids] of untisZaeger) {
    if (ids.length > 1) {
      untisZuId.set(untisId, null);
      melde('person_untis_id_doppelt', 'person', {}, true, `WebUntis-Nummer ${untisId} kommt bei mehreren Personen vor`);
    } else {
      untisZuId.set(untisId, ids[0]);
    }
  }

  // ----- Bestätigte Intervalle je Person -----
  const intervallRoh = eingabe?.intervalle;
  if (!Array.isArray(intervallRoh)) melde('intervallliste_ungueltig', 'intervall', {}, true);
  const rohIntervalle = new Map<string, IntervallNorm[]>();
  const hatGueltigesIntervall = new Set<string>();
  for (const roh of Array.isArray(intervallRoh) ? intervallRoh : []) {
    const personId = text(roh?.personId);
    if (!personId || !personenById.has(personId)) {
      melde('intervall_person_unbekannt', 'intervall', { personId: personId || undefined }, true);
      continue;
    }
    const von = tagNr(roh?.von), bis = tagNr(roh?.bis);
    if (von === null || bis === null || von > bis) {
      melde('intervall_ungueltig', 'intervall', { personId, datum: text(roh?.von) }, false);
      continue;
    }
    hatGueltigesIntervall.add(personId);
    if (wirksamVonNr === null || wirksamBisNr === null) continue;
    const a = Math.max(von, wirksamVonNr), b = Math.min(bis, wirksamBisNr);
    if (a > b) continue;
    const liste = rohIntervalle.get(personId) ?? [];
    liste.push({ vonNr: a, bisNr: b, von: isoTag(a), bis: isoTag(b) });
    rohIntervalle.set(personId, liste);
  }
  const intervalleByPerson = new Map<string, IntervallNorm[]>();
  for (const [personId, liste] of rohIntervalle) {
    liste.sort((a, b) => a.vonNr - b.vonNr || a.bisNr - b.bisNr);
    const merged: IntervallNorm[] = [];
    for (const iv of liste) {
      const letzte = merged[merged.length - 1];
      if (letzte && iv.vonNr <= letzte.bisNr + 1) {
        if (iv.bisNr > letzte.bisNr) {
          letzte.bisNr = iv.bisNr;
          letzte.bis = iv.bis;
        }
        bereinigt.intervalleZusammengefuehrt++;
      } else {
        merged.push({ ...iv });
      }
    }
    intervalleByPerson.set(personId, merged);
  }
  for (const id of personenById.keys()) {
    if (!hatGueltigesIntervall.has(id)) {
      melde('zugehoerigkeit_luecke', 'person', { personId: id }, false);
    }
  }
  const inIntervallen = (personId: string, datumNr: number) =>
    (intervalleByPerson.get(personId) ?? []).some((iv) => datumNr >= iv.vonNr && datumNr <= iv.bisNr);

  // ----- Unterrichtsblöcke: erst alle Fächer normalisieren und auf Widersprüche prüfen -----
  const blockRoh = eingabe?.bloecke;
  if (!Array.isArray(blockRoh)) melde('blockliste_ungueltig', 'block', {}, true);
  const gruppen = new Map<string, BlockNorm[]>();
  const ausfallSlots = new Set<string>();
  const ausfallFach = new Map<string, Set<string>>();
  const ausfallAnzahl = new Map<string, number>();
  for (const roh of Array.isArray(blockRoh) ? blockRoh : []) {
    const datum = text(roh?.datum);
    const datumNr = tagNr(datum);
    if (datumNr === null) {
      melde('block_ungueltig', 'block', { ...(datum ? { datum } : {}), ...(roh?.beginn ? { beginn: text(roh.beginn) } : {}) }, true, 'Ungültiges Datum des Unterrichtsblocks');
      continue;
    }
    if (!imFenster(datumNr)) {
      bereinigt.bloeckeAusserhalbFenster++;
      continue;
    }
    if (feiertage.has(datumNr)) {
      bereinigt.feiertageIgnoriert++;
      continue;
    }
    const beginnMin = zeitMin(roh?.beginn);
    const endeMin = zeitMin(roh?.ende);
    const stunden = roh?.stunden;
    if (beginnMin === null || endeMin === null || endeMin <= beginnMin || !Number.isInteger(stunden) || stunden <= 0) {
      melde('block_ungueltig', 'block', { datum, ...(roh?.beginn ? { beginn: text(roh.beginn) } : {}) }, true, 'Beginn, Ende oder Stundenzahl des Unterrichtsblocks ist ungültig');
      continue;
    }
    if (roh?.ausfall !== undefined && typeof roh.ausfall !== 'boolean') {
      melde('block_ungueltig', 'block', { datum, beginn: zeitText(beginnMin) }, true, 'Ausfallwert eines Unterrichtsblocks muss Boolean sein');
      continue;
    }
    const fach = fachNorm(roh?.fach);
    const slot = `${datum}|${zeitText(beginnMin)}`;
    if (roh?.ausfall === true) {
      ausfallSlots.add(slot);
      const fachs = ausfallFach.get(slot) ?? new Set<string>();
      fachs.add(fach);
      ausfallFach.set(slot, fachs);
      ausfallAnzahl.set(slot, (ausfallAnzahl.get(slot) ?? 0) + 1);
      continue;
    }
    if (!Array.isArray(roh?.teilnehmer)) {
      melde('teilnahme_unklar', 'block', { datum, beginn: zeitText(beginnMin) }, true);
      continue;
    }
    const teilnehmer: string[] = [];
    let teilnehmerGueltig = true;
    for (const wert of roh.teilnehmer) {
      const id = text(wert);
      if (!id || !personenById.has(id)) {
        melde('block_teilnehmer_unbekannt', 'block', { datum, beginn: zeitText(beginnMin) }, true, 'Unterrichtsblock nennt eine unbekannte teilnehmende Person');
        teilnehmerGueltig = false;
        break;
      }
      if (!teilnehmer.includes(id)) teilnehmer.push(id);
    }
    if (!teilnehmerGueltig) continue;
    const b: BlockNorm = { datum, datumNr, beginn: zeitText(beginnMin), beginnMin, ende: zeitText(endeMin), endMin: endeMin, stunden, fach, teilnehmer, slot };
    const liste = gruppen.get(slot) ?? [];
    liste.push(b);
    gruppen.set(slot, liste);
  }
  const bloeckeAlle: BlockNorm[] = [];
  const blockBySlot = new Map<string, BlockNorm>();
  const konfliktSlots = new Set<string>();
  for (const [slot, liste] of gruppen) {
    if (ausfallSlots.has(slot)) {
      konfliktSlots.add(slot);
      const erster = liste[0];
      melde('block_widerspruch', 'block', { datum: erster.datum, beginn: erster.beginn }, true, 'Unterrichtsblock ist gleichzeitig als gehalten und ausgefallen gemeldet');
      continue;
    }
    const varianten = new Set(liste.map((b) => JSON.stringify([b.stunden,b.fach,b.endMin,[...b.teilnehmer].sort()])));
    if (varianten.size > 1) {
      konfliktSlots.add(slot);
      const erster = liste[0];
      melde('block_widerspruch', 'block', { datum: erster.datum, beginn: erster.beginn }, true);
      continue;
    }
    if (liste.length > 1) bereinigt.dublettenBloecke += liste.length - 1;
    const block = { ...liste[0] };
    bloeckeAlle.push(block);
    blockBySlot.set(slot, block);
  }
  // Auch unterschiedliche Anfangszeiten können sich am selben Tag überschneiden (z. B. 08:00–09:30 und 08:45–09:30).
  bloeckeAlle.sort((a,b) => a.datumNr-b.datumNr || a.beginnMin-b.beginnMin);
  const ueberlappendeSlots = new Set<string>();
  for (let i = 0; i < bloeckeAlle.length; i++) {
    for (let j = i + 1; j < bloeckeAlle.length; j++) {
      const a = bloeckeAlle[i], b = bloeckeAlle[j];
      if (a.datumNr !== b.datumNr || b.beginnMin >= a.endMin) break;
      if (a.beginnMin < b.endMin) {
        ueberlappendeSlots.add(a.slot);
        ueberlappendeSlots.add(b.slot);
        melde('block_widerspruch', 'block', { datum: a.datum, beginn: a.beginn }, true, 'Unterrichtsblöcke überschneiden sich am selben Tag');
      }
    }
  }
  if (ueberlappendeSlots.size) {
    const ohneUeberlappung = bloeckeAlle.filter((b) => !ueberlappendeSlots.has(b.slot));
    bloeckeAlle.length = 0;
    bloeckeAlle.push(...ohneUeberlappung);
    for (const slot of ueberlappendeSlots) {
      blockBySlot.delete(slot);
      konfliktSlots.add(slot);
    }
  }
  for (const [slot, anzahl] of ausfallAnzahl) {
    if (!konfliktSlots.has(slot)) bereinigt.ausfaelleIgnoriert += anzahl;
  }
  if (filterNorm) {
    for (const b of bloeckeAlle) if (!b.fach) melde('fach_unklar', 'block', { datum: b.datum, beginn: b.beginn }, true);
  }
  const bloecke = filterNorm ? bloeckeAlle.filter((b) => b.fach === filterNorm) : bloeckeAlle;
  bloecke.sort((a, b) => a.datumNr - b.datumNr || a.beginnMin - b.beginnMin);

  // ----- Personenauflösung für Fehlzeiten und Verspätungen -----
  const personFuer = (roh: { personId?: string; untisId?: number }, bezug: 'fehlzeit' | 'verspaetung'): string | null => {
    const pid = text(roh?.personId);
    const uid = roh?.untisId;
    if (pid) {
      const p = personenById.get(pid);
      if (!p) {
        melde('person_unbekannt', bezug, { personId: pid }, true);
        return null;
      }
      if (uid !== undefined && uid !== null) {
        if (typeof uid !== 'number' || !Number.isSafeInteger(uid) || uid <= 0) {
          melde(bezug === 'fehlzeit' ? 'fehlzeit_ungueltig' : 'verspaetung_ungueltig', bezug, { personId: pid }, false);
          return null;
        }
        if (p.untisId !== uid) {
          const weitere = untisZuId.get(uid) === null
            ? (untisZaeger.get(uid) ?? []).filter((id) => id !== pid)
            : untisZuId.get(uid) ? [untisZuId.get(uid)!] : [];
          melde('person_id_widerspruch', bezug, { personId: pid, ...(weitere.length ? { weiterePersonen: weitere } : {}) }, false, `Person ${pid} hat nicht die WebUntis-Nummer ${uid}`);
          return null;
        }
      }
      return pid;
    }
    if (uid !== undefined && uid !== null) {
      if (typeof uid !== 'number' || !Number.isSafeInteger(uid) || uid <= 0) {
        melde(bezug === 'fehlzeit' ? 'fehlzeit_ungueltig' : 'verspaetung_ungueltig', bezug, {}, true, 'Ungültige WebUntis-Nummer');
        return null;
      }
      if (!untisZuId.has(uid)) {
        melde('person_unbekannt', bezug, {}, true, `WebUntis-Nummer ${uid} ist keiner bekannten Person zugeordnet`);
        return null;
      }
      const id = untisZuId.get(uid);
      if (id === null || id === undefined) {
        melde('person_id_widerspruch', bezug, {}, true, `WebUntis-Nummer ${uid} ist nicht eindeutig`);
        return null;
      }
      return id;
    }
    melde('person_fehlt', bezug, {}, true);
    return null;
  };

  // ----- Fehlzeiten: Blockbezug, Intervalle, Dubletten -----
  const fehlzeitenRoh = eingabe?.fehlzeiten;
  if (!Array.isArray(fehlzeitenRoh)) melde('fehlzeitenliste_ungueltig', 'fehlzeit', {}, true);
  const trefferByKey = new Map<string, FehlzeitTreffer>();
  const konfliktKeys = new Set<string>();
  const statusByKey = new Map<string, FehlzeitStatus>();
  for (const roh of Array.isArray(fehlzeitenRoh) ? fehlzeitenRoh : []) {
    const datum = text(roh?.datum);
    const datumNr = tagNr(datum);
    if (datumNr === null) {
      const pid = personFuer(roh, 'fehlzeit');
      melde('fehlzeit_ungueltig', 'fehlzeit', { ...(pid ? { personId: pid } : {}) }, !pid, 'Ungültiges Datum');
      continue;
    }
    if (!imFenster(datumNr)) {
      bereinigt.fehlzeitenAusserhalbFenster++;
      continue;
    }
    if (feiertage.has(datumNr)) {
      bereinigt.fehlzeitenAnFeiertagIgnoriert++;
      continue;
    }
    const beginnMin = zeitMin(roh?.beginn);
    if (beginnMin === null) {
      const pid = personFuer(roh, 'fehlzeit');
      melde('fehlzeit_ungueltig', 'fehlzeit', { ...(pid ? { personId: pid } : {}) }, !pid, 'Beginn der Fehlzeit fehlt oder ist ungültig');
      continue;
    }
    const beginn = zeitText(beginnMin);
    const slot = `${datum}|${beginn}`;
    if (konfliktSlots.has(slot)) continue;
    const block = blockBySlot.get(slot);
    const ausfall = !block && ausfallSlots.has(slot);
    const fach = fachNorm(roh?.fach);
    // Terminbezug und Fachbereich zuerst bestimmen; fachfremde Paare verlassen die Auswertung vor der Eintragsprüfung.
    if (filterNorm) {
      if (block) {
        if (block.fach !== filterNorm && !(fach && fach === filterNorm)) continue;
      } else if (ausfall) {
        if (fach && fach !== filterNorm) continue;
        if (!fach) {
          const fachs = ausfallFach.get(slot) ?? new Set<string>();
          if (fachs.size > 0 && ![...fachs].some((f) => f === filterNorm || f === '')) continue;
        }
      } else if (fach && fach !== filterNorm) {
        continue;
      }
    }
    const personId = personFuer(roh, 'fehlzeit');
    if (!personId) continue;
    const status = roh?.status;
    if (status !== 'E' && status !== 'UE' && status !== 'offen') {
      melde('fehlzeit_ungueltig', 'fehlzeit', { personId, datum, beginn }, false, 'Unbekannter Fehlzeitstatus');
      continue;
    }
    const key = `${personId}|${slot}`;
    if (roh?.stunden !== undefined && (!Number.isInteger(roh.stunden) || roh.stunden <= 0)) {
      konfliktKeys.add(key);
      const alt = trefferByKey.get(key);
      if (alt) alt.konflikt = true;
      melde('fehlzeit_ungueltig', 'fehlzeit', { personId, datum, beginn }, false, 'Ungültige Stundenzahl der Fehlzeit');
      continue;
    }
    if (block) {
      if (!block.teilnehmer.includes(personId)) {
        melde('fehlzeit_ohne_teilnahme', 'fehlzeit', { personId, datum, beginn }, false);
        continue;
      }
      if (fach && block.fach && fach !== block.fach) {
        konfliktKeys.add(key);
        const alt = trefferByKey.get(key);
        if (alt) alt.konflikt = true;
        melde('fehlzeit_fach_abweichung', 'fehlzeit', { personId, datum, beginn }, false);
        continue;
      }
      if (filterNorm && block.fach !== filterNorm) continue;
      if (!inIntervallen(personId, datumNr)) {
        melde('fehlzeit_ausserhalb_intervall', 'fehlzeit', { personId, datum, beginn }, false);
        continue;
      }
      const stunden = roh?.stunden ?? block.stunden;
      const vorigeStatus = statusByKey.get(key);
      const statusKonflikt = vorigeStatus !== undefined && vorigeStatus !== status;
      if (vorigeStatus === undefined) statusByKey.set(key, status);
      const alt = trefferByKey.get(key);
      if (statusKonflikt) {
        konfliktKeys.add(key);
        if (alt) alt.konflikt = true;
        melde('fehlzeit_widerspruch', 'fehlzeit', { personId, datum, beginn }, false);
      }
      if (roh?.stunden !== undefined && roh.stunden !== block.stunden) {
        konfliktKeys.add(key);
        if (alt) alt.konflikt = true;
        melde('fehlzeit_stunden_abweichung', 'fehlzeit', { personId, datum, beginn }, false);
        continue;
      }
      if (alt) {
        const fachMenge = new Set([...alt.fachAngaben, ...(fach ? [fach] : [])]);
        const fachKonflikt = fachMenge.size > 1;
        if (alt.status === status && alt.stunden === stunden && !fachKonflikt) {
          bereinigt.dublettenFehlzeiten++;
          alt.fachAngaben = [...fachMenge];
        } else {
          konfliktKeys.add(key);
          alt.konflikt = true;
          if (!statusKonflikt) melde('fehlzeit_widerspruch', 'fehlzeit', { personId, datum, beginn }, false);
          alt.fachAngaben = [...fachMenge];
        }
        continue;
      }
      trefferByKey.set(key, { personId, datum, beginn, stunden, status, fachAngaben: fach ? [fach] : [], slot, konflikt: konfliktKeys.has(key) });
      continue;
    }
    if (ausfall) {
      melde('fehlzeit_auf_ausfall', 'fehlzeit', { personId, datum, beginn }, false);
      continue;
    }
    if (filterNorm && fach && fach !== filterNorm) continue;
    melde('fehlzeit_ohne_block', 'fehlzeit', { personId, datum, beginn }, false);
  }

  // ----- Verspätungen: getrennt von Fehlzeiten -----
  interface SpaetTreffer { anzahl: number; minuten: number }
  const spaetByPerson = new Map<string, SpaetTreffer>();
  const verspaetungenRoh = eingabe?.verspaetungen;
  if (verspaetungenRoh !== undefined && !Array.isArray(verspaetungenRoh)) {
    melde('verspaetungsliste_ungueltig', 'verspaetung', {}, true);
  }
  for (const roh of Array.isArray(verspaetungenRoh) ? verspaetungenRoh : []) {
    const datum = text(roh?.datum);
    const datumNr = tagNr(datum);
    if (datumNr === null) {
      const pid = personFuer(roh, 'verspaetung');
      melde('verspaetung_ungueltig', 'verspaetung', { ...(pid ? { personId: pid } : {}) }, !pid, 'Ungültiges Datum');
      continue;
    }
    if (!imFenster(datumNr)) {
      bereinigt.verspaetungenAusserhalbFenster++;
      continue;
    }
    if (feiertage.has(datumNr)) {
      bereinigt.verspaetungenAnFeiertagIgnoriert++;
      continue;
    }
    const personId = personFuer(roh, 'verspaetung');
    if (!personId) continue;
    const minutenRoh = roh?.minuten;
    if (typeof minutenRoh !== 'number' || !Number.isFinite(minutenRoh) || minutenRoh < 0) {
      melde('verspaetung_ungueltig', 'verspaetung', { personId, datum }, false, 'Ungültige Verspätungsminuten');
      continue;
    }
    const minuten = minutenRoh;
    if (roh?.beginn !== undefined && roh?.beginn !== '' && zeitMin(roh.beginn) === null) {
      melde('verspaetung_ungueltig', 'verspaetung', { personId, datum }, false, 'Ungültiger Beginn der Verspätung');
      continue;
    }
    const fach = fachNorm(roh?.fach);
    if (filterNorm) {
      if (!fach) {
        melde('verspaetung_fach_unklar', 'verspaetung', { personId, datum }, false);
        continue;
      }
      if (fach !== filterNorm) continue;
    }
    if (!inIntervallen(personId, datumNr)) {
      melde('verspaetung_ausserhalb_intervall', 'verspaetung', { personId, datum }, false);
      continue;
    }
    const alt = spaetByPerson.get(personId) ?? { anzahl: 0, minuten: 0 };
    alt.anzahl++;
    alt.minuten += minuten;
    spaetByPerson.set(personId, alt);
  }

  // ----- Kennzahlen je Person -----
  const personenErgebnis: PersonenKennzahl[] = [];
  for (const [personId, p] of personenById) {
    const intervalle = intervalleByPerson.get(personId) ?? [];
    let personenstunden = 0;
    for (const b of bloecke) if (b.teilnehmer.includes(personId) && inIntervallen(personId, b.datumNr)) personenstunden += b.stunden;
    let eStunden = 0, ueStunden = 0, offenStunden = 0;
    for (const t of trefferByKey.values()) {
      if (t.personId !== personId || t.konflikt) continue;
      if (t.status === 'E') eStunden += t.stunden;
      else if (t.status === 'UE') ueStunden += t.stunden;
      else offenStunden += t.stunden;
    }
    const fehlstunden = eStunden + ueStunden + offenStunden;
    if (fehlstunden > personenstunden) {
      melde('fehlzeit_ueber_basis', 'person', { personId }, false, `Person ${personId} hat mehr Fehlstunden als belegbare Personenstunden`);
    }
    const blockiert = personenBlockiert.has(personId) || allePersonenBlockiert;
    const status: PersonenKennzahl['status'] = blockiert ? 'unklar' : personenstunden === 0 ? 'leer' : 'gueltig';
    const quote = status === 'gueltig' ? fehlstunden / personenstunden : null;
    personenErgebnis.push({
      personId,
      ...(p.untisId !== undefined ? { untisId: p.untisId } : {}),
      intervalle: intervalle.map((iv) => ({ von: iv.von, bis: iv.bis })),
      personenstunden,
      fehlstunden,
      eStunden,
      ueStunden,
      offenStunden,
      verspaetungen: spaetByPerson.get(personId) ?? { anzahl: 0, minuten: 0 },
      quote,
      status,
      datenprobleme: probleme.filter((x) => x.klassenweit || !x.personId || x.personId === personId || x.weiterePersonen?.includes(personId))
    });
  }
  personenErgebnis.sort((a, b) => a.personId.localeCompare(b.personId, 'de'));

  const summe = (feld: 'personenstunden' | 'fehlstunden' | 'eStunden' | 'ueStunden' | 'offenStunden') =>
    personenErgebnis.reduce((n, p) => n + p[feld], 0);
  const klassePersonenstunden = summe('personenstunden');
  const klasseFehlstunden = summe('fehlstunden');
  const klasseVersp = personenErgebnis.reduce((v, p) => ({ anzahl: v.anzahl + p.verspaetungen.anzahl, minuten: v.minuten + p.verspaetungen.minuten }), { anzahl: 0, minuten: 0 });
  const klasseBlockiert = probleme.length > 0 || personenErgebnis.some((p) => p.status === 'unklar');
  const klasseStatus: KlassenKennzahl['status'] = klasseBlockiert ? 'unklar' : klassePersonenstunden === 0 ? 'leer' : 'gueltig';
  const klasseQuote = klasseStatus === 'gueltig' ? klasseFehlstunden / klassePersonenstunden : null;

  return {
    klasse: {
      klasseId,
      ...(klasseName ? { klasseName } : {}),
      fach: fachFilter || null,
      personen: personenErgebnis.length,
      personenstunden: klassePersonenstunden,
      fehlstunden: klasseFehlstunden,
      eStunden: summe('eStunden'),
      ueStunden: summe('ueStunden'),
      offenStunden: summe('offenStunden'),
      verspaetungen: klasseVersp,
      quote: klasseQuote,
      status: klasseStatus,
      datenprobleme: probleme.slice()
    },
    personen: personenErgebnis,
    fenster: {
      angefragt: { von: fensterVon, bis: fensterBis },
      wirksam: wirksamVonNr !== null && wirksamBisNr !== null ? { von: isoTag(wirksamVonNr), bis: isoTag(wirksamBisNr) } : null,
      heute,
      fach: fachFilter || null
    },
    bereinigt,
    datenprobleme: probleme.slice()
  };
}
