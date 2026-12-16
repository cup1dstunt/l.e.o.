// QA 2F: gemeinsame Fallverwaltung. Jeder Fall traegt ID, Methode, Soll, Ist,
// Status und einen direkt wiederholbaren Befehl. Keine Rohprotokolle im Repo.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export type Status = 'bestanden' | 'Fehler' | 'fachlich offen' | 'blockiert' | 'nicht ausführbar';

export interface FallErgebnis {
  id: string;
  gruppe: string;
  methode: 'funktion' | 'transport' | 'browser' | 'altpruefung';
  stand: string;
  seed: number;
  titel: string;
  soll: string;
  ist: string;
  status: Status;
  reproduktion: string;
  auswirkung?: string;
  gegenprobe?: string;
  minimal?: string;
  minimalBeispiel?: string;
  origStatus?: string;
}

export interface FallRueckgabe {
  ok?: boolean;
  status?: Status;
  soll: unknown;
  ist: unknown;
  auswirkung?: string;
  gegenprobe?: string;
  minimal?: string;
  minimalBeispiel?: string;
  origStatus?: string;
}

const kurz = (x: unknown, max = 1800) => {
  let s: string;
  try { s = typeof x === 'string' ? x : JSON.stringify(x); } catch { s = String(x); }
  if (s === undefined) s = String(x);
  return s.length > max ? s.slice(0, max) + '...' : s;
};

export class FallSammler {
  readonly ergebnisse: FallErgebnis[] = [];
  readonly gesehen = new Set<string>();
  readonly gruppe: string;
  readonly stand: string;
  readonly seed: number;
  readonly jsonPfad?: string;
  private readonly nurFall?: string;
  private readonly still: boolean;
  private readonly befehlBasis: string;

  constructor(gruppe: string, stand: string, seed: number, opt: { nurFall?: string; jsonPfad?: string; still?: boolean; befehlBasis?: string } = {}) {
    this.gruppe = gruppe; this.stand = stand; this.seed = seed;
    this.nurFall = opt.nurFall; this.jsonPfad = opt.jsonPfad; this.still = opt.still ?? false;
    this.befehlBasis = opt.befehlBasis ?? 'docs/qa/qa2f-tests/einstieg.mts';
    if (this.jsonPfad) { mkdirSync(dirname(this.jsonPfad), { recursive: true }); writeFileSync(this.jsonPfad, ''); }
  }

  passt(id: string): boolean { return !this.nurFall || this.nurFall === id; }

  fall(id: string, methode: FallErgebnis['methode'], titel: string, fn: () => FallRueckgabe): void {
    if (!this.passt(id)) return;
    this.gesehen.add(id);
    let r: FallRueckgabe;
    try { r = fn(); } catch (e) { this.ausnahme(id, methode, titel, e); return; }
    this.ablegen(id, methode, titel, r);
  }

  async fallAsync(id: string, methode: FallErgebnis['methode'], titel: string, fn: () => Promise<FallRueckgabe>): Promise<void> {
    if (!this.passt(id)) return;
    this.gesehen.add(id);
    let r: FallRueckgabe;
    try { r = await fn(); } catch (e) { this.ausnahme(id, methode, titel, e); return; }
    this.ablegen(id, methode, titel, r);
  }

  private ausnahme(id: string, methode: FallErgebnis['methode'], titel: string, e: unknown): void {
    const text = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    const stack = e instanceof Error ? (e.stack ?? '').split('\n').slice(1, 4).join(' | ') : '';
    this.ablegenRaw({
      id, gruppe: this.gruppe, methode, stand: this.stand, seed: this.seed, titel,
      soll: 'Fall läuft ohne unerwartete Ausnahme durch',
      ist: 'unerwartete Ausnahme: ' + text,
      status: 'Fehler', reproduktion: this.befehl(id),
      auswirkung: 'Testfehler oder unerwarteter Produktabbruch; nicht als erwarteter Stopp gewertet.',
      minimalBeispiel: text + (stack ? ' @ ' + stack : '')
    });
  }

  private ablegen(id: string, methode: FallErgebnis['methode'], titel: string, r: FallRueckgabe): void {
    const status: Status = r.status ?? (r.ok ? 'bestanden' : 'Fehler');
    this.ablegenRaw({
      id, gruppe: this.gruppe, methode, stand: this.stand, seed: this.seed, titel,
      soll: kurz(r.soll), ist: kurz(r.ist), status, reproduktion: this.befehl(id),
      ...(r.auswirkung ? { auswirkung: r.auswirkung } : {}),
      ...(r.gegenprobe ? { gegenprobe: r.gegenprobe } : {}),
      ...(r.minimal ? { minimal: r.minimal } : {}),
      ...(r.minimalBeispiel ? { minimal: r.minimalBeispiel } : {}),
      ...(r.origStatus ? { origStatus: r.origStatus } : {})
    });
  }

  private ablegenRaw(erg: FallErgebnis): void {
    this.ergebnisse.push(erg);
    if (this.jsonPfad) appendFileSync(this.jsonPfad, JSON.stringify(erg) + '\n');
    if (!this.still) {
      const zeichen = erg.status === 'bestanden' ? 'OK      ' : erg.status === 'Fehler' ? 'FEHLER  ' : erg.status === 'fachlich offen' ? 'OFFEN   ' : erg.status === 'blockiert' ? 'BLOCK   ' : 'N/A     ';
      console.log(`${zeichen}[${erg.id}] ${erg.titel}${erg.status === 'bestanden' ? '' : ` | soll=${erg.soll.slice(0, 120)} | ist=${erg.ist.slice(0, 240)}`}`);
    }
  }

  private befehl(id: string): string {
    return `TZ=Europe/Berlin node --experimental-strip-types ${this.befehlBasis} --gruppe ${this.gruppe} --fall ${id} --seed ${this.seed}`;
  }

  zusammenfassung() {
    const z: Record<Status, number> = { bestanden: 0, Fehler: 0, 'fachlich offen': 0, blockiert: 0, 'nicht ausführbar': 0 };
    for (const e of this.ergebnisse) z[e.status]++;
    return z;
  }
}
