<script lang="ts">
  import { geraeteKey } from '$lib/edition';
  // PDF an der Tafel (E171): eine Seite groß, blättern, Textstellen mit dem Textmarker hervorheben.
  // Die Datei bleibt im Gerät: aus der Dateiablage der Stunde oder als eigene Datei, nichts wird hochgeladen.
  // Markierungen liegen nur im Browser dieses Geräts (je Material bzw. je Dateiname und Größe).
  import { onMount, untrack, tick } from 'svelte';
  import { dateiHolen, speichern } from '$lib/speicher.svelte';
  import { alsGezeigt } from '$lib/material';
  import type { Material } from '$lib/typen';
  import { FARBEN, markieren, getroffen, markierungenLesen, texteLesen, markerSchluessel, massstab, TEXT_GROESSE } from '$lib/pdfmarker';
  import type { Farbe, Markierung, Punkt, Rechteck, TextFeld } from '$lib/pdfmarker';

  // timerDaneben: die Tafel zeigt rechts neben dem PDF den Timer (und die Aufgabe), E171
  // breit: „Breite“ oder vergrößert; dann schwebt der Timer über dem PDF statt daneben (E183)
  let { material = [], datum, aktiv, timerDaneben = $bindable(false), breit = $bindable(false) }: { material?: Material[]; datum?: string; aktiv: boolean; timerDaneben?: boolean; breit?: boolean } = $props();

  // Lösungen und Erwartungshorizonte nie in der Auswahl an der Tafel (die Klasse sieht die Liste mit)
  const pdfs = $derived(material.filter((m) => m.art === 'datei' && m.datei?.typ === 'application/pdf' && !m.loesung));

  type Quelle = { name: string; groesse: number; materialId?: string };
  type PdfLib = typeof import('pdfjs-dist/legacy/build/pdf.mjs');
  let pdfjs: PdfLib | undefined;
  async function bibliothek(): Promise<PdfLib> {
    if (!pdfjs) {
      const [m, w] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]);
      m.GlobalWorkerOptions.workerSrc = w.default;
      pdfjs = m;
    }
    return pdfjs;
  }

  let quelle = $state<Quelle | null>(null);
  let doc = $state.raw<any>(null);
  let seiten = $state(0);
  let seite = $state(1);
  let art = $state<'seite' | 'breite'>('seite');
  let zoom = $state(1);
  $effect(() => { breit = art === 'breite' || zoom > 1; });
  let werkzeug = $state<'lesen' | Farbe | 'text' | 'radierer'>('lesen');
  let marken = $state<Markierung[]>([]);
  let texte = $state<TextFeld[]>([]);
  let bearbeite = $state(-1); // Index des Textes, der gerade getippt wird
  // Rückgängig: Stand vor jeder Änderung
  let verlauf: { m: Markierung[]; t: TextFeld[] }[] = [];
  let rueckDa = $state(false);
  let laedt = $state('');
  let fehler = $state('');
  let bereichB = $state(0);
  let bereichH = $state(0);
  let bereichEl = $state<HTMLDivElement>();
  let canvas = $state<HTMLCanvasElement>();
  let textEl = $state<HTMLDivElement>();
  let blatt = $state<HTMLDivElement>();
  let groesse = $state({ b: 0, h: 0 });
  let dateiFeld = $state<HTMLInputElement>();

  const FARBNAME: Record<Farbe, string> = { gelb: 'Gelb', gruen: 'Grün', rosa: 'Rosa' };
  const ZOOMS = [1, 1.25, 1.5, 2, 2.5, 3];

  // ---- Öffnen ----
  async function oeffnen(daten: ArrayBuffer, q: Quelle) {
    fehler = '';
    laedt = q.name;
    try {
      const p = await bibliothek();
      const neu = await p.getDocument({ data: new Uint8Array(daten), enableXfa: false }).promise;
      const alt = doc;
      doc = neu;
      seiten = neu.numPages;
      seite = 1;
      zoom = 1;
      quelle = q;
      marken = markierungenLesen(lesen(markerSchluessel(q)));
      texte = texteLesen(lesen(markerSchluessel(q) + ':text'));
      bearbeite = -1;
      verlauf = []; rueckDa = false;
      freigeben(alt);
    } catch (e) {
      fehler = (e as Error)?.name === 'PasswordException' ? 'Die PDF ist mit einem Passwort geschützt.' : 'Die Datei ließ sich nicht als PDF öffnen.';
    } finally { laedt = ''; }
  }
  async function ausDatei(f: File | undefined | null) {
    if (!f) return;
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) { fehler = `„${f.name}“ ist keine PDF.`; return; }
    await oeffnen(await f.arrayBuffer(), { name: f.name.replace(/\.pdf$/i, ''), groesse: f.size });
  }
  async function ausAblage(m: Material) {
    if (!m.datei) return;
    fehler = '';
    laedt = m.titel;
    try {
      const blob = await dateiHolen(m.datei.id, m.datei.typ);
      if (datum && alsGezeigt(m, datum)) speichern(); // zählt wie Öffnen in der Live-Stunde („Wo wir stehengeblieben sind“)
      await oeffnen(await blob.arrayBuffer(), { name: m.titel, groesse: m.datei.groesse, materialId: m.id });
    } catch (e) { fehler = (e as Error).message; laedt = ''; }
  }
  /** Dokument samt Worker-Speicher freigeben (pdf.js: über die Ladeaufgabe). */
  function freigeben(x: any) { try { x?.loadingTask?.destroy?.(); } catch { /* schon weg */ } }
  function andere() {
    freigeben(doc);
    doc = null; quelle = null; seiten = 0; werkzeug = 'lesen';
  }
  onMount(() => () => freigeben(doc));

  // ---- Zeichnen ----
  let nr = 0;
  let auftrag: { cancel: () => void } | undefined;
  let textebene: { cancel: () => void } | undefined;
  $effect(() => {
    const d = doc, s = seite, a = art, z = zoom, b = bereichB, h = bereichH;
    if (!d || b <= 0 || !canvas) return;
    untrack(() => zeichnen(d, s, a, z, b, h));
  });
  async function zeichnen(d: any, s: number, a: 'seite' | 'breite', z: number, b: number, h: number) {
    const meins = ++nr;
    auftrag?.cancel(); textebene?.cancel();
    const p = await bibliothek();
    const page = await d.getPage(s);
    if (meins !== nr) return;
    const basis = page.getViewport({ scale: 1 });
    const sc = massstab({ b: basis.width, h: basis.height }, { b: b - 4, h: h - 4 }, a, z);
    const vp = page.getViewport({ scale: sc });
    // Scharf auf großen Tafeln, aber unter der Grenze von Safari/iPad für Leinwände
    let dpr = Math.min(window.devicePixelRatio || 1, 3);
    const MAX = 16_000_000;
    if (vp.width * vp.height * dpr * dpr > MAX) dpr = Math.sqrt(MAX / (vp.width * vp.height));
    const c = document.createElement('canvas');
    c.width = Math.floor(vp.width * dpr);
    c.height = Math.floor(vp.height * dpr);
    const task = page.render({ canvas: c, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined });
    auftrag = task;
    try { await task.promise; } catch { return; } // abgebrochen: neuere Zeichnung läuft
    if (meins !== nr || !canvas || !textEl) return;
    canvas.width = c.width;
    canvas.height = c.height;
    canvas.getContext('2d')?.drawImage(c, 0, 0);
    groesse = { b: vp.width, h: vp.height };
    // Textebene: unsichtbarer Text über dem Bild, damit der Textmarker den Zeilen folgt
    textEl.replaceChildren();
    textEl.style.setProperty('--scale-factor', String(sc));
    textEl.style.setProperty('--total-scale-factor', String(sc));
    const tl = new p.TextLayer({ textContentSource: page.streamTextContent(), container: textEl, viewport: vp });
    textebene = tl;
    try { await tl.render(); } catch { /* ohne Textebene: Markieren als Balken */ }
  }

  // ---- Blättern ----
  function blaettern(r: 1 | -1) {
    const n = Math.min(seiten, Math.max(1, seite + r));
    if (n === seite) return;
    seite = n;
    bereichEl?.scrollTo({ top: 0 });
  }
  function zoomen(r: 1 | -1) {
    const i = ZOOMS.findIndex((x) => x >= zoom - 0.001);
    zoom = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (i < 0 ? 0 : i) + r))];
  }
  onMount(() => {
    const taste = (e: KeyboardEvent) => {
      if (!aktiv || !doc || (e.target as HTMLElement)?.closest?.('input, textarea')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); blaettern(1); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); blaettern(-1); }
    };
    addEventListener('keydown', taste);
    return () => removeEventListener('keydown', taste);
  });

  // ---- Markieren ----
  function lesen(k: string) { try { return localStorage.getItem(geraeteKey(k)); } catch { return null; } }
  function merken() {
    if (!quelle) return;
    try {
      localStorage.setItem(geraeteKey(markerSchluessel(quelle)), JSON.stringify(marken));
      localStorage.setItem(geraeteKey(markerSchluessel(quelle) + ':text'), JSON.stringify(texte.filter((t) => t.t.trim())));
    } catch { /* privat: nur für diese Sitzung */ }
  }
  let zug = $state<{ von: Punkt; bis: Punkt } | null>(null);
  let stuecke: Rechteck[] = [];
  const vorschau = $derived(zug ? markieren(zug.von, zug.bis, stuecke) : []);
  const hier = $derived(marken.filter((m) => m.s === seite));
  const texteHier = $derived(texte.map((t, i) => ({ t, i })).filter((x) => x.t.s === seite));
  function vorher() { verlauf.push({ m: JSON.parse(JSON.stringify(marken)), t: JSON.parse(JSON.stringify(texte)) }); rueckDa = true; }

  function punkt(e: PointerEvent): Punkt {
    const r = blatt!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  }
  function textStuecke(): Rechteck[] {
    if (!blatt || !textEl) return [];
    const r0 = blatt.getBoundingClientRect();
    return [...textEl.querySelectorAll('span')]
      .filter((s) => !s.children.length && s.textContent?.trim())
      .map((s) => { const r = s.getBoundingClientRect(); return { x: (r.left - r0.left) / r0.width, y: (r.top - r0.top) / r0.height, b: r.width / r0.width, h: r.height / r0.height }; });
  }
  function radieren(p: Punkt) {
    const i = getroffen(marken, seite, p);
    if (i < 0) return;
    vorher();
    marken.splice(i, 1);
    merken();
  }
  function runter(e: PointerEvent) {
    if (werkzeug === 'lesen') return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    const p = punkt(e);
    if (werkzeug === 'radierer') { radieren(p); zug = { von: p, bis: p }; return; }
    if (werkzeug === 'text') { textNeu(p); return; }
    stuecke = textStuecke();
    zug = { von: p, bis: p };
  }
  function bewegen(e: PointerEvent) {
    if (!zug) return;
    const p = punkt(e);
    if (werkzeug === 'radierer') radieren(p);
    else zug = { von: zug.von, bis: p };
  }
  function hoch() {
    if (!zug) return;
    const { von, bis } = zug;
    zug = null;
    if (werkzeug === 'lesen' || werkzeug === 'radierer' || werkzeug === 'text') return;
    if (Math.hypot(bis.x - von.x, bis.y - von.y) < 0.01) return; // Antippen markiert nichts
    vorher();
    marken.push({ s: seite, f: werkzeug, r: markieren(von, bis, stuecke) });
    merken();
  }
  function rueckgaengig() {
    const v = verlauf.pop();
    rueckDa = verlauf.length > 0;
    if (!v) return;
    bearbeite = -1;
    marken = v.m; texte = v.t;
    merken();
  }
  function seiteLeeren() {
    if (!hier.length && !texteHier.length) return;
    vorher();
    bearbeite = -1;
    marken = marken.filter((m) => m.s !== seite);
    texte = texte.filter((t) => t.s !== seite);
    merken();
  }

  // ---- Text tippen (E171) ----
  // Antippen mit „Text“ setzt ein Feld an die Stelle, Tastatur der Tafel oder des Geräts. Leer verlassen = weg.
  async function textNeu(p: Punkt) {
    vorher();
    texte.push({ s: seite, x: Math.min(0.95, Math.max(0, p.x)), y: Math.min(0.97, Math.max(0, p.y - TEXT_GROESSE * 0.6)), t: '' });
    bearbeite = texte.length - 1;
    await tick();
    (blatt?.querySelector('textarea.notiz') as HTMLTextAreaElement | null)?.focus();
  }
  async function textAntippen(i: number) {
    if (werkzeug === 'radierer') { vorher(); texte.splice(i, 1); bearbeite = -1; merken(); return; }
    if (werkzeug !== 'text') return;
    vorher();
    bearbeite = i;
    await tick();
    (blatt?.querySelector('textarea.notiz') as HTMLTextAreaElement | null)?.focus();
  }
  function textFertig(i: number) {
    if (bearbeite !== i) return;
    bearbeite = -1;
    if (!texte[i]?.t.trim()) {
      texte.splice(i, 1);
      verlauf.pop(); rueckDa = verlauf.length > 0; // leeres Feld war keine Änderung
    }
    merken();
  }
  const zeilenVon = (t: string) => t.split('\n');
  let ziehtDrueber = $state(false);
