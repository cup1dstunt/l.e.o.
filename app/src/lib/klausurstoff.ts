// Klausur in der Planung (P27, E212): Termin aus der Planung anlegen, Klausurstoff festlegen, als Kann-Liste ausgeben,
// auf Stunden verteilen und die Checkliste „Auf die Klausur hin planen“. Baut auf Semesterplanung (semester.ts),
// Weg zur Klausur (klausurplan.ts), Kann-Liste (kannliste.ts) und Klausurauswertung (klausur.ts) auf.
// Eine Klausur ist genau eine Notenbuch-Spalte; der Stoff liegt an ihr (Leistung.klausur.inhalte), die Verteilung am
// Lernstoff der Stunde (lernstoff[schluessel].klausurStoff). Reine Funktionen, tests/klausurstoff.test.ts.
import type { Format, Gruppe, KannListe, KannPunkt, KlausurInhalt, Kurs, Leistung, Lernstoff, NachTermin, Reihe } from './typen.ts';
import type { PlanBlock } from './semester.ts';
import type { WegZurKlausur } from './klausurplan.ts';
import { ichKann, MAX_PUNKTE } from './kannliste.ts';
import { klausurErgebnis } from './klausur.ts';
import { fallSchluessel } from './nachschreiben.ts';

export const KLAUSUR_ARTEN: { art: string; gruppe: Gruppe }[] = [
  { art: 'Klausur', gruppe: 'klausuren' },
  { art: 'Test', gruppe: 'sl' },
  { art: 'Präsentation', gruppe: 'sl' }
];

// ---------- Termin ----------

/** Neue Spalte im Notenbuch an einem Tag (hinter die letzte Spalte ihrer Gruppe, wie im Notenbuch). */
export function klausurAnlegen(kurs: Kurs, angaben: { datum: string; art: string; name?: string; dauer?: string; thema?: string }, id: string): Leistung {
  const a = KLAUSUR_ARTEN.find((x) => x.art === angaben.art) ?? KLAUSUR_ARTEN[0];
  const anzahl = kurs.leistungen.filter((l) => l.art === a.art).length + 1;
  const l: Leistung = { id, name: angaben.name?.trim() || `${a.art} ${anzahl}`, art: a.art, gruppe: a.gruppe, gewicht: 1, datum: angaben.datum };
  const k = { ...(angaben.dauer?.trim() ? { dauer: angaben.dauer.trim() } : {}), ...(angaben.thema?.trim() ? { thema: angaben.thema.trim() } : {}) };
  if (Object.keys(k).length) l.klausur = k;
  const letzte = kurs.leistungen.findLastIndex((x) => x.gruppe === a.gruppe);
  kurs.leistungen.splice(letzte + 1, 0, l);
  return l;
}

/** Vorschlag für den Namen: „Klausur 2“, wenn es schon eine gibt. */
export const namensVorschlag = (kurs: Pick<Kurs, 'leistungen'>, art: string) => `${art} ${kurs.leistungen.filter((l) => l.art === art).length + 1}`;

/** Die Notenbuch-Spalte einer Klausur im Plan (Klausur vor Test; WebUntis-Prüfungen ohne Spalte geben undefined). */
export const klausurLeistung = (b: Pick<PlanBlock, 'leistungen'>) => b.leistungen.find((l) => l.art === 'Klausur') ?? b.leistungen.find((l) => l.gruppe === 'klausuren') ?? b.leistungen[0];

// ---------- Stoff ----------

export const neuerInhalt = (id: string, text = '', herkunft?: string, level: 1 | 2 | 3 = 2, bereich: 'fach' | 'ueber' = 'fach'): KlausurInhalt =>
  ({ id, text, level, bereich, ...(herkunft ? { herkunft } : {}) });

export interface Vorschlag { text: string; herkunft: string; level?: 1 | 2 | 3 }
export interface Quelle { name: string; vorschlaege: Vorschlag[] }

