<script lang="ts">
  // Schreibtrainer (P36, E283): Aufgabe in wenigen Feldern anlegen, QR-Code zeigen. Die Klasse schreibt am Handy.
  import { LIVE } from '$lib/edition';
  import { app, speichern, zeige, neueId, dateiHolen } from '$lib/speicher.svelte';
  import { istAn } from '$lib/module';
  import { aufgabeFehler, schreibLink, mitgeliefert, zumHoeren, STIMMEN, ART_NAME, LIMITS, MAX_PUNKTE, MAX_QUELLE, type Schreibaufgabe, type SchreibArt, type StimmenName } from '$lib/schreibaufgabe';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import QrCode from '$lib/ui/QrCode.svelte';
  import AudioFeld from '$lib/ui/AudioFeld.svelte';

  const d = app.d!;
  const an = $derived(istAn(d.einstellungen, 'interaktiv'));
  const liste = $derived(d.einstellungen.schreibaufgaben ?? []);
  const basis = $derived((d.einstellungen.selbstAdresse || (typeof location === 'undefined' ? '' : location.origin)).replace(/\/+$/, ''));
  let entwurf = $state<Schreibaufgabe | null>(null);
  let gross = $state<Schreibaufgabe | null>(null);
  let aufnahmeLaeuft = $state(false);
  let aufnahmeUrl = $state('');
  let aufnahmeFehlt = $state('');
  let spieler: HTMLAudioElement | null = null;
  const fehler = $derived(entwurf ? aufgabeFehler(entwurf) : null);

  function neu(art: SchreibArt) {
    const vorgabe: Record<SchreibArt, Partial<Schreibaufgabe>> = {
      pee: { titel: 'Argument trainer', these: 'Should companies offer a four-day week?' },
      outline: { titel: 'Outline trainer', aspekte: ['reasons', 'consequences'], woerter: 140 },
      mediation: {
        titel: 'Mediation: trade fair',
        auftrag: 'Your English colleague Alex does not speak German. Write an email with everything Alex needs to know.',
        quelle: 'Hallo zusammen, der Messestand wird erst am Dienstag ab 14 Uhr aufgebaut, nicht schon am Montag. Die Broschüren liegen am Empfang und müssen selbst mitgebracht werden. Bitte bis Freitag melden, wer beim Abbau helfen kann. Parkausweise gibt es bei Frau Demir. Viele Grüße, Jonas',
        punkte: ['Set-up moves to Tuesday, from 2 p.m.', 'Bring the brochures from reception', 'Say by Friday who can help to take the stand down', 'Parking permits from Ms Demir']
      },
      diktogloss: {
        titel: 'Dictogloss',
        nachricht: 'Remote work has changed office life. Many people save time because they no longer travel every day. However, some of them miss short chats with their colleagues. That is why a mix of both seems to work best for many teams.'
      },
      telefon: {
        titel: 'Voicemail',
        auftrag: 'You work at Northlight Media. Take a note for your team.',
        stimme: 'emma',
        nachricht: STIMMEN.emma.text
      }
    };
    entwurf = { id: neueId(), art, titel: '', geaendert: '', ...structuredClone(vorgabe[art]) };
  }
  function stimmeWaehlen(s: StimmenName) {
    entwurf!.stimme = s;
    entwurf!.nachricht = STIMMEN[s].text;
    entwurf!.audio = undefined;
  }
  function probehoeren(pfad: string) {
    stumm();
    spieler = new Audio(pfad);
    spieler.play().catch(() => zeige('Die Ansage lässt sich auf diesem Gerät nicht abspielen.'));
  }
  function punkteSetzen(text: string) { entwurf!.punkte = text.split('\n'); }

  // Ansage (Telefonnotiz): eigene Aufnahme, sonst Stimme des Geräts. Ohne beides liest die Lehrkraft selbst.
  const kannSprechen = typeof window !== 'undefined' && 'speechSynthesis' in window;
  let textSichtbar = $state(false);
  let abgespielt = $state(0);
  function vorlesen(a: Schreibaufgabe, tempo = 1) {
    if (!kannSprechen) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(a.nachricht ?? '');
    u.lang = 'en-GB';
    u.rate = tempo === 1 ? 0.95 : 0.7;
    const stimme = speechSynthesis.getVoices().find((v) => v.lang.startsWith('en') && v.localService);
    if (stimme) u.voice = stimme;
    speechSynthesis.speak(u);
    abgespielt++;
  }
  function abspielen(tempo = 1) {
    if (!aufnahmeUrl) return;
    spieler ??= new Audio(aufnahmeUrl);
    spieler.currentTime = 0;
    spieler.playbackRate = tempo;
    spieler.play().then(() => abgespielt++).catch(() => zeige('Die Aufnahme lässt sich auf diesem Gerät nicht abspielen.'));
  }
  function stumm() {
    if (kannSprechen) speechSynthesis.cancel();
    spieler?.pause();
    spieler = null;
  }
  async function grossZeigen(a: Schreibaufgabe) {
    gross = a; textSichtbar = false; abgespielt = 0; aufnahmeUrl = ''; aufnahmeFehlt = '';
    const fest = mitgeliefert(a);
    if (fest) { aufnahmeUrl = fest; return; }
    if (!zumHoeren(a.art) || !a.audio) return;
    try {
      const url = URL.createObjectURL(await dateiHolen(a.audio.id, a.audio.typ));
      if (gross?.id === a.id) aufnahmeUrl = url;
      else URL.revokeObjectURL(url);
    } catch (e) { if (gross?.id === a.id) aufnahmeFehlt = (e as Error).message; }
  }
  function grossZu() { stumm(); if (aufnahmeUrl.startsWith('blob:')) URL.revokeObjectURL(aufnahmeUrl); aufnahmeUrl = ''; gross = null; }
  $effect(() => stumm);
  function bearbeiten(a: Schreibaufgabe) { entwurf = structuredClone($state.snapshot(a)) as Schreibaufgabe; }
  function sichern() {
    if (!entwurf || fehler) return;
    const a = { ...$state.snapshot(entwurf), geaendert: new Date().toISOString() } as Schreibaufgabe;
    if (a.aspekte) a.aspekte = a.aspekte.map((x) => x.trim()).filter(Boolean);
    d.einstellungen.schreibaufgaben = [a, ...liste.filter((x) => x.id !== a.id)];
    speichern();
    entwurf = null;
    zeige(`„${a.titel}“ gespeichert.`);
  }
  function loeschen(a: Schreibaufgabe) {
    const alt = [...liste];
    d.einstellungen.schreibaufgaben = alt.filter((x) => x.id !== a.id);
    speichern();
    zeige(`„${a.titel}“ entfernt`, () => { d.einstellungen.schreibaufgaben = alt; speichern(); });
  }
  async function linkKopieren(a: Schreibaufgabe) {
    try { await navigator.clipboard.writeText(schreibLink(basis, a)); zeige('Link kopiert.'); }
    catch { zeige('Kopieren ging nicht. Nutze den QR-Code.'); }
  }
