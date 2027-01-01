// Sprechkarten (E290, Backlog P42, P43, W16, W17): Aus jeder Liste wird eine Zeile gezogen, dazu läuft eine Uhr.
// Die Lehrkraft ändert Listen als Text, eine Zeile je Eintrag. Reine Funktionen (tests/sprechkarten.test.ts).
export interface Sprechsatz {
  id: string;
  listen: { name: string; eintraege: string[] }[];
  redemittel: string[];
  sekunden: number;
  geaendert: string;
}
export interface Sprechart {
  id: 'minute' | 'smalltalk' | 'pitch' | 'verboten' | 'zeichnen' | 'gruppen' | 'kette' | 'werbinich' | 'impostor' | 'alibi' | 'truths';
  /** Fehlt = Karte ziehen mit Uhr. */
  tafel?: 'gruppen' | 'kette';
  titel: string;
  kurz: string;
  fuer: string;
  anleitung: string;
  vorgabe: Omit<Sprechsatz, 'id' | 'geaendert'>;
}

export const SPRECHARTEN: Sprechart[] = [
  { id: 'minute', titel: '60-second talk', kurz: 'Thema ziehen, eine Minute sprechen, die Partnerperson hakt Redemittel ab.', fuer: 'FOS und Berufsschule',
    anleitung: 'Talk about the topic. Your partner ticks the phrases you use.',
    vorgabe: { sekunden: 60, listen: [{ name: 'Topic', eintraege: ['A place you would like to visit', 'An app you could not live without', 'Your ideal working day', 'A film or series you recommend', 'Something that should be free for everyone', 'How you relax after work'] }],
      redemittel: ['In my opinion …', 'The main reason is …', 'For example, …', 'On the other hand, …', 'To sum up, …'] } },
  { id: 'smalltalk', titel: 'Small talk', kurz: 'Situation ziehen und zu zweit zwei Minuten im Gespräch bleiben.', fuer: 'Berufsschule',
    anleitung: 'Keep the conversation going until the time is up.',
    vorgabe: { sekunden: 120, listen: [{ name: 'Situation', eintraege: ['In the lift with a new colleague', 'At a trade fair stand', 'Waiting for a video call to start', 'Lunch with a visitor from abroad', 'At the coffee machine on Monday morning'] }],
      redemittel: ['How was your …?', 'Oh really? Tell me more.', 'That reminds me of …', 'What about you?', 'It was nice talking to you.'] } },
  { id: 'pitch', titel: 'Pitch it', kurz: 'Produkt und Zielgruppe werden gezogen, 30 Sekunden Werbung.', fuer: 'FOS und Berufsschule',
    anleitung: 'Sell the product to this target group.',
    vorgabe: { sekunden: 30, listen: [
      { name: 'Product', eintraege: ['a smart water bottle', 'a podcast app', 'noise-cancelling headphones', 'a four-day-week planner', 'a reusable coffee cup'] },
      { name: 'Target group', eintraege: ['busy parents', 'retired people', 'gamers', 'your boss', 'first-year apprentices'] }],
      redemittel: ['Have you ever …?', 'Imagine …', 'What makes it special is …', 'Try it today.'] } },
  { id: 'verboten', titel: 'Say it without', kurz: 'Einen Begriff erklären, ohne die gesperrten Wörter zu nennen.', fuer: 'FOS und Berufsschule',
    anleitung: 'Explain the word to your partner. Do not say the words below it.',
    vorgabe: { sekunden: 60, listen: [{ name: 'Word', eintraege: ['cloud: sky, data, server', 'deadline: date, time, finish', 'invoice: money, pay, bill', 'password: secret, log in, letters', 'meeting: talk, people, room'] }],
      redemittel: ['It is something that …', 'You use it when …', 'It is similar to …'] } },
  { id: 'zeichnen', titel: 'Describe and draw', kurz: 'Eine Person beschreibt, die andere zeichnet. Danach vergleichen.', fuer: 'FOS und Berufsschule',
    anleitung: 'A describes, B draws without showing the paper. Then compare.',
    vorgabe: { sekunden: 180, listen: [{ name: 'Describe', eintraege: ['your desk at home', 'the home screen of your phone', 'your ideal office', 'a gadget you use every day', 'the view from a window you know well'] }],
      redemittel: ['In the middle there is …', 'To the left of …', 'Above / below …', 'It is shaped like …', 'Could you repeat that?'] } },
  { id: 'werbinich', titel: 'Who am I?', kurz: 'Den eigenen Namen nicht kennen und mit Ja-Nein-Fragen erraten. An der Tafel oder mit Handys.', fuer: 'FOS und Berufsschule',
    anleitung: 'Find out who you are. Ask yes/no questions only.',
    vorgabe: { sekunden: 120, listen: [{ name: 'Name', eintraege: ['Albert Einstein', 'Taylor Swift', 'Sherlock Holmes', 'Super Mario', 'Marie Curie', 'Darth Vader', 'Lionel Messi', 'Wednesday Addams', 'Homer Simpson', 'Beyoncé', 'Spider-Man', 'Cleopatra'] }],
      redemittel: ['Am I a real person?', 'Am I still alive?', 'Am I from a film, series or game?', 'Am I famous for music or sport?', 'Would I be a good colleague?'] } },
  { id: 'impostor', titel: 'Find the Impostor', kurz: 'Mit Handys in Vierergruppen: eine Person hat ein anderes Wort. Wer ist es?', fuer: 'FOS und Berufsschule',
    anleitung: 'One person in your group has a different word. Describe yours without saying it.',
    vorgabe: { sekunden: 0, listen: [{ name: 'Words', eintraege: ['laptop, tablet', 'coffee, tea', 'train, bus', 'boss, teacher', 'password, PIN code', 'cinema, theatre', 'app, website', 'holiday, business trip'] }],
      redemittel: ['You can find it …', 'People use it when …', 'It is usually …', 'I think it is you because …'] } },
  { id: 'alibi', titel: 'Alibi', kurz: 'Zwei Verdächtige sprechen sich ab, die Klasse befragt sie einzeln und sucht Widersprüche.', fuer: 'FOS und Berufsschule',
    anleitung: 'Two suspects agree on an alibi. Question them one by one and find differences.',
    vorgabe: { sekunden: 180, listen: [{ name: 'Case', eintraege: ['Last Friday evening, all the chargers disappeared from the office.', 'Yesterday at lunchtime, someone ate the birthday cake.', 'On Saturday night, the company mascot went missing.', 'On Monday morning, the boss’s chair was found on the roof.'] }],
      redemittel: ['Where were you at …?', 'What did you do after that?', 'Who paid?', 'What were you wearing?', 'But your partner said …'] } },
  { id: 'truths', titel: 'Two truths and a lie', kurz: 'Drei Aussagen über sich, die anderen fragen nach und finden die erfundene.', fuer: 'FOS und Berufsschule',
    anleitung: 'Say three things about the topic. One is a lie. The others ask questions and guess.',
    vorgabe: { sekunden: 180, listen: [{ name: 'Topic', eintraege: ['Travel', 'School and work', 'Food', 'Films and music', 'Childhood', 'Sport and free time', 'Phones and games'] }],
      redemittel: ['I have never …', 'When I was …, I …', 'Can you tell me more about …?', 'I think the second one is a lie because …'] } },
  { id: 'gruppen', tafel: 'gruppen', titel: 'Four groups', kurz: '16 Begriffe an der Tafel, vier versteckte Gruppen finden.', fuer: 'FOS und Berufsschule',
    anleitung: 'Find four words that belong together.',
    vorgabe: { sekunden: 0, redemittel: [], listen: [{ name: 'Groups', eintraege: ['Parts of an email: subject, greeting, signature, attachment', 'Things at a trade fair: booth, badge, brochure, giveaway', 'Computer hardware: keyboard, router, drive, monitor', 'Words before “meeting”: team, board, kick-off, follow-up'] }] } },
  { id: 'kette', tafel: 'kette', titel: 'Chain story', kurz: 'Reihum weitererzählen, an der Tafel steht immer nur der letzte Satz.', fuer: 'FOS und Berufsschule',
    anleitung: 'Continue the story with one sentence. You only see the last one.',
    vorgabe: { sekunden: 0, redemittel: [], listen: [{ name: 'First sentence', eintraege: ['When I opened my laptop on Monday, there was a message from myself.', 'Nobody noticed that the new colleague never took off the headphones.', 'The train stopped between two stations, and the lights went out.'] }] } }
];