/** Woher sich Stoff übernehmen lässt: Reihen bis zur Klausur, Kompetenzen aus dem Curriculum, Formate, vorige Klausur. */
export function quellen(kurs: Pick<Kurs, 'leistungen'>, l: Leistung, weg: WegZurKlausur | null, formate: Format[], lernstoff: Record<string, Lernstoff> = {}): Quelle[] {
  const da = new Set((l.klausur?.inhalte ?? []).map((i) => i.text.trim().toLowerCase()));
  const gesehen = new Set<string>(); // über alle Quellen: was schon eine Quelle anbietet, kommt nicht doppelt
  const neu = (v: Vorschlag[]) => {
    return v.filter((x) => { const k = x.text.trim().toLowerCase(); if (!k || da.has(k) || gesehen.has(k)) return false; gesehen.add(k); return true; });
  };
  const reihen: Reihe[] = [];
  for (const z of weg?.zeilen ?? []) if (z.reihe && !z.reihe.puffer && !reihen.includes(z.reihe)) reihen.push(z.reihe);
  const raus: Quelle[] = [];
  const ausReihen = neu(reihen.filter((r) => r.titel.trim() && !/wiederhol/i.test(r.titel)).map((r) => ({ text: r.titel.trim(), herkunft: `reihe:${r.id}` })));
  if (ausReihen.length) raus.push({ name: 'Reihen bis zur Klausur', vorschlaege: ausReihen });
  // Themen der Stunden bis zur Klausur (was wirklich geplant ist)
  const themen = neu((weg?.spalten ?? []).filter((s) => s.art === 'block' && s.schluessel).map((s) => lernstoff[s.schluessel!]?.text?.trim() ?? '')
    .filter((t) => t && t.length <= 120 && !/wiederhol|puffer/i.test(t)).map((t) => ({ text: t, herkunft: 'thema' })));
  if (themen.length) raus.push({ name: 'Themen der Stunden', vorschlaege: themen.slice(0, 15) });
  const kompetenzen: Vorschlag[] = [];
  for (const r of reihen) for (const f of r.herkunft?.felder ?? []) if (/kompetenz|ziel/i.test(f.label))
    for (const t of f.text.split(/\n|•|;/).map((x) => x.replace(/^[-–*\s]+/, '').trim()).filter((x) => x.length > 3)) kompetenzen.push({ text: t, herkunft: 'curriculum' });
  const komp = neu(kompetenzen);
  if (komp.length) raus.push({ name: 'Curriculum: Kompetenzen', vorschlaege: komp.slice(0, 15) });
  const fo = neu(formate.map((f) => ({ text: f.name, herkunft: `format:${f.id}` })));
  if (fo.length) raus.push({ name: 'Formate', vorschlaege: fo });
  const vorige = kurs.leistungen.filter((x) => x.id !== l.id && x.klausur?.inhalte?.length && (x.datum ?? '') < (l.datum ?? '9')).at(-1);
  if (vorige) {
    const v = neu(vorige.klausur!.inhalte!.map((i) => ({ text: i.text, herkunft: `klausur:${vorige.id}`, level: i.level })));
    if (v.length) raus.push({ name: vorige.name, vorschlaege: v });
  }
  return raus;
}

export type InhaltArt = 'ohne' | 'geplant' | 'behandelt';
export interface InhaltStand { inhalt: KlausurInhalt; stunden: PlanBlock[]; art: InhaltArt }

/** Auf welchen Stunden vor der Klausur liegt ein Inhalt? Fällt eine aus, zählt sie nicht mehr. */
export function inhaltStand(i: KlausurInhalt, bloecke: PlanBlock[], lernstoff: Record<string, Lernstoff>, klausurDatum: string, heute: string): InhaltStand {
  const stunden = bloecke.filter((b) => b.zustand === 'unterricht' && !b.klausur && b.datum < klausurDatum && lernstoff[b.schluessel]?.klausurStoff?.includes(i.id));
  const art: InhaltArt = !stunden.length ? 'ohne' : stunden.every((b) => b.datum < heute) ? 'behandelt' : 'geplant';
  return { inhalt: i, stunden, art };
}

export const staende = (l: Leistung, bloecke: PlanBlock[], lernstoff: Record<string, Lernstoff>, heute: string) =>
  (l.klausur?.inhalte ?? []).filter((i) => i.text.trim()).map((i) => inhaltStand(i, bloecke, lernstoff, l.datum ?? '9999', heute));

/** Inhalt auf eine Stunde legen. Leere Stunde: der Inhalt wird ihr Thema. */
export function ablegen(lernstoff: Record<string, Lernstoff>, schluessel: string, i: KlausurInhalt): boolean {
  const e = (lernstoff[schluessel] ??= { text: '', hausaufgabe: '' });
  if (e.klausurStoff?.includes(i.id)) return false;
  e.klausurStoff = [...(e.klausurStoff ?? []), i.id];
  if (!e.text.trim()) e.text = i.text.trim();
  return true;
}

