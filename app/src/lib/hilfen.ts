import type { Daten, Kurs, KurznameArt, Schueler, Stunde, UntisTag } from './typen.ts';
import { BEISPIEL_KURSE } from './startdaten.ts';
import { jeSchueler } from './nachschlagen.ts';

export const name = (s: Schueler) => `${s.vorname} ${s.nachname}`;
/** Abgekürzter Name: „Anna M.“ oder, wenn die Lehrkraft lieber Nachnamen nutzt, „Muster A.“ (Einstellung `kurzname`). */
export const kurzname = (s: Schueler, art: KurznameArt = 'vorname') =>
  art === 'nachname' ? `${s.nachname} ${s.vorname[0] ?? ''}.` : `${s.vorname} ${s.nachname[0] ?? ''}.`;

/** Kurznamen, die in einer Liste eindeutig sind (Testrunde B4): erst mehr Buchstaben vom abgekürzten Namen,
 *  bei ganz gleichem Namen das Geburtsjahr bzw. eine laufende Nummer. */
export function kurznameIn(alle: Schueler[], art: KurznameArt = 'vorname'): (s: Schueler) => string {
  const voll = (s: Schueler) => (art === 'nachname' ? s.nachname : s.vorname);
  const abk = (s: Schueler) => (art === 'nachname' ? s.vorname : s.nachname);
  const fest = new Map<string, string>();
  const gruppen = new Map<string, Schueler[]>();
  for (const s of alle) { const k = kurzname(s, art); gruppen.set(k, [...(gruppen.get(k) ?? []), s]); }
  for (const [k, liste] of gruppen) {
    if (liste.length === 1) { fest.set(liste[0].id, k); continue; }
    for (const s of liste) {
      let n = 2;
      while (n < abk(s).length && liste.some((x) => x !== s && voll(x) === voll(s) && abk(x).slice(0, n) === abk(s).slice(0, n))) n++;
      const gleich = liste.filter((x) => x.vorname === s.vorname && x.nachname === s.nachname);
      if (gleich.length < 2) { fest.set(s.id, `${voll(s)} ${abk(s).slice(0, n)}${n < abk(s).length ? '.' : ''}`); continue; }
      const jahre = gleich.map((x) => x.geburt?.slice(0, 4) ?? '');
      const jahrHilft = jahre.every((j) => j) && new Set(jahre).size === jahre.length;
      fest.set(s.id, `${kurzname(s, art)} ${jahrHilft ? `(${s.geburt.slice(2, 4)})` : `(${gleich.indexOf(s) + 1})`}`);
    }
  }
  return (s: Schueler) => fest.get(s.id) ?? kurzname(s, art);
}
/** Volle Namen (Vor- und Nachname), bei ganz gleichem Namen mit Geburtsjahr bzw. laufender Nummer. Für die Stunde (28.11.). */
export function namenIn(alle: Schueler[]): (s: Schueler) => string {
  const fest = new Map<string, string>();
  const gruppen = new Map<string, Schueler[]>();
  for (const s of alle) { const k = name(s); gruppen.set(k, [...(gruppen.get(k) ?? []), s]); }
  for (const [k, gleich] of gruppen) {
    if (gleich.length < 2) continue;
    const jahre = gleich.map((x) => x.geburt?.slice(0, 4) ?? '');
    const jahrHilft = jahre.every((j) => j) && new Set(jahre).size === jahre.length;
    gleich.forEach((s, i) => fest.set(s.id, `${k} ${jahrHilft ? `(${s.geburt.slice(2, 4)})` : `(${i + 1})`}`));
  }
  return (s: Schueler) => fest.get(s.id) ?? name(s);
}
export const alter = (s: Schueler, heute = new Date()) => {
  if (!s.geburt) return null; // aus WebUntis ohne Export unbekannt
  const g = new Date(s.geburt);
  let a = heute.getFullYear() - g.getFullYear();
  if (heute < new Date(heute.getFullYear(), g.getMonth(), g.getDate())) a--;
  return a;
};
export const heuteISO = () => isoDatum(new Date());
/**
 * Schlüssel einer Stunde in `kurs.lernstoff` und beim Material (E208): Die erste Stunde (der erste Block) einer Klasse
 * an einem Tag heißt wie das Datum, weitere am selben Tag `datum#2`, `datum#3`. So bleiben alte Einträge (je Tag)
 * bei der ersten Stunde, und die Schlüssel sortieren sich weiter nach der Zeit.
 */
