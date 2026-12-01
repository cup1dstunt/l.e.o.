<script lang="ts">
  import type { Kurs } from '$lib/typen';
  import type { Snippet } from 'svelte';
  import { app } from '$lib/speicher.svelte';
  import { kursReiter } from '$lib/module';
  import Seitenkopf from './Seitenkopf.svelte';
  let { kurs, aktiv, info = '', rechts }: { kurs: Kurs; aktiv: 'noten' | 'stunde' | 'planung' | 'sitzplan' | 'anwesenheit' | 'muendlich' | 'gruppenarbeit' | 'auswertung'; info?: string; rechts?: Snippet } = $props();
  // Am Handy den aktiven Reiter ins Bild holen (B8), sonst steht z. B. „Auswertung“ außerhalb
  let nav = $state<HTMLElement>();
  $effect(() => {
    void aktiv;
    const a = nav?.querySelector<HTMLElement>('a.aktiv');
    // UI-Runde 01.12.: die Reihe beginnt mit dem Reiter davor. Geht das am Ende nicht ganz, blendet links ein Verlauf aus,
    // statt dass die Reihe sichtbar mitten im Wort beginnt.
    const vor = a?.previousElementSibling as HTMLElement | null;
    if (nav && a && a.offsetLeft + a.offsetWidth > nav.clientWidth - 32) nav.scrollLeft += (vor ?? a).getBoundingClientRect().left - nav.getBoundingClientRect().left;
    links = !!nav && nav.scrollLeft > 2;
  });
  let links = $state(false);
</script>

<Seitenkopf titel={kurs.name} info={info || `Schüler (${kurs.schueler.length}) · Raum ${kurs.raum} · ${kurs.profil}`} {rechts} aktionsZeile klein>
  {#snippet unten()}
    <nav class="reiter" class:links aria-label="Kursansichten" bind:this={nav} onscroll={() => (links = !!nav && nav.scrollLeft > 2)}>
      {#each kursReiter(app.d?.einstellungen) as r (r.aktiv)}
        <a href="{r.pfad}{kurs.id}" class:aktiv={aktiv === r.aktiv}>{r.text}</a>
      {/each}
    </nav>
  {/snippet}
</Seitenkopf>

<style>
  /* Höhe fest (E135): Reiterzeile immer gleich, Kopfbereich darüber regelt Seitenkopf */
  .reiter { display: flex; gap: 28px; margin-top: 6px; overflow-x: auto; scrollbar-width: none; }
  /* Wisch-Hinweis (Testrunde B8): rechts weich auslaufen, solange weitere Reiter folgen */
  @media (max-width: 720px) {
    .reiter { gap: 22px; margin-top: 2px; mask-image: linear-gradient(to right, #000 calc(100% - 40px), transparent); -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 40px), transparent); padding-right: 32px; }
    .reiter.links { mask-image: linear-gradient(to right, transparent, #000 48px, #000 calc(100% - 40px), transparent); -webkit-mask-image: linear-gradient(to right, transparent, #000 48px, #000 calc(100% - 40px), transparent); }
  }
  .reiter a { padding: 10px 2px 12px; text-decoration: none; color: var(--leo-leise); border-bottom: 3px solid transparent; white-space: nowrap; }
  .reiter a.aktiv { color: var(--leo-tinte); font-weight: 700; border-color: var(--leo-akzent); }
</style>
