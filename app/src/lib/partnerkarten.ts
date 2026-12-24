// Vorlagen für Info-Gap und Rollenspiel (E281): ein Tipp füllt alle Felder, danach frei änderbar.
// Englisch B1–C1, für FOS und Berufsschule (auch IT). Reine Daten, geprüft in tests/partnerkarten.test.ts.
import type { MitVorlage } from './typen.ts';

export interface PartnerVorlage { name: string; v: MitVorlage }
const beobachtung = (...punkte: string[]) => ({ name: 'Observer', text: 'Listen and tick what you hear. Give one tip at the end.', beobachter: true, punkte });

const h = (t: unknown) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Karten zum Ausschneiden (ohne Handys). Die Lösung steht nicht darauf. */
export function kartenBogen(v: MitVorlage): string {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Karten</title><style>
@page{margin:12mm}body{font:12pt/1.45 system-ui,sans-serif;color:#1d2125;margin:0}.k{border:1.5px dashed #666;padding:6mm;margin:0 0 6mm;break-inside:avoid;white-space:pre-wrap}h1{font-size:14pt;margin:0 0 1mm}p{margin:2mm 0}.a{font-weight:600}
</style></head><body>${(v.karten ?? []).map((k) => `<div class="k"><h1>${h(k.name)}</h1><p class="a">${h(v.text)}</p>${k.text ? `<p>${h(k.text)}</p>` : ''}${k.ziel ? `<p><b>Secret goal:</b> ${h(k.ziel)}</p>` : ''}${k.punkte?.length ? k.punkte.filter((p) => p.trim()).map((p) => `<p>☐ ${h(p)}</p>`).join('') : ''}</div>`).join('')}</body></html>`;
}

export const PARTNER_VORLAGEN: Record<'infogap' | 'rollen', PartnerVorlage[]> = {
  infogap: [
    { name: 'Terminplan', v: { art: 'infogap', text: 'Find a 60-minute slot this week for a project meeting.', karten: [
      { name: 'Partner A', text: 'Your diary:\nMon 9–12 training course\nTue 14–17 client visit\nWed free from 10\nThu 9–13 vocational school\nFri you leave at 12' },
      { name: 'Partner B', text: 'Your diary:\nMon free all day\nTue 9–11 team meeting\nWed 9–11 dentist, 13–17 workshop\nThu free from 14\nFri 9–10 phone conference' }],
      aufloesung: 'Possible: Wednesday 11–12, Thursday 14–15 or Friday 10–11.' } },
    { name: 'Bestellung', v: { art: 'infogap', text: 'Compare the order with the delivery note. Find all the mistakes.', karten: [
      { name: 'Partner A', text: 'Purchase order 4471\n20 office chairs, black\n5 standing desks, oak\n30 USB-C docking stations\nDelivery: 12 March, Gate B' },
      { name: 'Partner B', text: 'Delivery note 4471\n20 office chairs, grey\n5 standing desks, oak\n13 USB-C docking stations\nDelivery: 12 March, Gate D' }],
      aufloesung: 'Three mistakes: chair colour, number of docking stations (13 instead of 30), gate.' } },
    { name: 'IT-Ticket', v: { art: 'infogap', text: 'A user cannot print. Find the cause and agree on the next step.', karten: [
      { name: 'Partner A', text: 'You are the user.\nSince this morning nothing prints.\nThe printer display says "Ready".\nYou moved to a new desk yesterday.\nOnly answer what you are asked.' },
      { name: 'Partner B', text: 'You are IT support. Your notes:\nEach floor has its own printer.\nYour new desk is on floor 3, printer name PRN-3F.\nOld default printers stay after a move.\nAsk questions before you suggest a fix.' }],
      aufloesung: 'The old floor’s printer is still the default. Set PRN-3F as the default printer.' } },
    { name: 'Kinoabend', v: { art: 'infogap', text: 'Plan a film night. Agree on one film and a starting time.', karten: [
      { name: 'Partner A', text: 'You are free after 7 pm.\nYou have seen the thriller already.\nYou do not like films over 150 minutes.\nThe comedy: 105 min, shows at 6.30 pm and 9 pm.' },
      { name: 'Partner B', text: 'You must be home by 11.30 pm.\nThe science-fiction film: 165 min, 8 pm.\nThe thriller: 120 min, 7.45 pm.\nYou love comedies and science fiction.' }],
      aufloesung: 'The comedy at 9 pm fits both.' } }
  ],
  rollen: [
    { name: 'Reklamation', v: { art: 'rollen', text: 'A phone call about a late delivery for an important event.', karten: [
      { name: 'Customer', text: 'Your 200 printed brochures were due yesterday. Your trade fair starts in two days.', ziel: 'Get free express delivery and at least 10 % off.' },
      { name: 'Account manager', text: 'The printing machine broke down. The brochures can be ready tomorrow at noon.', ziel: 'Keep the customer without giving more than 5 % off.' },
      beobachtung('Apologises and names the problem', 'Offers a concrete solution', 'Stays polite under pressure', 'Summarises the agreement')] } },
    { name: 'Gehaltsgespräch', v: { art: 'rollen', text: 'Pay talk after your first year in the company.', karten: [
      { name: 'Employee', text: 'You have taken on the social media accounts. Followers are up by 40 %.', ziel: 'Get 200 euros more per month, or two paid training days.' },
      { name: 'Manager', text: 'The budget is tight this year. You do not want to lose this person.', ziel: 'Offer training or flexible hours before you offer money.' },
      beobachtung('Gives facts, not just wishes', 'Asks open questions', 'Suggests a compromise', 'Agrees on a next step')] } },
    { name: 'Bewerbungsgespräch', v: { art: 'rollen', text: 'Job interview for a junior position.', karten: [
      { name: 'Applicant', text: 'You finish your apprenticeship in summer. You have one gap of six months in your CV.', ziel: 'Explain the gap positively and ask about working from home.' },
      { name: 'Interviewer', text: 'You need someone who works well in a team and can start in August.', ziel: 'Find out how the applicant handles criticism.' },
      beobachtung('Gives an example for a strength', 'Answers clearly and not too long', 'Asks at least one question', 'Uses formal language')] } },
    { name: 'Spielestudio', v: { art: 'rollen', text: 'The new game is not ready. Release date: in three weeks.', karten: [
      { name: 'Developer', text: 'There are still crashes in level 4. Your team has worked late for a month.', ziel: 'Move the release by two weeks without overtime.' },
      { name: 'Marketing lead', text: 'Trailer and ads are booked. A delay costs money and trust.', ziel: 'Keep the date, even with fewer features.' },
      beobachtung('Explains reasons clearly', 'Reacts to the other side’s argument', 'Suggests an alternative', 'Reaches a decision')] } },
    { name: 'Streaming-Debatte', v: { art: 'rollen', text: 'Flat share: which streaming service do you keep?', karten: [
      { name: 'Series fan', text: 'You watch every evening. Your favourite show returns next month.', ziel: 'Keep your service and make the others pay equal shares.' },
      { name: 'Money saver', text: 'You pay too much for subscriptions you hardly use.', ziel: 'Cancel at least one service today.' }] } }
  ]
};
