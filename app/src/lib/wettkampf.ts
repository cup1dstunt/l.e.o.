// Quiz-Wettkampf und Leserennen (Interaktiv Stufe 2 und 3, E181). Reine Funktionen, getestet in tests/wettkampf.test.ts.
// Grundsatz wie bei Mitmachen (E174): Das Gerät der Lehrkraft rechnet Punkte und Ranglisten, der Server ist nur Briefkasten.
// Die Handys sehen nie die Lösung, nur ihr eigenes Ergebnis (über die Teilnehmer-Nummer, ohne Namen). Nie eine Note.
// Fragen kommen als Text in einer einfachen Schreibweise (? Frage, + richtig, - falsch, = Wort), die auch eine KI liefern kann.
import type { LeseAufgabe, LeseWert, MitAntwort, MitFrage, MitRaum, MitRunde, MitVorlage } from './typen.ts';

export const WK_PUNKTE = 1000; // je richtiger Antwort; mit Tempo-Bonus 500 bis 1000
export const WK_SEK = [0, 10, 20, 30, 60]; // Zeit je Frage zur Auswahl, 0 = ohne Zeit
export const WK_TOP = [3, 5, 10]; // Plätze an der Tafel
export const LESE_SPERRE_S = 20; // falsche Antwort im Leserennen: so lange Pause statt Punktabzug
export const WFN = ['wahr', 'falsch', 'nicht im Text'];
export const MAX_FOLIEN = 40;
export const MAX_AUFGABEN = 30;
export const MAX_LESETEXT = 12000;

const sauber = (t: string, n: number) => t.trim().replace(/\s+/g, ' ').slice(0, n);
const nameVon = (raum: Pick<MitRaum, 'namen'>, a: Pick<MitAntwort, 'platz' | 'name' | 'wer'>) =>
  a.name ?? (a.platz >= 0 ? raum.namen[a.platz]?.name : undefined) ?? `Nr. ${a.wer}`;

// ---------- Quiz-Wettkampf ----------

/** Fragen des laufenden Wettkampfs (ein Raum kann vorher Blitzfragen oder einen anderen Wettkampf gehabt haben). */
export const wkFragen = (raum: Pick<MitRaum, 'fragen' | 'wettkampf'>) => raum.fragen.filter((f) => f.wk !== undefined && f.nr >= (raum.wettkampf?.ab ?? 0));

/** Anteil richtig einer Antwort (0 bis 1). Quizfrage: ganz oder gar nicht. */
export function anteilRichtig(f: Pick<MitFrage, 'art' | 'richtig'>, a: Pick<MitAntwort, 'wert'>): number {
  if (f.art === 'quiz') return a.wert === f.richtig ? 1 : 0;
  return 0;
}

/** Punkte einer Antwort. Mit Tempo-Bonus: sofort 1000, bei Ablauf der Zeit 500. Zeiten beide vom Server (sstart, zeit). */
export function antwortPunkte(f: Pick<MitFrage, 'art' | 'richtig' | 'sek' | 'sstart' | 'start'>, a: Pick<MitAntwort, 'wert' | 'zeit'>, tempo: boolean): number {
  const r = anteilRichtig(f, a);
  if (!r) return 0;
  let faktor = 1;
  if (tempo && f.sek) {
    const dt = (Date.parse(a.zeit) - Date.parse(f.sstart ?? f.start)) / 1000;
    faktor = 0.5 + 0.5 * Math.min(1, Math.max(0, 1 - dt / f.sek));
  }
  return Math.round(WK_PUNKTE * r * faktor);
}

export interface Platz { wer: number; name: string; punkte: number; platz: number; zuletzt: number; richtig: number }

/** Rangliste über alle Wettkampf-Fragen (bis einschließlich Frage `bisNr`). Gleiche Punkte = gleicher Platz (1, 2, 2, 4).
 *  `zuletzt`: Punkte der letzten gezählten Frage, -1 = dort keine Antwort. */
