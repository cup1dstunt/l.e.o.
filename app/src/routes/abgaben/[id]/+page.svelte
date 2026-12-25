<script lang="ts">
  // Abgaben mit Frist (I19, Q14): Liste je Klasse, antippen wer abgegeben hat, Mail an die Fehlenden.
  import { page } from '$app/state';
  import KursKopf from '$lib/ui/KursKopf.svelte';
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { schuelerVon, namenIn, heuteISO } from '$lib/hilfen';
  import { schulAdresse } from '$lib/nachschreiben';
  import { abgabeSchalten, abgabeEntfernen, fehlende, hatAbgegeben } from '$lib/abgaben';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id));
  const liste = $derived(kurs ? schuelerVon(d, kurs) : []);
  const nameVon = $derived(namenIn(liste));
  const heute = heuteISO();
  const abgaben = $derived([...(kurs?.abgaben ?? [])].sort((a, b) => Number(!!a.fertig) - Number(!!b.fertig) || a.frist.localeCompare(b.frist)));
  let gewaehlt = $state<string | null>(page.url.searchParams.get('a'));
  const akt = $derived(abgaben.find((a) => a.id === gewaehlt) ?? abgaben[0]);
  const fehlt = $derived(kurs && akt ? fehlende({ schueler: liste.map((s) => s.id), abgegeben: kurs.abgegeben }, akt) : []);
  const datumText = (s: string) => new Date(s + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });

  let titel = $state('');
  let frist = $state('');
  let neuOffen = $state(false);
  function anlegen(e: Event) {
    e.preventDefault();
    if (!kurs || !titel.trim() || !frist) return;
    const id = neueId();
    kurs.abgaben = [{ id, titel: titel.trim(), frist }, ...(kurs.abgaben ?? [])];
    gewaehlt = id; titel = ''; frist = ''; neuOffen = false;
    speichern();
  }
  function tippen(sid: string) {
    if (!kurs || !akt) return;
    abgabeSchalten(kurs, akt, sid, heute);
    speichern();
  }
  function fertig() {
    if (!akt) return;
    const a = akt;
    if (a.fertig) delete a.fertig; else a.fertig = true;
    gewaehlt = a.id;
    speichern();
  }
  function entfernen() {
    if (!kurs || !akt) return;
    const zurueck = abgabeEntfernen(kurs, akt.id);
    gewaehlt = null;
    speichern();
    zeige('Abgabe entfernt', () => { zurueck(); speichern(); });
  }
  // Mail an die Fehlenden: Adressen nur als Blindkopie, damit niemand sieht, wer sonst fehlt
  const adressen = $derived(liste.filter((s) => fehlt.includes(s.id)).map((s) => schulAdresse(s, d.schueler).adresse).filter(Boolean));
  // BD1: erst Vorschau, Betreff und Text lassen sich vorher ändern
  let vorschau = $state<{ id: string; betreff: string; text: string } | null>(null);
  const offen = $derived(vorschau && vorschau.id === akt?.id ? vorschau : null);
  function vorschauOeffnen() {
    if (akt) vorschau = { id: akt.id, betreff: `Abgabe: ${akt.titel}`, text: `Hallo,\n\ndeine Abgabe „${akt.titel}“ (Frist: ${datumText(akt.frist)}) fehlt mir noch. Bitte reiche sie bald ein.\n\nViele Grüße` };
  }
  const mail = $derived(offen ? `mailto:?bcc=${adressen.map(encodeURIComponent).join(',').replace(/%40/g, '@')}&subject=${encodeURIComponent(offen.betreff)}&body=${encodeURIComponent(offen.text)}` : '');
  const ohneAdresse = $derived(fehlt.length - adressen.length);
</script>

<svelte:head><title>Abgaben</title></svelte:head>

