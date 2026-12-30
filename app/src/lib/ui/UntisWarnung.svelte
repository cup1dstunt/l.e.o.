<script lang="ts">
  import { geraeteKey } from '$lib/edition';
  // Deutliche Warnung bei WebUntis-Problemen (E207): abgelehnter Schlüssel, falsche Geräteuhr, anhaltende Fehler,
  // kein Schlüssel auf diesem Gerät. Ohne Fehler und bei frischem Stand: nichts. Sonst leiser Hinweis zum Stand.
  import { app } from '$lib/speicher.svelte';
  import { untisAuto, untisErneut, MERK } from '$lib/untisauto.svelte';
  import { untisWarnung } from '$lib/untisauto';

  let { jetzt, leise = true }: { jetzt: Date; leise?: boolean } = $props(); // leise: auch den ruhigen Stand-Hinweis zeigen
  const d = app.d!;
  const anmeldung: 'schluessel' | 'passwort' = (() => {
    try { return JSON.parse(localStorage.getItem(geraeteKey(MERK)) ?? '{}').art ?? 'schluessel'; } catch { return 'schluessel'; }
  })();

  const w = $derived(untisWarnung({
    art: untisAuto.art, fehler: untisAuto.fehler, seit: untisAuto.seit, anmeldung,
    uhrAbweichung: untisAuto.uhrAbweichung, schluesselHier: untisAuto.schluesselHier,
    auto: d.einstellungen.untisAuto !== false, abgerufen: d.einstellungen.untis?.abgerufen
  }, jetzt));
</script>

{#if w?.stufe === 'stark'}
  <section class="untiswarnung" role="alert" aria-labelledby="untiswarnung-titel">
    <span class="zeichen" aria-hidden="true">!</span>
    <div class="inhalt">
      <h2 id="untiswarnung-titel">{w.titel}</h2>
      <p>{w.text}</p>
      <div class="zeile wrap knoepfe">
        {#if w.knopf === 'schluessel'}
          <a class="knopf haupt" href="/mehr/anmeldungen?neu=untis">{anmeldung === 'passwort' ? 'Passwort' : 'Schlüssel'}{untisAuto.art === 'schluessel' ? ' neu' : ''} eintragen</a>
        {/if}
        {#if w.knopf === 'erneut' || w.erneut}
          <button class="knopf {w.knopf === 'erneut' ? 'haupt' : 'leise'}" onclick={() => untisErneut()} disabled={untisAuto.laeuft}>{untisAuto.laeuft ? 'Versuche …' : 'Erneut versuchen'}</button>
        {/if}
        <a class="klein mehr" href="/mehr/webuntis">Mehr zu WebUntis ›</a>
      </div>
    </div>
  </section>
{:else if w && leise}
  <p class="standhinweis klein">{w.text} <a href="/mehr/webuntis">Jetzt abgleichen</a></p>
{/if}

<style>
  .untiswarnung { display: flex; gap: 14px; align-items: flex-start; margin: 0 0 14px; padding: 14px 16px; border: 1.5px solid var(--leo-warnung); border-left-width: 6px; border-radius: var(--leo-r-m); background: var(--leo-warnung-hell); color: var(--leo-tinte); }
  .zeichen { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: var(--leo-warnung); color: #fff; font-weight: 800; }
  .inhalt { min-width: 0; }
  h2 { margin: 2px 0 4px; font-size: var(--leo-text-l, 1.1rem); }
  p { margin: 0 0 10px; line-height: 1.5; max-width: 760px; }
  .knoepfe { gap: 10px; align-items: center; }
  .mehr { color: var(--leo-tinte); }
  .standhinweis { margin: 0 0 10px; padding: 8px 12px; border: 1px dashed var(--leo-linie); border-radius: var(--leo-r-m); color: var(--leo-leise); }
</style>
