<script lang="ts">
  // Exit-Ticket per QR in der Live-Stunde (P15, I5, E167). Fragen antippen, starten, QR an die Tafel. Die Antworten kommen
  // anonym und verschlüsselt über den eigenen Server, L.E.O. holt sie alle 15 Sekunden, solange das Ticket offen ist.
  import { onDestroy, untrack } from 'svelte';
  import { app, abgleich, speichern, zeige, dienstRufen } from '$lib/speicher.svelte';
  import { neueRundenId, neuerToken, linkHash, schluesselpaar, antwortLesen, type GeheimeAntwort } from '$lib/selbst';
  import { EXIT_FRAGEN, EXIT_STANDARD, EXIT_MAX_FRAGEN, EXIT_SKALA, exitBogen, exitBis, exitOffen, exitLink, exitFragen, exitAntwortSaeubern, exitAuswertung } from '$lib/interaktiv';
  import QrCode from './QrCode.svelte';
  import type { Kurs, Lernstoff } from '$lib/typen';

  let { kurs, lernstoff, datum, anTafel }: { kurs: Kurs; lernstoff: Lernstoff; datum: string; anTafel: () => void } = $props();
  const d = app.d!;
  const basis = $derived((d.einstellungen.selbstAdresse || (typeof location === 'undefined' ? '' : location.origin)).replace(/\/+$/, ''));

  const t = $derived(lernstoff.exit);
  let fragen = $state<string[]>([...EXIT_STANDARD]);
  let skala = $state(true);
  let eigene = $state('');
  let mehrFragen = $state(false);
  // Erst nur die gewählten Fragen, „Weitere Fragen …“ zeigt den ganzen Vorrat
  const alleFragen = $derived(mehrFragen ? [...new Set([...EXIT_FRAGEN, ...fragen])] : fragen);
  let arbeitet = $state(false);
  let fehler = $state('');
  let jetzt = $state(new Date());
  const offen = $derived(!!t && exitOffen(t, jetzt));
  const aus = $derived(t ? exitAuswertung(t) : undefined);
  const link = $derived(t ? exitLink(t.basis, t.token) : '');

  function frageUmschalten(f: string) {
    fragen = fragen.includes(f) ? fragen.filter((x) => x !== f) : fragen.length < EXIT_MAX_FRAGEN ? [...fragen, f] : fragen;
  }
  function eigeneDazu() {
    const x = eigene.trim();
    if (x && fragen.length < EXIT_MAX_FRAGEN && !fragen.includes(x)) fragen = [...fragen, x];
    eigene = '';
  }
  async function mitFehler(f: () => Promise<void>) {
    fehler = '';
    arbeitet = true;
    try { await f(); } catch (e) { fehler = (e as Error).message; } finally { arbeitet = false; }
  }
  function starten() {
    return mitFehler(async () => {
      const fr = exitFragen(fragen);
      if (!fr.length && !skala) throw new Error('Bitte mindestens eine Frage oder die Einschätzung wählen.');
      const id = neueRundenId();
      const token = neuerToken(id);
      const paar = await schluesselpaar();
      const bis = exitBis();
      await dienstRufen('exit/start', { id, bogen: exitBogen(kurs, datum, fr, skala, paar.oeffentlich), link: await linkHash(token), bis });
      lernstoff.exit = { id, token, basis, privat: paar.privat, fragen: fr, skala, bis, erstellt: new Date().toISOString(), antworten: [] };
      speichern();
      anTafel();
    });
  }
  let holtGerade = false;
  async function holen(still = true) {
    const x = lernstoff.exit;
    if (!x || x.beendet || holtGerade || !abgleich.verbunden) return;
    holtGerade = true;
    try {
      let a: { antworten: { antwort: GeheimeAntwort; zeit: string }[] };
      try { a = await dienstRufen('exit/antworten', { id: x.id }); }
      catch (e: any) {
        if (e.status === 404) { x.beendet ??= new Date().toISOString(); speichern(); if (!still) zeige('Das Ticket ist auf dem Server nicht mehr da. Die geholten Antworten bleiben hier.'); return; }
        throw e;
      }
      if (a.antworten.length <= x.antworten.length) return;
      const h = await linkHash(x.token);
      const neu = [];
      for (const r of a.antworten) {
        try { const s = exitAntwortSaeubern((await antwortLesen(x.privat, r.antwort, h)) as never, x.fragen.length, r.zeit); if (s) neu.push(s); } catch { /* nicht lesbar */ }
      }
      if (neu.length > x.antworten.length) { x.antworten = neu; x.geholt = new Date().toISOString(); speichern(); }
    } catch (e) { if (!still) fehler = (e as Error).message; }
    finally { holtGerade = false; }
  }
  // Solange das Ticket offen ist: alle 15 Sekunden nachsehen
  const uhr = setInterval(() => { jetzt = new Date(); if (offen) holen(); }, 15_000);
  onDestroy(() => clearInterval(uhr));
  $effect(() => { if (offen) untrack(() => holen()); });

  function beenden() {
    return mitFehler(async () => {
      const x = lernstoff.exit!;
      await holen(false);
      await dienstRufen('exit/beenden', { id: x.id }).catch((e: any) => { if (e.status !== 404) throw e; });
      x.beendet = new Date().toISOString();
      speichern();
      zeige(`Exit-Ticket beendet · ${x.antworten.length} Antwort${x.antworten.length === 1 ? '' : 'en'}. Auf dem Server ist nichts mehr.`);
    });
  }
  function neues() {
    const alt = $state.snapshot(lernstoff.exit);
    lernstoff.exit = undefined;
    speichern();
    zeige('Ergebnis entfernt', () => { lernstoff.exit = alt; speichern(); });
  }
  let linkKopiert = $state(false);
  async function kopieren() {
    try { await navigator.clipboard.writeText(link); linkKopiert = true; setTimeout(() => (linkKopiert = false), 1500); } catch { /* ohne Zwischenablage */ }
  }