export const stundeSchluessel = (datum: string, nr = 1) => (nr > 1 ? `${datum}#${nr}` : datum);
/** Datum aus einem Stunden-Schlüssel (oder einem Datum). */
export const datumVon = (schluessel: string) => schluessel.slice(0, 10);
/** Nummer der Stunde am Tag aus dem Schlüssel (1 = erste). */
export const stundeNr = (schluessel: string) => Number(schluessel.split('#')[1] ?? 1) || 1;
export const datumKurz = (iso: string) => new Date(iso.slice(0, 10)).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
export const datumWt = (iso: string) => new Date(iso.slice(0, 10)).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
export const minuten = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export function schuelerVon(d: Daten, k: Kurs) {
  return k.schueler.map((id) => d.schueler.find((s) => s.id === id)!).filter(Boolean)
    .sort((a, b) => a.nachname.localeCompare(b.nachname, 'de'));
}

export const isoDatum = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Ausgefallen laut WebUntis (WU1)? Schlüssel wie beim Import: `${kursId}|${datum}|${beginn}`. */
export function istAusfall(d: Daten, s: Stunde, datum: string) {
  return (d.einstellungen.untis?.ausfaelle ?? []).includes(`${s.kursId}|${datum}|${s.beginn}`);
}

/** Testklasse (E126): selbst angelegt (`test`) oder eine der mitgelieferten Beispielklassen ohne WebUntis. */
export const istTestKurs = (k: Pick<Kurs, 'id' | 'untis' | 'test'>) => !!k.test || (!k.untis && BEISPIEL_KURSE.includes(k.id));

/** Stundenplan für Heute und die Wochenansicht (E126): Sobald echte Stunden da sind, fallen die der Testklassen heraus. */
export function echterPlan(d: Daten): Stunde[] {
  const test = new Set((d.kurse ?? []).filter(istTestKurs).map((k) => k.id));
  // Beendete Klassen (Halbjahreswechsel, E143) haben keine Stunden mehr, auch wenn WebUntis sie noch kurz führt
  const weg = new Set((d.kurse ?? []).filter((k) => k.archiviert).map((k) => k.id));
  const plan = d.stundenplan.filter((s) => !weg.has(s.kursId));
  const echt = plan.filter((s) => !test.has(s.kursId));
  return echt.length ? echt : plan;
}

/** Eine Stunde an einem bestimmten Tag. `titel`/`vertretung` bei Vertretungen in Klassen ohne eigene Klasse (kursId leer). */
export type StundeHeute = Stunde & { ausfall: boolean; abgegeben?: boolean; pruefung?: boolean; tagText?: string; titel?: string; vertretung?: boolean; zusammen?: string; eigeneKlassen?: string[] };

/** Liegen für diesen Tag tagesgenaue Stunden aus WebUntis vor (E149)? */
export function tagGenau(d: Pick<Daten, 'einstellungen'>, iso: string): boolean {
  const u = d.einstellungen.untis;
  return !!u?.tage && !!u.tageVon && !!u.tageBis && iso >= u.tageVon && iso <= u.tageBis;
}

/**
 * Alle Stunden eines Tages, nach Beginn sortiert (E149). Liegen tagesgenaue Stunden aus WebUntis vor, gelten diese
 * (mit Vertretungen, Verlegungen und Ausfällen); eigene Einträge im Stundenplan kommen dazu. Sonst das Wochenmuster.
 */
