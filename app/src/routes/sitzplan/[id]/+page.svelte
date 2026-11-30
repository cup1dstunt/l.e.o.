<script lang="ts">
  // Sitzplan-Editor (E86): Erst den Raum aufbauen (leeres Feld antippen = Platz, freien Platz antippen = wieder leer),
  // dann setzen: Schüler ziehen oder antippen und Platz antippen. Niemand wird automatisch gesetzt (30.11.2026).
  // Ziehen läuft über Pointer-Events statt HTML-Drag-and-Drop: Das ließ sich auf dem iPad nicht ablegen.
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { schuelerVon, kurznameIn, name } from '$lib/hilfen';
  import { VORLAGEN, ausVorlage, ausEigener, alsVorlage, verteilen, lehrersicht, spaltenVorlage, setzen, feldUmschalten, aufstellungWechseln } from '$lib/sitzplan';
  import KursKopf from '$lib/ui/KursKopf.svelte';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id)!);
  const sp = $derived(kurs.sitzplan);
  const liste = $derived(schuelerVon(d, kurs));
  const kurzname = $derived(kurznameIn(liste)); // eindeutig bei gleichen Namen (B4)
  const platzVon = (sid: string) => Object.entries(sp.belegung).find(([, v]) => v === sid)?.[0];
  const ohnePlatz = $derived(liste.filter((s) => platzVon(s.id) === undefined));
  let gewaehlt = $state<string | null>(null); // Schüler-ID zum Setzen per Antippen

  function ablegen(sid: string, ziel: number) {
    setzen(sp, sid, ziel);
    speichern();
  }
  function platzKlick(i: number) {
    if (gezogen) return;
    if (gewaehlt) { ablegen(gewaehlt, i); gewaehlt = null; return; }
    if (sp.belegung[i]) { gewaehlt = sp.belegung[i]; return; }
    feldUmschalten(sp, i);
    speichern();
  }
  function entfernen(sid: string) {
    const p = platzVon(sid);
    if (p !== undefined) { delete sp.belegung[Number(p)]; speichern(); }
  }

  // ---------- Ziehen mit Finger, Stift und Maus ----------
  // Die Maus zieht sofort, Finger und Stift nach kurzem Halten: so bleibt Wischen zum Blättern möglich.
  type Zug = { sid: string; id: number; x0: number; y0: number; typ: string; aktiv: boolean; timer?: ReturnType<typeof setTimeout> };
  let zug: Zug | null = null;
  let geist = $state<{ sid: string; x: number; y: number } | null>(null);
  let ueber = $state<number | 'liste' | null>(null);
  let gezogen = false; // unterdrückt den Klick direkt nach dem Ablegen

  function zielAn(x: number, y: number): number | 'liste' | null {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const platz = el?.closest('[data-platz]') as HTMLElement | null;
    if (platz) return Number(platz.dataset.platz);
    return el?.closest('[data-liste]') ? 'liste' : null;
  }
  function aktivieren(x: number, y: number) {
    if (!zug) return;
    zug.aktiv = true;
    gewaehlt = null;
    geist = { sid: zug.sid, x, y };
    ueber = zielAn(x, y);
    navigator.vibrate?.(10);
  }
  function greifen(e: PointerEvent, sid: string) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    beenden();
    zug = { sid, id: e.pointerId, x0: e.clientX, y0: e.clientY, typ: e.pointerType, aktiv: false };
    if (e.pointerType !== 'mouse') zug.timer = setTimeout(() => zug && aktivieren(zug.x0, zug.y0), 220);
  }
  function bewegen(e: PointerEvent) {
    if (!zug || e.pointerId !== zug.id) return;
    if (!zug.aktiv) {
      if (Math.hypot(e.clientX - zug.x0, e.clientY - zug.y0) < 8) return;
      if (zug.typ !== 'mouse') { beenden(); return; } // vor dem Halten bewegt: das ist Blättern
      aktivieren(e.clientX, e.clientY);
    }
    geist = { sid: zug.sid, x: e.clientX, y: e.clientY };
    ueber = zielAn(e.clientX, e.clientY);
  }
  function loslassen(e: PointerEvent) {
    if (!zug || e.pointerId !== zug.id) return;
    if (zug.aktiv) {
      const ziel = zielAn(e.clientX, e.clientY);
      if (typeof ziel === 'number') ablegen(zug.sid, ziel);
      else if (ziel === 'liste') entfernen(zug.sid);
      gezogen = true;
      setTimeout(() => (gezogen = false), 0);
    }
    beenden();
  }
  function beenden() {
    if (zug?.timer) clearTimeout(zug.timer);
    zug = null;
    geist = null;
    ueber = null;
  }
  onMount(() => {
    // Während gezogen wird, darf die Seite nicht mitscrollen (Safari braucht dafür einen nicht-passiven Listener)
    const halten = (e: TouchEvent) => { if (zug?.aktiv) e.preventDefault(); };
    document.addEventListener('touchmove', halten, { passive: false });
    window.addEventListener('pointermove', bewegen);
    window.addEventListener('pointerup', loslassen);
    window.addEventListener('pointercancel', beenden);
    return () => {
      document.removeEventListener('touchmove', halten);
      window.removeEventListener('pointermove', bewegen);
      window.removeEventListener('pointerup', loslassen);
      window.removeEventListener('pointercancel', beenden);
    };
  });

  // ---------- Vorlagen ----------
  const eigene = $derived(d.einstellungen.eigeneVorlagen ?? []);
  const vorlagenName = (id: string) => eigene.find((v) => v.id === id)?.name ?? VORLAGEN.find((v) => v.id === id)?.name;
  function vorlage(id: string) {
    const alt = JSON.parse(JSON.stringify(kurs.sitzplan));
    const ev = eigene.find((v) => v.id === id);
    kurs.sitzplan = aufstellungWechseln(alt, ev ? ausEigener(ev) : ausVorlage(id));
    speichern();
    zeige(`Vorlage „${vorlagenName(id)}“`, () => { kurs.sitzplan = alt; speichern(); });
  }
  // Eigene Vorlagen (E86): aktuelle Tische unter einem Namen merken, ohne Dialog direkt in der Werkzeugleiste
  let neuerName = $state<string | null>(null);
  function vorlageSpeichern() {
    const n = neuerName?.trim();
    if (!n) return;
    const vorhanden = eigene.find((v) => v.name.toLowerCase() === n.toLowerCase());
    const v = alsVorlage(sp, vorhanden?.id ?? 'eigen-' + neueId(), n);
    d.einstellungen.eigeneVorlagen = [...eigene.filter((x) => x.id !== v.id), v];
    sp.vorlage = v.id;
    speichern();
    zeige(vorhanden ? `Vorlage „${n}“ aktualisiert` : `Vorlage „${n}“ gespeichert, gilt für alle Klassen`);
    neuerName = null;
  }
  function vorlageLoeschen(id: string) {
    const alt = [...eigene];
    d.einstellungen.eigeneVorlagen = eigene.filter((v) => v.id !== id);
    speichern();
    zeige(`Vorlage gelöscht, der Sitzplan bleibt`, () => { d.einstellungen.eigeneVorlagen = alt; speichern(); });
  }
  function neuVerteilen(art: 'abc' | 'zufall' | 'leeren') {
    const alt = { ...sp.belegung };
    const ids = liste.map((s) => s.id);
    if (art === 'zufall') ids.sort(() => Math.random() - 0.5);
    if (art === 'leeren') sp.belegung = {};
    else verteilen(sp, ids);
    speichern();
    zeige(art === 'abc' ? 'Alphabetisch gesetzt' : art === 'zufall' ? 'Zufällig gesetzt' : 'Alle vom Platz genommen', () => { sp.belegung = alt; speichern(); });
  }
  function groesse(dsp: number, dre: number) {
    const neuS = Math.max(2, Math.min(14, sp.spalten + dsp));
    const neuR = Math.max(2, Math.min(12, sp.reihen + dre));
    const tische: boolean[] = [];
    const bel: Record<number, string> = {};
    for (let r = 0; r < neuR; r++) for (let s = 0; s < neuS; s++) {
      const altI = r * sp.spalten + s;
      const drin = r < sp.reihen && s < sp.spalten;
      tische.push(drin ? sp.tische[altI] : false);
      if (drin && sp.belegung[altI]) bel[r * neuS + s] = sp.belegung[altI];
    }
    kurs.sitzplan = { ...sp, spalten: neuS, reihen: neuR, tische, belegung: bel };
    speichern();
  }
  const sch = (sid: string) => d.schueler.find((x) => x.id === sid);
  const plaetze = $derived(sp.tische.filter(Boolean).length);
