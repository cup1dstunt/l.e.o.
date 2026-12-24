<script lang="ts">
  // Lernlandkarte als Straße (E278): die Ansicht für die Klasse, an der Tafel und auf Papier. Schmal schlängelt sie sich
  // von oben nach unten, breit in Serpentinen. Nur Farben aus design/tokens.css.
  import type { KannPunkt, Lernkarte, LernStation } from '$lib/typen';
  import { hier, ART_NAME } from '$lib/lernkarte';

  let { karte, je, heute, gewaehlt, waehlen, spalten }: {
    karte: Lernkarte;
    je: Map<string, KannPunkt[]>;
    heute?: number; // aktueller Block der Reihe
    gewaehlt?: string;
    waehlen?: (s: LernStation) => void;
    spalten?: number; // fest (Ausdruck), sonst nach Breite
  } = $props();

  let breite = $state(360);
  const n = $derived(spalten ?? (breite >= 1100 ? 4 : breite >= 700 ? 3 : 1));
  type Ort = { x: number; y: number } & ({ art: 'schild'; titel: string; nr: number } | { art: 'station'; s: LernStation; nr: number });
  const punkte = $derived.by(() => {
    let nr = 0;
    const folge = karte.etappen.flatMap((e, i) => [
      { art: 'schild' as const, titel: e.titel || `Etappe ${i + 1}`, nr: i + 1 },
      ...e.stationen.map((s) => ({ art: 'station' as const, s, nr: ++nr }))
    ]);
    const zeile = n === 1 ? 96 : 200;
    return folge.map((p, i): Ort => {
      if (n === 1) return { ...p, x: i % 2 ? 80 : 20, y: 56 + i * zeile };
      const r = Math.floor(i / n), c = r % 2 ? n - 1 - (i % n) : i % n;
      return { ...p, x: ((c + 0.5) / n) * 100, y: 50 + r * zeile + (c % 2 ? 36 : 0) }; // leicht geschwungen
    });
  });
  const hoehe = $derived((punkte.at(-1)?.y ?? 0) + (n === 1 ? 70 : 160));
  const weg = $derived(punkte.map((p, i) => {
    if (!i) return `M ${p.x} 0 L ${p.x} ${p.y}`;
    const a = punkte[i - 1];
    if (Math.floor((i - 1) / n) === Math.floor(i / n)) return `C ${(a.x + p.x) / 2} ${a.y} ${(a.x + p.x) / 2} ${p.y} ${p.x} ${p.y}`;
    // Kurve: schmal als S, breit als Bogen am Zeilenende (nach außen)
    if (n === 1) return `C ${a.x} ${(a.y + p.y) / 2} ${p.x} ${(a.y + p.y) / 2} ${p.x} ${p.y}`;
    const aus = a.x > 50 ? Math.min(99, a.x + 100 / n / 1.6) : Math.max(1, a.x - 100 / n / 1.6);
    return `C ${aus} ${a.y} ${aus} ${p.y} ${p.x} ${p.y}`;
  }).join(' '));
  // Landschaft am Rand, rein zur Zierde
  const deko = $derived(punkte.filter((_, i) => i % 2 === 0).map((p, i) => ({
    y: p.y + (n === 1 ? 20 : 70), x: n === 1 ? (p.x < 50 ? 5 : 95) : ((i * 37) % 88) + 4, baum: i % 3 !== 2
  })));
</script>

