<script lang="ts">
  // Konferenzblatt je Schüler (P4, E144): alles, was die Zeugniskonferenz bei über 30 % Fehlzeiten braucht,
  // auf einer Seite: Fehlzeiten nach Monat und Wochentag mit E/UE/offen, Verspätungen getrennt, Leistungen, Notizen.
  // Druckt auf eine A4-Seite je Schüler. Nur die eigenen Daten dieses Fachs (E29).
  import { basisText, datumWt, datumKurz, heuteISO, name } from '$lib/hilfen';
  import { bestanden, zahl } from '$lib/rechnen';
  import { blattText, type Blatt } from '$lib/konferenz';
  import { zeige } from '$lib/speicher.svelte';
  import type { Daten } from '$lib/typen';

  let { b, d, nUmschalten, nurDrucken, schliessen, notizenDrucken = true }: {
    b: Blatt;
    d: Daten;
    nUmschalten: () => void;
    nurDrucken: () => void;
    schliessen?: () => void;
    notizenDrucken?: boolean;
  } = $props();

  const fos = $derived(b.kurs.profil === 'FOS');
  const p = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)} %`);
  const note = (x: number | null) => (x === null ? '–' : fos ? String(Math.round(x)) : Number.isInteger(x) ? String(x) : zahl(x));
  const schnitt = (x: number | null) => (x === null ? '' : zahl(x, fos ? 1 : 2));
  const maxMonat = $derived(Math.max(4, ...b.monate.map((m) => m.gehalten ?? m.E + m.UE + m.offen)));
  const maxWt = $derived(Math.max(1, ...b.wochentage.map((w) => Math.max(w.tage, w.verspaetet))));
  const STATUS: Record<string, string> = { E: 'E', UE: 'UE', offen: 'offen' };
  const kuerzel = $derived(d.einstellungen.untis?.kuerzel ?? '');
  const mitMuendlich = $derived(b.muendlich.some((m) => m.anzahl));
  const mitVersp = $derived(b.versp.anzahl > 0);

  async function kopieren() {
    try { await navigator.clipboard.writeText(blattText(b, fos)); zeige('Kurzfassung kopiert'); }
    catch { zeige('Kopieren ging nicht, bitte markieren und Strg+C'); }
  }
</script>

<article class="karte blatt" id="blatt-{b.s.id}" class:drueber={b.lage === 'drueber'}>
  <header class="bk">
    <div class="bn">
      <h2>{name(b.s)}{#if b.s.nta}&nbsp;<span class="nta" title={b.s.nta}>N</span>{/if}</h2>
      <span class="klein leise">{b.kurs.klasse || b.kurs.name} · {b.kurs.fach} · {b.raum.name} · Stand {datumKurz(heuteISO())}{kuerzel ? ` · ${kuerzel}` : ''}</span>
    </div>
    <div class="aktionen nicht-drucken">
      <button class="pille" onclick={kopieren}>Kurzfassung kopieren</button>
      <button class="pille" onclick={nurDrucken}>Nur dieses drucken</button>
      {#if schliessen}<button class="pille" onclick={schliessen} aria-label="Blatt schließen">✕</button>{/if}
    </div>
  </header>

  <div class="kacheln">
    <div class="kachel" class:hoch={b.lage === 'drueber'} class:knapp={b.lage === 'knapp'}>
      <span class="klein leise">Fehlzeiten</span>
      <b class="gross zahl">{p(b.fz.quote)}</b>
      <span class="klein leise">{b.fz.stunden} von {b.fz.basis.gehalten} Std.</span>
    </div>
    <div class="kachel">
      <span class="klein leise">davon (Stunden)</span>
      <span class="std zahl"><span class="kennz">E {b.std.E}</span> <span class="kennz ue">UE {b.std.UE}</span> <span class="kennz of">offen {b.std.offen}</span></span>
      <span class="klein leise">{new Set(b.tage.map((t) => t.datum)).size} Fehltage</span>
    </div>
    <div class="kachel">
      <span class="klein leise">Verspätungen</span>
      <b class="gross zahl">{b.versp.anzahl}×</b>
      <span class="klein leise">{b.versp.minuten} Min. · zählen nicht zur Quote</span>
    </div>
    <div class="kachel" class:festgelegt={b.endnote !== undefined}>
      <span class="klein leise">Gesamt{fos ? ' (NP)' : ''} · Endnote</span>
      <b class="gross zahl sensibel" class:warn={b.erg.gesamt !== null && !bestanden(b.kurs.profil, b.erg.gesamt)}>{note(b.erg.gesamt)} · {b.n ? 'N' : b.endnote ?? '–'}</b>
      <span class="klein leise">{b.n ? 'N laut Konferenz' : b.endnote !== undefined ? 'Endnote festgelegt' : 'Endnote noch offen'}</span>
    </div>
  </div>
  <p class="klein leise basis">{basisText(d, b.fz)}. Gezählt wird alles im {b.raum.name}, auch entschuldigt; am selben Tag gilt WebUntis.</p>

  {#if b.muster.length}
    <div class="auffaellig">
      <b class="klein">Auffällig</b>
      <ul class="klein">{#each b.muster as m}<li>{m}</li>{/each}</ul>
    </div>
  {/if}

  <div class="zwei">
    <section>
      <h3>Nach Monat</h3>
      <div class="monate">
        <div class="mz kopfz klein leise"><span>Monat</span><span>Fehlstunden</span><span class="r">Quote</span>{#if mitVersp}<span class="r">zu spät</span>{/if}</div>
        {#each b.monate as m (m.monat)}
          {@const fehl = m.E + m.UE + m.offen}
          <div class="mz">
            <span class="klein">{m.name}</span>
            <span class="balken" title="E {m.E} · UE {m.UE} · offen {m.offen}{m.gehalten !== undefined ? ` · ${m.gehalten} gehalten` : ''}">
              {#if m.gehalten !== undefined}<i class="grund" style:width="{(m.gehalten / maxMonat) * 100}%"></i>{/if}
              <i class="e" style:width="{(m.E / maxMonat) * 100}%"></i><i class="ue" style:width="{(m.UE / maxMonat) * 100}%"></i><i class="of" style:width="{(m.offen / maxMonat) * 100}%"></i>
              <em class="klein zahl">{fehl ? fehl : ''}{m.gehalten !== undefined ? ` / ${m.gehalten}` : ''}</em>
            </span>
            <span class="r klein zahl" class:warn={(m.quote ?? 0) > 0.3}>{m.quote !== undefined ? p(m.quote) : ''}</span>
            {#if mitVersp}<span class="r klein zahl">{m.verspaetet ? `${m.verspaetet}× ${m.minuten}′` : ''}</span>{/if}
          </div>
        {/each}
      </div>
      <p class="legende klein leise"><i class="e"></i>E <i class="ue"></i>UE <i class="of"></i>offen{#if b.monate.some((m) => m.gehalten !== undefined)} <i class="grund"></i>gehalten{/if}</p>
    </section>

    <section>
      <h3>Nach Wochentag</h3>
      <div class="wt">
        {#each b.wochentage as w}
          <div class="ws">
            <div class="sl">
              <i class="f" style:height="{(w.tage / maxWt) * 100}%" title="{w.tage} Fehltage"></i>
              {#if mitVersp}<i class="v" style:height="{(w.verspaetet / maxWt) * 100}%" title="{w.verspaetet} Verspätungen"></i>{/if}
            </div>
            <span class="klein zahl">{w.tage}{mitVersp ? ` · ${w.verspaetet}` : ''}</span>
            <span class="klein leise">{w.name}</span>
          </div>
        {/each}
      </div>
      <p class="legende klein leise"><i class="f"></i>Fehltage{#if mitVersp} <i class="v"></i>Verspätungen{/if}</p>
    </section>
  </div>

  <section>
    <h3>Alle Fehltage <span class="klein leise">({b.tage.length})</span></h3>
    {#if b.tage.length}
      <ul class="tage klein zahl">
        {#each b.tage as t (t.id)}
          <li><span>{datumWt(t.datum)}</span><span>{t.stunden} Std.</span><span class="kennz" class:ue={t.status === 'UE'} class:of={t.status === 'offen'}>{STATUS[t.status]}</span>{#if t.quelle !== 'untis'}<span class="leise" title="in L.E.O. erfasst">L</span>{/if}</li>
        {/each}
      </ul>
      {#if b.tage.some((t) => t.quelle !== 'untis')}<p class="klein leise">L = in L.E.O. erfasst, sonst aus WebUntis.</p>{/if}
    {:else}<p class="klein leise">Keine Fehltage im {b.raum.name}.</p>{/if}
    {#if mitVersp}
      <p class="klein versp"><b>Verspätungen:</b> {b.versp.liste.map((v) => `${datumKurz(v.datum)} ${v.minuten}′`).join(' · ')}</p>
    {/if}
  </section>

  <div class="zwei">
    <section>
      <h3>Leistungen</h3>
      <div class="leist">
        <div class="lz kopfz klein leise"><span>Leistung</span><span class="r">{fos ? 'Punkte' : 'Note'}</span><span class="r">Ø Klasse</span></div>
        {#each b.leistungen as l}
          <div class="lz">
            <span class="klein">{l.name}{l.datum ? ` · ${datumKurz(l.datum)}` : ''}{#if l.stern}&nbsp;<span class="stern" title={l.stern}>★</span>{/if}</span>
            <span class="r zahl" class:warn={l.anzeige === 'UE' || (/^\d/.test(l.anzeige) && !bestanden(b.kurs.profil, Number(l.anzeige)))}>{l.anzeige}</span>
            <span class="r zahl leise klein sensibel">{schnitt(l.schnitt)}</span>
          </div>
        {/each}
        <div class="lz summe">
          <span class="klein"><b>Gesamt</b> (Klausuren : AT 50 : 50)</span>
          <span class="r zahl sensibel"><b>{note(b.erg.gesamt)}</b></span><span></span>
        </div>
      </div>
      {#if b.vorher}<p class="klein leise">{b.vorher.name}: {b.vorher.n ? 'N' : b.vorher.note ?? 'ohne Endnote'}{b.vorher.quote !== undefined ? ` · Fehlzeiten ${p(b.vorher.quote)}` : ''}</p>{/if}
    </section>
    <section>
      <h3>Mündlich</h3>
      {#if mitMuendlich}
        <ul class="mdl klein zahl">
          {#each b.muendlich.filter((m) => m.anzahl) as m}
            <li><span>{m.name}</span><span class="sm s{Math.round(m.schnitt ?? 3)}">Ø {zahl(m.schnitt, 1)}</span><span class="leise">{m.anzahl} Einträge</span></li>
          {/each}
        </ul>
        <p class="klein leise">Smiley-Stufen 1 (sehr gut) bis 5.</p>
      {:else}<p class="klein leise">Keine Einträge zu mündlichen Leistungen im {b.raum.name}.</p>{/if}
    </section>
  </div>

  {#if b.notizen.length}
    <section class:nicht-drucken={!notizenDrucken}>
      <h3>Notizen</h3>
      <ul class="notizen klein">{#each b.notizen as n (n.id)}<li><span class="leise zahl">{datumKurz(n.datum)}</span> {n.text}</li>{/each}</ul>
    </section>
  {/if}

  <footer class="beschluss">
    <label class="zeile schalter nicht-drucken"><input type="checkbox" checked={b.n} onchange={nUmschalten} /> Konferenz hat „N“ beschlossen (Zeugnisliste zeigt N)</label>
    <div class="nur-drucken klein">
      <p>Beschluss der Zeugniskonferenz am ____________: &nbsp; ☐ N &nbsp; ☐ Note ______ &nbsp; Bemerkung: ________________________________</p>
      <p class="leise">Nur zur Vorlage in der Konferenz. L.E.O. schlägt kein „N“ vor; entschieden wird in der Konferenz.</p>
    </div>
  </footer>
</article>

<style>
  .blatt { display: flex; flex-direction: column; gap: 14px; min-width: 0; scroll-margin-top: 150px; }
  .blatt.drueber { border-left: 4px solid var(--leo-warnung); }
  .bk { display: flex; gap: 12px; align-items: flex-start; flex-wrap: wrap; }
  .bn { flex: 1; min-width: 220px; display: flex; flex-direction: column; gap: 2px; }
  .aktionen { display: flex; gap: 6px; flex-wrap: wrap; }
  h3 { font-size: var(--leo-text-m); margin: 0 0 8px; font-weight: 650; }
  p { margin: 0; line-height: 1.45; }
  .kacheln { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
  .kachel { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 10px 14px; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .kachel.hoch { border-color: var(--leo-warnung); background: var(--leo-warnung-hell); }
  .kachel.knapp { border-color: var(--leo-stern); background: var(--leo-stern-hell); }
  .kachel.festgelegt { border-color: var(--leo-akzent); }
  .gross { font-size: 26px; line-height: 1.15; }
  .std { display: flex; gap: 4px; flex-wrap: wrap; padding: 4px 0 2px; }
  .kennz.of { background: var(--leo-stern-hell); color: var(--leo-stern); }
  .basis { margin-top: -6px; }
  .auffaellig { border-left: 4px solid var(--leo-stern); background: var(--leo-stern-hell); border-radius: var(--leo-r-m); padding: 8px 14px; }
  .auffaellig ul { margin: 4px 0 0; padding-left: 18px; display: flex; flex-direction: column; gap: 2px; }
  .zwei { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 20px; }
  .monate, .leist { display: flex; flex-direction: column; }
  .mz { display: grid; grid-template-columns: 56px minmax(0, 1fr) 48px; gap: 8px; align-items: center; min-height: 28px; border-bottom: 1px solid var(--leo-linie-fein); }
  .monate:has(.mz:nth-child(1) span:nth-child(4)) .mz { grid-template-columns: 56px minmax(0, 1fr) 48px 64px; }
  .kopfz { min-height: 22px; }
  .r { text-align: right; }
  .balken { position: relative; display: flex; height: 16px; border-radius: 3px; overflow: hidden; }
  .balken i { display: block; height: 100%; position: relative; z-index: 1; }
  .balken i.grund { position: absolute; left: 0; top: 0; z-index: 0; background: var(--leo-taste); }
  .balken em { position: absolute; right: 4px; top: 0; line-height: 16px; font-style: normal; color: var(--leo-leise); z-index: 2; }
  i.e { background: color-mix(in srgb, var(--leo-akzent) 55%, var(--leo-karte)); }
  i.ue { background: var(--leo-warnung); }
  i.of { background: var(--leo-stern); }
  .legende { margin-top: 6px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  .legende i { display: inline-block; width: 12px; height: 10px; border-radius: 2px; margin-left: 6px; }
  .legende i:first-child { margin-left: 0; }
  .legende i.grund { background: var(--leo-taste); border: 1px solid var(--leo-linie); }
  .legende i.f, .sl i.f { background: color-mix(in srgb, var(--leo-akzent) 55%, var(--leo-karte)); }
  .legende i.v, .sl i.v { background: var(--leo-stern); }
  .wt { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; align-items: end; }
  .ws { display: flex; flex-direction: column; align-items: center; gap: 3px; }
  .sl { height: 90px; width: 100%; display: flex; gap: 3px; align-items: flex-end; justify-content: center; border-bottom: 1px solid var(--leo-linie); }
  .sl i { display: block; width: 14px; border-radius: 3px 3px 0 0; min-height: 0; }
  .tage { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 2px 16px; }
  .tage li { display: grid; grid-template-columns: 80px 44px auto 10px; gap: 6px; align-items: center; min-height: 26px; border-bottom: 1px solid var(--leo-linie-fein); }
  .tage .kennz { justify-self: start; }
  .versp { margin-top: 8px; }
  .lz { display: grid; grid-template-columns: minmax(0, 1fr) 56px 64px; gap: 8px; align-items: center; min-height: 28px; border-bottom: 1px solid var(--leo-linie-fein); }
  .lz.summe { border-bottom: 0; border-top: 1.5px solid var(--leo-linie); margin-top: 2px; }
  .stern { color: var(--leo-stern); }
  .mdl { list-style: none; margin: 0 0 6px; padding: 0; display: flex; flex-direction: column; }
  .mdl li { display: grid; grid-template-columns: 56px 64px 1fr; gap: 8px; align-items: center; min-height: 28px; border-bottom: 1px solid var(--leo-linie-fein); }
  .sm { justify-self: start; padding: 1px 8px; border-radius: var(--leo-r-pill); color: #1d2125; }
  .sm.s1 { background: var(--leo-mit-1); } .sm.s2 { background: var(--leo-mit-2); } .sm.s3 { background: var(--leo-mit-3); } .sm.s4 { background: var(--leo-mit-4); } .sm.s5 { background: var(--leo-mit-5); }
  .notizen { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; line-height: 1.45; }
  .beschluss { border-top: 1px solid var(--leo-linie); padding-top: 10px; }
  .schalter { gap: 10px; }
  .schalter input { width: 20px; height: 20px; accent-color: var(--leo-akzent); flex: none; }
  .nur-drucken { display: none; }
  @media (max-width: 900px) {
    .kacheln { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .zwei { grid-template-columns: minmax(0, 1fr); }
  }
  @media (max-width: 480px) {
    .gross { font-size: 22px; }
    .kachel { padding: 8px 10px; }
    .aktionen { width: 100%; }
  }
  @media print {
    .blatt, .blatt.drueber { break-before: page; border: 0; padding: 0; gap: 10px; box-shadow: none; }
    .nicht-drucken { display: none !important; }
    .nur-drucken { display: flex; flex-direction: column; gap: 4px; }
    .kacheln { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .zwei { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); }
    .gross { font-size: 20px; }
    section, .kacheln, .auffaellig { break-inside: avoid; }
    .balken, i, .kennz, .kachel, .sm, .auffaellig { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