/** Inhalt von einer Stunde nehmen. War er ihr Thema (unverändert), wird das Thema wieder leer. */
export function wegnehmen(lernstoff: Record<string, Lernstoff>, schluessel: string, i: KlausurInhalt): boolean {
  const e = lernstoff[schluessel];
  if (!e?.klausurStoff?.includes(i.id)) return false;
  e.klausurStoff = e.klausurStoff.filter((x) => x !== i.id);
  if (!e.klausurStoff.length) delete e.klausurStoff;
  if (e.text.trim() === i.text.trim()) e.text = '';
  return true;
}

/** Inhalt überall entfernen (beim Löschen aus dem Stoff). */
export function ueberallWeg(lernstoff: Record<string, Lernstoff>, i: KlausurInhalt): number {
  let n = 0;
  for (const k of Object.keys(lernstoff)) if (wegnehmen(lernstoff, k, i)) n++;
  return n;
}

/**
 * Vorschlag verteilen: jeder Inhalt ohne Stunde kommt auf die erste kommende Stunde seiner Reihe bzw. die erste
 * kommende Stunde, in der sein Format geplant ist. Inhalte ohne Reihe bleiben liegen. Gibt die Zahl der verteilten zurück.
 */
export function vorschlagVerteilen(l: Leistung, bloecke: PlanBlock[], lernstoff: Record<string, Lernstoff>, heute: string): number {
  const kd = l.datum ?? '9999';
  const offen = bloecke.filter((b) => b.zustand === 'unterricht' && !b.klausur && b.datum >= heute && b.datum < kd);
  let n = 0;
  for (const st of staende(l, bloecke, lernstoff, heute).filter((s) => s.art === 'ohne')) {
    const h = st.inhalt.herkunft ?? '';
    let ziel: PlanBlock | undefined;
    if (h.startsWith('reihe:')) ziel = offen.find((b) => b.reihe?.id === h.slice(6));
    else if (h.startsWith('format:')) ziel = offen.find((b) => lernstoff[b.schluessel]?.formate?.includes(h.slice(7)));
    else if (h === 'thema') ziel = offen.find((b) => lernstoff[b.schluessel]?.text?.trim().toLowerCase() === st.inhalt.text.trim().toLowerCase());
    if (ziel && ablegen(lernstoff, ziel.schluessel, st.inhalt)) n++;
  }
  return n;
}

/** Inhalte einer Stunde (für Chips in Planung, Heute und Live-Stunde). */
export function stoffDerStunde(kurs: Pick<Kurs, 'leistungen'>, e: Lernstoff | undefined): KlausurInhalt[] {
  if (!e?.klausurStoff?.length) return [];
  const alle = kurs.leistungen.flatMap((l) => l.klausur?.inhalte ?? []);
  return e.klausurStoff.map((id) => alle.find((i) => i.id === id)).filter((i): i is KlausurInhalt => !!i);
}

/** Thema und Stunden für die Vordrucke der Klausurauswertung vorschlagen (nur, wenn dort noch nichts steht). */
export function vordruckVorschlag(l: Leistung, bloecke: PlanBlock[], lernstoff: Record<string, Lernstoff>, heute: string): { thema: string; stunden: string } {
  const st = staende(l, bloecke, lernstoff, heute);
  const stunden = new Set(st.flatMap((s) => s.stunden));
  const einheiten = [...stunden].reduce((a, b) => a + (b.einheiten || 1), 0);
  const thema = st.filter((s) => s.inhalt.bereich === 'fach').map((s) => s.inhalt.text.trim()).slice(0, 4).join(', ');
  return { thema: thema.slice(0, 160), stunden: einheiten ? String(einheiten) : '' };
}

// ---------- Kann-Liste ----------

const KLEIN = /^(Ein|Eine|Einen|Einem|Einer|Der|Die|Das|Den|Dem|Zu|Zur|Zum|Mit|In|Im|Meine|Mein|Meinen|Sich|Über|Auf|Aus|Bei|Für|Nach|Von|Vor|Wie|Was|Warum)\b/;
/** „Eine Grafik beschreiben“ → „Ich kann eine Grafik beschreiben“. Nomen am Anfang bleiben groß. */
export const alsIchKann = (t: string) => {
  const x = t.trim().replace(/[.!]+$/, '');
  return ichKann(KLEIN.test(x) ? x[0].toLowerCase() + x.slice(1) : x);
};

