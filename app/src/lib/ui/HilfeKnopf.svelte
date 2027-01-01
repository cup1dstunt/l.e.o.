<script lang="ts">
  // Fragezeichen mit Hilfekarte zu einer Mitmach-Art (Phase 2, P2-2). Funktioniert per Tipp, Klick, Enter/Leertaste und Fokus.
  // Escape oder ein Tipp daneben schließt, der Fokus geht zurück an den Knopf. Escape wird abgefangen, damit ein umgebendes
  // Fenster (z. B. das Stundenblatt) nicht mit schließt.
  import { muster, type Format } from '$lib/formatbeispiele';
  import { sozialform } from '$lib/formatwahl';
  import { MIT_HILFE } from '$lib/mithilfe';
  import { artName } from '$lib/mitmachen';
  import { tick } from 'svelte';
  let { art, klein = false, verwenden, beschriftet = false }: { art: Format; beschriftet?: boolean; klein?: boolean; verwenden?: (index: number, probe: boolean) => void } = $props();
  const h = $derived(art === 'wettkampf' || art === 'ablauf' ? {
    zweck: art === 'ablauf' ? 'Mehrere Fragen und Formate in einer gemeinsamen Runde verbinden.' : 'Die Klasse beantwortet Quizfragen und sammelt Punkte.',
    dauer: '', vorbereitung: ['Fragen auswählen und Reihenfolge prüfen.'],
    ablauf: { du: 'Starte die Runde und wechsle zur nächsten Frage.', klasse: 'Die Klasse antwortet am eigenen Gerät.', tafel: art === 'ablauf' ? 'Ergebnisse je Frage.' : 'Punkte und Rangliste.' },
    beispiele: [], ergebnis: 'Vergleicht die Lösungen in der Klasse.'
  } : MIT_HILFE[art]);
  const name = $derived(art === 'wettkampf' ? 'Neues Quiz' : art === 'ablauf' ? 'Ablauf erstellen' : artName(art));
  const liste = $derived(muster[art] ?? []);
  let index = $state(0);
  const beispiel = $derived(liste[index]);
  function starten(probe: boolean) { zu(); verwenden?.(index, probe); }
  let offen = $state(false);
  let knopf: HTMLButtonElement | undefined = $state();
  let karte: HTMLElement | undefined = $state();
  const id = `hilfe-${Math.random().toString(36).slice(2, 8)}`;

  async function auf(e: Event) {
    e.stopPropagation(); e.preventDefault();
    offen = true;
    await tick();
    karte?.focus();
  }
  function zu() { offen = false; knopf?.focus(); }
  function taste(e: KeyboardEvent) {
    if (!offen) return;
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); zu(); }
    else if (e.key === 'Tab' && karte) {
      const f = [...karte.querySelectorAll<HTMLElement>('button, summary, [href], [tabindex]:not([tabindex="-1"])')];
      if (!f.length) { e.preventDefault(); return; }
      const erst = f[0], letzt = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === erst || document.activeElement === karte)) { e.preventDefault(); letzt.focus(); }
      else if (!e.shiftKey && document.activeElement === letzt) { e.preventDefault(); erst.focus(); }
    }
  }
  $effect(() => {
    if (!offen) return;
    window.addEventListener('keydown', taste, true);
    return () => window.removeEventListener('keydown', taste, true);
  });
</script>

