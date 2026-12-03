// Rechenkern für Timer, Klausur-Uhr und Erinnerung in der Tafel-Ansicht (E183).
// Übernommen aus Konstantins Leo’clock (Repo leo-tafeluhr, uhr.js und index.html, Stand 1.2), ohne Android-Teile.
// Bewusst ohne Svelte, damit es mit `npm test` (tests/tafeluhr.test.ts) prüfbar ist.

export const TIMER_VORGABEN = [1, 3, 5, 10, 15, 20];
export const TIMER_PLUS = [1, 2, 3, 5];
/** In den letzten 30 Sekunden pulsieren Balken und Zeit leicht. */
export const KNAPP_SEK = 30;
const TIMER_MAX_SEK = 240 * 60;

export const zwei = (n: number) => (n < 10 ? '0' : '') + n;
export const mmss = (s: number) => `${Math.floor(s / 60)}:${zwei(s % 60)}`;
export function hhmm(ms: number) { const d = new Date(ms); return `${zwei(d.getHours())}:${zwei(d.getMinutes())}`; }

/** Uhrzeit lesen: „10:35“, „10.35“, „1035“ und „835“ (= 08:35). Sonst undefined. */
export function uhrzeitLesen(text: string): { h: number; m: number } | undefined {
  const s = String(text ?? '').replace(/\s/g, '');
  let m = /^(\d{1,2})[:.](\d{2})$/.exec(s);
  if (m) { const h = Number(m[1]), mi = Number(m[2]); return h <= 23 && mi <= 59 ? { h, m: mi } : undefined; }
  m = /^(\d{3,4})$/.exec(s);
  if (m) { const x = m[1], h = Number(x.slice(0, -2)), mi = Number(x.slice(-2)); return h <= 23 && mi <= 59 ? { h, m: mi } : undefined; }
  return undefined;
}
export const uhrText = (t: { h: number; m: number }) => `${zwei(t.h)}:${zwei(t.m)}`;
/** Uhrzeit am Tag von `jetzt` in ms; 0, wenn der Text keine Uhrzeit ist. */
export function heuteUm(text: string, jetzt = Date.now()): number {
  const t = uhrzeitLesen(text);
  if (!t) return 0;
  const x = new Date(jetzt); x.setHours(t.h, t.m, 0, 0);
  return x.getTime();
}

// ---- Timer ----
// Wie in Leo’clock: Plus-Minuten verlängern den laufenden oder angehaltenen Timer; war er schon bei 0, startet ein neuer.
export function timerPlus(dauer: number, rest: number, minuten: number): { dauer: number; rest: number } {
  const zusatz = Math.max(0, Math.min(Math.round(minuten * 60), TIMER_MAX_SEK - dauer));
  if (!zusatz) return { dauer, rest };
  if (rest <= 0) return { dauer: zusatz, rest: zusatz };
  return { dauer: dauer + zusatz, rest: rest + zusatz };
}
/** Der Balken füllt sich mit der Zeit (0 → 100 %). */
export const balkenProzent = (dauer: number, rest: number) => (dauer > 0 ? Math.min(100, Math.max(0, ((dauer - rest) / dauer) * 100)) : 0);
export const knapp = (laeuft: boolean, rest: number) => laeuft && rest > 0 && rest <= KNAPP_SEK;

// ---- Stoppuhr ----
export function stoppText(ms: number, zehntel = true) {
  const z = Math.floor(ms / 100) % 10, ges = Math.floor(ms / 1000), h = Math.floor(ges / 3600), m = Math.floor(ges / 60) % 60, x = ges % 60;
  const t = (h ? `${h}:${zwei(m)}` : String(m)) + ':' + zwei(x);
  return zehntel ? `${t},${z}` : t;
}

// ---- Klausur-Uhr: Einrichtung → Vor der Klausur → Arbeitszeit ----
export const HILFSMITTEL = ['Einsprachiges Wörterbuch', 'Zweisprachiges Wörterbuch', 'Textmarker', 'Lineal', 'Duden', 'Taschenrechner'];
export const HINWEISE_WAEHREND = ['Jedes Blatt mit dem Namen versehen', 'Jedes Blatt nummerieren', 'Wörter zählen am Ende', 'Nur blauer oder schwarzer Stift'];
export const KLAUSUR_DAUERN = [60, 75, 90];

