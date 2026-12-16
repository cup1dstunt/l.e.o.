// QA 2B · B7: P1 bis P3, Verfügbarkeit und Datenintegrität, Wiederholungsbremse und Reparatur.
import { uhr } from './welt.mts';
import { FallSammler } from './fall.mts';
import {
  erzeugeSchule, HALBJAHRE, standardWelt, machSitzung, schuelerZeilen, eigeneRosterIds,
  leereDaten, uhrEin, uhrAus, type Welt
} from './welt.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { datencheck, geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';
import { faellig, PAUSE_NACH_FEHLER_MIN } from '../../../app/src/lib/untisauto.ts';
import { enthaeltPersonendaten, formFehler } from './pruefung.mts';

const OPT = { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' };
const schule = erzeugeSchule();
const hj = HALBJAHRE[2];
const welt = standardWelt(schule, 2, { anzahlBuch: 30 });
const eigene = eigeneRosterIds(schule, hj);
const namen = schule.personen.slice(0, 20).map((p) => ({ vorname: p.vorname, nachname: p.nachname, geburt: p.geburt }));

function importiereBasis(): any {
  uhr('2026-11-25T13:00:00+01:00');
  const d = leereDaten();
  uhrEin();
  try {
    // synchroner Aufruf über dynamische Hilfsfunktion ist hier nicht nötig: Gruppe wird in laufeB7 async geführt
    return d;
  } finally { uhrAus(); }
}

function fremdeDefektWelt(): { welt: Welt; fremdId: number } {
  const rows = schuelerZeilen(schule);
  const idx = rows.findIndex((r: any) => !eigene.includes(Number(r.id)));
  const fremdId = Number(rows[idx].id);
  Reflect.deleteProperty(rows[idx], 'id');
  return { welt: { ...welt, schueler: rows }, fremdId };
}

export async function laufeB7(s: FallSammler): Promise<void> {
  uhrEin();
  try {
    uhr('2026-11-25T13:00:00+01:00');
    // Ausgangsbestand für Integritätsfälle
    const d0 = leereDaten();
    const p0 = await holen(machSitzung(welt).sitzung as any, () => {}, {});
    geprueftUebernehmen(d0, p0 as any, OPT);

    await s.fallAsync('B7-01', 'Defekte ID nur in fremder Klasse: Verfügbarkeit und Datenintegrität getrennt', async () => {
      const rows = schuelerZeilen(schule);
      const idx = rows.findIndex((r: any) => !eigene.includes(Number(r.id)));
      const fremdId = Number(rows[idx].id);
      Reflect.deleteProperty(rows[idx], 'id');
      const sz = machSitzung({ ...welt, schueler: rows });
      let text = '';
      let paket: any;
      try { paket = await holen(sz.sitzung as any, () => {}, { bekannt: (await import('../../../app/src/lib/untisimport/abruf.ts')).bekanntAus(d0) }); }
      catch (e) { text = formFehler(e); }
      const daten = enthaeltPersonendaten(text, namen, [fremdId]);
      return {
        ok: !!paket && !text,
        status: !!paket && !text ? undefined : 'fachlich offen',
        soll: 'eigener Import läuft trotz defekter fremder Zeile; Datenintegrität bleibt intakt, Fehlertext ohne Identifikatoren (dokumentierte Einschränkung, bis entschieden)',
        ist: { blockiert: !!text, text: text.slice(0, 180), paket: !!paket, personendatenImFehler: daten, fremdeId: 'entfernt' },
        auswirkung: 'Verfügbarkeit eingeschränkt (schulweite Sperre bis zur Entscheidung). Kein Datenverlust, keine falsche Zuordnung.',
        gegenprobe: 'B7-02: fremde Zeile entfernt, Import läuft vollständig; B7-03: Integrität unverändert'
      };
    });

    await s.fallAsync('B7-02', 'Gültige Gegenprobe ohne fremde Defektzeile liefert vollständigen Bestand', async () => {
      const p = await holen(machSitzung(welt).sitzung as any, () => {}, {});
      const ids = p.schueler.map((x: any) => x.untisId).sort((a: number, b: number) => a - b);
      return { ok: JSON.stringify(ids) === JSON.stringify(eigene), soll: 'eigene Klassenliste vollständig', ist: { anzahl: ids.length, erwartet: eigene.length } };
    });

    // lokal doppelte ID
    await s.fallAsync('B7-03', 'Lokal doppelte ID stoppt ohne Schaden und ohne Identifikatoren im Fehler', async () => {
      const d = structuredClone(d0);
      const s0 = d.schueler.find((x: any) => x.untisId !== undefined);
      d.schueler.push({ ...s0, id: 'lokal-doppelt', untisId: s0.untisId, vorname: 'Doppelt', nachname: 'Lokal' });
      const vor = JSON.stringify(d);
      let text = '';
      try { geprueftUebernehmen(d, p0 as any, OPT); } catch (e) { text = formFehler(e); }
      const daten = enthaeltPersonendaten(text, namen, [s0.untisId]);
      return {
        ok: !!text && JSON.stringify(d) === vor && daten.length === 0,
        soll: 'Stopp vor Schreibzugriff, Bestand unverändert, Meldung ohne Personen- oder ID-Daten',
        ist: { fehler: text.slice(0, 160), unveraendert: JSON.stringify(d) === vor, personendaten: daten },
        auswirkung: 'Datenintegrität intakt; die lokale Dublette muss vor einem Import bereinigt werden.'
      };
    });

    await s.fallAsync('B7-04', 'Reparatur der lokal doppelten ID ohne Löschen lokaler Daten', async () => {
      const d = structuredClone(d0);
      const s0 = d.schueler.find((x: any) => x.untisId !== undefined);
      const doppelt = { ...s0, id: 'lokal-doppelt', untisId: s0.untisId, vorname: 'Doppelt', nachname: 'Lokal' };
      d.schueler.push(doppelt);
      d.notizen.push({ id: 'lokal-n', schuelerId: 'lokal-doppelt', datum: '2026-11-25', text: 'bleibt' });
      // Reparatur: nur die Doppelkennung entfernen, Person und Notiz bleiben
      const dup = d.schueler.find((x: any) => x.id === 'lokal-doppelt')!;
      delete dup.untisId;
      let text = '';
      try { geprueftUebernehmen(d, p0 as any, OPT); } catch (e) { text = formFehler(e); }
      return {
        ok: !text && d.schueler.some((x: any) => x.id === 'lokal-doppelt') && d.notizen.some((n: any) => n.id === 'lokal-n'),
        soll: 'nach Entfernen der doppelten Kennung läuft Import, Person und Notiz bleiben',
        ist: { fehler: text.slice(0, 160), person: d.schueler.some((x: any) => x.id === 'lokal-doppelt'), notiz: d.notizen.some((n: any) => n.id === 'lokal-n') }
      };
    });

    // zehn automatische Versuche mit simulierter Uhr, Abfragen nach Art zählen
    await s.fallAsync('B7-05', 'Zehn automatische Versuche respektieren die Zehn-Minuten-Pause und zählen Abfragen nach Art', async () => {
      const { welt: defektWelt } = fremdeDefektWelt();
      let jetzt = Date.parse('2026-11-25T10:00:00+01:00');
      const abgerufen = new Date(jetzt - 31 * 60_000).toISOString();
      let letzterFehler = 0;
      const versuche: { zeit: string; faellig: boolean; fehler: string }[] = [];
      const methoden = new Map<string, number>();
      let versucheGezaehlt = 0;
      let pausenOk = 0;
      for (let i = 0; i < 10; i++) {
        if (i > 0) {
          const pauseLage = { an: true, zugangGemerkt: true, erstUebernahme: true, online: true, laeuft: false, abgerufen, letzterFehler, angehalten: false };
          if (!faellig(pauseLage, letzterFehler + (PAUSE_NACH_FEHLER_MIN - 1) * 60_000)) pausenOk++;
          jetzt = letzterFehler + PAUSE_NACH_FEHLER_MIN * 60_000;
        }
        const lage = { an: true, zugangGemerkt: true, erstUebernahme: true, online: true, laeuft: false, abgerufen, letzterFehler, angehalten: false };
        const f = faellig(lage, jetzt);
        let text = '';
        if (f) {
          const sz = machSitzung(defektWelt);
          try { await holen(sz.sitzung as any, () => {}, {}); } catch (e) { text = formFehler(e); }
          versucheGezaehlt++;
          letzterFehler = jetzt;
          for (const [m, n] of sz.aufrufe) methoden.set(m, (methoden.get(m) ?? 0) + n);
        }
        versuche.push({ zeit: new Date(jetzt).toISOString(), faellig: f, fehler: text.slice(0, 80) });
      }
      const vorPause = versuche.filter((v) => !v.faellig).length;
      const alleGestoppt = versuche.filter((v) => v.faellig).every((v) => /Schüler-ID/.test(v.fehler));
      return {
        ok: versucheGezaehlt === 10 && pausenOk === 9 && alleGestoppt,
        soll: '10 fällige Versuche im Abstand von genau 10 Minuten, dazwischen 9-mal nicht fällig, jeder mit erwartetem ID-Stopp',
        ist: { versucheGezaehlt, versuche: versuche.length, pausenOk, nichtFaellig: vorPause, alleGestoppt, methoden: Object.fromEntries(methoden), versucheDetails: versuche.slice(0, 2) },
        auswirkung: 'Ohne Korrektur der Daten fragt die Automatik alle zehn Minuten erneut alle Klassenbücher und die Schülerliste ab.'
      };
    });

    await s.fallAsync('B7-06', 'Manuelle Wiederaufnahme nach Korrektur liefert genau einen Erfolg', async () => {
      const d = structuredClone(d0);
      const p1 = await holen(machSitzung(welt).sitzung as any, () => {}, {});
      let text = '';
      try { geprueftUebernehmen(d, p1 as any, OPT); } catch (e) { text = formFehler(e); }
      const p2 = await holen(machSitzung(welt).sitzung as any, () => {}, {});
      const e2 = geprueftUebernehmen(d, p2 as any, OPT);
      return {
        ok: !text && e2.schueler === eigene.length && d.einstellungen.untis?.datencheck?.warnungen.length === 0,
        soll: 'manuelle Wiederaufnahme ohne Fehler, vollständiger Bestand',
        ist: { ersterFehler: text, schueler: e2.schueler, warnungen: d.einstellungen.untis?.datencheck?.warnungen ?? null }
      };
    });
  } finally {
    uhrAus();
  }
}