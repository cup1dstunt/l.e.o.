<script lang="ts">
  // Schul-Briefkasten (B1, E259): Adresse und Schulcode einmal eintragen, dann laufen Mitmach-Runden ohne eigenes Konto.
  import { untrack } from 'svelte';
  import { app, speichern } from '$lib/speicher.svelte';
  import { rufen } from '$lib/abgleich';
  import KlassenDatei from '$lib/ui/KlassenDatei.svelte';
  import { adresseNormal, briefkastenVon, BRIEFKASTEN_STANDARD } from '$lib/briefkasten';

  const d = app.d!;
  const gespeichert = $derived(briefkastenVon(d.einstellungen));
  let adresse = $state(untrack(() => d.einstellungen.briefkasten?.adresse ?? BRIEFKASTEN_STANDARD));
  let code = $state('');
  let arbeitet = $state(false);
  let fehler = $state('');
  let ok = $state('');

  async function pruefen(b: { adresse: string; code: string }) {
    try { await rufen('mit/pruefen', { basis: b.adresse, schule: b.code, body: {} }); }
    catch (e: any) {
      if (e.status === 0) throw new Error('Briefkasten nicht erreichbar. Stimmt die Adresse und bist du im richtigen Netz?');
      throw e;
    }
  }
  async function verbinden(ev: SubmitEvent) {
    ev.preventDefault();
    fehler = ''; ok = '';
    const a = adresseNormal(adresse);
    if (!a) { fehler = 'Bitte eine Adresse mit https eintragen, z. B. ' + BRIEFKASTEN_STANDARD; return; }
    const b = { adresse: a, code: code.trim() || gespeichert?.code || '' };
    if (!b.code) { fehler = 'Bitte den Schulcode eintragen.'; return; }
    arbeitet = true;
    try {
      await pruefen(b);
      d.einstellungen.briefkasten = b;
      adresse = a; code = '';
      speichern();
      ok = 'Verbunden. Neue Runden laufen über den Schul-Briefkasten.';
    } catch (e) { fehler = (e as Error).message; } finally { arbeitet = false; }
  }
  function entfernen() {
    delete d.einstellungen.briefkasten;
    speichern();
    ok = 'Entfernt. Neue Runden laufen wieder über deinen Server, falls du verbunden bist.';
    fehler = '';
  }
</script>

<section aria-labelledby="bk-titel" data-test="briefkasten">
  <h3 id="bk-titel">Schul-Briefkasten</h3>
  <p class="klein leise">Für Mitmach-Runden ohne eigenes Konto. Den Schulcode bekommst du von der Person, die den Briefkasten betreut. Die Antworten der Handys kann nur dein Gerät lesen.</p>
  {#if gespeichert}<p class="klein"><b>Eingetragen:</b> {gespeichert.adresse}. Neue Runden laufen dort.</p>{/if}
  <form onsubmit={verbinden}>
    <label class="klein">Adresse<input class="eingabe" type="text" inputmode="url" autocomplete="off" spellcheck="false" bind:value={adresse} /></label>
    <label class="klein">Schulcode<input class="eingabe" type="password" autocomplete="off" bind:value={code} placeholder={gespeichert ? 'unverändert lassen' : ''} /></label>
    <div class="zeile wrap">
      <button class="knopf haupt" type="submit" disabled={arbeitet}>{arbeitet ? 'Prüfe …' : gespeichert ? 'Neu prüfen und speichern' : 'Prüfen und speichern'}</button>
      {#if gespeichert}<button class="knopf leise" type="button" onclick={entfernen}>Entfernen</button>{/if}
    </div>
  </form>
  {#if fehler}<p class="klein warn-text" role="alert">{fehler}</p>{/if}
  {#if ok}<p class="klein" role="status">{ok}</p>{/if}
  <KlassenDatei />
</section>

<style>
  form { display: grid; gap: 8px; max-width: 420px; }
  label { display: grid; gap: 4px; }
</style>