{#if kurs}
  <KursKopf {kurs} aktiv="abgaben" />
  <div class="inhalt">
    <div class="zeile wrap">
      {#each abgaben as a (a.id)}
        <button class="pille" class:ruht={a.fertig} aria-pressed={akt?.id === a.id} onclick={() => { gewaehlt = a.id; neuOffen = false; }}>{a.titel} <span class="klein leise">{a.fertig ? 'fertig' : datumText(a.frist)}</span></button>
      {/each}
      <button class="knopf" class:haupt={!abgaben.length} onclick={() => (neuOffen = !neuOffen)}>+ Abgabe</button>
    </div>

    {#if neuOffen}
      <form class="karte neu" onsubmit={anlegen}>
        <label class="feld"><span>Was soll abgegeben werden?</span><input bind:value={titel} maxlength="80" placeholder="z. B. Portfolio Unit 3" /></label>
        <label class="feld"><span>Frist</span><input type="date" bind:value={frist} /></label>
        <button class="knopf haupt" type="submit" disabled={!titel.trim() || !frist}>Anlegen</button>
      </form>
    {/if}

    {#if akt}
      <section class="karte">
        <div class="zeile wrap kopf">
          <h2 class="raum">{akt.titel}</h2>
          <label class="klein">Frist <input class="eingabe" type="date" value={akt.frist} onchange={(e) => { if (e.currentTarget.value) { akt.frist = e.currentTarget.value; speichern(); } }} /></label>
        </div>
        <p class="klein" class:warn={fehlt.length > 0 && akt.frist < heute}>{liste.length - fehlt.length} von {liste.length} abgegeben{fehlt.length && akt.frist < heute ? ' · Frist vorbei' : ''}. Antippen, wer abgegeben hat.</p>
        <div class="namen">
          {#each liste as s (s.id)}
            {@const da = hatAbgegeben(kurs, akt, s.id)}
            <button class="kachel" class:da aria-pressed={da} onclick={() => tippen(s.id)}>{da ? '✓ ' : ''}{nameVon(s)}</button>
          {/each}
        </div>
        <div class="zeile wrap">
          {#if fehlt.length && adressen.length}<button class="knopf" aria-expanded={!!offen} onclick={() => (offen ? (vorschau = null) : vorschauOeffnen())}>Erinnerung an {adressen.length} Fehlende</button>{/if}
          {#if ohneAdresse > 0}<span class="klein leise">{ohneAdresse} ohne Adresse</span>{/if}
          <span class="raum"></span>
          <button class="knopf leise" onclick={fertig}>{akt.fertig ? 'Wieder öffnen' : 'Abschließen'}</button>
          <button class="knopf leise" onclick={entfernen}>Entfernen</button>
        </div>
        {#if offen && fehlt.length && adressen.length}
          <div class="vorschau">
            <p class="klein leise">An {adressen.length} als Blindkopie: {liste.filter((s) => fehlt.includes(s.id) && schulAdresse(s, d.schueler).adresse).map((s) => nameVon(s)).join(', ')}</p>
            <label class="feld"><span>Betreff</span><input bind:value={offen.betreff} /></label>
            <label class="feld"><span>Text</span><textarea class="eingabe" rows="6" bind:value={offen.text}></textarea></label>
            <a class="knopf haupt" href={mail}>Im Mailprogramm öffnen</a>
          </div>
        {/if}
      </section>
    {:else if !neuOffen}
      <p class="leise">Noch keine Abgabe. Lege eine mit Frist an; nach der Frist erinnert dich Heute, falls jemand fehlt.</p>
    {/if}
  </div>
{:else}
  <div class="inhalt"><p>Diese Klasse gibt es nicht (mehr). <a href="/klassen">Zu den Klassen</a></p></div>
{/if}

<style>
  .inhalt { padding: 16px 24px 96px; display: flex; flex-direction: column; gap: 14px; max-width: 1000px; }
  @media (max-width: 720px) { .inhalt { padding: 12px 16px 96px; } }
  .wrap { flex-wrap: wrap; }
  .ruht { opacity: 0.6; }
  .neu { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; }
  .neu .feld:first-child { flex: 1 1 240px; }
  section { display: flex; flex-direction: column; gap: 12px; }
  section h2, section p { margin: 0; }
  .kopf input { width: auto; }
  .vorschau { display: flex; flex-direction: column; gap: 8px; align-items: stretch; }
  .vorschau a { align-self: flex-start; }
  .warn { color: var(--leo-warnung); }
  .namen { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
  .kachel { min-height: 48px; text-align: left; padding: 8px 12px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); color: var(--leo-tinte); font: inherit; cursor: pointer; }
  .kachel.da { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); color: var(--leo-akzent); font-weight: 700; }
</style>
