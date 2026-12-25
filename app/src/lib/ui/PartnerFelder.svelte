<script lang="ts">
  // Editor für Info-Gap und Rollenspiel (E281): oben Vorlagen, darunter der Auftrag, dann die Karten so, wie sie auf den Handys landen.
  import { PARTNER_VORLAGEN, kartenBogen } from '$lib/partnerkarten';
  import { blattDrucken } from '$lib/ergebnisblatt';
  import type { MitKarte, MitVorlage } from '$lib/typen';

  let { f = $bindable() }: { f: MitVorlage } = $props();
  const rollen = $derived(f.art === 'rollen');
  const karten = $derived(f.karten ?? []);
  const spielend = $derived(karten.filter((k) => !k.beobachter).length);
  const beobachtet = $derived(karten.some((k) => k.beobachter));
  const leer = $derived(!f.text && karten.every((k) => k.beobachter || (!k.text && !k.ziel)));
  let weg = $state<{ k: MitKarte; i: number } | null>(null);
  let vorher = $state<MitVorlage | null>(null); // Stand vor der Vorlage, für „Rückgängig“

  // Zusätze der alten Vorlage dürfen beim Wechsel nicht stehen bleiben
  const OHNE = { aufloesung: '', vorbereitung: undefined, telefon: undefined, wendung: '', wendungAn: undefined, nachfass: '', nachfassSprache: undefined };
  const gruppen = $derived([...new Set(PARTNER_VORLAGEN[rollen ? 'rollen' : 'infogap'].map((p) => p.gruppe))]);
  const hilfen = $derived(karten.some((k) => k.redemittel));
  function hilfenWeg() {
    vorher = structuredClone($state.snapshot(f) as MitVorlage);
    for (const k of karten) delete k.redemittel;
  }
  function vorlage(v: MitVorlage) {
    vorher = leer ? null : structuredClone($state.snapshot(f) as MitVorlage);
    Object.assign(f, OHNE, structuredClone(v));
    weg = null;
  }
  function vorlageZurueck() { if (vorher) Object.assign(f, OHNE, vorher); vorher = null; }
  function rolleDazu() {
    const i = karten.findIndex((k) => k.beobachter);
    if (i >= 0 && f.wendungAn !== undefined && f.wendungAn >= i) f.wendungAn++;
    karten.splice(i < 0 ? karten.length : i, 0, { name: `Rolle ${spielend + 1}`, text: '', ziel: '' });
  }
  function beobachtungDazu() { karten.push({ name: 'Beobachtung', text: '', beobachter: true, punkte: ['', ''] }); }
  function entfernen(i: number) {
    weg = { k: karten[i], i };
    karten.splice(i, 1);
    if (f.wendungAn === i) f.wendungAn = undefined;
    else if (f.wendungAn !== undefined && f.wendungAn > i) f.wendungAn--;
  }
  function zurueck() {
    if (weg) { karten.splice(weg.i, 0, weg.k); if (f.wendungAn !== undefined && f.wendungAn >= weg.i) f.wendungAn++; }
    weg = null;
  }
</script>

