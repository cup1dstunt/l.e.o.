<script lang="ts">
  // Konferenzvorbereitung einer Klasse (P4, E144): Übersicht nach Fehlzeitenquote, darunter das ausführliche Blatt
  // für jeden über 30 % (weitere per Antippen). Drucken: Übersicht plus ein Blatt je Seite, oder nur ein Blatt.
  import { page } from '$app/state';
  import { tick } from 'svelte';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import KonferenzBlatt from '$lib/ui/KonferenzBlatt.svelte';
  import { app, speichern } from '$lib/speicher.svelte';
  import { datumKurz, heuteISO } from '$lib/hilfen';
  import { bestanden, zahl } from '$lib/rechnen';
  import { konferenzKlasse, konferenzBlatt, type KonferenzZeile } from '$lib/konferenz';

  const d = app.d!;
  const jetzt = new Date();
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id));
  const kk = $derived(kurs ? konferenzKlasse(d, kurs, jetzt) : null);
  const fos = $derived(kurs?.profil === 'FOS');

  let filter = $state<'auffaellig' | 'alle'>('auffaellig');
  const auffaellig = $derived((kk?.zeilen ?? []).filter((z) => z.lage || z.n));
  const sichtbar = $derived(filter === 'alle' || !auffaellig.length ? kk?.zeilen ?? [] : auffaellig);

  // Offene Blätter: alle über 30 %, dazu, was die Lehrkraft antippt (oder ?s= aus dem Notenschluss)
  let extra = $state<string[]>(page.url.searchParams.get('s') ? [page.url.searchParams.get('s')!] : []);
  let zu = $state<string[]>([]);
  const offen = $derived((kk?.zeilen ?? []).filter((z) => !zu.includes(z.s.id) && (z.lage === 'drueber' || extra.includes(z.s.id))).map((z) => z.s.id));
  const blaetter = $derived(kurs ? offen.map((id) => konferenzBlatt(d, kurs, id, jetzt)!).filter(Boolean) : []);

  async function zeigeBlatt(z: KonferenzZeile) {
    zu = zu.filter((x) => x !== z.s.id);
    if (!extra.includes(z.s.id)) extra = [...extra, z.s.id];
    await tick();
    document.getElementById(`blatt-${z.s.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function schliessen(id: string) {
    extra = extra.filter((x) => x !== id);
    if (!zu.includes(id)) zu = [...zu, id];
  }
  // Wenn ?s= gesetzt ist: dorthin springen
  $effect(() => {
    const s = page.url.searchParams.get('s');
    if (s) tick().then(() => document.getElementById(`blatt-${s}`)?.scrollIntoView({ block: 'start' }));
  });

  function nUmschalten(sid: string) {
    if (!kurs) return;
    const nv = (kurs.nVermerk ??= {});
    if (nv[sid]) delete nv[sid]; else nv[sid] = true;
    speichern();
  }
  function regelSetzen(an: boolean) {
    if (!kurs) return;
    kurs.konferenz = an;
    speichern();
  }

  let druckNur = $state<string | null>(null);
  let notizenDrucken = $state(true);
  async function drucken(nur: string | null) {
    druckNur = nur;
    await tick();
    window.print();
    druckNur = null;
  }

  const p = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)} %`);
  const note = (z: KonferenzZeile) => (z.erg.gesamt === null ? '–' : fos || Number.isInteger(z.erg.gesamt) ? String(z.erg.gesamt) : zahl(z.erg.gesamt));
  const LAGE = { drueber: 'über 30 %', knapp: 'knapp', '': '' } as const;
</script>

<svelte:head><title>{kurs?.name ?? 'Klasse'} · Konferenz</title></svelte:head>

{#if !kurs || !kk}
  <Seitenkopf titel="Klasse nicht gefunden" zurueck={{ href: '/halbjahr/konferenz', text: 'Konferenz' }} />
{:else}
  <Seitenkopf titel={kurs.klasse || kurs.name} info="{kurs.fach} · Konferenz {kk.raum.name} · {kk.drueber} über 30 %{kk.knapp ? `, ${kk.knapp} knapp` : ''}" zurueck={{ href: '/halbjahr/konferenz', text: 'Konferenz' }} klein>
    {#snippet rechts()}
      <button class="knopf haupt" onclick={() => drucken(null)}>Drucken<span class="lang">&nbsp;({blaetter.length} {blaetter.length === 1 ? 'Blatt' : 'Blätter'})</span></button>
      <a class="knopf leise" href="/halbjahr/{kurs.id}">Notenschluss</a>
    {/snippet}
  </Seitenkopf>

  <div class="seite" class:nur={!!druckNur}>
    {#if !kk.regel}
      <section class="karte hinweis nicht-drucken">
        <p>In dieser Klasse gilt die 30-%-Regel mit Zeugniskonferenz nicht (nur FOS- und KA-Klassen, E134). Die Übersicht ist trotzdem lesbar.</p>
        <label class="zeile schalter"><input type="checkbox" checked={false} onchange={(e) => regelSetzen(e.currentTarget.checked)} /> Regel für diese Klasse einschalten</label>
      </section>
    {/if}

    <section class="karte uebersicht">
      <div class="zeile kopfzeile">
        <h2 class="raum">Übersicht</h2>
        <div class="filter nicht-drucken" role="group" aria-label="Filter">
          <button class="pille" aria-pressed={filter === 'auffaellig'} onclick={() => (filter = 'auffaellig')}>Auffällig <b>{auffaellig.length}</b></button>
          <button class="pille" aria-pressed={filter === 'alle'} onclick={() => (filter = 'alle')}>Alle <b>{kk.zeilen.length}</b></button>
        </div>
      </div>
      <p class="nur-drucken klein">{kurs.klasse || kurs.name} · {kurs.fach} · {kk.raum.name} · Stand {datumKurz(heuteISO())} · nur für die Konferenz</p>
      <p class="klein leise">Fehlzeiten im {kk.raum.name}, auch entschuldigte; Verspätungen zählen nicht. Knapp heißt ab 25 % oder höchstens 4 Fehlstunden bis 30 %.{kk.offenTage ? ` ${kk.offenTage} Fehltage sind noch ohne E/UE.` : ''} <span class="nicht-drucken">Zeile antippen öffnet das Blatt.</span></p>

      <div class="tab" role="table" aria-label="Fehlzeiten der Klasse">
        <div class="tz kopfz klein leise" role="row">
          <span role="columnheader">Name</span><span role="columnheader">Fehlzeiten</span><span class="r breit" role="columnheader">E · UE · offen</span><span class="r breit" role="columnheader">zu spät</span><span class="r" role="columnheader">{fos ? 'NP' : 'Note'}</span><span class="r" role="columnheader">End</span>
        </div>
        {#each sichtbar as z (z.s.id)}
          <button class="tz" class:drueber={z.lage === 'drueber'} class:offen={offen.includes(z.s.id)} role="row" onclick={() => zeigeBlatt(z)}>
            <span class="nm" role="cell"><b>{z.s.nachname}</b>, {z.s.vorname}{#if z.lage}<span class="marke {z.lage}">{LAGE[z.lage]}</span>{/if}</span>
              <span class="qz" role="cell">
              <span class="qb" aria-hidden="true"><i style:width="{Math.min(100, ((z.fz.quote ?? 0) / 0.5) * 100)}%" class:w={z.lage === 'drueber'} class:k={z.lage === 'knapp'}></i><b class="grenze"></b></span>
              <span class="zahl q" class:warn={z.lage === 'drueber'}>{p(z.fz.quote)}</span>
            </span>
            <span class="r klein zahl breit" role="cell">{z.std.E} · <span class:warn={z.std.UE > 0}>{z.std.UE}</span> · {z.std.offen}</span>
            <span class="r klein zahl breit" role="cell">{z.versp.anzahl ? `${z.versp.anzahl}× ${z.versp.minuten}′` : ''}</span>
            <span class="r zahl sensibel" role="cell" class:warn={z.erg.gesamt !== null && !bestanden(kurs.profil, z.erg.gesamt)}>{note(z)}</span>
            <span class="r zahl sensibel" role="cell"><b>{z.n ? 'N' : z.endnote ?? ''}</b></span>
          </button>
        {/each}
      </div>
      <p class="legende klein leise nicht-drucken"><span class="qb mini"><b class="grenze"></b></span> Strich = 30 %. Stunden je Status: entschuldigt · unentschuldigt · noch offen.</p>
    </section>

    {#if blaetter.length}
      <div class="zeile nicht-drucken blattkopf">
        <h2 class="raum">Blätter für die Konferenz <span class="klein leise">({blaetter.length})</span></h2>
        {#if blaetter.some((b) => b.notizen.length)}<label class="zeile schalter klein"><input type="checkbox" bind:checked={notizenDrucken} /> Notizen mitdrucken</label>{/if}
      </div>
    {:else}
      <p class="klein leise nicht-drucken">Niemand über 30 %. Für ein Blatt eine Zeile in der Übersicht antippen.</p>
    {/if}
    {#each blaetter as b (b.s.id)}
      <div class="huelle" class:ziel={druckNur === b.s.id}>
        <KonferenzBlatt {b} {d} {notizenDrucken} nUmschalten={() => nUmschalten(b.s.id)} nurDrucken={() => drucken(b.s.id)} schliessen={() => schliessen(b.s.id)} />
      </div>
    {/each}
  </div>
{/if}

<style>
  .seite { padding: 18px 32px 80px; display: flex; flex-direction: column; gap: 16px; max-width: calc(1180px * var(--leo-weit, 1)); }
  p { margin: 0; line-height: 1.5; }
  .hinweis { border-left: 4px solid var(--leo-stern); display: flex; flex-direction: column; gap: 8px; }
  .uebersicht { display: flex; flex-direction: column; gap: 10px; }
  .kopfzeile { flex-wrap: wrap; }
  .filter { display: flex; gap: 6px; }
  .tab { display: flex; flex-direction: column; }
  .tz { display: grid; grid-template-columns: minmax(180px, 1.6fr) minmax(150px, 1.2fr) 110px 80px 52px 44px; gap: 10px; align-items: center; min-height: 44px; padding: 0 8px; border: 0; border-bottom: 1px solid var(--leo-linie-fein); background: none; text-align: left; width: 100%; border-radius: 0; }
  button.tz:hover { background: var(--leo-flaeche-leise); }
  .tz.offen { background: var(--leo-auswahl); }
  .kopfz { min-height: 28px; }
  .r { text-align: right; }
  .nm { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .marke { display: inline-block; margin-left: 8px; font-size: 11px; font-weight: 700; padding: 1px 7px; border-radius: var(--leo-r-pill); vertical-align: 1px; }
  .marke.drueber { background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .marke.knapp { background: var(--leo-stern-hell); color: var(--leo-stern); }
  .qz { display: grid; grid-template-columns: minmax(0, 1fr) 44px; gap: 8px; align-items: center; }
  .qb { position: relative; height: 10px; background: var(--leo-taste); border-radius: 5px; overflow: visible; display: block; }
  .qb i { display: block; height: 100%; border-radius: 5px; background: color-mix(in srgb, var(--leo-akzent) 55%, var(--leo-karte)); }
  .qb i.k { background: var(--leo-stern); }
  .qb i.w { background: var(--leo-warnung); }
  .qb .grenze { position: absolute; left: 60%; top: -3px; bottom: -3px; width: 2px; background: var(--leo-tinte); opacity: .55; }
  .qb.mini { display: inline-block; width: 40px; vertical-align: middle; margin-right: 4px; }
  .q { text-align: right; font-weight: 650; }
  .legende { margin-top: 2px; }
  .blattkopf { margin-top: 8px; flex-wrap: wrap; }
  .schalter { gap: 8px; }
  .schalter input { width: 20px; height: 20px; accent-color: var(--leo-akzent); flex: none; }
  .nur-drucken { display: none; }
  @media (max-width: 900px) {
    .seite { padding: 12px 16px 60px; }
    .tz { grid-template-columns: minmax(0, 1.4fr) minmax(110px, 1fr) 44px 40px; gap: 8px; }
    .breit { display: none; }
  }
  @media (max-width: 480px) {
    .lang { display: none; }
    .tz { grid-template-columns: minmax(0, 1fr) 96px 40px; padding: 6px 4px; }
    .tz > span:nth-child(5) { display: none; }
    .qz { grid-template-columns: minmax(0, 1fr) 40px; gap: 6px; }
    .marke { display: block; margin: 2px 0 0; width: fit-content; }
  }
  @media print {
    :global(nav), :global(.kopf) { display: none !important; }
    :global(main) { margin: 0 !important; padding: 0 !important; }
    .seite { padding: 0; gap: 10px; max-width: none; }
    .nicht-drucken { display: none !important; }
    .nur-drucken { display: block; }
    .uebersicht { border: 0; padding: 0; }
    .tz { grid-template-columns: minmax(180px, 1.6fr) minmax(150px, 1.2fr) 110px 80px 52px 44px; min-height: 30px; }
    .breit { display: block; }
    .tz.offen { background: none; }
    .qb, .qb i, .marke { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .seite.nur .uebersicht, .seite.nur .huelle:not(.ziel) { display: none; }
  }
</style>
