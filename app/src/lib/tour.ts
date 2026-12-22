// Einführungstour (P16, E198): kurzer Rundgang durch L.E.O. beim ersten Start und jederzeit unter Mehr.
// Hier nur die Schritte und das Weiterschalten, ohne Svelte, damit testbar. Anzeige: ui/Tour.svelte.
import type { ModulId } from './module.ts';

export interface TourSchritt {
  id: string;
  titel: string;
  text: string;
  /** Seite, auf der der Schritt spielt */
  pfad: string;
  /** CSS-Auswahl des Elements, das hervorgehoben wird; fehlt = Hinweis in der Mitte */
  ziel?: string;
  /** nur zeigen, wenn dieses Modul an ist */
  modul?: ModulId;
  /** Schritt überspringen, wenn das Ziel auf diesem Gerät fehlt (z. B. Tafel in der Handy-Leiste) */
  nurMitZiel?: boolean;
}

export const TOUR: TourSchritt[] = [
  { id: 'start', pfad: '/', titel: 'Willkommen bei L.E.O.',
    text: 'In zwei Minuten siehst du, wo was ist. Beenden kannst du jederzeit, den Rundgang gibt es unter Mehr wieder.' },
  { id: 'jetzt', pfad: '/', ziel: '[data-tour="jetzt"]', nurMitZiel: true, titel: 'Jetzt',
    text: 'Hier steht die laufende oder die nächste Stunde mit Stand, Hausaufgabe und Planung. Ein Tipp auf die Kachel öffnet nach dem Rundgang die Live-Stunde.' },
  { id: 'erledigen', pfad: '/', ziel: '[data-tour="erledigen"]', nurMitZiel: true, titel: 'Zu erledigen',
    text: 'Was heute dran ist, das Dringende oben: fehlender Stand, Klassenbuch, Klausuren zur Rückgabe, Frühwarnungen. Mit ✓ abhaken, mit × ausblenden.' },
  { id: 'notiz', pfad: '/', ziel: '.schnellknopf', nurMitZiel: true, titel: 'Schnellnotiz',
    text: 'Dir fällt etwas ein? Hier festhalten. Steht ein Name im Text, landet die Notiz beim Schüler, sonst auf Heute zum späteren Zuordnen.' },
  { id: 'klassen', pfad: '/', ziel: 'nav a[href="/klassen"]', titel: 'Klassen und Notenbuch',
    text: 'Je Klasse: Stunde, Noten, Sitzplan und Planung. Das Notenbuch rechnet nach der Schulvorgabe und zeigt zu jeder Note den Rechenweg.' },
  { id: 'planung', pfad: '/', ziel: 'nav a[href^="/planung"]', nurMitZiel: true, titel: 'Planung',
    text: 'Die Woche aller Klassen mit dem Stand der Vorbereitung, je Stunde ein Stundenblatt, das Halbjahr als Zeitstrahl, deine Reihen und unter „Interaktiver Unterricht“ alles zum Mitmachen: vorbereiten, an eine Stunde hängen, in der Live-Stunde mit einem Tipp starten.' },
  { id: 'tafel', pfad: '/', ziel: 'nav a[href="/tafel"]', nurMitZiel: true, titel: 'Tafel',
    text: 'Für den Beamer: Timer, Zufall, Klausur-Uhr und PDF mit Stift. Beim Beenden wählst du, wo es weitergeht. Notenbuch und Mündlich nur öffnen, wenn die Tafel nicht gespiegelt wird.' },
  { id: 'suche', pfad: '/', ziel: 'nav button[aria-label^="Suchen"]', titel: 'Suche',
    text: 'Schüler, Klassen und Seiten finden, auch die Schülerkarte mit Gesamtnote, Fehlzeiten und Notizen. Du kannst auch eine Tätigkeit eintippen, zum Beispiel „quiz erstellen“ oder „sitzplan ändern“. Am PC geht es auch mit Strg+K.' },
  { id: 'mehr', pfad: '/', ziel: 'nav a[href="/mehr"]', titel: 'Mehr',
    text: 'Module ein- und ausschalten, WebUntis, Sicherung und dein Passwort. Hier findest du auch diesen Rundgang wieder.' },
  { id: 'daneben', pfad: '/', titel: 'Ein Tipp zum Schluss',
    text: 'Aufgeklappte Kacheln und Fenster schließen, wenn du daneben tippst. Das gilt überall in L.E.O., auch hier im Rundgang.' }
];

/** Schritte für die eingeschalteten Module. */
export function tourSchritte(istAn: (m: ModulId) => boolean, alle: TourSchritt[] = TOUR): TourSchritt[] {
  return alle.filter((s) => !s.modul || istAn(s.modul));
}

/**
 * Nächster anzeigbarer Schritt ab `von` in Richtung `schritt` (+1 / -1). Schritte mit `nurMitZiel`, deren Ziel fehlt,
 * werden übersprungen. Gibt -1 zurück, wenn es in dieser Richtung keinen mehr gibt.
 */
export function weiter(schritte: TourSchritt[], von: number, schritt: 1 | -1, da: (ziel: string) => boolean): number {
  for (let i = von + schritt; i >= 0 && i < schritte.length; i += schritt) {
    const s = schritte[i];
    if (!s.nurMitZiel || !s.ziel || da(s.ziel)) return i;
  }
  return -1;
}

/** Tipp auf die hervorgehobene Stelle? Dann geht der Rundgang weiter, statt zu enden (E257). */
export const imZiel = (ziel: { top: number; left: number; width: number; height: number } | null, x: number, y: number) =>
  !!ziel && x >= ziel.left && x <= ziel.left + ziel.width && y >= ziel.top && y <= ziel.top + ziel.height;

/** Lage der Sprechblase: unter dem Ziel, wenn dort Platz ist, sonst darüber; waagerecht im Bild gehalten. */
export function blasenLage(ziel: { top: number; left: number; width: number; height: number } | null, blase: { width: number; height: number }, bild: { width: number; height: number }, rand = 12): { top: number; left: number } {
  if (!ziel) return { top: Math.max(rand, (bild.height - blase.height) / 2), left: Math.max(rand, (bild.width - blase.width) / 2) };
  const unten = ziel.top + ziel.height + rand;
  const oben = ziel.top - blase.height - rand;
  let top = unten + blase.height <= bild.height - rand ? unten : oben >= rand ? oben : Math.max(rand, bild.height - blase.height - rand);
  // Steht das Ziel links (Seitenleiste), Blase daneben statt darunter
  if (ziel.left + ziel.width + rand + blase.width <= bild.width - rand && ziel.width < 140 && ziel.height < 140 && ziel.top + ziel.height < bild.height - 100) {
    return { top: Math.min(Math.max(rand, ziel.top + ziel.height / 2 - blase.height / 2), bild.height - blase.height - rand), left: ziel.left + ziel.width + rand };
  }
  const left = Math.min(Math.max(rand, ziel.left + ziel.width / 2 - blase.width / 2), bild.width - blase.width - rand);
  return { top, left };
}
