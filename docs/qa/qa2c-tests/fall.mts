// QA 2C: gemeinsame Fallverwaltung, Statuswerte und maschinenlesbare Ausgabe.
// Ein Fall hat ID, Stand, Soll, Ist, Status und einen direkt wiederholbaren Befehl.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export type Status = 'bestanden' | 'Fehler' | 'fachlich offen' | 'blockiert';

export interface FallErgebnis {
  id: string;
  gruppe: string;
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
}

export interface FallRueckgabe {
  ok?: boolean;
  status?: Status;
  soll: unknown;
  ist: unknown;
  auswirkung?: string;
  gegenprobe?: string;
  minimal?: string;
}

const kurz = (x: unknown, max = 2200) => {
  let s: string;
  try { s = typeof x === 'string' ? x : JSON.stringify(x); } catch { s = String(x); }
  if (s === undefined) s = String(x);
  return s.length > max ? s.slice(0, max) + '...' : s;
};

export class FallSammler {
  readonly ergebnisse: FallErgebnis[] = [];
  readonly gruppe: string;
  readonly stand: string;
  readonly seed: number;
  readonly jsonPfad?: string;
  private readonly nurFall?: string;
  private readonly still: boolean;
  gesehen = new Set<string>();

  constructor(
    gruppe: string,
    stand: string,
    seed: number,
    opt: { nurFall?: string; jsonPfad?: string; still?: boolean } = {}
  ) {
    this.gruppe = gruppe;
    this.stand = stand;
    this.seed = seed;
    this.nurFall = opt.nurFall;
    this.jsonPfad = opt.jsonPfad;
    this.still = opt.still ?? false;
    if (this.jsonPfad) {
      mkdirSync(dirname(this.jsonPfad), { recursive: true });
      writeFileSync(this.jsonPfad, '');
    }
  }

  passt(id: string): boolean {
    return !this.nurFall || this.nurFall === id;
  }

  fall(id: string, titel: string, fn: () => FallRueckgabe): void {
    if (!this.passt(id)) return;
    this.gesehen.add(id);
    let r: FallRueckgabe;
    try {
      r = fn();
    } catch (e) {
      this.ausnahme(id, titel, e);
      return;
    }
    this.ablegen(id, titel, r);
  }

  async fallAsync(id: string, titel: string, fn: () => Promise<FallRueckgabe>): Promise<void> {
    if (!this.passt(id)) return;
    this.gesehen.add(id);
    let r: FallRueckgabe;
    try {
      r = await fn();
    } catch (e) {
      this.ausnahme(id, titel, e);
      return;
    }
    this.ablegen(id, titel, r);
  }

  private ausnahme(id: string, titel: string, e: unknown): void {
    // Unerwartete Ausnahmen sind Testfehler, keine Produktbefunde und nie ein Erfolg.
    const text = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    const stack = e instanceof Error ? (e.stack ?? '').split('\n').slice(1, 4).join(' | ') : '';
    this.ablegenRaw({
      id, gruppe: this.gruppe, stand: this.stand, seed: this.seed, titel,
      soll: 'Fall läuft ohne unerwartete Ausnahme durch',
      ist: 'unerwartete Ausnahme: ' + text,
      status: 'Fehler',
      reproduktion: this.befehl(id),
      auswirkung: 'Testfehler oder unerwarteter Produktabbruch; nicht als fachlicher Stopp gewertet.',
      minimal: text + (stack ? ' @ ' + stack : '')
    });
  }

  private ablegen(id: string, titel: string, r: FallRueckgabe): void {
    const status: Status = r.status ?? (r.ok ? 'bestanden' : 'Fehler');
    this.ablegenRaw({
      id, gruppe: this.gruppe, stand: this.stand, seed: this.seed, titel,
      soll: kurz(r.soll), ist: kurz(r.ist), status, reproduktion: this.befehl(id),
      ...(r.auswirkung ? { auswirkung: r.auswirkung } : {}),
      ...(r.gegenprobe ? { gegenprobe: r.gegenprobe } : {}),
      ...(r.minimal ? { minimal: r.minimal } : {})
    });
  }

  private ablegenRaw(erg: FallErgebnis): void {
    this.ergebnisse.push(erg);
    if (this.jsonPfad) appendFileSync(this.jsonPfad, JSON.stringify(erg) + '\n');
    if (!this.still) {
      const zeichen = erg.status === 'bestanden' ? 'OK     ' : erg.status === 'Fehler' ? 'FEHLER ' : erg.status === 'fachlich offen' ? 'OFFEN  ' : 'BLOCK  ';
      console.log(`${zeichen} [${erg.id}] ${erg.titel}${erg.status === 'bestanden' ? '' : ` | soll=${erg.soll} | ist=${erg.ist}`}`);
    }
  }

  private befehl(id: string): string {
    return `TZ=Europe/Berlin node --experimental-strip-types docs/qa/qa2c-tests/einstieg.mts --gruppe ${this.gruppe} --fall ${id} --seed ${this.seed}`;
  }

  zusammenfassung() {
    const z = { bestanden: 0, Fehler: 0, 'fachlich offen': 0, blockiert: 0 } as Record<Status, number>;
    for (const e of this.ergebnisse) z[e.status]++;
    return z;
  }
}
