<script lang="ts">
  // Semesterplanung (PB16, E114) und Stundenplanung (PB15): Blöcke im Halbjahr zählen, Unterrichtsreihen darauf legen,
  // je Block Thema und Hausaufgabe planen. Quelle: echte Termine aus WebUntis, sonst Wochenmuster; Ferien aus WebUntis.
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { tick, untrack } from 'svelte';
  import ZeitStrahl from '$lib/ui/ZeitStrahl.svelte';
  import WochenRaster from '$lib/ui/WochenRaster.svelte';
  import StundenBlatt from '$lib/ui/StundenBlatt.svelte';
  import BlattRahmen from '$lib/ui/BlattRahmen.svelte';
  import NachrueckFrage from '$lib/ui/NachrueckFrage.svelte';
  import Uebernehmen from '$lib/ui/Uebernehmen.svelte';
  import { wocheStunden, montag, plusTage, kursplanHtml, reiheSichern, vorbereitung, pruefungAm } from '$lib/planung';
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { heuteISO, datumWt, datumKurz } from '$lib/hilfen';
  import { semesterPlan, halbjahre, aktuellesHalbjahr, freieZeiten, reiheText, type PlanBlock } from '$lib/semester';
  import type { Reihe } from '$lib/typen';
  import KursKopf from '$lib/ui/KursKopf.svelte';
  import MaterialListe from '$lib/ui/MaterialListe.svelte';
  import { materialFuer, anzahlFuer, verschieben, reiheEntfernt, gezeigtAm } from '$lib/material';
  import { istAn } from '$lib/module';
  import { ablaufLesen, summe } from '$lib/ablauf';
  import { TAETIGKEITEN, METHODEN, taetigkeitName, methodeName, umschalten, reiheMischung } from '$lib/planungshilfe';
  import KlausurKarte from '$lib/ui/KlausurKarte.svelte';
  import KlausurTermin from '$lib/ui/KlausurTermin.svelte';
  import { stoffDerStunde } from '$lib/klausurstoff';
  import { LEVEL, neueKannListe } from '$lib/kannliste';
  import KlausurAssistent from '$lib/ui/KlausurAssistent.svelte';
  import LernfeldImport from '$lib/ui/LernfeldImport.svelte';
  import LernfeldExport from '$lib/ui/LernfeldExport.svelte';
  import Faehigkeiten from '$lib/ui/Faehigkeiten.svelte';
  import { lernfeldLesen, type Lernfeld } from '$lib/curriculum';
  import { istAn as modulAn } from '$lib/module';
  import { entwurfAusReihe } from '$lib/lernkarte';
  import { formateFuer } from '$lib/klausurplan';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id)!);
  const heute = heuteISO();
  const hjs = $derived(halbjahre(d));
  const grenzeJetzt = $derived(d.einstellungen.halbjahrGrenze || `${Number((d.einstellungen.untis?.halbjahrVon || `${Number(heute.slice(0, 4)) - (Number(heute.slice(5, 7)) >= 8 ? 0 : 1)}-08-01`).slice(0, 4)) + 1}-02-01`);
  let hjNr = $state(aktuellesHalbjahr(app.d!, heuteISO()).nr);
  const hj = $derived(hjs[hjNr - 1]);
  const plan = $derived(semesterPlan(d, kurs, hj, heute));
  const quelleFrei = $derived(freieZeiten(d));
  const kommend = $derived(plan.bloecke.filter((b) => b.datum >= heute && b.zustand !== 'frei'));
  const vergangen = $derived(plan.bloecke.filter((b) => b.datum < heute && b.zustand === 'unterricht'));
  let alleZeigen = $state(false);
  let alteZeigen = $state(false);

  const reihenIndex = $derived(new Map((kurs.reihen ?? []).map((r, i) => [r.id, i])));
  const ton = (b: PlanBlock) => (b.reihe ? (reihenIndex.get(b.reihe.id) ?? 0) % 4 : -1);

  const geplant = $derived(kommend.filter((b) => b.zustand === 'unterricht' && kurs.lernstoff[b.schluessel]?.text.trim()).length);

  let detailsOffen = $state(false);
  let faehigkeitBei = $state<string | null>(null);
  let eingabe = $state('');
  function ziel(r: Reihe, id: string) {
    const ids = new Set(r.faehigkeiten);
    if (!ids.delete(id)) ids.add(id);
    if (ids.size) r.faehigkeiten = [...ids]; else delete r.faehigkeiten;
    speichern();
  }
  function ergaenzen(r: Reihe) {
    const name = eingabe.trim();
    if (!name) return;
    const vorhanden = formate.find((f) => f.name.toLowerCase() === name.toLowerCase());
    const id = vorhanden?.id ?? neueId();
    if (!vorhanden) d.einstellungen.formate = [...(d.einstellungen.formate ?? []), { id, name, fach: kurs.fach.trim() }];
    if (!r.faehigkeiten?.includes(id)) ziel(r, id);
    eingabe = '';
  }
  const muster = $derived(/^(englisch|english|en|e)$/i.test(kurs.fach.trim())
    ? [['Working abroad', 'Mediation'], ['Social media', 'Outlining'], ['Sustainable tourism', 'Comment']]
    : [['Grundlagen', 'Beschreiben'], ['Praxisfall', 'Analysieren'], ['Projektarbeit', 'Beurteilen']]);
  let beispieleOffen = $state(false);
  function beispieleAnhaengen() {
    const ziele = [...(d.einstellungen.formate ?? [])];
    const neu = muster.map(([titel, name], i) => {
      let f = formate.find((x) => x.name.trim().toLowerCase() === name.toLowerCase());
      if (!f) {
        f = { id: neueId(), name, fach: kurs.fach.trim() };
        ziele.push(f);
      }
      return { id: neueId(), titel, bloecke: i + 3, faehigkeiten: [f.id] };
    });
    d.einstellungen.formate = ziele;
    kurs.reihen = [...(kurs.reihen ?? []), ...neu];
    beispieleOffen = false;
    speichern();
  }
  // Lernlandkarte der Reihe (E278): vorhandene öffnen, sonst Entwurf aus den Themen der Blöcke anlegen
  async function lernkarte(r: Reihe) {
    let k = kurs.lernkarten?.find((x) => x.reiheId === r.id);
    if (!k) {
      const themen = Array.from({ length: r.bloecke }, () => '');
      for (const h of hjs) for (const b of semesterPlan(d, kurs, h, heute).bloecke)
        if (b.reihe?.id === r.id && b.nr) themen[b.nr - 1] ||= kurs.lernstoff[b.schluessel]?.text ?? '';
      k = entwurfAusReihe(neueId, r.titel, r.id, themen, !!r.vorKlausur);
      const liste = kurs.kannListen?.find((l) => l.reiheId === r.id); // vorhandene Kann-Liste der Reihe mitnutzen
      if (liste) k.kannId = liste.id;
      kurs.lernkarten = [...(kurs.lernkarten ?? []), k];
      speichern();
    }
    await goto(`/lernkarte/${k.id}?k=${kurs.id}`);
  }
  // Kann-Liste direkt an der Reihe: vorhandene öffnen, sonst anlegen und gleich dorthin
  const kannAn = $derived(istAn(d.einstellungen, 'kannliste'));
  const kannZu = (r: Reihe) => kurs.kannListen?.find((l) => l.reiheId === r.id);
  function kannListeZu(r: Reihe) {
    let l = kannZu(r);
    if (!l) {
      l = neueKannListe(neueId(), r.titel || 'Neue Kann-Liste', { reiheId: r.id });
      kurs.kannListen = [l, ...(kurs.kannListen ?? [])];
      speichern();
    }
    goto(`/kannliste/${kurs.id}?l=${l.id}`);
  }
  async function reiheNeu() {
    kurs.reihen ??= [];
    const id = neueId();
    kurs.reihen.push({ id, titel: '', bloecke: 4 });
    speichern();
    await tick();
    document.getElementById('reihe-' + id)?.focus();
  }
  function schieben(r: Reihe, um: number) {
    const l = kurs.reihen!;
    const i = l.indexOf(r);
    const j = i + um;
    if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    speichern();
  }
  function bloeckeAendern(r: Reihe, um: number) { r.bloecke = Math.max(1, r.bloecke + um); speichern(); }
  function entfernen(r: Reihe) {
    kurs.reihen = kurs.reihen!.filter((x) => x !== r);
    const n = reiheEntfernt(d.material, kurs.id, r.id); // Material der Reihe bleibt bei der Klasse
    speichern();
    if (n) zeige(`${n} Material${n === 1 ? '' : 'ien'} der Reihe liegen jetzt bei der Klasse`);
  }

  // Dateiablage (V14): Material je Reihe, je Block und für die ganze Klasse
  const ablageAn = $derived(istAn(d.einstellungen, 'ablage'));
  let offenReihe = $state<string | null>(null);
  const eigenesMaterial = $derived(d.material.filter((m) => m.kursId === kurs.id));
  // Planungshilfen (P20, P21, E160): Tätigkeitsbereich und Methode je Block, Mischung je Reihe
  const mischung = (r: Reihe) => reiheMischung(plan.bloecke.filter((b) => b.reihe?.id === r.id && b.zustand === 'unterricht').map((b) => b.schluessel), kurs.lernstoff);
  // Planen auf die Klausur hin, Curriculum, Formate (E169)
  let assistentFuer = $state<string | null>(null);
  let lernfeld = $state<Lernfeld | null>(null);
  let exportOffen = $state(false);
  let offenHerkunft = $state<string | null>(null);
  const formate = $derived(formateFuer(d.einstellungen.formate, kurs.fach));
  const geplantRest = $derived(kommend.filter((b) => b.zustand === 'unterricht' && !b.klausur && b.reihe).length);
  async function lernfeldWaehlen(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    (e.currentTarget as HTMLInputElement).value = '';
    if (!f) return;
    try { lernfeld = await lernfeldLesen(new Uint8Array(await f.arrayBuffer())); }
    catch (x) { zeige((x as Error).message); }
  }
  function ausVorrat(id: string) {
    const r = kurs.vorrat?.find((x) => x.id === id);
    if (!r) return;
    kurs.vorrat = kurs.vorrat!.filter((x) => x.id !== id);
    kurs.reihen = [...(kurs.reihen ?? []), r];
    speichern();
  }
  function vorratWeg(id: string) { kurs.vorrat = kurs.vorrat!.filter((x) => x.id !== id); speichern(); }
  function inVorrat(r: Reihe) {
    kurs.reihen = kurs.reihen!.filter((x) => x !== r);
    kurs.vorrat = [...(kurs.vorrat ?? []), r];
    speichern();
    zeige(`„${r.titel || 'Reihe'}“ liegt im Vorrat`, () => { kurs.vorrat = kurs.vorrat!.filter((x) => x !== r); kurs.reihen = [...(kurs.reihen ?? []), r]; speichern(); });
  }
  const quelle = $derived(kurs.untisStunden?.length ? 'echte Termine aus WebUntis' : 'Wochenmuster des Stundenplans');
  // Planung aufgewertet (P28, E224): Ansichten Halbjahr (Zeitstrahl), Woche, Stunden (mit Stundenblatt), Klausuren.
  // E237: Halbjahr, Stunden und Klausuren stehen auf einer Seite; alte Adressen (?ansicht=stunden|klausuren) landen dort.
  type Ansicht = 'halbjahr' | 'woche';
  const ansicht = $derived<Ansicht>(page.url.searchParams.get('ansicht') === 'woche' ? 'woche' : 'halbjahr');
  function ansichtWechseln(a: Ansicht) {
    const u = new URL(page.url);
    u.searchParams.set('ansicht', a);
    u.searchParams.delete('klausur'); u.searchParams.delete('reiter');
    goto(u.pathname + u.search, { replaceState: true, keepFocus: true, noScroll: true });
  }
  let offen = $state<string | null>(untrack(() => page.url.searchParams.get('stunde')));
  const offenBlock = $derived(offen ? plan.bloecke.find((b) => b.schluessel === offen) : undefined);
  function oeffnen(s: string) { offen = s; }
  let nachfragen = $state<string[]>([]);
  let uebernehmenOffen = $state(false);
  let versatz = $state(0);
  const mo = $derived(plusTage(montag(heute), 7 * (versatz + ([0, 6].includes(new Date(heute + 'T12:00').getDay()) ? 1 : 0))));
  const woche = $derived(wocheStunden(d, [kurs], mo, heute));
  const kommendAlle = $derived(plan.bloecke.filter((b) => b.datum >= heute && b.zustand !== 'frei'));
  function kursplan() {
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    f.srcdoc = kursplanHtml(kurs, plan.bloecke, `${kurs.klasse} · ${kurs.fach} · ${hj.name}`, montag(heute));
    f.onload = () => { f.contentWindow?.focus(); f.contentWindow?.print(); setTimeout(() => f.remove(), 60_000); };
    document.body.append(f);
  }
  function alleSichern() {
    const neu = (kurs.reihen ?? []).map((r) => reiheSichern(d, kurs, r.id, heute, neueId())).filter((g) => !!g);
    d.einstellungen.meineReihen = [...neu, ...(d.einstellungen.meineReihen ?? [])];
    speichern();
    zeige(`${neu.length} Reihe${neu.length === 1 ? '' : 'n'} in Meine Reihen`, () => { d.einstellungen.meineReihen = d.einstellungen.meineReihen!.filter((x) => !neu.includes(x)); speichern(); });
  }