export function rangliste(raum: Pick<MitRaum, 'namen' | 'fragen' | 'wettkampf'>, bisNr = Infinity): Platz[] {
  const fragen = wkFragen(raum).filter((f) => f.nr <= bisNr);
  const letzte = fragen.at(-1);
  const tempo = !!raum.wettkampf?.tempo;
  const m = new Map<number, Platz>();
  for (const f of fragen) for (const a of f.antworten) {
    const p = m.get(a.wer) ?? { wer: a.wer, name: nameVon(raum, a), punkte: 0, platz: 0, zuletzt: -1, richtig: 0 };
    const pk = antwortPunkte(f, a, tempo);
    p.punkte += pk;
    if (pk > 0) p.richtig++;
    if (f === letzte) p.zuletzt = pk;
    m.set(a.wer, p);
  }
  const liste = [...m.values()].sort((a, b) => b.punkte - a.punkte || a.name.localeCompare(b.name, 'de'));
  liste.forEach((p, i) => { p.platz = i && liste[i - 1].punkte === p.punkte ? liste[i - 1].platz : i + 1; });
  return liste;
}

/** Größter Aufsteiger durch die letzte Frage (mindestens zwei Plätze), sonst undefined. */
export function aufsteiger(raum: Pick<MitRaum, 'namen' | 'fragen' | 'wettkampf'>): (Platz & { um: number }) | undefined {
  const wk = wkFragen(raum).filter((f) => f.ende);
  if (wk.length < 2) return undefined;
  const jetzt = rangliste(raum, wk.at(-1)!.nr);
  const vorher = new Map(rangliste(raum, wk.at(-2)!.nr).map((p) => [p.wer, p.platz]));
  let best: (Platz & { um: number }) | undefined;
  for (const p of jetzt) {
    const v = vorher.get(p.wer) ?? jetzt.length + 1;
    const um = v - p.platz;
    if (um >= 2 && p.zuletzt > 0 && (!best || um > best.um)) best = { ...p, um };
  }
  return best;
}

/** Häufigster Irrtum einer Quizfrage: die falsche Antwort mit den meisten Stimmen (mindestens 2). */
export function irrtum(f: MitFrage): { i: number; text: string; zahl: number } | undefined {
  if (f.art !== 'quiz' || !f.optionen) return undefined;
  const z = f.optionen.map(() => 0);
  for (const a of f.antworten) if (typeof a.wert === 'number' && z[a.wert] !== undefined) z[a.wert]++;
  let best: { i: number; text: string; zahl: number } | undefined;
  z.forEach((n, i) => { if (i !== f.richtig && n >= 2 && (!best || n > best.zahl)) best = { i, text: f.optionen![i], zahl: n }; });
  return best;
}

/** Was das Handy nach einer Wettkampf-Frage sieht: je Teilnehmer [wer, Punkte dieser Frage (-1 = keine Antwort), gesamt, Platz]. */
export function ergebnisFuerHandy(raum: Pick<MitRaum, 'namen' | 'fragen' | 'wettkampf'>, f: MitFrage): number[][] {
  return rangliste(raum, f.nr).slice(0, 120).map((p) => [p.wer, p.zuletzt, p.punkte, p.platz]);
}

/** Anteil richtig über den ganzen Wettkampf (für die Sammlung, ohne Namen). */
export function wettkampfAnteil(raum: Pick<MitRaum, 'fragen' | 'wettkampf'>): number | undefined {
  let n = 0, r = 0;
  for (const f of wkFragen(raum)) for (const a of f.antworten) { n++; r += anteilRichtig(f, a); }
  return n ? r / n : undefined;
}

/** Letzte Frage, wenn sie zum laufenden Wettkampf oder Leserennen gehört. */
export function wkLetzte(raum: Pick<MitRaum, 'fragen' | 'wettkampf'> | undefined): MitFrage | undefined {
  const f = raum?.fragen.at(-1);
  const wk = raum?.wettkampf;
  if (!f || !wk || f.nr < wk.ab) return undefined;
  return (wk.art === 'quiz' ? f.wk !== undefined : f.art === 'lesen') ? f : undefined;
}
/** Läuft gerade ein Wettkampf (Startseite, Frage, Auflösung oder Endstand)? Eine neue Blitzfrage beendet die Anzeige. */
export const wkAktiv = (raum: Pick<MitRaum, 'fragen' | 'wettkampf'> | undefined) => !!raum?.wettkampf && (raum.wettkampf.pos === -1 && raum.wettkampf.art === 'quiz' && (raum.fragen.at(-1)?.nr ?? 0) < raum.wettkampf.ab || !!wkLetzte(raum));

// ---------- Leserennen ----------

/** Wort vergleichbar machen: klein, ohne Satzzeichen am Rand, gerade Apostrophe, ein Leerzeichen. */
export const wortNorm = (s: string) => s.toLowerCase().normalize('NFC').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

