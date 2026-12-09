<script lang="ts">
  // Sitzplan-Editor (E86, E145, E146, E162): Erst den Raum aufbauen (Rastergröße, Gang-Schalter zwischen Spalten und
  // Reihen, Raumkanten für Fenster und Tür; jedes Feld ist ein freier Platz), dann setzen: Schüler ziehen oder
  // antippen und Platz antippen. Niemand wird automatisch gesetzt. Je Raum eine eigene Sitzordnung; der Aufbau eines
  // Raums gilt für alle Klassen in diesem Raum.
  // Ziehen läuft über Pointer-Events statt HTML-Drag-and-Drop: Das ließ sich auf dem iPad nicht ablegen.
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { schuelerVon, kurznameIn, name } from '$lib/hilfen';
  import { VORLAGEN, ausVorlage, ausEigener, alsVorlage, verteilen, setzen, aufstellungWechseln, rasterLage, gangUmschalten,
    kanteUmschalten, rasterAendern, wegfallend, GRENZE, alleSitzplaene, raumSpeichern, raumZuordnen, raumEntfernen, gleicherRaum,
    zufallMitRegeln, klausurSitzplan } from '$lib/sitzplan';
  import type { Kante, Sitzplan } from '$lib/typen';
  import KursKopf from '$lib/ui/KursKopf.svelte';
  import NamenQuiz from '$lib/ui/NamenQuiz.svelte';
  // Namen lernen (D10, E196): Quiz statt Editor, ?lernen=1 öffnet es direkt
  let lernen = $state(page.url.searchParams.has('lernen'));

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id)!);
  const plaene = $derived(alleSitzplaene(kurs));
  // Startraum: aus der Live-Stunde (?raum=…), sonst der Hauptplan
  const startRaum = page.url.searchParams.get('raum') ?? '';
  let wahl = $state(Math.max(0, alleSitzplaene(d.kurse.find((k) => k.id === page.params.id)!).findIndex((p) => gleicherRaum(p.raum, startRaum))));
  const sp = $derived(plaene[Math.min(wahl, plaene.length - 1)]);
  const lage = $derived(rasterLage(sp, { min: 48, leer: 'minmax(36px, 0.6fr)', marken: true }));

  /** Ganzen Sitzplan-Stand merken (alle Klassen, Räume), für Rückgängig nach Änderungen am Raum */
  function standMerken() {
    const kurse = d.kurse.map((k) => ({ k, sitzplan: $state.snapshot(k.sitzplan), sitzplaene: $state.snapshot(k.sitzplaene) }));
    const raeume = $state.snapshot(d.einstellungen.raeume);
    return () => {
      for (const x of kurse) { x.k.sitzplan = x.sitzplan as Sitzplan; if (x.sitzplaene) x.k.sitzplaene = x.sitzplaene as Sitzplan[]; else delete x.k.sitzplaene; }
      if (raeume) d.einstellungen.raeume = raeume; else delete d.einstellungen.raeume;
      speichern();
    };
  }
  /** Nach jeder Änderung am Aufbau: Raum für alle Klassen übernehmen und speichern. */
  function aufbauGeaendert(zurueck?: () => void) {
    const weg = raumSpeichern(d, sp);
    speichern();
    if (weg) zeige(`Raum ${sp.raum} geändert: ${weg} Schüler in anderen Klassen ohne Platz`, zurueck);
  }
  function ersetzen(neu: Sitzplan) {
    const i = Math.min(wahl, plaene.length - 1);
    if (i === 0) kurs.sitzplan = neu;
    else kurs.sitzplaene![i - 1] = neu;
  }

  // ---------- Räume ----------
  const raumVorschlaege = $derived([...new Set([kurs.raum, ...d.stundenplan.filter((s) => s.kursId === kurs.id).map((s) => s.raum ?? ''), ...(d.einstellungen.raeume ?? []).map((r) => r.name)]
    .filter((r): r is string => !!r && !plaene.some((p) => gleicherRaum(p.raum, r))))]);
  let neuerRaum = $state<string | null>(null);
  function raumAnlegen() {
    const n = neuerRaum?.trim();
    if (!n) return;
    const zurueck = standMerken();
    const plan = raumZuordnen(d, kurs, n);
    wahl = alleSitzplaene(kurs).indexOf(plan);
    speichern();
    neuerRaum = null;
    zeige(`Raum ${plan.raum}: Aufbau gilt für alle Klassen in diesem Raum`, zurueck);
  }
  function raumWeg() {
    const zurueck = standMerken();
    const name = sp.raum;
    raumEntfernen(kurs, sp);
    wahl = 0;
    speichern();
    zeige(`Sitzordnung für ${name} entfernt`, zurueck);
  }
  const liste = $derived(schuelerVon(d, kurs));
  const kurzname = $derived(kurznameIn(liste, d.einstellungen.kurzname)); // eindeutig bei gleichen Namen (B4)
  const platzVon = (sid: string) => Object.entries(sp.belegung).find(([, v]) => v === sid)?.[0];
  const ohnePlatz = $derived(liste.filter((s) => platzVon(s.id) === undefined));
  let gewaehlt = $state<string | null>(null); // Schüler-ID zum Setzen per Antippen
  let klausurModus = $state(false);

  const wunschVon = (sid: string) => kurs.sitzWuensche?.[sid] ?? {};
  function wunschUmschalten(sid: string, feld: 'vorne' | 'fest') {
    const aktuell = { ...(kurs.sitzWuensche?.[sid] ?? {}) };
    if (aktuell[feld]) delete aktuell[feld];
    else aktuell[feld] = true;
    const alle = { ...(kurs.sitzWuensche ?? {}) };
    if (aktuell.vorne || aktuell.fest) alle[sid] = aktuell;
    else delete alle[sid];
    if (Object.keys(alle).length) kurs.sitzWuensche = alle;
    else delete kurs.sitzWuensche;
    speichern();
  }

  function ablegen(sid: string, ziel: number) {
    setzen(sp, sid, ziel);
    speichern();
  }
  function platzKlick(i: number) {
    if (gezogen) return;
    if (gewaehlt) { ablegen(gewaehlt, i); gewaehlt = null; return; }
    if (sp.belegung[i]) gewaehlt = sp.belegung[i];
  }
  function gang(art: 'spalte' | 'reihe', g: number) {
    gangUmschalten(sp, art, g);
    aufbauGeaendert();
  }
  const KANTE_TEXT = { fenster: 'Fenster', tuer: 'Tür' } as const;
  const KANTEN: Kante[] = ['hinten', 'links', 'rechts'];
  function kante(k: Kante) {
    kanteUmschalten(sp, k);
    aufbauGeaendert();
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
    const zurueck = standMerken();
    const ev = eigene.find((v) => v.id === id);
    const neu = aufstellungWechseln($state.snapshot(sp) as Sitzplan, ev ? ausEigener(ev) : ausVorlage(id));
    ersetzen(neu);
    const weg = raumSpeichern(d, plaene[Math.min(wahl, plaene.length - 1)]);
    speichern();
    zeige(`Vorlage „${vorlagenName(id)}“${weg ? `, ${weg} Schüler in anderen Klassen ohne Platz` : ''}`, zurueck);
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
  function neuVerteilen(art: 'abc' | 'zufall' | 'klausur' | 'leeren') {
    const alt = { ...sp.belegung };
    const altKlausur = klausurModus;
    const ids = liste.map((s) => s.id);
    if (art === 'leeren') {
      sp.belegung = {};
      klausurModus = false;
      speichern();
      zeige('Alle vom Platz genommen', () => { sp.belegung = alt; klausurModus = altKlausur; speichern(); });
      return;
    }
    if (art === 'klausur') {
      const erg = klausurSitzplan(sp, ids);
      klausurModus = true;
      speichern();
      zeige(erg.ohnePlatz ? `Klausur-Sitzplan: ${erg.ohnePlatz} ohne Platz` : 'Klausur-Sitzplan gesetzt', () => {
        sp.belegung = alt;
        klausurModus = altKlausur;
        speichern();
      });
      return;
    }
    klausurModus = false;
    if (art === 'zufall') {
      const erg = zufallMitRegeln(sp, ids, { regeln: kurs.gruppenRegeln, wuensche: kurs.sitzWuensche });
      speichern();
      zeige(erg.kosten > 0 ? 'Zufällig gesetzt (nicht alle Wünsche/Regeln erfüllbar)' : 'Zufällig mit Regeln gesetzt', () => {
        sp.belegung = alt;
        klausurModus = altKlausur;
        speichern();
      });
      return;
    }
    verteilen(sp, ids);
    speichern();
    zeige('Alphabetisch gesetzt', () => { sp.belegung = alt; klausurModus = altKlausur; speichern(); });
  }
  // Rastergröße (E162): gilt für alle Sitzordnungen im selben Raum. Verkleinern nimmt nur eine Spalte bzw. Reihe,
  // in der in keiner dieser Klassen jemand sitzt; sonst bleibt das Raster, und ein Hinweis sagt warum.
  const gleicherAufbau = $derived(sp.raum ? d.kurse.flatMap((k) => alleSitzplaene(k)).filter((p) => p === sp || gleicherRaum(p.raum, sp.raum)) : [sp]);
  const kleinerGeht = $derived({ spalte: wegfallend(gleicherAufbau, 'spalte') >= 0, reihe: wegfallend(gleicherAufbau, 'reihe') >= 0 });
  function groesse(art: 'spalte' | 'reihe', schritt: 1 | -1) {
    const plaene = [sp, ...gleicherAufbau.filter((p) => p !== sp)];
    const zurueck = standMerken();
    const r = rasterAendern(plaene, art, schritt);
    if (r === 'besetzt') {
      const andere = plaene.length > 1 ? ' (auch in den anderen Klassen in diesem Raum)' : '';
      zeige(`In jeder ${art === 'spalte' ? 'Spalte' : 'Reihe'} sitzt jemand${andere}. Erst jemanden vom Platz nehmen, dann verkleinern.`);
      return;
    }
    if (r === 'grenze') return;
    aufbauGeaendert(zurueck);
    if (schritt < 0) zeige(`${art === 'spalte' ? 'Leere Spalte' : 'Leere Reihe'} entfernt, alle bleiben sitzen`, zurueck);
  }
  const sch = (sid: string) => d.schueler.find((x) => x.id === sid);
  const plaetze = $derived(sp.tische.filter(Boolean).length);
</script>

<svelte:head><title>{kurs?.name} · Sitzplan</title></svelte:head>

{#if kurs}
  <KursKopf {kurs} aktiv="sitzplan" />
  <div class="seite">
    <div class="raeume" role="group" aria-label="Räume">
      <span class="klein leise">Raum</span>
      {#each plaene as p, i (i)}
        <button class="pille" aria-pressed={p === sp} onclick={() => (wahl = i)}>{p.raum ?? 'ohne Raum'}</button>
      {/each}
      {#if neuerRaum === null}
        <button class="pille" onclick={() => (neuerRaum = raumVorschlaege[0] ?? '')}>+ Raum</button>
      {:else}
        <form class="zeile klein" onsubmit={(e) => { e.preventDefault(); raumAnlegen(); }}>
          <!-- svelte-ignore a11y_autofocus -->
          <input class="eingabe vname" bind:value={neuerRaum} list="raum-vorschlaege" placeholder="z. B. 2.14" aria-label="Raum" autofocus />
          <datalist id="raum-vorschlaege">{#each raumVorschlaege as r}<option value={r}></option>{/each}</datalist>
          <button class="knopf" type="submit" disabled={!neuerRaum.trim()}>Anlegen</button>
          <button class="knopf leise" type="button" onclick={() => (neuerRaum = null)}>Abbrechen</button>
        </form>
      {/if}
      {#if sp.raum}
        <span class="klein leise">Der Aufbau von {sp.raum} gilt für alle Klassen in diesem Raum, die Sitzordnung nur für {kurs.klasse || kurs.name}.</span>
        <button class="knopf leise" onclick={raumWeg}>{plaene.length > 1 || sp !== kurs.sitzplan ? 'Sitzordnung entfernen' : 'Raum lösen'}</button>
      {:else}
        <span class="klein leise">Leg den Raum an, dann gilt sein Aufbau für alle Klassen dort, und die Live-Stunde nimmt die passende Sitzordnung.</span>
      {/if}
    </div>

    {#if lernen}
      <NamenQuiz plan={sp} schueler={liste} {name} {kurzname} schliessen={() => (lernen = false)} />
    {:else}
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
      <!-- Raster beschriftet (UI-Runde 01.12.): vorher „− 6 + × − 5 +“ ohne Erklärung -->
      <div class="zeile klein rastergroesse" role="group" aria-label="Rastergröße">
        <span class="paar"><span class="leise">Spalten</span>
        <button class="mini" class:gesperrt={!kleinerGeht.spalte} disabled={sp.spalten <= GRENZE.spalte[0]} onclick={() => groesse('spalte', -1)}
          aria-label={kleinerGeht.spalte ? 'Spalte weniger (nur eine leere)' : 'Spalte weniger: in jeder Spalte sitzt jemand'}>−</button><b class="zahl">{sp.spalten}</b><button class="mini" disabled={sp.spalten >= GRENZE.spalte[1]} onclick={() => groesse('spalte', 1)} aria-label="Spalte mehr">+</button></span>
        <span class="paar"><span class="leise trenn">Reihen</span>
        <button class="mini" class:gesperrt={!kleinerGeht.reihe} disabled={sp.reihen <= GRENZE.reihe[0]} onclick={() => groesse('reihe', -1)}
          aria-label={kleinerGeht.reihe ? 'Reihe weniger (nur eine leere)' : 'Reihe weniger: in jeder Reihe sitzt jemand'}>−</button><b class="zahl">{sp.reihen}</b><button class="mini" disabled={sp.reihen >= GRENZE.reihe[1]} onclick={() => groesse('reihe', 1)} aria-label="Reihe mehr">+</button></span>
      </div>
      <span class="raum"></span>
      <button class="knopf leise" onclick={() => (lernen = true)} disabled={!Object.keys(sp.belegung).length} title="Sitzplan-Quiz ohne Fotos">Namen lernen</button>
      <button class="knopf leise" onclick={() => neuVerteilen('abc')}>Alphabetisch setzen</button>
      <button class="knopf leise" onclick={() => neuVerteilen('zufall')} title="Berücksichtigt Gruppenregeln und Platzwünsche">Zufällig setzen</button>
      <button class="pille" aria-pressed={klausurModus} onclick={() => neuVerteilen('klausur')} title="Mit möglichst großem Abstand im Schachbrett setzen und Nachteilsausgleich hervorheben">Klausur-Sitzplan</button>
      {#if Object.keys(sp.belegung).length}<button class="knopf leise" onclick={() => neuVerteilen('leeren')}>Alle vom Platz</button>{/if}
    </div>

    <div class="bereich">
      <section class="karte raumplan">
        <p class="klein leise sicht">Lehrersicht: du schaust von vorne auf die Klasse.</p>
        <div class="raum">
          {#each KANTEN as k (k)}
            <button class="kante {k} {sp.kanten?.[k] ?? 'wand'}" onclick={() => kante(k)}
              aria-label="Kante {k}: {sp.kanten?.[k] ? KANTE_TEXT[sp.kanten[k]!] : 'Wand'}, antippen wechselt Wand, Fenster, Tür">
              <span>{sp.kanten?.[k] ? KANTE_TEXT[sp.kanten[k]!] : 'Wand'}</span>
            </button>
          {/each}
          <div class="wisch"><div class="raster" style:grid-template-columns={lage.spalten} style:grid-template-rows={lage.reihen}>
            <!-- Gang-Schalter: ein Tipp zwischen zwei Spalten oder Reihen macht dort einen Gang (E146) -->
            {#each lage.spaltenGaenge as g (g.g)}
              <button class="gangschalter senkrecht" class:an={g.an} style:grid-column={g.spalte} style:grid-row="1"
                aria-pressed={g.an} aria-label="Gang zwischen zwei Spalten" onclick={() => gang('spalte', g.g)}></button>
            {/each}
            {#each lage.reihenGaenge as g (g.g)}
              <button class="gangschalter waagrecht" class:an={g.an} style:grid-column="1" style:grid-row={g.reihe}
                aria-pressed={g.an} aria-label="Gang zwischen zwei Reihen" onclick={() => gang('reihe', g.g)}></button>
            {/each}
            {#each lage.spaltenGaenge.filter((g) => g.an) as g (g.g)}<div class="gangflaeche" style:grid-column={g.spalte} style:grid-row="2 / -1"></div>{/each}
            {#each lage.reihenGaenge.filter((g) => g.an) as g (g.g)}<div class="gangflaeche" style:grid-column="2 / -1" style:grid-row={g.reihe}></div>{/each}
            <!-- Lehrersicht (E91): vorne (Reihe 0) ist unten, Spalten gespiegelt -->
            {#each sp.tische as tisch, i (i)}
              {@const s = sp.belegung[i] ? sch(sp.belegung[i]) : undefined}
              {@const z = lage.zelle(i)}
              {@const w = s ? wunschVon(s.id) : undefined}
              <button class="zelle" class:tisch class:belegt={!!s} class:auswahl={!!s && gewaehlt === s.id} class:ziel={ueber === i} class:wartet={!!gewaehlt && !s}
                class:gezogen={!!s && geist?.sid === s.id}
                class:nta-platz={klausurModus && !!s?.nta}
                style:grid-column={z.spalte} style:grid-row={z.reihe}
                data-platz={i}
                aria-label={s ? `Platz von ${name(s)}${s.nta ? ` (${s.nta})` : ''}` : 'freier Platz'}
                onpointerdown={(e) => { if (s) greifen(e, s.id); }}
                onclick={() => platzKlick(i)}>
                {#if s}
                  <span class="zname">{kurzname(s)}</span>
                  {#if w?.fest || w?.vorne || (klausurModus && s.nta)}
                    <span class="zmerk">
                      {#if w?.fest}<span class="merk" title="Fester Platz">fix</span>{/if}
                      {#if w?.vorne}<span class="merk" title="Vorne sitzen">vorne</span>{/if}
                      {#if klausurModus && s.nta}<span class="nta-merk" title="Nachteilsausgleich: {s.nta}">N</span>{/if}
                    </span>
                  {/if}
                {:else}<span class="leise">frei</span>{/if}
              </button>
            {/each}
          </div></div>
        </div>
        <div class="tafel klein leise">Lehrertisch · Tafel</div>
        <p class="klein leise">{plaetze} Plätze · {liste.length} Schüler. Jedes Feld ist ein freier Platz. Raster − nimmt nur eine leere Spalte oder Reihe weg, niemand verliert seinen Platz. Striche oben und links zwischen den Feldern schalten Gänge, die Ränder Wand, Fenster und Tür. Schüler ziehen (am iPad kurz halten) oder antippen und dann Platz antippen. Auf einen besetzten Platz tauscht.</p>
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
          {@const w = wunschVon(gewaehlt)}
          <div class="wunschbox">
            <p class="klein">Gewählt: <b>{name(sch(gewaehlt)!)}</b>, jetzt Platz antippen.</p>
            <div class="zeile wrap" role="group" aria-label="Platzwünsche">
              <button class="pille" aria-pressed={!!w.vorne} onclick={() => wunschUmschalten(gewaehlt!, 'vorne')}>Vorne sitzen</button>
              <button class="pille" aria-pressed={!!w.fest} onclick={() => wunschUmschalten(gewaehlt!, 'fest')}>Fester Platz</button>
            </div>
            {#if platzVon(gewaehlt) !== undefined}<button class="knopf leise" onclick={() => { if (gewaehlt) entfernen(gewaehlt); gewaehlt = null; }}>Vom Platz nehmen</button>{/if}
          </div>
        {/if}
      </aside>
    </div>
    {/if}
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
  .mini:disabled { opacity: 0.35; }
  .mini.gesperrt { color: var(--leo-leise); border-style: dashed; }
  .rastergroesse { flex-wrap: wrap; gap: 2px; }
  .rastergroesse { column-gap: 14px; row-gap: 6px; }
  .paar { display: inline-flex; align-items: center; gap: 2px; white-space: nowrap; }
  .rastergroesse b { min-width: 20px; text-align: center; font-size: var(--leo-text-m); }
  @media (pointer: coarse) { .mini { width: 44px !important; height: 44px !important; } }
  .mini { width: 36px; height: 36px; border: 1px solid var(--leo-linie); background: var(--leo-karte); border-radius: var(--leo-r-s); margin: 0 4px; }
  .bereich { display: grid; grid-template-columns: 1fr 280px; gap: 16px; align-items: start; }
  /* Raumplan bleibt stehen, nur die Liste „Ohne Platz“ scrollt (30.11.2026) */
  .raumplan { position: sticky; top: 12px; }
  aside { position: sticky; top: 12px; max-height: calc(100dvh - 24px - var(--unten, 0px)); overflow-y: auto; overscroll-behavior: contain; }
  .tafel { text-align: center; border-top: 3px solid var(--leo-linie); margin: 16px 20% 12px; padding-top: 4px; }
  .sicht { margin: 0 0 12px; text-align: center; }
  .wisch { overflow-x: auto; }
  .raeume { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .raum { display: grid; grid-template-columns: 26px minmax(0, 1fr) 26px; grid-template-rows: 26px auto; gap: 6px; }
  .raum > .wisch { grid-column: 2; grid-row: 2; }
  .kante { border: 1px dashed var(--leo-linie); background: transparent; border-radius: var(--leo-r-s); color: var(--leo-leise); font-size: 11px; padding: 0; min-width: 0; }
  .kante.hinten { grid-column: 2; grid-row: 1; }
  .kante.links { grid-column: 1; grid-row: 2; }
  .kante.rechts { grid-column: 3; grid-row: 2; }
  .kante.links span, .kante.rechts span { writing-mode: vertical-rl; }
  .kante.fenster { border: 4px double var(--leo-akzent); color: var(--leo-akzent); font-weight: 600; }
  .kante.tuer { border: 2px solid var(--leo-tinte); color: var(--leo-tinte); font-weight: 600; background: var(--leo-flaeche-leise); }
  .raster { display: grid; --fuge: 6px; --gang: 28px; }
  .gangschalter { position: relative; z-index: 1; border: 0; background: transparent; padding: 0; justify-self: center; align-self: center; }
  .gangschalter.senkrecht { width: 28px; height: 24px; margin: 0 -14px; }
  .gangschalter.waagrecht { width: 24px; height: 28px; margin: -14px 0; }
  .gangschalter::after { content: ''; position: absolute; inset: 0; margin: auto; background: var(--leo-linie); border-radius: 2px; }
  .gangschalter.senkrecht::after { width: 2px; height: 16px; }
  .gangschalter.waagrecht::after { width: 16px; height: 2px; }
  .gangschalter.an::after { background: var(--leo-akzent); }
  .gangschalter.senkrecht.an::after { width: 14px; }
  .gangschalter.waagrecht.an::after { height: 14px; }
  .gangflaeche { background: repeating-linear-gradient(45deg, transparent 0 6px, var(--leo-linie-fein) 6px 8px); border-radius: var(--leo-r-s); pointer-events: none; }
  .zelle { min-height: 56px; border: 1px dashed transparent; border-radius: var(--leo-r-m); background: transparent; font-size: 13px; font-weight: 600; padding: 4px; overflow: hidden; text-overflow: ellipsis; }
  .zelle:not(.tisch) { border-color: var(--leo-linie-fein); }
  .zelle.wartet { border-color: var(--leo-akzent); border-style: dashed; }
  .zelle.ziel, aside.ziel { outline: 3px solid var(--leo-akzent); outline-offset: 1px; }
  .zelle, .name { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
  .gezogen { opacity: 0.4; }
  .geist { position: fixed; z-index: 50; pointer-events: none; transform: translate(-50%, -120%); background: var(--leo-karte); border: 2px solid var(--leo-akzent);
    border-radius: var(--leo-r-m); padding: 8px 12px; font-weight: 600; box-shadow: 0 6px 18px rgb(0 0 0 / 0.18); white-space: nowrap; }
  .zelle.tisch { background: var(--leo-flaeche-leise); border: 1px solid var(--leo-linie); }
  .zelle.belegt { background: var(--leo-karte); cursor: grab; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; }
  .zelle.nta-platz { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); }
  .zmerk { display: inline-flex; gap: 3px; flex-wrap: wrap; justify-content: center; }
  .merk { font-size: 10px; font-weight: 600; padding: 0 4px; border-radius: var(--leo-r-s); background: var(--leo-taste); color: var(--leo-leise); }
  .nta-merk { display: inline-grid; place-items: center; width: 16px; height: 16px; border: 1.5px solid var(--leo-akzent); color: var(--leo-akzent); border-radius: 50%; font-size: 10px; font-weight: 700; }
  .wunschbox { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--leo-linie-fein); }
  .zelle.auswahl, .name.auswahl { background: var(--leo-auswahl); border: 2px solid var(--leo-akzent); }
  .namen { display: flex; flex-direction: column; gap: 6px; margin-top: 10px; }
  .name { text-align: left; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); padding: 10px 12px; cursor: grab; }
  aside h2 { display: flex; gap: 8px; align-items: baseline; }
  @media (max-width: 900px) {
    .bereich { grid-template-columns: 1fr; }
    .raumplan { top: 0; z-index: 5; max-height: 62dvh; overflow: auto; box-shadow: 0 6px 12px -8px rgb(0 0 0 / 0.25); }
    aside { position: static; max-height: none; overflow: visible; }
    aside .namen { flex-direction: row; flex-wrap: wrap; max-height: 34dvh; overflow-y: auto; overscroll-behavior: contain; }
    aside .name { padding: 8px 10px; }
  }
  @media (max-width: 900px) { .seite { padding: 12px; } .zelle { font-size: 11px; min-height: 48px; padding: 2px; white-space: normal; overflow-wrap: break-word; hyphens: auto; line-height: 1.2; } .raster { --fuge: 4px; --gang: 18px; } }
</style>
