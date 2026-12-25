// Gespräche und Ausdrucke (Phase 4, P13, E157): Notenstand zum Mitgeben und Gesprächsblatt je Schüler.
// Beide sind so gebaut, dass der Schüler sie sehen darf: keine Namen anderer, Notizen nur auf ausdrücklichen Wunsch.
// Reine Funktionen ohne Speicher, getestet in tests/gespraech.test.ts.
import type { Daten, Kurs, MitarbeitEintrag, Schueler } from './typen.ts';
import { rechne, zellSchluessel, type Ergebnis } from './rechnen.ts';
import { archivAlsKurs } from './halbjahr.ts';

export interface NotenPosten {
  name: string;
  datum?: string;
  anzeige: string; // so wie im Notenbuch: Wert, E, UE, offen, „·“
}

export interface Notenstand {
  klausuren: NotenPosten[];
  tests: NotenPosten[]; // Tests und Sonstiges, einzeln
  muendlichMonate: NotenPosten[]; // Monatsnoten
  erg: Ergebnis;
  endnote?: number;
}

const anzeige = (z: { wert?: number; status?: string } | undefined, fos: boolean) =>
  z?.status ? (z.status === 'offen' ? 'fehlt' : z.status) : z?.wert === undefined ? '·' : fos || Number.isInteger(z.wert) ? String(z.wert) : z.wert.toLocaleString('de-DE', { maximumFractionDigits: 1 });

/** Stand eines Schülers in einer Klasse, nur seine eigenen Werte. Leistungen, in denen noch niemand etwas hat, fehlen. */
export function notenstand(kurs: Kurs, sid: string): Notenstand {
  const fos = kurs.profil === 'FOS';
  const posten = (g: string) =>
    kurs.leistungen.filter((l) => l.gruppe === g && kurs.schueler.some((x) => kurs.zellen[zellSchluessel(l.id, x)])).map((l) => ({ name: l.name, datum: l.datum ?? l.monat, anzeige: anzeige(kurs.zellen[zellSchluessel(l.id, sid)], fos) }));
  return { klausuren: posten('klausuren'), tests: posten('sl'), muendlichMonate: posten('mitarbeit'), erg: rechne(kurs, sid), endnote: kurs.endnoten[sid] };
}

/** Zahl für Zettel und Mail: FOS ganze Punkte, OSZ mit einer Nachkommastelle. */
export const zahlText = (w: number | null | undefined, fos: boolean) =>
  w === null || w === undefined ? '–' : fos ? String(Math.round(w)) : w.toLocaleString('de-DE', { minimumFractionDigits: Number.isInteger(w) ? 0 : 1, maximumFractionDigits: 1 });

/** Note, die auf Zettel und Mail steht: festgelegte Endnote, sonst die vorläufige Gesamtnote. */
export function noteText(ns: Notenstand, fos: boolean): { text: string; vorlaeufig: boolean } {
  if (ns.endnote !== undefined) return { text: String(ns.endnote), vorlaeufig: false };
  return { text: zahlText(ns.erg.gesamt, fos), vorlaeufig: true };
}

/** Text des Mail-Entwurfs an die Schulmail (nichts wird gesendet, das Mailprogramm öffnet sich). */
export function notenstandMail(kurs: Kurs, s: Schueler, ns: Notenstand, mitGesamt: boolean, lehrkraft = ''): { betreff: string; text: string } {
  const fos = kurs.profil === 'FOS';
  const einheit = fos ? 'Notenpunkte' : 'Note';
  const z = (l: NotenPosten[]) => l.map((p) => `  ${p.name}: ${p.anzeige}`).join('\n');
  const n = noteText(ns, fos);
  const teile = [
    `Hallo ${s.vorname},`,
    '',
    `hier dein aktueller Notenstand in ${kurs.fach} (${kurs.klasse || kurs.name}), in ${einheit}:`,
    '',
    ns.klausuren.length ? `Klausuren:\n${z(ns.klausuren)}` : '',
    `Mündliche Leistungen (Durchschnitt): ${zahlText(ns.erg.mitarbeit, fos)}`,
    ns.tests.length ? `Tests und Sonstiges (Durchschnitt): ${zahlText(ns.erg.sl, fos)}\n${z(ns.tests)}` : '',
    mitGesamt ? `${n.vorlaeufig ? 'Vorläufige Gesamtnote' : 'Endnote'}: ${n.text}` : '',
    '',
    n.vorlaeufig ? 'Das ist ein Zwischenstand, keine Zeugnisnote.' : '',
    'Bei Fragen sprich mich gern an.',
    '',
    'Viele Grüße',
    lehrkraft
  ];
  return {
    betreff: `Notenstand ${kurs.fach} ${kurs.klasse || kurs.name}`,
    text: teile.filter((x, i, a) => x !== '' || (a[i - 1] ?? '') !== '').join('\n').trim()
  };
}

