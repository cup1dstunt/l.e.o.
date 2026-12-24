<script lang="ts">
  // Schreibtrainer (P36, E283): Aufgabe in wenigen Feldern anlegen, QR-Code zeigen. Die Klasse schreibt am Handy.
  import { LIVE } from '$lib/edition';
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { istAn } from '$lib/module';
  import { aufgabeFehler, schreibLink, LIMITS, type Schreibaufgabe, type SchreibArt } from '$lib/schreibaufgabe';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import QrCode from '$lib/ui/QrCode.svelte';

  const d = app.d!;
  const an = $derived(istAn(d.einstellungen, 'interaktiv'));
  const liste = $derived(d.einstellungen.schreibaufgaben ?? []);
  const basis = $derived((d.einstellungen.selbstAdresse || (typeof location === 'undefined' ? '' : location.origin)).replace(/\/+$/, ''));
  let entwurf = $state<Schreibaufgabe | null>(null);
  let gross = $state<Schreibaufgabe | null>(null);
  const fehler = $derived(entwurf ? aufgabeFehler(entwurf) : null);

  function neu(art: SchreibArt) {
    entwurf = art === 'pee'
      ? { id: neueId(), art, titel: 'Argument trainer', these: 'Should companies offer a four-day week?', geaendert: '' }
      : { id: neueId(), art, titel: 'Outline trainer', aspekte: ['reasons', 'consequences'], woerter: 140, geaendert: '' };
  }
  function bearbeiten(a: Schreibaufgabe) { entwurf = structuredClone($state.snapshot(a)) as Schreibaufgabe; }
  function sichern() {
    if (!entwurf || fehler) return;
    const a = { ...$state.snapshot(entwurf), geaendert: new Date().toISOString() } as Schreibaufgabe;
    if (a.aspekte) a.aspekte = a.aspekte.map((x) => x.trim()).filter(Boolean);
    d.einstellungen.schreibaufgaben = [a, ...liste.filter((x) => x.id !== a.id)];
    speichern();
    entwurf = null;
    zeige(`„${a.titel}“ gespeichert.`);
  }
  function loeschen(a: Schreibaufgabe) {
    const alt = [...liste];
    d.einstellungen.schreibaufgaben = alt.filter((x) => x.id !== a.id);
    speichern();
    zeige(`„${a.titel}“ entfernt`, () => { d.einstellungen.schreibaufgaben = alt; speichern(); });
  }
  async function linkKopieren(a: Schreibaufgabe) {
    try { await navigator.clipboard.writeText(schreibLink(basis, a)); zeige('Link kopiert.'); }
    catch { zeige('Kopieren ging nicht. Nutze den QR-Code.'); }
  }
</script>

<svelte:head><title>Schreibtrainer · {LIVE ? 'Leo Live' : 'L.E.O.'}</title></svelte:head>
<svelte:window onkeydown={(e) => { if (e.key === 'Escape') gross = null; }} />

<Seitenkopf titel="Schreibtrainer" info="Die Klasse schreibt am Handy" zurueck={LIVE ? { href: '/', text: 'Start' } : { href: '/planung?reiter=interaktiv', text: 'Sammlung' }} />

