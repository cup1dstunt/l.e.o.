<script lang="ts">
  // Reiter „Weg“ der Klausur-Karte (E169, E212): Blöcke von heute bis zur Klausur als Spalten, Reihen als Balken,
  // Puffer gestrichelt. Darunter die Stoff-Spur: welcher Klausurinhalt in welcher Stunde drankommt. Am PC ziehen,
  // überall auch antippen: Inhalt antippen, dann „hier“ an der Stunde. Ein Inhalt darf auf mehreren Stunden liegen.
  import type { Kurs, Leistung, KlausurInhalt } from '$lib/typen';
  import type { PlanBlock } from '$lib/semester';
  import { ampelText, type WegZurKlausur } from '$lib/klausurplan';
  import { staende, ablegen, wegnehmen } from '$lib/klausurstoff';
  import { LEVEL } from '$lib/kannliste';
  import { datumWt, datumKurz } from '$lib/hilfen';
  import { speichern } from '$lib/speicher.svelte';

  let { w, kurs, l, bloecke, heute, ton, onassistent, onstoff }: {
    w: WegZurKlausur; kurs: Kurs; l?: Leistung; bloecke: PlanBlock[]; heute: string; ton: (reiheId: string) => number; onassistent: (datum: string) => void; onstoff: () => void;
  } = $props();

  const wt = (iso: string) => datumWt(iso).split(',')[0];
  const st = $derived(l ? staende(l, bloecke, kurs.lernstoff, heute) : []);
  const ohne = $derived(st.filter((s) => s.art === 'ohne'));
  const inhalte = $derived(st.map((s) => s.inhalt));
  const inStunde = (schluessel: string) => inhalte.filter((i) => kurs.lernstoff[schluessel]?.klausurStoff?.includes(i.id));
  const spurZeile = $derived(w.zeilen.length + 2);

  // Auswahl zum Antippen (und beim Ziehen): welcher Inhalt, von welcher Stunde (leer = aus „noch ohne Stunde“)
  let sel = $state<{ id: string; von?: string } | null>(null);
  let ueber = $state<string | null>(null);
  const selInhalt = $derived(sel ? inhalte.find((i) => i.id === sel!.id) : undefined);

  function waehlen(i: KlausurInhalt, von?: string) { sel = sel?.id === i.id && sel.von === von ? null : { id: i.id, von }; }
  function nach(schluessel: string | null, wahl = sel) {
    const i = wahl ? inhalte.find((x) => x.id === wahl.id) : undefined;
    if (!i || !wahl) return;
    if (wahl.von && wahl.von !== schluessel) wegnehmen(kurs.lernstoff, wahl.von, i); // verschieben
    if (schluessel) ablegen(kurs.lernstoff, schluessel, i);
    speichern();
    sel = null;
  }
  function ziehStart(e: DragEvent, i: KlausurInhalt, von?: string) {
    sel = { id: i.id, von };
    e.dataTransfer?.setData('text/plain', i.text);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  }
  function drueber(e: DragEvent, k: string) { if (!sel) return; e.preventDefault(); ueber = k; }
  function fallen(e: DragEvent, schluessel: string | null) { e.preventDefault(); ueber = null; nach(schluessel); }
</script>