<div class="vorlagen" role="group" aria-label="Vorlagen">
  <span class="klein leise">{leer ? 'Vorlage wählen oder selbst schreiben' : 'Andere Vorlage'}</span>
  {#if vorher}<span class="klein">Ersetzt · <button type="button" class="link" onclick={vorlageZurueck}>Rückgängig</button></span>{/if}
</div>
{#each gruppen as g}
  <div class="vorlagen" role="group" aria-label={g ?? 'Vorlagen'}>
    {#if g}<span class="klein gruppenname">{g}</span>{/if}
    {#each PARTNER_VORLAGEN[rollen ? 'rollen' : 'infogap'].filter((p) => p.gruppe === g) as p}
      <button type="button" class="chip" title={p.v.text} onclick={() => vorlage(p.v)}>{p.name}</button>
    {/each}
  </div>
{/each}

<label class="feld"><span>{rollen ? 'Situation (sehen alle)' : 'Gemeinsamer Auftrag (sehen beide)'}</span>
  <textarea class="eingabe" rows="2" maxlength="300" placeholder={rollen ? 'z. B. „A phone call about a late delivery.“' : 'z. B. „Find a time for a meeting.“'} bind:value={f.text} data-test="fragetext"></textarea></label>

<div class="karten" class:paar={!rollen}>
  {#each karten as k, i (k)}
    <fieldset class="pkarte" class:beob={k.beobachter}>
      <legend class="klein">{k.beobachter ? 'Beobachtung' : rollen ? `Rolle ${i + 1}` : `Handy ${i + 1}`}</legend>
      <div class="kopf">
        <input class="eingabe" maxlength="40" aria-label="Name der Karte {i + 1}" bind:value={k.name} />
        {#if rollen && (k.beobachter || spielend > 2)}<button type="button" class="chip" aria-label="Karte {i + 1} entfernen" onclick={() => entfernen(i)}>×</button>{/if}
      </div>
      {#if k.beobachter}
        <span class="klein leise">Checkliste zum Abhaken</span>
        {#each k.punkte ?? [] as _, j}
          <div class="kopf"><input class="eingabe" maxlength="120" aria-label="Checklistenpunkt {j + 1}" placeholder="z. B. „Offers a solution“" bind:value={k.punkte![j]} />
            <button type="button" class="chip" aria-label="Punkt {j + 1} entfernen" disabled={(k.punkte?.length ?? 0) <= 1} onclick={() => k.punkte!.splice(j, 1)}>×</button></div>
        {/each}
        <button type="button" class="chip" disabled={(k.punkte?.length ?? 0) >= 8} onclick={() => (k.punkte ??= []).push('')}>+ Punkt</button>
      {:else}
        <label class="feld"><span>{rollen ? 'Ausgangslage' : 'Infos, die nur diese Person hat'}</span>
          <textarea class="eingabe" rows={rollen ? 3 : 6} maxlength="800" bind:value={k.text}></textarea></label>
        {#if rollen}
          <label class="feld"><span>Geheimes Ziel</span>
            <textarea class="eingabe" rows="2" maxlength="300" placeholder="Was will diese Person erreichen?" bind:value={k.ziel}></textarea></label>
          <label class="feld"><span>Redemittel auf dem Handy (freiwillig)</span>
            <textarea class="eingabe" rows="3" maxlength="600" lang="en" placeholder="Eine Wendung je Zeile" value={k.redemittel ?? ''} oninput={(ev) => (k.redemittel = ev.currentTarget.value)}></textarea></label>
        {/if}
      {/if}
    </fieldset>
  {/each}
</div>

{#if rollen}
  <div class="vorlagen">
    <button type="button" class="chip" disabled={karten.length >= 4} onclick={rolleDazu}>+ Rolle</button>
    {#if !beobachtet}<button type="button" class="chip" disabled={karten.length >= 4} onclick={beobachtungDazu}>+ Beobachtung</button>{/if}
    {#if weg}<span class="klein">Karte entfernt · <button type="button" class="link" disabled={karten.length >= 4} onclick={zurueck}>Rückgängig</button></span>{/if}
    {#if hilfen}<button type="button" class="chip" onclick={hilfenWeg} title="Für stärkere Gruppen">Ohne Redemittel</button>{/if}
  </div>

  <fieldset class="ablauf">
    <legend class="klein">Ablauf (freiwillig)</legend>
    <div class="vorlagen">
      <label class="klein">Vorbereitungszeit
        <select class="eingabe" value={String(f.vorbereitung ?? 0)} onchange={(ev) => (f.vorbereitung = Number(ev.currentTarget.value) || undefined)}>
          <option value="0">keine</option>
          {#each [1, 2, 3, 5] as n}<option value={String(n)}>{n} Min.</option>{/each}
        </select></label>
      <label class="klein haken"><input type="checkbox" checked={!!f.telefon} onchange={(ev) => (f.telefon = ev.currentTarget.checked || undefined)} /> Als Telefonat (Rücken an Rücken)</label>
    </div>
    <label class="feld"><span>Wendung, die du mittendrin auf die Handys schickst</span>
      <textarea class="eingabe" rows="2" maxlength="300" lang="en" placeholder="z. B. „Your budget has just been cut by 20 %.“" value={f.wendung ?? ''} oninput={(ev) => (f.wendung = ev.currentTarget.value)}></textarea></label>
    {#if f.wendung}
      <label class="klein">Wer bekommt sie?
        <select class="eingabe" value={f.wendungAn === undefined ? '' : String(f.wendungAn)} onchange={(ev) => (f.wendungAn = ev.currentTarget.value === '' ? undefined : Number(ev.currentTarget.value))}>
          <option value="">alle</option>
          {#each karten as k, i}<option value={String(i)}>nur {k.name}</option>{/each}
        </select></label>
    {/if}
    <label class="feld"><span>Zweite Runde nach dem Gespräch</span>
      <textarea class="eingabe" rows="2" maxlength="300" lang="en" placeholder="z. B. „Write a short email that confirms what you agreed.“" value={f.nachfass ?? ''} oninput={(ev) => (f.nachfass = ev.currentTarget.value)}></textarea></label>
    {#if f.nachfass}
      <label class="klein">Als
        <select class="eingabe" value={f.nachfassSprache ? 'sprache' : 'mail'} onchange={(ev) => (f.nachfassSprache = ev.currentTarget.value === 'sprache' || undefined)}>
          <option value="mail">Mail (Text kommt an die Tafel)</option>
          <option value="sprache">Sprachnachricht (bleibt auf dem Handy)</option>
        </select></label>
    {/if}
  </fieldset>
{/if}

<div class="vorlagen">
  <button type="button" class="chip" disabled={leer} onclick={() => blattDrucken(kartenBogen(f))}>Karten drucken</button>
  <span class="klein leise">Ohne Handys: Karten ausschneiden und austeilen.</span>
</div>

<label class="feld"><span>{rollen ? 'Gesprächsimpuls nach dem Aufdecken (freiwillig)' : 'Lösung, erscheint erst beim Aufdecken (freiwillig)'}</span>
  <textarea class="eingabe" rows="2" maxlength="600" value={f.aufloesung ?? ''} oninput={(ev) => (f.aufloesung = ev.currentTarget.value)}></textarea></label>

<p class="klein leise">{rollen
  ? `Gruppen zu ${karten.length}. Die Karten werden zugelost. Geht es nicht auf, spielt eine kleine Gruppe ohne Beobachtung oder jemand schaut zusätzlich zu.`
  : 'Paare werden zugelost. Bei ungerader Zahl gibt es eine Dreiergruppe mit zweimal Partner A.'}</p>

<style>
  .vorlagen { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 4px 0; }
  .feld { display: grid; gap: 4px; }
  .feld span { font-size: var(--leo-text-s); color: var(--leo-leise); }
  .feld textarea { width: 100%; font: inherit; resize: vertical; }
  .karten { display: grid; gap: 10px; margin: 8px 0; }
  .paar { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
  .pkarte { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); padding: 8px 10px 10px; background: var(--leo-karte); display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .beob { border-style: dashed; }
  .kopf { display: flex; gap: 6px; }
  .gruppenname { min-width: 9em; color: var(--leo-leise); }
  .ablauf { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); padding: 8px 10px; margin: 8px 0; min-width: 0; }
  .haken { display: inline-flex; gap: 6px; align-items: center; }
  .kopf input { flex: 1; min-width: 0; }
</style>