export function tagesplan(d: Daten, iso: string): StundeHeute[] {
  const tag = new Date(iso + 'T12:00').getDay();
  const muster = echterPlan(d).filter((s) => s.tag === tag);
  let liste: StundeHeute[];
  if (tagGenau(d, iso)) {
    const weg = new Set(d.kurse.filter((k) => k.archiviert).map((k) => k.id));
    const bekannt = new Set(d.kurse.map((k) => k.id));
    const ausUntis = d.einstellungen.untis!.tage!.filter((t: UntisTag) => t.datum === iso && !(t.kursId && (weg.has(t.kursId) || !bekannt.has(t.kursId))))
      .map((t: UntisTag): StundeHeute => ({
        kursId: t.kursId ?? '', tag, beginn: t.beginn, ende: t.ende, quelle: 'untis', ausfall: !!t.ausfall, ...(t.abgegeben ? { abgegeben: true } : {}), ...(t.pruefung ? { pruefung: true } : {}),
        ...(t.raum ? { raum: t.raum } : {}), ...(t.kursId ? {} : { titel: t.titel }), ...(t.vertretung ? { vertretung: true } : {}),
        ...(t.zusammen ? { zusammen: t.zusammen } : {}),
        ...(t.eigeneKlassen?.some((id) => bekannt.has(id) && !weg.has(id)) ? { eigeneKlassen: t.eigeneKlassen.filter((id) => bekannt.has(id) && !weg.has(id)) } : {})
      }));
    const belegt = new Set(ausUntis.map((s) => `${s.kursId}|${s.beginn}`));
    const eigene = muster.filter((s) => s.quelle !== 'untis' && !belegt.has(`${s.kursId}|${s.beginn}`)).map((s) => ({ ...s, ausfall: istAusfall(d, s, iso) }));
    liste = [...ausUntis, ...eigene];
  } else liste = muster.map((s) => ({ ...s, ausfall: istAusfall(d, s, iso) }));
  return liste.sort((a, b) => minuten(a.beginn) - minuten(b.beginn) || Number(a.ausfall) - Number(b.ausfall));
}

/** Stunden des heutigen Tages, dazu die laufende und die nächste. Ausgefallene Stunden laufen nie und kommen nie als Nächstes (WU1). */
export function stundenHeute(d: Daten, jetzt = new Date()) {
  const min = jetzt.getHours() * 60 + jetzt.getMinutes();
  const datum = isoDatum(jetzt);
  const heute = tagesplan(d, datum);
  // Läuft und Als Nächstes nur mit eigener Klasse: Für eine Vertretung ohne eigene Klasse gibt es keine Live-Stunde
  const eigen = (s: StundeHeute) => !s.ausfall && !!s.kursId;
  const laeuft = heute.find((s) => eigen(s) && minuten(s.beginn) <= min && min < minuten(s.ende));
  let naechste: StundeHeute | undefined = heute.find((s) => eigen(s) && minuten(s.beginn) > min);
  if (!naechste) {
    for (let i = 1; i <= 7 && !naechste; i++) {
      const tag = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + i);
      const s = tagesplan(d, isoDatum(tag)).find(eigen);
      if (s) naechste = { ...s, tagText: i === 1 ? 'morgen' : ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][tag.getDay()] };
    }
  }
  // Fällt die Stunde aus, die gerade laufen würde, zeigt die Startseite das an
  const ausfallJetzt = heute.find((s) => s.ausfall && !!s.kursId && minuten(s.beginn) <= min && min < minuten(s.ende));
  return { heute, laeuft, naechste, ausfallJetzt, min };
}

export interface Zeitraum { id: string; nr: 1 | 2; name: string; von: string; bis: string }

/** Erster Tag des 2. Halbjahres eines Schuljahres (Startjahr), einstellbar unter Mehr, Standard 1. Februar. */
export function halbjahrGrenze(d: Pick<Daten, 'einstellungen'>, startjahr: number): string {
  const g = d.einstellungen?.halbjahrGrenze;
  return g && g.startsWith(String(startjahr + 1)) ? g : `${startjahr + 1}-02-01`;
}

const tagVerschieben = (iso: string, n: number) => { const t = new Date(iso + 'T12:00'); t.setDate(t.getDate() + n); return isoDatum(t); };

/**
 * Halbjahr, in dem ein Datum liegt (E143). WebUntis liefert mit `halbjahrVon/-Bis` das Schuljahr; passt das Datum
 * hinein, gelten dessen Grenzen, sonst ein Schuljahr vom 1. August bis 31. Juli.
 */
