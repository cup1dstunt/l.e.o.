// Ferien und Feiertage für Berlin liefert L.E.O. selbst (E129, Feedback 28.11.2026), ohne IServ.
// - Gesetzliche Feiertage Berlin werden berechnet (Ostern nach Gauß), für jedes Jahr, ohne Abruf.
// - Schulferien und unterrichtsfreie Tage: eingebauter Stand (Ferienordnung Berlin bis 2029/30) und
//   einmal im Monat ein Abruf bei der OpenHolidays API (öffentlich, ohne Anmeldung). Klappt der Abruf nicht,
//   gilt der eingebaute Stand bzw. der zuletzt geholte. Liefert WebUntis eigene freie Tage der Schule, kommen sie dazu.
import type { FreieZeit } from './typen.ts';
import { isoDatum } from './hilfen.ts';

/**
 * Eingebauter Stand: Ferienordnung Berlin (Senatsverwaltung für Bildung) laut KMK-Ferienkalender.
 * Erster und letzter Ferientag, Samstage am Rand wie veröffentlicht. Bitte mit berlin.de abgleichen, wenn neue Jahre dazukommen.
 */
export const FERIEN_BERLIN: FreieZeit[] = [
  // 2025/26
  { name: 'Herbstferien', von: '2025-10-20', bis: '2025-11-01' },
  { name: 'Weihnachtsferien', von: '2025-12-22', bis: '2026-01-02' },
  { name: 'Winterferien', von: '2026-02-02', bis: '2026-02-07' },
  { name: 'Osterferien', von: '2026-03-30', bis: '2026-04-10' },
  { name: 'Unterrichtsfreier Tag', von: '2026-05-15', bis: '2026-05-15' },
  { name: 'Pfingstferien', von: '2026-05-26', bis: '2026-05-26' },
  { name: 'Sommerferien', von: '2026-07-09', bis: '2026-08-22' },
  // 2026/27
  { name: 'Herbstferien', von: '2026-10-19', bis: '2026-10-31' },
  { name: 'Weihnachtsferien', von: '2026-12-23', bis: '2027-01-02' },
  { name: 'Winterferien', von: '2027-02-01', bis: '2027-02-06' },
  { name: 'Osterferien', von: '2027-03-22', bis: '2027-04-02' },
  { name: 'Unterrichtsfreier Tag', von: '2027-05-07', bis: '2027-05-07' },
  { name: 'Pfingstferien', von: '2027-05-18', bis: '2027-05-19' },
  { name: 'Sommerferien', von: '2027-07-01', bis: '2027-08-14' },
  // 2027/28
  { name: 'Herbstferien', von: '2027-10-11', bis: '2027-10-23' },
  { name: 'Weihnachtsferien', von: '2027-12-22', bis: '2027-12-31' },
  { name: 'Winterferien', von: '2028-01-31', bis: '2028-02-05' },
  { name: 'Osterferien', von: '2028-04-10', bis: '2028-04-22' },
  { name: 'Unterrichtsfreier Tag', von: '2028-05-26', bis: '2028-05-26' },
  { name: 'Pfingstferien', von: '2028-06-01', bis: '2028-06-02' },
  { name: 'Sommerferien', von: '2028-07-01', bis: '2028-08-12' },
  // 2028/29
  { name: 'Herbstferien', von: '2028-10-02', bis: '2028-10-14' },
  { name: 'Weihnachtsferien', von: '2028-12-22', bis: '2029-01-02' },
  { name: 'Winterferien', von: '2029-01-29', bis: '2029-02-03' },
  { name: 'Unterrichtsfreier Tag', von: '2029-03-09', bis: '2029-03-09' },
  { name: 'Osterferien', von: '2029-03-26', bis: '2029-04-06' },
  { name: 'Unterrichtsfreier Tag', von: '2029-04-30', bis: '2029-04-30' },
  { name: 'Unterrichtsfreier Tag', von: '2029-05-11', bis: '2029-05-11' },
  { name: 'Pfingstferien', von: '2029-05-22', bis: '2029-05-25' },
  { name: 'Sommerferien', von: '2029-07-01', bis: '2029-08-11' },
  // 2029/30
  { name: 'Herbstferien', von: '2029-10-01', bis: '2029-10-12' },
  { name: 'Weihnachtsferien', von: '2029-12-21', bis: '2030-01-04' },
  { name: 'Winterferien', von: '2030-02-04', bis: '2030-02-09' },
  { name: 'Osterferien', von: '2030-04-15', bis: '2030-04-26' },
  { name: 'Unterrichtsfreier Tag', von: '2030-05-31', bis: '2030-05-31' },
  { name: 'Pfingstferien', von: '2030-06-07', bis: '2030-06-07' },
  { name: 'Sommerferien', von: '2030-07-04', bis: '2030-08-17' }
];
/** Letzter Tag, den der eingebaute Stand abdeckt. */
export const EINGEBAUT_BIS = '2030-08-17';

/** Ostersonntag (gregorianisch, Gauß/Meeus). */
export function ostern(jahr: number): Date {
  const a = jahr % 19, b = Math.floor(jahr / 100), c = jahr % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const monat = Math.floor((h + l - 7 * m + 114) / 31), tag = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(jahr, monat - 1, tag, 12);
}

