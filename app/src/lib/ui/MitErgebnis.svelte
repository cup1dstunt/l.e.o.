<script lang="ts">
  import M from './M.svelte';
  import { graphSvg, graphFunktion, graphText, haeufigkeitSvg, boxplotSvg, zahlText } from '../../../static/e/mathe.js';
  // Ergebnis einer Blitzfrage (E174). `tafel`: groß, ohne Namen, nur Sichtbares. Sonst (Karte der Lehrkraft): klein, mit Namen,
  // ein Tipp auf ein Wort oder eine Antwort zeigt, wer sie geschrieben hat, und blendet sie an der Tafel aus oder wieder ein.
  import { speichern, mitRufen } from '$lib/speicher.svelte';
  import { galerieFormat, auswerten, grob, sichtbar, texteVon, zahl, LINIE_POLE, FEEDBACK_STUFEN } from '$lib/mitmachen';
  import type { MitAntwort, MitFrage, MitRaum } from '$lib/typen';
  import PartnerErgebnis from './PartnerErgebnis.svelte';

  let { raum, frage, tafel = false, probe = false }: { raum: MitRaum; frage: MitFrage; tafel?: boolean; probe?: boolean } = $props();
  const e = $derived(auswerten(raum, frage, tafel));
  const verdeckt = $derived((frage.art === 'quiz' || frage.art === 'reihenfolge' || frage.art === 'zuordnen') && !frage.aufgeloest); // erst bei der Auflösung
  const buchstabe = (i: number) => String.fromCharCode(65 + i);
  const nameVon = (a: Pick<MitAntwort, 'platz' | 'name'>) => a.name ?? (a.platz >= 0 ? raum.namen[a.platz]?.name : undefined) ?? (raum.anonym ? 'anonym' : '?');
  const werName = (wer: number) => { const a = frage.antworten.find((x) => x.wer === wer); return a ? nameVon(a) : '?'; };
  const ausgeblendet = $derived(frage.antworten.filter((a) => !sichtbar(raum, frage, a)).length);

  let laden = $state(false);
  let dateiFehler = $state('');
  function bytesVon(b64: string) {
    const s = atob(b64);
    const a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  async function herunterladen(a: MitAntwort) {
    if (tafel || laden || raum.beendet || typeof a.wert !== 'object' || !('datei' in a.wert) || !a.wert.datei) return;
    const { typ, key, iv } = a.wert.datei;
    const nr = frage.nr;
    laden = true;
    dateiFehler = '';
    try {
      const { bytes } = await mitRufen<{ bytes: string }>(raum, 'mit/galerie-holen', { id: raum.id, nr, wer: a.wer });
      const aes = await crypto.subtle.importKey('raw', bytesVon(key), 'AES-GCM', false, ['decrypt']);
      const daten = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytesVon(iv) }, aes, bytesVon(bytes));
      if (!galerieFormat(new Uint8Array(daten), typ)) {
        dateiFehler = 'Format nicht erkannt. Bitte um eine neue PDF-, PPTX-, ODP-, DOCX-, JPG- oder PNG-Abgabe.';
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([daten], { type: 'application/octet-stream' }));
      link.download = 'Galerie-' + nr + '-Gruppe-' + a.wer + '.' + typ;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    } catch {
      dateiFehler = 'Download fehlgeschlagen. Prüfe die Verbindung und ob die Abgabe noch aktuell ist.';
    } finally { laden = false; }
  }

  let offen = $state<string | null>(null); // aufgeklapptes Wort in der Karte
  function umschalten(a: MitAntwort) {
    const zeigen = !sichtbar(raum, frage, a);
    a.aus = !zeigen;
    if (zeigen) a.ok = true;
    speichern();
  }
  function wortUmschalten(wort: string, aus: boolean) {
    for (const a of frage.antworten) if (Array.isArray(a.wert) && (a.wert as string[]).some((w) => String(w).toLowerCase() === wort.toLowerCase())) { a.aus = aus; if (!aus) a.ok = true; }
    speichern();
  }
  // Karte: auch ausgeblendete Wörter zeigen (durchgestrichen), damit man sie zurückholen kann
  const alleWoerter = $derived.by(() => {
    if (tafel || frage.art !== 'wortwolke') return [];
    const m = new Map<string, { wort: string; zahl: number; aus: boolean; grob: boolean; wer: MitAntwort[] }>();
    for (const a of frage.antworten) for (const w of (Array.isArray(a.wert) ? a.wert : []) as string[]) {
      const k = w.toLowerCase();
      const x = m.get(k) ?? { wort: w, zahl: 0, aus: true, grob: grob(w), wer: [] };
      x.zahl++;
      x.wer.push(a);
      if (sichtbar(raum, frage, a)) x.aus = false;
      m.set(k, x);
    }
    return [...m.values()].sort((a, b) => b.zahl - a.zahl || a.wort.localeCompare(b.wort, 'de'));
  });
</script>