</script>

<svelte:head><title>{kurs?.name} · Sitzplan</title></svelte:head>

{#if kurs}
  <KursKopf {kurs} aktiv="sitzplan" />
  <div class="seite">
    <div class="werkzeug karte">
      <label class="feld"><span>Vorlage</span>
        <select value={sp.vorlage} onchange={(e) => vorlage((e.currentTarget as HTMLSelectElement).value)}>
          <optgroup label="Vorlagen">{#each VORLAGEN as v}<option value={v.id}>{v.name}</option>{/each}</optgroup>
          {#if eigene.length}<optgroup label="Eigene">{#each eigene as v}<option value={v.id}>{v.name}</option>{/each}</optgroup>{/if}
        </select>
      </label>
      {#if neuerName === null}
        <button class="pille" onclick={() => (neuerName = vorlagenName(sp.vorlage) && eigene.some((v) => v.id === sp.vorlage) ? vorlagenName(sp.vorlage)! : '')}>Als Vorlage merken</button>
        {#if eigene.some((v) => v.id === sp.vorlage)}<button class="pille" onclick={() => vorlageLoeschen(sp.vorlage)}>Vorlage löschen</button>{/if}
      {:else}
        <form class="zeile klein" onsubmit={(e) => { e.preventDefault(); vorlageSpeichern(); }}>
          <!-- svelte-ignore a11y_autofocus -->
          <input class="eingabe vname" bind:value={neuerName} placeholder="z. B. Raum 204" aria-label="Name der Vorlage" autofocus />
          <button class="knopf" type="submit" disabled={!neuerName.trim()}>Merken</button>
          <button class="knopf leise" type="button" onclick={() => (neuerName = null)}>Abbrechen</button>
        </form>
      {/if}
      <div class="zeile klein">Raster
        <button class="mini" onclick={() => groesse(-1, 0)} aria-label="Spalte weniger">−</button>{sp.spalten}<button class="mini" onclick={() => groesse(1, 0)} aria-label="Spalte mehr">+</button>
        ×
        <button class="mini" onclick={() => groesse(0, -1)} aria-label="Reihe weniger">−</button>{sp.reihen}<button class="mini" onclick={() => groesse(0, 1)} aria-label="Reihe mehr">+</button>
      </div>
      <span class="raum"></span>
      <button class="knopf leise" onclick={() => neuVerteilen('abc')}>Alphabetisch setzen</button>
      <button class="knopf leise" onclick={() => neuVerteilen('zufall')}>Zufällig setzen</button>
      {#if Object.keys(sp.belegung).length}<button class="knopf leise" onclick={() => neuVerteilen('leeren')}>Alle vom Platz</button>{/if}
    </div>

    <div class="bereich">
      <section class="karte raumplan">
        <p class="klein leise sicht">Lehrersicht: du schaust von vorne auf die Klasse.</p>
        <div class="wisch"><div class="raster" style:grid-template-columns={spaltenVorlage(sp, 48, 'minmax(36px, 0.6fr)')}>
          <!-- Lehrersicht (E91): Raster um 180° gedreht, vorne (Reihe 0) ist unten -->
          {#each lehrersicht(sp.tische.length) as i (i)}
            {@const tisch = sp.tische[i]}
            {@const s = sp.belegung[i] ? sch(sp.belegung[i]) : undefined}
            <button class="zelle" class:tisch class:belegt={!!s} class:auswahl={!!s && gewaehlt === s.id} class:ziel={ueber === i} class:wartet={!!gewaehlt && !s}
              class:gezogen={!!s && geist?.sid === s.id}
              data-platz={i}
              aria-label={tisch ? (s ? `Platz von ${name(s)}` : 'freier Platz') : 'kein Platz, antippen legt einen an'}
              onpointerdown={(e) => { if (s) greifen(e, s.id); }}
              onclick={() => platzKlick(i)}>
              {#if s}{kurzname(s)}{:else if tisch}<span class="leise">frei</span>{/if}
            </button>
          {/each}
        </div></div>
        <div class="tafel klein leise">Lehrertisch · Tafel</div>
        <p class="klein leise">{plaetze} Plätze · {liste.length} Schüler. Leeres Feld antippen legt einen Platz an, freien Platz antippen entfernt ihn. Schüler ziehen (am iPad kurz halten) oder antippen und dann Platz antippen. Auf einen besetzten Platz tauscht.</p>
      </section>

      <aside class="karte" class:ziel={ueber === 'liste'} data-liste role="region" aria-label="Ohne Platz">
        <h2>Ohne Platz <span class="leise klein">{ohnePlatz.length}</span></h2>
        <p class="klein leise">Hierher ziehen nimmt jemanden vom Platz.</p>
        <div class="namen">
          {#each ohnePlatz as s (s.id)}
            <button class="name" class:auswahl={gewaehlt === s.id} class:gezogen={geist?.sid === s.id}
              onpointerdown={(e) => greifen(e, s.id)}
              onclick={() => { if (!gezogen) gewaehlt = gewaehlt === s.id ? null : s.id; }}>{name(s)}</button>
          {/each}
          {#if ohnePlatz.length === 0}<p class="leise klein">Alle haben einen Platz.</p>{/if}
        </div>
        {#if gewaehlt}
          <p class="klein">Gewählt: <b>{name(sch(gewaehlt)!)}</b>, jetzt Platz antippen.</p>
          {#if platzVon(gewaehlt) !== undefined}<button class="knopf leise" onclick={() => { if (gewaehlt) entfernen(gewaehlt); gewaehlt = null; }}>Vom Platz nehmen</button>{/if}
        {/if}
      </aside>
    </div>
  </div>
  {#if geist}
    {@const g = sch(geist.sid)}
    <div class="geist" style:left="{geist.x}px" style:top="{geist.y}px" aria-hidden="true">{g ? name(g) : ''}</div>
  {/if}
{/if}

<style>
  .seite { padding: 18px 32px 40px; display: flex; flex-direction: column; gap: 16px; }
  .werkzeug { display: flex; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
  .vname { width: 160px; min-height: 36px; }
  .mini { width: 32px; height: 32px; border: 1px solid var(--leo-linie); background: var(--leo-karte); border-radius: var(--leo-r-s); margin: 0 4px; }
  .bereich { display: grid; grid-template-columns: 1fr 280px; gap: 16px; align-items: start; }
  .tafel { text-align: center; border-top: 3px solid var(--leo-linie); margin: 16px 20% 12px; padding-top: 4px; }
  .sicht { margin: 0 0 12px; text-align: center; }
  .wisch { overflow-x: auto; }
  .raster { display: grid; gap: 6px; }
  .zelle { min-height: 56px; border: 1px dashed transparent; border-radius: var(--leo-r-m); background: transparent; font-size: 13px; font-weight: 600; padding: 4px; overflow: hidden; text-overflow: ellipsis; }
  .zelle:not(.tisch) { border-color: var(--leo-linie-fein); }
  .zelle.wartet { border-color: var(--leo-akzent); border-style: dashed; }
  .zelle.ziel, aside.ziel { outline: 3px solid var(--leo-akzent); outline-offset: 1px; }
  .zelle, .name { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  .gezogen { opacity: 0.4; }
  .geist { position: fixed; z-index: 50; pointer-events: none; transform: translate(-50%, -120%); background: var(--leo-karte); border: 2px solid var(--leo-akzent);
    border-radius: var(--leo-r-m); padding: 8px 12px; font-weight: 600; box-shadow: 0 6px 18px rgb(0 0 0 / 0.18); white-space: nowrap; }
  .zelle.tisch { background: var(--leo-flaeche-leise); border: 1px solid var(--leo-linie); }
  .zelle.belegt { background: var(--leo-karte); cursor: grab; }
  .zelle.auswahl, .name.auswahl { background: var(--leo-auswahl); border: 2px solid var(--leo-akzent); }
  .namen { display: flex; flex-direction: column; gap: 6px; margin-top: 10px; }
  .name { text-align: left; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); padding: 10px 12px; cursor: grab; }
  aside h2 { display: flex; gap: 8px; align-items: baseline; }
  @media (max-width: 900px) { .bereich { grid-template-columns: 1fr; } .seite { padding: 12px; } .zelle { font-size: 11px; min-height: 48px; padding: 2px; white-space: normal; overflow-wrap: break-word; hyphens: auto; line-height: 1.2; } .raster { gap: 4px; } }
</style>