<div class="land" class:schmal={n === 1} bind:clientWidth={breite} style:height="{hoehe}px" style:--spalte="{100 / n}%">
  <svg class="strasse" viewBox="0 0 100 {hoehe}" preserveAspectRatio="none" aria-hidden="true">
    <path class="rand" d={weg} /><path class="belag" d={weg} /><path class="mitte" d={weg} />
  </svg>
  {#each deko as d}
    <svg class="deko" style:left="{d.x}%" style:top="{d.y}px" viewBox="0 0 32 32" aria-hidden="true">
      {#if d.baum}<path d="M16 3 L25 18 H20 L27 27 H5 L12 18 H7 Z" /><path class="stamm" d="M15 27h2v4h-2z" />
      {:else}<path d="M1 28 L11 11 L17 20 L22 14 L31 28 Z" />{/if}
    </svg>
  {/each}
  <ol>
    {#each punkte as p (p.art === 'station' ? p.s.id : 'e' + p.nr)}
      <li class={p.art} class:rechts={n === 1 && p.x < 50} style:left="{p.x}%" style:top="{p.y}px">
        {#if p.art === 'schild'}
          <span class="knoten"><span class="punkt">⚑</span><b class="text">{p.titel}</b></span>
        {:else}
          <button type="button" class="knoten" class:wahl={p.s.art !== 'pflicht'} class:an={gewaehlt === p.s.id} onclick={() => waehlen?.(p.s)} data-test="strasse-station">
            <span class="punkt">{p.nr}</span>
            <span class="text">
              <b>{p.s.titel || 'Station'}</b>
              <small>{[p.s.art === 'pflicht' ? '' : ART_NAME[p.s.art], je.get(p.s.id)?.length ? `${je.get(p.s.id)!.length} × Ich kann` : ''].filter(Boolean).join(' · ')}</small>
              {#if hier(p.s, heute)}<em>Wir sind hier</em>{/if}
            </span>
          </button>
        {/if}
      </li>
    {/each}
  </ol>
</div>

<style>
  .land { position: relative; overflow: hidden; border-radius: var(--leo-r-l); background: var(--leo-akzent-hell); print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  .strasse { position: absolute; inset: 0; width: 100%; height: 100%; }
  .strasse path { fill: none; vector-effect: non-scaling-stroke; stroke-linecap: round; }
  .rand { stroke: var(--leo-karte); stroke-width: 36; }
  .belag { stroke: var(--leo-leise); stroke-width: 28; }
  .mitte { stroke: var(--leo-karte); stroke-width: 2.5; stroke-dasharray: 10 10; }
  .deko { position: absolute; width: 30px; height: 30px; translate: -50% -50%; fill: var(--leo-akzent); opacity: .28; }
  ol { list-style: none; margin: 0; padding: 0; }
  li { position: absolute; width: 0; height: 0; }
  .knoten { position: absolute; display: block; width: 44px; height: 44px; translate: -50% -50%; }
  li button { background: none; border: 0; padding: 0; font: inherit; color: inherit; cursor: pointer; }
  .punkt { display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--leo-akzent); color: var(--leo-auf-akzent); border: 4px solid var(--leo-karte); font-weight: 700; }
  .wahl .punkt { background: var(--leo-karte); color: var(--leo-akzent); border: 3px dashed var(--leo-akzent); }
  .an .punkt { outline: 4px solid var(--leo-akzent); }
  .schild .punkt { background: var(--leo-stern-hell); color: var(--leo-stern-text); }
  .text { position: absolute; left: 50%; translate: -50% 0; top: 50px; width: max-content; max-width: min(210px, 22cqw); text-align: center; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: 10px; padding: 6px 10px; overflow-wrap: anywhere; }
  .schild .text { border-color: var(--leo-stern); background: var(--leo-stern-hell); }
  .text b, .text small { display: block; }
  .text small { color: var(--leo-leise); font-size: 12px; }
  .text em { display: inline-block; font-style: normal; font-size: 12px; font-weight: 700; color: var(--leo-stern-text); background: var(--leo-stern-hell); border: 1px solid var(--leo-stern); border-radius: 99px; padding: 0 8px; }
  /* schmal: Schild neben der Straße */
  .schmal .text { left: auto; right: 52px; top: 50%; translate: 0 -50%; text-align: right; max-width: 46cqw; }
  .schmal .rechts .text { right: auto; left: 52px; text-align: left; }
  .land { container-type: inline-size; }
</style>
