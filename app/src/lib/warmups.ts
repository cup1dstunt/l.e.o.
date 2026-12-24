// Warm-ups Englisch, 3 bis 10 Minuten (E280, Backlog W1–W3 und W9–W11). Wie die Stundeneinstiege: keine neuen Formate,
// sondern ausgefüllte Fragenfolgen aus vorhandenen Arten. Aktuelle Inhalte (Schlagzeilen, Bild) trägt die Lehrkraft ein,
// es liegen keine fremden Texte oder Bilder bei. Reine Daten (tests/einstiege.test.ts).
import type { Einstieg } from './einstiege.ts';

const b = (fach: string, text: string) => ({ fach, text });

export const WARMUPS: Einstieg[] = [
  {
    id: 'warmup-hot-take', sorte: 'vorlage', fach: 'Englisch', titel: 'Hot Take', kurz: 'Berufsschule und FOS · 5 bis 8 Min. These auf der Meinungslinie, dann ein Satz Begründung.',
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
    id: 'warmup-real-or-fake', sorte: 'vorlage', fach: 'Englisch', titel: 'Real or fake?', kurz: 'Berufsschule · 5 Min. Drei Schlagzeilen, eine ist erfunden. Abstimmen und begründen.',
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
    id: 'warmup-emoji-plot', sorte: 'vorlage', fach: 'Englisch', titel: 'Emoji plot', kurz: 'Berufsschule · 3 bis 5 Min. Film, Serie oder Spiel aus Emojis erraten und beschreiben.',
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
    id: 'warmup-picture-60', sorte: 'vorlage', fach: 'Englisch', titel: 'Picture in 60 seconds', kurz: 'FOS · 5 Min. Cartoon beschreiben, dann in einem Satz deuten. Übt die Bildanalyse.',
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
    id: 'warmup-explain-simply', sorte: 'vorlage', fach: 'Englisch', titel: 'Explain it simply', kurz: 'IT · 5 bis 8 Min. Einen Fachbegriff ohne Fachwörter erklären.',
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
    id: 'warmup-patch-notes', sorte: 'vorlage', fach: 'Englisch', titel: 'Patch notes', kurz: 'IT · 8 Min. Eine Alltagsnervigkeit als Update-Hinweis formulieren.',
    folien: [{ art: 'frei', text: 'Write one patch note that fixes something annoying in daily life. Example: “Fixed: the printer now works on the first try.”' }],
    hilfe: {
      zweck: 'Knapp und genau schreiben, mit Passiv und present perfect („Fixed“, „has been improved“).',
      vorbereitung: ['Nichts. Bei Bedarf das Thema eingrenzen, etwa Schule, Pendeln oder Büro.'],
      ablauf: { du: 'Starten, die Hinweise vorlesen, eine Sprachform herausgreifen.', klasse: 'Einen Update-Hinweis schreiben.', tafel: 'Die gesammelten Patch Notes.' },
      beispiele: [b('Schule', 'Added: a second coffee machine.'), b('Pendeln', 'Fixed: trains no longer vanish from the app.'), b('Büro', 'Improved: meetings now end on time.')],
      dauer: '8'
    }
  }
];
