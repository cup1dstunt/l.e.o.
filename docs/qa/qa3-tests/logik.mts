// @ts-nocheck
// QA 3: ausführbare Logik- und Rechenfälle (T1, T2, T4) ohne Browser.
// Keine Produktänderungen; die App-Funktionen werden nur gelesen und aufgerufen.
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { synthese, SEEDS, pruefsumme } from './daten.mts';
import { gewichtetesMittel, kaufmRunden, oszAbschneiden, oszNote, notenschnittProzent, fosErgebnis, oszErgebnis, fehlQuote } from './referenz.mts';
import { einrichten, schluesselAus, verschluesseln, entschluesseln, nachweis, oeffnen, umpacken, rohText } from '../../../app/src/lib/tresor.ts';
import { dateiBauen, dateiOeffnen, istVerschluesselteDatei, standBauen, standOeffnen, ueberzaehlig, ueberblick, tag } from '../../../app/src/lib/sicherung.ts';
import { zerlegen, unterschied, datensatz, zusammensetzen, kennungenEindeutig, ARTEN } from '../../../app/src/lib/ablage.ts';
import { entscheiden, kursMischen, schuelerMischen, einstellungenMischen, rufen, geraetName } from '../../../app/src/lib/abgleich.ts';
import { migrieren, kursMigrieren } from '../../../app/src/lib/speicher/migration.ts';
import { rechne, notenschnittZuProzent, prozentZuOszNote } from '../../../app/src/lib/rechnen.ts';
import { leitungBasis, einheitenZaehlen, zahlen, fehlprofil } from '../../../app/src/lib/klassenleitung.ts';
import { klassenstand } from '../../../app/src/lib/klassenzeiten.ts';
import { bericht, druckblatt } from '../../../app/src/lib/gespraechsbericht.ts';
import { klassenvergleich } from '../../../app/src/lib/klassenvergleich.ts';
import { fehlzeitenVon, halbjahrRaum, stundenbasis } from '../../../app/src/lib/hilfen.ts';
import { holen, uebernehmen, untisKey } from '../../../app/src/lib/untisimport.ts';
import { beispielDaten } from '../../../app/src/lib/beispiel.ts';
import { halbjahrAbschliessen, zeugnisZeilen, zeugnisText, archivAlsKurs } from '../../../app/src/lib/halbjahr.ts';
import { fehlzeitmuster } from '../../../app/src/lib/fehlzeitmuster.ts';
import { fehlzeitenansicht } from '../../../app/src/lib/fehlzeitenansicht.ts';

export interface FallTeil {
  soll: string;
  ist: string;
  status: 'bestanden' | 'Fehler' | 'fachlich offen' | 'blockiert';
  auswirkung?: string;
  minimal?: unknown;
  vorher?: unknown;
  nachher?: unknown;
  datei?: string;
  abhilfe?: string;
  gegenprobe?: string;
  checks?: Record<string, unknown>;
}
export interface FallDefinition { id: string; gruppe: 'T1' | 'T2' | 'T3' | 'T4'; titel: string; fn: () => Promise<FallTeil> | FallTeil; }