/** Häufigste Textbausteine eines Schülers im Zeitraum, mit Stufe (meistgenutzte zuerst). */
export function haeufigeBausteine(mitarbeit: MitarbeitEintrag[], kursId: string, sid: string, von: string, bis: string, n = 4): { text: string; anzahl: number; stufe: number }[] {
  const m = new Map<string, { anzahl: number; stufen: number[] }>();
  for (const e of mitarbeit) {
    if (e.kursId !== kursId || e.schuelerId !== sid) continue;
    const tag = e.zeit.slice(0, 10);
    if (tag < von || tag > bis) continue;
    for (const t of e.bausteine) {
      const x = m.get(t) ?? { anzahl: 0, stufen: [] };
      x.anzahl++;
      x.stufen.push(e.stufe);
      m.set(t, x);
    }
  }
  return [...m.entries()]
    .map(([text, x]) => ({ text, anzahl: x.anzahl, stufe: Math.round(x.stufen.reduce((a, b) => a + b, 0) / x.stufen.length) }))
    .sort((a, b) => b.anzahl - a.anzahl || a.text.localeCompare(b.text, 'de'))
    .slice(0, n);
}

/** Text der Gesprächsnotiz, die nach dem Gespräch am Schüler gespeichert wird. */
export function gespraechsNotiz(kurs: Pick<Kurs, 'fach'>, mit: string, vereinbart: string): string {
  const kopf = `Gespräch (${kurs.fach}${mit.trim() ? `, mit ${mit.trim()}` : ''})`;
  return vereinbart.trim() ? `${kopf}: ${vereinbart.trim()}` : `${kopf} geführt.`;
}

/** Abschnitte des Gesprächsblatts, je mit Schalter. Notizen sind aus, weil der Schüler das Blatt sieht. */
export const ABSCHNITTE = [
  { id: 'noten', name: 'Notenstand', an: true },
  { id: 'verlauf', name: 'Leistungen einzeln', an: true },
  { id: 'muendlich', name: 'Mündlich', an: true },
  { id: 'fehlzeiten', name: 'Fehlzeiten', an: true },
  { id: 'verspaetung', name: 'Verspätungen', an: true },
  { id: 'hausaufgaben', name: 'Hausaufgaben', an: true },
  { id: 'notizen', name: 'Meine Notizen', an: false }
] as const;
export type AbschnittId = (typeof ABSCHNITTE)[number]['id'];

/** Gespräche dieses Schülers aus den Notizen (für „zuletzt gesprochen am …“). */
export const fruehereGespraeche = (d: Pick<Daten, 'notizen'>, sid: string) =>
  d.notizen.filter((x) => x.schuelerId === sid && x.text.startsWith('Gespräch (')).sort((a, b) => b.datum.localeCompare(a.datum));

// Formulierungsvorschlag (PB10): rein auf dem Gerät aus den eigenen Textbausteinen, ohne KI-Dienst.
// Die Bausteine bleiben wörtlich stehen (Aufzählung statt umgebauter Sätze, damit auch eigene Bausteine passen).
const NAECHSTER_SCHRITT: Record<string, string> = {
  'Beteiligung': 'in jeder Stunde mindestens einmal von selbst melden.',
  'Qualität der Beiträge': 'Beiträge mit einem „weil“ begründen.',
  'Fachsprache und Verstehen': 'je Stunde zwei Fachbegriffe aktiv verwenden.',
  'Arbeitsverhalten': 'bei Arbeitsaufträgen sofort beginnen und das Material bereitlegen.',
  'Zusammenarbeit': 'in der Gruppe eine feste Aufgabe übernehmen.',
  'Hausaufgaben': 'Hausaufgaben vollständig mitbringen.'
};

export function formulierung(
  haeufig: { text: string; stufe: number }[],
  alle: { text: string; kriterium?: string }[],
  fach: string
): string {
  if (!haeufig.length) return '';
  const gut = haeufig.filter((x) => x.stufe <= 2).map((x) => x.text).slice(0, 3);
  const offen = haeufig.filter((x) => x.stufe >= 3).map((x) => x.text).slice(0, 3);
  const schritt = offen.map((t) => NAECHSTER_SCHRITT[alle.find((b) => b.text === t)?.kriterium ?? '']).find(Boolean);
  return [
    `Rückmeldung mündliche Leistungen${fach ? ` (${fach})` : ''}`,
    gut.length ? `Das läuft gut: ${gut.join('; ')}.` : '',
    offen.length ? `Daran lohnt es sich zu arbeiten: ${offen.join('; ')}.` : '',
    schritt ? `Nächster Schritt: ${schritt}` : ''
  ].filter(Boolean).join('\n');
}

// Halbjahresvergleich im Gesprächsblatt (BD5): die Note derselben Person im zuletzt abgeschlossenen Halbjahr
export function noteDavor(kurs: Kurs, sid: string): { halbjahr: string; wert: number; festgelegt: boolean } | null {
  const a = kurs.halbjahre?.[0];
  if (!a || a.profil !== kurs.profil || !a.schueler.includes(sid)) return null;
  const fest = a.endnoten[sid];
  if (fest !== undefined) return { halbjahr: a.name, wert: fest, festgelegt: true };
  const wert = rechne(archivAlsKurs(kurs, a), sid).gesamt;
  return wert === null ? null : { halbjahr: a.name, wert, festgelegt: false };
}
