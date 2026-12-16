// QA 2A DeepSeek: ein Befehl fuer offene Risiken und Last.
// Aufruf: TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2a-tests/risiken-last.mts
import { laufeRisiken } from './risiken.mts';
import { laufeLast } from './last.mts';

const risiken = await laufeRisiken();
const last = await laufeLast();
const fehler = risiken.fehl + ((last as any).fehl ?? 0);
console.log(`\nGESAMT: ${fehler === 0 ? 'alle Zusicherungen erfüllt' : fehler + ' verletzte Zusicherungen'}`);
console.log(`ZÄHLUNG: vollimporte=${last.vollimporte} funktionstests=${last.funktionstests} varianten=${last.varianten}`);
process.exitCode = fehler ? 1 : 0;
