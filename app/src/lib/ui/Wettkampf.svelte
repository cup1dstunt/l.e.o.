<script lang="ts">
  // Quiz-Wettkampf und Leserennen steuern und zeigen (Interaktiv Stufe 2 und 3, E181).
  // `tafel`: groß für Beamer und Schulmonitor, mit Kurznamen nur in der Rangliste (erste 3, 5 oder 10), alle anderen sehen ihren
  // Platz nur am Handy. Ohne `tafel` (Karte der Lehrkraft in der Live-Stunde): alle Namen, Antworten je Person, Fehlversuche.
  import { app, zeige } from '$lib/speicher.svelte';
  import { mitLauf, naechsteFolie, folieSchliessen, wettkampfEnde } from '$lib/mitlauf.svelte';
  import { rangliste, aufsteiger, irrtum, wkLetzte, leseStand } from '$lib/wettkampf';
  import MitErgebnis from './MitErgebnis.svelte';
  import type { MitRaum } from '$lib/typen';

  let { raum, tafel = false }: { raum: MitRaum; tafel?: boolean } = $props();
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

  const rl = $derived(wk.art === 'quiz' && f?.ende ? rangliste(raum) : []);
  const hoch = $derived(wk.art === 'quiz' && f?.ende && !wk.ende ? aufsteiger(raum) : undefined);
  const irr = $derived(f && f.ende && f.art === 'quiz' ? irrtum(f) : undefined);
  const richtigAnteil = $derived(f && f.art === 'quiz' && f.antworten.length ? f.antworten.filter((a) => a.wert === f.richtig).length / f.antworten.length : undefined);
  const ls = $derived(wk.art === 'lesen' && f ? leseStand(raum, f) : undefined);

  let arbeitet = $state(false);
  async function tun(x: () => Promise<unknown>) {
    arbeitet = true;
    try { await x(); } catch (e) { zeige((e as Error).message); } finally { arbeitet = false; }
  }
  const weiter = () => tun(() => naechsteFolie(raum));
  const aufloesen = () => tun(() => folieSchliessen(raum, f!));
  const ende = () => tun(() => wettkampfEnde(raum, d.einstellungen.mitRunden));
</script>

