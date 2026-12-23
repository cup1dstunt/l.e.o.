<script lang="ts">
  import { KORREKTUR_TAGE, rueckgabeDatum } from '$lib/cockpit';
  import { freiBerlin } from '$lib/ferien';
  // Klausurauswertung (Phase 4, P12, E156): eine Klausur einer Klasse. Leistungsspiegel wie auf dem Vordruck, Drittel-Regel,
  // was mitgeht (3 Arbeiten oder alle), Angaben für den Vordruck, Stand der Abgabe. Drucken = vorausgefüllter Vordruck.
  // Nur eigene Daten (E29). Rechnung in $lib/klausur.ts.
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { tick } from 'svelte';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app, speichern } from '$lib/speicher.svelte';
  import { schuelerVon, namenIn, datumKurz, heuteISO } from '$lib/hilfen';
  import { zahl } from '$lib/rechnen';
  import { spiegelNote } from '$lib/auswertung';
  import { klausurErgebnis, auswahl, vordruck, hoechstensAusfaelle, SPIEGEL_SPALTEN, FBL_PUNKTE } from '$lib/klausur';
  import type { KlausurAngaben } from '$lib/typen';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id));
  const klausuren = $derived((kurs?.leistungen ?? []).filter((l) => l.gruppe === 'klausuren'));
  const l = $derived(klausuren.find((x) => x.id === page.url.searchParams.get('l')) ?? klausuren[klausuren.length - 1]);
  const fos = $derived(kurs?.profil === 'FOS');
  const liste = $derived(kurs ? schuelerVon(d, kurs) : []);
  const nameVon = $derived(namenIn(liste));
  const wer = (sid: string) => liste.find((s) => s.id === sid);
  const nm = (sid: string) => { const s = wer(sid); return s ? nameVon(s) : '?'; };
  const erg = $derived(kurs && l ? klausurErgebnis(kurs, l, liste.map((s) => s.id)) : null);
  const drei = $derived(kurs && l && erg ? auswahl(kurs.profil, erg.werte, l.klausur?.auswahl, nm) : []);
  const genehmigung = $derived(!!erg?.genehmigung);
  let andererVordruck = $state(false);
  const druckArt = $derived<'einreichen' | 'genehmigung'>(genehmigung !== andererVordruck ? 'genehmigung' : 'einreichen');
  const vd = $derived(kurs && l && erg ? vordruck(kurs, l, erg, d.einstellungen.lehrkraft ?? '') : null);
  const max = $derived(erg ? Math.max(1, ...erg.spalten, erg.nicht.length) : 1);
  let offenSpalte = $state<number | null>(null);

  const wert = (w: number) => (fos || Number.isInteger(w) ? String(w) : zahl(w));
  const p = (x: number) => `${Math.round(x * 100)} %`;
  const datumLang = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const ART = { gut: 'gut', durchschnittlich: 'durchschnittlich', schwach: 'schwach' } as const;

  function angabe<K extends keyof KlausurAngaben>(k: K, v: KlausurAngaben[K]) {
    if (!l) return;
    const a = (l.klausur ??= {});
    if (v === '' || v === undefined) delete a[k]; else a[k] = v;
    speichern();
  }
  // Korrektur-Uhr (D9, E195)
  const frist = $derived(d.einstellungen.korrekturTage ?? KORREKTUR_TAGE);
  const rueckgabeBis = (datum: string) => rueckgabeDatum(datum, frist, freiBerlin(datum, new Date(Date.parse(datum + 'T12:00') + 240 * 86_400_000).toISOString().slice(0, 10), d.einstellungen.ferienBerlin, d.einstellungen.ferien));
  function fristSetzen(t: number) {
    if (t === KORREKTUR_TAGE) delete d.einstellungen.korrekturTage; else d.einstellungen.korrekturTage = t;
    speichern();
  }
  function tauschen(i: number, sid: string) {
    if (!l) return;
    const neu = drei.map((a) => a.sid);
    neu[i] = sid;
    angabe('auswahl', neu);
  }
  function lehrkraft(v: string) {
    d.einstellungen.lehrkraft = v.trim() || undefined;
    speichern();
  }
  function namenSpalte(i: number) {
    if (!erg) return [];
    if (i === 6) return erg.nicht;
    return erg.werte.filter((a) => spiegelNote(kurs!.profil, a.wert) - 1 === i).map((a) => a.sid);
  }

  async function drucken() {
    await tick();
    window.print();
  }