/** Gesetzliche Feiertage in Berlin für ein Jahr (seit 2019 mit Frauentag). Einmalige Feiertage (z. B. 8. Mai 2025) fehlen. */
export function feiertageBerlin(jahr: number): FreieZeit[] {
  const o = ostern(jahr);
  const rel = (n: number) => { const t = new Date(o); t.setDate(t.getDate() + n); return isoDatum(t); };
  const fest = (mmdd: string) => `${jahr}-${mmdd}`;
  const tage: [string, string][] = [
    ['Neujahr', fest('01-01')],
    ...(jahr >= 2019 ? [['Internationaler Frauentag', fest('03-08')] as [string, string]] : []),
    ['Karfreitag', rel(-2)], ['Ostermontag', rel(1)], ['Tag der Arbeit', fest('05-01')],
    ['Christi Himmelfahrt', rel(39)], ['Pfingstmontag', rel(50)], ['Tag der Deutschen Einheit', fest('10-03')],
    ['1. Weihnachtstag', fest('12-25')], ['2. Weihnachtstag', fest('12-26')]
  ];
  return tage.map(([name, t]) => ({ name, von: t, bis: t }));
}

/** Gespeicherter Abruf (Einstellungen). */
export interface FerienAbruf { liste: FreieZeit[]; von: string; bis: string; abgerufen: string }

/** Antwort der OpenHolidays API (`/SchoolHolidays`) in freie Zeiten umwandeln. Unbrauchbares wird übersprungen. */
export function ausOpenHolidays(antwort: unknown): FreieZeit[] {
  if (!Array.isArray(antwort)) return [];
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  const out: FreieZeit[] = [];
  for (const x of antwort as any[]) {
    const von = String(x?.startDate ?? ''), bis = String(x?.endDate ?? '');
    if (!iso.test(von) || !iso.test(bis) || bis < von) continue;
    const namen = Array.isArray(x?.name) ? x.name : [];
    const name = String((namen.find((n: any) => n?.language === 'DE') ?? namen[0])?.text ?? 'Ferien').trim().slice(0, 60) || 'Ferien';
    out.push({ name, von, bis });
  }
  return out.sort((a, b) => a.von.localeCompare(b.von));
}

const ueberlappt = (a: FreieZeit, von: string, bis: string) => a.von <= bis && a.bis >= von;

/**
 * Alle freien Zeiten in Berlin im Fenster: Schulferien (Abruf, wo er reicht, sonst eingebaut), Feiertage (berechnet,
 * ohne die, die ohnehin in Ferien liegen) und freie Tage der Schule aus WebUntis, die sonst nicht vorkommen.
 */
export function freiBerlin(von: string, bis: string, abruf?: FerienAbruf, untis: FreieZeit[] = []): FreieZeit[] {
  const ausAbruf = abruf?.liste.length ? abruf.liste : [];
  // Eingebaut nur, wo der Abruf nichts sagt: nicht ganz in seinem Zeitraum und ohne Überschneidung, damit nichts doppelt erscheint
  const eingebaut = FERIEN_BERLIN.filter((f) => !ausAbruf.length
    || (!(f.von >= abruf!.von && f.bis <= abruf!.bis) && !ausAbruf.some((a) => ueberlappt(a, f.von, f.bis))));
  const ferien = [...ausAbruf, ...eingebaut].filter((f) => ueberlappt(f, von, bis));
  const inFerien = (t: string) => ferien.some((f) => t >= f.von && t <= f.bis);
  const feiertage: FreieZeit[] = [];
  for (let j = Number(von.slice(0, 4)); j <= Number(bis.slice(0, 4)); j++)
    for (const f of feiertageBerlin(j)) if (ueberlappt(f, von, bis) && !inFerien(f.von)) feiertage.push(f);
  const bekannt = [...ferien, ...feiertage];
  const zusatz = untis.filter((u) => ueberlappt(u, von, bis) && !bekannt.some((b) => u.von >= b.von && u.bis <= b.bis));
  return [...bekannt, ...zusatz].sort((a, b) => a.von.localeCompare(b.von) || a.bis.localeCompare(b.bis));
}

/** Fenster für den Abruf: ab 1. August des laufenden Schuljahres zwei Schuljahre weit. */
export function abrufFenster(heute: Date): { von: string; bis: string } {
  const j = heute.getMonth() >= 7 ? heute.getFullYear() : heute.getFullYear() - 1;
  return { von: `${j}-08-01`, bis: `${j + 2}-07-31` };
}

/** Ist ein neuer Abruf dran? Einmal im Monat, oder wenn der Abruf das Fenster nicht abdeckt. */
export function abrufFaellig(abruf: FerienAbruf | undefined, heute: Date, tage = 30): boolean {
  if (!abruf?.abgerufen) return true;
  const f = abrufFenster(heute);
  if (abruf.von > f.von || abruf.bis < f.bis) return true;
  return heute.getTime() - Date.parse(abruf.abgerufen) > tage * 864e5;
}

export const OPENHOLIDAYS = 'https://openholidaysapi.org';
export const abrufAdresse = (basis: string, von: string, bis: string) =>
  `${basis}/SchoolHolidays?countryIsoCode=DE&subdivisionCode=DE-BE&languageIsoCode=DE&validFrom=${von}&validTo=${bis}`;
