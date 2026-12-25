<script lang="ts">
  import M from './M.svelte';
  // Info-Gap und Rollenspiel (E281): Gruppen, Austeilen, Aufdecken. An der Tafel (`tafel`) wie auf der Karte der Lehrkraft.
  // Geheime Ziele und die Karten erscheinen erst nach dem Aufdecken.
  import { kartenVerteilen, kartenNeueRunde, kartenAufdecken, kartenSchritt, mitLauf } from '$lib/mitlauf.svelte';
  import type { MitFrage, MitRaum } from '$lib/typen';
  import type { auswerten } from '$lib/mitmachen';

  type Ergebnis = Extract<ReturnType<typeof auswerten>, { art: 'partner' }>;
  let { raum, frage, e, tafel = false, probe = false }: { raum: MitRaum; frage: MitFrage; e: Ergebnis; tafel?: boolean; probe?: boolean } = $props();
  const rollen = $derived(frage.art === 'rollen');
  // Steuern nur bei der aktuellen Frage der laufenden Runde
  const steuern = $derived(!probe && !raum.beendet && !!raum.privat && raum.fragen.at(-1)?.nr === frage.nr);
  const karten = $derived(frage.karten ?? []);
  const nameVon = (m: { wer: number; platz: number }) => (m.platz >= 0 ? raum.namen[m.platz]?.name : undefined);
  const vorbereitet = $derived(!!frage.vorbereitung && !frage.los && !frage.aufgeloest);
  let jetzt = $state(Date.now());
  $effect(() => {
    if (!vorbereitet) return;
    const t = setInterval(() => (jetzt = Date.now()), 500);
    return () => clearInterval(t);
  });
  const rest = $derived.by(() => {
    const s = Math.max(0, Math.ceil((Date.parse(frage.verteiltUm ?? frage.start) + (frage.vorbereitung ?? 0) * 60_000 - jetzt) / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });
  const ZIEL = ['nicht erreicht', 'teilweise erreicht', 'erreicht'];
  /** Ziel-Rückmeldungen je Gruppe, ohne Namen: Rolle und Ergebnis. */
  const zieleJeGruppe = $derived((frage.gruppen ?? []).map((g) => g.flatMap((m) => {
    const x = e.ziele?.find((z) => z.wer === m.wer);
    return x ? [{ rolle: karten[m.karte]?.name, z: x.z }] : [];
  })));
  /** Mails der zweiten Runde mit Gruppe und Rolle, ohne Namen. */
  const mails = $derived((e.mails ?? []).map((m) => {
    for (const [i, g] of (frage.gruppen ?? []).entries()) {
      const x = g.find((y) => y.wer === m.wer);
      if (x) return { kopf: `Gruppe ${i + 1} · ${karten[x.karte]?.name}`, text: m.text };
    }
    return { kopf: '', text: m.text };
  }));
  let arbeitet = $state(false);
  let fehler = $state('');
  async function tun(f: () => Promise<void>) {
    fehler = '';
    arbeitet = true;
    try { await f(); } catch (x) { fehler = (x as Error).message; } finally { arbeitet = false; }
  }
</script>

<div class="partner" class:tafel>
  {#if !frage.verteilt}
    <p class="wartet"><b>{mitLauf.dabei}</b> dabei. Verteile die Karten, sobald alle da sind.</p>
    <p class="leise">{karten.map((k) => k.name).join(' · ')}</p>
  {:else if !frage.aufgeloest}
    {#if vorbereitet}<p class="wartet">Vorbereitung <b data-test="vorbereitung-zeit">{rest}</b></p>{/if}
    {#if frage.gewendet && frage.wendung}<p class="loesung"><b>Wendung{frage.wendungAn !== undefined ? ` für ${karten[frage.wendungAn]?.name}` : ''}:</b> <M t={frage.wendung} /></p>{/if}
    {#if frage.gruppen?.length}
      <ul class="gruppen">
        {#each frage.gruppen as g, i}
          <li><b>Gruppe {i + 1}</b>
            {#if raum.anonym}<span>{g.length} {g.length === 1 ? 'Person' : 'Personen'}</span>
            {:else}{#each g as m}<span>{nameVon(m) ?? '?'} <small>{karten[m.karte]?.name}</small></span>{/each}{/if}
          </li>
        {/each}
      </ul>
    {:else}<p class="leise">Die Karten sind auf den Handys.</p>{/if}
    {#if frage.nachgefasst && frage.nachfass}
      <p class="loesung" data-test="nachfass"><b>Zweite Runde · {frage.nachfassSprache ? 'Sprachnachricht' : 'Mail'}:</b> <M t={frage.nachfass} /></p>
      {#if !frage.nachfassSprache && mails.length}<p class="klein leise">{mails.length} {mails.length === 1 ? 'Mail' : 'Mails'} eingegangen</p>{/if}
    {/if}
    {#if e.anzahl}<p class="klein leise">{e.anzahl} {rollen ? (e.anzahl === 1 ? 'Beobachtung' : 'Beobachtungen') : e.anzahl === 1 ? 'Lösung' : 'Lösungen'} eingegangen</p>{/if}
    {#if e.ziele?.length}<p class="klein leise">{e.ziele.length} {e.ziele.length === 1 ? 'Person hat ihr' : 'Personen haben ihr'} Ziel bewertet</p>{/if}
  {:else}
    <div class="karten">
      {#each karten.filter((k) => !k.beobachter) as k}
        <section><h3>{k.name}</h3><p><M t={k.text} /></p>{#if k.ziel}<p class="ziel"><b>Geheimes Ziel:</b> <M t={k.ziel} /></p>{/if}</section>
      {/each}
    </div>
    {#if frage.aufloesung}<p class="loesung"><M t={frage.aufloesung} /></p>{/if}
    {#if e.ziele?.length}
      <h3>Ziel erreicht? · {e.ziele.filter((z) => z.z === 2).length} ja · {e.ziele.filter((z) => z.z === 1).length} teilweise · {e.ziele.filter((z) => z.z === 0).length} nein</h3>
      <ul class="gruppen">
        {#each zieleJeGruppe as g, i}
          {#if g.length}<li><b>Gruppe {i + 1}</b>{#each g as z}<span>{z.rolle}: {ZIEL[z.z]}</span>{/each}</li>{/if}
        {/each}
      </ul>
    {/if}
    {#if mails.length}
      <h3>Zweite Runde: eure Mails</h3>
      {#each mails as m}<p class="beitrag">{#if m.kopf}<small>{m.kopf}</small><br />{/if}<M t={m.text} /></p>{/each}
    {/if}
    {#if e.punkte?.length}
      <h3>Beobachtet · {e.anzahl} {e.anzahl === 1 ? 'Rückmeldung' : 'Rückmeldungen'}</h3>
      <ul class="punkte">{#each e.punkte as p}<li><b>{p.zahl}×</b> <M t={p.text} /></li>{/each}</ul>
      {#each e.kommentare ?? [] as k}<p class="beitrag"><M t={k.text} /></p>{/each}
    {/if}
    {#if e.loesungen?.length}
      <h3>Eure Lösungen</h3>
      {#each e.loesungen as l}<p class="beitrag"><M t={l.text} /></p>{/each}
    {/if}
  {/if}

  {#if steuern}
    <div class="zeile wrap steuern">
      {#if !frage.verteilt}
        <button class="knopf haupt" disabled={arbeitet || mitLauf.dabei < 2 || !!frage.ende} onclick={() => tun(() => kartenVerteilen(raum, frage))} data-test="karten-verteilen">Karten verteilen</button>
        {#if mitLauf.dabei < 2}<span class="klein leise">ab 2 Handys</span>{/if}
      {:else}
        {#if vorbereitet}<button class="knopf haupt" disabled={arbeitet} onclick={() => tun(() => kartenSchritt(raum, frage, 'los'))} data-test="gespraech-starten">Gespräch starten</button>{/if}
        {#if !vorbereitet && !frage.aufgeloest && frage.wendung}<button class="knopf haupt" disabled={arbeitet || frage.gewendet} onclick={() => tun(() => kartenSchritt(raum, frage, 'gewendet'))} data-test="wendung-senden">{frage.gewendet ? 'Wendung gesendet' : 'Wendung senden'}</button>{/if}
        {#if !vorbereitet && !frage.aufgeloest && frage.nachfass && !frage.nachgefasst}<button class="knopf haupt" disabled={arbeitet} onclick={() => tun(() => kartenSchritt(raum, frage, 'nachgefasst'))} data-test="nachfassen">Zweite Runde starten</button>{/if}
        {#if !frage.aufgeloest}<button class="knopf haupt" disabled={arbeitet} onclick={() => tun(() => kartenAufdecken(raum, frage))} data-test="karten-aufdecken">{rollen ? 'Ziele aufdecken' : 'Karten aufdecken'}</button>{/if}
        <button class="knopf" disabled={arbeitet} onclick={() => tun(() => kartenNeueRunde(raum, frage, true))} data-test="rollen-tauschen">Rollen tauschen</button>
        <button class="knopf" disabled={arbeitet} onclick={() => tun(() => kartenNeueRunde(raum, frage, false))}>Gruppen neu mischen</button>
      {/if}
    </div>
    {#if fehler}<p class="klein warn-text" role="alert">{fehler}</p>{/if}
  {/if}
</div>

<style>
  .partner { display: flex; flex-direction: column; gap: .6em; min-width: 0; }
  p, h3 { margin: 0; }
  h3 { font-size: 1em; color: var(--leo-akzent); }
  .wartet b { color: var(--leo-akzent); font-size: 1.6em; }
  .gruppen { list-style: none; margin: 0; padding: 0; display: grid; gap: .5em; grid-template-columns: repeat(auto-fill, minmax(12em, 1fr)); }
  .gruppen li { display: flex; flex-direction: column; gap: 2px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); padding: .4em .6em; background: var(--leo-karte); }
  small { color: var(--leo-leise); font-size: .75em; }
  .karten { display: grid; gap: .6em; grid-template-columns: repeat(auto-fit, minmax(14em, 1fr)); }
  .karten section { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); padding: .5em .7em; background: var(--leo-karte); display: flex; flex-direction: column; gap: .4em; }
  .karten p, .loesung, .beitrag { white-space: pre-wrap; overflow-wrap: anywhere; }
  .ziel { border-top: 1px dashed var(--leo-linie); padding-top: .4em; }
  .loesung { border-left: 4px solid var(--leo-akzent); padding-left: .6em; }
  .punkte { list-style: none; margin: 0; padding: 0; }
  .punkte b { color: var(--leo-akzent); display: inline-block; min-width: 2.2em; }
  .partner:not(.tafel) { font-size: var(--leo-text-s); }
  .steuern { margin-top: .4em; }
</style>
