// Heute-Cockpit in drei Zonen (UI-01, E192): Jetzt · Zu erledigen · Rückblick.
// Reine Hilfen ohne Svelte, damit Reihenfolge und Auswahl testbar sind.
import { offeneTage, ohneAusgeblendete, klasseNorm } from './klassenleitung.ts';
import type { LeitungKlasse, LeitungGespraech, Kurs, Fehlzeit, FreieZeit } from './typen.ts';
import { gespraechId } from './gespraechsbericht.ts';
import { jeSchueler } from './nachschlagen.ts';

/** Ton des Punkts vor einer Zeile. Rot nur, wo es um Grenze, UE oder verpasste Fristen geht (DESIGN 1.4). */
export type Ton = 'warn' | 'hinweis' | 'ruhig';

export interface Aufgabe {
  /** eindeutig je Zeile, auch für {#each} */
  schluessel: string;
  /** 3 = heute dran, 2 = bald, 1 = kann warten */
  dring: 1 | 2 | 3;
  ton: Ton;
  titel: string;
  unter?: string;
  href?: string;
  aktion?: string;
  /** z. B. „Klassenleitung 2FOS25-1“ */
  quelle?: string;
  /** Art für Sonderfälle in der Seite (Stand nachtragen, Eingang, Spalte ausblenden) */
  art: 'stand' | 'eingang' | 'zuletzt' | 'spalte' | 'nachschreiben' | 'frueh' | 'leitung' | 'halbjahr' | 'monat' | 'korrektur' | 'klassenbuch' | 'loeschen' | 'klausur' | 'abgabe';
  /** Bezug für Sonderfälle: Kurs-ID, Eingang-ID, Spalten-Schlüssel */
  bezug?: string;
}

/** Ohne „alle zeigen“ höchstens so viele Zeilen (Zweitprüfung UI-01). */
export const SICHTBAR = 5;

const TON_RANG: Record<Ton, number> = { warn: 0, hinweis: 1, ruhig: 2 };

/** Dringendes zuerst, bei gleicher Dringlichkeit Rot vor Gold vor ruhig, sonst Reihenfolge der Quelle. */
export function ordnen(liste: Aufgabe[]): Aufgabe[] {
  return liste.map((a, i) => ({ a, i }))
    .sort((x, y) => y.a.dring - x.a.dring || TON_RANG[x.a.ton] - TON_RANG[y.a.ton] || x.i - y.i)
    .map((x) => x.a);
}

export const sichtbar = (liste: Aufgabe[], alle: boolean) => (alle ? liste : liste.slice(0, SICHTBAR));

/**
 * Was zeigt die Zone „Jetzt“? Immer genau eins (oder nichts):
 * laufende oder nächste Stunde heute › nächster Tag mit Unterricht › Erste Schritte › „noch keine Klassen“.
 */
export function jetztArt(l: { stundeHeute: boolean; morgen: boolean; ersteSchritte: boolean; keineKurse: boolean }): 'stunde' | 'morgen' | 'start' | 'leer' | null {
  if (l.stundeHeute) return 'stunde';
  if (l.morgen) return 'morgen';
  if (l.ersteSchritte) return 'start';
  if (l.keineKurse) return 'leer';
  return null;
}

/** Notenschluss: je näher, desto dringender. */
export function notenschlussDring(tage: number): Aufgabe['dring'] {
  return tage <= 3 ? 3 : tage <= 7 ? 2 : 1;
}

/** Klassenleitung (E179): offene Fehltage je geleiteter Klasse. Nur Klassen mit abgerufenem Stand. */
export function leitungAufgaben(klassen: { name: string; k?: LeitungKlasse }[], heute: string, aus: Record<string, string[]> = {}, bekannt: Parameters<typeof ohneAusgeblendete>[2] = []): Aufgabe[] {
  const out: Aufgabe[] = [];
  for (const { name, k } of klassen) {
    if (!k) continue;
    const offen = offeneTage(ohneAusgeblendete(k, aus, bekannt), heute);
    if (!offen.length) continue;
    const ab = offen.filter((t) => t.abgelaufen).length;
    out.push({
      schluessel: `leitung|${klasseNorm(name)}`, art: 'leitung', quelle: `Klassenleitung ${name}`,
      dring: ab ? 3 : 2, ton: ab ? 'warn' : 'hinweis',
      titel: `${offen.length} ${offen.length === 1 ? 'Fehltag' : 'Fehltage'} ungeklärt`,
      unter: ab ? `${ab} mit abgelaufener Frist · E oder UE in WebUntis setzen` : 'E oder UE in WebUntis setzen',
      href: `/klassenleitung?k=${encodeURIComponent(name)}`, aktion: 'Ansehen'
    });
  }
  return out;
}

