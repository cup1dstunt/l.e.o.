<script lang="ts">
  import { geraeteKey } from '$lib/edition';
  // Tafel-Ansicht (früher Beamer-Ansicht; P6, PF25, E78, E164) für die interaktive Tafel: Aufgabe, PDF (E171), Timer,
  // Namenziehen als Rad, Gruppen, Klausur-Uhr und Erinnerung (E139, E183). Nie Noten, Bewertungen, Notizen oder Fehlzeiten.
  // Timer, Stoppuhr, Klausur-Uhr und Erinnerung folgen seit E183 Konstantins Leo’clock (Repo leo-tafeluhr).
  // Beenden führt auf eine Auswahl ohne Daten (E176, ersetzt E171 „immer Heute“): Der Bildschirm wird gespiegelt,
  // Notenbuch oder Mündlich dürfen danach nicht ungefragt erscheinen.
  import { einpassen } from './einpassen';
  import { onMount, untrack } from 'svelte';
  import { kurznameIn } from '$lib/hilfen';
  import { app, speichern } from '$lib/speicher.svelte';
  import { sitzung } from '$lib/sitzung.svelte';
  import type { Kurs, Lernstoff, Material, Schueler } from '$lib/typen';
  import type { Phase } from '$lib/ablauf';
  import { istAn } from '$lib/module';
  import { exitLink, exitOffen } from '$lib/interaktiv';
  import QrCode from './QrCode.svelte';
  import TafelLinks from './TafelLinks.svelte';
  import MethodeTafel from './MethodeTafel.svelte';
  import MitTafel from './MitTafel.svelte';
  import { folgeWeiter, letzteFrage } from '$lib/mitlauf.svelte';
  import PdfTafel from './PdfTafel.svelte';
  import TafelEnde from './TafelEnde.svelte';
  import TafelKlausur from './TafelKlausur.svelte';
  import TafelErinnerung from './TafelErinnerung.svelte';
  import ErinnerungAlarm from './ErinnerungAlarm.svelte';
  import { TIMER_VORGABEN as VORGABEN, TIMER_PLUS, timerPlus, balkenProzent, knapp, mmss, stoppText, dreiklang, tonVorbereiten } from '$lib/tafeluhr';

  // Zufall und Gruppen nur, wenn das Modul „Zufall und Gruppen“ an ist (dann kommen ziehen/neuBilden mit).
  // `phase`: Die Tafel wurde aus der Ablaufleiste geöffnet, Timer läuft mit dem Rest dieser Phase (E164).
  // `start`: mit diesem Reiter öffnen (Methode oder Exit-Ticket aus dem Modul Interaktiv, E167).
  // Ohne `kurs` (Tafel aus der Navigation ohne laufende Stunde, E171): nur Aufgabe, PDF, Timer und Klausur-Uhr.
  // `material`: Dateiablage der Stunde, ihre PDFs stehen im Reiter PDF zur Auswahl; `datum` merkt sie als gezeigt.
  // `zu`: Tafel liegt über einer Seite (Live-Stunde); „Zurück“ im Auswahlscreen legt sie nur frei, ihr Zustand bleibt.
  let { startAufgabe, kurs, anwesend = [], gruppen = [], aktuell, ziehen, neuBilden, lernstoff, phasen = [], phase, start, material = [], datum, zu, kurzVon }: {
    startAufgabe?: string; kurs?: Kurs; anwesend?: Schueler[]; gruppen?: string[][]; aktuell?: string;
    ziehen?: () => string | undefined; neuBilden?: () => void;
    lernstoff?: Lernstoff; phasen?: Phase[]; phase?: { i: number; rest: number }; start?: 'methode' | 'exit' | 'pdf' | 'mitmachen' | 'timer' | 'aufgabe' | 'zufall' | 'gruppen' | 'klausur';
    material?: Material[]; datum?: string; zu?: () => void;
    kurzVon?: (id: string) => string; // ohne Klasse (E263): Namen kommen aus der eingefügten Liste
  } = $props();
  const vorTitel = typeof document !== 'undefined' ? document.title : '';
  let beendet = $state(false);
  function schliessen() { beendet = true; }
  const mitZufall = untrack(() => !!ziehen);
  const d = app.d!;
  const kurzname = $derived(kurznameIn(d.schueler.filter((x) => kurs?.schueler.includes(x.id)), d.einstellungen.kurzname)); // eindeutig bei gleichen Namen (B4)
  const kn = (id: string) => { if (kurzVon) return kurzVon(id); const s = d.schueler.find((x) => x.id === id); return s ? kurzname(s) : '?'; };

  let reiter = $state<'aufgabe' | 'pdf' | 'zufall' | 'gruppen' | 'timer' | 'klausur' | 'erinnerung' | 'methode' | 'exit' | 'mitmachen' | 'links'>(untrack(() => (start ?? (phase ? 'aufgabe' : mitZufall ? 'zufall' : 'aufgabe'))));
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
  let pdfBreit = $state(false); // PDF in „Breite“ oder vergrößert: dann schwebt der Timer halb durchsichtig über dem PDF (E183)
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

  // ---- Timer (E183: wie Leo’clock) ----
  // +1/+2/+3/+5 min verlängern, der Balken füllt sich mit der Zeit, in den letzten 30 Sekunden pulsieren Balken und Zeit,
  // am Ende ein sanfter Dreiklang statt drei Pieptönen.
  let dauer = $state(5 * 60);
  let rest = $state(5 * 60);
  let laeuft = $state(false);
  let tick: ReturnType<typeof setInterval> | undefined;
  let ende = 0;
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
  function laufenLassen() {
    clearInterval(tick);
    ende = Date.now() + rest * 1000;
    tick = setInterval(() => {
      rest = Math.max(0, Math.round((ende - Date.now()) / 1000));
      if (rest === 0) { laeuft = false; clearInterval(tick); dreiklang(); }
    }, 250);
  }
  function startStopp() {
    if (laeuft) { laeuft = false; clearInterval(tick); return; }
    if (rest <= 0) rest = dauer;
    laeuft = true;
    tonVorbereiten(); // Safari/iPad spielt den Ton am Ende nur, wenn er beim Tippen vorbereitet wurde
    laufenLassen();
  }
  /** +x min: verlängert den laufenden oder angehaltenen Timer; war er schon bei 0, steht danach ein neuer bereit. */
  function plus(m: number) {
    const r = timerPlus(dauer, rest, m);
    dauer = r.dauer; rest = r.rest; eigene = '';
    if (laeuft) laufenLassen();
  }
  const startText = $derived(laeuft ? 'Pause' : rest === 0 || rest === dauer ? 'Start' : 'Weiter');
  const voll = $derived(balkenProzent(dauer, rest));
  const puls = $derived(knapp(laeuft, rest));

  // ---- Stoppuhr (E183, aus Leo’clock) ----
  let swStart = $state(0); // ms, wenn sie läuft
  let swBasis = $state(0); // bisher gestoppte ms
  let runden = $state<number[]>([]); // Gesamtzeit je Runde
  let swJetzt = $state(Date.now());
  $effect(() => { if (!swStart) return; const t = setInterval(() => (swJetzt = Date.now()), 100); return () => clearInterval(t); });
  const swZeit = $derived(swBasis + (swStart ? swJetzt - swStart : 0));
  function swStartStopp() { if (swStart) { swBasis += Date.now() - swStart; swStart = 0; } else { swStart = swJetzt = Date.now(); } }
  let stoppuhr = $state(false); // Reiter Timer zeigt die Stoppuhr

  // ---- Schwebender Timer über dem PDF (E183) ----
  // Position (Anteil der Fläche), Durchsichtigkeit (5 Stufen wie Leo’clock) und Größe bleiben auf diesem Gerät.
  const DURCH = [1, 0.85, 0.7, 0.55, 0.4];
  let schwebe = $state(untrack(() => { try { return { x: 0.98, y: 0.02, d: 1, g: 1, ...JSON.parse(localStorage.getItem(geraeteKey('leo-tafel-schwebe')) ?? '{}') }; } catch { return { x: 0.98, y: 0.02, d: 1, g: 1 }; } }));
  function schwebeMerken() { try { localStorage.setItem(geraeteKey('leo-tafel-schwebe'), JSON.stringify(schwebe)); } catch { /* egal */ } }
  let huelle = $state<HTMLDivElement>();
  let schwebeEl = $state<HTMLElement>();
  let zieht: { dx: number; dy: number } | undefined;
  function ziehStart(e: PointerEvent) {
    if (!schwebeEl) return;
    const r = schwebeEl.getBoundingClientRect();
    zieht = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  function zieheSchwebe(e: PointerEvent) {
    if (!zieht || !huelle || !schwebeEl) return;
    const h = huelle.getBoundingClientRect(), b = schwebeEl.offsetWidth, ho = schwebeEl.offsetHeight;
    const frei = { x: Math.max(1, h.width - b), y: Math.max(1, h.height - ho) };
    schwebe.x = Math.min(1, Math.max(0, (e.clientX - zieht.dx - h.left) / frei.x));
    schwebe.y = Math.min(1, Math.max(0, (e.clientY - zieht.dy - h.top) / frei.y));
  }
  function ziehEnde() { if (zieht) { zieht = undefined; schwebeMerken(); } }

  // ---- Aufgabe (E164) ----
  // Groß für die Klasse. Gespeichert am Lernstoff des Tages, damit sie nach dem Schließen bleibt.
  let aufgabe = $state(untrack(() => startAufgabe ?? lernstoff?.tafel ?? ''));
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

  // ---- Klausur-Uhr (E139, seit E183 in drei Schritten: TafelKlausur.svelte) ----
  let klausurWach = $state(false);
  // Während Timer oder Klausur laufen: keine Sperre nach Inaktivität und, wo möglich, kein dunkler Bildschirm (E139).
  const wach = $derived(laeuft || !!swStart || (reiter === 'klausur' && klausurWach));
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
      <button aria-pressed={reiter === 'erinnerung'} onclick={() => (reiter = 'erinnerung')}>Erinnerung</button>
      {#if d.einstellungen.schulLinks?.some((l) => !l.url.startsWith('mailto:'))}<button aria-pressed={reiter === 'links'} onclick={() => (reiter = 'links')}>Links</button>{/if}
    </div>
    <button class="knopf leise" onclick={schliessen} title="Tafel beenden und auswählen, wohin es weitergeht">Beenden</button>
  </header>

  <!-- PDF bleibt geladen, wenn man kurz zum Timer wechselt (E171) -->
  {#if pdfBesucht}
    <div class="pdfhuelle" class:schwebt={timerDaneben && pdfBreit} hidden={reiter !== 'pdf'} bind:this={huelle}>
      <PdfTafel {material} {datum} aktiv={reiter === 'pdf'} bind:timerDaneben bind:breit={pdfBreit} />
      {#if timerDaneben && pdfBreit}
        <!-- Über dem PDF (Breite/Zoom, E183): halb durchsichtig, verschiebbar am Griff, Durchsichtigkeit in 5 Stufen -->
        <aside class="schwebe" class:gross={schwebe.g === 2} bind:this={schwebeEl} aria-label="Timer über dem PDF"
          style:left="calc({schwebe.x} * (100% - var(--sb)))" style:top="calc({schwebe.y} * (100% - var(--sh)))" style:opacity={DURCH[schwebe.d] ?? 0.85}>
          <div class="sw-leiste">
            <button class="griff" aria-label="Timer verschieben" title="Zum Verschieben ziehen" onpointerdown={ziehStart} onpointermove={zieheSchwebe} onpointerup={ziehEnde} onpointercancel={ziehEnde}>
              <svg viewBox="0 0 12 18" width="12" height="18" aria-hidden="true"><g fill="currentColor"><circle cx="3" cy="3" r="1.6"/><circle cx="9" cy="3" r="1.6"/><circle cx="3" cy="9" r="1.6"/><circle cx="9" cy="9" r="1.6"/><circle cx="3" cy="15" r="1.6"/><circle cx="9" cy="15" r="1.6"/></g></svg>
            </button>
            {#if aufgabe.trim()}<span class="sw-aufgabe" title={aufgabe}>{aufgabe}</span>{:else}<span class="sw-aufgabe"></span>{/if}
            <button class="sw-mini" title="Durchsichtiger (5 Stufen)" aria-label="Durchsichtigkeit ändern" onclick={() => { schwebe.d = (schwebe.d + 1) % DURCH.length; schwebeMerken(); }}>
              <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10 2.5a7.5 7.5 0 0 1 0 15z" fill="currentColor"/></svg>
            </button>
            <button class="sw-mini" title={schwebe.g === 2 ? 'Kleiner' : 'Größer'} aria-label={schwebe.g === 2 ? 'Timer kleiner' : 'Timer größer'} onclick={() => { schwebe.g = schwebe.g === 2 ? 1 : 2; schwebeMerken(); }}>
              <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{#if schwebe.g === 2}<path d="M8 3v5H3M12 17v-5h5"/>{:else}<path d="M3 8V3h5M17 12v5h-5"/>{/if}</svg>
            </button>
            <button class="sw-mini" title="Timer ausblenden" aria-label="Timer ausblenden" onclick={() => (timerDaneben = false)}>×</button>
          </div>
          <p class="sw-zeit" class:aus={rest === 0} class:puls-zeit={puls}>{mmss(rest)}</p>
          <div class="balken"><div class="voll" class:puls class:fertig={rest === 0} style:width="{voll}%"></div></div>
          <div class="sw-knoepfe">
            <button class="knopf haupt" onclick={startStopp}>{startText}</button>
            {#each TIMER_PLUS.slice(0, 3) as m}<button class="pille" onclick={() => plus(m)}>+{m}′</button>{/each}
            <button class="knopf leise" onclick={() => setzen(dauer / 60)} title="Auf die volle Zeit zurück">↺</button>
          </div>
        </aside>
      {:else if timerDaneben}
        <!-- Neben dem PDF (16:9-Tafeln haben rechts Platz): derselbe Timer wie im Reiter Timer, dazu die Aufgabe -->
        <aside class="daneben" aria-label="Timer neben dem PDF">
          {#if aufgabe.trim()}<p class="dan-aufgabe">{aufgabe}</p>{/if}
          <p class="dan-zeit" class:aus={rest === 0} class:puls-zeit={puls}>{mmss(rest)}</p>
          <div class="balken"><div class="voll" class:puls class:fertig={rest === 0} style:width="{voll}%"></div></div>
          <div class="zeile wrap mitte-z">
            {#each [1, 3, 5, 10, 15] as m}<button class="pille" aria-pressed={dauer === m * 60} onclick={() => setzen(m)}>{m}′</button>{/each}
          </div>
          <div class="zeile wrap mitte-z">
            {#each TIMER_PLUS.slice(0, 3) as m}<button class="pille" onclick={() => plus(m)}>+{m} min</button>{/each}
          </div>
          <div class="zeile mitte-z">
            <button class="knopf haupt" onclick={startStopp}>{startText}</button>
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
        <button class="minitimer" onclick={() => (reiter = 'timer')} aria-label="Zum Timer"><b class:aus={rest === 0} class:puls-zeit={puls}>{mmss(rest)}</b><span class="balken"><span class="voll" class:puls class:fertig={rest === 0} style:width="{voll}%"></span></span></button>
      {/if}
      <button class="knopf {aufgabeBearbeiten ? 'haupt' : 'leise'}" onclick={() => (aufgabeBearbeiten = !aufgabeBearbeiten)}>{aufgabeBearbeiten ? 'Fertig' : 'Bearbeiten'}</button>
    </main>
  {:else if reiter === 'methode' && methodeDa && lernstoff}
    <MethodeTafel {lernstoff} {anwesend} {kn} />
  {:else if reiter === 'mitmachen'}
    {#if mit}<MitTafel raum={mit} />
      {@const gal = letzteFrage(mit)}
      {#if gal && gal.art === 'galerie' && !gal.freigegeben}
        <!-- Q4-08: Freigabe ohne Umweg über die Karte „Mitmachen“; erst auf Knopfdruck, nie automatisch -->
        <div class="folgeleiste" aria-label="Galerie freigeben">
          <span>{gal.antworten.length} {gal.antworten.length === 1 ? 'Abgabe' : 'Abgaben'} warten auf deine Freigabe. Die Klasse sieht sie erst, wenn du sie zeigst.</span>
          <button class="knopf haupt" disabled={!gal.antworten.length} onclick={() => { gal.freigegeben = true; speichern(); }}>Galerie jetzt zeigen</button>
        </div>
      {/if}
      {#if mit.folge}
        {@const nx = mit.folge.fragen[mit.folge.pos + 1]}
        <!-- Fragenfolge (P29, E229): Als Nächstes, nur Bedienung, klein am unteren Rand -->
        <div class="folgeleiste" aria-label="Als Nächstes">
          <span>Frage {mit.folge.pos + 1} von {mit.folge.fragen.length}{nx ? ` · als Nächstes: ${nx.text.slice(0, 60)}` : ' · letzte Frage'}</span>
          {#if nx}<button class="knopf" onclick={async () => { try { await folgeWeiter(mit); } catch { /* Fehler zeigt die Karte */ } }}>Weiter</button>{/if}
        </div>
      {/if}
    {:else}<main class="exit"><p class="leer">Keine laufende Runde.</p></main>{/if}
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
  {:else if reiter === 'links'}
    <TafelLinks links={d.einstellungen.schulLinks ?? []} />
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
              <!-- Q4-14: Namen in der unteren Radhälfte stehen nicht auf dem Kopf. Für die Lage nach dem Drehen gilt schon der Zielwinkel. -->
              {@const lage = (((i * seg + seg / 2 - 90 + winkel) % 360) + 360) % 360}
              {#if lage > 90 && lage < 270}
                <text transform="rotate({i * seg + seg / 2 + 90} 200 200)" x="30" y="200" font-size={schrift} text-anchor="start" dominant-baseline="middle">{kn(id)}</text>
              {:else}
                <text transform="rotate({i * seg + seg / 2 - 90} 200 200)" x="370" y="200" font-size={schrift} text-anchor="end" dominant-baseline="middle">{kn(id)}</text>
              {/if}
            {/each}
            <circle cx="200" cy="200" r="22" class="mitte" />
          </svg>
        </div>
        <div class="ergebnis">
          <p class="name">{dreht ? '…' : gezeigt ? kn(gezeigt) : ''}</p>
          <button class="knopf haupt gross" onclick={drehen} disabled={dreht}>Drehen</button>
          <p class="leise">Leertaste dreht{kurzVon ? '' : ' · nur Anwesende'}</p>
        </div>
      {:else}<p class="leer">Niemand anwesend.</p>{/if}
    </main>
  {:else if reiter === 'gruppen'}
    <main class="gruppen">
      {#if gruppen.length}
        <div class="graster" use:einpassen>
          {#each gruppen as g, i}
            <div class="gk"><h3>Gruppe {i + 1}</h3>{#each g as id}<p>{kn(id)}</p>{/each}</div>
          {/each}
        </div>
      {:else}<p class="leer">Noch keine Gruppen.</p>{/if}
      {#if neuBilden}<button class="knopf leise" onclick={neuBilden}>Neu bilden</button>{/if}
    </main>
  {:else if reiter === 'klausur'}
    <TafelKlausur bind:wach={klausurWach} />
  {:else if reiter === 'erinnerung'}
    <TafelErinnerung />
  {:else if stoppuhr}
    <main class="timer">
      <p class="zeit stoppzeit">{stoppText(swZeit)}</p>
      <div class="zeile mitte-z">
        <button class="knopf haupt gross" onclick={swStartStopp}>{swStart ? 'Stopp' : swZeit ? 'Weiter' : 'Start'}</button>
        <button class="knopf leise gross" disabled={!swStart} onclick={() => (runden = [...runden, swZeit])}>Runde</button>
        <button class="knopf leise gross" disabled={!!swStart || !swZeit} onclick={() => { swBasis = 0; runden = []; }}>Zurücksetzen</button>
      </div>
      {#if runden.length}
        <ol class="runden">
          {#each runden.map((r, i) => ({ r, i })).reverse() as { r, i } (i)}
            <li><span class="leise">Runde {i + 1}</span><b>{stoppText(r - (i ? runden[i - 1] : 0))}</b><span class="leise">{stoppText(r)}</span></li>
          {/each}
        </ol>
      {/if}
      <button class="link" onclick={() => (stoppuhr = false)}>zum Timer</button>
    </main>
  {:else}
    <main class="timer">
      {#if aufgabe.trim()}<p class="aufzeile">{aufgabe}</p>{/if}
      <p class="zeit" class:aus={rest === 0} class:puls-zeit={puls}>{mmss(rest)}</p>
      <div class="balken"><div class="voll" class:puls class:fertig={rest === 0} style:width="{voll}%"></div></div>
      <div class="zeile wrap mitte-z">
        {#each VORGABEN as m}<button class="pille" aria-pressed={dauer === m * 60} onclick={() => { setzen(m); eigene = ''; }}>{m} min</button>{/each}
        <label class="pille eigen" class:aktiv={eigenAktiv}>
          <input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" placeholder="eigene" aria-label="Eigene Minuten"
            bind:value={eigene} onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); eigeneUebernehmen(); e.currentTarget.blur(); } }}
            onblur={() => { if (eigene.trim()) eigeneUebernehmen(); }} />
          min
        </label>
      </div>
      <div class="zeile wrap mitte-z">
        <span class="klein leise">Mehr Zeit</span>
        {#each TIMER_PLUS as m}<button class="pille" onclick={() => plus(m)}>+{m} min</button>{/each}
      </div>
      <div class="zeile mitte-z">
        <button class="knopf haupt gross" onclick={startStopp}>{startText}</button>
        <button class="knopf leise" onclick={() => setzen(dauer / 60)}>Zurück</button>
      </div>
      {#if phasen.length}
        <div class="zeile wrap mitte-z"><span class="klein leise">Phase</span>
          {#each phasen as p, i}<button class="pille" aria-pressed={aufgabe === p.titel && dauer === p.min * 60} onclick={() => phaseZeigen(i)}>{p.titel} · {p.min} min</button>{/each}
        </div>
      {/if}
      <button class="link" onclick={() => (stoppuhr = true)}>Stoppuhr{swStart ? ` (läuft: ${stoppText(swZeit, false)})` : ''}</button>
    </main>
  {/if}
  <ErinnerungAlarm nurAnzeige />
  {#if beendet}<div class="endehg"><TafelEnde {zu} {vorTitel} kursName={kurs?.name} weiter={() => (beendet = false)} /></div>{/if}
</div>

<style>
  .pdfhuelle { flex: 1; min-height: 0; display: flex; gap: 16px; position: relative; }
  /* Schwebender Timer über dem PDF (E183) */
  .schwebe { --sb: 300px; --sh: 196px; position: absolute; z-index: 4; width: var(--sb); background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-xl); box-shadow: 0 10px 30px rgba(0, 0, 0, .18); padding: 6px 12px 12px; display: flex; flex-direction: column; align-items: center; gap: 8px; transition: opacity .2s; }
  .schwebe.gross { --sb: 440px; --sh: 270px; }
  .schwebe .balken { width: 100%; height: 10px; }
  .sw-leiste { display: flex; align-items: center; gap: 4px; width: 100%; }
  .griff { border: 0; background: none; color: var(--leo-leise); min-width: 36px; min-height: 40px; cursor: grab; touch-action: none; display: inline-flex; align-items: center; justify-content: center; }
  .griff:active { cursor: grabbing; }
  .sw-aufgabe { flex: 1; min-width: 0; font-weight: 700; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .gross .sw-aufgabe { font-size: 19px; }
  .sw-mini { border: 1px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-tinte); border-radius: var(--leo-r-pill); min-width: 36px; min-height: 36px; font-size: 20px; line-height: 1; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
  .sw-zeit { font-size: 64px; font-weight: 800; margin: 0; font-variant-numeric: tabular-nums; line-height: 1; }
  .gross .sw-zeit { font-size: 104px; }
  .sw-zeit.aus { color: var(--leo-warnung); }
  .sw-knoepfe { display: flex; gap: 6px; align-items: center; justify-content: center; flex-wrap: wrap; }
  .sw-knoepfe .pille { min-height: 40px; padding: 0 10px; }
  .sw-knoepfe .knopf { min-height: 40px; }
  .daneben { flex: 0 0 clamp(240px, 22vw, 420px); display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 14px; padding: 12px 0; min-width: 0; }
  .daneben .balken { width: 100%; }
  .dan-zeit { font-size: clamp(64px, 8vw, 160px); font-weight: 800; margin: 0; font-variant-numeric: tabular-nums; line-height: 1; }
  .dan-zeit.aus { color: var(--leo-warnung); }
  .dan-aufgabe { font-size: clamp(18px, 1.8vw, 32px); font-weight: 700; margin: 0; text-align: center; white-space: pre-line; overflow-wrap: anywhere; max-height: 40vh; overflow: auto; }
  @media (max-width: 900px) { .pdfhuelle { flex-direction: column; } .daneben { flex: none; } }
  .pdfhuelle[hidden] { display: none; }
  .endehg { position: fixed; inset: 0; z-index: 5; background: var(--leo-papier); display: flex; padding: 16px 24px; overflow: auto; }
  .beamer { visibility: visible; pointer-events: auto; } /* bleibt sichtbar, auch wenn das schwebende Werkzeugfenster der Live-Stunde zu ist (E175) */
  .beamer { --tt: clamp(16px, min(1.25vw, 2.22vh), 48px); position: fixed; inset: 0; z-index: 60; background: var(--leo-papier); display: flex; flex-direction: column; padding: 16px 24px; overflow: auto; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  header b { font-size: var(--tt); }
  /* Q4-12, Tafelstandard: Bedienleiste wächst mit der Tafel mit, Tippflächen mindestens 56 px */
  header .umschalter button { font-size: calc(var(--tt) * .8); min-height: calc(var(--tt) * 2.4); padding: 0 calc(var(--tt) * .7); }
  header :global(.knopf) { font-size: calc(var(--tt) * .8); min-height: calc(var(--tt) * 2.4); }
  .ergebnis .leise { font-size: calc(var(--tt) * .8); }
  .umschalter { display: inline-flex; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-pill); overflow: hidden; }
  .umschalter button { border: 0; background: var(--leo-karte); padding: 0 16px; min-height: 40px; color: var(--leo-leise); }
  .umschalter button { white-space: nowrap; }
  @media (max-width: 520px) { .beamer { padding: 12px 16px; } .umschalter { max-width: 100%; overflow-x: auto; } .umschalter button { padding: 0 11px; } }
  .umschalter button[aria-pressed='true'] { background: var(--leo-akzent); color: var(--leo-auf-akzent); font-weight: 600; }
  main { flex: 1; display: flex; align-items: center; justify-content: center; gap: 32px; flex-wrap: wrap; padding: 16px 0; }
  /* Tafelstandard: Knöpfe der Tafel-Reiter groß genug zum Antippen */
  .timer .link, .timer :global(.pille), .timer :global(.knopf), .aufgabe :global(.pille), .aufgabe > .knopf, .gruppen :global(.knopf) { font-size: calc(var(--tt) * .8); min-height: calc(var(--tt) * 2.4); }
  .timer :global(.pille), .aufgabe :global(.pille) { padding: 0 calc(var(--tt) * .7); }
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
  .graster { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(240px * var(--gs, 1))), 1fr)); gap: 16px; width: 100%; }
  .graster:global(.eine-zeile) p { white-space: nowrap; }
  .gk { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-xl); padding: 16px 20px; }
  .gk h3 { margin: 0 0 8px; color: var(--leo-akzent); font-size: calc(20px * var(--gs, 1)); }
  .gk p { margin: 4px 0; font-size: calc(clamp(20px, 2.4vw, 30px) * var(--gs, 1)); font-weight: 600; }
  .timer { flex-direction: column; gap: 24px; }
  .zeit { font-size: clamp(96px, 22vw, 280px); font-weight: 800; margin: 0; font-variant-numeric: tabular-nums; line-height: 1; }
  .zeit.aus { color: var(--leo-warnung); }
  .balken { width: min(900px, 90%); height: 16px; border-radius: 99px; background: var(--leo-taste); overflow: hidden; }
  .voll { height: 100%; background: var(--leo-akzent); transition: width .25s linear; }
  /* Letzte 30 Sekunden: Balken und Zeit pulsieren leicht. Bei 0 ist der Balken voll und rot (E183, aus Leo’clock). */
  .voll.puls { animation: balkenPuls 1s ease-in-out infinite; }
  .voll.fertig { background: var(--leo-warnung); }
  .puls-zeit { animation: zeitPuls 1s ease-in-out infinite; }
  @keyframes balkenPuls { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }
  @keyframes zeitPuls { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.035); } }
  @media (prefers-reduced-motion: reduce) { .voll.puls, .puls-zeit { animation: none; } }
  .stoppzeit { font-size: clamp(80px, 16vw, 240px); line-height: 1.15; }
  .runden { list-style: none; margin: 0; padding: 0; width: min(720px, 100%); max-height: 30vh; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; }
  .runden li { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 8px 20px; font-size: 22px; font-variant-numeric: tabular-nums; }
  .runden li b { font-size: 30px; }
  .mitte-z { justify-content: center; }
  .wrap { flex-wrap: wrap; }
  .einrichten { width: min(900px, 100%); display: flex; flex-direction: column; gap: 12px; padding: 16px; }
  .bearb { justify-content: flex-start; gap: 14px; }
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
  .folgeleiste { position: fixed; left: 50%; bottom: 12px; transform: translateX(-50%); display: flex; gap: 12px; align-items: center; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-pill); padding: 6px 8px 6px 16px; box-shadow: var(--leo-schatten-pop); font-size: calc(var(--tt) * .7); color: var(--leo-leise); max-width: calc(100vw - 24px); z-index: 5; }
  .folgeleiste .knopf { font-size: inherit; min-height: calc(var(--tt) * 2.4); }
  /* 4K mit 100 % (oder 150 %): Die Reiter außer Mitmachen rechnen in festen Größen und werden als Ganzes vergrößert.
     Mitmachen wächst schon über --tt mit. Höhen in vh/vw wachsen mit zoom mit, darum durch --z geteilt. */
  @media (min-width: 2400px) and (min-height: 1300px) { .beamer { --z: 1.333; } }
  @media (min-width: 3400px) and (min-height: 1900px) { .beamer { --z: 2; } }
  @media (min-width: 2400px) and (min-height: 1300px) {
    .beamer :global(main:not(.mit)), .endehg { zoom: var(--z); --tt: 24px; }
    .radbox { width: min(calc(70vh / var(--z)), calc(90vw / var(--z))); }
    .qrbox :global(svg) { width: min(calc(62vh / var(--z)), calc(80vw / var(--z))); }
    .runden { max-height: calc(30vh / var(--z)); }
    .beamer :global(.analog) { width: min(calc(46vh / var(--z)), calc(80vw / var(--z))); }
    /* Timer neben und über dem PDF (E273): liegt außerhalb von main. Einzeln mitvergrößert statt mit zoom,
       damit Verschieben und Position in jedem Browser gleich rechnen. */
    .schwebe { --sb: calc(300px * var(--z)); --sh: calc(196px * var(--z)); padding: calc(6px * var(--z)) calc(12px * var(--z)) calc(12px * var(--z)); gap: calc(8px * var(--z)); }
    .schwebe.gross { --sb: calc(440px * var(--z)); --sh: calc(270px * var(--z)); }
    .schwebe .balken { height: calc(10px * var(--z)); }
    .sw-leiste, .sw-knoepfe { gap: calc(6px * var(--z)); }
    .griff { min-width: calc(36px * var(--z)); min-height: calc(40px * var(--z)); }
    .sw-mini { min-width: calc(36px * var(--z)); min-height: calc(36px * var(--z)); font-size: calc(20px * var(--z)); }
    .griff svg, .sw-mini svg { zoom: var(--z); }
    .sw-aufgabe { font-size: calc(15px * var(--z)); }
    .gross .sw-aufgabe { font-size: calc(19px * var(--z)); }
    .sw-zeit { font-size: calc(64px * var(--z)); }
    .gross .sw-zeit { font-size: calc(104px * var(--z)); }
    .sw-knoepfe :global(.pille), .sw-knoepfe :global(.knopf) { min-height: calc(40px * var(--z)); font-size: calc(15px * var(--z)); }
    .sw-knoepfe :global(.pille) { padding: 0 calc(10px * var(--z)); }
    .sw-knoepfe :global(.knopf) { padding: 0 calc(18px * var(--z)); }
    .daneben { flex-basis: clamp(calc(240px * var(--z)), 22vw, calc(420px * var(--z))); gap: calc(14px * var(--z)); }
    .dan-zeit { font-size: clamp(calc(64px * var(--z)), 8vw, calc(160px * var(--z))); }
    .dan-aufgabe { font-size: clamp(calc(18px * var(--z)), 1.8vw, calc(32px * var(--z))); }
    .daneben .balken { height: calc(16px * var(--z)); }
    .daneben .pille, .daneben .knopf, .daneben .link { min-height: calc(40px * var(--z)); font-size: calc(15px * var(--z)); }
    .daneben .pille { padding: 0 calc(12px * var(--z)); }
    .daneben .knopf { padding: 0 calc(18px * var(--z)); }
  }
</style>
