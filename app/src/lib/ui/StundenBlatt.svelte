<script lang="ts">
  // Stundenblatt (P28, E224): alles für eine Stunde an einer Stelle statt der Pillen „Wie?“, „Material“, „+ Klausur“.
  // Thema, Ziel, Tätigkeiten/Formate/Methoden, Ablauf mit Minuten (zählt gegen die Stundenlänge), was in der Live-Stunde
  // bereitliegt (Material, Tafel-Aufgabe, Quiz und Fragen aus der Sammlung), Hausaufgabe. Alles wird beim Tippen gespeichert.
  import type { Daten, Kurs, Lernstoff, MethodenPlan, MitArt, MitRunde, MitVorlage } from '$lib/typen';
  import { semesterPlan, aktuellesHalbjahr, reiheText, type PlanBlock } from '$lib/semester';
  import { speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { istAn } from '$lib/module';
  import { datumWt, minuten } from '$lib/hilfen';
  import { ablaufLesen, summe, type Phase } from '$lib/ablauf';
  import { METHODEN, methodeName, umschalten, PLANMETHODEN, methodenFeld, type PlanMethode } from '$lib/planungshilfe';
  import { formateFuer } from '$lib/klausurplan';
  import { stoffDerStunde } from '$lib/klausurstoff';
  import { LEVEL } from '$lib/kannliste';
  import { materialFuer } from '$lib/material';
  import { MIT_ARTEN } from '$lib/mitmachen';
  import { neueRunde, rundeKurz, rundeFehlt } from '$lib/wettkampf';
  import { angehaengt, anhaengen, abhaengen, phaseSetzen, phasenNamen, vorschlagen, elementArt, neueFolge } from '$lib/mitvorbereiten';
  import RundeEditor from './RundeEditor.svelte';
  import FolgeEditor from './FolgeEditor.svelte';
  import Probelauf from './Probelauf.svelte';
  import { planFelder, planSetzen, inParallel, reiheSichern, pruefungAm, hatPlan } from '$lib/planung';
  import MaterialListe from './MaterialListe.svelte';
  import KlausurTermin from './KlausurTermin.svelte';

  let { d, kurs, block, bloecke, heute, onzu, nachruecken }: {
    d: Daten; kurs: Kurs; block: PlanBlock; bloecke: PlanBlock[]; heute: string; onzu: () => void;
    nachruecken?: (b: PlanBlock) => void; // bei Ausfall: Frage zum Nachrücken zeigen
  } = $props();

  const s = $derived(block.schluessel);
  $effect.pre(() => { kurs.lernstoff[s] ??= { text: '', hausaufgabe: '' }; });
  const e = $derived(kurs.lernstoff[s] as Lernstoff | undefined);
  const laenge = $derived(minuten(block.ende) - minuten(block.beginn));
  const phasen = $derived(ablaufLesen(e?.ablauf));
  const gesamt = $derived(summe(phasen));
  const pruefung = $derived(pruefungAm(block));
  const formate = $derived(formateFuer(d.einstellungen.formate, kurs.fach));
  const ablageAn = $derived(istAn(d.einstellungen, 'ablage'));
  const interaktivAn = $derived(istAn(d.einstellungen, 'interaktiv'));
  const reihenziele = $derived(formate.filter((f) => block.reihe?.faehigkeiten?.includes(f.id)));
  const mat = $derived(ablageAn ? materialFuer(d.material, kurs.id, s, block.reihe?.id) : { stunde: [], reihe: [] });
  const runden = $derived(d.einstellungen.mitRunden ?? []);
  const parallele = $derived(d.kurse.filter((k) => k.id !== kurs.id && !k.archiviert && k.fach === kurs.fach));
  const FARBEN = ['var(--leo-akzent)', '#aec4c6', '#1f4246', '#d3e1e1'];

  function ablaufSchreiben(p: Phase[]) {
    if (!e) return;
    e.ablauf = p.length ? p.map((x) => `${Math.max(1, Math.round(x.min))} ${x.titel.trim() || 'Phase'}`).join('\n') : undefined;
    speichern();
  }
  const phaseAendern = (i: number, neu: Partial<Phase>) => ablaufSchreiben(phasen.map((p, j) => (j === i ? { ...p, ...neu } : p)));
  function phaseSchieben(i: number, um: number) {
    const l = [...phasen]; const j = i + um;
    if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    ablaufSchreiben(l);
  }
  const phaseWeg = (i: number) => ablaufSchreiben(phasen.filter((_, j) => j !== i));
  const phaseNeu = () => ablaufSchreiben([...phasen, { titel: 'Neue Phase', min: Math.max(5, Math.min(20, laenge - gesamt || 10)) }]);
  function vorlage() {
    const rest = Math.max(10, laenge - 20);
    ablaufSchreiben([{ titel: 'Einstieg', min: 10 }, { titel: 'Erarbeitung', min: rest - Math.round(rest / 3) }, { titel: 'Sicherung', min: Math.round(rest / 3) }, ...(laenge > 60 ? [{ titel: 'Abschluss', min: 10 }] : [])].map((p, i, a) => (i === 1 ? { ...p, min: p.min - (summe(a) - laenge) } : p)));
  }
  // Ziehen der Phasen am Griff (Maus und Finger, E231): Pointer-Events statt HTML-Drag, das am iPad nicht zuverlässig geht.
  // Loslassen über einer anderen Zeile legt die Phase dorthin; Rückgängig über die Hinweisleiste.
  let zieht = $state<number | null>(null);
  let ueber = $state<number | null>(null);
  function zielUnter(ev: PointerEvent) {
    const li = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-phase]');
    return li ? Number(li.dataset.phase) : null;
  }
  function griffRunter(ev: PointerEvent, i: number) { (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId); zieht = i; ueber = i; }
  function griffBewegen(ev: PointerEvent) { if (zieht !== null) ueber = zielUnter(ev); }
  function griffHoch(ev: PointerEvent) {
    const von = zieht, nach = zielUnter(ev);
    zieht = null; ueber = null;
    if (von === null || nach === null || nach === von || !e) return;
    const alt = e.ablauf;
    const l = [...phasen]; const [x] = l.splice(von, 1); l.splice(nach, 0, x);
    ablaufSchreiben(l);
    zeige(`„${x.titel}“ an Stelle ${nach + 1}`, () => { if (e) { e.ablauf = alt; speichern(); } });
  }

  function feldSetzen(id: PlanMethode, feld: keyof MethodenPlan, wert: string) {
    if (!e) return;
    methodenFeld(e, id, feld, wert);
    speichern();
  }
  function hilfe(feld: 'taetigkeiten' | 'methoden', id: string) {
    if (!e) return;
    const eintrag = e;
    const m = feld === 'methoden' && PLANMETHODEN.find((x) => x.id === id);
    const alt = m && eintrag.methodenPlan?.[m.id];
    umschalten(e, feld, id);
    speichern();
    if (m && alt) zeige(methodeName(id) + ' mit Details entfernt', () => {
      if (!eintrag.methoden?.includes(id)) umschalten(eintrag, 'methoden', id);
      eintrag.methodenPlan ??= {};
      eintrag.methodenPlan[m.id] ??= alt;
      speichern();
    });
  }
  function formatUmschalten(id: string) {
    if (!e) return;
    e.formate = e.formate?.includes(id) ? e.formate.filter((x) => x !== id) : [...(e.formate ?? []), id];
    if (!e.formate.length) delete e.formate;
    speichern();
  }
  let eigeneMethode = $state('');
  function methodeEigen() { const t = eigeneMethode.trim(); if (t) { hilfe('methoden', t); eigeneMethode = ''; } }

  // „+ Mitmachen“ (P29, E229): Elemente aus „Interaktiver Unterricht“ per Id mit Phase; alte Kopien (lernstoff.fragen) bleiben sichtbar
  const dran = $derived(angehaengt(d.einstellungen, e, s));
  const phasenWahl = $derived(phasenNamen(e));
  let mitOffen = $state(false);
  let mitSuche = $state('');
  const vorschlag = $derived(vorschlagen(runden, kurs.fach, mitSuche).slice(0, 12));
  let neuEditor = $state<MitRunde | null>(null);
  let probe = $state<MitRunde | null>(null);
  function dazu(id: string) {
    if (!e) return;
    if (e.runden?.includes(id)) abhaengen(e, id); else anhaengen(e, id);
    speichern();
  }
  function weg(id: string) {
    if (!e) return;
    if (id.startsWith('alt:')) { const alt = e.fragen; delete e.fragen; speichern(); zeige('Fragen abgehängt', () => { if (e) { e.fragen = alt; speichern(); } }); return; }
    const ph = e.rundenPhase?.[id];
    abhaengen(e, id); speichern();
    zeige('Abgehängt', () => { if (e) { anhaengen(e, id, ph); speichern(); } });
  }
  function phase(id: string, p: string) { if (e) { phaseSetzen(e, id, p); speichern(); } }
  function neuFuerStunde(art: MitArt | 'quiz-wk') {
    mitOffen = false;
    neuEditor = art === 'quiz-wk' ? { ...neueRunde('quiz', neueId()), fach: kurs.fach } : neueFolge(art, neueId(), undefined, kurs.fach);
  }
  function neuFertig(r: MitRunde) {
    d.einstellungen.mitRunden = [r, ...(d.einstellungen.mitRunden ?? []).filter((x) => x.id !== r.id)];
    if (e) anhaengen(e, r.id);
    speichern();
    neuEditor = null;
    zeige(`„${r.titel}“ liegt in Interaktiver Unterricht und hängt an dieser Stunde.`);
  }
  const NEU: [MitArt | 'quiz-wk', string][] = [['quiz-wk', 'Quiz'], ['umfrage', 'Umfrage'], ['wortwolke', 'Wortwolke'], ['linie', 'Meinungslinie'], ['umfrage', 'Fragenfolge']];
  let weitereArt = $state('');

  // Eigener Ausfall (E115) wie bisher: ein Tipp setzt und nimmt zurück
  function ausfallUmschalten() {
    if (block.terminId) d.termine = d.termine.filter((t) => t.id !== block.terminId);
    else if (block.zustand === 'unterricht') {
      d.termine.push({ id: 'a' + Date.now().toString(36), datum: block.datum, beginn: block.beginn, ende: block.ende, titel: `Ausfall ${kurs.klasse}`, art: 'ausfall', kursIds: [kurs.id], unterrichtFrei: true });
      if (hatPlan(e)) setTimeout(() => nachruecken?.({ ...block, zustand: 'ausfall' }));
    }
    speichern();
  }
  let klausurOffen = $state(false);

  function leeren() {
    if (!e) return;
    const alt = planFelder(e);
    planSetzen(kurs, s, {});
    speichern();
    zeige('Stundenblatt geleert', () => { planSetzen(kurs, s, alt); speichern(); });
  }
  let parallelZiel = $state('');
  function inParallelKlasse() {
    const ziel = d.kurse.find((k) => k.id === parallelZiel);
    if (!ziel) return;
    const zp = semesterPlan(d, ziel, aktuellesHalbjahr(d, block.datum), heute).bloecke;
    const vorher = Object.fromEntries(Object.entries(ziel.lernstoff).map(([k, v]) => [k, JSON.parse(JSON.stringify(v))]));
    const r = inParallel(kurs, block, ziel, zp);
    if (!r.ok) { zeige(r.grund); return; }
    if (!kurs.parallel) kurs.parallel = ziel.id;
    speichern();
    zeige(`In ${ziel.name} am ${datumWt(r.schluessel)}${r.ueberschrieben ? ' (dort ersetzt)' : ''}`, () => { ziel.lernstoff = vorher; speichern(); });
  }
  $effect.pre(() => { if (!parallelZiel) parallelZiel = kurs.parallel && parallele.some((k) => k.id === kurs.parallel) ? kurs.parallel : parallele[0]?.id ?? ''; });
  function reiheMerken() {
    if (!block.reihe) return;
    const g = reiheSichern(d, kurs, block.reihe.id, heute, neueId());
    if (!g) return;
    d.einstellungen.meineReihen = [g, ...(d.einstellungen.meineReihen ?? [])];
    speichern();
    zeige(`„${g.titel}“ liegt in Meine Reihen (${g.bloecke} Blöcke)`, () => { d.einstellungen.meineReihen = d.einstellungen.meineReihen!.filter((x) => x.id !== g.id); speichern(); });
  }
  const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  function drucken() {
    if (!e) return;
    const zeilen = phasen.map((p) => `<tr><td>${esc(p.titel)}</td><td style="text-align:right">${p.min}′</td></tr>`).join('');
    const methodendruck = PLANMETHODEN.map((m) => {
      const plan = e.methodenPlan?.[m.id];
      if (!plan) return '';
      const zeilen = [plan.groesse && 'Gruppengröße · ' + plan.groesse, plan.auftrag, plan.liste, plan.material && 'Material · ' + plan.material];
      return '<div class="l">' + esc(methodeName(m.id)) + '</div><p style="white-space:pre-wrap">' + esc(zeilen.filter(Boolean).join('\n')) + '</p>';
    }).join('');
    const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Stundenblatt</title><style>body{font:13px/1.45 Inter,Segoe UI,sans-serif;margin:18mm;color:#1d2125}h1{font-size:20px;margin:0}p{margin:4px 0 12px}.l{color:#5f6468;font-size:11px;margin-top:14px}table{width:100%;border-collapse:collapse}td{padding:6px 4px;border-bottom:1px solid #ece9e2}@page{size:A4;margin:0}</style></head><body>
<div class="l">${esc(kurs.name)} · ${datumWt(block.datum)} · ${block.beginn}–${block.ende}${block.reihe ? ` · ${esc(reiheText(block))}` : ''}</div><h1>${esc(e.text || 'ohne Thema')}</h1>
${e.ziel ? `<div class="l">Ziel</div><p>${esc(e.ziel)}</p>` : ''}${zeilen ? `<div class="l">Ablauf · ${gesamt} von ${laenge} Minuten</div><table>${zeilen}</table>` : ''}
${e.methoden?.length ? `<div class="l">Methoden</div><p>${esc(e.methoden.map(methodeName).join(', '))}</p>` : ''}${methodendruck}${e.tafel ? `<div class="l">An der Tafel</div><p>${esc(e.tafel)}</p>` : ''}
${e.hausaufgabe ? `<div class="l">Hausaufgabe</div><p>${esc(e.hausaufgabe)}</p>` : ''}</body></html>`;
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    f.srcdoc = html;
    f.onload = () => { f.contentWindow?.focus(); f.contentWindow?.print(); setTimeout(() => f.remove(), 60_000); };
    document.body.append(f);
  }
</script>

{#if neuEditor}
  <div class="neuhuelle" role="dialog" aria-modal="true" aria-label="Neu für diese Stunde">
    {#if neuEditor.art === 'quiz'}<RundeEditor runde={neuEditor} fertig={neuFertig} abbrechen={() => (neuEditor = null)} />
    {:else}<FolgeEditor runde={neuEditor} fertig={neuFertig} abbrechen={() => (neuEditor = null)} />{/if}
  </div>
{/if}
{#if probe}<Probelauf runde={probe} schliessen={() => (probe = null)} />{/if}
<div class="blatt" aria-label="Stundenblatt">
  <div class="kopf">
    <div class="raum">
      <div class="klein leise">Stundenblatt · {datumWt(block.datum)} · {block.beginn}–{block.ende}{kurs.raum ? ` · Raum ${kurs.raum}` : ''}</div>
      <div class="klein leise">{kurs.name}{reiheText(block) ? ` · ${reiheText(block)}` : ''}</div>
    </div>
    <button class="zu" onclick={onzu} aria-label="Stundenblatt schließen">×</button>
  </div>

  {#if block.zustand === 'ausfall'}
    <div class="hinweis warn">
      <b>Fällt aus</b>{block.grund ? ` · ${block.grund}` : ''}
      {#if hatPlan(e) && nachruecken}<button class="pille" onclick={() => nachruecken(block)}>Planung nachrücken …</button>{/if}
      {#if block.terminId}<button class="pille" onclick={ausfallUmschalten}>Ausfall zurücknehmen</button>{/if}
    </div>
  {/if}
  {#if pruefung}
    <div class="hinweis ka"><b>{pruefung.name}</b>{pruefung.minuten ? ` · ${pruefung.minuten} Minuten` : ''} · {block.beginn}–{block.ende} <a class="klein" href="/planung/{kurs.id}?ansicht=klausuren">Klausur-Karte ›</a></div>
  {/if}

  {#if e}
    <input class="eingabe thema" placeholder={block.reihe ? `Thema (sonst „${block.reihe.titel}“)` : 'Thema der Stunde'} bind:value={e.text} oninput={speichern} aria-label="Thema" />
    <details class="abschnitt methoden">
      <summary><span>Methode</span><span class="wert">{e.methoden?.length ? e.methoden.map(methodeName).join(', ') : 'auswählen · optional'}</span></summary>
      <div class="inhalt">
        <div class="chips">
          {#each PLANMETHODEN as m}
            <button class="pille" aria-pressed={!!e.methoden?.includes(m.id)} onclick={() => hilfe('methoden', m.id)}>{methodeName(m.id)}</button>
          {/each}
        </div>
        {#each PLANMETHODEN as m (m.id)}
          {#if e.methoden?.includes(m.id)}
            {@const plan = e.methodenPlan?.[m.id]}
            {@const zeilen = (plan?.liste ?? '').split('\n').filter((x) => x.trim())}
            <details class="mplan">
              <summary>{methodeName(m.id)} · {zeilen.length ? zeilen.length + ' ' + m.feld : 'Details ergänzen'}</summary>
              <div class="inhalt">
                <label class="feld"><span>{m.feld} · eine Zeile pro Eintrag{m.id === 'stationen' ? ', * für Wahlstation' : ''}</span>
                  <textarea rows="4" class="eingabe" value={plan?.liste ?? ''} placeholder={m.beispiel} oninput={(ev) => feldSetzen(m.id, 'liste', ev.currentTarget.value)}></textarea></label>
                {#if !zeilen.length}
                  <button class="pille vorschlag" onclick={() => feldSetzen(m.id, 'liste', m.beispiel)}>{m.id === 'rollen' ? 'Vier Standardrollen einsetzen' : 'Beispiel einsetzen'}</button>
                {:else if m.id === 'stationen'}
                  {@const wahl = zeilen.filter((x) => /(?:\*|\(wahl\))\s*$/i.test(x)).length}
                  <span class="klein leise">{zeilen.length - wahl} Pflicht · {wahl} Wahl</span>
                {/if}
                <label class="feld"><span>Arbeitsauftrag</span><textarea rows="2" class="eingabe" value={plan?.auftrag ?? ''} oninput={(ev) => feldSetzen(m.id, 'auftrag', ev.currentTarget.value)}></textarea></label>
                <label class="feld"><span>Material oder Link</span><input class="eingabe" value={plan?.material ?? ''} oninput={(ev) => feldSetzen(m.id, 'material', ev.currentTarget.value)} /></label>
                <label class="feld"><span>Gruppengröße</span><input class="eingabe" placeholder="z. B. 3–4" value={plan?.groesse ?? ''} oninput={(ev) => feldSetzen(m.id, 'groesse', ev.currentTarget.value)} /></label>
              </div>
            </details>
          {/if}
        {/each}
        <details>
          <summary>Weitere Methoden und Arbeitstechniken</summary>
          <div class="chips">{#each METHODEN.filter((m) => !PLANMETHODEN.some((p) => p.id === m.id)) as m}<button class="pille" aria-pressed={!!e.methoden?.includes(m.id)} onclick={() => hilfe('methoden', m.id)} title={m.kurz}>{m.name}</button>{/each}
          {#each (e.methoden ?? []).filter((m) => !METHODEN.some((x) => x.id === m)) as m}<button class="pille" aria-pressed="true" onclick={() => hilfe('methoden', m)}>{m}</button>{/each}
          <input class="eingabe eigen" placeholder="Eigene Methode" bind:value={eigeneMethode} onkeydown={(ev) => ev.key === 'Enter' && methodeEigen()} onblur={methodeEigen} /></div>
        </details>
      </div>
    </details>

    <label class="feld"><span>Ziel der Stunde</span>
      <textarea class="eingabe" rows="2" bind:value={e.ziel} oninput={speichern} placeholder="Die Schüler können am Ende …"></textarea></label>

    {#if stoffDerStunde(kurs, e).length}
      <div class="chips">{#each stoffDerStunde(kurs, e) as x (x.id)}<span class="chip ka" title="Klausurstoff">{x.bereich === 'ueber' ? 'Ü' : LEVEL[x.level]} · {x.text}</span>{/each}</div>
    {/if}

    <section>
      <h3><span>Ablauf</span><span class:warn={gesamt > laenge} class="leise">{gesamt ? `${gesamt} von ${laenge} Minuten` : `${laenge} Minuten`}</span></h3>
      {#if phasen.length}
        <div class="balken" aria-hidden="true">{#each phasen as p, i}<i style:flex={p.min} style:background={FARBEN[i % 4]}></i>{/each}{#if gesamt < laenge}<i style:flex={laenge - gesamt} class="rest"></i>{/if}</div>
        <ol class="phasen">
          {#each phasen as p, i (i)}
            <li data-phase={i} class:ziel={zieht !== null && ueber === i && zieht !== i} class:gezogen={zieht === i}>
              <span class="griff" role="presentation" title="Ziehen ordnet um" onpointerdown={(ev) => griffRunter(ev, i)} onpointermove={griffBewegen} onpointerup={griffHoch} onpointercancel={() => { zieht = null; ueber = null; }}>⋮⋮</span>
              <input class="eingabe" value={p.titel} onchange={(ev) => phaseAendern(i, { titel: ev.currentTarget.value })} aria-label="Phase {i + 1}" />
              <input class="eingabe min zahl" type="number" min="1" max="240" value={p.min} onchange={(ev) => phaseAendern(i, { min: Number(ev.currentTarget.value) || p.min })} aria-label="Minuten Phase {i + 1}" />
              <span class="mini">
                <button class="ico mini" onclick={() => phaseSchieben(i, -1)} disabled={i === 0} aria-label="Phase nach oben">↑</button>
                <button class="ico mini" onclick={() => phaseSchieben(i, 1)} disabled={i === phasen.length - 1} aria-label="Phase nach unten">↓</button>
                <button class="ico mini" onclick={() => phaseWeg(i)} aria-label="Phase entfernen">×</button>
              </span>
            </li>
          {/each}
        </ol>
      {:else}
        <p class="klein leise">Noch kein Ablauf. Er läuft später in der Live-Stunde mit.</p>
      {/if}
      <div class="chips">
        <button class="knopf leise klein" onclick={phaseNeu}>+ Phase</button>
        {#if !phasen.length}<button class="knopf leise klein" onclick={vorlage}>Einstieg · Erarbeitung · Sicherung</button>{/if}
      </div>
    </section>

    {#if formate.length}
      <details class="abschnitt">
        <summary><span>Fähigkeit</span><span class="wert">{formate.filter((f) => e.formate?.includes(f.id)).map((f) => f.name).join(', ') || (reihenziele.length ? 'Reihe · ' + reihenziele.map((f) => f.name).join(', ') : 'keine')}</span></summary>
        {#if reihenziele.length}<p class="klein leise">Ziele der Reihe · {reihenziele.map((f) => f.name).join(' · ')}</p>{/if}
        <div class="inhalt chips">{#each formate as f}<button class="pille" aria-pressed={!!e.formate?.includes(f.id)} onclick={() => formatUmschalten(f.id)}>{f.name}</button>{/each}</div>
      </details>
    {/if}


    {#if ablageAn}
      <details class="abschnitt">
        <summary><span>Material</span><span class="wert">{mat.stunde.length + mat.reihe.length ? `${mat.stunde.length + mat.reihe.length} Dateien oder Links` : 'nichts'}</span></summary>
        <div class="inhalt"><MaterialListe {kurs} eintraege={[...mat.stunde, ...mat.reihe]} ziel={{ ort: 'stunde', datum: s }} leer="Noch kein Material. Neues hängt an dieser Stunde." /></div>
      </details>
    {/if}
    <details class="abschnitt">
      <summary><span>An der Tafel</span><span class="wert">{e.tafel || 'keine Aufgabe'}</span></summary>
      <div class="inhalt"><input class="eingabe" bind:value={e.tafel} oninput={speichern} placeholder="z. B. Lest Text 2 und markiert die Kernaussagen." aria-label="Aufgabe an der Tafel" />
        <p class="klein leise">Erscheint in der Live-Stunde groß an der Tafel.</p></div>
    </details>
    {#if interaktivAn}
      <details class="abschnitt" open={mitOffen || undefined}>
        <summary><span>Mitmachen</span><span class="wert">{dran.length ? dran.map((x) => x.r.titel).join(', ') : 'nichts angehängt'}</span></summary>
        <div class="inhalt">
        {#if dran.length}
          <ul class="mitliste" aria-label="Mitmachen in dieser Stunde">
            {#each dran as x (x.r.id)}
              <li>
                <span class="typ">{elementArt(x.r)}</span>
                <span class="raum"><b>{x.r.titel}</b><span class="klein leise"> · {rundeKurz(x.r)}</span></span>
                {#if !x.alt && phasenWahl.length}
                  <select class="eingabe wahl ph" value={x.phase ?? ''} onchange={(ev) => phase(x.r.id, ev.currentTarget.value)} aria-label="Phase für {x.r.titel}">
                    <option value="">ohne Phase</option>{#each phasenWahl as p}<option value={p}>{p}</option>{/each}
                  </select>
                {:else if x.phase}<span class="klein leise">{x.phase}</span>{/if}
                {#if x.r.art !== 'lesen' && !rundeFehlt(x.r)}<button class="chip" onclick={() => (probe = x.r)} data-test="ausprobieren">Ausprobieren</button>{/if}
                <button class="los" onclick={() => weg(x.r.id)} aria-label="{x.r.titel} abhängen">×</button>
              </li>
            {/each}
          </ul>
        {/if}
        <div class="chips mitknopf">
          <button class="knopf leise klein" aria-expanded={mitOffen} onclick={() => (mitOffen = !mitOffen)}>+ Mitmachen</button>
          <a class="klein" href="/planung?reiter=interaktiv">Interaktiver Unterricht ›</a>
        </div>
        {#if mitOffen}
          <div class="mitwahl karte" role="dialog" aria-label="Mitmachen anhängen">
            <input class="eingabe" type="search" placeholder="Suchen" bind:value={mitSuche} aria-label="Mitmach-Element suchen" />
            <div class="wliste">
              {#each vorschlag as r (r.id)}
                {@const ist = !!e.runden?.includes(r.id)}
                <button class="wzeile" aria-pressed={ist} onclick={() => dazu(r.id)}><span class="typ">{elementArt(r)}</span><span class="raum">{r.titel}</span><span class="klein leise">{ist ? 'angehängt ✓' : r.fach === kurs.fach ? kurs.fach : ''}</span></button>
              {:else}<p class="klein leise">{runden.length ? 'Nichts gefunden.' : 'Noch nichts vorbereitet.'}</p>{/each}
            </div>
            <span class="klein leise">Neu für diese Stunde</span>
            <div class="chips">
              {#each NEU as [a, t] (t)}<button class="chip" onclick={() => neuFuerStunde(a)}>{t}</button>{/each}
              <select class="eingabe wahl" bind:value={weitereArt} onchange={() => { if (weitereArt) neuFuerStunde(weitereArt as MitArt); weitereArt = ''; }} aria-label="Weitere Art">
                <option value="">weitere Arten …</option>{#each MIT_ARTEN.filter((x) => x.art !== 'lesen' && x.art !== 'einsatz') as x (x.art)}<option value={x.art}>{x.name}</option>{/each}
              </select>
            </div>
          </div>
        {/if}
        </div>
      </details>
    {/if}

    <details class="abschnitt">
      <summary><span>Hausaufgabe</span><span class="wert">{e.hausaufgabe || 'keine'}</span></summary>
      <div class="inhalt"><input class="eingabe" bind:value={e.hausaufgabe} oninput={speichern} placeholder="z. B. Workbook S. 64" aria-label="Hausaufgabe" /></div>
    </details>

    {#if klausurOffen}
      <KlausurTermin {d} {kurs} {bloecke} {heute} datum={block.datum} onfertig={() => (klausurOffen = false)} />
    {/if}
    <div class="aktionen">
      {#if block.zustand === 'unterricht' && !block.klausur && block.datum > heute && !block.leistungen.length}<button class="knopf leise klein" onclick={() => (klausurOffen = !klausurOffen)}>+ Klausur an diesem Tag</button>{/if}
      {#if block.zustand === 'unterricht' && !block.terminId}<button class="knopf leise klein" onclick={ausfallUmschalten} title="z. B. Prüfung, Fortbildung">fällt aus</button>{/if}
      {#if block.reihe}<button class="knopf leise klein" onclick={reiheMerken} title="Die ganze Reihe mit allen Stundenblättern für später oder eine andere Klasse">Reihe in Meine Reihen</button>{/if}
      <button class="knopf leise klein" onclick={drucken}>Drucken</button>
      {#if hatPlan(e)}<button class="knopf leise klein" onclick={leeren}>Leeren</button>{/if}
    </div>
    {#if parallele.length && block.reihe}
      <div class="parallel klein">
        <span class="leise">In die Parallelklasse</span>
        <select class="eingabe wahl" bind:value={parallelZiel} aria-label="Parallelklasse">{#each parallele as k (k.id)}<option value={k.id}>{k.name}</option>{/each}</select>
        <button class="knopf leise klein" onclick={inParallelKlasse} title="Gleiche Reihe, gleicher Block der Reihe">übertragen</button>
      </div>
    {/if}
    <p class="klein leise">Wird beim Tippen gespeichert.</p>
  {/if}
</div>

<style>
  .blatt { display: flex; flex-direction: column; gap: 14px; }
  .kopf { display: flex; align-items: flex-start; gap: 12px; }
  .zu { width: 40px; height: 40px; border-radius: var(--leo-r-m); border: 1px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-leise); font-size: 20px; cursor: pointer; flex: none; }
  .thema { font-size: 19px; font-weight: 650; min-height: 48px; }
  section { display: flex; flex-direction: column; gap: 8px; }
  h3 { margin: 0; font-size: 13px; font-weight: 650; color: var(--leo-leise); display: flex; justify-content: space-between; gap: 12px; }
  .warn { color: var(--leo-warnung); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .chip.ka { background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .hinweis { padding: 10px 14px; border-radius: var(--leo-r-m); display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
  .hinweis.warn { background: var(--leo-stern-hell); color: var(--leo-stern-text); }
  .hinweis.ka { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .hinweis.ka a { color: var(--leo-auf-akzent); text-decoration: underline; }
  .balken { display: flex; height: 12px; border-radius: 6px; overflow: hidden; gap: 2px; }
  .balken i { display: block; min-width: 4px; }
  .balken .rest { background: repeating-linear-gradient(135deg, var(--leo-linie-fein) 0 5px, transparent 5px 10px); }
  .phasen { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  .phasen li { display: grid; grid-template-columns: 18px 1fr 64px auto; gap: 8px; align-items: center; padding: 5px 0; border-top: 1px solid var(--leo-linie-fein); }
  .phasen li.ziel { background: var(--leo-flaeche-leise); }
  .griff { color: var(--leo-leise); cursor: grab; letter-spacing: -2px; user-select: none; touch-action: none; min-width: 18px; min-height: 32px; display: flex; align-items: center; justify-content: center; }
  .phasen li.gezogen { opacity: .6; }
  @media (pointer: coarse) { .phasen li { grid-template-columns: 32px 1fr 72px auto; } .griff { min-height: var(--leo-ziel-touch); } }
  .min { text-align: right; }
  .mini { display: inline-flex; gap: 0; align-items: center; }
  .ico { width: 30px; height: 36px; border: 0; background: none; color: var(--leo-leise); font-size: 16px; cursor: pointer; border-radius: var(--leo-r-m); }
  .ico:hover:not(:disabled) { background: var(--leo-flaeche-leise); color: var(--leo-text); }
  .ico:disabled { opacity: .3; cursor: default; }
  .mplan { background: var(--leo-flaeche-leise); border-radius: var(--leo-r-m); padding: 0 12px; }
  .vorschlag { align-self: flex-start; }
  .abschnitt { border-top: 1px solid var(--leo-linie-fein); }
  .abschnitt:last-of-type { border-bottom: 1px solid var(--leo-linie-fein); }
  .abschnitt summary { list-style: none; display: flex !important; gap: 12px; align-items: center; min-height: 44px; cursor: pointer; font-weight: 600; font-size: 14px; }
  .abschnitt summary::-webkit-details-marker { display: none; }
  .abschnitt summary::after { content: '›'; margin-left: auto; flex: none; color: var(--leo-leise); transition: transform .15s; }
  .abschnitt[open] > summary::after, .abschnitt details[open] > summary::after { transform: rotate(90deg); }
  .abschnitt summary > span:first-child { flex: none; width: 110px; }
  .abschnitt .wert { flex: 1; color: var(--leo-leise); font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
  .abschnitt .inhalt { display: flex; flex-direction: column; gap: 8px; padding: 0 0 14px; }
  .eigen { max-width: 200px; }
  .los { background: none; border: 0; color: inherit; cursor: pointer; font: inherit; padding: 0 2px; min-height: 28px; }
  .wahl { max-width: 260px; min-height: 36px; }
  .mitliste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  .mitliste li { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 6px 8px; border-radius: var(--leo-r-m); background: var(--leo-akzent-hell); }
  .mitliste .raum { flex: 1; min-width: 140px; }
  .ph { max-width: 150px; }
  .typ { flex: none; font-size: 12px; font-weight: 700; padding: 2px 8px; border-radius: var(--leo-r-pill); background: var(--leo-karte); color: var(--leo-akzent); border: 1px solid var(--leo-linie); }
  .mitwahl { display: flex; flex-direction: column; gap: 8px; padding: 12px; box-shadow: var(--leo-schatten-pop); }
  .wliste { display: flex; flex-direction: column; max-height: 260px; overflow: auto; }
  .wzeile { display: flex; gap: 8px; align-items: center; text-align: left; font: inherit; color: inherit; background: none; border: 0; border-bottom: 1px solid var(--leo-linie-fein); padding: 8px 4px; min-height: 44px; cursor: pointer; }
  .wzeile[aria-pressed='true'] { background: var(--leo-akzent-hell); }
  .wzeile .raum { flex: 1; min-width: 0; }
  .neuhuelle { position: fixed; inset: 0; z-index: 60; background: var(--leo-papier); overflow: auto; padding: 16px; }
  .aktionen { display: flex; flex-wrap: wrap; gap: 8px; border-top: 1px solid var(--leo-linie-fein); padding-top: 12px; }
  .parallel { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
</style>