</script>

<svelte:head>
  <title>{l?.name ?? 'Klausur'} · Auswertung</title>
  {#if druckArt === 'einreichen'}<style>@page { size: A4 landscape; margin: 12mm 16mm; }</style>{:else}<style>@page { size: A4; margin: 14mm 18mm 14mm 20mm; }</style>{/if}
</svelte:head>

{#if !kurs}
  <Seitenkopf titel="Klasse nicht gefunden" zurueck={{ href: '/klassen', text: 'Klassen' }} />
{:else if !l || !erg || !vd}
  <Seitenkopf titel="Keine Klausur" zurueck={{ href: `/kurs/${kurs.id}`, text: 'Notenbuch' }} />
  <div class="seite"><p class="karte leise">In {kurs.name} gibt es noch keine Klausur. Im Notenbuch eine Leistung der Art „Klausur“ anlegen.</p></div>
{:else}
  <Seitenkopf titel={l.name} info="{kurs.klasse || kurs.name} · {kurs.fach}{l.datum ? ' · ' + datumLang(l.datum) : ''} · Klausurauswertung" zurueck={{ href: `/kurs/${kurs.id}`, text: 'Notenbuch' }} klein>
    {#snippet rechts()}
      <button class="knopf haupt" onclick={drucken} disabled={!erg.bewertet}><span class="lang">{druckArt === 'genehmigung' ? 'Genehmigung' : 'Einreichbogen'} </span>drucken</button>
    {/snippet}
  </Seitenkopf>

  <div class="seite nicht-drucken">
    {#if klausuren.length > 1}
      <div class="wahl" role="group" aria-label="Klausur wählen">
        {#each klausuren as k (k.id)}<button class="pille" aria-pressed={k.id === l.id} onclick={() => goto(`/klausur/${kurs.id}?l=${k.id}`, { replaceState: true, noScroll: true })}>{k.name}{k.klausur?.abgegeben ? ' ✓' : ''}</button>{/each}
      </div>
    {/if}

    <section class="karte ergebnis">
      {#if !erg.bewertet}
        <p class="leise">Noch keine Noten in dieser Klausur. Sobald du im Notenbuch einträgst, steht hier der Leistungsspiegel.</p>
      {:else}
        <div class="urteil" class:gen={genehmigung}>
          <span class="klein">{erg.vollstaendig ? 'Ergebnis' : 'Vorläufig'}</span>
          <b>{genehmigung ? 'Genehmigung nötig' : 'Einreichen'}</b>
          <span class="klein">{erg.ausfaelle} von {erg.bewertet} {fos ? 'unter 5 NP' : 'schlechter als 4'} ({p(erg.ausfaelle / erg.bewertet)}) · {genehmigung ? 'mehr als ein Drittel' : `einreichen bis ${hoechstensAusfaelle(erg.bewertet)}`}</span>
        </div>
        <div class="kennzahlen">
          <div><span class="klein leise">Schnitt</span><b class="zahl">{erg.schnitt === null ? '–' : zahl(erg.schnitt, 1)}</b><span class="klein leise">{fos ? 'NP' : 'Note'}</span></div>
          <div><span class="klein leise">bewertet</span><b class="zahl">{erg.bewertet}</b><span class="klein leise">von {liste.length}</span></div>
          <div><span class="klein leise">nicht mitgeschrieben</span><b class="zahl">{erg.nicht.length}</b><span class="klein leise">E, offen, UE</span></div>
        </div>
      {/if}
      {#if erg.bewertet && !erg.vollstaendig}
        <p class="klein vorl">Noch nicht fertig: {[erg.leer.length && `${erg.leer.length} ohne Eintrag (${erg.leer.map(nm).join(', ')})`, erg.nicht.filter((s) => kurs.zellen[`${l.id}:${s}`]?.status !== 'UE').length && `${erg.nicht.filter((s) => kurs.zellen[`${l.id}:${s}`]?.status !== 'UE').length} Nachschreiben offen`].filter(Boolean).join(' · ')}. Nachgeschriebene Noten zählen mit, sobald sie im Notenbuch stehen.</p>
      {/if}
    </section>

    <section class="karte rueckgabe-karte nicht-drucken">
      <h2>Rückgabe</h2>
      <!-- Korrektur-Uhr (D9, E195): Rückgabe an die Klasse, Heute erinnert bis dahin -->
      <div class="zeile umbruch rueckgabe">
        {#if l.klausur?.zurueck}
          <span class="marke ok">✓ zurückgegeben am {datumKurz(l.klausur.zurueck)}</span>
          <button class="link klein" onclick={() => angabe('zurueck', undefined)}>zurücknehmen</button>
        {:else}
          <button class="knopf leise" onclick={() => angabe('zurueck', heuteISO())}>Heute zurückgegeben</button>
          {#if l.datum}<span class="klein">Rückgabe bis {datumKurz(rueckgabeBis(l.datum))}</span>{/if}
        {/if}
        <label class="klein leise">Rückgabe nach
          <select class="eingabe klein" value={String(frist)} onchange={(e) => fristSetzen(Number(e.currentTarget.value))}>
            {#each [7, 10, 14, 21, 28] as t}<option value={String(t)}>{t} Tagen</option>{/each}
          </select>
        </label>
      </div>
      <p class="klein leise">Bis zur Rückgabe zeigt Heute „korrigiert 9 von 14 · Rückgabe in 6 Tagen“. Die Frist gilt für alle Klausuren, Ferien zählen nicht mit.</p>
    </section>
    {#if erg.bewertet}
      <section class="karte spiegel">
        <h2>Leistungsspiegel</h2>
        <div class="saeulen">
          {#each SPIEGEL_SPALTEN as s, i}
            <button class="sp" class:aus={s.note >= 5} class:an={offenSpalte === i} onclick={() => (offenSpalte = offenSpalte === i ? null : i)} aria-label="{fos ? s.np + ' NP' : 'Note ' + s.note}: {erg.spalten[i]}">
              <b class="zahl n">{erg.spalten[i] || ''}</b>
              <span class="bar"><i style:height="{(erg.spalten[i] / max) * 100}%"></i></span>
              <span class="klein np">{fos ? s.np : '\u00a0'}</span>
              <span class="note">{s.note}</span>
            </button>
          {/each}
          <button class="sp nicht" class:an={offenSpalte === 6} onclick={() => (offenSpalte = offenSpalte === 6 ? null : 6)} aria-label="nicht mitgeschrieben: {erg.nicht.length}">
            <b class="zahl n">{erg.nicht.length || ''}</b>
            <span class="bar"><i style:height="{(erg.nicht.length / max) * 100}%"></i></span>
            <span class="klein np">nicht</span>
            <span class="klein note">mitgeschr.</span>
          </button>
        </div>
        {#if offenSpalte !== null}
          {@const wer2 = namenSpalte(offenSpalte)}
          <p class="klein namen">{offenSpalte === 6 ? 'Nicht mitgeschrieben' : fos ? `${SPIEGEL_SPALTEN[offenSpalte].np} NP` : `Note ${SPIEGEL_SPALTEN[offenSpalte].note}`}: {wer2.length ? wer2.map((sid) => { const a = erg.werte.find((x) => x.sid === sid); const z = kurs.zellen[`${l.id}:${sid}`]; return `${nm(sid)} (${a ? wert(a.wert) : z?.status ?? ''})`; }).join(', ') : 'niemand'}</p>
        {:else}
          <p class="klein leise">Säule antippen zeigt, wer dort steht. Umrandet: nicht bestanden. UE zählt im Notenbuch als {fos ? '0 NP' : 'Note 6'}, auf dem Vordruck als „nicht mitgeschrieben“.</p>
        {/if}
      </section>

      <section class="karte mit">
        <h2>{genehmigung ? 'Zur Genehmigung geben' : 'Zum Einreichen beilegen'}</h2>
        {#if genehmigung}
          <ul class="check">
            <li>Aktenvermerk (2 Seiten), vorausgefüllt</li>
            <li>alle {erg.bewertet} korrigierten Arbeiten</li>
            <li>Erwartungshorizont</li>
          </ul>
          <p class="klein leise">Mehr als ein Drittel hat nicht bestanden, deshalb entscheidet die Abteilungsleitung. Die Fachbereichsleitung gibt vorher ihren Vermerk.</p>
        {:else}
          <p class="klein leise">Einreichbogen plus drei korrigierte Arbeiten. L.E.O. schlägt die beste, eine nah am Schnitt und die schwächste vor; tauschen per Auswahl.</p>
          <ul class="drei">
            {#each drei as a, i (a.art)}
              <li>
                <span class="art {a.art}">{ART[a.art!]}</span>
                <select class="eingabe" value={a.sid} onchange={(e) => tauschen(i, e.currentTarget.value)} aria-label="Arbeit {ART[a.art!]}">
                  {#each [...erg.werte].sort((x, y) => (fos ? y.wert - x.wert : x.wert - y.wert)) as w (w.sid)}<option value={w.sid}>{nm(w.sid)} · {wert(w.wert)}</option>{/each}
                </select>
              </li>
            {/each}
          </ul>
          {#if l.klausur?.auswahl}<button class="link klein" onclick={() => angabe('auswahl', undefined)}>Zurück zum Vorschlag</button>{/if}
        {/if}
        <button class="link klein" onclick={() => (andererVordruck = !andererVordruck)}>{andererVordruck ? 'Wieder den passenden Vordruck nehmen' : genehmigung ? 'Trotzdem nur den Einreichbogen drucken' : 'Genehmigungsformular drucken'}</button>
      </section>

      <section class="karte angaben">
        <h2>Angaben für den Vordruck</h2>
        <div class="felder">
          <label class="feld"><span>Nr. der Arbeit</span><input value={l.klausur?.nr ?? ''} onchange={(e) => angabe('nr', e.currentTarget.value.trim())} placeholder="z. B. 1" /></label>
          <label class="feld"><span>Dauer (Minuten)</span><input inputmode="numeric" value={l.klausur?.dauer ?? ''} onchange={(e) => angabe('dauer', e.currentTarget.value.trim())} placeholder="z. B. 90" /></label>
          <label class="feld breit"><span>Thema</span><input value={l.klausur?.thema ?? ''} onchange={(e) => angabe('thema', e.currentTarget.value.trim())} placeholder="z. B. Lineare Funktionen" /></label>
          {#if druckArt === 'genehmigung'}
            <label class="feld"><span>Stoff behandelt in … Std.</span><input inputmode="numeric" value={l.klausur?.stunden ?? ''} onchange={(e) => angabe('stunden', e.currentTarget.value.trim())} placeholder="je 45 min" /></label>
            <label class="feld"><span>im Fachsemester</span><input value={l.klausur?.fachsemester ?? ''} onchange={(e) => angabe('fachsemester', e.currentTarget.value.trim())} /></label>
          {/if}
          <label class="feld breit"><span>Dein Name (für alle Vordrucke)</span><input value={d.einstellungen.lehrkraft ?? ''} onchange={(e) => lehrkraft(e.currentTarget.value)} placeholder="z. B. K. Mustermann" /></label>
        </div>
        <p class="klein leise">Klasse, Fach, Datum und Leistungsspiegel kommen aus dem Notenbuch{l.datum ? '' : ' (diese Klausur hat noch kein Datum)'}. Leere Felder bleiben auf dem Ausdruck frei zum Ausfüllen.</p>
      </section>

      <section class="karte stand">
        <h2>Stand</h2>
        <div class="zeile umbruch">
          {#if l.klausur?.abgegeben}
            <span class="marke ok">✓ {genehmigung ? 'zur Genehmigung gegeben' : 'eingereicht'} am {datumKurz(l.klausur.abgegeben)}</span>
            <button class="link klein" onclick={() => angabe('abgegeben', undefined)}>zurücknehmen</button>
          {:else}
            <button class="knopf leise" onclick={() => angabe('abgegeben', heuteISO())}>Heute {genehmigung ? 'zur Genehmigung gegeben' : 'eingereicht'}</button>
          {/if}
          {#if genehmigung && l.klausur?.abgegeben}
            {#if l.klausur?.genehmigt}
              <span class="marke ok">✓ genehmigt am {datumKurz(l.klausur.genehmigt)}</span>
              <button class="link klein" onclick={() => angabe('genehmigt', undefined)}>zurücknehmen</button>
            {:else}
              <button class="knopf leise" onclick={() => angabe('genehmigt', heuteISO())}>Heute genehmigt</button>
            {/if}
          {/if}
        </div>
        <p class="klein leise">Nur für dich als Merker; im Notenbuch steht dann ✓ an der Klausur.</p>
      </section>
    {/if}
  </div>

  <!-- Vordrucke (nur beim Drucken sichtbar), nachgebaut nach den Schulvorlagen aus EWH -->
  {#if druckArt === 'einreichen'}
    <div class="vordruck quer nur-drucken">
      <div class="vkopf"><h1 class="unterstrichen">Einreichen von Klassenarbeiten</h1><img src="/schullogo.png" alt="" /></div>
      <div class="vzeile"><span><b class="gross">Klasse:</b> <u>{vd.klasse}</u></span><span><b class="gross">Fach:</b> <u>{vd.fach}</u></span></div>
      <div class="vunter">
        <div><div class="linie">{vd.datumNr}</div><small>Datum und Nr./Semester der Klassenarbeit</small></div>
        <div><div class="linie"></div><small>Unterschrift</small></div>
      </div>
      {@render spiegelTabelle()}
      <div class="vunter">
        <div><h2>1. Kontrolle durch den F- bzw. FB-Leiter/-in</h2><div class="linie"></div><small>Datum, Unterschrift</small></div>
        <div><h2>2. Kontrolle durch den Abt.-Leiter/-in</h2><div class="linie"></div><small>Datum, Unterschrift</small></div>
      </div>
      <p class="vhinweis">– Bemerkungen siehe Rückseite! –</p>
      <div class="vfuss"><span>Vorlage: Klassenarbeiten_Einreichen (Stand Jan-26)</span><span>Fachlehrkraft: {vd.lehrkraft}</span><span>Beigelegt: {drei.map((a) => `${nm(a.sid)} (${wert(a.wert)})`).join(', ')}</span><span>erstellt am {datumLang(heuteISO())} mit L.E.O.</span></div>
    </div>
  {:else}
    <div class="vordruck hoch nur-drucken">
      <div class="vkopf rechts"><img src="/schullogo.png" alt="" /></div>
      <h1>Aktenvermerk - Genehmigung der schriftlichen Klassenarbeit</h1>
      <div class="vzeile"><span>Klasse <u>{vd.klasse}</u></span><span>Fach <u>{vd.fach}</u></span></div>
      <div class="vzeile"><span>Datum und Nr. der Arbeit <u>{vd.datumNr || ' '.repeat(30)}</u></span><span>im Fachsemester <u>{vd.fachsemester || ' '.repeat(16)}</u></span></div>
      <div class="vzeile"><span>Fachlehrer/-innen <u>{vd.lehrkraft || ' '.repeat(50)}</u></span></div>
      <p>Leistungsspiegel</p>
      {@render spiegelTabelle()}
      <ol>
        <li>Thema der Klassenarbeit <u>{vd.thema || ' '.repeat(60)}</u></li>
        <li>Der in der Klassenarbeit geprüfte Unterrichtsstoff wurde im aktuellen Semester <u>{vd.stunden || ' '.repeat(8)}</u> Unterrichtsstunden je 45 Minuten behandelt.</li>
        <li>Dauer der Klassenarbeit: <u>{vd.dauer || ' '.repeat(8)}</u> Minuten</li>
      </ol>
      <div class="vunter ende">
        <div><div class="linie">{datumLang(heuteISO())}</div><small>Datum/Unterschrift Lehrer/-in</small></div>
        <div class="anlagen"><u>Anlagen</u><br />korrigierte Klausuren<br />ggf. Erwartungshorizont</div>
      </div>
      <div class="vermerk">
        <h2>Vermerk des/der Fachbereichsleiter/-in</h2>
        <table class="jn">
          <thead><tr><th></th><th>Ja</th><th>Nein</th></tr></thead>
          <tbody>
            {#each FBL_PUNKTE as t}<tr><td>{t}</td><td>☐</td><td>☐</td></tr>{/each}
            <tr class="abstand"><td>Der Fachbereichsleiter /die Fachbereichsleiterin empfiehlt die Klassenarbeit zu genehmigen.</td><td>☐</td><td>☐</td></tr>
          </tbody>
        </table>
        <div class="vunter"><div><div class="linie"></div><small>Datum / Unterschrift Fachbereichsleiter/-in</small></div><div class="bw">b. w.</div></div>
      </div>
      <div class="seite2">
        <div class="vkopf rechts"><img src="/schullogo.png" alt="" /></div>
        <h2>Vermerk der Abteilungsleiter/-in</h2>
        <table class="jn"><thead><tr><th></th><th>Ja</th><th>Nein</th></tr></thead><tbody><tr><td>Die Klassenarbeit wird genehmigt.</td><td>☐</td><td>☐</td></tr></tbody></table>
        <p><u>Begründung:</u></p>
        <div class="kasten" style:height="70mm"></div>
        <div class="vunter"><div><div class="linie"></div><small>Datum / Unterschrift Abteilungsleiter/-in</small></div><div></div></div>
        <p><u>Sonstige Bemerkungen:</u></p>
        <div class="kasten" style:height="55mm"></div>
        <p class="vklein">Klasse {vd.klasse}, {vd.fach}, {vd.datumNr} – {vd.bewertet} bewertet (mit Nachschreibeklausur), davon {vd.ausfaelle} {fos ? 'mit 0–4 Notenpunkten' : 'mit Note 5 oder 6'}. Erstellt am {datumLang(heuteISO())} mit L.E.O.</p>
      </div>
    </div>
  {/if}
{/if}

{#snippet spiegelTabelle()}
  {#if vd}
    <table class="vspiegel">
      <tbody>
        <tr class="oben"><td class="lbl">Notenpunkte</td>{#each SPIEGEL_SPALTEN as s, i}<td class:box={s.note >= 5} class:aus={i === 4}>{s.np}</td>{/each}<td class="box rand nichtz" rowspan="2">nicht<br />mitgeschrieben</td></tr>
        <tr class="fett"><td class="lbl">Note</td>{#each SPIEGEL_SPALTEN as s, i}<td class:aus={i === 4}>{s.note}</td>{/each}</tr>
        <tr class="unten"><td class="lbl"></td>{#each SPIEGEL_SPALTEN as s, i}<td class:box={s.note >= 5} class:aus={i === 4}>{vd.spalten[i]}</td>{/each}<td class="box rand">{vd.nicht}</td></tr>
      </tbody>
    </table>
  {/if}
{/snippet}

<style>
  .seite { padding: 16px 24px 80px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; max-width: calc(1180px * var(--leo-weit, 1)); }
  .wahl, .ergebnis { grid-column: 1 / -1; }
  .wahl { display: flex; gap: 8px; flex-wrap: wrap; }
  h2 { font-size: var(--leo-text-m); margin: 0 0 10px; }
  .ergebnis { display: flex; flex-wrap: wrap; align-items: stretch; gap: 14px 28px; }
  .urteil { display: flex; flex-direction: column; justify-content: center; gap: 2px; padding: 12px 18px; border-radius: var(--leo-r-m); background: var(--leo-akzent-hell); color: var(--leo-akzent); min-width: 260px; }
  .urteil b { font-size: var(--leo-text-xl); line-height: 1.15; }
  .urteil.gen { background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .kennzahlen { display: flex; gap: 28px; align-items: center; flex-wrap: wrap; }
  .kennzahlen div { display: flex; flex-direction: column; }
  .kennzahlen b { font-size: var(--leo-text-xl); line-height: 1.2; }
  .vorl { flex-basis: 100%; margin: 0; color: #8a6200; }
  .saeulen { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; align-items: end; }
  .sp { display: flex; flex-direction: column; align-items: center; gap: 4px; background: none; border: 1px solid transparent; border-radius: var(--leo-r-s); padding: 6px 2px; cursor: pointer; color: var(--leo-tinte); min-height: var(--leo-ziel-touch); }
  .sp.an { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); }
  .sp .n { min-height: 1.3em; }
  .bar { width: 70%; height: 110px; display: flex; align-items: flex-end; background: var(--leo-flaeche-leise); border-radius: 4px; overflow: hidden; }
  .bar i { display: block; width: 100%; background: var(--leo-akzent); border-radius: 4px 4px 0 0; }
  .sp.aus .bar { outline: 2px solid var(--leo-warnung); outline-offset: -2px; }
  .sp.aus .bar i { background: var(--leo-warnung); }
  .sp.nicht .bar i { background: var(--leo-marke-grau); }
  .sp .note { font-weight: 650; text-align: center; line-height: 1.15; height: 1.5rem; display: flex; align-items: center; }
  .sp .np { height: 1.2rem; white-space: nowrap; }
  .sp.nicht .note { font-weight: 500; color: var(--leo-leise); }
  .sp .np { color: var(--leo-leise); }
  .namen { margin: 10px 0 0; }
  .check { margin: 0 0 8px; padding-left: 20px; }
  .check li { margin: 4px 0; }
  .drei { list-style: none; margin: 8px 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .drei select { width: 100%; min-height: 40px; padding: 6px 10px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); color: var(--leo-tinte); font: inherit; }
  .drei select:focus { outline: 2px solid var(--leo-akzent); outline-offset: -1px; }
  .drei li { display: grid; grid-template-columns: 130px minmax(0, 1fr); gap: 10px; align-items: center; }
  .art { font-size: var(--leo-text-s); font-weight: 650; padding: 4px 10px; border-radius: var(--leo-r-pill); text-align: center; background: var(--leo-flaeche-leise); }
  .art.gut { background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .art.schwach { background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); cursor: pointer; text-decoration: underline; display: block; }
  .felder { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); /* EF7: Eingaben dürfen die Seite nicht verbreitern */ gap: 10px 14px; margin-bottom: 8px; }
  .felder .breit { grid-column: 1 / -1; }
  .felder :global(input) { min-width: 0; width: 100%; box-sizing: border-box; }
  .umbruch { flex-wrap: wrap; }
  .marke { padding: 6px 12px; border-radius: var(--leo-r-pill); font-weight: 600; }
  .marke.ok { background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .nur-drucken { display: none; }
  @media (max-width: 900px) {
    .seite { grid-template-columns: minmax(0, 1fr); padding: 12px 16px 80px; }
  }
  @media (max-width: 480px) {
    .lang { display: none; }
    .urteil { min-width: 0; flex: 1 1 100%; }
    .kennzahlen { gap: 18px; }
    .bar { height: 80px; width: 80%; }
    .saeulen { gap: 2px; }
    .sp .note.klein { font-size: 11px; }
    .felder { grid-template-columns: 1fr; }
    .drei li { grid-template-columns: 1fr; gap: 4px; }
    .art { justify-self: start; }
  }

  /* ---------- Vordruck ---------- */
  @media print {
    :global(nav), :global(.kopf), :global(.hinweisleiste), :global(.speicherstand) { display: none !important; }
    :global(main) { margin: 0 !important; padding: 0 !important; }
    :global(body) { background: #fff !important; }
    .nicht-drucken { display: none !important; }
    .nur-drucken { display: block; }
  }
  .vordruck { font: 10.5pt/1.4 'Inter Variable', Arial, sans-serif; color: #111; }
  .vordruck h1 { font-size: 15pt; margin: 2mm 0 7mm; }
  .vordruck h2 { font-size: 11.5pt; margin: 0 0 6mm; }
  .vordruck .unterstrichen { text-decoration: underline; }
  .vkopf { display: flex; justify-content: space-between; align-items: flex-start; }
  .vkopf.rechts { justify-content: flex-end; border-bottom: .7pt solid #777; padding-bottom: 2mm; margin-bottom: 4mm; }
  .vkopf img { height: 18mm; }
  .hoch .vkopf img { height: 14mm; }
  .vzeile { display: flex; gap: 14mm; margin-bottom: 4mm; }
  .vzeile u { text-decoration: none; border-bottom: .6pt dotted #111; padding: 0 2mm; display: inline-block; min-width: 40mm; }
  .quer .vzeile { margin-bottom: 7mm; }
  .quer .vzeile > span { width: 120mm; }
  .gross { font-size: 14pt; }
  .vunter { display: flex; gap: 14mm; margin-bottom: 7mm; }
  .vunter > div { flex: 1; }
  .vunter.ende { align-items: flex-end; }
  .linie { min-height: 8mm; border-bottom: .7pt solid #111; display: flex; align-items: flex-end; padding: 0 1mm .5mm; }
  .vunter small { font-size: 9pt; display: block; padding-top: .8mm; }
  .vspiegel { width: 100%; border-collapse: collapse; table-layout: fixed; margin: 1mm 0 7mm; }
  .vspiegel td { border: .7pt solid #111; text-align: center; padding: 1.2mm 0; height: 8mm; font-size: 11.5pt; }
  .vspiegel td.lbl { text-align: left; padding-left: 2mm; width: 30mm; }
  .vspiegel td.nichtz { width: 34mm; font-size: 10pt; }
  .vspiegel tr.fett td { font-weight: 700; }
  .vspiegel td.aus { border-left: 2pt solid #111; }
  .vspiegel td.rand { border-right: 2pt solid #111; }
  .vspiegel tr.oben td.box { border-top: 2pt solid #111; }
  .vspiegel tr.unten td.box { border-bottom: 2pt solid #111; }
  .vhinweis { text-align: center; font-weight: 700; font-size: 12pt; margin-top: 4mm; }
  .vfuss { display: flex; justify-content: space-between; gap: 6mm; font-size: 7.5pt; color: #555; margin-top: 8mm; }
  .hoch ol { padding-left: 5mm; margin: 0 0 4mm; }
  .hoch ol li { margin-bottom: 2.5mm; }
  .hoch ol u, .hoch .vzeile u { min-width: 0; }
  .anlagen { font-size: 9.5pt; flex: 0 0 50mm !important; }
  .vermerk { border-top: .7pt solid #111; padding-top: 3mm; }
  .jn { width: 100%; border-collapse: collapse; margin-bottom: 4mm; }
  .jn th { font-weight: 400; width: 14mm; }
  .jn th:first-child { width: auto; }
  .jn td { padding: .8mm 0; }
  .jn td + td { text-align: center; font-size: 13pt; }
  .jn tr.abstand td { padding-top: 4mm; }
  .bw { text-align: right; align-self: flex-end; }
  .seite2 { break-before: page; }
  .kasten { border: .6pt solid #999; margin-bottom: 4mm; box-sizing: border-box; width: 100%; }
  .vklein { font-size: 8pt; color: #555; margin-top: 4mm; }
  .rueckgabe { align-items: center; gap: 8px 12px; }
</style>
