<script lang="ts">
  // Startseite von Leo Live (B4, E263; Startvariante B, E318, Entwurf docs/konzept/live-start-b).
  // Der häufigste Weg zuerst, an jeder Kachel steht, ob sie ohne Handys geht. „Unterricht beenden“ ist getrennt von „Sperren“.
  import { onMount, tick } from 'svelte';
  import { app, mitBereit, zeige } from '$lib/speicher.svelte';
  import { codeZeigen } from '$lib/mitmachen';
  import { letzteFrage, mitHolen } from '$lib/mitlauf.svelte';
  import { hatErgebnisse, unterrichtBeenden } from '$lib/unterrichtsende.svelte';
  import { ergebnisHtml, blattDrucken } from '$lib/ergebnisblatt';
  import { datumKurz, heuteISO } from '$lib/hilfen';
  import { fremd, abmelden } from '$lib/fremd.svelte';
  import { APP_NAME } from '$lib/edition';
  import type { MitRaum } from '$lib/typen';
  import Seitenkopf from './Seitenkopf.svelte';
  import Tafel from './Tafel.svelte';

  import { stundenSitzung } from '../liveStunde';
  import type { Stunde } from '../stundendatei';
  import StundenVorschau from './StundenVorschau.svelte';
  import StundenInhalt from './StundenInhalt.svelte';

  let datei: HTMLInputElement;
  let abruf = 0; // Auch der Windows-Zugriff kann auf dem Netzlaufwerk noch ausstehen.
  let plan = $state.raw(stundenSitzung.aktiv);
  let vorschau = $state.raw<Stunde | null>(null);

  function abbrechen() {
    abruf++;
    stundenSitzung.abbrechen();
    vorschau = null;
  }
  function schliessen() {
    abruf++;
    stundenSitzung.schliessen();
    plan = vorschau = null;
  }
  async function pruefen(datei: Blob) {
    abruf++;
    if (laeuft || arbeitet || offen) return;
    const fehler = await stundenSitzung.pruefen(datei);
    if (fehler === null) return;
    if (laeuft || arbeitet || offen) return abbrechen();
    if (fehler) return zeige(fehler);
    vorschau = stundenSitzung.vorschau;
  }
  function bestaetigen() {
    if (!vorschau || laeuft || arbeitet || offen) return abbrechen();
    if (stundenSitzung.oeffnen(vorschau)) {
      plan = stundenSitzung.aktiv;
      meldung = '';
    }
    vorschau = null;
  }
  onMount(() => {
    const controller = new AbortController();
    // Nur der Windows-Client kann eine beim Start angegebene Datei bereitstellen.
    if (location.origin === 'https://leo-live.invalid') {
      const abrufen = async () => {
        const stand = ++abruf;
        const aktuell = () => stand === abruf && !controller.signal.aborted;
        try {
          const r = await fetch('/stundenstart', { method: 'POST', signal: controller.signal, cache: 'no-store', headers: { 'X-Leo-Start': '1' } });
          if (r.status === 204 || !aktuell()) return;
          if (!r.ok) throw new Error();
          const blob = await r.blob();
          if (!aktuell()) return;
          if (laeuft || arbeitet || offen || vorschau) return zeige('Bitte zuerst die aktuelle Runde oder Vorschau schließen und die Datei erneut öffnen.');
          await pruefen(blob);
        } catch {
          if (aktuell()) zeige('Stundendatei konnte nicht geöffnet werden. Bitte Datei und Laufwerk prüfen.');
        }
      };
      window.addEventListener('leo-stundenstart', abrufen, { signal: controller.signal });
      void abrufen();
    }
    return () => { controller.abort(); stundenSitzung.abbrechen(); };
  });

  const d = app.d!;
  const lernstoff = $derived(d.einstellungen.schnellstart?.lernstoff);
  const raum = $derived(lernstoff?.mitmachen);
  const laeuft = $derived(!!raum && !raum.beendet);
  const bereit = $derived(mitBereit());
  const runden = $derived([...(d.einstellungen.mitRunden ?? [])].sort((a, b) => b.geaendert.localeCompare(a.geaendert)));
  const vorbereitet = $derived(runden[0]); // zuletzt geändert
  const rundenTitel = $derived(raum ? raum.folge?.titel || raum.wettkampf?.titel || d.einstellungen.schnellstart?.titel.trim() || letzteFrage(raum)?.text || '' : '');

  const uhrzeit = () => new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  let uhr = $state(uhrzeit());
  onMount(() => { const t = setInterval(() => (uhr = uhrzeit()), 1000); return () => clearInterval(t); });

  let tafel = $state(false);

  // Unterricht beenden: klappt auf, sobald etwas verloren gehen kann. Sonst reicht ein Tipp.
  let offen = $state(false);
  let arbeitet = $state(false);
  let mitNamen = $state(false);
  let meldung = $state('');
  let titelEl = $state<HTMLElement>();
  let knopfEl = $state<HTMLElement>();
  const ergebnisse = $derived(hatErgebnisse(raum));
  const galerie = $derived(!!raum?.fragen.some((f) => f.art === 'galerie' && f.abgabe && f.abgabe !== 'text'));
  const namenDa = $derived(!!raum && !raum.anonym && (raum.namen.length > 0 || raum.fragen.some((f) => f.antworten.some((a) => a.name))));
  async function vorBeenden() {
    if (!laeuft && !ergebnisse && !fremd.an) return beenden();
    offen = true;
    if (laeuft) mitHolen(raum, false).catch(() => { /* das Blatt zeigt dann den letzten geholten Stand */ });
    await tick();
    titelEl?.focus();
    titelEl?.closest('section')?.scrollIntoView({ block: 'nearest' });
  }
  async function doch() { offen = false; await tick(); knopfEl?.focus(); }
  async function pdf() {
    await mitHolen(raum, false).catch(() => {});
    if (raum) blattDrucken(ergebnisHtml($state.snapshot(raum) as MitRaum, d.einstellungen.schnellstart?.titel.trim() || APP_NAME, datumKurz(heuteISO()), namenDa && mitNamen));
  }
  async function beenden() {
    if (arbeitet) return;
    arbeitet = true;
    schliessen();
    const hatteRunde = !!raum;
    try {
      const server = await unterrichtBeenden();
      offen = false;
      mitNamen = false;
      meldung = (hatteRunde ? 'Runde, Ergebnisse und eingefügte Namen sind von diesem Gerät entfernt.' : 'Eingefügte Namen sind von diesem Gerät entfernt.')
        + (server ? '' : ' Der Briefkasten war nicht erreichbar. Er löscht die Runde nach 4 Stunden selbst.');
      if (fremd.an) await abmelden();
      else scrollTo({ top: 0 });
    } catch (e) { zeige('Beenden fehlgeschlagen: ' + (e as Error).message); } finally { arbeitet = false; }
  }

  const I = {
    sammlung: 'M5 4h14v17H5z M9 2v4 M15 2v4 M8 10h8 M8 14h5 M8 18h7',
    weg: 'M5 4v5c0 3 7 3 7 6v5 M19 4v5c0 3-7 3-7 6',
    stift: 'M4 20l1-5L16 4l4 4L9 19z M14 6l4 4',
    sprech: 'M4 5h16v11H10l-5 4v-4H4z',
    methoden: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
    gruppen: 'M8 8a3 3 0 1 0 0 .1 M17 9a2.5 2.5 0 1 0 0 .1 M3 20c1-4 9-4 10 0 M14 19c.5-3 6-3 7 0',
    tafel: 'M3 4h18v12H3z M12 16v4 M8 20h8 M7 8h6 M7 11h9',
    handy: 'M7 3h10v18H7z M11 18h2',
    haken: 'M5 12l5 5L19 7'
  };
  const kacheln = $derived([
    { href: '/planung?reiter=interaktiv', icon: I.sammlung, titel: 'Sammlung', text: runden.length ? `${runden.length} vorbereitet, Neues anlegen oder importieren` : 'Quiz, Leserennen und Abläufe vorbereiten', handys: 'Vorbereiten ohne, mitmachen mit Handys' },
    { href: '/geschichte', icon: I.weg, titel: 'Entscheidungsgeschichte', text: 'Die Klasse wählt per Handzeichen, wie es weitergeht' },
    { href: '/schreibtrainer', icon: I.stift, titel: 'Schreibtrainer', text: 'Argument, Outline, Mediation, Hören und Schreiben', handys: 'Mit Handys, ohne Schulcode' },
    { href: '/sprechkarten', icon: I.sprech, titel: 'Sprechkarten', text: '60 Sekunden, Small Talk, Vier Gruppen, Kettengeschichte' },
    { href: '/methoden', icon: I.methoden, titel: 'Methoden', text: 'Gruppenpuzzle, Placemat, Stationen, Karten drucken' },
    { href: '/gruppen', icon: I.gruppen, titel: 'Zufall und Gruppen', text: 'Namen ziehen, Gruppen bilden' }
  ]);
