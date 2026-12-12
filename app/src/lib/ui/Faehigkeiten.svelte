<script lang="ts">
  // Fähigkeiten (E237, vorher „Formate“ E169): Was die Klasse üben soll, legt jede Lehrkraft selbst fest (Name und Kurzbeschreibung,
  // keine Vorgaben). Zuordnung per Ziehen auf einen Block im Zeitstrahl oder Antippen. Darunter der Stand je Fähigkeit.
  import type { Daten, Kurs } from '$lib/typen';
  import { formateFuer, formatStaende, formatHinweis, beispieleFuer } from '$lib/klausurplan';
  import { speichern, zeige } from '$lib/speicher.svelte';
  import { datumKurz } from '$lib/hilfen';
  import { fz, farbeVon } from '$lib/faehigkeitenzug.svelte';

  let { d, kurs, heute }: { d: Daten; kurs: Kurs; heute: string } = $props();
  const formate = $derived(formateFuer(d.einstellungen.formate, kurs.fach));
  const staende = $derived(formatStaende(formate, kurs, heute));
  const beispiele = $derived(beispieleFuer(kurs.fach, formate));
  let neu = $state('');
  let beschr = $state('');
  let offen = $state(false);
  let stand = $state(false);

  function anlegen(name: string, b = '') {
    const n = name.trim();
    if (!n || formate.some((f) => f.name.toLowerCase() === n.toLowerCase())) return;
    d.einstellungen.formate = [...(d.einstellungen.formate ?? []), { id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: n, fach: kurs.fach.trim(), ...(b.trim() ? { beschreibung: b.trim() } : {}) }];
    neu = ''; beschr = '';
    speichern();
  }
  function geprueft(id: string) {
    kurs.formatGeprueft ??= {};
    if (kurs.formatGeprueft[id]) delete kurs.formatGeprueft[id];
    else kurs.formatGeprueft[id] = heute;
    speichern();
  }
  function entfernen(id: string) {
    d.einstellungen.formate = (d.einstellungen.formate ?? []).filter((f) => f.id !== id);
    speichern();
  }
  function beschreiben(id: string, text: string) {
    const f = d.einstellungen.formate?.find((x) => x.id === id);
    if (!f) return;
    if (text.trim()) f.beschreibung = text.trim(); else delete f.beschreibung;
    speichern();
  }
  const anzahl = (id: string) => Object.values(kurs.lernstoff).filter((e) => e.formate?.includes(id)).length;

  // Ziehen: Zeiger statt HTML-Ziehen, damit es auch auf dem iPad geht. Loslassen auf einem Block (data-fkblock) legt die Fähigkeit dorthin.
  function zuordnen(schluessel: string, id: string) {
    const e = (kurs.lernstoff[schluessel] ??= { text: '', hausaufgabe: '' });
    if (e.formate?.includes(id)) return;
    e.formate = [...(e.formate ?? []), id];
    speichern();
    const f = formate.find((x) => x.id === id);
    zeige(`${f?.name ?? 'Fähigkeit'} im Block ${datumKurz(schluessel.slice(0, 10))}`, () => { e.formate = e.formate?.filter((x) => x !== id); if (!e.formate?.length) delete e.formate; speichern(); });
  }
  function start(ev: PointerEvent, f: { id: string; name: string }) {
    fz.zieht = { id: f.id, name: f.name, x: ev.clientX, y: ev.clientY, bewegt: false };
  }
  function bewegen(ev: PointerEvent) {
    const z = fz.zieht;
    if (!z) return;
    if (Math.abs(ev.clientX - z.x) > 5 || Math.abs(ev.clientY - z.y) > 5) z.bewegt = true;
    if (z.bewegt) { z.x = ev.clientX; z.y = ev.clientY; }
  }
  function ende(ev: PointerEvent) {
    const z = fz.zieht;
    fz.zieht = null;
    if (!z) return;
    if (!z.bewegt) { fz.gewaehlt = fz.gewaehlt === z.id ? null : z.id; return; } // Antippen = wählen
    const b = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-fkblock]');
    if (b?.dataset.fkblock) zuordnen(b.dataset.fkblock, z.id);
  }
  // Tippen auf einen Block, solange eine Fähigkeit gewählt ist (Zeitstrahl ruft das über das Fenster-Ereignis)
  $effect(() => {
    const h = (ev: Event) => { const s = (ev as CustomEvent<string>).detail; if (fz.gewaehlt) zuordnen(s, fz.gewaehlt); };
    window.addEventListener('leo-fk-block', h);
    return () => window.removeEventListener('leo-fk-block', h);
  });