/** Tippabstand (Levenshtein), früh abgebrochen ab `max` + 1. */
export function abstand(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let vor = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const jetzt = [i];
    let min = i;
    for (let j = 1; j <= b.length; j++) {
      jetzt[j] = Math.min(vor[j] + 1, jetzt[j - 1] + 1, vor[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      min = Math.min(min, jetzt[j]);
    }
    if (min > max) return max + 1;
    vor = jetzt;
  }
  return vor[b.length];
}

/** Wort im Text: kleine Tippfehler zählen (ab 4 Buchstaben einer, ab 8 zwei), kurze Wörter müssen genau stimmen. */
export function wortRichtig(eingabe: string, woerter: string[]): boolean {
  const e = wortNorm(eingabe);
  if (!e) return false;
  return woerter.some((w) => {
    const z = wortNorm(w);
    const tol = z.length >= 8 ? 2 : z.length >= 4 ? 1 : 0;
    return e === z || abstand(e, z, tol) <= tol;
  });
}

/** Ist diese Antwort richtig? null = noch nicht beantwortet. */
export function leseRichtig(aufg: LeseAufgabe, antwort: number | string | null | undefined): boolean | null {
  if (antwort === null || antwort === undefined || antwort === '') return null;
  if (aufg.art === 'wort') return typeof antwort === 'string' && wortRichtig(antwort, aufg.woerter ?? []);
  return antwort === aufg.richtig;
}

export interface LesePerson { wer: number; name: string; team: number; s: string; richtig: number; fehl: number; v: number; zeit: string; fertig: boolean; platz: number }
export interface LeseTeam { nr: number; name: string; anteil: number; fertig: number; mitglieder: number }

/** Team (ab 0) je Platz in der Namensliste: zufällig gemischt, gleich große Teams (Unterschied höchstens 1). */
export function teamsBilden(n: number, groesse: number, zufall: () => number = Math.random): number[] {
  const anzahl = Math.max(1, Math.ceil(n / Math.max(2, groesse)));
  const plaetze = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [plaetze[i], plaetze[j]] = [plaetze[j], plaetze[i]]; }
  const team = Array<number>(n).fill(0);
  plaetze.forEach((p, k) => { team[p] = k % anzahl; });
  return team;
}

/** Stand des Leserennens: je Person (s = r richtig, f falsch, - offen je Aufgabe), je Aufgabe, je Team.
 *  Platz: mehr richtig vorn, bei Gleichstand wer zuerst so weit war. */
export function leseStand(raum: Pick<MitRaum, 'namen'>, f: Pick<MitFrage, 'aufgaben' | 'antworten' | 'teams'>) {
  const auf = f.aufgaben ?? [];
  const personen: LesePerson[] = f.antworten.map((a) => {
    const w = a.wert as LeseWert;
    const s = auf.map((x, i) => { const r = leseRichtig(x, w.a?.[i]); return r === null ? '-' : r ? 'r' : 'f'; }).join('');
    const richtig = [...s].filter((c) => c === 'r').length;
    const fehl = (w.x ?? []).reduce((x, y) => x + y, 0);
    return { wer: a.wer, name: nameVon(raum, a), team: f.teams && a.platz >= 0 ? f.teams[a.platz] ?? -1 : -1, s, richtig, fehl, v: w.v ?? 0, zeit: a.zeit, fertig: auf.length > 0 && richtig === auf.length, platz: 0 };
  });
  personen.sort((a, b) => b.richtig - a.richtig || a.zeit.localeCompare(b.zeit) || a.name.localeCompare(b.name, 'de'));
  personen.forEach((p, i) => { p.platz = i && personen[i - 1].richtig === p.richtig && personen[i - 1].zeit === p.zeit ? personen[i - 1].platz : i + 1; });
  const aufgaben = auf.map((x, i) => {
    const geloest = personen.filter((p) => p.s[i] === 'r').length;
    const fehl = f.antworten.reduce((s, a) => s + ((a.wert as LeseWert).x?.[i] ?? 0), 0);
    return { text: x.text, geloest, anteil: personen.length ? geloest / personen.length : 0, fehl };
  });
  // schwierigste Aufgabe: die mit den wenigsten Lösungen unter denen, die schon jemand versucht hat (Fehlversuche zählen mit)
  const versucht = aufgaben.map((x, i) => ({ ...x, i })).filter((x) => x.fehl > 0 || personen.some((p) => p.s[x.i] !== '-'));
  const schwerste = versucht.length ? versucht.sort((a, b) => a.anteil - b.anteil || b.fehl - a.fehl)[0].i : undefined;
  const teamZahl = f.teams?.length ? Math.max(...f.teams) + 1 : 0;
  const teams: LeseTeam[] = Array.from({ length: teamZahl }, (_, nr) => {
    const m = personen.filter((p) => p.team === nr);
    const anteil = m.length && auf.length ? m.reduce((s, p) => s + p.richtig, 0) / (m.length * auf.length) : 0;
    return { nr, name: `Team ${nr + 1}`, anteil, fertig: m.filter((p) => p.fertig).length, mitglieder: f.teams!.filter((t) => t === nr).length };
  }).sort((a, b) => b.anteil - a.anteil || a.nr - b.nr);
  return { personen, aufgaben, schwerste, teams, fertig: personen.filter((p) => p.fertig).length };
}

