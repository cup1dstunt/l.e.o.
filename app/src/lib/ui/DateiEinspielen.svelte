<script lang="ts">
  // Datei-Modus (E187): Stand von USB-Stick bzw. Datei einspielen, mit kurzem Vergleich vorher. Kein Dialog.
  import { jetzigerUeberblick, zeige } from '$lib/speicher.svelte';
  import { datei, dateiOeffnen, dateiEinspielen } from '$lib/dateimodus.svelte';
  import { aelterAlsHier, wannText } from '$lib/dateimodus';
  import type { Daten } from '$lib/typen';
  import type { Ueberblick } from '$lib/sicherung';

  let { text = 'Datei einspielen …', haupt = true }: { text?: string; haupt?: boolean } = $props();
  let feld: HTMLInputElement;
  let gewaehlt = $state<File | null>(null);
  let pw = $state('');
  let pwNoetig = $state(false);
  let arbeitet = $state(false);
  let vorschau = $state<{ daten: Daten; ueberblick: Ueberblick; erstellt?: string } | null>(null);
  const jetzt = $derived(vorschau ? jetzigerUeberblick() : null);
  const aelter = $derived(aelterAlsHier(vorschau?.erstellt, datei.merk));

  async function gewaehltNeu(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    (e.currentTarget as HTMLInputElement).value = '';
    if (!f) return;
    gewaehlt = f; pw = ''; pwNoetig = false; vorschau = null;
    await lesen();
  }
  async function lesen(e?: Event) {
    e?.preventDefault();
    if (!gewaehlt) return;
    arbeitet = true;
    try {
      const r = await dateiOeffnen(gewaehlt, pwNoetig ? pw : undefined);
      if ('passwort' in r) { pwNoetig = true; return; }
      if ('fehler' in r) { zeige(r.fehler); if (!pwNoetig) gewaehlt = null; return; }
      pwNoetig = false;
      vorschau = { daten: r.daten, ueberblick: r.ueberblick, erstellt: r.erstellt };
    } finally { arbeitet = false; }
  }
  async function los() {
    if (!vorschau) return;
    arbeitet = true;
    try { await dateiEinspielen(vorschau.daten, vorschau.erstellt); }
    catch (e) { zeige('Einspielen fehlgeschlagen: ' + (e as Error).message); arbeitet = false; }
  }
  const zahl = (u: Ueberblick | null | undefined) => (u ? `${u.klassen.length} Klassen · ${u.noten} Noten · ${u.muendlich} mündlich` : '–');
</script>

<button class="knopf" class:haupt onclick={() => feld.click()} disabled={arbeitet}>{text}</button>
<input type="file" accept="application/json,.json" bind:this={feld} onchange={gewaehltNeu} hidden />

{#if pwNoetig && gewaehlt}
  <form class="pw" onsubmit={lesen}>
    <p class="klein">Die Datei wurde mit einem anderen L.E.O.-Passwort gespeichert. Mit welchem?</p>
    <input class="eingabe" type="password" autocomplete="off" placeholder="Passwort der Datei" bind:value={pw} />
    <div class="zeile"><button class="knopf" type="submit" disabled={arbeitet || !pw}>{arbeitet ? 'Prüfe …' : 'Öffnen'}</button><button type="button" class="knopf leise" onclick={() => { gewaehlt = null; pwNoetig = false; }}>Abbrechen</button></div>
  </form>
{/if}

{#if vorschau}
  <div class="vorschau" role="region" aria-label="Datei prüfen">
    <p><b>{gewaehlt?.name}</b>{vorschau.erstellt ? `, gespeichert ${wannText(vorschau.erstellt)}` : ''}</p>
    <p class="klein">In der Datei: {zahl(vorschau.ueberblick)}<br /><span class="leise">Hier jetzt: {zahl(jetzt)}</span></p>
    {#if aelter}<p class="klein warn"><b>Älter als dein Stand hier</b> ({datei.merk?.art} {wannText(datei.merk!.zeit)}). Einspielen würde neuere Einträge ersetzen.</p>{/if}
    <p class="klein leise">Einspielen ersetzt den Stand auf diesem Gerät. Der bisherige bleibt unter Mehr › Daten und Geräte.</p>
    <div class="zeile">
      <button class="knopf haupt" onclick={los} disabled={arbeitet}>{arbeitet ? 'Einen Moment …' : 'Einspielen'}</button>
      <button class="knopf leise" onclick={() => { vorschau = null; gewaehlt = null; }}>Abbrechen</button>
    </div>
  </div>
{/if}

<style>
  .pw { display: flex; flex-direction: column; gap: 8px; max-width: 420px; flex-basis: 100%; }
  .pw p, .vorschau p { margin: 0; line-height: 1.5; }
  .vorschau { flex-basis: 100%; display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; border: 1.5px solid var(--leo-akzent); border-radius: var(--leo-r-l); background: var(--leo-flaeche-leise); }
  .zeile { flex-wrap: wrap; gap: 8px; }
  .warn { color: var(--leo-warnung); }
</style>