/** Gespeicherte Fassung der Lehrkraft, sonst die Vorgabe. */
export function satzFuer(art: Sprechart, eigene: Sprechsatz[] | undefined): Sprechsatz {
  return eigene?.find((s) => s.id === art.id) ?? { id: art.id, geaendert: '', ...structuredClone(art.vorgabe) };
}
export const zeilen = (text: string) => text.split('\n').map((z) => z.trim()).filter(Boolean);
export interface Gruppe { name: string; worte: string[] }
export const gruppenLesen = (eintraege: string[]): Gruppe[] => eintraege.filter((e) => e.trim()).map((e) => { const t = teilen(e); return { name: t.wort, worte: t.gesperrt }; });
/** Vier angetippte Wörter prüfen: welche Gruppe ist es, oder fehlt nur eines? */
export function gruppePruefen(gruppen: Gruppe[], wahl: string[]): { treffer: number | null; knapp: boolean } {
  const n = gruppen.map((g) => wahl.filter((w) => g.worte.includes(w)).length);
  const treffer = wahl.length === 4 ? n.indexOf(4) : -1;
  return { treffer: treffer < 0 ? null : treffer, knapp: treffer < 0 && n.includes(3) };
}
export function satzFehler(s: Sprechsatz): string | null {
  if (s.id === 'gruppen') {
    const g = gruppenLesen(s.listen[0]?.eintraege ?? []);
    if (g.length !== 4 || g.some((x) => !x.name || x.worte.length !== 4)) return 'Es braucht vier Zeilen, jede als „Gruppenname: Wort, Wort, Wort, Wort“.';
    return new Set(g.flatMap((x) => x.worte.map((w) => w.toLowerCase()))).size === 16 ? null : 'Jedes der 16 Wörter darf nur einmal vorkommen.';
  }
  if (s.id === 'impostor' && s.listen[0]?.eintraege.some((e) => e.trim() && !wortpaar(e))) return 'Jede Zeile braucht zwei verschiedene Begriffe mit Komma dazwischen.';
  const leer = s.listen.find((l) => !l.eintraege.some((e) => e.trim()));
  return leer ? `Die Liste „${leer.name}“ braucht mindestens eine Zeile.` : null;
}
/** Zieht je Liste eine Zeile. Schon Gezogenes kommt erst wieder, wenn die Liste durch ist. */
export function ziehen(s: Sprechsatz, benutzt: string[][], rnd: () => number = Math.random): { karte: string[]; benutzt: string[][] } {
  const neu = s.listen.map((l, i) => {
    const alle = l.eintraege.filter((e) => e.trim());
    let weg = benutzt[i] ?? [];
    let frei = alle.filter((e) => !weg.includes(e));
    if (!frei.length) {
      const zuletzt = weg.at(-1);
      weg = [];
      frei = alle.length > 1 ? alle.filter((e) => e !== zuletzt) : alle;
    }
    const e = frei[Math.floor(rnd() * frei.length)] ?? '';
    return { e, weg: [...weg, e] };
  });
  return { karte: neu.map((x) => x.e), benutzt: neu.map((x) => x.weg) };
}
/** „cloud: sky, data“ in Begriff und gesperrte Wörter teilen. */
export function teilen(eintrag: string): { wort: string; gesperrt: string[] } {
  const i = eintrag.indexOf(':');
  if (i < 0) return { wort: eintrag.trim(), gesperrt: [] };
  return { wort: eintrag.slice(0, i).trim(), gesperrt: eintrag.slice(i + 1).split(',').map((w) => w.trim()).filter(Boolean) };
}

