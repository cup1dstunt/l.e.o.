// Vertretungsblatt (Phase 4, P13, E158): was eine Vertretung für eine Stunde braucht, ohne Noten.
// Drei Wege (Konstantin 30.11.: „Beides“): Link über den eigenen Server (Standard), Mail-Entwurf mit dem Text,
// Ausdruck bzw. PDF zum Anhängen. Für den Link verschlüsselt das Gerät das Blatt; der Schlüssel steht nur im Link
// hinter #, der Server sieht keine Namen (wie bei der Selbsteinschätzung, E116).
// Reine Funktionen, getestet in tests/vertretung.test.ts.
import type { Daten, Kurs, Schueler, Sitzplan, Stunde } from './typen.ts';
import { rasterLage } from './sitzplan.ts';
import { letzteStunde } from './stand.ts';

export interface VertretungsStunde { datum: string; beginn: string; ende: string; raum?: string }

/** Nächste Stunde der Klasse ab `jetzt`: aus den WebUntis-Terminen, sonst aus dem Wochenplan. */
export function naechsteStunde(kurs: Pick<Kurs, 'id' | 'untisStunden'>, plan: Stunde[], jetzt = new Date()): VertretungsStunde | undefined {
  const iso = (t: Date) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  const heute = iso(jetzt);
  const uhr = `${String(jetzt.getHours()).padStart(2, '0')}:${String(jetzt.getMinutes()).padStart(2, '0')}`;
  const u = (kurs.untisStunden ?? [])
    .map((x) => x.split('|'))
    .filter(([d, , e]) => d > heute || (d === heute && e > uhr))
    .sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]))[0];
  const raumAm = (d: string, b: string) => plan.find((p) => p.kursId === kurs.id && p.beginn === b && p.tag === new Date(d + 'T12:00').getDay())?.raum;
  if (u) return { datum: u[0], beginn: u[1], ende: u[2], raum: raumAm(u[0], u[1]) };
  const eigene = plan.filter((p) => p.kursId === kurs.id);
  if (!eigene.length) return undefined;
  for (let i = 0; i < 14; i++) {
    const t = new Date(jetzt);
    t.setDate(t.getDate() + i);
    const d = iso(t);
    const st = eigene.filter((p) => p.tag === t.getDay() && (i > 0 || p.ende > uhr)).sort((a, b) => a.beginn.localeCompare(b.beginn))[0];
    if (st) return { datum: d, beginn: st.beginn, ende: st.ende, raum: st.raum };
  }
  return undefined;
}

export interface VertretungsBlatt {
  v: 1;
  klasse: string;
  fach: string;
  datum: string;
  beginn: string;
  ende: string;
  raum?: string;
  lehrkraft?: string;
  stand?: string; // „Wo wir stehengeblieben sind“
  hausaufgabe?: string; // aufgegeben in der letzten Stunde
  aufgabe: string; // was in der Stunde zu tun ist
  hinweise?: string;
  schueler: string[]; // „Vorname Nachname“, nach Nachname
  sitz?: { spalten: string; reihen: string; plaetze: { s: number; r: number; name: string }[] };
}

/** Blattdaten zusammenstellen. Noten, Notizen und Fehlzeiten kommen nie hinein. */
export function vertretungsBlatt(
  d: Pick<Daten, 'einstellungen'>,
  kurs: Kurs,
  schueler: Schueler[],
  st: VertretungsStunde,
  eingabe: { aufgabe: string; hinweise?: string; mitSitzplan: boolean; mitStand: boolean },
  plan?: Sitzplan
): VertretungsBlatt {
  const liste = [...schueler].sort((a, b) => a.nachname.localeCompare(b.nachname, 'de') || a.vorname.localeCompare(b.vorname, 'de'));
  const nm = new Map(schueler.map((s) => [s.id, `${s.vorname} ${s.nachname}`]));
  const letzte = letzteStunde(kurs, st.datum);
  let sitz: VertretungsBlatt['sitz'];
  if (eingabe.mitSitzplan && plan && Object.keys(plan.belegung).length) {
    const lage = rasterLage(plan, { min: 70, leer: '14px' });
    sitz = {
      spalten: lage.spalten.replace(/var\(--gang, 28px\)/g, '22px').replace(/var\(--fuge, 6px\)/g, '5px'),
      reihen: lage.reihen.replace(/var\(--gang, 28px\)/g, '18px').replace(/var\(--fuge, 6px\)/g, '5px'),
      plaetze: plan.tische.flatMap((t, i) => (t ? [{ ...((z) => ({ s: z.spalte, r: z.reihe }))(lage.zelle(i)), name: nm.get(plan.belegung[i]) ?? '' }] : []))
    };
  }
  return {
    v: 1,
    klasse: kurs.klasse || kurs.name,
    fach: kurs.fach,
    datum: st.datum,
    beginn: st.beginn,
    ende: st.ende,
    ...(st.raum ? { raum: st.raum } : {}),
    ...(d.einstellungen.lehrkraft ? { lehrkraft: d.einstellungen.lehrkraft } : {}),
    ...(eingabe.mitStand && (letzte?.stand || letzte?.thema) ? { stand: letzte!.stand || letzte!.thema } : {}),
    ...(eingabe.mitStand && letzte?.hausaufgabe ? { hausaufgabe: letzte.hausaufgabe } : {}),
    aufgabe: eingabe.aufgabe.trim(),
    ...(eingabe.hinweise?.trim() ? { hinweise: eingabe.hinweise.trim() } : {}),
    schueler: liste.map((s) => `${s.vorname} ${s.nachname}`),
    ...(sitz ? { sitz } : {})
  };
}

