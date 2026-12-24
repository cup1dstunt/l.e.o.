<script lang="ts">
  // Entscheidungsgeschichte (P35, E282): vorbereiten und an der Tafel spielen. Abgestimmt wird per Handzeichen (antippen)
  // oder am Handy als normale Umfrage im Raum von „Jetzt starten“ (ohne Namen).
  import { LIVE } from '$lib/edition';
  import { app, speichern, zeige, neueId, mitBereit } from '$lib/speicher.svelte';
  import { istAn } from '$lib/module';
  import { AUSGANG, GESCHICHTEN_VORLAGEN, MAX_STATIONEN, MAX_WAHLEN, erreichbar, geschichteFehler, geschichteKopie, istEnde, type Geschichte, type Station } from '$lib/geschichte';
  import { mitOeffnen, mitBeenden, mitBeobachten, frageStellen, frageSchliessen } from '$lib/mitlauf.svelte';
  import { mitLink, mitAdresse, codeZeigen } from '$lib/mitmachen';
  import { schnellstartHolen, schnellKurs } from '$lib/schnellstart';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import QrCode from '$lib/ui/QrCode.svelte';

  const d = app.d!;
  const an = $derived(istAn(d.einstellungen, 'interaktiv'));
  const liste = $derived(d.einstellungen.geschichten ?? []);
  let entwurf = $state<Geschichte | null>(null);
  const fehler = $derived(entwurf ? geschichteFehler(entwurf) : null);
  const da = $derived(entwurf ? erreichbar(entwurf) : new Set<string>());

  // ---------- Vorbereiten ----------
  const station = (): Station => ({ id: neueId(), text: '', wahlen: [{ text: '', ziel: '' }, { text: '', ziel: '' }] });
  function neu() { entwurf = { id: neueId(), titel: '', stationen: [station()], geaendert: '' }; }
  function ausVorlage(v: (typeof GESCHICHTEN_VORLAGEN)[number]) { const { kurz: _k, ...g } = v; entwurf = geschichteKopie(g, neueId()); }
  function bearbeiten(g: Geschichte) { entwurf = structuredClone($state.snapshot(g)) as Geschichte; }
  function zielSetzen(s: Station, i: number, ziel: string) {
    if (ziel !== '+') { s.wahlen[i].ziel = ziel; return; }
    if (entwurf!.stationen.length >= MAX_STATIONEN) return;
    const n = station();
    n.wahlen = [];
    entwurf!.stationen.push(n);
    s.wahlen[i].ziel = n.id;
  }
  function endeUmschalten(s: Station, ende: boolean) {
    if (ende) { s.wahlen = []; s.ausgang = 'gut'; }
    else { s.wahlen = [{ text: '', ziel: '' }, { text: '', ziel: '' }]; delete s.ausgang; }
  }
  function stationWeg(id: string) {
    entwurf!.stationen = entwurf!.stationen.filter((s) => s.id !== id);
    for (const s of entwurf!.stationen) for (const w of s.wahlen) if (w.ziel === id) w.ziel = '';
  }
  const kurz = (t: string) => (t.length > 40 ? t.slice(0, 39).trimEnd() + '…' : t || 'noch leer');
  function sichern() {
    if (!entwurf || fehler) return;
    const g = { ...$state.snapshot(entwurf), geaendert: new Date().toISOString() } as Geschichte;
    d.einstellungen.geschichten = [g, ...liste.filter((x) => x.id !== g.id)];
    speichern();
    entwurf = null;
    zeige(`„${g.titel}“ gespeichert.`);
  }
  function loeschen(g: Geschichte) {
    const alt = [...liste];
    d.einstellungen.geschichten = alt.filter((x) => x.id !== g.id);
    speichern();
    zeige(`„${g.titel}“ entfernt`, () => { d.einstellungen.geschichten = alt; speichern(); });
  }

  // ---------- Spielen ----------
  let spiel = $state<Geschichte | null>(null);
  let weg = $state<{ id: string; wahl?: string }[]>([]);
  const jetzt = $derived(spiel?.stationen.find((s) => s.id === weg.at(-1)?.id));
  let frageNr = $state<number | null>(null);
  let arbeitet = $state(false);
  let meldung = $state('');
  const s = schnellstartHolen(d.einstellungen);
  const raum = $derived(s.lernstoff.mitmachen && !s.lernstoff.mitmachen.beendet ? s.lernstoff.mitmachen : undefined);
  const basis = $derived((d.einstellungen.selbstAdresse || (typeof location === 'undefined' ? '' : location.origin)).replace(/\/+$/, ''));
  $effect(() => (spiel && raum ? mitBeobachten(() => raum) : undefined));
  const frage = $derived(raum?.fragen.find((f) => f.nr === frageNr));
  const stimmen = (i: number) => frage?.antworten.filter((a) => a.wert === i).length ?? 0;

  function starten(g: Geschichte) {
    spiel = structuredClone($state.snapshot(g)) as Geschichte;
    weg = [{ id: spiel.stationen[0].id }];
    frageNr = null;
    meldung = '';
  }
  async function abstimmungZu() {
    const f = frage;
    frageNr = null;
    if (raum && f && !f.ende) await frageSchliessen(raum, f).catch(() => {});
  }
  async function waehlen(i: number) {
    const w = jetzt!.wahlen[i];
    weg[weg.length - 1].wahl = w.text;
    weg.push({ id: w.ziel });
    await abstimmungZu();
  }
  async function zurueck() {
    if (weg.length < 2) return;
    weg.pop();
    delete weg[weg.length - 1].wahl;
    await abstimmungZu();
  }
  async function amHandy() {
    arbeitet = true;
    meldung = '';
    try {
      const r = raum ?? (await mitOeffnen(schnellKurs(s.titel), s.lernstoff, basis, [], true));
      const f = await frageStellen(r, { art: 'umfrage', text: jetzt!.text.slice(0, 300), optionen: jetzt!.wahlen.map((w) => w.text.trim().slice(0, 120)) });
      frageNr = f.nr;
    } catch (e) {
      meldung = (e as Error).message;
    } finally { arbeitet = false; }
  }
  async function linkKopieren() {
    if (!raum) return;
    try { await navigator.clipboard.writeText(mitLink(raum.basis, raum.token)); meldung = 'Link kopiert.'; }
    catch { meldung = 'Kopieren ging nicht. Nutze den QR-Code.'; }
  }
  async function schliessen() { await abstimmungZu(); spiel = null; }
  async function rundeBeenden() {
    if (!raum) return;
    frageNr = null;
    await mitBeenden(raum).catch((e) => { meldung = (e as Error).message; });
  }