</script>

<svelte:head><title>Schreibtrainer · {LIVE ? 'Leo Live' : 'L.E.O.'}</title></svelte:head>
<svelte:window onkeydown={(e) => { if (e.key === 'Escape') grossZu(); }} />

<Seitenkopf titel="Schreibtrainer" info="Die Klasse schreibt am Handy" zurueck={LIVE ? { href: '/', text: 'Start' } : { href: '/planung?reiter=interaktiv', text: 'Sammlung' }} />

<div class="seite st">
  {#if !an}
    <p class="klein leise">Das Modul „Interaktiv“ ist ausgeschaltet. Unter Mehr › Module kannst du es einschalten.</p>
  {:else if entwurf}
    <section class="karte" aria-label="Aufgabe bearbeiten">
      <h2>{ART_NAME[entwurf.art]}</h2>
      <label class="feld"><span>Titel</span><input type="text" maxlength="80" bind:value={entwurf.titel} /></label>
      {#if entwurf.art === 'pee'}
        <label class="feld"><span>These oder Frage (auf Englisch)</span><textarea rows="2" maxlength="300" bind:value={entwurf.these}></textarea></label>
        <p class="klein leise">Die Klasse bekommt drei Felder mit Redemitteln und Linking Words und sieht ihren Absatz entstehen.</p>
      {:else if entwurf.art === 'mediation'}
        <label class="feld"><span>Lage und Empfänger (auf Englisch)</span><textarea rows="2" maxlength="300" bind:value={entwurf.auftrag}></textarea></label>
        <label class="feld"><span>Deutscher Ausgangstext ({entwurf.quelle?.length ?? 0} von {MAX_QUELLE} Zeichen)</span><textarea rows="6" maxlength={MAX_QUELLE} bind:value={entwurf.quelle}></textarea></label>
        <label class="feld"><span>Was ankommen muss, ein Punkt je Zeile (höchstens {MAX_PUNKTE}, optional)</span><textarea rows="4" value={(entwurf.punkte ?? []).join('\n')} oninput={(e) => punkteSetzen(e.currentTarget.value)}></textarea></label>
        <p class="klein leise">Die Klasse liest den deutschen Text am Handy, schreibt auf Englisch und hakt die Punkte selbst ab.</p>
      {:else if entwurf.art === 'diktogloss'}
        <label class="feld"><span>Kurzer Text, der zweimal vorgelesen wird (auf Englisch)</span><textarea rows="6" maxlength="900" bind:value={entwurf.nachricht}></textarea></label>
        <AudioFeld bind:audio={entwurf.audio} bind:laeuft={aufnahmeLaeuft} />
        <p class="klein leise">Du spielst den Text an der Tafel zweimal ab. Die Klasse notiert Stichwörter, baut den Text zu zweit nach und vergleicht mit dem Original.</p>
        {#if kannSprechen && !entwurf.audio && entwurf.nachricht?.trim()}<div><button type="button" class="chip" onclick={() => vorlesen(entwurf!)}>Computerstimme probehören</button></div>{/if}
      {:else if entwurf.art === 'telefon'}
        <label class="feld"><span>Wo arbeitet die Klasse? (auf Englisch, optional)</span><input type="text" maxlength="300" bind:value={entwurf.auftrag} /></label>
        <div class="zeile wrap" role="group" aria-label="Mitgelieferte Ansage">
          <span class="klein">Fertige Ansage mit Stimme:</span>
          {#each Object.entries(STIMMEN) as [id, s]}<button type="button" class="pille" aria-pressed={!!mitgeliefert(entwurf) && entwurf.stimme === id} onclick={() => stimmeWaehlen(id as StimmenName)}>{s.name}</button>{/each}
          {#if mitgeliefert(entwurf)}<button type="button" class="chip" onclick={() => probehoeren(mitgeliefert(entwurf!)!)}>Probehören</button>{/if}
        </div>
        <label class="feld"><span>Ansage, die vorgelesen wird (auf Englisch)</span><textarea rows="6" maxlength="900" bind:value={entwurf.nachricht}></textarea></label>
        <AudioFeld bind:audio={entwurf.audio} bind:laeuft={aufnahmeLaeuft} />
        <p class="klein leise">Die Ansage kommt nicht aufs Handy. Du spielst sie an der Tafel ab, die Klasse füllt am Handy nur den Notizzettel aus. Der Text ist die Lösung{entwurf.audio ? ' und kann bei eigener Aufnahme leer bleiben' : ''}.</p>
        {#if kannSprechen && !entwurf.audio && !mitgeliefert(entwurf) && entwurf.nachricht?.trim()}<div><button type="button" class="chip" onclick={() => vorlesen(entwurf!)}>Computerstimme probehören</button></div>{/if}
      {:else}
        {#each [0, 1, 2] as i}
          <label class="feld"><span>Aspekt {i + 1}{i ? ' (optional)' : ''}</span><input type="text" maxlength="60" bind:value={() => entwurf!.aspekte?.[i] ?? '', (v) => { const l = [...(entwurf!.aspekte ?? [])]; while (l.length <= i) l.push(''); l[i] = v; entwurf!.aspekte = l; }} /></label>
        {/each}
        <div class="zeile wrap" role="group" aria-label="Wortgrenze">
          {#each LIMITS as n}<button type="button" class="pille" aria-pressed={entwurf.woerter === n} onclick={() => (entwurf!.woerter = n)}>{n} Wörter</button>{/each}
        </div>
        <p class="klein leise">Den Text gibst du wie gewohnt aus. Die Klasse baut den Einleitungssatz und je Aspekt einen Absatz; die Seite weist auf „I“, Zitate, Stichpunkte, Fazit und Überlänge hin.</p>
      {/if}
      {#if fehler}<p class="klein" role="status">{fehler}</p>{/if}
      <div class="zeile wrap">
        <button class="knopf haupt" disabled={!!fehler || aufnahmeLaeuft} onclick={sichern}>Speichern</button>
        <button class="knopf leise" onclick={() => (entwurf = null)}>Abbrechen</button>
        {#if !fehler}<a class="link klein" href={schreibLink('', entwurf)} target="_blank" rel="noopener">Schülerseite ansehen</a>{/if}
      </div>
    </section>
  {:else}
    <section class="karte">
      <h2>Neue Aufgabe</h2>
      <div class="zeile wrap">
        <button class="knopf haupt" onclick={() => neu('pee')} data-test="neu-pee">Argument (PEE)</button>
        <button class="knopf" onclick={() => neu('outline')} data-test="neu-outline">Outline</button>
        <button class="knopf" onclick={() => neu('mediation')} data-test="neu-mediation">Mediation</button>
        <button class="knopf" onclick={() => neu('telefon')} data-test="neu-telefon">Telefonnotiz</button>
        <button class="knopf" onclick={() => neu('diktogloss')} data-test="neu-diktogloss">Diktogloss</button>
      </div>
      <p class="klein leise">Die Aufgabe steckt komplett im QR-Code. Die Texte der Klasse bleiben auf ihren Handys, nichts wird eingesammelt.</p>
    </section>
    {#each liste as a (a.id)}
      <section class="karte" data-aufgabe={a.art}>
        <b>{a.titel}</b>
        <p class="klein leise">{a.art === 'pee' ? a.these : a.art === 'outline' ? `Outline: ${a.aspekte?.join(', ')} · ${a.woerter} Wörter` : `${ART_NAME[a.art]}: ${a.auftrag || a.nachricht || 'eigene Aufnahme'}${a.audio ? ' · mit Aufnahme' : mitgeliefert(a) ? ` · Stimme ${STIMMEN[a.stimme!].name}` : ''}`}</p>
        <div class="zeile wrap">
          <button class="knopf haupt" onclick={() => grossZeigen(a)} data-test="zeigen">An die Tafel</button>
          <button class="chip" onclick={() => linkKopieren(a)}>Link kopieren</button>
          <a class="link klein" href={schreibLink('', a)} target="_blank" rel="noopener">Schülerseite ansehen</a>
          <button class="link klein" onclick={() => bearbeiten(a)}>Bearbeiten</button>
          <button class="link klein" onclick={() => loeschen(a)}>Löschen</button>
        </div>
      </section>
    {/each}
  {/if}
</div>

{#if gross}
  <div class="tafel" role="dialog" aria-label="QR-Code für die Klasse">
    <h1>{gross.titel}</h1>
    <div class="qr"><QrCode text={schreibLink(basis, gross)} groesse={600} titel="QR-Code zum Schreibtrainer" /></div>
    <p>Scan and write on your phone.</p>
    {#if zumHoeren(gross.art)}
      <div class="zeile wrap mitte">
        {#if aufnahmeUrl}
          <button class="knopf haupt" onclick={() => abspielen()} data-test="abspielen">{gross.art === 'diktogloss' ? 'Text abspielen' : 'Nachricht abspielen'}</button>
          <button class="knopf" onclick={() => abspielen(0.75)}>Langsam</button>
        {:else if kannSprechen && gross.nachricht?.trim() && (!gross.audio || aufnahmeFehlt)}
          <button class="knopf haupt" onclick={() => vorlesen(gross!)} data-test="abspielen">{gross.art === 'diktogloss' ? 'Text abspielen' : 'Nachricht abspielen'}</button>
          <button class="knopf" onclick={() => vorlesen(gross!, 0.7)}>Langsam</button>
        {/if}
        {#if gross.nachricht?.trim()}<button class="knopf" aria-expanded={textSichtbar} onclick={() => (textSichtbar = !textSichtbar)}>{textSichtbar ? 'Text verbergen' : 'Text zeigen (Lösung)'}</button>{/if}
      </div>
      {#if aufnahmeFehlt}<p class="klein" role="status">{aufnahmeFehlt}{gross.nachricht?.trim() ? ' Solange liest die Computerstimme.' : ''}</p>{/if}
      {#if abgespielt}<p class="klein leise">{abgespielt}-mal abgespielt</p>{/if}
      {#if textSichtbar}<p class="ansage" lang="en">{gross.nachricht}</p>{/if}
    {/if}
    <button class="knopf leise" onclick={grossZu}>Schließen</button>
  </div>
{/if}

<style>
  .st { display: grid; gap: 12px; align-content: start; padding: 16px 24px 80px; max-width: 900px; }
  .st .karte { display: grid; gap: 8px; }
  @media (max-width: 900px) { .st { padding: 12px 16px 80px; } }
  .tafel { position: fixed; inset: 0; z-index: 100; background: var(--leo-papier); display: flex; flex-direction: column; align-items: center; justify-content: safe center; gap: 2vmin; padding: 3vmin; text-align: center; overflow: auto; }
  .mitte { justify-content: center; }
  .tafel .ansage { max-width: 40em; font-size: 3vmin; text-align: left; }
  .tafel h1 { margin: 0; font-size: 6vmin; }
  .tafel p { margin: 0; font-size: 4vmin; }
  .qr { background: #fff; border-radius: var(--leo-r-xl); padding: 8px; }
  .qr :global(svg) { width: 56vmin; height: auto; display: block; }
</style>