export function halbjahrRaum(d: Pick<Daten, 'einstellungen'>, datum: string): Zeitraum {
  const u = d.einstellungen?.untis;
  const inUntis = !!u?.halbjahrVon && !!u?.halbjahrBis && datum >= u.halbjahrVon && datum <= u.halbjahrBis;
  const j = Number(datum.slice(0, 4));
  const start = inUntis ? Number(u!.halbjahrVon.slice(0, 4)) : Number(datum.slice(5, 7)) >= 8 ? j : j - 1;
  const sjVon = inUntis ? u!.halbjahrVon : `${start}-08-01`;
  const sjBis = inUntis ? u!.halbjahrBis : `${start + 1}-07-31`;
  const grenze = halbjahrGrenze(d, start);
  const sj = `${start}/${String(start + 1).slice(2)}`;
  return datum < grenze
    ? { id: `${start}-1`, nr: 1, name: `1. Hj. ${sj}`, von: sjVon, bis: tagVerschieben(grenze, -1) }
    : { id: `${start}-2`, nr: 2, name: `2. Hj. ${sj}`, von: grenze, bis: sjBis };
}

/** Das folgende Halbjahr. */
export function naechsterRaum(d: Pick<Daten, 'einstellungen'>, r: Zeitraum): Zeitraum {
  const n = halbjahrRaum(d, tagVerschieben(r.bis, 1));
  // Sommerferien gehören noch zum alten Schuljahr: dann gleich das 1. Halbjahr des neuen
  return n.id === r.id ? halbjahrRaum(d, `${Number(r.id.slice(0, 4)) + 1}-08-01`) : n;
}

/**
 * Laufendes Halbjahr einer Klasse: nach Datum, aber ist dieses Halbjahr für die Klasse schon abgeschlossen
 * (Halbjahreswechsel vor dem Stichtag), gilt das nächste (E143).
 */
export function laufenderRaum(d: Pick<Daten, 'einstellungen'>, kurs: Pick<Kurs, 'halbjahre'> | undefined, jetzt = new Date()): Zeitraum {
  let r = halbjahrRaum(d, isoDatum(jetzt));
  for (let i = 0; i < 3 && kurs?.halbjahre?.some((a) => a.id === r.id); i++) r = naechsterRaum(d, r);
  return r;
}

export type Stundenbasis = {
  gehalten: number; // Unterrichtseinheiten, die schon vorbei sind (ohne Ausfälle)
  geplant?: number; // alle Einheiten im Halbjahr laut WebUntis (ohne Ausfälle), nur mit echten Terminen
  von?: string; // erste und letzte Stunde der Klasse im Halbjahr (Blockklassen, halbjährige Lernfelder)
  bis?: string;
  beendet: boolean; // keine Stunde mehr geplant
  quelle: 'untis' | 'abgleich';
};

/**
 * Nenner der Fehlzeitenquote (E129). Aus den echten WebUntis-Terminen der Klasse: nur Stunden im Halbjahr, nur
 * nicht ausgefallene, und als gehalten nur, was schon vorbei ist. So stimmt die Quote auch für Blockklassen (BL), die
 * nur einen Teil des Halbjahres da sind, und für Fächer oder Lernfelder, die nur ein halbes Halbjahr laufen: Sie haben
 * nur in ihrem Zeitraum Termine. Ohne Termine (eigene Klasse, älterer Abgleich) gilt die Zahl vom letzten Abgleich.
 */
