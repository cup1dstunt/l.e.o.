// Die Rückdatei enthält weder die Aktivitätsinhalte noch Verknüpfungen zu Personendaten.
// Der Abgleich erfolgt gegen das von der Lehrkraft gewählte Stundenblatt.
import { ablaufLesen } from './ablauf.ts';
import type { Lernstoff } from './typen.ts';
import type { Stunde } from './stundendatei.ts';

type Plan = Pick<Stunde, 'thema' | 'phasen'>;
type Blatt = Pick<Lernstoff, 'text' | 'ablauf' | 'stand'>;
const MAX_BYTES = 128 * 1024;
type Ergebnis = { ok: false; fehler: string } | { ok: true; erledigt: string[]; offen: string[]; stand: string };

export function rueckdatei(plan: Plan, erledigt: readonly boolean[]): string {
  if (!plan.phasen.length || plan.phasen.length !== erledigt.length || erledigt.some(x => typeof x !== 'boolean'))
    throw new Error('Die Markierungen passen nicht zum Ablauf.');
  return JSON.stringify({
    format: 'leo-rueckmeldung', version: 1, thema: plan.thema,
    phasen: plan.phasen.map(({ titel, min }, i) => ({ titel, min, erledigt: erledigt[i] }))
  });
}

function satz(x: unknown, keys: string[]): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x)
    && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x, k));
}

export function rueckmeldungPruefen(inhalt: string, blatt: Blatt): Ergebnis {
  const falsch = { ok: false, fehler: 'Keine gültige Leo-Rückmeldung.' } as const;
  const anders = { ok: false, fehler: 'Thema oder Ablauf passt nicht zu dieser Stunde.' } as const;
  if (inhalt.length > MAX_BYTES || new TextEncoder().encode(inhalt).length > MAX_BYTES) return falsch;
  let roh: unknown;
  try { roh = JSON.parse(inhalt.replace(/^\uFEFF/, '')); } catch { return falsch; }
  if (!satz(roh, ['format','version','thema','phasen']) || roh.format !== 'leo-rueckmeldung' || roh.version !== 1
    || !Array.isArray(roh.phasen) || !roh.phasen.length || roh.phasen.length > 50) return falsch;
  const phasen = ablaufLesen(blatt.ablauf);
  if (roh.thema !== blatt.text.trim() || roh.phasen.length !== phasen.length
    || phasen.length !== (blatt.ablauf ?? '').split('\n').filter(z => z.trim()).length) return anders;
  const marken: boolean[] = [];
  for (const [i, p] of phasen.entries()) {
    const x: unknown = roh.phasen[i];
    if (!satz(x, ['titel','min','erledigt']) || typeof x.erledigt !== 'boolean') return falsch;
    if (p.titel !== x.titel || p.min !== x.min) return anders;
    marken.push(x.erledigt);
  }
  const { erledigt, offen } = rueckblick(phasen, marken);
  const zeile = ['Leo Live', erledigt.length && 'Erledigt – ' + erledigt.join(', '),
    offen.length && 'Offen – ' + offen.join(', ')].filter(Boolean).join(' · ');
  const alt = blatt.stand ?? '';
  const stand = alt.split('\n').includes(zeile) ? alt : [alt, zeile].filter(Boolean).join('\n');
  return { ok: true, erledigt, offen, stand };
}

export async function rueckdateiLesen(datei: Blob): Promise<string> {
  if (datei.size > MAX_BYTES) throw new Error('Rückmeldung zu groß.');
  return new TextDecoder('utf-8', { fatal: true }).decode(await datei.arrayBuffer());
}

export function rueckblick(phasen: Stunde['phasen'], marken: readonly boolean[]) {
  const erledigt: string[] = [], offen: string[] = [];
  for (const [i, p] of phasen.entries()) {
    const mehrfach = phasen.some((q,j) => i !== j && p.titel === q.titel);
    (marken[i] ? erledigt : offen).push(mehrfach ? (i + 1) + '. ' + p.titel : p.titel);
  }
  return { erledigt, offen };
}
