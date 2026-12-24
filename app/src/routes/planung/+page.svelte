<script lang="ts">
  // Planung in der Leiste (P28, E224): Woche über alle Klassen (oder eine) mit dem Stand der Vorbereitung,
  // Klassen mit ihrem Halbjahr, Sammlung (Interaktiv und Meine Reihen). Klick auf eine Stunde öffnet das Stundenblatt.
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import WochenRaster from '$lib/ui/WochenRaster.svelte';
  import StundenBlatt from '$lib/ui/StundenBlatt.svelte';
  import BlattRahmen from '$lib/ui/BlattRahmen.svelte';
  import Sammlung from '$lib/ui/Sammlung.svelte';
  import LernKarten from '$lib/ui/LernKarten.svelte';
  import MeineReihen from '$lib/ui/MeineReihen.svelte';
  import { app } from '$lib/speicher.svelte';
  import { istAn } from '$lib/module';
  import { LIVE } from '$lib/edition';
  import { heuteISO, datumKurz } from '$lib/hilfen';
  import { istTestKurs } from '$lib/stundenzeit';
  import { semesterPlan, aktuellesHalbjahr, type PlanBlock } from '$lib/semester';
  import { wocheStunden, wochenZahlen, montag, plusTage, vorbereitung, pruefungAm } from '$lib/planung';
  import type { Kurs } from '$lib/typen';

  const d = app.d!;
  const heute = heuteISO();
  const planungAn = $derived(istAn(d.einstellungen, 'planung'));
  // Reiter „Interaktiver Unterricht“ (P29, E229); alte Links ?reiter=sammlung landen dort
  type Reiter = 'woche' | 'klassen' | 'interaktiv';
  const reiter = $derived<Reiter>(((r) => (r === 'klassen' ? r : r === 'interaktiv' || r === 'sammlung' ? 'interaktiv' : 'woche'))(page.url.searchParams.get('reiter')) as Reiter);
  const aktiv = $derived<Reiter>(!planungAn ? 'interaktiv' : reiter);
  function wechseln(r: Reiter) {
    const u = new URL(page.url);
    if (r === 'woche') u.searchParams.delete('reiter'); else u.searchParams.set('reiter', r);
    u.hash = '';
    goto(u.pathname + u.search, { replaceState: true, keepFocus: true, noScroll: true });
  }

  // Woche: echte Klassen (Testklassen nur, wenn es keine echten gibt), wahlweise nur eine
  const kurse = $derived.by(() => { const a = d.kurse.filter((k) => !k.archiviert); const e = a.filter((k) => !istTestKurs(k)); return e.length ? e : a; });
  // Samstag/Sonntag: gleich die nächste Woche
  const grundMo = plusTage(montag(heute), [0, 6].includes(new Date(heute + 'T12:00').getDay()) ? 7 : 0);
  // Die Woche steht in der Adresse (?woche=JJJJ-MM-TT), damit Zurück und Neuladen sie behalten (Q4-03). Ohne Angabe: aktuelle Woche.
  const wocheParam = $derived(page.url.searchParams.get('woche') ?? '');
  const mo = $derived(/^\d{4}-\d{2}-\d{2}$/.test(wocheParam) && !isNaN(Date.parse(wocheParam + 'T12:00')) ? montag(wocheParam) : grundMo);
  const versatz = $derived(Math.round((Date.parse(mo + 'T12:00') - Date.parse(grundMo + 'T12:00')) / (7 * 864e5)));
  function wocheSetzen(n: number) {
    const u = new URL(page.url);
    if (n === 0) u.searchParams.delete('woche'); else u.searchParams.set('woche', plusTage(grundMo, 7 * n));
    goto(u.pathname + u.search, { replaceState: true, keepFocus: true, noScroll: true });
  }
  const nurKurs = $derived(page.url.searchParams.get('klasse') ?? '');
  function klasseWaehlen(id: string) {
    const u = new URL(page.url);
    if (id) u.searchParams.set('klasse', id); else u.searchParams.delete('klasse');
    goto(u.pathname + u.search, { replaceState: true, keepFocus: true, noScroll: true });
  }
  const liste = $derived(planungAn ? wocheStunden(d, nurKurs ? kurse.filter((k) => k.id === nurKurs) : kurse, mo, heute) : []);
  const z = $derived(wochenZahlen(liste, heute));
  // Geöffnetes Stundenblatt steht ebenfalls in der Adresse (?stunde=<Klasse>~<Stunde>): Zurück schließt es, Neuladen öffnet es wieder
  const wahl = $derived.by<{ kurs: Kurs; schluessel: string } | null>(() => {
    const p = page.url.searchParams.get('stunde') ?? '';
    const i = p.indexOf('~');
    if (i < 0) return null;
    const kurs = d.kurse.find((k) => k.id === p.slice(0, i));
    return kurs ? { kurs, schluessel: p.slice(i + 1) } : null;
  });
  let blattPush = false; // Blatt wurde auf dieser Seite geöffnet: Schließen geht einen Schritt zurück
  function blattOeffnen(k: Kurs, schluessel: string) {
    const u = new URL(page.url);
    u.searchParams.set('stunde', `${k.id}~${schluessel}`);
    blattPush = true;
    goto(u.pathname + u.search, { keepFocus: true, noScroll: true });
  }
  function blattSchliessen() {
    if (blattPush) { blattPush = false; history.back(); return; }
    const u = new URL(page.url);
    u.searchParams.delete('stunde');
    goto(u.pathname + u.search, { replaceState: true, keepFocus: true, noScroll: true });
  }
  const wahlBlock = $derived(wahl ? liste.find((x) => x.kurs === wahl!.kurs && x.block.schluessel === wahl!.schluessel)?.block : undefined);
  const wahlBloecke = $derived(wahl ? semesterPlan(d, wahl.kurs, aktuellesHalbjahr(d, wahl.schluessel.slice(0, 10)), heute).bloecke : []);

  // Klassen: Stand je Klasse im laufenden Halbjahr
  const hj = $derived(aktuellesHalbjahr(d, heute));
  const klassen = $derived(kurse.map((k) => {
    const p = semesterPlan(d, k, hj, heute);
    const kommend = p.bloecke.filter((b) => b.zustand === 'unterricht' && b.datum >= heute);
    const bis2 = kommend.filter((b) => b.datum < plusTage(heute, 14) && !b.klausur);
    const ka = kommend.find((b) => pruefungAm(b));
    return { k, p, offen: bis2.filter((b) => vorbereitung(k.lernstoff[b.schluessel]) !== 'fertig').length, bis2: bis2.length, ka, kaName: ka ? pruefungAm(ka)!.name : '' };
  }));
