<script lang="ts">
  // Klausur-Karte in der Planung (P27, E212): eine Klausur mit drei Reitern. „Weg“ ist der Zeitstrahl bis zur Klausur
  // (E169) mit der Stoff-Spur darunter, „Stoff“ der Klausurstoff mit Kann-Liste und Vordrucken, „Checkliste“ die
  // Abhakliste vom Termin bis zur Rückgabe. Eine Klausur ist genau eine Notenbuch-Spalte (klausurstoff.ts).
  import { page } from '$app/state';
  import { untrack } from 'svelte';
  import type { Daten, Kurs } from '$lib/typen';
  import type { PlanBlock } from '$lib/semester';
  import { wegZurKlausur, klausurName } from '$lib/klausurplan';
  import { klausurLeistung, klausurAnlegen, staende, checkliste, plusTage } from '$lib/klausurstoff';
  import { datumKurz, datumWt } from '$lib/hilfen';
  import { speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { istAn, type ModulId } from '$lib/module';
  import KlausurWeg from './KlausurWeg.svelte';
  import KlausurStoff from './KlausurStoff.svelte';
  import KlausurCheckliste from './KlausurCheckliste.svelte';
  import KlausurTermin from './KlausurTermin.svelte';

  let { d, kurs, bloecke, heute, ton, onassistent }: {
    d: Daten; kurs: Kurs; bloecke: PlanBlock[]; heute: string; ton: (reiheId: string) => number; onassistent: (datum: string) => void;
  } = $props();

  // Kommende Klausuren und die der letzten sechs Wochen (für „Danach“: Noten, Nachschreiben, Rückgabe)
  const klausuren = $derived(bloecke.filter((b) => b.datum >= plusTage(heute, -42) && b.zustand === 'unterricht' && b.klausur));
  // Aus dem Link (Heute, Notenbuch): ?klausur=<Spalte>&reiter=checkliste
  const ausLink = untrack(() => page.url.searchParams.get('klausur'));
  let gewaehlt = $state<string | null>(untrack(() => (ausLink ? (kurs.leistungen.find((l) => l.id === ausLink)?.datum ?? null) : null)));
  let reiter = $state<'weg' | 'stoff' | 'check'>(untrack(() => (page.url.searchParams.get('reiter') === 'checkliste' ? 'check' : page.url.searchParams.get('reiter') === 'stoff' ? 'stoff' : 'weg')));
  const kb = $derived(klausuren.find((k) => k.datum === gewaehlt) ?? klausuren.find((k) => k.datum >= heute) ?? klausuren.at(-1));
  const w = $derived(kb && kb.datum >= heute ? wegZurKlausur(bloecke, heute, kb.datum) : null);
  const l = $derived(kb ? klausurLeistung(kb) : undefined);
  const st = $derived(l ? staende(l, bloecke, kurs.lernstoff, heute) : []);
  const an = (m: string) => istAn(d.einstellungen, m as ModulId);
  const punkte = $derived(l ? checkliste({ kurs, l, weg: w, bloecke, heute, nachschreiben: d.nachschreiben ?? [], klausurUhrAbgabe: d.einstellungen.klausurUhr?.abgabe,
    ntaZahl: kurs.schueler.filter((sid) => d.schueler.find((s) => s.id === sid)?.nta).length, an, vorlage: d.einstellungen.klausurVorlage }) : []);
  const erledigt = $derived(punkte.filter((p) => p.erledigt).length);
  let terminNeu = $state(false);
  let terminAendern = $state(false);

  /** WebUntis-Prüfung ohne Spalte: im Notenbuch anlegen, damit Stoff und Checkliste einen Platz haben. */
  function spalteAnlegen() {
    if (!kb) return;
    const neu = klausurAnlegen(kurs, { datum: kb.datum, art: 'Klausur' }, neueId());
    speichern();
    zeige(`${neu.name} im Notenbuch angelegt`, () => { kurs.leistungen = kurs.leistungen.filter((x) => x !== neu); speichern(); });
  }
  function datumSetzen(neu: string) {
    if (!l || !neu || neu === l.datum) { terminAendern = false; return; }
    const alt = l.datum;
    l.datum = neu;
    gewaehlt = neu;
    terminAendern = false;
    speichern();
    zeige(`${l.name} jetzt am ${datumWt(neu)}`, () => { l.datum = alt; gewaehlt = alt ?? null; speichern(); });
  }
  const kommendeTage = $derived([...new Set(bloecke.filter((b) => b.datum > heute && b.zustand === 'unterricht' && (!b.klausur || b.datum === l?.datum)).map((b) => b.datum))]);
</script>

<section class="karte">
  {#if !kb}
    <div class="zeile wrap">
      <h2 class="raum">Weg zur Klausur</h2>
      <span class="klein leise">In diesem Halbjahr steht keine Klausur mehr im Notenbuch oder in WebUntis.</span>
      {#if !terminNeu}<button class="knopf" onclick={() => (terminNeu = true)}>+ Klausur festlegen</button>{/if}
    </div>
    {#if terminNeu}<KlausurTermin {d} {kurs} {bloecke} {heute} onfertig={(dt) => { terminNeu = false; if (dt) gewaehlt = dt; }} />{/if}
  {:else}
    <div class="kkopf">
      <div class="ka"><b>{l?.art === 'Klausur' || !l ? 'KA' : l.art}</b><span>{datumWt(kb.datum)}</span></div>
      <div class="titel">
        <h2>{klausurName(kb)}{l?.klausur?.thema ? ` · ${l.klausur.thema}` : ''}</h2>
        <span class="klein leise">{[l?.klausur?.dauer ? `${l.klausur.dauer} Minuten` : '', l ? 'steht im Notenbuch' : 'nur in WebUntis', l && d.termine?.some((t) => t.quelle === 'untis' && t.art === 'pruefung' && t.datum === kb.datum && t.kursIds?.includes(kurs.id)) ? 'auch in WebUntis' : ''].filter(Boolean).join(' · ')}</span>
      </div>
      {#if l}
        <div class="reiter" role="tablist">
          <button role="tab" aria-selected={reiter === 'weg'} onclick={() => (reiter = 'weg')}>Weg</button>
          <button role="tab" aria-selected={reiter === 'stoff'} onclick={() => (reiter = 'stoff')}>Stoff{st.length ? ` ${st.length}` : ''}</button>
          <button role="tab" aria-selected={reiter === 'check'} onclick={() => (reiter = 'check')}>Checkliste {erledigt}/{punkte.length}</button>
        </div>
      {/if}
    </div>
    <div class="zeile wrap leiste">
      {#if klausuren.length > 1}
        {#each klausuren as k (k.datum)}
          <button class="pille" aria-pressed={k.datum === kb.datum} onclick={() => (gewaehlt = k.datum)}>{klausurName(k)} · {datumKurz(k.datum)}{k.datum < heute ? ' · vorbei' : ''}</button>
        {/each}
      {/if}
      <span class="raum"></span>
      {#if l}<button class="pille" aria-expanded={terminAendern} onclick={() => (terminAendern = !terminAendern)}>Termin ändern</button>{/if}
      <button class="pille" aria-expanded={terminNeu} onclick={() => (terminNeu = !terminNeu)}>+ Klausur</button>
    </div>
    {#if terminAendern && l}
      <div class="aendern">
        <span class="klein leise">Neuer Tag für {l.name} (verteilter Stoff bleibt an seinen Stunden):</span>
        <select class="eingabe" value={l.datum} onchange={(e) => datumSetzen(e.currentTarget.value)} aria-label="Neuer Termin">
          {#each kommendeTage as t}<option value={t}>{datumWt(t)}</option>{/each}
        </select>
      </div>
    {/if}
    {#if terminNeu}<KlausurTermin {d} {kurs} {bloecke} {heute} onfertig={(dt) => { terminNeu = false; if (dt) gewaehlt = dt; }} />{/if}
    {#if !l}
      <div class="hinweis klein">WebUntis meldet hier eine Prüfung, im Notenbuch gibt es dazu noch keine Spalte. Stoff und Checkliste brauchen die Spalte.
        <button class="knopf" onclick={spalteAnlegen}>Im Notenbuch anlegen</button></div>
    {/if}
    {#if (!l || reiter === 'weg') && !w}
      <p class="klein leise">Diese Klausur ist geschrieben. Stoff und Checkliste bleiben bis zur Rückgabe hier.</p>
    {:else if !l || reiter === 'weg'}
      <KlausurWeg w={w!} {kurs} {l} {bloecke} {heute} {ton} {onassistent} onstoff={() => (reiter = 'stoff')} />
    {:else if reiter === 'stoff'}
      <KlausurStoff {d} {kurs} {l} {w} {bloecke} {heute} onweg={() => (reiter = 'weg')} />
    {:else}
      <KlausurCheckliste {d} {kurs} {l} {punkte} {heute} onreiter={(r) => (reiter = r)} onassistent={() => onassistent(kb!.datum)} />
    {/if}
  {/if}
</section>

<style>
  .kkopf { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; padding-bottom: 12px; margin-bottom: 4px; border-bottom: 1px solid var(--leo-linie-fein); }
  .ka { background: var(--leo-akzent); color: var(--leo-auf-akzent); border-radius: var(--leo-r-m); padding: 6px 12px; display: flex; flex-direction: column; align-items: center; line-height: 1.2; }
  .ka span { font-size: 12px; opacity: .9; }
  .titel { display: flex; flex-direction: column; min-width: 0; flex: 1; }
  .titel h2 { overflow: hidden; text-overflow: ellipsis; }
  .reiter { display: flex; gap: 4px; background: var(--leo-taste); border-radius: var(--leo-r-m); padding: 4px; }
  .reiter button { border: 0; background: transparent; min-height: 36px; padding: 0 14px; border-radius: 8px; color: var(--leo-leise); font-weight: 500; white-space: nowrap; }
  .reiter button[aria-selected='true'] { background: var(--leo-karte); color: var(--leo-tinte); font-weight: 650; box-shadow: 0 1px 2px rgba(0, 0, 0, .08); }
  .leiste { margin: 10px 0; gap: 6px; }
  .aendern { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 10px; }
  .aendern select { max-width: 220px; }
  .hinweis { background: var(--leo-stern-hell); color: var(--leo-stern-text); border-radius: var(--leo-r-m); padding: 10px 14px; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin-bottom: 10px; }
  @media (max-width: 700px) { .reiter { width: 100%; } .reiter button { flex: 1; padding: 0 4px; font-size: 13px; min-width: 0; } }
</style>
