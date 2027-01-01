<script lang="ts">
  // Einzelnote berechnen (N-EN, V21, E327): Punkte je Aufgabe oder nur die Summe, daraus die Note nach Schlüssel.
  // Punkte werden sofort gespeichert, ins Notenbuch geht die Note erst mit dem Hauptknopf. Rechnung in $lib/einzelnote.ts.
  import { page } from '$app/state';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app, speichern, zeige } from '$lib/speicher.svelte';
  import { sichtschutz } from '$lib/sichtschutz.svelte';
  import { schuelerVon, namenIn, datumKurz } from '$lib/hilfen';
  import { bestanden, zellSchluessel } from '$lib/rechnen';
  import { punkteLesen, hoechstwerte, punkteVon, summe, berechnen, aufgabenSchnitt, istUebernommen, uebernehmen } from '$lib/einzelnote';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id));
  const l = $derived(kurs?.leistungen.find((x) => x.id === page.url.searchParams.get('l') && x.gruppe !== 'mitarbeit' && !x.sammel));
  const liste = $derived(kurs ? schuelerVon(d, kurs) : []);
  const nameVon = $derived(namenIn(liste));
  const fos = $derived(kurs?.profil === 'FOS');
  const max = $derived(l ? hoechstwerte(l) : []);
  const gesamtMax = $derived(summe(max));
  const zeilen = $derived(
    !kurs || !l ? [] : liste.map((s) => {
      const z = kurs.zellen[zellSchluessel(l.id, s.id)];
      const punkte = punkteVon(l, z, max.length);
      const erg = berechnen(kurs.profil, punkte, max);
      return { s, z, punkte, erg, leer: punkte.every((p) => p === null) };
    })
  );
  const schnitt = $derived(aufgabenSchnitt(zeilen.map((z) => z.punkte), max));
  const schwach = $derived(schnitt.filter((x) => x !== null).length > 1 ? Math.min(...schnitt.filter((x): x is number => x !== null)) : null);
  const offen = $derived(zeilen.filter((z) => z.erg && !istUebernommen(z.z, z.erg)).length);
  const text = (p: number | null | undefined) => (p === null || p === undefined ? '' : String(p).replace('.', ','));
  const STATUS = { E: 'gefehlt (E)', UE: 'gefehlt (UE)', offen: 'gefehlt (offen)' } as const;

  function modus(nurSumme: boolean) {
    if (!l) return;
    if (nurSumme) l.nurSumme = true; else delete l.nurSumme;
    maxAbgleichen();
  }
  /** Die Höchstpunktzahl der Spalte folgt den Aufgaben, damit auch „34“ direkt in der Zelle passt. */
  function maxAbgleichen() {
    if (l && !l.nurSumme && l.aufgaben?.length) { const s = summe(l.aufgaben); if (s > 0) l.maxPunkte = s; }
    speichern();
  }
  function maxSetzen(i: number, feld: HTMLInputElement) {
    if (!l) return;
    const n = punkteLesen(feld.value);
    if (n === undefined || n === 0) { zeige('Höchstpunktzahl als Zahl über 0 eingeben'); feld.value = text(max[i] || null); return; }
    if (l.nurSumme) { if (n === null) delete l.maxPunkte; else l.maxPunkte = n; speichern(); return; }
    const a = [...max];
    a[i] = n ?? 0;
    l.aufgaben = a;
    maxAbgleichen();
  }
  function aufgabeDazu() {
    if (!l) return;
    l.aufgaben = [...(l.aufgaben?.length ? l.aufgaben : [l.maxPunkte ?? 0]), 0];
    maxAbgleichen();
  }
  /** Letzte Aufgabe entfernen. Eingetragene Punkte bleiben in den Zellen und kommen mit der Aufgabe zurück. */
  function aufgabeWeg() {
    if (!l?.aufgaben || l.aufgaben.length < 2) return;
    const alt = l.aufgaben, ziel = l;
    l.aufgaben = alt.slice(0, -1);
    maxAbgleichen();
    zeige(`Aufgabe ${alt.length} entfernt`, () => { ziel.aufgaben = alt; maxAbgleichen(); });
  }
  function punkte(sid: string, i: number, feld: HTMLInputElement) {
    if (!kurs || !l) return;
    const key = zellSchluessel(l.id, sid);
    const vorher = punkteVon(l, kurs.zellen[key], max.length);
    const n = punkteLesen(feld.value);
    if (n === vorher[i]) return;
    if (n === undefined || (n !== null && max[i] > 0 && n > max[i])) {
      zeige(max[i] > 0 ? `0 bis ${text(max[i])} Punkte, halbe mit Komma` : 'Punkte als Zahl eingeben, halbe mit Komma');
      feld.value = text(vorher[i]);
      return;
    }
    const z = (kurs.zellen[key] ??= {});
    if (l.nurSumme) { if (n === null) delete z.punkte; else z.punkte = n; }
    else {
      const a = Array.from({ length: Math.max(max.length, z.aufgaben?.length ?? 0) }, (_, j) => z.aufgaben?.[j] ?? null);
      a[i] = n;
      if (a.every((x) => x === null)) delete z.aufgaben; else z.aufgaben = a;
    }
    if (!Object.keys(z).length) delete kurs.zellen[key];
    speichern();
  }
  function weiter(ev: KeyboardEvent, si: number, i: number) {
    const ds = ev.key === 'Enter' || ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowUp' ? -1 : 0;
    if (!ds) return;
    ev.preventDefault();
    document.querySelector<HTMLInputElement>(`input[data-z="${si + ds}-${i}"]`)?.focus();
  }
  function insNotenbuch() {
    if (!kurs || !l) return;
    const r = uebernehmen(kurs, l, liste.map((s) => s.id));
    if (!r.anzahl) return;
    speichern();
    zeige(`${r.anzahl} ${r.anzahl === 1 ? 'Note' : 'Noten'} ins Notenbuch übernommen`, () => { r.zurueck(); speichern(); });
  }
