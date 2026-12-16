// QA 2C · C07: Reproduzierbarer minimaler Test für die nächste Korrektur.
// Ein einziger Zielstatus, zwei nacheinander abgerufene Pakete (alt 12:00,
// neu 12:10), neue zuerst und alt danach angewendet. Erwartet: das ältere
// Paket wird als Pruefstopp abgewiesen, der neuere Status UE bleibt erhalten,
// und der vollständige Zustand einschließlich der Zeitstempel bleibt gleich.
// Andere Ausnahmen zählen als Fehler.
// Eigener Aufruf:
//   TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/c07-minimal.mts
// Exit 0 = korrekt (behoben), Exit 1 = Fehler reproduziert.
import { pathToFileURL } from 'node:url';
import { uhr, kleinWelt, kleineBuch, leereDaten, OPT, machSitzung, holeUndUebernimm, zustand, fehlerArt } from './hilfen.mts';
import type { Welt, BuchZeile } from './welt.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';

const BASIS_CLOCK = '2026-11-13T13:00:00+01:00';
const VERALTET_ERWARTET = 'Ein neuerer WebUntis-Abgleich wurde bereits übernommen. Der bisherige Stand bleibt erhalten.';

function weltMitArt(art: BuchZeile['art']): Welt {
  const buch = kleineBuch(8).map((z, i): BuchZeile => i === 0 ? { ...z, art } : z);
  return kleinWelt({ buch });
}
const ZIEL_BUCH = kleineBuch(8)[0];
const ZIEL = {
  datum: ZIEL_BUCH.datum,
  beginn: `${String(Math.floor(ZIEL_BUCH.beginn / 100)).padStart(2, '0')}:${String(ZIEL_BUCH.beginn % 100).padStart(2, '0')}`
};
function statusZiel(d: any): string | undefined {
  const s = d.schueler.find((x: any) => x.untisId === 1001);
  const f = d.fehlzeiten.find((x: any) => x.quelle === 'untis' && x.schuelerId === s?.id && x.datum === ZIEL.datum && x.beginn === ZIEL.beginn);
  return f?.status;
}
async function paket(welt: Welt, clock: string): Promise<any> {
  uhr(clock);
  return holen(machSitzung(welt).sitzung as any, () => {}, {});
}

export async function minimalC07(): Promise<{ ok: boolean; soll: string; ist: any; minimal: string; reproduktion: string }> {
  const reproduktion = 'TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/c07-minimal.mts';
  uhr(BASIS_CLOCK);
  const d = leereDaten();
  const r0 = await holeUndUebernimm(kleinWelt(), d, OPT);
  if (r0.holenFehler || r0.uebernahmeFehler) {
    return {
      ok: false,
      soll: 'Grundstand für den minimalen C07-Test anlegen',
      ist: { holenFehler: r0.holenFehler ?? null, uebernahmeFehler: r0.uebernahmeFehler ?? null },
      minimal: 'Baseline fehlgeschlagen',
      reproduktion
    };
  }
  const paketAlt = await paket(weltMitArt('offen'), '2026-11-13T12:00:00+01:00');
  const paketNeu = await paket(weltMitArt('UE'), '2026-11-13T12:10:00+01:00');
  const dNeuZuerst = structuredClone(d);
  uhr('2026-11-13T13:00:00+01:00');
  let neuFehler = '';
  let neuArt: string | null = null;
  try { geprueftUebernehmen(dNeuZuerst, structuredClone(paketNeu), OPT); }
  catch (e) { neuFehler = e instanceof Error ? e.message : String(e); neuArt = fehlerArt(e); }
  const statusNachNeu = statusZiel(dNeuZuerst) ?? null;
  const vor = zustand(dNeuZuerst);
  const abgerufenVor = dNeuZuerst.einstellungen.untis?.abgerufen ?? null;
  const vollAbgerufenVor = dNeuZuerst.einstellungen.untis?.vollAbgerufen ?? null;
  uhr('2026-11-13T13:01:00+01:00');
  let alterFehler: unknown = null;
  let alterText = '';
  let alterArt: string | null = null;
  try { geprueftUebernehmen(dNeuZuerst, structuredClone(paketAlt), OPT); }
  catch (e) { alterFehler = e; alterText = e instanceof Error ? e.message : String(e); alterArt = fehlerArt(e); }
  const pruefstoppErkannt = alterFehler instanceof Pruefstopp;
  const meldungOk = pruefstoppErkannt && alterText === VERALTET_ERWARTET;
  const zustandGleich = zustand(dNeuZuerst) === vor;
  const abgerufenNach = dNeuZuerst.einstellungen.untis?.abgerufen ?? null;
  const vollAbgerufenNach = dNeuZuerst.einstellungen.untis?.vollAbgerufen ?? null;
  const zeitstempelGleich = abgerufenNach === abgerufenVor && vollAbgerufenNach === vollAbgerufenVor;
  const status = statusZiel(dNeuZuerst) ?? null;
  const ok = !neuFehler && statusNachNeu === 'UE' && meldungOk && zustandGleich && zeitstempelGleich && status === 'UE';
  return {
    ok,
    soll: `Paket neu(UE, Abruf 12:10) wird übernommen; Paket alt(offen, Abruf 12:00) wird danach als Pruefstopp mit der Meldung „${VERALTET_ERWARTET}“ abgewiesen. Status UE bleibt, vollständiger Zustand einschließlich abgerufen/vollAbgerufen bleibt gleich.`,
    ist: {
      neuUebernahme: { fehler: neuFehler || null, fehlerArt: neuArt, status: statusNachNeu },
      alterVersuch: {
        gestoppt: !!alterText, pruefstoppErkannt, fehler: alterText || null, fehlerArt: alterArt,
        meldungOk, zustandGleich, zeitstempelGleich,
        vorAbgerufen: abgerufenVor, nachAbgerufen: abgerufenNach,
        vorVollAbgerufen: vollAbgerufenVor, nachVollAbgerufen: vollAbgerufenNach
      },
      statusNachNeuemDannAltem: status,
      erwartet: 'UE',
      basisStatus: statusZiel(d) ?? null,
      feld: `fehlzeiten[1001, ${ZIEL.datum} ${ZIEL.beginn}].status`
    },
    minimal: ok
      ? `Paket alt(offen, 12:00) nach Paket neu(UE, 12:10) wurde als Pruefstopp abgewiesen; Status UE und Zeitstempel unverändert.`
      : `Paket alt(offen, 12:00) nach Paket neu(UE, 12:10): gestoppt=${!!alterText}, Status ${status ?? 'fehlt'} statt UE, Zustand gleich=${zustandGleich}.`,
    reproduktion
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = await minimalC07();
  console.log(JSON.stringify(r, null, 2));
  console.log(r.ok ? 'OK: älteres Paket wird als Pruefstopp abgewiesen, Zustand und Zeitstempel bleiben gleich.' : 'FEHLER: älteres Paket setzt neueren Status zurück oder wird nicht als Pruefstopp abgewiesen.');
  process.exitCode = r.ok ? 0 : 1;
}
