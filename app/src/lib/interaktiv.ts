// Modul Interaktiv (Winterplan P15, Backlog I3, I5, E167): Exit-Tickets per QR und Methodenhelfer für die Live-Stunde.
// Exit-Ticket: ein Link für die ganze Klasse (QR an der Tafel), anonym. Die Schülerseite (static/x/index.html) verschlüsselt
// die Antwort im Browser mit dem öffentlichen Schlüssel des Tickets wie bei der Selbsteinschätzung (E116). Der Server sieht
// weder Namen noch Antworten, nur das Gerät der Lehrkraft kann sie lesen.
// Methodenhelfer: Gruppenpuzzle, Lerntempoduett, Placemat und Stationenlernen nach den MEDIAN-Karten (nur Anregung, E159),
// Texte selbst formuliert. Reine Funktionen, getestet in tests/interaktiv.test.ts.
import type { ExitAntwort, ExitTicket, Kurs, MethodeStand } from './typen.ts';

// ---------- Exit-Ticket ----------
/** Satzanfänge als Vorrat, angelehnt an die MEDIAN-Karten „Exit Tickets“, frei änderbar. */
export const EXIT_FRAGEN = [
  'Das nehme ich heute mit …',
  'Das ist mir noch unklar …',
  'Das sollte nächstes Mal noch einmal erklärt werden …',
  'Ein Begriff oder eine Regel, die ich jetzt sicher anwenden kann …',
  'Das war heute ein Stolperstein …',
  'Mein nächster Arbeitsschritt ist …',
  'Das sollte beim nächsten Mal wieder so sein …',
  'Das sollte sich beim nächsten Mal ändern …'
];
export const EXIT_STANDARD = [EXIT_FRAGEN[0], EXIT_FRAGEN[1]];
export const EXIT_MAX_FRAGEN = 3;
export const EXIT_MAX_ANTWORTEN = 60; // je Ticket, gegen Unfug mit dem Link (gleiche Grenze im Server)
/** Einschätzung „Wie gut hast du das heute verstanden?“, 3 = gut. */
export const EXIT_SKALA = [
  { wert: 3 as const, text: 'gut verstanden' },
  { wert: 2 as const, text: 'teilweise' },
  { wert: 1 as const, text: 'noch nicht' }
];

/** Link für die Klasse: Token hinter #, damit er nicht in Protokollen landet. */
export const exitLink = (basis: string, token: string) => `${basis.replace(/\/+$/, '')}/x/#${token}`;

/** Gültig bis heute 23:59 Ortszeit (als ISO-Zeitpunkt). Wer nach der Stunde noch etwas schreiben will, kann das. */
export function exitBis(jetzt = new Date()): string {
  const x = new Date(jetzt);
  x.setHours(23, 59, 0, 0);
  return x.toISOString();
}
export const exitOffen = (t: Pick<ExitTicket, 'bis' | 'beendet'>, jetzt = new Date()) => !t.beendet && jetzt.toISOString() <= t.bis;

/** Fragen säubern: leer raus, doppelt raus, höchstens drei, je 200 Zeichen. */
export function exitFragen(fragen: string[]): string[] {
  const raus: string[] = [];
  for (const f of fragen) {
    const x = f.trim().replace(/\s+/g, ' ').slice(0, 200);
    if (x && !raus.includes(x)) raus.push(x);
  }
  return raus.slice(0, EXIT_MAX_FRAGEN);
}

export interface ExitBogen { titel: string; fragen: string[]; skala: boolean; schluessel: JsonWebKey }

