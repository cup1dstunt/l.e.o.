<script lang="ts">
  import { geraeteKey } from '$lib/edition';
  import { bausteineVon } from '$lib/bausteine';
  // Gesprächsblatt je Schüler (P13, I15, E157). Das Blatt liegt beim Gespräch auf dem Tisch, der Schüler sieht es:
  // nur seine Werte, Klassenschnitt ohne Namen, Notizen nur auf Wunsch. Jeder Abschnitt hat einen Schalter (Gerät merkt sich die Wahl).
  // Nach dem Gespräch: Vereinbarungen als Notiz am Schüler speichern.
  import { page } from '$app/state';
  import { tick } from 'svelte';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import Smiley from '$lib/ui/Smiley.svelte';
  import { app, speichern, neueId, zeige } from '$lib/speicher.svelte';
  import { heuteISO, datumKurz } from '$lib/hilfen';
  import { zahl } from '$lib/rechnen';
  import { sichtschutz } from '$lib/sichtschutz.svelte';
  import { konferenzBlatt } from '$lib/konferenz';
  import { mitKonferenz } from '$lib/halbjahr';
  import { haZaehler } from '$lib/unterricht';
  import { istAn } from '$lib/module';
  import { ABSCHNITTE, type AbschnittId, haeufigeBausteine, formulierung, noteDavor, gespraechsNotiz, fruehereGespraeche, noteText, zahlText, notenstand } from '$lib/gespraech';
  import type { Stufe } from '$lib/typen';

  const d = app.d!;
  const s = $derived(d.schueler.find((x) => x.id === page.params.id));
  const kurse = $derived(d.kurse.filter((k) => s && k.schueler.includes(s.id) && !k.archiviert));
  let kursId = $state(page.url.searchParams.get('kurs') ?? '');
  const kurs = $derived(kurse.find((k) => k.id === kursId) ?? kurse[0]);
  const fos = $derived(kurs?.profil === 'FOS');
  const b = $derived(kurs && s ? konferenzBlatt(d, kurs, s.id) : null);
  const ns = $derived(kurs && s ? notenstand(kurs, s.id) : null);
  const bausteine = $derived(b && kurs && s ? haeufigeBausteine(d.mitarbeit, kurs.id, s.id, b.raum.von, b.raum.bis) : []);
  // PB10: Vorschlag aus den eigenen Bausteinen, bearbeitbar, wird nicht gespeichert und nicht mitgedruckt
  const vorschlag = $derived(b && kurs && s ? formulierung(haeufigeBausteine(d.mitarbeit, kurs.id, s.id, b.raum.von, b.raum.bis, 20), bausteineVon(d.einstellungen), kurs.fach) : '');
  let eigener = $state<string | null>(null);
  $effect(() => { s?.id; kurs?.id; eigener = null; });
  async function vorschlagKopieren() {
    try { await navigator.clipboard.writeText(eigener ?? vorschlag); zeige('Text kopiert'); } catch { zeige('Kopieren ging nicht, bitte markieren und kopieren'); }
  }
  const davor = $derived(kurs && s ? noteDavor(kurs, s.id) : null);
  const ha = $derived(b && kurs && s ? haZaehler(kurs, s.id, b.raum.von, b.raum.bis) : null);
  const frueher = $derived(s ? fruehereGespraeche(d, s.id) : []);
  // Leistungen, in denen noch niemand etwas hat (z. B. Klausur 2 kommt erst), weglassen
  const geschrieben = $derived((b?.leistungen ?? []).filter((l) => l.schnitt !== null || l.anzeige !== '·'));
  const haAn = istAn(d.einstellungen, 'hausaufgaben');

  // Schalter je Abschnitt, auf dem Gerät gemerkt
  const MERK = 'leo-gespraech-abschnitte';
  function laden(): Record<string, boolean> {
    try { return JSON.parse(localStorage.getItem(geraeteKey(MERK)) ?? '{}'); } catch { return {}; }
  }
  let an = $state<Record<string, boolean>>({ ...Object.fromEntries(ABSCHNITTE.map((a) => [a.id, a.an])), ...laden(), notizen: false });
  const zeigt = (id: AbschnittId) => !!an[id] && (id !== 'hausaufgaben' || haAn);
  function umschalten(id: AbschnittId) {
    an = { ...an, [id]: !an[id] };
    try { const { notizen: _, ...rest } = an; localStorage.setItem(geraeteKey(MERK), JSON.stringify(rest)); } catch { /* ohne Speicher geht es auch */ }
  }

  const PARTNER = ['Schüler', 'Eltern', 'Ausbildungsbetrieb'];
  let mit = $state('Schüler');
  let vereinbart = $state('');
  let festgehalten = $state(false);
  function festhalten() {
    if (!s || !kurs) return;
    d.notizen.push({ id: neueId(), schuelerId: s.id, datum: heuteISO(), text: gespraechsNotiz(kurs, mit === 'Schüler' ? '' : mit, vereinbart) });
    speichern();
    festgehalten = true;
    zeige('Gespräch als Notiz gespeichert');
  }
  async function drucken() {
    // Bei aktivem Sichtschutz kämen die Noten unleserlich aufs Papier
    if (sichtschutz.an) { zeige('Bitte zuerst den Sichtschutz ausschalten.'); return; }
    await tick();
    window.print();
  }
  const heute = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const p = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)} %`);
  const STUFE = ['', 'sehr gut', 'gut', 'mittel', 'schwach', 'kaum'];
</script>

<svelte:head>
  <title>{s ? `${s.vorname} ${s.nachname}` : 'Schüler'} · Gespräch</title>
  <style>
  textarea.eingabe { width: 100%; font-size: 16px; margin-bottom: 8px; }@page { size: A4; margin: 12mm 14mm; }</style>
</svelte:head>

{#if !s || !kurs || !b || !ns}
  <Seitenkopf titel="Schüler nicht gefunden" zurueck={{ href: '/schueler', text: 'Schüler' }} />
{:else}
  {@const n = noteText(ns, fos)}
  <Seitenkopf titel="{s.vorname} {s.nachname}" info="Gespräch · {kurs.klasse || kurs.name} · {kurs.fach} · {b.raum.name}" zurueck={{ href: `/schueler/${s.id}?kurs=${kurs.id}`, text: 'Schülerkarte' }} klein>
    {#snippet rechts()}
      <button class="knopf haupt" onclick={drucken}>Drucken</button>
      <a class="knopf leise" href="/notenstand/{kurs.id}?s={s.id}">Notenstand-Zettel</a>
    {/snippet}
  </Seitenkopf>

  <div class="seite">
    <section class="karte steuer nicht-drucken">
      <div class="zeile umbruch">
        {#if kurse.length > 1}<select class="eingabe" bind:value={kursId} aria-label="Klasse">{#each kurse as k}<option value={k.id}>{k.name}</option>{/each}</select>{/if}
        <span class="klein leise">Auf dem Blatt:</span>
        {#each ABSCHNITTE as a (a.id)}
          {#if a.id !== 'hausaufgaben' || haAn}<button class="pille" aria-pressed={!!an[a.id]} onclick={() => umschalten(a.id)}>{a.name}</button>{/if}
        {/each}
      </div>
      <p class="klein leise">Das Blatt ist zum Zeigen gedacht: nur {s.vorname}s Werte, der Klassenschnitt ohne Namen. „Meine Notizen“ ist jedes Mal wieder aus.{#if frueher.length} Zuletzt gesprochen am {datumKurz(frueher[0].datum)}.{/if}</p>
    </section>

    <article class="blatt">
      <header class="bkopf">
        <div><h1>{s.vorname} {s.nachname}</h1><p class="leise">{kurs.klasse || kurs.name} · {kurs.fach} · {b.raum.name}</p></div>
        <p class="klein leise r">Stand {heute}{d.einstellungen.lehrkraft ? ` · ${d.einstellungen.lehrkraft}` : ''}</p>
      </header>

      {#if zeigt('noten')}
        <section class="ab">
          <h2>Notenstand <span class="klein leise">{fos ? 'Notenpunkte' : 'Noten'}</span></h2>
          <div class="kacheln">
            <div><span class="klein leise">Klausuren Ø</span><b class="zahl sensibel">{zahlText(b.erg.klausuren, fos)}</b></div>
            <div><span class="klein leise">Mündlich Ø</span><b class="zahl sensibel">{zahlText(b.erg.mitarbeit, fos)}</b></div>
            <div><span class="klein leise">Tests und Sonstiges Ø</span><b class="zahl sensibel">{zahlText(b.erg.sl, fos)}</b></div>
            <div class="ges"><span class="klein">{n.vorlaeufig ? 'Gesamt, vorläufig' : 'Endnote'}</span><b class="zahl sensibel">{n.text}</b></div>
          </div>
          <p class="klein leise">Klausuren und sonstige Leistungen zählen je zur Hälfte.{b.erg.nachschreiben.length ? ` Noch nachzuschreiben: ${b.erg.nachschreiben.join(', ')}.` : ''}</p>
          {#if davor}<p class="klein">Zum Vergleich, {davor.halbjahr}: <b class="zahl sensibel">{davor.festgelegt ? davor.wert : zahlText(davor.wert, fos)}</b> <span class="leise">{davor.festgelegt ? '(Endnote)' : '(Stand beim Abschluss, keine Endnote festgelegt)'}</span></p>{/if}
        </section>
      {/if}

      {#if zeigt('verlauf') && geschrieben.length}
        <section class="ab">
          <h2>Leistungen einzeln</h2>
          <table class="tab">
            <thead><tr><th>Leistung</th><th>Datum</th><th class="r">{s.vorname}</th><th class="r">Ø Klasse</th></tr></thead>
            <tbody>{#each geschrieben as l}<tr><td>{l.name} <span class="klein leise">{l.art}</span></td><td>{l.datum ? datumKurz(l.datum) : ''}</td><td class="r fett"><span class="sensibel">{l.anzeige === 'offen' ? 'fehlt' : l.anzeige}</span></td><td class="r leise"><span class="sensibel">{l.schnitt === null ? '–' : zahl(l.schnitt, 1)}</span></td></tr>{/each}</tbody>
          </table>
        </section>
      {/if}

      {#if zeigt('muendlich')}
        <section class="ab">
          <h2>Mündlich</h2>
          <div class="monate">
            {#each b.muendlich as m}
              <div class="monat"><span class="klein leise">{m.name.split(' ')[0]}</span>{#if m.schnitt !== null}<Smiley stufe={Math.round(m.schnitt) as Stufe} groesse={26} /><span class="klein">{m.anzahl}×</span>{:else}<span class="leer">–</span><span class="klein leise">0×</span>{/if}</div>
            {/each}
          </div>
          {#if bausteine.length}<p class="klein">Häufig notiert: {#each bausteine as x, i}<span class="bs s{x.stufe}">{x.text}{x.anzahl > 1 ? ` (${x.anzahl}×)` : ''}</span>{i < bausteine.length - 1 ? ' ' : ''}{/each}</p>{/if}
          <p class="klein leise">Smiley = Durchschnitt des Monats ({STUFE[1]} bis {STUFE[5]}), Zahl = wie oft bewertet.</p>
        </section>
        {#if vorschlag}
          <section class="ab nicht-drucken sensibel-mehr">
            <h2>Formulierungsvorschlag</h2>
            <textarea class="eingabe" rows="5" aria-label="Formulierungsvorschlag" value={eigener ?? vorschlag} oninput={(e) => (eigener = e.currentTarget.value)}></textarea>
            <button type="button" class="pille" onclick={vorschlagKopieren}>Kopieren</button>
            <p class="klein leise">Aus deinen Textbausteinen, ohne KI. Nur zum Anpassen und Kopieren, wird nicht mitgedruckt.</p>
          </section>
        {/if}
      {/if}

      {#if zeigt('fehlzeiten')}
        <section class="ab">
          <h2>Fehlzeiten</h2>
          <p><b>{b.fz.stunden} Stunden</b> gefehlt{b.fz.basis.gehalten ? ` von ${b.fz.basis.gehalten} (${p(b.fz.quote)})` : ''}: entschuldigt {b.std.E}, unentschuldigt {b.std.UE}{b.std.offen ? `, noch offen ${b.std.offen}` : ''}.{#if mitKonferenz(kurs)}{' '}<span class="leise">Grenze 30 %, auch entschuldigte zählen.</span>{/if}</p>
          {#if b.tage.length}<p class="klein leise">Fehltage: {[...new Set(b.tage.map((t) => t.datum))].map((x) => datumKurz(x)).join(', ')}</p>{/if}
        </section>
      {/if}

      {#if zeigt('verspaetung')}
        <section class="ab">
          <h2>Verspätungen</h2>
          {#if b.versp.anzahl}<p><b>{b.versp.anzahl}×</b> zu spät, zusammen {b.versp.minuten} Minuten <span class="klein leise">({b.versp.liste.map((v) => datumKurz(v.datum)).join(', ')})</span></p>{:else}<p class="leise">Keine.</p>{/if}
        </section>
      {/if}

      {#if zeigt('hausaufgaben') && ha}
        <section class="ab">
          <h2>Hausaufgaben</h2>
          {#if ha.fehlt || ha.teils}<p>{ha.fehlt ? `${ha.fehlt}× nicht gemacht` : ''}{ha.fehlt && ha.teils ? ', ' : ''}{ha.teils ? `${ha.teils}× unvollständig` : ''} <span class="klein leise">({ha.tage.map((x) => datumKurz(x)).join(', ')})</span></p>{:else}<p class="leise">Immer dabei, soweit kontrolliert.</p>{/if}
        </section>
      {/if}

      {#if zeigt('notizen')}
        <section class="ab">
          <h2>Meine Notizen</h2>
          {#each b.notizen as x}<p class="klein"><span class="leise">{datumKurz(x.datum)}</span> {x.text}</p>{:else}<p class="leise">Keine Notizen in diesem Halbjahr.</p>{/each}
        </section>
      {/if}

      <section class="ab vereinbart">
        <h2>Vereinbarungen</h2>
        <textarea class="eingabe nicht-drucken" rows="3" bind:value={vereinbart} placeholder="z. B. Vokabeln täglich 10 Minuten, Referat bis 15.01. abgeben"></textarea>
        {#if vereinbart.trim()}<p class="nur-drucken">{vereinbart}</p>{:else}<div class="nur-drucken linien"><i></i><i></i><i></i><i></i></div>{/if}
        <div class="unterschrift nur-drucken"><span>Datum</span><span>Unterschrift Schüler/-in</span><span>Unterschrift Lehrkraft</span></div>
      </section>
    </article>

    <section class="karte nicht-drucken festhalten">
      <div class="zeile umbruch">
        <span class="klein leise">Gespräch mit</span>
        {#each PARTNER as x}<button class="pille" aria-pressed={mit === x} onclick={() => (mit = x)}>{x}</button>{/each}
        <span class="raum"></span>
        {#if festgehalten}<span class="klein akzent">✓ als Notiz gespeichert</span>{:else}<button class="knopf haupt" onclick={festhalten}>Gespräch festhalten</button>{/if}
      </div>
      <p class="klein leise">Speichert „Gespräch ({kurs.fach}{mit === 'Schüler' ? '' : `, mit ${mit}`}) …“ mit den Vereinbarungen und dem heutigen Datum als Notiz an {s.vorname}. Beim nächsten Gespräch steht oben „zuletzt gesprochen am …“.</p>
    </section>
  </div>
{/if}

<style>
  .seite { padding: 16px 24px 80px; display: flex; flex-direction: column; gap: 14px; max-width: 900px; }
  .umbruch { flex-wrap: wrap; }
  .steuer .zeile { gap: 8px; }
  .blatt { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 24px 28px; display: flex; flex-direction: column; gap: 18px; }
  .bkopf { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 2px solid var(--leo-akzent); padding-bottom: 10px; }
  .bkopf h1 { margin: 0; font-size: var(--leo-text-xl); }
  .bkopf p { margin: 2px 0 0; }
  .r { text-align: right; }
  h2 { font-size: var(--leo-text-m); margin: 0 0 8px; }
  .ab p { margin: 4px 0; }
  .kacheln { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
  .kacheln div { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); }
  .kacheln b { font-size: var(--leo-text-xl); line-height: 1.15; }
  .kacheln .ges { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); color: var(--leo-akzent); }
  .tab { width: 100%; border-collapse: collapse; }
  .tab th { text-align: left; font-weight: 500; color: var(--leo-leise); font-size: var(--leo-text-s); border-bottom: 1px solid var(--leo-linie); padding: 4px 6px 4px 0; }
  .tab th.r, .tab td.r { text-align: right; }
  .tab td { padding: 6px 6px 6px 0; border-bottom: 1px solid var(--leo-linie-fein); font-variant-numeric: tabular-nums; }
  .fett { font-weight: 650; }
  .monate { display: flex; gap: 14px; flex-wrap: wrap; margin-bottom: 6px; }
  .monat { display: flex; flex-direction: column; align-items: center; gap: 2px; min-width: 44px; }
  .monat .leer { height: 26px; line-height: 26px; color: var(--leo-leise); }
  .bs { display: inline-block; padding: 2px 8px; margin: 2px 0; border-radius: var(--leo-r-pill); background: var(--leo-flaeche-leise); }
  .bs.s1, .bs.s2 { background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .bs.s4, .bs.s5 { background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .vereinbart textarea { width: 100%; resize: vertical; }
  .akzent { color: var(--leo-akzent); font-weight: 600; }
  .festhalten .zeile { gap: 8px; }
  .nur-drucken { display: none; }
  @media (max-width: 900px) { .seite { padding: 12px 16px 80px; } }
  @media (max-width: 600px) {
    .blatt { padding: 16px; }
    .kacheln { grid-template-columns: 1fr 1fr; }
    .bkopf { flex-direction: column; }
    .bkopf .r { text-align: left; }
  }
  @media print {
    :global(nav), :global(.kopf) { display: none !important; }
    :global(main) { margin: 0 !important; padding: 0 !important; }
    :global(body) { background: #fff !important; }
    .nicht-drucken { display: none !important; }
    .nur-drucken { display: block; }
    .seite { padding: 0; max-width: none; }
    .blatt { border: 0; padding: 0; gap: 12px; }
    .ab { break-inside: avoid; }
    .kacheln .ges, .bs, .bkopf { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .linien i { display: block; height: 9mm; border-bottom: .5pt solid #888; }
    .unterschrift { display: flex; gap: 10mm; margin-top: 14mm; }
    .unterschrift span { flex: 1; border-top: .5pt solid #333; padding-top: 1mm; font-size: 8.5pt; color: #555; }
  }
</style>
