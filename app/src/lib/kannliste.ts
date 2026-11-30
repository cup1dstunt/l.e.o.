// Kann-Liste (Phase 5, P19, E161): „Ich kann …“-Punkte zu einer Reihe oder Klausur, Level I–III, fachlich und
// überfachlich. Schüler schätzen sich ein (vollständig / teilweise / noch nicht), nicht benotet. Idee aus dem
// MEDIAN-Methodenhandbuch, Texte selbst formuliert. Per Link läuft es wie die Selbsteinschätzung (E116): gleiche
// Server-Wege, gleiche Verschlüsselung, der Bogen hat nur die Art „kann“. Reine Funktionen, tests/kannliste.test.ts.
import type { KannAntwort, KannListe, KannPunkt, KannRunde, Kurs, Schueler } from './typen.ts';
import { fuellen } from './nachschreiben.ts';
import { linkFuer } from './selbst.ts';

export const MAX_PUNKTE = 30;
export const LEVEL = ['', 'I', 'II', 'III'] as const;
export const LEVEL_TEXT = ['', 'Grundlagen', 'Anwenden', 'Weiterdenken'] as const;
export const EINSCHAETZUNG = [
  { wert: 3 as const, text: 'vollständig' },
  { wert: 2 as const, text: 'teilweise' },
  { wert: 1 as const, text: 'noch nicht' }
];

/** Schlussfragen als Vorschlag, frei änderbar. */
export const STANDARD_FRAGEN = ['Mein größter Lernerfolg war …', 'Daran arbeite ich noch …', 'Herausfordernd fand ich …'];

export function neueKannListe(id: string, titel: string, bezug: { reiheId?: string; leistungId?: string } = {}, jetzt = new Date()): KannListe {
  return { id, titel, ...bezug, punkte: [], fragen: [...STANDARD_FRAGEN], erstellt: jetzt.toISOString() };
}

/** Text immer als „Ich kann …“: fehlt der Anfang, kommt er davor. */
export function ichKann(t: string): string {
  const x = t.trim().replace(/\s+/g, ' ');
  if (!x) return '';
  return /^ich kann\b/i.test(x) ? 'Ich kann' + x.slice(8) : `Ich kann ${x}`; // Groß- und Kleinschreibung bleibt (Nomen)
}

/** Vorschläge aus den geplanten Themen einer Reihe (Lernstoff je Block), jedes Thema einmal. */
export function vorschlaegeAusThemen(themen: string[], schon: KannPunkt[]): string[] {
  const da = new Set(schon.map((p) => p.text.toLowerCase()));
  const raus: string[] = [];
  for (const t of themen) {
    const x = t.trim();
    if (!x || raus.some((r) => r.toLowerCase().includes(x.toLowerCase()))) continue;
    const s = `Ich kann ${x} erklären`;
    if (!da.has(s.toLowerCase())) raus.push(s);
  }
  return raus.slice(0, 12);
}

// ---------- Bogen für den Server (gleicher Weg wie die Selbsteinschätzung) ----------
export interface KannBogen {
  art: 'kann';
  titel: string;
  frist: string;
  punkte: { id: string; text: string; level: 1 | 2 | 3; bereich: 'fach' | 'ueber' }[];
  fragen: string[];
  schluessel: JsonWebKey;
}

/** Bogen ohne Namen: Fach, Klasse, Titel, Punkte, Schlussfragen, öffentlicher Schlüssel. */
export function kannBogen(kurs: Pick<Kurs, 'fach' | 'klasse'>, l: KannListe, frist: string, schluessel: JsonWebKey): KannBogen {
  return {
    art: 'kann',
    titel: `${kurs.fach} · ${kurs.klasse} · ${l.titel}`.slice(0, 120),
    frist,
    punkte: l.punkte.filter((p) => p.text.trim()).map((p) => ({ id: p.id, text: p.text.trim().slice(0, 240), level: p.level, bereich: p.bereich })),
    fragen: l.fragen.map((f) => f.trim()).filter(Boolean).slice(0, 5).map((f) => f.slice(0, 200)),
    schluessel: { kty: schluessel.kty, crv: schluessel.crv, x: schluessel.x, y: schluessel.y }
  };
}

