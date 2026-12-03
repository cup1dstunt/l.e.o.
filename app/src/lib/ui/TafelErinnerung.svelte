<script lang="ts">
  // Reiter „Erinnerung“ der Tafel-Ansicht (E182, aus Leo’clock): Uhrzeit groß, „in 5 … 45 min“ oder eigene Uhrzeit
  // (10:35, 1035, 835), dazu ein Text. Nur für heute; eine Uhrzeit, die schon vorbei ist, wird mit Hinweis abgelehnt.
  import { onMount } from 'svelte';
  import { erinnerungen, erinnerungenLaden, erinnerungDazu, erinnerungWeg } from '$lib/erinnerung.svelte';
  import { erinnerungZeit, hhmm, tonVorbereiten } from '$lib/tafeluhr';

  let jetzt = $state(Date.now());
  onMount(() => { erinnerungenLaden(); const t = setInterval(() => (jetzt = Date.now()), 1000); return () => clearInterval(t); });

  let zeit = $state(0);
  let gewaehlt = $state<number | undefined>(); // Minuten der gewählten Pille
  let um = $state('');
  let text = $state('');
  let fehler = $state('');
  function inMin(m: number) {
    const r = erinnerungZeit({ inMin: m });
    if ('fehler' in r) { zeit = 0; gewaehlt = undefined; um = ''; fehler = r.fehler; return; }
    zeit = r.zeit; gewaehlt = m; um = hhmm(r.zeit); fehler = '';
  }
  function ausFeld() {
    gewaehlt = undefined;
    if (!um.trim()) { zeit = 0; fehler = ''; return; }
    const r = erinnerungZeit({ uhr: um });
    if ('fehler' in r) { zeit = 0; fehler = r.fehler; return; }
    zeit = r.zeit; um = hhmm(r.zeit); fehler = '';
  }
  function stellen(e: SubmitEvent) {
    e.preventDefault();
    if (!zeit) return;
    if (zeit <= Date.now()) { zeit = 0; fehler = 'Diese Uhrzeit ist heute schon vorbei. Erinnerungen gelten nur für denselben Tag.'; return; }
    tonVorbereiten(); // Safari/iPad: Ton erst nach einer Geste erlaubt
    erinnerungDazu(zeit, text);
    zeit = 0; gewaehlt = undefined; um = ''; text = ''; fehler = '';
  }
</script>

<main class="erinnerung">
  <p class="uhr">{hhmm(jetzt)}</p>
  {#if erinnerungen.liste.length}
    <ul class="liste">
      {#each erinnerungen.liste as e (e.id)}
        <li><span><span class="zeit">{hhmm(e.zeit)}</span>{#if e.text}{e.text}{:else}<span class="leise">Erinnerung</span>{/if}</span>
          <button class="weg" aria-label="Erinnerung löschen" onclick={() => erinnerungWeg(e.id)}>×</button></li>
      {/each}
    </ul>
  {:else}
    <p class="leise keine">Keine Erinnerung gestellt.</p>
  {/if}
  <section class="einrichten karte">
    <div class="zeile wrap">
      <span class="klein leise">Wann</span>
      {#each [5, 10, 15, 30, 45] as m}<button class="pille" aria-pressed={gewaehlt === m && !!zeit} onclick={() => inMin(m)}>in {m} min</button>{/each}
      <label class="pille eigen" class:aktiv={!!zeit && gewaehlt === undefined}>
        <input type="text" inputmode="numeric" maxlength="5" placeholder="Eingabe Zeitpunkt" aria-label="Eingabe Zeitpunkt (Uhrzeit)"
          bind:value={um} oninput={() => (fehler = '')} onblur={ausFeld} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ausFeld(); e.currentTarget.blur(); } }} />
      </label>
    </div>
    <form class="zeile" onsubmit={stellen}>
      <input class="eingabe" bind:value={text} placeholder="Woran erinnern? z. B. Hausaufgaben ansagen" aria-label="Text der Erinnerung" />
      <button class="knopf haupt" disabled={!zeit}>Erinnerung stellen</button>
    </form>
    {#if fehler}<p class="klein rot" role="status">{fehler}</p>{/if}
    <p class="klein leise">Klingelt in L.E.O. auf diesem Gerät, solange L.E.O. offen ist, auch außerhalb der Tafel. Nur für heute.</p>
  </section>
</main>

<style>
  .erinnerung { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; padding: 16px 0; }
  .uhr { font-size: clamp(64px, 12vw, 150px); font-weight: 800; margin: 0; font-variant-numeric: tabular-nums; line-height: 1; }
  .liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; width: min(900px, 100%); }
  .liste li { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-left: 6px solid var(--leo-akzent); border-radius: var(--leo-r-xl); padding: 8px 8px 8px 16px; font-size: clamp(18px, 2.2vw, 28px); font-weight: 600; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .zeit { color: var(--leo-akzent); font-variant-numeric: tabular-nums; margin-right: .8em; }
  .weg { border: 0; background: transparent; color: var(--leo-leise); font-size: 28px; min-width: 44px; min-height: 44px; cursor: pointer; }
  .keine { font-size: 22px; margin: 0; }
  .einrichten { width: min(900px, 100%); display: flex; flex-direction: column; gap: 12px; padding: 16px; }
  .einrichten form { gap: 8px; }
  .einrichten form input { flex: 1; min-width: 0; }
  .wrap { flex-wrap: wrap; gap: 6px; }
  .rot { color: var(--leo-warnung); font-weight: 600; margin: 0; }
  .einrichten p { margin: 0; }
  .eigen { padding: 0 14px; cursor: text; }
  .eigen:focus-within, .eigen.aktiv { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .eigen input { width: 9.5em; min-height: 26px; border: 0; background: transparent; font: inherit; color: var(--leo-tinte); padding: 0; }
  .eigen input:focus { outline: none; }
</style>
