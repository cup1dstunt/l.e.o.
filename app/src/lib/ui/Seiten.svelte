<script lang="ts">
  // Tafelstandard: Was nicht auf die Tafel passt, wird geblättert statt gescrollt (volle Seiten, „Seite x von y“).
  // Teilt die Einträge der Kinder zeilenweise auf Seiten auf; ohne Tafel (.beamer) bleibt alles, wie es ist.
  import type { Snippet } from 'svelte';
  let { children }: { children: Snippet } = $props();
  const TEILE = '.karten > *, .fbox > li, .themen > li, .verteilung > div, .wand article, .beitraege > article, .balken > .b, .aeste > section';
  let box = $state<HTMLDivElement>();
  let seite = $state(0);
  let anzahl = $state(1);
  let nachher = 0;

  function teilen() {
    if (!box) return;
    const teile = [...box.querySelectorAll<HTMLElement>(TEILE)];
    for (const t of teile) delete t.dataset.weg;
    const tafel = box.closest<HTMLElement>('.beamer');
    if (!tafel || !teile.length) { anzahl = 1; return; }
    const masse = teile.map((el) => ({ el, r: el.getBoundingClientRect() })).sort((a, b) => a.r.top - b.r.top);
    // Platz bis zum unteren Rand, abzüglich dessen, was darunter noch steht (Zähler, „Als Nächstes“)
    let unten = tafel.getBoundingClientRect().top + tafel.clientHeight - parseFloat(getComputedStyle(tafel).paddingBottom);
    for (let e = box.parentElement!.lastElementChild; e && e !== box && !e.hasAttribute('data-blaettern'); e = e.previousElementSibling) unten -= e.getBoundingClientRect().height + 16;
    const leiste = tafel.querySelector('.folgeleiste');
    if (leiste) unten = Math.min(unten, leiste.getBoundingClientRect().top - 8);
    if (box.getBoundingClientRect().bottom <= unten + 1) { anzahl = 1; seite = 0; return; }
    unten -= parseFloat(getComputedStyle(box).fontSize) * 3.5; // Platz für die Blätterleiste
    const seiten: HTMLElement[][] = [];
    let anfang = masse[0].r.top, ende = masse[0].r.top;
    const platz = unten - anfang;
    for (const { el, r } of masse) {
      if (!seiten.length || r.bottom - anfang > platz) {
        // neue Seite; Einträge derselben Zeile bleiben zusammen
        if (!seiten.length || r.top > anfang + 1) { seiten.push([]); if (seiten.length > 1) anfang = r.top; }
      }
      seiten[seiten.length - 1].push(el);
      ende = Math.max(ende, r.bottom);
    }
    anzahl = seiten.length;
    seite = Math.min(seite, anzahl - 1);
    seiten.forEach((s, i) => { if (i !== seite) for (const el of s) el.dataset.weg = ''; });
  }
  const neu = () => { cancelAnimationFrame(nachher); nachher = requestAnimationFrame(teilen); };
  const blaettern = (n: number) => { seite = Math.max(0, Math.min(anzahl - 1, seite + n)); teilen(); };
  function taste(e: KeyboardEvent) {
    if (anzahl < 2 || (e.target as HTMLElement).closest?.('input, textarea, select')) return;
    // PageUp/PageDown senden auch Presenter („Klicker“)
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); blaettern(1); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); blaettern(-1); }
  }
  $effect(() => {
    if (!box) return;
    const mo = new MutationObserver(neu);
    mo.observe(box, { childList: true, subtree: true, characterData: true });
    const ro = new ResizeObserver(neu);
    ro.observe(box.closest('.beamer') ?? box);
    neu();
    return () => { mo.disconnect(); ro.disconnect(); cancelAnimationFrame(nachher); };
  });
</script>

<svelte:window onkeydown={taste} />

<div bind:this={box} class="seiten">{@render children()}</div>
{#if anzahl > 1}
  <nav class="blaettern" data-blaettern aria-label="Seiten">
    <button class="knopf" onclick={() => blaettern(-1)} disabled={seite === 0} aria-label="Vorige Seite">‹</button>
    <span aria-live="polite">Seite {seite + 1} von {anzahl}</span>
    <button class="knopf" onclick={() => blaettern(1)} disabled={seite === anzahl - 1} aria-label="Nächste Seite">›</button>
  </nav>
{/if}

<style>
  .seiten { min-width: 0; }
  .seiten :global([data-weg]) { display: none !important; }
  .blaettern { display: flex; align-items: center; justify-content: center; gap: 1em; }
  .blaettern button { min-width: 4em; min-height: 2.4em; font-size: inherit; line-height: 1; }
</style>
