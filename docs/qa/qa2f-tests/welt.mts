// QA 2F: Eigene synthetische Schulwelt mit stabilen lokalen Personen-IDs,
// eigenen Kursen, externen Kennungen und unterscheidbaren Werten fuer Note,
// Notiz, Sitzplatz, Fehlzeit, Verspaetung, Schulmail und Nachteilsausgleich.
// Alle Daten sind erfunden. Keine echten Personen, Schueler- oder Schuldaten.
// Keine Netzaufrufe. Die Erwartungen werden nicht mit Funktionen der App
// berechnet, sondern stehen in SOLL.md und in den Faellen fest.

export const PRUEF_SEED = 20261216;
export const HEUTE = '2026-11-13';
export const HALBJAHR_VON = '2026-08-24';
export const HALBJAHR_BIS = '2027-01-29';
export const SCHULE = 'testschule';
export const BENUTZER = 'lehrkraft';

// ------------------------- Leitwerte (Solltabelle) -------------------------
// Lokale Person            | ID       | Untis | LUSD    | Geburt      | Klasse   | Mail                         | NTA
// Lara Probe               | p-lara   | 5101  | L-5101  | 2008-03-04  | KBM 26-1 | lara.probe@osz-lus.de        | Zeitverlaengerung 25 %
// Lina Probe               | p-lina   | 5102  | L-5102  | 2009-05-06  | KBM 26-1 | lina.probe@osz-lus.de        | ''
// Ben Hoffmann             | p-ben    | -     | -       | 2008-01-02  | KBM 26-1 | ben.hoffmann@osz-lus.de      | Nachteilsausgleich (laut WebUntis)
// Nora Neu                 | p-nora   | 5104  | L-5104  | 2008-07-08  | KBM 26-2 | nora.neu@osz-lus.de          | ''
// Uwe Unbeteiligt          | p-unb    | 5105  | L-5105  | 2007-11-12  | FOS 26-1 | uwe.unbeteiligt@osz-lus.de   | ''
// Altperson (archiviert)   | p-alt    | 5099  | L-5099  | 2007-02-03  | KBM 25-1 | altperson@osz-lus.de         | ''

