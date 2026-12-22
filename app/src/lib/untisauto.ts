// Automatischer WebUntis-Abgleich (WU2): beim Entsperren, beim Zurückkehren in den Tab und alle 30 Minuten.
// Hier nur die reine Logik (wann ist er fällig, was meldet die Hinweisleiste); ohne Netz testbar.
// Ablauf im Browser: untisauto.svelte.ts. Die erste Übernahme macht die Lehrkraft immer selbst unter Mehr › WebUntis.
import type { Ergebnis } from './untisimport.ts';
import type { Fehlzeit } from './typen.ts';
import { tabelleLesen } from './untisimport/bausteine.ts';

/** Meldung je Ursache, wenn der Server WebUntis nicht erreicht (E258). */
export function durchreicherFehler(status: number, ursache?: string): { code: 'abgewiesen' | 'durchreicher'; text: string } {
  const code = ursache === 'abgewiesen' ? 'abgewiesen' as const : 'durchreicher' as const;
  const text = ursache === 'abgewiesen' ? 'WebUntis weist die Verbindung deines Servers ab. Das kann eine vorübergehende Sperre sein; Zugangsdaten und Daten sind nicht die Ursache.'
    : ursache === 'dns' ? 'Dein Server findet die Adresse von WebUntis nicht (DNS). Netzwerk des Containers prüfen.'
    : ursache === 'zertifikat' ? 'Dein Server traut dem Zertifikat von WebUntis nicht. Uhrzeit des Servers prüfen und das Image aktualisieren.'
    : ursache === 'zeit' ? 'WebUntis antwortet deinem Server nicht (Zeitüberschreitung).'
    : ursache === 'ok' ? `Dein Server erreicht WebUntis, die Anfrage schlug aber fehl (${status}). Wahrscheinlich eine Störung bei WebUntis.`
    : `Der Container erreicht WebUntis nicht (${status}). Netz, DNS oder Zertifikat im Container prüfen.`;
  return { code, text };
}

/** Wächst mit jeder Abweisung in Folge: 1, 3, 6, dann 12 Stunden (E258). Weiter anklopfen kann eine Sperre verlängern. */
export const PAUSE_ABGEWIESEN_MIN = [60, 180, 360, 720];
export const pauseNachFehler = (abgewiesenMal = 0): number =>
  abgewiesenMal > 0 ? PAUSE_ABGEWIESEN_MIN[Math.min(abgewiesenMal, PAUSE_ABGEWIESEN_MIN.length) - 1] : PAUSE_NACH_FEHLER_MIN;

// Alle drei Einstiegspunkte teilen sich diese Sperre im selben Tab.
// Ein späterer Abruf darf nicht starten, solange der erste noch schreibt.
const aktiv = new WeakSet<object>();
export const ABGLEICH_LAEUFT = 'WebUntis wird gerade abgeglichen. Bitte warte, bis der Abgleich abgeschlossen ist.';

export function starteUntisAbgleich<T>(daten: object, lauf: () => Promise<T>): Promise<T> | undefined {
  if (aktiv.has(daten)) return undefined;
  aktiv.add(daten);
  return ausfuehren();

  async function ausfuehren() {
    try { return await lauf(); }
    finally { aktiv.delete(daten); }
  }
}

/** Listen, die sich im Lauf eines Tages praktisch nicht ändern (E260). */
export const STAMMLISTEN = ['getCurrentSchoolyear', 'getKlassen', 'getSubjects', 'getRooms', 'getHolidays', 'getExamTypes', 'getExams'];
const TAGES_PFADE = ['reports.do?name=Student', 'api/exams?']; // Klassenlisten der eigenen Klassen, Prüfungen

const BERICHT_SPALTEN = ['id', 'foreName', 'longName', 'name', 'gender', 'klasse.name', 'birthDate', 'birthday', 'birthdate', 'Geburtsdatum', 'attribute.Nachteilsausgleich'];
const PRUEF_FELDER = ['id', 'name', 'examDate', 'date', 'startTime', 'endTime', 'classes', 'klassen', 'studentClass', 'subject', 'examType', 'typeName'];