export type KlausurUhr = {
  phase: 'einrichtung' | 'vor' | 'laeuft';
  dauer: number; // Bearbeitungszeit in Minuten, 0 = über Abgabezeit
  abgabeUhr: string; // „11:45“ oder leer
  beginnUhr: string; // geplanter Arbeitsbeginn, nur zur Orientierung
  abgabe: number; // ms, sobald „Arbeitsbeginn“ getippt wurde
  geraete: boolean; papier: boolean; papierZahl: number; rand: boolean;
  erlaubt: string[]; eigeneHilfsmittel: string[];
  hinweise: string[]; eigeneHinweise: string[];
  anzeige: 'digital' | 'analog';
};

export function klausurNeu(): KlausurUhr {
  return { phase: 'einrichtung', dauer: 0, abgabeUhr: '', beginnUhr: '', abgabe: 0,
    geraete: true, papier: true, papierZahl: 4, rand: true,
    erlaubt: [], eigeneHilfsmittel: [], hinweise: [], eigeneHinweise: [], anzeige: 'digital' };
}

/** Gespeicherten Stand lesen. Alte Daten (E139: nur Abgabe und Hinweise) werden übernommen.
 *  Eine Abgabe, die länger als 10 Minuten vorbei ist, gilt als alte Klausur: zurück zur Einrichtung, Auswahl bleibt. */
export function klausurLesen(roh: unknown, alt: { hinweise?: string[]; abgabe?: number } = {}, jetzt = Date.now()): KlausurUhr {
  const k = klausurNeu();
  if (roh && typeof roh === 'object') Object.assign(k, roh);
  else {
    for (const h of alt.hinweise ?? []) {
      if (!HINWEISE_WAEHREND.includes(h)) k.eigeneHinweise.push(h);
      k.hinweise.push(h);
    }
    if (alt.abgabe && alt.abgabe > jetzt - 10 * 60_000) { k.abgabe = alt.abgabe; k.phase = 'laeuft'; }
  }
  for (const f of ['erlaubt', 'eigeneHilfsmittel', 'hinweise', 'eigeneHinweise'] as const) if (!Array.isArray(k[f])) k[f] = [];
  if (k.anzeige !== 'analog') k.anzeige = 'digital';
  if (!(k.papierZahl >= 1 && k.papierZahl <= 20)) k.papierZahl = 4;
  if (k.phase === 'laeuft' && !(k.abgabe > jetzt - 10 * 60_000)) Object.assign(k, { phase: 'einrichtung', abgabe: 0, dauer: 0, abgabeUhr: '', beginnUhr: '' });
  return k;
}

/** Abgabezeitpunkt beim Tippen auf „Arbeitsbeginn“. Bei einer Bearbeitungszeit auf die volle Minute aufgerundet.
 *  0 = keine Zeit gewählt oder Abgabe schon vorbei. */
export function klausurAbgabe(k: Pick<KlausurUhr, 'dauer' | 'abgabeUhr'>, jetzt = Date.now()): number {
  let ab = 0;
  if (k.dauer > 0) ab = Math.ceil((jetzt + k.dauer * 60_000) / 60_000) * 60_000;
  else if (k.abgabeUhr) ab = heuteUm(k.abgabeUhr, jetzt);
  return ab > jetzt ? ab : 0;
}