{#if wk.art === 'quiz'}
  {#if wk.pos === -1}
    <div class="lobby" class:gross={tafel}>
      <p class="art">Quiz-Wettkampf</p>
      <h1>{wk.titel}</h1>
      <p class="info">{wk.folien.length} Fragen{wk.sek ? ` · ${wk.sek} Sekunden je Frage` : ''}{wk.tempo ? ' · schnell sein bringt mehr Punkte' : ' · nur richtig zählt'}</p>
      <p class="zahl"><b>{mitLauf.dabei}</b> dabei</p>
      <button class="knopf haupt los" disabled={arbeitet} onclick={weiter}>Los geht's: erste Frage</button>
    </div>
  {:else if f && offen}
    <div class="frage" class:gross={tafel}>
      <div class="oben"><span class="art">Frage {f.wk! + 1} von {wk.folien.length}</span>{#if rest !== undefined}<span class="uhr" class:knapp={rest <= 5}>{rest}</span>{/if}</div>
      {#if f.sek && rest !== undefined}<div class="zeitbalken"><i style:width="{(rest / f.sek) * 100}%"></i></div>{/if}
      <h1>{f.text}</h1>
      <ol class="optionen">{#each f.optionen ?? [] as o, i}<li><span class="bu">{bu(i)}</span>{o}</li>{/each}</ol>
      <div class="zeile fuss"><p class="zahl raum"><b>{f.antworten.length}</b> von {mitLauf.dabei} geantwortet</p>
        <button class="knopf" disabled={arbeitet} onclick={aufloesen}>Jetzt auflösen</button></div>
    </div>
  {:else if f && wk.ende}
    <div class="endstand" class:gross={tafel}>
      <p class="art">{wk.titel} · Endstand</p>
      {#if tafel}
        <div class="podest">
          {#each [1, 0, 2] as i}{#if rl[i]}<div class="stufe s{rl[i].platz}"><span class="pn">{rl[i].name}</span><span class="pp">{tausend(rl[i].punkte)}</span><div class="sockel">{rl[i].platz}</div></div>{/if}{/each}
        </div>
        {#if rl.length > 3}<ol class="liste" start="4">{#each rl.slice(3, wk.top) as p}<li><span class="pl">{p.platz}.</span><span class="raum">{p.name}</span><b>{tausend(p.punkte)}</b></li>{/each}</ol>{/if}
        <p class="leise">Alle anderen sehen ihren Platz am Handy. Keine Note.</p>
      {:else}
        <ol class="liste">{#each rl as p}<li><span class="pl">{p.platz}.</span><span class="raum">{p.name}</span><span class="leise klein">{p.richtig} richtig</span><b>{tausend(p.punkte)}</b></li>{/each}</ol>
      {/if}
    </div>
  {:else if f}
    <div class="aufloesung" class:gross={tafel}>
      <div class="links">
        <p class="art">Frage {f.wk! + 1} von {wk.folien.length} · Auflösung</p>
        <h2>{f.text}</h2>
        {#if tafel}
          <ol class="loesung">
            {#each f.optionen ?? [] as o, i}
              {@const z = f.antworten.filter((a) => a.wert === i).length}
              <li class:ok={i === f.richtig}><span class="bu">{bu(i)}</span><span class="raum">{o}{#if i === f.richtig}<span class="haken"> ✓</span>{/if}</span><b>{z}</b><span class="spur"><i style:width="{f.antworten.length ? (z / f.antworten.length) * 100 : 0}%"></i></span></li>
            {/each}
          </ol>
          <p class="info">{#if richtigAnteil !== undefined}<b>{Math.round(richtigAnteil * 100)} %</b> richtig{:else}Keine Antworten{/if}{#if irr} · häufigster Irrtum: <b>{bu(irr.i)}</b> {irr.text} ({irr.zahl}){/if}</p>
        {:else}
          <MitErgebnis {raum} frage={f} />
          {#if irr}<p class="info klein">Häufigster Irrtum: <b>{bu(irr.i)}</b> {irr.text} ({irr.zahl})</p>{/if}
        {/if}
      </div>
      <div class="rechts">
        <p class="art">Zwischenstand</p>
        <ol class="liste">{#each tafel ? rl.slice(0, wk.top) : rl as p}<li><span class="pl">{p.platz}.</span><span class="raum">{p.name}</span>{#if p.zuletzt > 0}<span class="plus">+{tausend(p.zuletzt)}</span>{/if}<b>{tausend(p.punkte)}</b></li>{/each}</ol>
        {#if hoch}<p class="hoch">Aufsteiger: <b>{hoch.name}</b>, {hoch.um} Plätze nach oben</p>{/if}
        <button class="knopf haupt los" disabled={arbeitet} onclick={letzte ? ende : weiter}>{letzte ? 'Endstand zeigen' : 'Nächste Frage'}</button>
      </div>
    </div>
  {/if}
{:else if f && ls}
  <div class="lesen" class:gross={tafel}>
    <div class="oben"><p class="art">Leserennen{f.lesezeit ? ` · erst ${f.lesezeit} min lesen` : ''}</p>{#if !tafel || !offen}<span class="klein leise">{ls.personen.length} dabei · {ls.fertig} fertig</span>{/if}</div>
    <h1>{f.text}</h1>
    {#if !offen}
      <p class="art">Ergebnis</p>
      {#if ls.teams.length}
        <ol class="liste">{#each ls.teams as t, i}<li><span class="pl">{i + 1}.</span><span class="raum">{t.name}</span><b>{Math.round(t.anteil * 100)} %</b></li>{/each}</ol>
      {:else}
        <ol class="liste">{#each tafel ? ls.personen.slice(0, wk.top) : ls.personen as p}<li><span class="pl">{p.platz}.</span><span class="raum">{p.name}</span><b>{p.richtig}/{ls.aufgaben.length}</b></li>{/each}</ol>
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
  .hoch { margin: 10px 0 0; padding: 8px 12px; border-radius: var(--leo-r-m); background: var(--leo-stern-hell); }
  .podest { display: flex; align-items: flex-end; justify-content: center; gap: 16px; margin: 20px 0; }
  .stufe { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 30%; max-width: 280px; }
  .pn { font-weight: 750; text-align: center; }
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

  /* Tafel: groß */
  .gross h1 { font-size: clamp(30px, 3.4vw, 50px); line-height: 1.12; font-weight: 800; margin-bottom: 18px; }
  .gross h2 { font-size: clamp(22px, 2.2vw, 32px); }
  .gross .art { font-size: 16px; }
  .gross .info, .gross .zahl { font-size: 22px; }
  .gross .uhr { font-size: 64px; line-height: 1; }
  .gross .zeitbalken { height: 14px; }
  .gross .optionen { gap: 16px; }
  .gross .optionen li { font-size: clamp(22px, 2.3vw, 34px); font-weight: 600; padding: 20px 24px; border-radius: 14px; }
  .gross .liste li { font-size: clamp(20px, 1.9vw, 30px); padding: 8px 0; }
  .gross .pn { font-size: clamp(22px, 2.2vw, 34px); }
  .gross .pp { font-size: 22px; }
  .gross .hoch { font-size: 22px; }
  .gross .team { grid-template-columns: 160px 1fr 110px; font-size: 28px; }
  .gross .team .spur { height: 34px; }
  .gross .ag { grid-template-columns: 44px 1fr 110px; font-size: 22px; }
  .gross .an { height: 40px; font-size: 20px; }
  .gross .spur { height: 22px; }
  .gross .los { min-height: 48px; font-size: 18px; }
  .lobby.gross .info { font-size: 26px; }
  .lobby.gross .zahl { font-size: 28px; }
  .lobby.gross .zahl b { font-size: 56px; }
</style>
