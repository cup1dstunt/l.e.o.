<script lang="ts">
  let { aktiv, kalender = true, datum, wechseln }: {
    aktiv: 'woche' | 'tag' | 'kalender';
    kalender?: boolean;
    datum?: string;
    wechseln?: (ziel: 'woche' | 'tag') => void;
  } = $props();
  const ziele = ['woche', 'tag', 'kalender'] as const;
  const texte = {
    woche: ['Woche', 'Stunden nebeneinander vergleichen'],
    tag: ['Tag', 'Alle Stunden eines Tages'],
    kalender: ['Kalender', 'Termine, Prüfungen und Ferien im Monat']
  };
</script>

<nav aria-label="Stundenplanansicht">
  {#each ziele as ziel}
    {#if ziel !== 'kalender' || kalender}
      {#snippet inhalt()}
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
          <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>
          <path d={ziel === 'woche' ? 'M9 10v11m6-11v11' : ziel === 'tag' ? 'M7 14h10M7 17h6' : 'M8 14h.1m4 0h.1m4 0h.1M8 17h.1m4 0h.1m4 0h.1'}/>
        </svg>
        <span><b>{texte[ziel][0]}</b><small>{texte[ziel][1]}</small></span>
      {/snippet}
      {#if ziel !== 'kalender' && wechseln}
        <button type="button" aria-pressed={aktiv === ziel} onclick={() => wechseln?.(ziel)}>{@render inhalt()}</button>
      {:else}
        <a aria-current={aktiv === ziel ? 'page' : undefined} href={(ziel === 'kalender' ? '/kalender' : '/stundenplan?ansicht=' + ziel) + (datum ? (ziel === 'kalender' ? '?' : '&') + 'tag=' + datum : '')}>{@render inhalt()}</a>
      {/if}
    {/if}
  {/each}
</nav>

<style>
  nav { display:grid; grid-auto-flow:column; grid-auto-columns:minmax(0,1fr); gap:10px }
  a,button { display:flex; align-items:center; gap:12px; padding:14px; border:1px solid var(--leo-linie); border-radius:var(--leo-r-m); background:var(--leo-karte); color:var(--leo-tinte); text-decoration:none; text-align:left; font:inherit; cursor:pointer }
  svg { width:26px; flex:none; color:var(--leo-akzent) }
  small { display:block; margin-top:3px; color:var(--leo-leise); line-height:1.35 }
  :is(a,button):hover { border-color:var(--leo-akzent) }
  [aria-current=page],[aria-pressed=true] { border-color:var(--leo-akzent); background:var(--leo-akzent-hell); box-shadow:inset 0 -3px var(--leo-akzent) }
  @media(max-width:850px) { a,button { padding:12px; gap:6px } svg { width:20px } }
  @media(max-width:650px) { small,svg { display:none } a,button { justify-content:center; padding:12px 2px } nav {gap:5px} }
</style>
