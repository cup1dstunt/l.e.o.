<script lang="ts">
  // Klausur-Assistent (P22, P25, E169): Was soll bis zur Klausur dran sein? Themen aus laufenden Reihen, Vorrat,
  // anderen Klassen im selben Fach oder frei eingetippt; L.E.O. rechnet Blöcke und Puffer und legt die Reihen an.
  import type { Daten, Kurs, KannListe } from '$lib/typen';
  import type { PlanBlock, ReiheStand } from '$lib/semester';
  import { rechnung, reihenNachAssistent, pufferEmpfehlung, klausurName, type Thema } from '$lib/klausurplan';
  import { neueKannListe, ichKann } from '$lib/kannliste';
  import { speichern, zeige } from '$lib/speicher.svelte';
  import { datumWt } from '$lib/hilfen';

  let { d, kurs, bloecke, stand, heute, klausurDatum, onschliessen }: {
    d: Daten; kurs: Kurs; bloecke: PlanBlock[]; stand: ReiheStand[]; heute: string; klausurDatum: string; onschliessen: () => void;
  } = $props();

  // Werte beim Öffnen festhalten: der Assistent arbeitet auf einer Momentaufnahme
  // svelte-ignore state_referenced_locally
  const klausur = bloecke.find((b) => b.datum === klausurDatum && b.klausur)!;
  // svelte-ignore state_referenced_locally
  const vorKlausur = bloecke.filter((b) => b.datum >= heute && b.datum < klausurDatum && b.zustand === 'unterricht' && !b.klausur);
  // svelte-ignore state_referenced_locally
  const begonnen = new Set(stand.filter((s) => s.fertig > 0).map((s) => s.reihe.id));
  // svelte-ignore state_referenced_locally
  const laufend = stand.filter((s) => begonnen.has(s.reihe.id) && s.fertig < s.reihe.bloecke)
    .map((s) => ({ reihe: s.reihe, fertig: s.fertig, rest: vorKlausur.filter((b) => b.reihe?.id === s.reihe.id).length }));
  let reste = $state(laufend.map((l) => l.rest)); // laufende Reihen lassen sich vor der Klausur kürzen
  const verfuegbar = $derived(vorKlausur.length - reste.reduce((a, x) => a + x, 0));

  // svelte-ignore state_referenced_locally
  const eigeneTitel = new Set((kurs.reihen ?? []).map((r) => r.titel.trim().toLowerCase()));
  // svelte-ignore state_referenced_locally
  const andere = d.kurse.filter((k) => k.id !== kurs.id && !k.archiviert && k.fach.trim().toLowerCase() === kurs.fach.trim().toLowerCase())
    .flatMap((k) => (k.reihen ?? []).map((r) => ({ r, k })))
    .filter((x, i, l) => x.r.titel.trim() && !eigeneTitel.has(x.r.titel.trim().toLowerCase()) && l.findIndex((y) => y.r.titel === x.r.titel) === i)
    .slice(0, 6);

  // svelte-ignore state_referenced_locally
  let themen = $state<(Thema & { info: string })[]>([
    ...(kurs.reihen ?? []).filter((r) => !begonnen.has(r.id) && !r.puffer).map((r) => ({
      id: r.id, titel: r.titel, bloecke: r.bloecke, herkunft: 'reihe' as const, reihe: r,
      an: r.vorKlausur === klausurDatum || vorKlausur.some((b) => b.reihe?.id === r.id),
      info: r.herkunft ? `aus dem Curriculum (${r.herkunft.lernfeld})` : 'schon in der Planung'
    })),
    ...(kurs.vorrat ?? []).map((r) => ({ id: r.id, titel: r.titel, bloecke: r.bloecke, herkunft: 'vorrat' as const, reihe: r, an: false, info: r.herkunft ? `Vorrat · ${r.herkunft.lernfeld}` : 'Vorrat' })),
    ...andere.map(({ r, k }, i) => ({ id: 'x' + i, titel: r.titel, bloecke: r.bloecke, herkunft: 'vorrat' as const, an: false, info: `wie in ${k.name}` }))
  ]);
  if (!themen.some((t) => /wiederholung/i.test(t.titel)))
    themen.push({ id: 'wdh', titel: 'Wiederholung vor der Klausur', bloecke: 1, herkunft: 'wiederholung', an: vorKlausur.length - laufend.reduce((a, x) => a + x.rest, 0) > 3, info: 'direkt vor dem Termin' });

  let neuTitel = $state('');
  const leistung = klausur.leistungen.find((l) => l.art === 'Klausur');
  // svelte-ignore state_referenced_locally
  const kannDa = !!leistung && (kurs.kannListen ?? []).some((k) => k.leistungId === leistung.id);
  let kannAnlegen = $state(!!leistung && !kannDa);
  const r = $derived(rechnung(themen, verfuegbar));

  function neu() {
    const t = neuTitel.trim();
    if (!t) return;
    const pos = themen.findIndex((x) => x.herkunft === 'wiederholung');
    const th = { id: 'n' + Date.now().toString(36), titel: t, bloecke: 2, herkunft: 'neu' as const, an: true, info: 'neu' };
    if (pos >= 0) themen.splice(pos, 0, th); else themen.push(th);
    neuTitel = '';
  }
  function hoch(i: number) { if (i > 0) [themen[i - 1], themen[i]] = [themen[i], themen[i - 1]]; }

  function uebernehmen() {
    // Wiederholung immer ans Ende der gewählten Themen
    const reihenfolge = [...themen.filter((t) => t.herkunft !== 'wiederholung'), ...themen.filter((t) => t.herkunft === 'wiederholung')];
    const basis = Date.now().toString(36);
    const neueReihen = reihenNachAssistent(kurs.reihen ?? [], begonnen, reihenfolge, klausurDatum, (i) => `r${basis}${i}`, Math.max(0, r.puffer));
    const genommen = new Set(reihenfolge.filter((t) => t.an && t.herkunft === 'vorrat' && t.reihe).map((t) => t.reihe!.id));
    laufend.forEach((l, i) => { if (reste[i] < l.rest) { const r = neueReihen.find((x) => x.id === l.reihe.id); if (r) r.bloecke = l.fertig + reste[i]; } });
    kurs.reihen = neueReihen;
    if (kurs.vorrat) kurs.vorrat = kurs.vorrat.filter((v) => !genommen.has(v.id));
    if (kannAnlegen && leistung) {
      const l: KannListe = neueKannListe('kl' + basis, `Kann-Liste ${leistung.name}`, { leistungId: leistung.id });
      l.punkte = reihenfolge.filter((t) => t.an && t.herkunft !== 'wiederholung').map((t, i) => ({ id: `p${i}`, text: ichKann(`${t.titel} …`), level: 1 as const, bereich: 'fach' as const }));
      kurs.kannListen = [l, ...(kurs.kannListen ?? [])];
    }
    speichern();
    zeige(`Plan bis ${datumWt(klausurDatum)} steht${kannAnlegen ? ', Kann-Liste angelegt' : ''}`);
    onschliessen();
  }
