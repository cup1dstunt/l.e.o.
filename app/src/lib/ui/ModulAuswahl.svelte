<script lang="ts">
  import type { Snippet } from 'svelte';
  // Modulauswahl (docs/MODULE.md): genutzt unter Mehr › Module und im Einrichtungsassistenten.
  // Arbeitet nur auf `module`; was damit passiert (speichern, Entwurf), entscheidet der Aufrufer über `aendern`.
  import { MODULE, BEREICHE, gewaehlt, istAn, fehltFuer, haengtAb, umschalten, type ModulId } from '$lib/module';
  type Auswahl = Partial<Record<string, boolean>>;
  // knapp (Mehr-Menü 08.12.2026): nur Namen in zwei Spalten, Beschreibung erst auf Antippen von „?“; einstellen: Link je Modul
  let { module, aendern, kompakt = false, knapp = false, hinweise = {}, einstellen = {}, extra }: {
    module: Auswahl | undefined; aendern: (neu: Auswahl, hinweis: string) => void; kompakt?: boolean; knapp?: boolean;
    hinweise?: Partial<Record<ModulId, string>>; einstellen?: Partial<Record<ModulId, string>>; extra?: Partial<Record<ModulId, Snippet>>;
  } = $props();
  let erklaert = $state<ModulId | null>(null);
  const e = $derived({ module });

  function schalten(id: ModulId, an: boolean) {
    const neu = umschalten(e, id, an);
    let hinweis = '';
    if (an) {
      const mit = MODULE.filter((m) => m.id !== id && !gewaehlt(e, m.id) && gewaehlt({ module: neu }, m.id));
      if (mit.length) hinweis = `${mit.map((m) => m.name).join(', ')} mit eingeschaltet, sonst wirkt es nicht`;
    } else {
      const ruhen = haengtAb(e, id);
      if (ruhen.length) hinweis = `${ruhen.map((m) => m.name).join(', ')} ruht, solange das aus ist`;
    }
    aendern(neu, hinweis);
  }
  const bald = MODULE.filter((m) => m.bald);
</script>

<div class="auswahl" class:kompakt>
  {#each BEREICHE as b (b.id)}
    <div class="bereich" class:knapp>
      <h3 class="klein leise">{b.name}</h3>
      {#each MODULE.filter((m) => m.bereich === b.id && !m.bald) as m (m.id)}
        {@const wahl = gewaehlt(e, m.id)}
        {@const wirkt = istAn(e, m.id)}
        {@const fehlt = fehltFuer(e, m.id)}
        {#if knapp}
        <div class="modul knapp" class:an={wirkt} class:kern={m.kern} class:breit={!!(extra?.[m.id] && wirkt)}>
          <div class="kopf">
            <label class="name">
              {#if m.kern}<span class="immer klein">immer</span>{:else}<input type="checkbox" role="switch" checked={wahl} onchange={(ev) => schalten(m.id, ev.currentTarget.checked)} />{/if}
              <b>{m.name}</b>
            </label>
            {#if einstellen[m.id] && wirkt}<a class="einst klein" href={einstellen[m.id]}>einstellen ›</a>{/if}
            <button type="button" class="frage" aria-expanded={erklaert === m.id} aria-label="Was macht {m.name}?" onclick={() => (erklaert = erklaert === m.id ? null : m.id)}>?</button>
          </div>
          {#if erklaert === m.id}<span class="klein leise">{m.text}</span>{/if}
          {#if wahl && !wirkt && fehlt.length}<span class="klein ruht">ruht, braucht {fehlt.map((x) => x.name).join(', ')}</span>{/if}
          {#if hinweise[m.id]}<span class="klein ruht">{hinweise[m.id]}</span>{/if}
          {#if extra?.[m.id] && wirkt}{@render extra[m.id]!()}{/if}
        </div>
        {:else}
        <label class="modul" class:an={wirkt} class:kern={m.kern}>
          {#if m.kern}
            <span class="immer klein">immer an</span>
          {:else}
            <input type="checkbox" role="switch" checked={wahl} onchange={(ev) => schalten(m.id, ev.currentTarget.checked)} />
          {/if}
          <span class="text">
            <b>{m.name}</b>
            <span class="klein leise">{m.text}</span>
            {#if wahl && !wirkt && fehlt.length}<span class="klein ruht">ruht, braucht {fehlt.map((x) => x.name).join(', ')}</span>
            {:else if m.braucht && !m.kern}<span class="klein leise">baut auf {m.braucht.map((x) => MODULE.find((y) => y.id === x)?.name).join(', ')} auf</span>{/if}
            {#if hinweise[m.id]}<span class="klein ruht">{hinweise[m.id]}</span>{/if}
          </span>
        </label>
        {/if}
      {/each}
    </div>
  {/each}
  {#if bald.length}
    <p class="klein leise bald">In Vorbereitung: {bald.map((m) => m.name).join(', ')}. Sie erscheinen hier, sobald sie fertig sind.</p>
  {/if}
</div>

<style>
  .auswahl { display: flex; flex-direction: column; gap: var(--leo-a4); }
  .bereich { display: flex; flex-direction: column; gap: var(--leo-a2); }
  h3 { margin: 0; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; font-size: var(--leo-text-xs); }
  .modul { display: flex; gap: var(--leo-a3); align-items: flex-start; padding: var(--leo-a3); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); cursor: pointer; min-height: var(--leo-ziel-touch); }
  .modul.an:not(.kern) { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); }
  .modul.kern { cursor: default; background: var(--leo-flaeche-leise); }
  .modul input { width: 20px; height: 20px; margin: 2px 0 0; flex: none; accent-color: var(--leo-akzent); }
  .immer { flex: none; min-width: 20px; color: var(--leo-akzent); font-weight: 600; padding-top: 2px; }
  .text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .text b { font-weight: 650; }
  .ruht { color: var(--leo-stern-text); }
  .kompakt .modul { padding: var(--leo-a2) var(--leo-a3); }
  .bald { margin: 0; }
.bereich.knapp { display: grid; grid-template-columns: 1fr 1fr; gap: var(--leo-a2); }
  .bereich.knapp h3 { grid-column: 1 / -1; }
  @media (max-width: 720px) { .bereich.knapp { grid-template-columns: 1fr; } }
  .modul.knapp { flex-direction: column; gap: 4px; padding: 6px var(--leo-a3); cursor: default; }
  .knapp .kopf { align-self: stretch; display: flex; align-items: center; gap: var(--leo-a2); min-height: 32px; }
  .knapp .name { display: flex; align-items: center; gap: var(--leo-a3); flex: 1; min-width: 0; cursor: pointer; min-height: 32px; }
  .knapp .name input { margin: 0; }
  .knapp .einst { color: var(--leo-akzent); text-decoration: none; white-space: nowrap; min-height: 32px; display: inline-flex; align-items: center; }
  .knapp .kopf > :nth-child(2) { margin-left: auto; }
  .modul.knapp.breit { grid-column: 1 / -1; }
  .frage { flex: none; width: 32px; height: 32px; border-radius: 50%; border: 1px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-leise); font-weight: 650; cursor: pointer; }
  .frage[aria-expanded='true'] { border-color: var(--leo-akzent); color: var(--leo-akzent); }
</style>
