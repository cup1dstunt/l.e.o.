<script lang="ts">
  // Halbjahr als Zeitstrahl (P28, E224): Reihen als Balken über den Blöcken, Ferien zusammengefasst und schraffiert,
  // Klausuren als eigene Spalte, Heute-Linie. PC und iPad: rechten Rand ziehen = Blöcke ändern, Balken hoch/runter ziehen
  // = Reihenfolge. Antippen eines Balkens zeigt − / + / ↑ / ↓ (falls Ziehen auf dem Gerät hakt). Klick auf eine Spalte öffnet die Stunde.
  import type { Kurs } from '$lib/typen';
  import type { PlanBlock, semesterPlan } from '$lib/semester';
  import { speichern, zeige } from '$lib/speicher.svelte';
  import { datumWt } from '$lib/hilfen';
  import { pruefungAm } from '$lib/planung';
  import { fz, farbeVon } from '$lib/faehigkeitenzug.svelte';
  import type { Format } from '$lib/typen';

  let { kurs, plan, heute, onblock, formate = [] }: { kurs: Kurs; plan: ReturnType<typeof semesterPlan>; heute: string; onblock: (b: PlanBlock) => void; formate?: Format[] } = $props();

  // Fähigkeiten-Spur (E237): je Block farbige Streifen, Ziel für Ziehen und Antippen
  const ids = (schluessel: string) => (kurs.lernstoff[schluessel]?.formate ?? []).filter((id) => formate.some((f) => f.id === id));
  function fkWeg(schluessel: string, id: string) {
    const e = kurs.lernstoff[schluessel];
    if (!e?.formate) return;
    e.formate = e.formate.filter((x) => x !== id);
    if (!e.formate.length) delete e.formate;
    speichern();
    zeige(`${formate.find((f) => f.id === id)?.name ?? 'Fähigkeit'} entfernt`, () => { e.formate = [...(e.formate ?? []), id]; speichern(); });
  }
  const fkTipp = (schluessel: string) => { if (fz.gewaehlt) window.dispatchEvent(new CustomEvent('leo-fk-block', { detail: schluessel })); };

  type Spalte = { art: 'u' | 'ka' | 'aus' | 'frei'; b: PlanBlock; name?: string; nr?: number };
  const spalten = $derived.by(() => {
    const out: Spalte[] = [];
    let nr = 0;
    for (const b of plan.bloecke) {
      if (b.zustand === 'frei') { const l = out.at(-1); if (l?.art === 'frei' && l.name === b.grund) continue; out.push({ art: 'frei', b, name: b.grund }); continue; }
      if (b.zustand === 'ausfall') { out.push({ art: 'aus', b }); continue; }
      nr++;
      out.push({ art: b.klausur ? 'ka' : 'u', b, nr });
    }
    return out;
  });
  const MONATE = ['Jan', 'Feb', 'März', 'April', 'Mai', 'Juni', 'Juli', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
  const monate = $derived.by(() => {
    const m: { name: string; von: number; bis: number }[] = [];
    spalten.forEach((s, i) => {
      const n = s.art === 'frei' ? s.name ?? 'Ferien' : MONATE[Number(s.b.datum.slice(5, 7)) - 1];
      const l = m.at(-1);
      if (l && l.name === n) l.bis = i; else m.push({ name: n, von: i, bis: i });
    });
    return m;
  });
  const reihen = $derived(kurs.reihen ?? []);
  // Abwechselnd dunkel und hell, damit die Schrift im Balken immer lesbar bleibt (AA)
  const FARBEN = ['var(--leo-akzent)', '#aec4c6', '#1f4246', '#d3e1e1'];
  /** Spalte je Block-Schlüssel */
  const spalteVon = $derived(new Map(spalten.map((s, i) => [s.b.schluessel, i])));
  const balken = $derived(reihen.map((r, i) => {
    const bl = plan.bloecke.filter((b) => b.reihe?.id === r.id);
    const st = plan.stand[i];
    if (!bl.length) return { r, i, von: -1, bis: -1, fehlt: st?.fehlt ?? r.bloecke, fertig: 0 };
    return { r, i, von: spalteVon.get(bl[0].schluessel)!, bis: spalteVon.get(bl.at(-1)!.schluessel)!, fehlt: st?.fehlt ?? 0, fertig: st?.fertig ?? 0 };
  }));
  const heuteSpalte = $derived(plan.naechster ? spalteVon.get(plan.naechster.schluessel) ?? -1 : -1);

  let gewaehlt = $state<string | null>(null);
  let flaeche = $state<HTMLElement>();
  // CL-09: Passt das Halbjahr nicht in die Breite, steht „heute“ beim Öffnen im Blick
  let gantt = $state<HTMLElement>();
  let gescrollt = '';
  $effect(() => {
    const el = gantt, stand = `${kurs.id}|${spalten[0]?.b.schluessel ?? ''}`;
    if (!el || !flaeche || heuteSpalte < 0 || gescrollt === stand || el.scrollWidth <= el.clientWidth + 2) return;
    gescrollt = stand;
    const breite = flaeche.getBoundingClientRect().width / Math.max(1, spalten.length);
    el.scrollLeft = Math.max(0, heuteSpalte * breite - (el.clientWidth - flaeche.offsetLeft) / 2);
  });
  let zug = $state<{ art: 'rand' | 'balken'; i: number; x0: number; y0: number; dx: number; dy: number } | null>(null);
  let rowH = 44;
  const spaltenBreite = () => (flaeche ? flaeche.getBoundingClientRect().width / Math.max(1, spalten.length) : 30);
  /** Blöcke einer Reihe, wenn ihr Balken bis zur Spalte `bis` reicht: zählt Unterrichtsspalten ab ihrem Anfang. */
  function bloeckeBis(von: number, bis: number) {
    let n = 0;
    for (let i = von; i <= bis && i < spalten.length; i++) if (spalten[i].art === 'u') n++;
    return Math.max(1, n);
  }
  const vorschau = $derived.by(() => {
    if (!zug) return undefined;
    const b = balken[zug.i];
    if (zug.art === 'rand' && b.von >= 0) {
      const neu = bloeckeBis(b.von, Math.max(b.von, b.bis + Math.round(zug.dx / spaltenBreite())));
      return { text: `${b.r.titel || 'Reihe'}: ${b.r.bloecke} → ${neu} Blöcke · Puffer danach ${plan.puffer - (neu - b.r.bloecke)}`, neu };
    }
    if (zug.art === 'balken') {
      const ziel = Math.max(0, Math.min(reihen.length - 1, zug.i + Math.round(zug.dy / rowH)));
      return { text: ziel === zug.i ? 'loslassen = antippen' : `an Stelle ${ziel + 1}`, ziel };
    }
  });
  function start(ev: PointerEvent, art: 'rand' | 'balken', i: number) {
    ev.stopPropagation();
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    const z = (ev.currentTarget as HTMLElement).closest('.zeile');
    if (z) rowH = z.getBoundingClientRect().height;
    zug = { art, i, x0: ev.clientX, y0: ev.clientY, dx: 0, dy: 0 };
  }
  function bewegen(ev: PointerEvent) { if (zug) { zug.dx = ev.clientX - zug.x0; zug.dy = ev.clientY - zug.y0; } }
  function ende() {
    if (!zug) return;
    const z = zug, v = vorschau;
    zug = null;
    const r = reihen[z.i];
    if (z.art === 'rand' && v && 'neu' in v && v.neu !== undefined && v.neu !== r.bloecke) {
      const alt = r.bloecke;
      r.bloecke = v.neu;
      speichern();
      zeige(`${r.titel || 'Reihe'}: ${v.neu} Blöcke`, () => { r.bloecke = alt; speichern(); });
    } else if (z.art === 'balken') {
      if (Math.abs(z.dx) < 6 && Math.abs(z.dy) < 6) { gewaehlt = gewaehlt === r.id ? null : r.id; return; }
      if (v && 'ziel' in v && v.ziel !== undefined && v.ziel !== z.i) schieben(z.i, v.ziel - z.i);
    }
  }
  function schieben(i: number, um: number) {
    const l = kurs.reihen!;
    const j = Math.max(0, Math.min(l.length - 1, i + um));
    if (j === i) return;
    const vorher = [...l];
    const [x] = l.splice(i, 1);
    l.splice(j, 0, x);
    speichern();
    zeige(`${x.titel || 'Reihe'} an Stelle ${j + 1}`, () => { kurs.reihen = vorher; speichern(); });
  }
  function bloecke(r: (typeof reihen)[number], um: number) { r.bloecke = Math.max(1, r.bloecke + um); speichern(); }
  const titel = (s: Spalte) => s.art === 'frei' ? s.name ?? 'Ferien' : `${datumWt(s.b.datum)} ${s.b.beginn}${s.art === 'aus' ? ` · fällt aus${s.b.grund ? ` (${s.b.grund})` : ''}` : s.art === 'ka' ? ` · ${pruefungAm(s.b)?.name ?? 'Klausur'}` : s.b.reihe ? ` · ${s.b.reihe.titel} ${s.b.nr}/${s.b.reihe.bloecke}` : ' · ohne Reihe'}`;
</script>

<svelte:window onpointermove={bewegen} onpointerup={ende} onpointercancel={() => (zug = null)} />

<div class="gantt" bind:this={gantt} style:--n={spalten.length}>
  <div class="zeile kopf">
    <div class="name klein leise">Reihe</div>
    <div class="flaeche monate">
      {#each monate as m}<span class="monat" class:fe={spalten[m.von].art === 'frei'} style:grid-column="{m.von + 1} / {m.bis + 2}">{m.name}</span>{/each}
    </div>
  </div>
  <div class="zeile kopf">
    <div class="name klein leise">Block</div>
    <div class="flaeche" bind:this={flaeche}>
      {#each spalten as s, i (s.b.schluessel + i)}
        {#if s.art === 'frei'}<span class="sp frei" title={titel(s)}></span>
        {:else}<button class="sp {s.art}" class:heute={i === heuteSpalte} class:vorbei={s.b.datum < heute} title={titel(s)} onclick={() => onblock(s.b)} aria-label={titel(s)}>{s.art === 'ka' ? 'KA' : s.art === 'aus' ? '×' : s.nr}</button>{/if}
      {/each}
    </div>
  </div>
  {#each balken as x (x.r.id)}
    <div class="zeile" class:gezogen={zug?.art === 'balken' && zug.i === x.i}>
      <div class="name"><span class="farbe" style:background={FARBEN[x.i % 4]}></span><span class="t">{x.r.titel || 'ohne Titel'}</span><span class="klein leise zahl">{x.r.bloecke}</span></div>
      <div class="flaeche">
        {#if heuteSpalte >= 0}<span class="heutelinie" style:grid-column="{heuteSpalte + 1}"></span>{/if}
        {#if x.von >= 0}
          <div class="balken" class:fehlt={x.fehlt > 0} class:wahl={gewaehlt === x.r.id} style:grid-column="{x.von + 1} / {x.bis + 2}" style:background={FARBEN[x.i % 4]}
            style:transform={zug?.art === 'balken' && zug.i === x.i ? `translateY(${zug.dy}px)` : undefined}
            role="button" tabindex="0" aria-label="{x.r.titel}: {x.r.bloecke} Blöcke. Ziehen ordnet um, antippen zeigt Knöpfe." onpointerdown={(ev) => start(ev, 'balken', x.i)}
            onkeydown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); gewaehlt = gewaehlt === x.r.id ? null : x.r.id; } }}>
            <span class="btext" class:dunkel={x.i % 2 === 1}>{x.r.titel}{x.fertig ? ` · ${x.fertig} gehalten` : ''}{x.fehlt ? ` · ${x.fehlt} passen nicht` : ''}</span>
            <span class="rand" role="presentation" title="Ziehen: Blöcke ändern" onpointerdown={(ev) => start(ev, 'rand', x.i)}></span>
          </div>
        {:else}
          <span class="klein warn passtnicht" style:grid-column="1 / -1">passt nicht mehr ins Halbjahr</span>
        {/if}
      </div>
    </div>
    {#if gewaehlt === x.r.id}
      <div class="werkzeug">
        <span class="klein leise">{x.r.titel || 'Reihe'}:</span>
        <button class="knopf leise mini" onclick={() => bloecke(x.r, -1)} aria-label="einen Block weniger">−</button>
        <b class="zahl">{x.r.bloecke}</b>
        <button class="knopf leise mini" onclick={() => bloecke(x.r, 1)} aria-label="einen Block mehr">+</button>
        <button class="knopf leise mini" onclick={() => schieben(x.i, -1)} disabled={x.i === 0} aria-label="nach oben">↑</button>
        <button class="knopf leise mini" onclick={() => schieben(x.i, 1)} disabled={x.i === reihen.length - 1} aria-label="nach unten">↓</button>
        {#if x.von >= 0}<button class="pille" onclick={() => onblock(spalten[x.von].b)}>erste Stunde öffnen</button>{/if}
        <button class="knopf leise mini" onclick={() => (gewaehlt = null)} aria-label="schließen">×</button>
      </div>
    {/if}
  {:else}
    <p class="klein leise leer">Noch keine Reihe. Lege unten eine an oder übernimm eine aus einer anderen Klasse.</p>
  {/each}
  {#if formate.length}
    <div class="zeile fkspur">
      <div class="name"><span class="t">Fähigkeiten</span></div>
      <div class="flaeche">
        {#each spalten as s, i (s.b.schluessel + i)}
          {#if s.art === 'u' || s.art === 'ka'}
            <div class="fkz" class:ziel={!!fz.gewaehlt || !!fz.zieht?.bewegt} data-fkblock={s.b.schluessel} role="button" tabindex="-1" aria-label="Fähigkeiten im Block {titel(s)}" onclick={() => fkTipp(s.b.schluessel)} onkeydown={() => {}}>
              {#each ids(s.b.schluessel) as id (id)}
                <button class="fkb" style:background={farbeVon(formate, id)} title="{formate.find((f) => f.id === id)?.name} · zum Entfernen antippen" aria-label="{formate.find((f) => f.id === id)?.name} entfernen" onclick={(ev) => { ev.stopPropagation(); fkWeg(s.b.schluessel, id); }}></button>
              {/each}
            </div>
          {:else}<span></span>{/if}
        {/each}
      </div>
    </div>
  {/if}
  {#if vorschau && zug && (Math.abs(zug.dx) > 3 || Math.abs(zug.dy) > 3)}<div class="tip" role="status">{vorschau.text}</div>{/if}
</div>

<style>
  .gantt { border: 1px solid var(--leo-linie-fein); border-radius: var(--leo-r-m); overflow-x: auto; position: relative; user-select: none; }
  .zeile { display: grid; grid-template-columns: 170px minmax(calc(var(--n) * 20px), 1fr); border-top: 1px solid var(--leo-linie-fein); min-height: 44px; }
  .zeile.kopf { min-height: 0; background: var(--leo-flaeche-leise); }
  .zeile:first-child { border-top: 0; }
  .name { display: flex; align-items: center; gap: 8px; padding: 6px 10px; font-weight: 600; font-size: 13px; min-width: 0; position: sticky; left: 0; background: var(--leo-karte); z-index: 2; }
  .kopf .name { background: var(--leo-flaeche-leise); font-weight: 400; }
  .name .t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
  .farbe { width: 10px; height: 10px; border-radius: 3px; flex: none; }
  .flaeche { display: grid; grid-template-columns: repeat(var(--n), minmax(20px, 1fr)); align-items: center; position: relative; }
  .monate { align-items: stretch; }
  .monat { font-size: 12px; font-weight: 650; color: var(--leo-leise); padding: 5px 6px; border-left: 1px solid var(--leo-linie-fein); white-space: nowrap; overflow: hidden; }
  .monat.fe { font-weight: 400; }
  .sp { all: unset; box-sizing: border-box; font-size: var(--leo-text-xs); color: var(--leo-leise); text-align: center; padding: 5px 0; border-left: 1px solid var(--leo-linie-fein); cursor: pointer; font-variant-numeric: tabular-nums; height: 100%; }
  .sp:focus-visible { outline: 2px solid var(--leo-akzent); }
  .sp.frei { background: repeating-linear-gradient(135deg, var(--leo-linie-fein) 0 5px, transparent 5px 10px); cursor: default; }
  .sp.ka { background: var(--leo-akzent); color: var(--leo-auf-akzent); font-weight: 700; }
  .sp.aus { color: var(--leo-warnung); background: var(--leo-taste); }
  .sp.heute { background: var(--leo-auswahl); color: var(--leo-tinte); font-weight: 700; }
  .sp.vorbei:not(.ka):not(.heute) { background: var(--leo-flaeche-leise); }
  .balken { position: relative; height: 30px; border-radius: 7px; color: #fff; display: flex; align-items: center; padding: 0 12px 0 8px; font-size: 12px; font-weight: 500; overflow: hidden; cursor: grab; touch-action: none; grid-row: 1; z-index: 1; }
  .balken.wahl { outline: 2px solid var(--leo-stern); outline-offset: 2px; }
  .balken.fehlt { background-image: repeating-linear-gradient(135deg, transparent 0 6px, rgba(255, 255, 255, .25) 6px 12px) !important; outline: 2px dashed var(--leo-warnung); }
  .btext { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; }
  .btext.dunkel { color: var(--leo-tinte); }
  .rand { position: absolute; right: 0; top: 0; bottom: 0; width: 14px; background: rgba(255, 255, 255, .35); cursor: ew-resize; touch-action: none; }
  @media (pointer: coarse) { .rand { width: 28px; } }
  .gezogen { background: var(--leo-flaeche-leise); }
  .heutelinie { grid-row: 1; align-self: stretch; justify-self: start; width: 2px; background: var(--leo-stern); margin-left: -1px; z-index: 0; height: 44px; }
  .werkzeug { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; padding: 8px 10px; background: var(--leo-auswahl); border-top: 1px solid var(--leo-linie-fein); position: sticky; left: 0; }
  .tip { position: sticky; left: 10px; bottom: 6px; display: inline-block; margin: 6px 10px; background: var(--leo-tinte); color: var(--leo-papier); font-size: 12px; border-radius: 8px; padding: 6px 10px; }
  .fkspur .flaeche { align-items: stretch; }
  .fkz { border-left: 1px solid var(--leo-linie-fein); min-height: 36px; padding: 4px 2px; display: flex; flex-direction: column; gap: 3px; justify-content: center; }
  .fkz.ziel { background: var(--leo-akzent-hell); outline: 1px dashed var(--leo-akzent); outline-offset: -2px; cursor: copy; }
  .fkb { all: unset; box-sizing: border-box; height: 9px; border-radius: 3px; cursor: pointer; min-width: 8px; }
  .fkb:focus-visible { outline: 2px solid var(--leo-tinte); }
  .leer { padding: 12px; }
  .warn { color: var(--leo-warnung); }
  .passtnicht { padding: 0 8px; }
</style>