</script>

<svelte:head><title>Entscheidungsgeschichte · {LIVE ? 'Leo Live' : 'L.E.O.'}</title></svelte:head>
<svelte:window onkeydown={(e) => { if (e.key === 'Escape' && spiel) schliessen(); }} />

<Seitenkopf titel="Entscheidungsgeschichte" info="Die Klasse wählt, wie es weitergeht" zurueck={LIVE ? { href: '/', text: 'Start' } : { href: '/planung?reiter=interaktiv', text: 'Sammlung' }} />

<div class="seite eg">
  {#if !an}
    <p class="klein leise">Das Modul „Interaktiv“ ist ausgeschaltet. Unter Mehr › Module kannst du es einschalten.</p>
  {:else if entwurf}
    <section class="karte" aria-label="Geschichte bearbeiten">
      <label class="feld"><span>Titel</span><input type="text" maxlength="80" bind:value={entwurf.titel} /></label>
      <label class="feld"><span>Frage zum Schluss (optional)</span><input type="text" maxlength="200" bind:value={entwurf.frage} /></label>
    </section>
    {#each entwurf.stationen as st, n (st.id)}
      <section class="karte" data-station={n + 1}>
        <div class="zeile wrap"><h3>{n === 0 ? 'Anfang' : istEnde(st) ? `Ende (Station ${n + 1})` : `Station ${n + 1}`}</h3>
          {#if n > 0 && !da.has(st.id)}<span class="klein leise">Noch führt keine Antwort hierher.</span>{/if}
          {#if n > 0}<button class="link klein rechts" onclick={() => stationWeg(st.id)}>Entfernen</button>{/if}
        </div>
        <label class="feld"><span>{istEnde(st) ? 'Was passiert am Ende?' : 'Situation'}</span><textarea rows="2" maxlength="300" bind:value={st.text}></textarea></label>
        {#each st.wahlen as w, i}
          <div class="wahlzeile">
            <label class="feld"><span>Antwort {String.fromCharCode(65 + i)}</span><input type="text" maxlength="120" bind:value={w.text} /></label>
            <label class="feld"><span>führt zu</span>
              <select value={w.ziel} onchange={(e) => { zielSetzen(st, i, e.currentTarget.value); e.currentTarget.value = st.wahlen[i].ziel; }}>
                <option value="">bitte wählen</option>
                {#each entwurf.stationen as z, k (z.id)}{#if z.id !== st.id}<option value={z.id}>Station {k + 1}: {kurz(z.text)}</option>{/if}{/each}
                {#if entwurf.stationen.length < MAX_STATIONEN}<option value="+">+ neue Station</option>{/if}
              </select>
            </label>
          </div>
        {/each}
        <div class="zeile wrap">
          {#if !istEnde(st) && st.wahlen.length < MAX_WAHLEN}<button class="chip" onclick={() => st.wahlen.push({ text: '', ziel: '' })}>+ Antwort</button>{/if}
          {#if st.wahlen.length > 2}<button class="link klein" onclick={() => st.wahlen.pop()}>Letzte Antwort entfernen</button>{/if}
          <label class="klein haken"><input type="checkbox" checked={istEnde(st)} onchange={(e) => endeUmschalten(st, e.currentTarget.checked)} /> Hier endet die Geschichte</label>
          {#if istEnde(st)}
            {#each Object.entries(AUSGANG) as [k, name]}<button type="button" class="pille" aria-pressed={st.ausgang === k} onclick={() => (st.ausgang = k as Station['ausgang'])}>{name}</button>{/each}
          {/if}
        </div>
      </section>
    {/each}
    <section class="karte">
      {#if fehler}<p class="klein" role="status">{fehler}</p>{/if}
      <div class="zeile wrap">
        <button class="knopf haupt" disabled={!!fehler} onclick={sichern}>Speichern</button>
        <button class="knopf" disabled={!!fehler} onclick={() => starten(entwurf!)}>Ausprobieren</button>
        <button class="knopf leise" onclick={() => (entwurf = null)}>Abbrechen</button>
      </div>
    </section>
  {:else}
    {#if liste.length}
      <h2>Meine Geschichten</h2>
      {#each liste as g (g.id)}
        <section class="karte" data-geschichte>
          <b>{g.titel}</b>
          <div class="zeile wrap">
            <button class="knopf haupt" onclick={() => starten(g)}>An die Tafel</button>
            <button class="link klein" onclick={() => bearbeiten(g)}>Bearbeiten</button>
            <button class="link klein" onclick={() => loeschen(g)}>Löschen</button>
          </div>
        </section>
      {/each}
    {/if}
    <h2>Vorlagen</h2>
    <div class="kacheln">
      {#each GESCHICHTEN_VORLAGEN as v (v.id)}
        <section class="karte" data-vorlage={v.id}>
          <b>{v.titel}</b>
          <p class="klein leise">{v.kurz}</p>
          <div class="zeile wrap">
            <button class="chip" onclick={() => starten(v)}>An die Tafel</button>
            <button class="chip" onclick={() => ausVorlage(v)}>Anpassen</button>
          </div>
        </section>
      {/each}
    </div>
    <div><button class="knopf" onclick={neu} data-test="neu">Eigene Geschichte schreiben</button></div>
  {/if}
</div>

{#if spiel && jetzt}
  <div class="tafel" role="dialog" aria-label={spiel.titel}>
    <header>
      <span>{spiel.titel}</span>
      <span class="knoepfe">
        {#if weg.length > 1}<button class="knopf leise" onclick={zurueck}>Einen Schritt zurück</button>{/if}
        <button class="knopf leise" onclick={schliessen}>Schließen</button>
      </span>
    </header>
    <div class="mitte">
      <div class="haupt">
        {#if istEnde(jetzt)}
          <p class="ausgang {jetzt.ausgang ?? 'mittel'}">{AUSGANG[jetzt.ausgang ?? 'mittel']}</p>
          <h1>{jetzt.text}</h1>
          <ol class="weg">{#each weg.slice(0, -1) as schritt}<li>{schritt.wahl}</li>{/each}</ol>
          {#if spiel.frage}<p class="frage">{spiel.frage}</p>{/if}
          <button class="knopf haupt gross" onclick={() => starten(spiel!)}>Noch einmal von vorn</button>
        {:else}
          <h1>{jetzt.text}</h1>
          <div class="wahlen">
            {#each jetzt.wahlen as w, i (jetzt.id + i)}
              <button class="wahl" onclick={() => waehlen(i)} data-wahl={i}>
                <b>{String.fromCharCode(65 + i)}</b><span>{w.text}</span>{#if frage}<em>{stimmen(i)}</em>{/if}
              </button>
            {/each}
          </div>
          <div class="zeile wrap">
            {#if !frage && mitBereit(raum)}<button class="knopf" disabled={arbeitet} onclick={amHandy}>Am Handy abstimmen</button>{/if}
            <span class="hinweis">{frage ? 'Antippen, was die Klasse gewählt hat.' : 'Per Handzeichen abstimmen und die Wahl antippen.'}</span>
          </div>
        {/if}
        {#if meldung}<p role="alert">{meldung}</p>{/if}
      </div>
      {#if raum}
        <aside>
          <div class="qr"><QrCode text={mitLink(raum.basis, raum.token)} groesse={240} titel="QR-Code zum Mitmachen" /></div>
          <p>{mitAdresse(raum.basis)}</p>
          <p class="code">{codeZeigen(raum.code)}</p>
          <button class="link klein" onclick={linkKopieren}>Link kopieren</button>
          <button class="link klein" onclick={rundeBeenden}>Handy-Runde beenden</button>
        </aside>
      {/if}
    </div>
  </div>
{/if}

<style>
  .eg { display: grid; gap: 12px; align-content: start; padding: 16px 24px 80px; max-width: 900px; }
  .eg .karte { display: grid; gap: 8px; align-content: start; }
  @media (max-width: 900px) { .eg { padding: 12px 16px 80px; } }
  .kacheln { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 10px; }
  .wahlzeile { display: grid; grid-template-columns: 2fr 1fr; gap: 8px; margin-top: 6px; }
  @media (max-width: 700px) { .wahlzeile { grid-template-columns: 1fr; } }
  .rechts { margin-left: auto; }
  .haken { display: inline-flex; gap: 6px; align-items: center; min-height: 34px; }
  .tafel { position: fixed; inset: 0; z-index: 100; background: var(--leo-papier); display: flex; flex-direction: column; gap: 2vmin; padding: 2.5vmin 4vmin; overflow: auto; font-size: clamp(16px, 2.6vmin, 56px); }
  header { display: flex; justify-content: space-between; align-items: center; gap: 12px; color: var(--leo-leise); flex-wrap: wrap; }
  .knoepfe { display: flex; gap: 8px; flex-wrap: wrap; }
  .mitte { flex: 1; display: flex; gap: 4vmin; align-items: center; }
  .haupt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1em; }
  .tafel h1 { margin: 0; font-size: 1.7em; line-height: 1.25; }
  .wahlen { display: flex; flex-direction: column; gap: .6em; }
  .wahl { display: flex; align-items: center; gap: .8em; text-align: left; font: inherit; font-size: 1.25em; color: inherit; background: var(--leo-karte); border: 2px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: .6em .8em; cursor: pointer; }
  .wahl:hover, .wahl:focus-visible { border-color: var(--leo-akzent); }
  .wahl b { flex: none; color: var(--leo-akzent); }
  .wahl span { flex: 1; min-width: 0; }
  .wahl em { font-style: normal; font-weight: 800; color: var(--leo-akzent); }
  .hinweis { color: var(--leo-leise); font-size: .85em; }
  .ausgang { margin: 0; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--leo-leise); }
  .ausgang.gut { color: var(--leo-akzent); }
  .ausgang.schlecht { color: var(--leo-warnung); }
  .weg { margin: 0; color: var(--leo-leise); }
  .frage { margin: 0; font-size: 1.25em; font-weight: 650; }
  .gross { align-self: start; }
  aside { width: 12em; flex: none; text-align: center; font-size: .9em; }
  aside .qr { background: #fff; border-radius: var(--leo-r-l); padding: 6px; }
  aside .qr :global(svg) { width: 100%; height: auto; display: block; }
  aside p { margin: .3em 0; overflow-wrap: anywhere; }
  .code { font-size: 1.8em; font-weight: 800; letter-spacing: .08em; }
  @media (max-width: 800px) { .mitte { flex-direction: column; align-items: stretch; } aside { width: auto; max-width: 220px; align-self: center; } }
</style>