/** Vor dem Merken nur behalten, was L.E.O. braucht: keine Schülerlisten aus Prüfungen, keine weiteren Berichtsspalten. */
export function pruefungenSchlank(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(pruefungenSchlank);
  if (!x || typeof x !== 'object') return x;
  const o = x as Record<string, unknown>;
  if ('examDate' in o || ('date' in o && ('subject' in o || 'examType' in o || 'classes' in o || 'studentClass' in o))) {
    return Object.fromEntries(PRUEF_FELDER.filter((f) => f in o).map((f) => [f, o[f]]));
  }
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, /student/i.test(k) && k !== 'studentClass' ? undefined : pruefungenSchlank(v)]));
}
export function berichtSchlank(text: unknown): unknown {
  if (typeof text !== 'string') return text;
  const zeilen = tabelleLesen(text);
  if (!zeilen.length) return text;
  const spalten = BERICHT_SPALTEN.filter((s) => s in zeilen[0]);
  return [spalten.join('\t'), ...zeilen.map((z) => spalten.map((s) => z[s].replace(/[\t\r\n"]/g, ' ')).join('\t'))].join('\n');
}

export interface MerkerAblage { lesen(): Promise<string>; schreiben(text: string | null): Promise<void> }

/**
 * Die automatischen Abgleiche holen Stammlisten, Klassenlisten und Prüfungen nur einmal am Tag (E260). Mit `ablage`
 * (verschlüsselt im Gerät) übersteht das auch Sperren und Neuladen. Neuer Tag oder anderer Zugang (`wer`) fragt neu.
 * Fehler werden nicht gemerkt. Stundenplan, Fehlzeiten und die Schülerliste kommen jedes Mal frisch.
 */
export function stammMerker(ablage?: MerkerAblage) {
  let marke = '';
  let geaendert = false;
  const gemerkt = new Map<string, unknown>();
  async function vergessen() {
    marke = ''; geaendert = false; gemerkt.clear();
    await ablage?.schreiben(null).catch(() => {});
  }
  async function sichern() {
    if (!geaendert) return;
    geaendert = false;
    await ablage?.schreiben(JSON.stringify({ marke, werte: [...gemerkt] })).catch(() => {});
  }
  async function mit<S extends { r: (m: string, p?: unknown) => Promise<any>; rest?: (pfad: string, mehr?: Record<string, string>) => Promise<any> }>(sz: S, wer: string, jetzt = new Date()): Promise<S> {
    const neu = `${jetzt.toDateString()}|${wer}`;
    if (neu !== marke) {
      gemerkt.clear(); geaendert = false; marke = neu;
      try {
        const g = JSON.parse((await ablage?.lesen()) || 'null');
        if (g?.marke === neu) for (const [k, v] of g.werte) gemerkt.set(k, v);
      } catch { /* unlesbar: neu holen */ }
    }
    async function einmal(schluessel: string, holen: () => Promise<any>, schlank: (x: unknown) => unknown) {
      if (gemerkt.has(schluessel)) return gemerkt.get(schluessel);
      const x = schlank(await holen());
      gemerkt.set(schluessel, x); geaendert = true;
      return x;
    }
    const exams = (m: string) => (m === 'getExams' ? pruefungenSchlank : (x: unknown) => x);
    const aus = {
      ...sz,
      r: (m: string, p?: unknown) => STAMMLISTEN.includes(m) ? einmal(`${m}|${JSON.stringify(p ?? {})}`, () => sz.r(m, p), exams(m)) : sz.r(m, p)
    };
    const rest = sz.rest;
    if (rest) aus.rest = (pfad: string, mehr?: Record<string, string>) => TAGES_PFADE.some((t) => pfad.startsWith(t))
      ? einmal(`rest|${pfad}`, () => rest(pfad, mehr), pfad.startsWith('api/') ? pruefungenSchlank : berichtSchlank)
      : rest(pfad, mehr);
    return aus;
  }
  return { mit, sichern, vergessen };
}

export const ABSTAND_MIN = 30; // Abruf höchstens alle 30 Minuten (WEBUNTIS_ANBINDUNG.md, Abschnitt 4)
export const PAUSE_NACH_FEHLER_MIN = 10; // nach einem Fehler nicht gleich wieder versuchen

export interface AutoLage {
  an: boolean; // Einstellung „automatisch abgleichen“ (fehlt = an)
  zugangGemerkt: boolean; // Schule, Benutzer und Schlüssel liegen auf diesem Gerät
  erstUebernahme: boolean; // es gab schon eine Übernahme von Hand (Stand vorhanden)
  online: boolean;
  laeuft: boolean;
  abgerufen?: string; // ISO-Zeitpunkt des letzten erfolgreichen Abgleichs
  letzterFehler?: number; // ms-Zeitstempel des letzten fehlgeschlagenen Versuchs
  abgewiesenMal?: number; // Abweisungen in Folge: längere Pause (E258)
  angehalten?: boolean; // Schlüssel abgelehnt oder Uhr falsch: erst nach Handeln der Lehrkraft wieder (E207)
}

/** Ist ein automatischer Abgleich jetzt dran? */
export function faellig(l: AutoLage, jetzt = Date.now()): boolean {
  if (!l.an || !l.zugangGemerkt || !l.erstUebernahme || !l.online || l.laeuft || l.angehalten) return false;
  if (l.letzterFehler && jetzt - l.letzterFehler < pauseNachFehler(l.abgewiesenMal) * 60_000) return false;
  const zuletzt = l.abgerufen ? Date.parse(l.abgerufen) : NaN;
  if (Number.isNaN(zuletzt)) return true;
  return jetzt - zuletzt >= ABSTAND_MIN * 60_000;
}

/**
 * Voller Abgleich (ganzes Halbjahr) höchstens einmal am Tag, sonst kurz (letzte Wochen, E119).
 * So kommen späte Statusänderungen der Klassenleitung trotzdem an, aber nicht alle 30 Minuten das ganze Halbjahr.
 */
export function abgleichArt(vollAbgerufen: string | undefined, jetzt = new Date()): 'voll' | 'kurz' {
  if (!vollAbgerufen) return 'voll';
  const v = new Date(vollAbgerufen);
  if (Number.isNaN(v.getTime())) return 'voll';
  return v.toDateString() === jetzt.toDateString() ? 'kurz' : 'voll';
}

/** ISO-Datum `tage` vor `jetzt` (lokal). */
export function tageZurueck(tage: number, jetzt = new Date()): string {
  const d = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() - tage, 12);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface Vorher {
  fehlzeiten: number;
  offen: number;
  verspaetungen: number;
  status?: Record<string, Fehlzeit['status']>; // WebUntis-Fehlzeiten vor dem Abgleich (id → Status)
}

export const statusVorher = (f: Fehlzeit[]): Record<string, Fehlzeit['status']> =>
  Object.fromEntries(f.filter((x) => x.quelle === 'untis').map((x) => [x.id, x.status]));

/** Was die Klassenleitung seit dem letzten Abgleich entschieden hat (offen → E oder UE, auch Wechsel E ↔ UE). */
export function statusWechsel(vorher: Record<string, Fehlzeit['status']>, nachher: Fehlzeit[]): { entschuldigt: number; unentschuldigt: number } {
  let entschuldigt = 0, unentschuldigt = 0;
  for (const f of nachher) {
    if (f.quelle !== 'untis') continue;
    const alt = vorher[f.id];
    if (!alt || alt === f.status) continue;
    if (f.status === 'E') entschuldigt++;
    else if (f.status === 'UE') unentschuldigt++;
  }
  return { entschuldigt, unentschuldigt };
}

/** Text für die ruhige Hinweisleiste, leer wenn sich nichts geändert hat (dann sagt L.E.O. nichts). */
export function meldung(v: Vorher, e: Ergebnis, nachher?: Fehlzeit[]): string {
  const teile: string[] = [];
  if (e.kurseNeu) teile.push(e.kurseNeu === 1 ? '1 neue Klasse' : `${e.kurseNeu} neue Klassen`);
  if (e.wiedergefunden) teile.push(e.wiedergefunden === 1 ? '1 Klasse nach Änderung in WebUntis weitergeführt' : `${e.wiedergefunden} Klassen nach Änderung in WebUntis weitergeführt`);
  if (e.schuelerNeu) teile.push(e.schuelerNeu === 1 ? '1 neuer Schüler' : `${e.schuelerNeu} neue Schüler`);
  if (e.umgezogen) teile.push(e.umgezogen === 1 ? '1 Schüler aus falscher Klasse genommen' : `${e.umgezogen} Schüler aus falscher Klasse genommen`);
  if (e.aufgeraeumt) teile.push(e.aufgeraeumt === 1 ? '1 Schüler nicht mehr zugeordnet' : `${e.aufgeraeumt} Schüler nicht mehr zugeordnet`);
  const df = e.fehlzeiten - v.fehlzeiten;
  const w = v.status && nachher ? statusWechsel(v.status, nachher) : { entschuldigt: 0, unentschuldigt: 0 };
  if (df > 0) teile.push(df === 1 ? '1 Fehlzeit neu' : `${df} Fehlzeiten neu`);
  if (w.entschuldigt) teile.push(`${w.entschuldigt} jetzt entschuldigt`);
  if (w.unentschuldigt) teile.push(`${w.unentschuldigt} jetzt unentschuldigt`);
  if (df <= 0 && !w.entschuldigt && !w.unentschuldigt && (df < 0 || e.offen !== v.offen)) teile.push('Fehlzeiten aktualisiert');
  const dv = e.verspaetungen - v.verspaetungen;
  if (dv > 0) teile.push(dv === 1 ? '1 Verspätung neu' : `${dv} Verspätungen neu`);
  const p = e.pruefungen;
  if (p?.neu) teile.push(p.neu === 1 ? '1 Prüfung neu im Kalender' : `${p.neu} Prüfungen neu im Kalender`);
  else if (p && (p.geaendert || p.entfallen)) teile.push('Prüfungen im Kalender aktualisiert');
  if (!teile.length) return '';
  return `WebUntis: ${teile.join(', ')}${e.offen ? ` (${e.offen} offen)` : ''}`;
}

/**
 * Hinweis auf „Heute“, wenn der Stundenplan nicht frisch aus WebUntis kommt (Bug 1.12.2026): Ohne gemerkten Schlüssel
 * auf diesem Gerät läuft kein automatischer Abgleich, und Heute zeigte still einen Stand von vor Tagen.
 * Leer, wenn der Stand höchstens `maxStunden` alt ist oder es keinen gibt.
 */
export function standHinweis(abgerufen: string | undefined, jetzt = new Date(), maxStunden = 3): string {
  if (!abgerufen) return '';
  const t = new Date(abgerufen);
  if (Number.isNaN(t.getTime()) || jetzt.getTime() - t.getTime() <= maxStunden * 3600_000) return '';
  const zeit = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  const gestern = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() - 1);
  const tag = t.toDateString() === jetzt.toDateString() ? 'heute'
    : t.toDateString() === gestern.toDateString() ? 'gestern'
    : `${['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][t.getDay()]} ${t.getDate()}.${t.getMonth() + 1}.`;
  return `Stundenplan-Stand aus WebUntis: ${tag}, ${zeit} Uhr. Änderungen seitdem fehlen.`;
}

// ---------- Deutliche Warnung bei Abgleichfehlern (E207, 8.12.2026) ----------
// Bisher stand ein Fehler nur klein unter Mehr › WebUntis, und L.E.O. versuchte es alle 10 Minuten wieder,
// auch mit einem Schlüssel, den WebUntis gar nicht mehr annimmt. Jetzt: Fehlerart erkennen, auf Heute deutlich warnen,
// bei abgelehntem Schlüssel nicht weiter anmelden (wiederholte Fehlanmeldungen können das Konto sperren).

export type FehlerArt = 'schluessel' | 'uhr' | 'abgewiesen' | 'netz' | 'rechte' | 'sonst';
/** Ab dieser Abweichung der Geräteuhr passt der 30-Sekunden-Code aus dem App-Schlüssel nicht mehr sicher. */
export const UHR_TOLERANZ_MS = 60_000;
/** Netzfehler erst warnen, wenn sie so lange anhalten (kurze Funklöcher sind normal). */
export const NETZ_WARNEN_NACH_MIN = 30;

/** Fehlercode aus WebUntis bzw. dem Durchreicher einer Fehlerart zuordnen. */
export function fehlerArt(code: number | string | undefined, anmeldung: 'schluessel' | 'passwort', uhrAbweichung?: number): FehlerArt {
  const c = Number(code);
  const uhrFalsch = uhrAbweichung !== undefined && Math.abs(uhrAbweichung) > UHR_TOLERANZ_MS;
  if (c === -8504) return anmeldung === 'schluessel' && uhrFalsch ? 'uhr' : 'schluessel';
  if (code === 'schluesselformat') return 'schluessel';
  if (code === 'abgewiesen') return 'abgewiesen';
  if (code === 'netz' || code === 'durchreicher' || code === 'html' || (Number.isFinite(c) && c >= 500)) return 'netz';
  if (c === -8509 || c === -8510 || c === 403 || c === 401) return 'rechte';
  return anmeldung === 'schluessel' && uhrFalsch ? 'uhr' : 'sonst';
}

/** Nach diesen Fehlern meldet sich L.E.O. nicht von selbst wieder an, bis die Lehrkraft handelt. */
export const anhalten = (a: FehlerArt | '' | undefined): boolean => a === 'schluessel' || a === 'uhr';

export interface WarnLage {
  art?: FehlerArt | '';
  fehler?: string; // Klartext des letzten Fehlers
  seit?: number; // ms: erster Fehler dieser Serie
  anmeldung?: 'schluessel' | 'passwort';
  uhrAbweichung?: number; // ms, positiv = Gerät geht vor
  schluesselHier?: boolean; // Schlüssel auf diesem Gerät gemerkt (undefined = noch nicht bekannt)
  auto: boolean; // automatischer Abgleich eingeschaltet
  abgerufen?: string; // letzter erfolgreicher Abgleich (auch von einem anderen Gerät)
}

export interface Warnung {
  stufe: 'stark' | 'leise';
  titel: string;
  text: string;
  knopf?: 'schluessel' | 'erneut'; // Hauptknopf
  erneut?: boolean; // zusätzlich „Erneut versuchen“
}

function minutenText(ms: number): string {
  const m = Math.round(Math.abs(ms) / 60_000);
  if (m >= 90) { const h = Math.round(m / 60); return h === 1 ? 'eine Stunde' : `${h} Stunden`; }
  return m <= 1 ? 'eine Minute' : `${m} Minuten`;
}

/** Was steht oben auf Heute? Nichts, wenn alles läuft. */
export function untisWarnung(l: WarnLage, jetzt = new Date()): Warnung | null {
  if (!l.abgerufen) return null; // noch nie abgeglichen: dafür gibt es „Erste Schritte“
  const stand = standHinweis(l.abgerufen, jetzt);
  const t = new Date(l.abgerufen);
  const standKurz = `Stundenplan und Fehlzeiten sind auf dem Stand vom ${t.getDate()}.${t.getMonth() + 1}., ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')} Uhr.`;
  const passwort = l.anmeldung === 'passwort';
  if (l.art === 'schluessel') return {
    stufe: 'stark',
    titel: passwort ? 'WebUntis nimmt dein Passwort nicht mehr an' : 'WebUntis nimmt deinen Schlüssel nicht mehr an',
    text: (passwort
      ? 'Hast du dein WebUntis-Passwort geändert? Dann trag das neue ein.'
      : 'Das passiert, wenn der App-Schlüssel in WebUntis neu erzeugt oder vom Admin zurückgesetzt wurde. Trag den aktuellen Schlüssel neu ein (WebUntis › Profil › Freigaben › Zugriff über Untis Mobile › Anzeigen).')
      + ` ${standKurz} L.E.O. versucht es bis dahin nicht weiter, damit dein Konto nicht gesperrt wird.`,
    knopf: 'schluessel', erneut: true
  };
  if (l.art === 'uhr') {
    const a = l.uhrAbweichung ?? 0;
    return {
      stufe: 'stark',
      titel: 'Die Uhr dieses Geräts geht falsch',
      text: `Sie geht ${minutenText(a)} ${a > 0 ? 'vor' : 'nach'}. Mit falscher Uhrzeit erzeugt der App-Schlüssel falsche Codes, und WebUntis lehnt die Anmeldung ab. Stell Datum und Uhrzeit auf „automatisch“ und tippe dann auf „Erneut versuchen“. ${standKurz}`,
      knopf: 'erneut'
    };
  }
  if (l.art === 'rechte' || l.art === 'sonst') return {
    stufe: 'stark',
    titel: 'WebUntis-Abgleich klappt nicht',
    text: `${l.fehler ?? 'Unbekannter Fehler'}. ${standKurz} L.E.O. versucht es alle ${PAUSE_NACH_FEHLER_MIN} Minuten wieder.`,
    knopf: 'erneut'
  };
  if (l.art === 'abgewiesen') return {
    stufe: 'stark',
    titel: 'WebUntis weist die Verbindung ab',
    text: `${l.fehler ?? 'Verbindung abgewiesen'} ${standKurz} L.E.O. versucht es von selbst erst mit langen Pausen wieder (1 bis 12 Stunden).`,
    knopf: 'erneut'
  };
  if (l.art === 'netz' && l.seit && jetzt.getTime() - l.seit >= NETZ_WARNEN_NACH_MIN * 60_000) return {
    stufe: stand ? 'stark' : 'leise',
    titel: 'WebUntis gerade nicht erreichbar',
    text: `${l.fehler ?? 'Keine Verbindung'}. ${standKurz} L.E.O. versucht es alle ${PAUSE_NACH_FEHLER_MIN} Minuten wieder.`,
    knopf: 'erneut'
  };
  if (!stand) return null;
  if (l.schluesselHier === false) return {
    stufe: 'stark',
    titel: 'Auf diesem Gerät kein WebUntis-Abgleich',
    text: `Hier ist kein WebUntis-Schlüssel gemerkt, deshalb gleicht dieses Gerät nicht selbst ab. ${stand} Neue Daten kommen nur, wenn ein anderes Gerät abgleicht. Einmal eintragen und merken genügt: mit Abgleich gilt der Schlüssel dann auf allen deinen Geräten.`,
    knopf: 'schluessel'
  };
  if (!l.auto) return { stufe: 'leise', titel: '', text: `${stand} Der automatische Abgleich ist aus.` };
  return { stufe: 'leise', titel: '', text: stand };
}
