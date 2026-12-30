<script lang="ts">
  import LinksKarte from '$lib/ui/LinksKarte.svelte';
  import RettungKarte from '$lib/ui/RettungKarte.svelte';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app, abgleich, speichern, zeige, passwortAendern, kannVerschluesseln, zuruecksetzen, passkeysLesen, passkeyEinrichten, passkeyEntfernen } from '$lib/speicher.svelte';
  import { passkeyMoeglich, type PasskeyEintrag } from '$lib/passkey';
  import { onMount, tick } from 'svelte';
  import { LIVE } from '$lib/edition';
  import LeitungHand from '$lib/ui/LeitungHand.svelte';
  import { fehlerListe, fehlerText } from '$lib/fehlerprotokoll';
  import { untisAuto } from '$lib/untisauto.svelte';
  import { iserv, iservGemerkt } from '$lib/iserv.svelte';
  import { sitzung } from '$lib/sitzung.svelte';
  import { version, versionLang } from '$lib/version';
  import SicherungKarte from '$lib/ui/SicherungKarte.svelte';
  import AufbewahrungKarte from '$lib/ui/AufbewahrungKarte.svelte';
  import ModulAuswahl from '$lib/ui/ModulAuswahl.svelte';
  import { istAn, MODULE, PROFILE, auswahlProfil, passendesProfil, type ProfilId } from '$lib/module';
  import { leitungKlassen } from '$lib/klassenleitung';
  import BriefkastenKarte from '$lib/ui/BriefkastenKarte.svelte';
  import AbgleichKarte from '$lib/ui/AbgleichKarte.svelte';
  import KonfliktKarte from '$lib/ui/KonfliktKarte.svelte';
  import { fremd, fremdSetzen, loeschenUndAbmelden } from '$lib/fremd.svelte';
  import { datei, dateiModusAn, dateiModusSetzen, dateiSpeichern } from '$lib/dateimodus.svelte';
  import { wannText } from '$lib/dateimodus';
  import DateiEinspielen from '$lib/ui/DateiEinspielen.svelte';
  import { groesseLesen, groesseSetzen, type Groesse } from '$lib/groesse';
  let groesse = $state<Groesse>(groesseLesen());
  // Fremder Rechner (E143): ohne Abgleich wäre nach dem Löschen alles weg, deshalb zweimal tippen
  let loeschenSicher = $state(false);
  async function jetztLoeschen() {
    if (!loeschenSicher) { loeschenSicher = true; return; }
    loeschenSicher = false;
    await loeschenUndAbmelden(false);
  }
  const d = app.d!;
  // Passkey (E215): zusätzlich zum Passwort, je Gerät
  let passkeys = $state<PasskeyEintrag[]>([]);
  let passkeyLaeuft = $state(false);
  let passkeyFehler = $state('');
  let passkeyWeg = $state('');
  const passkeyGeht = passkeyMoeglich();
  onMount(async () => { passkeys = await passkeysLesen(); });
  async function passkeyNeu() {
    passkeyLaeuft = true;
    passkeyFehler = '';
    try {
      const f = await passkeyEinrichten();
      if (f) { passkeyFehler = f; return; }
      passkeys = await passkeysLesen();
      zeige('Passkey eingerichtet. Beim nächsten Entsperren reicht Face ID, Fingerabdruck oder die Geräte-PIN.');
    } finally { passkeyLaeuft = false; }
  }
  async function passkeyLoeschen(id: string) {
    if (passkeyWeg !== id) { passkeyWeg = id; return; }
    passkeyWeg = '';
    await passkeyEntfernen(id);
    passkeys = await passkeysLesen();
    zeige('Passkey entfernt. Das Passwort gilt weiter.');
  }
  const tag = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', year: 'numeric' }) : '');
  let altPw = $state('');
  let neuPw = $state('');
  let neuPw2 = $state('');
  async function pwAendern(e: Event) {
    e.preventDefault();
    if (neuPw.length < 4) { zeige('Mindestens 4 Zeichen'); return; }
    if (neuPw !== neuPw2) { zeige('Die beiden neuen Passwörter sind verschieden'); return; }
    const f = await passwortAendern(altPw, neuPw);
    if (f) { zeige(f); return; }
    altPw = neuPw = neuPw2 = '';
    zeige(abgleich.abgemeldet ? `Passwort geändert. ${abgleich.abgemeldet === 1 ? '1 anderes Gerät ist' : `${abgleich.abgemeldet} andere Geräte sind`} jetzt abgemeldet.` : 'Passwort geändert');
  }
  // Module wählen (Projektregel, docs/MODULE.md): Ausschalten blendet aus, Daten bleiben
  function moduleAendern(neu: Partial<Record<string, boolean>>, hinweis: string) {
    const vorher = d.einstellungen.module;
    d.einstellungen.module = neu;
    speichern();
    zeige(hinweis || 'Gespeichert', () => { d.einstellungen.module = vorher; speichern(); });
  }
  // Schnellwahl (E180): ein Tipp setzt die ganze Auswahl, „Rückgängig“ holt die alte zurück
  const profilJetzt = $derived(passendesProfil(d.einstellungen));
  function profilSetzen(id: ProfilId) {
    const p = PROFILE.find((x) => x.id === id)!;
    const vorher = d.einstellungen.module;
    d.einstellungen.module = auswahlProfil(id);
    speichern();
    zeige(`${p.name}: ${MODULE.filter((m) => !m.bald && istAn(d.einstellungen, m.id)).length} Module an. Daten bleiben erhalten`, () => { d.einstellungen.module = vorher; speichern(); });
  }
  function einrichtungNeu() {
    d.einstellungen.eingerichtet = false;
    speichern();
  }
  const modulZahl = $derived(MODULE.filter((m) => !m.bald && istAn(d.einstellungen, m.id)).length);
  const modulAlle = MODULE.filter((m) => !m.bald).length;
  // Am Handy fehlen diese in der unteren Leiste, daher hier oben
  const handyZiele = $derived([
    ...(LIVE ? [{ href: '/tafel', titel: 'Tafel', an: true }] : [
    { href: '/stundenplan', titel: 'Stundenplan', an: istAn(d.einstellungen, 'stundenplan') },
    { href: '/kalender', titel: 'Kalender', an: istAn(d.einstellungen, 'kalender') },
    { href: '/tafel', titel: 'Tafel', an: true },
    { href: '/klassenleitung', titel: 'Klassenleitung', an: istAn(d.einstellungen, 'klassenleitung') && leitungKlassen(d.einstellungen).length > 0 }
    ])
  ].filter((z) => z.an));

  // ---------- Mehr-Menü neu (08.12.2026, Variante 1): sechs Kacheln klappen auf, Seltenes unter „Erweitert“ ----------
  type Gruppe = 'darstellung' | 'module' | 'schutz' | 'daten' | 'untis' | 'links' | 'hilfe' | 'erweitert';
  let offen = $state<Gruppe | null>(null);
  let spalten = $state(3);
  // Alte Sprungziele (/mehr#sicherung usw.) öffnen die passende Kachel
  const ANKER: Record<string, Gruppe> = {
    darstellung: 'darstellung', module: 'module', muendlich: 'module', schutz: 'schutz', anmeldung: 'schutz',
    daten: 'daten', sicherung: 'daten', datei: 'daten', abgleich: 'daten', briefkasten: 'daten', untis: 'untis', webuntis: 'untis', links: 'links',
    hilfe: 'hilfe', rundgang: 'hilfe', ueber: 'hilfe', erweitert: 'erweitert', fremd: 'erweitert'
  };
  async function ausAnker() {
    const g = ANKER[location.hash.slice(1)];
    if (!g) return;
    offen = g;
    if (location.hash === '#abgleich') wegWahl = 'server'; // Links „braucht deinen Server“ zeigen gleich die Anmeldung
    await tick();
    document.getElementById(`teil-${g}`)?.scrollIntoView({ block: 'start' });
  }
  onMount(() => {
    const mq = matchMedia('(max-width: 720px)');
    const setzen = () => (spalten = mq.matches ? 2 : 3);
    setzen();
    mq.addEventListener('change', setzen);
    ausAnker();
    addEventListener('hashchange', ausAnker);
    iservGemerkt().catch(() => {});
    return () => { mq.removeEventListener('change', setzen); removeEventListener('hashchange', ausAnker); };
  });
  function umschaltenGruppe(g: Gruppe) {
    offen = offen === g ? null : g;
    history.replaceState(history.state, '', offen ? `#${offen}` : location.pathname);
  }

  // Daten und Geräte: eine Frage statt drei Karten (Sicherung, USB-Datei, Abgleich)
  type Weg = 'server' | 'usb' | 'geraet';
  const wegJetzt = $derived<Weg>(abgleich.verbunden ? 'server' : d.einstellungen.dateiModus ? 'usb' : 'geraet');
  let wegWahl = $state<Weg | null>(null);
  const weg = $derived<Weg>(abgleich.verbunden ? 'server' : wegWahl ?? wegJetzt);
  function wegSetzen(w: Weg) {
    wegWahl = w;
    if (abgleich.verbunden) return; // Wechsel erst nach „Trennen“, der Hinweis steht darunter
    if (w === 'usb' && !d.einstellungen.dateiModus) dateiModusSetzen(true);
    if (w === 'geraet' && d.einstellungen.dateiModus) dateiModusSetzen(false);
  }
  const WEGE: [Weg, string, string][] = [
    ['server', 'Über meinen Server', 'PC, iPad und Handy gleichen sich selbst ab'],
    ['usb', 'Mit USB-Datei', 'Am Ende speichern, am anderen Rechner einspielen'],
    ['geraet', 'Nur dieses Gerät', 'Kein Abgleich, Sicherung als Datei']
  ];

  const wann = (iso?: string) => (iso ? new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  const sperre = $derived(d.einstellungen.sperreMinuten ?? 15);
  const untisAn = $derived(!!d.einstellungen.untis);
  const iservAn = $derived(!!d.einstellungen.kalender?.iservBenutzer && (iserv.passwort || iserv.gemerkt));
  const fehlerAnzahl = fehlerListe().length;
  async function fehlerKopieren() {
    try { await navigator.clipboard.writeText(fehlerText(fehlerListe())); zeige('Fehlerprotokoll kopiert'); } catch { zeige('Kopieren nicht möglich'); }
  }
  let beispielSicher = $state(false);

  type Kachel = { id: Gruppe; titel: string; stand: string; warn?: boolean };
  const konfliktAnzahl = $derived(app.d?.konflikte?.length ?? 0);
  const alleKacheln = $derived<Kachel[]>([
    { id: 'darstellung', titel: 'Darstellung', stand: `${d.einstellungen.theme === 'dunkel' ? 'dunkel' : d.einstellungen.theme === 'hell' ? 'hell' : 'hell/dunkel wie Gerät'} · Leiste ${d.einstellungen.navigation === 'rechts' ? 'rechts' : d.einstellungen.navigation === 'unten' ? 'unten' : 'links'} · Schrift ${groesse === 'gross' ? 'groß' : 'normal'}` },
    { id: 'module', titel: 'Module', stand: `${modulZahl} von ${modulAlle} an${profilJetzt ? ` · „${PROFILE.find((p) => p.id === profilJetzt)?.name}“` : ''}` },
    { id: 'schutz', titel: 'Schutz', stand: `${sperre ? `sperrt nach ${sperre < 60 ? `${sperre} Min.` : '1 Std.'}` : 'sperrt nie'} · ${app.verschluesselt ? 'verschlüsselt' : 'nicht verschlüsselt'}${passkeys.length ? ' · Passkey' : ''}${fremd.an ? ' · fremder Rechner' : ''}`, warn: !app.verschluesselt },
    { id: 'daten', titel: 'Daten und Geräte', stand: LIVE ? 'nur dieses Gerät' : `${wegJetzt === 'server' ? 'über Server' : wegJetzt === 'usb' ? 'USB-Datei' : 'nur dieses Gerät'} · ${d.einstellungen.sicherungsdatei ? `Sicherung ${wann(d.einstellungen.sicherungsdatei)}` : 'noch keine Sicherungsdatei'}${konfliktAnzahl ? ` · ${konfliktAnzahl} Konflikt${konfliktAnzahl === 1 ? '' : 'e'}` : ''}`, warn: !!abgleich.fehler || konfliktAnzahl > 0 },
    { id: 'untis', titel: 'WebUntis und IServ', stand: untisAuto.fehler ? 'WebUntis: Fehler beim Abgleich' : `WebUntis ${untisAn ? '✓' : '–'} · IServ ${iservAn ? '✓' : '–'}`, warn: !!untisAuto.fehler || (!untisAn && !iservAn) },
    { id: 'links', titel: 'Schulressourcen', stand: d.einstellungen.schulLinks?.length ? `${d.einstellungen.schulLinks.length} Link${d.einstellungen.schulLinks.length === 1 ? '' : 's'}` : 'Links für Handbuch und Formulare' },
    { id: 'hilfe', titel: 'Hilfe', stand: `Rundgang · Version ${version}${fehlerAnzahl ? ` · ${fehlerAnzahl} Fehler` : ''}` }
  ]);
  // Leo Live (E263): ohne Module und WebUntis
  const kacheln = $derived(LIVE ? alleKacheln.filter((k) => k.id !== 'module' && k.id !== 'untis') : alleKacheln);
  // Das aufgeklappte Feld steht direkt unter der Reihe der offenen Kachel
  const reiheEnde = $derived.by(() => {
    const i = kacheln.findIndex((k) => k.id === offen);
    return i < 0 ? -1 : Math.min(kacheln.length - 1, Math.floor(i / spalten) * spalten + spalten - 1);
  });
  const offenTitel = $derived(kacheln.find((k) => k.id === offen)?.titel ?? '');
</script>

<svelte:head><title>Mehr</title></svelte:head>

<Seitenkopf titel="Mehr" info="Einstellungen, Daten und Verbindungen" />

<div class="seite">
  {#if handyZiele.length}
  <nav class="ziele nur-handy" aria-label="Weitere Bereiche">
    {#each handyZiele as z (z.href)}<a class="karte ziel" href={z.href}><b>{z.titel}</b><span class="leise klein">öffnen ›</span></a>{/each}
  </nav>
  {/if}

  <div class="raster" style="--spalten: {spalten}">
    {#each kacheln as k, i (k.id)}
      <button class="kachel" class:auf={offen === k.id} aria-expanded={offen === k.id} aria-controls="teil-{k.id}" onclick={() => umschaltenGruppe(k.id)}>
        <b>{k.titel}</b><span class="klein" class:leise={!k.warn} class:warn={k.warn}>{k.stand}</span>
        <span class="pfeil" aria-hidden="true">{offen === k.id ? '▴' : '▾'}</span>
      </button>
      {#if i === reiheEnde}
        <section class="detail" id="teil-{offen}" aria-label={offenTitel}>
          {@render teil()}
        </section>
      {/if}
    {/each}
  </div>

  <button class="erweitert" class:auf={offen === 'erweitert'} aria-expanded={offen === 'erweitert'} aria-controls="teil-erweitert" onclick={() => umschaltenGruppe('erweitert')}>
    <span><b>Erweitert</b> <span class="leise">· {LIVE ? 'Fremder Rechner, Fehlersuche' : 'Fremder Rechner, Neu anfangen, Beispieldaten, Fehlersuche'}</span></span><span aria-hidden="true">{offen === 'erweitert' ? '▴' : '▾'}</span>
  </button>
  {#if offen === 'erweitert'}
    <section class="detail" id="teil-erweitert" aria-label="Erweitert">{@render teil()}</section>
  {/if}
</div>

{#snippet teil()}
  {#if offen === 'darstellung'}
    <h2>Darstellung</h2>
    <p class="klein leise">Farbschema</p>
    <div class="zeile">
      {#each [['system', 'wie Gerät'], ['hell', 'hell'], ['dunkel', 'dunkel']] as [w, t]}
        <button class="pille" aria-pressed={d.einstellungen.theme === w} onclick={() => { d.einstellungen.theme = w as 'system'; speichern(); }}>{t}</button>
      {/each}
    </div>
    <p class="klein leise">Navigation (am Handy immer unten)</p>
    <div class="zeile">
      {#each [['links', 'Seitenleiste links'], ['rechts', 'Seitenleiste rechts'], ['unten', 'Leiste unten']] as [w, t]}
        <button class="pille" aria-pressed={d.einstellungen.navigation === w} onclick={() => { d.einstellungen.navigation = w as 'links'; speichern(); }}>{t}</button>
      {/each}
    </div>
    <p class="klein leise">Schrift- und Ansichtsgröße (nur auf diesem Gerät)</p>
    <div class="zeile">
      {#each [['normal', 'Normal'], ['gross', 'Groß']] as [w, t]}
        <button class="pille" aria-pressed={groesse === w} onclick={() => { groesse = groesseSetzen(w as Groesse); }}>{t}</button>
      {/each}
    </div>
    {#if !LIVE}
    <p class="klein leise">Sichtschutz (Auge in der Seitenleiste oder Alt+S) verdeckt immer die Noten</p>
    <div class="zeile">
      {#each [[false, 'Nur Noten'], [true, 'Auch Fehlzeiten und Notizen']] as [w, t]}
        <button class="pille" aria-pressed={!!d.einstellungen.sichtschutzMehr === w} onclick={() => { d.einstellungen.sichtschutzMehr = w as boolean; speichern(); }}>{t}</button>
      {/each}
    </div>
    {/if}
    {#if !LIVE}
    <label class="zeile schalter"><input type="checkbox" checked={!!d.einstellungen.startLaufend} onchange={(e) => { d.einstellungen.startLaufend = e.currentTarget.checked; speichern(); }} /> <span>Beim Start gleich die laufende Stunde öffnen</span></label>
    {/if}
    <p class="klein leise">Abgekürzte Namen (Sitzplan, Hinweise, Gruppen)</p>
    <div class="zeile">
      {#each [['vorname', 'Vorname zuerst: Anna M.'], ['nachname', 'Nachname zuerst: Muster A.']] as [w, t]}
        <button class="pille" aria-pressed={(d.einstellungen.kurzname ?? 'vorname') === w} onclick={() => { d.einstellungen.kurzname = w as 'vorname'; speichern(); }}>{t}</button>
      {/each}
    </div>

  {:else if offen === 'module'}
    <h2>Module</h2>
    <p class="klein leise">Was du nicht brauchst, schaltest du aus. Es verschwindet aus Navigation und Reitern, deine Daten bleiben erhalten. Die Auswahl gilt auf all deinen Geräten. „?“ erklärt ein Modul.</p>
    <div class="schnell" role="group" aria-label="Schnellwahl">
      <span class="klein leise">Schnellwahl</span>
      <div class="chips">
        {#each PROFILE as p (p.id)}
          <button class="chip" aria-pressed={profilJetzt === p.id} title={p.text} onclick={() => profilSetzen(p.id)}>{p.name}</button>
        {/each}
      </div>
    </div>
    <ModulAuswahl knapp module={d.einstellungen.module} aendern={moduleAendern}
      einstellen={{ muendlich: '/mehr/muendlich', interaktiv: '/planung?reiter=interaktiv' }}
      extra={{ klassenleitung: leitung }} />

  {:else if offen === 'schutz'}
    <h2>Schutz</h2>
    <p class="klein leise">Das Passwort schützt L.E.O. auf diesem Gerät, etwa wenn Schülerinnen und Schüler das iPad oder die Tafel sehen. Es verlässt das Gerät nie.{abgleich.verbunden ? ' Mit Abgleich gilt es auf allen deinen Geräten.' : ''}</p>
    {#if !app.verschluesselt}
      <p class="klein warn"><b>Nicht verschlüsselt:</b> {kannVerschluesseln() ? 'Beim nächsten Anmelden werden die Daten verschlüsselt.' : 'L.E.O. ist ohne HTTPS geöffnet, dann erlaubt der Browser keine Verschlüsselung. Über die HTTPS-Adresse geht es.'}</p>
    {/if}
    <p class="klein leise">Automatisch sperren nach</p>
    <div class="zeile">
      {#each [[5, '5 Min.'], [15, '15 Min.'], [30, '30 Min.'], [60, '1 Std.'], [0, 'nie']] as [w, t]}
        <button class="pille" aria-pressed={d.einstellungen.sperreMinuten === w} onclick={() => { d.einstellungen.sperreMinuten = w as number; speichern(); }}>{t}</button>
      {/each}
      <button class="knopf leise" onclick={() => (sitzung.entsperrt = false)}>Jetzt sperren</button>
    </div>
    {#if app.verschluesselt && passkeyGeht && !fremd.an}
      <div class="passkey">
        <p class="klein leise"><b>Passkey:</b> Entsperren mit Face ID, Fingerabdruck oder Windows Hello statt Passwort. Gilt nur für dieses Gerät, das Passwort bleibt immer gültig.</p>
        {#each passkeys as p (p.id)}
          <div class="zeile pkzeile">
            <span class="klein">{p.name} · eingerichtet {tag(p.erstellt)}{p.benutzt ? ` · zuletzt ${tag(p.benutzt)}` : ''}</span>
            <button class="knopf leise" class:warn={passkeyWeg === p.id} onclick={() => passkeyLoeschen(p.id)}>{passkeyWeg === p.id ? 'Wirklich entfernen?' : 'Entfernen'}</button>
          </div>
        {/each}
        {#if !passkeys.length}
          <div class="zeile"><button class="knopf" disabled={passkeyLaeuft} onclick={passkeyNeu}>{passkeyLaeuft ? 'Einen Moment …' : 'Passkey für dieses Gerät einrichten'}</button></div>
        {/if}
        {#if passkeyFehler}<p class="klein warn">{passkeyFehler}</p>{/if}
      </div>
    {/if}
    {#if !fremd.an}<RettungKarte />{/if}
    <details class="pwklapp">
      <summary>Passwort ändern</summary>
      <form class="pw" onsubmit={pwAendern}>
        <input class="eingabe" type="password" autocomplete="current-password" placeholder="Bisheriges Passwort" aria-label="Bisheriges Passwort" bind:value={altPw} />
        <input class="eingabe" type="password" autocomplete="new-password" placeholder="Neues Passwort" aria-label="Neues Passwort" bind:value={neuPw} />
        <input class="eingabe" type="password" autocomplete="new-password" placeholder="Neues Passwort wiederholen" aria-label="Neues Passwort wiederholen" bind:value={neuPw2} />
        <button class="knopf" type="submit">Ändern</button>
      </form>
      <p class="klein leise">Vergessen ohne Wiederherstellungscode heißt: Daten nur über eine Sicherung zurückholen.</p>
    </details>

  {:else if offen === 'daten'}
    <h2>Daten und Geräte</h2>
    <a class="link klein" href="/mehr#hilfe">Fehlerprotokoll unter Hilfe öffnen</a>
    {#if LIVE}
      <div class="innen" id="briefkasten"><BriefkastenKarte /></div>
      <p class="klein leise">Deine Sammlung bleibt in diesem Windows- oder Browserprofil. Einzelne Aktivitäten kannst du in der Sammlung als Datei teilen und importieren.</p>
    {:else}
      <p class="klein leise">Wie kommen deine Daten auf deine anderen Geräte?</p>
      <div class="innen"><KonfliktKarte /></div>
      <div class="wege" role="radiogroup" aria-label="Weg zwischen den Geräten">
        {#each WEGE as [w, t, u] (w)}
          <button class="weg" role="radio" aria-checked={weg === w} onclick={() => wegSetzen(w)}><b>{t}</b><span class="klein leise">{u}</span></button>
        {/each}
      </div>
      {#if abgleich.verbunden && wegWahl && wegWahl !== 'server'}
        <p class="klein warn">Du bist mit deinem Server verbunden. Zum Wechseln unten erst „Trennen“ tippen.</p>
      {/if}
      {#if weg === 'server'}
        <div class="innen"><AbgleichKarte /></div>
      {:else if weg === 'usb'}
        <p class="klein">{datei.merk ? `Letzte Datei ${datei.merk.art} ${wannText(datei.merk.zeit)}.` : 'Noch keine Datei gespeichert.'}{datei.geaendert ? ' Seitdem gibt es Änderungen.' : ''} L.E.O. erinnert dich beim Öffnen ans Einspielen und vor dem Schließen ans Speichern.</p>
        <div class="zeile">
          <button class="knopf haupt" onclick={() => dateiSpeichern()}>Datei speichern</button>
          <DateiEinspielen haupt={false} />
        </div>
        <p class="klein leise">{app.verschluesselt ? 'Die Datei ist mit deinem L.E.O.-Passwort verschlüsselt. Am anderen Rechner meldest du dich mit „Ich habe eine L.E.O.-Datei“ an.' : 'Ohne HTTPS kann der Browser nicht verschlüsseln: Die Datei wäre lesbar.'} In Chrome und Edge wählst du beim Speichern direkt den USB-Stick. Auf fremden Rechnern unter Erweitert „Fremder Rechner“ einschalten.</p>
      {/if}
      <div class="innen" id="briefkasten"><BriefkastenKarte /></div>
      <div class="innen"><SicherungKarte beispiel={false} fehlerZeigen={false} /></div>
      <div class="innen"><AufbewahrungKarte /></div>
    {/if}

  {:else if offen === 'untis'}
    <h2>WebUntis und IServ</h2>
    <p class="klein leise">WebUntis liefert Stundenplan, Klassen und Fehlzeiten, IServ die Kalender. L.E.O. liest nur.</p>
    <ul class="status">
      <li><span>WebUntis</span><span class:leise={!untisAuto.fehler} class:warn={!!untisAuto.fehler}>{untisAuto.fehler ? 'Fehler beim letzten Abgleich' : untisAn ? `abgeglichen ${wann(d.einstellungen.untis?.abgerufen)}` : 'nicht angemeldet'}</span></li>
      <li><span>IServ</span><span class:leise={!iserv.fehler} class:warn={!!iserv.fehler}>{iserv.fehler ? 'Fehler' : iservAn ? `angemeldet als ${d.einstellungen.kalender?.iservBenutzer}` : 'nicht angemeldet'}</span></li>
    </ul>
    <div class="zeile">
      <a class="knopf haupt" href="/mehr/anmeldungen">{untisAn || iservAn ? 'Anmeldungen ändern' : 'Anmelden'}</a>
      <a class="knopf leise" href="/mehr/webuntis">Klassenlisten, Schulmail und Abgleich</a>
    </div>

  {:else if offen === 'links'}
    <h2>Schulressourcen</h2>
    <LinksKarte />

  {:else if offen === 'hilfe'}
    <h2>Hilfe</h2>
    {#if !LIVE}
    <div class="zeile"><a class="knopf haupt" href="/mehr/test">Testseite (Entwicklungstest)</a><span class="klein leise">Fragenkatalog zum Abhaken, Fehler melden.</span></div>
    <div class="zeile"><a class="knopf" href="/?rundgang=1">Rundgang starten</a><span class="klein leise">Zwei Minuten durch Heute, Klassen, Schülerkarte, Tafel und Suche.</span></div>
    {/if}
    <p class="klein leise">Als App installieren: im Browser „Zum Home-Bildschirm“ (iPad/iPhone) bzw. „Installieren“ (Chrome/Edge). Das geht nur über HTTPS.</p>
    {#if fehlerAnzahl}
      <p class="klein">Fehlerprotokoll: {fehlerAnzahl} Programmfehler auf diesem Gerät (nur Seite und Meldung, keine Namen). <button class="link klein" onclick={fehlerKopieren}>Kopieren</button> und bei einer Rückmeldung mitschicken.</p>
    {:else}
      <p class="klein">Fehlerprotokoll: Auf diesem Gerät sind keine Programmfehler gespeichert.</p>
    {/if}
    <p class="klein"><b>{versionLang}</b></p>
    <p class="klein leise">{#if LIVE}Leo Live speichert die Sammlung in diesem Profil. Deinen persönlichen L.E.O.-Bestand kannst du hier nicht anmelden.{:else}L.E.O. Prototyp {version}. Anmeldung lokal mit dem L.E.O.-Passwort, auf Wunsch Abgleich zwischen deinen Geräten über den eigenen Server.{/if}</p>

  {:else if offen === 'erweitert'}
    <h2>Erweitert</h2>
    <h3>Fremder Rechner</h3>
    <label class="zeile schalter"><input type="checkbox" checked={fremd.an} onchange={(e) => fremdSetzen(e.currentTarget.checked)} /> <span>Beim Abmelden alles von diesem Gerät löschen</span></label>
    <p class="klein leise">Für Rechner, die nicht deine sind (Lehrerzimmer, Vertretungsraum). Statt „Sperren“ steht dann „Abmelden“: L.E.O. schickt vorher alle Änderungen an den Server und löscht danach Daten, Stände, Dateien, Schlüssel und gemerkte Zugänge aus diesem Browser, auch beim automatischen Sperren. Gilt nur für dieses Gerät.</p>
    {#if fremd.an && !abgleich.verbunden}<p class="klein warn"><b>Ohne Abgleich</b> sind deine Daten danach nirgends mehr. Vorher eine Sicherung herunterladen oder den Abgleich einrichten.</p>{/if}
    <div class="zeile"><button class="knopf leise warn" disabled={fremd.laeuft} onclick={jetztLoeschen}>{loeschenSicher ? (abgleich.verbunden ? 'Wirklich abmelden und löschen?' : 'Wirklich alles löschen? Ohne Abgleich ist es weg') : 'Jetzt abmelden und alles von diesem Gerät löschen'}</button>{#if loeschenSicher}<button class="knopf leise" onclick={() => (loeschenSicher = false)}>Abbrechen</button>{/if}</div>
    <h3>Feedback-Werkzeug (Entwicklung)</h3>
    <label class="zeile schalter"><input type="checkbox" checked={!!d.einstellungen.feedbackDev} onchange={(e) => { d.einstellungen.feedbackDev = e.currentTarget.checked; speichern(); }} /> <span>Feedback-Knopf unten rechts einblenden (Strg+Umschalt+F)</span></label>
    <p class="klein leise">Deutschsprachiges Feedbackfenster: Meldungen mit Chatverlauf, Diktat (nur lokale Spracherkennung), Screenshot mit Schwärzung, lokales Backlog und Ausgänge zu GitHub, Hermes/DeepSeek, Claude und Codex. Standardmäßig aus. Ein lokaler Schalter allein sendet nichts: GitHub und Übergabe brauchen das freigeschaltete Konto am Abgleich-Dienst; Claude und Codex sind reine Exporte. Nichts davon geht in Schülerakten, Notenexport oder den Abgleich.</p>
    {#if !LIVE}
    <h3>Neu anfangen</h3>
    <div class="zeile">
      {#if !beispielSicher}
        <button class="knopf leise" onclick={() => (beispielSicher = true)}>Beispieldaten neu laden …</button>
      {:else}
        <span class="klein warn">Alle Klassen und Einträge werden ersetzt. Der jetzige Stand wird vorher abgelegt.</span>
        <button class="knopf leise warn" onclick={async () => { beispielSicher = false; await zuruecksetzen(); zeige('Beispieldaten neu geladen. Der Stand davor liegt unter Daten und Geräte.'); }}>Ja, neu laden</button>
        <button class="knopf leise" onclick={() => (beispielSicher = false)}>Abbrechen</button>
      {/if}
      <button class="knopf leise" onclick={einrichtungNeu}>Einrichtung noch einmal durchgehen</button>
    </div>
    <p class="klein leise">Alle Klassen löschen und aus WebUntis neu übernehmen, automatischen Abgleich und Klassenbuch-Erinnerung schalten, Verbindung testen und einen Tag prüfen: <a href="/mehr/webuntis">WebUntis im Detail ›</a></p>
    {/if}
  {/if}
{/snippet}

{#snippet leitung()}
  <div class="leitung"><LeitungHand /></div>
{/snippet}

<style>
  .seite { padding: 24px 32px; max-width: 880px; display: flex; flex-direction: column; gap: 16px; }
  .ziele { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .ziel { display: flex; flex-direction: column; gap: 2px; padding: 12px 16px; text-decoration: none; color: var(--leo-tinte); }
  .raster { display: grid; grid-template-columns: repeat(var(--spalten), 1fr); gap: 10px; }
  .kachel { position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 3px; text-align: left; padding: 14px 40px 14px 16px; min-height: 78px;
    border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); background: var(--leo-karte); color: var(--leo-tinte); font: inherit; cursor: pointer; }
  .kachel:hover { border-color: var(--leo-akzent); }
  .kachel b { font-weight: 650; }
  .kachel.auf { border: 2px solid var(--leo-akzent); background: var(--leo-akzent-hell); padding: 13px 39px 13px 15px; }
  .pfeil { position: absolute; right: 14px; top: 14px; color: var(--leo-leise); }
  .detail { grid-column: 1 / -1; border: 2px solid var(--leo-akzent); border-radius: var(--leo-r-l); background: var(--leo-karte); padding: 18px 20px; display: flex; flex-direction: column; gap: 10px; scroll-margin-top: 100px; }
  .detail h2 { margin: 0; font-size: var(--leo-text-l); }
  .detail h3 { margin: 10px 0 0; font-size: var(--leo-text-m); font-weight: 650; }
  .detail p { margin: 0; line-height: 1.5; }
  .erweitert { display: flex; justify-content: space-between; align-items: center; gap: 12px; text-align: left; padding: 12px 16px; min-height: 52px; border: 1px dashed var(--leo-linie); border-radius: var(--leo-r-l); background: transparent; color: var(--leo-tinte); font: inherit; cursor: pointer; }
  .erweitert.auf { border-style: solid; border-color: var(--leo-akzent); }
  .zeile { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .warn { color: var(--leo-warnung); }
  .schnell { display: flex; flex-direction: column; gap: var(--leo-a2); }
  .schnell .chips { display: flex; flex-wrap: wrap; gap: var(--leo-a2); }
  .wege { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .weg { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; padding: 10px 12px; min-height: 64px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); color: var(--leo-tinte); font: inherit; cursor: pointer; }
  .weg[aria-checked='true'] { border: 2px solid var(--leo-akzent); background: var(--leo-akzent-hell); padding: 9px 11px; }
  /* Karten aus Bausteinen (Sicherung, Abgleich) im aufgeklappten Feld ohne eigenen Rahmen */
  .innen { border-top: 1px solid var(--leo-linie-fein); padding-top: 6px; }
  .innen :global(.karte) { border: 0; padding: 0; background: none; box-shadow: none; }
  .innen :global(h2) { font-size: var(--leo-text-m); }
  .status { list-style: none; margin: 0; padding: 0; }
  .status li { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-top: 1px solid var(--leo-linie-fein); }
  .passkey { display: flex; flex-direction: column; gap: 8px; }
  .pkzeile { justify-content: space-between; }
  .pwklapp summary { cursor: pointer; min-height: 36px; display: flex; align-items: center; color: var(--leo-akzent); }
  .pw { display: flex; flex-direction: column; gap: 8px; max-width: 360px; margin: 6px 0; }
  .schalter { gap: 10px; }
  .schalter input { width: 20px; height: 20px; accent-color: var(--leo-akzent); }
  .leitung { margin-top: 4px; }
  @media (max-width: 720px) {
    .seite { padding: 16px; }
    .wege { grid-template-columns: 1fr; }
    .detail { padding: 14px; }
  }
</style>