</script>

<svelte:head><title>Leo Live</title></svelte:head>
<svelte:window onkeydown={(e) => { if (e.key === 'Escape' && offen && !arbeitet) doch(); }} />

{#snippet sym(pfad: string, g = 22)}
  <svg aria-hidden="true" viewBox="0 0 24 24" width={g} height={g}><path d={pfad} /></svg>
{/snippet}
{#snippet sofort()}<span class="marker sofort">{@render sym(I.haken, 18)}Ohne Handys</span>{/snippet}

{#if vorschau}
  <StundenVorschau stunde={vorschau} {bestaetigen} {abbrechen} />
{/if}
<input hidden type="file" accept=".leo-stunde" bind:this={datei} onchange={() => {
  const gewaehlt = datei.files?.[0];
  datei.value = '';
  if (gewaehlt) void pruefen(gewaehlt);
}} />
<div class="livestart">
  <Seitenkopf titel="Start" info="Mitmachen und Methoden" aktionsZeile>
    {#snippet rechts()}
      <button class="knopf bleibt oeffnen" disabled={laeuft || arbeitet || offen} onclick={() => datei.click()}>Stunde öffnen</button>
      <span class="verb bleibt" class:fehlt={!laeuft && !bereit} data-test="handystand">{@render sym(I.handy)}{laeuft ? 'Runde läuft' : bereit ? 'Handys eingerichtet' : 'Schulcode fehlt'}</span>
      <span class="uhr bleibt">{uhr}</span>
    {/snippet}
  </Seitenkopf>

  <div class="inhalt">
    <img src="/live/wortmarke.svg" alt="L.E.O. Live" class="marke hell" />
    <img src="/live/wortmarke-dunkel.svg" alt="L.E.O. Live" class="marke dunkel" />

    {#if plan}
      <section class="stundenplan" aria-label="Geöffnete Stunde">
        <button class="knopf" onclick={schliessen}>Stunde schließen</button>
        {#key plan}<StundenInhalt stunde={plan} aktiv gesperrt={laeuft || arbeitet || offen} />{/key}
      </section>
    {/if}
    {#if meldung}<p class="meldung" role="status" data-test="beendet">{@render sym(I.haken, 24)}<span><b>Unterricht beendet.</b> {meldung}</span></p>{/if}

    <section class="start" aria-label="Mitmachen">
      {#if laeuft}
        <div><h2>Runde läuft</h2><p>{rundenTitel ? `${rundenTitel} · ` : ''}Code <b class="code">{codeZeigen(raum!.code)}</b></p></div>
        <div class="rechtsteil"><div class="reihe"><a class="knopf haupt" href="/schnellstart">Zur laufenden Runde</a><button class="knopf" onclick={() => (tafel = true)}>An die Tafel</button></div></div>
      {:else if bereit}
        <div>
          <h2>Jetzt starten</h2><p>Frage, Quiz oder Umfrage, alle antworten am Handy</p>
          <div class="reihe"><a class="knopf haupt" href="/schnellstart?art=umfrage">Umfrage</a><a class="knopf" href="/schnellstart?art=quiz">Quizfrage</a><a class="knopf" href="/schnellstart?art=wortwolke">Wortwolke</a><a class="knopf" href="/schnellstart">Alle Arten</a></div>
        </div>
        <div class="rechtsteil">
          <h2>Vorbereitet</h2>
          {#if vorbereitet}
            <div class="vorb"><span><b>{vorbereitet.titel}</b><small>Aus deiner Sammlung</small></span><a class="knopf" href="/schnellstart?runde={encodeURIComponent(vorbereitet.id)}" aria-label="{vorbereitet.titel} öffnen">Öffnen</a></div>
          {:else}
            <div class="vorb"><span>Noch nichts in deiner Sammlung</span><a class="knopf" href="/planung?reiter=interaktiv">Vorbereiten</a></div>
          {/if}
        </div>
      {:else}
        <div><h2>Jetzt starten</h2><p>Frage, Quiz oder Umfrage, alle antworten am Handy</p></div>
        <div class="rechtsteil">
          <p>Damit Handys mitmachen können, trage einmal den Schulcode ein.</p>
          <div class="reihe"><a class="knopf haupt" href="/mehr#briefkasten">Schulcode eintragen</a><a class="knopf" href="/planung?reiter=interaktiv">Runde vorbereiten</a></div>
        </div>
      {/if}
    </section>

    <div class="legende"><h2>Werkzeuge</h2>{@render sofort()}<span>geht sofort{laeuft || bereit ? '' : ', auch ohne Schulcode'}</span></div>
    <nav class="kacheln" aria-label="Werkzeuge">
      {#each kacheln as k (k.href)}
        <article class="kachel">
          <h3>{@render sym(k.icon, 24)}<a href={k.href}>{k.titel}</a></h3>
          <p>{k.text}</p>
          {#if k.handys}<span class="marker">{@render sym(I.handy, 18)}{k.handys}</span>{:else}{@render sofort()}{/if}
        </article>
      {/each}
      <article class="kachel breit">
        <h3>{@render sym(I.tafel, 24)}<a href="/tafel">Tafel</a></h3>
        <p>Leere Tafel öffnen oder gleich ein Werkzeug wählen</p>
        <div class="unten"><div class="reihe"><a class="knopf" href="/tafel?werkzeug=timer">Timer</a><a class="knopf" href="/tafel?werkzeug=aufgabe">Aufgabe</a><a class="knopf" href="/tafel?werkzeug=pdf">PDF</a><a class="knopf" href="/tafel?werkzeug=klausur">Klausur-Uhr</a></div>{@render sofort()}</div>
      </article>
    </nav>

    {#if offen}
      <section class="abschluss" aria-labelledby="ab-titel" data-test="abschluss">
        <h2 id="ab-titel" tabindex="-1" bind:this={titelEl}>Unterricht beenden</h2>
        <dl>
          <dt>Wird entfernt</dt><dd>{raum ? `die ${laeuft ? 'laufende' : 'letzte'} Runde, ihre Ergebnisse, ${galerie ? 'alle Galerie-Dateien, ' : ''}` : ''}eingefügte Namen und Gruppen</dd>
          {#if fremd.an}<dt>Danach</dt><dd>wirst du abgemeldet. Auf diesem Rechner bleibt nichts zurück, auch nicht Sammlung und Schulcode.</dd>
          {:else}<dt>Bleibt</dt><dd>deine Sammlung, der Schulcode und deine Einstellungen</dd>{/if}
        </dl>
        {#if ergebnisse && namenDa}<label class="mitn"><input type="checkbox" bind:checked={mitNamen} /> PDF mit Namen (nur für dich, nicht zum Aushängen)</label>{/if}
        <div class="reihe">
          {#if ergebnisse}<button class="knopf" disabled={arbeitet} onclick={pdf}>Ergebnisse als PDF</button>{/if}
          <button class="knopf haupt" disabled={arbeitet} onclick={beenden}>{arbeitet ? 'Beende …' : 'Jetzt beenden'}</button>
          <button class="knopf" disabled={arbeitet} onclick={doch}>Abbrechen</button>
          {#if ergebnisse}<span class="hilfe">Nach dem Beenden lassen sich die Ergebnisse nicht zurückholen.</span>{/if}
        </div>
      </section>
    {:else}
      <section class="schluss" aria-label="Unterricht beenden">
        <div>
          <p><b>Stunde vorbei?</b> „Unterricht beenden“ {laeuft ? 'beendet die laufende Runde' : 'schließt die Sitzung'}, entfernt eingefügte Namen und {fremd.an ? 'meldet dich ab' : 'zeigt den neutralen Start'}.</p>
          {#if !fremd.an}<p class="kurzweg">Nur kurz weg? „Sperren“ {d.einstellungen.navigation === 'rechts' ? 'rechts' : 'links'} schützt den Bildschirm, die Sitzung bleibt offen.</p>{/if}
        </div>
        <button class="knopf" disabled={arbeitet} bind:this={knopfEl} onclick={vorBeenden}>Unterricht beenden</button>
      </section>
    {/if}
  </div>
</div>

{#if tafel && lernstoff}
  <Tafel {lernstoff} start="mitmachen" zu={() => (tafel = false)} />
{/if}

<style>
  /* Schriftstufe „Groß“ aus design/tokens.css, hier immer: Der Start wird an der Tafel gelesen. */
  .livestart { --leo-text-xs: 13px; --leo-text-s: 14px; --leo-text-m: 16px; --leo-text-l: 18px; --leo-text-xl: 25px; font-size: var(--leo-text-m); line-height: 1.4; }
  svg { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; flex: none; }
  p, h2, h3 { margin: 0; }
  .livestart .oeffnen { min-height: 36px; padding: 5px 12px; }
  .stundenplan { padding: 20px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); background: var(--leo-karte); }
  .stundenplan > button { float: right; margin: 0 0 12px 12px; }
  @media (max-width: 620px) { .stundenplan > button { float: none; margin-left: 0; } }
  .verb { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; margin-right: 16px; }
  .verb svg { color: var(--leo-akzent); }
  .verb.fehlt, .verb.fehlt svg { color: var(--leo-stern-text); }
  .uhr { font-size: var(--leo-text-xl); font-weight: 700; font-variant-numeric: tabular-nums; }

  .inhalt { padding: 24px 32px 32px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
  .marke { height: 56px; width: auto; max-width: 100%; justify-self: start; }
  .reihe { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
  .knopf { min-height: 48px; padding: 10px 20px; justify-content: center; border-width: 1px; }

  .start { border: 2px solid var(--leo-akzent); border-radius: var(--leo-r-l); background: var(--leo-akzent-hell); padding: 20px 24px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 32px; align-items: center; }
  .start h2, .kachel h3, .abschluss h2 { font-size: 20px; font-weight: 700; line-height: 1.3; }
  .start > div { display: grid; gap: 12px; min-width: 0; }
  .start p { overflow-wrap: anywhere; }
  .rechtsteil { border-left: 1px solid var(--leo-balken-leise); padding-left: 32px; }
  .vorb { display: flex; align-items: center; gap: 16px; }
  .vorb > span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .vorb small { display: block; font-size: var(--leo-text-s); color: var(--leo-leise); }
  .code { font-variant-numeric: tabular-nums; }

  .legende { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; margin-top: 8px; }
  .kacheln { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
  .kachel { position: relative; min-height: 172px; padding: 20px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); background: var(--leo-karte); display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  .kachel h3 { display: flex; align-items: flex-start; gap: 12px; hyphens: auto; overflow-wrap: anywhere; }
  .kachel h3 svg { color: var(--leo-akzent); margin-top: 1px; }
  .kachel h3 a { color: inherit; text-decoration: none; min-width: 0; }
  .kachel h3 a::after { content: ''; position: absolute; inset: 0; border-radius: var(--leo-r-l); } /* die ganze Kachel ist Tippziel */
  .kachel h3 a:focus-visible { outline: none; }
  .kachel h3 a:focus-visible::after { outline: 2px solid var(--leo-akzent); outline-offset: 2px; }
  .kachel:hover { border-color: var(--leo-akzent); }
  .kachel p { color: var(--leo-leise); hyphens: auto; }
  .kachel .marker { margin-top: auto; }
  .breit { grid-column: span 2; }
  .breit .reihe { position: relative; z-index: 1; }
  .unten { margin-top: auto; display: flex; flex-wrap: wrap; gap: 12px 24px; align-items: center; justify-content: space-between; }
  .kachel .unten .marker { margin: 0; align-self: center; }
  .marker { align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; font-size: var(--leo-text-s); font-weight: 600; color: var(--leo-leise); padding: 4px 0; }
  .marker.sofort { background: var(--leo-akzent-hell); color: var(--leo-akzent); border-radius: var(--leo-r-s); padding: 4px 10px; }

  .schluss { margin-top: 8px; padding: 16px 0; border-top: 1px solid var(--leo-linie); display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 32px; }
  .schluss > div { flex: 1 1 280px; display: grid; gap: 4px; }
  .kurzweg { color: var(--leo-leise); }
  .abschluss { margin-top: 8px; padding: 16px 24px; border: 1px solid var(--leo-akzent); border-radius: var(--leo-r-l); background: var(--leo-karte); display: grid; gap: 12px; }
  .abschluss h2:focus { outline: none; }
  .abschluss dl { margin: 0; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px 16px; }
  .abschluss dt { font-weight: 600; }
  .abschluss dd { margin: 0; }
  .mitn { display: flex; gap: 10px; align-items: center; min-height: 44px; }
  .mitn input { width: 20px; height: 20px; accent-color: var(--leo-akzent); }
  .hilfe { color: var(--leo-leise); margin-left: auto; }
  .meldung { display: flex; align-items: center; gap: 12px; padding: 12px 24px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); background: var(--leo-karte); }
  .meldung svg { color: var(--leo-akzent); }

  @media (max-width: 1500px) {
    .kacheln { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .kachel { min-height: 148px; }
    .breit { grid-column: 1 / -1; }
    .inhalt { padding: 16px 24px 24px; }
  }
  @media (max-width: 1100px) {
    .kacheln { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .start { grid-template-columns: minmax(0, 1fr); }
    .rechtsteil { border-left: 0; padding-left: 0; }
  }
  @media (max-width: 720px) {
    .inhalt { padding: 16px; }
    .kacheln { grid-template-columns: minmax(0, 1fr); gap: 12px; }
    .kachel { min-height: 0; }
    .uhr, .kurzweg { display: none; } /* Uhr hat das Handy selbst, „Sperren“ steht dort nicht in der Leiste */
    .livestart .verb { margin-right: 0; white-space: normal; max-width: calc(100vw - 200px); font-size: 14px; }
    .abschluss dl { grid-template-columns: minmax(0, 1fr); }
    .abschluss dd { margin-bottom: 8px; }
    .hilfe { margin-left: 0; }
  }

  .dunkel { display: none; }
  :global(:root[data-theme='dunkel']) .dunkel { display: block; }
  :global(:root[data-theme='dunkel']) .hell { display: none; }
  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='hell'])) .dunkel { display: block; }
    :global(:root:not([data-theme='hell'])) .hell { display: none; }
  }
</style>
