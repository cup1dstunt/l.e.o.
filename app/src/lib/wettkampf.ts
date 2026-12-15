// Quiz-Wettkampf und Leserennen (Interaktiv Stufe 2 und 3, E181). Reine Funktionen, getestet in tests/wettkampf.test.ts.
// Grundsatz wie bei Mitmachen (E174): Das Gerät der Lehrkraft rechnet Punkte und Ranglisten, der Server ist nur Briefkasten.
// Die Handys sehen nie die Lösung, nur ihr eigenes Ergebnis (über die Teilnehmer-Nummer, ohne Namen). Nie eine Note.
// Fragen kommen als Text in einer einfachen Schreibweise (? Frage, + richtig, - falsch, = Wort), die auch eine KI liefern kann.
import type { LeseAufgabe, LeseWert, MitAntwort, MitFrage, MitRaum, MitRunde, MitVorlage, MitWettkampf } from './typen.ts';

export const WK_PUNKTE = 1000; // je richtiger Antwort; mit Tempo-Bonus 500 bis 1000
/** Tempo-Bonus (E233): Die Handys fragen nur alle 2 s nach der neuen Frage. In den ersten Sekunden zählt jede Antwort voll. */
export const TEMPO_SCHONFRIST_SEK = 2;
export const WK_SEK = [0, 10, 20, 30, 60]; // Zeit je Frage zur Auswahl, 0 = ohne Zeit
export const WK_TOP = [3, 5, 10]; // Plätze an der Tafel
export const LESE_SPERRE_S = 20; // falsche Antwort im Leserennen: so lange Pause statt Punktabzug
export const WFN = ['wahr', 'falsch', 'nicht im Text'];
export const MAX_FOLIEN = 60; // ein 90-Minuten-Spiel hat etwa 45 bis 55 Folien (E219)
export const MAX_AUFGABEN = 30;
export const MAX_LESETEXT = 12000;

const sauber = (t: string, n: number) => t.trim().replace(/\s+/g, ' ').slice(0, n);
const nameVon = (raum: Pick<MitRaum, 'namen'>, a: Pick<MitAntwort, 'platz' | 'name' | 'wer'>) =>
  a.name ?? (a.platz >= 0 ? raum.namen[a.platz]?.name : undefined) ?? `Nr. ${a.wer}`;

// ---------- Quiz-Wettkampf ----------

/** Fragen des laufenden Wettkampfs (ein Raum kann vorher Blitzfragen oder einen anderen Wettkampf gehabt haben).
 *  Enthält auch die Einsatz-Phasen der Risiko-Fragen (Art „einsatz“, E219). */
export const wkFragen = (raum: Pick<MitRaum, 'fragen' | 'wettkampf'>) => raum.fragen.filter((f) => f.wk !== undefined && f.nr >= (raum.wettkampf?.ab ?? 0));

// Level, Risiko, Zeit je Folie (E219)
export const STUFEN_FAKTOR = [1, 1, 1.5, 2, 2.5]; // Standard-Punktfaktor für Level 1–5
export const RISIKO_EINSATZ = [0, 0.25, 0.5]; // Anteil der eigenen Punkte, den man bei einer Risiko-Frage setzt
export const RISIKO_SEK = 15; // so lange dauert die Einsatz-Phase
export const LEVEL_S = 8; // so lange zeigt die Tafel den Level-Bildschirm, dann geht es von selbst weiter
export const FREI_MAX = 120; // Zeichen für eine Freitext-Antwort im Wettkampf
export const stufeVon = (f: Pick<MitVorlage, 'stufe'>) => Math.min(5, Math.max(1, Math.round(f.stufe ?? 1)));
export const faktorVon = (stufen: MitWettkampf['stufen'], stufe: number) => {
  const x = stufen?.[stufe - 1]?.faktor;
  return typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : STUFEN_FAKTOR[stufe - 1] ?? 1;
};
/** Hat die Runde Level? (mindestens eine Folie über Level 1 oder ein benanntes Level) */
export const hatLevel = (w: { folien: Pick<MitVorlage, 'stufe'>[]; stufen?: { name: string }[] }) => w.folien.some((f) => stufeVon(f) > 1) || !!w.stufen?.some((s) => s?.name);
/** Name eines Levels für Tafel und Editor: „Level 3 · Describe or interpret?“ */
export const levelTitel = (stufen: { name: string }[] | undefined, stufe: number) => `Level ${stufe}${stufen?.[stufe - 1]?.name ? ` · ${stufen[stufe - 1].name}` : ''}`;
export const faktorText = (x: number) => `×${x.toLocaleString('de-DE', { maximumFractionDigits: 2 })}`;

/** Schätzen: 1 bei Abweichung bis 5 % vom Zielwert, dann linear fallend bis 0 bei der Toleranz (Standard 50 % des Zielwerts). */
export function schaetzAnteil(ziel: number, x: number, toleranz?: number): number {
  const d = Math.abs(x - ziel);
  const sicher = 0.05 * Math.abs(ziel);
  const tol = toleranz !== undefined && toleranz > 0 ? toleranz : 0.5 * Math.abs(ziel);
  if (d <= sicher) return 1;
  if (d >= tol || tol <= sicher) return 0;
  return (tol - d) / (tol - sicher);
}

/** Nächster Schritt im Quiz-Wettkampf (E219): Level-Bildschirm, Einsatz-Phase einer Risiko-Frage, Folie oder Ende.
 *  `letzte`: zuletzt gestellte Frage des Wettkampfs. */
export type WkSchritt = { art: 'level'; stufe: number } | { art: 'einsatz'; pos: number } | { art: 'folie'; pos: number } | { art: 'ende' };
export function naechsterSchritt(wk: Pick<MitWettkampf, 'folien' | 'pos' | 'stufen' | 'level' | 'gezeigt'>, letzte?: Pick<MitFrage, 'art' | 'wk'>): WkSchritt {
  if (letzte?.art === 'einsatz' && letzte.wk === wk.pos) return { art: 'folie', pos: wk.pos };
  if (wk.pos + 1 >= wk.folien.length) return { art: 'ende' };
  const pos = wk.pos + 1;
  const st = stufeVon(wk.folien[pos]);
  if (!wk.level && hatLevel(wk) && wk.gezeigt !== st) return { art: 'level', stufe: st };
  return wk.folien[pos].risiko ? { art: 'einsatz', pos } : { art: 'folie', pos };
}
/** Echtes Mischen (jede Reihenfolge gleich wahrscheinlich, auch die alte), damit die Stelle der Lösung nichts verrät. */
export function gleichMischen(n: number, zufall: () => number = Math.random): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const FEST = [['wahr', 'falsch'], ['richtig', 'falsch'], ['ja', 'nein'], ['true', 'false'], ['yes', 'no'], ['stimmt', 'stimmt nicht']];
/** Wahr/Falsch, Ja/Nein usw. bleiben in ihrer gewohnten Reihenfolge stehen. */
export function festeOptionen(o: string[]): boolean {
  if (o.length !== 2) return false;
  const k = o.map((x) => x.trim().toLowerCase().replace(/[.!]$/, ''));
  return FEST.some(([a, b]) => (k[0] === a && k[1] === b) || (k[0] === b && k[1] === a));
}
/** Folie so, wie sie gestellt wird: eigene Zeit oder die der Runde, Reihenfolge/Zuordnen für dieses Spiel gemischt.
 *  Quizfragen (auch die Risiko-Frage): Antwortoptionen bei jedem Start neu gemischt, `richtig` zeigt auf die neue Stelle (E220),
 *  damit die richtige Antwort nicht immer oben steht (KI-Fragen). Die gespeicherte Runde bleibt unverändert. */
