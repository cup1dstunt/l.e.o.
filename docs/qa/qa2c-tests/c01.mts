// QA 2C · C01: Ausgangslage. Alle 120 Fälle des Prüfsatzes aus #202 (49b526e)
// werden in temporären Kopien gegen den aktuellen App-Stand gerechnet und
// mit c101231 verglichen. Der alte Prüfsatz wird nicht eingecheckt oder verändert.
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, cpSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { FallSammler } from './fall.mts';

const WURZEL = resolve(import.meta.dirname, '../../..');
const REFERENZ = resolve(import.meta.dirname, 'ergebnisse/c01-referenz.json');

function git(...args: string[]): string {
  try { return execFileSync('git', args, { cwd: WURZEL, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return ''; }
}

export function gitStaende() {
  return {
    head: git('rev-parse', 'HEAD'),
    headApp: git('rev-parse', 'HEAD:app'),
    basis: git('rev-parse', 'c101231'),
    basisApp: git('rev-parse', 'c101231:app'),
    main: git('rev-parse', 'origin/main'),
    mainApp: git('rev-parse', 'origin/main:app')
  };
}

interface Qa2bLauf {
  ok: boolean;
  stand: string;
  counts: Record<string, number>;
  faelle: { id: string; status: string; titel: string }[];
  fehler?: string;
  dauerMs?: number;
  logEnde?: string;
}

function laufeQa2b(appPfad: string, quellePfad: string, seed: number, basisTmp: string): Qa2bLauf {
  const tmp = mkdtempSync(join(basisTmp, 'qa2b-'));
  try {
    const ziel = join(tmp, 'docs/qa/qa2b-tests');
    mkdirSync(join(tmp, 'docs/qa'), { recursive: true });
    cpSync(quellePfad, ziel, { recursive: true });
    symlinkSync(resolve(appPfad), join(tmp, 'app'), 'dir');
    const jsonBasis = join(tmp, 'faelle.jsonl');
    const summaryPfad = join(tmp, 'summary.json');
    const t0 = performance.now();
    const r = spawnSync(process.execPath, [
      '--experimental-strip-types', join(ziel, 'einstieg.mts'),
      '--gruppe', 'alle', '--seed', String(seed),
      '--json', jsonBasis, '--summary', summaryPfad
    ], { cwd: tmp, env: { ...process.env, TZ: 'Europe/Berlin' }, encoding: 'utf8', timeout: 180000 });
    const dauerMs = Math.round(performance.now() - t0);
    if (!existsSync(summaryPfad)) {
      return { ok: false, stand: '', counts: {}, faelle: [], fehler: `Kein Prüfergebnis (Exit ${r.status}): ${(r.stderr || r.stdout || '').slice(-400)}`, dauerMs };
    }
    const s = JSON.parse(readFileSync(summaryPfad, 'utf8'));
    const faelle = (s.faelle ?? []).map((f: any) => ({ id: f.id, status: f.status, titel: f.titel }));
    if (faelle.length !== 120) {
      return { ok: false, stand: s.stand ?? '', counts: s.counts ?? {}, faelle, fehler: `Unvollständiger Lauf: ${faelle.length} statt 120 Fälle`, dauerMs };
    }
    return { ok: true, stand: s.stand ?? '', counts: s.counts ?? {}, faelle, dauerMs, logEnde: (r.stdout ?? '').split('\n').slice(-3).join(' | ') };
  } catch (e) {
    return { ok: false, stand: '', counts: {}, faelle: [], fehler: e instanceof Error ? e.message : String(e) };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

const GRUPPEN: Record<string, string[]> = {
  dateiGeburtstag: ['B4-06', 'B4-07', 'B4-08', 'B8-V8'],
  unvollstaendig: ['B5-01', 'B5-02', 'B5-03', 'B5-06', 'B5-08', 'B5-09', 'B5-10', 'B5-16', 'B5-17', 'B5-18', 'B5-19', 'B5-20', 'B5-25', 'B5-26', 'B5-27', 'B5-28', 'B5-29', 'B8-V2', 'B8-V3'],
  reihenfolge: ['B6-01', 'B6-03', 'B6-06', 'B6-07', 'B8-V5'],
  fremdeDefektzeile: ['B8-V7']
};

export async function laufeC01(s: FallSammler): Promise<void> {
  const quelle = process.env.QA2B_QUELLE && existsSync(process.env.QA2B_QUELLE)
    ? resolve(process.env.QA2B_QUELLE)
    : resolve(WURZEL, 'docs/qa/qa2b-tests');
  if (!existsSync(join(quelle, 'einstieg.mts'))) {
    s.fall('C01-01', 'Ausgangslage 120 Fälle aus #202', () => ({
      status: 'blockiert',
      soll: 'Prüfsatz aus #202 lokal bereitstellen (QA2B_QUELLE oder docs/qa/qa2b-tests)',
      ist: { quelle, hinweis: 'Der alte Prüfsatz fehlt. QA2B_QUELLE auf eine lokale Kopie von docs/qa/qa2b-tests (49b526e) setzen.' },
      auswirkung: 'Unvollständiger Lauf; C01 nicht aussagefähig.'
    }));
    return;
  }

  const staende = gitStaende();
  const tmpBasis = mkdtempSync(join(tmpdir(), 'qa2c-c01-'));
  try {
    const referenz = JSON.parse(readFileSync(REFERENZ, 'utf8'));
    const appAktuell = resolve(WURZEL, 'app');
    const laufAktuell = laufeQa2b(appAktuell, quelle, s.seed, tmpBasis);

    // Zweiter Vergleichsstand: aktuelles main, nur rechnen wenn der App-Baum abweicht.
    let mainAppPfad = appAktuell;
    const mainAbweichend = !!staende.mainApp && !!staende.headApp && staende.mainApp !== staende.headApp;
    if (mainAbweichend && staende.main) {
      const entpackt = mkdtempSync(join(tmpBasis, 'main-'));
      try {
        const archiv = execFileSync('git', ['archive', 'origin/main', 'app'], { cwd: WURZEL, maxBuffer: 200 * 1024 * 1024 });
        const tar = spawnSync('tar', ['-x', '-C', entpackt], { input: archiv });
        if (tar.status === 0 && existsSync(join(entpackt, 'app'))) mainAppPfad = join(entpackt, 'app');
      } catch { /* zweiter Stand optional; Header nennt Grund */ }
    }
    const laufMain = mainAbweichend && mainAppPfad !== appAktuell
      ? laufeQa2b(mainAppPfad, quelle, s.seed, tmpBasis)
      : laufAktuell;

    const basisDatei = join(tmpBasis, 'c01-lauf.json');
    mkdirSync(tmpBasis, { recursive: true });
    writeFileSync(basisDatei, JSON.stringify({ staende, aktuell: laufAktuell, main: laufMain }, null, 2));

    await s.fallAsync('C01-01', 'Alle 120 Fälle aus #202 auf c101231/main, pro Fall verglichen', async () => {
      if (!laufAktuell.ok) {
        return { status: 'blockiert', soll: '120 Fälle laufen vollständig', ist: laufAktuell, auswirkung: 'Unvollständiger Lauf oder Infrastrukturfehler.' };
      }
      const z = laufAktuell.counts;
      const mapping = new Map(laufAktuell.faelle.map((f) => [f.id, f.status]));
      const diffRef: { id: string; referenz: string; jetzt: string }[] = [];
      for (const [id, status] of Object.entries(referenz.status as Record<string, string>)) {
        if (mapping.get(id) !== status) diffRef.push({ id, referenz: status, jetzt: mapping.get(id) ?? 'fehlt' });
      }
      const istBasisStand = !!staende.headApp && staende.headApp === referenz.appBaum;
      const sollZaehler = referenz.counts;
      const zaehlerOk = istBasisStand
        ? z.bestanden === sollZaehler.bestanden && z.Fehler === sollZaehler['Fehler'] && z['fachlich offen'] === sollZaehler['fachlich offen']
        : true;
      const mainVergleich = mainAbweichend
        ? {
            appBaumGleich: false,
            abweichungen: laufMain.ok ? laufMain.faelle.filter((f) => f.status !== mapping.get(f.id)).map((f) => ({ id: f.id, aktuell: mapping.get(f.id), main: f.status })) : 'main-Lauf unvollständig',
            mainCounts: laufMain.counts
          }
        : { appBaumGleich: true, hinweis: 'Identischer App-Baum in HEAD, c101231 und origin/main; nur einmal gerechnet.' };
      return {
        ok: zaehlerOk && diffRef.length === 0 && (!mainAbweichend || laufMain.ok),
        soll: istBasisStand
          ? '120 Fälle, 89 bestanden, 29 Fehler, 2 fachlich offen; jede Fallwertung wie Referenz c101231'
          : '120 Fälle vollständig, keine Regression gegenüber Referenz c101231',
        ist: {
          staende, appBaum: staende.headApp, istBasisStand,
          zaehler: z, zaehlerErwartet: sollZaehler, fallDifferenzenZurReferenz: diffRef,
          mainVergleich, dauerMs: laufAktuell.dauerMs, node: process.version, tz: process.env.TZ ?? '',
          referenzStand: referenz.stand
        },
        gegenprobe: `${sollZaehler.bestanden} bestandene Fälle bleiben unverändert; offene Fälle getrennt gezählt`,
        minimal: diffRef.slice(0, 3)
      };
    });

    await s.fallAsync('C01-02', 'Die 29 fehlgeschlagenen Prüfungen nach gemeinsamer Ursache gruppiert', async () => {
      if (!laufAktuell.ok) {
        return { status: 'blockiert', soll: '120 Fälle vollständig', ist: laufAktuell, auswirkung: 'Grundlage für Gruppierung fehlt.' };
      }
      const status = new Map(laufAktuell.faelle.map((f) => [f.id, f.status]));
      const fehlerIds = laufAktuell.faelle.filter((f) => f.status === 'Fehler').map((f) => f.id);
      const offenIds = laufAktuell.faelle.filter((f) => f.status === 'fachlich offen').map((f) => f.id);
      const gruppen: Record<string, any> = {};
      const gesehen = new Set<string>();
      for (const [name, ids] of Object.entries(GRUPPEN)) {
        gruppen[name] = {
          anzahl: ids.length,
          status: Object.fromEntries(ids.map((id) => [id, status.get(id) ?? 'fehlt'])),
          alleFehler: ids.every((id) => status.get(id) === 'Fehler')
        };
        for (const id of ids) gesehen.add(id);
      }
      const ungruppiert = fehlerIds.filter((id) => !gesehen.has(id));
      const gruppenSumme = Object.values(GRUPPEN).reduce((a, x) => a + x.length, 0);
      const erwartet = { dateiGeburtstag: 4, unvollstaendig: 19, reihenfolge: 5, fremdeDefektzeile: 1 };
      const ok = fehlerIds.length === 29 && offenIds.length === 2 && ungruppiert.length === 0 &&
        gruppenSumme === fehlerIds.length &&
        Object.entries(erwartet).every(([k, n]) => gruppen[k].anzahl === n && gruppen[k].alleFehler) &&
        offenIds.includes('B5-99') && offenIds.includes('B7-01');
      return {
        ok,
        soll: '29 Fehler in 4 Ursachengruppen (4/19/5/1), 2 offen (B5-99, B7-01), keine ungruppierte Abweichung',
        ist: {
          fehler: fehlerIds.length, offen: offenIds, gruppen, ungruppiert,
          ursachen: {
            dateiGeburtstag: 'stammdaten.ts/findeSchueler + stammdatenAnwenden + bausteine.ts/stammdatenEinlesen: Geburtstagswiderspruch wird als Treffer behandelt bzw. überschrieben; Umlaut-/Bindestrich-Schreibweisen werden nicht erkannt.',
            unvollstaendig: 'datencheck.ts/verlust: unter 3 Zeilen oder unter 25 Prozent keine Warnung; keine Plan-/Terminverlustprüfung; leerer Erstimport setzt vollAbgerufen; Verspätungsverlust nur global gezählt.',
            reihenfolge: 'zusammenfuehren.ts/uebernehmen: Paket trägt keinen Datenstand/Zeitstempel; jede Übernahme ersetzt WebUntis-Fehlzeiten im Fenster.',
            fremdeDefektzeile: 'abruf.ts/getStudents + schuelerids.ts/pruefeSchuelerId prüfen die schulweite Liste; eine defekte fremde Zeile sperrt den ganzen Import (Verfügbarkeit, kein Datenverlust).'
          }
        },
        minimal: { ungruppiert: ungruppiert.slice(0, 3) }
      };
    });

    await s.fallAsync('C01-03', 'Offene Fälle B5-99 und B7-01 getrennt von Fehlern geführt', async () => {
      if (!laufAktuell.ok) return { status: 'blockiert', soll: '120 Fälle vollständig', ist: laufAktuell };
      const status = new Map(laufAktuell.faelle.map((f) => [f.id, f.status]));
      const ok = status.get('B5-99') === 'fachlich offen' && status.get('B7-01') === 'fachlich offen';
      return {
        ok,
        soll: 'B5-99 (echte Löschung nicht von Kürzung unterscheidbar) und B7-01 (fremde Defektzeile Verfügbarkeit) bleiben fachlich offen',
        ist: { 'B5-99': status.get('B5-99'), 'B7-01': status.get('B7-01'), alleOffen: laufAktuell.faelle.filter((f) => f.status === 'fachlich offen').map((f) => f.id) }
      };
    });

    // Einzelne Ursachengruppen als eigene Fälle für Einzelbefehle
    for (const [i, [name, ids]] of Object.entries(GRUPPEN).entries()) {
      const fallId = `C01-U${Number(i) + 1}`;
      await s.fallAsync(fallId, `Ursachengruppe ${name}: ${ids.length} Fälle`, async () => {
        if (!laufAktuell.ok) return { status: 'blockiert', soll: '120 Fälle vollständig', ist: laufAktuell };
        const status = new Map(laufAktuell.faelle.map((f) => [f.id, f.status]));
        const ist = Object.fromEntries(ids.map((id) => [id, status.get(id) ?? 'fehlt']));
        const alle = ids.every((id) => status.get(id) === 'Fehler');
        return {
          ok: alle,
          soll: 'alle zugehörigen Fälle reproduzieren den Befund als Fehler',
          ist,
          auswirkung: 'Gemeinsame Ursache; siehe C01-02 für Fundstelle und Zuordnung.',
          gegenprobe: 'positive Gegenprobe jeweils in der Gruppe C02 bis C08'
        };
      });
    }
  } finally {
    rmSync(tmpBasis, { recursive: true, force: true });
  }
}
