<script lang="ts">
  import { UHR_GRENZE } from '$lib/abgleich';
  // Abgleich zwischen Geräten (F4, E103): verschlüsselte Datensätze über den Dienst auf dem eigenen Server.
  import { app, abgleich, verbinden, trennen, abgleichen, ausstehend, dienstStatus, zeige, geraeteListe, geraetEntfernen, type Geraet } from '$lib/speicher.svelte';

  let benutzer = $state('');
  let pw = $state('');
  let einladung = $state('');
  let neu = $state(false);
  let arbeitet = $state(false);
  let fehler = $state('');
  let trennenFrage = $state(false);
  let offen = $state(0);
  let dienst = $state<{ ok: boolean; kontoAnlegen: boolean } | null>(null);
  dienstStatus().then((s) => (dienst = s));

  $effect(() => {
    abgleich.laeuft; abgleich.zuletzt; // nach jedem Abgleich neu zählen
    if (abgleich.verbunden) ausstehend().then((n) => (offen = n)).catch(() => {});
  });

  // T09: Geräteliste mit „Entfernen“ (verlorenes iPad). Laden beim Öffnen und nach jedem Passwortwechsel.
  let geraete = $state<Geraet[] | null>(null);
  let geraeteFehler = $state('');
  let frist = $state(0);
  let entfernenFrage = $state('');
  async function geraeteLaden() {
    geraeteFehler = '';
    try { ({ geraete, frist } = await geraeteListe()); } catch (e) { geraete = null; geraeteFehler = (e as Error).message; }
  }
  $effect(() => {
    abgleich.abgemeldet; // nach dem Passwortwechsel neu laden
    if (abgleich.verbunden) geraeteLaden();
  });
  async function entfernen(g: Geraet) {
    try {
      await geraetEntfernen(g.id);
      zeige(`${g.name} abgemeldet. Es muss sich mit dem Passwort neu verbinden.`);
    } catch (e) { zeige('Nicht entfernt: ' + (e as Error).message); }
    entfernenFrage = '';
    await geraeteLaden();
  }
  const datum = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const wann = (iso: string) => {
    const d = new Date(iso);
    const zeit = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === new Date().toDateString() ? `heute ${zeit} Uhr` : `${datum(iso)}, ${zeit} Uhr`;
  };

  // T09b: in den letzten 30 Tagen vor der Frist ankündigen, wann der Server das Gerät abmeldet
  const abmeldung = (zuletzt: string) => {
    const ab = Date.parse(zuletzt) + frist * 86_400_000;
    return Number.isFinite(ab) && ab - Date.now() < 30 * 86_400_000 ? new Date(ab).toISOString() : '';
  };
  const uhr = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

  async function los(e: Event) {
    e.preventDefault();
    fehler = '';
    if (!benutzer.trim() || !pw) { fehler = 'Benutzername und Passwort eingeben.'; return; }
    if (neu && !einladung.trim()) { fehler = 'Einladungscode eingeben (bekommst du vom Betreiber des Servers).'; return; }
    arbeitet = true;
    try {
      const r = await verbinden(benutzer, pw, neu ? einladung.trim() : undefined);
      if (!r.ok) { if (r.neu) neu = true; else fehler = r.fehler; return; }
      pw = einladung = '';
      neu = false;
      if (r.neuLaden) { zeige('Verbunden. Der Stand vom Server ist jetzt auf diesem Gerät.'); location.href = '/'; return; }
      zeige('Verbunden. Deine Daten werden jetzt abgeglichen.');
    } finally { arbeitet = false; }
  }
</script>