export function stundenbasis(d: Daten, kurs: Kurs, jetzt = new Date(), raum?: Zeitraum): Stundenbasis {
  if (!kurs.untisStunden?.length) return { gehalten: kurs.stundenGehalten || 0, beendet: false, quelle: 'abgleich' };
  const r = raum ?? laufenderRaum(d, kurs, jetzt);
  const hjVon = r.von, hjBis = r.bis;
  const ausfaelle = new Set(d.einstellungen?.untis?.ausfaelle ?? []);
  const heute = isoDatum(jetzt);
  const min = jetzt.getHours() * 60 + jetzt.getMinutes();
  let gehalten = 0, geplant = 0, von = '', bis = '';
  let offen = false;
  for (const z of kurs.untisStunden) {
    const [datum, beginn, ende] = z.split('|');
    if (datum < hjVon || datum > hjBis || ausfaelle.has(`${kurs.id}|${datum}|${beginn}`)) continue;
    const e = Math.max(1, Math.round((minuten(ende) - minuten(beginn)) / 45));
    geplant += e;
    if (!von || datum < von) von = datum;
    if (!bis || datum > bis) bis = datum;
    if (datum < heute || (datum === heute && minuten(ende) <= min)) gehalten += e;
    else offen = true;
  }
  return { gehalten, geplant, von: von || undefined, bis: bis || undefined, beendet: geplant > 0 && !offen, quelle: 'untis' };
}

/** Ab wann „N“ droht: mehr als 30 % (E62). */
export const FEHL_GRENZE = 0.3;

export function fehlzeitenVon(d: Daten, kursId: string, schuelerId: string, jetzt = new Date(), raum?: Zeitraum) {
  const kurs = d.kurse.find((k) => k.id === kursId)!;
  // Nur das laufende Halbjahr: Eigene Einträge aus dem 1. Halbjahr gehören nicht in die Quote des 2. (E129).
  // WebUntis liefert das ganze Schuljahr, deshalb hier auf das Halbjahr beschränken (E143).
  const r0 = raum ?? laufenderRaum(d, kurs, jetzt);
  // Später eingetreten oder gewechselt (F14, E163): Nenner und Fehlzeiten erst ab dem ersten Tag in der Klasse
  const ein = kurs.eintritt?.[schuelerId];
  const r = ein && ein > r0.von && ein <= r0.bis ? { ...r0, von: ein } : r0;
  const hjVon = r.von, hjBis = r.bis;
  const alle = jeSchueler(d.fehlzeiten, kursId, schuelerId).filter((f) => f.datum >= hjVon && f.datum <= hjBis);
  // DS-14: nicht je Tag, sondern je Zeitfenster (Datum + Beginn) zusammenführen. Eine eigene Fehlzeit in einer
  // anderen Stunde desselben Tages bleibt erhalten; doppelte Einträge zum selben Block zählen nur einmal.
  // Hat WebUntis für dasselbe Zeitfenster einen Eintrag, gilt dieser.
  const slot = (f: { datum: string; beginn?: string }) => `${f.datum}|${f.beginn ?? ''}`;
  const nachSlot = new Map<string, (typeof alle)[number]>();
  for (const f of alle) {
    const alt = nachSlot.get(slot(f));
    if (!alt) { nachSlot.set(slot(f), f); continue; }
    if (f.quelle === 'untis' && alt.quelle !== 'untis') nachSlot.set(slot(f), f);
  }
  // DS-09: Fehlzeiten des laufenden Tages zählen erst, wenn der zugehörige Block beendet ist. Zähler und Nenner
  // beziehen sich damit auf dieselbe Menge abgeschlossener Blöcke.
  const heute = isoDatum(jetzt);
  const minJetzt = jetzt.getHours() * 60 + jetzt.getMinutes();
  const blockEnde = new Map<string, string>();
  for (const z of kurs.untisStunden ?? []) {
    const [datum, beginn, ende] = z.split('|');
    if (datum && beginn && ende) blockEnde.set(`${datum}|${beginn}`, ende);
  }
  const beendetHeute = (f: { datum: string; beginn?: string; stunden: number }) => {
    if (f.datum < heute) return true;
    if (f.datum > heute) return false;
    const bekannt = blockEnde.get(`${f.datum}|${f.beginn ?? ''}`);
    if (bekannt) return minuten(bekannt) <= minJetzt;
    if (f.beginn) return minuten(f.beginn) + Math.max(1, Number(f.stunden) || 1) * 45 <= minJetzt;
    return false;
  };
  const liste = [...nachSlot.values()].filter(beendetHeute).sort((a, b) => a.datum.localeCompare(b.datum) || (a.beginn ?? '').localeCompare(b.beginn ?? ''));
  const basis = stundenbasis(d, kurs, jetzt, r);
  const stunden = liste.reduce((a, f) => a + f.stunden, 0);
  // R-04/DS-15: ohne gehaltene Stunden ist die Quote unbekannt (null), außer es gibt einen Terminplan mit geplanten
  // Stunden, dann ist 0 von geplant = 0 % (z. B. vor der ersten Stunde).
  const quote = basis.gehalten ? Math.min(1, stunden / basis.gehalten) : (basis.geplant && basis.geplant > 0 ? 0 : null);
  // Mit dem ganzen Plan: höchstens so viele Fehlstunden gehen noch, ohne über 30 % zu kommen. Negativ = schon sicher drüber.
  const erlaubt = basis.geplant ? Math.floor(basis.geplant * FEHL_GRENZE + 1e-9) : undefined;
  return {
    liste,
    tageE: new Set(liste.filter((f) => f.status === 'E').map((f) => f.datum)).size,
    tageUE: new Set(liste.filter((f) => f.status === 'UE').map((f) => f.datum)).size,
    tageOffen: new Set(liste.filter((f) => f.status === 'offen').map((f) => f.datum)).size,
    stunden,
    quote,
    basis,
    spielraum: erlaubt === undefined ? undefined : erlaubt - stunden,
    /** Quote am Ende des Zeitraums, wenn ab jetzt nichts mehr fehlt (untere Grenze) */
    quoteEnde: basis.geplant ? stunden / basis.geplant : undefined,
    /** Ab diesem Tag zählt die Quote, wenn der Schüler später dazugekommen ist */
    ab: r !== r0 ? r.von : undefined
  };
}