export const PERSONEN = {
  lara: { id: 'p-lara', untisId: 5101, lusd: 'L-5101', vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', geschlecht: 'w', mailDienst: 'lara.probe@osz-lus.de', nta: 'Zeitverlängerung 25 %', klasse: 'KBM 26-1' },
  lina: { id: 'p-lina', untisId: 5102, lusd: 'L-5102', vorname: 'Lina', nachname: 'Probe', geburt: '2009-05-06', geschlecht: 'w', mailDienst: 'lina.probe@osz-lus.de', nta: '', klasse: 'KBM 26-1' },
  ben: { id: 'p-ben', vorname: 'Ben', nachname: 'Hoffmann', geburt: '2008-01-02', geschlecht: 'm', mailDienst: 'ben.hoffmann@osz-lus.de', nta: 'Nachteilsausgleich (laut WebUntis)', klasse: 'KBM 26-1' },
  nora: { id: 'p-nora', untisId: 5104, lusd: 'L-5104', vorname: 'Nora', nachname: 'Neu', geburt: '2008-07-08', geschlecht: 'w', mailDienst: 'nora.neu@osz-lus.de', nta: '', klasse: 'KBM 26-2' },
  uwe: { id: 'p-unb', untisId: 5105, lusd: 'L-5105', vorname: 'Uwe', nachname: 'Unbeteiligt', geburt: '2007-11-12', geschlecht: 'm', mailDienst: 'uwe.unbeteiligt@osz-lus.de', nta: '', klasse: 'FOS 26-1' },
  alt: { id: 'p-alt', untisId: 5099, lusd: 'L-5099', vorname: 'Altperson', nachname: 'Archiv', geburt: '2007-02-03', geschlecht: 'w', mailDienst: 'altperson@osz-lus.de', nta: '', klasse: 'KBM 25-1' }
} as const;

export const KURSE = {
  eng: 'k-eng', mat: 'k-mat', eng2: 'k-eng2', fos: 'k-fos', manuell: 'k-manuell', archiv: 'k-arch'
} as const;

export function leereDaten(): any {
  return {
    version: 1, schueler: [], kurse: [], mitarbeit: [], fehlzeiten: [], verspaetungen: [], notizen: [],
    nachschreiben: [], termine: [], material: [], stundenplan: [],
    einstellungen: {
      navigation: 'links', theme: 'system', stundenendeHinweis: true, liveAnsicht: 'sitzplan',
      liveSitzplanStandard: true, sperreMinuten: 15, eingerichtet: true
    }
  };
}

function sitzplan(ids: string[]): any {
  const belegung: Record<number, string> = {};
  ids.forEach((id, i) => (belegung[i + 1] = id));
  return { vorlage: 'reihen', spalten: 3, reihen: 2, tische: [true, true, true, true, true, true], belegung };
}

function leistungen(): any[] {
  return [
    { id: 'l1', name: 'Mündlich', art: 'Mündlich', gruppe: 'mitarbeit', gewicht: 1 },
    { id: 'l2', name: 'Klausur 1', art: 'Klausur', gruppe: 'klausuren', gewicht: 1 }
  ];
}

export function basisDaten(): any {
  const p = PERSONEN;
  const schueler = [p.lara, p.lina, p.ben, p.nora, p.uwe, p.alt].map((x) => ({
    ...x,
    ...('untisId' in x ? { untisId: x.untisId } : {}),
    ...('lusd' in x ? { lusd: x.lusd } : {}),
    klasseSicher: true
  }));
  const kurse = [
    {
      id: KURSE.eng, name: 'KBM 26-1 Englisch', fach: 'Englisch', klasse: 'KBM 26-1', raum: 'R101', profil: 'OSZ',
      schueler: ['p-lara', 'p-lina', 'p-ben'], leistungen: leistungen(),
      gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
      zellen: { 'l1:p-lara': { wert: 9 }, 'l1:p-lina': { wert: 7 }, 'l1:p-ben': { wert: 11 } },
      endnoten: {}, stundenGehalten: 12, lernstoff: {}, uebergang: null, sitzplan: sitzplan(['p-lara', 'p-lina', 'p-ben']),
      untis: { klasseId: 61, fachId: 10 }, untisStunden: []
    },
    {
      id: KURSE.mat, name: 'KBM 26-1 Mathematik', fach: 'Mathematik', klasse: 'KBM 26-1', raum: 'R102', profil: 'OSZ',
      schueler: ['p-lara', 'p-lina', 'p-ben'], leistungen: leistungen(),
      gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
      zellen: { 'l1:p-lara': { wert: 10 } }, endnoten: {}, stundenGehalten: 10, lernstoff: {}, uebergang: null, sitzplan: sitzplan(['p-lara', 'p-lina', 'p-ben']),
      untis: { klasseId: 61, fachId: 11 }, untisStunden: []
    },
    {
      id: KURSE.eng2, name: 'KBM 26-2 Englisch', fach: 'Englisch', klasse: 'KBM 26-2', raum: 'R201', profil: 'OSZ',
      schueler: ['p-nora'], leistungen: leistungen(),
      gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
      zellen: { 'l1:p-nora': { wert: 12 } }, endnoten: {}, stundenGehalten: 8, lernstoff: {}, uebergang: null, sitzplan: sitzplan(['p-nora']),
      untis: { klasseId: 62, fachId: 10 }, untisStunden: []
    },
    {
      id: KURSE.fos, name: 'FOS 26-1 Englisch', fach: 'Englisch', klasse: 'FOS 26-1', raum: 'R301', profil: 'FOS',
      schueler: ['p-unb'], leistungen: leistungen(),
      gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
      zellen: { 'l1:p-unb': { wert: 8 } }, endnoten: {}, stundenGehalten: 6, lernstoff: {}, uebergang: null, sitzplan: sitzplan(['p-unb']),
      untis: { klasseId: 63, fachId: 10 }, untisStunden: []
    },
    {
      id: KURSE.manuell, name: 'Förderband Englisch', fach: 'Englisch', klasse: 'KBM 26-1', raum: '', profil: 'OSZ',
      schueler: ['p-lara'], leistungen: leistungen(),
      gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
      zellen: { 'l1:p-lara': { wert: 13 } }, endnoten: {}, stundenGehalten: 4, lernstoff: {}, uebergang: null, sitzplan: sitzplan(['p-lara'])
    },
    {
      id: KURSE.archiv, name: 'KBM 25-1 Englisch', fach: 'Englisch', klasse: 'KBM 25-1', raum: 'R001', profil: 'OSZ',
      schueler: ['p-alt'], leistungen: leistungen(),
      gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
      zellen: { 'l1:p-alt': { wert: 6 } }, endnoten: {}, stundenGehalten: 4, lernstoff: {}, uebergang: null, sitzplan: sitzplan(['p-alt']),
      archiviert: '2026-07-31', untis: { klasseId: 60, fachId: 10 }, untisStunden: ['2026-06-01|08:00|08:45']
    }
  ];
  const d = leereDaten();
  d.schueler = schueler;
  d.kurse = kurse;
  d.notizen = [
    { id: 'n-lara', schuelerId: 'p-lara', datum: '2026-11-10', text: 'Lara bleibt bei ihrer ID' },
    { id: 'n-lina', schuelerId: 'p-lina', datum: '2026-11-10', text: 'Lina bleibt bei ihrer ID' },
    { id: 'n-nora', schuelerId: 'p-nora', datum: '2026-11-10', text: 'Nora bleibt bei ihrer ID' },
    { id: 'n-unb', schuelerId: 'p-unb', datum: '2026-11-10', text: 'Uwe bleibt unberührt' }
  ];
  d.fehlzeiten = [
    { id: 'f-eigen-lara', kursId: KURSE.eng, schuelerId: 'p-lara', datum: '2026-11-10', beginn: '08:00', stunden: 1, status: 'E', grund: 'eigener Eintrag' },
    { id: 'f-eigen-lina', kursId: KURSE.eng, schuelerId: 'p-lina', datum: '2026-11-12', beginn: '08:00', stunden: 1, status: 'UE' }
  ];
  d.verspaetungen = [
    { id: 'v-eigen-lara', kursId: KURSE.eng, schuelerId: 'p-lara', datum: '2026-11-11', ankunft: '08:05', minuten: 5 },
    { id: 'v-eigen-lina', kursId: KURSE.eng, schuelerId: 'p-lina', datum: '2026-11-11', ankunft: '08:10', minuten: 10 }
  ];
  d.einstellungen.untis = {
    schule: SCHULE, benutzer: BENUTZER, kuerzel: 'Prf', abgerufen: '2026-11-10T09:00:00.000Z',
    halbjahrVon: HALBJAHR_VON, halbjahrBis: HALBJAHR_BIS, ausfaelle: [],
    vollAbgerufen: '2026-08-24T07:00:00.000Z'
  };
  return d;
}

/** Namen und Kennungen der lokalen Personen in fester Reihenfolge. */
export const LOKALE_REIHENFOLGE = ['p-lara', 'p-lina', 'p-ben', 'p-nora', 'p-unb', 'p-alt'];

export function kopie<T>(x: T): T {
  return structuredClone(x);
}

export function person(d: any, id: string): any {
  return d.schueler.find((s: any) => s.id === id);
}

/** Fachliche Kennzahl eines Schuelers, unabhaengig von der App-Logik gebildet. */
export function personFakten(d: any, id: string): any {
  const s = d.schueler.find((x: any) => x.id === id);
  if (!s) return null;
  const kurse = d.kurse.filter((k: any) => k.schueler.includes(id)).map((k: any) => k.id).sort();
  const noten: string[] = [];
  for (const k of d.kurse) {
    for (const [schluessel, z] of Object.entries(k.zellen ?? {}) as [string, any][]) {
      if (schluessel.split(':')[1] === id && z?.wert !== undefined) noten.push(`${k.id}:${schluessel}=${z.wert}`);
    }
  }
  return {
    id: s.id, vorname: s.vorname, nachname: s.nachname, geburt: s.geburt ?? '', geschlecht: s.geschlecht,
    mail: s.mailDienst ?? '', nta: s.nta ?? '', klasse: s.klasse ?? '', klasseSicher: !!s.klasseSicher,
    untisId: s.untisId ?? null, lusd: s.lusd ?? null, herkunft: s.herkunft ?? null,
    kurse, noten: noten.sort(),
    notizen: d.notizen.filter((n: any) => n.schuelerId === id).map((n: any) => n.id).sort(),
    fehlzeiten: d.fehlzeiten.filter((f: any) => f.schuelerId === id).map((f: any) => `${f.id}|${f.datum}|${f.beginn ?? ''}|${f.status}|${f.quelle ?? 'eigen'}`).sort(),
    verspaetungen: d.verspaetungen.filter((v: any) => v.schuelerId === id).map((v: any) => `${v.id}|${v.datum}|${v.ankunft}|${v.minuten}|${v.quelle ?? 'eigen'}`).sort(),
    sitzplaetze: d.kurse.filter((k: any) => k.schueler.includes(id)).flatMap((k: any) =>
      Object.entries(k.sitzplan?.belegung ?? {}).filter(([, sid]) => sid === id).map(([platz]) => `${k.id}:${platz}`)).sort()
  };
}

export function alleFakten(d: any): Record<string, any> {
  return Object.fromEntries(d.schueler.map((s: any) => [s.id, personFakten(d, s.id)]).sort());
}

/** Zaehler des fachlichen Bestands: sichtbar fuer Abbruch- und Wiederholungsvergleiche. */
export function bestand(d: any): any {
  return {
    schueler: d.schueler.length,
    kurse: d.kurse.length,
    mitarbeit: d.mitarbeit.length,
    fehlzeiten: d.fehlzeiten.length,
    fehlzeitenEigen: d.fehlzeiten.filter((f: any) => f.quelle !== 'untis').length,
    fehlzeitenUntis: d.fehlzeiten.filter((f: any) => f.quelle === 'untis').length,
    verspaetungen: d.verspaetungen.length,
    notizen: d.notizen.length,
    notizenIds: d.notizen.map((n: any) => n.id).sort(),
    kursSchueler: Object.fromEntries(d.kurse.map((k: any) => [k.id, [...k.schueler].sort()])),
    letzterErfolg: d.einstellungen.untis ?? null
  };
}

// ------------------------- Tabellen (Dateiimport) -------------------------

export const KOPF = ['Nachname', 'Vorname', 'Geburtsdatum', 'Klasse', 'Lusd', 'Schulmail', 'Nachteilsausgleich', 'Geschlecht', 'Abgang', 'id'];

export type Zeile = Partial<Record<'Nachname' | 'Vorname' | 'Geburtsdatum' | 'Klasse' | 'Lusd' | 'Schulmail' | 'Nachteilsausgleich' | 'Geschlecht' | 'Abgang' | 'id', string>>;

export interface TabellenOptionen { trenner?: ';' | '\t' | ','; kopf?: string[]; bom?: boolean; quote?: boolean; }

/** Eigener CSV/TSV-Schreiber; erwartet keine App-Funktion. */
export function tabellenText(zeilen: Zeile[], opt: TabellenOptionen = {}): string {
  const trenner = opt.trenner ?? ';';
  const kopf = opt.kopf ?? KOPF.filter((k) => zeilen.some((z) => z[k as keyof Zeile] !== undefined));
  const braucht = (v: string) => opt.quote || v.includes(trenner) || /["\r\n]/.test(v);
  const q = (v: string) => (braucht(v) ? '"' + v.replaceAll('"', '""') + '"' : v);
  return (opt.bom ? '\uFEFF' : '') + [kopf.join(trenner), ...zeilen.map((z) => kopf.map((k) => q(z[k as keyof Zeile] ?? '')).join(trenner))].join('\n');
}

/** Zeile mit Standardwerten auffuellen, damit jede Spalte erkennbar bleibt. */
export function dateiZeile(z: Zeile): Zeile {
  return {
    Nachname: '', Vorname: '', Geburtsdatum: '', Klasse: 'KBM 26-1', Lusd: '', Schulmail: '', Nachteilsausgleich: '',
    Geschlecht: '', Abgang: '', id: '', ...z
  };
}

export function dateiText(...zeilen: Zeile[]): string {
  return tabellenText(zeilen.map(dateiZeile), { trenner: ';' });
}

// ------------------------- WebUntis-Paket (simuliert) -------------------------

export interface PaketOptionen {
  von?: string; bis?: string; klassenbuchAb?: string;
  schueler?: { untisId: number; vorname: string; nachname: string; geschlecht?: any; geburt?: string; klasse?: string }[];
  kurse?: any[];
  stammdaten?: string[];
  fehlzeiten?: any[];
  verspaetungen?: any[];
  ausfaelle?: any[];
  termine?: any[];
  stunden?: any[];
  tage?: any[];
  pruefungen?: any[];
  kuerzel?: string;
}

/** Ein gueltiges, vollstaendiges WebUntis-Paket aus unserem Bestand (Gegenprobe). */
export function standardPaket(d: any, opt: PaketOptionen = {}): any {
  const kurse: any[] = [];
  for (const k of d.kurse) {
    if (!k.untis || k.archiviert) continue;
    const ids = k.schueler.map((sid: string) => d.schueler.find((s: any) => s.id === sid)?.untisId).filter((x: any) => x !== undefined);
    kurse.push({
      klasseId: k.untis.klasseId, fachId: k.untis.fachId, name: k.name, fach: k.fach, klasse: k.klasse, raum: k.raum,
      gehalten: k.stundenGehalten ?? 0, anzahl: 12, schueler: new Set(ids)
    });
  }
  const schueler = d.schueler.filter((s: any) => s.untisId !== undefined).map((s: any) => ({
    untisId: s.untisId, vorname: s.vorname, nachname: s.nachname, geschlecht: s.geschlecht, geburt: s.geburt, klasse: s.klasse
  }));
  const kopf = 'id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich';
  const stammdaten: string[] = [];
  const klassen = [...new Set(schueler.map((s) => s.klasse).filter(Boolean))];
  for (const klasse of klassen) {
    const zeilen = schueler.filter((s) => s.klasse === klasse).map((s) => [s.untisId, s.vorname, s.nachname, klasse, s.geburt ?? '', ''].join('\t'));
    stammdaten.push([kopf, ...zeilen].join('\n'));
  }
  return {
    kuerzel: opt.kuerzel ?? 'Prf', von: opt.von ?? HALBJAHR_VON, bis: opt.bis ?? HALBJAHR_BIS,
    ...(opt.klassenbuchAb ? { klassenbuchAb: opt.klassenbuchAb } : {}),
    kurse: opt.kurse ?? kurse,
    schueler: opt.schueler ?? schueler,
    stunden: opt.stunden ?? [],
    fehlzeiten: opt.fehlzeiten ?? [],
    verspaetungen: opt.verspaetungen ?? [],
    ausfaelle: opt.ausfaelle ?? [],
    ...(opt.termine !== undefined ? { termine: opt.termine } : {}),
    ...(opt.stunden ? {} : {}),
    stammdaten: opt.stammdaten ?? stammdaten
  };
}

export function webPerson(s: any, over: Partial<{ vorname: string; nachname: string; geburt: string; klasse: string; geschlecht: any }> = {}): any {
  return {
    untisId: s.untisId, vorname: s.vorname, nachname: s.nachname, geschlecht: s.geschlecht,
    ...(s.geburt ? { geburt: s.geburt } : {}), ...(s.klasse ? { klasse: s.klasse } : {}), ...over
  };
}

export const WEB_OPT = { beispielEntfernen: false, benutzer: BENUTZER, schule: SCHULE };

// ------------------------- Einfache Sitzung fuer holen() -------------------------

export interface BuchZeile { studentId: number | string; datum: string; beginn: number; art: 'offen' | 'E' | 'UE' | 'verspaetung'; minuten?: number; }

export interface MiniWelt {
  von: string; bis: string; vonZahl: number; bisZahl: number;
  klassen: { id: number; name: string; teacher1?: number }[];
  faecher: { id: number; name: string; longName: string }[];
  raeume: { id: number; name: string }[];
  schueler: any[];
  plan: { datum: string; beginn: number; ende: number; klasseId: number; klassen?: number[]; fachId: number; raum?: string; code?: string }[];
  buch: BuchZeile[];
  berichte?: Record<number, string | null>;
  mitglieder?: Record<number, number[]>;
  fehler?: { methode: string; ab?: number };
  leer?: { methode?: string };
}

export function tageZwischen(von: string, bis: string): string[] {
  const out: string[] = [];
  const ms = 86400000;
  for (let t = Date.parse(von + 'T00:00:00Z'); t <= Date.parse(bis + 'T00:00:00Z'); t += ms) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

export function miniWelt(opt: Partial<MiniWelt> = {}): MiniWelt {
  return {
    von: HALBJAHR_VON, bis: HALBJAHR_BIS, vonZahl: 20260824, bisZahl: 20270129,
    klassen: [
      { id: 61, name: 'KBM 26-1', teacher1: 77 }, { id: 62, name: 'KBM 26-2', teacher1: 77 },
      { id: 63, name: 'FOS 26-1', teacher1: 77 }, { id: 60, name: 'KBM 25-1', teacher1: 77 }
    ],
    faecher: [{ id: 10, name: 'E', longName: 'Englisch' }, { id: 11, name: 'M', longName: 'Mathematik' }],
    raeume: [{ id: 1, name: 'R101' }, { id: 2, name: 'R102' }, { id: 3, name: 'R201' }],
    schueler: [
      { id: 5101, foreName: 'Lara', longName: 'Probe', name: 'Probe', gender: 'female', birthDate: 20080304 },
      { id: 5102, foreName: 'Lina', longName: 'Probe', name: 'Probe', gender: 'female', birthDate: 20090506 },
      { id: 5103, foreName: 'Ben', longName: 'Hoffmann', name: 'Hoffmann', gender: 'male', birthDate: 20080102 },
      { id: 5104, foreName: 'Nora', longName: 'Neu', name: 'Neu', gender: 'female', birthDate: 20080708 },
      { id: 5105, foreName: 'Uwe', longName: 'Unbeteiligt', name: 'Unbeteiligt', gender: 'male', birthDate: 20071112 }
    ],
    plan: [], buch: [],
    mitglieder: { 61: [5101, 5102], 62: [5104], 63: [5105], 60: [] },
    ...opt
  };
}

export function standardPlan(welt: MiniWelt = miniWelt()): MiniWelt['plan'] {
  const plan: MiniWelt['plan'] = [];
  const tage = tageZwischen('2026-09-07', '2026-11-11').filter((t) => {
    const wt = new Date(t + 'T00:00:00Z').getUTCDay();
    return wt === 1 || wt === 3;
  });
  for (const t of tage) {
    if (t >= '2026-10-12' && t <= '2026-10-23') continue;
    const wt = new Date(t + 'T00:00:00Z').getUTCDay();
    if (wt === 1) plan.push({ datum: t, beginn: 800, ende: 845, klasseId: 61, fachId: 10, raum: 'R101' }, { datum: t, beginn: 800, ende: 845, klasseId: 62, fachId: 10, raum: 'R201' });
    if (wt === 3) plan.push({ datum: t, beginn: 800, ende: 845, klasseId: 61, fachId: 11, raum: 'R102' });
  }
  return plan;
}

function zahl(iso: string) { return Number(iso.replaceAll('-', '')); }
function buchRoh(z: BuchZeile) {
  const basis = z.art === 'verspaetung'
    ? { excuseStatus: 'Verspätung', absenceReason: 'V (z)', absentTime: z.minuten ?? 0 }
    : z.art === 'E' ? { excuseStatus: 'entsch.', absenceReason: 'K', absentTime: 45 }
    : z.art === 'UE' ? { excuseStatus: 'nicht entsch.', absenceReason: 'UE', absentTime: 45 }
    : { excuseStatus: '', absenceReason: 'Abw oM', absentTime: 45 };
  return { studentId: z.studentId, date: zahl(z.datum), startTime: z.beginn, teacherIds: [77], ...basis };
}

function stundeRoh(s: MiniWelt['plan'][number]) {
  const klName = (id: number) => 'K' + id;
  const fach = s.fachId === 10 ? { id: 10, name: 'E', longname: 'Englisch' } : s.fachId === 11 ? { id: 11, name: 'M', longname: 'Mathematik' } : { id: s.fachId, name: 'LF', longname: 'Lernfeld' };
  const klassen = s.klassen ?? [s.klasseId];
  return {
    date: zahl(s.datum), startTime: s.beginn, endTime: s.ende,
    kl: klassen.map((id) => ({ id, name: klName(id) })),
    su: [fach], te: [{ id: 77, name: 'Prf' }], ro: s.raum ? [{ id: 1, name: s.raum }] : [],
    ...(s.code ? { code: s.code } : {})
  };
}

export function machSitzung(welt: MiniWelt) {
  const aufrufe = new Map<string, number>();
  const log: string[] = [];
  const zaehle = (m: string) => {
    const n = (aufrufe.get(m) ?? 0) + 1;
    aufrufe.set(m, n);
    log.push(m);
    if (welt.fehler?.methode === m && n >= (welt.fehler.ab ?? 1)) throw new Error('Simulierter Abbruch bei ' + m);
  };
  const r = async (methode: string, params: any = {}) => {
    zaehle(methode);
    if (welt.leer?.methode === methode) return [];
    if (methode === 'getCurrentSchoolyear') return { startDate: welt.vonZahl, endDate: welt.bisZahl };
    if (methode === 'getKlassen') return welt.klassen.map((k) => ({ ...k }));
    if (methode === 'getSubjects') return welt.faecher.map((f) => ({ ...f }));
    if (methode === 'getRooms') return welt.raeume.map((x) => ({ ...x }));
    if (methode === 'getHolidays') return [{ id: 1, name: 'Herbstferien', longName: 'Herbstferien', startDate: 20261012, endDate: 20261023 }];
    if (methode === 'getExamTypes') return [];
    if (methode === 'getExams') return [];
    if (methode === 'getStudents') return welt.schueler.map((s) => ({ ...s }));
    if (methode === 'getClassregEvents') return [];
    if (methode === 'getTimetable') {
      const o = params?.options ?? {};
      const el = o.element;
      const von = Number(o.startDate), bis = Number(o.endDate);
      const liste = el?.type === 1
        ? welt.plan.filter((x) => (x.klassen ?? [x.klasseId]).includes(el.id))
        : welt.plan;
      return liste.filter((x) => zahl(x.datum) >= von && zahl(x.datum) <= bis).map(stundeRoh);
    }
    if (methode === 'getTimetableWithAbsences') {
      const o = params?.options ?? {};
      const von = Number(o.startDate), bis = Number(o.endDate);
      return welt.buch.filter((z) => zahl(z.datum) >= von && zahl(z.datum) <= bis).map(buchRoh);
    }
    throw new Error('Unbekannte Abfrage: ' + methode);
  };
  const rest = async (pfad: string) => {
    zaehle('rest');
    if (pfad.startsWith('api/public/timetable/weekly/data')) return { data: { result: { data: { elementPeriods: {} } } } };
    if (pfad.startsWith('reports.do')) {
      const id = Number(/klasseId=(\d+)/.exec(pfad)?.[1]);
      if (welt.berichte && id in welt.berichte) return welt.berichte[id];
      const k = welt.klassen.find((x) => x.id === id);
      if (!k) return null;
      const ids = new Set(welt.mitglieder?.[id] ?? []);
      const kopf = 'id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich';
      const zeilen = welt.schueler.filter((s) => ids.has(Number(s.id))).map((s) => {
        const geb = s.birthDate ? `${String(s.birthDate).slice(0, 4)}-${String(s.birthDate).slice(4, 6)}-${String(s.birthDate).slice(6, 8)}` : '';
        return [s.id, s.foreName, s.longName, k.name, geb, ''].join('\t');
      });
      return [kopf, ...zeilen].join('\n');
    }
    throw new Error('Unbekannter REST-Pfad: ' + pfad);
  };
  const sitzung = {
    schule: SCHULE, benutzer: BENUTZER, person: { typ: 2, id: 77 }, rechte: 0,
    r, rest, abmelden: async () => {}
  };
  return { sitzung, aufrufe, log };
}