</script>

<svelte:head><title>Einzelnote · {l?.name ?? 'Leistung'}</title></svelte:head>

{#if !kurs || !l}
  <Seitenkopf titel="Leistung nicht gefunden" zurueck={{ href: kurs ? `/kurs/${kurs.id}` : '/klassen', text: kurs ? 'Notenbuch' : 'Klassen' }} />
{:else}
  <Seitenkopf titel="Einzelnote · {l.name}" info="{kurs.klasse || kurs.name} · {kurs.fach}{l.datum ? ' · ' + datumKurz(l.datum) : ''}" zurueck={{ href: `/kurs/${kurs.id}`, text: 'Notenbuch' }} klein />
  <div class="seite">
    {#if sichtschutz.an}
      <p class="karte">Sichtschutz aktiv. Leistungsdaten sind verdeckt.</p>
    {:else}
      <section class="karte">
        <div class="kopfzeile">
          <div class="wahl" role="group" aria-label="Eingabe">
            <button aria-pressed={!l.nurSumme} onclick={() => modus(false)}>Je Aufgabe</button>
            <button aria-pressed={!!l.nurSumme} onclick={() => modus(true)}>Nur Gesamtpunkte</button>
          </div>
          <button class="knopf haupt" disabled={!offen} onclick={insNotenbuch}>Ins Notenbuch übernehmen ({offen})</button>
        </div>
        <div class="aufgaben">
          {#each max as m, i}
            <label>{l.nurSumme ? 'Erreichbar' : `Aufgabe ${i + 1}`}
              <input class="eingabe ein" inputmode="decimal" value={text(m || null)} onchange={(e) => maxSetzen(i, e.currentTarget)} aria-label={l.nurSumme ? 'Höchstpunktzahl' : `Höchstpunkte Aufgabe ${i + 1}`} /> P.</label>
          {/each}
          {#if !l.nurSumme}
            <button class="knopf leise" onclick={aufgabeDazu}>+ Aufgabe</button>
            {#if max.length > 1}<button class="knopf leise" onclick={aufgabeWeg}>− letzte</button>{/if}
            <span class="klein leise">zusammen {text(gesamtMax)} Punkte</span>
          {/if}
        </div>
      </section>

      <section class="karte rollen">
        <table class="zahl">
          <thead>
            <tr>
              <th class="wer">Schüler ({liste.length})</th>
              {#each max as m, i}<th>{l.nurSumme ? 'Punkte' : `A${i + 1}`}<div class="klein leise">/ {text(m)}</div></th>{/each}
              {#if !l.nurSumme}<th>Summe</th>{/if}
              <th>Prozent</th>
              {#if fos}<th>Punkte</th>{/if}
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {#if !l.nurSumme}
              <tr class="mittel">
                <th class="wer leise">Ø je Aufgabe</th>
                {#each schnitt as x}<td><b class:rot={x !== null && x === schwach}>{x === null ? '–' : `${x} %`}</b></td>{/each}
                <td colspan={fos ? 4 : 3} class="klein leise">{schwach === null ? '' : 'Schwächste Aufgabe rot'}</td>
              </tr>
            {/if}
            {#each zeilen as r, si (r.s.id)}
              <tr>
                <th class="wer">{nameVon(r.s)}</th>
                {#each r.punkte as p, i}
                  <td><input class="eingabe ein" inputmode="decimal" data-z="{si}-{i}" value={text(p)} onchange={(e) => punkte(r.s.id, i, e.currentTarget)} onkeydown={(e) => weiter(e, si, i)} aria-label="{nameVon(r.s)}, {l.nurSumme ? 'Punkte' : `Aufgabe ${i + 1}`}" /></td>
                {/each}
                {#if !l.nurSumme}<td><b>{r.leer ? '–' : text(summe(r.punkte))}</b></td>{/if}
                <td>{r.erg ? `${r.erg.prozent} %` : '–'}</td>
                {#if fos}<td><b class:rot={!!r.erg && !bestanden(kurs.profil, r.erg.wert)}>{r.erg?.wert ?? '–'}</b></td>{/if}
                <td>
                  {#if r.erg}
                    <span class:rot={!bestanden(kurs.profil, r.erg.wert)}>{r.erg.note}</span>
                    {#if r.z?.wert !== undefined && !istUebernommen(r.z, r.erg)}<div class="klein leise">steht: {r.z.wert}</div>{/if}
                  {:else if r.z?.status}<span class="leise">{STATUS[r.z.status]}</span>
                  {:else}<span class="leise">{r.z?.wert !== undefined ? `steht: ${r.z.wert}` : '–'}</span>{/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </section>
    {/if}
  </div>
{/if}

<style>
  .seite { display: block; }
  .karte { margin-bottom: 14px; }
  .kopfzeile { display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; align-items: center; }
  .wahl { display: inline-flex; border: 1px solid var(--leo-linie); border-radius: 999px; overflow: hidden; }
  .wahl button { min-height: var(--leo-ziel-touch); padding: 0 16px; border: 0; background: transparent; font: inherit; font-weight: 600; color: inherit; cursor: pointer; }
  .wahl button[aria-pressed='true'] { background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .aufgaben { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; margin-top: 12px; }
  .aufgaben label { display: inline-flex; gap: 6px; align-items: center; }
  .ein { width: 4.4em; text-align: center; }
  .rollen { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 5px 6px; text-align: center; border-bottom: 1px solid var(--leo-linie); }
  .wer { text-align: left; position: sticky; left: 0; background: var(--leo-karte); white-space: nowrap; }
  .rot { color: var(--leo-warnung); }
</style>