/** „Unterricht 24.08. bis 09.10. · Block beendet“, für Blockklassen und halbjährige Lernfelder. Leer, wenn der Zeitraum fast das ganze Halbjahr ist. */
export function zeitraumText(d: Daten, b: Stundenbasis) {
  if (!b.von || !b.bis) return '';
  const r = halbjahrRaum(d, b.von);
  const hjVon = r.von, hjBis = r.bis;
  const tage = (a: string, z: string) => (new Date(z + 'T12:00').getTime() - new Date(a + 'T12:00').getTime()) / 864e5;
  // Erste oder letzte Stunde mehr als drei Wochen vom Halbjahresrand weg: Die Klasse ist nur einen Teil des Halbjahres da
  const teil = !!hjVon && !!hjBis && (tage(hjVon, b.von) > 21 || tage(b.bis, hjBis) > 21);
  if (!teil && !b.beendet) return '';
  const k = (x: string) => `${x.slice(8, 10)}.${x.slice(5, 7)}.`;
  return `Unterricht ${k(b.von)} bis ${k(b.bis)}${b.beendet ? ' · beendet' : ''}`;
}

/** Rechenweg unter der Quote: Zeitraum, gehaltene von geplanten Stunden, Spielraum bis 30 % (E129). */
export function basisText(d: Daten, fz: ReturnType<typeof fehlzeitenVon>) {
  const b = fz.basis;
  const ab = fz.ab ? `in der Klasse seit ${fz.ab.slice(8, 10)}.${fz.ab.slice(5, 7)}.` : '';
  const teile = [ab, zeitraumText(d, b), b.geplant ? `${b.gehalten} von ${b.geplant} geplanten Std. gehalten` : `${b.gehalten} gehaltene Std.`];
  if (fz.spielraum !== undefined && !b.beendet) {
    teile.push(fz.spielraum < 0 ? 'auch ohne weitere Fehlstunden über 30 %'
      : fz.spielraum === 0 ? 'jede weitere Fehlstunde führt über 30 %'
      : `bis Ende noch ${fz.spielraum} Fehlstd. bis 30 %`);
  }
  return teile.filter(Boolean).join(' · ');
}

/** Kurzer Hinweis für Listen: nur wenn es eng wird (höchstens 4 Std. Spielraum) oder 30 % sicher überschritten sind. */
export function spielraumKurz(fz: ReturnType<typeof fehlzeitenVon>) {
  if (fz.spielraum === undefined || fz.basis.beendet || fz.spielraum > 4) return '';
  return fz.spielraum < 0 ? 'sicher über 30 %' : `noch ${fz.spielraum} bis 30 %`;
}