/** CL-05: fällige Wiedervorlagen aus dem Gesprächsbericht. Ohne `mitNamen` (Sichtschutz) ohne Person. */
export function wiedervorlageAufgaben(klassen: { name: string; k?: LeitungKlasse }[], gespraeche: Record<string, LeitungGespraech> = {}, schule: string, heute: string,
  mitNamen = true, aus: Record<string, string[]> = {}, bekannt: Parameters<typeof ohneAusgeblendete>[2] = []): Aufgabe[] {
  const out: Aufgabe[] = [];
  for (const { name, k } of klassen) {
    if (!k) continue;
    const klasse = ohneAusgeblendete(k, aus, bekannt);
    for (const s of klasse.schueler) {
      const id = gespraechId(schule, klasse, s.untisId);
      const am = id && gespraeche[id]?.wieder;
      if (!am || am > heute) continue;
      out.push({
        schluessel: `wieder|${id}`, art: 'leitung', quelle: `Klassenleitung ${name}`,
        dring: am === heute ? 3 : 2, ton: 'hinweis',
        titel: mitNamen ? `Wiedervorlage: ${s.vorname} ${s.nachname}` : 'Wiedervorlage fällig',
        unter: am === heute ? 'heute' : `seit ${am.split('-').reverse().join('.')}`,
        href: `/klassenleitung?k=${encodeURIComponent(name)}`, aktion: 'Ansehen'
      });
    }
  }
  return out;
}

export interface FruehEintrag { sid: string; name: string; kursId: string; kurs: string; aufmerksam: boolean; rot: boolean; texte: string[] }

/** Frühwarnung: wer „Aufmerksamkeit braucht“ einzeln, alle übrigen je Klasse zusammengefasst. */
export function fruehAufgaben(f: FruehEintrag[]): Aufgabe[] {
  const out: Aufgabe[] = [];
  for (const x of f.filter((x) => x.aufmerksam))
    out.push({ schluessel: `frueh|${x.kursId}|${x.sid}`, art: 'frueh', dring: 2, ton: 'warn', titel: `${x.name} braucht Aufmerksamkeit`,
      unter: [x.kurs, ...x.texte].join(' · '), href: `/schueler/${x.sid}?kurs=${x.kursId}`, aktion: 'Ansehen' });
  const jeKurs = new Map<string, { kurs: string; unter: number; kippe: number }>();
  for (const x of f.filter((x) => !x.aufmerksam)) {
    const z = jeKurs.get(x.kursId) ?? { kurs: x.kurs, unter: 0, kippe: 0 };
    if (x.rot) z.unter++; else z.kippe++;
    jeKurs.set(x.kursId, z);
  }
  for (const [id, z] of jeKurs) {
    const teile = [z.unter && `${z.unter} unter der Grenze`, z.kippe && `${z.kippe} auf der Kippe`].filter(Boolean);
    out.push({ schluessel: `frueh|${id}`, art: 'frueh', dring: z.unter ? 2 : 1, ton: z.unter ? 'warn' : 'hinweis',
      titel: `${z.kurs}: ${teile.join(', ')}`, unter: 'Frühwarnung', href: `/kurs/${id}`, aktion: 'Noten' });
  }
  return out;
}

// ---------- Korrektur-Uhr (D9, E195) ----------

/** Standardfrist für die Rückgabe einer Klausur in Tagen. */
export const KORREKTUR_TAGE = 14;
/** So lange nach der Frist erinnert Heute noch an eine nicht zurückgegebene Klausur. */
export const KORREKTUR_NACHLAUF = 21;
const TAG = 86_400_000;
const tageZwischen = (von: string, bis: string) => Math.round((Date.parse(bis + 'T12:00') - Date.parse(von + 'T12:00')) / TAG);
const plusTage = (iso: string, n: number) => new Date(Date.parse(iso + 'T12:00') + n * TAG).toISOString().slice(0, 10);

/** Rückgabedatum: Klausurtag plus Frist, Ferien und Feiertage zählen nicht mit (Korrigieren in den Ferien ist kein Muss). */
export function rueckgabeDatum(datum: string, tage = KORREKTUR_TAGE, frei: FreieZeit[] = []): string {
  const istFrei = (t: string) => frei.some((f) => t >= f.von && t <= f.bis);
  let t = datum, n = 0;
  for (let i = 0; n < tage && i < 400; i++) { t = plusTage(t, 1); if (!istFrei(t)) n++; }
  while (istFrei(t)) t = plusTage(t, 1);
  return t;
}

