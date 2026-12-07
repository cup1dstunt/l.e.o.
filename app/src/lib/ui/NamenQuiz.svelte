<script lang="ts">
  // Namen lernen ohne Fotos (D10, E196): Ein Platz im Sitzplan leuchtet, aus drei Namen den richtigen antippen.
  // Falsch beantwortete Plätze kommen bald wieder. Nichts wird gespeichert, keine Note, ganz ohne Fotos.
  import type { Schueler, Sitzplan } from '$lib/typen';
  import { rasterLage } from '$lib/sitzplan';
  import { quizStarten, auswahl, antworten, fertig, type Quiz } from '$lib/namenlernen';

  let { plan, schueler, name, kurzname, schliessen }: {
    plan: Sitzplan;
    schueler: Schueler[];
    name: (s: Schueler) => string;
    kurzname: (s: Schueler) => string;
    schliessen: () => void;
  } = $props();

  const lage = $derived(rasterLage(plan, { min: 44, leer: 'minmax(8px, 0.35fr)' }));
  // Nur Plätze mit Schülern, die es in der Klasse noch gibt
  const belegung = $derived(Object.fromEntries(Object.entries(plan.belegung).filter(([, sid]) => schueler.some((s) => s.id === sid))) as Record<number, string>);
  const wer = (sid: string) => schueler.find((s) => s.id === sid);

  let quiz = $state<Quiz>(quizStarten((() => belegung)()));
  let rueck = $state<{ platz: number; ok: boolean; gewaehlt: string } | null>(null);
  const platz = $derived(quiz.offen[0]);
  const namen = $derived(platz === undefined ? [] : auswahl(belegung[platz], Object.values(belegung)));
  const anzahl = $derived(Object.keys(belegung).length);

  function tippen(sid: string) {
    if (rueck || platz === undefined) return;
    const p = platz;
    const ok = antworten(quiz, belegung, sid);
    rueck = { platz: p, ok, gewaehlt: sid };
    setTimeout(() => (rueck = null), ok ? 700 : 1600);
  }
  function neu(nur?: number[]) { quiz = quizStarten(belegung, nur); rueck = null; }
  // Optionen der Frage festhalten, solange die Rückmeldung steht (sonst springen sie schon zur nächsten Frage)
  let gezeigt = $state<{ platz: number | undefined; namen: string[] }>({ platz: undefined, namen: [] });
  $effect(() => { if (!rueck) gezeigt = { platz, namen }; });
</script>

