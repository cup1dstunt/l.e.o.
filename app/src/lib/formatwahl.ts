import { MIT_HILFE } from './mithilfe.ts';
import { METHODEN } from './planungshilfe.ts';
import type { MitArt } from './typen.ts';

export const auswahl = {
  Ziel: ['Einstieg', 'Wissenscheck', 'Diskussion', 'Erarbeitung', 'Übung', 'Abschluss'],
  Zeit: ['bis 5 Min.', 'bis 10 Min.', 'länger'],
  Geräte: ['mit Handys', 'ohne Handys'],
  Sozialform: ['Einzeln', 'Zu zweit', 'Gruppe', 'Plenum']
};
export type Kriterien = Record<keyof typeof auswahl, string>;
export const leer: Kriterien = { Ziel: '', Zeit: '', Geräte: '', Sozialform: '' };

const ziele: Record<string, string[]> = {
  Einstieg: ['umfrage','janein','skala','wortwolke','schaetzen','bildpunkt','mindmap','budget','themen'],
  Wissenscheck: ['quiz','wettkampf','mehrfach','schaetzen','reihenfolge','zuordnen','ampel','luecken','janein','lesen'],
  Diskussion: ['fragen','linie','tps','argumente','rollen','umfrage','interview','galerie'],
  Erarbeitung: ['galerie','karten','tps','werkstatt','belege','daten','graph','zufall','infogap','interview','mindmap','themen','bildpunkt','escape','lesen'],
  Übung: ['duell','escape','reihenfolge','zuordnen','graph','luecken','rollen','infogap','fehler','wettkampf','quiz','lesen'],
  Abschluss: ['feedback','peer','frei','fragen','ampel','skala','wortwolke','budget','galerie']
};
export function sozialform(art: string) {
  if (['tps','duell','interview','infogap','peer'].includes(art)) return 'Zu zweit';
  if (['galerie','rollen','escape'].includes(art)) return 'Gruppe';
  if (['mindmap','linie','argumente','themen','fragen','wortwolke','daten'].includes(art)) return 'Plenum';
  return 'Einzeln';
}
function zeitPasst(zeit: string, minuten: number) {
  if (!zeit) return true;
  return zeit === 'länger' ? minuten > 10 : minuten <= (zeit === 'bis 5 Min.' ? 5 : 10);
}
export function passend(art: string, f: Kriterien) {
  const dauer = MIT_HILFE[art as MitArt]?.dauer;
  const max = Number(dauer?.match(/\d+/g)?.at(-1));
  return f.Geräte !== 'ohne Handys' && (!f.Ziel || ziele[f.Ziel]?.includes(art))
    && zeitPasst(f.Zeit, max) && (!f.Sozialform || sozialform(art) === f.Sozialform);
}

// Richtwerte für einen einzelnen Durchgang der Methoden, ohne Vorbereitung.
const analog: Record<string, [number, string, string, string?]> = {
  sprechen: [5,'Plenum','Übung Einstieg'],
  'vier-ecken': [5,'Plenum','Einstieg Diskussion','Wählen ab 16? Wählt eine Ecke von „klar dafür“ bis „klar dagegen“ und begründet eure Wahl.'],
  'think-pair-share': [5,'Zu zweit','Einstieg Erarbeitung','Was senkt den Nettolohn? Denkt allein nach, vergleicht zu zweit und stellt eine Antwort vor.'],
  'speed-dating': [5,'Zu zweit','Einstieg Übung Diskussion'],
  gruppenpuzzle: [30,'Gruppe','Erarbeitung'], placemat: [15,'Gruppe','Erarbeitung'],
  lerntempoduett: [15,'Zu zweit','Übung'], stationen: [30,'Gruppe','Übung'],
  lerntheke: [20,'Einzeln','Übung'], rollen: [20,'Gruppe','Erarbeitung'],
  fishbowl: [20,'Plenum','Diskussion'], kugellager: [10,'Zu zweit','Diskussion'],
  'world-cafe': [30,'Gruppe','Diskussion'], 'gallery-walk': [15,'Plenum','Abschluss'],
  gruppenrallye: [15,'Gruppe','Übung'], debatte: [20,'Plenum','Diskussion'],
  mystery: [20,'Gruppe','Erarbeitung'], schreibgespraech: [10,'Gruppe','Diskussion'],
  kartenabfrage: [5,'Plenum','Einstieg Abschluss'], sortieraufgabe: [10,'Gruppe','Übung'],
  dreiergespraech: [10,'Gruppe','Diskussion'], partnerinterview: [10,'Zu zweit','Erarbeitung'],
  netzwerkspiel: [10,'Plenum','Wissenscheck'], strukturlegen: [10,'Gruppe','Abschluss']
};
export function ohneHandys(f: Kriterien) {
  if (f.Geräte !== 'ohne Handys') return [];
  const methoden = [...METHODEN.filter(m => m.art === 'methode'),
    { id: 'sprechen', name: 'Sprechkarten „60 Sekunden“', kurz: 'Karte ziehen, Uhr läuft.' }];
  return methoden.flatMap(m => {
    if (!analog[m.id]) return [];
    const [min, form, ziel, text] = analog[m.id];
    if (!zeitPasst(f.Zeit, min) || (f.Sozialform && f.Sozialform !== form) || (f.Ziel && !ziel.split(' ').includes(f.Ziel))) return [];
    return [{ ...m, min, form, text: text || m.kurz }];
  });
}