/** Was müsste in der verknüpften Kann-Liste nachgezogen werden? (neu, weg, Level/Bereich geändert) */
export function kannAbweichung(inhalte: KlausurInhalt[], liste: KannListe): { neu: number; weg: number; geaendert: number } {
  const gueltig = inhalte.filter((i) => i.text.trim());
  const ids = new Set(gueltig.map((i) => i.id));
  const verkn = liste.punkte.filter((p) => p.inhaltId);
  const neu = gueltig.filter((i) => !verkn.some((p) => p.inhaltId === i.id)).length;
  const weg = verkn.filter((p) => !ids.has(p.inhaltId!)).length;
  const geaendert = verkn.filter((p) => { const i = gueltig.find((x) => x.id === p.inhaltId); return i && (i.level !== p.level || i.bereich !== p.bereich); }).length;
  return { neu, weg, geaendert };
}

/**
 * Kann-Liste nach dem Stoff ausrichten: fehlende Inhalte als „Ich kann …“ dazu (in Stoff-Reihenfolge), entfernte raus,
 * Level und Bereich übernehmen. Eigene Umformulierungen und eigene Punkte ohne Inhalt bleiben.
 */
export function kannNachziehen(inhalte: KlausurInhalt[], liste: KannListe, neueId: (i: number) => string): void {
  const gueltig = inhalte.filter((i) => i.text.trim());
  const ids = new Set(gueltig.map((i) => i.id));
  const eigene = liste.punkte.filter((p) => !p.inhaltId);
  const verkn: KannPunkt[] = gueltig.map((i, n) => {
    const p = liste.punkte.find((x) => x.inhaltId === i.id);
    return p ? { ...p, level: i.level, bereich: i.bereich } : { id: neueId(n), text: alsIchKann(i.text), level: i.level, bereich: i.bereich, inhaltId: i.id };
  });
  liste.punkte = [...verkn, ...eigene.filter((p) => !p.inhaltId || ids.has(p.inhaltId))].slice(0, MAX_PUNKTE);
}

export const kannZurKlausur = (kurs: Pick<Kurs, 'kannListen'>, leistungId: string) => (kurs.kannListen ?? []).find((k) => k.leistungId === leistungId);

// ---------- Checkliste ----------

export type ChecklistenGruppe = 'vor' | 'tag' | 'nach';
export interface Punkt {
  id: string;
  gruppe: ChecklistenGruppe;
  titel: string;
  unter?: string;
  auto: boolean; // L.E.O. erkennt „erledigt“ selbst
  erledigt: boolean;
  teil?: number; // 0–1, z. B. 5 von 6 verteilt
  faellig?: string; // ISO-Datum
  ziel?: 'stoff' | 'weg' | 'assistent' | 'kann' | 'notenbuch' | 'nachschreiben' | 'auswertung' | 'tafel';
  eigen?: boolean;
  von?: 'hand' | 'auto';
}

export interface ChecklistenLage {
  kurs: Kurs;
  l: Leistung;
  weg: WegZurKlausur | null;
  bloecke: PlanBlock[];
  heute: string;
  nachschreiben: NachTermin[];
  klausurUhrAbgabe?: number; // ms, Arbeitsbeginn der zuletzt gestarteten Klausur-Uhr
  ntaZahl: number; // Schüler der Klasse mit Nachteilsausgleich
  an: (modul: string) => boolean;
  vorlage?: { aus: string[]; eigene: string[] };
}

