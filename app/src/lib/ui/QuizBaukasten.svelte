<script lang="ts">
  import { tick, type Snippet } from 'svelte';
  import { ARTEN, arten, quizArt, artWechseln, neueFrage, verschieben, doppeln, levelAnlegen, levelLoeschen, zeiten, type QuizArt, type Level } from '$lib/quizbau';
  import { faktorText, stufeVon, MAX_FOLIEN } from '$lib/wettkampf';
  import type { MitVorlage } from '$lib/typen';
  import QuizFelder from './QuizFelder.svelte';

  let { folien = $bindable(), stufen = $bindable(), fehler, einstellungen }: {
    folien: MitVorlage[]; stufen: Level[]; fehler: { meldung: string; index: number }[]; einstellungen: Snippet
  } = $props();
  let aktiv = $state(0);
  let zu = $state<number[]>([]);
  let geloescht = $state<{ folie: MitVorlage; index: number } | null>(null);
  const level = $derived(Array.from({ length: Math.max(1, stufen.length) }, (_, i) => i + 1));
  const auswahl = $derived(folien[aktiv]);
  let ziel = $state<number | null>(null);
  let zieht = $state(false);
  async function zeigen(i: number) {
    aktiv = i;
    zu = zu.filter(n => n !== stufeVon(folien[i]));
    await tick();
    document.getElementById('quizfrage-' + i)?.focus();
  }
  function neu(art: QuizArt, n: number) {
    if (folien.length >= MAX_FOLIEN) return;
    const f = neueFrage(art, stufen.length ? n : undefined);
    const danach = folien.findIndex(x => stufeVon(x) > n);
    const i = danach < 0 ? folien.length : danach;
    folien.splice(i, 0, f);
    void zeigen(i);
  }
  function kopieren(i: number) {
    if (folien.length >= MAX_FOLIEN) return;
    folien = doppeln(folien, i);
    void zeigen(i + 1);
  }
  function entfernen(i: number) {
    geloescht = { folie: folien[i], index: i };
    folien.splice(i, 1);
    aktiv = Math.max(0, Math.min(i, folien.length - 1));
  }
  function zurueck() {
    if (!geloescht || folien.length >= MAX_FOLIEN) return;
    const { folie, index } = geloescht;
    const i = Math.min(index, folien.length);
    folien.splice(i, 0, folie);
    geloescht = null;
    void zeigen(i);
  }
  function bewegen(i: number, n: number, pos?: number) {
    const neu = verschieben(folien, i, n, pos);
    const zielIndex = pos ?? neu.findLastIndex(f => stufeVon(f) === n);
    folien = neu;
    void zeigen(zielIndex);
  }
  function levelNeu() { ({ folien, stufen } = levelAnlegen(folien, stufen)); }
  function levelWeg(n: number) {
    ({ folien, stufen } = levelLoeschen(folien, stufen, n));
    zu = []; geloescht = null;
  }
  function unter(e: PointerEvent) { return document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-karte],[data-levelziel]'); }
  function ziehen(e: PointerEvent) {
    if (!zieht) return;
    const rand = 65;
    if (e.clientY < rand || e.clientY > innerHeight - rand) window.scrollBy(0, e.clientY < rand ? -35 : 35);
    const karte = unter(e)?.dataset.karte;
    ziel = karte === undefined ? null : Number(karte);
  }
  function ablegen(e: PointerEvent, i: number) {
    if (!zieht) return;
    zieht = false; ziel = null;
    const d = unter(e)?.dataset;
    if (d?.karte !== undefined) {
      const j = Number(d.karte);
      if (i !== j) bewegen(i, stufeVon(folien[j]), j);
    } else if (d?.levelziel) bewegen(i, Number(d.levelziel));
  }
</script>