<section class="karte quiz" aria-label="Namen lernen">
  <div class="kopfzeile">
    <h2>Namen lernen</h2>
    <span class="klein leise">{quiz.gekonnt.length} von {anzahl} gekonnt{quiz.falsch ? ` · ${quiz.falsch} daneben` : ''}</span>
    <button class="knopf leise" onclick={schliessen}>Fertig</button>
  </div>
  {#if !anzahl}
    <p>In diesem Sitzplan sitzt noch niemand. Erst Schüler setzen, dann üben.</p>
  {:else}
    <div class="wisch"><div class="raster" style:grid-template-columns={lage.spalten} style:grid-template-rows={lage.reihen}>
      {#each plan.tische as tisch, i (i)}
        {@const z = lage.zelle(i)}
        {@const s = belegung[i] ? wer(belegung[i]) : undefined}
        {@const jetzt = (rueck ? rueck.platz : gezeigt.platz) === i}
        <div class="zelle" class:tisch class:belegt={!!s} class:jetzt class:gut={jetzt && rueck?.ok} class:falsch={jetzt && rueck && !rueck.ok}
          class:gekonnt={!jetzt && quiz.gekonnt.includes(i)} style:grid-column={z.spalte} style:grid-row={z.reihe} aria-hidden={!jetzt}>
          {#if s && jetzt && rueck}{kurzname(s)}{:else if s && jetzt}?{:else if s && quiz.gekonnt.includes(i)}{kurzname(s)}{/if}
        </div>
      {/each}
    </div></div>
    <div class="tafel klein leise">Lehrertisch · Tafel</div>

    {#if fertig(quiz) && !rueck}
      <div class="ende">
        <p><b>Alle {anzahl} Plätze gekonnt.</b> {quiz.falsch ? `${quiz.falsch}-mal daneben, schwer waren ${quiz.schwer.length}.` : 'Ohne Fehler.'}</p>
        <div class="zeile wrap">
          {#if quiz.schwer.length}<button class="knopf haupt" onclick={() => neu([...quiz.schwer])}>Die {quiz.schwer.length} schweren üben</button>{/if}
          <button class="knopf {quiz.schwer.length ? 'leise' : 'haupt'}" onclick={() => neu()}>Noch eine Runde</button>
        </div>
      </div>
    {:else}
      <p class="frage">Wer sitzt auf dem leuchtenden Platz?</p>
      <div class="namen" role="group" aria-label="Namen zur Wahl">
        {#each gezeigt.namen as sid (sid)}
          {@const s = wer(sid)}
          {#if s}
            <button class="name" class:richtig={!!rueck && sid === belegung[rueck.platz]} class:daneben={!!rueck && !rueck.ok && sid === rueck.gewaehlt}
              disabled={!!rueck} onclick={() => tippen(sid)}>{name(s)}</button>
          {/if}
        {/each}
      </div>
      <p class="klein leise">Daneben getippt? Der Platz kommt gleich noch einmal. Nichts wird gespeichert.</p>
    {/if}
  {/if}
</section>

<style>
  .quiz { display: flex; flex-direction: column; gap: 12px; }
  .kopfzeile { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .kopfzeile h2 { margin: 0; }
  .kopfzeile .knopf { margin-left: auto; }
  .wisch { overflow-x: auto; }
  .raster { display: grid; --fuge: 6px; --gang: 28px; }
  .zelle { min-height: 52px; border-radius: var(--leo-r-m); display: grid; place-items: center; font-size: 13px; font-weight: 600; padding: 4px; text-align: center; overflow: hidden; }
  .zelle.tisch { background: var(--leo-flaeche-leise); border: 1px solid var(--leo-linie); }
  .zelle.tisch:not(.belegt) { background: transparent; border-style: dashed; opacity: .6; }
  .zelle.gekonnt { color: var(--leo-leise); font-weight: 500; }
  .zelle.jetzt { background: var(--leo-akzent-hell); border: 3px solid var(--leo-akzent); color: var(--leo-akzent); font-size: 22px; font-weight: 750; }
  .zelle.jetzt.gut { font-size: 13px; }
  .zelle.jetzt.falsch { background: var(--leo-warnung-hell); border-color: var(--leo-warnung); color: var(--leo-warnung); font-size: 13px; }
  .tafel { text-align: center; border-top: 3px solid var(--leo-linie); margin: 4px 20% 0; padding-top: 4px; }
  .frage { font-weight: 650; margin: 4px 0 0; }
  .namen { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px; }
  .name { min-height: 56px; border-radius: var(--leo-r-l); border: 1px solid var(--leo-linie); background: var(--leo-karte); font-size: 16px; font-weight: 650; color: var(--leo-tinte); padding: 8px 12px; }
  .name:hover:not(:disabled) { border-color: var(--leo-akzent); }
  .name.richtig { border: 2px solid var(--leo-akzent); background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .name.daneben { border: 2px solid var(--leo-warnung); background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .ende p { margin: 0 0 10px; }
  @media (max-width: 720px) {
    .raster { --fuge: 4px; --gang: 16px; }
    .zelle { min-height: 36px; font-size: 11px; line-height: 1.15; }
    .zelle.jetzt { font-size: 18px; }
    .name { min-height: 50px; }
    .namen { grid-template-columns: 1fr; }
  }
</style>
