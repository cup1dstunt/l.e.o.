<script lang="ts">
  // Anmeldungen auf einer Seite (E188): WebUntis und IServ nebeneinander, ein Knopf meldet bei beiden an.
  // L.E.O. kann die IServ-Anmeldung von WebUntis (SSO) nicht nutzen, deshalb zwei Zugänge: WebUntis mit App-Schlüssel,
  // IServ mit Benutzername und Passwort. Beide liegen verschlüsselt in den Daten und wandern mit dem Konto (E214).
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app, zeige, geheimHolen } from '$lib/speicher.svelte';
  import { untisZugangLesen, untisZugangMerken, untisAuto, untisAnmeldenUndAbgleichen } from '$lib/untisauto.svelte';
  import { iserv, iservGemerkt, iservAbgleichen, anmeldungSetzen, anmeldungEntfernen } from '$lib/iserv.svelte';
  import { fehlerMeldung, type Zugang } from '$lib/untis';
  import { BEISPIEL_KURSE } from '$lib/beispiel';
  import { onMount } from 'svelte';

  const d = app.d!;
  const gemerkt: Partial<Zugang> = untisZugangLesen();

  // WebUntis
  let schule = $state(gemerkt.schule ?? 'osz-lus');
  let benutzer = $state(gemerkt.benutzer ?? '');
  let art = $state<Zugang['art']>(gemerkt.art ?? 'schluessel');
  let geheim = $state('');
  let untisGemerkt = $state(false);
  let untisLaeuft = $state(false);
  let untisSchritt = $state('');
  let untisFehler = $state('');
  let untisOk = $state('');
  // IServ
  let iBenutzer = $state(d.einstellungen.kalender?.iservBenutzer ?? '');
  let iPasswort = $state('');
  let iLaeuft = $state(false);
  let iOk = $state('');
  let merken = $state(true);

  // Von der Warnung auf Heute (E207): gleich ins Schlüsselfeld
  let geheimFeld = $state<HTMLInputElement>();
  const neuUntis = typeof location !== 'undefined' && new URLSearchParams(location.search).get('neu') === 'untis';
  onMount(async () => {
    if (neuUntis) { art = gemerkt.art ?? 'schluessel'; geheimFeld?.focus(); geheimFeld?.scrollIntoView({ block: 'center' }); }
    untisGemerkt = !!(await geheimHolen('untis'));
    await iservGemerkt();
  });

  const uhr = (iso?: string) => (iso ? new Date(iso).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  const untisStand = $derived(d.einstellungen.untis);
  const iservStand = $derived(d.einstellungen.kalender?.iservAbgerufen);
  const untisBereit = $derived(untisGemerkt && !!benutzer);
  const iservBereit = $derived(iserv.passwort && !!d.einstellungen.kalender?.iservBenutzer);
  const beispielDa = $derived(d.kurse.some((k) => !k.untis && BEISPIEL_KURSE.includes(k.id)));
  // Was macht der gemeinsame Knopf? Nur, wo etwas eingegeben ist
  const untisNeu = $derived(!!(schule.trim() && benutzer.trim() && geheim));
  const iservNeu = $derived(!!(iBenutzer.trim() && iPasswort));
  const laeuft = $derived(untisLaeuft || iLaeuft);

  async function untisLos() {
    untisLaeuft = true; untisFehler = ''; untisOk = '';
    try {
      const e = await untisAnmeldenUndAbgleichen({ schule: schule.trim(), benutzer: benutzer.trim(), art, geheim }, merken, beispielDa, (t) => (untisSchritt = t));
      untisGemerkt = merken;
      geheim = '';
      untisOk = `${e.kurse} Klassen, ${e.schueler} Schüler, ${e.fehlzeiten} Fehlzeiten übernommen`;
    } catch (err) { untisFehler = fehlerMeldung(err); }
    finally { untisLaeuft = false; untisSchritt = ''; }
  }
  async function iservLos() {
    iLaeuft = true; iOk = '';
    try {
      const gem = await anmeldungSetzen(iBenutzer, iPasswort, merken);
      iPasswort = '';
      const m = await iservAbgleichen(true);
      iOk = iserv.fehler ? '' : m || (gem ? 'Angemeldet und gemerkt' : 'Angemeldet bis zum Neuladen');
    } finally { iLaeuft = false; }
  }
  async function beide(e: Event) {
    e.preventDefault();
    if (!untisNeu && !iservNeu) { zeige('Bitte Schlüssel bzw. Passwort eintragen'); return; }
    await Promise.all([untisNeu ? untisLos() : null, iservNeu ? iservLos() : null]);
    if (!untisFehler && !iserv.fehler) zeige('Angemeldet. L.E.O. gleicht ab jetzt alle 30 Minuten selbst ab.');
  }
  async function iservWeg() { await anmeldungEntfernen(); iOk = ''; zeige('IServ-Anmeldung entfernt'); }
</script>

<Seitenkopf titel="WebUntis und IServ" info="Beide Anmeldungen auf einer Seite" zurueck={{ href: '/mehr#untis', text: 'Mehr' }} />

<form class="seite" onsubmit={beide}>
  <p class="einleitung">Trag ein, was fehlt, und tippe einmal auf <b>Anmelden</b>. Danach holt L.E.O. Stundenplan, Klassen und Fehlzeiten aus WebUntis und die Kalender aus IServ von selbst, beim Öffnen und alle 30 Minuten. Beides wird nur gelesen.</p>

  <div class="zwei">
    <section class="karte dienst" aria-labelledby="t-untis">
      <header>
        <h2 id="t-untis">WebUntis</h2>
        <span class="marke" class:ok={untisBereit && !untisAuto.fehler && !untisFehler} class:warn={!!(untisFehler || untisAuto.fehler)}>{untisLaeuft ? 'meldet an …' : untisFehler || untisAuto.fehler ? 'Fehler' : untisBereit ? 'verbunden' : 'nicht angemeldet'}</span>
      </header>
      <p class="klein leise">{untisStand ? `Zuletzt abgeglichen ${uhr(untisStand.abgerufen)}` : 'Noch nie abgeglichen.'}{untisGemerkt ? ' Schlüssel ist gemerkt, nur zum Ändern neu eintragen.' : ''}</p>
      <label class="feld"><span>Schule</span><input bind:value={schule} autocomplete="off" autocapitalize="off" spellcheck="false" /></label>
      <label class="feld"><span>Benutzername in WebUntis</span><input bind:value={benutzer} autocomplete="username" autocapitalize="off" spellcheck="false" /></label>
      <div class="feld"><span>Anmeldung mit</span>
        <div class="zeile">
          <button type="button" class="pille" aria-pressed={art === 'schluessel'} onclick={() => (art = 'schluessel')}>App-Schlüssel</button>
          <button type="button" class="pille" aria-pressed={art === 'passwort'} onclick={() => (art = 'passwort')}>Passwort</button>
        </div>
      </div>
      <label class="feld"><span>{art === 'schluessel' ? 'App-Schlüssel' : 'WebUntis-Passwort'}</span>
        <input type="password" bind:this={geheimFeld} bind:value={geheim} placeholder={untisGemerkt ? '•••••• gemerkt' : ''} autocomplete="off" spellcheck="false" /></label>
      {#if art === 'schluessel'}<p class="klein leise">In WebUntis: Profil › Freigaben › Zugriff über Untis Mobile › Anzeigen. Den Schlüssel braucht L.E.O., weil die Anmeldung über IServ nur im Browser von WebUntis selbst geht.</p>{/if}
      {#if untisSchritt}<p class="klein leise">{untisSchritt} …</p>{/if}
      {#if !untisFehler && untisAuto.art === 'schluessel'}<p class="klein warn"><b>WebUntis lehnt den gemerkten {art === 'passwort' ? 'Passwort' : 'Schlüssel'} ab.</b> {art === 'passwort' ? 'Trag dein aktuelles WebUntis-Passwort ein.' : 'Vermutlich wurde er in WebUntis neu erzeugt. Trag den aktuellen Schlüssel ein und tippe auf „Bei WebUntis anmelden“.'}</p>
      {:else if !untisFehler && untisAuto.art === 'uhr'}<p class="klein warn"><b>Die Uhr dieses Geräts geht falsch.</b> Stell Datum und Uhrzeit auf „automatisch“, dann klappt die Anmeldung mit dem Schlüssel wieder.</p>
      {:else if untisFehler || untisAuto.fehler}<p class="klein warn">{untisFehler || untisAuto.fehler}</p>{/if}
      {#if untisOk}<p class="klein gut">{untisOk}</p>{/if}
      <a class="klein mehr" href="/mehr/webuntis">Verbindungstest, Exporte und Klassenleitung ›</a>
    </section>

    <section class="karte dienst" aria-labelledby="t-iserv">
      <header>
        <h2 id="t-iserv">IServ</h2>
        <span class="marke" class:ok={iservBereit && !iserv.fehler} class:warn={!!iserv.fehler}>{iLaeuft ? 'meldet an …' : iserv.fehler ? 'Fehler' : iservBereit ? 'verbunden' : 'nicht angemeldet'}</span>
      </header>
      <p class="klein leise">{iservStand ? `Kalender zuletzt geholt ${uhr(iservStand)}` : 'Kalender noch nicht geholt.'}{iserv.passwort ? ' Passwort ist gemerkt, nur zum Ändern neu eintragen.' : ''}</p>
      <label class="feld"><span>IServ-Benutzername</span><input bind:value={iBenutzer} placeholder="vorname.nachname" autocomplete="username" autocapitalize="off" spellcheck="false" /></label>
      <label class="feld"><span>IServ-Passwort</span><input type="password" bind:value={iPasswort} placeholder={iserv.passwort ? '•••••• gemerkt' : ''} autocomplete="current-password" /></label>
      <p class="klein leise">Für den OSZ-Info-Kalender, deinen persönlichen Kalender, Ferien und Aufgaben. Der Benutzername ist meist ein anderer als in WebUntis.</p>
      {#if iserv.fehler}<p class="klein warn">{iserv.fehler}</p>{/if}
      {#if iOk}<p class="klein gut">{iOk}</p>{/if}
      <div class="zeile unten">
        <a class="klein mehr" href="/kalender">Welche Kalender, weitere Links ›</a>
        {#if iserv.passwort}<button type="button" class="knopf leise klein" onclick={iservWeg}>IServ abmelden</button>{/if}
      </div>
    </section>
  </div>

  <div class="karte fuss">
    <label class="zeile schalter"><input type="checkbox" bind:checked={merken} /> <span>{app.verschluesselt ? 'Merken, verschlüsselt mit deinem L.E.O.-Passwort. Mit Abgleich gilt es auf allen deinen Geräten, dein Server kann es nicht lesen' : 'Auf diesem Gerät merken. Ohne HTTPS: WebUntis-Schlüssel unverschlüsselt, IServ-Passwort nur bis zum Neuladen'}</span></label>
    <button class="knopf haupt" type="submit" disabled={laeuft || (!untisNeu && !iservNeu)}>{laeuft ? 'Melde an …' : untisNeu && iservNeu ? 'Bei beiden anmelden' : untisNeu ? 'Bei WebUntis anmelden' : iservNeu ? 'Bei IServ anmelden' : 'Anmelden'}</button>
  </div>
</form>

<style>
  .seite { padding: 24px 32px; max-width: calc(1040px * var(--leo-weit, 1)); display: flex; flex-direction: column; gap: 16px; }
  .einleitung { margin: 0; line-height: 1.55; max-width: 760px; }
  .zwei { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
  .dienst { display: flex; flex-direction: column; gap: 12px; }
  .dienst header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .dienst h2 { margin: 0; }
  .dienst p { margin: 0; line-height: 1.5; }
  .marke { font-size: var(--leo-text-s); padding: 3px 10px; border-radius: 999px; background: var(--leo-flaeche-leise); color: var(--leo-leise); white-space: nowrap; }
  .marke.ok { background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .marke.warn { background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .zeile { flex-wrap: wrap; gap: 8px; }
  .unten { justify-content: space-between; align-items: center; }
  .mehr { color: var(--leo-akzent); }
  .warn { color: var(--leo-warnung); }
  .gut { color: var(--leo-akzent); }
  .fuss { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; position: sticky; bottom: calc(12px + var(--unten, 0px)); box-shadow: var(--leo-schatten-pop); }
  .schalter input { width: 20px; height: 20px; accent-color: var(--leo-akzent); flex: none; }
  .fuss .knopf { min-height: 46px; }
  @media (max-width: 900px) { .zwei { grid-template-columns: 1fr; } }
  @media (max-width: 720px) { .seite { padding: 16px; } .fuss { position: static; box-shadow: none; } .fuss .knopf { width: 100%; justify-content: center; } }
  .fuss .schalter { flex-wrap: nowrap; align-items: flex-start; }
</style>