</script>

<div class="hintergrund" role="presentation" onclick={(e) => e.target === e.currentTarget && onschliessen()}>
  <div class="schweben dialog breit" role="dialog" aria-modal="true" aria-label="Auf die Klausur hin planen">
    <div class="zeile"><h2 class="raum">Auf die Klausur hin planen</h2><button class="knopf leise mini" onclick={onschliessen} aria-label="Schließen">×</button></div>
    <p class="klein leise">{klausurName(klausur)} am {datumWt(klausurDatum)} · {vorKlausur.length} Blöcke bis dahin{laufend.length ? `, davon ${vorKlausur.length - verfuegbar} für laufende Reihen (kürzbar)` : ''}. Alles bleibt danach änderbar.</p>

    {#each laufend as l, i}
      <div class="thema fest"><span class="cb an">✓</span><span class="name"><b>{l.reihe.titel || 'Reihe ohne Titel'}</b><span class="klein leise">läuft schon · {l.fertig} gehalten{reste[i] < l.rest ? ` · wird auf ${l.fertig + reste[i]} Blöcke gekürzt` : ', bis zur Klausur noch'}</span></span>
        <span class="zaehler">
          <button class="knopf leise mini" onclick={() => (reste[i] = Math.max(0, reste[i] - 1))} aria-label="einen Block weniger">−</button>
          <b class="zahl">{reste[i]}</b>
          <button class="knopf leise mini" onclick={() => (reste[i] = Math.min(l.rest, reste[i] + 1))} disabled={reste[i] >= l.rest} aria-label="einen Block mehr">+</button>
        </span><span></span></div>
    {/each}
    <div class="klein leise kopfz"><span></span><span>Was kommt dran?</span><span>Blöcke</span><span></span></div>
    {#each themen as t, i (t.id)}
      <div class="thema" class:aus={!t.an}>
        <button class="cb" class:an={t.an} aria-pressed={t.an} onclick={() => (t.an = !t.an)} aria-label="{t.titel} {t.an ? 'abwählen' : 'wählen'}">{t.an ? '✓' : ''}</button>
        <span class="name">
          {#if t.herkunft === 'neu'}<input class="eingabe" bind:value={t.titel} aria-label="Thema" />{:else}<b>{t.titel || 'Reihe ohne Titel'}</b>{/if}
          <span class="klein leise">{t.info}</span>
        </span>
        <span class="zaehler">
          <button class="knopf leise mini" onclick={() => (t.bloecke = Math.max(1, t.bloecke - 1))} aria-label="einen Block weniger">−</button>
          <b class="zahl">{t.bloecke}</b>
          <button class="knopf leise mini" onclick={() => t.bloecke++} aria-label="einen Block mehr">+</button>
        </span>
        <button class="knopf leise mini" onclick={() => hoch(i)} disabled={i === 0} aria-label="nach oben">↑</button>
      </div>
    {/each}
    <div class="zeile neu">
      <input class="eingabe raum" placeholder="Weiteres Thema, z. B. Diagramme beschreiben" bind:value={neuTitel} onkeydown={(e) => e.key === 'Enter' && neu()} />
      <button class="knopf leise" onclick={neu} disabled={!neuTitel.trim()}>+ Thema</button>
    </div>

    <div class="rechnung">
      <div class="zahlen"><div><b class="zahl">{verfuegbar}</b><span class="klein leise">frei</span></div><div><b class="zahl">{r.gewaehlt}</b><span class="klein leise">gewählt</span></div><div><b class="zahl" class:warn={r.puffer < 0}>{Math.abs(r.puffer)}</b><span class="klein leise">{r.puffer < 0 ? 'zu viel' : 'Puffer'}</span></div></div>
      <div class="ampel {r.ampel}"><span class="punkt"></span>{r.ampel === 'rot' ? `${-r.puffer} ${r.puffer === -1 ? "Block" : "Blöcke"} zu viel: kürzen oder ein Thema abwählen.` : r.ampel === 'gelb' ? `Knapp. Empfohlen sind ${pufferEmpfehlung(verfuegbar)} Puffer für Ausfälle.` : r.ampel === 'leer' ? 'Noch kein Thema gewählt.' : `Passt mit ${r.puffer} Puffer.`}</div>
    </div>
    {#if r.puffer > 0}<p class="klein leise">Der Puffer kommt als eigene Reihe „Puffer“ vor die Wiederholung. Fällt ein Block aus, wird er kleiner, der Rest bleibt.</p>{/if}
    {#if leistung && !kannDa}
      <label class="zeile klein"><input type="checkbox" bind:checked={kannAnlegen} /> Kann-Liste zur Klausur aus den Themen anlegen (danach in Ruhe umformulieren)</label>
    {/if}
    <div class="fuss"><button class="knopf leise" onclick={onschliessen}>Abbrechen</button><button class="knopf haupt" onclick={uebernehmen} disabled={r.gewaehlt === 0}>Plan übernehmen</button></div>
  </div>
</div>

<style>
  .breit { width: min(760px, 100%); display: flex; flex-direction: column; gap: 6px; }
  .kopfz, .thema { display: grid; grid-template-columns: 32px 1fr auto 40px; gap: 10px; align-items: center; }
  .kopfz { margin-top: 8px; }
  .thema { padding: 8px 0; border-top: 1px solid var(--leo-linie-fein); }
  .thema.aus .name { opacity: .6; }
  .thema.fest { color: var(--leo-leise); }
  .name { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .cb { width: 26px; height: 26px; border-radius: 7px; border: 2px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-auf-akzent); font-size: 14px; display: grid; place-items: center; padding: 0; }
  .cb.an { background: var(--leo-akzent); border-color: var(--leo-akzent); }
  .zaehler { display: inline-flex; align-items: center; gap: 6px; }
  .zaehler b { min-width: 22px; text-align: center; }
  .mini { min-height: 32px; min-width: 32px; padding: 0 8px; }
  .neu { margin-top: 6px; }
  .rechnung { display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--leo-linie); }
  .zahlen { display: flex; gap: 26px; }
  .zahlen div { display: flex; flex-direction: column; }
  .zahlen b { font-size: 24px; font-weight: 750; }
  .ampel { display: inline-flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: var(--leo-r-m); font-weight: 600; background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .ampel.gelb, .ampel.leer { background: var(--leo-stern-hell); color: color-mix(in srgb, var(--leo-stern) 60%, var(--leo-tinte)); }
  .ampel.rot { background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .punkt { width: 10px; height: 10px; border-radius: 50%; background: currentColor; flex: none; }
  .fuss { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; }
</style>
