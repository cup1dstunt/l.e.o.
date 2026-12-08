<script lang="ts">
  // Speicherstand (P2, I23, E137): zeigt jederzeit, ob alles gesichert ist oder etwas auf das Netz wartet.
  // `art = 'nav'`: in der Navigation links/rechts, immer sichtbar.
  // `art = 'schwebend'`: am Handy (Navigation unten) nur, wenn etwas nicht in Ordnung ist, damit nichts stört.
  import { app, abgleich, netzMelden, tagesstandLage } from '$lib/speicher.svelte';
  import { speicherstand } from '$lib/speicherstand';

  let { art = 'nav' }: { art?: 'nav' | 'schwebend' } = $props();

  $effect(() => {
    netzMelden(navigator.onLine);
    const an = () => netzMelden(true), aus = () => netzMelden(false);
    addEventListener('online', an);
    addEventListener('offline', aus);
    return () => { removeEventListener('online', an); removeEventListener('offline', aus); };
  });

  const s = $derived(speicherstand({
    gespeichert: app.gespeichert, fehler: app.fehler, verbunden: abgleich.verbunden, online: abgleich.online,
    laeuft: abgleich.laeuft, abgleichFehler: abgleich.fehler, warten: abgleich.warten, zuletzt: abgleich.zuletzt,
    tagesstand: tagesstandLage.zuletzt, tagesstandFehler: tagesstandLage.fehler
  }));
  // Kurzes „Speichert …“ beim Tippen nicht aufblitzen lassen: erst nach einer Sekunde zeigen
  let zeigeLaeuft = $state(false);
  $effect(() => {
    if (s.stufe !== 'laeuft') { zeigeLaeuft = false; return; }
    const t = setTimeout(() => (zeigeLaeuft = true), 1000);
    return () => clearTimeout(t);
  });
  const sichtbar = $derived(art === 'nav' || s.stufe === 'wartet' || s.stufe === 'fehler');
  const stufe = $derived(s.stufe === 'laeuft' && !zeigeLaeuft ? 'ruhig' : s.stufe);
</script>

{#if sichtbar}
  <a class="stand {art} {stufe}" href="/mehr#sicherung" title={s.lang} aria-label={s.lang}>
    <span class="punkt" aria-hidden="true"></span>
    <span class="text">
      <b>{stufe === 'ruhig' ? (abgleich.verbunden ? 'Alles gesichert' : 'Gespeichert') : s.kurz}</b>
      {#if s.zusatz && stufe !== 'ruhig'}<span class="zusatz">{s.zusatz}</span>{/if}
    </span>
  </a>
{/if}

<style>
  .stand { display: flex; align-items: center; gap: 6px; text-decoration: none; color: var(--leo-leise); font-size: var(--leo-text-xs); line-height: 1.25; }
  .text { display: flex; flex-direction: column; min-width: 0; }
  .text b { font-weight: 600; color: var(--leo-tinte); }
  .zusatz { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .punkt { flex: none; width: 8px; height: 8px; border-radius: var(--leo-r-pill); background: var(--leo-akzent); }
  .ruhig .punkt { background: var(--leo-akzent); }
  .laeuft .punkt { background: transparent; border: 2px solid var(--leo-akzent); width: 6px; height: 6px; }
  .wartet .punkt { background: var(--leo-stern); }
  .wartet b { color: var(--leo-stern-text); }
  .fehler .punkt { background: var(--leo-warnung); }
  .fehler b { color: var(--leo-warnung); }

  /* Navigation: schmal (76 px), zwei Zeilen untereinander */
  .nav { width: 76px; flex-direction: column; gap: 3px; text-align: center; padding: 6px 0 10px; }
  .nav .text { align-items: center; max-width: 72px; }
  .nav .zusatz { max-width: 72px; white-space: normal; }

  /* Handy: kleine Pille über der unteren Navigation */
  .schwebend {
    position: fixed; right: 12px; bottom: calc(156px + env(safe-area-inset-bottom)); z-index: 30; /* über der Hinweisleiste */
    background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-pill);
    padding: 6px 12px; box-shadow: var(--leo-schatten-pop); max-width: calc(100vw - 24px);
  }
  .schwebend .text { flex-direction: row; gap: 6px; }
  .schwebend.wartet { background: var(--leo-stern-hell); border-color: var(--leo-stern); }
  .schwebend.fehler { background: var(--leo-warnung-hell); border-color: var(--leo-warnung); }
</style>
