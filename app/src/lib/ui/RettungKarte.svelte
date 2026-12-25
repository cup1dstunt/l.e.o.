<script lang="ts">
  // Wiederherstellungscode (Y1): einmal anzeigen, ausdrucken, sicher ablegen. Öffnet L.E.O. bei vergessenem Passwort.
  import { app, abgleich, rettungStand, rettungscodeSetzen, zeige } from '$lib/speicher.svelte';
  import { onDestroy } from 'svelte';
  let stand = $state(rettungStand());
  let pw = $state('');
  let code = $state('');
  let fehler = $state('');
  let arbeitet = $state(false);
  let weg = $state(false); // „Entfernen“ braucht einen zweiten Tipp

  async function setzen(neu: boolean) {
    if (arbeitet) return;
    fehler = '';
    if (!pw) return (fehler = 'Bitte oben dein Passwort eingeben.');
    if (!neu && !weg) return (weg = true);
    arbeitet = true;
    try {
      const r = await rettungscodeSetzen(pw, neu);
      if ('fehler' in r) { fehler = r.fehler; return; }
      pw = ''; weg = false;
      code = r.code;
      stand = rettungStand();
      if (!neu) zeige('Wiederherstellungscode entfernt.');
    } finally { arbeitet = false; }
  }

  async function kopieren() {
    try { await navigator.clipboard.writeText(code); zeige('Code kopiert.'); } catch { zeige('Kopieren ging nicht, bitte abschreiben.'); }
  }

  // Eigenes Blatt nur mit dem Code, gleiche Druckklasse wie die Methodenkarten
  let blatt: HTMLDivElement | undefined;
  function aufraeumen() {
    blatt?.remove(); blatt = undefined;
    document.body.classList.remove('kartendruck');
  }
  function drucken() {
    aufraeumen();
    blatt = document.createElement('div');
    blatt.className = 'kartendruck-wurzel';
    const zeile = (art: string, text: string, stil = '') => { const e = document.createElement(art); e.textContent = text; e.setAttribute('style', stil); blatt!.append(e); };
    zeile('h1', 'L.E.O. Wiederherstellungscode');
    zeile('p', code, 'font: 700 22pt/1.6 monospace; letter-spacing: 1px;');
    zeile('p', `Erstellt am ${new Date().toLocaleDateString('de-DE')}${abgleich.benutzer ? ' für das Konto ' + abgleich.benutzer : ''}.`);
    zeile('p', 'Passwort vergessen? Auf dem Anmeldebildschirm „Passwort vergessen“ antippen und diesen Code eingeben.');
    zeile('p', 'Wer diesen Zettel und dein Gerät hat, kommt an deine Daten. Nicht zum Gerät legen.');
    document.body.append(blatt);
    document.body.classList.add('kartendruck');
    addEventListener('afterprint', aufraeumen, { once: true });
    print();
  }
  onDestroy(() => { if (typeof document !== 'undefined') aufraeumen(); });
</script>

{#if app.verschluesselt}
  <div class="rettung">
    <p class="klein leise"><b>Wiederherstellungscode:</b> zum Ausdrucken. Wenn du das Passwort vergisst, kommst du damit wieder an deine Daten und vergibst ein neues.</p>
    {#if code}
      <p class="code" data-testid="rettungscode">{code}</p>
      <p class="klein warn">Nur jetzt sichtbar. Drucke ihn aus oder schreibe ihn ab und bewahre ihn getrennt vom Gerät auf.</p>
      <div class="zeile">
        <button class="knopf haupt" onclick={drucken}>Drucken</button>
        <button class="knopf" onclick={kopieren}>Kopieren</button>
        <button class="knopf leise" onclick={() => (code = '')}>Fertig</button>
      </div>
    {:else}
      {#if stand}
        <p class="klein">Eingerichtet am {new Date(stand.erstellt).toLocaleDateString('de-DE')}.{#if stand.serverFehlt} <span class="warn">Er stammt von vor der Server-Verbindung und gilt dort noch nicht. Bitte einmal erneuern.</span>{/if}</p>
      {/if}
      <form class="zeile" onsubmit={(e) => { e.preventDefault(); setzen(true); }}>
        <input class="eingabe" type="password" autocomplete="current-password" placeholder="Dein Passwort" aria-label="Passwort für den Wiederherstellungscode" bind:value={pw} />
        <button class="knopf" type="submit" disabled={arbeitet}>{arbeitet ? 'Einen Moment …' : stand ? 'Neuen Code anzeigen' : 'Code anzeigen'}</button>
        {#if stand}<button type="button" class="knopf leise" class:warn={weg} disabled={arbeitet} onclick={() => setzen(false)}>{weg ? 'Wirklich entfernen?' : 'Entfernen'}</button>{/if}
      </form>
    {/if}
    {#if fehler}<p class="klein warn" role="alert">{fehler}</p>{/if}
  </div>
{/if}

<style>
  .rettung { display: flex; flex-direction: column; gap: 8px; }
  .rettung p { margin: 0; }
  .code { font-family: var(--leo-schrift-mono); font-size: 19px; font-weight: 700; letter-spacing: 1px; overflow-wrap: anywhere; user-select: all; }
  .warn { color: var(--leo-warnung); }
  .zeile { display: flex; flex-wrap: wrap; gap: 8px; }
  .zeile .eingabe { flex: 1 1 200px; }
</style>
