<script lang="ts">
  import type { Kurs } from '$lib/typen';
  import type { Snippet } from 'svelte';
  import { app } from '$lib/speicher.svelte';
  import { kursReiter } from '$lib/module';
  import { stundenHeute } from '$lib/hilfen';
  import Seitenkopf from './Seitenkopf.svelte';
  import { schluesselText } from '$lib/bildungsgang';
  let { kurs, aktiv, info = '', rechts, zurueck }: { kurs: Kurs; aktiv: 'noten' | 'stunde' | 'planung' | 'sitzplan' | 'anwesenheit' | 'muendlich' | 'gruppenarbeit' | 'auswertung' | 'kannliste' | 'abgaben'; info?: string; rechts?: Snippet; zurueck?: { href: string; text: string } } = $props();

  // D16 (04.12.): auf allen Geräten dieselben vier Reiter in fester Reihenfolge, der Rest liegt hinter „Mehr“.
  // Steht man auf einem Reiter aus „Mehr“, trägt der Knopf dessen Namen, damit man sieht, wo man ist.
  const FEST = ['stunde', 'noten', 'sitzplan', 'planung'];
  const alle = $derived(kursReiter(app.d?.einstellungen));
  const vorne = $derived(FEST.map((id) => alle.find((r) => r.aktiv === id)).filter((r) => !!r));
  const hinten = $derived(alle.filter((r) => !FEST.includes(r.aktiv)));
  const hintenAktiv = $derived(hinten.find((r) => r.aktiv === aktiv));
  // Punkt am Reiter „Stunde“, solange die Stunde dieser Klasse läuft
  let jetzt = $state(new Date());
  $effect(() => { const t = setInterval(() => (jetzt = new Date()), 60_000); return () => clearInterval(t); });
  const laeuft = $derived(!!app.d && stundenHeute(app.d, jetzt).laeuft?.kursId === kurs.id);

  let offen = $state(false);
  let rahmen = $state<HTMLElement>();
  function aussen(e: PointerEvent) { if (offen && rahmen && !rahmen.contains(e.target as Node)) offen = false; }
</script>

<svelte:window onpointerdown={aussen} />

<Seitenkopf titel={kurs.name} info={info || `Schüler (${kurs.schueler.length}) · Raum ${kurs.raum} · ${schluesselText(kurs)}`} {rechts} {zurueck} aktionsZeile klein>
  {#snippet unten()}
    <nav class="reiter" aria-label="Kursansichten">
      {#each vorne as r (r.aktiv)}
        <a href="{r.pfad}{kurs.id}" class:aktiv={aktiv === r.aktiv}>{r.text}{#if r.aktiv === 'stunde' && laeuft}<span class="live" title="Läuft gerade"></span>{/if}</a>
      {/each}
      {#if hinten.length}
        <div class="mehr" bind:this={rahmen}>
          <button class:aktiv={!!hintenAktiv} aria-expanded={offen} aria-haspopup="true" onclick={() => (offen = !offen)}><span class="mtext">{hintenAktiv?.text ?? 'Mehr'}</span> <span aria-hidden="true">▾</span></button>
          {#if offen}
            <div class="menue" role="menu">
              {#each hinten as r (r.aktiv)}
                <a role="menuitem" href="{r.pfad}{kurs.id}" class:aktiv={aktiv === r.aktiv} onclick={() => (offen = false)}>{r.text}</a>
              {/each}
            </div>
          {/if}
        </div>
      {/if}
    </nav>
  {/snippet}
</Seitenkopf>

<style>
  /* Höhe fest (E135): Reiterzeile immer gleich, Kopfbereich darüber regelt Seitenkopf */
  .reiter { display: flex; gap: 28px; margin-top: 6px; }
  @media (max-width: 720px) { .reiter { gap: 18px; margin-top: 2px; justify-content: space-between; } }
  .reiter a, .mehr > button { padding: 10px 2px 12px; text-decoration: none; color: var(--leo-leise); border: 0; border-bottom: 3px solid transparent; white-space: nowrap; background: none; font: inherit; }
  .reiter a.aktiv, .mehr > button.aktiv { color: var(--leo-tinte); font-weight: 700; border-color: var(--leo-akzent); }
  .live { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--leo-akzent); margin-left: 6px; vertical-align: middle; }
  .mehr { position: relative; min-width: 0; }
  /* EF7: Am Handy darf der Mehr-Reiter mit langem Namen („Gruppenarbeit“) die Seite nicht verbreitern */
  @media (max-width: 440px) {
    .reiter { gap: 10px; }
    .mehr > button { display: flex; gap: 4px; max-width: 100%; }
    .mtext { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  }
  .menue {
    position: absolute; top: calc(100% + 4px); right: 0; z-index: 30; min-width: 200px; display: flex; flex-direction: column; padding: 6px;
    background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); box-shadow: var(--leo-schatten-pop);
  }
  .menue a { padding: 0 12px; min-height: 44px; display: flex; align-items: center; border: 0; border-radius: var(--leo-r-m); color: var(--leo-tinte); }
  .menue a:hover { background: var(--leo-flaeche-leise); }
  .menue a.aktiv { background: var(--leo-akzent-hell); font-weight: 700; }
</style>