// Kettengeschichte an den Handys (E294): Jede Runde ist eine Frage „Freie Antwort“ mit `kette`, dem letzten Satz je
// Geschichte, gedreht um die Rundenzahl. Aus den Fragen des Raums lassen sich alle Geschichten wieder zusammensetzen.
export const MAX_SATZ = 300;
export const MAX_GESCHICHTEN = 120;
type KettenFrage = { kette?: string[]; ketteRunde?: number; antworten: { wer: number; wert: unknown; aus?: boolean }[] };
const saetze = (f: KettenFrage) => f.antworten.filter((a) => !a.aus && typeof a.wert === 'string' && a.wert.trim()).sort((a, b) => a.wer - b.wer)
  .map((a) => ({ wer: a.wer, satz: (a.wert as string).trim().slice(0, MAX_SATZ) }));

/** Alle Geschichten der zuletzt begonnenen Kette. Ohne Antwort in einer Runde bleibt eine Geschichte, wie sie war. */
export function kettenAus(fragen: KettenFrage[]): string[][] {
  let start = -1;
  fragen.forEach((f, i) => { if (f.ketteRunde === 1) start = i; });
  if (start < 0) return [];
  const anfang = fragen[start].kette![0];
  const g = saetze(fragen[start]).slice(0, MAX_GESCHICHTEN).map((a) => [anfang, a.satz]);
  for (const f of fragen.slice(start + 1)) {
    if (!f.ketteRunde || !f.kette || !g.length) continue;
    const fertig = new Set<number>();
    for (const a of saetze(f)) {
      // dieselbe Rechnung wie im Briefkasten: Handy bekommt kette[(wer - 1) % n]
      const i = (((a.wer - 1) % f.kette.length) + f.ketteRunde - 1) % g.length;
      if (!fertig.has(i)) { g[i].push(a.satz); fertig.add(i); }
    }
  }
  return g;
}
/** Die Sätze für die nächste Runde, weitergedreht, damit man nicht die eigene Geschichte bekommt. */
export const naechsteSaetze = (g: string[][], runde: number): string[] => g.map((_, i) => g[(i + runde - 1) % g.length].at(-1)!);