export interface KorrekturStand { kursId: string; leistungId: string; korrigiert: number; von: number; bis: string; rest: number }

/**
 * Geschriebene Klausuren, die noch nicht zurückgegeben sind: wie viele schon eine Note haben und wie viele Tage bis zur
 * Rückgabe bleiben. Wer am Klausurtag fehlte, zählt nicht mit (Nachschreiben regelt das).
 */
export function korrekturStaende(kurse: Kurs[], fehlzeiten: Pick<Fehlzeit, 'kursId' | 'schuelerId' | 'datum'>[], heute: string, frist = KORREKTUR_TAGE, frei: FreieZeit[] = []): KorrekturStand[] {
  const tage = Number.isFinite(frist) && frist > 0 ? Math.round(frist) : KORREKTUR_TAGE;
  const raus: KorrekturStand[] = [];
  for (const k of kurse) {
    if (k.archiviert) continue;
    for (const l of k.leistungen) {
      if (l.gruppe !== 'klausuren' || !l.datum || l.datum > heute || l.klausur?.zurueck) continue;
      const bis = rueckgabeDatum(l.datum, tage, frei);
      const rest = tageZwischen(heute, bis);
      if (rest < -KORREKTUR_NACHLAUF) continue;
      const pflicht = k.schueler.filter((sid) => k.zellen[`${l.id}:${sid}`]?.anwesend || !jeSchueler(fehlzeiten, k.id, sid).some((f) => f.datum === l.datum)); // „doch anwesend“ (E223) muss korrigiert werden
      if (!pflicht.length) continue;
      const korrigiert = pflicht.filter((sid) => k.zellen[`${l.id}:${sid}`]?.wert !== undefined).length;
      raus.push({ kursId: k.id, leistungId: l.id, korrigiert, von: pflicht.length, bis, rest });
    }
  }
  return raus;
}

/** Wochentag und Datum kurz, z. B. „Mo., 14.12.“ */
const kurzDatum = (iso: string) => new Date(iso + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });

export function korrekturText(rest: number, bis: string): string {
  if (rest < 0) return `Rückgabe seit ${-rest} ${rest === -1 ? 'Tag' : 'Tagen'} fällig (${kurzDatum(bis)})`;
  if (rest === 0) return 'Rückgabe heute';
  if (rest === 1) return 'Rückgabe morgen';
  return `Rückgabe in ${rest} Tagen (${kurzDatum(bis)})`;
}

/** Zeilen für „Zu erledigen“: je Klausur eine, Dringlichkeit nach der Rückgabefrist. */
export function korrekturAufgaben(staende: KorrekturStand[], kurse: Pick<Kurs, 'id' | 'klasse' | 'fach' | 'name' | 'leistungen'>[]): Aufgabe[] {
  const out: Aufgabe[] = [];
  for (const st of staende) {
    const k = kurse.find((x) => x.id === st.kursId);
    const l = k?.leistungen.find((x) => x.id === st.leistungId);
    if (!k || !l) continue;
    const fertig = st.korrigiert >= st.von;
    out.push({
      schluessel: `korrektur|${st.kursId}|${st.leistungId}`, art: 'korrektur', bezug: `${st.kursId}|${st.leistungId}`,
      dring: st.rest <= 2 ? 3 : st.rest <= 5 ? 2 : 1,
      ton: st.rest < 0 ? 'warn' : st.rest <= 5 ? 'hinweis' : 'ruhig',
      titel: `${l.name} ${k.klasse || k.name}: ${fertig ? 'fertig korrigiert' : `korrigiert ${st.korrigiert} von ${st.von}`}`,
      unter: `${k.fach ? k.fach + ' · ' : ''}${korrekturText(st.rest, st.bis)}`,
      href: fertig ? undefined : `/kurs/${k.id}?spalte=${l.id}`, aktion: fertig ? 'Zurückgegeben' : 'Eintragen'
    });
  }
  return out;
}

// ---------- Klassenbuch-Erinnerung (D11, E197) ----------
// Nur lesen: L.E.O. trägt nie etwas in WebUntis ein. Ob WebUntis eine „Abwesenheitskontrolle“ je Stunde liefert, ist
// ungeprüft, deshalb vergleicht L.E.O. nur, was es sicher kennt: eigene Abwesende gegen die Fehlzeiten aus dem Abgleich.

