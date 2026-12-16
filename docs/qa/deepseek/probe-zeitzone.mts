// QA-1 DeepSeek: Zeitzonen-Probe. Mit TZ=Europe/Berlin und TZ=UTC ausführen und Ausgaben vergleichen.
// Aufruf: TZ=Europe/Berlin node --experimental-strip-types docs/qa/deepseek/probe-zeitzone.mts
//         TZ=UTC node --experimental-strip-types docs/qa/deepseek/probe-zeitzone.mts
import { abgleichArt, tageZurueck } from '../../../app/src/lib/untisauto.ts';
import { klassenstand } from '../../../app/src/lib/klassenzeiten.ts';

const tz = process.env.TZ ?? '(System)';
const voll = '2026-11-25T22:59:00.000Z'; // 23:59 Berlin am 25.11.
const danach = new Date('2026-11-25T23:01:00.000Z'); // 00:01 Berlin am 26.11.
console.log(JSON.stringify({
  tz,
  vollBerlin: new Date(voll).toLocaleString('de-DE', { timeZone: 'Europe/Berlin' }),
  danachBerlin: danach.toLocaleString('de-DE', { timeZone: 'Europe/Berlin' }),
  vollLokal: new Date(voll).toString(),
  danachLokal: danach.toString(),
  abgleichArt: abgleichArt(voll, danach),
  tageZurueck: tageZurueck(28, danach)
}));

const k: any = {
  klasseId: 1, name: 'FOS 26-1', quelle: 'untis', liste: 'export', von: '2026-08-24', bis: '2027-01-29',
  schueler: [{ untisId: 1001, vorname: 'A', nachname: 'A' }],
  fehl: [], versp: [], gehalten: 2, geplant: 2,
  basis: [{ datum: '2026-11-25', beginn: '08:00', ende: '09:30', fach: 'Englisch', stunden: 2 }]
};
const s = klassenstand(k, { 1001: [{ von: '2026-11-01', bis: '2026-11-30' }] } as any, '2026-11-25T23:01:00.000Z', k.schueler);
console.log(JSON.stringify({ tz, klassenstandBis: s.auswertung?.bis, tagHeute: '2026-11-26', erwartetBis: '2026-11-25' }));