/** Antwort prüfen: nur bekannte Punkte, Werte 1–3, Antworten auf die Fragen gekürzt. */
export function kannAntwortSaeubern(roh: { kann?: Record<string, unknown>; fragen?: unknown }, punkte: string[], nFragen: number, zeit: string): KannAntwort {
  const kann: KannAntwort['kann'] = {};
  for (const id of punkte) {
    const v = roh.kann?.[id];
    if (v === 1 || v === 2 || v === 3) kann[id] = v;
  }
  const f = Array.isArray(roh.fragen) ? roh.fragen : [];
  const fragen = Array.from({ length: nFragen }, (_, i) => (typeof f[i] === 'string' ? (f[i] as string).trim().slice(0, 600) : ''));
  return { kann, fragen, zeit };
}

/** Stand der Klasse je Punkt. Namen spielen keine Rolle. */
export function klassenStand(l: KannListe) {
  const a = Object.values(l.runde?.antworten ?? {});
  return l.punkte.map((p) => {
    const w = a.map((x) => x.kann[p.id]).filter((v): v is 1 | 2 | 3 => !!v);
    const voll = w.filter((v) => v === 3).length, teil = w.filter((v) => v === 2).length, noch = w.filter((v) => v === 1).length;
    return { punkt: p, voll, teil, noch, n: w.length, schnitt: w.length ? w.reduce((s, v) => s + v, 0) / w.length : null };
  });
}

/** Punkte, bei denen mindestens ein Drittel „noch nicht“ sagt: lohnt sich zu wiederholen. */
export const wiederholen = (st: ReturnType<typeof klassenStand>) => st.filter((x) => x.n >= 3 && x.noch / x.n >= 1 / 3);

/** Antworten auf die Schlussfragen ohne Namen, gemischt (Reihenfolge nach Text, nicht nach Schüler). */
export function fragenAntworten(l: KannListe): { frage: string; antworten: string[] }[] {
  const a = Object.values(l.runde?.antworten ?? {});
  return l.fragen.map((frage, i) => ({ frage, antworten: a.map((x) => x.fragen[i] ?? '').filter(Boolean).sort((x, y) => x.localeCompare(y, 'de')) }));
}

export function rundenStandKann(r: KannRunde, schueler: string[]) {
  const mitLink = schueler.filter((id) => r.links[id]);
  return {
    gesamt: mitLink.length,
    zurueck: mitLink.filter((id) => r.antworten[id]).length,
    ohneMail: mitLink.filter((id) => !r.antworten[id] && !r.links[id].mail),
    ohneLink: schueler.filter((id) => !r.links[id])
  };
}

// ---------- Mail ----------
export const KANN_MAIL = {
  betreff: 'Kann-Liste {fach}: {titel}',
  text:
    'Hallo {vorname},\n\n' +
    'hier ist die Kann-Liste zu „{titel}“ in {fach} ({klasse}). Geh die Punkte durch und schätz ehrlich ein, was du schon kannst. Das dauert ein paar Minuten:\n\n' +
    '{link}\n\n' +
    'Das ist keine Note. Es hilft dir bei der Vorbereitung und mir zu sehen, was wir noch üben sollten. Der Link gehört nur dir und funktioniert bis {frist}.\n\n' +
    'Viele Grüße'
};

export function kannMail(l: KannListe, kurs: Pick<Kurs, 'fach' | 'klasse'>, s: Pick<Schueler, 'id' | 'vorname' | 'nachname'>, vorlage = KANN_MAIL) {
  const r = l.runde!;
  const link = r.links[s.id];
  const w: Record<string, string> = {
    vorname: s.vorname, nachname: s.nachname, fach: kurs.fach, klasse: kurs.klasse, titel: l.titel,
    frist: new Date(r.frist + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }),
    link: link ? linkFuer(r.basis, link.token) : '(kein Link)'
  };
  return { betreff: fuellen(vorlage.betreff, w), text: fuellen(vorlage.text, w) };
}