const datumLang = (iso: string) => new Date(iso + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });

/** Mail-Entwurf: der Text des Blatts (ohne Sitzplan), oben der Link, wenn es einen gibt. */
export function vertretungsMail(b: VertretungsBlatt, link?: string): { betreff: string; text: string } {
  const z: string[] = [
    'Hallo,',
    '',
    `danke, dass du meine Stunde übernimmst: ${b.klasse}, ${b.fach}, ${datumLang(b.datum)}, ${b.beginn}–${b.ende}${b.raum ? `, Raum ${b.raum}` : ''}.`,
    ''
  ];
  if (link) z.push(`Alles mit Sitzplan und Namensliste am Handy: ${link}`, '(Der Link gilt bis zum Ende des Tages.)', '');
  z.push('Aufgabe:', b.aufgabe || '(siehe Ausdruck)', '');
  if (b.stand) z.push(`Wo wir stehengeblieben sind: ${b.stand}`, '');
  if (b.hausaufgabe) z.push(`Hausaufgabe zur Stunde: ${b.hausaufgabe}`, '');
  if (b.hinweise) z.push(`Hinweise: ${b.hinweise}`, '');
  if (!link) z.push(`Schüler (${b.schueler.length}): ${b.schueler.join(', ')}`, '');
  z.push('Viele Grüße', b.lehrkraft ?? '');
  return { betreff: `Vertretung ${b.klasse} ${b.fach} am ${b.datum.slice(8, 10)}.${b.datum.slice(5, 7)}.`, text: z.join('\n').trim() };
}

// ---------- Verschlüsselung für den Link ----------
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hex = (u: Uint8Array) => [...u].map((x) => x.toString(16).padStart(2, '0')).join('');

/** Neues Blatt: zufällige Id (128 Bit) und Schlüssel (256 Bit). */
export function neuerZugang(): { id: string; schluessel: string } {
  return { id: hex(crypto.getRandomValues(new Uint8Array(16))), schluessel: b64(crypto.getRandomValues(new Uint8Array(32))) };
}

const ausB64 = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Blatt verschlüsseln (AES-GCM, die Id als Zusatzdaten gegen Vertauschen). Gleiches Verfahren wie static/v/index.html. */
export async function verschluesseln(b: VertretungsBlatt, id: string, schluessel: string): Promise<{ iv: string; geheim: string }> {
  const k = await crypto.subtle.importKey('raw', ausB64(schluessel), 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const g = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode('leo-vertretung|' + id) }, k, new TextEncoder().encode(JSON.stringify(b)));
  return { iv: b64(iv), geheim: b64(new Uint8Array(g)) };
}

export async function entschluesseln(x: { iv: string; geheim: string }, id: string, schluessel: string): Promise<VertretungsBlatt> {
  const k = await crypto.subtle.importKey('raw', ausB64(schluessel), 'AES-GCM', false, ['decrypt']);
  const roh = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ausB64(x.iv), additionalData: new TextEncoder().encode('leo-vertretung|' + id) }, k, ausB64(x.geheim));
  return JSON.parse(new TextDecoder().decode(roh));
}

/** Link für die Vertretung. Id und Schlüssel stehen hinter #, erreichen also nie den Server oder Protokolle. */
export const vertretungsLink = (basis: string, id: string, schluessel: string) => `${basis.replace(/\/+$/, '')}/v/#${id}.${schluessel}`;
