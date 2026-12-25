<script lang="ts">
  // Auswertung einer Klasse (Modul A, docs/MODUL_AUSWERTUNG.md): Leistungsbild, Notenspiegel, mündliche Leistungen,
  // Hinweise. Jede Kachel klappt ihre Herkunft auf (E89). Rechnet nur auf dem Gerät, Noten sieht nur die Lehrkraft (E29).
  import { page } from '$app/state';
  import { app, speichern } from '$lib/speicher.svelte';
  import { istAn } from '$lib/module';
  import { schuelerVon, kurznameIn, name, datumKurz, heuteISO, prozent } from '$lib/hilfen';
  import { zahl } from '$lib/rechnen';
  import { istKA } from '$lib/bildungsgang';
  import { gesamtStatistik, leistungsStatistik, muendlichVerlauf, anwesenheitKurz, hinweise, hinweiseJeSchueler, knappDavor, KNAPP, klausurGegenMuendlich, SPIEGEL_BEREICH, spiegelNote, schwellenVon, schwelleSchritt, istStandard, SCHWELLEN_STANDARD, notenVerlauf, halbjahresvergleich, muendlichSchueler, hoeheVon, grenzeVon, type Spiegel, type HinweisArt, type Schwellen } from '$lib/auswertung';
  import { monatsNameLang } from '$lib/raster';
  import KursKopf from '$lib/ui/KursKopf.svelte';
  import Smiley from '$lib/ui/Smiley.svelte';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id)!);
  const liste = $derived(kurs ? schuelerVon(d, kurs) : []);
  const kurzname = $derived(kurznameIn(liste, d.einstellungen.kurzname)); // eindeutig bei gleichen Namen (B4)
  const ids = $derived(liste.map((s) => s.id));
  const fos = $derived(kurs?.profil === 'FOS');
  const wer = (sid: string) => liste.find((s) => s.id === sid);
  const namen = (sids: string[]) => sids.map((sid) => wer(sid)).filter(Boolean).map((s) => kurzname(s!)).join(', ');
  const schnitt = (x: number | null) => (x === null ? '–' : fos ? zahl(x, 1) + ' NP' : zahl(x, 2));

  const gesamt = $derived(gesamtStatistik(kurs, ids));
  const halbjahr = $derived(halbjahresvergleich(kurs, ids));
  const leistungen = $derived(leistungsStatistik(kurs, ids));
  const monate = $derived(muendlichVerlauf(d, kurs, ids));
  const schw = $derived(schwellenVon(d.einstellungen));
  const anw = $derived(anwesenheitKurz(d, kurs, ids, schw));
  const hinw = $derived(hinweiseJeSchueler(hinweise(d, kurs, ids, heuteISO(), schw)));
  const knapp = $derived(knappDavor(kurs, ids));
  const schere = $derived(klausurGegenMuendlich(kurs, ids, schw));
  const schereGruppen = $derived([
    { titel: 'Mündlich stärker', liste: schere.liste.filter((x) => x.staerker === 'muendlich') },
    { titel: 'In Klausuren stärker', liste: schere.liste.filter((x) => x.staerker === 'klausur') }
  ]);
  const abstandText = (x: number) => (fos ? `${zahl(x, 1)} NP` : `${zahl(x, 1)} ${zahl(x, 1) === '1,0' ? 'Note' : 'Noten'}`);
  const ewhAn = $derived(istAn(d.einstellungen, 'ewh'));
  const anwAn = $derived(istAn(d.einstellungen, 'anwesenheit'));
  const nachAn = $derived(istAn(d.einstellungen, 'nachschreiben'));

  // Kopfkacheln: ein Klick zeigt die Namen dahinter
  let kachel = $state<null | 'unter' | 'kippe' | 'ohne' | 'hoch'>(null);
  const kachelNamen = $derived(kachel === 'unter' ? gesamt.unterIds : kachel === 'kippe' ? gesamt.kippe : kachel === 'ohne' ? gesamt.ohne : kachel === 'hoch' ? anw.hoch : []);
  const umschalten = (k: typeof kachel) => (kachel = kachel === k ? null : k);

  let note = $state<number | null>(null); // geöffnete Säule im Gesamt-Notenspiegel
  const inNote = (sp: Spiegel, n: number) => Object.entries(sp.werte).filter(([w]) => spiegelNote(kurs.profil, Number(w)) === n).flatMap(([, s]) => s);
  let offen = $state<string | null>(null); // aufgeklappte Leistung
  const hoehe = (sp: Spiegel, i: number) => `${(sp.noten[i] / Math.max(1, ...sp.noten)) * 100}%`;
  const ART: Record<HinweisArt, string> = { unter: 'unter der Grenze', kippe: 'auf der Kippe', abfall: 'Leistungsabfall', grenze: 'an der Grenze', verstummt: 'mündlich still', fehlzeiten: 'Fehlzeiten', fehltMehr: 'fehlt öfter' };
  // Schwellen der Hinweise: gelten für alle Klassen, Plus/Minus statt Eintippen
  let schwellenOffen = $state(false);
  function schwelle(k: keyof Schwellen, r: 1 | -1) {
    d.einstellungen.auswertung = { ...schw, [k]: schwelleSchritt(schw, k, r) };
    speichern();
  }
  function schwellenZurueck() {
    delete d.einstellungen.auswertung;
    speichern();
  }
  const SCHWELLE_TEXT: { k: keyof Schwellen; text: string; zeige: (w: number) => string }[] = [
    { k: 'abfallNP', text: 'Leistungsabfall FOS', zeige: (w) => `${w} NP` },
    { k: 'abfallNote', text: 'Leistungsabfall OSZ', zeige: (w) => `${zahl(w, 1)} ${w === 1 ? 'Note' : 'Noten'}` },
    { k: 'stillTage', text: 'Mündlich still nach', zeige: (w) => `${w} Tagen` },
    { k: 'fehlzeitenAb', text: 'Fehlzeiten ab', zeige: (w) => `${w} %` },
    { k: 'grenzeNP', text: 'Letzte Note FOS bis', zeige: (w) => `${w} NP` },
    { k: 'grenzeNote', text: 'Letzte Note OSZ ab', zeige: (w) => `Note ${zahl(w, w % 1 ? 1 : 0)}` },
    { k: 'schereNP', text: 'Klausur/mündlich FOS', zeige: (w) => `${w} NP` },
    { k: 'schereNote', text: 'Klausur/mündlich OSZ', zeige: (w) => `${zahl(w, 1)} ${w === 1 ? 'Note' : 'Noten'}` }
  ];
  const grenzeText = $derived(fos ? `${schw.grenzeNP} NP oder weniger` : `Note ${zahl(schw.grenzeNote, schw.grenzeNote % 1 ? 1 : 0)} oder schlechter`);
  const ewhAdresse = $derived(d.einstellungen.ewhAdresse?.trim() || '');
  const abfallText = $derived(fos ? `${schw.abfallNP} NP` : `${zahl(schw.abfallNote, 1)} ${schw.abfallNote === 1 ? 'Note' : 'Noten'}`);

  // Verlauf (A2): Klassenschnitt je datierter Leistung, auf Wunsch ein Schüler dazu
  let verlaufSid = $state(page.url.searchParams.get('s') ?? '');
  const verlauf = $derived(notenVerlauf(kurs, ids, verlaufSid || undefined));
  const verlaufMuendlich = $derived(verlaufSid ? muendlichSchueler(d, kurs, verlaufSid) : []);
  // D3 (E194): Zeichenfläche so breit wie der Platz (1 Einheit = 1 px), damit die Schrift am Handy nicht schrumpft
  let breite = $state(640);
  const B = $derived(Math.max(300, Math.min(900, Math.round(breite))));
  const H = 200, RL = 34, RR = 12, RO = 12, RU = 28;
  // Datum nur an jeder k-ten Leistung, mindestens 56 px Abstand, letzte immer
  const jede = $derived(Math.max(1, Math.ceil(56 / ((B - RL - RR) / Math.max(1, verlauf.length - 1)))));
  const beschriften = (i: number, n: number) => i % jede === 0 || i === n - 1 && (n - 1) % jede >= jede / 2;
  const vx = (i: number, n: number) => RL + (n <= 1 ? (B - RL - RR) / 2 : (i * (B - RL - RR)) / (n - 1));
  const vy = (w: number) => RO + (1 - hoeheVon(kurs.profil, w)) * (H - RO - RU);
  const linie = (werte: (number | null | undefined)[]) => {
    let p = '';
    let neu = true;
    werte.forEach((w, i) => {
      if (w === null || w === undefined) { neu = true; return; }
      p += `${neu ? 'M' : 'L'}${vx(i, werte.length).toFixed(1)},${vy(w).toFixed(1)} `;
      neu = false;
    });
    return p.trim();
  };
  const achse = $derived(fos ? [15, 10, 5, 0] : [1, 2, 3, 4, 5, 6]);
  const wertText = (w: number | null | undefined) => (w === null || w === undefined ? '–' : fos ? zahl(w, w % 1 ? 1 : 0) : zahl(w, w % 1 ? 2 : 0));
  const genauWerte = (sp: Spiegel) => Object.entries(sp.werte).map(([w, s]) => ({ w: Number(w), s })).sort((a, b) => (fos ? b.w - a.w : a.w - b.w));
