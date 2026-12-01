<script lang="ts">
  // Weg zur Klausur (P22, E169): Blöcke von heute bis zur nächsten Klausur als Spalten, Reihen als Balken,
  // Puffer gestrichelt, Ferien zusammengefasst. Ampel: passt, knapp, zu spät.
  import type { PlanBlock } from '$lib/semester';
  import type { KannListe } from '$lib/typen';
  import { wegZurKlausur, ampelText, klausurName } from '$lib/klausurplan';
  import { datumWt, datumKurz } from '$lib/hilfen';

  let { bloecke, heute, kursId, ton, kannListen = [], onassistent }: {
    bloecke: PlanBlock[]; heute: string; kursId: string; ton: (reiheId: string) => number; kannListen?: KannListe[]; onassistent: (datum: string) => void;
  } = $props();

  const klausuren = $derived(bloecke.filter((b) => b.datum >= heute && b.zustand === 'unterricht' && b.klausur));
  let gewaehlt = $state<string | null>(null);
  const w = $derived(wegZurKlausur(bloecke, heute, klausuren.some((k) => k.datum === gewaehlt) ? gewaehlt! : undefined));
  const kann = $derived(w ? kannListen.find((k) => k.leistungId && w.klausur.leistungen.some((l) => l.id === k.leistungId)) : undefined);
  const wt = (iso: string) => datumWt(iso).split(',')[0];
</script>

<section class="karte">
  {#if !w}
    <div class="zeile wrap">
      <h2 class="raum">Weg zur Klausur</h2>
      <span class="klein leise">In diesem Halbjahr steht keine Klausur mehr im Notenbuch oder in WebUntis.</span>
    </div>
  {:else}
    <div class="kopf">
      <div class="zahlen">
        <div><b>{datumKurz(w.klausur.datum)}</b><span class="klein leise">{w.name}</span></div>
        <div><b class="zahl">{w.verfuegbar}</b><span class="klein leise">Blöcke bis dahin</span></div>
        <div><b class="zahl">{w.verplant}</b><span class="klein leise">verplant</span></div>
        <div><b class="zahl">{w.puffer}</b><span class="klein leise">Puffer</span></div>
      </div>
      <div class="ampel {w.ampel}"><span class="punkt"></span>{ampelText(w)}</div>
    </div>
    <div class="zeile wrap leiste">
      {#if klausuren.length > 1}
        {#each klausuren as k (k.datum)}
          <button class="pille" aria-pressed={k.datum === w.klausur.datum} onclick={() => (gewaehlt = k.datum)}>{klausurName(k)} · {datumKurz(k.datum)}</button>
        {/each}
      {/if}
      <span class="raum"></span>
      {#if kann}<a class="pille" href="/kannliste/{kursId}">Kann-Liste: {kann.punkte.length} Punkte</a>{/if}
      <button class="knopf haupt" onclick={() => onassistent(w!.klausur.datum)}>Auf die Klausur hin planen</button>
    </div>
    <div class="rollen">
      <div class="gitter" style="grid-template-columns: repeat({w.spalten.length}, minmax(58px, 1fr))">
        {#each w.spalten as s}
          <div class="spalte {s.art}" class:heute={s.heute} title={s.text ?? ''}>
            {#if s.art === 'block'}<b class="zahl">{s.nr}</b><span>{wt(s.datum)} {datumKurz(s.datum)}</span>
            {:else if s.art === 'ferien'}<b>–</b><span>{s.text}</span>
            {:else if s.art === 'ausfall'}<b>✕</b><span>fällt aus</span>
            {:else}<b>KA</b><span>{datumKurz(s.datum)}</span>{/if}
          </div>
        {/each}
        {#each w.zeilen as z, i}
          <div class="balken t{z.reihe ? ton(z.reihe.id) % 4 : 'p'}" class:puffer={!z.reihe} style="grid-column: {z.von + 1} / {z.bis + 2}; grid-row: {i + 2}" title={z.reihe?.titel || 'Puffer'}>
            <span>{z.reihe ? z.reihe.titel || 'Reihe ohne Titel' : 'Puffer'}</span>
          </div>
        {/each}
      </div>
    </div>
    <p class="klein leise">Ferien und Ausfälle überspringt L.E.O. Länge einer Reihe änderst du unten mit − und +.</p>
  {/if}
</section>

<style>
  .kopf { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
  .zahlen { display: flex; gap: 40px; flex-wrap: wrap; }
  .zahlen div { display: flex; flex-direction: column; }
  .zahlen b { font-size: 26px; font-weight: 750; line-height: 1.15; }
  .ampel { display: inline-flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: var(--leo-r-m); font-weight: 600; background: var(--leo-akzent-hell); color: var(--leo-akzent); max-width: 460px; }
  .ampel.gelb, .ampel.leer { background: var(--leo-stern-hell); color: color-mix(in srgb, var(--leo-stern) 60%, var(--leo-tinte)); }
  .ampel.rot { background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .punkt { width: 10px; height: 10px; border-radius: 50%; background: currentColor; flex: none; }
  .leiste { margin: 14px 0 10px; gap: 6px; }
  .rollen { overflow-x: auto; max-width: 100%; }
  .gitter { display: grid; gap: 6px 0; min-width: min-content; grid-auto-rows: auto; }
  .spalte { display: flex; flex-direction: column; align-items: center; padding: 6px 2px; font-size: 11px; color: var(--leo-leise); background: var(--leo-flaeche-leise); border-left: 1px solid var(--leo-linie-fein); text-align: center; line-height: 1.25; }
  .spalte b { color: var(--leo-tinte); font-size: 12px; }
  .spalte.heute { background: var(--leo-auswahl); }
  .spalte.ferien { background: repeating-linear-gradient(135deg, var(--leo-taste) 0 6px, var(--leo-flaeche-leise) 6px 12px); }
  .spalte.ausfall b { color: var(--leo-leise); }
  .spalte.klausur { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .spalte.klausur b { color: var(--leo-auf-akzent); }
  .balken { height: 30px; margin: 0 3px; border-radius: 7px; display: flex; align-items: center; padding: 0 10px; font-size: 12px; font-weight: 500; color: var(--leo-auf-akzent); background: var(--ton); overflow: hidden; white-space: nowrap; }
  .balken span { overflow: hidden; text-overflow: ellipsis; }
  .t0 { --ton: var(--leo-akzent); }
  .t1 { --ton: color-mix(in srgb, var(--leo-akzent) 62%, var(--leo-karte)); }
  .t2 { --ton: color-mix(in srgb, var(--leo-akzent) 82%, var(--leo-tinte)); }
  .t3 { --ton: color-mix(in srgb, var(--leo-akzent) 38%, var(--leo-karte)); color: var(--leo-tinte); }
  .balken.puffer { background: repeating-linear-gradient(135deg, var(--leo-stern-hell) 0 6px, var(--leo-karte) 6px 12px); color: color-mix(in srgb, var(--leo-stern) 60%, var(--leo-tinte)); border: 1px dashed var(--leo-stern); }
  p { margin: 8px 0 0; }
  @media (max-width: 700px) { .zahlen { gap: 18px; } .zahlen b { font-size: 20px; } }
</style>
