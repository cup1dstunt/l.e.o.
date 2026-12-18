// Druckbare Methodenkarten (Stationenlernen, Gruppenpuzzle, Rollenarbeit) aus der vorhandenen Methodenplanung.
// Reine Funktionen, getestet in tests/methodenkarten.test.ts. Es wird nichts erfunden: Nur Felder aus einer festen
// Positivliste (liste, auftrag, material, groesse, reihenfolge, rueckkehr) werden gelesen. Gruppenlisten, Notizen,
// Lösungen, Namen, Links und Zugangsdaten stehen nie auf einer Karte.
import type { MethodenPlan } from './typen.ts';
import { stationenLesen, methodeName } from './planungshilfe.ts';

const methodeNameKurz = (id: string) => methodeName(id);

export const BEGRIFF_METHODEN = ['sortieraufgabe', 'dreiergespraech', 'netzwerkspiel', 'strukturlegen'] as const;
export const KARTEN_METHODEN = ['stationen', 'gruppenpuzzle', 'rollen', ...BEGRIFF_METHODEN, 'partnerinterview', 'grafiz', 'placemat', 'operatoren', 'klausurreflexion'] as const;
/** Methoden, die ein ganzes A4-Blatt statt kleiner Karten drucken (eine Seite je Blatt). */
export const BLATT_METHODEN = ['grafiz', 'placemat', 'operatoren', 'klausurreflexion'] as const;
export const istBlatt = (id: string) => (BLATT_METHODEN as readonly string[]).includes(id);
/** Blätter, die auch ohne Eintrag als leeres Blatt zum Selbstausfüllen gedruckt werden. */
export const blattOhneListe = (id: string) => id === 'grafiz' || id === 'placemat' || id === 'klausurreflexion';
export type KartenMethode = (typeof KARTEN_METHODEN)[number];
export const kartenMethode = (id: string): id is KartenMethode => (KARTEN_METHODEN as readonly string[]).includes(id);

export interface Karte {
  id: string; // stabil innerhalb einer Auswahl: Position in der Planung
  art: KartenMethode;
  kopf: string; // z. B. „Station 3“, „Expertengruppe“, „Rolle“
  titel: string;
  tag?: 'Pflicht' | 'Wahl';
  dauer?: string; // „10 Min.“
  auftrag?: string;
  material?: string;
  aufgaben?: string; // Rolle: Aufgaben
  groesse?: string;
  reihenfolge?: string; // Stationen: Hinweis zur Reihenfolge
  rueckkehr?: string; // Gruppenpuzzle: Auftrag für die Stammgruppe, nur wenn hinterlegt
  schritte?: string[]; // Ablaufkarte der Begriffs- und Interviewmethoden (eigener Wortlaut, siehe ABLAUF)
  fussnote?: string; // Hinweis unter dem Blatt
  felder?: number; // Placemat: Zahl der äußeren Felder; Klausurreflexion: leere Zeilen
  impulse?: string; // Placemat: Impulse oben auf dem Blatt
  zeilen?: { a: string; b?: string }[]; // Operatoren: Operator + Bedeutung; Klausurreflexion: Aufgabenbezeichnungen
}

/** Kurzer Ablauf je Methode in eigenen Worten, angelehnt an die MEDIAN-Kartenmethoden. Wird als erste Karte angeboten. */
export const ABLAUF: Record<string, string[]> = {
  sortieraufgabe: [
    'Jede Person erhält den Stapel mit den Begriffen.',
    'Bei jedem Begriff entscheiden: Kann ich ihn anderen erklären oder noch nicht? Zwei Stapel legen: „kann ich“ und „kann ich noch nicht“.',
    'Mit dem Stapel „noch nicht“ zu einer Partnerin oder einem Partner gehen und sich die Begriffe gegenseitig erklären.',
    'In Vierergruppen wiederholen. Der Stapel „noch nicht“ soll in jeder Runde kleiner werden.'
  ],
  dreiergespraech: [
    'Dreiergruppe mit einem Stapel Begriffskarten. Rollen A, B und C festlegen.',
    'A zieht eine Karte und erklärt den Begriff eine Minute lang. B und C hören zu.',
    'B fasst das Gehörte in 30 Sekunden zusammen. C stoppt die Zeit und ergänzt, was fehlt.',
    'Die Rollen wechseln, bis alle Karten drangekommen sind.'
  ],
  partnerinterview: [
    'Zu zweit: Person A und Person B festlegen.',
    'Zuerst beantwortet jede Person die Fragen für sich auf dem eigenen Blatt.',
    'Danach fragen sich A und B abwechselnd. Die Antworten der anderen Person werden auf dem Blatt festgehalten.'
  ],
  netzwerkspiel: [
    'Dreiergruppe. Alle Begriffe liegen offen auf dem Tisch. Jede Person überlegt, welche sie erklären kann.',
    'A beginnt: Karte in die Mitte legen und erklären.',
    'Wer einen passenden Begriff hat, legt ihn daneben und erklärt, wie die beiden zusammenhängen. Die Verbindung kann gezeichnet werden.',
    'Es geht reihum weiter. Am Ende liegen alle Begriffe im Netz. Gemeinsam prüfen, ob jede Verbindung stimmt.'
  ],
  strukturlegen: [
    'Zuerst alle Begriffe lesen und einen Überblick gewinnen.',
    'Begriffe, die zusammengehören, bilden Gruppen. Jede Gruppe bekommt eine Überschrift.',
    'Begriffe und Gruppen mit Pfeilen oder Strichen verbinden und die Verbindungen kurz beschriften.',
    'Mit Rahmen, Farben oder Symbolen Wichtiges hervorheben. Mehrere Strukturen sind möglich, wichtig ist, dass die Beziehungen fachlich stimmen.'
  ]
};

