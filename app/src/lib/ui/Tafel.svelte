<script lang="ts">
  // Tafel-Ansicht (früher Beamer-Ansicht; P6, PF25, E78, E164) für die interaktive Tafel: Aufgabe, PDF (E171), Timer,
  // Namenziehen als Rad, Gruppen und Klausur-Uhr (E139). Nie Noten, Bewertungen, Notizen oder Fehlzeiten.
  // Beenden führt auf eine Auswahl ohne Daten (E176, ersetzt E171 „immer Heute“): Der Bildschirm wird gespiegelt,
  // Notenbuch oder Mündlich dürfen danach nicht ungefragt erscheinen.
  import { onMount, untrack } from 'svelte';
  import { kurznameIn } from '$lib/hilfen';
  import { app, speichern } from '$lib/speicher.svelte';
  import { sitzung } from '$lib/sitzung.svelte';
  import type { Kurs, Lernstoff, Material, Schueler } from '$lib/typen';
  import type { Phase } from '$lib/ablauf';
  import { istAn } from '$lib/module';
  import { exitLink, exitOffen } from '$lib/interaktiv';
  import QrCode from './QrCode.svelte';
  import MethodeTafel from './MethodeTafel.svelte';
  import MitTafel from './MitTafel.svelte';
  import PdfTafel from './PdfTafel.svelte';
  import TafelEnde from './TafelEnde.svelte';

  // Zufall und Gruppen nur, wenn das Modul „Zufall und Gruppen“ an ist (dann kommen ziehen/neuBilden mit).
  // `phase`: Die Tafel wurde aus der Ablaufleiste geöffnet, Timer läuft mit dem Rest dieser Phase (E164).
  // `start`: mit diesem Reiter öffnen (Methode oder Exit-Ticket aus dem Modul Interaktiv, E167).
  // Ohne `kurs` (Tafel aus der Navigation ohne laufende Stunde, E171): nur Aufgabe, PDF, Timer und Klausur-Uhr.
  // `material`: Dateiablage der Stunde, ihre PDFs stehen im Reiter PDF zur Auswahl; `datum` merkt sie als gezeigt.
  // `zu`: Tafel liegt über einer Seite (Live-Stunde); „Zurück“ im Auswahlscreen legt sie nur frei, ihr Zustand bleibt.
  let { kurs, anwesend = [], gruppen = [], aktuell, ziehen, neuBilden, lernstoff, phasen = [], phase, start, material = [], datum, zu }: {
    kurs?: Kurs; anwesend?: Schueler[]; gruppen?: string[][]; aktuell?: string;
    ziehen?: () => string | undefined; neuBilden?: () => void;
    lernstoff?: Lernstoff; phasen?: Phase[]; phase?: { i: number; rest: number }; start?: 'methode' | 'exit' | 'pdf' | 'mitmachen' | 'timer';
    material?: Material[]; datum?: string; zu?: () => void;
  } = $props();
  const vorTitel = typeof document !== 'undefined' ? document.title : '';
  let beendet = $state(false);
  function schliessen() { beendet = true; }
  const mitZufall = untrack(() => !!ziehen);
  const d = app.d!;
  const kurzname = $derived(kurznameIn(d.schueler.filter((x) => kurs?.schueler.includes(x.id)), d.einstellungen.kurzname)); // eindeutig bei gleichen Namen (B4)
  const kn = (id: string) => { const s = d.schueler.find((x) => x.id === id); return s ? kurzname(s) : '?'; };

  let reiter = $state<'aufgabe' | 'pdf' | 'zufall' | 'gruppen' | 'timer' | 'klausur' | 'methode' | 'exit' | 'mitmachen'>(untrack(() => (start ?? (phase ? 'aufgabe' : mitZufall ? 'zufall' : 'aufgabe'))));
  // Modul Interaktiv (P15, E167): Reiter nur, wenn es eine Methode bzw. ein offenes Exit-Ticket gibt
  const interaktiv = $derived(istAn(d.einstellungen, 'interaktiv'));
  const methodeDa = $derived(interaktiv && !!lernstoff?.methode);
  const exit = $derived(interaktiv && lernstoff?.exit && exitOffen(lernstoff.exit) ? lernstoff.exit : undefined);
  const exitAdresse = $derived(exit ? exitLink(exit.basis, exit.token) : '');
  // Mitmachen (E174): Reiter, solange eine Runde läuft
  const mit = $derived(interaktiv && lernstoff?.mitmachen && !lernstoff.mitmachen.beendet ? lernstoff.mitmachen : undefined);
  let el: HTMLDivElement;
  let pdfBesucht = $state(untrack(() => reiter === 'pdf'));
  let timerDaneben = $state(false);
  $effect(() => { if (reiter === 'pdf') pdfBesucht = true; });

  onMount(() => {
    el?.requestFullscreen?.().catch(() => {});
    const taste = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !beendet) schliessen();
      if (e.key === ' ' && reiter === 'zufall') { e.preventDefault(); drehen(); }
    };
    addEventListener('keydown', taste);
    return () => {
      removeEventListener('keydown', taste);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      clearInterval(tick);
    };
  });

  // ---- Rad ----
  // Die Reihenfolge bleibt während der Ansicht fest, damit das Rad nicht springt.
  const rad = untrack(() => anwesend.map((s) => s.id));
  const n = Math.max(rad.length, 1);
  const seg = 360 / n;
  let winkel = $state(0);
  let dreht = $state(false);
  let gezeigt = $state<string | undefined>(untrack(() => aktuell));
  function drehen() {
    if (dreht || !rad.length || !ziehen) return;
    const id = ziehen();
    if (!id) return;
    const i = Math.max(0, rad.indexOf(id));
    // Segment i liegt bei i*seg … (i+1)*seg im Uhrzeigersinn ab oben; Zeiger oben
    const ziel = 360 - (i * seg + seg / 2);
    const basis = Math.ceil(winkel / 360) * 360;
    winkel = basis + 5 * 360 + ziel + (Math.random() - 0.5) * seg * 0.6;
    dreht = true;
    gezeigt = undefined;
    setTimeout(() => { dreht = false; gezeigt = id; }, 3200);
  }
  const punkt = (grad: number, r: number) => {
    const a = ((grad - 90) * Math.PI) / 180;
    return `${200 + r * Math.cos(a)},${200 + r * Math.sin(a)}`;
  };
  const schrift = $derived(n > 28 ? 9 : n > 20 ? 11 : n > 12 ? 13 : 16);

  // ---- Timer ----
  let dauer = $state(5 * 60);
  let rest = $state(5 * 60);
  let laeuft = $state(false);
  let tick: ReturnType<typeof setInterval> | undefined;
  const VORGABEN = [1, 3, 5, 10, 15, 20];
  function setzen(min: number) { dauer = rest = Math.round(min * 60); laeuft = false; clearInterval(tick); }
  // Eigene Minuten (E138): freies Feld neben den Vorgaben, ganze Minuten 1–180. Übernommen bei Enter oder beim Verlassen.
  let eigene = $state('');
  const eigenAktiv = $derived(!VORGABEN.includes(dauer / 60));
  function eigeneUebernehmen() {
    const m = Math.round(Number(eigene.replace(',', '.')));
    if (!Number.isFinite(m) || m < 1) { eigene = eigenAktiv ? String(dauer / 60) : ''; return; }
    const w = Math.min(180, m);
    eigene = String(w);
    if (w * 60 !== dauer || !laeuft) setzen(w);
  }
  function startStopp() {
    if (laeuft) { laeuft = false; clearInterval(tick); return; }
    if (rest <= 0) rest = dauer;
    laeuft = true;
    const ende = Date.now() + rest * 1000;
    tick = setInterval(() => {
      rest = Math.max(0, Math.round((ende - Date.now()) / 1000));
      if (rest === 0) { laeuft = false; clearInterval(tick); ton(); }
    }, 250);
  }
  // ---- Aufgabe (E164) ----
  // Groß für die Klasse. Gespeichert am Lernstoff des Tages, damit sie nach dem Schließen bleibt.
  let aufgabe = $state(untrack(() => lernstoff?.tafel ?? ''));
  let aufgabeBearbeiten = $state(untrack(() => !aufgabe.trim()));
  function aufgabeSetzen(t: string) {
    aufgabe = t;
    if (lernstoff) { lernstoff.tafel = t.trim() ? t : undefined; speichern(); }
  }
  const aufgabeVorschlaege = $derived([
    ...phasen.map((p) => p.titel),
    ...(lernstoff?.text?.trim() ? [lernstoff.text.trim()] : []),
    ...(lernstoff?.hausaufgabe?.trim() ? [`Hausaufgabe: ${lernstoff.hausaufgabe.trim()}`] : [])
  ].filter((v, i, a) => v !== aufgabe.trim() && a.indexOf(v) === i));
  /** Phase auf die Tafel: Aufgabe = Titel der Phase, Timer mit ihren Minuten (oder dem Rest), läuft sofort. */
  function phaseZeigen(i: number, restMin?: number) {
    const p = phasen[i];
    if (!p) return;
    aufgabeSetzen(p.titel);
    aufgabeBearbeiten = false;
    setzen(p.min);
    if (restMin !== undefined) rest = Math.max(1, Math.round(restMin * 60));
    startStopp();
  }
  onMount(() => { if (phase) phaseZeigen(phase.i, phase.rest); });

  function ton() {
    try {
      const ctx = new AudioContext();
      [0, 0.35, 0.7].forEach((t) => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.frequency.value = 880; g.gain.value = 0.15;
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
      });
    } catch { /* ohne Ton */ }
  }
  // ---- Klausur-Uhr (E139) ----
  // Uhrzeit, Abgabefrist und Restzeit; in den letzten 2 Minuten mit Sekunden. Hinweise frei oder per Antippen.
  const VORSCHLAEGE = ['Jedes Blatt mit dem Namen versehen', 'Jedes Blatt nummerieren', 'Wörter zählen am Ende', 'Handys aus und in die Tasche', 'Nur blauer oder schwarzer Stift'];
  let jetzt = $state(Date.now());
  $effect(() => {
    if (reiter !== 'klausur') return;
    jetzt = Date.now();
    const t = setInterval(() => (jetzt = Date.now()), 250);
    return () => clearInterval(t);
  });
  // Eine Abgabe, die schon länger als 10 Minuten vorbei ist, gilt als alte Klausur.
  let abgabe = $state<number | undefined>(untrack(() => { const a = d.einstellungen.klausurAbgabe; return a && a > Date.now() - 10 * 60_000 ? a : undefined; }));
  let hinweise = $state<string[]>(untrack(() => [...(d.einstellungen.klausurHinweise ?? [])]));
  let bearbeiten = $state(untrack(() => !abgabe));
  let neuerHinweis = $state('');
  let abgabeFeld = $state(untrack(() => (abgabe ? hhmm(abgabe) : '')));
  let geklingelt = untrack(() => !!abgabe && abgabe <= Date.now());
  function hhmm(ms: number) { const x = new Date(ms); return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; }
  function abgabeSetzen(ms: number | undefined) {
    abgabe = ms; geklingelt = false;
    abgabeFeld = ms ? hhmm(ms) : '';
    d.einstellungen.klausurAbgabe = ms; speichern();
  }
  function inMinuten(m: number) { const x = new Date(); x.setSeconds(0, 0); abgabeSetzen(x.getTime() + m * 60_000); }
  function abgabeAusFeld() {
    const t = /^(\d{1,2}):(\d{2})$/.exec(abgabeFeld.trim());
    if (!t) { abgabeFeld = abgabe ? hhmm(abgabe) : ''; return; }
    const x = new Date(); x.setHours(Number(t[1]), Number(t[2]), 0, 0);
    abgabeSetzen(x.getTime());
  }
  function hinweiseMerken() { d.einstellungen.klausurHinweise = [...hinweise]; speichern(); }
  function hinweisDazu(text: string) {
    const t = text.trim();
    if (t && !hinweise.includes(t)) { hinweise = [...hinweise, t]; hinweiseMerken(); }
  }
  function hinweisWeg(i: number) { hinweise = hinweise.filter((_, j) => j !== i); hinweiseMerken(); }
  const restMs = $derived(abgabe ? abgabe - jetzt : 0);
  const restSek = $derived(Math.max(0, Math.ceil(restMs / 1000)));
  const restText = $derived.by(() => {
    if (!abgabe) return '';
    if (restSek <= 0) return 'Abgabe';
    if (restSek <= 120) return mmss(restSek);
    const min = Math.ceil(restSek / 60);
    return min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min` : `${min} min`;
  });
  $effect(() => { if (abgabe && restSek === 0 && !geklingelt) { geklingelt = true; ton(); } });
  // Während Timer oder Klausur laufen: keine Sperre nach Inaktivität und, wo möglich, kein dunkler Bildschirm (E139).
  const wach = $derived(laeuft || (!!abgabe && reiter === 'klausur' && restMs > -10 * 60_000));
  $effect(() => {
    sitzung.wachHalten = wach;
    if (!wach) return;
    let sperre: { release: () => Promise<void> } | undefined;
    let aus = false;
    const holen = () => (navigator as any).wakeLock?.request('screen').then((s: typeof sperre) => { if (aus) s?.release(); else sperre = s; }).catch(() => {});
    holen();
    const sichtbar = () => { if (!document.hidden) holen(); }; // der Browser gibt die Sperre beim Tab-Wechsel frei
    document.addEventListener('visibilitychange', sichtbar);
    return () => { aus = true; sitzung.wachHalten = false; sperre?.release().catch(() => {}); document.removeEventListener('visibilitychange', sichtbar); };
  });
  const uhr = $derived(new Date(jetzt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }));

  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
</script>

<div class="beamer" bind:this={el} role="dialog" aria-modal="true" aria-label="Tafel-Ansicht">
  <header>
    <b>{kurs?.name ?? 'Tafel'}</b>
    <div class="umschalter" role="group" aria-label="Ansicht">
      <button aria-pressed={reiter === 'aufgabe'} onclick={() => (reiter = 'aufgabe')}>Aufgabe</button>
      <button aria-pressed={reiter === 'pdf'} onclick={() => (reiter = 'pdf')}>PDF</button>
      <button aria-pressed={reiter === 'timer'} onclick={() => (reiter = 'timer')}>Timer</button>
      {#if mitZufall}
      <button aria-pressed={reiter === 'zufall'} onclick={() => (reiter = 'zufall')}>Namen ziehen</button>
      <button aria-pressed={reiter === 'gruppen'} onclick={() => (reiter = 'gruppen')}>Gruppen</button>
      {/if}
      {#if methodeDa}<button aria-pressed={reiter === 'methode'} onclick={() => (reiter = 'methode')}>Methode</button>{/if}
      {#if mit}<button aria-pressed={reiter === 'mitmachen'} onclick={() => (reiter = 'mitmachen')}>Mitmachen</button>{/if}
      {#if exit}<button aria-pressed={reiter === 'exit'} onclick={() => (reiter = 'exit')}>Exit-Ticket</button>{/if}
      <button aria-pressed={reiter === 'klausur'} onclick={() => (reiter = 'klausur')}>Klausur-Uhr</button>
    </div>
    <button class="knopf leise" onclick={schliessen} title="Tafel beenden und auswählen, wohin es weitergeht">Beenden</button>
  </header>

  <!-- PDF bleibt geladen, wenn man kurz zum Timer wechselt (E171) -->
  {#if pdfBesucht}
    <div class="pdfhuelle" hidden={reiter !== 'pdf'}>
      <PdfTafel {material} {datum} aktiv={reiter === 'pdf'} bind:timerDaneben />
      {#if timerDaneben}
        <!-- Neben dem PDF (16:9-Tafeln haben rechts Platz): derselbe Timer wie im Reiter Timer, dazu die Aufgabe -->
        <aside class="daneben" aria-label="Timer neben dem PDF">
          {#if aufgabe.trim()}<p class="dan-aufgabe">{aufgabe}</p>{/if}
          <p class="dan-zeit" class:aus={rest === 0}>{mmss(rest)}</p>
          <div class="balken"><div class="voll" style:width="{dauer ? (rest / dauer) * 100 : 0}%"></div></div>
          <div class="zeile wrap mitte-z">
            {#each [1, 3, 5, 10, 15] as m}<button class="pille" aria-pressed={dauer === m * 60} onclick={() => setzen(m)}>{m}′</button>{/each}
          </div>
          <div class="zeile mitte-z">
            <button class="knopf haupt" onclick={startStopp}>{laeuft ? 'Pause' : rest === 0 || rest === dauer ? 'Start' : 'Weiter'}</button>
            <button class="knopf leise" onclick={() => setzen(dauer / 60)}>Zurück</button>
          </div>
          <button class="link klein" onclick={() => (timerDaneben = false)}>ausblenden</button>
        </aside>
      {/if}
    </div>
  {/if}

  {#if reiter === 'aufgabe'}
    <main class="aufgabe" class:bearb={aufgabeBearbeiten}>
      {#if aufgabeBearbeiten}
        <section class="einrichten karte">
          <label class="feld"><span>Was soll an der Tafel stehen?</span>
            <textarea class="eingabe" rows="3" value={aufgabe} oninput={(e) => aufgabeSetzen(e.currentTarget.value)} placeholder="z. B. Lest M2 und markiert drei Argumente."></textarea>
          </label>
          {#if aufgabeVorschlaege.length}
            <div class="zeile wrap"><span class="klein leise">Übernehmen</span>
              {#each aufgabeVorschlaege as v}<button class="pille" onclick={() => aufgabeSetzen(v)}>{v}</button>{/each}
            </div>
          {/if}
          {#if phasen.length}
            <div class="zeile wrap"><span class="klein leise">Phase mit Timer</span>
              {#each phasen as p, i}<button class="pille" onclick={() => phaseZeigen(i)}>{p.titel} · {p.min} min</button>{/each}
            </div>
          {/if}
        </section>
      {:else if aufgabe.trim()}
        <p class="auftext">{aufgabe}</p>
      {:else}
        <p class="leer">Noch keine Aufgabe.</p>
      {/if}
      {#if laeuft || (rest > 0 && rest < dauer)}
        <button class="minitimer" onclick={() => (reiter = 'timer')} aria-label="Zum Timer"><b class:aus={rest === 0}>{mmss(rest)}</b><span class="balken"><span class="voll" style:width="{dauer ? (rest / dauer) * 100 : 0}%"></span></span></button>
      {/if}
      <button class="knopf {aufgabeBearbeiten ? 'haupt' : 'leise'}" onclick={() => (aufgabeBearbeiten = !aufgabeBearbeiten)}>{aufgabeBearbeiten ? 'Fertig' : 'Bearbeiten'}</button>
    </main>
  {:else if reiter === 'methode' && methodeDa && lernstoff}
    <MethodeTafel {lernstoff} {anwesend} {kn} />
  {:else if reiter === 'mitmachen'}
    {#if mit}<MitTafel raum={mit} />{:else}<main class="exit"><p class="leer">Keine laufende Runde.</p></main>{/if}
  {:else if reiter === 'exit' || reiter === 'methode'}
    <main class="exit">
      {#if exit}
        <div class="qrbox"><QrCode text={exitAdresse} groesse={600} titel="QR-Code zum Exit-Ticket" /></div>
        <div class="exittext">
          <p class="exitkopf">Exit-Ticket</p>
          <p class="leise">Scannen, antworten, fertig. Anonym, keine Note.</p>
          {#if exit.skala}<p class="exitfrage">Wie gut hast du das heute verstanden?</p>{/if}
          {#each exit.fragen as f}<p class="exitfrage">{f}</p>{/each}
          <p class="exitzahl"><b>{exit.antworten.length}</b> Antwort{exit.antworten.length === 1 ? '' : 'en'}</p>
          <p class="klein leise adresse">{exitAdresse.replace(/#.*/, '')}</p>
        </div>
      {:else}<p class="leer">Kein offenes Exit-Ticket.</p>{/if}
    </main>
  {:else if reiter === 'pdf'}
    <!-- oben als dauerhafte Hülle -->
  {:else if reiter === 'zufall'}
    <main class="zufall">
      {#if rad.length}
        <div class="radbox">
          <div class="zeiger" aria-hidden="true"></div>
          <svg viewBox="0 0 400 400" class="rad" class:dreht style:transform="rotate({winkel}deg)" aria-hidden="true">
            {#each rad as id, i}
              {#if n === 1}
                <circle cx="200" cy="200" r="190" class="s0" />
              {:else}
                <path d="M200,200 L{punkt(i * seg, 190)} A190,190 0 {seg > 180 ? 1 : 0},1 {punkt((i + 1) * seg, 190)} Z" class={i % 2 ? 's1' : 's0'} />
              {/if}
              <text transform="rotate({i * seg + seg / 2 - 90} 200 200)" x="370" y="200" font-size={schrift} text-anchor="end" dominant-baseline="middle">{kn(id)}</text>
            {/each}
            <circle cx="200" cy="200" r="22" class="mitte" />
          </svg>
        </div>
        <div class="ergebnis">
          <p class="name">{dreht ? '…' : gezeigt ? kn(gezeigt) : ''}</p>
          <button class="knopf haupt gross" onclick={drehen} disabled={dreht}>Drehen</button>
          <p class="leise">Leertaste dreht · nur Anwesende</p>
        </div>
      {:else}<p class="leer">Niemand anwesend.</p>{/if}
    </main>
  {:else if reiter === 'gruppen'}
    <main class="gruppen">
      {#if gruppen.length}
        <div class="graster">
          {#each gruppen as g, i}
            <div class="gk"><h3>Gruppe {i + 1}</h3>{#each g as id}<p>{kn(id)}</p>{/each}</div>
          {/each}
        </div>
      {:else}<p class="leer">Noch keine Gruppen.</p>{/if}
      {#if neuBilden}<button class="knopf leise" onclick={neuBilden}>Neu bilden</button>{/if}
    </main>
  {:else if reiter === 'klausur'}
    <main class="klausur" class:bearb={bearbeiten}>
      <p class="uhr">{uhr}</p>
      {#if abgabe}
        <div class="rest" class:knapp={restSek > 0 && restSek <= 120} class:aus={restSek === 0}>
          <span class="leise">{restSek > 0 ? `Abgabe um ${hhmm(abgabe)} · noch` : `${hhmm(abgabe)} Uhr`}</span>
          <b>{restText}</b>
        </div>
      {:else if !bearbeiten}
        <p class="leise">Keine Abgabezeit festgelegt.</p>
      {/if}
      {#if hinweise.length}
        <ul class="hinweise">
          {#each hinweise as h, i}
            <li>{h}{#if bearbeiten}<button class="weg" aria-label="Hinweis entfernen: {h}" onclick={() => hinweisWeg(i)}>×</button>{/if}</li>
          {/each}
        </ul>
      {/if}
      {#if bearbeiten}
        <section class="einrichten karte">
          <div class="zeile wrap">
            <span class="klein leise">Abgabe</span>
            {#each [45, 90, 135, 180] as m}<button class="pille" onclick={() => inMinuten(m)}>in {m} min</button>{/each}
            <label class="pille eigen" class:aktiv={!!abgabe}>
              um
              <input type="text" inputmode="numeric" maxlength="5" placeholder="hh:mm" aria-label="Abgabe um (Uhrzeit)"
                bind:value={abgabeFeld} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); abgabeAusFeld(); e.currentTarget.blur(); } }}
                onblur={abgabeAusFeld} />
            </label>
            {#if abgabe}<button class="link klein" onclick={() => abgabeSetzen(undefined)}>Abgabe löschen</button>{/if}
          </div>
          <div class="zeile wrap">
            <span class="klein leise">Hinweise</span>
            {#each VORSCHLAEGE.filter((v) => !hinweise.includes(v)) as v}<button class="pille" onclick={() => hinweisDazu(v)}>+ {v}</button>{/each}
          </div>
          <form class="zeile" onsubmit={(e) => { e.preventDefault(); hinweisDazu(neuerHinweis); neuerHinweis = ''; }}>
            <input class="eingabe" bind:value={neuerHinweis} placeholder="Eigener Hinweis, z. B. Aufgabe 3 ist freiwillig" aria-label="Eigener Hinweis" />
            <button class="knopf" disabled={!neuerHinweis.trim()}>Dazu</button>
          </form>
        </section>
      {/if}
      <button class="knopf {bearbeiten ? 'haupt' : 'leise'}" onclick={() => (bearbeiten = !bearbeiten)}>{bearbeiten ? 'Fertig' : 'Bearbeiten'}</button>
    </main>
  {:else}
    <main class="timer">
      {#if aufgabe.trim()}<p class="aufzeile">{aufgabe}</p>{/if}
      <p class="zeit" class:aus={rest === 0}>{mmss(rest)}</p>
      <div class="balken"><div class="voll" style:width="{dauer ? (rest / dauer) * 100 : 0}%"></div></div>
      <div class="zeile wrap mitte-z">
        {#each VORGABEN as m}<button class="pille" aria-pressed={dauer === m * 60} onclick={() => { setzen(m); eigene = ''; }}>{m} min</button>{/each}
        <label class="pille eigen" class:aktiv={eigenAktiv}>
          <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" placeholder="eigene" aria-label="Eigene Minuten"
            bind:value={eigene} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); eigeneUebernehmen(); e.currentTarget.blur(); } }}
            onblur={() => { if (eigene.trim()) eigeneUebernehmen(); }} />
          min
        </label>
      </div>
      <div class="zeile mitte-z">
        <button class="knopf haupt gross" onclick={startStopp}>{laeuft ? 'Pause' : rest === 0 || rest === dauer ? 'Start' : 'Weiter'}</button>
        <button class="knopf leise" onclick={() => setzen(dauer / 60)}>Zurück</button>
      </div>
      {#if phasen.length}
        <div class="zeile wrap mitte-z"><span class="klein leise">Phase</span>
          {#each phasen as p, i}<button class="pille" aria-pressed={aufgabe === p.titel && dauer === p.min * 60} onclick={() => phaseZeigen(i)}>{p.titel} · {p.min} min</button>{/each}
        </div>
      {/if}
    </main>
  {/if}
  {#if beendet}<div class="endehg"><TafelEnde {zu} {vorTitel} kursName={kurs?.name} weiter={() => (beendet = false)} /></div>{/if}
</div>

<style>
  .pdfhuelle { flex: 1; min-height: 0; display: flex; gap: 16px; }
  .daneben { flex: 0 0 clamp(240px, 22vw, 420px); display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 14px; padding: 12px 0; min-width: 0; }
  .daneben .balken { width: 100%; }
  .dan-zeit { font-size: clamp(64px, 8vw, 160px); font-weight: 800; margin: 0; font-variant-numeric: tabular-nums; line-height: 1; }
  .dan-zeit.aus { color: var(--leo-warnung); }
  .dan-aufgabe { font-size: clamp(18px, 1.8vw, 32px); font-weight: 700; margin: 0; text-align: center; white-space: pre-line; overflow-wrap: anywhere; max-height: 40vh; overflow: auto; }
  @media (max-width: 900px) { .pdfhuelle { flex-direction: column; } .daneben { flex: none; } }
  .pdfhuelle[hidden] { display: none; }
  .endehg { position: fixed; inset: 0; z-index: 5; background: var(--leo-papier); display: flex; padding: 16px 24px; overflow: auto; }
  .beamer { visibility: visible; pointer-events: auto; } /* bleibt sichtbar, auch wenn das schwebende Werkzeugfenster der Live-Stunde zu ist (E175) */
  .beamer { position: fixed; inset: 0; z-index: 60; background: var(--leo-papier); display: flex; flex-direction: column; padding: 16px 24px; overflow: auto; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  header b { font-size: 18px; }
  .umschalter { display: inline-flex; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-pill); overflow: hidden; }
  .umschalter button { border: 0; background: var(--leo-karte); padding: 0 16px; min-height: 40px; color: var(--leo-leise); }
  .umschalter button { white-space: nowrap; }
  @media (max-width: 520px) { .beamer { padding: 12px 16px; } .umschalter { max-width: 100%; overflow-x: auto; } .umschalter button { padding: 0 11px; } }
  .umschalter button[aria-pressed='true'] { background: var(--leo-akzent); color: var(--leo-auf-akzent); font-weight: 600; }
  main { flex: 1; display: flex; align-items: center; justify-content: center; gap: 32px; flex-wrap: wrap; padding: 16px 0; }
  .leer { font-size: 28px; color: var(--leo-leise); }
  .radbox { position: relative; width: min(70vh, 90vw); aspect-ratio: 1; }
  .rad { width: 100%; height: 100%; }
  .rad:not(.dreht) { transition: none; }
  .rad.dreht { transition: transform 3.2s cubic-bezier(.17, .67, .2, 1); }
  .rad text { fill: var(--leo-tinte); font-weight: 600; }
  .s0 { fill: var(--leo-akzent-hell); stroke: var(--leo-karte); stroke-width: 2; }
  .s1 { fill: var(--leo-karte); stroke: var(--leo-linie); stroke-width: 2; }
  .mitte { fill: var(--leo-akzent); }
  .zeiger { position: absolute; top: -6px; left: 50%; transform: translateX(-50%); width: 0; height: 0; border-left: 16px solid transparent; border-right: 16px solid transparent; border-top: 30px solid var(--leo-akzent); z-index: 1; }
  .ergebnis { display: flex; flex-direction: column; align-items: center; gap: 16px; min-width: 260px; }
  .name { font-size: clamp(40px, 7vw, 96px); font-weight: 800; margin: 0; min-height: 1.2em; text-align: center; }
  .gross { min-height: 56px; padding: 0 36px; font-size: 20px; }
  .gruppen { flex-direction: column; }
  .graster { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; width: 100%; }
  .gk { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-xl); padding: 16px 20px; }
  .gk h3 { margin: 0 0 8px; color: var(--leo-akzent); font-size: 20px; }
  .gk p { margin: 4px 0; font-size: clamp(20px, 2.4vw, 30px); font-weight: 600; }
  .timer { flex-direction: column; gap: 24px; }
  .zeit { font-size: clamp(96px, 22vw, 280px); font-weight: 800; margin: 0; font-variant-numeric: tabular-nums; line-height: 1; }
  .zeit.aus { color: var(--leo-warnung); }
  .balken { width: min(900px, 90%); height: 16px; border-radius: 99px; background: var(--leo-taste); overflow: hidden; }
  .voll { height: 100%; background: var(--leo-akzent); transition: width .25s linear; }
  .mitte-z { justify-content: center; }
  .wrap { flex-wrap: wrap; }
  .klausur { flex-direction: column; gap: 20px; }
  .uhr { font-size: clamp(80px, 18vw, 220px); font-weight: 800; margin: 0; font-variant-numeric: tabular-nums; line-height: 1; }
  .rest { display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .rest span { font-size: clamp(18px, 2.2vw, 28px); }
  .rest b { font-size: clamp(48px, 9vw, 120px); font-weight: 800; color: var(--leo-akzent); font-variant-numeric: tabular-nums; line-height: 1.05; }
  .rest.knapp b, .rest.aus b { color: var(--leo-warnung); }
  .hinweise { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; width: min(900px, 100%); }
  .hinweise li { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-left: 6px solid var(--leo-akzent); border-radius: var(--leo-r-xl); padding: 10px 16px; font-size: clamp(18px, 2.6vw, 32px); font-weight: 600; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .weg { border: 0; background: transparent; color: var(--leo-leise); font-size: 28px; min-width: 44px; min-height: 44px; cursor: pointer; }
  .einrichten { width: min(900px, 100%); display: flex; flex-direction: column; gap: 12px; padding: 16px; }
  .einrichten form { gap: 8px; }
  .einrichten form input { flex: 1; min-width: 0; }
  .bearb { justify-content: flex-start; gap: 14px; }
  .bearb .uhr { font-size: clamp(56px, 10vw, 120px); }
  .bearb .rest b { font-size: clamp(36px, 5vw, 64px); }
  .bearb .hinweise li { font-size: clamp(16px, 1.8vw, 22px); }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
  .aufgabe { flex-direction: column; gap: 24px; }
  .auftext { font-size: clamp(32px, 5.2vw, 84px); font-weight: 700; line-height: 1.25; margin: 0; max-width: 1400px; text-align: center; white-space: pre-line; overflow-wrap: break-word; }
  .aufgabe.bearb { justify-content: flex-start; }
  .aufgabe textarea { font-size: 20px; width: 100%; resize: vertical; }
  .aufzeile { font-size: clamp(22px, 3vw, 44px); font-weight: 700; margin: 0; text-align: center; max-width: 1200px; white-space: pre-line; }
  .minitimer { display: flex; flex-direction: column; align-items: center; gap: 8px; border: 0; background: none; cursor: pointer; color: inherit; }
  .minitimer b { font-size: clamp(48px, 8vw, 120px); font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1; }
  .minitimer b.aus { color: var(--leo-warnung); }
  .minitimer .balken { width: min(600px, 80vw); height: 10px; border-radius: 99px; background: var(--leo-taste); overflow: hidden; display: block; }
  .minitimer .voll { display: block; }
  .exit { gap: 40px; }
  .qrbox { background: #fff; border-radius: var(--leo-r-xl); padding: 8px; }
  .qrbox :global(svg) { width: min(62vh, 80vw); height: auto; }
  .exittext { display: flex; flex-direction: column; gap: 10px; max-width: 520px; }
  .exittext p { margin: 0; }
  .exitkopf { font-size: clamp(32px, 4vw, 56px); font-weight: 800; }
  .exittext .leise { font-size: clamp(16px, 1.8vw, 22px); }
  .exitfrage { font-size: clamp(18px, 2vw, 26px); font-weight: 600; border-left: 5px solid var(--leo-akzent); padding-left: 12px; }
  .exitzahl { font-size: clamp(20px, 2.2vw, 28px); margin-top: 8px !important; }
  .exitzahl b { font-size: 1.6em; color: var(--leo-akzent); }
  .adresse { word-break: break-all; }
  .eigen { padding: 0 12px 0 6px; cursor: text; }
  .eigen:focus-within, .eigen.aktiv { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .eigen input { width: 3.4em; min-height: 26px; border: 0; background: transparent; font: inherit; color: var(--leo-tinte); text-align: right; padding: 0; }
  .eigen input:focus { outline: none; }
  .eigen input::placeholder { color: var(--leo-leise); }
</style>