</script>

<svelte:head><title>{kurs?.name} · Planung</title></svelte:head>

{#if kurs}
  <KursKopf {kurs} aktiv="planung">
    {#snippet rechts()}
      <a class="fragez" href="/planung/hilfe" data-test="planung-hilfe" title="Anleitung zur Planung"><span aria-hidden="true">?</span> <span class="nur-gross">Hilfe zur Planung</span><span class="nur-handy">Hilfe</span></a>
    {/snippet}
  </KursKopf>
  <div class="seite kopfband">
    <nav class="reiterband" aria-label="Ansicht">
      <button class="rb" aria-pressed={ansicht === 'halbjahr'} onclick={() => ansichtWechseln('halbjahr')} data-test="reiter-halbjahr"><span class="rico" aria-hidden="true">▦</span><span class="rtext"><b>Halbjahr und Stunden</b><small>Reihen und Fähigkeiten planen, Klausurtermine festlegen</small></span></button>
      <button class="rb" aria-pressed={ansicht === 'woche'} onclick={() => ansichtWechseln('woche')} data-test="reiter-woche"><span class="rico" aria-hidden="true">☰</span><span class="rtext"><b>Vorbereitung</b><small>Diese Woche dieser Klasse: was steht, was fehlt</small></span></button>
    </nav>
  </div>
  <div class="seite">
    <NachrueckFrage {d} {kurs} bloecke={plan.bloecke} {heute} extra={nachfragen} />
    {#if ansicht === 'halbjahr'}
    <section class="karte">
      <div class="zeile wrap hjwahl"><span class="klein leise raum">{datumKurz(hj.von)} bis {datumKurz(hj.bis)}</span>
        <div class="umschalter" role="group" aria-label="Halbjahr">
          {#each hjs as h}<button aria-pressed={hjNr === h.nr} onclick={() => (hjNr = h.nr)}>{h.name}</button>{/each}
        </div>
      </div>
      <div class="kennzahlen">
        <div><b class="zahl">{plan.unterricht}</b><span class="klein leise">Blöcke im {hj.name}</span></div>
        <div><b class="zahl">{plan.gehalten}</b><span class="klein leise">gehalten</span></div>
        <div><b class="zahl">{plan.uebrig}</b><span class="klein leise">noch übrig</span></div>
        <div><b class="zahl">{plan.ausfall}</b><span class="klein leise">fallen aus</span></div>
        <div class:warnfeld={plan.puffer < 0}>
          <b class="zahl">{plan.puffer >= 0 ? plan.puffer : -plan.puffer}</b>
          <span class="klein" class:leise={plan.puffer >= 0}>{plan.puffer >= 0 ? 'Blöcke ohne Reihe' : 'Blöcke überplant'}</span>
        </div>
      </div>
      <div class="strahlrahmen"><ZeitStrahl {kurs} {plan} {heute} onblock={(b) => oeffnen(b.schluessel)} formate={detailsOffen ? formate : []} /></div>
      <details class="blockziele" bind:open={detailsOffen}>
        <summary>Einzelne Stunden markieren und Übungsstand ansehen</summary>
        {#if detailsOffen}<Faehigkeiten {d} {kurs} {heute} />{/if}
      </details>
      <div class="zeile wrap knoepfe">
        <button class="pille" aria-expanded={uebernehmenOffen} onclick={() => (uebernehmenOffen = !uebernehmenOffen)}>Übernehmen …</button>
        <button class="pille" onclick={kursplan} title="Halbjahr für die Klasse: Wochen, Themen, Klausuren. Ohne Noten.">Kursplan drucken</button>
        {#if kurs.reihen?.length}<button class="pille" onclick={alleSichern} title="Alle Reihen mit ihren Stundenblättern in Meine Reihen, z. B. fürs nächste Jahr">Alle Reihen in Meine Reihen</button>{/if}
      </div>
      <p class="klein leise info">
        {datumKurz(hj.von)} bis {datumKurz(hj.bis)} · {plan.einheiten} Unterrichtsstunden in {plan.unterricht} Blöcken, davon {plan.klausuren} mit Klausur.
        Quelle: {quelle}; Ferien und Feiertage für Berlin von L.E.O.{quelleFrei.abgerufen ? ` (Schulferien abgerufen ${new Date(quelleFrei.abgerufen).toLocaleDateString('de-DE')})` : ' (eingebauter Stand)'}{quelleFrei.untis ? `, dazu ${quelleFrei.untis} freie Tage aus WebUntis` : ''}.
        Ausfälle: WebUntis und unterrichtsfreie Termine aus dem Kalender.
      </p>
      <!-- Halbjahresgrenze (aus Mehr hierher verlegt, Mehr-Menü 08.12.2026): selten nötig, deshalb zugeklappt -->
      <details class="grenze klein leise">
        <summary>2. Halbjahr beginnt am {datumKurz(grenzeJetzt)}{d.einstellungen.halbjahrGrenze ? '' : ' (Standard)'}</summary>
        <label class="feld"><span>Erster Tag des 2. Halbjahres (für die Blockzählung aller Klassen)</span>
          <input type="date" value={grenzeJetzt} onchange={(e) => { d.einstellungen.halbjahrGrenze = e.currentTarget.value || undefined; speichern(); }} /></label>
      </details>
    </section>
    {#if uebernehmenOffen}<Uebernehmen {d} {kurs} {heute} onfertig={() => (uebernehmenOffen = false)} />{/if}
    <div class="grobplan">
    <div class="reihenbereich">
    <section class="karte">
      <div class="zeile wrap"><h2 class="raum">Unterrichtsreihen</h2>
        {#if kurs.reihen?.length}<button class="pille" aria-expanded={beispieleOffen} onclick={() => (beispieleOffen = !beispieleOffen)}>Beispiele {beispieleOffen ? 'ausblenden' : 'zeigen'}</button>{/if}
      </div>
      {#if !kurs.reihen?.length || beispieleOffen}
        <div class="beispiele">
          <b>Beispiel für drei aufeinanderfolgende Reihen</b>
          <ol>{#each muster as [titel, ziel], i}
            <li class="t{((kurs.reihen?.length ?? 0) + i) % 4}"><b>{titel}</b><span class="klein">{i + 3} Blöcke · {ziel}</span></li>
          {/each}</ol>
          <div class="zeile wrap">
            <button class="knopf" onclick={beispieleAnhaengen}>{kurs.reihen?.length ? '3 Beispiele anhängen' : '3 Beispiele übernehmen'}</button>
            <span class="klein leise">Vorschau · Zusammen 12 Blöcke. Titel, Dauer und Fähigkeiten sind anschließend änderbar.</span>
          </div>
        </div>
      {/if}
      <ul class="reihen">
        {#each kurs.reihen ?? [] as r, i (r.id)}
          {@const st = plan.stand[i]}
          {@const mi = mischung(r)}
          <li>
            <span class="farbe t{i % 4}"></span>
            <input id={'reihe-' + r.id} class="eingabe" placeholder="Titel der Reihe" bind:value={r.titel} oninput={speichern} aria-label="Titel der Reihe" />
            <span class="zaehler">
              <button class="knopf leise mini" onclick={() => bloeckeAendern(r, -1)} aria-label="einen Block weniger">−</button>
              <b class="zahl">{r.bloecke}</b>
              <button class="knopf leise mini" onclick={() => bloeckeAendern(r, 1)} aria-label="einen Block mehr">+</button>
            </span>
            <span class="klein zeitraum">
              {#if st?.von}<span class="zahl">{datumKurz(st.von)}–{datumKurz(st.bis!)}</span>{/if}
              {#if st?.fehlt}<span class="warn">{st.fehlt === r.bloecke ? 'passt nicht mehr ins Halbjahr' : `${st.fehlt} Blöcke passen nicht`}</span>
              {:else if st}<span class="leise">{st.fertig} von {r.bloecke} gehalten</span>{/if}
            </span>
            <span class="aktionen">
              {#if r.herkunft}<button class="pille" aria-expanded={offenHerkunft === r.id} onclick={() => (offenHerkunft = offenHerkunft === r.id ? null : r.id)} title="Angaben aus dem schulinternen Curriculum">Curriculum</button>{/if}
              {#if modulAn(d.einstellungen, 'lernlandkarte') && !r.puffer}
                <button class="pille" onclick={() => lernkarte(r)} title="Der Weg durch die Reihe als Karte" data-test="reihe-lernkarte">Lernlandkarte</button>
              {/if}
              {#if ablageAn}
                {@const n = eigenesMaterial.filter((m) => m.ort === 'reihe' && m.reiheId === r.id).length}
                <button class="pille" aria-expanded={offenReihe === r.id} onclick={() => (offenReihe = offenReihe === r.id ? null : r.id)} title="Material der Reihe">Material{n ? ` ${n}` : ''}</button>
              {/if}
              <button class="knopf leise mini" onclick={() => schieben(r, -1)} disabled={i === 0} aria-label="nach oben">↑</button>
              <button class="knopf leise mini" onclick={() => schieben(r, 1)} disabled={i === (kurs.reihen?.length ?? 0) - 1} aria-label="nach unten">↓</button>
              <button class="knopf leise mini" onclick={() => inVorrat(r)} aria-label="in den Vorrat legen" title="aus der Planung nehmen, im Vorrat behalten">⤓</button>
              <button class="knopf leise mini" onclick={() => entfernen(r)} aria-label="Reihe entfernen">×</button>
            </span>
            {#if !r.puffer}
              {@const auswahl = formate.filter((f) => r.faehigkeiten?.includes(f.id))}
              <div class="reihenziele" data-test="reihenziele">
                <button class="pille" aria-expanded={faehigkeitBei === r.id}
                  onclick={() => { eingabe = ''; faehigkeitBei = faehigkeitBei === r.id ? null : r.id; }}>
                  {auswahl.length ? 'Fähigkeiten' : '+ Fähigkeit'} {faehigkeitBei === r.id ? '▴' : '▾'}
                </button>
                {#if faehigkeitBei === r.id}
                  {#each formate as f (f.id)}
                    <button class="pille" aria-pressed={!!r.faehigkeiten?.includes(f.id)} title={f.beschreibung ?? f.name} onclick={() => ziel(r, f.id)}>{f.name}</button>
                  {/each}
                  <form onsubmit={(e) => { e.preventDefault(); ergaenzen(r); }}>
                    <input class="eingabe" aria-label="Neue Fähigkeit für die Reihe" placeholder="z. B. Mediation" bind:value={eingabe} />
                    <button class="pille" disabled={!eingabe.trim()}>Hinzufügen</button>
                  </form>
                  <button class="pille" onclick={() => (faehigkeitBei = null)}>Fertig</button>
                {:else}
                  {#each auswahl as f (f.id)}
                    <button class="pille" title={f.beschreibung ?? f.name} onclick={() => { eingabe = ''; faehigkeitBei = r.id; }}>{f.name}</button>
                  {/each}
                {/if}
                {#if kannAn && faehigkeitBei !== r.id}
                  <button class="pille kann" data-test="reihe-kannliste" onclick={() => kannListeZu(r)} title="„Ich kann …“-Sätze zum Ankreuzen für die Klasse">{kannZu(r) ? 'Kann-Liste öffnen' : '+ Kann-Liste erstellen'}</button>
                {/if}
              </div>
            {/if}
            {#if offenHerkunft === r.id && r.herkunft}
              <div class="material herkunft">
                <p class="klein leise">{r.herkunft.lernfeld}{r.herkunft.nr ? ` · Sequenz ${r.herkunft.nr}` : ''}{r.herkunft.stunden ? ` · ${r.herkunft.stunden} Std. laut Curriculum` : ''}</p>
                {#each r.herkunft.felder as f}<div class="hfeld"><span class="klein leise">{f.label}</span><p>{f.text}</p></div>{/each}
              </div>
            {/if}
            {#if mi.markiert}
              <div class="mischung klein">
                {#each TAETIGKEITEN as t}<span class="tk" class:null={!mi.zahl[t.id]} title="{t.frage} {t.beispiele}">{t.name} <b>{mi.zahl[t.id]}</b></span>{/each}
                <span class="leise">{[`${mi.markiert} von ${mi.bloecke} Blöcken markiert`, mi.einseitig ? `viel ${mi.einseitig.name}` : '', mi.fehlt.length ? `noch nicht: ${mi.fehlt.map((t) => t.name).join(', ')}` : ''].filter(Boolean).join(' · ')}</span>
              </div>
            {/if}
            {#if ablageAn && offenReihe === r.id}
              <div class="material">
                <p class="klein leise">Material der Reihe „{r.titel || 'ohne Titel'}“ erscheint in jedem ihrer Blöcke und in der Live-Stunde.</p>
                <MaterialListe {kurs} eintraege={eigenesMaterial.filter((m) => m.ort === 'reihe' && m.reiheId === r.id)} ziel={{ ort: 'reihe', reiheId: r.id }} ortZeigen={false} leer="Noch kein Material in dieser Reihe." />
              </div>
            {/if}
          </li>
        {/each}
      </ul>
      <div class="zeile wrap">
        <button class="knopf leise" onclick={reiheNeu}>+ Reihe</button>
        <label class="knopf leise datei">Lernfeld aus IServ<input type="file" accept=".zip,.json,application/zip,application/json" onchange={lernfeldWaehlen} /></label>
        <span class="klein leise raum">Geplant {plan.geplant} Blöcke, verfügbar {plan.unterricht - plan.klausuren} (ohne Klausuren).</span>
        {#if kurs.reihen?.length}<button class="pille" onclick={() => (exportOffen = true)} title="Gelaufene Planung als Lernfeld für das schulinterne Curriculum">Als Lernfeld exportieren</button>{/if}
      </div>
      {#if kurs.vorrat?.length}
        <div class="vorrat">
          <span class="klein leise">Vorrat (nicht eingeplant):</span>
          {#each kurs.vorrat as v (v.id)}
            <span class="chip vor"><button class="los" onclick={() => ausVorrat(v.id)} title="ans Ende der Planung">+ {v.titel || 'ohne Titel'} · {v.bloecke}</button><button class="los leise" onclick={() => vorratWeg(v.id)} aria-label="{v.titel} aus dem Vorrat löschen">×</button></span>
          {/each}
        </div>
      {/if}
    </section>
      {#if hjNr === aktuellesHalbjahr(d, heute).nr}
        <KlausurKarte {d} {kurs} bloecke={plan.bloecke} {heute} ton={(id) => reihenIndex.get(id) ?? 0} onassistent={(dt) => (assistentFuer = dt)} />
      {:else}
        <section class="karte"><p class="klein leise">Die Klausur-Karte gilt für das laufende Halbjahr.</p><button class="pille" onclick={() => (hjNr = aktuellesHalbjahr(d, heute).nr)}>zum laufenden Halbjahr</button></section>
      {/if}
    </div>
    <section class="karte demnaechst">
      <div class="zeile wrap"><h2 class="raum">Kommende Stunden</h2><span class="klein leise">{kommendAlle.filter((b) => b.zustand === 'unterricht' && !b.klausur && vorbereitung(kurs.lernstoff[b.schluessel]) === 'fertig').length} fertig vorbereitet · Klick öffnet das Stundenblatt</span></div>
      <ul class="stunden">
        {#each kommendAlle.slice(0, alleZeigen ? undefined : 16) as b, index (b.schluessel)}
          {@const e = kurs.lernstoff[b.schluessel]}
          {@const v = vorbereitung(e)}
          {@const p = pruefungAm(b)}
          {@const davor = kommendAlle[index - 1]}
          <li class={b.reihe ? 't' + ton(b) : ''}>
            {#if b.reihe && davor?.reihe?.id !== b.reihe.id}
              <h3 class="gruppentitel"><span class="farbe"></span>Reihe {(reihenIndex.get(b.reihe.id) ?? 0) + 1} · {b.reihe.titel || 'ohne Titel'}</h3>
            {:else if !b.reihe && !p && b.zustand === 'unterricht' && (!davor || davor.reihe || davor.zustand !== 'unterricht' || pruefungAm(davor))}
              <h3 class="gruppentitel">Ohne Reihe</h3>
            {/if}
            <button class:mitreihe={!!b.reihe && !p} class="zl {b.zustand === 'ausfall' ? 'aus' : p ? 'ka' : v}" class:wahl={offen === b.schluessel} class:heute={b.datum === heute} onclick={() => oeffnen(b.schluessel)}>
              <span class="d"><b>{datumWt(b.datum)}</b><small>{b.beginn}–{b.ende}</small></span>
              <span class="t">
                {#if b.zustand === 'ausfall'}<s>{e?.text || b.reihe?.titel || 'Unterricht'}</s> <span class="klein">fällt aus{b.grund ? ` · ${b.grund}` : ''}</span>
                {:else if p}<b>{p.name}</b>{p.minuten ? ` · ${p.minuten} Minuten` : ''}
                {:else if v === 'leer'}<span class="plus">+ Thema</span>
                {:else}{e?.text?.trim() || b.reihe?.titel}{/if}
                <br /><span class="klein leise">{[b.reihe && !p ? `Block ${b.nr} von ${b.reihe.bloecke}` : '', e && ablaufLesen(e.ablauf).length ? `Ablauf ${summe(ablaufLesen(e.ablauf))}′` : '', e?.methoden?.length ? e.methoden.map(methodeName).join(', ') : '', e?.runden?.length || e?.fragen?.length ? 'Quiz/Fragen' : '', ablageAn && anzahlFuer(d.material, kurs.id, b.schluessel, b.reihe?.id) ? `Material ${anzahlFuer(d.material, kurs.id, b.schluessel, b.reihe?.id)}` : '', e?.hausaufgabe ? `HA: ${e.hausaufgabe}` : ''].filter(Boolean).join(' · ')}</span>
              </span>
              <span class="status">{b.zustand === 'ausfall' ? '' : p ? p.art : v === 'fertig' ? 'fertig' : v === 'thema' ? 'geplant' : ''}</span>
            </button>
          </li>
        {:else}
          <li class="klein leise">Keine weiteren Stunden in diesem Halbjahr.</li>
        {/each}
      </ul>
      {#if kommendAlle.length > 16}
        <button class="pille" aria-pressed={alleZeigen} onclick={() => (alleZeigen = !alleZeigen)}>{alleZeigen ? 'weniger zeigen' : `alle ${kommendAlle.length} bis zum Halbjahresende`}</button>
      {/if}
    </section>
    </div>
    <section class="karte">
      <div class="zeile"><h2 class="raum">Rückblick</h2><button class="pille" aria-pressed={alteZeigen} onclick={() => (alteZeigen = !alteZeigen)}>{alteZeigen ? 'ausblenden' : `${vergangen.length} gehaltene zeigen`}</button></div>
      {#if alteZeigen}
        <ul class="plan alt">
          {#each [...vergangen].reverse() as b (b.datum + b.beginn)}
            {@const e = kurs.lernstoff[b.schluessel]}
            <li>
              <div class="wann"><b>{datumWt(b.datum)}</b><span class="klein leise zahl">{b.beginn}</span>{#if reiheText(b)}<span class="klein reihe t{ton(b)}">{reiheText(b)}</span>{/if}</div>
              <span class:leise={!e?.text}>{e?.text || 'kein Thema eingetragen'}{e?.hausaufgabe ? ` · HA: ${e.hausaufgabe}` : ''}</span>
              <span class="klein">{#if e?.stand && istAn(d.einstellungen, 'stand')}<span class="leise">Stand:</span> {e.stand}{/if}
                {#if ablageAn && gezeigtAm(d.material, kurs.id, b.schluessel).length}<br /><span class="leise">Gezeigt:</span> {gezeigtAm(d.material, kurs.id, b.schluessel).map((m) => m.titel).join(', ')}{/if}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
    {:else}
    <section class="karte">
      <div class="zeile wrap"><h2 class="raum">Woche ab {datumKurz(mo)}</h2>
        <button class="pille" onclick={() => versatz--} aria-label="Woche davor">‹</button>
        <button class="pille" aria-pressed={versatz === 0} onclick={() => (versatz = 0)}>{versatz === 0 ? 'diese Woche' : versatz === 1 ? 'nächste Woche' : datumKurz(mo)}</button>
        <button class="pille" onclick={() => versatz++} aria-label="Woche danach">›</button>
      </div>
      <div class="wochenraster"><WochenRaster {d} liste={woche} {mo} {heute} einKurs gewaehlt={offen ? kurs.id + offen : ''} onwahl={(_, b) => oeffnen(b.schluessel)} /></div>
    </section>
    {/if}
  </div>
  {#if offenBlock}
    <BlattRahmen onzu={() => (offen = null)}>
      {#key offenBlock.schluessel}
        <StundenBlatt {d} {kurs} block={offenBlock} bloecke={plan.bloecke} {heute} onzu={() => (offen = null)} nachruecken={(b) => { offen = null; nachfragen = [...nachfragen, b.schluessel]; }} />
      {/key}
    </BlattRahmen>
  {/if}
  {#if assistentFuer}
    <KlausurAssistent {d} {kurs} bloecke={plan.bloecke} stand={plan.stand} {heute} klausurDatum={assistentFuer} onschliessen={() => (assistentFuer = null)} />
  {/if}
  {#if lernfeld}
    <LernfeldImport {d} {kurs} lf={lernfeld} bloecke={plan.bloecke} {heute} {geplantRest} onschliessen={() => (lernfeld = null)} />
  {/if}
  {#if exportOffen}
    <LernfeldExport {d} {kurs} bloecke={plan.bloecke} {heute} onschliessen={() => (exportOffen = false)} />
  {/if}
{/if}

<style>
  .kopfband { padding-bottom: 0; }
  .kopfband + :global(.seite) { padding-top: 14px; }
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
  .fragez { display: inline-flex; align-items: center; gap: 6px; min-height: 38px; padding: 0 14px; border: 1.5px solid var(--leo-akzent); border-radius: var(--leo-r-pill); color: var(--leo-akzent); background: var(--leo-karte); font-weight: 600; text-decoration: none; font-size: 14px; }
  .nur-handy { display: none; }
  @media (max-width: 719px) { .nur-handy { display: inline; } .nur-gross { display: none; } .rtext small, .rico { display: none; } .rb { min-height: 48px; padding: 8px 10px; justify-content: center; text-align: center; } .rtext b { font-size: 14px; } .reiterband { gap: 6px; } }
  .strahlrahmen { margin-top: 14px; }
  .hjwahl { margin-bottom: 10px; gap: 8px; }
  .knoepfe { margin-top: 10px; gap: 8px; }
  .grobplan, .reihenbereich { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; align-items: start; }
  .grobplan > *, .reihenbereich > :global(*) { min-width: 0; }
  .beispiele { background: var(--leo-flaeche-leise); border: 1px dashed var(--leo-linie); border-radius: var(--leo-r-l); padding: 14px; margin-top: 12px; }
  .beispiele ol { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr)); gap: 8px; list-style: none; padding: 0; margin: 12px 0; }
  .beispiele li { display: grid; gap: 4px; background: var(--leo-karte); border-left: 6px solid var(--ton); padding: 10px; border-radius: var(--leo-r-m); }
  .gruppentitel { display: flex; align-items: center; gap: 8px; font-size: var(--leo-text-s); margin: 14px 0 7px; overflow-wrap: anywhere; }
  .gruppentitel .farbe { height: 18px; flex: none; }
  .stunden li:first-child .gruppentitel { margin-top: 0; }
  .stunden { list-style: none; margin: 10px 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .zl { all: unset; box-sizing: border-box; width: 100%; cursor: pointer; display: grid; grid-template-columns: 120px 1fr auto; gap: 12px; align-items: center; padding: 10px 12px; border: 1px solid var(--leo-linie); border-left: 5px solid var(--leo-akzent); border-radius: var(--leo-r-m); background: var(--leo-karte); }
  .zl:focus-visible { outline: 3px solid var(--leo-akzent); outline-offset: 2px; }
  .zl .d small { display: block; color: var(--leo-leise); font-size: 12px; }
  .zl.thema { border-left-color: var(--leo-stern); }
  .zl.leer { border-left-color: var(--leo-linie); background: var(--leo-flaeche-leise); }
  .zl.aus { border-left-color: var(--leo-linie); color: var(--leo-leise); background: var(--leo-taste); }
  .zl.ka { background: var(--leo-akzent); color: var(--leo-auf-akzent); border-color: var(--leo-akzent); }
  .zl.ka .leise { color: inherit; opacity: .85; }
  .zl.mitreihe { border-left-color: var(--ton); }
  .zl .t { min-width: 0; overflow-wrap: anywhere; }
  .zl.heute { box-shadow: inset 0 0 0 2px var(--leo-auswahl); }
  .zl.wahl { outline: 2px solid var(--leo-akzent); outline-offset: 1px; }
  .plus { color: var(--leo-stern-text); font-weight: 600; }
  .status { font-size: 12px; font-weight: 700; color: var(--leo-akzent); }
  .zl.thema .status { color: var(--leo-stern-text); }
  .zl.ka .status { color: inherit; }
  .wochenraster { margin-top: 12px; }
  .seite { padding: 18px 32px 40px; display: flex; flex-direction: column; gap: 16px; max-width: 1500px; }
  .seite > :global(*) { min-width: 0; max-width: 100%; }
  .kennzahlen { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; }
  .kennzahlen div { display: flex; flex-direction: column; gap: 2px; }
  .kennzahlen b { font-size: 28px; font-weight: 750; }
  .umschalter { display: inline-flex; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-pill); overflow: hidden; }
  .umschalter button { border: 0; background: var(--leo-karte); padding: 0 12px; min-height: 32px; color: var(--leo-leise); font-size: 12px; }
  .umschalter button[aria-pressed='true'] { background: var(--leo-akzent); color: var(--leo-auf-akzent); font-weight: 600; }
  .warnfeld { color: var(--leo-warnung); }
  .info { margin: 10px 0 0; line-height: 1.5; }
  /* Zeitstrahl: ein Kästchen je Block, Reihen in Abstufungen des Akzents (keine neuen Farben) */
  .strahl { display: flex; flex-wrap: wrap; gap: 3px; margin-top: 14px; }
  .kaestchen { width: 14px; height: 22px; border-radius: 3px; background: var(--leo-taste); border: 1px solid transparent; }
  .t0 { --ton: var(--leo-akzent); }
  .t1 { --ton: color-mix(in srgb, var(--leo-akzent) 62%, var(--leo-karte)); }
  .t2 { --ton: color-mix(in srgb, var(--leo-akzent) 82%, var(--leo-tinte)); }
  .t3 { --ton: color-mix(in srgb, var(--leo-akzent) 38%, var(--leo-karte)); }
  .kaestchen.t0, .kaestchen.t1, .kaestchen.t2, .kaestchen.t3 { background: var(--ton); }
  .kaestchen.klausur { background: var(--leo-stern); }
  .kaestchen.ausfall { background: transparent; border: 1px dashed var(--leo-leise); }
  .kaestchen.frei { background: transparent; width: 6px; }
  .kaestchen.vorbei { opacity: .45; }
  .kaestchen.heute { outline: 2px solid var(--leo-tinte); outline-offset: 1px; }
  .blockziele { margin-top: 10px; }
  .blockziele summary { cursor: pointer; color: var(--leo-akzent); font-size: var(--leo-text-s); }
  .reihenziele { grid-column: 2 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
  .reihenziele form { display: flex; flex-wrap: wrap; gap: 6px; max-width: 100%; }
  .reihenziele form input { width: 180px; max-width: 100%; }
  .reihenziele button { max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
  .reihenziele .kann { border-color: var(--leo-akzent); color: var(--leo-akzent); font-weight: 600; }
  .reihenziele [aria-pressed=true] { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .reihen { list-style: none; padding: 0; margin: 12px 0; display: grid; gap: 6px; }
  .reihen li + li { border-top: 1px solid var(--leo-linie-fein); padding-top: 10px; }
  .reihen li { display: grid; grid-template-columns: 10px minmax(160px, 1fr) auto 220px auto; gap: 10px; align-items: center; }
  .farbe { width: 10px; height: 30px; border-radius: 3px; background: var(--ton); }
  .zaehler { display: inline-flex; align-items: center; gap: 6px; }
  .zaehler b { min-width: 24px; text-align: center; }
  .mini { min-height: 32px; min-width: 32px; padding: 0 8px; }
  .zeitraum { display: flex; flex-direction: column; }
  .aktionen { display: inline-flex; gap: 4px; justify-content: flex-end; min-width: 220px; }
  .plan { list-style: none; padding: 0; margin: 12px 0; }
  .plan li { display: grid; grid-template-columns: 290px 1fr 240px auto; gap: 10px; align-items: center; padding: 8px 0; border-top: 1px dashed var(--leo-linie); }
  .plan.alt li { grid-template-columns: 290px 1fr 1fr; }
  .wann { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .material { grid-column: 1 / -1; padding: 6px 0 10px 20px; display: flex; flex-direction: column; gap: 6px; }
  .mat { min-height: 28px; padding: 0 10px; font-size: 12px; }
  .alles { margin-top: 12px; }
  .mischung { grid-column: 2 / -1; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .tk { border: 1px solid var(--leo-akzent); color: var(--leo-akzent); border-radius: var(--leo-r-pill); padding: 1px 8px; }
  .tk.null { border-style: dashed; border-color: var(--leo-linie); color: var(--leo-leise); }
  .chip { font-size: 12px; border-radius: var(--leo-r-pill); padding: 1px 8px; background: var(--leo-taste); }
  .chip.tk { background: var(--leo-akzent-hell); border-color: transparent; }
  .chip.ka { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-left: 3px solid var(--leo-akzent); border-radius: 6px; }
  .hilfe { min-width: 0; }
  .eigen { max-width: 200px; min-height: 32px; }

  .reihe { border-left: 4px solid var(--ton); padding-left: 6px; color: var(--leo-leise); }
  @media (max-width: 900px) {
    .seite { padding: 12px; }
    .plan li, .plan.alt li { grid-template-columns: 1fr; }
    .kennzahlen { grid-template-columns: repeat(3, 1fr); }
    .reihen li { grid-template-columns: 10px minmax(0, 1fr) auto; padding: 8px 0; border-top: 1px dashed var(--leo-linie-fein); }
    .reihen li .farbe { grid-row: 1 / span 4; height: 100%; }
    .mischung { grid-column: 2 / 4; }
    .reihen li > input { grid-column: 2 / 4; }
    .zaehler { grid-column: 2; grid-row: 2; }
    .aktionen { grid-column: 3; grid-row: 2; }
    .zeitraum { grid-column: 2 / 4; grid-row: 3; }
  }
  .datei { position: relative; overflow: hidden; cursor: pointer; }
  .datei input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .vorrat { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 10px; }
  .chip.vor { padding: 0 4px 0 0; gap: 0; border-style: dashed; }
  .los { border: 0; background: transparent; padding: 0 10px; min-height: 32px; color: var(--leo-tinte); }
  .los.leise { color: var(--leo-leise); padding: 0 6px; }
  .herkunft { display: flex; flex-direction: column; gap: 6px; }
  .hfeld p { margin: 2px 0 0; white-space: pre-line; font-size: var(--leo-text-m); }
  .herkunft > p { margin: 0; }
  .grenze { margin-top: var(--leo-a2); }
  .grenze summary { cursor: pointer; min-height: 32px; display: flex; align-items: center; }
  .grenze .feld { max-width: 340px; margin-top: var(--leo-a2); }
  /* Nur große Desktopfenster. Entscheidend ist die Breite nach Zoom und Skalierung. */
  @media (min-width: 1921px) {
    .seite { max-width: 3400px; margin-inline: auto; }
    .grobplan { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); }
    .demnaechst .stunden { max-height: 74dvh; overflow-y: auto; padding: 4px; scroll-padding: 6px; }
    .aktionen { flex-wrap: wrap; max-width: 310px; }
    .reihen li { grid-template-columns: 10px minmax(140px, 1fr) auto minmax(130px, 180px) minmax(220px, 310px); }
  }
</style>
