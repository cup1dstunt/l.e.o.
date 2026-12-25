// Warm-ups Englisch, 3 bis 10 Minuten (E280, E289, E291, Backlog W1–W13, P40, P44). Wie die Stundeneinstiege: keine neuen Formate,
// sondern ausgefüllte Fragenfolgen aus vorhandenen Arten. Aktuelle Inhalte (Schlagzeilen, Bild) trägt die Lehrkraft ein,
// es liegen keine fremden Texte oder Bilder bei. Reine Daten (tests/einstiege.test.ts).
import type { Einstieg } from './einstiege.ts';

const b = (fach: string, text: string) => ({ fach, text });

export const WARMUPS: Einstieg[] = [
  {
    id: 'warmup-hot-take', sorte: 'vorlage', fach: 'Englisch', ziel: ['fos', 'bs'], minuten: 8, titel: 'Hot Take', kurz: 'Berufsschule und FOS · 5 bis 8 Min. These auf der Meinungslinie, dann ein Satz Begründung.',
    folien: [
      { art: 'linie', text: 'Hot take: Streaming has ruined the cinema.' },
      { art: 'frei', text: 'Give one reason for your position. Start with “I think … because …”' }
    ],
    hilfe: {
      zweck: 'Ins Sprechen kommen: erst Stellung beziehen, dann begründen.',
      vorbereitung: ['These in Folie 1 durch eine aktuelle ersetzen. Sie sollte zwei Seiten haben.'],
      ablauf: { du: 'Meinungslinie starten, kurz zu zweit reden lassen, dann Begründungen sammeln. Wer mag, fragt die These am Ende noch einmal.', klasse: 'Regler setzen, danach einen Satz schreiben.', tafel: 'Verteilung der Zustimmung, danach die Begründungen.' },
      beispiele: [b('Popkultur', 'Sequels are never as good as the original.'), b('IT', 'Every office job needs basic coding skills.'), b('Gesellschaft', 'A four-day week should be the standard.')],
      dauer: '5 bis 8'
    }
  },
  {
    id: 'warmup-real-or-fake', sorte: 'vorlage', fach: 'Englisch', ziel: ['fos', 'bs'], minuten: 5, titel: 'Real or fake?', kurz: 'Berufsschule und FOS · 5 Min. Drei Schlagzeilen, eine ist erfunden. Abstimmen und begründen.',
    folien: [
      { art: 'umfrage', text: 'Which headline is fake?', optionen: ['A: replace with a real headline', 'B: replace with a real headline', 'C: replace with your invented one'] },
      { art: 'frei', text: 'What made you suspicious? One sentence.' }
    ],
    hilfe: {
      zweck: 'Schlagzeilen genau lesen und Zweifel auf Englisch begründen.',
      vorbereitung: ['Zwei echte Schlagzeilen aus einer Quelle deiner Wahl eintragen, dazu eine erfundene.', 'Vorher merken, welche erfunden ist. Die Umfrage löst nicht selbst auf.'],
      ablauf: { du: 'Abstimmen lassen, Begründungen sammeln, auflösen und die Quellen zeigen.', klasse: 'Eine Schlagzeile wählen, einen Satz schreiben.', tafel: 'Balken, danach die Begründungen.' },
      beispiele: [b('Popkultur', 'Drei Meldungen zu Filmen oder Musik'), b('IT', 'Drei Meldungen zu Technik oder Games'), b('Gesellschaft', 'Drei Meldungen der Woche')],
      dauer: '5'
    }
  },
  {
    id: 'warmup-emoji-plot', sorte: 'vorlage', fach: 'Englisch', ziel: ['fos', 'bs'], minuten: 5, titel: 'Emoji plot', kurz: 'Berufsschule und FOS · 3 bis 5 Min. Film, Serie oder Spiel aus Emojis erraten und beschreiben.',
    folien: [{ art: 'frei', text: '🦁👑🌅 Which film is it? Name it and sum up the plot in two sentences.' }],
    hilfe: {
      zweck: 'Kurz zusammenfassen, was man kennt, mit present simple.',
      vorbereitung: ['Emojis und Frage anpassen. Für mehrere Titel weitere Folien „Freie Antwort“ ergänzen.'],
      ablauf: { du: 'Starten, raten lassen, auflösen und zwei Zusammenfassungen besprechen.', klasse: 'Titel und zwei Sätze eintippen.', tafel: 'Die Emojis, danach die Antworten.' },
      beispiele: [b('Film', '🚢🧊💔'), b('Serie', '🧪👨‍🏫💰'), b('Games', '🧱⛏️🌙')],
      dauer: '3 bis 5'
    }
  },
  {
    id: 'warmup-picture-60', sorte: 'vorlage', fach: 'Englisch', ziel: ['fos'], minuten: 5, titel: 'Picture in 60 seconds', kurz: 'FOS · 5 Min. Cartoon beschreiben, dann in einem Satz deuten. Übt die Bildanalyse.',
    folien: [
      { art: 'frei', text: 'Describe the picture on the board in one sentence. Use “In the foreground …” or “In the background …”.' },
      { art: 'frei', text: 'What is the message? Start with “The cartoon suggests that …”' }
    ],
    hilfe: {
      zweck: 'Beschreiben und Deuten trennen, wie in der Bildanalyse.',
      vorbereitung: ['Cartoon oder Foto bereithalten, zum Beispiel als PDF in der Tafel-Ansicht.'],
      ablauf: { du: 'Bild zeigen, erst beschreiben lassen, dann deuten. Je zwei Sätze gemeinsam verbessern.', klasse: 'Zweimal einen Satz schreiben.', tafel: 'Die Sätze der Klasse.' },
      beispiele: [b('Media', 'Cartoon zu Social Media'), b('Travel', 'Foto eines überfüllten Urlaubsorts'), b('Environment', 'Karikatur zu Konsum')],
      dauer: '5'
    }
  },
  {
    id: 'warmup-explain-simply', sorte: 'vorlage', fach: 'Englisch', ziel: ['it'], minuten: 8, titel: 'Explain it simply', kurz: 'IT · 5 bis 8 Min. Einen Fachbegriff ohne Fachwörter erklären.',
    folien: [{ art: 'frei', text: 'Explain “cache” to your grandparents. No technical words.' }],
    hilfe: {
      zweck: 'Fachwissen verständlich auf Englisch erklären, wie im Kundengespräch.',
      vorbereitung: ['Begriff anpassen, passend zum Lernfeld.'],
      ablauf: { du: 'Starten, Erklärungen zeigen und gemeinsam die klarste auswählen.', klasse: 'Ein bis zwei Sätze schreiben.', tafel: 'Alle Erklärungen nebeneinander.' },
      beispiele: [b('Netzwerk', 'firewall'), b('Software', 'API'), b('Games', 'lag')],
      dauer: '5 bis 8'
    }
  },
  {
    id: 'warmup-patch-notes', sorte: 'vorlage', fach: 'Englisch', ziel: ['it'], minuten: 8, titel: 'Patch notes', kurz: 'IT · 8 Min. Eine Alltagsnervigkeit als Update-Hinweis formulieren.',
    folien: [{ art: 'frei', text: 'Write one patch note that fixes something annoying in daily life. Example: “Fixed: the printer now works on the first try.”' }],
    hilfe: {
      zweck: 'Knapp und genau schreiben, mit Passiv und present perfect („Fixed“, „has been improved“).',
      vorbereitung: ['Nichts. Bei Bedarf das Thema eingrenzen, etwa Schule, Pendeln oder Büro.'],
      ablauf: { du: 'Starten, die Hinweise vorlesen, eine Sprachform herausgreifen.', klasse: 'Einen Update-Hinweis schreiben.', tafel: 'Die gesammelten Patch Notes.' },
      beispiele: [b('Schule', 'Added: a second coffee machine.'), b('Pendeln', 'Fixed: trains no longer vanish from the app.'), b('Büro', 'Improved: meetings now end on time.')],
      dauer: '8'
    }
  },
  {
    id: 'warmup-next', sorte: 'vorlage', fach: 'Englisch', ziel: ['fos', 'bs'], minuten: 5, titel: 'What happens next?', kurz: 'Berufsschule und FOS · 3 bis 5 Min. Standbild oder Plakat zeigen, Vermutung in einem Satz.',
    folien: [
      { art: 'frei', text: 'Look at the picture on the board. What happens next? Start with “I think … is going to …”' }
    ],
    hilfe: {
      zweck: 'Vermutungen äußern, mit going to und will.',
      vorbereitung: ['Eigenes Standbild oder Plakat bereithalten, zum Beispiel als PDF in der Tafel-Ansicht.'],
      ablauf: { du: 'Bild zeigen, Sätze sammeln, die spannendsten Vermutungen besprechen.', klasse: 'Einen Satz schreiben.', tafel: 'Die Vermutungen der Klasse.' },
      beispiele: [b('Film', 'Standbild kurz vor der Wendung'), b('Alltag', 'Foto einer vollen Haustür')],
      dauer: '3 bis 5'
    }
  },
  {
    id: 'warmup-would-you-rather', sorte: 'vorlage', fach: 'Englisch', ziel: ['fos', 'bs'], minuten: 5, titel: 'Would you rather …?', kurz: 'Berufsschule und FOS · 3 bis 5 Min. Zwei Möglichkeiten, wählen und begründen.',
    folien: [
      { art: 'umfrage', text: 'Would you rather work from home forever or never again?', optionen: ['Work from home forever', 'Never work from home again'] },
      { art: 'frei', text: 'Why? Start with “I would rather … because …”' }
    ],
    hilfe: {
      zweck: 'Eine Wahl treffen und mit would rather begründen.',
      vorbereitung: ['Frage und beide Möglichkeiten anpassen.'],
      ablauf: { du: 'Abstimmen lassen, dann je Seite zwei Begründungen besprechen.', klasse: 'Eine Seite wählen, einen Satz schreiben.', tafel: 'Balken, danach die Begründungen.' },
      beispiele: [b('Travel', 'Would you rather travel by train or by plane?'), b('IT', 'Would you rather lose your phone or your laptop?')],
      dauer: '3 bis 5'
    }
  },
  {
    id: 'warmup-word-of-week', sorte: 'vorlage', fach: 'Englisch', ziel: ['fos', 'bs'], minuten: 5, titel: 'Word of the week', kurz: 'Berufsschule und FOS · 5 Min. Neuen Ausdruck raten, dann selbst benutzen.',
    folien: [
      { art: 'frei', text: 'What do you think “doomscrolling” means? Guess in one sentence.' },
      { art: 'frei', text: 'Now use “doomscrolling” in a sentence about yourself.' }
    ],
    hilfe: {
      zweck: 'Ein Wort aus dem Kontext erschließen und sofort anwenden.',
      vorbereitung: ['Ausdruck in beiden Folien ersetzen.'],
      ablauf: { du: 'Raten lassen, Bedeutung klären, dann eigene Sätze sammeln.', klasse: 'Zweimal einen Satz schreiben.', tafel: 'Vermutungen, danach eigene Sätze.' },
      beispiele: [b('Popkultur', 'side quest'), b('Arbeit', 'quiet quitting'), b('IT', 'rubber ducking')],
      dauer: '5'
    }
  },
  {
    id: 'warmup-bug-hunt', sorte: 'vorlage', fach: 'Englisch', ziel: ['fos', 'bs'], minuten: 5, titel: 'Bug hunt', kurz: 'Berufsschule und FOS · 5 Min. Typische Fehler und falsche Freunde finden.',
    folien: [
      { art: 'fehler', text: 'Find the bugs: which sentences are wrong? Correct them.', optionen: ['I become a new laptop next week.', 'She has worked here since 2024.', 'Can you give me an information?', 'He is good at solving problems.', 'We meet us at nine.'], korrekturen: ['I am getting a new laptop next week.', '', 'Can you give me some information?', '', 'We meet at nine.'] }
    ],
    hilfe: {
      zweck: 'Typische Fehler selbst erkennen und verbessern.',
      vorbereitung: ['Sätze durch Fehler aus den letzten Texten ersetzen, ohne Namen. Richtige Sätze ohne Korrektur lassen.'],
      ablauf: { du: 'Starten, dann die Korrekturen gemeinsam begründen.', klasse: 'Fehlerhafte Sätze markieren und verbessern.', tafel: 'Die Sätze, danach die Auflösung.' },
      beispiele: [b('False friends', 'become und get, actual und current'), b('Grammar', 'since und for')],
      dauer: '5'
    }
  },
  {
    id: 'warmup-seven-words', sorte: 'vorlage', fach: 'Englisch', ziel: ['fos', 'bs'], minuten: 5, titel: 'Seven-word headline', kurz: 'Berufsschule und FOS · 3 bis 5 Min. Ein Ereignis oder die letzte Stunde in höchstens sieben Wörtern.',
    folien: [
      { art: 'frei', text: 'Write a headline of no more than seven words about something that happened this week.' }
    ],
    hilfe: {
      zweck: 'Auf den Kern verdichten, Wortwahl schärfen.',
      vorbereitung: ['Nichts. Für einen Rückblick „about our last lesson“ einsetzen.'],
      ablauf: { du: 'Schlagzeilen zeigen und gemeinsam die stärkste wählen.', klasse: 'Eine Schlagzeile schreiben.', tafel: 'Alle Schlagzeilen.' },
      beispiele: [b('Woche', 'Nachricht, Spiel, Serienfinale'), b('Unterricht', 'die letzte Stunde')],
      dauer: '3 bis 5'
    }
  },
  {
    id: 'warmup-song-line', sorte: 'vorlage', fach: 'Englisch', ziel: ['fos', 'bs'], minuten: 5, titel: 'Finish the line', kurz: 'Berufsschule und FOS · 5 Min. Songzeile mit Lücke ergänzen und über die Aussage sprechen.',
    folien: [
      { art: 'frei', text: 'Fill the gap: (type a song line here and replace one word with ___)' },
      { art: 'frei', text: 'What is the line about? One sentence.' }
    ],
    hilfe: {
      zweck: 'Genau hinhören oder lesen und über die Aussage sprechen.',
      vorbereitung: ['In Folie 1 eine Zeile deiner Wahl eintragen und ein Wort durch ___ ersetzen. Es liegen keine Liedtexte bei.'],
      ablauf: { du: 'Ergänzen lassen, auflösen, ggf. die Stelle abspielen und über die Aussage sprechen.', klasse: 'Wort eintippen, dann einen Satz schreiben.', tafel: 'Die Vorschläge, danach die Deutungen.' },
      beispiele: [b('Musik', 'ein aktueller Song, den die Klasse kennt')],
      dauer: '5'
    }
  },
  {
    id: 'warmup-ranking', sorte: 'vorlage', fach: 'Englisch', ziel: ['fos', 'bs'], minuten: 8, titel: 'Defend your ranking', kurz: 'Berufsschule und FOS · 5 bis 8 Min. Punkte auf fünf Dinge verteilen und Abweichungen begründen.',
    folien: [
      { art: 'budget', text: 'What could you not live without? Give your 10 points: the more you need it, the more points.', optionen: ['Smartphone', 'Streaming', 'Headphones', 'Coffee', 'Public transport'], budget: 10 },
      { art: 'frei', text: 'Where do you disagree with the class ranking? Why?' }
    ],
    hilfe: {
      zweck: 'Prioritäten setzen und eine abweichende Meinung begründen.',
      vorbereitung: ['Frage und bis zu sechs Einträge anpassen.'],
      ablauf: { du: 'Verteilen lassen, die Rangfolge der Klasse zeigen, dann Abweichungen begründen lassen.', klasse: '10 Punkte verteilen, dann einen Satz schreiben.', tafel: 'Die Rangfolge der Klasse.' },
      beispiele: [b('Popkultur', 'fünf Serien'), b('IT', 'fünf Apps oder Erfindungen')],
      dauer: '5 bis 8'
    }
  },
  {
    id: 'warmup-balloon', sorte: 'vorlage', fach: 'Englisch', ziel: ['fos', 'bs'], minuten: 10, titel: 'Balloon debate', kurz: 'Berufsschule und FOS · 10 Min. Jede Rolle verteidigt ihren Platz im Ballon, die Klasse stimmt ab.',
    folien: [
      { art: 'umfrage', text: 'The balloon is losing height. Who has to leave?', optionen: ['The nurse', 'The software developer', 'The chef', 'The comedian'] },
      { art: 'frei', text: 'Which argument convinced you most? One sentence.' }
    ],
    hilfe: {
      zweck: 'Überzeugend sprechen und auf andere Argumente reagieren.',
      vorbereitung: ['Rollen anpassen, gern bekannte Berufe aus den Ausbildungsgängen.', 'Vier Freiwillige übernehmen je eine Rolle und bekommen zwei Minuten Vorbereitung.'],
      ablauf: { du: 'Jede Rolle spricht 45 Sekunden vom Platz aus, dann abstimmen.', klasse: 'Zuhören, abstimmen, einen Satz schreiben.', tafel: 'Die Stimmen je Rolle.' },
      beispiele: [b('Medien', 'producer, editor, influencer, camera operator'), b('IT', 'admin, designer, tester, developer')],
      dauer: '10'
    }
  },
  {
    id: 'warmup-sentence-auction', sorte: 'vorlage', fach: 'Englisch', ziel: ['fos', 'bs'], minuten: 10, titel: 'Sentence auction', kurz: 'Berufsschule und FOS · 8 bis 10 Min. Auf die Sätze bieten, die man für richtig hält.',
    folien: [
      { art: 'budget', text: 'You have 10 coins. Bid only on the sentences you think are correct.', optionen: ['I look forward to hearing from you.', 'Please send me the informations.', 'We have been waiting since Monday.', 'I am interesting in your offer.', 'Could you tell me where the office is?', 'He suggested me to call you.'], budget: 10 }
    ],
    hilfe: {
      zweck: 'Genau lesen und über Richtigkeit diskutieren.',
      vorbereitung: ['Sätze anpassen: einige richtig, einige mit typischem Fehler (höchstens 80 Zeichen).', 'Vorher merken, welche richtig sind. Die Auswertung löst nicht selbst auf.'],
      ablauf: { du: 'Zu zweit beraten lassen, bieten, dann auflösen und die falschen Sätze gemeinsam verbessern.', klasse: '10 Münzen auf die Sätze verteilen.', tafel: 'Die Sätze nach gebotenen Münzen.' },
      beispiele: [b('E-Mail', 'Sätze aus Geschäftsmails'), b('Grammar', 'since und for, Gerund')],
      dauer: '8 bis 10'
    }
  }
];

export type WarmupZiel = 'fos' | 'bs' | 'it';
/** Filter (P45): „Berufsschule“ schließt die IT-Vorlagen ein; kurz = höchstens 5 Minuten. */
export function warmupsGefiltert(liste: Einstieg[], ziel: WarmupZiel | '', kurz: boolean): Einstieg[] {
  return liste.filter((e) => (!ziel || e.ziel?.includes(ziel) || (ziel === 'bs' && e.ziel?.includes('it'))) && (!kurz || (e.minuten ?? 99) <= 5));
}
