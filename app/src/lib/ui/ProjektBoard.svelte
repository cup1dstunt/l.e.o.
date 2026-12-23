<script lang="ts">
  import ProjektLink from './ProjektLink.svelte';
  import type { Projekt, ProjektGruppe, ProjektKarte } from '$lib/typen';
  import { spalten, stand, gruppenDatei, rueckgabe, materialLink } from '$lib/kanban';
  import { speichern, neueId, zeige } from '$lib/speicher.svelte';
  import { heuteISO, datumKurz } from '$lib/hilfen';

  let { projekt, gruppe, waehlen, kn }: {
    projekt: Projekt; gruppe: ProjektGruppe | undefined;
    waehlen: (id: string) => void; kn: (id: string) => string;
  } = $props();
  const heute = heuteISO();
  const alle = $derived(projekt.gruppen.flatMap(g => g.karten ?? []));
  const gesamt = $derived(stand(alle, heute));
  const karten = $derived(gruppe?.karten ?? []);
  const archiv = $derived(!!projekt.abgeschlossen || !!gruppe?.gruppenlink);
  const geteilt = $derived(projekt.gruppen.some(g=>g.gruppenlink));
  let entwurf = $state<ProjektKarte | null>(null);
  let verteilen = $state(false);
  let ziel = $state('');
  let zug: { id: string; karte: ProjektKarte; gruppe: ProjektGruppe } | undefined;
  let datei = $state<HTMLInputElement>();
  let vorschau = $state('');
  let eingang = $state('');
  let fehler = $state('');

  function wechsel(id: string) {
    waehlen(id);
    eingang = vorschau = fehler = '';
    entwurf = null;
    zug = undefined;
    ziel = '';
  }
  function titelFokus(feld: HTMLInputElement) {
    feld.focus({preventScroll:true});
    feld.scrollIntoView({block:'center'});
  }
  function neu(status: ProjektKarte['status'] = 'Offen') {
    verteilen = false;
    entwurf = { id:'', titel:'', termin:'', status, material:'', person:'', version:'' };
  }
  function hinzufuegen(g: ProjektGruppe, k: ProjektKarte) {
    g.karten ??= [];
    g.karten.push({ ...k, id:neueId(), version:neueId() });
  }
  function sichern() {
    if (!gruppe || archiv || !entwurf?.titel.trim()) return;
    const k = { ...entwurf, titel: entwurf.titel.trim(), material: entwurf.material.trim() };
    if (verteilen && geteilt) return zeige("Zuerst alle Gruppenlinks beenden.");
    if (k.id) {
      const alt = karten.find(x => x.id === k.id);
      if (!alt || alt.version !== k.version) return zeige('Aufgabe wurde geändert. Bitte erneut öffnen.');
      Object.assign(alt, k, {version:neueId()});
    } else for (const g of verteilen ? projekt.gruppen : [gruppe]) hinzufuegen(g,k);
    entwurf = null;
    speichern();
  }
  function start() {
    if (!gruppe || archiv || karten.length) return;
    for (const titel of ['Aufgaben verteilen','Material sammeln','Ergebnis erstellen','Ergebnis gemeinsam prüfen'])
      hinzufuegen(gruppe,{titel,status:'Offen',person:'',termin:'',material:'',id:'',version:''});
    speichern();
  }
  function entfernen(k: ProjektKarte) {
    if (!gruppe || archiv) return;
    const g = gruppe, stelle = karten.findIndex(x => x.id === k.id);
    if (stelle < 0) return;
    const alt = $state.snapshot(karten[stelle]) as ProjektKarte;
    g.karten = karten.filter(x => x.id !== k.id);
    entwurf = null;
    speichern();
    zeige('„' + alt.titel + '“ gelöscht', () => {
      if (g.karten?.some(x => x.id === alt.id)) return;
      g.karten ??= [];
      g.karten.splice(stelle, 0, alt);
      speichern();
    });
  }
  function bewegen(k: ProjektKarte, status: string) {
    const s = spalten.find(x => x === status);
    if (!s || archiv || !karten.includes(k) || k.status === s) return;
    k.status = s;
    k.version = neueId();
    speichern();
    zeige(k.titel + ' → ' + s);
  }
  function ziehen(e: PointerEvent, k: ProjektKarte) {
    if (!gruppe || !e.isPrimary || e.button !== 0 || archiv) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    zug = { id:String(e.pointerId), karte:k, gruppe };
  }
  function bewegenNach(e: PointerEvent, ende=false) {
    if (!zug || zug.id !== String(e.pointerId)) return;
    ziel = document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-spalte]')?.dataset.spalte ?? '';
    if (ende) {
      if (gruppe === zug.gruppe) bewegen(zug.karte,ziel);
      zug = undefined;
      ziel = '';
    }
  }
  function ausgeben() {
    if (!gruppe) return;
    const a = document.createElement('a');
    a.download = 'Kanban-' + gruppe.name.replace(/[^a-zA-Z0-9_-]/g,'_') + '.html';
    a.href = URL.createObjectURL(new Blob([gruppenDatei(projekt.titel,gruppe,kn)],{type:'text/html;charset=utf-8'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  async function pruefen() {
    const g = gruppe;
    if (!datei) return;
    const f = datei.files?.[0];
    datei.value = '';
    if (!g || !f || archiv) return;
    vorschau = eingang = fehler = '';
    try {
      if (f.size > 200000) throw Error();
      const raw = await f.text();
      if (g !== gruppe || archiv) return;
      const liste = rueckgabe(g,JSON.parse(raw));
      if (!liste?.length) throw Error();
      vorschau = liste.map(x=>x.karte.titel + ' → ' + x.status).join('\n');
      eingang = raw;
    } catch { fehler = 'Rückgabe ungültig, veraltet oder für eine andere Gruppe. Keine Änderungen übernommen.'; }
  }
  function uebernehmen() {
    if (!gruppe || archiv || !eingang) return;
    const liste = rueckgabe(gruppe,JSON.parse(eingang));
    eingang = vorschau = '';
    if (!liste) { fehler = 'Der Stand hat sich geändert. Bitte erneut prüfen.'; return; }
    for (const x of liste) { x.karte.status = x.status; x.karte.version = neueId(); }
    speichern();
    zeige('Gruppenstand übernommen');
  }
</script>

<section class="karte uebersicht">
  <div class="zeile wrap">
    <h2 class="raum">Projektfortschritt</h2>
    <strong>{gesamt.fertig} von {gesamt.gesamt} erledigt</strong>
    {#if gesamt.faellig}<span class="spaet">{gesamt.faellig} überfällig</span>{/if}
  </div>
  <div class="gruppen">
    {#each projekt.gruppen as g (g.id)}
      {@const s = stand(g.karten ?? [],heute)}
      <button class="gruppe" aria-pressed={gruppe?.id === g.id} onclick={()=>wechsel(g.id)}>
        <b>{g.name}</b>{g.gruppenlink ? " · geteilt" : ""} · {s.fertig}/{s.gesamt}
        {#if s.faellig}<small class="spaet"> · {s.faellig} überfällig</small>{/if}
        <progress aria-label={'Fortschritt ' + g.name} value={s.fertig} max={s.gesamt || 1}></progress>
      </button>
    {/each}
  </div>
</section>
{#if gruppe}
  <div class="zeile wrap">
    <div class="raum">
      <h2>{gruppe.name}{gruppe.thema ? ' · ' + gruppe.thema : ''}</h2>
      <span class="klein leise">{gruppe.mitglieder.map(kn).join(', ')}</span>
    </div>
    {#if archiv}<strong>{projekt.abgeschlossen ? 'Projekt abgeschlossen' : 'Gruppe bearbeitet'} · nur Lesen</strong>
    {:else}
      {#if !karten.length}<button class="knopf leise" onclick={start}>Mit 4 Aufgaben starten</button>{/if}
      <button class="knopf haupt" onclick={()=>neu()}>+ Aufgabe</button>
    {/if}
  </div>
  {#if !projekt.abgeschlossen}
    {#each projekt.gruppen as team (team.id)}
      <ProjektLink gruppe={team} titel={projekt.titel} {kn} aktiv={team===gruppe && !entwurf} />
    {/each}
  {/if}
  {#if entwurf && !archiv}
    {#key entwurf.id}
    <form class="karte bearbeiten" onsubmit={e=>{ e.preventDefault(); sichern(); }}>
      <label class="feld breit"><span>Aufgabe</span><input use:titelFokus required maxlength="160" placeholder="z. B. Interview aufnehmen" bind:value={entwurf.titel} /></label>
      <label class="feld"><span>Zuständig</span><select bind:value={entwurf.person} disabled={!entwurf.id && verteilen}>
        <option value="">Noch offen</option>
        {#each gruppe.mitglieder as id}<option value={id}>{kn(id)}</option>{/each}
      </select></label>
      <label class="feld"><span>Termin</span><input type="date" bind:value={entwurf.termin} /></label>
      <label class="feld breit"><span>Material oder HTTPS-Link</span><input maxlength="1000" bind:value={entwurf.material} placeholder="z. B. Arbeitsblatt 3, S. 2" /></label>
      <div class="zeile wrap breit">
        {#if !entwurf.id && projekt.gruppen.length > 1 && !geteilt}
          <label><input type="checkbox" bind:checked={verteilen} onchange={()=>{if (entwurf) entwurf.person='';}} /> Für alle Gruppen anlegen</label>
        {:else if entwurf.id}
          <button type="button" class="knopf leise" onclick={()=>entwurf && entfernen(entwurf)}>Löschen</button>
        {/if}
        <button type="button" class="knopf leise" onclick={()=>entwurf=null}>Abbrechen</button>
        <button type="submit" class="knopf haupt" disabled={!entwurf.titel.trim()}>Aufgabe speichern</button>
      </div>
    </form>
    {/key}
  {/if}
  <div class="board">
    {#each spalten as status}
      {@const liste = karten.filter(k=>k.status===status)}
      <section data-spalte={status} class:ziel={ziel===status}>
        <h3>{status} <span>{liste.length}</span></h3>
        {#each liste as k (k.id)}
          {@const link = materialLink(k.material)}
          <article class="karte">
            <div class="zeile">
              {#if !archiv}
                <span class="griff" aria-hidden="true" title="In eine andere Spalte ziehen"
                  onpointerdown={e=>ziehen(e,k)} onpointermove={e=>bewegenNach(e)} onpointerup={e=>bewegenNach(e,true)}
                  onlostpointercapture={()=>{zug=undefined; ziel='';}}>⠿</span>
                <button class="titel" aria-label={'Bearbeiten: '+k.titel} onclick={()=>{verteilen=false; entwurf={...k};}}>{k.titel}</button>
              {:else}<b>{k.titel}</b>{/if}
            </div>
            {#if k.person && gruppe.mitglieder.includes(k.person)}<div>{kn(k.person)}</div>{/if}
            {#if k.termin}
              {@const spaet = k.termin < heute && status !== 'Erledigt'}
              <div class:spaet>{spaet ? 'Überfällig' : 'Bis'} · {datumKurz(k.termin)}</div>
            {/if}
            {#if link}<a href={link} target="_blank" rel="noreferrer">Material öffnen ↗</a>
            {:else if k.material}<div>{k.material}</div>{/if}
            {#if !archiv}
              <select class="eingabe" aria-label={'Status für '+k.titel} value={status} onchange={e=>bewegen(k,e.currentTarget.value)}>
                {#each spalten as s}<option value={s}>{s}</option>{/each}
              </select>
            {/if}
          </article>
        {/each}
        {#if !archiv}<button class="mehr" onclick={()=>neu(status)}>+ Aufgabe in „{status}“</button>{/if}
      </section>
    {/each}
  </div>
  {#if !archiv && karten.length}
    <details class="karte">
      <summary>Gruppenboard weitergeben & Rückgabe einlesen</summary>
      <p>Nur an {gruppe.name} weitergeben. Die HTML-Datei enthält Aufgaben, Material und zugewiesene Kurznamen. Die Gruppe öffnet sie im Browser und speichert ihre Änderungen als JSON. Kein automatischer Abgleich.</p>
      <div class="zeile wrap">
        <button class="knopf haupt" onclick={ausgeben}>Gruppenkopie herunterladen</button>
        <input hidden type="file" accept=".json" bind:this={datei} onchange={pruefen} />
        <button class="knopf leise" onclick={()=>datei?.click()}>Rückgabe prüfen</button>
      </div>
      {#if fehler}<p role="alert">{fehler}</p>{/if}
      {#if vorschau}
        <p class="vorschau">{vorschau}</p>
        <button class="knopf haupt" onclick={uebernehmen}>Änderungen übernehmen</button>
        <button class="knopf leise" onclick={()=>eingang=vorschau=''}>Verwerfen</button>
      {/if}
    </details>
  {/if}
{:else}<p>Lege unter „Gruppen & Bewertung“ zuerst eine Gruppe an.</p>{/if}

<style>
  .wrap { flex-wrap:wrap; gap:12px }
  .gruppen { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(158px,100%),1fr)); gap:10px; margin-top:14px }
  .gruppe,.titel,.mehr { color:inherit; font:inherit; background:none; border:0; text-align:left; cursor:pointer; padding:0; min-height:44px; overflow-wrap:anywhere }
  .gruppe { border:1px solid var(--leo-linie); border-radius:var(--leo-r-m); padding:12px }
  .gruppe[aria-pressed=true] { background:var(--leo-auswahl); box-shadow:inset 0 0 0 2px var(--leo-akzent) }
  progress { display:block; width:100%; height:8px; margin-top:8px; accent-color:var(--leo-akzent) }
  .board { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:clamp(10px,1vw,24px) }
  [data-spalte] { background:var(--leo-flaeche-leise); border-radius:var(--leo-r-m); border-top:4px solid var(--leo-leise); padding:12px; min-height:200px }
  [data-spalte="In Arbeit"] { border-color:#c88a27 }
  [data-spalte="Erledigt"] { border-color:var(--leo-akzent) }
  .ziel { outline:3px solid var(--leo-akzent) }
  h3 { margin:2px 4px 14px; display:flex; justify-content:space-between }
  article { padding:14px; display:grid; gap:8px; margin-bottom:12px; overflow-wrap:anywhere }
  article > *, .feld, .raum { min-width:0; overflow-wrap:anywhere }
  .titel { flex:1; font-weight:650; min-width:0 }
  .titel:hover { text-decoration:underline }
  .griff { flex:none; cursor:grab; display:grid; place-items:center; width:44px; height:44px; font-size:26px; touch-action:none; user-select:none; color:var(--leo-leise) }
  .mehr, a { color:var(--leo-akzent); font-weight:600 }
  .spaet { color:var(--leo-warnung); font-weight:600 }
  .bearbeiten { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; max-width:860px }
  .breit { grid-column:1/-1 }
  select { width:100%; min-height:44px }
  summary { cursor:pointer; font-weight:600; padding-block:14px }
  .vorschau { white-space:pre-line }
  @media(max-width:760px) { .board,.bearbeiten { grid-template-columns:1fr } [data-spalte] { min-height:110px } }
</style>
