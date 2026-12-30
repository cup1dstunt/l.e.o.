<script lang="ts">
  import { geraeteKey } from '$lib/edition';
  // Anmeldung auch lokal (E81): ohne Passwort keine Daten sichtbar.
  // Ab F2 entschlüsselt das Passwort die Daten (über HTTPS bzw. localhost).
  import { app, festlegen, entsperren, zeige, kannVerschluesseln, mitKontoAnmelden, passkeysLesen, mitPasskeyEntsperren, rettungStand, mitCodeZuruecksetzen } from '$lib/speicher.svelte';
  import { passkeyMoeglich } from '$lib/passkey';
  import { onMount } from 'svelte';
  import { LIVE } from '$lib/edition';
  const marke = LIVE ? '/live/' : '/';
  import { fremd, fremdSetzen } from '$lib/fremd.svelte';
  import { dateiLesen } from '$lib/speicher.svelte';
  import { dateiEinspielen } from '$lib/dateimodus.svelte';
  // Datei-Modus (E187): an einem neuen Rechner gleich mit der Datei vom USB-Stick anfangen
  let mitDatei = $state(false);
  let datei = $state<File | null>(null);
  let dateiFeld = $state<HTMLInputElement>();
  let { entsperrt = $bindable() }: { entsperrt: boolean } = $props();
  const neu = $derived(!app.verschluesselt && !app.d?.einstellungen.passwort);
  let arbeitet = $state(false);
  const kann = kannVerschluesseln();
  let pw = $state('');
  let pw2 = $state('');
  let wdhNoetig = $state(false); // EF4: unverschlüsselte Datei, das Passwort wird hier neu festgelegt
  let konto = $state(false); // neues Gerät: mit dem Abgleich-Konto anmelden (F4)
  let benutzer = $state('');
  let fehler = $state('');
  let feld = $state<HTMLInputElement>();
  // Fremder Rechner (E143): nach dem Abmelden ist nichts mehr da; beim Anmelden mit Konto gleich einschaltbar
  const abgemeldet = typeof location !== 'undefined' && new URLSearchParams(location.search).has('abgemeldet');
  let fremdWahl = $state(fremd.an);
  $effect(() => feld?.focus());
  // Passkey (E215): nur wo auf diesem Gerät einer eingerichtet ist; das Passwort bleibt darunter
  let passkeys = $state(0);
  onMount(async () => { if (!neu && app.verschluesselt && passkeyMoeglich()) passkeys = (await passkeysLesen()).length; });
  async function mitPasskey() {
    if (arbeitet) return;
    fehler = '';
    arbeitet = true;
    try {
      const f = await mitPasskeyEntsperren();
      if (f) { fehler = f; return; }
      entsperrt = true;
    } finally { arbeitet = false; }
  }

  // Passwort vergessen (Y1): nur wo ein Wiederherstellungscode eingerichtet ist
  let vergessen = $state(false);
  let code = $state('');
  const codeDa = $derived(app.verschluesselt && !!rettungStand());

  async function los(e: Event) {
    e.preventDefault();
    if (arbeitet) return;
    fehler = '';
    if (vergessen) {
      if (!code.trim()) return (fehler = 'Bitte den Wiederherstellungscode eingeben.');
      if (pw.length < 4) return (fehler = 'Neues Passwort: mindestens 4 Zeichen.');
      if (pw !== pw2) return (fehler = 'Die beiden Eingaben sind verschieden.');
      arbeitet = true;
      try {
        const f = await mitCodeZuruecksetzen(code, pw);
        if (f) { fehler = f; return; }
        zeige('Neues Passwort gilt. Der Wiederherstellungscode bleibt gültig.');
        entsperrt = true;
      } catch (err) {
        fehler = 'Entsperren fehlgeschlagen: ' + (err as Error).message;
      } finally { arbeitet = false; }
      return;
    }
    if (neu && mitDatei) {
      if (!datei) return (fehler = 'Bitte zuerst die Datei wählen.');
      if (pw.length < 4) return (fehler = 'Bitte das Passwort eingeben (mindestens 4 Zeichen).');
      arbeitet = true;
      try {
        const r = await dateiLesen(datei, pw);
        if ('fehler' in r) { fehler = r.fehler.replace('Passwort passt nicht zu dieser Sicherung.', 'Das Passwort passt nicht zu dieser Datei.'); return; }
        if ('passwort' in r) { fehler = 'Bitte das Passwort eingeben.'; return; }
        if (!r.verschluesselt && pw !== pw2) {
          if (kann && !wdhNoetig) { wdhNoetig = true; fehler = 'Diese Datei ist nicht verschlüsselt. Das Passwort gilt ab jetzt für L.E.O. auf diesem Gerät, bitte einmal wiederholen.'; return; }
          fehler = 'Die beiden Eingaben sind verschieden.'; return;
        }
        await festlegen(pw); // gleiches Passwort wie in der Datei: die nächste Datei öffnet sich überall damit
        fremdSetzen(fremdWahl);
        try { sessionStorage.setItem(geraeteKey('leo-entsperrt'), '1'); } catch {} // nach dem Neuladen gleich entsperrt
        await dateiEinspielen(r.daten, r.erstellt);
      } catch (err) {
        fehler = 'Einspielen fehlgeschlagen: ' + (err as Error).message;
      } finally { arbeitet = false; }
      return;
    }
    if (neu && konto) {
      if (!benutzer.trim() || !pw) return (fehler = 'Benutzername und Passwort eingeben.');
      arbeitet = true;
      try {
        const r = await mitKontoAnmelden(benutzer, pw);
        if (!r.ok) { fehler = r.fehler ?? 'Anmelden fehlgeschlagen.'; return; }
        fremdSetzen(fremdWahl);
        if (abgemeldet) history.replaceState(null, '', '/');
        zeige(fremdWahl ? 'Angemeldet. Beim Abmelden löscht L.E.O. alles von diesem Rechner.' : 'Angemeldet. Deine Daten kommen vom Server und werden abgeglichen.');
        entsperrt = true;
      } finally { arbeitet = false; }
      return;
    }
    if (neu) {
      if (pw.length < 4) return (fehler = 'Mindestens 4 Zeichen.');
      if (pw !== pw2) return (fehler = 'Die beiden Eingaben sind verschieden.');
    }
    arbeitet = true;
    try {
      if (neu) { await festlegen(pw); entsperrt = true; return; }
      const r = await entsperren(pw);
      if (!r.ok) { fehler = 'Passwort stimmt nicht.'; pw = ''; feld?.focus(); return; }
      if (r.neuVerschluesselt) zeige('Deine Daten auf diesem Gerät sind jetzt verschlüsselt.');
      entsperrt = true;
    } catch (err) {
      fehler = 'Entsperren fehlgeschlagen: ' + (err as Error).message;
    } finally {
      arbeitet = false;
    }
  }
