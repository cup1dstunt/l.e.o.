// Vorlagen für Info-Gap und Rollenspiel (E281): ein Tipp füllt alle Felder, danach frei änderbar.
// Englisch B1–C1, für FOS und Berufsschule (auch IT). Reine Daten, geprüft in tests/partnerkarten.test.ts.
import type { MitVorlage } from './typen.ts';

export interface PartnerVorlage { name: string; gruppe?: string; v: MitVorlage }
const beobachtung = (...punkte: string[]) => ({ name: 'Observer', text: 'Listen and tick what you hear. Give one tip at the end.', beobachter: true, punkte });

const h = (t: unknown) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Karten zum Ausschneiden (ohne Handys). Die Lösung steht nicht darauf. */
export function kartenBogen(v: MitVorlage): string {
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Karten</title><style>
@page{margin:12mm}body{font:12pt/1.45 system-ui,sans-serif;color:#1d2125;margin:0}.k{border:1.5px dashed #666;padding:6mm;margin:0 0 6mm;break-inside:avoid;white-space:pre-wrap}h1{font-size:14pt;margin:0 0 1mm}p{margin:2mm 0}.a{font-weight:600}
</style></head><body>${(v.karten ?? []).map((k) => `<div class="k"><h1>${h(k.name)}</h1><p class="a">${h(v.text)}</p>${k.text ? `<p>${h(k.text)}</p>` : ''}${k.ziel ? `<p><b>Secret goal:</b> ${h(k.ziel)}</p>` : ''}${k.redemittel ? `<p><b>Useful phrases:</b>\n${h(k.redemittel)}</p>` : ''}${k.punkte?.length ? k.punkte.filter((p) => p.trim()).map((p) => `<p>☐ ${h(p)}</p>`).join('') : ''}</div>`).join('')}${v.wendung ? `<div class="k"><h1>Twist${v.wendungAn !== undefined && v.karten?.[v.wendungAn] ? ` for ${h(v.karten[v.wendungAn].name)}` : ''} (hand out later)</h1><p>${h(v.wendung)}</p></div>` : ''}</body></html>`;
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
    { name: 'Reklamation', gruppe: 'Telefon', v: { art: 'rollen', text: 'A phone call about a late delivery for an important event.', vorbereitung: 2, telefon: true, wendung: 'The courier has just called: the van is full. Only 100 brochures can arrive tomorrow.', wendungAn: 1, nachfass: 'Write a short email that confirms what you agreed.', karten: [
      { name: 'Customer', text: 'Your 200 printed brochures were due yesterday. Your trade fair starts in two days.', ziel: 'Get free express delivery and at least 10 % off.', redemittel: 'I’m calling about our order.\nI’m afraid this is not acceptable.\nWhat can you do for us?\nCould you confirm that by email?' },
      { name: 'Account manager', text: 'The printing machine broke down. The brochures can be ready tomorrow at noon.', ziel: 'Keep the customer without giving more than 5 % off.', redemittel: 'I’m very sorry about the delay.\nWhat I can offer is …\nWould it help if …?\nLet me just confirm what we agreed.' },
      beobachtung('Apologises and names the problem', 'Offers a concrete solution', 'Stays polite under pressure', 'Summarises the agreement')] } },
    { name: 'Gehaltsgespräch', gruppe: 'Gespräch', v: { art: 'rollen', text: 'Pay talk after your first year in the company.', vorbereitung: 2, wendung: 'An email from head office: all pay rises are frozen until July.', wendungAn: 1, nachfass: 'Write a short follow-up email: thank the other person and sum up the result.', karten: [
      { name: 'Employee', text: 'You have taken on the social media accounts. Followers are up by 40 %.', ziel: 'Get 200 euros more per month, or two paid training days.', redemittel: 'Over the past year I have …\nI would like to discuss my salary.\nCould we consider …?' },
      { name: 'Manager', text: 'The budget is tight this year. You do not want to lose this person.', ziel: 'Offer training or flexible hours before you offer money.', redemittel: 'We really value your work.\nWhat matters most to you?\nWhat I can offer instead is …' },
      beobachtung('Gives facts, not just wishes', 'Asks open questions', 'Suggests a compromise', 'Agrees on a next step')] } },
    { name: 'Bewerbungsgespräch', gruppe: 'Gespräch', v: { art: 'rollen', text: 'Job interview for a junior position.', karten: [
      { name: 'Applicant', text: 'You finish your apprenticeship in summer. You have one gap of six months in your CV.', ziel: 'Explain the gap positively and ask about working from home.', redemittel: 'During that time I …\nOne of my strengths is …\nMay I ask how your team works?' },
      { name: 'Interviewer', text: 'You need someone who works well in a team and can start in August.', ziel: 'Find out how the applicant handles criticism.', redemittel: 'Tell me about a time when …\nHow did you react?\nDo you have any questions for us?' },
      beobachtung('Gives an example for a strength', 'Answers clearly and not too long', 'Asks at least one question', 'Uses formal language')] } },
    { name: 'Spielestudio', gruppe: 'Gespräch', v: { art: 'rollen', text: 'The new game is not ready. Release date: in three weeks.', vorbereitung: 2, wendung: 'Breaking news: a big competitor will release a similar game on your date.', karten: [
      { name: 'Developer', text: 'There are still crashes in level 4. Your team has worked late for a month.', ziel: 'Move the release by two weeks without overtime.', redemittel: 'The problem is that …\nIf we release now, …\nWhat if we …?' },
      { name: 'Marketing lead', text: 'Trailer and ads are booked. A delay costs money and trust.', ziel: 'Keep the date, even with fewer features.', redemittel: 'I see your point, but …\nCould we drop …?\nSo what do we promise players?' },
      beobachtung('Explains reasons clearly', 'Reacts to the other side’s argument', 'Suggests an alternative', 'Reaches a decision')] } },
    { name: 'Streaming-Debatte', gruppe: 'Gespräch', v: { art: 'rollen', text: 'Flat share: which streaming service do you keep?', karten: [
      { name: 'Series fan', text: 'You watch every evening. Your favourite show returns next month.', ziel: 'Keep your service and make the others pay equal shares.', redemittel: 'I use it every day.\nThat’s not fair because …\nHow about we …?' },
      { name: 'Money saver', text: 'You pay too much for subscriptions you hardly use.', ziel: 'Cancel at least one service today.', redemittel: 'We hardly ever use …\nWhy don’t we …?\nLet’s try it for a month.' }] } },
    { name: 'Nachricht hinterlassen', gruppe: 'Telefon', v: { art: 'rollen', text: 'A phone call: the person the caller needs is not in the office.', vorbereitung: 2, telefon: true, wendung: 'Your colleague Sam has just left for lunch.', wendungAn: 1, nachfass: 'Write a short email to Ms Carter: who called, why, and what happens next.', karten: [
      { name: 'Caller', text: 'You need Ms Carter today about invoice 3820. Your number: 0151 4478 2093.', ziel: 'Make sure Ms Carter calls back before 3 pm.', redemittel: 'Could I speak to …, please?\nCould you take a message?\nLet me spell that for you.\nWhen can I expect a call back?' },
      { name: 'Receptionist', text: 'Ms Carter is in a meeting until 4 pm. Her colleague Sam is free.', ziel: 'Take down name, number and reason correctly. Offer Sam as a solution.', redemittel: 'I’m afraid she’s not available.\nCan I take a message?\nCould you spell your name, please?\nLet me read that back to you.' },
      beobachtung('Greets and gives name and company', 'Spells names or repeats numbers', 'Reads the message back', 'Ends the call politely')] } },
    { name: 'Termin verschieben', gruppe: 'Telefon', v: { art: 'rollen', text: 'A phone call: a meeting on Tuesday has to be moved.', vorbereitung: 2, telefon: true, wendung: 'Your boss has just booked you for the whole of Wednesday.', wendungAn: 0, nachfass: 'Leave a voice message that confirms the new date and time.', nachfassSprache: true, karten: [
      { name: 'Caller', text: 'Your train is cancelled. You cannot make Tuesday 10 am. You are free Wednesday all day and Friday morning.', ziel: 'Find a new date this week without sounding unreliable.', redemittel: 'I’m calling about our meeting on …\nI’m afraid something has come up.\nWould … suit you instead?\nThank you for being so flexible.' },
      { name: 'Business partner', text: 'Wednesday: you are busy until 3 pm. Thursday: free. Friday: you leave at 11 am.', ziel: 'Get the meeting before Friday and ask for the slides in advance.', redemittel: 'Oh, I see.\nWednesday is a bit difficult.\nHow about …?\nCould you send me … beforehand?' },
      beobachtung('Gives a reason and apologises', 'Suggests a new time', 'Confirms day and time', 'Stays friendly')] } },
    { name: 'Schlechte Verbindung', gruppe: 'Telefon', v: { art: 'rollen', text: 'A phone order on a very bad line.', vorbereitung: 2, telefon: true, karten: [
      { name: 'Customer', text: 'Order: 15 headsets, model HX-50, 3 webcams. Delivery to 14 Thames Street, postcode SE1 9PY.', ziel: 'Make sure every detail arrives correctly.', redemittel: 'Sorry, you’re breaking up.\nCould you say that again?\nThat’s one-five, not five-zero.\nS for Sierra, E for Echo …' },
      { name: 'Sales assistant', text: 'You take the order. The HX-50 is sold out; the HX-60 costs 8 euros more.', ziel: 'Write down the full order and sell the newer model.', redemittel: 'I didn’t quite catch that.\nDid you say fifteen or fifty?\nLet me repeat your order.\nI’m afraid … is out of stock.' },
      beobachtung('Asks for repetition politely', 'Checks numbers and spelling', 'Repeats the whole order', 'Solves the stock problem')] } },
    { name: 'Small Talk in London', gruppe: 'Business-Kultur', v: { art: 'rollen', text: 'A German visitor meets a British business partner before a meeting. Five minutes of small talk.', vorbereitung: 2, karten: [
      { name: 'German visitor', text: 'You have flown in this morning. The meeting has a full agenda and you would like to start.', ziel: 'Keep the small talk going for two minutes before you mention the agenda.', redemittel: 'How are you? – Fine, thanks, and you?\nWhat a lovely office.\nHave you been busy lately?\nShall we make a start?' },
      { name: 'British host', text: 'You like to get to know people before business: weather, travel, weekend.', ziel: 'Find out something personal but not private about your guest.', redemittel: 'Did you have a good journey?\nTypical weather, I’m afraid.\nIs this your first time in London?\nRight, shall we …?' },
      beobachtung('Answers “How are you?” briefly and asks back', 'Picks a safe topic', 'Does not rush to business', 'Moves to the agenda smoothly')],
      aufloesung: 'In Britain and the US small talk often builds trust before business. “How are you?” is mostly a greeting, not a request for a report. These are tendencies, not rules: people differ.' } },
    { name: 'Britisches Feedback', gruppe: 'Business-Kultur', v: { art: 'rollen', text: 'A British manager gives feedback on a German colleague’s presentation.', vorbereitung: 2, nachfass: 'Write a short, polite email that lists the changes you agreed.', karten: [
      { name: 'British manager', text: 'The presentation had too many slides and the key figures were missing. It must be changed before Friday.', ziel: 'Get the changes without ever saying “bad” or “wrong”.', redemittel: 'That’s quite a good start.\nYou might want to consider …\nI was just wondering whether …\nPerhaps we could have another look at …' },
      { name: 'German colleague', text: 'You worked all weekend. You think “quite good” means you are done.', ziel: 'Find out exactly what has to change and by when.', redemittel: 'Thank you. So what exactly should I change?\nDo you mean that …?\nIs that a must or a suggestion?\nBy when do you need it?' },
      beobachtung('Feedback sounds polite but contains a clear task', 'Listener asks what is really meant', 'Both agree on changes', 'A deadline is named')],
      aufloesung: 'British understatement: “quite good” can mean “not good enough”, and “you might want to” often means “please do”. When in doubt, ask and confirm. Tendencies, not rules.' } },
    { name: 'Lunch auf Amerikanisch', gruppe: 'Business-Kultur', v: { art: 'rollen', text: 'After a video call with a US partner: friendly words, but what is agreed?', vorbereitung: 2, wendung: 'Your boss has just written: the offer expires on Friday.', wendungAn: 1, nachfass: 'Leave a friendly voice message that suggests a concrete next step.', nachfassSprache: true, karten: [
      { name: 'US partner', text: 'You liked the call. You say friendly things, but your calendar is full until next month.', ziel: 'Stay very positive without fixing a date today.', redemittel: 'That was awesome, great job!\nWe should grab lunch sometime.\nLet’s touch base soon.\nI’ll circle back on that.' },
      { name: 'German partner', text: 'You have a contract draft ready and your boss wants a date.', ziel: 'Get a concrete next step without sounding pushy.', redemittel: 'Great talking to you, too.\nThat sounds good. What day works for you?\nShall I send you an invite?\nJust to make sure: the next step is …' },
      beobachtung('Stays warm and positive', 'Turns a friendly phrase into a question', 'Names a concrete next step', 'No pressure, no blunt “no”')],
      aufloesung: '“We should have lunch sometime” is often friendliness, not an invitation with a date. A polite follow-up question shows what is meant. Tendencies, not rules.' } },
    { name: 'Lieferantenvertrag', gruppe: 'Verhandeln (2 gegen 2)', v: { art: 'rollen', text: 'Two teams negotiate a one-year contract for 40 company laptops. Negotiate as a team.', vorbereitung: 5, wendung: 'Your supplier’s factory has announced a price rise of 5 % from next month.', wendungAn: 1, nachfass: 'Write an email that sums up price, delivery and service as agreed.', karten: [
      { name: 'Buyer · Finance', text: 'Your budget is 36,000 euros for the hardware.', ziel: 'Stay under budget. Your team must agree before you accept.', redemittel: 'We propose …\nLet me check with my colleague.\nIf you …, we could …\nThat is a deal breaker for us.' },
      { name: 'Supplier · Sales', text: 'List price: 950 euros per laptop. You may give up to 6 % off.', ziel: 'Sell the three-year service package.', redemittel: 'What exactly do you need?\nWe can meet you halfway.\nOn condition that …\nCan we take a short break?' },
      { name: 'Buyer · IT', text: 'The old laptops fail often. You need them within four weeks.', ziel: 'Get next-day repair service included.', redemittel: 'We propose …\nLet me check with my colleague.\nIf you …, we could …\nThat is a deal breaker for us.' },
      { name: 'Supplier · Logistics', text: 'Only 25 laptops are in stock. The rest arrive in six weeks.', ziel: 'Agree on two deliveries without a penalty.', redemittel: 'What exactly do you need?\nWe can meet you halfway.\nOn condition that …\nCan we take a short break?' }],
      aufloesung: 'Team-mates have different information. Agree on your limits before you start.' } },
    { name: 'Messestand', gruppe: 'Verhandeln (2 gegen 2)', v: { art: 'rollen', text: 'Two departments share one stand at a trade fair. Plan it together and divide costs and space.', vorbereitung: 5, wendung: 'The organiser has just halved the size of your stand.', wendungAn: 0, nachfass: 'Write an email to your boss with the plan you agreed.', karten: [
      { name: 'Marketing · Lead', text: 'You want the front half of the stand for a big screen.', ziel: 'Get the front position.', redemittel: 'We propose …\nLet me check with my colleague.\nIf you …, we could …\nThat is a deal breaker for us.' },
      { name: 'Development · Lead', text: 'You need space and power for two demo computers.', ziel: 'Make sure the live demo happens.', redemittel: 'What exactly do you need?\nWe can meet you halfway.\nOn condition that …\nCan we take a short break?' },
      { name: 'Marketing · Budget', text: 'Marketing can pay 3,000 euros of the 8,000 euros total.', ziel: 'Do not pay more than 3,500 euros.', redemittel: 'We propose …\nLet me check with my colleague.\nIf you …, we could …\nThat is a deal breaker for us.' },
      { name: 'Development · Staff', text: 'Your team hates standing at the stand all day.', ziel: 'Send your people for two of the four days only.', redemittel: 'What exactly do you need?\nWe can meet you halfway.\nOn condition that …\nCan we take a short break?' }],
      aufloesung: 'Team-mates have different information. Agree on your limits before you start.' } }
  ]
};