/** „Wer bin ich?“ an den Handys (E312): gemischte Namen. Jeder rückt gegenüber der letzten Runde weiter. */
export function namenMischen(namen: string[], vorher: string[] = [], rnd: () => number = Math.random): string[] {
  const alle = [...new Set(namen.map((n) => n.trim().slice(0, MAX_SATZ)).filter(Boolean))].slice(0, MAX_GESCHICHTEN);
  for (let i = alle.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [alle[i], alle[j]] = [alle[j], alle[i]]; }
  // Nur die Treffer untereinander rotieren. Da die Namen eindeutig sind,
  // beseitigt das jede Wiederholung. Einen einzelnen Treffer mit einem Nachbarn tauschen.
  const gleich = alle.flatMap((name, i) => name === vorher[i] ? [i] : []);
  if (gleich.length === 1 && alle.length > 1) gleich.push((gleich[0] + 1) % alle.length);
  for (let i = 1; i < gleich.length; i++) {
    const a = gleich[i-1], b = gleich[i];
    [alle[a], alle[b]] = [alle[b], alle[a]];
  }
  return alle;
}

// Find the Impostor (E313): läuft als Rollenspiel-Frage mit vier Karten, je Handy nur die eigene.
export function wortpaar(zeile: string): [string, string] | null {
  const t = zeile.split(',').map((w) => w.trim().slice(0, 60)).filter(Boolean);
  return t.length === 2 && t[0].toLowerCase() !== t[1].toLowerCase() ? [t[0], t[1]] : null;
}
export function impostorKarten(paar: [string, string], dabei: number, rnd: () => number = Math.random) {
  const [wort, anders] = rnd() < 0.5 ? paar : [paar[1], paar[0]];
  // Ab vier Handys Karte C oder D: fünfte und sechste Person einer Gruppe bekommen A und B doppelt
  const i = dabei >= 4 ? 2 + Math.floor(rnd() * 2) : Math.floor(rnd() * Math.max(1, dabei));
  return ['A', 'B', 'C', 'D'].map((b, j) => ({ name: `Player ${b}`, text: `Your word: ${j === i ? anders : wort}` }));
}

// Tabu-Karten aus der Klasse (E314). Jede Antwort ist eine Karte „Wort: a, b, c“.
type KartenFrage = { tabu?: number; antworten: { wer: number; wert: unknown; aus?: boolean }[] };
/** Gültig: Begriff, genug verschiedene Wörter, keines enthält den Begriff. */
export function klassenKarte(text: unknown, anzahl: number): { wort: string; gesperrt: string[] } | null {
  if (typeof text !== 'string') return null;
  const { wort, gesperrt } = teilen(text.slice(0, MAX_SATZ));
  const w = wort.toLowerCase();
  const g = gesperrt.map((x) => x.toLowerCase());
  return w && g.length === anzahl && new Set(g).size === anzahl && !g.some((x) => x.includes(w) || w.includes(x)) ? { wort, gesperrt } : null;
}
/** Alle brauchbaren Karten aus den Schreibrunden, je Begriff die erste, ohne ausgeblendete. */
export function klassenKarten(fragen: KartenFrage[]): string[] {
  const karten = new Map<string, string>();
  for (const f of fragen) {
    if (!f.tabu) continue;
    for (const a of f.antworten) {
      const k = a.aus ? null : klassenKarte(a.wert, f.tabu);
      if (k && !karten.has(k.wort.toLowerCase())) karten.set(k.wort.toLowerCase(), `${k.wort}: ${k.gesperrt.join(', ')}`);
    }
  }
  return [...karten.values()];
}
/** Neue Karten zur Liste der Lehrkraft, gleiche Begriffe nur einmal (die neue gewinnt). */
export const kartenDazunehmen = (alt: string[], neu: string[]): string[] => {
  const da = new Set(neu.map((e) => teilen(e).wort.toLowerCase()));
  return [...alt.filter((e) => e.trim() && !da.has(teilen(e).wort.toLowerCase())), ...neu];
};
