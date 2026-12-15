<script lang="ts">
  // Filterleiste von „Meine Sammlung“ (E244): Suche, Format, Fach, „Nur Favoriten“, „noch nicht geplant“, Schlagwörter, Trefferzahl, Zurücksetzen.
  import { filterAktiv, trefferText, KEIN_FILTER } from '$lib/sammlung';
  type Art = '' | 'quiz' | 'lesen' | 'folge';
  let { filter = $bindable(), faecher, schlagwoerter, treffer, gesamt }: {
    filter: { suche: string; art: Art; fach: string; ungeplant: boolean; favoriten: boolean; schlagwoerter: string[] };
    faecher: string[]; schlagwoerter: { wort: string; anzahl: number }[]; treffer: number; gesamt: number;
  } = $props();
  const aktiv = $derived(filterAktiv(filter));
  const waehlt = (w: string) => filter.schlagwoerter.some((x) => x.toLocaleLowerCase('de') === w.toLocaleLowerCase('de'));
  function wort(w: string) {
    filter.schlagwoerter = waehlt(w) ? filter.schlagwoerter.filter((x) => x.toLocaleLowerCase('de') !== w.toLocaleLowerCase('de')) : [...filter.schlagwoerter, w];
  }
  function zuruecksetzen() { Object.assign(filter, { ...KEIN_FILTER, schlagwoerter: [] }); }
</script>

<div class="filter" role="search" aria-label="Meine Sammlung durchsuchen">
  <input class="eingabe suche" type="search" placeholder="Titel, Fragen, Schlagwörter" bind:value={filter.suche} aria-label="Elemente suchen" />
  <div class="umschalter" role="group" aria-label="Art">
    {#each [['', 'Alle'], ['quiz', 'Quiz'], ['folge', 'Fragen'], ['lesen', 'Lesen']] as [w, t]}<button aria-pressed={filter.art === w} onclick={() => (filter.art = w as Art)}>{t}</button>{/each}
  </div>
  {#if faecher.length}<select class="eingabe" bind:value={filter.fach} aria-label="Fach"><option value="">alle Fächer</option>{#each faecher as f}<option value={f}>{f}</option>{/each}</select>{/if}
  <button class="chip" aria-pressed={filter.favoriten} onclick={() => (filter.favoriten = !filter.favoriten)} data-test="nur-favoriten">Nur Favoriten</button>
  <button class="chip" aria-pressed={filter.ungeplant} onclick={() => (filter.ungeplant = !filter.ungeplant)}>noch nicht geplant</button>
</div>
{#if schlagwoerter.length}
  <div class="zeile wrap woerter" role="group" aria-label="Schlagwörter">
    <span class="klein leise">Schlagwörter:</span>
    {#each schlagwoerter as s (s.wort)}
      <button type="button" class="chip" aria-pressed={waehlt(s.wort)} onclick={() => wort(s.wort)} data-test="filter-wort">{s.wort} <span class="leise">{s.anzahl}</span></button>
    {/each}
    {#if filter.schlagwoerter.length > 1}<span class="klein leise">Es müssen alle gewählten zutreffen.</span>{/if}
  </div>
{/if}
<div class="zeile wrap treffer" aria-live="polite">
  <span class="klein leise" data-test="trefferzahl">{trefferText(treffer, gesamt, aktiv)}</span>
  {#if aktiv}<button type="button" class="link klein" onclick={zuruecksetzen} data-test="filter-zuruecksetzen">Filter zurücksetzen</button>{/if}
</div>

<style>
  .filter { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 8px; }
  .suche { flex: 1; min-width: 200px; }
  .wrap { flex-wrap: wrap; gap: 6px; align-items: center; }
  .woerter { margin-bottom: 8px; }
  .treffer { margin-bottom: 8px; min-height: 32px; gap: 12px; }
  .chip[aria-pressed='true'] { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .chip[aria-pressed='true'] .leise { color: inherit; }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
  .umschalter { display: inline-flex; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-pill); overflow: hidden; }
  .umschalter button { border: 0; background: var(--leo-karte); padding: 0 12px; min-height: 32px; color: var(--leo-leise); font-size: 12px; cursor: pointer; }
  .umschalter button[aria-pressed='true'] { background: var(--leo-akzent); color: var(--leo-auf-akzent); font-weight: 600; }
</style>