{#snippet griff(i: number)}
  <button class="chip griff" aria-label={'Frage ' + (i+1) + ' ziehen'} onpointerdown={e => { if (!e.isPrimary || e.button !== 0) return; zieht = true; e.currentTarget.setPointerCapture(e.pointerId); }} onpointermove={ziehen} onpointerup={e => ablegen(e,i)} onpointercancel={() => { zieht = false; ziel = null; }}>⠿</button>
{/snippet}
{#snippet artenwahl(i: number)}
  <div class="leiste" aria-label="Frageart">{#each arten as a}<button class="chip" aria-pressed={quizArt(folien[i]) === a} onclick={() => folien[i] = artWechseln(folien[i], a)}>{ARTEN[a]}</button>{/each}</div>
{/snippet}
{#snippet aktionen(i: number)}
  <div class="leiste">
    <button class="chip" aria-label="Nach oben" disabled={!i} onclick={() => bewegen(i, stufeVon(folien[i-1]), i-1)}>↑</button>
    <button class="chip" aria-label="Nach unten" disabled={i === folien.length-1} onclick={() => bewegen(i, stufeVon(folien[i+1]), i+1)}>↓</button>
    <button class="chip" disabled={folien.length >= MAX_FOLIEN} onclick={() => kopieren(i)}>Doppeln</button>
    <button class="chip" onclick={() => entfernen(i)}>Löschen</button>
  </div>
{/snippet}
{#snippet eigenschaften(f: MitVorlage, i: number)}
  <div class="leiste fuss"><span>Zeit</span>{#each f.sek !== undefined && !zeiten.includes(f.sek) ? [...zeiten,f.sek] : zeiten as s}<button class="chip" aria-pressed={s === f.sek} onclick={() => f.sek = s}>{s === undefined ? 'wie Runde' : s === 0 ? 'ohne' : s+' s'}</button>{/each}
    {#if f.art === 'quiz' || f.risiko}<button class="chip" aria-pressed={!!f.risiko} onclick={() => { if (f.risiko) delete f.risiko; else f.risiko = true; }}>Risiko</button>{/if}
    {#if stufen.length}<label>Level <select aria-label="Level der Frage" class="eingabe" value={stufeVon(f)} onchange={e => bewegen(i,Number(e.currentTarget.value))}>{#each level as l}<option value={l}>{l}</option>{/each}</select></label>{/if}
  </div>
{/snippet}
{#snippet stand()}
  <section class="karte"><h3>Übersicht</h3><p>{folien.length} Fragen · {level.length} Level · {folien.filter(f => f.risiko).length} Risiko</p>
    <p class="klein leise">{arten.map(a => ARTEN[a] + ' ' + folien.filter(f => quizArt(f) === a).length).join(' · ')}</p>
    {#if fehler.length}<ul class="fehler">{#each fehler as x}<li>{#if x.index >= 0}<button class="chip" onclick={() => zeigen(x.index)}>Frage {x.index+1}</button> {/if}{x.meldung}</li>{/each}</ul>{:else}<strong>✓ Bereit zum Spielen</strong>{/if}
  </section>
{/snippet}
{#if geloescht}<div class="leiste" role="status">Frage gelöscht <button class="chip" disabled={folien.length >= MAX_FOLIEN} onclick={zurueck}>Rückgängig</button></div>{/if}
<div class="bau">
  <div class="haupt">
    {#each level as n}
      {#if stufen.length}
        <header class="leiste level" data-levelziel={n}><button class="chip" aria-expanded={!zu.includes(n)} onclick={() => zu = zu.includes(n) ? zu.filter(x => x !== n) : [...zu,n]}>Level {n} {zu.includes(n) ? '▸' : '▾'}</button>
          <input class="eingabe" aria-label={'Name Level '+n} maxlength="80" bind:value={stufen[n-1].name} placeholder="Levelname" />
          <select class="eingabe" aria-label={'Faktor Level '+n} bind:value={stufen[n-1].faktor}>{#each [...new Set([1,1.5,2,2.5,3,stufen[n-1].faktor])] as x}<option value={x}>{faktorText(x)}</option>{/each}</select>
          <span>{folien.filter(x => stufeVon(x) === n).length} Fragen</span>
          {#if n > 1}<button class="chip" onclick={() => levelWeg(n)}>Level löschen</button>{/if}
        </header>
      {/if}
      {#if !zu.includes(n)}
        {#each folien as f, i (f)}
          {#if stufeVon(f) === n}
            {@const meldungen = fehler.filter(x => x.index === i)}
            <article data-karte={i} class="karte frage" class:problem={meldungen.length > 0} class:ziel={ziel === i} onfocusin={() => aktiv = i}>
              <div class="leiste">{@render griff(i)}<b>Frage {i+1}</b>{@render aktionen(i)}</div>
              {@render artenwahl(i)}
              <input id={'quizfrage-'+i} aria-label="Fragetext" class="eingabe fragefeld" maxlength="300" placeholder="Frage eingeben" bind:value={f.text} />
              <QuizFelder bind:f={folien[i]} />
              {@render eigenschaften(f,i)}
              {#each meldungen as x}<p class="fehler">{x.meldung}</p>{/each}
            </article>
          {/if}
        {/each}
        <div class="leiste neu" data-levelziel={n}><b>+ Frage in Level {n}</b>{#each arten as a}<button class="chip" disabled={folien.length >= MAX_FOLIEN} onclick={() => neu(a,n)}>{ARTEN[a]}</button>{/each}</div>
      {/if}
    {/each}
    <button class="knopf" disabled={stufen.length >= 5} onclick={levelNeu}>+ Level</button>
  </div>
  <aside><section class="karte"><h3>Runde</h3>{@render einstellungen()}</section>{@render stand()}
    {#if auswahl}<section class="karte"><h3>Vorschau Tafel</h3><div class="miniatur"><small>Frage {aktiv+1} · {ARTEN[quizArt(auswahl)]}</small><h3>{auswahl.text || 'Fragetext'}</h3>
      <div class="raster">{#each auswahl.optionen ?? auswahl.muster ?? [] as o,j}<span>{auswahl.art === 'quiz' ? String.fromCharCode(65+j)+' · ' : ''}{o}</span>{/each}</div>
      {#if auswahl.art === 'schaetzen'}Zahl schätzen{/if}</div></section>{/if}
  </aside>
</div>
<style>
  .bau {display:grid;grid-template-columns:minmax(0, 1fr) minmax(210px, 26%);gap:16px;align-items:start}
  .haupt,aside {display:grid;gap:12px;min-width:0}
  .frage {display:grid;gap:8px;min-width:0}
  .leiste {display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .frage :global(.chip) {justify-self:start}
  aside {position:sticky;top:8px;max-height:calc(100vh - 16px);overflow:auto}
  .level .eingabe {width:auto;max-width:100%}
  h3,p {margin:0 0 8px}
  .fragefeld {width:100%;font-weight:650}
  .fuss {border-top:1px solid var(--leo-linie-fein);padding-top:8px}
  .neu,.miniatur {padding:12px;border-radius:var(--leo-r-m);background:var(--leo-flaeche-leise)}
  .neu {border:1px dashed var(--leo-linie)}
  .raster {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
  .raster span {background:var(--leo-karte);border:1px solid var(--leo-linie);padding:6px;overflow-wrap:anywhere}
  .griff {touch-action:none;cursor:grab}
  .problem {border-color:var(--leo-warnung)}
  .fehler {color:var(--leo-warnung)}
  .ziel {outline:3px solid var(--leo-akzent)}
  [aria-pressed=true] {color:var(--leo-akzent);border-color:var(--leo-akzent);background:var(--leo-akzent-hell)}
  .bau :global(:is(button,input,select)) {min-height:44px}
  @media(max-width:999px){.bau {grid-template-columns:minmax(0,1fr)} aside {position:static;max-height:none}}
</style>