export const dauerText = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}` : `${min} min`);

/** Restzeit groß: „1 h 05 min“, „17 min“, in den letzten 2 Minuten „1:59“, danach „Abgabe“. */
export function restText(restMs: number): string {
  const s = Math.max(0, Math.ceil(restMs / 1000));
  if (s <= 0) return 'Abgabe';
  if (s <= 120) return mmss(s);
  const min = Math.ceil(s / 60);
  return min >= 60 ? `${Math.floor(min / 60)} h ${zwei(min % 60)} min` : `${min} min`;
}

/** Bis zum geplanten Arbeitsbeginn (nur Anzeige). */
export function bisBeginn(beginnMs: number, jetzt = Date.now()): string {
  const rm = Math.ceil((beginnMs - jetzt) / 60_000);
  if (rm <= 0) return '';
  return rm >= 60 ? `${Math.floor(rm / 60)} h ${zwei(rm % 60)} min` : `${rm} min`;
}

// ---- Analoge Uhr ----
/** Winkel der Zeiger in Grad (0 = 12 Uhr). */
export function zeiger(d: Date) {
  const sek = d.getSeconds(), min = d.getMinutes() + sek / 60, std = (d.getHours() % 12) + min / 60;
  return { stunde: std * 30, minute: min * 6, sekunde: sek * 6 };
}
const punkt = (grad: number, r: number) => { const w = (grad * Math.PI) / 180; return `${(100 + r * Math.sin(w)).toFixed(2)},${(100 - r * Math.cos(w)).toFixed(2)}`; };
/** Fläche von jetzt bis zur Abgabe auf dem Zifferblatt (Radius 95, Mitte 100/100). Leer ab 12 Stunden oder nach der Abgabe. */
export function abgabeFlaeche(jetzt: number, abgabe: number): string {
  const rest = abgabe - jetzt;
  if (!abgabe || rest <= 0 || rest >= 12 * 3_600_000) return '';
  const d = new Date(jetzt);
  const a1 = ((d.getHours() % 12) * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000) / 43200 * 360;
  const span = (rest / 43_200_000) * 360;
  return `M100,100 L${punkt(a1, 95)} A95,95 0 ${span > 180 ? 1 : 0},1 ${punkt(a1 + span, 95)} Z`;
}

// ---- Erinnerung ----
// Nur für heute und nur in der Zukunft, damit am nächsten Tag bei einer anderen Lehrkraft nichts losgeht.
export type Erinnerung = { id: string; zeit: number; text: string };
export const gleicherTag = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
export function nurHeute(l: unknown, jetzt = Date.now()): Erinnerung[] {
  if (!Array.isArray(l)) return [];
  return l.filter((x): x is Erinnerung => !!x && typeof x === 'object' && (x as Erinnerung).zeit > 0 && gleicherTag((x as Erinnerung).zeit, jetzt))
    .sort((a, b) => a.zeit - b.zeit);
}
/** Zeitpunkt aus „in x min“ (volle Minute) oder einer Uhrzeit. Liefert Fehlertext statt Zeit, wenn es nicht heute in der Zukunft liegt. */
export function erinnerungZeit(eingabe: { inMin?: number; uhr?: string }, jetzt = Date.now()): { zeit: number } | { fehler: string } {
  let zeit = 0;
  if (eingabe.inMin) { const x = new Date(jetzt); x.setSeconds(0, 0); zeit = x.getTime() + eingabe.inMin * 60_000; }
  else {
    if (!uhrzeitLesen(eingabe.uhr ?? '')) return { fehler: 'Bitte eine Uhrzeit eingeben, z. B. 10:35 oder 1035.' };
    zeit = heuteUm(eingabe.uhr!, jetzt);
  }
  if (!gleicherTag(zeit, jetzt)) return { fehler: 'Diese Zeit liegt nach Mitternacht. Erinnerungen gelten nur für heute.' };
  if (zeit <= jetzt) return { fehler: 'Diese Uhrzeit ist heute schon vorbei. Erinnerungen gelten nur für denselben Tag.' };
  return { zeit };
}

// ---- Ton: sanfter Dreiklang (C5, E5, G5) statt drei scharfer Pieptöne ----
let ctx: AudioContext | undefined;
/** Beim ersten Tippen aufrufen, damit Safari/iPad den Ton später ohne Geste abspielt. */
export function tonVorbereiten() {
  try { ctx ??= new (window.AudioContext || (window as any).webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch { ctx = undefined; }
}
export function dreiklang() {
  try {
    tonVorbereiten();
    if (!ctx) return;
    const c = ctx;
    [[523.25, 0], [659.25, 0.16], [783.99, 0.32]].forEach(([f, t]) => {
      const o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + t;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.62);
      o.connect(g).connect(c.destination);
      o.start(t0); o.stop(t0 + 0.65);
    });
  } catch { /* ohne Ton */ }
}
