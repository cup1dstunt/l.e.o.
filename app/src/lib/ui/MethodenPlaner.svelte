<script lang="ts">
  import type { Einstellungen, Lernstoff, MethodenPlan, MethodenVorlage } from '$lib/typen';
  import { speichern, zeige, neueId } from '$lib/speicher.svelte';
  import MethodenKarten from './MethodenKarten.svelte';
  import { kartenMethode, istBlatt, blattOhneListe, type KartenMethode } from '$lib/methodenkarten';
  import { METHODEN, PLANMETHODEN, methodeName, methodenFeld, umschalten, stationenLesen, stationAendern, methodeMerken, vorlageEinsetzen, type PlanMethode } from '$lib/planungshilfe';

  let { eintrag, einstellungen }: { eintrag: Lernstoff; einstellungen: Einstellungen } = $props();
  let eigene = $state('');
  let titel = $state<Partial<Record<PlanMethode, string>>>({});
  const vorlagen = $derived(einstellungen.methodenVorlagen ?? []);
  const gewaehlt = $derived(eintrag.methoden ?? []);
  const weitere = METHODEN.filter((m) => !PLANMETHODEN.some((p) => p.id === m.id));
  const wichtigste = PLANMETHODEN.slice(0, 5);
  const zuletzt = $derived(einstellungen.letzteMethoden?.[0]);
  const beschreibung = (id: string) => METHODEN.find((m) => m.id === id)?.kurz;

  function waehlen(id: string) {
    const l = eintrag;
    const m = PLANMETHODEN.find((x) => x.id === id);
    const alt = m && l.methodenPlan?.[m.id];
    umschalten(l, 'methoden', id);
    if (m && l.methoden?.includes(id)) methodeMerken(einstellungen, m.id);
    speichern();
    if (m && alt) zeige(methodeName(id) + ' mit Details entfernt', () => {
      if (!l.methoden?.includes(id)) umschalten(l, 'methoden', id);
      l.methodenPlan ??= {};
      l.methodenPlan[m.id] ??= alt;
      speichern();
    });
  }
  let karten = $state<{ id: KartenMethode; plan: MethodenPlan } | null>(null);
  /** Kopie der Planung: die Vorschau kann nichts zurückschreiben. */
  function kartenOeffnen(id: PlanMethode, ev: Event) {
    const plan = eintrag.methodenPlan?.[id];
    if (!kartenMethode(id)) return;
    if (blattOhneListe(id)) { karten = { id, plan: { ...plan } }; return; } // ohne Eintrag: leeres Blatt
    if (!plan?.liste?.split('\n').some((z) => z.trim())) {
      const details = (ev.currentTarget as HTMLElement).closest('.mzeile')?.querySelector<HTMLDetailsElement>('details.mplan');
      if (details) details.open = true;
      details?.querySelector<HTMLTextAreaElement>('textarea')?.focus();
      zeige('Trage zuerst ' + (PLANMETHODEN.find((x) => x.id === id)?.feld ?? 'Einträge') + ' ein, dann entstehen die Karten.');
      return;
    }
    karten = { id, plan: { ...plan } };
  }
  function ergaenzen() {
    const name = eigene.trim();
    if (name && !gewaehlt.includes(name)) waehlen(name);
    eigene = '';
  }
  function feld(id: PlanMethode, key: keyof MethodenPlan, wert: string) {
    methodenFeld(eintrag, id, key, wert);
    speichern();
  }
  function sichern(id: PlanMethode) {
    const name = titel[id]?.trim();
    const plan = eintrag.methodenPlan?.[id];
    if (!name || !plan) return;
    if (vorlagen.some((v) => v.methode === id && v.titel.toLowerCase() === name.toLowerCase())) {
      zeige('Es gibt bereits eine Vorlage mit diesem Namen. Bitte wähle einen anderen.');
      return;
    }
    einstellungen.methodenVorlagen = [{ id: neueId(), titel: name, methode: id, plan: { ...plan } }, ...vorlagen];
    titel[id] = '';
    speichern();
    zeige('Vorlage gespeichert');
  }
  function entfernen(v: MethodenVorlage) {
    const e = einstellungen;
    e.methodenVorlagen = vorlagen.filter((x) => x.id !== v.id);
    speichern();
    zeige('Vorlage entfernt', () => {
      e.methodenVorlagen = [v, ...(e.methodenVorlagen ?? [])];
      speichern();
    });
  }
  function einsetzen(v: MethodenVorlage) {
    const l = eintrag;
    const alt = l.methodenPlan?.[v.methode];
    const aktiv = gewaehlt.includes(v.methode);
    vorlageEinsetzen(l, v);
    methodeMerken(einstellungen, v.methode);
    speichern();
    zeige(alt ? 'Methodendetails durch Vorlage ersetzt' : 'Vorlage eingesetzt', () => {
      if (!aktiv && l.methoden?.includes(v.methode)) umschalten(l, 'methoden', v.methode);
      if (aktiv && l.methodenPlan) {
        if (alt) l.methodenPlan[v.methode] = alt;
        else delete l.methodenPlan[v.methode];
        if (!Object.keys(l.methodenPlan).length) delete l.methodenPlan;
      }
      speichern();
    });
  }
