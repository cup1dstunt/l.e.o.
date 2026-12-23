<script lang="ts">
  // Methode groß an der Tafel (P15, E167): Gruppenpuzzle mit Stamm- und Expertengruppen, Lerntempoduett zum Antippen
  // (auch direkt an der interaktiven Tafel), Placemat mit Phasen, Stationen. Nur Namen, nie Noten.
  import { einpassen } from './einpassen';
  import { speichern } from '$lib/speicher.svelte';
  import { helfer, BUCHSTABEN, expertengruppen, stammgruppen, tempoTippen } from '$lib/interaktiv';
  import type { Lernstoff, Schueler } from '$lib/typen';

  let { lernstoff, anwesend, kn }: { lernstoff: Lernstoff; anwesend: Schueler[]; kn: (id: string) => string } = $props();
  const m = $derived(lernstoff.methode!);
  function phase(p: any) { if ('phase' in m) { (m as any).phase = p; speichern(); } }
  function tippen(sid: string) {
    if (m.art !== 'tempo') return;
    lernstoff.methode = tempoTippen($state.snapshot(m) as typeof m, sid);
    speichern();
  }
  const SCHRITT = { stamm: 0, experten: 1, zurueck: 2 } as const;
</script>

<main class="mt">
  <h2>{helfer(m.art).name}</h2>
  {#if m.art === 'puzzle' || m.art === 'placemat'}
    {@const aktiv = m.art === 'puzzle' ? SCHRITT[m.phase] : m.phase}
    <div class="schritte" role="group" aria-label="Phase">
      {#each helfer(m.art).schritte as s, i}
        <button class="schritt" aria-pressed={aktiv === i} onclick={() => phase(m.art === 'puzzle' ? (['stamm', 'experten', 'zurueck'] as const)[i] : i)}><b>{i + 1}</b> {s}</button>
      {/each}
    </div>
  {:else}
    <ol class="liste">{#each helfer(m.art).schritte as s}<li>{s}</li>{/each}</ol>
  {/if}

  {#if m.art === 'puzzle'}
    {#if m.phase === 'experten'}
      <div class="graster" use:einpassen>
        {#each expertengruppen(m) as e}
          <div class="gk"><h3><span class="bu">{BUCHSTABEN[e.thema]}{e.teile > 1 ? e.teil : ''}</span> {m.themen[e.thema]}</h3>{#each e.sids as sid}<p>{kn(sid)}</p>{/each}</div>
        {/each}
      </div>
    {:else}
      <div class="graster" use:einpassen>
        {#each stammgruppen(m) as g, i}
          <div class="gk"><h3>Gruppe {i + 1}</h3>
            {#each g.mitglieder as x}<p><span class="bu">{BUCHSTABEN[x.thema]}</span> {kn(x.sid)}</p>{/each}
            {#if g.fehlt.length}<p class="fehlt">Thema {g.fehlt.map((t) => BUCHSTABEN[t]).join(", ")} fehlt in dieser Gruppe</p>{/if}
          </div>
        {/each}
      </div>
      <p class="legende">{#each m.themen as t, i}<span><span class="bu">{BUCHSTABEN[i]}</span> {t}</span>{/each}</p>
    {/if}
  {:else if m.art === 'tempo'}
    <p class="hinweis">Fertig? Tippe deinen Namen an.</p>
    <div class="namen">
      {#each anwesend as s (s.id)}
        {@const p = m.paare.findIndex((x) => x.includes(s.id))}
        <button class="nm" class:wartet={m.wartet.includes(s.id)} class:paar={p >= 0} onclick={() => tippen(s.id)}>{kn(s.id)}{#if p >= 0}<span class="pn">P{p + 1}</span>{/if}</button>
      {/each}
    </div>
    {#if m.wartet.length}<p class="wartet-text">Wartet: <b>{m.wartet.map(kn).join(', ')}</b></p>{/if}
    {#if m.paare.length}
      <div class="graster paare">
        {#each m.paare as p, i}<div class="gk"><h3>Paar {i + 1}</h3><p>{p.map(kn).join(' + ')}</p></div>{/each}
      </div>
    {/if}
  {:else if m.art === 'placemat'}
    <div class="graster" use:einpassen>
      {#each m.gruppen as g, i}<div class="gk"><h3>Gruppe {i + 1}</h3>{#each g as sid}<p>{kn(sid)}</p>{/each}</div>{/each}
    </div>
  {:else if m.art === 'stationen'}
    {#if m.thema}<p class="hinweis">{m.thema}</p>{/if}
    <div class="graster">
      {#each m.stationen as s, i}<div class="gk"><h3>Station {i + 1}</h3><p>{s.name}</p><span class="art" class:wahl={!s.pflicht}>{s.pflicht ? 'Pflicht' : 'Wahl'}</span></div>{/each}
    </div>
  {/if}
</main>

<style>
  .mt { flex: 1; display: flex; flex-direction: column; align-items: stretch; gap: 18px; padding: 16px 0; }
  h2 { margin: 0; font-size: clamp(26px, 3.4vw, 44px); text-align: center; }
  .schritte { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
  .schritt { flex: 1 1 220px; max-width: 560px; text-align: left; border: 1px solid var(--leo-linie); background: var(--leo-karte); border-radius: var(--leo-r-xl); padding: 10px 14px; font-size: clamp(15px, 1.7vw, 28px); color: var(--leo-leise); cursor: pointer; }
  .schritt b { display: inline-block; min-width: 1.4em; color: var(--leo-akzent); }
  .schritt[aria-pressed='true'] { border: 2px solid var(--leo-akzent); background: var(--leo-akzent-hell); color: var(--leo-tinte); font-weight: 650; }
  .liste { margin: 0 auto; max-width: 900px; font-size: clamp(16px, 1.8vw, 24px); display: flex; flex-direction: column; gap: 4px; }
  .graster { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(220px * var(--gs, 1))), 1fr)); gap: 14px; width: 100%; }
  .graster:global(.eine-zeile) p { white-space: nowrap; }
  .gk { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-xl); padding: 14px 18px; }
  .gk h3 { margin: 0 0 6px; color: var(--leo-akzent); font-size: calc(clamp(17px, 1.8vw, 22px) * var(--gs, 1)); }
  .gk p { margin: 4px 0; font-size: calc(clamp(18px, 2.2vw, 28px) * var(--gs, 1)); font-weight: 600; }
  .bu { display: inline-flex; align-items: center; justify-content: center; min-width: 1.5em; height: 1.5em; padding: 0 4px; border-radius: 6px; background: var(--leo-akzent); color: var(--leo-auf-akzent); font-size: .8em; font-weight: 750; vertical-align: .1em; }
  .gk p.fehlt { white-space: normal; font-size: clamp(14px, 1.3vw, 17px); font-weight: 500; color: var(--leo-leise); margin-top: 8px; }
  .legende { display: flex; flex-wrap: wrap; gap: 8px 20px; justify-content: center; margin: 0; font-size: clamp(16px, 1.6vw, 22px); }
  .hinweis { text-align: center; font-size: clamp(22px, 2.8vw, 36px); font-weight: 700; margin: 0; }
  .namen { display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
  .nm { border: 1px solid var(--leo-linie); background: var(--leo-karte); border-radius: var(--leo-r-pill); padding: 8px 18px; min-height: 52px; font-size: clamp(17px, 1.9vw, 24px); font-weight: 600; color: var(--leo-tinte); cursor: pointer; display: inline-flex; align-items: center; gap: 8px; }
  .nm.wartet { background: var(--leo-stern-hell, #fff8e3); border: 2px solid #c9a227; }
  .nm.paar { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); color: var(--leo-leise); }
  .pn { font-size: .7em; color: var(--leo-akzent); font-weight: 750; }
  .wartet-text { text-align: center; font-size: clamp(18px, 2vw, 26px); margin: 0; }
  .paare .gk p { font-size: clamp(17px, 2vw, 24px); }
  .art { display: inline-block; margin-top: 6px; font-size: 13px; font-weight: 700; color: var(--leo-akzent); background: var(--leo-akzent-hell); border-radius: 999px; padding: 2px 10px; }
  .art.wahl { color: var(--leo-leise); background: var(--leo-taste); }
</style>
