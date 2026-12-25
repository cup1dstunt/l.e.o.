// Probelauf (P29 M4, E230): Ein Mitmach-Element auf diesem Gerät ausprobieren, bevor die Klasse es sieht. Ein Probe-Raum
// im Arbeitsspeicher im selben Format wie MitRaum, fortgeschrieben von reinen Funktionen. Kein Netz, kein speichern(),
// keine Änderung an den Daten. Ausgewertet wird ausschließlich mit den Funktionen aus mitmachen.ts (Tafel wie im Unterricht).
import { GRAPH_TYPEN, ziehe } from '../../static/e/mathe.js';
import { antwortEinsortieren, frageOeffentlich, mischen, optionen, wertSaeubern, FEEDBACK_KRITERIEN } from './mitmachen.ts';
import { frageGueltig } from './mitvorbereiten.ts';
import { teamsBilden } from './wettkampf.ts';
import type { LeseAufgabe, LeseWert, MitFrage, MitRaum, MitRunde, MitVorlage, MitWert } from './typen.ts';

export const PROBE_KLASSE = 25; // „Klasse füllen“
export const ICH = 1000; // Teilnehmer-Nummer des eigenen Handy-Rahmens
export const HANDY_WER = 2000; // Teilnehmer-Nummern echter Handys im Probelauf (getrennt von den eingespielten)

/** Fester Wortvorrat für Wortwolke, Freitext, Fragenbox und Galerie (deutsch, neutral). */
export const WORTVORRAT = ['Reisen', 'Stadt', 'Natur', 'Strand', 'Kultur', 'Essen', 'Geld', 'Arbeit', 'Freizeit', 'Umwelt', 'Zukunft', 'Familie', 'Sport', 'Musik', 'Schule'];
export const SAETZE = ['Ich finde das wichtig.', 'Das sehe ich anders.', 'Kommt darauf an.', 'Gute Frage, ich bin unsicher.', 'Mehr Beispiele wären hilfreich.', 'Das hat mir geholfen.'];