<div class="kopf">
  <div class="zahlen">
    <div><b class="zahl">{w.verfuegbar}</b><span class="klein leise">Blöcke bis dahin</span></div>
    <div><b class="zahl">{w.verplant}</b><span class="klein leise">verplant</span></div>
    <div><b class="zahl">{w.puffer}</b><span class="klein leise">Puffer</span></div>
    {#if l && st.length}<div><b class="zahl">{st.length - ohne.length} von {st.length}</b><span class="klein leise">Inhalte verteilt</span></div>{/if}
  </div>
  <div class="zeile wrap">
    {#if ohne.length && w.ampel !== 'rot'}<div class="ampel gelb"><span class="punkt"></span>{ohne.length === 1 ? '1 Inhalt' : `${ohne.length} Inhalte`} noch ohne Stunde</div>
    {:else}<div class="ampel {w.ampel}"><span class="punkt"></span>{ampelText(w)}</div>{/if}
    <button class="knopf haupt" onclick={() => onassistent(w.klausur.datum)}>Auf die Klausur hin planen</button>
  </div>
</div>

<div class="rollen">
  <div class="gitter" style="grid-template-columns: repeat({w.spalten.length}, minmax(86px, 1fr))">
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
    {#if l}
      <div class="spurtitel klein" style="grid-row: {spurZeile}">Klausurstoff in den Stunden{st.length ? ' · ziehen oder antippen zum Verteilen' : ''}</div>
      {#each w.spalten as s, i}
        {#if s.art === 'block' && s.schluessel}
          {@const k = s.schluessel}
          {@const hier = inStunde(k)}
          <div class="zelle" class:ziel={ueber === k} style="grid-column: {i + 1}; grid-row: {spurZeile + 1}" role="list"
            ondragover={(e) => drueber(e, k)} ondragleave={() => (ueber = null)} ondrop={(e) => fallen(e, k)}>
            {#each hier as x (x.id)}
              <button class="stoff" class:ueber={x.bereich === 'ueber'} class:gewaehlt={sel?.id === x.id && sel.von === k} draggable="true"
                ondragstart={(e) => ziehStart(e, x, k)} onclick={() => waehlen(x, k)} title={x.text}><span class="t"><span class="lv">{x.bereich === 'ueber' ? 'Ü' : LEVEL[x.level]}</span>{x.text}</span></button>
            {/each}
            {#if sel && !hier.some((x) => x.id === sel!.id)}<button class="hier klein" onclick={() => nach(k)}>hier</button>{/if}
          </div>
        {:else}
          <div class="zelle leer {s.art}" style="grid-column: {i + 1}; grid-row: {spurZeile + 1}"></div>
        {/if}
      {/each}
    {/if}
  </div>
</div>

{#if l}
  <div class="vorrat" class:ziel={ueber === '-'} role="list" ondragover={(e) => drueber(e, '-')} ondragleave={() => (ueber = null)} ondrop={(e) => fallen(e, null)}>
    <span class="klein leise">Noch ohne Stunde</span>
    {#each ohne as s (s.inhalt.id)}
      <button class="stoff" class:ueber={s.inhalt.bereich === 'ueber'} class:gewaehlt={sel?.id === s.inhalt.id && !sel.von} draggable="true"
        ondragstart={(e) => ziehStart(e, s.inhalt)} onclick={() => waehlen(s.inhalt)}><span class="t"><span class="lv">{s.inhalt.bereich === 'ueber' ? 'Ü' : LEVEL[s.inhalt.level]}</span>{s.inhalt.text}</span></button>
    {/each}
    {#if sel?.von}<button class="knopf leise mini" onclick={() => nach(null)}>„{selInhalt?.text}“ von {datumKurz(sel.von.slice(0, 10))} nehmen</button>
    {:else if !st.length}<button class="knopf leise mini" onclick={onstoff}>Klausurstoff festlegen</button>
    {:else if !ohne.length}<span class="klein leise">Alles verteilt. Hierher ziehen nimmt einen Inhalt wieder von der Stunde.</span>{/if}
  </div>
  {#if sel}<p class="klein auswahl">„{selInhalt?.text}“ gewählt: an einer Stunde auf „hier“ tippen. Noch einmal antippen hebt die Wahl auf.</p>{/if}
{/if}
<p class="klein leise">Ferien und Ausfälle überspringt L.E.O. Liegt ein Inhalt auf einer leeren Stunde, wird er ihr Thema. Länge einer Reihe änderst du unten mit − und +.</p>

<style>
  .kopf { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 12px; }
  .zahlen { display: flex; gap: 40px; flex-wrap: wrap; }
  .zahlen div { display: flex; flex-direction: column; }
  .zahlen b { font-size: 26px; font-weight: 750; line-height: 1.15; }
  .zeile { display: flex; gap: 10px; align-items: center; }
  .wrap { flex-wrap: wrap; }
  .ampel { display: inline-flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: var(--leo-r-m); font-weight: 600; background: var(--leo-akzent-hell); color: var(--leo-akzent); max-width: 460px; }
  .ampel.gelb, .ampel.leer { background: var(--leo-stern-hell); color: var(--leo-stern-text); }
  .ampel.rot { background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .punkt { width: 10px; height: 10px; border-radius: 50%; background: currentColor; flex: none; }
  .rollen { overflow-x: auto; max-width: 100%; }
  .gitter { display: grid; gap: 6px 0; min-width: min-content; grid-auto-rows: auto; }
  .spalte { display: flex; flex-direction: column; align-items: center; padding: 6px 2px; font-size: var(--leo-text-xs); color: var(--leo-leise); background: var(--leo-flaeche-leise); border-left: 1px solid var(--leo-linie-fein); text-align: center; line-height: 1.25; }
  .spalte b { color: var(--leo-tinte); font-size: 12px; }
  .spalte.heute { background: var(--leo-auswahl); }
  .spalte.ferien, .zelle.ferien { background: repeating-linear-gradient(135deg, var(--leo-taste) 0 6px, var(--leo-flaeche-leise) 6px 12px); }
  .spalte.ausfall b { color: var(--leo-leise); }
  .spalte.klausur { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .spalte.klausur b { color: var(--leo-auf-akzent); }
  .balken { height: 30px; margin: 0 3px; border-radius: 7px; display: flex; align-items: center; padding: 0 10px; font-size: 12px; font-weight: 500; color: var(--leo-auf-akzent); background: var(--ton); overflow: hidden; white-space: nowrap; }
  .balken span { overflow: hidden; text-overflow: ellipsis; }
  .t0 { --ton: var(--leo-akzent); }
  .t1 { --ton: color-mix(in srgb, var(--leo-akzent) 62%, var(--leo-karte)); }
  .t2 { --ton: color-mix(in srgb, var(--leo-akzent) 82%, var(--leo-tinte)); }
  .t3 { --ton: color-mix(in srgb, var(--leo-akzent) 38%, var(--leo-karte)); color: var(--leo-tinte); }
  .balken.puffer { background: repeating-linear-gradient(135deg, var(--leo-stern-hell) 0 6px, var(--leo-karte) 6px 12px); color: var(--leo-stern-text); border: 1px dashed var(--leo-stern); }
  .spurtitel { grid-column: 1 / -1; font-weight: 650; color: var(--leo-leise); padding: 8px 4px 0; border-top: 1px solid var(--leo-linie); margin-top: 4px; }
  .zelle { min-height: 64px; border-left: 1px solid var(--leo-linie-fein); padding: 4px; display: flex; flex-direction: column; gap: 4px; border-radius: 6px; }
  .zelle.ziel, .vorrat.ziel { background: var(--leo-akzent-hell); outline: 2px dashed var(--leo-akzent); outline-offset: -3px; }
  .zelle.klausur { background: var(--leo-flaeche-leise); }
  .stoff { text-align: left; font-size: 12px; line-height: 1.25; border-radius: 7px; padding: 5px 7px; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-left: 4px solid var(--leo-akzent); color: var(--leo-tinte); cursor: grab; min-height: 32px; }
  .stoff .t { display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .stoff.ueber { border-left-color: color-mix(in srgb, var(--leo-akzent) 38%, var(--leo-karte)); }
  .stoff.gewaehlt { border-color: var(--leo-akzent); box-shadow: 0 0 0 2px var(--leo-akzent); }
  .lv { font-weight: 700; font-size: var(--leo-text-xs); color: var(--leo-akzent); margin-right: 4px; }
  .hier { border: 1.5px dashed var(--leo-akzent); background: var(--leo-akzent-hell); color: var(--leo-akzent); border-radius: 7px; min-height: 32px; font-weight: 600; }
  .vorrat { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 10px; margin-top: 10px; border: 1px dashed var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-flaeche-leise); }
  .vorrat .stoff { max-width: 260px; }
  .mini { min-height: 32px; padding: 0 10px; }
  .auswahl { margin: 8px 0 0; color: var(--leo-akzent); font-weight: 600; }
  p { margin: 8px 0 0; }
  @media (max-width: 700px) { .zahlen { gap: 18px; } .zahlen b { font-size: 20px; } }
</style>