/** Bogen ohne Namen: Fach, Klasse, Datum, Fragen, öffentlicher Schlüssel. */
export function exitBogen(kurs: Pick<Kurs, 'fach' | 'klasse'>, datum: string, fragen: string[], skala: boolean, schluessel: JsonWebKey): ExitBogen {
  const tag = new Date(datum + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
  return {
    titel: `${kurs.fach} · ${kurs.klasse} · ${tag}`.slice(0, 120),
    fragen: exitFragen(fragen),
    skala,
    schluessel: { kty: schluessel.kty, crv: schluessel.crv, x: schluessel.x, y: schluessel.y }
  };
}

/** Entschlüsselte Antwort prüfen: Skala 1–3, je Frage ein Text bis 600 Zeichen. Ganz leere Antworten fallen weg. */
export function exitAntwortSaeubern(roh: { skala?: unknown; texte?: unknown }, fragen: number, zeit: string): ExitAntwort | null {
  const skala = roh.skala === 1 || roh.skala === 2 || roh.skala === 3 ? roh.skala : undefined;
  const texte = Array.from({ length: fragen }, (_, i) => {
    const t = Array.isArray(roh.texte) ? roh.texte[i] : undefined;
    return typeof t === 'string' ? t.trim().slice(0, 600) : '';
  });
  if (!skala && !texte.some(Boolean)) return null;
  return { ...(skala ? { skala } : {}), texte, zeit };
}

/** Kleiner, fester Mischwert, damit die Reihenfolge der Antworten nichts über die Abgabezeit verrät. */
function misch(t: string): number {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Auswertung: Anzahl, Verteilung der Skala, je Frage die Texte (gemischt, ohne Zeit). */
export function exitAuswertung(t: Pick<ExitTicket, 'fragen' | 'antworten'>) {
  const skala = { 3: 0, 2: 0, 1: 0 } as Record<1 | 2 | 3, number>;
  for (const a of t.antworten) if (a.skala) skala[a.skala]++;
  const mitSkala = skala[1] + skala[2] + skala[3];
  return {
    anzahl: t.antworten.length,
    skala, mitSkala,
    fragen: t.fragen.map((frage, i) => ({
      frage,
      texte: t.antworten.map((a) => a.texte[i] ?? '').filter(Boolean).sort((a, b) => misch(a) - misch(b) || a.localeCompare(b))
    }))
  };
}

// ---------- Methodenhelfer ----------
export type MethodeArt = MethodeStand['art'];
export const METHODEN_HELFER: { art: MethodeArt; id: string; name: string; schritte: string[] }[] = [
  { art: 'puzzle', id: 'gruppenpuzzle', name: 'Gruppenpuzzle', schritte: [
    'In der Stammgruppe: Jede und jeder übernimmt ein Thema.',
    'In der Expertengruppe: Alle mit demselben Thema erarbeiten es gemeinsam.',
    'Zurück in der Stammgruppe: Jede und jeder erklärt das eigene Thema.'
  ] },
  { art: 'tempo', id: 'lerntempoduett', name: 'Lerntempoduett', schritte: [
    'Allein in deinem Tempo arbeiten.',
    'Fertig? Melde dich. Wer als Nächstes fertig ist, arbeitet mit dir weiter.',
    'Zu zweit vergleichen und besprechen.'
  ] },
  { art: 'placemat', id: 'placemat', name: 'Placemat', schritte: [
    'Allein: Schreib still in dein Feld.',
    'Drehen: Lies still, was die anderen geschrieben haben.',
    'Gemeinsam: Einigt euch und schreibt das Ergebnis in die Mitte.'
  ] },
  { art: 'stationen', id: 'stationen', name: 'Stationenlernen', schritte: [
    'Verschaff dir einen Überblick über alle Stationen.',
    'Plane auf dem Laufzettel deine Reihenfolge (Pflicht zuerst).',
    'Bearbeite die Stationen und hake sie ab. Fragen notieren.'
  ] }
];
export const helfer = (art: MethodeArt) => METHODEN_HELFER.find((m) => m.art === art)!;
/** Ist eine der Methoden für die Stunde geplant (Planungshilfe P21)? Dann schlägt L.E.O. sie vor. */
export const geplanteMethode = (methoden: string[] = []) => METHODEN_HELFER.find((m) => methoden.includes(m.id))?.art;

export const BUCHSTABEN = 'ABCDEF';

/**
 * Gruppenpuzzle: Aus Stammgruppen (zum Beispiel aus gruppen.bilden mit so vielen Gruppen, wie es passt) bekommt jedes
 * Mitglied ein Thema. Hat eine Gruppe mehr Mitglieder als Themen, teilen sich zwei ein Thema (reihum verschieden), hat sie
 * weniger, fehlt ihr das letzte Thema.
 */
export function puzzleVerteilen(stamm: string[][], themen: number): { sid: string; stamm: number; thema: number }[] {
  const n = Math.max(2, Math.min(BUCHSTABEN.length, themen));
  const raus: { sid: string; stamm: number; thema: number }[] = [];
  stamm.forEach((g, gi) => g.forEach((sid, i) => raus.push({ sid, stamm: gi, thema: i < n ? i : (gi + i) % n })));
  return raus;
}
/** Wie viele Stammgruppen: so, dass die Gruppen möglichst genau so groß sind wie die Zahl der Themen. */
export const puzzleGruppen = (anzahl: number, themen: number) => (anzahl ? Math.max(1, Math.round(anzahl / Math.max(2, themen))) : 0);

/** Expertengruppen je Thema. Mehr als 6 mit demselben Thema werden geteilt (A1, A2). */
export function expertengruppen(p: Extract<MethodeStand, { art: 'puzzle' }>, max = 6) {
  const raus: { thema: number; teil: number; teile: number; sids: string[] }[] = [];
  p.themen.forEach((_, ti) => {
    const alle = p.mitglieder.filter((m) => m.thema === ti).map((m) => m.sid);
    if (!alle.length) return;
    const teile = Math.ceil(alle.length / max);
    for (let t = 0; t < teile; t++) raus.push({ thema: ti, teil: t + 1, teile, sids: alle.filter((_, i) => i % teile === t) });
  });
  return raus;
}
/** Stammgruppen in Reihenfolge der Themen, mit fehlenden Themen je Gruppe. */
export function stammgruppen(p: Extract<MethodeStand, { art: 'puzzle' }>) {
  const n = Math.max(0, ...p.mitglieder.map((m) => m.stamm + 1));
  return Array.from({ length: n }, (_, gi) => {
    const m = p.mitglieder.filter((x) => x.stamm === gi).sort((a, b) => a.thema - b.thema);
    return { mitglieder: m, fehlt: p.themen.map((_, ti) => ti).filter((ti) => !m.some((x) => x.thema === ti)) };
  });
}

/**
 * Lerntempoduett: Wer fertig ist, wird angetippt. Wartet schon jemand, entsteht ein Paar, sonst wartet die Person.
 * Nochmal antippen nimmt sie wieder heraus (wartend) bzw. löst ihr Paar (die andere Person wartet dann wieder).
 */
export function tempoTippen(t: Extract<MethodeStand, { art: 'tempo' }>, sid: string): Extract<MethodeStand, { art: 'tempo' }> {
  const paar = t.paare.findIndex((p) => p.includes(sid));
  if (paar >= 0) {
    const rest = t.paare[paar].filter((x) => x !== sid);
    return { ...t, paare: t.paare.filter((_, i) => i !== paar), wartet: [...t.wartet, ...rest] };
  }
  if (t.wartet.includes(sid)) return { ...t, wartet: t.wartet.filter((x) => x !== sid) };
  if (t.wartet.length) return { ...t, wartet: t.wartet.slice(1), paare: [...t.paare, [t.wartet[0], sid]] };
  return { ...t, wartet: [sid] };
}
/** Wartet am Ende noch jemand allein, kommt die Person zum zuletzt gebildeten Paar (Dreiergruppe). */
export function tempoRest(t: Extract<MethodeStand, { art: 'tempo' }>): Extract<MethodeStand, { art: 'tempo' }> {
  if (t.wartet.length !== 1 || !t.paare.length) return t;
  const paare = t.paare.map((p) => [...p]);
  paare[paare.length - 1].push(t.wartet[0]);
  return { ...t, paare, wartet: [] };
}

/** Stationen aus Text: eine Zeile je Station, „*“ oder „(Wahl)“ am Ende = Wahlstation. */
export function stationenAusText(text: string): { name: string; pflicht: boolean }[] {
  return text.split('\n').map((z) => z.trim()).filter(Boolean).slice(0, 20).map((z) => {
    const wahl = /(\*|\(wahl\))\s*$/i.test(z);
    return { name: z.replace(/\s*(\*|\(wahl\))\s*$/i, '').slice(0, 80), pflicht: !wahl };
  }).filter((s) => s.name);
}
export const stationenText = (s: { name: string; pflicht: boolean }[]) => s.map((x) => x.name + (x.pflicht ? '' : ' *')).join('\n');

const esc = (x: string) => x.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Laufzettel als eigenständiges HTML zum Drucken: eine Seite je Name (oder eine leere Vorlage ohne Namen). */
export function laufzettelHtml(o: { thema: string; datum: string; stationen: { name: string; pflicht: boolean }[]; namen: string[] }): string {
  const tag = new Date(o.datum + 'T12:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const seiten = (o.namen.length ? o.namen : ['']).map((n) => `
<section class="seite">
  <h1>Laufzettel Stationenlernen</h1>
  <p class="kopf"><span>Thema: <b>${esc(o.thema) || '…………………………………'}</b></span><span>Datum: ${tag}</span></p>
  <p class="kopf"><span>Name: <b>${n ? esc(n) : '…………………………………………'}</b></span></p>
  <table>
    <thead><tr><th class="nr">Nr.</th><th>Station</th><th class="art">Pflicht/Wahl</th><th class="rf">Meine Reihenfolge</th><th class="ok">Erledigt</th><th>Fragen und Notizen</th></tr></thead>
    <tbody>${o.stationen.map((s, i) => `<tr><td class="nr">${i + 1}</td><td>${esc(s.name)}</td><td class="art">${s.pflicht ? 'Pflicht' : 'Wahl'}</td><td class="rf"></td><td class="ok">☐</td><td></td></tr>`).join('')}</tbody>
  </table>
  <p class="hinweis">Erst einen Überblick verschaffen, dann die Reihenfolge planen. Pflichtstationen zuerst, Wahlstationen, wenn Zeit bleibt.</p>
</section>`).join('');
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Laufzettel</title><style>
  @page { size: A4; margin: 16mm; }
  body { font-family: "Inter", "Segoe UI", system-ui, sans-serif; color: #111; margin: 0; font-size: 11pt; }
  .seite { break-after: page; }
  .seite:last-child { break-after: auto; }
  h1 { font-size: 18pt; margin: 0 0 10px; }
  .kopf { display: flex; justify-content: space-between; gap: 16px; margin: 4px 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th, td { border: .5pt solid #777; padding: 8px 6px; text-align: left; vertical-align: top; }
  td { height: 34px; }
  th { background: #eee; font-size: 9.5pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .nr { width: 30px; text-align: center; } .art { width: 70px; } .rf { width: 80px; } .ok { width: 56px; text-align: center; font-size: 14pt; }
  .hinweis { font-size: 9.5pt; color: #444; margin-top: 10px; }
</style></head><body>${seiten}</body></html>`;
}