<div class="seite st">
  {#if !an}
    <p class="klein leise">Das Modul „Interaktiv“ ist ausgeschaltet. Unter Mehr › Module kannst du es einschalten.</p>
  {:else if entwurf}
    <section class="karte" aria-label="Aufgabe bearbeiten">
      <h2>{entwurf.art === 'pee' ? 'Argument (Point, Explanation, Example)' : 'Outline'}</h2>
      <label class="feld"><span>Titel</span><input type="text" maxlength="80" bind:value={entwurf.titel} /></label>
      {#if entwurf.art === 'pee'}
        <label class="feld"><span>These oder Frage (auf Englisch)</span><textarea rows="2" maxlength="300" bind:value={entwurf.these}></textarea></label>
        <p class="klein leise">Die Klasse bekommt drei Felder mit Redemitteln und Linking Words und sieht ihren Absatz entstehen.</p>
      {:else}
        {#each [0, 1, 2] as i}
          <label class="feld"><span>Aspekt {i + 1}{i ? ' (optional)' : ''}</span><input type="text" maxlength="60" bind:value={() => entwurf!.aspekte?.[i] ?? '', (v) => { const l = [...(entwurf!.aspekte ?? [])]; while (l.length <= i) l.push(''); l[i] = v; entwurf!.aspekte = l; }} /></label>
        {/each}
        <div class="zeile wrap" role="group" aria-label="Wortgrenze">
          {#each LIMITS as n}<button type="button" class="pille" aria-pressed={entwurf.woerter === n} onclick={() => (entwurf!.woerter = n)}>{n} Wörter</button>{/each}
        </div>
        <p class="klein leise">Den Text gibst du wie gewohnt aus. Die Klasse baut den Einleitungssatz und je Aspekt einen Absatz; die Seite weist auf „I“, Zitate, Stichpunkte, Fazit und Überlänge hin.</p>
      {/if}
      {#if fehler}<p class="klein" role="status">{fehler}</p>{/if}
      <div class="zeile wrap">
        <button class="knopf haupt" disabled={!!fehler} onclick={sichern}>Speichern</button>
        <button class="knopf leise" onclick={() => (entwurf = null)}>Abbrechen</button>
        {#if !fehler}<a class="link klein" href={schreibLink('', entwurf)} target="_blank" rel="noopener">Schülerseite ansehen</a>{/if}
      </div>
    </section>
  {:else}
    <section class="karte">
      <h2>Neue Aufgabe</h2>
      <div class="zeile wrap">
        <button class="knopf haupt" onclick={() => neu('pee')} data-test="neu-pee">Argument (PEE)</button>
        <button class="knopf" onclick={() => neu('outline')} data-test="neu-outline">Outline</button>
      </div>
      <p class="klein leise">Die Aufgabe steckt komplett im QR-Code. Die Texte der Klasse bleiben auf ihren Handys, nichts wird eingesammelt.</p>
    </section>
    {#each liste as a (a.id)}
      <section class="karte" data-aufgabe={a.art}>
        <b>{a.titel}</b>
        <p class="klein leise">{a.art === 'pee' ? a.these : `Outline: ${a.aspekte?.join(', ')} · ${a.woerter} Wörter`}</p>
        <div class="zeile wrap">
          <button class="knopf haupt" onclick={() => (gross = a)} data-test="zeigen">An die Tafel</button>
          <button class="chip" onclick={() => linkKopieren(a)}>Link kopieren</button>
          <a class="link klein" href={schreibLink('', a)} target="_blank" rel="noopener">Schülerseite ansehen</a>
          <button class="link klein" onclick={() => bearbeiten(a)}>Bearbeiten</button>
          <button class="link klein" onclick={() => loeschen(a)}>Löschen</button>
        </div>
      </section>
    {/each}
  {/if}
</div>

{#if gross}
  <div class="tafel" role="dialog" aria-label="QR-Code für die Klasse">
    <h1>{gross.titel}</h1>
    <div class="qr"><QrCode text={schreibLink(basis, gross)} groesse={600} titel="QR-Code zum Schreibtrainer" /></div>
    <p>Scan and write on your phone.</p>
    <button class="knopf" onclick={() => (gross = null)}>Schließen</button>
  </div>
{/if}

<style>
  .st { display: grid; gap: 12px; align-content: start; padding: 16px 24px 80px; max-width: 900px; }
  .st .karte { display: grid; gap: 8px; }
  @media (max-width: 900px) { .st { padding: 12px 16px 80px; } }
  .tafel { position: fixed; inset: 0; z-index: 100; background: var(--leo-papier); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2vmin; padding: 3vmin; text-align: center; overflow: auto; }
  .tafel h1 { margin: 0; font-size: 6vmin; }
  .tafel p { margin: 0; font-size: 4vmin; }
  .qr { background: #fff; border-radius: var(--leo-r-xl); padding: 8px; }
  .qr :global(svg) { width: 62vmin; height: auto; display: block; }
</style>
