// Berufsschule Englisch (P37, E284): Register-Vergleich als fertige Fragenfolge aus vorhandenen Arten.
// Dieselbe Bitte in drei Tonlagen, die Klasse bewertet den Ton und schreibt selbst eine Fassung. Reine Daten.
import type { Einstieg } from './einstiege.ts';
import type { MitVorlage } from './typen.ts';

const TON = ['Too formal', 'Just right', 'Too casual'];
const ton = (empfaenger: string, mail: string): MitVorlage => ({ art: 'umfrage', text: `To ${empfaenger}: “${mail}” How does this sound?`, optionen: [...TON] });
const b = (fach: string, text: string) => ({ fach, text });

const hilfe = (beispiele: { fach: string; text: string }[]) => ({
  zweck: 'Register erkennen und selbst treffen: Was passt zur Chefin, zu Kollegen, zur Kundschaft?',
  vorbereitung: ['Die drei Mails an deine Situation anpassen. Je Folie höchstens 300 Zeichen samt Frage.', 'Gut ist, wenn mindestens eine Fassung bewusst danebenliegt.'],
  ablauf: { du: 'Drei Abstimmungen nacheinander, jeweils nach Belegen im Text fragen. Dann eine Fassung neu schreiben lassen.', klasse: 'Ton bewerten, dann eine Mail selbst schreiben.', tafel: 'Balken je Fassung, danach die eigenen Fassungen.' },
  beispiele,
  dauer: '8 bis 12'
});

export const REGISTER: Einstieg[] = [
  {
    id: 'register-deadline', sorte: 'vorlage', fach: 'Englisch', titel: 'Three tones: a later deadline', kurz: 'Fristverlängerung an Chefin, Kollegen und Kundin. Ton bewerten, dann selbst schreiben.',
    folien: [
      ton('your boss', 'Hey, the report is gonna be late. Friday’s fine, right? Cheers'),
      ton('a colleague', 'Hi Sam, I’m running a bit behind on the report. Could you give me until Friday? Thanks!'),
      ton('a client', 'Yo, we need more time. You’ll get the stuff when it’s done.'),
      { art: 'frei', text: 'Rewrite the mail to the client in two sentences.' }
    ],
    hilfe: hilfe([b('Büro', 'Termin verschieben'), b('Medien', 'Druckdaten kommen später'), b('IT', 'Release verzögert sich')])
  },
  {
    id: 'register-no', sorte: 'vorlage', fach: 'Englisch', titel: 'Three tones: saying no', kurz: 'Eine Anfrage ablehnen, ohne unhöflich zu werden. Ton bewerten, dann selbst schreiben.',
    folien: [
      ton('a client', 'Dear Ms Lee, I regret to inform you that we are regrettably unable to accommodate your esteemed request at this juncture.'),
      ton('a colleague', 'No. Not my job.'),
      ton('your boss', 'I’d like to help, but I’m fully booked this week. Could we look at it on Monday?'),
      { art: 'frei', text: 'Say no to the colleague in a friendly way.' }
    ],
    hilfe: hilfe([b('Büro', 'Zusatzaufgabe ablehnen'), b('Medien', 'Änderung nach Freigabe'), b('IT', 'Feature außerhalb des Auftrags')])
  }
];
