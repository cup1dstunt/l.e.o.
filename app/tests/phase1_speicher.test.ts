// Regressionstests Phase 1 · Hermes: beschädigte Sicherung (D-07). Erfundene Daten. Aufruf: npm test
import { dateiOeffnen } from '../src/lib/sicherung.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// ---------- D-07: beschädigte Sicherung ----------
{
  const kaputt = { format: 'leo-sicherung', v: 2, erstellt: '2026-12-17T08:00:00.000Z', geheim: 'AAAA', iv: 'AAAA' } as any;
  let ergebnis: unknown;
  try { ergebnis = await dateiOeffnen(kaputt, undefined, 'irgendein-passwort'); } catch (e) { ergebnis = `Ausnahme: ${(e as Error).message}`; }
  gleich('D-07 fehlender Tresor wird sauber abgelehnt', ergebnis, null);
}


console.log(`Phase 1 Sicherung: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