{#if e.art === 'partner'}
  <PartnerErgebnis {raum} {frage} {e} {tafel} {probe} />
{:else if e.art==='bildpunkt'}
  <div class="bildplan">
    <img src={frage.bild} alt={frage.text} />
    {#each e.punkte as punkt}
      <i aria-hidden="true" style:left={punkt[0]/10+'%'} style:top={punkt[1]/10+'%'}></i>
    {/each}
  </div>
  <p>{e.punkte.length} {e.punkte.length===1?'Markierung':'Markierungen'}</p>
{:else if e.art==='mindmap'}
  <div class="baum">
    <strong><M t={frage.text} /></strong>
    <div class="aeste">
      {#each e.aeste as ast}
        <section>
          <b>{ast.titel}</b>
          {#each ast.knoten as k}
            <span><M t={k.text} />{k.zahl>1?' × '+k.zahl:''}</span>
          {:else}<small>…</small>{/each}
        </section>
      {/each}
    </div>
  </div>
  {#if !tafel}
    <p class="klein">Pro Abgabe alle Begriffe zusammen freigeben. Auf der Tafel werden gleiche Begriffe je Ast gebündelt.</p>
    {#each frage.antworten as a}
      {@const frei = sichtbar(raum,frage,a)}
      <div class="freigabe">
        {#if !raum.anonym}<b>{nameVon(a)}</b>{/if}
        {#each (a.wert as string[]) as wort,i}
          {#if wort}<div>{frage.optionen?.[i]} · {wort}</div>{/if}
        {/each}
        <button type="button" class="pille" aria-pressed={frei} onclick={()=>umschalten(a)}>{frei?'Ausblenden':'Freigeben'}</button>
      </div>
    {/each}
  {/if}
{:else if e.art==='escape' || e.art==='duell'}
  <div class="runden">
    {#if e.art==='escape'}
      <strong>{e.anzahl} {e.anzahl===1?'Team hat':'Teams haben'} alle Schlösser geöffnet</strong>
    {:else}
      <strong>{e.anzahl} {e.anzahl===1?'Duell':'Duelle'} abgeschlossen</strong>
    {/if}
    {#if frage.aufgeloest || !tafel}
      {#each frage.optionen ?? [] as aufgabe,i}
        <div>
          <b>{i+1} · {aufgabe}</b>
          <span>{frage.antwortenSoll?.[i].split('|').join(' / ')}</span>
          {#if e.art==='duell' && e.anzahl}<small>{e.treffer[i]} von {e.anzahl*2} richtig</small>{/if}
        </div>
      {/each}
      {#if e.art==='duell' && !tafel}
        {#each e.punkte as paar,i}<p>Duell {i+1} · A {paar[0]} : {paar[1]} B</p>{/each}
      {/if}
    {:else}<p>Die Lösungen erscheinen nach der Auflösung.</p>{/if}
  </div>
{:else if e.art === 'dialog'}
  {#if !tafel}
    <p class="klein">Nur einzeln freigegebene Beiträge erscheinen ohne Namen an der Tafel.{frage.art === 'peer' ? ' Vorher das Paar um Zustimmung bitten.' : ''}</p>
  {/if}
  <div class="beitraege">
    {#each e.beitraege as beitrag}
      {@const a = beitrag.antwort}
      {@const frei = sichtbar(raum, frage, a)}
      <article>
        {#each beitrag.zeilen as z}
          {#if z.titel}<b>{z.titel}</b>{/if}
          <p><M t={z.text} /></p>
        {/each}
        {#if !tafel}
          {#if frage.art !== 'werkstatt' && !raum.anonym}<small>{nameVon(a)} · </small>{/if}
          <button type="button" class="pille" aria-pressed={frei} onclick={() => umschalten(a)}>{frei ? 'Ausblenden' : 'Freigeben'}</button>
        {/if}
      </article>
    {:else}
      <p>{tafel ? 'Hier erscheinen die freigegebenen Beiträge.' : 'Noch keine Beiträge.'}</p>
    {/each}
  </div>
{:else if e.art === 'argumente'}
  <div class="wand">
    {#each e.spalten as spalte}
      <section>
        <h3>{spalte.seite} · {spalte.karten.length}</h3>
        {#each spalte.karten as karte}
          {@const frei = sichtbar(raum, frage, karte.antwort)}
          <article>
            <b>{karte.argument}</b>
            {#if karte.beleg}<p>{karte.beleg}</p>{/if}
            {#if !tafel}
              <small>{nameVon(karte.antwort)}</small>
              <button type="button" class="pille" aria-pressed={frei} onclick={() => umschalten(karte.antwort)}>{frei ? 'Ausblenden' : 'Freigeben'}</button>
            {/if}
          </article>
        {:else}<p class="klein leise">{tafel ? 'Noch keine Freigabe' : 'Noch kein Beitrag'}</p>{/each}
      </section>
    {/each}
  </div>
{:else if e.art === 'vergleich'}
  <div class="verteilung">
    {#each e.stellen as stelle, i}
      <div>
        <span class:muster={(!tafel || frage.aufgeloest) && stelle.muster}>{i+1}. <M t={stelle.text} /></span>
        {#if !tafel || frage.aufgeloest}
          <b>{stelle.markiert} / {e.anzahl} markiert</b>
          <meter aria-label="Markierungen {i+1}" max={e.anzahl || 1} value={stelle.markiert}></meter>
          {#if stelle.korrektur}<strong>→ <M t={stelle.korrektur} /></strong>
          {:else if stelle.muster}<small>Musterbeleg</small>
          {:else if e.fehler}<small>Satz korrekt</small>{/if}
        {/if}
      </div>
    {/each}
    {#if !tafel && e.fehler && e.anzahl}
      <details><summary>Korrekturvorschläge ansehen</summary>
        {#each frage.antworten as a}
          <b>{nameVon(a)}</b>
          {#each (a.wert as string[]) as s, i}{#if s}<p>{i+1}. <M t={s} /></p>{/if}{/each}
        {/each}
      </details>
    {/if}
  </div>
{:else if e.art === 'karten'}
  <div class="verteilung">
    {#each e.karten as karte}
      <div><b><M t={karte.text} /></b>
        {#each karte.gruppen as g}
          <span>{!tafel || frage.aufgeloest ? g.name + ' · ' + g.n : g.name}</span>
        {/each}
      </div>
    {/each}
  </div>
{:else if e.art === 'budget'}
  <div class="verteilung">
    {#each e.werte as w}
      <div><span><M t={w.text} /></span><b>{w.punkte} P. · {e.gesamt ? Math.round(100*w.punkte/e.gesamt) : 0} %</b>
        <meter aria-label={w.text} min="0" max={e.gesamt || 1} value={w.punkte}></meter>
      </div>
    {/each}
  </div>
{:else if e.art === 'teilpunkte'}
  {#if tafel && !frage.aufgeloest}
    {#if frage.art === 'mehrfach'}
      <ol type="A">{#each e.zeilen as z}<li><M t={z.text} /></li>{/each}</ol>
    {:else}<p>Ergänzt die Lücken auf euren Geräten.</p>{/if}
  {:else}
    <div class="verteilung">
      {#each e.zeilen as z, i}
        <div><span>{frage.art === 'luecken' ? (i + 1) + '. ' : z.richtig ? '✓ ' : '✗ '}<M t={z.text} /></span>
          <b>{z.zahl} / {e.anzahl} {frage.art === 'luecken' ? 'richtig' : 'gewählt'}</b>
          <meter aria-label={z.text} max={e.anzahl || 1} value={z.zahl}></meter>
        </div>
      {/each}
      {#if e.anzahl}<strong>Ø {zahl(e.mittel)} von {e.maximum} Punkten</strong>{/if}
    </div>
    {#if !tafel && !raum.anonym && e.anzahl}
      <details><summary>Punkte je Person</summary>
        {#each e.punkte as x}<p>{werName(x.wer)} · {x.punkte} / {e.maximum}</p>{/each}
      </details>
    {/if}
  {/if}
{:else if e.art === 'balken' && frage.art === 'ampel'}
  <!-- Verständnis-Ampel (E177): drei Felder in Ampelfarben aus den vorhandenen Tönen (Petrol, Stern, Warnung) -->
  <div class="ampel" class:gross={tafel}>
    {#each e.balken as b, i}
      <div class="af a{i}"><b>{b.zahl}</b><span><M t={b.text} /></span>{#if e.anzahl}<i style:width="{b.anteil * 100}%"></i>{/if}</div>
    {/each}
  </div>
  {#if !tafel && !raum.anonym && frage.antworten.length}
    <details class="wer" open={e.balken[2].zahl > 0}><summary class="klein">Wer steht wo?</summary>
      {#each e.balken as b, i}{#if b.zahl}<p class="klein"><b>{b.text}:</b> {frage.antworten.filter((a) => a.wert === i).map(nameVon).join(', ')}</p>{/if}{/each}
    </details>
  {/if}
{:else if e.art === 'zufall'}
  <!-- Zufallsexperiment (E310): alle Versuche zusammen, Marke = Wahrscheinlichkeit -->
  <div class="graphbild" class:gross={tafel}>
    <p><b>{e.versuche}</b> Versuche von {e.anzahl} Handy{e.anzahl === 1 ? '' : 's'} · gestrichelt: Wahrscheinlichkeit</p>
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html haeufigkeitSvg(e.typ, e.summen)}
  </div>
{:else if e.art === 'daten'}
  <!-- Klassendaten (E310): ohne Namen, Kennzahlen mit empirischem Quantil -->
  <div class="graphbild" class:gross={tafel}>
    {#if e.kennzahlen}
      {@const k = e.kennzahlen}
      <p>n = <b>{k.n}</b> · Mittelwert <b>{zahlText(k.mittel)}</b> · Median <b>{zahlText(k.median)}</b><br />
        Minimum {zahlText(k.min)} · unteres Quartil {zahlText(k.q1)} · oberes Quartil {zahlText(k.q3)} · Maximum {zahlText(k.max)}</p>
      <!-- eslint-disable-next-line svelte/no-at-html-tags -->
      {@html boxplotSvg(e.werte)}
    {:else}<p><b>0</b> Antworten</p>{/if}
  </div>
{:else if e.art === 'graph'}
  <!-- „Triff den Graphen“ (E309): Vorgabe gestrichelt, darüber alle Kurven ohne Namen -->
  <div class="graphbild" class:gross={tafel}>
    <p>{#if frage.aufgeloest || !tafel}<M t={'Vorgabe: ' + graphText(e.typ, e.ziel)} /><br /><b>{e.getroffen}</b> von {e.anzahl} getroffen{/if}</p>
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html graphSvg([...e.kurven.map((k) => ({ f: graphFunktion(e.typ, k), art: 'viele' as const })), { f: graphFunktion(e.typ, e.ziel), art: 'ziel' }])}
  </div>
{:else if e.art === 'linie'}
  <!-- Meinungslinie (E177): jeder Punkt eine Person, Strich = Mitte. Mit Vorher-Frage zwei Reihen und die Verschiebung -->
  <div class="linie" class:gross={tafel}>
    {#if e.vorher}
      <div class="reihe vorher"><span class="rn">vorher</span><div class="bahn">{#each e.vorher as w}<i style:left="{w}%"></i>{/each}{#if e.vMitte !== undefined}<b style:left="{e.vMitte}%"></b>{/if}</div></div>
    {/if}
    <div class="reihe"><span class="rn">{e.vorher ? 'nachher' : ''}</span><div class="bahn">{#each e.werte as w}<i style:left="{w}%"></i>{/each}{#if e.mitte !== undefined}<b style:left="{e.mitte}%"></b>{/if}</div></div>
    <div class="reihe pole"><span class="rn"></span><div class="pol"><span>{LINIE_POLE[0]}</span><span>{LINIE_POLE[1]}</span></div></div>
  </div>
  {#if e.mitte !== undefined}
    <p class="mitte">Zustimmung im Schnitt <b>{Math.round(e.mitte)} %</b>{#if e.verschiebung !== undefined}{' · '}{Math.abs(e.verschiebung) < 3 ? 'kaum verändert' : `${e.verschiebung > 0 ? '+' : '−'}${Math.round(Math.abs(e.verschiebung))} Punkte ${e.verschiebung > 0 ? 'mehr Zustimmung' : 'weniger Zustimmung'}`}{/if}{#if e.geaendert}{' · '}{e.geaendert} {e.geaendert === 1 ? 'Person hat' : 'Personen haben'} sich deutlich umentschieden{/if}</p>
  {:else}<p class="leer">Noch keine Antworten.</p>{/if}
  {#if !tafel && !raum.anonym && frage.antworten.length}
    <details class="wer"><summary class="klein">Wer steht wo?</summary>
      <p class="klein">{[...frage.antworten].sort((a, b) => Number(a.wert) - Number(b.wert)).map((a) => `${nameVon(a)} ${a.wert} %`).join(' · ')}</p>
    </details>
  {/if}
{:else if e.art === 'fragenbox'}
  <!-- Fragenbox (E178): meiste Stimmen oben. Karte: wer gefragt hat, ausblenden (Stimmen bleiben, die Frage verschwindet) -->
  <ol class="fbox" class:gross={tafel}>
    {#each e.eintraege.slice(0, tafel ? 60 : 40) as x (x.i)}
      {@const von = frage.antworten.filter((a) => x.wer.includes(a.wer))}
      <li class:aus={!x.zu}><span class="st">▲ {x.stimmen}</span><span class="raum"><M t={x.text} />{#if !tafel && !raum.anonym}<span class="leise klein"> · {von.map(nameVon).join(', ')}</span>{/if}</span>
        {#if !tafel}<button class="link klein" onclick={() => { const zu = x.zu; for (const a of von) { a.aus = zu; if (!zu) a.ok = true; } speichern(); }}>{x.zu ? 'Ausblenden' : 'Zeigen'}</button>{/if}</li>
    {/each}
    {#if !e.eintraege.length}<li class="leer">Noch keine Fragen.</li>{/if}
  </ol>
{:else if e.art === 'feedback'}
  <!-- Feedback (E178): Schnitt je Kriterium von 1 bis 4, keine Note. Kommentare nur für die Lehrkraft -->
  <div class="balken" class:gross={tafel}>
    {#each e.kriterien as k}
      <div class="b"><span class="t">{k.text}</span><span class="spur"><span class="voll" style:width="{k.schnitt ? ((k.schnitt - 1) / 3) * 100 : 0}%"></span></span><span class="z">{k.schnitt === undefined ? '–' : zahl(Math.round(k.schnitt * 10) / 10)}</span></div>
    {/each}
  </div>
  <p class="mitte klein leise">Schnitt von 1 ({FEEDBACK_STUFEN[0]}) bis 4 ({FEEDBACK_STUFEN[3]})</p>
  {#if !tafel}
    {#if e.texte.length || frage.antworten.some((a) => (a.wert as any).t)}
      <ul class="texte">
        {#each frage.antworten.filter((a) => (a.wert as any).t) as a}
          {@const zu = sichtbar(raum, frage, a)}
          <li class:aus={!zu}><span class="raum">{(a.wert as any).t} <span class="leise">· {nameVon(a)}</span></span><button class="link klein" onclick={() => umschalten(a)}>{zu ? 'Ausblenden' : 'Zeigen'}</button></li>
        {/each}
      </ul>
      <p class="klein leise">Kommentare siehst nur du. Gib sie weiter, wenn sie fair sind.</p>
    {/if}
  {/if}
{:else if e.art === 'ordnen'}
  <!-- Reihenfolge und Zuordnen (E178): vor der Auflösung nur die Anzahl, danach je Posten der Anteil richtig -->
  {#if verdeckt && tafel}
    <div class="warte"><b>{e.anzahl}</b> Antwort{e.anzahl === 1 ? '' : 'en'}</div>
    <ul class="posten gross">{#each e.handy as t}<li><M t={t} /></li>{/each}</ul>
    {#if frage.kategorien}<p class="kats">{#each frage.kategorien as k}<span><M t={k} /></span>{/each}</p>{/if}
  {:else}
    <div class="balken" class:gross={tafel}>
      {#each e.posten as p, i}
        <div class="b"><span class="t">{#if frage.art === 'reihenfolge'}<span class="bu">{i + 1}</span>{/if}<M t={p.text} />{#if p.kategorie}<span class="leise">{' → '}<M t={p.kategorie} /></span>{/if}</span>
          <span class="spur"><span class="voll" style:width="{p.anteil * 100}%"></span></span><span class="z">{Math.round(p.anteil * 100)} %</span></div>
      {/each}
    </div>
    {#if e.ganzRichtig !== undefined}<p class="mitte"><b>{Math.round(e.ganzRichtig * 100)} %</b> ganz richtig</p>{/if}
    {#if !tafel && !raum.anonym && frage.antworten.length}
      <details class="wer"><summary class="klein">Wer hat wie viel richtig?</summary>
        <p class="klein">{[...frage.antworten].sort((a, b) => (e.punkte.get(b.wer) ?? 0) - (e.punkte.get(a.wer) ?? 0)).map((a) => `${nameVon(a)} ${e.punkte.get(a.wer) ?? 0}/${e.posten.length}`).join(' · ')}</p>
      </details>
    {/if}
  {/if}
{:else if e.art === 'themen'}
  <!-- Themenvergabe (E178): Tafel zeigt belegte Plätze ohne Namen, die Karte mit Namen und Warteliste -->
  <ul class="themen" class:gross={tafel}>
    {#each e.themen as t}
      <li class:besetzt={t.wer.length >= t.plaetze}><span class="raum">{t.text}{#if !tafel && (t.wer.length || t.warte.length)}<span class="leise klein"> · {t.wer.map(werName).join(', ')}{#if t.warte.length} (wartet: {t.warte.map(werName).join(', ')}){/if}</span>{/if}</span>
        <span class="plaetze">{#each Array(t.plaetze) as _, j}<i class:an={j < t.wer.length}></i>{/each}</span></li>
    {/each}
  </ul>
  <p class="mitte">{e.frei} Platz{e.frei === 1 ? '' : 'e'} frei</p>
{:else if e.art === 'galerie'}
  {#if tafel}
    {#if frage.freigegeben}
      <div class="karten galerie">{#each e.karten as k}<div class="k">{#if k.g}<b class="g">{k.g}</b>{/if}<p><M t={k.t} /></p></div>{/each}</div>
    {:else}<div class="warte"><b>{frage.antworten.length}</b> Ergebnis{frage.antworten.length === 1 ? '' : 'se'} eingegangen. Sie erscheinen erst, wenn deine Lehrkraft sie zeigt.{#if raum.namen.length && !raum.anonym} {frage.antworten.length} von {raum.namen.length} haben abgegeben.{/if}</div>{/if}
  {:else}
    {#if frage.abgabe && frage.abgabe !== 'text'}
      <p class="klein leise">{raum.beendet ? 'Dateien wurden mit dem Raum gelöscht.' : 'Dateien vor dem Beenden des Raums herunterladen. Öffne nur vertrauenswürdige Abgaben.'}</p>
      {#if dateiFehler}<p role="alert">{dateiFehler}</p>{/if}
    {/if}
    <ul class="texte">
      {#each frage.antworten as a}
        {@const zu = !a.aus && !(texteVon(frage, a).some(grob) && !a.ok)}
        <li class:aus={!zu}><span class="raum">{#if (a.wert as any).g}<b>{(a.wert as any).g}:</b> {/if}{(a.wert as any).t} <span class="leise">· {nameVon(a)}</span></span>
          {#if !raum.beendet && typeof a.wert === 'object' && 'datei' in a.wert && a.wert.datei}
            <button type="button" class="link klein" disabled={laden} onclick={() => herunterladen(a)}>{a.wert.datei.typ.toUpperCase()} herunterladen</button>
          {/if}
          <button class="link klein" onclick={() => { a.aus = zu; if (!zu) a.ok = true; speichern(); }}>{zu ? 'Ausblenden' : 'Zeigen'}</button></li>
      {/each}
      {#if !frage.antworten.length}<li class="leise klein">Noch keine Ergebnisse.</li>{/if}
    </ul>
  {/if}
{:else if e.art === 'balken'}
  {#if verdeckt && tafel}
    <div class="warte"><b>{e.anzahl}</b> Antwort{e.anzahl === 1 ? '' : 'en'}</div>
    <ol class="optionen gross">{#each e.balken as b, i}<li><span class="bu">{buchstabe(i)}</span><M t={b.text} /></li>{/each}</ol>
  {:else}
    <div class="balken" class:gross={tafel}>
      {#each e.balken as b, i}
        <div class="b" class:richtig={frage.aufgeloest && b.richtig} class:falsch={frage.aufgeloest && b.richtig === false}>
          <span class="t">{#if frage.art === 'umfrage' || frage.art === 'quiz'}<span class="bu">{buchstabe(i)}</span>{/if}<M t={b.text} />{#if frage.aufgeloest && b.richtig} ✓{/if}</span>
          <span class="spur"><span class="voll" style:width="{b.anteil * 100}%"></span></span>
          <span class="z">{b.zahl}</span>
        </div>
      {/each}
    </div>
    {#if e.schnitt !== undefined}<p class="mitte">Durchschnitt <b>{zahl(e.schnitt)}</b></p>{/if}
    {#if frage.aufgeloest && e.richtigAnteil !== undefined}<p class="mitte"><b>{Math.round(e.richtigAnteil * 100)} %</b> richtig</p>{/if}
    {#if !tafel && !raum.anonym && frage.antworten.length}
      <details class="wer"><summary class="klein">Wer hat was?</summary>
        {#each e.balken as b, i}{#if b.zahl}<p class="klein"><b>{frage.art === 'umfrage' || frage.art === 'quiz' ? buchstabe(i) : b.text}:</b> {frage.antworten.filter((a) => a.wert === i).map(nameVon).join(', ')}</p>{/if}{/each}
      </details>
    {/if}
  {/if}
{:else if e.art === 'woerter'}
  {#if tafel}
    <div class="wolke">
      {#each e.woerter as w, i}<span class="w g{w.groesse} f{i % 4}">{w.wort}</span>{/each}
      {#if !e.woerter.length}<span class="leer">Noch keine Wörter.</span>{/if}
    </div>
  {:else}
    <div class="chips">
      {#each alleWoerter as w}
        <button class="chip" class:aus={w.aus} class:grob={w.grob} aria-expanded={offen === w.wort} onclick={() => (offen = offen === w.wort ? null : w.wort)}>{w.wort} <b>{w.zahl}</b></button>
      {/each}
      {#if !alleWoerter.length}<span class="klein leise">Noch keine Wörter.</span>{/if}
    </div>
    {#each alleWoerter.filter((w) => w.wort === offen) as w}
      <div class="wernotiz">
        <span class="raum">„{w.wort}“ von {[...new Set(w.wer.map(nameVon))].join(', ')}{w.grob && w.aus ? ' · grobes Wort, an der Tafel verborgen' : ''}</span>
        <button class="pille" onclick={() => wortUmschalten(w.wort, !w.aus)}>{w.aus ? 'An der Tafel zeigen' : 'Ausblenden'}</button>
      </div>
    {/each}
  {/if}
{:else if e.art === 'zahlen'}
  {#if e.zahlen.length}
    {@const span = (e.max! - e.min!) || 1}
    {@const lo = Math.min(e.min!, frage.aufgeloest && frage.richtig !== undefined ? frage.richtig : e.min!)}
    {@const hi = Math.max(e.max!, frage.aufgeloest && frage.richtig !== undefined ? frage.richtig : e.max!)}
    {@const pos = (x: number) => (hi === lo ? 50 : ((x - lo) / (hi - lo)) * 100)}
    <div class="strahl" class:gross={tafel}>
      {#each e.zahlen as z}<i style:left="{pos(z)}%"></i>{/each}
      {#if frage.aufgeloest && frage.richtig !== undefined}<b class="ziel" style:left="{pos(frage.richtig)}%"><span>{zahl(frage.richtig)}</span></b>{/if}
    </div>
    <p class="mitte">von {zahl(e.min!)} bis {zahl(e.max!)} · Mitte <b>{zahl(e.mitte!)}</b>{#if frage.aufgeloest && e.naechste !== undefined} · am nächsten dran: {zahl(e.naechste)} daneben{/if}</p>
    {#if span && !tafel && !raum.anonym}
      <details class="wer"><summary class="klein">Wer hat was?</summary>
        <p class="klein">{[...frage.antworten].sort((a, b) => Number(a.wert) - Number(b.wert)).map((a) => `${nameVon(a)} ${zahl(Number(a.wert))}`).join(' · ')}</p>
      </details>
    {/if}
  {:else}<p class="leer">Noch keine Zahlen.</p>{/if}
{:else if e.art === 'lesen'}
  <p class="mitte">{e.fertig} von {e.personen.length} fertig</p>
{:else}
  {#if tafel}
    <div class="karten">
      {#each e.texte as t}<div class="k"><M t={t.text} /></div>{/each}
      {#if !e.texte.length}<p class="leer">{raum.anonym && !frage.freigegeben && frage.antworten.length ? 'Die Antworten erscheinen, wenn deine Lehrkraft sie freigibt.' : 'Noch keine Antworten.'}</p>{/if}
    </div>
  {:else}
    <ul class="texte">
      {#each frage.antworten as a}
        {@const zu = sichtbar(raum, frage, a)}
        <li class:aus={!zu}><span class="raum">{String(a.wert)} <span class="leise">· {nameVon(a)}</span></span>
          <button class="link klein" onclick={() => umschalten(a)}>{zu ? 'Ausblenden' : 'Zeigen'}</button></li>
      {/each}
      {#if !frage.antworten.length}<li class="leise klein">Noch keine Antworten.</li>{/if}
    </ul>
  {/if}
{/if}
{#if tafel && ausgeblendet && (frage.art === 'wortwolke' || frage.art === 'frei') && !(raum.anonym && frage.art === 'frei' && !frage.freigegeben)}
  <p class="fuss">{ausgeblendet} ausgeblendet</p>
{/if}

<style>
  .bildplan { width:fit-content; position:relative; margin:12px auto; max-width:100%; overflow:hidden; border-radius:12px }
  .bildplan img { display:block; max-width:100%; max-height:56vh; width:auto; height:auto }
  .bildplan i { position:absolute; width:clamp(12px,1.3vw,26px); aspect-ratio:1; transform:translate(-50%,-50%); border:2px solid white; box-shadow:0 0 0 1px #442141; border-radius:50%; background:#db365bba }
  .baum { text-align:center; overflow-wrap:anywhere; margin:16px 0 }
  .baum strong { display:inline-block; padding:10px 24px; border-radius:25px; background:var(--leo-akzent); color:var(--leo-auf-akzent) }
  .aeste { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,12em),1fr)); gap:14px; padding-top:18px; border-top:2px solid var(--leo-linie); margin-top:16px }
  .aeste section { --ast:var(--leo-akzent); position:relative; padding:10px; border:1px solid var(--leo-linie); border-top:4px solid var(--ast); border-radius:10px }
  .aeste section:nth-child(3n+2) { --ast:#bc7b23 }
  .aeste section:nth-child(3n) { --ast:#8070b8 }
  .aeste section::before { content:''; position:absolute; left:50%; top:-22px; height:18px; border-left:2px solid var(--ast) }
  .aeste b { display:block; margin-bottom:8px }
  .aeste span { display:inline-block; background:var(--leo-akzent-hell); color:var(--leo-tinte); padding:6px 12px; border-radius:18px; margin:4px; max-width:100% }
  .freigabe,.runden>div { padding:10px 0; border-top:1px solid var(--leo-linie); overflow-wrap:anywhere }
  .runden>div { display:flex; flex-wrap:wrap; gap:10px }
  .runden b { flex:1 1 45% }
  .runden strong { display:block; margin:16px 0 }
  .runden span { font-weight:650 }

  .beitraege { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(290px,100%),1fr)); gap:12px; }
  .beitraege article { padding:14px; border:1px solid currentColor; border-radius:12px; overflow-wrap:anywhere; }
  .beitraege article p { white-space:pre-wrap; margin:4px 0 12px; }
  .wand { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr)); gap:14px; overflow-wrap:anywhere; }
  .wand article { padding:12px; border:1px solid currentColor; border-radius:12px; margin:8px 0; }
  .wand small { display:block; margin:8px 0; }
  .graphbild { text-align: center; }
  .graphbild p { margin: 0 0 .5rem; }
  .graphbild :global(.graph) { display: block; margin: 0 auto; width: min(100%, 420px); height: auto; }
  .graphbild.gross :global(.graph) { width: min(100%, 48vh); }
  .graphbild.gross :global(svg[aria-label*='Säulen']), .graphbild.gross :global(svg[aria-label*='Boxplot']) { width: min(100%, 90vh); }
  .muster { font-weight:700; text-decoration:underline; text-underline-offset:3px; }
  .verteilung { display:grid; gap:12px; overflow-wrap:anywhere; }
  .verteilung div { display:flex; flex-wrap:wrap; gap:4px 12px; justify-content:space-between; }
  .verteilung meter { width:100%; height:12px; }
  .balken { display: flex; flex-direction: column; gap: 8px; margin: 8px 0; }
  .b { display: grid; grid-template-columns: minmax(80px, 38%) 1fr minmax(34px, auto); gap: 10px; align-items: center; }
  .t { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .spur { height: 14px; background: var(--leo-taste); border-radius: 999px; overflow: hidden; }
  .voll { display: block; height: 100%; background: var(--leo-akzent); border-radius: 999px; transition: width .4s; }
  .z { font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .b.falsch .voll { background: color-mix(in srgb, var(--leo-akzent) 30%, var(--leo-taste)); }
  .b.falsch .t { color: var(--leo-leise); }
  .b.richtig .t { font-weight: 750; color: var(--leo-akzent); }
  .bu { display: inline-grid; place-items: center; width: 1.6em; height: 1.6em; border-radius: 6px; background: var(--leo-akzent-hell); color: var(--leo-akzent); font-weight: 800; margin-right: .5em; font-size: .85em; }
  .gross .b { grid-template-columns: minmax(200px, 36%) 1fr 120px; gap: 22px; font-size: 30px; }
  .gross .spur { height: 34px; }
  .gross { gap: 18px; }
  .optionen { list-style: none; padding: 0; margin: 10px 0; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .optionen.gross li { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: 14px; padding: 20px 24px; font-size: 32px; font-weight: 600; }
  .warte { font-size: 28px; margin: 6px 0 16px; color: var(--leo-leise); }
  .warte b { color: var(--leo-akzent); font-size: 44px; }
  .mitte { margin: 8px 0 0; }
  .wer { margin-top: 8px; }
  .wer p { margin: 4px 0; }
  .wolke { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; align-content: center; gap: 6px 26px; min-height: 360px; padding: 20px; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); }
  .w { font-weight: 750; line-height: 1.05; color: var(--leo-akzent); }
  .w.f1 { color: var(--leo-tinte); } .w.f2 { color: var(--leo-stern); } .w.f3 { color: var(--leo-berechnet); }
  .g1 { font-size: 28px; } .g2 { font-size: 40px; } .g3 { font-size: 56px; } .g4 { font-size: 74px; } .g5 { font-size: 96px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; }
  .chip.aus { text-decoration: line-through; color: var(--leo-leise); }
  .chip.grob { border-color: var(--leo-warnung); }
  .chip[aria-expanded='true'] { background: var(--leo-akzent-hell); border-color: var(--leo-akzent); }
  .wernotiz { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; background: var(--leo-stern-hell); border-radius: var(--leo-r-m); padding: 8px 12px; font-size: 14px; }
  .strahl { position: relative; height: 28px; margin: 20px 10px 8px; border-bottom: 2px solid var(--leo-linie); }
  .strahl i { position: absolute; bottom: 4px; width: 12px; height: 12px; margin-left: -6px; border-radius: 50%; background: color-mix(in srgb, var(--leo-akzent) 60%, transparent); }
  .strahl .ziel { position: absolute; bottom: -6px; height: 40px; width: 3px; margin-left: -1px; background: var(--leo-stern); }
  .strahl .ziel span { position: absolute; top: -22px; left: 50%; transform: translateX(-50%); color: var(--leo-stern); font-weight: 800; white-space: nowrap; }
  .strahl.gross { height: 60px; margin: 60px 20px 16px; }
  .strahl.gross i { width: 22px; height: 22px; margin-left: -11px; }
  .strahl.gross .ziel { height: 80px; }
  .strahl.gross .ziel span { top: -40px; font-size: 30px; }
  .ampel { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 8px 0; }
  .af { position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 2px; padding: 10px 12px 14px; border-radius: var(--leo-r-l); background: var(--leo-karte); border: 1px solid var(--leo-linie); border-top: 6px solid; }
  .af b { font-size: 26px; line-height: 1.1; font-variant-numeric: tabular-nums; }
  .af span { font-size: 14px; color: var(--leo-leise); }
  .af i { position: absolute; left: 0; bottom: 0; height: 5px; transition: width .4s; }
  .a0 { border-top-color: var(--leo-akzent); } .a0 b { color: var(--leo-akzent); } .a0 i { background: var(--leo-akzent); }
  .a1 { border-top-color: var(--leo-stern); } .a1 b { color: var(--leo-stern); } .a1 i { background: var(--leo-stern); }
  .a2 { border-top-color: var(--leo-warnung); } .a2 b { color: var(--leo-warnung); } .a2 i { background: var(--leo-warnung); }
  .ampel.gross { gap: 24px; margin: 16px 0; }
  .ampel.gross .af { padding: 26px 28px 34px; border-top-width: 14px; border-radius: var(--leo-r-xl); }
  .ampel.gross .af b { font-size: 96px; }
  .ampel.gross .af span { font-size: 30px; color: var(--leo-tinte); font-weight: 600; }
  .ampel.gross .af i { height: 12px; }
  .linie { display: flex; flex-direction: column; gap: 6px; margin: 12px 0 4px; }
  .reihe { display: grid; grid-template-columns: 56px 1fr; align-items: center; gap: 8px; }
  .rn { font-size: 12px; color: var(--leo-leise); text-align: right; }
  .bahn { position: relative; height: 30px; margin: 0 9px; border-bottom: 2px solid var(--leo-linie); }
  .bahn i { position: absolute; bottom: 4px; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: color-mix(in srgb, var(--leo-akzent) 55%, transparent); }
  .vorher .bahn i { background: color-mix(in srgb, var(--leo-leise) 45%, transparent); }
  .bahn b { position: absolute; bottom: -6px; width: 4px; height: 38px; margin-left: -2px; border-radius: 2px; background: var(--leo-akzent); }
  .vorher .bahn b { background: var(--leo-leise); }
  .pol { display: flex; justify-content: space-between; font-size: 13px; color: var(--leo-leise); }
  .linie.gross { gap: 18px; margin: 30px 0 10px; }
  .linie.gross .reihe { grid-template-columns: 130px 1fr; gap: 20px; }
  .linie.gross .rn { font-size: 24px; }
  .linie.gross .bahn { height: 64px; margin: 0 16px; border-bottom-width: 3px; }
  .linie.gross .bahn i { width: 26px; height: 26px; margin-left: -13px; bottom: 8px; }
  .linie.gross .bahn b { height: 80px; width: 6px; margin-left: -3px; bottom: -10px; }
  .linie.gross .pol { font-size: 24px; }
  .linie.gross ~ .mitte { font-size: 26px; }
  .fbox { list-style: none; padding: 0; margin: 8px 0; display: flex; flex-direction: column; gap: 6px; }
  .fbox li { display: flex; gap: 10px; align-items: baseline; padding: 8px 10px; border-radius: var(--leo-r-m); background: var(--leo-flaeche-leise); }
  .fbox li.aus .raum { text-decoration: line-through; color: var(--leo-leise); }
  .fbox .st { flex: none; min-width: 3.2em; font-weight: 800; color: var(--leo-akzent); font-variant-numeric: tabular-nums; }
  .fbox.gross { gap: 12px; }
  .fbox.gross li { font-size: 28px; padding: 16px 22px; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); }
  .fbox.gross li:first-child { border: 2px solid var(--leo-akzent); }
  .posten { list-style: none; padding: 0; margin: 10px 0; display: flex; flex-wrap: wrap; gap: 12px; }
  .posten.gross li { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: 12px; padding: 14px 20px; font-size: 26px; }
  .kats { display: flex; gap: 12px; flex-wrap: wrap; font-size: 22px; }
  .kats span { background: var(--leo-akzent-hell); color: var(--leo-akzent); border-radius: 999px; padding: 6px 16px; font-weight: 650; }
  .themen { list-style: none; padding: 0; margin: 8px 0; display: flex; flex-direction: column; gap: 6px; }
  .themen li { display: flex; gap: 10px; align-items: center; padding: 6px 0; border-bottom: 1px solid var(--leo-linie-fein); }
  .themen li.besetzt .raum { color: var(--leo-leise); }
  .plaetze { display: flex; gap: 4px; flex: none; }
  .plaetze i { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--leo-akzent); }
  .plaetze i.an { background: var(--leo-akzent); }
  .themen.gross { display: grid; grid-template-columns: repeat(auto-fill, minmax(420px, 1fr)); gap: 10px 28px; }
  .themen.gross li { font-size: 26px; padding: 12px 0; }
  .themen.gross .plaetze i { width: 22px; height: 22px; border-width: 3px; }
  .galerie .k p { margin: 6px 0 0; white-space: pre-wrap; }
  .galerie .g { color: var(--leo-akzent); }
  .karten { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
  .karten .k { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 16px 18px; font-size: 22px; }
  .texte { list-style: none; padding: 0; margin: 8px 0; display: flex; flex-direction: column; gap: 6px; }
  .texte li { display: flex; gap: 8px; align-items: baseline; border-bottom: 1px solid var(--leo-linie-fein); padding-bottom: 6px; }
  .texte li.aus .raum { text-decoration: line-through; color: var(--leo-leise); }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
  .leer { color: var(--leo-leise); }
  .fuss { color: var(--leo-leise); margin: 10px 0 0; }
</style>