</script>

<svelte:window onpointermove={bewegen} onpointerup={ende} onpointercancel={() => (fz.zieht = null)} />

<div class="fk" data-test="faehigkeiten">
  <div class="zeile wrap kopf">
    <h3 class="raum">Fähigkeiten in {kurs.fach}</h3>
    <span class="klein leise">Du legst selbst fest, was die Klasse üben soll. Auf einen Block im Zeitstrahl ziehen oder erst antippen, dann den Block antippen.</span>
  </div>
  <div class="zeile wrap leiste">
    {#each formate as f (f.id)}
      <button class="chip fkchip" class:gew={fz.gewaehlt === f.id} style:--fk={farbeVon(formate, f.id)} onpointerdown={(ev) => start(ev, f)} aria-pressed={fz.gewaehlt === f.id} title={f.beschreibung || f.name} data-test="fk-chip">
        <span class="griff" aria-hidden="true">⋮⋮</span><b>{f.name}</b>{#if f.beschreibung}<small>{f.beschreibung}</small>{/if}
      </button>
    {/each}
    <button class="pille an" onclick={() => (offen = !offen)} aria-expanded={offen} data-test="fk-anlegen">{offen ? 'fertig' : formate.length ? 'bearbeiten …' : '+ Fähigkeit anlegen'}</button>
    {#if formate.length}<button class="pille" onclick={() => (stand = !stand)} aria-expanded={stand}>Stand {stand ? 'ausblenden' : 'zeigen'}</button>{/if}
  </div>
  {#if !formate.length && !offen}<p class="klein leise">Noch keine Fähigkeiten für {kurs.fach}. Sie gelten für alle deine {kurs.fach}-Klassen, zum Beispiel „Erörtern“ im Deutschunterricht oder „Kurvendiskussion“ in Mathe.</p>{/if}
  {#if offen}
    <div class="editor">
      {#each formate as f (f.id)}
        <div class="erow">
          <span class="punkt" style:background={farbeVon(formate, f.id)}></span><b>{f.name}</b>
          <input class="eingabe" placeholder="Kurz beschreiben: Was kann die Klasse danach?" value={f.beschreibung ?? ''} onchange={(e) => beschreiben(f.id, e.currentTarget.value)} aria-label="Beschreibung von {f.name}" />
          <span class="klein leise">{anzahl(f.id) ? `in ${anzahl(f.id)} Blöcken` : 'noch nicht verplant'}</span>
          <button class="knopf leise mini" onclick={() => entfernen(f.id)} aria-label="{f.name} entfernen">×</button>
        </div>
      {/each}
      <div class="erow neu">
        <input class="eingabe" placeholder="Neue Fähigkeit, z. B. Erörtern" bind:value={neu} onkeydown={(e) => e.key === 'Enter' && anlegen(neu, beschr)} aria-label="Name der neuen Fähigkeit" />
        <input class="eingabe breit" placeholder="Kurz beschreiben (optional)" bind:value={beschr} onkeydown={(e) => e.key === 'Enter' && anlegen(neu, beschr)} aria-label="Beschreibung der neuen Fähigkeit" />
        <button class="knopf leise" onclick={() => anlegen(neu, beschr)} disabled={!neu.trim()} data-test="fk-neu">+ anlegen</button>
      </div>
      {#if beispiele.length}<div class="zeile wrap"><span class="klein leise">Vorschläge:</span>{#each beispiele as b}<button class="pille" onclick={() => anlegen(b)}>+ {b}</button>{/each}</div>{/if}
    </div>
  {/if}
  {#if stand && staende.length}
    <ul class="spur">
      {#each staende as s (s.format.id)}
        <li>
          <b>{s.format.name}</b>
          <span class="stufen">
            <span class="stufe" class:an={!!s.eingefuehrt} title={s.eingefuehrt ? `eingeführt am ${datumKurz(s.eingefuehrt)}` : 'noch nicht eingeführt'}>eingeführt</span>
            <span class="stufe" class:an={s.geuebt > 1} title="{s.geuebt} Blöcke">geübt{s.geuebt > 1 ? ` ${s.geuebt}×` : ''}</span>
            <button class="stufe" class:an={!!s.geprueft} aria-pressed={!!s.geprueft} onclick={() => geprueft(s.format.id)} title={s.geprueft ? `geprüft am ${datumKurz(s.geprueft)}, antippen zum Zurücknehmen` : 'als geprüft markieren (z. B. in einer Klausur dran gewesen)'}>geprüft</button>
          </span>
          <span class="klein" class:warn={!s.eingefuehrt && !s.geplant} class:leise={!!s.eingefuehrt || !!s.geplant}>
            {formatHinweis(s)}{s.zuletzt ? ` · zuletzt ${datumKurz(s.zuletzt)}` : ''}{s.geplant ? ` · geplant ${datumKurz(s.geplant)}` : ''}
          </span>
        </li>
      {/each}
    </ul>
  {/if}
</div>
{#if fz.zieht?.bewegt}<span class="geist" style:left="{fz.zieht.x}px" style:top="{fz.zieht.y}px" style:--fk={farbeVon(formate, fz.zieht.id)}>{fz.zieht.name}</span>{/if}

<style>
  .fk { margin-top: 14px; display: flex; flex-direction: column; gap: 10px; }
  .kopf { gap: 10px; align-items: baseline; }
  .kopf h3 { margin: 0; font-size: 15px; }
  .leiste { gap: 8px; }
  .fkchip { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--leo-linie); border-left: 5px solid var(--fk); background: var(--leo-karte); border-radius: var(--leo-r-pill); padding: 6px 12px; cursor: grab; touch-action: none; user-select: none; font: inherit; color: inherit; min-height: 36px; }
  .fkchip small { color: var(--leo-leise); font-size: 12px; max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .fkchip.gew { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); border-left-color: var(--fk); }
  .griff { color: var(--leo-leise); letter-spacing: -2px; font-size: 12px; }
  .geist { position: fixed; transform: translate(-50%, -120%); z-index: 50; pointer-events: none; background: var(--leo-karte); border: 1.5px solid var(--leo-akzent); border-left: 5px solid var(--fk); border-radius: var(--leo-r-pill); padding: 6px 12px; font-weight: 600; box-shadow: var(--leo-schatten-pop); }
  .editor { display: flex; flex-direction: column; gap: 6px; padding: 10px; border: 1px dashed var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-flaeche-leise); }
  .erow { display: grid; grid-template-columns: 12px minmax(120px, 180px) 1fr auto auto; gap: 10px; align-items: center; }
  .erow.neu { grid-template-columns: minmax(160px, 220px) 1fr auto; }
  .punkt { width: 12px; height: 12px; border-radius: 4px; }
  .mini { min-height: 32px; min-width: 32px; padding: 0 8px; }
  .spur { list-style: none; padding: 0; margin: 0; }
  .spur li { display: grid; grid-template-columns: minmax(140px, 220px) auto 1fr; gap: 12px; align-items: center; padding: 8px 0; border-top: 1px solid var(--leo-linie-fein); }
  .stufen { display: inline-flex; gap: 4px; }
  .stufe { font-size: 12px; padding: 3px 10px; border-radius: var(--leo-r-pill); border: 1px dashed var(--leo-linie); color: var(--leo-leise); background: transparent; }
  .stufe.an { border: 1px solid transparent; background: var(--leo-akzent-hell); color: var(--leo-akzent); font-weight: 600; }
  button.stufe { cursor: pointer; min-height: 26px; }
  p { margin: 0; }
  @media (max-width: 700px) { .erow, .erow.neu { grid-template-columns: 1fr; } .spur li { grid-template-columns: 1fr auto; } .spur li > span.klein { grid-column: 1 / -1; } }
</style>
