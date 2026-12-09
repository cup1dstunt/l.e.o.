<script lang="ts">
  // Löschkonzept (EF13): zeigt, was nach der Aufbewahrungsfrist fällig ist, und löscht erst auf Knopfdruck (zweimal tippen).
  import { app, speichern, zeige, faelligesLoeschen } from '$lib/speicher.svelte';
  import { loeschPlan, AUFBEWAHRUNG_STANDARD } from '$lib/loeschen';
  import { isoDatum } from '$lib/hilfen';

  const d = app.d!;
  const heute = isoDatum(new Date());
  const jahre = $derived(d.einstellungen.aufbewahrung ?? AUFBEWAHRUNG_STANDARD);
  const plan = $derived(loeschPlan(d, heute, jahre));
  let sicher = $state(false);
  let laeuft = $state(false);
  let offen = $state(false);

  const WAHL: [number, string][] = [[0, 'bis Schuljahresende'], [1, '1 Schuljahr länger'], [2, '2 Schuljahre länger']];
  function setzen(n: number) {
    d.einstellungen.aufbewahrung = n;
    sicher = false;
    speichern();
  }
  const tag = (iso: string) => (iso ? new Date(iso + 'T12:00').toLocaleDateString('de-DE') : '');
  const zahlen = (z: { muendlich: number; fehlzeiten: number; verspaetungen: number; notizen: number; noten: number }) =>
    [[z.noten, 'Noten'], [z.muendlich, 'Smileys'], [z.fehlzeiten, 'Fehlzeiten'], [z.verspaetungen, 'Verspätungen'], [z.notizen, 'Notizen']]
      .filter(([n]) => n).map(([n, t]) => `${(n as number).toLocaleString('de-DE')} ${t}`).join(' · ');

  async function los() {
    if (!sicher) { sicher = true; return; }
    laeuft = true;
    try {
      const p = await faelligesLoeschen(heute);
      if (p) zeige(`Gelöscht: ${p.summe.klassen ? `${p.summe.klassen} Klassen, ` : ''}${zahlen(p.summe) || 'alte Einträge'}${p.summe.schueler ? `, ${p.summe.schueler} Schüler` : ''}`);
    } finally {
      laeuft = false;
      sicher = false;
    }
  }
</script>

<section class="karte" aria-labelledby="aufbewahrung-titel">
  <h3 id="aufbewahrung-titel">Aufbewahren und löschen</h3>
  <p class="klein leise">Noten, Smileys, Fehlzeiten, Verspätungen und Notizen bleiben bis zum Ende des Schuljahres (31. Juli), in dem sie entstanden sind, und so lange danach:</p>
  <div class="wahl" role="radiogroup" aria-label="Aufbewahrung">
    {#each WAHL as [n, t] (n)}
      <button class="wahlknopf" role="radio" aria-checked={jahre === n} onclick={() => setzen(n)}>{t}</button>
    {/each}
  </div>
  <p class="klein leise">Vorschlag 1 Schuljahr, bis die Schule eine Frist festlegt. L.E.O. löscht nie von selbst.</p>

  {#if plan.posten.length}
    <button class="zeile-knopf" aria-expanded={offen} onclick={() => (offen = !offen)}>
      <span><b>Zum Löschen fällig:</b> {plan.summe.klassen ? `${plan.summe.klassen} beendete Klasse${plan.summe.klassen > 1 ? 'n' : ''} · ` : ''}{zahlen(plan.summe)}{plan.summe.schueler ? ` · ${plan.summe.schueler} Schüler` : ''}</span>
      <span aria-hidden="true">{offen ? '▴' : '▾'}</span>
    </button>
    {#if offen}
      <ul class="posten">
        {#each plan.posten as p (p.titel + (p.kursId ?? '') + (p.halbjahrId ?? ''))}
          <li><span>{p.titel}</span><span class="klein leise">{zahlen(p.zahlen)}{p.bis ? ` · aufbewahrt bis ${tag(p.bis)}` : ''}</span></li>
        {/each}
      </ul>
    {/if}
    <div class="zeile">
      <button class="knopf warn" class:leise={!sicher} disabled={laeuft} onclick={los}>{laeuft ? 'Lösche …' : sicher ? 'Wirklich löschen? Das geht nicht rückgängig' : 'Fällige Daten löschen'}</button>
      {#if sicher}<button class="knopf leise" onclick={() => (sicher = false)}>Abbrechen</button>{/if}
    </div>
    <p class="klein leise">Gilt auf allen deinen Geräten. Der Stand davor bleibt 30 Tage unter Stände, Tageskopien auf dem Server höchstens 14 Tage. Danach ist es überall weg.</p>
  {:else}
    <p class="klein"><b>Nichts fällig.</b> Alle Daten liegen noch in der Aufbewahrungsfrist.</p>
  {/if}
</section>

<style>
  .karte { display: grid; gap: 8px; }
  h3 { margin: 0; }
  .wahl { display: flex; flex-wrap: wrap; gap: .5rem; }
  .wahlknopf { min-height: var(--leo-ziel-touch, 44px); padding: 6px 12px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); color: var(--leo-tinte); font: inherit; cursor: pointer; }
  .wahlknopf[aria-checked='true'] { border: 2px solid var(--leo-akzent); background: var(--leo-akzent-hell); padding: 5px 11px; }
  .zeile-knopf { display: flex; justify-content: space-between; gap: .5rem; width: 100%; min-height: var(--leo-ziel-touch, 44px); padding: 8px 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .posten { list-style: none; margin: 0; padding: 0; display: grid; gap: .25rem; }
  .posten li { display: grid; gap: 2px; padding: 6px 0; border-top: 1px solid var(--leo-linie-fein); }
  .zeile { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
</style>