</script>

{#snippet auswahl(id: string, gross = false)}
  {@const an = gewaehlt.includes(id)}
  <button type="button" class={gross ? 'kachel' : 'pille'} aria-pressed={an} aria-label={methodeName(id)}
    title={beschreibung(id)} onclick={() => waehlen(id)}>
    <span>{#if an}<span aria-hidden="true">✓ </span>{/if}{methodeName(id)}</span>
    {#if gross}<small>{id === 'gruppenpuzzle' ? 'Expertenthemen' : id === 'stationen' ? 'Pflicht und Wahl' : id === 'rollen' ? 'Aufgaben verteilen' : id === 'placemat' ? 'Ideen zusammenführen' : 'Im eigenen Tempo'}</small>{/if}
  </button>
{/snippet}

<details class="methoden">
  <summary><b>Methode</b><span>{gewaehlt.length ? gewaehlt.map(methodeName).join(', ') : '+ Methode hinzufügen'}</span></summary>
  <div class="inhalt">
    {#if vorlagen.length}
      <strong>Meine Vorlagen</strong>
      <div class="chips">
        {#each vorlagen as v (v.id)}
          <div class="paar">
            <button type="button" class="link" onclick={() => einsetzen(v)}>{v.titel} · {methodeName(v.methode)}</button>
            <button type="button" class="mini" aria-label="Vorlage {v.titel} entfernen" onclick={() => entfernen(v)}>×</button>
          </div>
        {/each}
      </div>
    {/if}
    {#if zuletzt && !gewaehlt.includes(zuletzt)}
      <button class="link" style="align-self:start" type="button" onclick={() => waehlen(zuletzt)}>Zuletzt · {methodeName(zuletzt)} hinzufügen</button>
    {/if}
    <div class="raster">
      {#each wichtigste as m}{@render auswahl(m.id, true)}{/each}
    </div>
    {#each PLANMETHODEN as m (m.id)}
      {#if gewaehlt.includes(m.id)}
        {@const plan = eintrag.methodenPlan?.[m.id]}
        {@const liste = plan?.liste ?? ''}
        {@const zeilen = liste.split('\n').filter((x) => x.trim())}
        <!-- E272 (CL-17): „Karten drucken“ steht direkt bei der gewählten Methode, auch wenn die Details zu sind -->
        <div class="mzeile">
        <details class="mplan">
          <summary>{methodeName(m.id)} · {zeilen.length ? zeilen.length + ' ' + m.feld : 'Details ergänzen'}</summary>
          <div class="inhalt">
            <small>{beschreibung(m.id)}</small>
            <label class="feld"><span>{m.feld} · eine Zeile pro Eintrag</span>
              <textarea rows="4" class="eingabe" value={liste} placeholder={m.beispiel} oninput={(ev) => feld(m.id, 'liste', ev.currentTarget.value)}></textarea></label>
            {#if !zeilen.length}
              <button type="button" class="pille" style="align-self:start" onclick={() => feld(m.id, 'liste', m.beispiel)}>{m.id === 'rollen' ? 'Vier Standardrollen einsetzen' : 'Beispiel einsetzen'}</button>
            {/if}
            {#if kartenMethode(m.id)}
              <small>Für Karten optional: „{m.id === 'rollen' ? 'Rolle – Aufgaben' : m.id === 'stationen' ? 'Station – Auftrag' : m.id === 'gruppenpuzzle' ? 'Thema – Auftrag' : m.id === 'partnerinterview' ? 'Frage – Hinweis' : m.id === 'grafiz' ? 'Thema – Auftrag' : m.id === 'operatoren' ? 'Operator – Bedeutung' : m.id === 'placemat' ? 'Impulse, je Zeile einer' : m.id === 'klausurreflexion' ? 'Aufgabe 1' : 'Begriff – Hinweis'}“ in einer Zeile (Leerzeichen, Gedankenstrich, Leerzeichen).{blattOhneListe(m.id) ? ' Ohne Eintrag druckst du ein leeres Blatt.' : ''}{m.id === 'placemat' ? ' Die Zahl der Felder folgt der Gruppengröße (2 bis 6, sonst 4).' : ''}</small>
            {/if}
            {#if m.id === 'rollen' && !zeilen.some((x) => x.trim().toLowerCase() === 'sprachbeobachtung')}
              <button type="button" class="link" style="align-self:start" onclick={() => feld(m.id, 'liste', [liste.trimEnd(), 'Sprachbeobachtung'].filter(Boolean).join('\n'))}>+ Sprachbeobachtung</button>
            {/if}
            {#if m.id === 'stationen' && zeilen.length}
              {@const stationen = stationenLesen(liste)}
              {@const pflicht = stationen.filter((st) => !st.wahl)}
              {@const gesamt = pflicht.reduce((n, st) => n + st.minuten, 0)}
              <strong>{pflicht.length} Pflicht · {stationen.length - pflicht.length} Wahl{gesamt ? ' · ' + gesamt + ' Min. Pflicht' + (pflicht.some((x) => !x.minuten) ? ' (unvollständig)' : '') : ''}</strong>
              {#each stationen as st, i (st.index)}
                <div class="station">
                  <span>{i + 1}. {st.titel}</span>
                  <button type="button" class="pille" aria-label="Wahlstation {st.titel}" aria-pressed={st.wahl} onclick={() => feld('stationen', 'liste', stationAendern(liste, st.index, 'wahl'))}>{st.wahl ? 'Wahl' : 'Pflicht'}</button>
                  <input class="eingabe" type="number" min="1" max="999" placeholder="Min." aria-label="Minuten für {st.titel}" value={st.minuten || ''} onchange={(ev) => { const x = ev.currentTarget; if (x.validity.valid) feld('stationen', 'liste', stationAendern(liste, st.index, Number(x.value))); else x.value = String(st.minuten || ''); }} />
                  <button type="button" class="mini" disabled={!i} aria-label="{st.titel} nach oben" onclick={() => feld('stationen', 'liste', stationAendern(liste, st.index, 'hoch'))}>↑</button>
                  <button type="button" class="mini" disabled={i === stationen.length - 1} aria-label="{st.titel} nach unten" onclick={() => feld('stationen', 'liste', stationAendern(liste, st.index, 'runter'))}>↓</button>
                </div>
              {/each}
              <label class="feld"><span>Reihenfolge</span>
                <select class="eingabe" value={plan?.reihenfolge ?? ''} onchange={(ev) => feld('stationen', 'reihenfolge', ev.currentTarget.value)}>
                  <option value="">Offen</option><option value="frei">Frei wählbar</option><option value="fest">Wie in der Liste</option>
                </select>
              </label>
            {/if}
            <label class="feld"><span>Arbeitsauftrag</span><textarea rows="2" class="eingabe" value={plan?.auftrag ?? ''} oninput={(ev) => feld(m.id, 'auftrag', ev.currentTarget.value)}></textarea></label>
            <label class="feld"><span>Material oder Link</span><input class="eingabe" value={plan?.material ?? ''} oninput={(ev) => feld(m.id, 'material', ev.currentTarget.value)} /></label>
            {#if m.id === 'gruppenpuzzle'}
              <label class="feld"><span>Auftrag für die Rückkehr in die Stammgruppe (optional)</span><textarea rows="2" class="eingabe" value={plan?.rueckkehr ?? ''} oninput={(ev) => feld(m.id, 'rueckkehr', ev.currentTarget.value)}></textarea></label>
            {/if}
            <label class="feld"><span>Gruppengröße</span><input class="eingabe" placeholder="z. B. 3–4" value={plan?.groesse ?? ''} oninput={(ev) => feld(m.id, 'groesse', ev.currentTarget.value)} /></label>
            {#if plan}
              <div class="speichern">
                <input class="eingabe" maxlength="80" aria-label="Name der Vorlage" placeholder="Name der Vorlage" bind:value={titel[m.id]} />
                <button type="button" class="knopf" disabled={!titel[m.id]?.trim()} onclick={() => sichern(m.id)}>Als Vorlage sichern</button>
              </div>
            {/if}
          </div>
        </details>
        {#if kartenMethode(m.id)}
          <button type="button" class="link" onclick={(ev) => kartenOeffnen(m.id, ev)} data-test="karten-oeffnen">{istBlatt(m.id) ? 'Blatt drucken' : 'Karten drucken'}</button>
        {/if}
        </div>
      {/if}
    {/each}
    <div class="chips">
      {#each PLANMETHODEN.slice(5) as m}{@render auswahl(m.id)}{/each}
      {#each gewaehlt.filter((id) => !METHODEN.some((x) => x.id === id)) as id}{@render auswahl(id)}{/each}
    </div>
    <details>
      <summary>Weitere Methoden und Arbeitstechniken</summary>
      <div class="chips">{#each weitere as m}{@render auswahl(m.id)}{/each}</div>
      <div class="speichern">
        <input class="eingabe" placeholder="Eigene Methode" aria-label="Eigene Methode" bind:value={eigene} onblur={ergaenzen} onkeydown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ergaenzen(); } }} />
        <button type="button" class="knopf" disabled={!eigene.trim()} onclick={ergaenzen}>Hinzufügen</button>
      </div>
    </details>
  </div>
</details>
{#if karten}<MethodenKarten methode={karten.id} plan={karten.plan} zu={() => (karten = null)} />{/if}

<style>
  .methoden { border-top: 1px solid var(--leo-linie-fein); min-width: 0; container-type: inline-size; }
  summary { list-style:none; display:flex; gap:12px; align-items:center; min-height:44px; cursor:pointer; font-weight:600; font-size:14px; }
  summary::-webkit-details-marker { display:none; }
  summary::after { content:'›'; margin-left:auto; color:var(--leo-leise); }
  details[open] > summary::after { transform:rotate(90deg); }
  summary b { flex:none; width:110px; }
  summary span { color:var(--leo-akzent); text-overflow:ellipsis; white-space:nowrap; overflow:hidden; }
  .inhalt { display:grid; grid-template-columns:minmax(0,1fr); gap:10px; padding-bottom:12px; }
  .raster { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr)); gap:6px; }
  .kachel, .paar { border:1px solid var(--leo-linie); padding:10px; border-radius:var(--leo-r-m); background:var(--leo-karte); color:inherit; }
  .link { background:transparent; color:var(--leo-akzent); border:0; text-align:left; font-weight:600; padding:6px 0; cursor:pointer; overflow-wrap:anywhere; }
  .link:hover { text-decoration:underline; }
  .kachel { display:flex; flex-direction:column; justify-content:space-between; text-align:left; font-size:14px; font-weight:650; cursor:pointer; }
  .kachel:hover, .kachel[aria-pressed=true] { border-color:var(--leo-akzent); color:var(--leo-akzent); background:var(--leo-akzent-hell); }
  small { display:block; font-size:13px; font-weight:400; color:var(--leo-leise); margin-top:3px; }
  .chips, .paar, .speichern { display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
  .paar { padding:0 0 0 10px; max-width:100%; overflow-wrap:anywhere; }
  .mzeile { display:flex; flex-wrap:wrap; align-items:center; gap:0 12px; min-width:0; }
  .mzeile > .mplan { flex:1 1 220px; min-width:0; }
  .mzeile > .mplan[open] { flex-basis:100%; }
  .mplan { background:var(--leo-flaeche-leise); border-radius:var(--leo-r-m); padding:0 12px; }
  .station { display:grid; grid-template-columns:1fr 78px 80px 42px 42px; align-items:center; gap:4px; }
  .station span { overflow-wrap:anywhere; }
  .station .pille { padding:0 6px; justify-content:center; }
  .station input { min-width:0; padding:6px; }
  .mini { width:42px; height:42px; border:0; background:transparent; color:var(--leo-akzent); cursor:pointer; font-size:18px; }
  .mini:disabled { opacity:.3; }
  .speichern { margin-top:8px; }
  .speichern input { flex:1 1 155px; min-width:0; }
  @container (min-width:306px) and (max-width:461px) { .kachel:nth-child(3) { grid-column:span 2; } }
  @container (min-width:462px) and (max-width:773px) {
    .raster { grid-template-columns:repeat(6, minmax(0,1fr)); }
    .kachel { grid-column:span 2; }
    .kachel:nth-child(n+4) { grid-column:span 3; }
  }
  @container (max-width: 430px) {
    .station { grid-template-columns:1fr 72px 42px 42px; }
    .station span { grid-column:1/-1; }
    summary b { width:auto; }
  }
  @media (pointer:coarse) { .pille, .mini, .link { min-height:44px; } }
</style>