/** Was die Handys im Leserennen sehen: je Teilnehmer [wer, geprüfte Fassung, Stand r/f/-, Team, Platz]. */
export function fortschrittFuerHandy(raum: Pick<MitRaum, 'namen'>, f: Pick<MitFrage, 'aufgaben' | 'antworten' | 'teams'>): (number | string)[][] {
  return leseStand(raum, f).personen.slice(0, 120).map((p) => [p.wer, p.v, p.s, p.team, p.platz]);
}

/** Aufgaben ohne Lösung für die Handys. Wahr/falsch/nicht im Text bekommt die drei Knöpfe mit. */
export const aufgabenOeffentlich = (auf: LeseAufgabe[]) => auf.map((x) => ({ t: x.text, a: x.art, ...(x.art === 'auswahl' ? { o: x.optionen } : x.art === 'wfn' ? { o: WFN } : {}) }));

/** Antwort eines Handys im Leserennen prüfen und säubern. */
export function leseWertSaeubern(n: number, roh: unknown): LeseWert | null {
  const r = roh as Partial<LeseWert> | null;
  if (!r || !Array.isArray(r.a) || r.a.length !== n || !Number.isInteger(r.v) || (r.v as number) < 0) return null;
  const a = r.a.map((x) => (x === null ? null : Number.isInteger(x) && (x as number) >= 0 && (x as number) < 6 ? (x as number) : typeof x === 'string' ? sauber(x, 40) || null : null));
  const x = Array.isArray(r.x) && r.x.length === n ? r.x.map((y) => (Number.isInteger(y) && y >= 0 ? Math.min(y, 99) : 0)) : Array<number>(n).fill(0);
  return { a, v: r.v as number, x };
}

// ---------- Text-Schreibweise (selbst tippen oder aus einer KI einfügen) ----------

const WFN_WOERTER: Record<string, number> = { wahr: 0, richtig: 0, true: 0, falsch: 1, false: 1, 'nicht im text': 2, 'not given': 2, 'not in the text': 2, 'nicht gegeben': 2 };
const zeileSauber = (z: string) => z.replace(/\*\*/g, '').replace(/^\s*(?:\d+[.)]\s*)?/, '').trim();

export interface Eingelesen { titel?: string; folien: MitVorlage[]; lesetext?: string; aufgaben: LeseAufgabe[]; fehler: string[] }

/** Text in Fragen umwandeln. Quiz: „? Frage“, darunter „+ richtig“ und „- falsch“ oder „= wahr/falsch“.
 *  Leserennen: erst der Lesetext, dann Fragen; zusätzlich „= Wort | anderes Wort“ (Wort im Text) und „= nicht im Text“. */
