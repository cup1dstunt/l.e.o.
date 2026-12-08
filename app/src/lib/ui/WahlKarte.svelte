<script lang="ts">
  // Geheime Wahl (Klassensprecherwahl, E179) auf der Seite Klassenleitung. Ablauf in drei Schritten:
  // vorbereiten (Amt, Kandidaten, Stimmzettel drucken) → wählen (Tafel mit Fortschritt, keine Zwischenergebnisse) → Ergebnis
  // (Stichwahl mit einem Tipp, Protokoll). Die Codes bleiben auf diesem Gerät und auf Papier, der Server bekommt nur Hashes.
  import qrcode from 'qrcode-generator';
  import QrCode from './QrCode.svelte';
  import { app, speichern, zeige, dienstRufen, abgleich } from '$lib/speicher.svelte';
  import { rufen } from '$lib/abgleich';
  import { neueRundenId } from '$lib/selbst';
  import { AEMTER, auswerten, codeHash, codeNorm, codesErzeugen, kandidatName, protokoll, wahlAdresse, wahlLink, zettelAnzahl } from '$lib/wahl';
  import type { LeitungSchueler, Wahl, WahlGang } from '$lib/typen';

  let { klasse, schueler }: { klasse: string; schueler: LeitungSchueler[] } = $props();
  const e = $derived(app.d!.einstellungen);
  const basis = $derived((e.selbstAdresse || (typeof location === 'undefined' ? '' : location.origin)).replace(/\/+$/, ''));
  const wahlen = $derived((e.wahlen ?? []).filter((w) => w.klasse === klasse));
  const aktiv = $derived(wahlen.find((w) => !w.beendet));
  const gang = $derived(aktiv?.gaenge.at(-1));
  const laeuft = $derived(!!gang && !gang.ende);

  // ---------- vorbereiten ----------
  let neu = $state(false);
  let amt = $state(AEMTER[0]);
  let eigenesAmt = $state('');
  let gewaehlt = $state<string[]>([]);
  let freiName = $state('');
  let zettel = $state(0);
  const namen = $derived(schueler.map(kandidatName));
  function vorbereiten() {
    neu = true;
    amt = wahlen.some((w) => w.amt === AEMTER[0] && w.gewaehlt) ? AEMTER[1] : AEMTER[0];
    gewaehlt = [];
    zettel = zettelAnzahl(schueler.length);
  }
  function kandidat(n: string) { gewaehlt = gewaehlt.includes(n) ? gewaehlt.filter((x) => x !== n) : [...gewaehlt, n]; }
  function freiDazu() {
    const n = freiName.trim().slice(0, 60);
    if (n && !gewaehlt.includes(n)) gewaehlt = [...gewaehlt, n];
    freiName = '';
  }
  function anlegen() {
    const w: Wahl = {
      id: neueRundenId(), klasse, amt: (amt === 'eigen' ? eigenesAmt.trim() : amt) || AEMTER[0], codes: codesErzeugen(Math.max(2, Math.min(80, zettel))),
      basis, erstellt: new Date().toISOString(), gaenge: [{ nr: 1, kandidaten: [...gewaehlt], start: '' }]
    };
    e.wahlen = [w, ...(e.wahlen ?? [])];
    neu = false;
    speichern();
  }

  // ---------- wählen ----------
  let stand = $state<{ abgegeben: number; codes: number; offen: boolean } | null>(null);
  let fehler = $state('');
  let tafel = $state(false);
  async function starten(w: Wahl, g: WahlGang) {
    fehler = '';
    try {
      const codes = await Promise.all(w.codes.map((c) => codeHash(w.id, c)));
      stand = await dienstRufen<{ abgegeben: number; codes: number; offen: boolean }>('wahl/start', { id: w.id, titel: `${w.amt} · ${w.klasse}`.slice(0, 120), gang: g.nr, kandidaten: g.kandidaten, codes });
      g.start = new Date().toISOString();
      speichern();
      tafel = true;
    } catch (err: any) { fehler = err.message; }
  }
  async function holen() {
    if (!aktiv || !laeuft) return;
    try { stand = await dienstRufen('wahl/stand', { id: aktiv.id }); fehler = ''; }
    catch (err: any) { fehler = err.status === 404 ? 'Die Wahl ist auf dem Server nicht mehr da (Server neu gestartet?). Bitte den Wahlgang neu starten, die Codes bleiben gültig.' : err.message; }
  }
  $effect(() => {
    if (!laeuft || !gang?.start) return;
    holen();
    const t = setInterval(() => { if (document.visibilityState === 'visible') holen(); }, 3000);
    return () => clearInterval(t);
  });
  async function schliessen() {
    if (!aktiv || !gang) return;
    try {
      const s = await dienstRufen<{ stimmen: number[]; enthaltung: number; abgegeben: number }>('wahl/schliessen', { id: aktiv.id });
      Object.assign(gang, { ende: new Date().toISOString(), stimmen: s.stimmen, enthaltung: s.enthaltung, abgegeben: s.abgegeben });
      const a = auswerten(gang);
      if (a.gewaehlt) aktiv.gewaehlt = a.gewaehlt;
      speichern();
    } catch (err: any) { fehler = err.message; }
  }
  function stichwahl(kandidaten: string[]) {
    if (!aktiv) return;
    aktiv.gaenge.push({ nr: aktiv.gaenge.length + 1, kandidaten, start: '' });
    // den reaktiven Eintrag weiterreichen, nicht das Ausgangsobjekt (sonst landet der Start nicht im Zustand)
    starten(aktiv, aktiv.gaenge[aktiv.gaenge.length - 1]);
  }
  function losFestlegen(n: string) { if (aktiv) { aktiv.gewaehlt = n; speichern(); } }
  async function beenden(w: Wahl) {
    await dienstRufen('wahl/beenden', { id: w.id }).catch(() => {});
    w.beendet = new Date().toISOString();
    tafel = false;
    speichern();
    zeige(`${w.amt}: ${w.gewaehlt ?? 'ohne Ergebnis'} · Wahl beendet, auf dem Server gelöscht`);
  }
  function verwerfen(w: Wahl) {
    e.wahlen = (e.wahlen ?? []).filter((x) => x !== w);
    speichern();
  }

  // Papierstimme: Wer kein Handy hat, gibt den Zettel mit angekreuztem Namen ab, die Wahlleitung tippt Code und Wahl nach.
  let papier = $state(false);
  let papierCode = $state('');
  let papierWahl = $state<number | null>(null);
  async function papierAbgeben() {
    if (!aktiv || !gang || papierWahl === null) return;
    try {
      await rufen('wahl/stimme', { body: { r: aktiv.id, code: papierCode, gang: gang.nr, wahl: papierWahl } });
      papierCode = ''; papierWahl = null;
      zeige('Papierstimme gezählt');
      holen();
    } catch (err: any) { zeige(err.message); }
  }
  const papierCodeOk = $derived(!!aktiv && aktiv.codes.some((c) => codeNorm(c) === codeNorm(papierCode)));

  // ---------- Ausdrucke ----------
  const esc = (x: string) => x.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
  function qrSvg(text: string) {
    const q = qrcode(0, 'M');
    q.addData(text, 'Byte');
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 2},${r + 2}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n + 4} ${n + 4}" width="96" height="96" shape-rendering="crispEdges"><rect width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#111"/></svg>`;
  }
  function blatt(titel: string, inhalt: string) {
    return `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${esc(titel)}</title><style>
      @page { size: A4; margin: 12mm; } body { font-family: Inter, 'Segoe UI', system-ui, sans-serif; color: #1d2125; margin: 0; }
      h1 { font-size: 16px; margin: 0 0 2px; } p { font-size: 11px; color: #555; margin: 0 0 8px; }
      .raster { display: grid; grid-template-columns: 1fr 1fr; border-top: 1px dashed #999; border-left: 1px dashed #999; }
      .z { display: flex; gap: 12px; align-items: center; padding: 10px 12px; border-right: 1px dashed #999; border-bottom: 1px dashed #999; break-inside: avoid; }
      .z small { display: block; font-size: 10px; color: #555; } .z b { font-size: 22px; letter-spacing: .12em; font-family: ui-monospace, Menlo, Consolas, monospace; }
      .z .k { font-size: 10px; color: #555; margin-top: 4px; } pre { font: 12px/1.6 Inter, system-ui, sans-serif; white-space: pre-wrap; }
    </style></head><body>${inhalt}</body></html>`;
  }
  function drucken(html: string) {
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    f.srcdoc = html;
    f.onload = () => { f.contentWindow?.focus(); f.contentWindow?.print(); setTimeout(() => f.remove(), 60_000); };
    document.body.append(f);
  }
  function zettelDrucken(w: Wahl) {
    const adr = wahlAdresse(w.basis);
    const z = w.codes.map((c) => `<div class="z">${qrSvg(wahlLink(w.basis, w.id, c))}<div><small>Stimmzettel · ${esc(w.amt)} ${esc(w.klasse)}</small><b>${esc(c)}</b><div class="k">QR-Code scannen oder ${esc(adr)} öffnen und Code eingeben. Ohne Handy: Namen auf die Rückseite, Zettel abgeben.</div></div></div>`).join('');
    drucken(blatt(`Stimmzettel ${w.klasse}`, `<h1>Stimmzettel: ${esc(w.amt)}, Klasse ${esc(w.klasse)}</h1><p>Ausschneiden, in einen Becher, jede Person zieht einen Zettel. Jeder Code gilt für eine Stimme je Wahlgang. L.E.O. weiß nicht, wer welchen Zettel gezogen hat.</p><div class="raster">${z}</div>`));
  }
  function protokollDrucken(w: Wahl) { drucken(blatt(`Wahlprotokoll ${w.klasse}`, `<pre>${esc(protokoll(w))}</pre>`)); }

  const ergebnis = $derived(gang?.stimmen ? auswerten(gang) : undefined);
  const datum = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
</script>

<section class="karte wahl" aria-labelledby="wahl-titel">
  <h3 id="wahl-titel" class="ueber">Klassensprecherwahl</h3>
  {#if !abgleich.verbunden}
    <p class="klein">Braucht deinen Server: Die Handys schicken die Stimmen dorthin. <a href="/mehr#abgleich">Mehr › Daten und Geräte</a></p>
  {/if}

  {#if aktiv}
    <p><b>{aktiv.amt}</b> · {aktiv.codes.length} Stimmzettel{gang ? ` · ${gang.nr}. Wahlgang` : ''}</p>
    {#if fehler}<p class="klein warn">{fehler}</p>{/if}

    {#if gang && !gang.start}
      <p class="klein leise">Kandidat:innen: {gang.kandidaten.join(', ')}</p>
      <div class="zeile wrap">
        {#if gang.nr === 1}<button class="knopf leise" type="button" onclick={() => zettelDrucken(aktiv)}>Stimmzettel drucken</button>{/if}
        <button class="knopf haupt" type="button" disabled={!abgleich.verbunden} onclick={() => starten(aktiv, gang)}>{gang.nr === 1 ? 'Wahl starten' : 'Stichwahl starten'}</button>
        {#if gang.nr === 1}<button class="knopf leise" type="button" onclick={() => verwerfen(aktiv)}>Verwerfen</button>{/if}
      </div>
    {:else if laeuft}
      <p class="fortschritt"><b class="zahl">{stand?.abgegeben ?? 0}</b> von {aktiv.codes.length} Stimmen abgegeben</p>
      <div class="balken" aria-hidden="true"><i style:width="{Math.min(100, ((stand?.abgegeben ?? 0) / aktiv.codes.length) * 100)}%"></i></div>
      <div class="zeile wrap">
        <button class="knopf leise" type="button" onclick={() => (tafel = true)}>Tafel zeigen</button>
        <button class="knopf leise" type="button" aria-expanded={papier} onclick={() => (papier = !papier)}>Papierstimme eintragen</button>
        <button class="knopf haupt" type="button" onclick={schliessen}>Wahl schließen und auszählen</button>
      </div>
      {#if papier && gang}
        <div class="papier">
          <label class="feld"><span>Code vom Zettel</span><input class="eingabe" bind:value={papierCode} placeholder="ABC-123" autocomplete="off" /></label>
          <div class="zeile wrap">
            {#each gang.kandidaten as k, i}<button type="button" class="pille" aria-pressed={papierWahl === i} onclick={() => (papierWahl = i)}>{k}</button>{/each}
            <button type="button" class="pille" aria-pressed={papierWahl === -1} onclick={() => (papierWahl = -1)}>Enthaltung</button>
          </div>
          <button class="knopf haupt" type="button" disabled={!papierCodeOk || papierWahl === null} onclick={papierAbgeben}>Stimme zählen</button>
          {#if papierCode && !papierCodeOk}<p class="klein warn">Diesen Code gibt es in dieser Wahl nicht.</p>{/if}
        </div>
      {/if}
    {:else if gang && ergebnis}
      <ul class="ergebnis">
        {#each ergebnis.reihe as r (r.name)}
          <li class:vorn={r.name === (aktiv.gewaehlt ?? '')}><span>{r.name}</span><span class="balken"><i style:width="{ergebnis.gueltig ? (r.stimmen / ergebnis.gueltig) * 100 : 0}%"></i></span><b class="zahl">{r.stimmen}</b></li>
        {/each}
        <li class="leise"><span>Enthaltung</span><span></span><b class="zahl">{ergebnis.enthaltung}</b></li>
      </ul>
      {#if aktiv.gewaehlt}
        <p><b>Gewählt: {aktiv.gewaehlt}</b></p>
      {:else if ergebnis.stichwahl}
        <p class="klein">Keine absolute Mehrheit ({ergebnis.noetig} von {ergebnis.gueltig} gültigen Stimmen nötig).</p>
        <button class="knopf haupt" type="button" disabled={!abgleich.verbunden} onclick={() => stichwahl(ergebnis.stichwahl!)}>Stichwahl {ergebnis.stichwahl.join(' gegen ')}</button>
      {:else if ergebnis.los}
        <p class="klein">Gleichstand in der Stichwahl. Das Los entscheidet, dann hier antippen:</p>
        <div class="zeile wrap">{#each ergebnis.los as n}<button class="pille" type="button" onclick={() => losFestlegen(n)}>{n}</button>{/each}</div>
      {:else}
        <p class="klein leise">Keine gültigen Stimmen.</p>
      {/if}
      <div class="zeile wrap">
        <button class="knopf leise" type="button" onclick={() => (tafel = true)}>Ergebnis an der Tafel</button>
        <button class="knopf leise" type="button" onclick={() => protokollDrucken(aktiv)}>Protokoll drucken</button>
        <button class="knopf leise" type="button" onclick={() => beenden(aktiv)}>Wahl abschließen</button>
      </div>
    {/if}
  {:else if neu}
    <div class="form">
      <div class="zeile wrap" role="group" aria-label="Amt">
        {#each AEMTER as a}<button class="pille" type="button" aria-pressed={amt === a} onclick={() => (amt = a)}>{a}</button>{/each}
        <button class="pille" type="button" aria-pressed={amt === 'eigen'} onclick={() => (amt = 'eigen')}>Anderes Amt</button>
      </div>
      {#if amt === 'eigen'}<label class="feld"><span>Amt</span><input bind:value={eigenesAmt} placeholder="z. B. Vertretung Schulkonferenz" /></label>{/if}
      <p class="klein leise">Kandidat:innen antippen ({gewaehlt.length} gewählt)</p>
      <div class="zeile wrap namen">
        {#each namen as n}<button class="pille" type="button" aria-pressed={gewaehlt.includes(n)} onclick={() => kandidat(n)}>{n}</button>{/each}
      </div>
      <form class="zeile" onsubmit={(ev) => { ev.preventDefault(); freiDazu(); }}>
        <input class="eingabe raum" bind:value={freiName} placeholder="Name, der nicht in der Liste steht" />
        <button class="knopf leise" type="submit" disabled={!freiName.trim()}>Dazu</button>
      </form>
      <label class="feld kurz"><span>Stimmzettel (Klasse + 2 Ersatz)</span><input type="number" min="2" max="80" bind:value={zettel} /></label>
      <div class="zeile wrap">
        <button class="knopf haupt" type="button" disabled={!gewaehlt.length} onclick={anlegen}>Stimmzettel erzeugen</button>
        <button class="knopf leise" type="button" onclick={() => (neu = false)}>Abbrechen</button>
      </div>
    </div>
  {:else}
    {@const fertig = wahlen.filter((w) => w.beendet)}
    <p>Geheim mit Stimmzettel-Codes: ziehen, scannen, wählen. Zwischenergebnisse gibt es nicht, Stichwahl mit einem Tipp.</p>
    {#if fertig.length}
      <ul class="frueher klein">
        {#each fertig.slice(0, 4) as w (w.id)}<li><span>{w.amt}: <b>{w.gewaehlt ?? 'ohne Ergebnis'}</b> · {datum(w.erstellt)}</span><button class="link" type="button" onclick={() => protokollDrucken(w)}>Protokoll</button></li>{/each}
      </ul>
    {:else}<p class="klein leise">Noch keine Wahl in diesem Schuljahr.</p>{/if}
    <button class="knopf haupt" type="button" onclick={vorbereiten}>Wahl vorbereiten</button>
  {/if}
</section>

{#if tafel && aktiv && gang}
  <div class="tafel" role="dialog" aria-modal="true" aria-label="Wahl an der Tafel">
    <button class="knopf leise zu" type="button" onclick={() => (tafel = false)}>Schließen</button>
    <p class="ueber">{aktiv.amt} · {aktiv.klasse}{gang.nr > 1 ? ` · ${gang.nr}. Wahlgang (Stichwahl)` : ''}</p>
    {#if !gang.stimmen}
      <div class="tafel-raster">
        <div>
          <h2 class="gross"><span class="zahl">{stand?.abgegeben ?? 0}</span> von {aktiv.codes.length} Stimmen abgegeben</h2>
          <div class="balken gross-balken" aria-hidden="true"><i style:width="{Math.min(100, ((stand?.abgegeben ?? 0) / aktiv.codes.length) * 100)}%"></i></div>
          <p class="leise">Zwischenergebnisse gibt es nicht. Ausgezählt wird erst, wenn die Wahlleitung schließt.</p>
          <p class="kandidaten">{gang.kandidaten.join(' · ')}</p>
        </div>
        <div class="qr">
          <QrCode text={wahlLink(aktiv.basis, aktiv.id)} groesse={240} titel="QR-Code zur Wahl" />
          <p>{wahlAdresse(aktiv.basis)}<br /><span class="leise">QR-Code auf dem Stimmzettel scannen oder hier scannen und Code eingeben</span></p>
        </div>
      </div>
    {:else if ergebnis}
      <h2 class="gross">Ergebnis</h2>
      <ul class="ergebnis gross-liste">
        {#each ergebnis.reihe as r (r.name)}
          <li class:vorn={r.name === aktiv.gewaehlt}><span>{r.name}</span><span class="balken"><i style:width="{ergebnis.gueltig ? (r.stimmen / ergebnis.gueltig) * 100 : 0}%"></i></span><b class="zahl">{r.stimmen}</b></li>
        {/each}
        <li class="leise"><span>Enthaltung</span><span></span><b class="zahl">{ergebnis.enthaltung}</b></li>
      </ul>
      {#if aktiv.gewaehlt}<p class="gewaehlt">Gewählt: {aktiv.gewaehlt}</p>{:else if ergebnis.stichwahl}<p class="gewaehlt">Keine absolute Mehrheit ({ergebnis.noetig} nötig): Stichwahl</p>{/if}
    {/if}
  </div>
{/if}

<style>
  .wahl { display: flex; flex-direction: column; gap: 10px; }
  .ueber { margin: 0; font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: var(--leo-leise); font-weight: 600; }
  p { margin: 0; }
  .form { display: flex; flex-direction: column; gap: 10px; }
  .namen { max-height: 220px; overflow: auto; }
  .kurz { max-width: 220px; }
  .balken { display: block; height: 10px; border-radius: 5px; background: var(--leo-taste); overflow: hidden; }
  .balken i { display: block; height: 100%; background: var(--leo-akzent); border-radius: 5px; }
  .fortschritt b { font-size: 22px; }
  .papier { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: var(--leo-r-m); background: var(--leo-flaeche-leise); border: 1px solid var(--leo-linie-fein); }
  .ergebnis { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .ergebnis li { display: grid; grid-template-columns: minmax(0, 1.2fr) 1fr 2.5em; gap: 10px; align-items: center; }
  .ergebnis li.vorn span:first-child { font-weight: 700; }
  .ergebnis b { text-align: right; }
  .frueher { list-style: none; margin: 0; padding: 0; }
  .frueher li { display: flex; justify-content: space-between; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--leo-linie-fein); }
  button.link { background: none; border: 0; color: var(--leo-akzent); padding: 0; }
  .tafel { position: fixed; inset: 0; z-index: 60; background: var(--leo-papier); padding: 32px 48px; overflow: auto; display: flex; flex-direction: column; gap: 16px; }
  .tafel .zu { position: absolute; top: 20px; right: 24px; }
  .tafel-raster { display: grid; grid-template-columns: 1.4fr 1fr; gap: 32px; align-items: center; }
  .gross { font-size: clamp(26px, 4vw, 48px); line-height: 1.15; margin: 0 0 16px; }
  .gross-balken { height: 18px; border-radius: 9px; margin-bottom: 14px; }
  .kandidaten { font-size: 20px; margin-top: 18px; }
  .qr { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px; }
  .gross-liste { font-size: clamp(18px, 2.4vw, 28px); gap: 14px; max-width: 900px; }
  .gross-liste .balken { height: 16px; }
  .gewaehlt { font-size: clamp(20px, 3vw, 34px); font-weight: 700; margin-top: 12px; }
  @media (max-width: 720px) { .tafel { padding: 64px 16px 16px; } .tafel-raster { grid-template-columns: 1fr; } }
</style>