function gleich(name: string, ist: unknown, soll: unknown, fehler: string[]) {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`);
}
function fallAus(soll: string, ist: unknown, fehler: string[], extra: Partial<FallTeil> = {}): FallTeil {
  const status = fehler.length ? 'Fehler' : 'bestanden';
  return { soll, ist: fehler.length ? `Abweichung: ${fehler.join('; ')}` : JSON.stringify(ist), status, checks: { ist }, ...extra };
}
const R = 1000; // kurze PBKDF2-Runden nur für den Prüfsatz
const PW = 'QA3-Passwort-2026';

// ---------- kleine Fixtures für T4 ----------

function leererKurs(profil: 'FOS' | 'OSZ' | 'FHR' = 'FOS', id = 'qa-kurs'): any {
  return {
    id, name: 'QA-Kurs', fach: 'Englisch', klasse: 'QA-Klasse', raum: '1.01', profil,
    schueler: ['S'], leistungen: [], gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
    zellen: {}, endnoten: {}, stundenGehalten: 0, lernstoff: {}, uebergang: null,
    sitzplan: { vorlage: 'leer', spalten: 1, reihen: 1, tische: [true], belegung: {} }
  };
}
function leistung(id: string, gruppe: 'klausuren' | 'mitarbeit' | 'sl', gewicht = 1, extra: any = {}) {
  return { id, name: id, art: gruppe === 'klausuren' ? 'Klausur' : gruppe === 'mitarbeit' ? 'Monatsnote' : 'Test', gruppe, gewicht, ...extra };
}

function leitungFixture(opts: {
  tage?: number; fehl?: { id: number; tagIndex: number; status: 'E' | 'UE' | 'offen' }[];
  doppelTag?: number; teilStunden?: { id: number; tagIndex: number; stunden: number };
  versp?: { id: number; tagIndex: number; minuten: number }[];
  liste?: 'export' | 'klassenbuch'; ids?: number[]; abruf?: string;
} = {}) {
  const ids = opts.ids ?? [101, 102, 103, 104, 105];
  const tage = opts.tage ?? 10;
  const start = new Date('2026-11-02T00:00:00Z');
  const basis: any[] = [];
  for (let i = 0; i < tage; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    // nur Werktage, aber für die 10-Tage-Basis reichen aufeinanderfolgende Kalendertage; Datum bleibt ISO.
    const datum = d.toISOString().slice(0, 10);
    const stunden = opts.doppelTag === i ? 2 : 1;
    basis.push({ datum, beginn: '08:00', ende: stunden === 2 ? '09:30' : '08:45', fach: 'Englisch', stunden });
  }
  const schueler = ids.map((untisId) => ({ untisId, vorname: 'Test', nachname: `Person${untisId}`, geburt: '2008-01-01', geschlecht: 'w' as const }));
  const fehl: any[] = (opts.fehl ?? []).map((x) => ({
    ...basis[x.tagIndex], untisId: x.id, stunden: basis[x.tagIndex].stunden, status: x.status
  }));
  for (const x of opts.teilStunden ?? []) {
    fehl.push({ ...basis[x.tagIndex], untisId: x.id, stunden: x.stunden, status: 'E' });
  }
  const versp = (opts.versp ?? []).map((x) => ({ untisId: x.id, datum: basis[x.tagIndex].datum, beginn: basis[x.tagIndex].beginn, minuten: x.minuten, fach: 'Englisch' }));
  const gehalten = basis.reduce((n, b) => n + b.stunden, 0);
  return {
    klasseId: 9101, name: 'QA-Klasse', quelle: 'untis' as const, liste: opts.liste ?? 'export' as const,
    schueler, basis, gehalten, geplant: gehalten, von: '2026-08-01', bis: '2027-01-31', fehl, versp,
    abruf: opts.abruf ?? '2026-11-20T09:00:00.000Z'
  };
}
function zeitenFuer(ids: number[] = [101, 102, 103, 104, 105]) {
  return Object.fromEntries(ids.map((id) => [id, [{ von: '2026-08-01', bis: '2027-01-31' }]]));
}
function datenFuerFehl(k: any, fehlEvent: any[] = k.fehl, stundenGehalten = k.gehalten) {
  const schueler = k.schueler.map((s: any) => ({
    id: `s-${s.untisId}`, vorname: s.vorname, nachname: s.nachname, geburt: s.geburt, geschlecht: 'w', mailDienst: 'qa@example.invalid'
  }));
  return {
    version: 1, schueler,
    kurse: [{
      id: 'qa-kurs', name: 'QA-Kurs', fach: 'Englisch', klasse: 'QA-Klasse', raum: '1.01', profil: 'FOS',
      schueler: schueler.map((s: any) => s.id), leistungen: [], zellen: {}, endnoten: {},
      gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 }, stundenGehalten, lernstoff: {}, uebergang: null,
      sitzplan: { vorlage: 'leer', spalten: 1, reihen: 1, tische: [true], belegung: {} }
    }],
    mitarbeit: [], fehlzeiten: fehlEvent.map((f: any, i: number) => ({
      id: `e-${i}`, kursId: 'qa-kurs', schuelerId: `s-${f.untisId}`, datum: f.datum, stunden: f.stunden, status: f.status, beginn: f.beginn, quelle: f.quelle
    })), verspaetungen: [], notizen: [], nachschreiben: [], termine: [], material: [], stundenplan: [],
    einstellungen: {
      navigation: 'links', theme: 'hell', stundenendeHinweis: true, liveAnsicht: 'sitzplan', liveSitzplanStandard: true,
      sperreMinuten: 15, eingerichtet: true,
      untis: { schule: 'qa-schule', benutzer: 'qa', kuerzel: 'QA', abgerufen: '2026-11-20T09:00:00.000Z', halbjahrVon: '2026-08-01', halbjahrBis: '2027-07-31', ausfaelle: [] }
    }
  } as any;
}

const STAND = '216ea51';

/** Echter WebUntis-Import für T4-17: 23 beendete Einheiten bis 03.11., heute zwei Blöcke (08:00–09:30).
 *  Um 07:30 am 04.11. dürfen nur die 23 beendeten Einheiten als `stundenGehalten` gespeichert werden. */
async function morgenImport(): Promise<{ p: any; d: any; kurs: any }> {
  const KL = { id: 16, name: 'QA 26-1' };
  const EN = { id: 10, name: 'Englisch', longName: 'Englisch' };
  const ich = { id: 77, name: 'QA' };
  const stunde = (datum: number, startTime: number, endTime: number) => ({
    date: datum, startTime, endTime, kl: [KL], su: [{ id: EN.id, name: EN.name, longname: EN.longName }], te: [ich], ro: []
  });
  const untisZahl = (x: Date) => Number(`${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}`);
  const plan: any[] = [];
  for (let i = 0; i < 23; i++) plan.push(stunde(untisZahl(new Date(2026, 10, 3 - i)), 800, 845));
  plan.push(stunde(20261104, 800, 845), stunde(20261104, 845, 930));
  const schueler = [{ id: 101, key: 'S1', foreName: 'Test', longName: 'Person', name: 'Person', gender: 'male' }];
  const buch = [{ studentId: 'S1', date: 20261103, startTime: 800, teacherIds: ['QA'], excuseStatus: 'entsch.', absenceReason: 'K', absentTime: 45 }];
  const sz: any = {
    schule: 'qa', benutzer: 'qa', person: { typ: 2, id: 77 }, rechte: 0, abmelden: async () => {},
    rest: async () => { throw new Error('nicht da'); },
    r: async (m: string, par: any) => {
      if (m === 'getCurrentSchoolyear') return { startDate: 20260801, endDate: 20270131 };
      if (m === 'getKlassen') return [KL];
      if (m === 'getSubjects') return [EN];
      if (m === 'getRooms' || m === 'getHolidays' || m === 'getExamTypes' || m === 'getExams') return [];
      if (m === 'getTimetable') return plan;
      if (m === 'getTimetableWithAbsences') return buch.filter((x) => x.date >= par.options.startDate && x.date <= par.options.endDate);
      if (m === 'getStudents') return [...schueler];
      throw new Error(m);
    }
  };
  const p = await holen(sz, () => {}, { jetzt: new Date(2026, 10, 4, 7, 30) });
  const d: any = beispielDaten();
  d.kurse = []; d.schueler = [];
  uebernehmen(d, p, { beispielEntfernen: true, benutzer: 'qa', schule: 'qa' });
  const kurs = d.kurse.find((x: any) => x.untis && untisKey(x.untis) === '16-10');
  return { p, d, kurs };
}

export function logikFaelle(seed: number = 20261217): FallDefinition[] {
  const faelle: FallDefinition[] = [];

  // ============================ T1 ============================
  faelle.push({
    id: 'T1-01', gruppe: 'T1', titel: 'Verschlüsselte Sicherung: Umfang, Klartextschutz, Roundtrip',
    fn: async () => {
      const daten = synthese(seed as any);
      const { tresor, roh } = await einrichten(PW, R);
      const k = await schluesselAus(roh);
      const datei = await dateiBauen(k, tresor, daten, new Date('2026-12-17T08:00:00.000Z'));
      const text = JSON.stringify(datei);
      const fremd = await schluesselAus((await einrichten('anderes-pw', R)).roh);
      const fehler: string[] = [];
      gleich('Datei erkannt', istVerschluesselteDatei(datei), true, fehler);
      for (const marker of ['Zelda', 'Qwertz', 'GEHEIMNOTIZ', 'NTA-A', 'qa-a.example', 'GESPRAECH', 'qa-archiv']) {
        gleich(`kein Klartext ${marker}`, text.includes(marker), false, fehler);
      }
      const auf = await dateiOeffnen(datei, k);
      gleich('gleicher Schlüssel öffnet vollständig', JSON.stringify(auf), JSON.stringify(daten), fehler);
      const passwort = await dateiOeffnen(datei, fremd, PW);
      gleich('fremdes Gerät mit Passwort öffnet vollständig', JSON.stringify(passwort), JSON.stringify(daten), fehler);
      gleich('falsches Passwort', await dateiOeffnen(datei, fremd, 'falsch'), null, fehler);
      const kaputt = { ...datei, geheim: datei.geheim.slice(0, 12) + 'AAAA' + datei.geheim.slice(16) };
      gleich('veränderter Geheimtext', await dateiOeffnen(kaputt as any, k, PW), null, fehler);
      const stand = await standBauen(k, daten, 'taeglich', new Date(2026, 11, 17, 0, 30));
      gleich('Stand ohne Klartext', JSON.stringify(stand).includes('Zelda'), false, fehler);
      gleich('Stand öffnen', JSON.stringify(await standOeffnen(stand, k)), JSON.stringify(daten), fehler);
      gleich('Stand umgehängt scheitert', await standOeffnen({ ...stand, id: '2026-12-16' }, k).then(() => 'gelesen', () => 'abgelehnt'), 'abgelehnt', fehler);
      return fallAus('Sicherung verschlüsselt, vollständig und manipulationsfest', { klartextFrei: true, roundtripGleich: true, standGleich: true }, fehler, { datei: 'app/src/lib/sicherung.ts' });
    }
  });

  faelle.push({
    id: 'T1-02', gruppe: 'T1', titel: 'Beschädigte Sicherung mit fehlendem Tresor wird sauber abgelehnt',
    fn: async () => {
      const kaputt = { format: 'leo-sicherung', v: 2, erstellt: '2026-12-17T08:00:00.000Z', geheim: 'AAAA', iv: 'AAAA' } as any;
      let ergebnis: any;
      try { ergebnis = await dateiOeffnen(kaputt, undefined, 'irgendein-passwort'); }
      catch (e) { ergebnis = `Ausnahme: ${(e as Error).name}: ${(e as Error).message}`; }
      const ok = ergebnis === null;
      return {
        soll: 'dateiOeffnen liefert bei beschädigter Sicherung null (verständliche Ablehnung, keine Ausnahme)',
        ist: JSON.stringify(ergebnis), status: ok ? 'bestanden' : 'Fehler',
        auswirkung: ok ? undefined : 'Eine gültig aussehende, aber unvollständige Sicherungsdatei löst in der Oberfläche eine unbehandelte Ausnahme aus; der Nutzer sieht keine verständliche Fehlermeldung.',
        minimal: { datei: { format: 'leo-sicherung', v: 2, erstellt: '2026-12-17T08:00:00.000Z', geheim: 'AAAA', iv: 'AAAA' }, passwort: 'irgendein-passwort' },
        datei: 'app/src/lib/sicherung.ts:dateiOeffnen', abhilfe: 'Vor dem Zugriff auf f.tresor Pflichtfelder prüfen und null zurückgeben; dateiLesen in try/catch führen.'
      };
    }
  });

  faelle.push({
    id: 'T1-03', gruppe: 'T1', titel: 'Ältere Sicherung version 1 ohne neuere optionale Felder wird migriert',
    fn: async () => {
      const alt: any = synthese(seed as any);
      for (const f of ['verspaetungen', 'nachschreiben', 'termine', 'material', 'eingang', 'klassenbuch', 'zugaenge']) delete alt[f];
      alt.einstellungen = { navigation: 'links', theme: 'system', stundenendeHinweis: true, liveAnsicht: 'liste', sperreMinuten: 15, eingerichtet: true };
      const kopie = JSON.parse(JSON.stringify(alt));
      const m = migrieren(kopie);
      const fehler: string[] = [];
      for (const f of ['verspaetungen', 'nachschreiben', 'termine', 'material', 'eingang', 'klassenbuch', 'zugaenge']) gleich(`Feld ${f} ergänzt`, Array.isArray(m[f]), true, fehler);
      gleich('Kurse erhalten', m.kurse.length, alt.kurse.length, fehler);
      gleich('Archiv erhalten', m.kurse.find((k: any) => k.id === 'qa-archiv')?.archiviert, '2026-07-10', fehler);
      gleich('Schüler erhalten', m.schueler.length, alt.schueler.length, fehler);
      gleich('Eingerichtet bleibt', m.einstellungen.eingerichtet, true, fehler);
      return fallAus('Version-1-Bestand ohne neue optionale Felder wird ohne Verlust migriert', { kurse: m.kurse.length, schueler: m.schueler.length }, fehler, { datei: 'app/src/lib/speicher/migration.ts' });
    }
  });

  faelle.push({
    id: 'T1-04', gruppe: 'T1', titel: 'Stände-Aufräumung und lokale Tagesgrenze',
    fn: async () => {
      const tage = Array.from({ length: 9 }, (_, i) => ({ id: `2026-11-${String(10 + i).padStart(2, '0')}`, erstellt: `2026-11-${String(10 + i).padStart(2, '0')}T07:00:00Z`, anlass: 'taeglich' as const }));
      const vor = Array.from({ length: 4 }, (_, i) => ({ id: `vor-${i}`, erstellt: `2026-11-${String(10 + i).padStart(2, '0')}T08:00:00Z`, anlass: 'vorher' as const }));
      const fehler: string[] = [];
      gleich('7 Tagesstände, älteste zwei weg', ueberzaehlig(tage), ['2026-11-11', '2026-11-10'], fehler);
      gleich('3 vorher-Stände, ältester weg', ueberzaehlig(vor, new Date('2026-11-20T12:00:00Z')), ['vor-0'], fehler);
      gleich('30-Tage-Grenze: genau 30 Tage alt bleibt', ueberzaehlig([{ id: 'vor-30', erstellt: '2026-10-21T12:00:00Z', anlass: 'vorher' }, { id: 'vor-31', erstellt: '2026-10-20T11:59:59Z', anlass: 'vorher' }], new Date('2026-11-20T12:00:00Z')), ['vor-31'], fehler);
      gleich('lokaler Tag kurz nach Mitternacht', tag(new Date(2026, 0, 1, 0, 5)), '2026-01-01', fehler);
      return fallAus('7 tägliche Stände, 3 vorher-Stände, 30 Tage, lokale Tages-ID', { tagesstaende: 7, vorher: 3 }, fehler, { datei: 'app/src/lib/sicherung.ts' });
    }
  });

  faelle.push({
    id: 'T1-05', gruppe: 'T1', titel: 'Ablage-Unterschied, Duplikatkennungen und vollständige Sicherung',
    fn: async () => {
      const d = synthese(seed as any);
      const vor = zerlegen(d);
      const d2 = JSON.parse(JSON.stringify(d));
      d2.notizen[0].text = 'GEÄNDERT';
      d2.schueler.push({ ...d2.schueler[0] });
      const doppelt = kennungenEindeutig(d2);
      const nach = zerlegen(d2);
      const diff = unterschied(vor, nach);
      const fehler: string[] = [];
      gleich('Doppelkennung umbenannt', doppelt.map((x) => [x.art, x.neu]), [['schueler', 'qa-a-1~2']], fehler);
      gleich('alle Arten zerlegt', [...nach.keys()].length, ARTEN.length, fehler);
      gleich('Notiz als geändert erkannt', diff.schreiben.some((x) => x.art === 'notizen' && x.id === 'qa-n-a1'), true, fehler);
      const wieder = zusammensetzen(new Map(ARTEN.map((art) => [art, [...nach.get(art)!.entries()].map(([id, json], i) => datensatz(id, json, i))])));
      gleich('Zusammensetzen erhält Kursanzahl', wieder?.kurse.length, d.kurse.length, fehler);
      return fallAus('Zerlegen, Unterschied und Duplikatschutz sind vollständig', { diffSchreiben: diff.schreiben.length, diffLoeschen: diff.loeschen.length }, fehler, { datei: 'app/src/lib/ablage.ts' });
    }
  });

  // ============================ T2 (reine Logik und Dienst) ============================
  faelle.push({
    id: 'T2-01', gruppe: 'T2', titel: 'QA-02: Unabhängige Einstellungen (Gespräch A + Zeiträume K gegen Gespräch B)',
    fn: async () => {
      const notiz = { datum: '2026-11-03', notiz: 'QA-NOTIZ', vereinbarung: 'Probe', wieder: '2026-11-10' };
      const lokal = { leitungGespraeche: { A: notiz }, leitungZeiten: { K: { 101: [{ von: '2026-09-01', bis: '2027-01-31' }] } } };
      const fern = { leitungGespraeche: { B: notiz } };
      const aktion = entscheiden('einstellungen', { geaendert: '2026-11-03T08:01:00Z' }, { geaendert: '2026-11-03T08:00:00Z' }, true);
      const zusammen: any = einstellungenMischen(lokal as any, fern as any, aktion === 'uebernehmen');
      const fehler: string[] = [];
      gleich('Aktion', aktion, 'uebernehmen', fehler);
      gleich('beide Gespräche erhalten', Object.keys(zusammen.leitungGespraeche ?? {}).sort(), ['A', 'B'], fehler);
      gleich('Zeiträume K erhalten', !!zusammen.leitungZeiten?.K, true, fehler);
      return {
        soll: 'A und B ändern verschiedene Einstellungen: Gespräch A, Gespräch B und Zeiträume K bleiben erhalten',
        ist: JSON.stringify({ gespraeche: Object.keys(zusammen.leitungGespraeche ?? {}), zeitenK: !!zusammen.leitungZeiten?.K }),
        status: fehler.length ? 'Fehler' : 'bestanden',
        auswirkung: fehler.length ? 'Gerät A verliert beim Zusammenführen unabhängige Gesprächs-/Zeitraumänderungen, ohne Hinweis; der Nutzer kann den Verlust nicht bemerken.' : undefined,
        minimal: { lokal: Object.keys(lokal), fern: Object.keys(fern), aktion, zusammen },
        vorher: { gespraecheA: !!lokal.leitungGespraeche?.A, zeitenK: !!lokal.leitungZeiten?.K, gespraecheB: !!fern.leitungGespraeche?.B },
        nachher: { gespraeche: Object.keys(zusammen.leitungGespraeche ?? {}), zeitenK: !!zusammen.leitungZeiten?.K },
        datei: 'app/src/lib/abgleich.ts:einstellungenMischen', abhilfe: 'Einstellungen als Datensätze/Karten einzeln abgleichen (Gespräche, Zeiträume, NTA) oder echte Dreiwege-Mischung je Schlüssel.'
      };
    }
  });

  faelle.push({
    id: 'T2-02', gruppe: 'T2', titel: 'QA-02: Gelöschtes Gespräch taucht nach paralleler Änderung wieder auf',
    fn: async () => {
      const lokal = { leitungGespraeche: {} };
      const fern = { leitungGespraeche: { A: { datum: '2026-11-03', notiz: 'INTERN', vereinbarung: '', wieder: '' } }, lehrkraft: 'Test' };
      const zusammen: any = einstellungenMischen(lokal as any, fern as any, true);
      const wieder = !!zusammen.leitungGespraeche?.A;
      return {
        soll: 'Ein auf A gelöschtes Gespräch taucht durch eine spätere unabhängige Einstellungsänderung auf B nicht still wieder auf',
        ist: JSON.stringify({ wiederDa: wieder }), status: wieder ? 'Fehler' : 'bestanden',
        auswirkung: wieder ? 'Gelöschte Gesprächsnotiz erscheint nach dem Abgleich auf beiden Geräten wieder, ohne Hinweis.' : undefined,
        minimal: { lokal, fern }, vorher: { gespraechA: false }, nachher: { gespraechA: wieder },
        datei: 'app/src/lib/abgleich.ts:einstellungenMischen', abhilfe: 'Löschzeitpunkt je Karte führen (Tombstones) oder Karten einzeln abgleichen.'
      };
    }
  });

  faelle.push({
    id: 'T2-03', gruppe: 'T2', titel: 'Dienst: gleicher Änderungszeitpunkt mit anderem Inhalt wird still verworfen',
    fn: async () => {
      const ordner = mkdtempSync(path.join(tmpdir(), 'leo-qa3-dienst-'));
      process.env.ABGLEICH_DATEN = ordner;
      process.env.LEO_EINLADUNG = 'qa3-einladung-2026';
      const mod = await import('../../../app/abgleich/server.mjs?qa3-t2-03' as string);
      const server = mod.dienst();
      await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
      const basisUrl = `http://127.0.0.1:${(server.address() as any).port}`;
      try {
        const { tresor, roh } = await einrichten(PW, R);
        const k = await schluesselAus(roh);
        const nw = await nachweis(PW, 'qa3-t2', R);
        const a = await rufen<any>('konto', { basis: basisUrl, body: { benutzer: 'qa3-t2', nachweis: nw, tresor, einladung: 'qa3-einladung-2026', geraet: 'A' } });
        const b = await rufen<any>('anmelden', { basis: basisUrl, body: { benutzer: 'qa3-t2', nachweis: nw, geraet: 'B' } });
        const zeit = '2026-12-17T10:00:00.000Z';
        const s1 = datensatz('qa-a-1', JSON.stringify({ id: 'qa-a-1', vorname: 'Zelda', nachname: 'Qwertz', mailDienst: 'alt@example.invalid' }), 0, new Date(zeit));
        const s2 = datensatz('qa-a-1', JSON.stringify({ id: 'qa-a-1', vorname: 'Zelda', nachname: 'Qwertz', mailDienst: 'neu@example.invalid' }), 0, new Date(zeit));
        const g1 = await verschluesseln(k, 'schueler', s1);
        const g2 = await verschluesseln(k, 'schueler', s2);
        const r1 = await rufen<any>('aenderungen', { basis: basisUrl, token: a.token, body: { saetze: [{ art: 'schueler', id: g1.id, geaendert: g1.geaendert, satz: g1 }] } });
        const r2 = await rufen<any>('aenderungen', { basis: basisUrl, token: b.token, body: { saetze: [{ art: 'schueler', id: g2.id, geaendert: g2.geaendert, satz: g2 }] } });
        const geholt = await rufen<any>('aenderungen?seit=0', { basis: basisUrl, token: a.token });
        const daten = await entschluesseln(k, 'schueler', geholt.saetze[0].satz);
        const fehler: string[] = [];
        gleich('erster Satz angenommen', r1.angenommen, 1, fehler);
        // Server muss einen zweiten, inhaltlich anderen Satz mit gleichem Zeitstempel entweder annehmen oder ablehnen.
        const sichtbarVerworfen = r2.angenommen === 0 && r2.abgelehnt.length === 0;
        gleich('zweiter Satz nicht still verworfen', sichtbarVerworfen, false, fehler);
        if (!sichtbarVerworfen) gleich('gespeicherter Inhalt ist der zweite', (daten.daten as any).mailDienst, 'neu@example.invalid', fehler);
        return {
          soll: 'Ein zweiter, inhaltlich anderer Satz mit gleichem Zeitstempel wird angenommen oder ausdrücklich abgelehnt; kein stilles Verwerfen',
          ist: JSON.stringify({ r1, r2, gespeichert: (daten.daten as any).mailDienst }), status: fehler.length ? 'Fehler' : 'bestanden',
          auswirkung: fehler.length ? 'Gerät B bekommt weder Fehler noch Ablehnung; der Client hält die Änderung für angenommen und löscht sie aus „ausgang“. Die Änderung ist auf allen Geräten still verloren.' : undefined,
          minimal: { zeit, satzA: 'alt@example.invalid', satzB: 'neu@example.invalid', antwort: r2 },
          datei: 'app/abgleich/server.mjs:POST /abgleich/aenderungen', abhilfe: 'Bei gleichem geaendert und unterschiedlichem Inhalt (geheim/iv/geloescht) 409 ablehnen oder Geaendert künstlich höher setzen; Client muss abgelehnt erhalten.'
        };
      } finally {
        server.close();
        rmSync(ordner, { recursive: true, force: true });
        delete process.env.ABGLEICH_DATEN;
        delete process.env.LEO_EINLADUNG;
      }
    }
  });

  faelle.push({
    id: 'T2-04', gruppe: 'T2', titel: 'Dienst: Wiederholung nach verloren gegangener Antwort ist idempotent',
    fn: async () => {
      const ordner = mkdtempSync(path.join(tmpdir(), 'leo-qa3-idem-'));
      process.env.ABGLEICH_DATEN = ordner;
      process.env.LEO_EINLADUNG = 'qa3-einladung-2026';
      const mod = await import('../../../app/abgleich/server.mjs?qa3-t2-04' as string);
      const server = mod.dienst();
      await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
      const basisUrl = `http://127.0.0.1:${(server.address() as any).port}`;
      try {
        const { tresor, roh } = await einrichten(PW, R);
        const k = await schluesselAus(roh);
        const nw = await nachweis(PW, 'qa3-idem', R);
        const a = await rufen<any>('konto', { basis: basisUrl, body: { benutzer: 'qa3-idem', nachweis: nw, tresor, einladung: 'qa3-einladung-2026', geraet: 'A' } });
        const s = datensatz('qa-n-1', JSON.stringify({ id: 'qa-n-1', schuelerId: 'qa-a-1', datum: '2026-12-17', text: 'MARKER-IDEM' }), 0, new Date('2026-12-17T10:00:00Z'));
        const g = await verschluesseln(k, 'notizen', s);
        const koerper = { saetze: [{ art: 'notizen', id: g.id, geaendert: g.geaendert, satz: g }] };
        const r1 = await rufen<any>('aenderungen', { basis: basisUrl, token: a.token, body: koerper });
        const r2 = await rufen<any>('aenderungen', { basis: basisUrl, token: a.token, body: koerper });
        const geholt = await rufen<any>('aenderungen?seit=0', { basis: basisUrl, token: a.token });
        const fehler: string[] = [];
        gleich('erste Zustellung angenommen', [r1.angenommen, r1.abgelehnt], [1, []], fehler);
        gleich('Wiederholung erzeugt keinen neuen Stand', [r2.angenommen, r2.stand], [0, r1.stand], fehler);
        gleich('genau ein Satz auf dem Server', geholt.saetze.length, 1, fehler);
        gleich('Klartext nicht auf dem Server', readdirSync(path.join(ordner, 'konten')).some((f) => readFileSync(path.join(ordner, 'konten', f), 'utf8').includes('MARKER-IDEM')), false, fehler);
        return fallAus('Wiederholung derselben Änderung ist idempotent und der Server speichert nur Geheimtext', { stand: r1.stand, saetze: geholt.saetze.length }, fehler, { datei: 'app/abgleich/server.mjs' });
      } finally {
        server.close();
        rmSync(ordner, { recursive: true, force: true });
        delete process.env.ABGLEICH_DATEN;
        delete process.env.LEO_EINLADUNG;
      }
    }
  });

  faelle.push({
    id: 'T2-05', gruppe: 'T2', titel: 'QA-02/Vertrag: unabhängige Felder derselben Person gehen bei getrennten Geräten verloren',
    fn: async () => {
      const basis = synthese(seed as any).schueler.find((s: any) => s.id === 'qa-a-1');
      const a = JSON.parse(JSON.stringify(basis)); a.mailDienst = 'neu-a@example.invalid';
      const b = JSON.parse(JSON.stringify(basis)); b.nta = 'NTA-NEU-B';
      const sA = datensatz('qa-a-1', JSON.stringify(a), 0, new Date('2026-12-17T10:00:00Z'));
      const sB = datensatz('qa-a-1', JSON.stringify(b), 0, new Date('2026-12-17T10:01:00Z'));
      const entscheidung = entscheiden('schueler', { geaendert: sB.geaendert }, { geaendert: sA.geaendert }, true);
      // Korrektur Phase 1: Der Prüfsatz bildete den Sieger nur aus a oder b und konnte die Feldmischung nie prüfen.
      // Die Regel liefert „mischen“; das Zusammenführen erfolgt über schuelerMischen (wie im Abgleich).
      const sieger: any = entscheidung === 'mischen' ? schuelerMischen(a as any, b as any, true, basis as any)
        : entscheidung === 'behalten' ? b : a;
      const fehler: string[] = [];
      gleich('Entscheidung mit Feldmischung', entscheidung, 'mischen', fehler);
      gleich('Mail bleibt erhalten', sieger.mailDienst, 'neu-a@example.invalid', fehler);
      gleich('NTA bleibt erhalten', sieger.nta, 'NTA-NEU-B', fehler);
      return {
        soll: 'A ändert Schulmail, B ändert Nachteilsausgleich derselben Person: beide unabhängigen Felder bleiben erhalten',
        ist: JSON.stringify({ entscheidung, mail: sieger.mailDienst, nta: sieger.nta }), status: fehler.length ? 'Fehler' : 'bestanden',
        auswirkung: fehler.length ? 'Der spätere Datensatz überschreibt die ganze Personenakte; die unabhängige Änderung am anderen Feld verschwindet still.' : undefined,
        minimal: { person: 'qa-a-1', aenderungA: 'mailDienst', aenderungB: 'nta' },
        vorher: { mailA: a.mailDienst, ntaB: b.nta }, nachher: { mail: sieger.mailDienst, nta: sieger.nta },
        datei: 'app/src/lib/abgleich.ts:entscheiden', abhilfe: 'Für Personen (schueler) Felder dreiseitig mischen oder Konflikt sichtbar machen; Datensatz je Feld statt je Person oder Merge mit Basis-Schnappschuss.'
      };
    }
  });

  // ============================ T4 ============================
  faelle.push({
    id: 'T4-01', gruppe: 'T4', titel: 'FOS F1: Gewichtung, Rundung, Ausschluss, 0 vs. leer',
    fn: () => {
      const kurs = leererKurs('FOS');
      kurs.leistungen = [
        leistung('k1', 'klausuren'), leistung('k2', 'klausuren'), leistung('t1', 'sl', 1), leistung('t2', 'sl', 0.1),
        leistung('m1', 'mitarbeit'), leistung('m2', 'mitarbeit'), leistung('m3', 'mitarbeit'), leistung('m4', 'mitarbeit')
      ];
      kurs.zellen = {
        'k1:S': { wert: 7 }, 'k2:S': { wert: 10 }, 't1:S': { wert: 12 }, 't2:S': { wert: 0 },
        'm1:S': { wert: 10 }, 'm2:S': { wert: 11 }, 'm4:S': { wert: 13 }
      };
      const r = rechne(kurs, 'S');
      const ref = fosErgebnis({ klausuren: [7, 10], mitarbeit: [10, 11, null, 13], tests: [12, 0], testGewichte: [1, 0.1] });
      const s = Object.fromEntries(r.schritte.map((x) => [x.id, x]));
      const fehler: string[] = [];
      const nah = (a: number, b: number) => Math.abs(a - b) < 1e-6;
      gleich('KA roh', nah(r.klausuren!, ref.kaRoh), true, fehler);
      gleich('Ma roh', nah(r.mitarbeit!, ref.maRoh), true, fehler);
      gleich('SL roh', nah(r.sl!, ref.slRoh), true, fehler);
      gleich('AT gerundet', s.at.wert, 11, fehler);
      gleich('Gesamt', r.gesamt, 10, fehler);
      gleich('Referenz stimmt überein', [ref.ka, ref.ma, ref.sl, ref.at, ref.gesamt], [s.klausuren.wert, s.mitarbeit.wert, s.sl.wert, s.at.wert, r.gesamt], fehler);
      return fallAus('F1: KA 9, Ma 11, Tests 11, AT 11, Gesamt 10 (Zwischenstufen gerundet)', { ka: s.klausuren.wert, ma: s.mitarbeit.wert, sl: s.sl.wert, at: s.at.wert, gesamt: r.gesamt }, fehler, { datei: 'app/src/lib/rechnen.ts' });
    }
  });

  faelle.push({
    id: 'T4-02', gruppe: 'T4', titel: 'FOS F2/F3: Null zählt, leer wird übersprungen, Gewicht 0 und Einzelgewicht',
    fn: () => {
      const fehler: string[] = [];
      const leer = (profil: 'FOS') => { const k = leererKurs(profil); k.leistungen = [leistung('k1', 'klausuren'), leistung('m1', 'mitarbeit'), leistung('t1', 'sl')]; return k; };
      const nullKurs = leer('FOS'); nullKurs.zellen = { 'k1:S': { wert: 0 }, 'm1:S': { wert: 0 }, 't1:S': { wert: 0 } };
      const eNull = rechne(nullKurs, 'S');
      gleich('alle Null: Gesamt 0', [eNull.klausuren, eNull.mitarbeit, eNull.sl, eNull.gesamt], [0, 0, 0, 0], fehler);
      gleich('alle Null: Vorschlag 0', eNull.vorschlag, [0], fehler);
      const leerKurs = leer('FOS');
      const eLeer = rechne(leerKurs, 'S');
      gleich('alle leer: alles null', [eLeer.klausuren, eLeer.mitarbeit, eLeer.sl, eLeer.gesamt, eLeer.vorschlag.length], [null, null, null, null, 0], fehler);
      const gew = leer('FOS');
      gew.leistungen = [leistung('k1', 'klausuren'), leistung('k2', 'klausuren'), leistung('t1', 'sl', 1), leistung('t2', 'sl', 0)];
      gew.zellen = { 'k1:S': { wert: 12, gewicht: 0.5 }, 'k2:S': { wert: 6 }, 't1:S': { wert: 12 }, 't2:S': { wert: 15 } };
      const eGew = rechne(gew, 'S');
      const sGew = Object.fromEntries(eGew.schritte.map((x) => [x.id, x]));
      gleich('Einzelgewicht 0,5: Klausuren 8', sGew.klausuren.wert, 8, fehler);
      gleich('Gewicht 0: Tests 12 (15 zählt nicht)', sGew.sl.wert, 12, fehler);
      gleich('Gewicht-0-Posten als ausgeschlossen markiert', sGew.sl.posten.find((p: any) => p.name === 't2').grund, 'Gewicht 0', fehler);
      return fallAus('F2/F3: 0 ist Wert, leer wird übersprungen, Gewicht 0 und Einzelgewicht wirken korrekt', { null: eNull.gesamt, leer: eLeer.gesamt, gewichtet: sGew.klausuren.wert }, fehler, { datei: 'app/src/lib/rechnen.ts' });
    }
  });

  faelle.push({
    id: 'T4-03', gruppe: 'T4', titel: 'FOS F4/F6: Nachschreiben, E/UE und Rundungsgrenze',
    fn: () => {
      const fehler: string[] = [];
      const k = leererKurs('FOS');
      k.leistungen = [leistung('k1', 'klausuren'), leistung('k2', 'klausuren'), leistung('t1', 'sl'), leistung('t2', 'sl')];
      k.zellen = { 'k1:S': { status: 'E' }, 'k2:S': { wert: 10 }, 't1:S': { status: 'UE' }, 't2:S': { wert: 14 } };
      const e = rechne(k, 'S');
      const s = Object.fromEntries(e.schritte.map((x) => [x.id, x]));
      gleich('E übersprungen: Klausuren 10', s.klausuren.wert, 10, fehler);
      gleich('UE = 0: Tests (0+14)/2 = 7', s.sl.wert, 7, fehler);
      gleich('Nachschreiben enthält K1', e.nachschreiben, ['k1'], fehler);
      gleich('Gesamt (10+7)/2 = 8,5 → 9', e.gesamt, 9, fehler);
      const nach = JSON.parse(JSON.stringify(k)); nach.zellen['k1:S'] = { wert: 8 };
      const e2 = rechne(nach, 'S');
      const ref2 = fosErgebnis({ klausuren: [8, 10], mitarbeit: [null], tests: [0, 14] });
      gleich('Nachtrag K1=8: Klausuren 9, Tests 7, Gesamt', [rechne(nach, 'S').schritte.find((x) => x.id === 'klausuren')!.wert, e2.gesamt], [9, 8], fehler);
      gleich('Referenz deckt Nachtrag', ref2.gesamt, e2.gesamt, fehler);
      const grenze = leererKurs('FOS'); grenze.leistungen = [leistung('k1', 'klausuren'), leistung('k2', 'klausuren'), leistung('m1', 'mitarbeit'), leistung('t1', 'sl')];
      grenze.zellen = { 'k1:S': { wert: 7 }, 'k2:S': { wert: 10 }, 'm1:S': { wert: 10 }, 't1:S': { wert: 10 } };
      const eg = rechne(grenze, 'S');
      const sg = Object.fromEntries(eg.schritte.map((x) => [x.id, x]));
      gleich('Rundung 8,5 → 9 in Klausuren', sg.klausuren.wert, 9, fehler);
      gleich('Rundung 9,5 → 10 in Gesamt', eg.gesamt, 10, fehler);
      return fallAus('F4/F6: E/UE, Nachschreiben und kaufmännische Rundung stimmen', { e: e.gesamt, nachtrag: e2.gesamt, grenze: eg.gesamt }, fehler, { datei: 'app/src/lib/rechnen.ts' });
    }
  });

  faelle.push({
    id: 'T4-04', gruppe: 'T4', titel: 'OSZ O1–O3: Prozentkette, UE und E',
    fn: () => {
      const fehler: string[] = [];
      const k = leererKurs('OSZ');
      k.leistungen = [leistung('k1', 'klausuren'), leistung('k2', 'klausuren'), leistung('m1', 'mitarbeit'), leistung('m2', 'mitarbeit'), leistung('t1', 'sl')];
      k.zellen = { 'k1:S': { wert: 5, prozent: 9 }, 'k2:S': { wert: 2, prozent: 75 }, 'm1:S': { wert: 1 }, 'm2:S': { wert: 6 }, 't1:S': { wert: 3, prozent: 60 } };
      const e = rechne(k, 'S');
      const s = Object.fromEntries(e.schritte.map((x) => [x.id, x]));
      const ref = oszErgebnis({ klausuren: [{ prozent: 9 }, { prozent: 75 }], tests: [{ prozent: 60 }], mitarbeit: [1, 6] });
      gleich('O1 Klausuren 42 % / Note 5', [e.prozent?.klausuren, e.klausuren], [42, 5], fehler);
      gleich('O1 Mitarbeit 3,5 → 55 %', [e.mitarbeit, e.prozent?.mitarbeit], [3.5, 55], fehler);
      gleich('O1 Tests 60 % / Note 3', [e.prozent?.sl, e.sl], [60, 3], fehler);
      gleich('O1 AT 57 % / Note 3', [e.prozent?.sonstige, s.at.wert], [57, 3], fehler);
      gleich('O1 Gesamt 49 % / Note 4', [e.prozent?.gesamt, e.gesamt], [49, 4], fehler);
      gleich('Referenz O1', [ref.kaP, ref.maP, ref.slP, ref.atP, ref.gesP, ref.note], [e.prozent?.klausuren, e.prozent?.mitarbeit, e.prozent?.sl, e.prozent?.sonstige, e.prozent?.gesamt, e.gesamt], fehler);
      const ue = leererKurs('OSZ'); ue.leistungen = [leistung('k1', 'klausuren'), leistung('k2', 'klausuren')];
      ue.zellen = { 'k1:S': { status: 'UE' }, 'k2:S': { wert: 2, prozent: 75 } };
      const eue = rechne(ue, 'S');
      gleich('O2 UE = 0 %: 37 % / Note 5', [eue.prozent?.klausuren, eue.klausuren], [37, 5], fehler);
      const eStatus = leererKurs('OSZ'); eStatus.leistungen = [leistung('k1', 'klausuren'), leistung('k2', 'klausuren')];
      eStatus.zellen = { 'k1:S': { status: 'E' }, 'k2:S': { wert: 2, prozent: 75 } };
      const eE = rechne(eStatus, 'S');
      gleich('O3 E übersprungen: 75 % / Note 2', [eE.prozent?.klausuren, eE.klausuren], [75, 2], fehler);
      gleich('O3 Nachschreiben enthält K1', eE.nachschreiben, ['k1'], fehler);
      return fallAus('O1–O3: OSZ-Prozentkette mit Abschneiden, UE 0 %, E übersprungen', { o1: e.prozent, o1Note: e.gesamt, o2: eue.prozent?.klausuren, o3: eE.klausuren }, fehler, { datei: 'app/src/lib/rechnen.ts' });
    }
  });

  faelle.push({
    id: 'T4-05', gruppe: 'T4', titel: 'OSZ O4: mündlich 2,5 – zwei plausible Prozentrechnungen (fachlich offen)',
    fn: () => {
      const k = leererKurs('OSZ');
      k.leistungen = [leistung('m1', 'mitarbeit')];
      k.zellen = { 'm1:S': { wert: 2.5 } };
      const e = rechne(k, 'S');
      const appProzent = notenschnittProzent(2.5);
      const appNote = prozentZuOszNote(appProzent);
      const altProzent = Math.floor((77 + 62) / 2); // lineare Mitte der Stufenzentren 2 (77 %) und 3 (62 %)
      const altNote = prozentZuOszNote(altProzent);
      const fehler: string[] = [];
      gleich('App: 2,5 → 70 % → Note 2', [e.prozent?.mitarbeit, e.gesamt], [70, 2], fehler);
      gleich('Alternative: 2,5 → 69 % → Note 3', [altProzent, altNote], [69, 3], fehler);
      return {
        soll: 'Fachliche Frage: Umrechnung Notenschnitt 2,5 in Prozent ist nicht eindeutig; beide Rechnungen zeigen (70 %/Note 2 gegen 69 %/Note 3)',
        ist: JSON.stringify({ app: { prozent: e.prozent?.mitarbeit, note: e.gesamt }, anker: appProzent, alternative: { prozent: altProzent, note: altNote } }),
        status: 'fachlich offen',
        auswirkung: 'Die Wahl der Umrechnungsregel kann die vorläufige Note um eine ganze Stufe verschieben (z. B. 2 statt 3). Kein nachweisbarer Rechenfehler, weil die App-Regel in RECHENLOGIK §9 dokumentiert ist; die Alternative entspricht der linearen Mitte der Stufenzentren.',
        minimal: { eineNote: 2.5, appRegel: 'Anker 2,5 = 70 %', alternative: '(77+62)/2 = 69,5 → 69 %' },
        datei: 'app/src/lib/rechnen.ts:notenschnittZuProzent', abhilfe: 'Mit der Schule entscheiden und in RECHENLOGIK/UPZ festhalten; keine Codeänderung ohne Entscheidung.'
      };
    }
  });

  faelle.push({
    id: 'T4-06', gruppe: 'T4', titel: 'OSZ O5: leere Basis und Halbjahresgrenzen',
    fn: () => {
      const fehler: string[] = [];
      const k = leererKurs('OSZ');
      const e = rechne(k, 'S');
      gleich('leere Basis: alles null', [e.klausuren, e.mitarbeit, e.sl, e.gesamt, e.vorschlag.length], [null, null, null, null, 0], fehler);
      const d = synthese(seed as any);
      const r1 = halbjahrRaum(d, '2027-01-31');
      const r2 = halbjahrRaum(d, '2027-02-01');
      gleich('H1 Grenze', [r1.id, r1.von, r1.bis], ['2026-1', '2026-08-01', '2027-01-31'], fehler);
      gleich('H2 Grenze', [r2.id, r2.von, r2.bis], ['2026-2', '2027-02-01', '2027-07-31'], fehler);
      const kurs = d.kurse.find((x: any) => x.id === 'qa-fos-a');
      const vorher = { zellen: JSON.parse(JSON.stringify(kurs.zellen)), schueler: [...kurs.schueler], sitzplan: JSON.parse(JSON.stringify(kurs.sitzplan)) };
      const archiv = halbjahrAbschliessen(d, kurs, r1, 'weiter', () => 'neu-id', new Date('2027-02-05T12:00:00Z'));
      gleich('Archiv enthält alte Zellen', JSON.stringify(archiv.zellen), JSON.stringify(vorher.zellen), fehler);
      gleich('neues Halbjahr leer', [Object.keys(kurs.zellen).length, Object.keys(kurs.endnoten).length], [0, 0], fehler);
      gleich('Schüler und Sitzplan bleiben', [JSON.stringify(kurs.schueler), JSON.stringify(kurs.sitzplan)], [JSON.stringify(vorher.schueler), JSON.stringify(vorher.sitzplan)], fehler);
      gleich('genau ein Archiv', kurs.halbjahre.length, 1, fehler);
      halbjahrAbschliessen(d, kurs, r1, 'weiter', () => 'neu-id2', new Date('2027-02-05T12:00:00Z'));
      gleich('kein doppeltes Archiv', kurs.halbjahre.length, 1, fehler);
      return fallAus('Leere Basis bleibt leer; Halbjahresgrenze und Archivierung ohne Verlust', { h1: r1.bis, h2: r2.von, archiv: kurs.halbjahre.length }, fehler, { datei: 'app/src/lib/halbjahr.ts' });
    }
  });

  faelle.push({
    id: 'T4-07', gruppe: 'T4', titel: 'Fehlzeiten-Basis: Tabelle, Profil, Bericht, Export mit identischer Zeitbasis',
    fn: () => {
      const kf = leitungFixture({ fehl: [{ id: 101, tagIndex: 2, status: 'E' }, { id: 101, tagIndex: 5, status: 'UE' }] });
      const bestaetigt = klassenstand(kf as any, zeitenFuer() as any, kf.abruf);
      const z = zahlen(bestaetigt as any);
      const p = fehlprofil(bestaetigt as any, 101);
      const b = bericht(bestaetigt as any, 101, kf.abruf);
      const d = datenFuerFehl(kf);
      const fz = fehlzeitenVon(d as any, 'qa-kurs', 's-101', new Date('2026-11-20T10:00:00Z'));
      const zeilen = zeugnisZeilen(d as any, d.kurse[0], undefined, 'nachname', new Date('2026-11-20T10:00:00Z'));
      const zeile = zeilen.find((x: any) => x.sid === 's-101');
      const fehler: string[] = [];
      gleich('Tabelle Person 101', [z.find((x) => x.s.untisId === 101)?.fehl, z.find((x) => x.s.untisId === 101)?.quote], [2, 0.2], fehler);
      gleich('Profil Person 101', [p.gesamt?.fehl, p.gesamt?.quote], [2, 0.2], fehler);
      gleich('Bericht Person 101', [b?.gesamt?.fehl, b?.gesamt?.quote], [2, 0.2], fehler);
      gleich('Druck enthält Quote', druckblatt(bestaetigt as any, 101, kf.abruf, { datum: '2026-11-20', notiz: 'GEHEIM', vereinbarung: '', wieder: '' }, false).replace(/\s+/g, ' ').includes('20 %'), true, fehler);
      gleich('fehlzeitenVon 2/10', [fz.stunden, fz.basis.gehalten, fz.quote], [2, 10, 0.2], fehler);
      gleich('Zeugnis-Export 20 %', [zeile?.quote, zeugnisText(zeilen, 'alle', false).includes('20 %')], [0.2, true], fehler);
      gleich('Tabelle Person 103 (0)', [z.find((x) => x.s.untisId === 103)?.quote, fehlQuote(0, 10)], [0, 0], fehler);
      return fallAus('Alle Darstellungen zeigen für dieselbe Zeitbasis 2/10 = 20 %', { tabelle: z.find((x) => x.s.untisId === 101)?.quote, profil: p.gesamt?.quote, bericht: b?.gesamt?.quote, export: zeile?.quote }, fehler, { datei: 'app/src/lib/klassenleitung.ts, gespraechsbericht.ts, hilfen.ts' });
    }
  });

  faelle.push({
    id: 'T4-08', gruppe: 'T4', titel: 'QA-03: Bestätigung der Zeiträume ändert den Stichtag der Quote',
    fn: () => {
      const basis = [
        { datum: '2026-11-19', beginn: '08:00', ende: '08:45', fach: 'Englisch', stunden: 1 },
        { datum: '2026-11-20', beginn: '14:00', ende: '14:45', fach: 'Englisch', stunden: 1 }
      ];
      const k: any = { klasseId: 9101, name: 'QA', quelle: 'untis', liste: 'export', von: '2026-08-01', bis: '2027-01-31',
        gehalten: 2, geplant: 2, basis, schueler: [{ untisId: 101, vorname: 'Test', nachname: 'Person' }],
        fehl: [{ ...basis[0], untisId: 101, status: 'E' }], versp: [] };
      const abruf = '2026-11-20T09:00:00.000Z';
      const bestaetigt = klassenstand(k, zeitenFuer([101]) as any, abruf);
      const vorher = [zahlen(k)[0].quote, bericht(k, 101, abruf)?.gesamt?.quote];
      const nachher = [zahlen(bestaetigt as any)[0].quote, bericht(bestaetigt as any, 101, abruf)?.gesamt?.quote];
      const fehler: string[] = [];
      gleich('vor Bestätigung abgeschlossene Tage: 1/1', vorher, [1, 1], fehler);
      gleich('nach Bestätigung unverändert: 1/1', nachher, [1, 1], fehler);
      return {
        soll: 'Stichtag ist in allen Ansichten derselbe; heute 14 Uhr zählt um 09 Uhr nicht mit, Bestätigung ändert die Quote nicht',
        ist: JSON.stringify({ vorher, nachher, heuteUhr14NochNichtGehalten: true }), status: fehler.length ? 'Fehler' : 'bestanden',
        auswirkung: 'Der Abrufstag wird vor der Bestätigung voll mitgezählt: 1/2 = 50 %, nach Bestätigung 1/1 = 100 %. Die Lehrkraft sieht je nach Klick eine andere Quote.',
        minimal: { abruf, basis: basis.map((b) => `${b.datum} ${b.beginn}`), fehl: '2026-11-19 E' },
        vorher: { tabelle: vorher[0], bericht: vorher[1] }, nachher: { tabelle: nachher[0], bericht: nachher[1] },
        datei: 'app/src/lib/klassenleitung.ts:103-117, klassenzeiten.ts:27,43-47', abhilfe: 'Gemeinsamen Stichtag (abgeschlossene Berliner Tage) auch ohne Bestätigung verwenden.'
      };
    }
  });

  faelle.push({
    id: 'T4-09', gruppe: 'T4', titel: 'QA-04/CL-07: Identische und widersprüchliche Fehlzeit-Dublette',
    fn: () => {
      const kf = leitungFixture({ fehl: [{ id: 101, tagIndex: 2, status: 'E' }] });
      const bestaetigt: any = klassenstand(kf as any, zeitenFuer() as any, kf.abruf);
      const identisch = { ...bestaetigt, fehl: [...bestaetigt.fehl, { ...bestaetigt.fehl[0] }] };
      const widerspruch = { ...bestaetigt, fehl: [...bestaetigt.fehl, { ...bestaetigt.fehl[0], status: 'UE' }] };
      const q = (x: any) => [zahlen(x)[0].quote, fehlprofil(x, 101).gesamt?.quote ?? null, bericht(x, 101, kf.abruf)?.gesamt?.quote ?? null, klassenvergleich(x, kf.abruf)?.anzahl ?? null];
      const fehler: string[] = [];
      const qId = q(identisch);
      const qW = q(widerspruch);
      gleich('identische Dublette: Tabelle zählt einmal oder sperrt konsistent', qId[0] === 0.1 || qId[0] === null, true, fehler);
      gleich('identische Dublette: Tabelle und Profil/Bericht gleich', [qId[0] === qId[1], qId[0] === qId[2]], [true, true], fehler);
      gleich('widersprüchliche Dublette: Tabelle sperrt oder gleiche Zahl', qW[0] === qW[1], true, fehler);
      gleich('Vergleich bricht bei Dublette ab (kein grüner Wert)', [klassenvergleich(identisch, kf.abruf) === null, klassenvergleich(widerspruch, kf.abruf) === null], [true, true], fehler);
      return {
        soll: 'Identische Dublette zählt höchstens einmal; widersprüchliche Dublette sperrt die Auswertung konsistent in Tabelle/Profil/Bericht/Vergleich',
        ist: JSON.stringify({ identisch: qId, widerspruch: qW, vergleich: [klassenvergleich(identisch, kf.abruf) === null, klassenvergleich(widerspruch, kf.abruf) === null] }),
        status: fehler.length ? 'Fehler' : 'bestanden',
        auswirkung: 'Die Tabellenzeile zeigt 40 % bzw. 20 % (doppelt gezählt), während Profil und Bericht die Quote verweigern und der Vergleich abbricht. Die Lehrkraft sieht eine scheinpräzise Quote, die woanders fehlt.',
        minimal: { person: 101, basis: '10 Stunden', original: '1 Fehlstunde E', zusatz: 'exakte Kopie bzw. Kopie mit Status UE' },
        vorher: { original: [zahlen(bestaetigt)[0].quote, fehlprofil(bestaetigt, 101).gesamt?.quote] }, nachher: { identisch: qId, widerspruch: qW },
        datei: 'app/src/lib/klassenleitung.ts:352-360,478-491', abhilfe: 'zahlen() dieselbe Validierung wie fehlprofil verwenden lassen: eindeutige Dublette einmal zählen, widersprüchliche Quote sperren und Ursache anzeigen.'
      };
    }
  });

  faelle.push({
    id: 'T4-10', gruppe: 'T4', titel: 'QA-05: Tabelle/Profil vs. Gesprächsbericht bei abgeleiteter Klassenliste (fachlich offen)',
    fn: () => {
      const kf = leitungFixture({ fehl: [{ id: 101, tagIndex: 2, status: 'E' }], liste: 'klassenbuch' });
      const k: any = { ...kf, auswertung: undefined };
      const z = zahlen(k)[0];
      const p = fehlprofil(k, 101).gesamt;
      const b = bericht(k, 101, kf.abruf);
      return {
        soll: 'Unterschiedliche Vertrauensregeln zwischen Tabelle/Profil und Gesprächsbericht sind erklärt oder behoben',
        ist: JSON.stringify({ tabelle: z.quote, profil: p?.quote, bericht: b?.gesamt?.quote ?? null }),
        status: 'fachlich offen',
        auswirkung: 'Bei aus dem Klassenbuch abgeleiteter Liste zeigen Tabelle und Einzelprofil 10 %, der Gesprächsbericht unterdrückt die Quote (null). Das kann beabsichtigt sein (strengere Regel für Ausdruck), ist aber ohne Hinweis verwirrend.',
        minimal: { liste: 'klassenbuch', quote: [z.quote, p?.quote, b?.gesamt?.quote ?? null] },
        datei: 'app/src/lib/klassenleitung.ts:478-491, gespraechsbericht.ts:19-21', abhilfe: 'Unterschied in der Vorschau verständlich erklären oder gemeinsame Regel festlegen; Entscheidung der Schule/Lehrkraft.'
      };
    }
  });

  faelle.push({
    id: 'T4-11', gruppe: 'T4', titel: 'Teilstunde, Ausfall, Verspätung und Status E/UE/offen über alle Ansichten',
    fn: () => {
      const fehler: string[] = [];
      // Ausfall und Verspätung: Plan enthält eine ausgefallene Stunde, die nicht in die Basis zählt.
      const stunden = [
        { datum: 20261102, start: 800, ende: 845, fach: 'Englisch', lehrer: new Set(['L']), mehrere: false, ausfall: false },
        { datum: 20261103, start: 800, ende: 845, fach: 'Englisch', lehrer: new Set(['L']), mehrere: false, ausfall: true },
        { datum: 20261104, start: 800, ende: 845, fach: 'Englisch', lehrer: new Set(['L']), mehrere: false, ausfall: false }
      ];
      const basis = leitungBasis(stunden as any, 20261120);
      gleich('Ausfall zählt nicht zur Basis', basis.map((b: any) => b.datum), ['2026-11-02', '2026-11-04'], fehler);
      const z = einheitenZaehlen(stunden as any, 20261120);
      gleich('geplant/gehalten ohne Ausfall', [z.geplant, z.gehalten], [2, 2], fehler);
      const kf = leitungFixture({ tage: 10, fehl: [{ id: 101, tagIndex: 2, status: 'E' }, { id: 102, tagIndex: 3, status: 'UE' }, { id: 103, tagIndex: 4, status: 'offen' }], versp: [{ id: 101, tagIndex: 5, minuten: 12 }] });
      const k: any = kf;
      const zahlenListe = zahlen(k);
      const p101 = fehlprofil(k, 101).gesamt;
      const p102 = fehlprofil(k, 102).gesamt;
      const p103 = fehlprofil(k, 103).gesamt;
      const b101 = bericht(k, 101, kf.abruf)?.gesamt;
      const d = datenFuerFehl(k);
      const fz101 = fehlzeitenVon(d as any, 'qa-kurs', 's-101', new Date('2026-11-20T10:00:00Z'));
      const fz102 = fehlzeitenVon(d as any, 'qa-kurs', 's-102', new Date('2026-11-20T10:00:00Z'));
      const fz103 = fehlzeitenVon(d as any, 'qa-kurs', 's-103', new Date('2026-11-20T10:00:00Z'));
      gleich('E/UE/offen zählen in Quote', [zahlenListe[0].e, zahlenListe[1].ue, zahlenListe[2].offen], [1, 1, 1], fehler);
      gleich('Verspätung getrennt, nicht in Fehlzeit', [zahlenListe[0].versp, zahlenListe[0].minuten, zahlenListe[0].fehl], [1, 12, 1], fehler);
      gleich('Profil E/UE/offen je 1/10', [p101?.fehl, p101?.quote, p102?.quote, p103?.quote], [1, 0.1, 0.1, 0.1], fehler);
      gleich('Bericht E 1/10', [b101?.fehl, b101?.quote], [1, 0.1], fehler);
      gleich('Export E/UE/offen 10 %', [fz101.quote, fz102.quote, fz103.quote], [0.1, 0.1, 0.1], fehler);
      // Teilstunde: 1 Stunde in einem 2-Stunden-Block darf keine scheinpräzise Quote erzeugen.
      const teilK = leitungFixture({ tage: 9, doppelTag: 1, teilStunden: [{ id: 101, tagIndex: 1, stunden: 1 }] });
      const teilZ = zahlen(teilK as any)[0];
      const teilP = fehlprofil(teilK as any, 101).gesamt;
      const teilB = bericht(teilK as any, 101, teilK.abruf)?.gesamt;
      gleich('Teilstunde: Tabelle und Profil widersprechen sich nicht', [teilZ.quote, teilP?.quote ?? null], [teilP?.quote ?? null, teilP?.quote ?? null], fehler);
      gleich('Teilstunde: Bericht sperrt ebenfalls', teilB?.quote ?? null, null, fehler);
      return {
        soll: 'E/UE/offen und Verspätung getrennt korrekt; Ausfall zählt nicht; Teilstunde wird nicht als volle Quote ausgegeben',
        ist: JSON.stringify({ ausfallBasis: basis.length, statusQuoten: [p101?.quote, p102?.quote, p103?.quote], versp: [zahlenListe[0].versp, zahlenListe[0].minuten], teilstunde: { tabelle: teilZ.quote, profil: teilP?.quote ?? null, bericht: teilB?.quote ?? null } }),
        status: fehler.length ? 'Fehler' : 'bestanden',
        auswirkung: 'Bei einer Teilfehlstunde in einem Doppelblock zeigt die Tabelle 10 %, während Profil und Bericht die Quote verweigern (null).',
        minimal: { doppelblock: 2, fehlzeitEingetragen: 1, tabelle: teilZ.quote, profil: teilP?.quote ?? null, bericht: teilB?.quote ?? null },
        datei: 'app/src/lib/klassenleitung.ts:352-360, profilBasis', abhilfe: 'zahlen() dieselbe Stundenprüfung wie fehlprofil verwenden lassen; Teilstunden als eigener Status oder Sperre ausweisen.'
      };
    }
  });

  faelle.push({
    id: 'T4-12', gruppe: 'T4', titel: 'Fehlender Nenner: Export zeigt 0 % statt unbekannt',
    fn: () => {
      const k = leitungFixture({ tage: 10, fehl: [] });
      const d = datenFuerFehl(k, [], 0); // ausdrücklich 0 gehaltene Stunden
      const fz = fehlzeitenVon(d as any, 'qa-kurs', 's-101', new Date('2026-11-20T10:00:00Z'));
      const zeilen = zeugnisZeilen(d as any, d.kurse[0], undefined, 'nachname', new Date('2026-11-20T10:00:00Z'));
      const text = zeugnisText(zeilen, 'alle', false);
      const fehler: string[] = [];
      gleich('fehlzeitenVon liefert bei Nenner 0 keinen Prozentwert', fz.quote, null, fehler);
      gleich('Export enthält kein scheinbares 0 %', text.split('\n').find((z) => z.includes('Person101'))?.includes('0 %'), false, fehler);
      return {
        soll: 'Ohne gehaltene Stunden (Nenner 0) ist die Quote unbekannt (null/leer), nicht 0 %',
        ist: JSON.stringify({ basis: fz.basis.gehalten, quote: fz.quote, zeile: zeilen.find((z: any) => z.nachname === 'Person101') }),
        status: fehler.length ? 'Fehler' : 'bestanden',
        auswirkung: 'Die Zeugnisliste/der Export druckt „0 %“, obwohl gar keine Unterrichtsstunden erfasst sind. Das liest sich als bestätigte Nullquote.',
        minimal: { stundenGehalten: 0, fehlzeiten: 0, quoteInExport: fz.quote },
        datei: 'app/src/lib/hilfen.ts:251', abhilfe: 'quote als null/undefined führen, wenn basis.gehalten === 0; Export leer statt 0 % drucken.'
      };
    }
  });

  faelle.push({
    id: 'T4-13', gruppe: 'T4', titel: 'Gemischte Quellen: WebUntis + eigene Erfassung am selben Tag ergeben je nach Ansicht andere Quote',
    fn: () => {
      const kf = leitungFixture({ fehl: [{ id: 101, tagIndex: 2, status: 'E' }], tage: 10 });
      const basisTag = kf.basis[2];
      const zweiterBlock = { ...basisTag, beginn: '09:45', ende: '10:30' };
      kf.basis.push(zweiterBlock);
      kf.gehalten = kf.basis.reduce((n: number, b: any) => n + b.stunden, 0);
      kf.fehl = [
        { ...basisTag, untisId: 101, stunden: 1, status: 'E', quelle: 'untis' },
        { ...zweiterBlock, untisId: 101, stunden: 1, status: 'offen' }
      ];
      const k: any = kf;
      const tabelle = zahlen(k)[0];
      const profil = fehlprofil(k, 101).gesamt;
      const b = bericht(k, 101, kf.abruf)?.gesamt;
      const d = datenFuerFehl(k, kf.fehl);
      const fz = fehlzeitenVon(d as any, 'qa-kurs', 's-101', new Date('2026-11-20T10:00:00Z'));
      const fehler: string[] = [];
      gleich('Tabelle/Profil zählen beide Blöcke: 2/11', [tabelle.fehl, tabelle.quote, profil?.fehl, profil?.quote], [2, 2 / 11, 2, 2 / 11], fehler);
      gleich('fehlzeitenVon/Export zählen nur einen Tag: 1/11', [fz.stunden, fz.quote], [2, 2 / 11], fehler);
      return {
        soll: 'Bei gemischter Erfassung (WebUntis und eigene Erfassung am selben Tag in verschiedenen Stunden) zählen alle Ansichten dieselben Fehlstunden',
        ist: JSON.stringify({ tabelle: [tabelle.fehl, tabelle.quote], profil: [profil?.fehl, profil?.quote], bericht: [b?.fehl, b?.quote], export: [fz.stunden, fz.quote] }),
        status: fehler.length ? 'Fehler' : 'bestanden',
        auswirkung: 'Klassenleitung/Profil/Bericht zeigen 2/11, die Schülerkarte/Zeugnisliste (fehlzeitenVon) 1/11. Die Tages-Dublettenregel verdeckt eine echte zweite Fehlstunde in einem anderen Block.',
        minimal: { tag: basisTag.datum, block1: '08:00 E (WebUntis)', block2: '09:45 offen (eigene Erfassung)' },
        datei: 'app/src/lib/hilfen.ts:246-248', abhilfe: 'Dublette je Block (datum+beginn) statt je Tag behandeln oder Regel für alle Ansichten vereinheitlichen.'
      };
    }
  });

  faelle.push({
    id: 'T4-14', gruppe: 'T4', titel: 'QA-1-Lastprobe: 30 Personen, 600 Blöcke, 1.800 Fehlereignisse',
    fn: () => {
      const gross: any = leitungFixture({
        ids: Array.from({ length: 30 }, (_, i) => 101 + i), tage: 0, fehl: [],
        abruf: '2027-01-26T09:00:00.000Z'
      });
      gross.basis = []; gross.fehl = []; gross.versp = []; gross.gehalten = 600; gross.geplant = 600;
      for (let i = 0; i < 140; i++) {
        const d = new Date(Date.UTC(2026, 8, 7 + i));
        if (d.getUTCDay() % 6 === 0) continue;
        for (let h = 8; h < 14; h++) {
          const uhr = String(h).padStart(2, '0');
          const block = { datum: d.toISOString().slice(0, 10), beginn: `${uhr}:00`, ende: `${uhr}:45`, stunden: 1, fach: 'Englisch' };
          gross.basis.push(block);
          for (const s of gross.schueler) if ((s.untisId + i + h) % 10 === 0) gross.fehl.push({ ...block, untisId: s.untisId, status: 'E' });
        }
      }
      const eindeutig = new Set(gross.fehl.map((f: any) => `${f.untisId}|${f.datum}|${f.beginn}`));
      const fehlerLast: string[] = [];
      gleich('30 Personen, 600 Blöcke', [gross.schueler.length, gross.basis.length], [30, 600], fehlerLast);
      gleich('1.800 unterschiedliche Fehlereignisse', [gross.fehl.length, eindeutig.size], [1800, 1800], fehlerLast);
      const zeiten = zeitenFuer(gross.schueler.map((s: any) => s.untisId));
      const stand = '2027-01-26T09:00:00.000Z';
      const ms: number[] = [];
      let klasse: any;
      let vergleich: any;
      for (let i = 0; i < 12; i++) {
        const t0 = performance.now();
        klasse = klassenstand(gross, zeiten as any, stand);
        vergleich = klassenvergleich(klasse, stand);
        if (i >= 2) ms.push(performance.now() - t0);
      }
      ms.sort((a, b) => a - b);
      const tabelle = zahlen(klasse);
      const prof = fehlprofil(klasse, gross.fehl[0]?.untisId ?? 101).gesamt;
      const fehler: string[] = [...fehlerLast];
      gleich('Tabellenzeilen 30', tabelle.length, 30, fehler);
      gleich('Vergleich 30', vergleich?.anzahl, 30, fehler);
      gleich('Kontrollprofil hat Quote', typeof prof?.quote, 'number', fehler);
      const doppelt = { ...klasse, fehl: [...klasse.fehl, { ...klasse.fehl[0] }] };
      const dq = [zahlen(doppelt)[0].quote, fehlprofil(doppelt, doppelt.fehl[0].untisId).gesamt?.quote ?? null, klassenvergleich(doppelt, stand)?.anzahl ?? null];
      gleich('Dublette: Tabelle nicht scheinpräzise neben gesperrtem Vergleich', dq[0] === null || dq[2] !== null, true, fehler);
      return {
        soll: 'Lastprobe vollständig auswertbar; Kontrollquote, 30 Zeilen, 30 im Vergleich; Dublette nicht scheinpräzise',
        ist: JSON.stringify({ zeilen: tabelle.length, vergleich: vergleich?.anzahl, medianMs: Number(((ms[4] + ms[5]) / 2).toFixed(1)), maxMs: Number(ms[9].toFixed(1)), dublette: dq }),
        status: fehler.length ? 'Fehler' : 'bestanden',
        auswirkung: fehler.length ? 'Die Lastprobe zeigt bei Dublette dasselbe Muster wie QA-04: Tabelle liefert eine Zahl, Profil/Bericht/Vergleich sperren.' : undefined,
        minimal: { personen: 30, bloecke: 600, fehlereignisse: gross.fehl.length, dublette: dq },
        checks: { medianMs: Number(((ms[4] + ms[5]) / 2).toFixed(1)), maxMs: Number(ms[9].toFixed(1)), fehlereignisse: gross.fehl.length, eindeutigeEvents: eindeutig.size },
        datei: 'app/src/lib/klassenleitung.ts, klassenvergleich.ts'
      };
    }
  });

  faelle.push({
    id: 'T4-15', gruppe: 'T4', titel: 'Geheimprüfung: Rechenkern gegen unabhängige UPZ-Referenzdatei (Stichprobe)',
    fn: () => {
      // Unabhängige Nachrechnung der 14 FOS- und 14 OSZ-Referenzwerte aus docs/testfaelle/upz_referenzwerte.json
      const ref = JSON.parse(readFileSync(new URL('../../../docs/testfaelle/upz_referenzwerte.json', import.meta.url), 'utf8'));
      const fehler: string[] = [];
      let fosOk = 0, oszOk = 0;
      for (const s of ref.profile.fos.schueler) {
        // FOS: Referenz enthält Klausur- und SL-Notenpunkte; Mitarbeit liegt als Prozent vor.
        const npAusProzent = (pr: number) => {
          const schl = ref.schluessel.fos;
          let np = 0;
          schl.ab_prozent.forEach((g: number, i: number) => { if (pr >= g - 1e-9) np = schl.notenpunkte[i]; });
          return np;
        };
        const kl = [s.klausur1?.notenpunkte ?? null, s.klausur2?.notenpunkte ?? null];
        const ma = s.mitarbeit_prozent === null || s.mitarbeit_prozent === undefined ? null : npAusProzent(s.mitarbeit_prozent);
        const sl = s.sl_zusammen?.notenpunkte ?? null;
        const refErg = fosErgebnis({ klausuren: kl, mitarbeit: [ma], tests: [sl] });
        if (refErg.gesamt === (s.zeugnis?.zeugnis_notenpunkte ?? null)) fosOk++;
        else fehler.push(`FOS ${s.schueler}: Referenz ${s.zeugnis?.zeugnis_notenpunkte}, eigene Rechnung ${refErg.gesamt}`);
      }
      // OSZ: Prozentwerte aus der Datei direkt in die unabhängige Kette geben.
      for (const s of ref.profile.osz.schueler) {
        const ka = [s.ka1, s.ka2].filter(Boolean).map((x: any) => ({ prozent: x.status === 'ue' ? 0 : x.prozent === null || x.prozent === undefined ? null : x.prozent * 100 }));
        const sl = s.sl_zusammen && s.sl_zusammen.prozent !== null && s.sl_zusammen.prozent !== undefined ? [{ prozent: s.sl_zusammen.prozent * 100 }] : [];
        const maProzent = s.mitarbeit_prozent === null || s.mitarbeit_prozent === undefined ? [] : [s.mitarbeit_prozent * 100];
        const refErg = oszErgebnis({ klausuren: ka, tests: sl, mitarbeit: [], mitarbeitProzent: maProzent });
        if (refErg.note === (s.zeugnis?.zeugnis_note ?? null)) oszOk++;
        else fehler.push(`OSZ ${s.schueler}: Referenz ${s.zeugnis?.zeugnis_note}, eigene Rechnung ${refErg.note}`);
      }
      gleich('14 FOS-Referenzen', fosOk, 14, fehler);
      gleich('14 OSZ-Referenzen', oszOk, 14, fehler);
      return fallAus('Unabhängige Referenzrechnung bestätigt die UPZ-Referenzwerte (14 FOS, 14 OSZ)', { fosOk, oszOk }, fehler, { datei: 'docs/testfaelle/upz_referenzwerte.json' });
    }
  });


  faelle.push({
    id: 'T4-16', gruppe: 'T4', titel: 'DS-09: Fehlzeit der laufenden Doppelstunde zählt vor Stundenende',
    fn: () => {
      const k = leitungFixture({ tage: 1, fehl: [] });
      // datenFuerFehl erwartet passende Kursdaten; wir bauen den Kurs mit echten Terminen.
      const d: any = datenFuerFehl(k, [], 5);
      d.kurse[0].id = 'qa-ds09'; d.kurse[0].untisStunden = ['2026-11-04|08:00|08:45', '2026-11-04|09:00|10:30', '2026-11-04|11:00|12:30'];
      d.einstellungen.untis.halbjahrVon = '2026-08-01'; d.einstellungen.untis.halbjahrBis = '2027-07-31';
      d.fehlzeiten = [{ id: 'f-now', kursId: 'qa-ds09', schuelerId: 's-101', datum: '2026-11-04', stunden: 2, status: 'offen', beginn: '09:00' }];
      const raum = { id: '2026-1', name: '1. Hj', von: '2026-08-01', bis: '2027-01-31', abgeschlossen: '' };
      const vor = fehlzeitenVon(d, 'qa-ds09', 's-101', new Date(2026, 10, 4, 8, 30), raum as any);
      const mitte = fehlzeitenVon(d, 'qa-ds09', 's-101', new Date(2026, 10, 4, 9, 30), raum as any);
      const ende = fehlzeitenVon(d, 'qa-ds09', 's-101', new Date(2026, 10, 4, 10, 30), raum as any);
      const fehler: string[] = [];
      gleich('08:30: noch keine Stunde gehalten, Zähler 0', [vor.basis.gehalten, vor.stunden, vor.quote], [0, 0, 0], fehler);
      gleich('09:30: Englisch vorbei, Mathematik läuft: Zähler 0 (nicht 2), Quote 0', [mitte.basis.gehalten, mitte.stunden, mitte.quote], [1, 0, 0], fehler);
      gleich('10:30: beide Blöcke beendet: 2 von 3', [ende.basis.gehalten, ende.stunden, Math.round(ende.quote * 1000) / 1000], [3, 2, 0.667], fehler);
      return {
        soll: 'Zähler und Nenner verwenden denselben Zeitbezug: 08:30 = 0/0, 09:30 = 0/1, 10:30 = 2/3',
        ist: JSON.stringify({ vor: [vor.basis.gehalten, vor.stunden, vor.quote], mitte: [mitte.basis.gehalten, mitte.stunden, mitte.quote], ende: [ende.basis.gehalten, ende.stunden, ende.quote] }),
        status: fehler.length ? 'Fehler' : 'bestanden',
        ...(fehler.length ? {
          auswirkung: 'Um 09:30 zählt die Fehlzeit einer noch laufenden Doppelstunde (2 Stunden) gegen 1 bereits gehaltene Stunde: der Zähler ist doppelt so hoch wie der Nenner, die Quote springt auf 100 % (gekappt) statt 0 %. Vor der ersten Stunde ist die Quote 0 %, weil gehalten 0 ist und der Zähler trotzdem 2.',
          minimal: { zeit: '2026-11-04 09:30 Europe/Berlin', bloecke: ['08:00–08:45', '09:00–10:30', '11:00–12:30'], fehlzeit: '09:00 offen 2 Std.' },
          vorher: [vor.basis.gehalten, vor.stunden, vor.quote], nachher: [mitte.basis.gehalten, mitte.stunden, mitte.quote],
          datei: 'app/src/lib/hilfen.ts:246-251 (fehlzeitenVon), 224-228 (stundenbasis)', abhilfe: 'Heutige Fehlzeiten nur zählen, wenn der zugehörige Block beendet ist (beginn/ende gegen die Uhrzeit); Zähler und Nenner aus derselben Blockmenge bilden.'
        } : {})
      };
    }
  });

  faelle.push({
    id: 'T4-17', gruppe: 'T4', titel: 'DS-19: stundenGehalten-Fallback zählt heutige Stunden am Morgen zu früh',
    fn: async () => {
      // Echter Importweg (holen + uebernehmen) um 07:30 am 04.11.: erzeugt den gespeicherten Wert 23 selbst.
      const { p, d, kurs } = await morgenImport();
      const mitTerminen = stundenbasis(d, kurs, new Date(2026, 10, 4, 7, 30));
      const ohneTermine = JSON.parse(JSON.stringify(kurs));
      delete ohneTermine.untisStunden;
      const fallback = stundenbasis({ ...d, kurse: [ohneTermine] }, ohneTermine, new Date(2026, 10, 4, 7, 30));
      const fehler: string[] = [];
      gleich('Import um 07:30 berechnet 23 beendete Einheiten (Paket)', p.kurse[0]?.gehalten, 23, fehler);
      gleich('uebernehmen speichert diese 23 als stundenGehalten (nicht selbst gesetzt)', kurs?.stundenGehalten, 23, fehler);
      gleich('mit Terminen um 07:30: 23 gehalten', mitTerminen.gehalten, 23, fehler);
      gleich('ohne Termine (Fallback) um 07:30: gespeicherte 23, nicht 25', fallback.gehalten, 23, fehler);
      return {
        soll: 'E129: Heutige Stunden zählen erst nach ihrem Ende; der Import erzeugt um 07:30 den Wert 23 und der Fallback liefert ihn auch ohne Termine (Altbestände mit 25 siehe docs/MODUL_IMPORT.md)',
        ist: JSON.stringify({ paketGehalten: p.kurse[0]?.gehalten, gespeichert: kurs?.stundenGehalten, mitTerminen, fallback }), status: fehler.length ? 'Fehler' : 'bestanden',
        ...(fehler.length ? {
          auswirkung: 'Bei Kursen ohne aktuelle Termine (ältere Importe, eigene Klassen) liefert der Fallback stundenGehalten den beim Import schon um 07:30 zu hoch gezählten Wert 25 statt 23. Die Quote ist morgens zu niedrig.',
          minimal: { zeit: '2026-11-04 07:30 Europe/Berlin', gehaltenErwartet: 23, paket: p.kurse[0]?.gehalten, gespeichert: kurs?.stundenGehalten },
          vorher: fallback.gehalten, nachher: 23, datei: 'app/src/lib/hilfen.ts (stundenbasis), app/src/lib/untisimport/abruf.ts:271-274 (holen)',
          abhilfe: 'stundenGehalten beim Import nur mit beendeten Blöcken zählen; Fallback bei fehlenden Terminen als unsicher markieren oder tagesaktuell aus Terminen ableiten.'
        } : {})
      };
    }
  });

  faelle.push({
    id: 'T4-18', gruppe: 'T4', titel: 'DS-14: Eigene Fehlzeit einer anderen Stunde verdrängt, eigene Dublette doppelt',
    fn: () => {
      const k = leitungFixture({ tage: 1, fehl: [] });
      const d: any = datenFuerFehl(k, [], 3);
      d.kurse[0].id = 'qa-ds14';
      d.kurse[0].untisStunden = ['2026-11-04|08:00|08:45', '2026-11-04|09:00|10:30'];
      d.einstellungen.untis.halbjahrVon = '2026-08-01'; d.einstellungen.untis.halbjahrBis = '2027-07-31';
      const raum = { id: '2026-1', name: '1. Hj', von: '2026-08-01', bis: '2027-01-31', abgeschlossen: '' };
      const jetzt = new Date(2026, 10, 5, 12, 0);
      d.fehlzeiten = [
        { id: 'u1', kursId: 'qa-ds14', schuelerId: 's-101', datum: '2026-11-04', beginn: '08:00', stunden: 1, status: 'E', quelle: 'untis' },
        { id: 'e1', kursId: 'qa-ds14', schuelerId: 's-101', datum: '2026-11-04', beginn: '09:00', stunden: 2, status: 'offen', quelle: 'eigen' }
      ];
      const misch = fehlzeitenVon(d, 'qa-ds14', 's-101', jetzt, raum as any);
      const d2 = JSON.parse(JSON.stringify(d));
      d2.fehlzeiten = [
        { id: 'e1', kursId: 'qa-ds14', schuelerId: 's-101', datum: '2026-11-04', beginn: '09:00', stunden: 2, status: 'offen', quelle: 'eigen' },
        { id: 'e2', kursId: 'qa-ds14', schuelerId: 's-101', datum: '2026-11-04', beginn: '09:00', stunden: 2, status: 'offen', quelle: 'eigen' }
      ];
      const doppelt = fehlzeitenVon(d2, 'qa-ds14', 's-101', jetzt, raum as any);
      const fehler: string[] = [];
      gleich('Mischfall: WebUntis 1 + eigene 2 = 3 Stunden', [misch.stunden, Math.round(misch.quote * 100) / 100], [3, 1], fehler);
      gleich('Dublette: zwei eigene 2-Std-Einträge zum selben Block ergeben nicht 4', doppelt.stunden === 4, false, fehler);
      return {
        soll: 'DS-14: Eine eigene Fehlzeit in einer anderen Stunde desselben Tages bleibt erhalten (3 Std.); zwei identische eigene Einträge werden nicht doppelt gezählt (2 Std. oder Warnung)',
        ist: JSON.stringify({ misch: [misch.stunden, misch.quote, misch.liste.map((x) => x.id)], doppelt: [doppelt.stunden, doppelt.quote] }),
        status: fehler.length ? 'Fehler' : 'bestanden',
        ...(fehler.length ? {
          auswirkung: 'Im Mischbetrieb verdrängt ein WebUntis-Eintrag jede eigene Fehlzeit desselben Tages, auch in einer anderen Stunde (hier fehlen 2 Stunden). Umgekehrt zählen zwei eigene Einträge zum selben Block doppelt (4 statt 2).',
          minimal: { misch: '08:00 WebUntis 1 Std. + 09:00 eigen 2 Std.', doppelt: 'zweimal 09:00 eigen 2 Std.' },
          datei: 'app/src/lib/hilfen.ts:245-248', abhilfe: 'Dominanz und Dublettenprüfung über datum+beginn statt nur datum; eigene Dubletten zusammenführen oder als Datenproblem sperren.'
        } : {})
      };
    }
  });

  faelle.push({
    id: 'T4-19', gruppe: 'T4', titel: 'OSZ mündlich nur mit Prozentwerten fällt still aus der Note',
    fn: () => {
      const k = leererKurs('OSZ', 'qa-osz-mp');
      k.leistungen = [leistung('m1', 'mitarbeit'), leistung('m2', 'mitarbeit')];
      k.zellen = { 'm1:S': { prozent: 80 }, 'm2:S': { prozent: 60 } };
      const e = rechne(k, 'S');
      const erwartet = oszErgebnis({ klausuren: [], tests: [], mitarbeit: [], mitarbeitProzent: [80, 60] });
      const fehler: string[] = [];
      gleich('mündlich 80 + 60 → 70 %', e.prozent?.mitarbeit, 70, fehler);
      gleich('Referenz 70 %', erwartet.maP, 70, fehler);
      return {
        soll: 'RECHENLOGIK §9.3: Haben alle mündlichen Einträge einen Prozentwert, rechnet L.E.O. mit diesen (80 % und 60 % → 70 %)',
        ist: JSON.stringify({ prozent: e.prozent, mitarbeit: e.mitarbeit, gesamt: e.gesamt, weg: e.weg.slice(0, 2) }),
        status: fehler.length ? 'Fehler' : 'bestanden',
        ...(fehler.length ? {
          auswirkung: 'Eine nur in Prozent (z. B. aus der UPZ oder einer Importdatei) erfasste mündliche Leistung zählt still nicht: mitarbeit und prozent.mitarbeit bleiben null, die Note wird zu gut oder zu schlecht statt mit 70 % mündlich.',
          minimal: { profil: 'OSZ', zellen: { 'm1:S': { prozent: 80 }, 'm2:S': { prozent: 60 } }, ohneWert: true },
          vorher: null, nachher: 70, datei: 'app/src/lib/rechnen.ts:82-88, 316-326 (mitProzent/zellWert)',
          abhilfe: 'Mitprozent auf z?.prozent !== undefined ausdehnen und maP aus zellProzent bilden, auch ohne Wert; Regressionstest mit reinen Prozentwerten und Mischfall.'
        } : {})
      };
    }
  });

  return faelle;
}