/** Verspätungen eines Schülers; WebUntis gewinnt bei gleichem Tag. */
export function verspaetungenVon(d: Daten, kursId: string | undefined, schuelerId: string) {
  const alle = jeSchueler(d.verspaetungen, kursId, schuelerId);
  const ausUntis = new Set(alle.filter((v) => v.quelle === 'untis').map((v) => v.datum));
  return alle.filter((v) => v.quelle === 'untis' || !ausUntis.has(v.datum)).sort((a, b) => b.datum.localeCompare(a.datum));
}

/** Verspätungen eines Schülers in einer Klasse und einem Monat (JJJJ-MM), für Stunde und Monatsnote (E127). */
export function verspaetungenImMonat(d: Daten, kursId: string, schuelerId: string, monat: string) {
  const liste = verspaetungenVon(d, kursId, schuelerId).filter((v) => v.datum.startsWith(monat)).reverse();
  return { anzahl: liste.length, minuten: liste.reduce((a, v) => a + v.minuten, 0), tage: liste.map((v) => `${v.datum.slice(8, 10)}.${v.datum.slice(5, 7)}.`) };
}
/** „3× zu spät, 45 Min. (04.11., 11.11., 18.11.)“ oder leer. */
export function verspaetungText(x: { anzahl: number; minuten: number; tage: string[] }, mitTagen = true) {
  if (!x.anzahl) return '';
  return `${x.anzahl}× zu spät, ${x.minuten} Min.${mitTagen ? ` (${x.tage.join(', ')})` : ''}`;
}
const PROZENT = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 }); // EF12: einmal anlegen
export const prozent = (x: number | null) => (x === null ? '–' : PROZENT.format(x * 100) + ' %');

export const WOCHENTAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr'];
/** Anzahl verschiedener Tage je Wochentag Mo–Fr */
export function nachWochentag(daten: string[]) {
  const tage = [...new Set(daten)];
  return WOCHENTAGE.map((_, i) => tage.filter((t) => new Date(t + 'T12:00').getDay() === i + 1).length);
}

/** Trendpfeil mündliche Leistungen (E88, PB5): Smiley-Schnitt im letzten Monat gegen den Monat davor; niedrig = besser. */
export function mitarbeitTrend(d: Daten, kursId: string, schuelerId: string): '' | 'besser' | 'gleich' | 'schlechter' {
  const m = new Map<string, number[]>();
  for (const e of jeSchueler(d.mitarbeit, kursId, schuelerId)) m.set(e.zeit.slice(0, 7), [...(m.get(e.zeit.slice(0, 7)) ?? []), e.stufe]);
  const r = [...m.entries()].sort().slice(-2).map(([, v]) => v.reduce((a, b) => a + b, 0) / v.length);
  if (r.length < 2) return '';
  return r[1] < r[0] - 0.3 ? 'besser' : r[1] > r[0] + 0.3 ? 'schlechter' : 'gleich';
}
export const PFEIL = { '': '', besser: '↗', gleich: '→', schlechter: '↘' } as const;

/** Verspätungen einer Klasse nach Wochentag (FB14): Anzahl, Minuten und die konkreten Einträge je Tag Mo–Fr. */
export function verspaetungenNachWochentag<T extends { datum: string; minuten: number }>(liste: T[]) {
  return WOCHENTAGE.map((name, i) => {
    const e = liste.filter((v) => new Date(v.datum + 'T12:00').getDay() === i + 1);
    return { name, anzahl: e.length, minuten: e.reduce((a, v) => a + v.minuten, 0), eintraege: e };
  });
}

/** Einträge eines Tages in einer Klasse je Schüler (der erste zählt, wie bei `find`). */
export function jeSchuelerHeute<T extends { kursId: string; schuelerId: string; datum: string }>(liste: T[], kursId: string, datum: string) {
  const m = new Map<string, T>();
  for (const x of liste) if (x.datum === datum && x.kursId === kursId && !m.has(x.schuelerId)) m.set(x.schuelerId, x);
  return m;
}