{#if h}
  <button bind:this={knopf} type="button" class={beschriftet ? 'knopf' : 'hk'} class:klein aria-label={beschriftet ? 'Beispiele & Probelauf · ' + name : 'Hilfe zu ' + name} aria-haspopup="dialog" aria-expanded={offen} aria-controls={offen ? id : undefined} onclick={auf}>{beschriftet ? 'Beispiele & Probelauf' : '?'}</button>
  {#if offen}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="hg" onclick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) zu(); }}>
      <div {id} class="hkarte" class:auswahl={!!verwenden} role="dialog" aria-modal="true" aria-labelledby="{id}-t" tabindex="-1" bind:this={karte}>
        <header>
          <h2 id="{id}-t">{name}</h2>
          <button type="button" class="knopf leise" onclick={zu}>Schließen</button>
        </header>
        {#if verwenden && beispiel}
          <p>{h.zweck}</p>
          <div class="zeile wrap klein">
            <span>{h.dauer ? h.dauer.replace(/(\d+)( je |$)/, '$1 Min.$2') : 'Je nach Umfang'}</span>
            <span>{sozialform(art)}</span>
            <span>{art === 'galerie' ? '1 Handy je Gruppe' : ['duell','peer'].includes(art) ? '1 Gerät pro Paar' : 'Mit Handys'}</span>
          </div>
          <div class="zeile wrap" role="group" aria-label="Beispiel aus">
            <span class="klein leise">Beispiel aus</span>
            {#each liste as x, i}<button type="button" class="chip" aria-pressed={i === index} onclick={() => index = i}>{x.fach}</button>{/each}
          </div>
          <p><b>Auftrag:</b> {beispiel.text}</p>
          <div class="schritte klein">
            <div><b>1 · Du</b><br/>{h.ablauf.du}</div>
            <div><b>2 · {art === 'galerie' ? 'Gruppen' : 'Klasse'}</b><br/>{h.ablauf.klasse}</div>
            <div><b>3 · Tafel</b><br/>{h.ablauf.tafel}</div>
          </div>
          <span class="klein leise">{art === 'galerie' ? 'Tafel nach der Freigabe · erfundene Abgaben' : 'Mögliches Ergebnis'}</span>
          <div class="vorschau klein">
            {#each beispiel.ergebnis as text, i}<div>{#if art === 'galerie'}<b>Gruppe {i + 1}</b><br/>{/if}{text}</div>{/each}
          </div>
          <details>
            <summary>Vorbereiten und Ergebnis</summary>
            <p>{h.vorbereitung.join(' ')} {h.ergebnis}</p>
            {#each h.beispiele as x}<p class="klein">{x.fach} · {x.text}</p>{/each}
          </details>
          <div class="zeile wrap">
            <button type="button" class="knopf haupt" onclick={() => starten(false)}>Mit diesem Beispiel anlegen</button>
            <button type="button" class="knopf" onclick={() => starten(true)}>Probelauf</button>
          </div>
        {:else}
        <p class="zweck"><b>Wozu:</b> {h.zweck}</p>
        <h3>Vorbereiten</h3>
        <ul>{#each h.vorbereitung as v}<li>{v}</li>{/each}</ul>
        <h3>So läuft es</h3>
        <dl>
          <dt>Du</dt><dd>{h.ablauf.du}</dd>
          <dt>Klasse</dt><dd>{h.ablauf.klasse}</dd>
          <dt>Tafel</dt><dd>{h.ablauf.tafel}</dd>
        </dl>
        <h3>Ergebnis</h3>
        <p>{h.ergebnis}</p>
        <h3>Beispiele</h3>
        <ul>{#each h.beispiele as bsp}<li><b>{bsp.fach}:</b> {bsp.text}</li>{/each}</ul>
        <p class="klein leise">Dauer ca. {h.dauer} Minuten.</p>
        {/if}
      </div>
    </div>
  {/if}
{/if}

<style>
  .hk { min-width: 32px; min-height: 32px; border-radius: var(--leo-r-pill); border: 1px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-akzent); font-weight: 700; cursor: pointer; padding: 0; line-height: 1; }
  .hk.klein { min-width: 28px; min-height: 28px; font-size: 14px; }
  .hk:focus-visible { outline: 3px solid var(--leo-akzent); outline-offset: 2px; }
  .hg { position: fixed; inset: 0; z-index: 200; background: rgba(0, 0, 0, .35); display: flex; align-items: center; justify-content: center; padding: 16px; }
  .hkarte { background: var(--leo-karte); color: var(--leo-tinte); border-radius: var(--leo-r-xl); box-shadow: var(--leo-schatten-pop); max-width: 560px; width: 100%; max-height: min(calc(88vh / var(--lz, 1)), 720px); overflow: auto; padding: 18px 20px; text-align: left; font-weight: 400; }
  .auswahl { display:flex; flex-direction:column; gap:12px; max-width:790px; }
  .auswahl .zeile { gap:8px; }
  .auswahl .zeile.klein span { background:var(--leo-akzent-hell); padding:4px 10px; border-radius:20px; }
  .schritte, .vorschau { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,165px),1fr)); gap:8px; }
  .schritte div, .vorschau div { border:1px solid var(--leo-linie); padding:10px; border-radius:var(--leo-r-m); }
  .vorschau { background:#17343b; padding:10px; border-radius:var(--leo-r-m); }
  .vorschau div { background:var(--leo-karte); }
  summary { cursor:pointer; font-weight:600; }
  .hkarte:focus { outline: none; }
  header { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  h2 { margin: 0; font-size: 20px; }
  h3 { margin: 14px 0 4px; font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: var(--leo-leise); }
  ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 3px; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 0; }
  dt { font-weight: 650; }
  dd { margin: 0; }
  .hkarte p { margin: 0; }
  .zweck { margin-top: 10px !important; }
  .hkarte p.klein { margin-top: 12px; }
  .klein { font-size: var(--leo-text-s); }
  .leise { color: var(--leo-leise); }
</style>
