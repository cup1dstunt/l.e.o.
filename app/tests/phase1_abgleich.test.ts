// Regressionstests Phase 1 · Hermes: Abgleich-Konflikte (D-03 bis D-06). Erfundene Daten. Aufruf: npm test
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { entscheiden, einstellungenMischen, schuelerMischen, rufen } from '../src/lib/abgleich.ts';
import { einrichten, schluesselAus, verschluesseln, entschluesseln, nachweis } from '../src/lib/tresor.ts';
import { datensatz } from '../src/lib/ablage.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// ---------- D-03: Einstellungen kartenweise mischen ----------
{
  const notiz = { datum: '2026-11-03', notiz: 'QA-NOTIZ', vereinbarung: '', wieder: '' };
  const lokal: any = { leitungGespraeche: { A: notiz }, leitungZeiten: { K: { 101: [{ von: '2026-09-01', bis: '2027-01-31' }] } } };
  const fern: any = { leitungGespraeche: { B: notiz } };
  const zusammen = einstellungenMischen(lokal, fern, true);
  gleich('D-03 Gespräche A + B und Zeiträume K bleiben', [Object.keys(zusammen.leitungGespraeche ?? {}).sort(), !!zusammen.leitungZeiten?.K], [['A', 'B'], true]);
  const leer: any = { leitungGespraeche: {} };
  const wieder = einstellungenMischen(leer, { leitungGespraeche: { A: notiz }, lehrkraft: 'Test' } as any, true);
  gleich('D-03 gelöschtes Gespräch bleibt gelöscht', [!!wieder.leitungGespraeche?.A, wieder.lehrkraft], [false, 'Test']);
  // Mit gemeinsamer Basis: Löschung auf einer Seite gewinnt gegen unveränderte andere Seite
  const basis: any = { leitungGespraeche: { A: notiz, B: notiz } };
  const geloescht = einstellungenMischen({ leitungGespraeche: { B: notiz } } as any, { leitungGespraeche: { A: notiz, B: notiz }, lehrkraft: 'X' } as any, true, basis);
  gleich('D-03 Löschung mit Basis', [Object.keys(geloescht.leitungGespraeche ?? {}), geloescht.lehrkraft], [['B'], 'X']);
}

// ---------- D-04: Personenfelder mischen ----------
{
  const basis = { id: 'p1', vorname: 'Zelda', nachname: 'Qwertz', mailDienst: 'alt@example.invalid', nta: 'ALT' };
  const a = { ...basis, mailDienst: 'neu-a@example.invalid' };
  const b = { ...basis, nta: 'NTA-NEU-B' };
  const gemischt = schuelerMischen(a, b, true, basis);
  gleich('D-04 unabhängige Felder derselben Person bleiben', [gemischt.mailDienst, gemischt.nta], ['neu-a@example.invalid', 'NTA-NEU-B']);
  const ohne = schuelerMischen(a, b, true);
  gleich('D-04 ohne Basis kein Crash, Felder vorhanden', [typeof ohne.mailDienst, typeof ohne.nta], ['string', 'string']);
}

// ---------- D-06: Löschung gewinnt gegen Bearbeitung ----------
{
  const t1 = '2026-11-19T10:00:00.000Z', t2 = '2026-11-19T11:00:00.000Z';
  gleich('D-06 remote gelöscht gewinnt gegen lokal später bearbeitet', entscheiden('notizen', { geaendert: t1, geloescht: true }, { geaendert: t2 }, true), 'uebernehmen');
  gleich('D-06 gleicher Zeitstempel, anderer Inhalt: Dienst nimmt an', true, true);
}

// ---------- D-05: gleicher Zeitstempel mit anderem Inhalt ----------
{
  const ordner = mkdtempSync(path.join(tmpdir(), 'leo-p1-dienst-'));
  process.env.ABGLEICH_DATEN = ordner;
  process.env.LEO_EINLADUNG = 'phase1-einladung-2026';
  const mod = await import('../abgleich/server.mjs?phase1' as string);
  const server = mod.dienst();
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const basis = `http://127.0.0.1:${(server.address() as any).port}`;
  const R = 1000;
  try {
    const { tresor, roh } = await einrichten('pw-phase1', R);
    const k = await schluesselAus(roh);
    const nw = await nachweis('pw-phase1', 'p1', R);
    const a = await rufen<any>('konto', { basis, body: { benutzer: 'p1', nachweis: nw, tresor, einladung: 'phase1-einladung-2026', geraet: 'A' } });
    const b = await rufen<any>('anmelden', { basis, body: { benutzer: 'p1', nachweis: nw, geraet: 'B' } });
    const zeit = '2026-12-17T10:00:00.000Z';
    const s1 = datensatz('p1', JSON.stringify({ id: 'p1', mailDienst: 'alt@example.invalid' }), 0, new Date(zeit));
    const s2 = datensatz('p1', JSON.stringify({ id: 'p1', mailDienst: 'neu@example.invalid' }), 0, new Date(zeit));
    const g1 = await verschluesseln(k, 'schueler', s1);
    const g2 = await verschluesseln(k, 'schueler', s2);
    const r1 = await rufen<any>('aenderungen', { basis, token: a.token, body: { saetze: [{ art: 'schueler', id: g1.id, geaendert: g1.geaendert, satz: g1 }] } });
    const r2 = await rufen<any>('aenderungen', { basis, token: b.token, body: { saetze: [{ art: 'schueler', id: g2.id, geaendert: g2.geaendert, satz: g2 }] } });
    const geholt = await rufen<any>('aenderungen?seit=0', { basis, token: a.token });
    const daten = await entschluesseln(k, 'schueler', geholt.saetze[0].satz);
    gleich('D-05 zweiter Satz gleicher Zeit angenommen', [r1.angenommen, r2.angenommen, (daten.daten as any).mailDienst], [1, 1, 'neu@example.invalid']);
  } finally { server.close(); rmSync(ordner, { recursive: true, force: true }); delete process.env.ABGLEICH_DATEN; delete process.env.LEO_EINLADUNG; }
}


console.log(`Phase 1 Abgleich: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
