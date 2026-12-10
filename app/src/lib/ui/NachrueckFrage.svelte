<script lang="ts">
  // Nachrücken bei Ausfall (P28, E224): Fällt eine geplante Stunde aus, fragt L.E.O. einmal, ob Thema, Ablauf, Material und
  // Quiz eine Stunde weiterwandern. Keine Unterbrechung: eine Karte über der Planung, mit Rückgängig.
  import type { Daten, Kurs } from '$lib/typen';
  import type { PlanBlock } from '$lib/semester';
  import { speichern, zeige } from '$lib/speicher.svelte';
  import { datumWt } from '$lib/hilfen';
  import { nachruecken, nurAufNaechste, ausfallLassen, naechsterNach, hatPlan, nachrueckFragen } from '$lib/planung';

  let { d, kurs, bloecke, heute, extra = [] }: { d: Daten; kurs: Kurs; bloecke: PlanBlock[]; heute: string; extra?: string[] } = $props();

  const fragen = $derived([
    ...nachrueckFragen(kurs, bloecke, heute),
    ...bloecke.filter((b) => extra.includes(b.schluessel) && b.zustand === 'ausfall' && hatPlan(kurs.lernstoff[b.schluessel]) && b.datum < heute && !kurs.lernstoff[b.schluessel]?.ausfallOk)
  ]);
  const kette = (b: PlanBlock) => {
    const f = bloecke.filter((x) => x.zustand === 'unterricht' && !x.klausur && x.schluessel > b.schluessel).slice(0, 3);
    return f.map((x, i) => ({ x, text: (i === 0 ? kurs.lernstoff[b.schluessel] : kurs.lernstoff[f[i - 1].schluessel])?.text?.trim() || (i === 0 ? 'geplante Stunde' : '–') }));
  };
  function alles(b: PlanBlock) {
    const r = nachruecken(kurs, bloecke, b.schluessel, d.material);
    if (!r.ok) { zeige(r.grund); return; }
    speichern();
    zeige(`${r.anzahl} Stunde${r.anzahl === 1 ? '' : 'n'} nachgerückt, bis ${datumWt(r.bis!)}`, () => { r.zurueck(); speichern(); });
  }
  function nur(b: PlanBlock) {
    const r = nurAufNaechste(kurs, bloecke, b.schluessel, d.material);
    if (!r.ok) { zeige(r.grund); return; }
    speichern();
    zeige(`Auf ${datumWt(r.bis!)} gelegt`, () => { r.zurueck(); speichern(); });
  }
  function lassen(b: PlanBlock) {
    ausfallLassen(kurs, b.schluessel);
    speichern();
    zeige('Planung bleibt am Tag', () => { delete kurs.lernstoff[b.schluessel].ausfallOk; speichern(); });
  }
</script>

{#each fragen as b (b.schluessel)}
  {@const n = naechsterNach(bloecke, b.schluessel)}
  {@const e = kurs.lernstoff[b.schluessel]}
  <section class="frage" aria-label="Ausfall {datumWt(b.datum)}">
    <h2>{datumWt(b.datum)} fällt aus{b.grund ? ` · ${b.grund}` : ''}</h2>
    <p>Für diese Stunde ist „{e?.text?.trim() || b.reihe?.titel || 'etwas'}“ geplant. Soll alles eine Stunde nachrücken? Die Reihen rücken von selbst, Thema, Ablauf, Material und Quiz wandern mit.</p>
    <div class="strahl klein">
      <span class="x">{datumWt(b.datum)}</span><span>→</span>
      {#each kette(b) as k (k.x.schluessel)}<span class="neu">{datumWt(k.x.datum)} · {k.text}</span>{/each}
      <span class="leise">… bis zur ersten freien Stunde</span>
    </div>
    <div class="zeile wrap">
      <button class="knopf haupt" onclick={() => alles(b)}>Alles nachrücken</button>
      {#if n && !hatPlan(kurs.lernstoff[n.schluessel])}<button class="knopf leise" onclick={() => nur(b)}>Nur auf {datumWt(n.datum)}</button>{/if}
      <button class="knopf leise" onclick={() => lassen(b)}>Nichts verschieben</button>
    </div>
  </section>
{/each}

<style>
  .frage { border: 1px solid color-mix(in srgb, var(--leo-stern) 40%, var(--leo-stern-hell)); background: var(--leo-stern-hell); border-radius: var(--leo-r-l); padding: 14px 18px; display: flex; flex-direction: column; gap: 10px; }
  h2 { margin: 0; font-size: 16px; color: var(--leo-stern-text); }
  p { margin: 0; }
  .strahl { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .strahl span:not(.leise) { border: 1px solid var(--leo-linie); background: var(--leo-karte); border-radius: 8px; padding: 5px 9px; }
  .strahl .x { text-decoration: line-through; color: var(--leo-leise); }
  .strahl .neu { border-color: var(--leo-akzent) !important; background: var(--leo-akzent-hell) !important; color: var(--leo-akzent); font-weight: 600; }
  .wrap { flex-wrap: wrap; gap: 8px; }
</style>
