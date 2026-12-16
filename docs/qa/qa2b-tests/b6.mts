// QA 2B · B6: DS-17, überlappende und verspätete Pakete, Abbruch und Wiederholung.
import { uhr } from './welt.mts';
import { FallSammler } from './fall.mts';
import { kleinSitzung, kleinDaten, BUCH_A, OPT, holeUndUebernimm } from './klein.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { datencheck, geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';
import { formFehler } from './pruefung.mts';

function buchNeu() {
  return BUCH_A.map((z) => z.key === 'B1' && z.datum === '2026-11-03' ? { ...z, art: 'E' as const } : z);
}

function status1001(d: any): string | undefined {
  const f = d.fehlzeiten.find((x: any) => x.quelle === 'untis' && x.datum === '2026-11-03' && d.schueler.find((s: any) => s.id === x.schuelerId)?.untisId === 1001);
  return f?.status;
}

function lokalSpuren(d: any) {
  const s = d.schueler.find((x: any) => x.untisId === 1001)!;
  const k = d.kurse.find((x: any) => x.klasse === 'BFS 25-1' && x.fach === 'Englisch')!;
  k.zellen[`${k.leistungen[0].id}:${s.id}`] = { wert: 9 };
  d.notizen.push({ id: 'b6-note', schuelerId: s.id, datum: '2026-11-13', text: 'manuelle Korrektur' });
}

function spuren(d: any) {
  const s = d.schueler.find((x: any) => x.untisId === 1001);
  const k = d.kurse.find((x: any) => x.klasse === 'BFS 25-1' && x.fach === 'Englisch');
  return { note: k?.zellen?.[`${k.leistungen[0].id}:${s?.id}`]?.wert ?? null, notiz: d.notizen.some((n: any) => n.id === 'b6-note') };
}

async function basis() {
  uhr('2026-11-13T13:00:00+01:00');
  const d = kleinDaten('2026-11-13T13:00:00+01:00');
  const r = await holeUndUebernimm(kleinSitzung().sitzung, d, OPT);
  if (r.holenFehler || r.uebernahmeFehler) throw new Error('Baseline fehlgeschlagen');
  return d;
}