</script>

<main class="pdf" class:offen={!!doc}>
  {#if doc && quelle}
    <div class="leiste">
      <button class="knopf leise" onclick={andere} title="Andere PDF öffnen">‹ PDFs</button>
      {#if !timerDaneben}<span class="name" title={quelle.name}>{quelle.name}</span>{/if}
      <div class="gruppe" role="group" aria-label="Seite">
        <button class="rund" onclick={() => blaettern(-1)} disabled={seite <= 1} aria-label="Vorige Seite">‹</button>
        <span class="zahl">{seite} / {seiten}</span>
        <button class="rund" onclick={() => blaettern(1)} disabled={seite >= seiten} aria-label="Nächste Seite">›</button>
      </div>
      <div class="umschalter gross-wahl" role="group" aria-label="Größe">
        <button aria-pressed={art === 'seite' && zoom === 1} onclick={() => { art = 'seite'; zoom = 1; }}>Ganze Seite</button>
        <button aria-pressed={art === 'breite' && zoom === 1} onclick={() => { art = 'breite'; zoom = 1; }}>Breite</button>
      </div>
      <div class="gruppe gross-wahl" role="group" aria-label="Zoom">
        <button class="rund" onclick={() => zoomen(-1)} disabled={zoom <= 1} aria-label="Kleiner">−</button>
        <button class="rund" onclick={() => zoomen(1)} disabled={zoom >= 3} aria-label="Größer">+</button>
      </div>
      <div class="umschalter" role="group" aria-label="Werkzeug">
        <button aria-pressed={werkzeug === 'lesen'} onclick={() => (werkzeug = 'lesen')}>Lesen</button>
        {#each FARBEN as f}
          <button aria-pressed={werkzeug === f} onclick={() => (werkzeug = f)} aria-label="Textmarker {FARBNAME[f]}"><span class="tupfer {f}"></span>{FARBNAME[f]}</button>
        {/each}
        <button aria-pressed={werkzeug === 'text'} onclick={() => (werkzeug = 'text')} title="Antippen und tippen">Text</button>
        <button aria-pressed={werkzeug === 'radierer'} onclick={() => (werkzeug = 'radierer')}>Radierer</button>
      </div>
      <button class="knopf leise" onclick={rueckgaengig} disabled={!rueckDa}>Rückgängig</button>
      {#if hier.length || texteHier.length}<button class="knopf leise" onclick={seiteLeeren}>Seite leeren</button>{/if}
      <button class="knopf leise timerknopf" aria-pressed={timerDaneben} onclick={() => (timerDaneben = !timerDaneben)} title="Timer einblenden: bei „Ganze Seite“ rechts daneben, bei „Breite“ oder Zoom schwebend über dem PDF">{timerDaneben ? 'Timer ✓' : '+ Timer'}</button>
    </div>
    <div class="bereich" bind:this={bereichEl} bind:clientWidth={bereichB} bind:clientHeight={bereichH}>
      <div class="blatt" bind:this={blatt} style:width="{groesse.b}px" style:height="{groesse.h}px">
        <canvas bind:this={canvas} style:width="{groesse.b}px" style:height="{groesse.h}px"></canvas>
        <svg class="marken" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
          {#each hier as m}{#each m.r as r}<rect x={r.x} y={r.y} width={r.b} height={r.h} class={m.f} />{/each}{/each}
          {#if zug && werkzeug !== 'lesen' && werkzeug !== 'radierer'}{#each vorschau as r}<rect x={r.x} y={r.y} width={r.b} height={r.h} class="{werkzeug} vor" />{/each}{/if}
        </svg>
        <div class="textLayer" bind:this={textEl}></div>
        {#each texteHier as { t, i } (i)}
          {#if bearbeite === i}
            <textarea class="notiz" style:left="{t.x * 100}%" style:top="{t.y * 100}%" style:font-size="{groesse.h * TEXT_GROESSE}px"
              rows={zeilenVon(t.t).length} style:width="{Math.max(6, ...zeilenVon(t.t).map((z) => z.length)) + 2}ch"
              value={t.t} oninput={(e) => { texte[i].t = e.currentTarget.value; merken(); }} onblur={() => textFertig(i)}
              onkeydown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); e.currentTarget.blur(); } }} aria-label="Text auf dem Blatt"></textarea>
          {:else}
            <button class="notiz fest" class:tippbar={werkzeug === 'text' || werkzeug === 'radierer'} style:left="{t.x * 100}%" style:top="{t.y * 100}%"
              style:font-size="{groesse.h * TEXT_GROESSE}px" onclick={() => textAntippen(i)} tabindex={werkzeug === 'text' || werkzeug === 'radierer' ? 0 : -1}>{t.t}</button>
          {/if}
        {/each}
        {#if werkzeug !== 'lesen'}
          <div class="stift" class:radierer={werkzeug === 'radierer'} role="presentation"
            onpointerdown={runter} onpointermove={bewegen} onpointerup={hoch} onpointercancel={() => (zug = null)}></div>
        {/if}
      </div>
    </div>
  {:else}
    <div class="wahl karte" class:drueber={ziehtDrueber} role="region" aria-label="PDF auswählen"
      ondragover={(e) => { e.preventDefault(); ziehtDrueber = true; }} ondragleave={() => (ziehtDrueber = false)}
      ondrop={(e) => { e.preventDefault(); ziehtDrueber = false; ausDatei(e.dataTransfer?.files?.[0]); }}>
      <h2>PDF an die Tafel</h2>
      {#if pdfs.length}
        <p class="klein leise">Aus der Dateiablage dieser Stunde</p>
        <div class="zeile wrap">
          {#each pdfs as m}<button class="pille gross" onclick={() => ausAblage(m)} disabled={!!laedt}>{m.titel}</button>{/each}
        </div>
      {/if}
      <div class="zeile wrap">
        <button class="knopf haupt" onclick={() => dateiFeld?.click()} disabled={!!laedt}>PDF öffnen …</button>
        <span class="klein leise">oder hierher ziehen. Die Datei bleibt auf diesem Gerät.</span>
      </div>
      <input bind:this={dateiFeld} type="file" accept="application/pdf,.pdf" hidden onchange={(e) => { ausDatei(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
      {#if laedt}<p class="klein">Lade „{laedt}“ …</p>{/if}
      {#if fehler}<p class="fehler klein">{fehler}</p>{/if}
    </div>
  {/if}
</main>

<style>
  /* Textmarker-Farben (E171): nur hier, auf dem immer weißen PDF-Blatt, mit Multiplizieren wie echter Marker */
  .pdf { --marker-gelb: #ffd83d; --marker-gruen: #8ee08e; --marker-rosa: #ff9fcf; }
  .pdf { flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 12px 0 0; gap: 10px; }
  .pdf.offen { align-items: stretch; justify-content: flex-start; }
  .leiste { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .name { font-weight: 600; max-width: 28ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .gruppe { display: inline-flex; align-items: center; gap: 4px; }
  .zahl { font-variant-numeric: tabular-nums; min-width: 5.5ch; text-align: center; font-weight: 600; }
  .rund { min-width: 44px; min-height: 44px; border-radius: var(--leo-r-pill); border: 1px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-tinte); font-size: 22px; line-height: 1; cursor: pointer; }
  .rund:disabled { opacity: .4; cursor: default; }
  .umschalter { display: inline-flex; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-pill); overflow: hidden; }
  .umschalter button { border: 0; background: var(--leo-karte); padding: 0 14px; min-height: 44px; color: var(--leo-leise); white-space: nowrap; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
  .umschalter button[aria-pressed='true'] { background: var(--leo-akzent); color: var(--leo-auf-akzent); font-weight: 600; }
  .tupfer { width: 14px; height: 14px; border-radius: 50%; border: 1px solid rgba(0, 0, 0, .15); }
  .tupfer.gelb { background: var(--marker-gelb); } .tupfer.gruen { background: var(--marker-gruen); } .tupfer.rosa { background: var(--marker-rosa); }
  .bereich { flex: 1; min-height: 0; overflow: auto; display: flex; scrollbar-gutter: stable; border-radius: var(--leo-r-xl); background: var(--leo-taste); padding: 2px; }
  .blatt { position: relative; margin: auto; flex: none; background: #fff; box-shadow: 0 2px 12px rgba(0, 0, 0, .12); }
  canvas { display: block; }
  .marken { position: absolute; inset: 0; width: 100%; height: 100%; mix-blend-mode: multiply; pointer-events: none; }
  .marken rect { opacity: .85; }
  .marken rect.vor { opacity: .6; }
  .marken .gelb { fill: var(--marker-gelb); } .marken .gruen { fill: var(--marker-gruen); } .marken .rosa { fill: var(--marker-rosa); }
  /* Getippter Text: Petrol wie die Bedienung, fest (das Blatt ist immer weiß) */
  .notiz { position: absolute; z-index: 3; margin: 0; padding: 0 .15em; font-family: var(--leo-schrift); font-weight: 600; line-height: 1.25; color: #2f5d62; white-space: pre; text-align: left; }
  textarea.notiz { background: rgba(255, 255, 255, .9); border: 2px solid #2f5d62; border-radius: 4px; resize: none; overflow: hidden; outline: none; }
  .notiz.fest { background: transparent; border: 0; pointer-events: none; cursor: default; }
  .notiz.fest.tippbar { pointer-events: auto; cursor: text; outline: 1px dashed rgba(47, 93, 98, .4); }
  .stift { position: absolute; inset: 0; touch-action: none; cursor: crosshair; z-index: 2; }
  .stift.radierer { cursor: cell; }
  .wahl { width: min(760px, 100%); display: flex; flex-direction: column; gap: 14px; padding: 24px; }
  .wahl.drueber { outline: 3px dashed var(--leo-akzent); outline-offset: 4px; }
  .wahl h2 { margin: 0; font-size: 26px; }
  .wahl p { margin: 0; }
  .gross { min-height: 48px; font-size: 17px; padding: 0 18px; }
  .wrap { flex-wrap: wrap; }
  .fehler { color: var(--leo-warnung); }
  /* Textebene von pdf.js (gekürzt aus pdf_viewer.css): unsichtbar, nur zum Ausrichten und Auswählen */
  .textLayer { position: absolute; inset: 0; overflow: clip; opacity: 1; line-height: 1; text-align: initial; transform-origin: 0 0; z-index: 1;
    --min-font-size: 1; --text-scale-factor: calc(var(--total-scale-factor) * var(--min-font-size)); --min-font-size-inv: calc(1 / var(--min-font-size)); }
  .textLayer :global(:is(span, br)) { color: transparent; position: absolute; white-space: pre; cursor: text; transform-origin: 0% 0%; }
  .textLayer > :global(:not(.markedContent)), .textLayer :global(.markedContent span:not(.markedContent)) {
    z-index: 1; --font-height: 0; font-size: calc(var(--text-scale-factor) * var(--font-height));
    --scale-x: 1; --rotate: 0deg; transform: rotate(var(--rotate)) scaleX(var(--scale-x)) scale(var(--min-font-size-inv)); }
  .textLayer :global(.markedContent) { display: contents; }
  .textLayer :global(::selection) { background: rgba(47, 93, 98, .25); }
  /* Handy: nur Blättern und Marker, die Seite passt immer ganz */
  .timerknopf[aria-pressed='true'] { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  @media (max-width: 520px) { .name, .gross-wahl, .timerknopf { display: none; } .umschalter button { padding: 0 10px; } }
</style>