</script>

<svelte:head><title>{kurs?.name} · Auswertung</title></svelte:head>

{#if kurs}
  <KursKopf {kurs} aktiv="auswertung" />
  {#if !istAn(d.einstellungen, 'statistik')}
    <div class="seite"><p class="karte breit">Das Modul Auswertung ist ausgeschaltet. Deine Daten sind alle noch da. Einschalten unter <a href="/mehr#module">Mehr › Module</a>.</p></div>
  {:else}
  <div class="seite">
    <section class="karte breit">
      <div class="zeile"><h2 class="raum">Leistungsbild</h2><span class="klein leise untertitel">vorläufige Gesamtnoten, so wie das Notenbuch sie gerade rechnet</span><button class="pille nicht-drucken" onclick={() => window.print()}>Drucken oder als PDF</button></div>
      <p class="nur-drucken klein">{kurs.name} · {kurs.profil} · Stand {datumKurz(heuteISO())} · nur für die eigene Lehrkraft</p>
      <div class="kacheln">
        <div class="kz"><b class="zahl sensibel">{schnitt(gesamt.spiegel.schnitt)}</b><span class="klein leise">Ø Gesamt ({gesamt.spiegel.anzahl} mit Note)</span></div>
        <button class="kz" aria-expanded={kachel === 'unter'} onclick={() => umschalten('unter')}><b class="zahl" class:warn={gesamt.unterIds.length > 0}>{gesamt.unterIds.length}</b><span class="klein leise">unter der Grenze</span></button>
        <button class="kz" aria-expanded={kachel === 'kippe'} onclick={() => umschalten('kippe')}><b class="zahl" class:gold={gesamt.kippe.length > 0}>{gesamt.kippe.length}</b><span class="klein leise">auf der Kippe</span></button>
        <button class="kz" aria-expanded={kachel === 'ohne'} onclick={() => umschalten('ohne')}><b class="zahl">{gesamt.ohne.length}</b><span class="klein leise">noch ohne Note</span></button>
        <button class="kz" aria-expanded={kachel === 'hoch'} onclick={() => umschalten('hoch')}><b class="zahl" class:warn={anw.hoch.length > 0}>{anw.hoch.length}</b><span class="klein leise">Fehlzeiten über 30 %</span></button>
        <a class="kz" href={anwAn ? `/anwesenheit/${kurs.id}` : undefined}><b class="zahl">{anw.verspaetungen}</b><span class="klein leise">Verspätungen ({anw.minuten} Min.){anwAn ? ' ›' : ''}</span></a>
      </div>
      {#if kachel}
        <div class="detail">
          {#if kachelNamen.length}
            <ul class="namen">{#each kachelNamen as sid}{@const s = wer(sid)}{#if s}<li><a href="/schueler/{s.id}?kurs={kurs.id}">{name(s)}</a></li>{/if}{/each}</ul>
          {:else}<p class="klein leise">Niemand.</p>{/if}
          {#if kachel === 'hoch' && anwAn}<p class="klein"><a href="/anwesenheit/{kurs.id}">Alle Fehlzeiten im Reiter Anwesenheit ›</a></p>{/if}
        </div>
      {/if}
    </section>

    {#if halbjahr}
      <section class="karte">
        <h2>Vergleich mit dem {halbjahr.name}</h2>
        <p class="klein sensibel">Ø Gesamtnote {schnitt(halbjahr.davor)} → <b>{schnitt(halbjahr.jetzt)}</b> <span class="leise">({halbjahr.anzahl} Personen mit Note in beiden Halbjahren, jetzt vorläufig)</span></p>
        {#each [['Deutlich besser', halbjahr.besser], ['Deutlich schlechter', halbjahr.schlechter]] as const as [titel, leute]}
          {#if leute.length}
            <p class="klein leise">{titel}</p>
            <ul class="namen sensibel">{#each leute as p (p.sid)}{@const s = wer(p.sid)}{#if s}<li><a href="/schueler/{s.id}?kurs={kurs.id}">{name(s)}</a> <span class="klein leise zahl">{schnitt(p.davor)} → {schnitt(p.jetzt)}</span></li>{/if}{/each}</ul>
          {/if}
        {/each}
      </section>
    {/if}

    <section class="karte">
      <h2>Notenspiegel Gesamtnote</h2>
      <p class="klein leise">Ø Fehlquote der Klasse {prozent(anw.schnitt)} · Säule antippen zeigt, wer dahinter steht</p>
      <div class="saeulen" role="group" aria-label="Notenspiegel">
        {#each gesamt.spiegel.noten as n, i}
          <button class="saeule" aria-expanded={note === i + 1} onclick={() => (note = note === i + 1 ? null : i + 1)} aria-label="Note {i + 1}: {n}">
            <span class="anz zahl">{n || ''}</span>
            <span class="balken" class:schlecht={i >= 4} style:height={hoehe(gesamt.spiegel, i)}></span>
            <span class="klein leise">{SPIEGEL_BEREICH[kurs.profil][i]}</span>
          </button>
        {/each}
      </div>
      {#if note}
        <div class="detail"><p class="klein"><b>{fos ? `${SPIEGEL_BEREICH.FOS[note - 1]} NP` : `Note ${note}`}:</b> {namen(inNote(gesamt.spiegel, note)) || 'niemand'}</p></div>
      {/if}
    </section>

    <section class="karte">
      <h2>Mündliche Leistungen je Monat</h2>
      {#if monate.length}
        <table class="zahl">
          <thead><tr><th>Monat</th><th>Ø</th><th class="r">Einträge</th><th class="r">erreicht</th><th>Verteilung</th></tr></thead>
          <tbody>
            {#each monate as m}
              <tr>
                <td>{monatsNameLang(m.monat)}</td>
                <td><span class="ms"><Smiley stufe={Math.round(m.schnitt ?? 3)} groesse={20} /> {zahl(m.schnitt, 1)}</span></td>
                <td class="r">{m.eintraege}</td>
                <td class="r" class:gold={m.erreicht < ids.length * 0.75}>{m.erreicht} / {ids.length}</td>
                <td><span class="stapel" title="Smiley 1 bis 5">{#each m.verteilung as v, i}{#if v}<span class="seg" style:flex={v} style:background="var(--leo-mitv-{i + 1})"></span>{/if}{/each}</span></td>
              </tr>
            {/each}
          </tbody>
        </table>
        <p class="klein leise">„erreicht“ = Schüler mit mindestens einem Eintrag im Monat. Gelb: weniger als drei Viertel der Klasse.</p>
      {:else}<p class="klein leise">Noch keine Einträge.</p>{/if}
    </section>

    <section class="karte breit">
      <div class="zeile">
        <h2 class="raum">Verlauf der Noten</h2>
        <label class="klein nicht-drucken">Schüler dazu
          <select bind:value={verlaufSid}>
            <option value="">nur die Klasse</option>
            {#each liste as s (s.id)}<option value={s.id}>{name(s)}</option>{/each}
          </select>
        </label>
      </div>
      {#if verlauf.length}
        <div bind:clientWidth={breite}>
        <svg class="verlauf" viewBox="0 0 {B} {H}" role="img" aria-label="Verlauf der Noten: Klassenschnitt{verlaufSid && wer(verlaufSid) ? ' und ' + name(wer(verlaufSid)!) : ''}">
          {#each achse as a}
            <line class="gitter" x1={RL} x2={B - RR} y1={vy(a)} y2={vy(a)} />
            <text class="ax" x={RL - 8} y={vy(a) + 4} text-anchor="end">{a}</text>
          {/each}
          <line class="grenze" x1={RL} x2={B - RR} y1={vy(grenzeVon(kurs.profil))} y2={vy(grenzeVon(kurs.profil))} />
          <path class="lk" d={linie(verlauf.map((p) => p.klasse))} />
          {#each verlauf as p, i}
            {#if p.klasse !== null}<circle class="pk" cx={vx(i, verlauf.length)} cy={vy(p.klasse)} r="4"><title>{p.leistung.name}: Ø {wertText(p.klasse)}</title></circle>{/if}
            {#if beschriften(i, verlauf.length)}<text class="ax" x={vx(i, verlauf.length)} y={H - 8} text-anchor={i === 0 && verlauf.length > 1 ? 'start' : i === verlauf.length - 1 && verlauf.length > 1 ? 'end' : 'middle'}>{datumKurz(p.leistung.datum!)}</text>{/if}
          {/each}
          {#if verlaufSid}
            <path class="ls" d={linie(verlauf.map((p) => p.schueler))} />
            {#each verlauf as p, i}{#if p.schueler !== null && p.schueler !== undefined}<circle class="ps" cx={vx(i, verlauf.length)} cy={vy(p.schueler)} r="5"><title>{p.leistung.name}: {wertText(p.schueler)}</title></circle>{/if}{/each}
          {/if}
        </svg>
        </div>
        <p class="legende klein leise">
          <span><i class="lk-m"></i>Ø Klasse</span>
          {#if verlaufSid && wer(verlaufSid)}<span><i class="ls-m"></i>{name(wer(verlaufSid)!)}</span>{/if}
          <span><i class="gr-m"></i>Grenze ({fos ? '5 NP' : 'Note 4'})</span>
          <span>oben = besser</span>
        </p>
        <table class="zahl">
          <thead><tr><th>Leistung</th><th>Datum</th><th class="r">Ø Klasse</th>{#if verlaufSid}<th class="r">{wer(verlaufSid) ? kurzname(wer(verlaufSid)!) : 'Schüler'}</th>{/if}</tr></thead>
          <tbody>{#each verlauf as p (p.leistung.id)}<tr><td>{p.leistung.name} <span class="klein leise">{p.leistung.art}</span></td><td>{datumKurz(p.leistung.datum!)}</td><td class="r sensibel">{wertText(p.klasse)} <span class="klein leise">({p.anzahl})</span></td>{#if verlaufSid}<td class="r sensibel" class:warn={p.schueler !== null && p.schueler !== undefined && (fos ? p.schueler < 5 : p.schueler > 4)}>{wertText(p.schueler)}</td>{/if}</tr>{/each}</tbody>
        </table>
        {#if verlaufSid}
          <div class="zeile mv">
            <span class="klein leise">Mündlich je Monat:</span>
            {#each verlaufMuendlich as m}<span class="ms klein"><Smiley stufe={Math.round(m.schnitt)} groesse={18} /> {monatsNameLang(m.monat)} ({m.eintraege})</span>{:else}<span class="klein leise">noch keine Einträge</span>{/each}
            {#if wer(verlaufSid)}<a class="klein nicht-drucken" href="/schueler/{verlaufSid}?kurs={kurs.id}">zur Schülerkarte ›</a>{/if}
          </div>
        {/if}
        <p class="klein leise">Nur Leistungen mit Datum. UE zählt wie im Notenbuch als schlechtester Wert.</p>
      {:else}<p class="klein leise">Noch keine Leistungen mit Datum. Im Notenbuch beim Anlegen einer Leistung ein Datum setzen.</p>{/if}
    </section>

    <section class="karte breit">
      <div class="zeile"><h2 class="raum">Leistungen</h2>{#if ewhAn}<a class="pille" href="/ewh/{kurs.id}">Klausur aus EWH übernehmen</a>{/if}</div>
      {#if leistungen.length}
        <ul class="ll">
          {#each leistungen as st (st.leistung.id)}
            {@const l = st.leistung}
            {@const sp = st.spiegel}
            <li>
              <button class="lz" aria-expanded={offen === l.id} onclick={() => (offen = offen === l.id ? null : l.id)}>
                <span class="ln"><b>{l.name}</b> <span class="klein leise">{l.art}{l.datum ? ' · ' + datumKurz(l.datum) : ''}{l.ewh ? ' · aus EWH' : ''}</span></span>
                <span class="zahl sensibel">{schnitt(sp.schnitt)}</span>
                <span class="mini" aria-hidden="true">{#each sp.noten as n, i}<span class="mb" class:schlecht={i >= 4} style:height={hoehe(sp, i)}></span>{/each}</span>
                <span class="klein" class:warn={sp.unter > 0}>{!sp.anzahl ? 'noch keine Noten' : sp.unter ? `${sp.unter} unter der Grenze (${prozent(sp.unter / sp.anzahl)})` : 'alle bestanden'}</span>
                <span class="klein leise">{[st.E.length && `${st.E.length} E`, st.offen.length && `${st.offen.length} offen`, st.UE.length && `${st.UE.length} UE`, st.leer.length && `${st.leer.length} leer`].filter(Boolean).join(' · ') || 'vollständig'}</span>
              </button>
              {#if offen === l.id}
                <div class="detail">
                  <table class="zahl">
                    <thead><tr><th>{fos ? 'NP' : 'Note'}</th><th class="r">Anzahl</th><th>Wer</th></tr></thead>
                    <tbody>{#each genauWerte(sp) as x}<tr><td class:warn={fos ? x.w < 5 : x.w > 4}>{x.w}</td><td class="r">{x.s.length}</td><td>{namen(x.s)}</td></tr>{/each}</tbody>
                  </table>
                  {#if st.E.length + st.offen.length}<p class="klein">Nachschreiben: {namen([...st.E, ...st.offen])}{#if nachAn} · <a href="/nachschreiben">zur Nachschreibeliste ›</a>{/if}</p>{/if}
                  {#if st.leer.length}<p class="klein leise">Noch leer: {namen(st.leer)}</p>{/if}
                  {#if l.ewh}<p class="klein leise">Aus EWH übernommen ({l.ewh.titel}). {#if ewhAdresse}<a href={ewhAdresse} target="_blank" rel="noopener">Genaueres zur Note und Leistungsentwicklung in EWH ›</a>{:else if ewhAn}Für einen Link zu EWH die Adresse unter <a href="/ewh/{kurs.id}">Aus EWH übernehmen</a> eintragen.{/if}</p>{/if}
                  {#if l.gruppe === 'klausuren' && sp.anzahl}<p class="klein leise">Anteil unter der Grenze {prozent(sp.unter / sp.anzahl)}{sp.unter / sp.anzahl > 1 / 3 ? ' – mehr als ein Drittel, Genehmigung nötig' : ''}.{#if istAn(d.einstellungen, 'klausur')} <a href="/klausur/{kurs.id}?l={l.id}">Klausur auswerten und Vordruck drucken ›</a>{/if}</p>{/if}
                </div>
              {/if}
            </li>
          {/each}
        </ul>
      {:else}<p class="klein leise">Noch keine Leistungen im Notenbuch.</p>{/if}
    </section>

    <section class="karte breit">
      <h2>Knapp an der nächsten Note</h2>
      <p class="klein leise">Vor dem Notenschluss: {kurs.profil === 'OSZ' ? `höchstens ${KNAPP.oszProzent} %-Punkte unter der besseren Note` : kurs.profil === 'FHR' ? `Notenschnitt höchstens ${zahl(KNAPP.fhr)} über der Grenze` : istKA(kurs.klasse) ? 'oben in der Notenstufe' : `ungerundet mindestens ${zahl(KNAPP.fosExakt)} über der geltenden Punktzahl`}. Die Rechnung bleibt, wie sie ist.</p>
      {#if knapp.length}
        <ul class="hl">
          {#each knapp as k (k.sid)}
            {@const s = wer(k.sid)}
            {#if s}
              <li>
                <a href="/schueler/{s.id}?kurs={kurs.id}">{name(s)}</a>
                <span class="chips"><span class="hchip sensibel">{kurs.profil === 'FOS' && !istKA(kurs.klasse) ? `zu ${k.ziel}` : `zur ${k.ziel}`}</span></span>
                <span class="klein leise sensibel">{k.text}{kurs.endnoten[k.sid] !== undefined ? ` · festgelegt: ${kurs.endnoten[k.sid]}` : ''}</span>
              </li>
            {/if}
          {/each}
        </ul>
      {:else}<p class="klein leise">Gerade ist niemand knapp davor.</p>{/if}
    </section>

    <section class="karte breit" data-test="schere">
      <h2>Klausur gegen mündlich</h2>
      <p class="klein leise">Wer liegt in einem der beiden Bereiche mindestens {abstandText(fos ? schw.schereNP : schw.schereNote)} vorn? Verglichen werden Klausurschnitt und mündliche Noten aus dem Notenbuch, ohne Tests.{kurs.profil === 'OSZ' ? ' Die Klausurprozente werden dafür auf die Notenskala umgerechnet.' : ''} Die Schwelle stellst du unten bei „Schwellen anpassen“ ein.</p>
      {#if schere.klasse}
        <p class="klein">Klasse im Schnitt ({schere.anzahl} mit beidem): Klausuren <b class="zahl sensibel">{schnitt(schere.klasse.klausur)}</b>, mündlich <b class="zahl sensibel">{schnitt(schere.klasse.muendlich)}</b></p>
        {#if schere.liste.length}
          <div class="schere">
            {#each schereGruppen as g (g.titel)}
              <div>
                <h3>{g.titel} <span class="klein leise">({g.liste.length})</span></h3>
                {#if g.liste.length}
                  <ul class="hl">
                    {#each g.liste as x (x.sid)}
                      {@const s = wer(x.sid)}
                      {#if s}
                        <li>
                          <a href="/schueler/{s.id}?kurs={kurs.id}">{name(s)}</a>
                          <span class="chips"><span class="hchip sensibel">+ {abstandText(x.abstand)}</span></span>
                          <span class="klein leise sensibel">{x.text}</span>
                        </li>
                      {/if}
                    {/each}
                  </ul>
                {:else}<p class="klein leise">Niemand.</p>{/if}
              </div>
            {/each}
          </div>
        {:else}<p class="klein leise">Bei niemandem liegen die beiden Bereiche so weit auseinander.</p>{/if}
        {#if schere.ohne.length}<p class="klein leise">Nicht verglichen, weil Klausur- oder mündliche Note fehlt: {namen(schere.ohne)}</p>{/if}
      {:else}<p class="klein leise">Noch nicht vergleichbar: Dafür braucht es je Person eine Klausurnote und eine mündliche Note im Notenbuch.</p>{/if}
    </section>

    <section class="karte breit">
      <div class="zeile"><h2 class="raum">Genauer hinsehen</h2><button class="pille nicht-drucken" aria-pressed={schwellenOffen} onclick={() => (schwellenOffen = !schwellenOffen)}>Schwellen anpassen</button></div>
      <p class="klein leise">Leise Hinweise, keine Bewertung: Leistungsabfall (letzte Note {abfallText} unter dem eigenen Schnitt), letzte Note an der Grenze ({grenzeText}, zum Vorwarnen), mündlich still ({schw.stillTage} Tage ohne Eintrag, während die Klasse welche bekam; Ferien zählen nicht), Fehlzeiten ab {schw.fehlzeitenAb} %, zuletzt öfter gefehlt (mindestens 4 Std. in 4 Wochen, mehr als anderthalbmal so viel wie davor), Gesamtnote unter der Grenze oder auf der Kippe.</p>
      {#if schwellenOffen}
        <div class="detail schwellen nicht-drucken">
          {#each SCHWELLE_TEXT as x (x.k)}
            <div class="sz">
              <span>{x.text}</span>
              <button class="taste" aria-label="{x.text} kleiner" onclick={() => schwelle(x.k, -1)}>−</button>
              <b class="zahl">{x.zeige(schw[x.k])}</b>
              <button class="taste" aria-label="{x.text} größer" onclick={() => schwelle(x.k, 1)}>+</button>
              {#if schw[x.k] !== SCHWELLEN_STANDARD[x.k]}<span class="klein leise">Standard {x.zeige(SCHWELLEN_STANDARD[x.k])}</span>{/if}
            </div>
          {/each}
          <p class="klein leise">Gilt für alle deine Klassen. Unter der Grenze und auf der Kippe folgen fest der Warnampel im Notenbuch, die 30-%-Regel bleibt fest.
            {#if !istStandard(schw)}<button class="link" onclick={schwellenZurueck}>Zurück auf Standard</button>{/if}</p>
        </div>
      {/if}
      {#if hinw.length}
        <ul class="hl">
          {#each hinw as h (h.sid)}
            {@const s = wer(h.sid)}
            {#if s}
              <li>
                <a href="/schueler/{s.id}?kurs={kurs.id}">{name(s)}</a>
                <span class="chips">{#each h.liste as x}<span class="hchip {x.art}" title={x.text}>{ART[x.art]}</span>{/each}</span>
                <span class="klein leise">{h.liste.map((x) => x.text).join(' · ')}</span>
              </li>
            {/if}
          {/each}
        </ul>
      {:else}<p class="klein leise">Gerade fällt niemand auf.</p>{/if}
    </section>
  </div>
  {/if}
{/if}

<style>
  .seite { padding: 16px 32px 40px; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; max-width: 1500px; }
  .seite > section { min-width: 0; overflow-x: auto; }
  .breit { grid-column: 1 / -1; }
  .kacheln { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 8px; margin: 12px 0; }
  .kz { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); padding: 10px 12px; background: var(--leo-flaeche-leise); display: flex; flex-direction: column; gap: 4px; text-align: left; color: var(--leo-tinte); text-decoration: none; }
  button.kz:hover, a.kz:hover { border-color: var(--leo-akzent); }
  .kz[aria-expanded='true'] { border: 2px solid var(--leo-akzent); background: var(--leo-akzent-hell); padding: 9px 11px; }
  .kz b { font-size: 22px; font-weight: 750; }
  .warn { color: var(--leo-warnung); font-weight: 600; }
  .gold { color: var(--leo-stern-text); font-weight: 600; }
  .detail { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); padding: 8px 12px; margin-top: 10px; }
  .namen { list-style: none; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: 6px 16px; }
  .namen a, .hl a { color: var(--leo-tinte); font-weight: 600; text-decoration: none; }
  .saeulen { display: flex; gap: 8px; align-items: flex-end; height: 160px; margin-top: 10px; }
  .saeule { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 4px; height: 100%; border: 0; background: none; padding: 0; border-radius: var(--leo-r-s); min-height: var(--leo-ziel-touch); }
  .saeule .balken { display: block; width: 100%; min-height: 2px; background: var(--leo-balken-leise); border-radius: 6px 6px 0 0; }
  .saeule .balken.schlecht { background: var(--leo-warnung-hell); border: 1px solid var(--leo-warnung); border-bottom: 0; }
  .saeule[aria-expanded='true'] .balken { outline: 2px solid var(--leo-akzent); outline-offset: 2px; }
  .anz { font-weight: 700; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th { text-align: left; font-size: var(--leo-text-s); color: var(--leo-leise); font-weight: 600; padding: 6px 8px; border-bottom: 1px solid var(--leo-linie); }
  td { padding: 6px 8px; border-bottom: 1px dashed var(--leo-linie-fein); }
  .r { text-align: right; white-space: nowrap; }
  .ms { display: inline-flex; align-items: center; gap: 6px; }
  .stapel { display: flex; height: 12px; min-width: 90px; border-radius: 6px; overflow: hidden; border: 1px solid var(--leo-linie-fein); }
  .seg { display: block; height: 100%; }
  .ll, .hl { list-style: none; padding: 0; margin: 8px 0 0; }
  .ll > li, .hl > li { border-top: 1px dashed var(--leo-linie-fein); }
  .ll > li:first-child, .hl > li:first-child { border-top: 0; }
  .lz { display: grid; grid-template-columns: minmax(160px, 1.4fr) 90px 70px 1.2fr 1fr; gap: 12px; align-items: center; width: 100%; background: none; border: 0; padding: 10px 0; text-align: left; color: var(--leo-tinte); }
  .mini { display: flex; gap: 2px; align-items: flex-end; height: 24px; }
  .mb { flex: 1; min-height: 1px; background: var(--leo-balken-leise); border-radius: 2px 2px 0 0; }
  .mb.schlecht { background: var(--leo-warnung); opacity: .55; }
  .hl li { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; padding: 8px 0; }
  .hl a { min-width: 150px; }
  .schere { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 24px; margin-top: 8px; }
  .schere h3 { margin: 4px 0 0; font-size: var(--leo-text-m, 16px); }
  .schere .hl a { min-width: 120px; }
  .chips { display: flex; gap: 6px; flex-wrap: wrap; }
  .hchip { font-size: 12px; font-weight: 600; padding: 2px 8px; border-radius: var(--leo-r-pill); background: var(--leo-taste); color: var(--leo-tinte); }
  .hchip.unter, .hchip.abfall { background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .hchip.kippe, .hchip.fehlzeiten, .hchip.grenze, .hchip.fehltMehr { background: var(--leo-stern-hell); color: var(--leo-stern-text); }
  .schwellen { display: grid; gap: 6px; }
  .sz { display: grid; grid-template-columns: minmax(150px, 220px) auto 90px auto 1fr; gap: 8px; align-items: center; }
  .sz b { text-align: center; }
  .taste { min-width: var(--leo-ziel-touch); min-height: var(--leo-ziel-touch); border-radius: var(--leo-r-m); border: 1px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-tinte); font-size: 18px; font-weight: 700; }
  .taste:hover { border-color: var(--leo-akzent); }
  .link { border: 0; background: none; color: var(--leo-akzent); text-decoration: underline; padding: 0; font: inherit; }
  .verlauf { width: 100%; height: auto; max-height: 260px; margin-top: 8px; display: block; }
  .verlauf .gitter { stroke: var(--leo-linie-fein); stroke-width: 1; }
  .verlauf .grenze { stroke: var(--leo-warnung); stroke-width: 1; stroke-dasharray: 4 4; opacity: .7; }
  .verlauf .ax { font-size: 12px; fill: var(--leo-leise); }
  .verlauf .lk { fill: none; stroke: var(--leo-akzent); stroke-width: 2.5; }
  .verlauf .pk { fill: var(--leo-akzent); }
  .verlauf .ls { fill: none; stroke: var(--leo-stern); stroke-width: 2.5; }
  .verlauf .ps { fill: var(--leo-karte); stroke: var(--leo-stern); stroke-width: 2.5; }
  .legende { display: flex; gap: 16px; flex-wrap: wrap; margin: 4px 0 0; }
  .legende i { display: inline-block; width: 18px; height: 0; vertical-align: middle; margin-right: 6px; border-top: 3px solid var(--leo-akzent); }
  .legende i.ls-m { border-top-color: var(--leo-stern); }
  .legende i.gr-m { border-top: 2px dashed var(--leo-warnung); }
  .mv { gap: 12px; flex-wrap: wrap; margin-top: 8px; }
  select { min-height: 36px; margin-left: 6px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); color: var(--leo-tinte); padding: 0 8px; }
  .nur-drucken { display: none; }
  @media print {
    :global(nav), :global(.kopf .reiter), .nicht-drucken { display: none !important; }
    :global(main) { margin: 0 !important; padding: 0 !important; }
    .nur-drucken { display: block; }
    .seite { grid-template-columns: 1fr 1fr; padding: 0; gap: 10px; }
    .seite > section { break-inside: avoid; overflow: visible; box-shadow: none; }
  }
  @media (max-width: 900px) {
    .zeile { flex-wrap: wrap; }
    .untertitel { order: 3; flex-basis: 100%; }
    .sz { grid-template-columns: 1fr auto 80px auto; }
    .sz > .klein { grid-column: 1 / -1; }
    .seite { grid-template-columns: minmax(0, 1fr); padding: 12px 16px 40px; }
    .schere { grid-template-columns: minmax(0, 1fr); }
    .lz { grid-template-columns: 1fr 80px; row-gap: 4px; }
    .lz .mini { display: none; }
    td, th { padding: 6px 4px; }
    .stapel { min-width: 56px; }
  }
</style>
