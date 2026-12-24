<script lang="ts">
  import { anzahlAngehaengt } from '$lib/mitvorbereiten';
  // Woche als Raster (P28, E224): Tage nebeneinander, Stunden nach Uhrzeit. Jede Stunde zeigt ihren Vorbereitungsstand
  // (fertig, nur Thema, leer), Ausfall und Klausuren genau (Name, Dauer, Zeit). Klick öffnet das Stundenblatt.
  import type { Daten, Kurs } from '$lib/typen';
  import type { PlanBlock } from '$lib/semester';
  import { freieZeiten } from '$lib/semester';
  import { vorbereitung, pruefungAm, plusTage, type WochenStunde } from '$lib/planung';
  import { methodeName } from '$lib/planungshilfe';
  import { ablaufLesen } from '$lib/ablauf';
  import { stoffDerStunde } from '$lib/klausurstoff';
  import { materialFuer } from '$lib/material';
  import { istAn } from '$lib/module';

  let { d, liste, mo, heute, gewaehlt = '', einKurs = false, onwahl }: {
    d: Daten; liste: WochenStunde[]; mo: string; heute: string; gewaehlt?: string; einKurs?: boolean; onwahl: (kurs: Kurs, b: PlanBlock) => void;
  } = $props();

  const TAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
  const tage = $derived.by(() => {
    const n = liste.some((x) => x.block.datum >= plusTage(mo, 5)) ? 7 : 5;
    const frei = freieZeiten(d).liste;
    return Array.from({ length: n }, (_, i) => {
      const iso = plusTage(mo, i);
      return { iso, name: TAGE[i], frei: frei.find((f) => iso >= f.von && iso <= f.bis)?.name };
    }).filter((t, i) => i < 5 || liste.some((x) => x.block.datum === t.iso));
  });
  const zeiten = $derived([...new Set(liste.map((x) => x.block.beginn))].sort());
  const ablageAn = $derived(istAn(d.einstellungen, 'ablage'));
  const kurz = (k: Kurs) => (einKurs ? k.fach : `${k.klasse} · ${k.fach.length > 10 ? k.fach.slice(0, 2).toUpperCase() : k.fach}`);
  function punkte(k: Kurs, b: PlanBlock) {
    const e = k.lernstoff[b.schluessel];
    const p: { text: string; an: boolean }[] = [];
    if (!e) return p;
    if (ablaufLesen(e.ablauf).length) p.push({ text: 'Ablauf', an: true });
    const m = ablageAn ? materialFuer(d.material, k.id, b.schluessel, b.reihe?.id) : { stunde: [], reihe: [] };
    if (m.stunde.length + m.reihe.length) p.push({ text: `Material ${m.stunde.length + m.reihe.length}`, an: true });
    for (const id of e.methoden ?? []) p.push({ text: methodeName(id), an: true });
    if (e.hausaufgabe?.trim()) p.push({ text: 'HA', an: true });
    if (stoffDerStunde(k, e).length) p.push({ text: 'KA-Stoff', an: true });
    return p;
  }
</script>

