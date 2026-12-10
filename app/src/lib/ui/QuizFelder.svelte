<script lang="ts">
  import type { MitVorlage } from '$lib/typen';
  import { quizArt } from '$lib/quizbau';
  import { zahlLesen, zahlSchreiben } from '$lib/wettkampf';
  let { f = $bindable(), buehne = false }: { f: MitVorlage; buehne?: boolean } = $props();
  const art = $derived(quizArt(f));
  const wort = $derived(art === 'quiz' ? 'Antwort' : art === 'reihenfolge' ? 'Schritt' : art === 'frei' ? 'Musterlösung' : 'Begriff');
  const min = $derived(art === 'reihenfolge' ? 3 : art === 'frei' ? 1 : 2);
  const max = $derived(art === 'quiz' ? 6 : art === 'zuordnen' ? 10 : 8);
  const texte = $derived((art === 'frei' ? f.muster : f.optionen) ?? []);
  function entfernen(i: number) {
    texte.splice(i, 1);
    f.loesung?.splice(i, 1);
    if (art === 'quiz' && f.richtig !== undefined) f.richtig = f.richtig === i ? 0 : f.richtig > i ? f.richtig - 1 : f.richtig;
  }
  function schritt(von: number, nach: number) {
    if (nach >= 0 && nach < texte.length) texte.splice(nach, 0, ...texte.splice(von, 1));
  }
  function ablegen(e: PointerEvent, i: number) {
    const ziel = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-schritt]');
    if (ziel && ziel.parentElement === (e.currentTarget as HTMLElement).closest('[data-schritt]')?.parentElement) schritt(i, Number(ziel.dataset.schritt));
  }
  function kategorieWeg(i: number) {
    f.kategorien?.splice(i, 1);
    f.loesung = f.loesung?.map(x => x === i ? 0 : x > i ? x - 1 : x);
  }
  const format = (n: number | undefined) => n === undefined || !Number.isFinite(n) ? '' : zahlSchreiben(n).replace('.', ',');
</script>

{#if art === 'wahr'}
  <div class="wahl">{#each ['wahr', 'falsch'] as o, j}<button class="knopf" aria-pressed={f.richtig === j} onclick={() => f.richtig = j}>{o}</button>{/each}</div>
{:else if art === 'schaetzen'}
  <div class="wahl">
    <label>Lösung<input class="eingabe" inputmode="decimal" value={format(f.richtig)} oninput={e => f.richtig = zahlLesen(e.currentTarget.value)} /></label>
    <label>0 Punkte ab ±<input class="eingabe" inputmode="decimal" placeholder={format(Math.abs(f.richtig ?? 0) / 2)} value={format(f.toleranz)} oninput={e => f.toleranz = e.currentTarget.value.trim() ? zahlLesen(e.currentTarget.value) ?? NaN : undefined} /></label>
  </div>
  <small>Volle Punkte bis ±5 %{f.richtig !== undefined ? ' (±' + format(Math.abs(f.richtig) * .05) + ')' : ''}. Ohne eigene Toleranz gelten 50 %.</small>
{:else}
  {#if art === 'zuordnen'}
    <div class="wahl">{#each f.kategorien ?? [] as kat, k}<label>Kategorie {k + 1}<input class="eingabe" maxlength="40" value={kat} oninput={e => f.kategorien![k] = e.currentTarget.value} /></label>
      <button class="chip" aria-label={'Kategorie ' + (k+1) + ' entfernen'} disabled={(f.kategorien?.length ?? 0) <= 2} onclick={() => kategorieWeg(k)}>×</button>{/each}
      <button class="chip" disabled={(f.kategorien?.length ?? 0) >= 5} onclick={() => f.kategorien?.push('')}>+ Kategorie</button></div>
  {/if}
  <div class="antworten" class:kacheln={art === 'quiz'}>
    {#each texte as t, j}
      <div class="antwort" data-schritt={art === 'reihenfolge' ? j : undefined}>
        {#if art === 'quiz'}<button class="chip loesung" aria-label={'Richtig ' + String.fromCharCode(65+j)} aria-pressed={f.richtig === j} onclick={() => f.richtig = j}>{f.richtig === j ? '●' : '○'} {String.fromCharCode(65+j)}</button>{/if}
        {#if art === 'reihenfolge'}<button class="chip griff" aria-label={'Schritt ' + (j+1) + ' ziehen'} onpointerdown={e => e.currentTarget.setPointerCapture(e.pointerId)} onpointerup={e => ablegen(e,j)}>⠿ {j+1}</button>{/if}
        {#if buehne && art === 'quiz'}
          <textarea rows="2" class="eingabe kacheltext" aria-label={wort + ' ' + (j+1)} maxlength="120" value={t} oninput={e => texte[j] = e.currentTarget.value.replace(/[\r\n]+/g,' ')}></textarea>
        {:else}
        <input aria-label={wort + ' ' + (j+1)} maxlength={art === 'frei' ? 200 : art === 'zuordnen' ? 80 : 120} class="eingabe raum" value={t} oninput={e => texte[j] = e.currentTarget.value} />
        {/if}
        {#if art === 'zuordnen'}{#each f.kategorien ?? [] as k, n}<button class="chip" aria-pressed={f.loesung?.[j] === n} onclick={() => f.loesung![j] = n}>{k || 'Kategorie ' + (n+1)}</button>{/each}{/if}
        {#if art === 'reihenfolge'}<button class="chip" aria-label="Schritt nach oben" disabled={!j} onclick={() => schritt(j,j-1)}>↑</button><button class="chip" aria-label="Schritt nach unten" disabled={j === texte.length-1} onclick={() => schritt(j,j+1)}>↓</button>{/if}
        <button class="chip" aria-label={wort + ' ' + (j+1) + ' entfernen'} disabled={texte.length <= min} onclick={() => entfernen(j)}>×</button>
      </div>
    {/each}
  </div>
  <button class="chip" disabled={texte.length >= max} onclick={() => { texte.push(''); if (art === 'zuordnen') f.loesung?.push(0); }}>+ {wort}</button>
  {#if art === 'frei'}<small>Kurz, 1 bis 5 Wörter.</small>{/if}
{/if}
<style>
  .kacheltext {width:100%;font:inherit;line-height:1.35;resize:vertical;min-height:64px;color:inherit;background:transparent;border-color:transparent;padding:4px}
  .kacheltext:focus {border-color:var(--leo-akzent)}
  .antworten {display:grid;gap:6px;margin:8px 0}
  .antwort,.wahl {display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  .antwort input {width:8em;min-width:5em;flex:1}
  label {display:grid;gap:3px;color:var(--leo-leise);font-size:.875rem}
  .wahl input {max-width:12em}
  [aria-pressed=true] {background:var(--leo-akzent-hell);border-color:var(--leo-akzent);color:var(--leo-akzent)}
  .griff {touch-action:none;cursor:grab}
  small {display:block;color:var(--leo-leise);margin-top:5px}
</style>
