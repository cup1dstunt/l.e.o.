// QA 2C · C07: Reproduzierbarer minimaler Test für die nächste Korrektur.
// Ein einziger Zielstatus, zwei nacheinander abgerufene Pakete (alt 12:00,
// neu 12:10), neue zuerst und alt danach angewendet. Erwartet: der fachlich
// neuere Status UE bleibt erhalten; das ältere Paket darf ihn nicht zurücksetzen.
// Eigener Aufruf:
//   TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/c07-minimal.mts
// Exit 0 = korrekt (behoben), Exit 1 = Fehler reproduziert.
import { pathToFileURL } from 'node:url';
import { uhr, kleinWelt, kleineBuch, leereDaten, OPT, machSitzung, holeUndUebernimm } from './hilfen.mts';
import type { Welt, BuchZeile } from './welt.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { geprueftUebernehmen } from '../../../app/src/lib/untisimport/datencheck.ts';

const BASIS_CLOCK = '2026-11-13T13:00:00+01:00';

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
  uhr(BASIS_CLOCK);
  const d = leereDaten();
  const r0 = await holeUndUebernimm(kleinWelt(), d, OPT);
  if (r0.holenFehler || r0.uebernahmeFehler) {
    return {
      ok: false,
      soll: 'Grundstand für den minimalen C07-Test anlegen',
      ist: { holenFehler: r0.holenFehler ?? null, uebernahmeFehler: r0.uebernahmeFehler ?? null },
      minimal: 'Baseline fehlgeschlagen',
      reproduktion: 'TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/c07-minimal.mts'
    };
  }
  const paketAlt = await paket(weltMitArt('offen'), '2026-11-13T12:00:00+01:00');
  const paketNeu = await paket(weltMitArt('UE'), '2026-11-13T12:10:00+01:00');
  const dNeuZuerst = structuredClone(d);
  uhr('2026-11-13T13:00:00+01:00');
  geprueftUebernehmen(dNeuZuerst, structuredClone(paketNeu), OPT);
  uhr('2026-11-13T13:01:00+01:00');
  geprueftUebernehmen(dNeuZuerst, structuredClone(paketAlt), OPT);
  const status = statusZiel(dNeuZuerst);
  return {
    ok: status === 'UE',
    soll: `Fachlich neuerer Stand (UE, Abruf 12:10) bleibt erhalten, auch wenn das ältere Paket (offen, Abruf 12:00) danach übernommen wird; betroffenes Feld: fehlzeiten[1001, ${ZIEL.datum} ${ZIEL.beginn}].status`,
    ist: {
      statusNachNeuemDannAltem: status ?? null,
      erwartet: 'UE',
      basisStatus: statusZiel(d) ?? null,
      feld: `fehlzeiten[1001, ${ZIEL.datum} ${ZIEL.beginn}].status`
    },
    minimal: `Paket alt(offen, 12:00) nach Paket neu(UE, 12:10) angewendet -> Status ${status ?? 'fehlt'} statt UE`,
    reproduktion: 'TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/c07-minimal.mts'
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = await minimalC07();
  console.log(JSON.stringify(r, null, 2));
  console.log(r.ok ? 'OK: neuerer Status bleibt erhalten.' : 'FEHLER: älteres Paket setzt neueren Status zurück.');
  process.exitCode = r.ok ? 0 : 1;
}