export function folieFuerSpiel(wk: Pick<MitWettkampf, 'folien' | 'sek'>, pos: number, mischer: (n: number) => number[], zufall: () => number = Math.random): MitVorlage {
  const { sek, ...v } = structuredClone(wk.folien[pos]);
  const zeit = sek !== undefined ? sek : wk.sek;
  if (v.art === 'quiz' && v.optionen && v.optionen.length > 1 && !festeOptionen(v.optionen)) {
    const m = gleichMischen(v.optionen.length, zufall);
    const alt = v.optionen;
    v.optionen = m.map((j) => alt[j]);
    if (v.richtig !== undefined) v.richtig = m.indexOf(v.richtig);
  }
  const misch = (v.art === 'reihenfolge' || v.art === 'zuordnen') && !v.misch && v.optionen ? { misch: mischer(v.optionen.length) } : {};
  return { ...v, ...misch, wk: pos, ...(zeit ? { sek: zeit } : {}) };
}
/** Risiko-Frage (E219, sichtbar seit E233): Gewinn oder Verlust aus dem Einsatz. Ganz richtig + Einsatz, halb richtig ±0,
 *  falsch − Einsatz. Ohne Level-Faktor; die normalen Punkte der Antwort kommen dazu. */
export const risikoGewinn = (einsatz: number, anteil: number) => Math.round(einsatz * (2 * anteil - 1));
/** Kurze Regel für Editor und Tafel; Teilpunkte gibt es bei Reihenfolge, Zuordnen, Schätzen und Freitext. */
export const risikoRegel = (teilpunkte: boolean) =>
  teilpunkte ? 'Richtig: + Einsatz · halb richtig: ±0 · falsch: − Einsatz' : 'Richtig: + Einsatz · falsch: − Einsatz';

/** Einsatz-Phase einer Risiko-Frage als eigene Frage im Briefkasten. */
export const einsatzFrage = (wk: Pick<MitWettkampf, 'folien' | 'stufen'>, pos: number): MitVorlage => ({ art: 'einsatz', text: 'Risiko-Frage: Wie viel setzt du?', wk: pos, sek: RISIKO_SEK, ...(hatLevel(wk) ? { stufe: stufeVon(wk.folien[pos]) } : {}) });

/** Satz vergleichbar machen: klein, ohne Satzzeichen (auch innen), gerade Apostrophe, ein Leerzeichen. */
export const satzNorm = (s: string) => wortNorm(s).replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim();
/** Freitext-Vorschlag (E219): passt die Antwort zu einer Musterlösung? Einzelne Wörter wie im Leserennen (wortRichtig),
 *  Sätze mit Tippfehlern (etwa ein Fehler je 8 Zeichen, höchstens 4) oder wenn alle Wörter der Musterlösung vorkommen
 *  (Reihenfolge egal, je Wort Tippfehler wie im Leserennen) und die Antwort nicht viel länger ist. Nur ein Vorschlag:
 *  die Lehrkraft entscheidet mit einem Tipp. */
export function textRichtig(eingabe: string, muster: string[]): boolean {
  const e = satzNorm(eingabe);
  if (!e) return false;
  return muster.some((m) => {
    const z = satzNorm(m);
    if (!z) return false;
    if (!z.includes(' ')) return wortRichtig(e, [z]) || e.split(' ').length <= 3 && e.split(' ').some((w) => wortRichtig(w, [z]));
    // Satz: Wort für Wort vergleichen. Tippfehler nur innerhalb längerer Wörter (wie im Leserennen), kurze Wörter genau,
    // damit „example for“ statt „example of“ nicht als richtig gilt. Ab 8 Wörtern darf ein Wort fehlen oder anders sein.
    const ew = e.split(' ');
    const zw = z.split(' ');
    const passt = (x: string, w: string) => (w.length <= 3 ? x === w : wortRichtig(x, [w]));
    let vor = Array.from({ length: zw.length + 1 }, (_, j) => j);
    for (let i = 1; i <= ew.length; i++) {
      const jetzt = [i];
      for (let j = 1; j <= zw.length; j++) jetzt[j] = Math.min(vor[j] + 1, jetzt[j - 1] + 1, vor[j - 1] + (passt(ew[i - 1], zw[j - 1]) ? 0 : 1));
      vor = jetzt;
    }
    if (vor[zw.length] <= Math.floor(zw.length / 8)) return true;
    // oder: alle Wörter der Musterlösung kommen vor (Reihenfolge egal) und die Antwort ist kaum länger
    return ew.length <= zw.length + 3 && zw.every((w) => ew.some((x) => passt(x, w)));
  });
}

/** Anteil richtig einer Antwort (0 bis 1). Quizfrage ganz oder gar nicht; Reihenfolge: Schritte an der richtigen Stelle;
 *  Zuordnen: richtig zugeordnete Begriffe; Schätzen: nach Abweichung; Freitext: Urteil der Lehrkraft, sonst Vorschlag (E219). */
export function anteilRichtig(f: Pick<MitFrage, 'art' | 'richtig'> & Partial<Pick<MitFrage, 'optionen' | 'misch' | 'loesung' | 'toleranz' | 'muster'>>, a: Pick<MitAntwort, 'wert'> & Partial<Pick<MitAntwort, 'bewertet'>>): number {
  const w = a.wert;
  if (f.art === 'quiz') return w === f.richtig ? 1 : 0;
  if (f.art === 'reihenfolge' || f.art === 'zuordnen') {
    const n = f.optionen?.length ?? 0;
    if (!n || !Array.isArray(w)) return 0;
    const m = f.misch ?? f.optionen!.map((_, i) => i);
    let p = 0;
    if (f.art === 'reihenfolge') (w as number[]).forEach((j, pos) => { if (m[j] === pos) p++; });
    else (w as number[]).forEach((kat, j) => { if (kat === f.loesung?.[m[j]]) p++; });
    return p / n;
  }
  if (f.art === 'schaetzen') return typeof w === 'number' && f.richtig !== undefined ? schaetzAnteil(f.richtig, w, f.toleranz) : 0;
  if (f.art === 'frei') return a.bewertet ?? (typeof w === 'string' && textRichtig(w, f.muster ?? []) ? 1 : 0);
  return 0;
}

/** Punkte einer Antwort (ohne Level-Faktor). Mit Tempo-Bonus: in der Schonfrist (E233) 1000, danach linear bis 500 bei Ablauf
 *  der Zeit. Zeiten beide vom Server (sstart, zeit). */
