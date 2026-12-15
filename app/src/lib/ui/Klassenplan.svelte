<script lang="ts">
  import type { LeitungKlasse } from '$lib/typen';
  let { klasse, heute }: { klasse: LeitungKlasse; heute: string } = $props();
  let versatz = $state(0);
  let offen = $state(false);
  function tag(i: number) {
    const d = new Date(heute + 'T12:00');
    d.setDate(d.getDate() - (d.getDay() + 6) % 7 + versatz * 7 + i);
    return { datum: [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'),
      titel: d.toLocaleDateString('de-DE', {weekday:'short', day:'2-digit', month:'2-digit'}) };
  }
  const woche = $derived(Array.from({length:7}, (_,i) => tag(i)));
  const personen = $derived(new Map(klasse.schueler.filter(s => s.untisId).map(s => [s.untisId, s.vorname + ' ' + s.nachname])));
  const plan = $derived.by(() => {
    const bloecke = [...(klasse.basis ?? []), ...(klasse.kommende ?? [])]
      .filter(b => b.datum >= woche[0].datum && b.datum <= woche[6].datum);
    const tage = woche.slice(0, bloecke.some(b => b.datum >= woche[5].datum) ? 7 : 5);
    const zeiten = [...new Set(bloecke.map(b => b.beginn))].sort();
    const zeilen = zeiten.map(beginn => ({ beginn, felder: tage.map(({datum}) => {
      const passt = (x: {datum:string; beginn:string}) => x.datum === datum && x.beginn === beginn;
      const block = bloecke.find(passt);
      if (!block) return null;
      const fehlt = klasse.fehl.filter(f => passt(f) && personen.has(f.untisId));
      const spaet = klasse.versp.filter(f => passt(f) && personen.has(f.untisId));
      return { block, fehlt, spaet };
    }) }));
    return { tage, zeilen };
  });
</script>

<section class="karte">
  <button class="link-zeile" aria-expanded={offen} onclick={() => offen = !offen}>
    <b>Stundenplan der Klasse · Fehlzeiten und Verspätungen</b><span>{offen ? 'Schließen ▴' : 'Anzeigen ▾'}</span>
  </button>
  {#if offen}
    <div class="steuerung">
      <button class="pille" disabled={woche[0].datum <= klasse.von && versatz <= 0} onclick={() => versatz--}>‹ Vorige Woche</button>
      <button class="pille" onclick={() => versatz = 0}>Diese Woche</button>
      <button class="pille" disabled={woche[6].datum >= klasse.bis && versatz >= 0} onclick={() => versatz++}>Nächste Woche ›</button>
      <b aria-live="polite">{woche[0].titel} – {plan.tage[plan.tage.length-1].titel}</b>
    </div>
    {#if !klasse.kommende}<p class="klein">Für kommende Stunden bitte erneut mit WebUntis abgleichen.</p>{/if}
    {#if !plan.zeilen.length}
      <p>Für diese Woche liegen keine Unterrichtsstunden vor.</p>
    {:else}
      <p class="klein leise">Tippe auf die Zahl, um Namen und Status zu sehen. „Kein Eintrag“ bedeutet nicht automatisch anwesend. Ausfälle sind ausgeblendet.</p>
      <div class="raster sensibel">
        <table lang="de">
          <thead><tr><th scope="col">Beginn</th>{#each plan.tage as t}<th scope="col" class:heute={t.datum === heute}>{t.titel}</th>{/each}</tr></thead>
          <tbody>
            {#each plan.zeilen as z}
              <tr><th scope="row">{z.beginn}</th>
                {#each z.felder as f}
                  <td>
                    {#if f}
                      <b>{f.block.fach || 'Unterricht'}</b>
                      {#if f.block.stunden > 1}<small> · {f.block.stunden} Std.</small>{/if}
                      {#if f.fehlt.length || f.spaet.length}
                        <details>
                          <summary>
                            {#if f.fehlt.length}<strong>{f.fehlt.length} {f.fehlt.length === 1 ? 'fehlt' : 'fehlen'}</strong>{/if}
                            {#if f.spaet.length}<span> {f.spaet.length} zu spät</span>{/if}
                          </summary>
                          {#each f.fehlt as x}<div>{personen.get(x.untisId)} · {x.status === 'E' ? 'entschuldigt' : x.status === 'UE' ? 'unentschuldigt' : 'offen'}</div>{/each}
                          {#each f.spaet as x}<div>{personen.get(x.untisId)} · {x.minuten} Min. zu spät</div>{/each}
                        </details>
                      {:else if f.block.datum > heute}<small class="leise"> geplant</small>
                      {:else}<small class="leise"> · Kein Eintrag</small>{/if}
                    {/if}
                  </td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  {/if}
</section>

<style>
  section { min-width:0 }
  .link-zeile { display:flex; align-items:center; justify-content:space-between; gap:12px; width:100%; text-align:left; font:inherit; background:none; border:0; color:inherit; cursor:pointer; padding:4px 0 }
  .link-zeile span { flex:none; color:var(--leo-akzent); font-weight:600 }
  summary span { display:block }
  td b { hyphens:auto }
  .steuerung { display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin:16px 0 }
  .raster { overflow:auto }
  table { width:100%; min-width:650px; table-layout:fixed; border-collapse:separate; border-spacing:4px; font-size:14px }
  th,td { white-space:normal; overflow-wrap:anywhere; text-align:left; vertical-align:top; padding:9px; border-radius:var(--leo-r-m) }
  th:first-child { width:74px }
  th,.heute { background:var(--leo-taste) }
  .heute,summary { background:var(--leo-akzent-hell); color:var(--leo-akzent) }
  td:not(:empty) { border:1px solid var(--leo-linie) }
  summary { margin-top:6px; cursor:pointer; padding:8px; border-radius:6px }
  strong { color:var(--leo-tinte) }
  details div { margin-top:6px; font-size:13px }
  @media(max-width:950px) { td,th { padding:5px } table {font-size:13px} }
</style>
