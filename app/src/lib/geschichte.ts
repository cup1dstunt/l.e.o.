// Entscheidungsgeschichte (P35, E282): Eine Situation, zwei oder drei Antworten, die Klasse wählt und sieht die Folgen.
// Reine Daten und Prüfungen ohne Browser (tests/geschichte.test.ts). Die erste Station ist der Anfang,
// eine Station ohne Antworten ist ein Ende.

export type Ausgang = 'gut' | 'mittel' | 'schlecht';
export interface Wahl { text: string; ziel: string }
export interface Station { id: string; text: string; wahlen: Wahl[]; ausgang?: Ausgang }
export interface Geschichte { id: string; titel: string; frage?: string; stationen: Station[]; geaendert: string }

export const AUSGANG: Record<Ausgang, string> = { gut: 'Gut gelaufen', mittel: 'Teils, teils', schlecht: 'Schiefgegangen' };
export const MAX_STATIONEN = 20;
export const MAX_WAHLEN = 3;

export const istEnde = (s: Station) => s.wahlen.length === 0;

/** Erster Fehler in Klartext, sonst null. */
export function geschichteFehler(g: Geschichte): string | null {
  if (!g.titel.trim()) return 'Gib der Geschichte einen Titel.';
  if (!g.stationen.length) return 'Lege mindestens eine Station an.';
  const ids = new Set(g.stationen.map((s) => s.id));
  for (const [i, s] of g.stationen.entries()) {
    if (!s.text.trim()) return `Station ${i + 1}: Beschreibe die Situation.`;
    if (istEnde(s)) continue;
    if (s.wahlen.length < 2) return `Station ${i + 1}: Zwei Antworten braucht es mindestens, oder mach sie zum Ende.`;
    if (s.wahlen.some((w) => !w.text.trim())) return `Station ${i + 1}: Eine Antwort ist noch leer.`;
    if (s.wahlen.some((w) => !ids.has(w.ziel))) return `Station ${i + 1}: Wähle für jede Antwort, wohin sie führt.`;
    if (new Set(s.wahlen.map((w) => w.text.trim().toLowerCase())).size !== s.wahlen.length) return `Station ${i + 1}: Zwei Antworten sind gleich.`;
  }
  const da = erreichbar(g);
  if (!g.stationen.some((s) => istEnde(s) && da.has(s.id))) return 'Vom Anfang aus führt noch kein Weg zu einem Ende.';
  return null;
}

/** Ids aller Stationen, die vom Anfang aus erreichbar sind. */
export function erreichbar(g: Geschichte): Set<string> {
  const da = new Set<string>();
  const offen = g.stationen.length ? [g.stationen[0].id] : [];
  while (offen.length) {
    const id = offen.pop()!;
    if (da.has(id)) continue;
    da.add(id);
    for (const w of g.stationen.find((s) => s.id === id)?.wahlen ?? []) if (w.ziel) offen.push(w.ziel);
  }
  return da;
}

/** Kopie mit neuer Id (aus Vorlagen wird nie die Vorlage selbst bearbeitet). */
export const geschichteKopie = (g: Geschichte, id: string, jetzt = new Date().toISOString()): Geschichte => ({ ...structuredClone(g), id, geaendert: jetzt });

const s = (id: string, text: string, wahlen: [string, string][]): Station => ({ id, text, wahlen: wahlen.map(([t, ziel]) => ({ text: t, ziel })) });
const e = (id: string, ausgang: Ausgang, text: string): Station => ({ id, text, wahlen: [], ausgang });

export const GESCHICHTEN_VORLAGEN: (Geschichte & { kurz: string })[] = [
  {
    id: 'vorlage-client', titel: 'The unhappy client', kurz: 'Berufsschule · Reklamation am Telefon', geaendert: '',
    frage: 'Which sentence calmed the client down most, and why?',
    stationen: [
      s('a', 'A client calls: “The brochures arrived this morning and the colours are completely wrong. Our event is on Friday!” You answer the phone.', [['“I’m really sorry to hear that. Could you describe what’s wrong?”', 'b'], ['“That’s strange. You approved the proof, didn’t you?”', 'c']]),
      s('b', 'The client explains: the logo looks purple instead of blue. They sound calmer, but Friday is close.', [['“I’ll check the print file and call you back within an hour.”', 'd'], ['“Don’t worry, we’ll reprint everything for free by tomorrow.”', 'e']]),
      s('c', 'Silence. Then: “Are you saying this is our fault? I want to speak to your manager.”', [['“I didn’t mean that. Let’s look at it together. What exactly do you see?”', 'b'], ['“My manager is busy at the moment.”', 'f']]),
      e('d', 'gut', 'You call back after 40 minutes with a solution and a clear timeline. The client thanks you.'),
      e('e', 'mittel', 'The client is happy for now. Your boss is not: nobody has checked whose mistake it was or whether tomorrow is possible.'),
      e('f', 'schlecht', 'The client hangs up and writes a complaint to the management.')
    ]
  },
  {
    id: 'vorlage-london', titel: 'Feedback from London', kurz: 'Berufsschule · indirekte Kritik verstehen (DE und UK)', geaendert: '',
    frage: 'What did your British colleague really mean? How would you have said it in German?',
    stationen: [
      s('a', 'You present your campaign idea to a colleague in London. She says: “That’s an interesting approach. I wonder if we might consider a few other options as well.”', [['“Great, I’m glad you like it. I’ll start on it today.”', 'b'], ['“Thanks. Which parts would you change?”', 'c']]),
      s('b', 'Two days later she sees your finished draft: “Oh. I thought we were still discussing this.”', [['“But you said it was interesting!”', 'd'], ['“Sorry, I misread that. Could we go through your concerns now?”', 'e']]),
      s('c', '“Well, it might be worth looking at the budget,” she says, “and possibly the target group.”', [['“So you think it’s too expensive and aimed at the wrong people?”', 'e'], ['“The budget is fine. I checked it.”', 'd']]),
      e('d', 'schlecht', 'The meeting gets tense. She stops giving you feedback directly and talks to your boss instead.'),
      e('e', 'gut', 'You talk openly about budget and target group and agree on a second version together.')
    ]
  },
  {
    id: 'vorlage-hostel', titel: 'Booking trouble', kurz: 'FOS und Berufsschule · Reisen, höflich bleiben', geaendert: '',
    frage: 'Which phrases help you to stay polite and still get what you need?',
    stationen: [
      s('a', 'You arrive at a hostel in Dublin late at night. The receptionist says: “I’m afraid there is no booking under your name.”', [['“Could you check again, please? I have the confirmation here.”', 'b'], ['“That’s impossible! I paid for this!”', 'c']]),
      s('b', 'She finds it: the booking is for next month. All dorm beds are taken tonight.', [['“I see, that was my mistake. Is there anywhere nearby you could recommend?”', 'd'], ['“Then you have to give me a room anyway.”', 'e']]),
      s('c', '“Please don’t shout. I’m trying to help you,” she says.', [['“Sorry, it’s been a long day. Here is my confirmation.”', 'b'], ['“I want your manager. Now.”', 'e']]),
      e('d', 'gut', 'She calls a hostel around the corner, gets you a bed and draws the way on a map.'),
      e('e', 'schlecht', '“There is nothing I can do.” You are standing in the street with your suitcase.')
    ]
  }
];