</script>

<svelte:head><title>{LIVE ? 'Sammlung' : 'Planung'}</title></svelte:head>

<Seitenkopf titel={LIVE ? 'Sammlung' : planungAn ? 'Planung' : 'Interaktiv'} info={LIVE ? 'Vorbereiten und wiederverwenden' : aktiv === 'woche' ? `Woche ab ${datumKurz(mo)}` : aktiv === 'klassen' ? hj.name : 'Interaktiver Unterricht'}>
  {#snippet rechts()}
    <!-- Die Anleitung erklärt die Klassenplanung, die Leo Live nicht hat -->
    {#if !LIVE}<a class="fragez" href="/planung/hilfe" data-test="planung-hilfe" title="Anleitung zur Planung"><span aria-hidden="true">?</span> Hilfe zur Planung</a>{/if}
  {/snippet}
</Seitenkopf>

<div class="seite">
  {#if planungAn}
    <!-- Große Reiter (P30): immer an derselben Stelle, mit Erklärzeile; am Handy nur der Name -->
    <nav class="reiterband" aria-label="Ansicht">
      <button class="rb" aria-pressed={aktiv === 'woche'} onclick={() => wechseln('woche')}><span class="rico" aria-hidden="true">▦</span><span class="rtext"><b>Vorbereitung</b><small>Diese Woche: was steht, was fehlt</small></span></button>
      <button class="rb" aria-pressed={aktiv === 'klassen'} onclick={() => wechseln('klassen')}><span class="rico" aria-hidden="true">☰</span><span class="rtext"><b>Klassen</b><small>Reihen planen und Klausurtermine festlegen</small></span></button>
      {#if istAn(d.einstellungen, 'interaktiv')}
        <button class="rb" aria-pressed={aktiv === 'interaktiv'} onclick={() => wechseln('interaktiv')} data-test="reiter-interaktiv"><span class="rico" aria-hidden="true">▶</span><span class="rtext"><b><span class="nur-gross">Interaktiver Unterricht</span><span class="nur-handy">Interaktiv</span></b><small>Aktivitäten erstellen, testen und einer Stunde zuordnen</small></span></button>
      {/if}
    </nav>
  {/if}
  {#if aktiv === 'woche'}
    <section class="karte">
      <div class="kennzahlen">
        <div><b class="zahl">{z.stunden}</b><span class="klein leise">Stunden</span></div>
        <div><b class="zahl">{z.fertig}</b><span class="klein leise">fertig vorbereitet</span></div>
        <div><b class="zahl">{z.thema}</b><span class="klein leise">angefangen</span></div>
        <div><b class="zahl">{z.leer}</b><span class="klein leise">noch leer</span></div>
        <div><b class="zahl">{z.klausur}</b><span class="klein leise">Klausuren, Tests</span></div>
        {#if z.ausfall}<div><b class="zahl">{z.ausfall}</b><span class="klein leise">fallen aus</span></div>{/if}
        <span class="raum"></span>
        {#if versatz === 0 && z.offenBisMorgen}<span class="ampel"><span class="punkt"></span>Bis morgen noch offen: {z.offenBisMorgen} {z.offenBisMorgen === 1 ? 'Stunde' : 'Stunden'}</span>{/if}
        <span class="blaettern">
          <button class="pille" onclick={() => wocheSetzen(versatz - 1)} aria-label="Woche davor">‹</button>
          <button class="pille" aria-pressed={versatz === 0} onclick={() => wocheSetzen(0)}>{versatz === 0 ? 'diese Woche' : versatz === 1 ? 'nächste Woche' : `KW ab ${datumKurz(mo)}`}</button>
          <button class="pille" onclick={() => wocheSetzen(versatz + 1)} aria-label="Woche danach">›</button>
        </span>
      </div>
      <div class="filter" role="group" aria-label="Klassen">
        <button class="pille" aria-pressed={!nurKurs} onclick={() => klasseWaehlen('')}>Alle Klassen</button>
        {#each kurse as k (k.id)}<button class="pille" aria-pressed={nurKurs === k.id} onclick={() => klasseWaehlen(k.id)}>{k.klasse} · {k.fach}</button>{/each}
      </div>
    </section>
    <section class="karte">
      <WochenRaster {d} {liste} {mo} {heute} einKurs={!!nurKurs} gewaehlt={wahl ? wahl.kurs.id + wahl.schluessel : ''} onwahl={(k, b) => blattOeffnen(k, b.schluessel)} />
    </section>
  {:else if aktiv === 'klassen'}
    <div class="kacheln">
      {#each klassen as x (x.k.id)}
        <a class="karte kachel" href="/planung/{x.k.id}">
          <span class="zeile"><b class="raum">{x.k.name}</b><span class="klein leise">{x.k.reihen?.length ?? 0} Reihen</span></span>
          <span class="fort" aria-hidden="true"><i style:width="{x.p.unterricht ? Math.round((x.p.gehalten / x.p.unterricht) * 100) : 0}%"></i></span>
          <span class="klein leise">{x.p.gehalten} von {x.p.unterricht} Blöcken gehalten · {x.p.puffer >= 0 ? `${x.p.puffer} ohne Reihe` : `Reihen ${-x.p.puffer} Blöcke zu lang`}</span>
          <span class="klein" class:offen={x.offen}>{x.bis2 ? (x.offen ? `${x.offen} von ${x.bis2} Stunden der nächsten zwei Wochen noch offen` : `Nächste zwei Wochen fertig vorbereitet`) : 'In den nächsten zwei Wochen kein Unterricht'}</span>
          {#if x.ka}<span class="klein ka">{x.kaName} · {datumKurz(x.ka.datum)}, {x.ka.beginn} Uhr</span>{/if}
        </a>
      {:else}<p class="klein leise">Noch keine Klassen.</p>{/each}
    </div>
    <MeineReihen />
  {:else}
    <Sammlung />
    {#if istAn(d.einstellungen, 'lernlandkarte')}<LernKarten />{/if}
  {/if}
</div>

{#if wahl && wahlBlock}
  <BlattRahmen onzu={blattSchliessen}>
    {#key wahl.kurs.id + wahl.schluessel}
      <StundenBlatt {d} kurs={wahl.kurs} block={wahlBlock} bloecke={wahlBloecke} {heute} onzu={blattSchliessen} nachruecken={() => goto(`/planung/${wahl!.kurs.id}?ansicht=stunden`)} />
      <a class="klein ganz" href="/planung/{wahl.kurs.id}?ansicht=stunden&stunde={encodeURIComponent(wahl.schluessel)}">Planung von {wahl.kurs.name} ›</a>
    {/key}
  </BlattRahmen>
{/if}

<style>
  .fragez { display: inline-flex; align-items: center; gap: 6px; min-height: 38px; padding: 0 14px; border: 1.5px solid var(--leo-akzent); border-radius: var(--leo-r-pill); color: var(--leo-akzent); background: var(--leo-karte); font-weight: 600; text-decoration: none; font-size: 14px; white-space: nowrap; }
  .seite { display: flex; flex-direction: column; gap: 16px; padding: 24px 32px; max-width: 1640px; }
  @media (max-width: 720px) { .seite { padding: 16px; } }
  .kennzahlen { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 36px; }
  .kennzahlen > div { display: flex; flex-direction: column; }
  .kennzahlen b { font-size: 28px; line-height: 1.1; }
  .ampel { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: var(--leo-r-m); background: var(--leo-stern-hell); color: var(--leo-stern-text); font-weight: 600; }
  .punkt { width: 9px; height: 9px; border-radius: 50%; background: currentColor; }
  .blaettern { display: inline-flex; gap: 6px; }
  .filter { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
  .kacheln { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
  .kachel { display: flex; flex-direction: column; gap: 8px; color: inherit; text-decoration: none; }
  .kachel:hover { border-color: var(--leo-akzent); }
  .fort { height: 8px; border-radius: 4px; background: var(--leo-linie-fein); overflow: hidden; }
  .fort i { display: block; height: 100%; background: var(--leo-akzent); }
  .offen { color: var(--leo-stern-text); font-weight: 600; }
  .ka { color: var(--leo-akzent); font-weight: 600; }
  .ganz { display: block; margin-top: 12px; }
  @media (max-width: 719px) { .nur-gross { display: none; } }
  .reiterband { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 12px; }
  .rb { display: flex; align-items: center; gap: 12px; text-align: left; font: inherit; color: inherit; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-xl); padding: 12px 16px; min-height: 64px; cursor: pointer; min-width: 0; }
  .rb:hover { border-color: var(--leo-akzent); }
  .rico { width: 40px; height: 40px; border-radius: var(--leo-r-l); background: var(--leo-taste); color: var(--leo-leise); display: grid; place-items: center; font-weight: 700; flex: none; }
  .rtext { display: flex; flex-direction: column; min-width: 0; }
  .rtext b { font-size: 16px; }
  .rtext small { color: var(--leo-leise); font-size: 13px; line-height: 1.35; margin-top: 2px; }
  .rb[aria-pressed='true'] { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .rb[aria-pressed='true'] .rico { background: rgba(255, 255, 255, .2); color: var(--leo-auf-akzent); }
  .rb[aria-pressed='true'] small { color: var(--leo-auf-akzent); opacity: .85; }
  .nur-handy { display: none; }
  @media (max-width: 719px) { .nur-handy { display: inline; } .rtext small, .rico { display: none; } .rb { min-height: 48px; padding: 8px 10px; justify-content: center; text-align: center; } .rtext b { font-size: 14px; } .reiterband { gap: 6px; } }
  /* Nur große Desktopfenster. Entscheidend ist die Breite nach Zoom und Skalierung. */
  @media (min-width: 1921px) {
    .seite { max-width: 3520px; margin-inline: auto; }
  }
</style>