export const PLACEMAT_FUSSNOTE = 'Angelehnt an die Methode Placemat (MEDIAN). Eigene Fassung.';
export const OPERATOREN_FUSSNOTE = 'Operatoren können je Fach und Lehrplan abweichen. Angelehnt an MEDIAN, eigene Fassung.';
export const REFLEXION_FUSSNOTE = 'Angelehnt an die MEDIAN-Reflexion nach Klausuren und Tests, eigene Fassung. Das Blatt bleibt bei dir.';
export const GRAFIZ_FUSSNOTE = 'Angelehnt an die Methode Grafiz (MEDIAN). Eigene Fassung.';

export interface KartenErgebnis { karten: Karte[]; hinweise: string[]; leer: boolean }

const LINK = /(?:https?:\/\/|ftp:\/\/|file:\/\/|www\.)\S+|\b(?:localhost|[\w-]+\.(?:intern|local|lan|home))\b\S*|\b\d{1,3}(?:\.\d{1,3}){3}\S*/gi;
const TRENNER = ' – '; // Leerzeichen, Gedankenstrich, Leerzeichen: „Titel – Auftrag bzw. Aufgaben“

/** Bereinigt einen Text für die Karte. Links werden entfernt, Leerraum vereinheitlicht. */
export function kartenText(roh: unknown): { text: string; linkEntfernt: boolean } {
  if (typeof roh !== 'string') return { text: '', linkEntfernt: false };
  // eslint-disable-next-line no-control-regex
  let t = roh.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '');
  const mitLink = LINK.test(t);
  LINK.lastIndex = 0;
  if (mitLink) t = t.replace(LINK, '');
  t = t.split('\n').map((z) => z.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { text: t, linkEntfernt: mitLink };
}

function teilen(zeile: string) {
  const i = zeile.indexOf(TRENNER);
  return i < 0 ? { titel: zeile.trim(), rest: '' } : { titel: zeile.slice(0, i).trim(), rest: zeile.slice(i + TRENNER.length).trim() };
}