/** Tage vor (−) bzw. nach dem Klausurtermin. */
export function plusTage(iso: string, n: number): string {
  const d = new Date(iso.slice(0, 10) + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const plural = (n: number, ein: string, mehr: string) => `${n} ${n === 1 ? ein : mehr}`;

/** Alle Punkte der Checkliste mit Stand. Ausgeblendete (Vorlage oder diese Klausur) sind nicht dabei. */
export function checkliste(x: ChecklistenLage): Punkt[] {
  const { kurs, l, weg, heute } = x;
  const kd = l.datum ?? heute;
  const st = staende(l, x.bloecke, kurs.lernstoff, heute);
  const ohne = st.filter((s) => s.art === 'ohne');
  const kann = kannZurKlausur(kurs, l.id);
  const vorbei = kd <= heute;
  const p: Punkt[] = [];
  p.push({ id: 'termin', gruppe: 'vor', titel: 'Termin steht', auto: true, erledigt: !!l.datum,
    unter: [l.datum ? `${new Date(kd + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}` : '', l.klausur?.dauer ? `${l.klausur.dauer} Minuten` : '', `Spalte „${l.name}“ im Notenbuch`].filter(Boolean).join(' · '), ziel: 'notenbuch' });
  p.push({ id: 'stoff', gruppe: 'vor', titel: 'Klausurstoff festgelegt', auto: true, erledigt: st.length > 0, faellig: plusTage(kd, -21),
    unter: st.length ? `${plural(st.length, 'Inhalt', 'Inhalte')}` : 'Was kommt dran?', ziel: 'stoff' });
  if (x.an('planung')) {
    p.push({ id: 'zeit', gruppe: 'vor', titel: 'Zeit reicht bis zur Klausur', auto: true, erledigt: !!weg && weg.ampel !== 'rot' && weg.ampel !== 'leer',
      unter: weg ? `${plural(weg.verfuegbar, 'Block', 'Blöcke')}, ${weg.verplant} verplant, ${weg.puffer} Puffer` : 'Auf die Klausur hin planen', ziel: 'assistent' });
    p.push({ id: 'verteilt', gruppe: 'vor', titel: 'Stoff auf Stunden verteilt', auto: true, erledigt: st.length > 0 && !ohne.length, teil: st.length ? (st.length - ohne.length) / st.length : 0,
      faellig: plusTage(kd, -21),
      unter: !st.length ? 'erst Stoff festlegen' : ohne.length ? `${st.length - ohne.length} von ${st.length} · ${ohne.length === 1 ? `„${ohne[0].inhalt.text}“ hat` : `${ohne.length} Inhalte haben`} noch keine Stunde` : `alle ${st.length} auf Stunden`, ziel: 'weg' });
    const wdh = x.bloecke.find((b) => b.zustand === 'unterricht' && !b.klausur && b.datum < kd && b.datum >= plusTage(kd, -21)
      && (/wiederhol/i.test(b.reihe?.titel ?? '') || /wiederhol/i.test(kurs.lernstoff[b.schluessel]?.text ?? '')));
    p.push({ id: 'wiederholung', gruppe: 'vor', titel: 'Wiederholung vor der Klausur geplant', auto: true, erledigt: !!wdh,
      unter: wdh ? new Date(wdh.datum + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }) : 'Reihe oder Stunde „Wiederholung“', ziel: 'weg' });
  }
  if (x.an('kannliste')) {
    p.push({ id: 'kann', gruppe: 'vor', titel: 'Kann-Liste an die Klasse', auto: true, erledigt: !!(kann?.gedruckt || kann?.runde), faellig: plusTage(kd, -14),
      unter: kann?.runde ? 'per Link verschickt' : kann?.gedruckt ? 'gedruckt' : kann ? 'Papier drucken oder Links verschicken' : 'aus dem Stoff anlegen, dann drucken oder per Link', ziel: 'kann' });
    p.push({ id: 'kannstand', gruppe: 'vor', titel: 'Stand der Kann-Liste ansehen', auto: true, erledigt: !!kann?.runde?.geholt, faellig: plusTage(kd, -7),
      unter: '„lohnt sich zu üben“ in die Wiederholung übernehmen', ziel: 'kann' });
  }
  p.push({ id: 'erstellt', gruppe: 'vor', titel: 'Klausur und Erwartungshorizont fertig', auto: false, erledigt: false, faellig: plusTage(kd, -7) });
  if (x.ntaZahl) p.push({ id: 'nta', gruppe: 'vor', titel: 'Nachteilsausgleich bedacht', auto: false, erledigt: false, faellig: plusTage(kd, -7),
    unter: `${plural(x.ntaZahl, 'Schüler', 'Schüler')} mit Nachteilsausgleich · Zeit, Raum, Aufsicht` });
  const uhr = x.klausurUhrAbgabe ? new Date(x.klausurUhrAbgabe).toISOString().slice(0, 10) === kd : false;
  p.push({ id: 'uhr', gruppe: 'tag', titel: 'Klausur-Uhr an die Tafel', auto: true, erledigt: uhr, faellig: kd, unter: l.klausur?.dauer ? `${l.klausur.dauer} Minuten` : 'Bearbeitungszeit, Hilfsmittel, Hinweise', ziel: 'tafel' });
  const erg = klausurErgebnis(kurs, l, kurs.schueler);
  p.push({ id: 'noten', gruppe: 'nach', titel: 'Noten eingetragen', auto: true, erledigt: vorbei && kurs.schueler.length > 0 && !erg.leer.length,
    unter: vorbei ? (erg.leer.length ? `${erg.bewertet} eingetragen, ${erg.leer.length} offen` : 'Fehlende stehen als offen, E oder UE') : 'nach der Klausur', ziel: 'notenbuch' });
  if (x.an('nachschreiben')) {
    const fehlen = kurs.schueler.filter((sid) => { const z = kurs.zellen[`${l.id}:${sid}`]; return z?.status === 'E' || z?.status === 'offen'; });
    const geplant = new Set(x.nachschreiben.flatMap((t) => t.faelle));
    const ohneTermin = fehlen.filter((sid) => !geplant.has(fallSchluessel(kurs.id, l.id, sid)));
    if (!vorbei || fehlen.length) p.push({ id: 'nachschreiben', gruppe: 'nach', titel: 'Nachschreibetermin festgelegt', auto: true, erledigt: fehlen.length > 0 && !ohneTermin.length,
      unter: fehlen.length ? (ohneTermin.length ? `${plural(ohneTermin.length, 'Schüler', 'Schüler')} ohne Termin · danach geht die Mail raus` : 'alle mit Termin') : 'nur wenn jemand fehlt', ziel: 'nachschreiben' });
  }
  if (x.an('klausur')) p.push({ id: 'einreichen', gruppe: 'nach', titel: 'Einreichen oder Genehmigung', auto: true, erledigt: !!l.klausur?.abgegeben,
    unter: erg.genehmigung ? 'mehr als ein Drittel nicht bestanden: Genehmigung' : 'Vordruck aus der Klausurauswertung', ziel: 'auswertung' });
  p.push({ id: 'zurueck', gruppe: 'nach', titel: 'Zurückgegeben und besprochen', auto: true, erledigt: !!l.klausur?.zurueck });
  for (const [n, t] of (x.vorlage?.eigene ?? []).entries()) p.push({ id: `v${n}:${t}`, gruppe: 'vor', titel: t, auto: false, erledigt: false, eigen: true });
  for (const e of l.klausur?.eigene ?? []) p.push({ id: e.id, gruppe: 'vor', titel: e.text, auto: false, erledigt: false, eigen: true });
  // Von Hand abgehakt zählt immer (z. B. Kann-Liste auf eigenem Papier); „aus“ blendet aus
  const haken = l.klausur?.haken ?? {};
  const aus = new Set(x.vorlage?.aus ?? []);
  return p.filter((q) => haken[q.id] !== 'aus' && !aus.has(q.id)).map((q) => (q.erledigt ? { ...q, von: 'auto' as const } : haken[q.id] ? { ...q, erledigt: true, von: 'hand' as const } : q));
}

/** Ausblendbare Standardpunkte für die Vorlage (Name je id). */
export const STANDARD_PUNKTE: { id: string; titel: string }[] = [
  { id: 'stoff', titel: 'Klausurstoff festgelegt' }, { id: 'zeit', titel: 'Zeit reicht bis zur Klausur' }, { id: 'verteilt', titel: 'Stoff auf Stunden verteilt' },
  { id: 'wiederholung', titel: 'Wiederholung geplant' }, { id: 'kann', titel: 'Kann-Liste an die Klasse' }, { id: 'kannstand', titel: 'Stand der Kann-Liste ansehen' },
  { id: 'erstellt', titel: 'Klausur und Erwartungshorizont' }, { id: 'nta', titel: 'Nachteilsausgleich' }, { id: 'uhr', titel: 'Klausur-Uhr' },
  { id: 'noten', titel: 'Noten eingetragen' }, { id: 'nachschreiben', titel: 'Nachschreibetermin' }, { id: 'einreichen', titel: 'Einreichen oder Genehmigung' }, { id: 'zurueck', titel: 'Zurückgegeben' }
];

/** Offene Punkte mit Frist in den nächsten `tage` Tagen (auch überfällige), für den Hinweis auf Heute. */
export const faelligBald = (punkte: Punkt[], heute: string, tage = 7) =>
  punkte.filter((q) => !q.erledigt && q.faellig && q.faellig <= plusTage(heute, tage)).sort((a, b) => a.faellig!.localeCompare(b.faellig!));
