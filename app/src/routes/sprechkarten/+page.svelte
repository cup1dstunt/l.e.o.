<script lang="ts">
  // Sprechkarten (E290): an der Tafel ziehen, Uhr läuft. Kein Handy und kein Netz nötig.
  import { LIVE } from '$lib/edition';
  import { app, speichern, zeige } from '$lib/speicher.svelte';
  import { istAn } from '$lib/module';
  import { SPRECHARTEN, satzFuer, satzFehler, zeilen, ziehen, teilen, gruppenLesen, kartenDazunehmen, type Sprechart, type Sprechsatz } from '$lib/sprechkarten';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import VierGruppen from '$lib/ui/VierGruppen.svelte';
  import Kettengeschichte from '$lib/ui/Kettengeschichte.svelte';
  import KetteHandys from '$lib/ui/KetteHandys.svelte';
  import WerBinIchHandys from '$lib/ui/WerBinIchHandys.svelte';
  import ImpostorHandys from '$lib/ui/ImpostorHandys.svelte';
  import TabuHandys from '$lib/ui/TabuHandys.svelte';

  const d = app.d!;
  const an = $derived(istAn(d.einstellungen, 'interaktiv'));
  const eigene = $derived(d.einstellungen.sprechkarten ?? []);
  let entwurf = $state<{ art: Sprechart; satz: Sprechsatz; texte: string[]; redemittel: string } | null>(null);
  let tafel = $state<{ art: Sprechart; satz: Sprechsatz } | null>(null);
  let karte = $state<string[]>([]);
  let benutzt: string[][] = [];
  let handys = $state(false); // Kettengeschichte und Who am I: an der Tafel oder an den Handys (E294, E312)
  let verdeckt = $state(false); // Who am I an der Tafel: erst zeigen, wenn die ratende Person wegschaut
  let rest = $state(0);
  let ende = 0;
  let uhr: ReturnType<typeof setInterval> | undefined;

  const fertig = (s: { art: Sprechart; satz: Sprechsatz; texte: string[]; redemittel: string }): Sprechsatz => ({
    ...s.satz, listen: s.satz.listen.map((l, i) => ({ name: l.name, eintraege: zeilen(s.texte[i] ?? '') })), redemittel: zeilen(s.redemittel)
  });
  const fehler = $derived(entwurf ? satzFehler(fertig(entwurf)) : null);

  function bearbeiten(art: Sprechart) {
    const satz = structuredClone($state.snapshot(satzFuer(art, eigene))) as Sprechsatz;
    entwurf = { art, satz, texte: satz.listen.map((l) => l.eintraege.join('\n')), redemittel: satz.redemittel.join('\n') };
  }
  function sichern() {
    if (!entwurf || fehler) return;
    const s = { ...$state.snapshot(fertig(entwurf)), geaendert: new Date().toISOString() } as Sprechsatz;
    d.einstellungen.sprechkarten = [...eigene.filter((x) => x.id !== s.id), s];
    speichern();
    zeige(`„${entwurf.art.titel}“ gespeichert.`);
    entwurf = null;
  }
  function zuruecksetzen(art: Sprechart) {
    const alt = [...eigene];
    d.einstellungen.sprechkarten = alt.filter((x) => x.id !== art.id);
    speichern();
    entwurf = null;
    zeige('Beispiele wiederhergestellt.', () => { d.einstellungen.sprechkarten = alt; speichern(); });
  }
  function stopp() { clearInterval(uhr); uhr = undefined; }
  function neueKarte() {
    if (!tafel) return;
    stopp();
    const z = ziehen(tafel.satz, benutzt);
    karte = z.karte;
    benutzt = z.benutzt;
    rest = tafel.satz.sekunden;
    verdeckt = tafel.art.id === 'werbinich';
  }
  function start() {
    stopp();
    if (!rest) rest = tafel!.satz.sekunden;
    ende = Date.now() + rest * 1000;
    uhr = setInterval(() => { rest = Math.max(0, Math.ceil((ende - Date.now()) / 1000)); if (!rest) stopp(); }, 200);
  }
  $effect(() => () => stopp());
  function zeigen(art: Sprechart) { tafel = { art, satz: satzFuer(art, eigene) }; benutzt = []; handys = false; neueKarte(); }
  function zu() { stopp(); tafel = null; }
  /** Karten aus der Klasse (E314): für jetzt an der Tafel oder dauerhaft zur eigenen Liste. */
  function klassenKartenNehmen(karten: string[], nur: boolean) {
    if (!tafel) return;
    const satz = structuredClone($state.snapshot(tafel.satz)) as Sprechsatz;
    satz.listen[0].eintraege = nur ? karten : kartenDazunehmen(satz.listen[0].eintraege, karten);
    if (nur) { tafel.satz = satz; benutzt = []; handys = false; neueKarte(); return; }
    const alt = [...eigene];
    d.einstellungen.sprechkarten = [...alt.filter((x) => x.id !== satz.id), { ...satz, geaendert: new Date().toISOString() }];
    tafel.satz = satz;
    speichern();
    zeige(`${karten.length} Karten gespeichert.`, () => { d.einstellungen.sprechkarten = alt; speichern(); });
  }
  const zeit = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
