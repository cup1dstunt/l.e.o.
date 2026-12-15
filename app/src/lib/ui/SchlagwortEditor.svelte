<script lang="ts">
  // Schlagwörter einer Aktivität bearbeiten (E244). Arbeitet auf einem Entwurf: erst „Speichern“ schreibt, Escape und „Abbrechen“ verwerfen alles.
  import { untrack } from 'svelte';
  import { schlagwoerterAusText, schlagwortDazu, schlagwoerterBereinigen, MAX_SCHLAGWORT, MAX_SCHLAGWOERTER } from '$lib/sammlung';
  let { liste, vorschlaege, titel, speichern, abbrechen }: {
    liste: string[]; vorschlaege: string[]; titel: string; speichern: (neu: string[]) => void; abbrechen: () => void;
  } = $props();

  let entwurf = $state<string[]>(untrack(() => schlagwoerterBereinigen(liste)));
  let eingabe = $state('');
  let meldung = $state('');
  let feld: HTMLInputElement | undefined = $state();
  $effect(() => { feld?.focus(); });

  const frei = $derived.by(() => {
    const q = eingabe.trim().toLocaleLowerCase('de');
    const belegt = new Set(entwurf.map((x) => x.toLocaleLowerCase('de')));
    return vorschlaege.filter((w) => !belegt.has(w.toLocaleLowerCase('de')) && (!q || w.toLocaleLowerCase('de').includes(q))).slice(0, 8);
  });
  const voll = $derived(entwurf.length >= MAX_SCHLAGWOERTER);

  function dazu(roh: string) {
    let hinweis = '';
    for (const teil of schlagwoerterAusText(roh)) {
      const r = schlagwortDazu(entwurf, teil);
      entwurf = r.liste;
      if (r.grund === 'doppelt') hinweis = `„${teil}“ ist schon dabei.`;
      if (r.grund === 'voll') hinweis = `Höchstens ${MAX_SCHLAGWOERTER} Schlagwörter.`;
    }
    meldung = hinweis;
    eingabe = '';
  }
  function taste(e: KeyboardEvent) {
    if (e.isComposing) return;
    if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (eingabe.trim()) dazu(eingabe); else speichernKlick(); }
    else if (e.key === ',' || e.key === ';') { e.preventDefault(); dazu(eingabe); }
    else if (e.key === 'Backspace' && !eingabe && entwurf.length) entwurf = entwurf.slice(0, -1);
  }
  function weg(w: string) { entwurf = entwurf.filter((x) => x !== w); meldung = `„${w}“ entfernt, wird erst mit „Speichern“ übernommen.`; feld?.focus(); }
  function speichernKlick() {
    if (eingabe.trim()) dazu(eingabe); // ein noch nicht bestätigtes Wort geht nicht verloren
    speichern(entwurf);
  }
  function aussen(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); abbrechen(); }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="editor" role="group" aria-label={`Schlagwörter für ${titel}`} data-test="schlagwort-editor" onkeydown={aussen}>
  <div class="zeile wrap">
    {#each entwurf as w (w)}
      <button type="button" class="wort" onclick={() => weg(w)} aria-label={`${w} entfernen`} title="Entfernen">{w}<svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
    {/each}
    <input bind:this={feld} class="eingabe" type="text" bind:value={eingabe} onkeydown={taste} maxlength={MAX_SCHLAGWORT} disabled={voll}
      placeholder={voll ? 'Mehr geht nicht' : 'z. B. B1, Outlining, Marketing'} aria-label="Neues Schlagwort" autocomplete="off" enterkeyhint="done" />
  </div>
  {#if frei.length && !voll}
    <div class="zeile wrap vorschlaege" role="group" aria-label="Vorhandene Schlagwörter">
      <span class="klein leise">Schon benutzt:</span>
      {#each frei as w (w)}<button type="button" class="chip" onclick={() => { dazu(w); feld?.focus(); }}>{w}</button>{/each}
    </div>
  {/if}
  <p class="klein leise meldung" aria-live="polite">{meldung || 'Mit Enter oder Komma hinzufügen. Nur du siehst diese Wörter, sie gehen nicht in geteilte Dateien.'}</p>
  <div class="zeile wrap">
    <button type="button" class="pille primaer" onclick={speichernKlick} data-test="schlagwort-speichern">Speichern</button>
    <button type="button" class="pille" onclick={abbrechen} data-test="schlagwort-abbrechen">Abbrechen</button>
  </div>
</div>

<style>
  .editor { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; padding: 10px; border: 1px dashed var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-flaeche-leise); min-width: 0; }
  .wrap { flex-wrap: wrap; gap: 6px; align-items: center; }
  .eingabe { flex: 1; min-width: 150px; }
  .wort { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; overflow-wrap: anywhere; font: inherit; font-size: 13px; min-height: 32px; padding: 0 10px; border-radius: var(--leo-r-pill); border: 1px solid var(--leo-akzent); background: var(--leo-akzent-hell); color: var(--leo-akzent); cursor: pointer; }
  .wort:hover { background: var(--leo-karte); }
  .meldung { margin: 0; }
  .primaer { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
</style>