export interface KbStunde { kursId: string; beginn: string; ende: string }
export interface KbLage {
  schluessel: string; // `${datum}|${kursId}`, damit „Erledigt“ für alle Stunden der Klasse an dem Tag gilt
  kursId: string;
  beginn: string;
  ende: string;
  abwesend: number; // in L.E.O. als abwesend erfasst
  fehlen: number; // davon in WebUntis (noch) nicht zu sehen
  geprueft: boolean; // der letzte Abgleich lief nach Stundenende, „fehlen“ ist also belastbar
}

const minVon = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return (h || 0) * 60 + (m || 0); };

/**
 * Vergangene eigene Stunden von heute, bei denen das Klassenbuch womöglich noch offen ist.
 * Fällt weg, wenn die Lehrkraft „Erledigt“ tippt oder WebUntis nach dem Abgleich alle in L.E.O. Abwesenden kennt.
 * Stunden ohne Abwesende in L.E.O. bleiben stehen, bis „Erledigt“ getippt ist: dass alle da waren, sieht L.E.O. in WebUntis nicht.
 */
export function klassenbuchLage(stunden: KbStunde[], fehlzeiten: Pick<Fehlzeit, 'kursId' | 'schuelerId' | 'datum' | 'quelle'>[], datum: string, minJetzt: number, abgerufen: string | undefined, erledigt: string[] = []): KbLage[] {
  const jeKurs = new Map<string, KbStunde>();
  for (const s of stunden) {
    if (minVon(s.ende) > minJetzt) continue;
    const v = jeKurs.get(s.kursId);
    jeKurs.set(s.kursId, v ? { kursId: s.kursId, beginn: v.beginn < s.beginn ? v.beginn : s.beginn, ende: v.ende > s.ende ? v.ende : s.ende } : { ...s });
  }
  const ab = abgerufen ? new Date(abgerufen) : undefined;
  const abMin = ab && !Number.isNaN(ab.getTime()) && isoLokal(ab) === datum ? ab.getHours() * 60 + ab.getMinutes() : ab && isoLokal(ab) > datum ? 24 * 60 : -1;
  const out: KbLage[] = [];
  for (const s of jeKurs.values()) {
    const schluessel = `${datum}|${s.kursId}`;
    if (erledigt.includes(schluessel)) continue;
    const heute = fehlzeiten.filter((f) => f.kursId === s.kursId && f.datum === datum);
    const eigen = new Set(heute.filter((f) => f.quelle !== 'untis').map((f) => f.schuelerId));
    const untis = new Set(heute.filter((f) => f.quelle === 'untis').map((f) => f.schuelerId));
    const fehlen = [...eigen].filter((sid) => !untis.has(sid)).length;
    if (untis.size && !fehlen) continue; // WebUntis kennt alle Abwesenden: eingetragen
    out.push({ schluessel, kursId: s.kursId, beginn: s.beginn, ende: s.ende, abwesend: eigen.size, fehlen, geprueft: abMin >= minVon(s.ende) });
  }
  return out.sort((a, b) => a.beginn.localeCompare(b.beginn));
}

const isoLokal = (t: Date) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;

/** Kurz, damit die Zeile auch am Handy nicht abgeschnitten wird. */
export function klassenbuchText(l: KbLage): string {
  const zeit = `${l.beginn}–${l.ende}`;
  if (!l.abwesend) return `${zeit} · alle da? Kontrolle bestätigen`;
  if (!l.geprueft) return `${zeit} · ${l.abwesend} abwesend eintragen`;
  return `${zeit} · ${l.abwesend} abwesend, ${l.fehlen === l.abwesend ? 'WebUntis kennt keinen' : `WebUntis fehlen ${l.fehlen}`}`;
}

/** Zeilen für „Zu erledigen“. Rot nur, wenn der Abgleich nach der Stunde zeigt, dass Abwesende in WebUntis fehlen. */
export function klassenbuchAufgaben(lagen: KbLage[], kurse: Pick<Kurs, 'id' | 'klasse' | 'fach' | 'name'>[]): Aufgabe[] {
  const out: Aufgabe[] = [];
  for (const l of lagen) {
    const k = kurse.find((x) => x.id === l.kursId);
    if (!k) continue;
    out.push({
      schluessel: `klassenbuch|${l.schluessel}`, art: 'klassenbuch', bezug: l.schluessel, dring: 3,
      ton: l.geprueft && l.fehlen ? 'warn' : 'hinweis',
      titel: `Klassenbuch ${k.klasse || k.name}${k.fach ? ' ' + k.fach : ''}`,
      unter: klassenbuchText(l), aktion: 'WebUntis'
    });
  }
  return out;
}