<div class="huelle"><div class="raster" style:grid-template-columns="56px repeat({tage.length}, minmax(0, 1fr))" aria-label="Woche">
  <div></div>
  {#each tage as t (t.iso)}
    <div class="tag" class:heute={t.iso === heute}>{t.name}<small>{t.iso === heute ? 'heute, ' : ''}{t.iso.slice(8, 10)}.{t.iso.slice(5, 7)}.{t.frei ? ` · ${t.frei}` : ''}</small></div>
  {/each}
  {#each zeiten as z (z)}
    <div class="zeit">{z}</div>
    {#each tage as t (t.iso)}
      <div class="zelle" class:frei={!!t.frei}>
        {#each liste.filter((x) => x.block.datum === t.iso && x.block.beginn === z) as { kurs: k, block: b } (k.id + b.schluessel)}
          {@const p = pruefungAm(b)}
          {@const e = k.lernstoff[b.schluessel]}
          {@const v = vorbereitung(e)}
          <button class="st {b.zustand === 'ausfall' ? 'aus' : p ? 'ka' : v}" class:vorbei={b.datum < heute} class:wahl={gewaehlt === k.id + b.schluessel} onclick={() => onwahl(k, b)}>
            <b>{kurz(k)}{#if p} · {b.beginn}–{b.ende}{/if}</b>
            {#if b.zustand === 'ausfall'}
              <span class="th">fällt aus{b.grund ? ` · ${b.grund}` : ''}</span>
              {#if v !== 'leer'}<span class="th klein">geplant war: {e?.text || b.reihe?.titel}</span>{/if}
            {:else if p}
              <span class="th"><span class="kamarke">{p.art === 'Test' ? 'Test' : 'KA'}</span> {p.name}{p.minuten ? ` · ${p.minuten} Min.` : ''}</span>
              {#if k.raum}<span class="th klein">Raum {k.raum}</span>{/if}
            {:else if v === 'leer'}
              <span class="th leer">+ noch nichts geplant</span>
              {#if b.reihe}<span class="pk"><i>Reihe: {b.reihe.titel}</i></span>{/if}
            {:else}
              <span class="th">{e?.text?.trim() || b.reihe?.titel || 'geplant'}</span>
              <span class="pk">{#each punkte(k, b) as x}<i class:an={x.an}>{x.text}</i>{/each}</span>
            {/if}
            {#if b.zustand !== 'ausfall' && anzahlAngehaengt(e)}<span class="pk"><i class="an" title="Mitmachen angehängt">▶ {anzahlAngehaengt(e)}</i></span>{/if}
          </button>
        {/each}
      </div>
    {/each}
  {:else}
    <p class="klein leise leerwoche" style:grid-column="1 / -1">In dieser Woche ist kein Unterricht geplant.</p>
  {/each}
</div></div>
<div class="legende klein leise">
  <span><em class="fertig"></em>vorbereitet</span><span><em class="thema"></em>angefangen</span><span><em class="leer"></em>noch leer</span><span><em class="ka"></em>Klausur oder Test</span><span><em class="aus"></em>fällt aus</span>
</div>

<style>
  .raster { display: grid; gap: 8px; align-items: stretch; }
  .tag { font-weight: 650; padding: 2px 4px; }
  .tag small { display: block; font-weight: 400; color: var(--leo-leise); font-size: 12px; }
  .tag.heute { color: var(--leo-akzent); }
  .zeit { font-size: 12px; color: var(--leo-leise); text-align: right; padding-top: 10px; font-variant-numeric: tabular-nums; }
  .zelle { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .zelle.frei { background: repeating-linear-gradient(135deg, var(--leo-linie-fein) 0 6px, transparent 6px 12px); border-radius: var(--leo-r-m); }
  .st { all: unset; box-sizing: border-box; cursor: pointer; display: flex; flex-direction: column; gap: 3px; min-height: 84px; padding: 8px 10px; border-radius: var(--leo-r-m); border: 1px solid var(--leo-linie); border-left: 5px solid var(--leo-akzent); background: var(--leo-karte); font-size: 13px; min-width: 0; }
  .st:focus-visible { outline: 3px solid var(--leo-akzent); outline-offset: 2px; }
  .st b { font-size: 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .th { line-height: 1.3; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
  .st.thema { border-left-color: var(--leo-stern); }
  .st.leer { border-left-color: var(--leo-linie); border-style: dashed; border-left-style: solid; background: var(--leo-flaeche-leise); }
  .th.leer { color: var(--leo-stern-text); font-weight: 600; }
  .st.aus { background: repeating-linear-gradient(135deg, var(--leo-taste) 0 6px, var(--leo-flaeche-leise) 6px 12px); border-left-color: var(--leo-linie); color: var(--leo-leise); }
  .st.ka { background: var(--leo-akzent); color: var(--leo-auf-akzent); border-color: var(--leo-akzent); border-left-color: var(--leo-tinte); }
  .kamarke { display: inline-block; font-size: var(--leo-text-xs); font-weight: 800; border: 1.5px solid currentColor; border-radius: 6px; padding: 0 5px; margin-right: 2px; }
  .st.vorbei:not(.ka):not(.aus) { background: var(--leo-flaeche-leise); border-style: dotted; border-left-style: solid; }
  .huelle { overflow-x: auto; }
  @media (max-width: 720px) { .raster { min-width: 620px; } }
  .st.wahl { outline: 2px solid var(--leo-akzent); outline-offset: 2px; }
  .pk { display: flex; flex-wrap: wrap; gap: 4px; margin-top: auto; }
  .pk i { max-width:100%; overflow-wrap:anywhere; font-style: normal; font-size: var(--leo-text-xs); border-radius: 999px; padding: 1px 7px; background: var(--leo-taste); color: var(--leo-leise); }
  .pk i.an { background: var(--leo-akzent-hell); color: var(--leo-akzent); font-weight: 600; }
  .legende { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 12px; }
  .legende span { display: inline-flex; align-items: center; gap: 6px; }
  .legende em { width: 14px; height: 14px; border-radius: 4px; border: 1px solid var(--leo-linie); border-left: 4px solid var(--leo-akzent); display: inline-block; }
  .legende em.thema { border-left-color: var(--leo-stern); }
  .legende em.leer { border-left-color: var(--leo-linie); background: var(--leo-flaeche-leise); }
  .legende em.ka { background: var(--leo-akzent); }
  .legende em.aus { background: var(--leo-taste); border-left-color: var(--leo-linie); }
  .leerwoche { padding: 12px 0; }
  @media (max-width: 900px) { .raster { gap: 5px; } .st { padding: 6px 7px; font-size: 12px; } .st b { font-size: 13px; } }
</style>
