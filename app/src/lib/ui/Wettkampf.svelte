<script lang="ts">
  import M from './M.svelte';
  // Quiz-Wettkampf und Leserennen steuern und zeigen (Interaktiv Stufe 2 und 3, E181).
  // `tafel`: groß für Beamer und Schulmonitor, mit Kurznamen nur in der Rangliste (erste 3, 5 oder 10), alle anderen sehen ihren
  // Platz nur am Handy. Ohne `tafel` (Karte der Lehrkraft in der Live-Stunde): alle Namen, Antworten je Person, Fehlversuche.
  import { app, zeige } from '$lib/speicher.svelte';
  import { mitLauf, naechsteFolie, etappeZeigen, folieSchliessen, wettkampfEnde, freiBewerten, freiAufloesen } from '$lib/mitlauf.svelte';
  import { rangliste, aufsteiger, irrtum, wkLetzte, leseStand, stufeVon, faktorVon, faktorText, levelTitel, hatLevel, freiListe, ergebnisCsv, etappenStand, etappenUebersicht, etappeEnde, etappenAn, LEVEL_S, RISIKO_EINSATZ } from '$lib/wettkampf';
  import MitErgebnis from './MitErgebnis.svelte';
  import { avatarUrl } from '$lib/avatare';
  import type { MitRaum } from '$lib/typen';

  // probeEnde (E255): im Probelauf schließt „Rennen beenden“ nur den Probe-Raum auf diesem Gerät, ohne Server und ohne Speichern
  let { raum, tafel = false, probeEnde }: { raum: MitRaum; tafel?: boolean; probeEnde?: () => void } = $props();
  const d = app.d!;
  const wk = $derived(raum.wettkampf!);
  const f = $derived(wkLetzte(raum));
  const offen = $derived(!!f && !f.ende);
  const letzte = $derived(wk.pos >= wk.folien.length - 1);
  const tausend = (n: number) => n.toLocaleString('de-DE');
  const bu = (i: number) => String.fromCharCode(65 + i);

  // Uhr für die Restzeit (nur während einer Frage mit Zeit)
  let jetzt = $state(Date.now());
  $effect(() => {
    if (!offen || !f?.sek) return;
    const t = setInterval(() => (jetzt = Date.now()), 250);
    return () => clearInterval(t);
  });
  const rest = $derived(f?.sek && offen ? Math.max(0, Math.ceil(f.sek - (jetzt - Date.parse(f.start)) / 1000)) : undefined);
  // Level-Bildschirm (E219): Restsekunden bis es von selbst weitergeht
  $effect(() => {
    if (!wk.level) return;
    const t = setInterval(() => (jetzt = Date.now()), 500);
    return () => clearInterval(t);
  });
  const levelRest = $derived(wk.level ? Math.min(LEVEL_S, Math.max(0, Math.ceil(LEVEL_S - (jetzt - Date.parse(wk.level.seit)) / 1000))) : 0);
  const mitLevel = $derived(hatLevel(wk));
  const st = $derived(f ? stufeVon(wk.folien[f.wk ?? 0] ?? f) : 1);
  const kopf = $derived(f ? `Frage ${f.wk! + 1} von ${wk.folien.length}${mitLevel ? ` · Level ${st} · Punkte ${faktorText(faktorVon(wk.stufen, st))}` : ''}` : '');
  const einsatz = $derived(f?.art === 'einsatz');
  const pruefen = $derived(!!f && f.art === 'frei' && !!f.ende && !f.aufgeloest); // Freitext: Lehrkraft prüft
  const frei = $derived(f?.art === 'frei' ? freiListe(raum, f) : []);
  const freiRichtig = $derived(frei.reduce((s, x) => s + x.wert, 0));
  const vorzeichen = (n: number) => (n > 0 ? `+${tausend(n)}` : `−${tausend(-n)}`);

  function csvLaden() {
    const blob = new Blob([ergebnisCsv(raum)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${wk.titel.replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'Quiz'} ${wk.klasse} ${wk.datum}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  const rl = $derived(wk.art === 'quiz' && (f?.ende || wk.level) ? rangliste(raum) : []);
  const hoch = $derived(wk.art === 'quiz' && f?.ende && !wk.ende ? aufsteiger(raum) : undefined);
  const irr = $derived(f && f.ende && f.art === 'quiz' ? irrtum(f) : undefined);
  const richtigAnteil = $derived(f && f.art === 'quiz' && f.antworten.length ? f.antworten.filter((a) => a.wert === f.richtig).length / f.antworten.length : undefined);
  const gesetzt = $derived(einsatz && f ? f.antworten.filter((a) => (a.wert as number) > 0).length : 0);
  // Etappen (E243): Auflösung der letzten Frage eines Levels → Etappen-Ende-Bildschirm → Weiter
  const etappeAus = $derived(f && f.aufgeloest && f.wk !== undefined && wk.art === 'quiz' && !wk.ende && !wk.etappe ? etappeEnde(wk, f.wk) : undefined);
  const et = $derived(wk.art === 'quiz' && wk.etappe && !wk.ende && f?.aufgeloest ? etappenStand(raum, wk.etappe) : undefined);
  const ue = $derived(wk.art === 'quiz' && wk.ende && etappenAn(wk) ? etappenUebersicht(raum) : undefined);
  const wandel = (v: number | undefined) => (v === undefined || v === 0 ? '' : v > 0 ? `▲${v}` : `▼${-v}`);
  /** Podest-Reihenfolge: bei drei verschiedenen Plätzen 2, 1, 3, sonst nach Platz. */
  const podestReihe = <T extends { platz: number }>(l: T[]) => (l.length === 3 && l[0].platz === 1 && l[1].platz === 2 && l[2].platz === 3 ? [l[1], l[0], l[2]] : l);
  const ls = $derived(wk.art === 'lesen' && f ? leseStand(raum, f) : undefined);

  let arbeitet = $state(false);
  async function tun(x: () => Promise<unknown>) {
    arbeitet = true;
    try { await x(); } catch (e) { zeige((e as Error).message); } finally { arbeitet = false; }
  }
  const weiter = () => tun(() => naechsteFolie(raum));
  const etappeAuswerten = () => tun(() => etappeZeigen(raum, f!));
  const aufloesen = () => tun(() => folieSchliessen(raum, f!));
  const freiFertig = () => tun(() => freiAufloesen(raum, f!));
  const ende = () => (probeEnde ? probeEnde() : tun(() => wettkampfEnde(raum, d.einstellungen.mitRunden)));
</script>

<!-- E221: zufälliger Avatar je Teilnehmer (nur Quiz, Saat je Start) -->
{#snippet av(wer: number, gross = false)}{#if wk.av}<img class="av" class:avg={gross} src={avatarUrl(wk.av, wer)} alt="" width={gross ? 96 : 32} height={gross ? 96 : 32} />{/if}{/snippet}

{#if wk.art === 'quiz'}
  {#if wk.pos === -1 && !wk.level}
    <div class="lobby" class:gross={tafel}>
      <p class="art">Quiz-Wettkampf</p>
      <h1>{wk.titel}</h1>
      <p class="info">{wk.folien.length} Fragen{mitLevel ? ` in ${new Set(wk.folien.map((x) => stufeVon(x))).size} Leveln` : ''}{wk.sek ? ` · ${wk.sek} Sekunden je Frage` : ''}{wk.tempo ? ' · schnell sein bringt mehr Punkte' : ' · nur richtig zählt'}</p>
      <p class="zahl"><b>{mitLauf.dabei}</b> dabei</p>
      <button class="knopf haupt los" disabled={arbeitet} onclick={weiter}>Los geht's: erste Frage</button>
    </div>
  {:else if wk.level}
    <!-- Level-Bildschirm (E219): kurz vor der ersten Folie eines Levels, mit Zwischenstand -->
    <div class="level" class:gross={tafel}>
      <p class="art">Neues Level</p>
      <h1 class="lvl">{levelTitel(wk.stufen, wk.level.stufe)}</h1>
      <p class="faktor">Punkte {faktorText(faktorVon(wk.stufen, wk.level.stufe))}</p>
      {#if rl.length}
        <p class="art">Zwischenstand</p>
        <ol class="liste">{#each tafel ? rl.slice(0, wk.top) : rl as p}<li><span class="pl">{p.platz}.</span>{@render av(p.wer)}<span class="raum">{p.name}</span><b>{tausend(p.punkte)}</b></li>{/each}</ol>
      {/if}
      <button class="knopf haupt los" disabled={arbeitet} onclick={weiter}>Weiter{levelRest ? ` (${levelRest})` : ''}</button>
    </div>
  {:else if f && offen && einsatz}
    <!-- Risiko-Frage (E219): erst setzen, dann kommt die Frage -->
    <div class="risiko" class:gross={tafel}>
      <div class="oben"><span class="art">{kopf}</span>{#if rest !== undefined}<span class="uhr" class:knapp={rest <= 5}>{rest}</span>{/if}</div>
      {#if f.sek && rest !== undefined}<div class="zeitbalken"><i style:width="{(rest / f.sek) * 100}%"></i></div>{/if}
      <h1 class="ansage">Risiko-Frage!</h1>
      <p class="info">Setzt am Handy 0, {RISIKO_EINSATZ.slice(1).map((x) => x * 100).join(' oder ')} % eurer Punkte. Richtig: Einsatz dazu. Falsch oder keine Antwort: Einsatz weg.</p>
      <div class="zeile fuss"><p class="zahl raum"><b>{f.antworten.length}</b> von {mitLauf.dabei} haben gewählt{#if gesetzt}<span> · {gesetzt} setzen etwas</span>{/if}</p>
        <button class="knopf" disabled={arbeitet} onclick={weiter}>Frage zeigen</button></div>
    </div>
  {:else if f && offen}
    <div class="frage" class:gross={tafel}>
      <div class="oben"><span class="art">{kopf}{#if f.risiko}<b class="rot"> · Risiko</b>{/if}</span>{#if rest !== undefined}<span class="uhr" class:knapp={rest <= 5}>{rest}</span>{/if}</div>
      {#if f.sek && rest !== undefined}<div class="zeitbalken"><i style:width="{(rest / f.sek) * 100}%"></i></div>{/if}
      <h1><M t={f.text} /></h1>
      {#if f.art === 'quiz'}
        <ol class="optionen">{#each f.optionen ?? [] as o, i}<li><span class="bu">{bu(i)}</span><M t={o} /></li>{/each}</ol>
      {:else if f.art === 'reihenfolge'}
        <ul class="optionen eins">{#each (f.misch ?? []).map((i) => f.optionen?.[i]) as o}<li><M t={o} /></li>{/each}</ul>
        <p class="info leise">Am Handy in die richtige Reihenfolge tippen.</p>
      {:else if f.art === 'zuordnen'}
        <ul class="optionen">{#each (f.misch ?? []).map((i) => f.optionen?.[i]) as o}<li><M t={o} /></li>{/each}</ul>
        <p class="info leise">Kategorien: <b><M t={(f.kategorien ?? []).join(' · ')} /></b></p>
      {:else if f.art === 'schaetzen'}
        <p class="info leise">Schätzt am Handy eine Zahl. Je näher, desto mehr Punkte.</p>
      {:else if f.art === 'frei'}
        <p class="info leise">Antwort am Handy tippen (höchstens 120 Zeichen).</p>
      {/if}
      <div class="zeile fuss"><p class="zahl raum"><b>{f.antworten.length}</b> von {mitLauf.dabei} geantwortet</p>
        <button class="knopf" disabled={arbeitet} onclick={aufloesen}>{f.art === 'frei' ? 'Antworten schließen' : 'Jetzt auflösen'}</button></div>
    </div>
  {:else if f && pruefen}
    <!-- Freitext (E219): erst prüft die Lehrkraft, dann Auflösung. Tafel ohne Namen und ohne Antworten. -->
    <div class="frage" class:gross={tafel}>
      <p class="art">{kopf} · Antworten prüfen</p>
      <h2><M t={f.text} /></h2>
      {#if tafel}
        <p class="zahl"><b>{f.antworten.length}</b> Antwort{f.antworten.length === 1 ? '' : 'en'} · werden gerade geprüft</p>
        <p class="leise klein">Prüfen geht in der Live-Stunde (Karte Mitmachen), dort mit Namen. Hier ohne Prüfung weiter: L.E.O. nimmt den Vorschlag.</p>
        <button class="knopf" disabled={arbeitet} onclick={freiFertig}>Vorschlag übernehmen und auflösen</button>
      {:else}
        <p class="klein">Musterlösung: <b>{(f.muster ?? []).join(' · ')}</b></p>
        <p class="klein leise">L.E.O. hat vorab markiert (gestrichelt = Vorschlag). Ein Tipp ändert das Urteil.</p>
        <ul class="pruefliste">
          {#each frei as x (x.a.wer)}
            <li><span class="pn2">{x.name}</span><span class="raum ant"><M t={x.text} /></span>
              <span class="drei" role="group" aria-label="Urteil für {x.name}">
                {#each [[1, 'richtig'], [0.5, 'halb'], [0, 'falsch']] as [w, t]}
                  <button class="chip" class:vor={x.a.bewertet === undefined && x.vorschlag === w} aria-pressed={x.wert === w} onclick={() => freiBewerten(f, x.a.wer, x.a.bewertet === w ? undefined : (w as 0 | 0.5 | 1))}>{t}</button>
                {/each}
              </span></li>
          {:else}<li class="leise">Keine Antworten.</li>{/each}
        </ul>
        <button class="knopf haupt los" disabled={arbeitet} onclick={freiFertig}>Fertig geprüft: auflösen ({tausend(freiRichtig)} richtig)</button>
      {/if}
    </div>
  {:else if f && et}
    <!-- Etappen-Ende (E243): Etappensieger nach den Punkten genau dieses Levels, darunter der Gesamtstand mit Veränderung. Kein Zeitlimit. -->
    <div class="etappe" class:gross={tafel}>
      <p class="art">{wk.titel} · Zwischenwertung</p>
      <h1>Etappe {et.stufe} geschafft{wk.stufen?.[et.stufe - 1]?.name ? ` · ${wk.stufen[et.stufe - 1].name}` : ''}</h1>
      {#if et.podest.length}
        <p class="art">{et.sieger.length > 1 ? 'Etappensieger (Gleichstand)' : 'Etappensieger'}</p>
        {#if tafel}
          <div class="podest">
            {#each podestReihe(et.podest) as x (x.wer)}<div class="stufe s{x.platz}">{@render av(x.wer, true)}<span class="pn">{x.name}</span><span class="pp">{vorzeichen(x.punkte)}</span><div class="sockel">{x.platz}</div></div>{/each}
          </div>
        {:else}
          <ol class="liste">{#each et.podest as x (x.wer)}<li><span class="pl">{x.platz}.</span>{@render av(x.wer)}<span class="raum">{x.name}</span><span class="plus">{vorzeichen(x.punkte)}</span></li>{/each}</ol>
        {/if}
      {:else}
        <p class="info">In dieser Etappe hat niemand Punkte geholt.</p>
      {/if}
      <p class="art">Gesamtstand</p>
      <ol class="liste">{#each tafel ? et.liste.slice().sort((a, b) => a.gesamtPlatz - b.gesamtPlatz || a.name.localeCompare(b.name, 'de')).slice(0, wk.top) : et.liste.slice().sort((a, b) => a.gesamtPlatz - b.gesamtPlatz || a.name.localeCompare(b.name, 'de')) as x (x.wer)}<li><span class="pl">{x.gesamtPlatz}.</span>{@render av(x.wer)}<span class="raum">{x.name}</span>{#if wandel(x.veraenderung)}<span class={x.veraenderung! > 0 ? 'plus' : 'minus'} aria-label={x.veraenderung! > 0 ? `${x.veraenderung} Plätze nach oben` : `${-x.veraenderung!} Plätze nach unten`}>{wandel(x.veraenderung)}</span>{/if}<b>{tausend(x.gesamt)}</b></li>{/each}</ol>
      <button class="knopf haupt los" disabled={arbeitet} onclick={letzte ? ende : weiter}>{letzte ? 'Endstand zeigen' : 'Weiter'}</button>
    </div>
  {:else if f && wk.ende}
    <div class="endstand" class:gross={tafel}>
      <p class="art">{wk.titel} · Endstand</p>
      <div class="haupt">
      {#if tafel}
        <div class="podest">
          {#each [1, 0, 2] as i}{#if rl[i]}<div class="stufe s{rl[i].platz}">{@render av(rl[i].wer, true)}<span class="pn">{rl[i].name}</span><span class="pp">{tausend(rl[i].punkte)}</span><div class="sockel">{rl[i].platz}</div></div>{/if}{/each}
        </div>
        {#if rl.length > 3}<ol class="liste" start="4">{#each rl.slice(3, wk.top) as p}<li><span class="pl">{p.platz}.</span>{@render av(p.wer)}<span class="raum">{p.name}</span><b>{tausend(p.punkte)}</b></li>{/each}</ol>{/if}
        <p class="leise">Alle anderen sehen ihren Platz am Handy. Keine Note.</p>
      {:else}
        <ol class="liste">{#each rl as p}<li><span class="pl">{p.platz}.</span>{@render av(p.wer)}<span class="raum">{p.name}</span><span class="leise klein">{p.richtig} richtig</span><b>{tausend(p.punkte)}</b></li>{/each}</ol>
      {/if}
      </div>
      <div class="neben">
      {#if ue?.etappen.length}
        <div class="etappen">
          <p class="art">Etappen</p>
          <ul class="liste">{#each ue.etappen as e}<li><span class="raum">Etappe {e.stufe}{e.name ? ` · ${e.name}` : ''}</span><b>{e.sieger.map((x) => x.name).join(', ')}</b></li>{/each}</ul>
          {#if ue.meiste.length}{@const m = ue.etappen.flatMap((e) => e.sieger).find((x) => x.wer === ue.meiste[0])}<p class="info">Die meisten Etappensiege: <b>{m?.name}</b> ({ue.siege.get(ue.meiste[0])})</p>{/if}
        </div>
      {/if}
      {#if rl.length}<button class="knopf csv" onclick={csvLaden}>Ergebnis herunterladen (CSV)</button>
        <p class="leise klein">Nur auf dieses Gerät: Name, Punkte je Level, Gesamt, Anzahl richtig, Platz. Nichts geht an den Server, nichts bleibt in der Runde.</p>{/if}
      </div>
    </div>
  {:else if f}
    <div class="aufloesung" class:gross={tafel}>
      <div class="links">
        <p class="art">{kopf} · Auflösung</p>
        <h2><M t={f.text} /></h2>
        {#if f.art === 'quiz' && tafel}
          <ol class="loesung">
            {#each f.optionen ?? [] as o, i}
              {@const z = f.antworten.filter((a) => a.wert === i).length}
              <li class:ok={i === f.richtig}><span class="bu">{bu(i)}</span><span class="raum"><M t={o} />{#if i === f.richtig}<span class="haken"> ✓</span>{/if}</span><b>{z}</b><span class="spur"><i style:width="{f.antworten.length ? (z / f.antworten.length) * 100 : 0}%"></i></span></li>
            {/each}
          </ol>
          <p class="info">{#if richtigAnteil !== undefined}<b>{Math.round(richtigAnteil * 100)} %</b> richtig{:else}Keine Antworten{/if}{#if irr} · häufigster Irrtum: <b>{bu(irr.i)}</b> <M t={irr.text} /> ({irr.zahl}){/if}</p>
        {:else if f.art === 'frei'}
          <p class="klein leise">Musterlösung</p>
          <ul class="muster">{#each f.muster ?? [] as m}<li><M t={m} /></li>{/each}</ul>
          <p class="info"><b>{tausend(freiRichtig)}</b> von {f.antworten.length} richtig</p>
        {:else}
          <MitErgebnis {raum} frage={f} {tafel} />
          {#if f.art === 'schaetzen' && f.richtig !== undefined}<p class="info">Richtig: <b>{f.richtig.toLocaleString('de-DE')}</b></p>{/if}
          {#if irr}<p class="info klein">Häufigster Irrtum: <b>{bu(irr.i)}</b> <M t={irr.text} /> ({irr.zahl})</p>{/if}
        {/if}
      </div>
      <div class="rechts">
        <p class="art">Zwischenstand</p>
        <ol class="liste">{#each tafel ? rl.slice(0, wk.top) : rl as p}<li><span class="pl">{p.platz}.</span>{@render av(p.wer)}<span class="raum">{p.name}</span>{#if p.zuletzt > 0}<span class="plus">{vorzeichen(p.zuletzt)}</span>{:else if p.zuletzt < 0}<span class="minus">{vorzeichen(p.zuletzt)}</span>{/if}<b>{tausend(p.punkte)}</b></li>{/each}</ol>
        {#if hoch}<p class="hoch">Aufsteiger: <b>{hoch.name}</b>, {hoch.um} Plätze nach oben</p>{/if}
        <button class="knopf haupt los" disabled={arbeitet} onclick={etappeAus ? etappeAuswerten : letzte ? ende : weiter}>{etappeAus ? `Etappe ${etappeAus} auswerten` : letzte ? 'Endstand zeigen' : 'Nächste Frage'}</button>
      </div>
    </div>
  {/if}
{:else if f && ls}
  <div class="lesen" class:gross={tafel}>
    <div class="oben"><p class="art">Leserennen{f.lesezeit ? ` · erst ${f.lesezeit} min lesen` : ''}</p>{#if !tafel || !offen}<span class="klein leise">{ls.personen.length} dabei · {ls.fertig} fertig</span>{/if}</div>
    <h1><M t={f.text} /></h1>
    {#if !offen}
      <p class="art">Ergebnis</p>
      {#if ls.teams.length}
        <ol class="liste">{#each ls.teams as t, i}<li><span class="pl">{i + 1}.</span><span class="raum">{t.name}</span><b>{Math.round(t.anteil * 100)} %</b></li>{/each}</ol>
      {:else}
        <ol class="liste">{#each tafel ? ls.personen.slice(0, wk.top) : ls.personen as p}<li><span class="pl">{p.platz}.</span>{@render av(p.wer)}<span class="raum">{p.name}</span><b>{p.richtig}/{ls.aufgaben.length}</b></li>{/each}</ol>
      {/if}
    {:else if ls.teams.length}
      <div class="teams">
        {#each ls.teams as t}<div class="team"><span class="tn">{t.name}</span><span class="spur"><i style:width="{t.anteil * 100}%"></i></span><b>{Math.round(t.anteil * 100)} %</b></div>{/each}
      </div>
    {:else}
      <p class="zahl"><b>{ls.fertig}</b> von {ls.personen.length} fertig{#if tafel && ls.personen.some((p) => p.fertig)}<span class="leise"> · zuerst fertig: {ls.personen.filter((p) => p.fertig).slice(0, 3).map((p) => p.name).join(', ')}</span>{/if}</p>
    {/if}
    {#if offen}
      <div class="aufg">
        {#each ls.aufgaben as a, i}
          <div class="ag" class:schwer={i === ls.schwerste}><span class="an">{i + 1}</span><span class="spur"><i style:width="{a.anteil * 100}%"></i></span><span class="az">{a.geloest}{#if a.fehl}<span class="leise"> · {a.fehl}✗</span>{/if}</span></div>
        {/each}
      </div>
      {#if ls.schwerste !== undefined}<p class="info">Schwierigste Aufgabe: <b>{ls.schwerste + 1}</b> · <span lang="en">{ls.aufgaben[ls.schwerste].text}</span></p>{/if}
    {/if}
    {#if !tafel && ls.personen.length}
      <details class="wer" open={!offen}><summary class="klein">Wer steht wo?</summary>
        {#each ls.personen as p}
          <div class="person"><span class="raum">{p.name}{#if p.team >= 0}<span class="leise klein"> · Team {p.team + 1}</span>{/if}</span>
            <span class="punkte">{#each p.s as c, i}<i class={c === 'r' ? 'r' : c === 'f' ? 'f' : ''} title="Aufgabe {i + 1}"></i>{/each}</span>
            <span class="klein leise">{p.richtig}/{ls.aufgaben.length}{p.fehl ? ` · ${p.fehl} Fehlversuch${p.fehl === 1 ? '' : 'e'}` : ''}</span></div>
        {/each}
      </details>
    {/if}
    {#if offen}<button class="knopf haupt los" disabled={arbeitet} onclick={ende}>Rennen beenden und Ergebnis zeigen</button>{/if}
  </div>
{/if}

<style>
  h1 { margin: 0 0 10px; font-size: 20px; line-height: 1.2; }
  h2 { margin: 0 0 8px; font-size: 17px; }
  .art { margin: 0 0 4px; font-size: 13px; text-transform: uppercase; letter-spacing: .06em; font-weight: 650; color: var(--leo-leise); }
  .info { margin: 8px 0; }
  .zahl { margin: 6px 0; }
  .zahl b { color: var(--leo-akzent); font-size: 1.4em; }
  .los { margin-top: 10px; }
  .oben { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .uhr { font-weight: 800; font-size: 26px; color: var(--leo-akzent); font-variant-numeric: tabular-nums; }
  .uhr.knapp { color: var(--leo-warnung); }
  .zeitbalken { height: 8px; border-radius: 999px; background: var(--leo-taste); overflow: hidden; margin: 6px 0 12px; }
  .zeitbalken i { display: block; height: 100%; background: var(--leo-akzent); transition: width .25s linear; }
  .optionen { list-style: none; padding: 0; margin: 8px 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .optionen li { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 10px 12px; display: flex; align-items: center; gap: 10px; }
  .bu { flex: none; display: inline-grid; place-items: center; width: 1.7em; height: 1.7em; border-radius: 7px; background: var(--leo-akzent-hell); color: var(--leo-akzent); font-weight: 800; }
  .fuss { align-items: center; gap: 12px; flex-wrap: wrap; }
  .aufloesung { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 20px; }
  @media (max-width: 700px) { .aufloesung { grid-template-columns: 1fr; } }
  .loesung { list-style: none; margin: 10px 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  .loesung li { display: grid; grid-template-columns: auto 1fr auto; gap: 4px 12px; align-items: center; color: var(--leo-leise); }
  .loesung li.ok { color: var(--leo-tinte); font-weight: 700; }
  .loesung .spur { grid-column: 1 / -1; height: 10px; }
  .loesung li:not(.ok) .spur i { background: color-mix(in srgb, var(--leo-akzent) 30%, var(--leo-taste)); }
  .loesung li.ok .bu { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .haken { color: var(--leo-akzent); }
  .gross .loesung li { font-size: clamp(20px, 2vw, 30px); }
  .gross .loesung .spur { height: 16px; }
  .liste { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  .liste li { display: flex; align-items: baseline; gap: 10px; padding: 6px 0; border-bottom: 1px solid var(--leo-linie-fein); font-variant-numeric: tabular-nums; }
  .pl { width: 2em; color: var(--leo-leise); font-weight: 700; }
  .plus { color: var(--leo-akzent); font-size: .85em; font-weight: 650; }
  .minus { color: var(--leo-warnung); font-size: .85em; font-weight: 650; }
  .rot { color: var(--leo-warnung); }
  .level { text-align: center; }
  .level .liste { max-width: 520px; margin: 0 auto; text-align: left; }
  .lvl { margin: 6px 0 4px; }
  .faktor { margin: 0 0 16px; font-size: 20px; font-weight: 800; color: var(--leo-akzent); }
  .risiko .ansage { color: var(--leo-warnung); font-size: 30px; }
  .optionen.eins { grid-template-columns: 1fr; }
  .muster { margin: 4px 0 8px; padding-left: 20px; font-weight: 650; }
  .pruefliste { list-style: none; margin: 8px 0; padding: 0; display: flex; flex-direction: column; }
  .pruefliste li { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; padding: 6px 0; border-bottom: 1px solid var(--leo-linie-fein); }
  .pn2 { width: 8em; flex: none; font-weight: 650; }
  .ant { min-width: 10em; }
  .drei { display: flex; gap: 4px; }
  .drei .chip[aria-pressed='true'] { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .drei .chip.vor[aria-pressed='true'] { background: var(--leo-akzent-hell); color: var(--leo-akzent); border-style: dashed; } /* nur Vorschlag */
  .csv { margin-top: 12px; }
  .etappen { margin-top: 12px; }
  .etappe .liste { max-width: 640px; }
  .hoch { margin: 10px 0 0; padding: 8px 12px; border-radius: var(--leo-r-m); background: var(--leo-stern-hell); }
  .podest { display: flex; align-items: flex-end; justify-content: center; gap: 16px; margin: 20px 0; }
  .stufe { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 30%; max-width: 280px; }
  .pn { font-weight: 750; text-align: center; }
  .av { width: 1.6em; height: 1.6em; flex: none; align-self: center; border-radius: 22%; }
  .avg { width: clamp(64px, 7vw, 120px); height: clamp(64px, 7vw, 120px); }
  .pp { color: var(--leo-leise); font-variant-numeric: tabular-nums; }
  .sockel { width: 100%; display: grid; place-items: center; font-size: 30px; font-weight: 800; border-radius: var(--leo-r-l) var(--leo-r-l) 0 0; background: var(--leo-akzent-hell); color: var(--leo-akzent); height: 70px; }
  .s1 .sockel { height: 120px; background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .s2 .sockel { height: 92px; }
  .teams, .aufg { display: flex; flex-direction: column; gap: 8px; margin: 10px 0; }
  .team, .ag { display: grid; grid-template-columns: 90px 1fr 70px; gap: 10px; align-items: center; }
  .ag { grid-template-columns: 28px 1fr 70px; }
  .ag.schwer .an { background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .an { display: grid; place-items: center; height: 26px; border-radius: 6px; background: var(--leo-taste); font-weight: 700; font-size: 13px; }
  .az, .team b { text-align: right; font-variant-numeric: tabular-nums; }
  .spur { height: 14px; background: var(--leo-taste); border-radius: 999px; overflow: hidden; }
  .spur i { display: block; height: 100%; background: var(--leo-akzent); border-radius: 999px; transition: width .4s; }
  .wer { margin-top: 10px; }
  .wer summary { cursor: pointer; min-height: 30px; }
  .person { display: flex; align-items: center; gap: 10px; padding: 5px 0; border-bottom: 1px solid var(--leo-linie-fein); flex-wrap: wrap; }
  .punkte { display: flex; gap: 3px; }
  .punkte i { width: 12px; height: 12px; border-radius: 3px; background: var(--leo-taste); }
  .punkte i.r { background: var(--leo-akzent); }
  .punkte i.f { background: var(--leo-warnung); }

  /* Tafel: groß. Vielfache der Tafel-Grundschrift --tt (24 px bei 1920×1080) */
  .gross h1 { font-size: calc(var(--tt, 20px) * 2.2); line-height: 1.12; font-weight: 800; margin-bottom: 18px; }
  .gross h2 { font-size: calc(var(--tt, 20px) * 1.5); }
  .gross .art { font-size: calc(var(--tt, 20px) * .85); }
  .gross .info, .gross .zahl { font-size: calc(var(--tt, 20px) * 1); }
  .gross .uhr { font-size: calc(var(--tt, 20px) * 3); line-height: 1; }
  .gross .zeitbalken { height: calc(var(--tt, 20px) * .6); }
  .gross .optionen { gap: calc(var(--tt, 20px) * .7); }
  .gross .optionen li { font-size: calc(var(--tt, 20px) * 1.4); font-weight: 600; padding: calc(var(--tt, 20px) * .8) calc(var(--tt, 20px) * 1); border-radius: 14px; }
  .gross .loesung li { font-size: calc(var(--tt, 20px) * 1.25); }
  .gross .liste li { font-size: calc(var(--tt, 20px) * 1.2); padding: calc(var(--tt, 20px) * .3) 0; }
  .gross .pn { font-size: calc(var(--tt, 20px) * 1.4); }
  .gross .pp { font-size: calc(var(--tt, 20px) * 1); }
  .gross .hoch { font-size: calc(var(--tt, 20px) * 1); }
  .gross .team { grid-template-columns: 7em 1fr 4em; font-size: calc(var(--tt, 20px) * 1.2); }
  .gross .team .spur { height: calc(var(--tt, 20px) * 1.4); }
  .gross .ag { grid-template-columns: 2em 1fr 5em; font-size: calc(var(--tt, 20px) * 1); }
  .gross .an { height: calc(var(--tt, 20px) * 1.6); font-size: calc(var(--tt, 20px) * .85); }
  .gross .spur { height: calc(var(--tt, 20px) * .9); }
  .endstand.gross { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 0 calc(var(--tt, 20px) * 1.5); align-items: start; }
  .endstand.gross > .art { grid-column: 1 / -1; }
  .gross .podest { margin: 6px 0; }
  @media (max-width: 900px) { .endstand.gross { display: block; } }
  .gross .los { min-height: calc(var(--tt, 20px) * 2.4); font-size: calc(var(--tt, 20px) * .85); }
  .lobby.gross .info { font-size: calc(var(--tt, 20px) * 1.2); }
  .lobby.gross .zahl { font-size: calc(var(--tt, 20px) * 1.25); }
  .lobby.gross .zahl b { font-size: calc(var(--tt, 20px) * 2.4); }
  .level.gross .lvl { font-size: calc(var(--tt, 20px) * 3); }
  .level.gross .faktor { font-size: calc(var(--tt, 20px) * 1.8); }
  .risiko.gross .ansage { font-size: calc(var(--tt, 20px) * 4); }
</style>
