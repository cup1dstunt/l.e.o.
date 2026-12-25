// Schreibtrainer (P36, E283): Aufgabe für die Schülerseite /schreiben/. Die Aufgabe steht komplett im Link hinter #,
// nichts geht an einen Server, die Texte bleiben auf dem Handy. Reine Funktionen (tests/schreibaufgabe.test.ts).

export type SchreibArt = 'pee' | 'outline' | 'mediation' | 'telefon' | 'diktogloss';
export interface Schreibaufgabe {
  id: string;
  art: SchreibArt;
  titel: string;
  these?: string; // pee: Aussage, zu der argumentiert wird
  aspekte?: string[]; // outline: wonach die Aufgabe fragt, z. B. „reasons“
  woerter?: number; // outline: Wortgrenze
  auftrag?: string; // mediation: Lage und Empfänger; telefon: wer angerufen wird (beides auf Englisch)
  quelle?: string; // mediation: deutscher Ausgangstext
  punkte?: string[]; // mediation: was ankommen muss (Selbstkontrolle)
  nachricht?: string; // telefon: Ansage, bleibt auf dem Lehrgerät und kommt nie in den Link (E286)
  audio?: { id: string; name: string; typ: string; groesse: number }; // telefon: Aufnahme oder Datei statt Computerstimme, nie im Link (E287)
  stimme?: StimmenName; // telefon: mitgelieferte Stimme (E288)
  geaendert: string;
}

// Mitgelieferte Ansagen (E288): mit Kokoro (Apache 2.0) erzeugt, liegen als Datei in static/stimmen/.
// Eine Datei passt nur zu genau ihrem Text; ändert die Lehrkraft ihn, liest wieder die Computerstimme.
const ansage = (wer: string) => `Hello, this is ${wer} from Greenfield Events. I am calling for Tom Becker about our flyers. We need to change the date on the front page from the twelfth to the nineteenth of May. Could Tom call me back before four o’clock today? My number is 030 555 0142. Thank you, bye.`;
export const STIMMEN = {
  emma: { name: 'Emma (britisch)', text: ansage('Priya Shah') },
  fable: { name: 'Fable (britisch)', text: ansage('David Shah') },
  heart: { name: 'Heart (amerikanisch)', text: ansage('Priya Shah') }
};
export type StimmenName = keyof typeof STIMMEN;

/** Adresse der mitgelieferten Datei, wenn sie zur Aufgabe passt und keine eigene Aufnahme vorgeht. */
export function mitgeliefert(a: Schreibaufgabe): string | null {
  const s = a.stimme ? STIMMEN[a.stimme] : undefined;
  return a.art === 'telefon' && !a.audio && s && a.nachricht?.trim() === s.text ? `/stimmen/${a.stimme}.mp3` : null;
}

export const LIMITS = [120, 130, 140];
export const MAX_QUELLE = 900; // damit der QR-Code noch gut lesbar ist
export const MAX_PUNKTE = 6;
export const ART_NAME: Record<SchreibArt, string> = { pee: 'Argument (Point, Explanation, Example)', outline: 'Outline', mediation: 'Mediation', telefon: 'Telefonnotiz', diktogloss: 'Diktogloss' };
/** Arten, bei denen an der Tafel etwas vorgelesen wird und der Text nie aufs Handy kommt. */
export const zumHoeren = (art: SchreibArt) => art === 'telefon' || art === 'diktogloss';

export function aufgabeFehler(a: Schreibaufgabe): string | null {
  if (!a.titel.trim()) return 'Gib der Aufgabe einen Titel.';
  if (a.art === 'pee') return a.these?.trim() ? null : 'Trag die These oder Frage ein.';
  if (a.art === 'mediation') {
    if (!a.auftrag?.trim()) return 'Beschreibe die Lage und wer die Nachricht bekommt.';
    return a.quelle?.trim() ? null : 'Trag den deutschen Ausgangstext ein.';
  }
  if (zumHoeren(a.art)) return a.nachricht?.trim() || a.audio ? null : 'Schreib die Ansage oder füge eine Aufnahme hinzu.';
  const n = (a.aspekte ?? []).filter((x) => x.trim()).length;
  return n >= 1 && n <= 3 ? null : 'Trag ein bis drei Aspekte ein, nach denen die Aufgabe fragt.';
}

/** Nur was die Schülerseite braucht, ohne Id und Datum. */
export function fuersHandy(a: Schreibaufgabe) {
  const t = a.titel.trim().slice(0, 80);
  if (a.art === 'pee') return { a: 'pee', t, th: (a.these ?? '').trim().slice(0, 300) };
  if (a.art === 'mediation') return { a: 'mediation', t, au: (a.auftrag ?? '').trim().slice(0, 300), q: (a.quelle ?? '').trim().slice(0, MAX_QUELLE), p: (a.punkte ?? []).map((x) => x.trim().slice(0, 100)).filter(Boolean).slice(0, MAX_PUNKTE) };
  if (a.art === 'telefon') return { a: 'telefon', t, au: (a.auftrag ?? '').trim().slice(0, 300) };
  if (a.art === 'diktogloss') return { a: 'diktogloss', t };
  return { a: 'outline', t, as: (a.aspekte ?? []).map((x) => x.trim().slice(0, 60)).filter(Boolean).slice(0, 3), w: a.woerter ?? 140 };
}

/** base64url von UTF-8, passend zum Lesen in static/schreiben/index.html. */
export function verpacken(a: Schreibaufgabe): string {
  const bytes = new TextEncoder().encode(JSON.stringify(fuersHandy(a)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const schreibLink = (basis: string, a: Schreibaufgabe) => `${basis}/schreiben/#${verpacken(a)}`;