</script>

<section class="karte exit">
  <div class="zeile kopf"><h2 class="raum">Exit-Ticket</h2>
    {#if t}<span class="klein leise">{offen ? 'läuft' : t.beendet ? 'beendet' : 'geschlossen'}</span>{/if}
  </div>
  {#if !t}
    <p class="klein leise">Zum Schluss scannen alle den QR-Code an der Tafel und antworten anonym. Keine Note.</p>
    <div class="chips" role="group" aria-label="Fragen">
      <button class="chip" aria-pressed={skala} onclick={() => (skala = !skala)}>Wie gut verstanden? (3 Stufen)</button>
      {#each alleFragen as f}<button class="chip" aria-pressed={fragen.includes(f)} disabled={!fragen.includes(f) && fragen.length >= EXIT_MAX_FRAGEN} onclick={() => frageUmschalten(f)}>{f}</button>{/each}
      {#if !mehrFragen}<button class="link klein" onclick={() => (mehrFragen = true)}>Weitere Fragen …</button>{/if}
    </div>
    {#if fragen.length < EXIT_MAX_FRAGEN}
      <form class="zeile" onsubmit={(e) => { e.preventDefault(); eigeneDazu(); }}>
        <input class="eingabe raum" bind:value={eigene} placeholder="Eigene Frage" aria-label="Eigene Frage" maxlength="200" />
        <button class="knopf leise" disabled={!eigene.trim()}>Dazu</button>
      </form>
    {:else}<p class="klein leise">Höchstens {EXIT_MAX_FRAGEN} Fragen.</p>{/if}
    {#if !abgleich.verbunden}
      <p class="klein warn-text">Dafür muss dieses Gerät mit deinem Server verbunden sein, denn die Schüler öffnen das Ticket dort. <a href="/mehr#abgleich">Mehr › Daten und Geräte</a></p>
    {/if}
    <button class="knopf haupt" disabled={arbeitet || !abgleich.verbunden || (!fragen.length && !skala)} onclick={starten}>{arbeitet ? 'Starte …' : 'Starten und an die Tafel'}</button>
  {:else}
    <div class="lauf">
      {#if offen}<button class="qrknopf" onclick={anTafel} title="Groß an die Tafel"><QrCode text={link} groesse={96} titel="QR-Code zum Exit-Ticket" /></button>{/if}
      <div class="raum">
        <p class="zahl gross">{aus!.anzahl}<span class="klein leise einheit">Antwort{aus!.anzahl === 1 ? '' : 'en'}</span></p>
        {#if offen}
          <div class="zeile wrap">
            <button class="pille" onclick={anTafel}>An die Tafel</button>
            <button class="link klein" onclick={kopieren}>{linkKopiert ? 'Kopiert' : 'Link kopieren'}</button>
          </div>
        {/if}
      </div>
    </div>
    {#if aus && t.skala && aus.mitSkala}
      <div class="skala" role="img" aria-label="Verstanden: {aus.skala[3]} gut, {aus.skala[2]} teilweise, {aus.skala[1]} noch nicht">
        {#each EXIT_SKALA as s}
          {#if aus.skala[s.wert]}<span class="teil s{s.wert}" style:flex-grow={aus.skala[s.wert]}>{aus.skala[s.wert]}</span>{/if}
        {/each}
      </div>
      <p class="klein leise legende">{#each EXIT_SKALA as s}<i class="s{s.wert}"></i>{s.text} {/each}</p>
    {/if}
    {#each aus?.fragen ?? [] as f}
      <details open={offen ? undefined : true}>
        <summary class="klein"><b>{f.frage}</b> <span class="leise">· {f.texte.length}</span></summary>
        {#if f.texte.length}<ul class="texte">{#each f.texte as x}<li>{x}</li>{/each}</ul>{:else}<p class="klein leise">Noch nichts.</p>{/if}
      </details>
    {/each}
    <div class="zeile wrap unten">
      {#if !t.beendet}
        <button class="knopf leise" disabled={arbeitet || !abgleich.verbunden} onclick={() => holen(false)}>Jetzt holen</button>
        <button class="knopf" disabled={arbeitet || !abgleich.verbunden} onclick={beenden} title="Letzte Antworten holen und das Ticket auf dem Server löschen">Beenden</button>
      {:else}
        <span class="klein leise raum">Ohne Namen gespeichert, bleibt bei dieser Stunde.</span>
        <button class="link klein" onclick={neues}>Neues Exit-Ticket</button>
      {/if}
    </div>
  {/if}
  {#if fehler}<p class="klein warn-text">{fehler}</p>{/if}
</section>

<style>
  .kopf { align-items: baseline; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0; }
  .chip[aria-pressed='true'] { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .chip:disabled { opacity: .45; }
  form { gap: 6px; margin-bottom: 10px; }
  form input { min-width: 0; }
  .lauf { display: flex; gap: 14px; align-items: center; margin: 8px 0; }
  .qrknopf { border: 0; padding: 0; background: none; cursor: pointer; }
  .einheit { margin-left: 6px; font-weight: 500; }
  .gross { font-size: 30px; font-weight: 750; margin: 0 0 4px; }
  .skala { display: flex; height: 22px; border-radius: 11px; overflow: hidden; margin: 10px 0 4px; background: var(--leo-taste); }
  .teil { display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; color: var(--leo-auf-akzent); min-width: 22px; }
  .s3 { background: var(--leo-akzent); }
  .s2 { background: color-mix(in srgb, var(--leo-akzent) 45%, var(--leo-karte)); color: var(--leo-tinte); }
  .s1 { background: var(--leo-warnung); }
  .legende i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin: 0 3px 0 8px; vertical-align: -1px; }
  .legende i:first-child { margin-left: 0; }
  details { margin-top: 10px; }
  summary { cursor: pointer; min-height: 28px; }
  .texte { margin: 6px 0 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; }
  .unten { margin-top: 12px; gap: 8px; align-items: center; }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
  .warn-text { color: var(--leo-warnung); margin: 8px 0; }
  .wrap { flex-wrap: wrap; gap: 8px; align-items: center; }
</style>
