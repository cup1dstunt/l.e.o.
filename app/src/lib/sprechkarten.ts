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
  id: 'minute' | 'smalltalk' | 'pitch' | 'verboten';
  titel: string;
  kurz: string;
  /** Spielerische Formate sind bis Juli 2027 nur für die Berufsschule gedacht. */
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
  { id: 'pitch', titel: 'Pitch it', kurz: 'Produkt und Zielgruppe werden gezogen, 30 Sekunden Werbung.', fuer: 'Berufsschule',
    anleitung: 'Sell the product to this target group.',
    vorgabe: { sekunden: 30, listen: [
      { name: 'Product', eintraege: ['a smart water bottle', 'a podcast app', 'noise-cancelling headphones', 'a four-day-week planner', 'a reusable coffee cup'] },
      { name: 'Target group', eintraege: ['busy parents', 'retired people', 'gamers', 'your boss', 'first-year apprentices'] }],
      redemittel: ['Have you ever …?', 'Imagine …', 'What makes it special is …', 'Try it today.'] } },
  { id: 'verboten', titel: 'Say it without', kurz: 'Einen Begriff erklären, ohne die gesperrten Wörter zu nennen.', fuer: 'Berufsschule',
    anleitung: 'Explain the word to your partner. Do not say the words below it.',
    vorgabe: { sekunden: 60, listen: [{ name: 'Word', eintraege: ['cloud: sky, data, server', 'deadline: date, time, finish', 'invoice: money, pay, bill', 'password: secret, log in, letters', 'meeting: talk, people, room'] }],
      redemittel: ['It is something that …', 'You use it when …', 'It is similar to …'] } }
];

/** Gespeicherte Fassung der Lehrkraft, sonst die Vorgabe. */
export function satzFuer(art: Sprechart, eigene: Sprechsatz[] | undefined): Sprechsatz {
  return eigene?.find((s) => s.id === art.id) ?? { id: art.id, geaendert: '', ...structuredClone(art.vorgabe) };
}
export const zeilen = (text: string) => text.split('\n').map((z) => z.trim()).filter(Boolean);
export function satzFehler(s: Sprechsatz): string | null {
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