export function rundeAusText(text: string, art: 'quiz' | 'lesen'): Eingelesen {
  const fehler: string[] = [];
  const zeilen = text.replace(/\r/g, '').split('\n');
  let titel: string | undefined;
  const vorText: string[] = [];
  const bloecke: { frage: string; zeile: number; plus: string[]; minus: string[]; opt: { t: string; ok: boolean }[]; gleich: string[] }[] = [];
  zeilen.forEach((roh, i) => {
    const z = zeileSauber(roh);
    if (!bloecke.length && !titel && /^#\s+/.test(roh.trim())) { titel = sauber(roh.trim().slice(1), 120); return; }
    if (/^\?/.test(z)) { bloecke.push({ frage: sauber(z.slice(1), 300), zeile: i + 1, plus: [], minus: [], opt: [], gleich: [] }); return; }
    const b = bloecke.at(-1);
    if (!b) { vorText.push(roh); return; }
    if (/^[+✓]/.test(z)) b.opt.push({ t: sauber(z.slice(1), 120), ok: true });
    else if (/^[-–•✗]/.test(z)) b.opt.push({ t: sauber(z.slice(1), 120), ok: false });
    else if (/^=/.test(z)) b.gleich.push(...z.slice(1).split('|').map((x) => sauber(x, 40)).filter(Boolean));
    else if (z) b.frage = sauber(`${b.frage} ${z}`, 300); // Frage über mehrere Zeilen
  });
  const folien: MitVorlage[] = [];
  const aufgaben: LeseAufgabe[] = [];
  for (const b of bloecke) {
    const wo = `Frage in Zeile ${b.zeile}`;
    if (!b.frage) { fehler.push(`${wo}: Fragetext fehlt.`); continue; }
    const opt = b.opt.filter((o) => o.t);
    const wfn = b.gleich.length === 1 ? WFN_WOERTER[b.gleich[0].toLowerCase()] : undefined;
    if (opt.length) {
      if (b.gleich.length) { fehler.push(`${wo}: entweder Antworten mit + und - oder eine Lösung mit =, nicht beides.`); continue; }
      const richtig = opt.filter((o) => o.ok).length;
      if (opt.length < 2 || opt.length > 6) { fehler.push(`${wo}: 2 bis 6 Antworten (mit + oder -).`); continue; }
      if (richtig !== 1) { fehler.push(`${wo}: genau eine Antwort mit + markieren (jetzt ${richtig}).`); continue; }
      const o = opt.map((x) => x.t);
      if (new Set(o).size !== o.length) { fehler.push(`${wo}: zwei gleiche Antworten.`); continue; }
      const r = opt.findIndex((x) => x.ok);
      if (art === 'quiz') folien.push({ art: 'quiz', text: b.frage, optionen: o, richtig: r });
      else aufgaben.push({ art: 'auswahl', text: b.frage, optionen: o, richtig: r });
    } else if (wfn !== undefined) {
      if (art === 'quiz') {
        if (wfn === 2) { fehler.push(`${wo}: „nicht im Text“ gibt es nur im Leserennen.`); continue; }
        folien.push({ art: 'quiz', text: b.frage, optionen: ['wahr', 'falsch'], richtig: wfn });
      } else aufgaben.push({ art: 'wfn', text: b.frage, richtig: wfn });
    } else if (b.gleich.length) {
      if (art === 'quiz') { fehler.push(`${wo}: Wortantworten (= Wort) gibt es nur im Leserennen. Im Quiz Antworten mit + und - angeben.`); continue; }
      aufgaben.push({ art: 'wort', text: b.frage, woerter: [...new Set(b.gleich)].slice(0, 5) });
    } else fehler.push(`${wo}: keine Antworten. Darunter „+ richtig“ und „- falsch“ schreiben${art === 'lesen' ? ' oder „= Lösungswort“' : ''}.`);
  }
  const lesetext = art === 'lesen' ? vorText.join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_LESETEXT) : undefined;
  if (art === 'quiz' && vorText.some((z) => z.trim())) fehler.push('Text vor der ersten Frage wird im Quiz nicht verwendet (Fragen beginnen mit ?).');
  if (art === 'lesen' && !lesetext) fehler.push('Lesetext fehlt: Er steht oben, vor der ersten Frage.');
  if (!bloecke.length) fehler.push('Noch keine Frage. Jede Frage beginnt mit ? am Zeilenanfang.');
  if (folien.length > MAX_FOLIEN) fehler.push(`Höchstens ${MAX_FOLIEN} Fragen.`);
  if (aufgaben.length > MAX_AUFGABEN) fehler.push(`Höchstens ${MAX_AUFGABEN} Aufgaben.`);
  return { titel, folien: folien.slice(0, MAX_FOLIEN), lesetext, aufgaben: aufgaben.slice(0, MAX_AUFGABEN), fehler };
}