export function antwortPunkte(f: Parameters<typeof anteilRichtig>[0] & Pick<MitFrage, 'sek' | 'sstart' | 'start'>, a: Parameters<typeof anteilRichtig>[1] & Pick<MitAntwort, 'zeit'>, tempo: boolean): number {
  const r = anteilRichtig(f, a);
  if (!r) return 0;
  let faktor = 1;
  if (tempo && f.sek) {
    const frist = f.sek > TEMPO_SCHONFRIST_SEK ? TEMPO_SCHONFRIST_SEK : 0;
    const dt = Math.max(0, (Date.parse(a.zeit) - Date.parse(f.sstart ?? f.start)) / 1000 - frist);
    faktor = 0.5 + 0.5 * Math.min(1, Math.max(0, 1 - dt / (f.sek - frist)));
  }
  return Math.round(WK_PUNKTE * r * faktor);
}

/** `zuletzt`: Punkte der letzten gezählten Frage (mit Faktor und Einsatz, kann negativ sein), -1 = dort keine Antwort und kein Einsatz.
 *  `anteil`: Anteil richtig bei der letzten Frage, -1 = keine Antwort. `stufen`: Punkte je Level 1–5. `richtig`: ganz richtige Antworten. */
export interface Platz { wer: number; name: string; punkte: number; platz: number; zuletzt: number; anteil: number; richtig: number; stufen: number[]; einsatz: number }

/** Rangliste über alle Wettkampf-Fragen (bis einschließlich Frage `bisNr`). Gleiche Punkte = gleicher Platz (1, 2, 2, 4).
 *  Level-Faktor je Folie (E219). Risiko-Frage: Einsatz = gewählter Anteil der Punkte vor der Frage; ganz richtig +Einsatz,
 *  falsch oder keine Antwort −Einsatz, teilweise richtig dazwischen (halb richtig = ±0). Gesamt nie unter 0. */
export function rangliste(raum: Pick<MitRaum, 'namen' | 'fragen' | 'wettkampf'>, bisNr = Infinity): Platz[] {
  const alle = wkFragen(raum).filter((f) => f.nr <= bisNr);
  const letzte = alle.filter((f) => f.art !== 'einsatz').at(-1);
  const tempo = !!raum.wettkampf?.tempo;
  const stufen = raum.wettkampf?.stufen;
  const m = new Map<number, Platz>();
  const hole = (a: Pick<MitAntwort, 'platz' | 'name' | 'wer'>) => {
    let p = m.get(a.wer);
    if (!p) { p = { wer: a.wer, name: nameVon(raum, a), punkte: 0, platz: 0, zuletzt: -1, anteil: -1, richtig: 0, stufen: [0, 0, 0, 0, 0], einsatz: 0 }; m.set(a.wer, p); }
    return p;
  };
  const buchen = (p: Platz, pk: number, st: number, istLetzte: boolean) => {
    const vorher = p.punkte;
    p.punkte = Math.max(0, p.punkte + pk);
    p.stufen[st - 1] += p.punkte - vorher;
    if (istLetzte) p.zuletzt = p.punkte - vorher;
  };
  for (const f of alle) {
    if (f.art === 'einsatz') { for (const a of f.antworten) hole(a); continue; }
    const st = stufeVon(f);
    const fk = faktorVon(stufen, st);
    const e = f.risiko ? alle.findLast((x) => x.art === 'einsatz' && x.wk === f.wk && x.nr < f.nr) : undefined;
    const einsatz = new Map<number, number>();
    if (e) for (const a of e.antworten) { const p = hole(a); einsatz.set(a.wer, Math.round(p.punkte * (RISIKO_EINSATZ[a.wert as number] ?? 0))); }
    for (const p of m.values()) p.einsatz = einsatz.get(p.wer) ?? 0;
    const da = new Set<number>();
    for (const a of f.antworten) {
      const p = hole(a);
      da.add(a.wer);
      const r = anteilRichtig(f, a);
      const b = einsatz.get(a.wer) ?? 0;
      buchen(p, Math.round(antwortPunkte(f, a, tempo) * fk) + risikoGewinn(b, r), st, f === letzte);
      if (r >= 1) p.richtig++;
      if (f === letzte) p.anteil = r;
    }
    for (const [wer, b] of einsatz) if (b && !da.has(wer)) buchen(m.get(wer)!, -b, st, f === letzte);
  }
  const liste = [...m.values()].sort((a, b) => b.punkte - a.punkte || a.name.localeCompare(b.name, 'de'));
  liste.forEach((p, i) => { p.platz = i && liste[i - 1].punkte === p.punkte ? liste[i - 1].platz : i + 1; });
  return liste;
}

