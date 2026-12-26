<script lang="ts">
  import '../app.css';
  import { page } from '$app/state';
  import { afterNavigate, beforeNavigate } from '$app/navigation';
  import { updated } from '$app/state';
  import { merkenswert, ZULETZT } from '$lib/unterricht';
  import { app, laden, sperren, lebenszeichen, abgleichPlanen, speichern, sofortSichern, nachsichern, rueckgaengig } from '$lib/speicher.svelte';
  import { sichtschutz, sichtschutzUmschalten } from '$lib/sichtschutz.svelte';
  import Hinweisleiste from '$lib/ui/Hinweisleiste.svelte';
  import Anmeldung from '$lib/ui/Anmeldung.svelte';
  import Suche from '$lib/ui/Suche.svelte';
  import Schnellnotiz from '$lib/ui/Schnellnotiz.svelte';
  import Feedback from '$lib/ui/Feedback.svelte';
  import Einrichtung from '$lib/ui/Einrichtung.svelte';
  import Tour from '$lib/ui/Tour.svelte';
  import Speicherstand from '$lib/ui/Speicherstand.svelte';
  import { istAn, modulFuerPfad, umschalten, type ModulId } from '$lib/module';
  import { leitungKlassen } from '$lib/klassenleitung';
  import { sitzung } from '$lib/sitzung.svelte';
  import { untisAutoVersuchen, untisSchluesselPruefen } from '$lib/untisauto.svelte';
  import { iservAbgleichen } from '$lib/iserv.svelte';
  import { ferienHolen } from '$lib/ferien.svelte';
  import { onMount, untrack } from 'svelte';
  // Ohne HTTPS (z. B. http://IP:8128) hat der Browser einen eigenen, getrennten Stand ohne Geräteabgleich (Bug 3.12.2026)
  const unsicher = typeof window !== 'undefined' && window.isSecureContext === false;
  import ErinnerungAlarm from '$lib/ui/ErinnerungAlarm.svelte';
  import { fremd, abmelden, abmeldeText, automatischAbmelden, loeschenUndAbmelden } from '$lib/fremd.svelte';
  import DateiLeiste from '$lib/ui/DateiLeiste.svelte';
  import Fehlerhilfe from '$lib/ui/Fehlerhilfe.svelte';
  import { fehlerMerken, meldungKuerzen } from '$lib/fehlerprotokoll';
  import { version as leoVersion } from '$lib/version';
  import { testhakenSetzen } from '$lib/testhaken';
  import { LIVE, APP_NAME, livePfad } from '$lib/edition';
  import LiveStart from '$lib/ui/LiveStart.svelte';
  import { groesseLesen, groesseAnwenden } from '$lib/groesse';
  // EF2: Programmfehler ins Gerät-Protokoll; nach einem Seitenwechsel startet die Fehlergrenze neu
  let fehlerReset: (() => void) | undefined;
  const seitenFehler = (e: unknown, reset: () => void) => { fehlerReset = reset; fehlerMerken(e, location.pathname, leoVersion); };
  import { datei, dateiModusAn, dateiPruefen, dateiSpeichern } from '$lib/dateimodus.svelte';
  // Datei-Modus (E187): vor dem Sperren bzw. Abmelden erst an die Datei erinnern (Leiste, kein Dialog)
  async function mitDateiAbmelden(speichernVorher: boolean) {
    if (speichernVorher && !(await dateiSpeichern())) return;
    datei.warnen = '';
    datei.verlassenOk = true;
    await abmelden(true);
    datei.verlassenOk = false;
  }

  let { children } = $props();
  let breite = $state(1200);

  // Entsperrt bleibt die App nur in diesem Tab und nur bis zur Sperre nach Inaktivität (E81)
  let letzteAktivitaet = Date.now();
  onMount(() => {
    groesseAnwenden(groesseLesen());
    if (LIVE) document.documentElement.dataset.live = '1'; // große Tafeln: --lz in app.css (E318)
    testhakenSetzen(); // nur im Test-Build (EF6 Zwei-Geräte-Test)
    laden();
    try { sitzung.entsperrt = sessionStorage.getItem('leo-entsperrt') === '1'; } catch {}
    const aktiv = () => (letzteAktivitaet = Date.now());
    const t = setInterval(() => {
      if (sitzung.wachHalten) letzteAktivitaet = Date.now(); // Timer/Klausur-Uhr in der Tafel-Ansicht läuft (E139)
      const min = app.d?.einstellungen.sperreMinuten ?? 15;
      if (sitzung.entsperrt && min > 0 && Date.now() - letzteAktivitaet > min * 60_000) {
        if (fremd.an) automatischAbmelden(); else sitzung.entsperrt = false; // fremder Rechner (E143): nichts zurücklassen
      }
      else if (sitzung.entsperrt && Date.now() - letzteAktivitaet < 20_000) lebenszeichen();
    }, 15_000);
    for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, aktiv);
    // Abgleich (F4): jede Minute, beim Zurückkehren in den Tab und wenn das Netz wieder da ist
    // WebUntis (WU2): dieselben Anlässe; ob ein Abruf dran ist (30 Minuten), entscheidet untisAutoVersuchen selbst
    const ab = setInterval(() => { if (sitzung.entsperrt && !document.hidden) { nachsichern(); abgleichPlanen(); if (!LIVE) { untisAutoVersuchen(); iservAbgleichen(); } dateiPruefen(); } }, 60_000);
    // Datei-Modus (E187): Steht etwas noch in keiner Datei, fragt der Browser vor dem Schließen nach (Text legt der Browser fest)
    const zu = (e: BeforeUnloadEvent) => {
      if (datei.verlassenOk || !sitzung.entsperrt || !dateiModusAn() || !dateiPruefen()) return;
      e.preventDefault();
      e.returnValue = '';
    };
    addEventListener('beforeunload', zu);
    // Geht die App in den Hintergrund (App-Wechsel, Bildschirm aus, Tab zu), wird sofort gespeichert und abgeglichen (E172):
    // nichts hängt dann an „Stunde beenden“ oder an der kurzen Wartezeit beim Tippen.
    const weg = () => { if (app.d) { sofortSichern().catch(() => {}); dateiPruefen(); } };
    const sichtbar = () => {
      if (document.hidden) return weg();
      if (sitzung.entsperrt) { abgleichPlanen(300); if (!LIVE) { untisAutoVersuchen(); iservAbgleichen(); } }
    };
    document.addEventListener('visibilitychange', sichtbar);
    addEventListener('pagehide', weg);
    // EF1: Programmteil der alten Version nicht mehr da (nach einem Update): einmal neu laden statt leerer Seite
    const ladeFehler = (e: Event) => {
      try {
        const zuletzt = Number(sessionStorage.getItem('leo-neu-geladen') ?? 0);
        if (Date.now() - zuletzt < 30_000) return; // nicht im Kreis laden; dann greift die Fehlerseite
        sessionStorage.setItem('leo-neu-geladen', String(Date.now()));
      } catch { return; }
      e.preventDefault();
      Promise.race([sofortSichern().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]).then(() => { if (unterwegs) location.href = unterwegs; else location.reload(); });
    };
    addEventListener('vite:preloadError', ladeFehler);
    const fehlerFang = (e: ErrorEvent | PromiseRejectionEvent) => { fehlerMerken('reason' in e ? e.reason : e.error ?? e.message, location.pathname, leoVersion); };
    addEventListener('error', fehlerFang);
    addEventListener('unhandledrejection', fehlerFang);
    addEventListener('online', sichtbar);
    // E214: Zugangsdaten kamen vom Konto (anderes Gerät) oder wurden übernommen: WebUntis und IServ gleich nutzen
    const zugaenge = () => { if (sitzung.entsperrt && !LIVE) { untisSchluesselPruefen().then(() => untisAutoVersuchen()).catch(() => {}); iservAbgleichen(); } };
    addEventListener('leo-zugaenge', zugaenge);
    return () => { clearInterval(t); clearInterval(ab); document.removeEventListener('visibilitychange', sichtbar); removeEventListener('pagehide', weg); removeEventListener('online', sichtbar); removeEventListener('leo-zugaenge', zugaenge); removeEventListener('beforeunload', zu); removeEventListener('error', fehlerFang); removeEventListener('vite:preloadError', ladeFehler); removeEventListener('unhandledrejection', fehlerFang); };
  });
  $effect(() => {
    try { sessionStorage.setItem('leo-entsperrt', sitzung.entsperrt ? '1' : '0'); } catch {}
    if (!sitzung.entsperrt) untrack(sperren); // verschlüsselt: Schlüssel und Daten aus dem Arbeitsspeicher
    else if (app.d && !LIVE) untrack(() => { setTimeout(untisAutoVersuchen, 1500); setTimeout(() => iservAbgleichen(), 2500); setTimeout(() => ferienHolen(), 3500); }); // beim Entsperren, wenn der Schlüssel bereitsteht
  });
  // Weitermachen (P10, E155): die zuletzt geöffnete Eingabestelle je Gerät merken, Heute bietet sie danach an.
  // Der Titel steht erst nach dem Zeichnen der Seite fest, daher kurz warten. Abmelden am fremden Rechner löscht alles mit „leo“.
  // EF1: Liegt eine neue Version auf dem Server, lädt der nächste Seitenwechsel die App ganz neu (erst sichern).
  // Sonst holt eine seit Tagen offene App Programmteile, die es nicht mehr gibt, und die Seite bleibt leer.
  let unterwegs: string | undefined; // Ziel des laufenden Seitenwechsels, falls dessen Programmteil fehlt
  beforeNavigate((nav) => {
    unterwegs = nav.to?.url && !nav.willUnload ? nav.to.url.href : undefined;
    if (!updated.current || nav.willUnload || !nav.to?.url || nav.to.url.origin !== location.origin) return;
    const ziel = nav.to.url.href;
    nav.cancel();
    Promise.race([sofortSichern().catch(() => {}), new Promise((r) => setTimeout(r, 3000))]).then(() => { location.href = ziel; });
  });
  afterNavigate(({ to }) => {
    unterwegs = undefined;
    if (fehlerReset) { const r = fehlerReset; fehlerReset = undefined; r(); }
    const pfad = to?.url.pathname ?? '';
    // Letzte Seite vor der Tafel (E176), ohne Tafel und ohne ?tafel
    if (pfad && !pfad.startsWith('/tafel') && !to?.url.searchParams.has('tafel')) {
      const ziel = pfad + (to?.url.search ?? '');
      setTimeout(() => { sitzung.vorTafel = { pfad: ziel, titel: pfad === '/' ? 'Heute' : document.title.replace(/ · L\.E\.O\.$/, '') }; }, 400);
    }
    if (!merkenswert(pfad)) return;
    setTimeout(() => {
      // ohne ?tafel: „Zurück zu …“ auf Heute soll nie wieder die Tafel-Ansicht aufmachen (E171)
      const such = new URLSearchParams(to?.url.search ?? '');
      such.delete('tafel');
      const q = such.toString();
      try { localStorage.setItem(ZULETZT, JSON.stringify({ pfad: pfad + (q ? '?' + q : ''), titel: document.title, zeit: Date.now() })); } catch { /* privat */ }
    }, 400);
  });
  function tasten(e: KeyboardEvent) {
    if (!LIVE && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && sitzung.entsperrt) {
      e.preventDefault();
      sitzung.suche = !sitzung.suche;
      return;
    }
    if (!LIVE && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && (e.code === 'KeyS' || e.key.toLowerCase() === 's') && sitzung.entsperrt) {
      e.preventDefault();
      sichtschutzUmschalten();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z' && sitzung.entsperrt) {
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      if (rueckgaengig()) e.preventDefault();
    }
  }

  $effect(() => {
    const t = app.d?.einstellungen.theme;
    if (t && t !== 'system') document.documentElement.dataset.theme = t;
    else delete document.documentElement.dataset.theme;
  });
  $effect(() => {
    if (sichtschutz.an) document.documentElement.dataset.sichtschutz = '1';
    else delete document.documentElement.dataset.sichtschutz;
    if (app.d?.einstellungen.sichtschutzMehr) document.documentElement.dataset.sichtschutzMehr = '1';
    else delete document.documentElement.dataset.sichtschutzMehr;
  });

  // Leiste neu (P28, E224): „Schüler“ ist raus (die Suche findet jeden Schüler, /schueler bleibt erreichbar),
  // dafür „Planung“ mit Woche, Klassen und Sammlung. Ist nur Interaktiv an (Semesterplanung aus), heißt der Punkt „Interaktiv“.
  // Feine Linien trennen die Gruppen: jetzt · Zeit · Arbeit · Mehr.
  const alleNav: { href: string; text: string; icon: string; modul?: ModulId; gruppe: number }[] = [
    { href: '/', text: 'Heute', icon: 'M12 7v5l3 2 M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', gruppe: 1 },
    // Tafel-Ansicht prominent (E171): öffnet die laufende Stunde mit Tafel, sonst eine Tafel ohne Klasse. Nicht in der Leiste unten am Handy.
    { href: '/tafel', text: 'Tafel', icon: 'M3 4h18v12H3z M12 16v4 M8 20h8 M7 8h6 M7 11h9', gruppe: 1 },
    { href: '/stundenplan', text: 'Stundenplan', icon: 'M4 5h16v15H4z M4 10h16 M4 15h16 M10 5v15', modul: 'stundenplan', gruppe: 2 },
    { href: '/kalender', text: 'Kalender', icon: 'M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5 M8 14h2 M14 14h2 M8 17h2', modul: 'kalender', gruppe: 2 },
    { href: '/klassen', text: 'Klassen', icon: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z', gruppe: 3 },
    { href: '/planung', text: 'Planung', icon: 'M5 4h14v17H5z M9 2v4 M15 2v4 M8 10h8 M8 14h5 M8 18h7', gruppe: 3 },
    // Klassenleitung (E179): nur, wenn man laut WebUntis oder von Hand Klassenleitung ist
    { href: '/klassenleitung', text: 'Klassen\u00adleitung', icon: 'M12 3l8 4-8 4-8-4z M6 9v5c0 2 3 3.5 6 3.5s6-1.5 6-3.5V9 M20 7v6', modul: 'klassenleitung', gruppe: 3 },
    { href: '/mehr', text: 'Mehr', icon: 'M5 12h.01 M12 12h.01 M19 12h.01', gruppe: 4 }
  ];
  // Am Handy (untere Leiste) nur Heute, Klassen, Planung, Mehr und Suche. Stundenplan und Kalender stehen dort unter Mehr.
  const UNTEN = ['/', '/klassen', '/planung', '/mehr'];
  const binLeitung = $derived(leitungKlassen(app.d?.einstellungen ?? {}).length > 0);
  const planungAn = $derived(istAn(app.d?.einstellungen, 'planung'));
  const sammlungAn = $derived(istAn(app.d?.einstellungen, 'interaktiv'));
  // Leo Live (B4, E263): eigene, kurze Leiste. Am Handy passen alle außer der Tafel hinein.
  const liveNav: typeof alleNav = [
    { href: '/', text: 'Start', icon: 'M4 11l8-7 8 7 M6 9v11h12V9', gruppe: 1 },
    { href: '/planung?reiter=interaktiv', text: 'Sammlung', icon: 'M5 4h14v17H5z M9 2v4 M15 2v4 M8 10h8 M8 14h5 M8 18h7', gruppe: 2 },
    { href: '/methoden', text: 'Methoden', icon: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z', gruppe: 2 },
    { href: '/gruppen', text: 'Gruppen', icon: 'M8 8a3 3 0 1 0 0 .1 M17 9a2.5 2.5 0 1 0 0 .1 M3 20c1-4 9-4 10 0 M14 19c.5-3 6-3 7 0', gruppe: 2 },
    { href: '/tafel', text: 'Tafel', icon: 'M3 4h18v12H3z M12 16v4 M8 20h8 M7 8h6 M7 11h9', gruppe: 3 },
    { href: '/mehr', text: 'Mehr', icon: 'M5 12h.01 M12 12h.01 M19 12h.01', gruppe: 4 }
  ];
  const nav = $derived(LIVE ? liveNav.filter((n) => lage !== 'unten' || n.href !== '/tafel') : alleNav
    .filter((n) => (!n.modul || istAn(app.d?.einstellungen, n.modul)) && (n.href !== '/klassenleitung' || binLeitung) && (n.href !== '/planung' || planungAn || sammlungAn) && (lage !== 'unten' || UNTEN.includes(n.href)))
    .map((n) => (n.href === '/planung' && !planungAn ? { ...n, text: 'Interaktiv', href: '/planung?reiter=interaktiv' } : n)));
  // Seite eines ausgeschalteten Moduls (z. B. alter Link): Hinweis statt leerer Seite
  const gesperrt = $derived.by(() => {
    const m = modulFuerPfad(page.url.pathname);
    return m && !istAn(app.d?.einstellungen, m.id) ? m : undefined;
  });
  function modulEinschalten(id: ModulId) {
    const e = app.d!.einstellungen;
    e.module = umschalten(e, id, true);
    speichern();
  }
  const aktiv = (href: string) =>
    // CL-03: Eine Stunde, die aus dem Stundenplan geöffnet wurde, bleibt beim Stundenplan
    LIVE && href === '/' ? page.url.pathname === '/' || page.url.pathname === '/schnellstart'
    : href === '/' ? page.url.pathname === '/' || (page.url.pathname.startsWith('/stunde/') && page.url.searchParams.get('von') !== 'plan')
    : href === '/stundenplan' ? page.url.pathname.startsWith(href) || (page.url.pathname.startsWith('/stunde/') && page.url.searchParams.get('von') === 'plan')
    // „klassen“ nur als ganzes Wort: /klassenleitung hat einen eigenen Leistenpunkt (E186)
    : href === '/klassen' ? /^\/(klassen|kurs|sitzplan|auswertung|ewh|import|halbjahr|schueler)(\/|$)/.test(page.url.pathname)
    : href.startsWith('/planung') ? /^\/(planung|interaktiv)(\/|$)/.test(page.url.pathname)
    : href === '/mehr' ? /^\/mehr/.test(page.url.pathname)
    : page.url.pathname.startsWith(href);
  const lage = $derived(breite < 720 ? 'unten' : (app.d?.einstellungen.navigation ?? 'links'));
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
</script>

<svelte:window bind:innerWidth={breite} onkeydown={tasten} />

{#if !app.bereit}
  <div class="laden">{APP_NAME} lädt …</div>
{:else if !sitzung.entsperrt || !app.d}
  <Anmeldung bind:entsperrt={sitzung.entsperrt} />
{:else if app.d.einstellungen.eingerichtet === false && !LIVE}
  <Einrichtung />
  <Hinweisleiste />
{:else}
  <div class="rahmen {lage}" style:--unten={lage === 'unten' ? '64px' : '0px'}>
    <a class="sprung" href="#hauptinhalt">Zum Inhalt springen</a>
    <nav aria-label="Hauptnavigation">
      {#if lage !== 'unten'}<a class="logo" href="/" aria-label="{APP_NAME} Startseite"><img src={LIVE ? '/live/icon.svg' : '/icon.svg'} alt="" width="36" height="36" /></a>{/if}
      {#each nav as n, i}
        {#if lage !== 'unten' && i > 0 && nav[i - 1].gruppe !== n.gruppe}<span class="trenn" aria-hidden="true"></span>{/if}
        <a href={n.href} class:aktiv={aktiv(n.href)} aria-current={aktiv(n.href) ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width={n.text === 'Mehr' ? 3 : 1.8} stroke-linecap="round" stroke-linejoin="round"><path d={n.icon} /></svg>
          <span>{n.text}</span>
        </a>
      {/each}
      {#if !LIVE}
 <button class="navknopf" onclick={() => (sitzung.suche = true)} aria-label="Suchen ({mac ? '⌘K' : 'Strg+K'})">
   <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
   <span>Suche</span>
   {#if lage !== 'unten'}<kbd class="taste">{mac ? '⌘K' : 'Strg+K'}</kbd>{/if}
 </button>
      {/if}
      {#if lage !== 'unten'}
        {#if !LIVE}
        <button class="navknopf sichtschutz-knopf" class:aktiv={sichtschutz.an} aria-pressed={sichtschutz.an} onclick={() => sichtschutzUmschalten()} aria-label={sichtschutz.an ? 'Sichtschutz ausschalten (Alt+S)' : 'Sichtschutz einschalten (Alt+S)'} title="Sichtschutz (Alt+S)">
          {#if sichtschutz.an}
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
          {:else}
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
          {/if}
          <span>{sichtschutz.an ? 'Verdeckt' : 'Sichtschutz'}</span>
        </button>
        {:else}<span class="luecke"></span>{/if}
        <button class="navknopf sperre" onclick={() => abmelden()} aria-label={fremd.an ? 'Abmelden und alles von diesem Gerät löschen' : 'Sperren'}>
          {#if fremd.an}
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h5v16h-5 M10 8l-4 4 4 4 M6 12h10" /></svg>
          {:else}
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          {/if}
          <span>{abmeldeText()}</span>
        </button>
        <Speicherstand />
      {/if}
    </nav>
    {#if lage === 'unten'}<Speicherstand art="schwebend" />{/if}
    <main id="hauptinhalt" tabindex="-1">
      {#if app.fehler}<div class="fehler">{app.fehler}</div>{/if}
      <DateiLeiste />
      {#if unsicher}<div class="unsicher klein">Diese Adresse ist ohne HTTPS. Hier hat L.E.O. einen eigenen, getrennten Stand und gleicht nicht mit deinen anderen Geräten ab, Stundenplan und Noten können veraltet sein. Öffne L.E.O. über deine HTTPS-Adresse.</div>{/if}
      {#if LIVE && !livePfad(page.url.pathname)}
        <section class="karte aus">
          <h1>Nicht Teil von Leo Live</h1>
          <p>Diese Seite gehört zum vollen L.E.O.</p>
          <div class="zeile"><a class="knopf haupt" href="/">Zur Startseite</a></div>
        </section>
      {:else if gesperrt}
        <section class="karte aus">
          <h1>{gesperrt.name} ist ausgeschaltet</h1>
          <p>{gesperrt.text}</p>
          <p class="leise">Deine Daten dazu sind noch da. Einschalten holt alles zurück.</p>
          <div class="zeile"><button class="knopf haupt" onclick={() => modulEinschalten(gesperrt.id)}>Einschalten</button><a class="knopf leise" href="/mehr#module">Alle Module</a></div>
        </section>
      {:else}
        <!-- EF2: Fehler in einer Seite legen nicht die ganze App lahm; Leiste und Navigation bleiben bedienbar -->
        <svelte:boundary onerror={seitenFehler}>
          {#if LIVE && page.url.pathname === '/'}<LiveStart />{:else}{@render children()}{/if}
          {#snippet failed(fehler, reset)}
            <Fehlerhilfe meldung={meldungKuerzen(fehler)} nochmal={reset} />
          {/snippet}
        </svelte:boundary>
      {/if}
    </main>
    <Hinweisleiste />
    {#if !LIVE}<Schnellnotiz {breite} />{/if}
    <Feedback />
  </div>
  {#if !LIVE}
    <Suche bind:offen={sitzung.suche} />
    <Tour />
  {/if}
  <ErinnerungAlarm />
  {#if datei.warnen}
    <!-- Datei-Modus (E187): Änderungen stehen noch in keiner Datei. Leiste statt Dialog. -->
    <div class="karte abmeldeleiste" role="status">
      <p><b>Noch nicht in der Datei.</b> Deine letzten Änderungen stehen noch auf keinem USB-Stick. Zu Hause fehlen sie sonst.</p>
      <div class="zeile">
        <button class="knopf haupt" onclick={() => mitDateiAbmelden(true)}>Datei speichern, dann {abmeldeText().toLowerCase()}</button>
        <button class="knopf leise" onclick={() => mitDateiAbmelden(false)}>Ohne Datei {abmeldeText().toLowerCase()}</button>
        <button class="knopf leise" onclick={() => (datei.warnen = '')}>Abbrechen</button>
      </div>
    </div>
  {/if}
  {#if fremd.warten}
    <!-- Fremder Rechner (E143): Abmelden wartet, weil noch nicht alles auf dem Server ist. Kein Dialog, eine Leiste. -->
    <div class="karte abmeldeleiste" role="status">
      <p><b>Noch nicht abgemeldet.</b> {fremd.warten === 1 ? 'Eine Änderung ist' : `${fremd.warten} Änderungen sind`} noch nicht auf dem Server (offline?). Löschen würde {fremd.warten === 1 ? 'sie' : 'sie'} verlieren.</p>
      <div class="zeile">
        <button class="knopf haupt" disabled={fremd.laeuft} onclick={() => loeschenUndAbmelden(false)}>Nochmal senden</button>
        <button class="knopf leise warn" disabled={fremd.laeuft} onclick={() => loeschenUndAbmelden(true)}>Trotzdem löschen</button>
        <button class="knopf leise" onclick={() => (fremd.warten = 0)}>Abbrechen</button>
      </div>
    </div>
  {/if}
{/if}

<style>
  .unsicher { margin: 0 0 12px; padding: 10px 14px; border: 1px solid var(--leo-warnung); border-radius: var(--leo-r-m); background: var(--leo-warnung-hell); color: var(--leo-tinte); }
  .laden { display: grid; place-items: center; height: 100dvh; color: var(--leo-leise); }
  .rahmen { display: flex; min-height: 100dvh; }
  .rahmen.rechts { flex-direction: row-reverse; }
  .sprung { position: fixed; top: 8px; left: 8px; z-index: 1000; background: var(--leo-karte); padding: 12px; }
  .sprung:not(:focus) { transform: translateY(-160%); }
  nav { width: 92px; flex: none; background: var(--leo-karte); border-right: 1px solid var(--leo-linie); display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 14px 0; position: sticky; top: 0; height: calc(100dvh / var(--lz, 1)); zoom: var(--lz, 1); z-index: 20; }
  .rechts nav { border-right: 0; border-left: 1px solid var(--leo-linie); }
  .logo { margin-bottom: 14px; }
  nav a:not(.logo):not(.status) { width: 76px; padding: 10px 0 8px; border-radius: var(--leo-r-l); display: flex; flex-direction: column; align-items: center; gap: 4px; color: var(--leo-leise); text-decoration: none; font-size: 13px; }
  /* Zweizeilige Beschriftung (Klassen-/leitung) mittig wie die einzeiligen, nicht linksbündig (E186) */
  nav a span, .navknopf span { text-align: center; line-height: 1.2; }
  .trenn { width: 52px; height: 1px; background: var(--leo-linie); margin: 2px 0; flex: none; }
  nav a.aktiv, .navknopf.aktiv { background: var(--leo-akzent-hell); color: var(--leo-akzent); font-weight: 650; }
  .navknopf { width: 76px; padding: 10px 0 8px; border-radius: var(--leo-r-l); display: flex; flex-direction: column; align-items: center; gap: 4px; color: var(--leo-leise); background: none; border: 0; font-size: 13px; }
  .sichtschutz-knopf, .luecke { margin-top: auto; }
  .unten .navknopf { width: auto; flex: 1; border-radius: 0; padding: 8px 0; }
  main { flex: 1; min-width: 0; }
  /* Tafel-Ansichten (role=dialog) vergrößern sich selbst */
  main > :global(:not([role='dialog'])) { zoom: var(--lz, 1); }
  main > :global([role='dialog']) { --lz: 1; }
  .unten { flex-direction: column; }
  .unten nav { order: 2; position: fixed; bottom: 0; left: 0; right: 0; top: auto; width: auto; height: calc(64px + env(safe-area-inset-bottom)); padding: 0 0 env(safe-area-inset-bottom); flex-direction: row; justify-content: space-around; border-right: 0; border-top: 1px solid var(--leo-linie); }
  .unten nav a:not(.logo):not(.status) { width: auto; flex: 1; border-radius: 0; background: none; padding: 8px 0; }
  .unten nav a.aktiv { background: none; }
  .unten main { padding-bottom: calc(72px + env(safe-area-inset-bottom)); }
  .aus { margin: 32px; max-width: 560px; display: flex; flex-direction: column; gap: 10px; }
  .aus h1 { font-size: 20px; margin: 0; }
  .aus p { margin: 0; line-height: 1.5; }
  @media (max-width: 720px) { .aus { margin: 16px; } }
  .abmeldeleiste { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(24px + var(--unten, 0px)); z-index: 45; width: min(560px, calc(100% - 32px)); box-shadow: var(--leo-schatten-pop); display: flex; flex-direction: column; gap: 10px; }
  .abmeldeleiste { zoom: var(--lz, 1); }
  .abmeldeleiste p { margin: 0; line-height: 1.5; }
  @media (max-width: 720px) { .abmeldeleiste { bottom: calc(84px + env(safe-area-inset-bottom)); } }
  .abmeldeleiste .zeile { flex-wrap: wrap; gap: 8px; }
  .fehler { background: var(--leo-warnung-hell); color: var(--leo-warnung); padding: 10px 16px; }
</style>