/** Baut die Karten einer Methode in der Reihenfolge der Planung. Fehlende Angaben bleiben weg. */
export function kartenAuswahl(methode: string, plan?: Partial<MethodenPlan> | null): KartenErgebnis {
  const hinweise: string[] = [];
  if (!kartenMethode(methode) || !plan) return { karten: [], hinweise, leer: true };
  const feld = (name: string, wert: unknown) => {
    const { text, linkEntfernt } = kartenText(wert);
    if (linkEntfernt) hinweise.push(`Ein Link im Feld „${name}“ wird nicht gedruckt.`);
    return text;
  };
  const auftrag = feld('Arbeitsauftrag', plan.auftrag);
  const material = feld('Material', plan.material);
  const groesse = feld('Gruppengröße', plan.groesse);
  const rueckkehr = feld('Rückkehr in die Stammgruppe', plan.rueckkehr);
  const liste = typeof plan.liste === 'string' ? plan.liste : '';
  const karten: Karte[] = [];

  if (methode === 'stationen') {
    const frei = plan.reihenfolge === 'frei' ? 'Reihenfolge frei wählbar' : plan.reihenfolge === 'fest' ? 'Reihenfolge wie nummeriert' : undefined;
    stationenLesen(liste).forEach((st, i) => {
      const { titel, rest } = teilen(kartenText(st.titel).text);
      if (!titel) return;
      const eigen = kartenText(rest).text;
      karten.push(pur({
        id: String(karten.length), art: 'stationen', kopf: 'Station ' + (i + 1), titel,
        tag: st.wahl ? 'Wahl' : 'Pflicht', dauer: st.minuten ? st.minuten + ' Min.' : undefined,
        auftrag: [eigen, auftrag].filter(Boolean).join('\n') || undefined, material, reihenfolge: frei
      }));
    });
  } else if (methode === 'gruppenpuzzle') {
    for (const zeile of liste.split('\n')) {
      const { titel, rest } = teilen(kartenText(zeile).text);
      if (!titel) continue;
      karten.push(pur({
        id: String(karten.length), art: 'gruppenpuzzle', kopf: 'Expertengruppe', titel,
        auftrag: [kartenText(rest).text, auftrag].filter(Boolean).join('\n') || undefined, material, groesse, rueckkehr
      }));
    }
  } else if (methode === 'rollen') {
    for (const zeile of liste.split('\n')) {
      const { titel, rest } = teilen(kartenText(zeile).text);
      if (!titel) continue;
      karten.push(pur({ id: String(karten.length), art: 'rollen', kopf: 'Rolle', titel, aufgaben: kartenText(rest).text }));
    }
  } else if (methode === 'placemat') {
    // Ein Blatt, Zahl der Felder aus der Gruppengröße (2 bis 6, sonst 4). Namen bleiben leer.
    const n = Math.min(6, Math.max(2, Number(groesse.match(/\d+/)?.[0]) || 4));
    const impulse = liste.split('\n').map((z) => kartenText(z).text).filter(Boolean).join(' · ');
    karten.push({ ...pur({ id: '0', art: 'placemat', kopf: 'Placemat', titel: '', felder: n, impulse: impulse || undefined, auftrag: auftrag || undefined, fussnote: PLACEMAT_FUSSNOTE }), titel: '' });
  } else if (methode === 'operatoren') {
    const zeilen = liste.split('\n').map((z) => teilen(kartenText(z).text)).filter((z) => z.titel).map((z) => pur2({ a: z.titel, b: z.rest ? kartenText(z.rest).text : undefined }));
    if (zeilen.length) karten.push({ ...pur({ id: '0', art: 'operatoren', kopf: 'Operatoren', titel: 'Operatoren', zeilen, auftrag: auftrag || undefined, fussnote: OPERATOREN_FUSSNOTE }) });
  } else if (methode === 'klausurreflexion') {
    // Zeilen der Fehleranalyse: eigene Aufgabenbezeichnungen oder leere Zeilen
    const namen = liste.split('\n').map((z) => kartenText(z).text).filter(Boolean).slice(0, 15);
    karten.push({ ...pur({ id: '0', art: 'klausurreflexion', kopf: 'Reflexion', titel: '', zeilen: namen.length ? namen.map((a) => ({ a })) : undefined, felder: namen.length ? undefined : 6, auftrag: auftrag || undefined, fussnote: REFLEXION_FUSSNOTE }), titel: '' });
  } else if (methode === 'grafiz') {
    // Ein Blatt je Zeile; ohne Eintrag ein leeres Blatt zum Selbstausfüllen. Keine Namen, keine Inhalte der Klasse.
    const zeilen = liste.split('\n').map((z) => teilen(kartenText(z).text)).filter((z) => z.titel);
    for (const { titel, rest } of zeilen.length ? zeilen : [{ titel: '', rest: '' }]) {
      karten.push({ ...pur({ id: String(karten.length), art: 'grafiz', kopf: 'Grafiz', titel, auftrag: [kartenText(rest).text, auftrag].filter(Boolean).join('\n') || undefined, fussnote: GRAFIZ_FUSSNOTE }), titel });
    }
  } else {
    // Begriffskarten (Sortieraufgabe, Dreiergespräch, Netzwerkspiel, Strukturlegen) und Fragen (Partnerinterview)
    const frage = methode === 'partnerinterview';
    const eintraege = liste.split('\n').map((z) => teilen(kartenText(z).text)).filter((z) => z.titel);
    if (eintraege.length && ABLAUF[methode]) {
      karten.push(pur({ id: String(karten.length), art: methode, kopf: 'Ablauf', titel: methodeNameKurz(methode), schritte: ABLAUF[methode], auftrag, material, groesse }));
    }
    for (const { titel, rest } of eintraege) {
      karten.push(pur({ id: String(karten.length), art: methode, kopf: frage ? 'Frage' : 'Begriff', titel, auftrag: rest ? kartenText(rest).text : undefined }));
    }
  }
  return { karten, hinweise: [...new Set(hinweise)], leer: !karten.length };
}

function pur2<T extends Record<string, unknown>>(o: T): T {
  for (const key of Object.keys(o)) if (o[key] === undefined || o[key] === '') delete o[key];
  return o;
}

/** Leere Felder entfernen, damit nichts Leeres gedruckt wird. */
function pur(k: Karte): Karte {
  for (const key of Object.keys(k) as (keyof Karte)[]) if (k[key] === undefined || k[key] === '') delete k[key];
  return k;
}

/** Ausgewählte Karten in Planungsreihenfolge; bei Rollen mehrfach (identische Sätze, 1–10). */
export function kartenFuerDruck(karten: Karte[], gewaehlt: string[], saetze = 1): Karte[] {
  const wahl = new Set(gewaehlt);
  const n = Math.min(10, Math.max(1, Math.floor(Number(saetze)) || 1));
  const aus = karten.filter((k) => wahl.has(k.id));
  const wiederholt = aus[0]?.art === 'rollen' || aus[0]?.art === 'placemat' ? n : 1;
  const alle: Karte[] = [];
  for (let s = 0; s < wiederholt; s++) for (const k of aus) alle.push(wiederholt > 1 ? { ...k, id: k.id + '-' + (s + 1) } : k);
  return alle;
}