/** Runde zurück in die Text-Schreibweise (zum Bearbeiten). */
export function rundeAlsText(r: Pick<MitRunde, 'art' | 'folien' | 'lesetext' | 'aufgaben'>): string {
  const optionen = (o: string[], richtig?: number) => o.map((x, i) => `${i === richtig ? '+' : '-'} ${x}`).join('\n');
  if (r.art === 'quiz') {
    return r.folien.map((f) => f.optionen?.length === 2 && f.optionen[0] === 'wahr' && f.optionen[1] === 'falsch'
      ? `? ${f.text}\n= ${f.optionen[f.richtig ?? 0]}` : `? ${f.text}\n${optionen(f.optionen ?? [], f.richtig)}`).join('\n\n');
  }
  const auf = (r.aufgaben ?? []).map((a) => `? ${a.text}\n${a.art === 'auswahl' ? optionen(a.optionen ?? [], a.richtig) : a.art === 'wfn' ? `= ${WFN[a.richtig ?? 0]}` : `= ${(a.woerter ?? []).join(' | ')}`}`);
  return [(r.lesetext ?? '').trim(), ...auf].filter(Boolean).join('\n\n');
}

/** Bitte an eine KI zum Kopieren (L.E.O. hat keinen KI-Zugang, es gehen keine Schülerdaten hinaus). */
export function kiVorlage(art: 'quiz' | 'lesen', thema: string): string {
  const t = thema.trim() || '[Thema, Klasse und Niveau eintragen]';
  if (art === 'quiz') return `Erstelle ein Quiz mit 10 Fragen zum Thema: ${t}.
Jede Frage hat 4 Antworten, genau eine ist richtig. Die falschen Antworten sollen plausibel sein (typische Fehler).
Antworte NUR in genau dieser Schreibweise, ohne Nummern, ohne Fettdruck, ohne weiteren Text:

? Fragetext
+ richtige Antwort
- falsche Antwort
- falsche Antwort
- falsche Antwort

Für Wahr-oder-falsch-Fragen statt der Antworten eine Zeile „= wahr“ oder „= falsch“.
Zwischen zwei Fragen eine Leerzeile.`;
  return `Write an English reading text for a reading race: ${t}.
Length about 350 words, clear paragraphs, suitable for vocational school students (age 16+).
Then write 8 tasks about the text: 3 multiple choice (4 options, exactly one correct), 3 "true / false / not given", 2 "find a word in the text that means …".
Answer ONLY in exactly this format, no numbering, no bold, no extra text:

The reading text, with paragraphs.

? Multiple choice question
+ correct option
- wrong option
- wrong option
- wrong option

? Statement about the text.
= true
(or "= false" or "= not given")

? Find a word in paragraph 2 that means "to go up".
= rise | increase

Put an empty line between tasks.`;
}

/** Neue, leere Runde. */
export function neueRunde(art: 'quiz' | 'lesen', id: string, jetzt = new Date().toISOString()): MitRunde {
  return art === 'quiz'
    ? { id, art, titel: 'Neues Quiz', folien: [], sek: 20, tempo: false, knapp: true, erstellt: jetzt, geaendert: jetzt }
    : { id, art, titel: 'Neues Leserennen', folien: [], lesetext: '', aufgaben: [], lesezeit: 0, erstellt: jetzt, geaendert: jetzt };
}

/** Kurzbeschreibung für Karten und Chips. */
export function rundeKurz(r: MitRunde): string {
  if (r.art === 'quiz') return `Quiz · ${r.folien.length} Frage${r.folien.length === 1 ? '' : 'n'}${r.sek ? ` · ${r.sek} s` : ''}${r.tempo ? ' · Tempo-Bonus' : ''}`;
  const w = (r.lesetext ?? '').split(/\s+/).filter(Boolean).length;
  return `Leserennen · ${w} Wörter · ${r.aufgaben?.length ?? 0} Aufgabe${r.aufgaben?.length === 1 ? '' : 'n'}${r.team ? ` · Teams zu ${r.team}` : ''}`;
}

/** Ist die Runde spielbar? Gibt einen Grund zurück oder ''. */
export function rundeFehlt(r: MitRunde): string {
  if (r.art === 'quiz') return r.folien.length ? '' : 'Das Quiz hat noch keine Fragen.';
  if (!(r.lesetext ?? '').trim()) return 'Der Lesetext fehlt.';
  return r.aufgaben?.length ? '' : 'Das Leserennen hat noch keine Aufgaben.';
}

/** Merken, dass eine Runde gelaufen ist (neueste vorn, höchstens 10, ohne Namen). */
export function gelaufenMerken(r: MitRunde, datum: string, klasse: string, anteil: number | undefined) {
  r.gelaufen = [{ datum, klasse, ...(anteil !== undefined ? { anteil: Math.round(anteil * 100) / 100 } : {}) }, ...(r.gelaufen ?? []).filter((g) => !(g.datum === datum && g.klasse === klasse))].slice(0, 10);
}