</script>

<div class="flaeche">
  <form class="karte box" onsubmit={los}>
    <!-- Doppellogo groß (E47, E216): Schullogo unverändert links, feine Linie, L.E.O.-Wortmarke mit Unterzeile rechts -->
    <div class="logo" role="img" aria-label={LIVE ? 'OSZ Wirtschaft und L.E.O. Live' : 'OSZ Wirtschaft und L.E.O. – Leistung, Entwicklung, Organisation'} class:live={LIVE}>
      <span class="schule"><img src="/osz.png" alt="" /></span>
      <span class="trenner" aria-hidden="true"></span>
      <img src="{marke}wortmarke.svg" alt="" class="marke hell" />
      <img src="{marke}wortmarke-dunkel.svg" alt="" class="marke dunkel" />
    </div>
    {#if abgemeldet && neu}<p class="klein abgemeldet">Abgemeldet. Auf diesem Rechner ist nichts mehr von L.E.O. gespeichert.</p>{/if}
    {#if neu && mitDatei}
      <h1>Mit Datei anfangen</h1>
      <p class="leise klein">Wähle deine L.E.O.-Datei, zum Beispiel vom USB-Stick, und gib das Passwort ein, mit dem sie gespeichert wurde. Es gilt danach auch hier.</p>
      <div class="zeile">
        <button type="button" class="knopf" onclick={() => dateiFeld?.click()}>{datei ? 'Andere Datei …' : 'Datei wählen …'}</button>
        <span class="klein dateiname">{datei?.name ?? 'keine gewählt'}</span>
      </div>
      <input type="file" accept="application/json,.json" bind:this={dateiFeld} hidden onchange={(e) => { datei = e.currentTarget.files?.[0] ?? null; e.currentTarget.value = ''; fehler = ''; wdhNoetig = false; pw2 = ''; }} />
      <label class="feld"><span>L.E.O.-Passwort der Datei</span><input type="password" bind:value={pw} autocomplete="current-password" /></label>
      {#if !kann || wdhNoetig}<label class="feld"><span>Wiederholen</span><input type="password" bind:value={pw2} autocomplete="new-password" /></label>{/if}
      <label class="fremd"><input type="checkbox" bind:checked={fremdWahl} /> <span><b>Fremder Rechner:</b> beim Abmelden alles löschen<br /><span class="leise klein">Für den Lehrer-PC in der Schule. Vor dem Abmelden erinnert L.E.O. dich, die Datei wieder zu speichern.</span></span></label>
    {:else if neu && konto}
      <h1>Mit Konto anmelden</h1>
      <p class="leise klein">Für ein weiteres Gerät: Benutzername und L.E.O.-Passwort wie auf deinem ersten Gerät. Deine Daten kommen verschlüsselt vom Server und bleiben ab jetzt abgeglichen.</p>
      <label class="feld"><span>Benutzername</span><input bind:value={benutzer} bind:this={feld} autocomplete="username" autocapitalize="none" spellcheck="false" /></label>
      <label class="feld"><span>L.E.O.-Passwort</span><input type="password" bind:value={pw} autocomplete="current-password" /></label>
      <label class="fremd"><input type="checkbox" bind:checked={fremdWahl} /> <span><b>Fremder Rechner:</b> beim Abmelden alles löschen<br /><span class="leise klein">Für Lehrerzimmer oder Vertretungsraum. Nach dem Abmelden liegt nichts mehr von dir in diesem Browser.</span></span></label>
    {:else if neu}
      <h1>Passwort festlegen</h1>
      <p class="leise klein">Schützt deine Daten auf diesem Gerät vor fremdem Zugriff, z. B. durch Schüler. Es gilt nur für dieses Gerät und diesen Browser.{kann ? ' Mit dem Passwort werden die Daten verschlüsselt, ohne Passwort sind sie nicht lesbar.' : ''}</p>
      <label class="feld"><span>Neues Passwort</span><input type="password" bind:value={pw} bind:this={feld} autocomplete="new-password" /></label>
      <label class="feld"><span>Wiederholen</span><input type="password" bind:value={pw2} autocomplete="new-password" /></label>
    {:else if vergessen}
      <h1>Passwort vergessen</h1>
      <p class="leise klein">Gib den Wiederherstellungscode von deinem Ausdruck ein und wähle ein neues Passwort.</p>
      <label class="feld"><span>Wiederherstellungscode</span><input bind:value={code} autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" /></label>
      <label class="feld"><span>Neues Passwort</span><input type="password" bind:value={pw} autocomplete="new-password" /></label>
      <label class="feld"><span>Wiederholen</span><input type="password" bind:value={pw2} autocomplete="new-password" /></label>
    {:else}
      <h1>Anmelden</h1>
      {#if passkeys}
        <button type="button" class="knopf haupt" onclick={mitPasskey} disabled={arbeitet}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4" /><path d="M10.8 12.2 20 3M17 6l3 3M15 8l2 2" /></svg>
          Mit Passkey entsperren
        </button>
        <p class="oder klein leise">oder mit dem Passwort</p>
      {/if}
      <label class="feld"><span>Passwort</span><input type="password" bind:value={pw} bind:this={feld} autocomplete="current-password" /></label>
    {/if}
    {#if fehler}<p class="warn klein">{fehler}</p>{/if}
    <button class="knopf" class:haupt={!passkeys} type="submit" disabled={arbeitet}>{arbeitet ? 'Einen Moment …' : neu && mitDatei ? 'Einspielen und starten' : neu && konto ? 'Anmelden' : neu ? 'Festlegen und starten' : vergessen ? 'Neues Passwort setzen' : 'Entsperren'}</button>
    {#if neu && (konto || mitDatei)}
      <button type="button" class="knopf leise" onclick={() => { konto = mitDatei = false; fehler = ''; pw = pw2 = ''; }}>Neu anfangen: Passwort festlegen</button>
    {/if}
    {#if !LIVE && neu && kann && !konto}
      <button type="button" class="knopf leise" onclick={() => { konto = true; mitDatei = false; fehler = ''; pw = pw2 = ''; }}>Ich nutze L.E.O. schon mit Server-Abgleich</button>
    {/if}
    {#if !LIVE && neu && !mitDatei}
      <button type="button" class="knopf leise" onclick={() => { mitDatei = true; konto = false; fehler = ''; pw = pw2 = ''; }}>Ich habe eine L.E.O.-Datei (USB-Stick)</button>
    {/if}
    {#if !neu && codeDa}
      <button type="button" class="knopf leise" onclick={() => { vergessen = !vergessen; fehler = ''; pw = pw2 = code = ''; }}>{vergessen ? 'Zurück zur Anmeldung' : 'Passwort vergessen?'}</button>
    {:else if !neu}<p class="leise klein">Passwort vergessen? {app.verschluesselt ? 'Die Daten sind verschlüsselt und lassen sich ohne Passwort nicht öffnen. Dann hilft nur: Browserdaten dieser Seite löschen und eine Sicherung einspielen. Damit das nicht wieder passiert, richte danach unter Mehr › Schutz einen Wiederherstellungscode ein.' : 'Im Prototyp hilft nur, die Browserdaten dieser Seite zu löschen (dabei gehen die Daten verloren).'}</p>{/if}
  </form>
</div>

<style>
  .flaeche { zoom: var(--lz, 1); min-height: calc(100dvh / var(--lz, 1)); display: grid; place-items: center; padding: 16px; }
  .box { width: min(560px, 100%); display: flex; flex-direction: column; gap: 14px; padding: 28px; }
  /* Doppellogo: so groß, wie die Karte breit ist (PC/iPad ca. 500 px, Handy volle Breite) */
  .logo { --h: clamp(80px, calc((100vw - 120px) / 3.4), 140px); display: flex; align-items: center; justify-content: center; gap: clamp(12px, 3vw, 22px); padding: 4px 0 18px; margin-bottom: 4px; border-bottom: 1px solid var(--leo-linie-fein); }
  /* Leo Live: die breite Wortmarke steht unter dem Schullogo */
  .logo.live { flex-direction: column; }
  .logo.live .trenner { align-self: center; width: 60%; height: 2px; margin: 2px 0; }
  .logo.live .marke { height: auto; width: min(360px, 100%); margin: 0; }
  .schule { display: block; flex: none; line-height: 0; }
  .schule img { height: var(--h); width: auto; }
  .trenner { flex: none; width: 2px; align-self: stretch; margin: 8% 0; background: var(--leo-linie); border-radius: 1px; }
  /* Die Wortmarke hat im SVG Luft drumherum; so stehen Buchstaben und Schullogo optisch gleich hoch */
  .marke { height: calc(var(--h) * 0.9); width: auto; margin-left: calc(var(--h) * -0.07); flex: none; }
  .box h1 { font-size: 20px; }
  .box p { margin: 0; line-height: 1.5; }
  .warn { color: var(--leo-warnung); }
  .fremd { display: flex; gap: 10px; align-items: flex-start; line-height: 1.45; }
  .fremd input { width: 20px; height: 20px; margin-top: 1px; accent-color: var(--leo-akzent); flex: none; }
  .abgemeldet { background: var(--leo-akzent-hell); color: var(--leo-akzent); border-radius: var(--leo-r-m); padding: 8px 12px; }
  .knopf { justify-content: center; min-height: 46px; }
  .dateiname { overflow-wrap: anywhere; }
  .oder { text-align: center; }
  .dunkel { display: none; }
  /* Dunkel: Schullogo bleibt unverändert auf weißem Grund */
  :global(:root[data-theme='dunkel']) .schule { background: #fff; border-radius: var(--leo-r-m); padding: 6px; }
  /* Handy: Doppellogo hoch (E47), Schullogo oben, L.E.O. darunter, so groß wie die Breite erlaubt */
  @media (max-width: 520px) {
    .box { padding: 20px; }
    .logo { --h: clamp(96px, 32vw, 132px); flex-direction: column; gap: 10px; padding: 4px 0 14px; }
    .trenner { align-self: center; width: 60%; height: 2px; margin: 2px 0; }
    .marke { height: calc(var(--h) * 0.95); margin-left: 0; }
  }
  :global(:root[data-theme='dunkel']) .dunkel { display: block; }
  :global(:root[data-theme='dunkel']) .hell { display: none; }
  /* Vor dem Entsperren gilt oft noch die Systemeinstellung */
  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='hell'])) .schule { background: #fff; border-radius: var(--leo-r-m); padding: 6px; }
    :global(:root:not([data-theme='hell'])) .dunkel { display: block; }
    :global(:root:not([data-theme='hell'])) .hell { display: none; }
  }
</style>
