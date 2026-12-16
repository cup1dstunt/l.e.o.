// QA-1 DeepSeek: gemeinsame Prüfhilfen (feste Uhr, kleine Assertions, Ausgabe).
// Die Uhr wird nur in Probes gesetzt und im finally wieder hergestellt.

const ECHTE_ZEIT = Date;
let festeZeit = new ECHTE_ZEIT('2026-11-25T12:00:00+01:00').getTime();

export class TestUhr extends ECHTE_ZEIT {
  constructor(...args: any[]) {
    if (args.length === 0) super(festeZeit);
    else if (args.length === 1) super(args[0]);
    else super(args[0], args[1], args[2] ?? 1, args[3] ?? 0, args[4] ?? 0, args[5] ?? 0, args[6] ?? 0);
  }
  static now() { return festeZeit; }
}

export function uhr(iso: string) {
  const neu = ECHTE_ZEIT.parse(iso);
  if (!Number.isFinite(neu)) throw new Error('Ungültige Uhrzeit: ' + iso);
  festeZeit = neu;
}

export function uhrEin() { (globalThis as any).Date = TestUhr; }
export function uhrAus() { (globalThis as any).Date = ECHTE_ZEIT; }

export interface PruefZeile { name: string; ok: boolean; ist: string; soll: string }
export function pruefer(titel: string) {
  const zeilen: PruefZeile[] = [];
  const gleich = (name: string, ist: unknown, soll: unknown) => {
    const a = JSON.stringify(ist), b = JSON.stringify(soll);
    const ok = a === b;
    zeilen.push({ name, ok, ist: a, soll: b });
    console.log(`${ok ? 'OK  ' : 'ABW '} ${name}${ok ? '' : ` | ist=${a} | soll=${b}`}`);
    return ok;
  };
  const wahr = (name: string, ist: unknown, hinweis = '') =>
    gleich(name + (hinweis ? ' (' + hinweis + ')' : ''), !!ist, true);
  const ende = () => {
    const fehl = zeilen.filter((z) => !z.ok);
    console.log(`\n${titel}: ${zeilen.length - fehl.length} ok, ${fehl.length} Abweichungen`);
    return { titel, zeilen, ok: zeilen.length - fehl.length, fehl: fehl.length };
  };
  return { gleich, wahr, ende, zeilen };
}

export function jsonKurz(x: unknown, max = 400): string {
  const s = JSON.stringify(x);
  return s.length > max ? s.slice(0, max) + '…' : s;
}
