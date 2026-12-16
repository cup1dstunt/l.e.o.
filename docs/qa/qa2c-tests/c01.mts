// QA 2C · C01: Ausgangslage. Alle 120 Fälle des Prüfsatzes aus #202 (49b526e)
// werden in temporären Kopien gegen getrennte App-Stände gerechnet: Basis
// 7331d2a (c101231, identischer App-Baum) und der jeweils aktuelle HEAD. Der
// alte Prüfsatz wird nicht eingecheckt oder verändert. Die historischen
// Sollwerte (89 bestanden / 29 Fehler / 2 fachlich offen) gelten für die Basis.
// Auf einem Patch werden behobene Fälle und neue Regressionen getrennt
// ausgewiesen; für den Patch wird keine Fehlerzahl vorgegeben.
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, cpSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { FallSammler } from './fall.mts';

const WURZEL = resolve(import.meta.dirname, '../../..');
const REFERENZ = resolve(import.meta.dirname, 'ergebnisse/c01-referenz.json');
const BASIS_SHA = '7331d2a4f02c83f5194b64b99f18215d274d20b3';

function git(...args: string[]): string {
  try { return execFileSync('git', args, { cwd: WURZEL, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return ''; }
}

export function gitStaende() {
  const vergleichBasis = git('rev-parse', `${BASIS_SHA}^{commit}`) || git('rev-parse', '7331d2a^{commit}');
  return {
    head: git('rev-parse', 'HEAD'),
    headApp: git('rev-parse', 'HEAD:app'),
    basis: git('rev-parse', 'c101231'),
    basisApp: git('rev-parse', 'c101231:app'),
    main: git('rev-parse', 'origin/main'),
    mainApp: git('rev-parse', 'origin/main:app'),
    vergleichBasis,
    vergleichBasisApp: vergleichBasis ? git('rev-parse', `${vergleichBasis}:app`) : '',
    patchZweig: git('rev-parse', 'origin/codex/qa2c-identitaet^{commit}')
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

/** App-Baum eines Commits in eine temporäre Arbeitskopie entpacken. */
function entpackeApp(commit: string, zielBasis: string): string | null {
  if (!commit) return null;
  try {
    const entpackt = mkdtempSync(join(zielBasis, 'stand-'));
    const archiv = execFileSync('git', ['archive', commit, 'app'], { cwd: WURZEL, maxBuffer: 200 * 1024 * 1024 });
    const tar = spawnSync('tar', ['-x', '-C', entpackt], { input: archiv });
    return tar.status === 0 && existsSync(join(entpackt, 'app')) ? join(entpackt, 'app') : null;
  } catch { return null; }
}

const GRUPPEN: Record<string, string[]> = {
  dateiGeburtstag: ['B4-06', 'B4-07', 'B4-08', 'B8-V8'],
  unvollstaendig: ['B5-01', 'B5-02', 'B5-03', 'B5-06', 'B5-08', 'B5-09', 'B5-10', 'B5-16', 'B5-17', 'B5-18', 'B5-19', 'B5-20', 'B5-25', 'B5-26', 'B5-27', 'B5-28', 'B5-29', 'B8-V2', 'B8-V3'],
  reihenfolge: ['B6-01', 'B6-03', 'B6-06', 'B6-07', 'B8-V5'],
  fremdeDefektzeile: ['B8-V7']
};

interface Abweichung { id: string; referenz: string; jetzt: string }

function vergleiche(
  referenz: Record<string, string>,
  basis: Map<string, string>,
  aktuell: Map<string, string>
) {
  const fehlend: Abweichung[] = [];
  const behoben: Abweichung[] = [];
  const neueRegressionen: Abweichung[] = [];
  const weitereAbweichungen: Abweichung[] = [];
  const unveraendertFehler: string[] = [];
  const unveraendertOffen: string[] = [];
  let unveraendertBestanden = 0;
  for (const [id, refStatus] of Object.entries(referenz)) {
    const basisStatus = basis.get(id) ?? 'fehlt';
    const aktuellStatus = aktuell.get(id) ?? 'fehlt';
    if (basisStatus !== refStatus) fehlend.push({ id, referenz: refStatus, jetzt: `Basis: ${basisStatus}` });
    if (aktuellStatus === refStatus) {
      if (refStatus === 'Fehler') unveraendertFehler.push(id);
      else if (refStatus === 'fachlich offen') unveraendertOffen.push(id);
      else if (refStatus === 'bestanden') unveraendertBestanden++;
      continue;
    }
    if ((refStatus === 'Fehler' || refStatus === 'fachlich offen') && aktuellStatus === 'bestanden') {
      behoben.push({ id, referenz: refStatus, jetzt: aktuellStatus });
    } else if (refStatus === 'bestanden') {
      neueRegressionen.push({ id, referenz: refStatus, jetzt: aktuellStatus });
    } else {
      weitereAbweichungen.push({ id, referenz: refStatus, jetzt: aktuellStatus });
    }
  }
  return { fehlend, behoben, neueRegressionen, weitereAbweichungen, unveraendertFehler, unveraendertOffen, unveraendertBestanden };
}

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
    const istBasisStand = !!staende.headApp && staende.headApp === referenz.appBaum;
    const laufAktuell = laufeQa2b(appAktuell, quelle, s.seed, tmpBasis);

    // Basis für den Vergleich: gleicher App-Baum wie c101231 (7331d2a). Läuft HEAD
    // bereits auf der Basis, wird nur einmal gerechnet; sonst separate Arbeitskopie.
    let laufBasis: Qa2bLauf = laufAktuell;
    let basisQuelle = 'HEAD (App-Baum identisch mit c101231/7331d2a)';
    if (!istBasisStand) {
      const basisCommit = staende.vergleichBasis || (staende.mainApp === referenz.appBaum ? staende.main : '');
      const basisPfad = entpackeApp(basisCommit, tmpBasis);
      if (basisPfad) {
        basisQuelle = `${basisCommit}:app (temporär entpackt)`;
        laufBasis = laufeQa2b(basisPfad, quelle, s.seed, tmpBasis);
      } else {
        basisQuelle = `nicht verfügbar (Commit ${basisCommit || '7331d2a'} fehlt)`;
        laufBasis = { ok: false, stand: basisCommit, counts: {}, faelle: [], fehler: 'Basis-App-Baum konnte nicht entpackt werden.' };
      }
    }

    const basisMap = new Map(laufBasis.faelle.map((f) => [f.id, f.status]));
    const aktuellMap = new Map(laufAktuell.faelle.map((f) => [f.id, f.status]));
    const referenzStatus = referenz.status as Record<string, string>;
    const vgl = vergleiche(referenzStatus, basisMap, aktuellMap);
    const diffRefAktuell: Abweichung[] = [];
    for (const [id, refStatus] of Object.entries(referenzStatus)) {
      const jetzt = aktuellMap.get(id) ?? 'fehlt';
      if (jetzt !== refStatus) diffRefAktuell.push({ id, referenz: refStatus, jetzt });
    }

    const basisDatei = join(tmpBasis, 'c01-lauf.json');
    mkdirSync(tmpBasis, { recursive: true });
    writeFileSync(basisDatei, JSON.stringify({
      staende,
      istBasisStand,
      basisQuelle,
      basis: laufBasis,
      aktuell: laufAktuell,
      vergleich: vgl
    }, null, 2));

    await s.fallAsync('C01-01', 'Alle 120 Fälle aus #202 auf Basis 7331d2a und aktuellem Stand, pro Fall verglichen', async () => {
      if (!laufAktuell.ok) {
        return { status: 'blockiert', soll: '120 Fälle laufen vollständig', ist: laufAktuell, auswirkung: 'Unvollständiger Lauf oder Infrastrukturfehler.' };
      }
      if (!laufBasis.ok) {
        return {
          status: 'blockiert', soll: 'Vergleichsgrundlage 7331d2a/c101231 vollständig und wie Referenz',
          ist: { basisQuelle, laufBasis, staende },
          auswirkung: 'Ohne gültigen BasisLauf ist der Vergleich mit dem Patch nicht aussagefähig.'
        };
      }
      const z = laufAktuell.counts;
      const sollZaehler = referenz.counts;
      if (istBasisStand) {
        const zaehlerOk = z.bestanden === sollZaehler.bestanden && z.Fehler === sollZaehler['Fehler'] && z['fachlich offen'] === sollZaehler['fachlich offen'];
        const ok = zaehlerOk && vgl.fehlend.length === 0 && vgl.behoben.length === 0 && vgl.neueRegressionen.length === 0 && vgl.weitereAbweichungen.length === 0;
        return {
          ok,
          soll: 'Basisstand 7331d2a/c101231: 120 Fälle, historische Sollwerte 89 bestanden / 29 Fehler / 2 fachlich offen; jede Fallwertung wie Referenz c101231',
          ist: {
            vergleichsart: 'Basisstand (identisch mit 7331d2a; nur einmal gerechnet)',
            staende, appBaum: staende.headApp, istBasisStand,
            zaehler: z, zaehlerErwartet: sollZaehler,
            fallDifferenzenZurReferenz: vgl.fehlend,
            behoben: vgl.behoben, neueRegressionen: vgl.neueRegressionen, weitereAbweichungen: vgl.weitereAbweichungen,
            dauerMs: laufAktuell.dauerMs, node: process.version, tz: process.env.TZ ?? '', referenzStand: referenz.stand
          },
          gegenprobe: `${sollZaehler.bestanden} bestandene Fälle bleiben unverändert; offene Fälle getrennt gezählt`,
          minimal: vgl.fehlend.slice(0, 3)
        };
      }
      // Patch gegen getrennte Basiskopie: behobene Fälle und neue Regressionen getrennt.
      const basisOk = vgl.fehlend.length === 0;
      const ok = basisOk && vgl.neueRegressionen.length === 0 && vgl.weitereAbweichungen.length === 0;
      return {
        ok,
        soll: 'Basis 7331d2a erfüllt historische Sollwerte; auf dem Patch behobene Fälle und neue Regressionen getrennt ausweisen, keine Fehlerzahl für den Patch vorgeben',
        ist: {
          vergleichsart: 'Patch gegen separate Basiskopie',
          staende, basisQuelle,
          basisAppBaum: staende.vergleichBasisApp || referenz.appBaum,
          patchAppBaum: staende.headApp,
          zaehlerBasis: laufBasis.counts, zaehlerBasisErwartet: sollZaehler, basisWieReferenz: basisOk,
          fallDifferenzenBasisZurReferenz: vgl.fehlend,
          zaehlerPatch: z,
          behoben: vgl.behoben,
          neueRegressionen: vgl.neueRegressionen,
          weitereAbweichungen: vgl.weitereAbweichungen,
          unveraendertFehler: vgl.unveraendertFehler.length,
          unveraendertOffen: vgl.unveraendertOffen,
          unveraendertBestanden: vgl.unveraendertBestanden,
          fallDifferenzenPatchZurReferenz: diffRefAktuell,
          dauerMs: laufAktuell.dauerMs, dauerMsBasis: laufBasis.dauerMs,
          node: process.version, tz: process.env.TZ ?? '', referenzStand: referenz.stand
        },
        gegenprobe: `Basislauf getrennt gegen Referenz geprüft (${vgl.fehlend.length} Abweichungen); Patch nur gegen diese Basis klassifiziert`,
        minimal: vgl.neueRegressionen.slice(0, 3)
      };
    });

    const basisLaufOk = laufBasis.ok && laufBasis.faelle.length === 120;
    const fehlerIdsBasis = laufBasis.faelle.filter((f) => f.status === 'Fehler').map((f) => f.id);
    const offenIdsBasis = laufBasis.faelle.filter((f) => f.status === 'fachlich offen').map((f) => f.id);
    const statusPatch = (id: string) => aktuellMap.get(id) ?? 'fehlt';
    const gruppen: Record<string, any> = {};
    const gesehen = new Set<string>();
    for (const [name, ids] of Object.entries(GRUPPEN)) {
      const behoben = ids.filter((id) => basisMap.get(id) === 'Fehler' && statusPatch(id) === 'bestanden');
      const unveraendert = ids.filter((id) => basisMap.get(id) === 'Fehler' && statusPatch(id) === 'Fehler');
      const sonst = ids.filter((id) => !behoben.includes(id) && !unveraendert.includes(id)).map((id) => ({ id, basis: basisMap.get(id) ?? 'fehlt', patch: statusPatch(id) }));
      gruppen[name] = {
        anzahl: ids.length,
        statusBasis: Object.fromEntries(ids.map((id) => [id, basisMap.get(id) ?? 'fehlt'])),
        alleFehlerBasis: ids.every((id) => basisMap.get(id) === 'Fehler'),
        patch: {
          behoben, unveraendertFehler: unveraendert, sonst,
          status: Object.fromEntries(ids.map((id) => [id, statusPatch(id)]))
        }
      };
      for (const id of ids) gesehen.add(id);
    }
    const ungruppiert = fehlerIdsBasis.filter((id) => !gesehen.has(id));
    const gruppenSumme = Object.values(GRUPPEN).reduce((a, x) => a + x.length, 0);
    const erwartet = { dateiGeburtstag: 4, unvollstaendig: 19, reihenfolge: 5, fremdeDefektzeile: 1 };

    await s.fallAsync('C01-02', 'Die 29 fehlgeschlagenen Prüfungen der Basis nach gemeinsamer Ursache gruppiert', async () => {
      if (!basisLaufOk) return { status: 'blockiert', soll: 'Basislauf 120 Fälle vollständig', ist: { basisQuelle, laufBasis } };
      const basisGruppenOk = fehlerIdsBasis.length === 29 && offenIdsBasis.length === 2 && ungruppiert.length === 0 &&
        gruppenSumme === fehlerIdsBasis.length &&
        Object.entries(erwartet).every(([k, n]) => gruppen[k].anzahl === n && gruppen[k].alleFehlerBasis) &&
        offenIdsBasis.includes('B5-99') && offenIdsBasis.includes('B7-01');
      const patchSonst = Object.values(gruppen).flatMap((g: any) => g.patch.sonst);
      const harteFehler = patchSonst.map((x: any) => `${x.id}: ${x.basis}->${x.patch}`);
      const behobenAlle = Object.fromEntries(Object.entries(gruppen).map(([k, g]: any) => [k, g.patch.behoben]));
      return {
        ok: basisGruppenOk && patchSonst.length === 0,
        soll: istBasisStand
          ? '29 Fehler in 4 Ursachengruppen (4/19/5/1), 2 offen (B5-99, B7-01), keine ungruppierte Abweichung'
          : 'Historische 29 Fehler der Basis in 4 Ursachengruppen (4/19/5/1), 2 offen (B5-99, B7-01); auf dem Patch behobene und unveränderte Fälle je Gruppe getrennt, keine Fehlerzahl vorgegeben',
        ist: {
          basis: { fehler: fehlerIdsBasis.length, offen: offenIdsBasis, gruppen, ungruppiert },
          patch: {
            behobenJeGruppe: behobenAlle,
            unveraendertFehlerJeGruppe: Object.fromEntries(Object.entries(gruppen).map(([k, g]: any) => [k, g.patch.unveraendertFehler])),
            sonst: patchSonst,
            statusPatch: Object.fromEntries(Object.keys(referenzStatus).map((id) => [id, statusPatch(id)]))
          },
          ursachen: {
            dateiGeburtstag: 'stammdaten.ts/stammdatenPruefen + stammdatenAnwenden + bausteine.ts/stammdatenEinlesen: Geburtstagswiderspruch wird als Treffer behandelt bzw. überschrieben; Umlaut-/Bindestrich-Schreibweisen werden nicht erkannt.',
            unvollstaendig: 'datencheck.ts/verlust: unter 3 Zeilen oder unter 25 Prozent keine Warnung; keine Plan-/Terminverlustprüfung; leerer Erstimport setzt vollAbgerufen; Verspätungsverlust nur global gezählt.',
            reihenfolge: 'zusammenfuehren.ts/uebernehmen: Paket trägt keinen Datenstand/Zeitstempel; jede Übernahme ersetzt WebUntis-Fehlzeiten im Fenster.',
            fremdeDefektzeile: 'abruf.ts/getStudents + schuelerids.ts/pruefeSchuelerId prüfen die schulweite Liste; eine defekte fremde Zeile sperrt den ganzen Import (Verfügbarkeit, kein Datenverlust).'
          }
        },
        auswirkung: harteFehler.length ? harteFehler.join('; ') : undefined,
        minimal: patchSonst.slice(0, 3)
      };
    });

    await s.fallAsync('C01-03', 'Offene Fälle B5-99 und B7-01 getrennt von Fehlern geführt', async () => {
      if (!basisLaufOk) return { status: 'blockiert', soll: 'Basislauf 120 Fälle vollständig', ist: { basisQuelle, laufBasis } };
      const basisOffenOk = basisMap.get('B5-99') === 'fachlich offen' && basisMap.get('B7-01') === 'fachlich offen';
      const patchStatus = { 'B5-99': statusPatch('B5-99'), 'B7-01': statusPatch('B7-01') };
      const patchOk = Object.values(patchStatus).every((x) => x === 'fachlich offen' || x === 'bestanden');
      return {
        ok: basisOffenOk && patchOk,
        soll: 'B5-99 (echte Löschung nicht von Kürzung unterscheidbar) und B7-01 (fremde Defektzeile Verfügbarkeit) in der Basis fachlich offen; auf dem Patch weiter offen oder ausdrücklich behoben, nicht als Fehler gezählt',
        ist: {
          basis: { 'B5-99': basisMap.get('B5-99'), 'B7-01': basisMap.get('B7-01'), alleOffen: offenIdsBasis },
          patch: patchStatus
        }
      };
    });

    // Einzelne Ursachengruppen als eigene Fälle für Einzelbefehle
    for (const [i, [name, ids]] of Object.entries(GRUPPEN).entries()) {
      const fallId = `C01-U${Number(i) + 1}`;
      await s.fallAsync(fallId, `Ursachengruppe ${name}: ${ids.length} Fälle`, async () => {
        if (!basisLaufOk) return { status: 'blockiert', soll: 'Basislauf 120 Fälle vollständig', ist: { basisQuelle, laufBasis } };
        const g = gruppen[name];
        return {
          ok: g.alleFehlerBasis && g.patch.sonst.length === 0,
          soll: istBasisStand
            ? 'alle zugehörigen Fälle reproduzieren den Befund auf der Basis als Fehler'
            : 'historische Befälle der Basis reproduziert; auf dem Patch behobene Fälle getrennt von unveränderten Fehlern ausweisen',
          ist: {
            basisStatus: g.statusBasis,
            patchStatus: g.patch.status,
            behoben: g.patch.behoben,
            unveraendertFehler: g.patch.unveraendertFehler,
            sonst: g.patch.sonst
          },
          auswirkung: g.patch.behoben.length
            ? `Auf dem Patch teilweise behoben: ${g.patch.behoben.join(', ')}; übrige Fälle unverändert Fehler.`
            : 'Gemeinsame Ursache; siehe C01-02 für Fundstelle und Zuordnung.',
          gegenprobe: 'positive Gegenprobe jeweils in der Gruppe C02 bis C08'
        };
      });
    }
  } finally {
    rmSync(tmpBasis, { recursive: true, force: true });
  }
}