/** Kleiner Zufall mit fester Saat (mulberry32), damit Tests gleiche Ergebnisse liefern. */
export function zufallMit(saat: number): () => number {
  let a = saat >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Probe {
  raum: MitRaum;
  vorlagen: MitVorlage[];
  pos: number; // Index der zuletzt gestellten Vorlage, -1 = noch keine
  wer: number; // nächste Probe-Teilnehmer-Nummer
  zufall: () => number;
  titel: string;
}

/** Kann dieses Element im Probelauf mit Tafel und Handy laufen? Fragenfolgen und Leserennen (E255). Das Quiz hat sein eigenes Probespiel. */
export const probeFaehig = (r: Pick<MitRunde, 'art'>) => r.art === 'folge' || r.art === 'lesen';

/** Gibt es zu diesem Leserennen etwas zu spielen (Text und mindestens eine Aufgabe)? */
export const leseSpielbar = (r: Pick<MitRunde, 'lesetext' | 'aufgaben'>) => !!r.lesetext?.trim() && !!r.aufgaben?.length;

/** Probe-Raum anlegen. Ungültige Fragen werden übersprungen (wie in der Stunde: dort würde der Start abbrechen). */
export function probeAnlegen(r: Pick<MitRunde, 'titel' | 'folien'> & Partial<Pick<MitRunde, 'art' | 'lesetext' | 'aufgaben' | 'lesezeit' | 'team'>>, saat = 1, jetzt = new Date()): Probe {
  const raum: MitRaum = { id: 'probe', token: 'probe', code: '000000', basis: '', anonym: true, namen: [], erstellt: jetzt.toISOString(), fragen: [] };
  const zufall = zufallMit(saat);
  if (r.art === 'lesen') {
    // Leserennen (E255): eine einzige „Frage“ mit Text und Aufgaben, so wie mitlauf.rundeStarten sie stellt. Mit Teams bekommen die
    // Probe-Personen Namen (Probe 1 … 25, dazu „Du“), sonst bleibt der Raum anonym.
    const vorlagen: MitVorlage[] = [];
    if (leseSpielbar(r)) {
      const v: MitVorlage = { art: 'lesen', text: r.titel.slice(0, 300), lesetext: r.lesetext ?? '', aufgaben: structuredClone(r.aufgaben ?? []), ...(r.lesezeit ? { lesezeit: r.lesezeit } : {}) };
      if (r.team && r.team >= 2) {
        raum.anonym = false;
        raum.namen = [...Array.from({ length: PROBE_KLASSE }, (_, i) => ({ sid: 'p' + (i + 1), name: `Probe ${i + 1}` })), { sid: 'du', name: 'Du' }];
        v.teams = teamsBilden(raum.namen.length, r.team, zufall);
      }
      vorlagen.push(v);
    }
    raum.wettkampf = { rundeId: 'probe', art: 'lesen', titel: r.titel, folien: [], pos: 0, ab: 1, sek: 0, tempo: false, knapp: true, top: 5, klasse: 'Probe', datum: jetzt.toISOString().slice(0, 10) };
    return { raum, vorlagen, pos: -1, wer: 1, zufall, titel: r.titel };
  }
  const vorlagen = r.folien.map((v) => frageGueltig(structuredClone(v))).filter((v): v is MitVorlage => typeof v !== 'string');
  return { raum, vorlagen, pos: -1, wer: 1, zufall, titel: r.titel };
}

/** Platz in der Namensliste des Probe-Raums (nur mit Teams): eingespielte Personen vorn, „Du“ am Ende, echte Handys ohne Platz. */
export const probePlatz = (p: Pick<Probe, 'raum'>, wer: number) => (!p.raum.namen.length ? -1 : wer === ICH ? p.raum.namen.length - 1 : wer >= 1 && wer <= PROBE_KLASSE ? wer - 1 : -1);

export const aktuelleFrage = (p: Probe): MitFrage | undefined => p.raum.fragen.at(-1);
export const offen = (p: Probe) => { const f = aktuelleFrage(p); return !!f && !f.ende; };
export const amEnde = (p: Probe) => p.pos + 1 >= p.vorlagen.length;

/** Nächste Frage stellen (die offene wird geschlossen). false, wenn keine mehr da ist. */
export function probeWeiter(p: Probe, jetzt = new Date()): boolean {
  if (amEnde(p)) { probeZeitAb(p, jetzt); return false; }
  probeZeitAb(p, jetzt);
  p.pos++;
  const f: MitFrage = { ...structuredClone(p.vorlagen[p.pos]), nr: p.pos + 1, start: jetzt.toISOString(), antworten: [] };
  if (f.karten) { f.verteilt = true; f.los = true; f.gewendet = true; f.nachgefasst = true; } // E281: im Probelauf läuft das Gespräch gleich, samt Wendung
  p.raum.fragen.push(f);
  return true;
}

/** „Zeit abgelaufen“: Frage schließen; wo es richtig gibt, die Auflösung zeigen. */
export function probeZeitAb(p: Probe, jetzt = new Date()) {
  const f = aktuelleFrage(p);
  if (!f || f.ende) return;
  f.ende = jetzt.toISOString();
  if (['mindmap','argumente','tps','interview','peer','werkstatt'].includes(f.art) && !p.raum.privat) for (const a of f.antworten) a.ok = true; // nur im lokalen Probelauf
  if (f.art === 'belege' || f.art === 'karten' || f.karten || gibtRichtig(f)) f.aufgeloest = true;
}

/** Gibt es bei dieser Frage ein Richtig? (für „alle richtig“) */
export function gibtRichtig(f: Pick<MitFrage, 'art' | 'richtig' | 'loesung' | 'optionen'> & Partial<Pick<MitFrage, 'aufgaben'>>): boolean {
  if (f.art==='duell' || f.art==='escape') return true;
  if (f.art === 'lesen') return !!f.aufgaben?.length;
  if (f.art === 'fehler') return true;
  if (f.art === 'belege') return !!f.loesung?.length;
  if (f.art === 'luecken' || f.art === 'mehrfach') return true;
  if (f.art === 'graph') return true;
  if (f.art === 'quiz' || f.art === 'schaetzen') return f.richtig !== undefined;
  if (f.art === 'reihenfolge') return (f.optionen?.length ?? 0) > 1;
  if (f.art === 'zuordnen') return !!f.loesung?.length;
  return false;
}

/** Richtige Antwort so, wie ein Handy sie schicken würde (Reihenfolge und Zuordnen in Handy-Reihenfolge `misch`). */
export function richtigerWert(f: MitFrage): MitWert | undefined {
  const n = f.optionen?.length ?? 0;
  if (f.art === 'graph') return f.graph ? [...f.graph.ziel] : undefined;
  if (f.art === 'lesen') {
    const a = (f.aufgaben ?? []).map((x): number | string | null => (x.art === 'wort' ? x.woerter?.[0] ?? null : x.richtig ?? null));
    return { a, v: 1, x: a.map(() => 0) };
  }
  if (f.art==='duell' || f.art==='escape') {
    const w = (f.antwortenSoll ?? []).map(x=>x.split('|')[0].trim());
    return f.art==='duell' ? [...w,...w] : w;
  }
  if (f.art === 'luecken') return f.luecken?.map(x => x.split('|')[0].trim());
  if (f.art === 'fehler') return f.korrekturen;
  if (f.art === 'belege' || f.art === 'mehrfach') return f.loesung;
  const m = f.misch ?? Array.from({ length: n }, (_, i) => i);
  if (f.art === 'quiz' || f.art === 'schaetzen') return f.richtig;
  if (f.art === 'reihenfolge') return Array.from({ length: n }, (_, pos) => m.indexOf(pos));
  if (f.art === 'zuordnen') return m.map((j) => f.loesung?.[j] ?? 0);
  return undefined;
}

/** Leserennen: eine Person ist irgendwo im Text. Je Aufgabe richtig, falsch (mit Fehlversuchen) oder noch offen. */
function leseZufall(auf: LeseAufgabe[], z: () => number): LeseWert {
  const x = auf.map(() => 0);
  const a = auf.map((g, i): number | string | null => {
    const r = z();
    if (r < 0.55) return g.art === 'wort' ? g.woerter?.[0] ?? null : g.richtig ?? null;
    if (r < 0.7) { x[i] = 1 + Math.floor(z() * 2); return null; } // falsch versucht, wartet auf den nächsten Versuch
    if (r < 0.8) { x[i] = 1; return g.art === 'wort' ? 'xyz' : ((g.richtig ?? 0) + 1) % Math.max(2, g.art === 'wfn' ? 3 : g.optionen?.length ?? 2); }
    return null;
  });
  return { a, v: 1 + Math.floor(z() * 3), x };
}

/** Zufällige, gültige Antwort je Art. */
export function zufallsWert(f: MitFrage, z: () => number): MitWert | undefined {
  const zahl = (n: number) => Math.floor(z() * n);
  const n = f.optionen?.length ?? 0;
  switch (f.art) {
    case 'lesen': return leseZufall(f.aufgaben ?? [], z);
    case 'zufall': return ziehe(f.zufall!.typ, f.zufall!.wuerfe, z).anzahl;
    case 'daten': return 10 + zahl(8) * 5;
    case 'graph': {
      // etwa jede zweite Probe-Antwort trifft, die anderen liegen bei einem Regler daneben
      const g = f.graph!, p = [...g.ziel];
      if (z() < 0.5) { const i = zahl(p.length), r = GRAPH_TYPEN[g.typ].regler[i]; p[i] = p[i] + r.step <= r.max ? p[i] + r.step : p[i] - r.step; }
      return p;
    }
    case 'infogap': return SAETZE[zahl(SAETZE.length)];
    case 'rollen': return { p: (f.karten?.find((k) => k.beobachter)?.punkte ?? []).flatMap((_, i) => (z() < .6 ? [i] : [])), t: SAETZE[zahl(SAETZE.length)] };
    case 'bildpunkt': return [zahl(1001),zahl(1001)];
    case 'mindmap': return Array.from({length:n},()=>WORTVORRAT[zahl(WORTVORRAT.length)]);
    case 'escape': return richtigerWert(f);
    case 'duell': return (richtigerWert(f) as string[]).map(x=>z()<.65?x:'…');
    case 'belege': return [zahl(n)];
    case 'fehler': return f.korrekturen;
    case 'tps': case 'werkstatt': return SAETZE[zahl(SAETZE.length)];
    case 'peer': case 'interview': return Array.from({length: n * (f.art === 'interview' ? 2 : 1)}, () => SAETZE[zahl(SAETZE.length)]);
    case 'argumente': return z() < .5 ? ['Pro','Flexible Wege sparen Zeit.', 'Ein Pendelweg entfällt.'] : ['Contra','Der persönliche Austausch fehlt.', 'Rückfragen dauern länger.'];
    case 'karten': return Array.from({length:n}, () => zahl(f.kategorien?.length ?? 1));
    case 'mehrfach': return z() < .5 ? f.loesung : [zahl(n)];
    case 'luecken': return f.luecken?.map(x => z() < .65 ? x.split('|')[0].trim() : '…');
    case 'budget': {
      const verteilung = Array<number>(n).fill(0);
      for (let i = 0; i < (f.budget ?? 0); i++) verteilung[zahl(n)]++;
      return verteilung;
    }
    case 'umfrage': case 'quiz': case 'janein': case 'skala': case 'ampel': case 'themen': {
      const k = optionen(f).length;
      return k ? zahl(k) : undefined;
    }
    case 'schaetzen': {
      const ziel = f.richtig ?? 50;
      return Math.round(ziel * (0.6 + z() * 0.8));
    }
    case 'wortwolke': return Array.from({ length: 1 + zahl(f.max ?? 3) }, () => WORTVORRAT[zahl(WORTVORRAT.length)]);
    case 'frei': return SAETZE[zahl(SAETZE.length)];
    case 'linie': return zahl(101);
    case 'feedback': return { k: (f.optionen ?? FEEDBACK_KRITERIEN).map(() => zahl(4)) };
    case 'reihenfolge': return mischen(n, z);
    case 'zuordnen': return Array.from({ length: n }, () => zahl(f.kategorien?.length ?? 1));
    case 'fragen': return z() < 0.6 ? { f: `Wie hängt das mit ${WORTVORRAT[zahl(WORTVORRAT.length)]} zusammen?`, s: [] } : { s: [zahl(3)] };
    case 'galerie': return { g: `Gruppe ${1 + zahl(6)}`, t: SAETZE[zahl(SAETZE.length)] };
  }
  return undefined;
}

/** Eine Antwort einwerfen (vom eigenen Handy-Rahmen oder eingespielt). Geprüft wie am Server-Eingang. */
export function probeAntwort(p: Probe, wer: number, roh: unknown, jetzt = new Date()): boolean {
  const f = aktuelleFrage(p);
  if (!f || f.ende) return false;
  // Der Probelauf überträgt keine Dateien. Eine Textkarte steht hier für die Abgabe.
  const w = wertSaeubern(f.art === 'galerie' ? { ...f, abgabe: 'text' } : f, roh);
  if (w === null) return false;
  return antwortEinsortieren(f, { wer, platz: probePlatz(p, wer), wert: w, zeit: jetzt.toISOString() });
}

/** Probe-Antworten einspielen: `anzahl` neue Teilnehmer („+1“, „+5“), höchstens bis zur Klassengröße. */
export function probeEinspielen(p: Probe, anzahl: number, opt?: { richtig?: boolean }, jetzt = new Date()): number {
  const f = aktuelleFrage(p);
  if (!f || f.ende) return 0;
  const schon = f.antworten.filter((a) => a.wer < ICH).length;
  let n = 0;
  for (let i = 0; i < anzahl && schon + n < PROBE_KLASSE; i++) {
    const w = opt?.richtig && gibtRichtig(f) ? richtigerWert(f) : zufallsWert(f, p.zufall);
    const wer = schon + n + 1;
    if (w !== undefined && probeAntwort(p, wer, w, new Date(jetzt.getTime() + n))) n++;
    else break;
  }
  return n;
}

/** „Klasse füllen“: bis 25 Einsendungen. */
export const probeKlasseFuellen = (p: Probe, jetzt = new Date()) => probeEinspielen(p, PROBE_KLASSE, undefined, jetzt);

/** „Alle richtig“: alle bisherigen Probe-Antworten richtig und auffüllen bis zur Klasse. */
export function probeAlleRichtig(p: Probe, jetzt = new Date()): number {
  const f = aktuelleFrage(p);
  if (!f || f.ende || !gibtRichtig(f)) return 0;
  const w = richtigerWert(f)!;
  for (const a of f.antworten) if (a.wer < ICH) a.wert = structuredClone(w) as MitWert;
  return probeEinspielen(p, PROBE_KLASSE, { richtig: true }, jetzt);
}

/** Was der Briefkasten dem Handy auf „lage“ antworten würde (gleiches Format wie app/abgleich/server.mjs). */
export function probeLage(p: Probe, wer = ICH, karte = 0) {
  const f = aktuelleFrage(p);
  let frage = f ? frageOeffentlich(f, p.raum) : null;
  // Partnerkarten: wie der Briefkasten nur die eigene Karte, hier die im Probelauf gewählte
  if (f?.karten && frage) {
    const { karten, wendung, wendungAn, ...rest } = frage as Record<string, unknown> & { karten: NonNullable<typeof f.karten> };
    const i = Math.min(karte, karten.length - 1);
    frage = { ...rest, ...(wendung && (wendungAn === undefined || wendungAn === i) ? { wendung } : {}), karte: karten[i], gruppe: 1, mit: karten.filter((_, j) => j !== i).map((k) => ({ name: null, rolle: k.name })), ...(f.aufgeloest ? { alle: karten } : {}) };
  }
  return {
    titel: p.titel,
    name: null,
    wer,
    frage,
    beantwortet: !!f && f.antworten.some((a) => a.wer === wer)
  };
}

/** Frage für echte Handys: Im Leserennen findet jedes Handy seine Zeile im Stand über die eigene Teilnehmer-Nummer des Servers (1, 2, …).
 *  Im Probe-Raum tragen echte Handys aber HANDY_WER + Nummer, eingespielte Personen 1 … 25. Darum die echten zurückrechnen und die
 *  eingespielten außer Reichweite schieben, sonst sähe Handy 1 den Stand von „Probe 1“ (E255). */
export function frageFuerEchteHandys<T extends { fort?: (number | string)[][] }>(o: T): T {
  if (!o.fort) return o;
  return { ...o, fort: o.fort.map((z) => [(z[0] as number) >= HANDY_WER ? (z[0] as number) - HANDY_WER : (z[0] as number) + 100000, ...z.slice(1)]) };
}
