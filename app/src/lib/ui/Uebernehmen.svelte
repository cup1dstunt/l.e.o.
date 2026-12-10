<script lang="ts">
  // Planung übernehmen (P28, E224): Reihen mit Stundenblättern und Material aus einer anderen Klasse oder aus Meine Reihen.
  // Sie kommen hinten an die Planung, schon geplante Stunden bleiben. Noten und Schüler nie. Optional „parallel halten“.
  import type { Daten, Kurs } from '$lib/typen';
  import { speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { reihenMitStunden, ausGespeichert, uebernehmen, hatPlan, type ReiheMitStunden } from '$lib/planung';
  import { datumKurz } from '$lib/hilfen';

  let { d, kurs, heute, onfertig }: { d: Daten; kurs: Kurs; heute: string; onfertig: () => void } = $props();

  const andere = $derived(d.kurse.filter((k) => k.id !== kurs.id && !k.archiviert && k.reihen?.length).sort((a, b) => Number(b.fach === kurs.fach) - Number(a.fach === kurs.fach)));
  let quelle = $state<string>('');
  $effect.pre(() => { if (!quelle) quelle = andere[0]?.id ?? (d.einstellungen.meineReihen?.length ? 'meine' : ''); });
  const reihen = $derived<ReiheMitStunden[]>(quelle === 'meine' ? (d.einstellungen.meineReihen ?? []).map(ausGespeichert) : (() => { const k = d.kurse.find((x) => x.id === quelle); return k ? reihenMitStunden(d, k, heute) : []; })());
  let aus = $state<Record<string, boolean>>({});
  const gewaehlt = $derived(reihen.filter((r) => !aus[r.reihe.id]));
  let parallel = $state(true);
  function los() {
    if (!gewaehlt.length) return;
    const vorher = { reihen: JSON.parse(JSON.stringify(kurs.reihen ?? [])), lernstoff: JSON.parse(JSON.stringify(kurs.lernstoff)), material: d.material.length, parallel: kurs.parallel };
    const r = uebernehmen(d, kurs, gewaehlt, heute, neueId);
    if (parallel && quelle !== 'meine') kurs.parallel = quelle;
    speichern();
    onfertig();
    zeige(`${r.reihen} Reihe${r.reihen === 1 ? '' : 'n'}, ${r.stunden} Stundenblätter${r.material ? `, ${r.material} Material` : ''} übernommen${r.fehlt ? ` · ${r.fehlt} Blöcke passen nicht mehr ins Halbjahr` : r.bis ? ` · bis ${datumKurz(r.bis)}` : ''}`, () => {
      kurs.reihen = vorher.reihen; kurs.lernstoff = vorher.lernstoff; d.material.splice(vorher.material); kurs.parallel = vorher.parallel; speichern();
    });
  }
</script>

<section class="karte">
  <div class="zeile wrap"><h2 class="raum">Planung übernehmen</h2><button class="knopf leise klein" onclick={onfertig}>Schließen</button></div>
  <p class="klein leise">Die Reihen kommen hinten an deine Planung, ihre Stundenblätter auf die Blöcke, auf die sie hier fallen. Ferien und Ausfälle werden übersprungen, schon geplante Stunden bleiben. Noten und Schüler kommen nie mit, Klausurtermine legst du selbst fest.</p>
  {#if !andere.length && !d.einstellungen.meineReihen?.length}
    <p class="klein">Noch keine andere Klasse mit Reihen und nichts in Meine Reihen.</p>
  {:else}
    <div class="zeile wrap quellen">
      <span class="klein leise">Aus</span>
      {#each andere as k (k.id)}<button class="pille" aria-pressed={quelle === k.id} onclick={() => { quelle = k.id; aus = {}; }}>{k.name}{k.fach === kurs.fach ? ' · gleiches Fach' : ''}</button>{/each}
      {#if d.einstellungen.meineReihen?.length}<button class="pille" aria-pressed={quelle === 'meine'} onclick={() => { quelle = 'meine'; aus = {}; }}>Meine Reihen</button>{/if}
    </div>
    <ul class="liste">
      {#each reihen as r (r.reihe.id)}
        <li>
          <label><input type="checkbox" checked={!aus[r.reihe.id]} onchange={(ev) => (aus[r.reihe.id] = !ev.currentTarget.checked)} /> <b>{r.reihe.titel || 'ohne Titel'}</b></label>
          <span class="zahl">{r.reihe.bloecke} Blöcke</span>
          <span class="klein leise">{r.stunden.filter((s) => hatPlan(s)).length} Stundenblätter{r.material.length ? ` · ${r.material.length} Material` : ''}</span>
        </li>
      {/each}
    </ul>
    <div class="zeile wrap">
      {#if quelle !== 'meine'}<label class="klein"><input type="checkbox" bind:checked={parallel} /> Parallel halten: im Stundenblatt steht „In die Parallelklasse“ gleich mit dieser Klasse</label>{/if}
      <span class="raum"></span>
      <button class="knopf haupt" disabled={!gewaehlt.length} onclick={los}>{gewaehlt.reduce((a, r) => a + r.reihe.bloecke, 0)} Blöcke übernehmen</button>
    </div>
  {/if}
</section>

<style>
  .wrap { flex-wrap: wrap; gap: 8px; }
  .quellen { margin: 8px 0; }
  .liste { list-style: none; margin: 0 0 12px; padding: 0; }
  .liste li { display: grid; grid-template-columns: 1fr 90px 1.2fr; gap: 12px; align-items: center; padding: 8px 0; border-top: 1px solid var(--leo-linie-fein); }
  label { display: inline-flex; gap: 8px; align-items: center; min-height: 36px; }
</style>