export async function laufeB6(s: FallSammler): Promise<void> {
  const d0 = await basis();
  uhr('2026-11-13T13:00:00+01:00');
  const pAlt = await holen(kleinSitzung().sitzung as any, () => {}, {});
  const pNeu = await holen(kleinSitzung({ buch: buchNeu() }).sitzung as any, () => {}, {});

  for (const [id, titel, reihenfolge, erwartet] of [
    ['B6-01', 'Neu zuerst, alt danach: verspätetes Paket darf E nicht zurücksetzen', [pNeu, pAlt], 'E'],
    ['B6-02', 'Alt zuerst, neu danach: neuer Stand gewinnt', [pAlt, pNeu], 'E']
  ] as [string, string, any[], string][]) {
    await s.fallAsync(id, titel, async () => {
      const d = structuredClone(d0);
      for (const pkt of reihenfolge) {
        try { geprueftUebernehmen(d, structuredClone(pkt), OPT); } catch { /* Prüfstopp würde den Bestand halten */ }
      }
      const status = status1001(d);
      return { ok: status === erwartet, soll: 'Status ' + erwartet, ist: { status, reihenfolge: reihenfolge.map((_, i) => i) }, auswirkung: 'Älteres Paket setzt einen neueren Status still zurück; keine Reihenfolge- oder Zeitstempelprüfung.' };
    });
  }

  await s.fallAsync('B6-03', 'Identischer Zeitstempel: verspätetes Paket setzt neueren Status nicht zurück', async () => {
    const d = structuredClone(d0);
    uhr('2026-11-13T13:00:00+01:00');
    const alt = await holen(kleinSitzung().sitzung as any, () => {}, {});
    const neu = await holen(kleinSitzung({ buch: buchNeu() }).sitzung as any, () => {}, {});
    geprueftUebernehmen(d, neu, OPT);
    geprueftUebernehmen(d, alt, OPT);
    return { ok: status1001(d) === 'E', soll: 'Status E trotz identischem Zeitstempel', ist: { status: status1001(d), zeitAlt: alt.kuerzel, zeitNeu: neu.kuerzel } };
  });

  await s.fallAsync('B6-04', 'Abbruch mitten im Abruf und Wiederholung ändern keinen Bestand', async () => {
    const d = structuredClone(d0);
    const vor = JSON.stringify(d);
    const szAb = kleinSitzung({ fehler: { methode: 'getTimetableWithAbsences', ab: 2 } });
    let text = '';
    let paket: any;
    try { paket = await holen(szAb.sitzung as any, () => {}, {}); } catch (e) { text = formFehler(e); }
    const unveraendert = JSON.stringify(d) === vor;
    const szGut = kleinSitzung();
    const r = await holeUndUebernimm(szGut.sitzung, d, OPT);
    return {
      ok: !!text && !paket && unveraendert && !r.holenFehler && !r.uebernahmeFehler && status1001(d) === 'offen',
      soll: 'Abbruch ohne Paket, Bestand unverändert, Wiederholung liefert alten Stand',
      ist: { text: text.slice(0, 160), keinPaket: !paket, unveraendert, wiederholung: { holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler }, status: status1001(d) }
    };
  });

  await s.fallAsync('B6-05', 'Doppelte Übernahme desselben Pakets ändert fachliche Werte nicht', async () => {
    const d = structuredClone(d0);
    geprueftUebernehmen(d, structuredClone(pAlt), OPT);
    const zwischen = { status: status1001(d), fehl: d.fehlzeiten.filter((f: any) => f.quelle === 'untis').map((f: any) => `${f.datum}|${f.status}`).sort(), anzahl: d.fehlzeiten.length };
    geprueftUebernehmen(d, structuredClone(pAlt), OPT);
    const nach = { status: status1001(d), fehl: d.fehlzeiten.filter((f: any) => f.quelle === 'untis').map((f: any) => `${f.datum}|${f.status}`).sort(), anzahl: d.fehlzeiten.length };
    return { ok: JSON.stringify(zwischen) === JSON.stringify(nach), soll: 'gleiche fachliche Werte nach doppelter Übernahme', ist: { zwischen, nach } };
  });

  await s.fallAsync('B6-06', 'Veraltetes Paket nach manueller Korrektur darf Korrektur und lokale Daten nicht zurücksetzen', async () => {
    const d = structuredClone(d0);
    lokalSpuren(d);
    const vorSpuren = spuren(d);
    geprueftUebernehmen(d, pNeu, OPT);
    geprueftUebernehmen(d, pAlt, OPT);
    const nach = { status: status1001(d), ...spuren(d) };
    return {
      ok: nach.status === 'E' && JSON.stringify(nach) === JSON.stringify({ status: 'E', ...vorSpuren }),
      soll: 'Status E und lokale Notiz/Note bleiben nach verspätetem alten Paket',
      ist: { vorSpuren, nach },
      auswirkung: 'Ein älteres Paket überschreibt die manuelle Korrektur still; lokale Notiz und Note bleiben zwar erhalten, der Fehlzeitenstatus kippt zurück.'
    };
  });

  await s.fallAsync('B6-07', 'Zwei überlappende Abrufe in umgekehrter Abschlussreihenfolge', async () => {
    const d = structuredClone(d0);
    let altFertig = false, neuFertig = false;
    const [alt, neu] = await Promise.all([
      (async () => { const p = await holen(kleinSitzung().sitzung as any, () => {}, {}); altFertig = true; return p; })(),
      (async () => { const p = await holen(kleinSitzung({ buch: buchNeu() }).sitzung as any, () => {}, {}); neuFertig = true; return p; })(),
    ]);
    // Abschlussreihenfolge: alt zuletzt anwenden, obwohl neu zuerst fertig war.
    geprueftUebernehmen(d, neu, OPT);
    geprueftUebernehmen(d, alt, OPT);
    return { ok: status1001(d) === 'E', soll: 'neuer Paketstand bleibt E', ist: { status: status1001(d), altFertig, neuFertig } };
  });
}