/** Größter Aufsteiger durch die letzte Frage (mindestens zwei Plätze), sonst undefined. */
export function aufsteiger(raum: Pick<MitRaum, 'namen' | 'fragen' | 'wettkampf'>): (Platz & { um: number }) | undefined {
  const wk = wkFragen(raum).filter((f) => f.ende && f.art !== 'einsatz');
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

// ---------- Etappen (E243): nach jedem Level ein Etappensieger, am Ende der Gesamtsieger ----------

/** Level der Runde (Nummern 1–5) in aufsteigender Reihenfolge. Eine Etappe ist ein Level. */
export const etappenListe = (wk: Pick<MitWettkampf, 'folien'>): number[] => [...new Set(wk.folien.map((x) => stufeVon(x)))].sort((a, b) => a - b);
/** Zeigt die Runde Etappensieger? Schalter (Standard an) und mindestens zwei Level; ohne Level bleibt alles wie vorher. */
export const etappenAn = (wk: Pick<MitWettkampf, 'folien' | 'etappen'>) => wk.etappen !== false && etappenListe(wk).length > 1;
/** Ist Folie `pos` die letzte ihres Levels? Dann gehört dazu ein Etappen-Ende; gibt das Level zurück, sonst undefined. */
export function etappeEnde(wk: Pick<MitWettkampf, 'folien' | 'etappen'>, pos: number): number | undefined {
  if (!etappenAn(wk) || !wk.folien[pos]) return undefined;
  const st = stufeVon(wk.folien[pos]);
  return wk.folien.slice(pos + 1).some((x) => stufeVon(x) === st) ? undefined : st;
}
export interface EtappenPlatz { wer: number; name: string; punkte: number; platz: number; gesamt: number; gesamtPlatz: number; veraenderung?: number }
/** Stand einer Etappe: Punkte nur aus diesem Level (Einsatz-Gewinne und -Verluste zählen mit), gleiche Punkte = gleicher Platz.
 *  `liste` enthält alle Teilnehmenden (für das Handy), `podest` nur Personen mit Punkten auf den Plätzen 1 bis 3. `veraenderung`
 *  = Plätze, die jemand im Gesamtstand gegenüber dem Stand vor der Etappe gewonnen hat (positiv = aufgestiegen); fehlt, wenn es
 *  vorher keinen Stand gab (erste Etappe) oder die Person noch nicht dabei war. */
export function etappenStand(raum: Pick<MitRaum, 'namen' | 'fragen' | 'wettkampf'>, stufe: number) {
  const wk = raum.wettkampf;
  const fr = wkFragen(raum).filter((f) => f.wk !== undefined && stufeVon(wk?.folien[f.wk] ?? f) === stufe);
  const leer = { stufe, liste: [] as EtappenPlatz[], podest: [] as EtappenPlatz[], sieger: [] as EtappenPlatz[] };
  if (!wk || !fr.length) return leer;
  const von = Math.min(...fr.map((f) => f.nr));
  const jetzt = rangliste(raum, Math.max(...fr.map((f) => f.nr)));
  const davor = wkFragen(raum).some((f) => f.nr < von) ? new Map(rangliste(raum, von - 1).map((p) => [p.wer, p.platz])) : undefined;
  const sortiert = jetzt.map((p) => ({ p, e: p.stufen[stufe - 1] })).sort((a, b) => b.e - a.e || a.p.name.localeCompare(b.p.name, 'de'));
  const liste: EtappenPlatz[] = [];
  sortiert.forEach(({ p, e }, i) => {
    const platz = i && sortiert[i - 1].e === e ? liste[i - 1].platz : i + 1;
    const v = davor?.get(p.wer);
    liste.push({ wer: p.wer, name: p.name, punkte: e, platz, gesamt: p.punkte, gesamtPlatz: p.platz, ...(v !== undefined ? { veraenderung: v - p.platz } : {}) });
  });
  const mit = liste.filter((x) => x.punkte > 0);
  return { stufe, liste, podest: mit.filter((x) => x.platz <= 3), sieger: mit.filter((x) => x.platz === 1) };
}
/** Etappensieger je Level (nur Level mit gewerteten Punkten), für Endstand und CSV. */
export function etappenUebersicht(raum: Pick<MitRaum, 'namen' | 'fragen' | 'wettkampf'>) {
  const wk = raum.wettkampf;
  if (!wk || !etappenAn(wk)) return { etappen: [] as { stufe: number; name: string; sieger: EtappenPlatz[] }[], siege: new Map<number, number>(), meiste: [] as number[] };
  const etappen = etappenListe(wk).map((s) => ({ stufe: s, name: wk.stufen?.[s - 1]?.name ?? '', sieger: etappenStand(raum, s).sieger })).filter((e) => e.sieger.length);
  const siege = new Map<number, number>();
  for (const e of etappen) for (const x of e.sieger) siege.set(x.wer, (siege.get(x.wer) ?? 0) + 1);
  const max = Math.max(0, ...siege.values());
  const spitze = [...siege].filter(([, n]) => n === max).map(([w]) => w);
  return { etappen, siege, meiste: max > 0 && spitze.length === 1 ? spitze : [] }; // nur ein eindeutiger Spitzenreiter
}
/** Was das Handy nach dem Etappen-Ende sieht: je Teilnehmer [wer, Punkte der Etappe, Etappenplatz, Gesamtplatz, 1 = Etappensieger]. */
export const etappeFuerHandy = (raum: Pick<MitRaum, 'namen' | 'fragen' | 'wettkampf'>, stufe: number): number[][] =>
  etappenStand(raum, stufe).liste.slice(0, 120).map((x) => [x.wer, x.punkte, x.platz, x.gesamtPlatz, x.platz === 1 && x.punkte > 0 ? 1 : 0]);

/** Häufigster Irrtum einer Quizfrage: die falsche Antwort mit den meisten Stimmen (mindestens 2). */
export function irrtum(f: MitFrage): { i: number; text: string; zahl: number } | undefined {
  if (f.art !== 'quiz' || !f.optionen) return undefined;
  const z = f.optionen.map(() => 0);
  for (const a of f.antworten) if (typeof a.wert === 'number' && z[a.wert] !== undefined) z[a.wert]++;
  let best: { i: number; text: string; zahl: number } | undefined;
  z.forEach((n, i) => { if (i !== f.richtig && n >= 2 && (!best || n > best.zahl)) best = { i, text: f.optionen![i], zahl: n }; });
  return best;
}

/** Was das Handy nach einer Wettkampf-Frage sieht: je Teilnehmer [wer, Punkte dieser Frage (-1 = keine Antwort), gesamt, Platz,
 *  Anteil richtig in Prozent (-1 = keine Antwort)]. */
export function ergebnisFuerHandy(raum: Pick<MitRaum, 'namen' | 'fragen' | 'wettkampf'>, f: MitFrage): number[][] {
  return rangliste(raum, f.nr).slice(0, 120).map((p) => [p.wer, p.zuletzt, p.punkte, p.platz, p.anteil < 0 ? -1 : Math.round(p.anteil * 100)]);
}
/** Für die Einsatz-Phase: je Teilnehmer [wer, Punkte bisher], damit das Handy die eigenen Punkte zeigen kann. */
export const standFuerHandy = (raum: Pick<MitRaum, 'namen' | 'fragen' | 'wettkampf'>, bisNr: number): number[][] => rangliste(raum, bisNr).slice(0, 120).map((p) => [p.wer, p.punkte]);

/** Anteil richtig über den ganzen Wettkampf (für die Sammlung, ohne Namen). */
export function wettkampfAnteil(raum: Pick<MitRaum, 'fragen' | 'wettkampf'>): number | undefined {
  let n = 0, r = 0;
  for (const f of wkFragen(raum)) if (f.art !== 'einsatz') for (const a of f.antworten) { n++; r += anteilRichtig(f, a); }
  return n ? r / n : undefined;
}

/** Freitext im Wettkampf: Antworten mit Namen und Vorschlag (für die Karte der Lehrkraft, nie an die Tafel). */
export function freiListe(raum: Pick<MitRaum, 'namen'>, f: MitFrage) {
  return f.antworten.map((a) => ({ a, name: nameVon(raum, a), text: String(a.wert), vorschlag: textRichtig(String(a.wert), f.muster ?? []) ? 1 : 0, wert: anteilRichtig(f, a) }))
    .sort((x, y) => y.vorschlag - x.vorschlag || x.text.localeCompare(y.text, 'de'));
}

/** Endstand als CSV für das Gerät der Lehrkraft (E219): Name, Punkte je Level, Gesamt, Anzahl richtig, Platz.
 *  Semikolon und BOM, damit Excel es direkt öffnet. Wird nicht gespeichert und geht nicht an den Server. */
export function ergebnisCsv(raum: Pick<MitRaum, 'namen' | 'fragen' | 'wettkampf'>): string {
  const wk = raum.wettkampf;
  const stufen = [...new Set((wk?.folien ?? []).map((f) => stufeVon(f)))].sort((a, b) => a - b);
  const zelle = (x: string | number) => { const t = String(x); return typeof x === 'string' && (/[;"\n\r]/.test(t) || /^[=+\-@]/.test(t)) ? `"${t.replace(/"/g, '""')}"` : t; };
  const siege = etappenUebersicht(raum).siege;
  const mitSiegen = !!wk && etappenAn(wk); // E243: Spalte nur bei Levelrunden mit Etappensiegern
  const kopf = ['Name', ...stufen.map((s) => (wk?.stufen?.[s - 1]?.name ? `Level ${s} (${wk.stufen[s - 1].name})` : `Level ${s}`)), 'Gesamt', 'Anzahl richtig', 'Platz', ...(mitSiegen ? ['Etappensiege'] : [])];
  const zeilen = rangliste(raum).map((p) => [p.name, ...stufen.map((s) => p.stufen[s - 1]), p.punkte, p.richtig, p.platz, ...(mitSiegen ? [siege.get(p.wer) ?? 0] : [])]);
  return '﻿' + [kopf, ...zeilen].map((z) => z.map(zelle).join(';')).join('\r\n') + '\r\n';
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

/** Zahl aus der Text-Schreibweise: 200000, 200.000 oder 200 000 (Tausender), 1,8 oder 1.8 (Komma), -3. Sonst undefined. */
export function zahlLesen(roh: string): number | undefined {
  let t = roh.replace(/[\s  ']/g, '');
  if (!/^[-+−]?\d[\d.,]*$/.test(t)) return undefined;
  t = t.replace('−', '-');
  if (/^[-+]?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); // 200.000
  else if (/^[-+]?[1-9]\d{0,2}(,\d{3})+$/.test(t)) t = t.replace(/,/g, ''); // 200,000
  else t = t.replace(',', '.');
  const z = Number(t);
  return Number.isFinite(z) && Math.abs(z) < 1e12 ? z : undefined;
}
/** Zahl zurück in die Schreibweise, so dass zahlLesen sie gleich liest (1.234 wäre sonst Tausend). */
export function zahlSchreiben(z: number): string {
  const t = String(z);
  return /^-?[1-9]\d{0,2}\.\d{3}$/.test(t) ? `${t}0` : t;
}

export interface Eingelesen { titel?: string; folien: MitVorlage[]; lesetext?: string; aufgaben: LeseAufgabe[]; fehler: string[]; stufen?: string[] }

interface Block { frage: string; zeile: number; risiko: boolean; stufe?: number; sek?: number; opt: { t: string; ok: boolean }[]; gleich: string[]; roh: string[]; folge: string[]; paare: { b: string; k: string; zeile: number }[]; muster: string[] }

/** Text in Fragen umwandeln. Quiz: „? Frage“, darunter „+ richtig“ und „- falsch“ oder „= wahr/falsch“; seit E219 auch
 *  „= Zahl“ (Schätzen, „± Toleranz“), „> Schritt“ (Reihenfolge), „~ Begriff = Kategorie“ (Zuordnen), „* Musterlösung“ (Freitext),
 *  „?!“ (Risiko-Frage), „@ 30“ (Sekunden) und „## Level n: Name“. Leserennen: erst der Lesetext, dann Fragen;
 *  zusätzlich „= Wort | anderes Wort“ (Wort im Text) und „= nicht im Text“. */
export function rundeAusText(text: string, art: 'quiz' | 'lesen'): Eingelesen {
  const fehler: string[] = [];
  const zeilen = text.replace(/\r/g, '').split('\n');
  let titel: string | undefined;
  const vorText: string[] = [];
  const bloecke: Block[] = [];
  const stufenNamen: string[] = [];
  let stufe: number | undefined; // seit dem letzten „##“
  zeilen.forEach((roh, i) => {
    const r = roh.trim();
    if (/^```/.test(r)) return; // Codeblock-Zeilen aus der Antwort einer KI
    if (art === 'quiz' && /^##(?!#)/.test(r)) {
      const m = /^##\s*(?:level|stufe)\s*(\d+)\b\s*[:.\-–—]?\s*(.*)$/i.exec(r);
      const n = m ? Number(m[1]) : (stufe ?? 0) + 1;
      if (n < 1 || n > 5) { fehler.push(`Zeile ${i + 1}: Level 1 bis 5.`); return; }
      stufe = n;
      const name = sauber((m ? m[2] : r.slice(2)).replace(/\*\*/g, ''), 80);
      if (name) stufenNamen[n - 1] = name;
      else stufenNamen[n - 1] ??= '';
      return;
    }
    const z = zeileSauber(roh);
    if (!bloecke.length && !titel && /^#\s+/.test(r)) { titel = sauber(r.slice(1), 120); return; }
    if (/^\?/.test(z)) {
      const risiko = /^\?!/.test(z);
      bloecke.push({ frage: sauber(z.slice(risiko ? 2 : 1), 300), zeile: i + 1, risiko, stufe, opt: [], gleich: [], roh: [], folge: [], paare: [], muster: [] });
      return;
    }
    const b = bloecke.at(-1);
    if (!b) { vorText.push(roh); return; }
    if (art === 'quiz' && /^@/.test(z)) {
      const sek = /^@\s*(\d{1,3})\s*(?:s|sek|sekunden)?$/i.exec(z);
      if (!sek || Number(sek[1]) > 300) fehler.push(`Zeile ${i + 1}: „@ Sekunden“ mit einer Zahl von 0 bis 300 (z. B. @ 30).`);
      else b.sek = Number(sek[1]);
    } else if (art === 'quiz' && /^>/.test(z)) b.folge.push(sauber(z.slice(1), 120));
    else if (art === 'quiz' && /^~/.test(z)) {
      const t = z.slice(1);
      const k = Math.max(t.lastIndexOf('='), t.lastIndexOf('→'));
      if (k < 0) fehler.push(`Zeile ${i + 1}: Zuordnen als „~ Begriff = Kategorie“ schreiben.`);
      else b.paare.push({ b: sauber(t.slice(0, k), 80), k: sauber(t.slice(k + 1).replace(/^>/, ''), 40), zeile: i + 1 });
    } else if (art === 'quiz' && /^\*/.test(z)) b.muster.push(sauber(z.slice(1), 200));
    else if (/^[+✓]/.test(z)) b.opt.push({ t: sauber(z.slice(1), 120), ok: true });
    else if (/^[-–•✗]/.test(z)) b.opt.push({ t: sauber(z.slice(1), 120), ok: false });
    else if (/^=/.test(z)) { b.roh.push(z.slice(1).trim()); b.gleich.push(...z.slice(1).split('|').map((x) => sauber(x, 40)).filter(Boolean)); }
    else if (z) b.frage = sauber(`${b.frage} ${z}`, 300); // Frage über mehrere Zeilen
  });
  const folien: MitVorlage[] = [];
  const aufgaben: LeseAufgabe[] = [];
  const mitLevel = stufenNamen.length > 0;
  for (const b of bloecke) {
    const wo = `Frage in Zeile ${b.zeile}`;
    if (!b.frage) { fehler.push(`${wo}: Fragetext fehlt.`); continue; }
    if (art === 'quiz' && b.opt.some(o => !o.t)) { fehler.push(`${wo}: Antwort fehlt.`); continue; }
    if (b.folge.some(x => !x)) { fehler.push(`${wo}: Schritt fehlt.`); continue; }
    if (b.muster.some(x => !x)) { fehler.push(`${wo}: Musterlösung fehlt (Zeile mit * und Text).`); continue; }
    const opt = b.opt.filter((o) => o.t);
    const wfn = b.gleich.length === 1 ? WFN_WOERTER[b.gleich[0].toLowerCase()] : undefined;
    const arten = [opt.length && '+/-', b.gleich.length && '=', b.folge.length && '>', b.paare.length && '~', b.muster.length && '*'].filter(Boolean);
    const extra = { ...(mitLevel ? { stufe: b.stufe ?? 1 } : {}), ...(b.risiko ? { risiko: true } : {}), ...(b.sek !== undefined ? { sek: b.sek } : {}) };
    const dazu = (v: MitVorlage) => {
      if (b.risiko && v.art !== 'quiz') fehler.push(`${wo}: Risiko ist bei Auswahl und Wahr/falsch möglich.`);
      folien.push({ ...v, ...extra });
    };
    if (art === 'quiz' && arten.length > 1) {
      fehler.push(opt.length && b.gleich.length && arten.length === 2 ? `${wo}: entweder Antworten mit + und - oder eine Lösung mit =, nicht beides.` : `${wo}: nur eine Antwortart je Frage (jetzt ${arten.join(' und ')}).`);
      continue;
    }
    if (art === 'lesen' && b.risiko) { fehler.push(`${wo}: Risiko-Fragen (?!) gibt es nur im Quiz.`); continue; }
    if (opt.length) {
      if (b.gleich.length) { fehler.push(`${wo}: entweder Antworten mit + und - oder eine Lösung mit =, nicht beides.`); continue; }
      const richtig = opt.filter((o) => o.ok).length;
      if (opt.length < 2 || opt.length > 6) { fehler.push(`${wo}: 2 bis 6 Antworten (mit + oder -).`); continue; }
      if (richtig !== 1) { fehler.push(`${wo}: genau eine Antwort mit + markieren (jetzt ${richtig}).`); continue; }
      const o = opt.map((x) => x.t);
      if (new Set(o).size !== o.length) { fehler.push(`${wo}: zwei gleiche Antworten.`); continue; }
      const r = opt.findIndex((x) => x.ok);
      if (art === 'quiz') dazu({ art: 'quiz', text: b.frage, optionen: o, richtig: r });
      else aufgaben.push({ art: 'auswahl', text: b.frage, optionen: o, richtig: r });
    } else if (b.folge.length) {
      const o = b.folge.filter(Boolean);
      if (o.length < 3 || o.length > 8) { fehler.push(`${wo}: Reihenfolge mit 3 bis 8 Schritten (Zeilen mit >).`); continue; }
      if (new Set(o).size !== o.length) { fehler.push(`${wo}: zwei gleiche Schritte.`); continue; }
      dazu({ art: 'reihenfolge', text: b.frage, optionen: o });
    } else if (b.paare.length) {
      const leer = b.paare.find((x) => !x.b || !x.k);
      if (leer) { fehler.push(`Zeile ${leer.zeile}: Begriff oder Kategorie fehlt („~ Begriff = Kategorie“).`); continue; }
      const begriffe = b.paare.map((x) => x.b);
      if (begriffe.length < 2 || begriffe.length > 10) { fehler.push(`${wo}: Zuordnen mit 2 bis 10 Begriffen (Zeilen mit ~).`); continue; }
      if (new Set(begriffe).size !== begriffe.length) { fehler.push(`${wo}: jeden Begriff nur einmal.`); continue; }
      const kat = [...new Set(b.paare.map((x) => x.k))];
      if (kat.length < 2 || kat.length > 5) { fehler.push(`${wo}: Zuordnen mit 2 bis 5 verschiedenen Kategorien (jetzt ${kat.length}).`); continue; }
      dazu({ art: 'zuordnen', text: b.frage, optionen: begriffe, kategorien: kat, loesung: b.paare.map((x) => kat.indexOf(x.k)) });
    } else if (b.muster.length) {
      const mu = [...new Set(b.muster.filter(Boolean))];
      if (!mu.length) { fehler.push(`${wo}: Musterlösung fehlt (Zeile mit * und Text).`); continue; }
      if (mu.length > 8) { fehler.push(`${wo}: höchstens 8 Musterlösungen.`); continue; }
      dazu({ art: 'frei', text: b.frage, muster: mu });
    } else if (wfn !== undefined) {
      if (art === 'quiz') {
        if (wfn === 2) { fehler.push(`${wo}: „nicht im Text“ gibt es nur im Leserennen.`); continue; }
        dazu({ art: 'quiz', text: b.frage, optionen: ['wahr', 'falsch'], richtig: wfn });
      } else aufgaben.push({ art: 'wfn', text: b.frage, richtig: wfn });
    } else if (b.gleich.length) {
      if (art === 'quiz') {
        // Schätzen: „= 200000“ oder „= 200000 ± 50000“
        const m = b.roh.length === 1 ? /^(.+?)(?:\s*(?:±|\+\/-|\+-)\s*(.+))?$/.exec(b.roh[0]) : null;
        const ziel = m ? zahlLesen(m[1]) : undefined;
        const tol = m?.[2] !== undefined ? zahlLesen(m[2]) : undefined;
        if (ziel !== undefined && (m?.[2] === undefined || (tol !== undefined && tol > 0))) {
          dazu({ art: 'schaetzen', text: b.frage, richtig: ziel, ...(tol !== undefined ? { toleranz: Math.abs(tol) } : {}) });
          continue;
        }
        if (ziel !== undefined) { fehler.push(`${wo}: Toleranz nach ± als Zahl über 0 schreiben (z. B. = 200000 ± 50000).`); continue; }
        fehler.push(`${wo}: Wortantworten (= Wort) gibt es nur im Leserennen. Im Quiz Antworten mit + und - angeben.`);
        continue;
      }
      aufgaben.push({ art: 'wort', text: b.frage, woerter: [...new Set(b.gleich)].slice(0, 5) });
    } else fehler.push(`${wo}: keine Antworten. Darunter „+ richtig“ und „- falsch“ schreiben${art === 'lesen' ? ' oder „= Lösungswort“' : ''}.`);
  }
  const lesetext = art === 'lesen' ? vorText.join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_LESETEXT) : undefined;
  if (art === 'quiz' && vorText.some((z) => z.trim())) fehler.push('Text vor der ersten Frage wird im Quiz nicht verwendet (Fragen beginnen mit ?).');
  if (art === 'lesen' && !lesetext) fehler.push('Lesetext fehlt: Er steht oben, vor der ersten Frage.');
  if (!bloecke.length) fehler.push('Noch keine Frage. Jede Frage beginnt mit ? am Zeilenanfang.');
  if (folien.length > MAX_FOLIEN) fehler.push(`Höchstens ${MAX_FOLIEN} Fragen.`);
  if (aufgaben.length > MAX_AUFGABEN) fehler.push(`Höchstens ${MAX_AUFGABEN} Aufgaben.`);
  return { titel, folien: folien.slice(0, MAX_FOLIEN), lesetext, aufgaben: aufgaben.slice(0, MAX_AUFGABEN), fehler, ...(mitLevel ? { stufen: Array.from({ length: stufenNamen.length }, (_, i) => stufenNamen[i] ?? '') } : {}) };
}

/** Eine Quizfolie in der Text-Schreibweise. */
function folieAlsText(f: MitVorlage): string {
  const optionen = (o: string[], richtig?: number) => o.map((x, i) => `${i === richtig ? '+' : '-'} ${x}`);
  const z = [`${f.risiko ? '?!' : '?'} ${f.text}`];
  if (f.art === 'schaetzen') z.push(`= ${f.richtig === undefined ? '' : zahlSchreiben(f.richtig)}${f.toleranz !== undefined ? ` ± ${zahlSchreiben(f.toleranz)}` : ''}`);
  else if (f.art === 'reihenfolge') z.push(...(f.optionen ?? []).map((o) => `> ${o}`));
  else if (f.art === 'zuordnen') {
    const kat = f.kategorien ?? [];
    const paare = (f.optionen ?? []).map((o,i) => {
      const k = f.loesung?.[i] ?? 0;
      // Zwei gleich benannte Kategorie-Chips müssen vor dem Speichern aufgelöst werden.
      const name = kat[k] ?? '';
      return `~ ${o} = ${kat.indexOf(name) === k ? name : ''}`;
    });
    // Ohne zugeordneten Begriff wäre die Kategorie im Austauschtext unsichtbar.
    kat.forEach((name,k) => { if (!f.loesung?.includes(k)) paare.push(`~  = ${name}`); });
    z.push(...paare);
  }
  else if (f.art === 'frei') z.push(...(f.muster ?? []).map((m) => `* ${m}`));
  else if (f.optionen?.length === 2 && f.optionen[0] === 'wahr' && f.optionen[1] === 'falsch') z.push(`= ${f.optionen[f.richtig ?? 0]}`);
  else z.push(...optionen(f.optionen ?? [], f.richtig));
  if (f.sek !== undefined) z.push(`@ ${f.sek}`);
  return z.join('\n');
}

/** Runde zurück in die Text-Schreibweise (zum Bearbeiten). Level-Überschriften aus `stufe` und den Namen in `stufen`. */
export function rundeAlsText(r: Pick<MitRunde, 'art' | 'folien' | 'lesetext' | 'aufgaben'> & Partial<Pick<MitRunde, 'stufen'>>): string {
  const optionen = (o: string[], richtig?: number) => o.map((x, i) => `${i === richtig ? '+' : '-'} ${x}`).join('\n');
  if (r.art === 'quiz') {
    const teile: string[] = [];
    let vorher: number | undefined;
    for (const f of r.folien) {
      if (f.stufe !== undefined && f.stufe !== vorher) {
        const name = r.stufen?.[f.stufe - 1]?.name;
        teile.push(`## Level ${f.stufe}${name ? `: ${name}` : ''}`);
        vorher = f.stufe;
      }
      teile.push(folieAlsText(f));
    }
    // Auch ein neu angelegtes Level ohne Folien bleibt beim Ansichtswechsel erhalten.
    r.stufen?.forEach((l,i) => {
      if (!r.folien.some(f => f.stufe === i+1)) teile.push(`## Level ${i+1}${l.name ? ': '+l.name : ''}`);
    });
    return teile.join('\n\n');
  }
  const auf = (r.aufgaben ?? []).map((a) => `? ${a.text}\n${a.art === 'auswahl' ? optionen(a.optionen ?? [], a.richtig) : a.art === 'wfn' ? `= ${WFN[a.richtig ?? 0]}` : `= ${(a.woerter ?? []).join(' | ')}`}`);
  return [(r.lesetext ?? '').trim(), ...auf].filter(Boolean).join('\n\n');
}

/** Level aus dem Text mit den Faktoren aus den Einstellungen zusammenführen (Standard STUFEN_FAKTOR). */
export function stufenAus(namen: string[] | undefined, faktoren: number[] | undefined): MitRunde['stufen'] {
  if (!namen?.length && !faktoren) return undefined;
  return Array.from({ length: 5 }, (_, i) => ({ name: namen?.[i] ?? '', faktor: faktoren?.[i] ?? STUFEN_FAKTOR[i] }));
}

/** Bitte an eine KI zum Kopieren (L.E.O. hat keinen KI-Zugang, es gehen keine Schülerdaten hinaus). */
/** Einstellungen für die KI-Bitte (Quiz). */
export interface KiWahl { level?: number; jeLevel?: number; sprache?: string }

/** Beispiel-Quiz in der Text-Schreibweise: alle Fragearten, zwei Level, eine Risiko-Frage, eigene Sekunden.
 *  Wird in der KI-Bitte mitgeschickt; ein Test prüft, dass es fehlerfrei eingelesen wird. */
export const KI_BEISPIEL = `# Wasser im Alltag

## Level 1: Aufwärmen

? Wie viel Prozent der Erdoberfläche sind ungefähr von Wasser bedeckt?
+ etwa 70 %
- etwa 30 %
- etwa 50 %
- etwa 90 %

? Leitungswasser in Deutschland ist eines der am strengsten kontrollierten Lebensmittel.
= wahr

? Wie viele Liter Wasser verbraucht eine Person in Deutschland im Durchschnitt pro Tag im Haushalt?
= 125 ± 60

## Level 2: Jetzt wird es kniffliger

? Bringe den Weg des Trinkwassers in die richtige Reihenfolge.
> Grundwasser wird gefördert
> Wasser wird im Wasserwerk aufbereitet
> Wasser wird im Hochbehälter gespeichert
> Wasser kommt aus dem Wasserhahn

? Ordne die Wörter dem richtigen Aggregatzustand zu.
~ Eis = fest
~ Hagel = fest
~ Regen = flüssig
~ Wasserdampf = gasförmig
@ 40

? Nenne ein Wort für Wasser, das aus dem Boden an die Oberfläche tritt.
* Quelle
* Quellwasser

?! Bei wie viel Grad Celsius siedet Wasser auf Meereshöhe?
+ 100 °C
- 90 °C
- 80 °C
- 120 °C`;

export function kiVorlage(art: 'quiz' | 'lesen', thema: string, wahl: KiWahl = {}): string {
  const t = thema.trim() || '[Thema, Klasse und Niveau eintragen]';
  if (art === 'quiz') {
    const lv = Math.min(5, Math.max(1, Math.round(wahl.level ?? 5)));
    const je = Math.min(Math.floor(MAX_FOLIEN / lv), Math.max(1, Math.round(wahl.jeLevel ?? 10)));
    const sprache = wahl.sprache?.trim() || 'Deutsch';
    return `Du erstellst ein Quiz für einen Quiz-Wettkampf im Unterricht (Berufsschule/Fachoberschule, Schülerinnen und Schüler ab 16).

THEMA: ${t}
SPRACHE der Fragen und Antworten: ${sprache}
UMFANG: ${lv === 1 ? 'ein Level' : `${lv} Level mit steigender Schwierigkeit`}, je ${je} Fragen (zusammen ${lv * je}).

INHALT
- Mische die Fragearten: vor allem Auswahlfragen, dazu Wahr/Falsch, Schätzfragen, Reihenfolge, Zuordnen und kurze Freitext-Fragen.
- Auswahlfragen: 4 Antworten, genau eine richtig. Die falschen Antworten sind plausibel (typische Fehler) und ungefähr so lang wie die richtige.
- Die Reihenfolge der Antworten ist egal, L.E.O. mischt sie selbst.
- Höchstens 2 Risiko-Fragen (Zeile beginnt mit ?!), am besten in den letzten Leveln. Risiko-Fragen sind Auswahlfragen oder Wahr/Falsch.
- Fragen kurz und eindeutig, höchstens 300 Zeichen. Antworten höchstens 120 Zeichen.
- Nur gesichertes Wissen. Keine Namen von echten Schülerinnen oder Schülern.

SCHREIBWEISE (genau einhalten, jede Angabe in einer eigenen Zeile)
- Erste Zeile: # Titel des Quiz
- Jedes Level beginnt mit: ## Level 1: Name des Levels  (dann ## Level 2: …, höchstens 5 Level)
- Jede Frage beginnt mit ? und dem Fragetext. Zwischen zwei Fragen steht eine Leerzeile.
- Auswahlfrage: darunter 2 bis 6 Zeilen, die richtige mit +, die falschen mit -.
- Wahr/Falsch: darunter genau eine Zeile = wahr oder = falsch.
- Schätzfrage: darunter = Zahl ± Abweichung (Zahl ohne Einheit, ohne Tausenderpunkte; ab dieser Abweichung gibt es 0 Punkte).
- Reihenfolge: darunter 3 bis 8 Zeilen mit >, in der richtigen Reihenfolge.
- Zuordnen: darunter 2 bis 10 Zeilen ~ Begriff = Kategorie, mit 2 bis 5 verschiedenen Kategorien, jeder Begriff nur einmal.
- Freitext: darunter 1 bis 5 Zeilen mit * und einer richtigen Musterlösung (kurz, 1 bis 5 Wörter).
- Risiko-Frage: ?! statt ?.
- Eigene Zeit (nur wenn nötig): unter der Frage eine Zeile @ Sekunden, z. B. @ 40 bei langen Fragen.
- Jede Frage hat genau eine dieser Antwortarten.
- Keine Nummern, kein Fettdruck, keine Aufzählungszeichen, keine Erklärungen, keine Lösungsliste am Ende.

BEISPIEL (nur das Format übernehmen, nicht den Inhalt):

${KI_BEISPIEL}

AUSGABE
Gib NUR das fertige Quiz in dieser Schreibweise aus, als einen einzigen Codeblock, ohne Text davor oder danach.
Prüfe vor der Ausgabe: genau ein + je Auswahlfrage, keine doppelten Antworten, jede Zeile beginnt mit dem richtigen Zeichen.`;
  }
  return `Write an English reading text for a reading race: ${t}.
Length about 350 words, clear paragraphs, suitable for vocational school students (age 16+).
Then write 8 tasks about the text: 3 multiple choice (4 options, exactly one correct), 3 "true / false / not given", 2 "find a word in the text that means …".

FORMAT (follow exactly)
- First the reading text with its paragraphs, nothing before it.
- Each task starts with ? and the task text. Put an empty line between tasks.
- Multiple choice: below it 4 lines, the correct option with +, the wrong ones with -.
- True / false / not given: below it exactly one line = true, = false or = not given.
- Find a word: below it = word, more accepted words separated by | (e.g. = rise | increase).
- No numbering, no bold, no bullet points, no explanations, no answer key at the end.

EXAMPLE (copy the format, not the content):

Tom runs a small bakery in Leeds. Every morning he starts at four o'clock.

Last year his sales went up by 20 percent.

? Why does Tom start work so early?
+ to bake fresh bread before the shop opens
- because he likes the quiet streets
- because his staff arrive late
- to save money on electricity

? Tom's sales increased last year.
= true

? Find a word in paragraph 1 that means "small shop that makes bread".
= bakery

OUTPUT
Give ONLY the text and the tasks in this format, as one single code block, nothing before or after it.`;
}

/** Neue, leere Runde. */
export function neueRunde(art: 'quiz' | 'lesen', id: string, jetzt = new Date().toISOString()): MitRunde {
  return art === 'quiz'
    ? { id, art, titel: 'Neues Quiz', folien: [], sek: 20, tempo: false, knapp: true, erstellt: jetzt, geaendert: jetzt }
    : { id, art, titel: 'Neues Leserennen', folien: [], lesetext: '', aufgaben: [], lesezeit: 0, erstellt: jetzt, geaendert: jetzt };
}

/** Kurzbeschreibung für Karten und Chips. */
export function rundeKurz(r: MitRunde): string {
  if (r.art === 'folge') return r.folien.length === 1 ? 'eine Frage, ohne Punkte' : `Fragenfolge · ${r.folien.length} Fragen, ohne Punkte`;
  if (r.art === 'quiz') {
    const lv = new Set(r.folien.map((f) => stufeVon(f))).size;
    const ri = r.folien.filter((f) => f.risiko).length;
    return `Quiz · ${r.folien.length} Frage${r.folien.length === 1 ? '' : 'n'}${hatLevel(r) ? ` · ${lv} Level` : ''}${ri ? ` · ${ri} Risiko` : ''}${r.sek ? ` · ${r.sek} s` : ''}${r.tempo ? ' · Tempo-Bonus' : ''}`;
  }
  const w = (r.lesetext ?? '').split(/\s+/).filter(Boolean).length;
  return `Leserennen · ${w} Wörter · ${r.aufgaben?.length ?? 0} Aufgabe${r.aufgaben?.length === 1 ? '' : 'n'}${r.team ? ` · Teams zu ${r.team}` : ''}`;
}

/** Ist die Runde spielbar? Gibt einen Grund zurück oder ''. */
export function rundeFehlt(r: MitRunde): string {
  if (r.art === 'quiz') return r.folien.length ? '' : 'Das Quiz hat noch keine Fragen.';
  if (r.art === 'folge') return r.folien.length ? '' : 'Die Fragenfolge hat noch keine Fragen.';
  if (!(r.lesetext ?? '').trim()) return 'Der Lesetext fehlt.';
  return r.aufgaben?.length ? '' : 'Das Leserennen hat noch keine Aufgaben.';
}

/** Merken, dass eine Runde gelaufen ist (neueste vorn, höchstens 10, ohne Namen). */
export function gelaufenMerken(r: MitRunde, datum: string, klasse: string, anteil: number | undefined) {
  r.gelaufen = [{ datum, klasse, ...(anteil !== undefined ? { anteil: Math.round(anteil * 100) / 100 } : {}) }, ...(r.gelaufen ?? []).filter((g) => !(g.datum === datum && g.klasse === klasse))].slice(0, 10);
}