</script>

<svelte:head><title>Sprechkarten · {LIVE ? 'Leo Live' : 'L.E.O.'}</title></svelte:head>
<!-- Bei Gruppen und Geschichte schließt Escape nicht: der Stand ginge verloren -->
<svelte:window onkeydown={(e) => { if (e.key === 'Escape' && !tafel?.art.tafel) zu(); }} />

<Seitenkopf titel="Sprechkarten" info="Ziehen und sprechen" zurueck={LIVE ? { href: '/', text: 'Start' } : { href: '/planung?reiter=interaktiv', text: 'Sammlung' }} />

<div class="seite sk">
  {#if !an}
    <p class="klein leise">Das Modul „Interaktiv“ ist ausgeschaltet. Unter Mehr › Module kannst du es einschalten.</p>
  {:else if entwurf}
    <section class="karte" aria-label="Karten bearbeiten">
      <h2>{entwurf.art.titel}</h2>
      {#each entwurf.satz.listen as l, i}
        <label class="feld"><span>{l.name}, eine Zeile je {entwurf.art.id === 'gruppen' ? 'Gruppe (Gruppenname: Wort, Wort, Wort, Wort)' : entwurf.art.id === 'kette' ? 'möglichem Anfang' : `Karte${entwurf.art.id === 'verboten' ? ' (Begriff: gesperrtes Wort, noch eines)' : entwurf.art.id === 'impostor' ? ' (zwei ähnliche Begriffe, mit Komma getrennt)' : ''}`}</span><textarea rows="7" bind:value={entwurf.texte[i]}></textarea></label>
      {/each}
      {#if !entwurf.art.tafel}
      <label class="feld"><span>Redemittel, eines je Zeile</span><textarea rows="5" bind:value={entwurf.redemittel}></textarea></label>
      <div class="zeile wrap" role="group" aria-label="Zeit">
        {#each [30, 60, 90, 120, 180] as s}<button type="button" class="pille" aria-pressed={entwurf.satz.sekunden === s} onclick={() => (entwurf!.satz.sekunden = s)}>{zeit(s)}</button>{/each}
      </div>
      {/if}
      {#if fehler}<p class="klein" role="status">{fehler}</p>{/if}
      <div class="zeile wrap">
        <button class="knopf haupt" disabled={!!fehler} onclick={sichern}>Speichern</button>
        <button class="knopf leise" onclick={() => (entwurf = null)}>Abbrechen</button>
        {#if eigene.some((x) => x.id === entwurf!.art.id)}<button class="link klein" onclick={() => zuruecksetzen(entwurf!.art)}>Beispiele wiederherstellen</button>{/if}
      </div>
    </section>
  {:else}
    {#each SPRECHARTEN as a (a.id)}
      <section class="karte" data-sprechart={a.id}>
        <b>{a.titel}</b>
        <p class="klein leise">{a.fuer}. {a.kurz}</p>
        <div class="zeile wrap">
          <button class="knopf haupt" onclick={() => zeigen(a)} data-test="zeigen">An die Tafel</button>
          <button class="link klein" onclick={() => bearbeiten(a)}>Karten bearbeiten</button>
        </div>
      </section>
    {/each}
  {/if}
</div>

{#if tafel}
  <div class="tafel" role="dialog" aria-label={tafel.art.titel}>
    <p class="auftrag" lang="en">{tafel.art.anleitung}</p>
    {#if tafel.art.tafel === 'gruppen'}
      <VierGruppen gruppen={gruppenLesen(tafel.satz.listen[0].eintraege)} />
      <button class="knopf leise" onclick={zu}>Schließen</button>
    {:else if tafel.art.tafel === 'kette'}
      <div class="zeile wrap mitte" role="group" aria-label="Wie spielen?">
        <button type="button" class="pille" aria-pressed={!handys} onclick={() => (handys = false)}>An der Tafel</button>
        <button type="button" class="pille" aria-pressed={handys} onclick={() => (handys = true)}>Mit Handys</button>
      </div>
      {#if handys}<KetteHandys anfang={karte[0]} />{:else}<Kettengeschichte anfang={karte[0]} />{/if}
      <button class="knopf leise" onclick={zu}>Schließen</button>
    {:else if tafel.art.id === 'impostor'}
      <ImpostorHandys paar={karte[0]} weiter={neueKarte} />
      <ul class="redemittel" lang="en">{#each tafel.satz.redemittel as r}<li>{r}</li>{/each}</ul>
      <button class="knopf leise" onclick={zu}>Schließen</button>
    {:else}
    {#if tafel.art.id === 'werbinich'}
      <div class="zeile wrap mitte" role="group" aria-label="Wie spielen?">
        <button type="button" class="pille" aria-pressed={!handys} onclick={() => { handys = false; verdeckt = true; }}>An der Tafel</button>
        <button type="button" class="pille" aria-pressed={handys} onclick={() => { stopp(); handys = true; }}>Mit Handys</button>
      </div>
    {/if}
    {#if tafel.art.id === 'verboten'}
      <div class="zeile wrap mitte" role="group" aria-label="Welche Karten?">
        <button type="button" class="pille" aria-pressed={!handys} onclick={() => (handys = false)}>Karten ziehen</button>
        <button type="button" class="pille" aria-pressed={handys} onclick={() => { stopp(); handys = true; }}>Klasse schreibt Karten</button>
      </div>
    {/if}
    {#if handys && tafel.art.id === 'verboten'}
      <TabuHandys uebernehmen={klassenKartenNehmen} />
      <button class="knopf leise" onclick={zu}>Schließen</button>
    {:else if handys}
      <WerBinIchHandys namen={tafel.satz.listen[0].eintraege} />
      <ul class="redemittel" lang="en">{#each tafel.satz.redemittel as r}<li>{r}</li>{/each}</ul>
      <button class="knopf leise" onclick={zu}>Schließen</button>
    {:else}
    {#if verdeckt}
      <p class="name">One person sits with their back to the board.</p>
      <button class="knopf haupt" onclick={() => (verdeckt = false)} data-test="aufdecken">Namen zeigen</button>
    {/if}
    <div class="ziehung" lang="en" aria-live="polite" hidden={verdeckt}>
      {#each karte as k, i}
        {#if tafel.art.id === 'verboten'}
          <h1>{teilen(k).wort}</h1>
          <p class="gesperrt">Not: {teilen(k).gesperrt.join(' · ')}</p>
        {:else}
          <p class="name">{tafel.satz.listen[i]?.name}</p>
          <h1>{k}</h1>
        {/if}
      {/each}
    </div>
    <p class="uhr" class:um={!rest} role="timer">{rest ? zeit(rest) : 'Time is up'}</p>
    <ul class="redemittel" lang="en">{#each tafel.satz.redemittel as r}<li>{r}</li>{/each}</ul>
    <div class="zeile wrap mitte">
      <button class="knopf haupt" onclick={start} data-test="start">Zeit starten</button>
      <button class="knopf" onclick={neueKarte} data-test="ziehen">Neue Karte</button>
      <button class="knopf leise" onclick={zu}>Schließen</button>
    </div>
    {/if}
    {/if}
  </div>
{/if}

<style>
  .sk { display: grid; gap: 12px; align-content: start; padding: 16px 24px 80px; max-width: 900px; }
  .sk .karte { display: grid; gap: 8px; }
  @media (max-width: 900px) { .sk { padding: 12px 16px 80px; } }
  .tafel { position: fixed; inset: 0; z-index: 100; background: var(--leo-papier); display: flex; flex-direction: column; align-items: center; justify-content: safe center; gap: 2.5vmin; padding: 3vmin; text-align: center; overflow: auto; }
  .tafel h1 { margin: 0; font-size: 7vmin; line-height: 1.15; }
  .tafel p { margin: 0; }
  .auftrag { font-size: 3.5vmin; color: var(--leo-leise); }
  .ziehung { display: grid; gap: 1.5vmin; }
  .ziehung[hidden] { display: none; }
  .name { font-size: 2.5vmin; color: var(--leo-leise); }
  .gesperrt { font-size: 4.5vmin; color: var(--leo-warnung); }
  .uhr { font-size: 12vmin; font-weight: 700; font-variant-numeric: tabular-nums; }
  .uhr.um { color: var(--leo-warnung); font-size: 8vmin; }
  .redemittel { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 1vmin 3vmin; font-size: 3vmin; }
  .mitte { justify-content: center; }
</style>
