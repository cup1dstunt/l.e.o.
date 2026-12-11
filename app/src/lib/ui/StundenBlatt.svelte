<script lang="ts">
  // Stundenblatt (P28, E224): alles für eine Stunde an einer Stelle statt der Pillen „Wie?“, „Material“, „+ Klausur“.
  // Thema, Ziel, Tätigkeiten/Formate/Methoden, Ablauf mit Minuten (zählt gegen die Stundenlänge), was in der Live-Stunde
  // bereitliegt (Material, Tafel-Aufgabe, Quiz und Fragen aus der Sammlung), Hausaufgabe. Alles wird beim Tippen gespeichert.
  import type { Daten, Kurs, Lernstoff, MitVorlage } from '$lib/typen';
  import { semesterPlan, aktuellesHalbjahr, reiheText, type PlanBlock } from '$lib/semester';
  import { speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { istAn } from '$lib/module';
  import { datumWt, minuten } from '$lib/hilfen';
  import { ablaufLesen, summe, type Phase } from '$lib/ablauf';
  import { TAETIGKEITEN, METHODEN, taetigkeitName, methodeName, umschalten } from '$lib/planungshilfe';
  import { formateFuer } from '$lib/klausurplan';
  import { stoffDerStunde } from '$lib/klausurstoff';
  import { LEVEL } from '$lib/kannliste';
  import { materialFuer } from '$lib/material';
  import { artName } from '$lib/mitmachen';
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
  const mat = $derived(ablageAn ? materialFuer(d.material, kurs.id, s, block.reihe?.id) : { stunde: [], reihe: [] });
  const runden = $derived(d.einstellungen.mitRunden ?? []);
  const vorlagen = $derived(d.einstellungen.mitVorlagen ?? []);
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

  function hilfe(feld: 'taetigkeiten' | 'methoden', id: string) { if (e) { umschalten(e, feld, id); speichern(); } }
  function formatUmschalten(id: string) {
    if (!e) return;
    e.formate = e.formate?.includes(id) ? e.formate.filter((x) => x !== id) : [...(e.formate ?? []), id];
    if (!e.formate.length) delete e.formate;
    speichern();
  }
  let eigeneMethode = $state('');
  function methodeEigen() { const t = eigeneMethode.trim(); if (t) { hilfe('methoden', t); eigeneMethode = ''; } }

  // Sammlung anhängen: Quiz-Wettkämpfe/Leserennen per id, Fragen als Kopie
  function rundeDazu(id: string) { if (!e || !id) return; e.runden = [...new Set([...(e.runden ?? []), id])]; speichern(); }
  function rundeWeg(id: string) { if (!e) return; e.runden = e.runden?.filter((x) => x !== id); if (!e.runden?.length) delete e.runden; speichern(); }
  function frageDazu(i: string) { const v = vorlagen[Number(i)]; if (!e || !v) return; e.fragen = [...(e.fragen ?? []), JSON.parse(JSON.stringify(v)) as MitVorlage]; speichern(); }
  function frageWeg(i: number) { if (!e) return; e.fragen = e.fragen?.filter((_, j) => j !== i); if (!e.fragen?.length) delete e.fragen; speichern(); }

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
    const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>Stundenblatt</title><style>body{font:13px/1.45 Inter,Segoe UI,sans-serif;margin:18mm;color:#1d2125}h1{font-size:20px;margin:0}p{margin:4px 0 12px}.l{color:#5f6468;font-size:11px;margin-top:14px}table{width:100%;border-collapse:collapse}td{padding:6px 4px;border-bottom:1px solid #ece9e2}@page{size:A4;margin:0}</style></head><body>
<div class="l">${esc(kurs.name)} · ${datumWt(block.datum)} · ${block.beginn}–${block.ende}${block.reihe ? ` · ${esc(reiheText(block))}` : ''}</div><h1>${esc(e.text || 'ohne Thema')}</h1>
${e.ziel ? `<div class="l">Ziel</div><p>${esc(e.ziel)}</p>` : ''}${zeilen ? `<div class="l">Ablauf · ${gesamt} von ${laenge} Minuten</div><table>${zeilen}</table>` : ''}
${e.methoden?.length ? `<div class="l">Methoden</div><p>${esc(e.methoden.map(methodeName).join(', '))}</p>` : ''}${e.tafel ? `<div class="l">An der Tafel</div><p>${esc(e.tafel)}</p>` : ''}
${e.hausaufgabe ? `<div class="l">Hausaufgabe</div><p>${esc(e.hausaufgabe)}</p>` : ''}</body></html>`;
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    f.srcdoc = html;
    f.onload = () => { f.contentWindow?.focus(); f.contentWindow?.print(); setTimeout(() => f.remove(), 60_000); };
    document.body.append(f);
  }
</script>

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

    <label class="feld"><span>Ziel der Stunde</span>
      <textarea class="eingabe" rows="2" bind:value={e.ziel} oninput={speichern} placeholder="Die Schüler können am Ende …"></textarea></label>

    {#if stoffDerStunde(kurs, e).length}
      <div class="chips">{#each stoffDerStunde(kurs, e) as x (x.id)}<span class="chip ka" title="Klausurstoff">{x.bereich === 'ueber' ? 'Ü' : LEVEL[x.level]} · {x.text}</span>{/each}</div>
    {/if}

    <section>
      <h3>Was tun die Schüler vor allem?</h3>
      <div class="chips">{#each TAETIGKEITEN as t}<button class="pille" aria-pressed={!!e.taetigkeiten?.includes(t.id)} onclick={() => hilfe('taetigkeiten', t.id)} title="{t.frage} {t.beispiele}">{t.name}</button>{/each}</div>
      {#if formate.length}
        <div class="chips">{#each formate as f}<button class="pille" aria-pressed={!!e.formate?.includes(f.id)} onclick={() => formatUmschalten(f.id)}>{f.name}</button>{/each}</div>
      {/if}
    </section>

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
                <button class="knopf leise mini" onclick={() => phaseSchieben(i, -1)} disabled={i === 0} aria-label="Phase nach oben">↑</button>
                <button class="knopf leise mini" onclick={() => phaseSchieben(i, 1)} disabled={i === phasen.length - 1} aria-label="Phase nach unten">↓</button>
                <button class="knopf leise mini" onclick={() => phaseWeg(i)} aria-label="Phase entfernen">×</button>
              </span>
            </li>
          {/each}
        </ol>
      {:else}
        <p class="klein leise">Noch kein Ablauf. Steht hier etwas, läuft er in der Live-Stunde als Leiste mit, jede Phase auch mit Timer an der Tafel.</p>
      {/if}
      <div class="chips">
        <button class="knopf leise klein" onclick={phaseNeu}>+ Phase</button>
        {#if !phasen.length}<button class="knopf leise klein" onclick={vorlage}>Einstieg · Erarbeitung · Sicherung</button>{/if}
      </div>
    </section>

    <section>
      <h3><span>Methode</span>{#if e.methoden?.length}<span class="leise">{e.methoden.map(methodeName).join(', ')}</span>{/if}</h3>
      <details class="methoden">
        <summary class="klein">{e.methoden?.length ? 'ändern' : 'Methode oder Arbeitstechnik wählen'}</summary>
        <div class="chips">{#each METHODEN as m}<button class="pille" aria-pressed={!!e.methoden?.includes(m.id)} onclick={() => hilfe('methoden', m.id)} title={m.kurz}>{m.name}</button>{/each}
          {#each (e.methoden ?? []).filter((m) => !METHODEN.some((x) => x.id === m)) as m}<button class="pille" aria-pressed="true" onclick={() => hilfe('methoden', m)}>{m}</button>{/each}
          <input class="eingabe eigen" placeholder="Eigene Methode" bind:value={eigeneMethode} onkeydown={(ev) => ev.key === 'Enter' && methodeEigen()} onblur={methodeEigen} /></div>
      </details>
      {#if e.methoden?.length}<p class="klein leise">Gruppenpuzzle, Placemat, Lerntempoduett und Stationen sind in der Live-Stunde unter „Methode“ gleich gewählt.</p>{/if}
    </section>

    <section>
      <h3><span>Für die Stunde bereit</span><span class="leise">startet in der Live-Stunde</span></h3>
      {#if ablageAn}<MaterialListe {kurs} eintraege={[...mat.stunde, ...mat.reihe]} ziel={{ ort: 'stunde', datum: s }} leer="Noch kein Material. Neues hängt an dieser Stunde." />{/if}
      <label class="feld"><span>An der Tafel (Aufgabe groß zeigen)</span><input class="eingabe" bind:value={e.tafel} oninput={speichern} placeholder="z. B. Lest Text 2 und markiert die Kernaussagen." /></label>
      {#if interaktivAn}
        <div class="anh">
          {#each e.runden ?? [] as id (id)}
            {@const r = runden.find((x) => x.id === id)}
            <span class="chip bereit">{r ? `${r.art === 'quiz' ? 'Quiz' : 'Leserennen'} · ${r.titel}` : 'entfernt'}<button class="los" onclick={() => rundeWeg(id)} aria-label="abhängen">×</button></span>
          {/each}
          {#each e.fragen ?? [] as f, i}
            <span class="chip bereit">{artName(f.art)} · {f.text.slice(0, 40)}<button class="los" onclick={() => frageWeg(i)} aria-label="abhängen">×</button></span>
          {/each}
        </div>
        <div class="chips">
          {#if runden.length}
            <select class="eingabe wahl" value="" onchange={(ev) => { rundeDazu(ev.currentTarget.value); ev.currentTarget.value = ''; }} aria-label="Quiz oder Leserennen anhängen">
              <option value="">+ Quiz oder Leserennen …</option>
              {#each runden as r (r.id)}<option value={r.id}>{r.art === 'quiz' ? 'Quiz' : 'Lesen'} · {r.titel}</option>{/each}
            </select>
          {/if}
          {#if vorlagen.length}
            <select class="eingabe wahl" value="" onchange={(ev) => { frageDazu(ev.currentTarget.value); ev.currentTarget.value = ''; }} aria-label="Gemerkte Frage anhängen">
              <option value="">+ gemerkte Frage …</option>
              {#each vorlagen as v, i}<option value={String(i)}>{artName(v.art)} · {v.text.slice(0, 60)}</option>{/each}
            </select>
          {/if}
          <a class="klein" href="/planung?reiter=sammlung">Sammlung ›</a>
        </div>
      {/if}
    </section>

    <label class="feld"><span>Hausaufgabe</span><input class="eingabe" bind:value={e.hausaufgabe} oninput={speichern} placeholder="z. B. Workbook S. 64" /></label>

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
  .phasen li { display: grid; grid-template-columns: 18px 1fr 72px auto; gap: 8px; align-items: center; padding: 5px 0; border-top: 1px solid var(--leo-linie-fein); }
  .phasen li.ziel { background: var(--leo-flaeche-leise); }
  .griff { color: var(--leo-leise); cursor: grab; letter-spacing: -2px; user-select: none; touch-action: none; min-width: 18px; min-height: 32px; display: flex; align-items: center; justify-content: center; }
  .phasen li.gezogen { opacity: .6; }
  @media (pointer: coarse) { .phasen li { grid-template-columns: 32px 1fr 72px auto; } .griff { min-height: var(--leo-ziel-touch); } }
  .min { text-align: right; }
  .mini { display: inline-flex; gap: 2px; }
  .methoden summary { color: var(--leo-akzent); font-weight: 600; cursor: pointer; min-height: 32px; display: flex; align-items: center; }
  .eigen { max-width: 200px; }
  .anh { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip.bereit { background: var(--leo-akzent-hell); color: var(--leo-akzent); font-weight: 600; display: inline-flex; align-items: center; gap: 4px; }
  .los { background: none; border: 0; color: inherit; cursor: pointer; font: inherit; padding: 0 2px; min-height: 28px; }
  .wahl { max-width: 260px; min-height: 36px; }
  .aktionen { display: flex; flex-wrap: wrap; gap: 8px; border-top: 1px solid var(--leo-linie-fein); padding-top: 12px; }
  .parallel { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
</style>