<section class="karte">
  <h2>Abgleich zwischen Geräten</h2>
  {#if !app.verschluesselt}
    <p>Damit PC, iPad und Handy denselben Stand haben, gleicht L.E.O. über deinen Server ab. Das geht nur über die HTTPS-Adresse, weil die Daten vorher im Gerät verschlüsselt werden.</p>
  {:else if abgleich.verbunden}
    <p>Verbunden als <b>{abgleich.benutzer}</b>. Änderungen gehen verschlüsselt an den Server und kommen auf deinen anderen Geräten an. Der Server kann sie nicht lesen.</p>
    <p class="klein" class:warn={!!abgleich.fehler}>
      {#if abgleich.laeuft}Gleicht ab …
      {:else if abgleich.fehler}{abgleich.fehler}{offen ? ` Noch ${offen} Änderungen nicht gesendet, sie bleiben im Gerät und gehen beim nächsten Mal mit.` : ''}
      {:else if abgleich.zuletzt}Zuletzt abgeglichen um {uhr(abgleich.zuletzt)} Uhr{offen ? `, ${offen} Änderungen warten` : ', alles gesendet'}.
      {:else}Noch nicht abgeglichen{offen ? `, ${offen} Änderungen warten` : ''}.{/if}
    </p>
    {#if Math.abs(abgleich.uhr) > UHR_GRENZE}<p class="klein warn">Die Uhr dieses Geräts geht {Math.round(Math.abs(abgleich.uhr) / 60_000)} Minuten {abgleich.uhr > 0 ? 'vor' : 'nach'}. Bitte in den Einstellungen des Geräts „Uhrzeit automatisch“ einschalten. Sonst kann beim Abgleich eine ältere Eingabe gewinnen.</p>{/if}
    <div class="zeile wrap">
      <button class="knopf" onclick={() => abgleichen()} disabled={abgleich.laeuft}>Jetzt abgleichen</button>
      {#if !trennenFrage}
        <button class="knopf leise" onclick={() => (trennenFrage = true)}>Trennen …</button>
      {:else}
        <span class="klein">Die Daten bleiben auf diesem Gerät, es gleicht nur nicht mehr ab.</span>
        <button class="knopf leise warn" onclick={async () => { await trennen(); trennenFrage = false; zeige('Abgleich auf diesem Gerät beendet'); }}>Ja, trennen</button>
        <button class="knopf leise" onclick={() => (trennenFrage = false)}>Abbrechen</button>
      {/if}
    </div>
    <h3>Verbundene Geräte</h3>
    {#if abgleich.abgemeldet}<p class="klein">Nach dem Passwortwechsel {abgleich.abgemeldet === 1 ? 'wurde 1 anderes Gerät' : `wurden ${abgleich.abgemeldet} andere Geräte`} abgemeldet. Dort einmal mit dem neuen Passwort neu verbinden.</p>{/if}
    {#if geraeteFehler}<p class="klein warn">Geräteliste nicht abrufbar: {geraeteFehler}</p>
    {:else if geraete}
      <ul class="geraete">
        {#each geraete as g (g.id)}
          <li>
            <span class="name"><b>{g.name}</b>{#if g.dieses}<span class="leise">&nbsp;(dieses Gerät)</span>{/if}</span>
            <span class="klein leise">verbunden seit {datum(g.erstellt)}, zuletzt gesehen {wann(g.zuletzt)}</span>
            {#if frist && !g.dieses}{@const ab = abmeldung(g.zuletzt)}{#if ab}<span class="klein warn frist">wird am {datum(ab)} abgemeldet, wenn es bis dahin nicht abgleicht</span>{/if}{/if}
            {#if !g.dieses}
              {#if entfernenFrage === g.id}
                <span class="zeile"><button class="knopf leise warn klein" onclick={() => entfernen(g)}>Ja, abmelden</button><button class="knopf leise klein" onclick={() => (entfernenFrage = '')}>Abbrechen</button></span>
              {:else}
                <button class="knopf leise klein" onclick={() => (entfernenFrage = g.id)}>Entfernen …</button>
              {/if}
            {/if}
          </li>
        {/each}
      </ul>
      <p class="klein leise">Gerät verloren? Hier entfernen oder das Passwort ändern, das meldet alle anderen Geräte ab. {#if frist}Ein Gerät, das {frist} Tage nicht abgeglichen hat, meldet L.E.O. von selbst ab.{/if}</p>
    {/if}
  {:else}
    <p>Damit PC, iPad und Handy denselben Stand haben: einmal pro Gerät verbinden. Die Daten werden im Gerät verschlüsselt, bevor sie es verlassen. Der Server sieht keine Namen und keine Noten.</p>
    {#if dienst && !dienst.ok}<p class="klein warn">Der Abgleich-Dienst ist auf diesem Server gerade nicht erreichbar.</p>{/if}
    <form class="form" onsubmit={los}>
      <label class="feld"><span>Benutzername (z. B. dein IServ-Name)</span><input bind:value={benutzer} autocomplete="username" autocapitalize="none" spellcheck="false" /></label>
      <label class="feld"><span>Dein L.E.O.-Passwort</span><input type="password" bind:value={pw} autocomplete="current-password" /></label>
      {#if neu}
        <p class="klein">Dieses Konto gibt es noch nicht. Mit dem Einladungscode legst du es an, dieses Gerät bringt seine Daten mit.</p>
        <label class="feld"><span>Einladungscode</span><input bind:value={einladung} autocomplete="off" spellcheck="false" /></label>
      {/if}
      {#if fehler}<p class="klein warn">{fehler}</p>{/if}
      <div class="zeile wrap">
        <button class="knopf haupt" type="submit" disabled={arbeitet}>{arbeitet ? 'Einen Moment …' : neu ? 'Konto anlegen und verbinden' : 'Verbinden'}</button>
        {#if neu}<button type="button" class="knopf leise" onclick={() => { neu = false; fehler = ''; }}>Abbrechen</button>{/if}
      </div>
    </form>
    <p class="klein leise">Gibt es das Konto schon (von einem anderen Gerät), ersetzt der Stand vom Server die Daten auf diesem Gerät. Der bisherige Stand bleibt oben unter „Automatisch gesichert“ erhalten. Ab dann gilt hier das Passwort des Kontos.</p>
  {/if}
</section>

<style>
  section p { line-height: 1.55; }
  .zeile { flex-wrap: wrap; gap: 8px; }
  .wrap { margin: 10px 0; }
  .form { display: flex; flex-direction: column; gap: 10px; max-width: 420px; margin-top: 8px; }
  .warn { color: var(--leo-warnung); }
  h3 { margin: 16px 0 6px; font-size: var(--leo-text-m); }
  .geraete { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; }
  .geraete li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 8px 0; border-top: 1px solid var(--leo-linie); }
  .geraete .name { flex: 1 1 200px; }
  .geraete .frist { flex: 1 1 100%; order: 3; }
  .leise { color: var(--leo-leise); }
</style>
