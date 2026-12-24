<script lang="ts">
  // Lernlandkarte (E278): bauen (geordnete Liste, L.E.O. ordnet selbst an), ansehen (Straße), Tafel und A4-Ausdruck.
  // Mit ?k=<Klasse> eine Karte der Klasse, ohne eine Karte aus „Meine Sammlung“.
  import { tick } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import LernStrasse from '$lib/ui/LernStrasse.svelte';
  import Station from '$lib/ui/LernStation.svelte';
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { heuteISO } from '$lib/hilfen';
  import { semesterPlan, aktuellesHalbjahr } from '$lib/semester';
  import { LEVEL, standJeStation } from '$lib/kannliste';
  import { istAn } from '$lib/module';
  import { materialOeffnen } from '$lib/speicher/dateien';
  import {
    punkteVon, punkteJeStation, reihenweise, verschieben, neueStation, stationen, blockText, hier, kopie, inKlasse,
    alsDatei, ART_NAME, MAX_ETAPPEN, MAX_STATIONEN
  } from '$lib/lernkarte';
  import type { LernEtappe, LernStation } from '$lib/typen';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.url.searchParams.get('k')));
  const karte = $derived((kurs ? kurs.lernkarten : d.einstellungen.lernkarten)?.find((k) => k.id === page.params.id));
  const punkte = $derived(karte ? punkteVon(karte, kurs) : []);
  const liste = $derived(kurs?.kannListen?.find((l) => l.id === karte?.kannId));
  const klasse = $derived(liste ? standJeStation(liste) : new Map<string, { sicher: number; n: number }>());
  const sicher = (id: string) => { const s = klasse.get(id); return s ? `Klasse ${Math.round((s.sicher / s.n) * 100)} % sicher` : ''; };
  const verteilt = $derived(karte ? punkteJeStation(karte, punkte) : { je: new Map(), ohne: [] });
  const reihe = $derived(kurs?.reihen?.find((r) => r.id === karte?.reiheId));
  const heute = $derived.by(() => {
    if (!kurs || !reihe) return undefined;
    const t = heuteISO();
    return semesterPlan(d, kurs, aktuellesHalbjahr(d, t), t).bloecke.find((b) => b.datum >= t && b.reihe?.id === reihe.id)?.nr;
  });
  const material = $derived(kurs ? d.material.filter((m) => m.kursId === kurs.id && !m.loesung && (!reihe || m.ort !== 'reihe' || m.reiheId === reihe.id)) : []);

  let ansicht = $state<'bauen' | 'ansehen'>(page.url.searchParams.has('ansehen') ? 'ansehen' : 'bauen');
  let tafel = $state(false);
  let offen = $state<string | null>(null);
  const station = $derived(karte ? stationen(karte).find((s) => s.id === offen) : undefined);
  let zieht: string | null = null;
  const zurueck = $derived(kurs ? { href: `/planung/${kurs.id}`, text: 'Planung' } : { href: '/planung?reiter=interaktiv', text: 'Sammlung' });

  function stationNeu(e: LernEtappe) {
    if (stationen(karte!).length >= MAX_STATIONEN) return zeige(`Höchstens ${MAX_STATIONEN} Stationen`);
    const s = neueStation(neueId());
    e.stationen.push(s);
    offen = s.id;
    speichern();
  }
  function etappeNeu() {
    karte!.etappen.splice(Math.max(0, karte!.etappen.length - 1), 0, { id: neueId(), titel: '', stationen: [] });
    speichern();
  }
  function etappeWeg(e: LernEtappe) {
    const l = karte!.etappen, i = l.indexOf(e);
    l.splice(i, 1);
    speichern();
    zeige('Etappe entfernt', () => { l.splice(i, 0, e); speichern(); });
  }
  function etappeSchieben(i: number, um: number) {
    const l = karte!.etappen;
    [l[i], l[i + um]] = [l[i + um], l[i]];
    speichern();
  }
  function ablegen(ev: DragEvent, e: LernEtappe, vor?: string) {
    ev.preventDefault();
    ev.stopPropagation();
    if (zieht) { verschieben(karte!, zieht, e.id, vor); speichern(); }
    zieht = null;
  }
  async function loeschen() {
    const ziel = zurueck.href, k = kurs, alt = karte!;
    const liste = () => (k ? k.lernkarten ?? [] : d.einstellungen.lernkarten ?? []);
    const setzen = (l: typeof d.einstellungen.lernkarten) => { if (k) k.lernkarten = l; else d.einstellungen.lernkarten = l; speichern(); };
    await goto(ziel);
    setzen(liste().filter((x) => x.id !== alt.id));
    zeige(k ? 'Karte entfernt, die Kann-Liste bleibt' : 'Karte entfernt', () => setzen([...liste(), alt]));
  }
  function inSammlung() {
    const k = kopie(karte!, punkte, neueId);
    k.fach ??= kurs!.fach;
    d.einstellungen.lernkarten = [...(d.einstellungen.lernkarten ?? []), k];
    speichern();
    zeige('Kopie liegt in „Meine Sammlung“');
  }
  async function verwenden(id: string) {
    const ziel = d.kurse.find((k) => k.id === id);
    if (!ziel) return;
    const k = inKlasse(karte!, ziel, neueId);
    speichern();
    await goto(`/lernkarte/${k.id}?k=${ziel.id}`);
    zeige(`Kopie in ${ziel.klasse || ziel.name} angelegt`);
  }
  function teilen() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([alsDatei(karte!, punkte)], { type: 'application/json' }));
    a.download = `lernlandkarte-${karte!.titel.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase() || 'karte'}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function drucken() {
    offen = null;
    await tick();
    window.print();
  }
  function tafelAn() {
    offen = null;
    tafel = true;
    document.documentElement.requestFullscreen?.().catch(() => {});
  }
  function tafelAus() {
    tafel = false;
    offen = null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  function taste(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    if (offen) offen = null;
    else if (tafel) tafelAus();
  }
</script>

<svelte:window onkeydown={taste} />
<svelte:head><title>{karte?.titel ?? 'Lernlandkarte'} · L.E.O.</title></svelte:head>

{#snippet anzeige(s: LernStation)}
  <div class="kopfz"><h2>{s.titel || 'Station'}</h2><button class="knopf leise" onclick={() => (offen = null)}>Schließen</button></div>
  <ul class="kann">{#each verteilt.je.get(s.id) ?? [] as p (p.id)}<li>{p.text} <span class="klein leise">{LEVEL[p.level]}</span></li>{/each}</ul>
  <div class="zeile wrap">
    {#each material.filter((m) => s.materialIds?.includes(m.id)) as m (m.id)}<button class="pille" onclick={() => materialOeffnen(m)}>{m.titel}</button>{/each}
    {#each s.links ?? [] as l}<a class="pille" href={l.url} target="_blank" rel="noopener noreferrer">{l.titel}</a>{/each}
  </div>
{/snippet}

{#if !karte}
  <Seitenkopf titel="Lernlandkarte nicht gefunden" zurueck={{ href: '/planung?reiter=interaktiv', text: 'Sammlung' }} />
{:else}
  <div class="nicht-drucken">
    <Seitenkopf titel={karte.titel || 'Lernlandkarte'} info={[kurs ? `${kurs.klasse || kurs.name} · ${kurs.fach}` : 'Meine Sammlung', reihe ? `${reihe.bloecke} Blöcke` : ''].filter(Boolean).join(' · ')} {zurueck} aktionsZeile klein>
      {#snippet rechts()}
        <div class="umschalter" role="group" aria-label="Ansicht">
          <button type="button" aria-pressed={ansicht === 'bauen'} onclick={() => { ansicht = 'bauen'; offen = null; }}>Bauen</button>
          <button type="button" aria-pressed={ansicht === 'ansehen'} onclick={() => { ansicht = 'ansehen'; offen = null; }}>Ansehen</button>
        </div>
      {/snippet}
    </Seitenkopf>

    {#if ansicht === 'bauen'}
      <div class="seite flaeche" class:mitblatt={!!station}>
        <label class="feld titel"><span>Titel der Karte</span><input bind:value={karte.titel} oninput={speichern} maxlength="120" data-test="karte-titel" /></label>
        <div class="etappen">
          {#each karte.etappen as e, i (e.id)}
            <section class="etappe" aria-label={e.titel || `Etappe ${i + 1}`} ondragover={(ev) => ev.preventDefault()} ondrop={(ev) => ablegen(ev, e)}>
              <div class="ekopf">
                <span class="nr">{i + 1}</span>
                <input class="eingabe" placeholder="Name der Etappe" bind:value={e.titel} oninput={speichern} maxlength="80" aria-label="Name der Etappe {i + 1}" />
                <button class="knopf leise mini" disabled={i === 0} aria-label="Etappe nach vorn" onclick={() => etappeSchieben(i, -1)}>↑</button>
                <button class="knopf leise mini" disabled={i === karte.etappen.length - 1} aria-label="Etappe nach hinten" onclick={() => etappeSchieben(i, 1)}>↓</button>
                {#if !e.stationen.length && karte.etappen.length > 1}<button class="knopf leise mini" aria-label="Etappe entfernen" onclick={() => etappeWeg(e)}>×</button>{/if}
              </div>
              <div class="weg">
                {#each reihenweise(e.stationen) as gruppe (gruppe[0].id)}
                  <div class="gruppe" style:grid-template-columns="repeat({gruppe.length}, minmax(0, 1fr))">
                    {#each gruppe as s (s.id)}
                      {@const n = verteilt.je.get(s.id)?.length}
                      <button type="button" class="station {s.art}" class:an={offen === s.id} draggable="true" ondragstart={(ev) => { zieht = s.id; ev.dataTransfer?.setData('text/plain', s.id); }} ondrop={(ev) => ablegen(ev, e, s.id)} onclick={() => (offen = s.id)} data-test="station">
                        <b>{s.titel || 'Neue Station'}</b>
                        <span class="chips">
                          {#each [s.art === 'pflicht' ? '' : ART_NAME[s.art], n ? `${n} × Ich kann` : '', s.materialIds?.length || s.links?.length ? 'Material' : '', s.rundeId ? 'Quiz' : '', blockText(s), sicher(s.id)].filter(Boolean) as c}<span>{c}</span>{/each}
                          {#if hier(s, heute)}<span class="hier">heute hier</span>{/if}
                        </span>
                      </button>
                    {/each}
                  </div>
                {/each}
                <button type="button" class="plus" onclick={() => stationNeu(e)} data-test="station-neu">+ Station</button>
              </div>
            </section>
          {/each}
          {#if karte.etappen.length < MAX_ETAPPEN}<button type="button" class="plus etappeplus" onclick={etappeNeu}>+ Etappe</button>{/if}
        </div>
        <div class="zeile wrap fuss">
          <button class="pille" onclick={teilen} title="Als Datei für Kolleginnen und Kollegen, ohne Klasse und ohne Namen">Als Datei teilen</button>
          {#if kurs}
            <button class="pille" onclick={inSammlung}>Kopie in Meine Sammlung</button>
            {#if karte.kannId && punkte.length}
              {#if istAn(d.einstellungen, 'kannliste')}<a class="pille" href="/kannliste/{kurs.id}?l={karte.kannId}&karte=1" data-test="karte-link">{liste?.runde && !liste.runde.beendet ? 'Antworten der Klasse holen' : 'Link zum Abhaken verschicken'}</a>{/if}
            {/if}
          {:else}
            <label class="klein">In Klasse verwenden
              <select class="eingabe" value="" onchange={(e) => verwenden(e.currentTarget.value)}>
                <option value="">Klasse wählen …</option>{#each d.kurse.filter((k) => !k.archiviert) as k (k.id)}<option value={k.id}>{k.klasse || k.name} · {k.fach}</option>{/each}
              </select>
            </label>
          {/if}
          <button class="pille" onclick={loeschen}>Karte löschen</button>
        </div>
      </div>
      {#if station}
        <button class="daneben" aria-label="Station schließen" tabindex="-1" onclick={() => (offen = null)}></button>
        <aside class="blatt" aria-label="Station bearbeiten">
          <Station {karte} {station} punkte={verteilt.je.get(station.id) ?? []} ohne={verteilt.ohne} {kurs} bloecke={reihe?.bloecke ?? 0} {material} fertig={() => (offen = null)} />
        </aside>
      {/if}
    {:else}
      <div class="seite">
        <div class="zeile wrap"><button class="knopf" onclick={tafelAn}>Tafel</button><button class="knopf" onclick={drucken}>Drucken (A4)</button></div>
        <LernStrasse {karte} je={verteilt.je} {heute} gewaehlt={offen ?? undefined} waehlen={(s) => (offen = s.id)} />
      </div>
    {/if}

    {#if tafel}
      <div class="tafel" role="dialog" aria-label="Tafel-Ansicht">
        <div class="kopfz"><h1>{karte.titel}</h1><button class="knopf leise" onclick={tafelAus}>Schließen</button></div>
        <LernStrasse {karte} je={verteilt.je} {heute} gewaehlt={offen ?? undefined} waehlen={(s) => (offen = s.id)} />
      </div>
    {/if}
    {#if station && (tafel || ansicht === 'ansehen')}
      <button class="daneben hoch" aria-label="Schließen" tabindex="-1" onclick={() => (offen = null)}></button>
      <aside class="blatt hoch">{@render anzeige(station)}</aside>
    {/if}
  </div>

  <!-- A4: Straße und darunter die Punkte zum Ausmalen -->
  <article class="papier lernpapier nur-drucken">
    <h1>{karte.titel}</h1>
    <p>Name: ______________________ {#if kurs}· {kurs.fach} · {kurs.klasse}{/if}</p>
    <LernStrasse {karte} je={verteilt.je} spalten={3} />
    <p class="legende">Male aus, was du schon kannst: ○ noch nicht · ◐ teilweise · ● sicher</p>
    {#each stationen(karte) as s, i (s.id)}
      {#if verteilt.je.get(s.id)?.length}
        <section><h3>{i + 1}. {s.titel}</h3>
          <ul>{#each verteilt.je.get(s.id) ?? [] as p (p.id)}<li><span class="kreis"></span>{p.text}</li>{/each}</ul>
        </section>
      {/if}
    {/each}
  </article>
{/if}

<style>
  .umschalter { display: inline-flex; flex: none; border: 1px solid var(--leo-linie); border-radius: 10px; overflow: hidden; background: var(--leo-karte); }
  .umschalter button { font: inherit; font-weight: 600; border: 0; background: none; color: inherit; min-height: 40px; padding: 0 14px; cursor: pointer; }
  .umschalter button[aria-pressed='true'] { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .seite { padding: 16px 24px 80px; display: flex; flex-direction: column; gap: 14px; }
  @media (max-width: 719px) { .seite { padding: 12px 14px 90px; } }
  .titel { display: flex; flex-direction: column; gap: 4px; }
  .titel { max-width: 420px; }
  .etappen { display: flex; flex-direction: column; gap: var(--leo-a5); margin-top: var(--leo-a4); }
  .ekopf { display: flex; gap: 6px; align-items: center; }
  .ekopf .eingabe { flex: 1; min-width: 0; font-weight: 700; }
  .nr { width: 28px; height: 28px; border-radius: 50%; background: var(--leo-akzent); color: var(--leo-auf-akzent); display: grid; place-items: center; font-weight: 700; flex: none; }
  .weg { border-left: 3px dashed var(--leo-akzent); margin-left: 12px; padding: 8px 0 0 16px; display: flex; flex-direction: column; gap: 8px; }
  .gruppe { display: grid; gap: 8px; }
  .station { font: inherit; color: inherit; text-align: left; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 10px 12px; min-height: 56px; cursor: pointer; overflow-wrap: anywhere; }
  .station.wahl, .station.extra { border: 1px dashed var(--leo-leise); }
  .station.an { border: 2px solid var(--leo-akzent); background: var(--leo-akzent-hell); }
  .chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
  .chips span { font-size: 12px; color: var(--leo-leise); border: 1px solid var(--leo-linie); border-radius: 6px; padding: 1px 6px; background: var(--leo-karte); }
  .chips .hier { color: var(--leo-stern-text); border-color: var(--leo-stern); background: var(--leo-stern-hell); }
  .plus { font: inherit; font-weight: 600; min-height: 44px; border: 1.5px dashed var(--leo-akzent); color: var(--leo-akzent); background: none; border-radius: var(--leo-r-l); cursor: pointer; }
  .fuss { margin-top: var(--leo-a5); }
  @media (min-width: 1300px) { .tafel :global(.land) { zoom: 1.35; } }
  .daneben { position: fixed; inset: 0; z-index: 55; border: 0; background: rgb(0 0 0 / .25); }
  .blatt { position: fixed; z-index: 56; left: 0; right: 0; bottom: 0; max-height: 82dvh; overflow-y: auto; overscroll-behavior: contain; background: var(--leo-karte); border-radius: 16px 16px 0 0; box-shadow: 0 -8px 30px rgb(0 0 0 / .2); padding: 16px 16px calc(16px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 10px; }
  .hoch { z-index: 71; }
  @media (min-width: 900px) {
    .etappen { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); align-items: start; }
    .flaeche.mitblatt { margin-right: 380px; }
    .daneben:not(.hoch) { display: none; }
    .blatt { left: auto; top: 0; width: 380px; max-height: none; border-radius: 0; border-left: 1px solid var(--leo-linie); box-shadow: none; }
  }
  .tafel { position: fixed; inset: 0; z-index: 70; overflow: auto; background: var(--leo-papier); padding: 16px 24px; font-size: 18px; }
  .kopfz { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .kann li { margin-bottom: 6px; }
  .nur-drucken { display: none; }
  @media print {
    .nicht-drucken { display: none !important; }
    :global(body:has(.lernpapier)) { background: #fff; }
    :global(body:has(.lernpapier) nav[aria-label='Hauptnavigation']) { display: none !important; }
    :global(body:has(.lernpapier) .rahmen) { display: block !important; padding: 0 !important; }
    .nur-drucken { display: block; color: var(--leo-tinte); }
    .papier section { break-inside: avoid; }
    .papier ul { list-style: none; padding: 0; }
    .kreis { display: inline-block; width: 12px; height: 12px; border: 1.5px solid currentColor; border-radius: 50%; margin-right: 8px; }
  }
</style>
