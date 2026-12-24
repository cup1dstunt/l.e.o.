<script lang="ts">
  // Kann-Liste (P19, E161): „Ich kann …“-Punkte zu einer Reihe oder Klausur. Auf Papier drucken oder per Link
  // (wie die Selbsteinschätzung, E116: Server sieht keine Namen, Antworten verschlüsselt). Stand der Klasse je Punkt.
  import { kannAbweichung, kannNachziehen } from '$lib/klausurstoff';
  import { page } from '$app/state';
  import { tick } from 'svelte';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import KursKopf from '$lib/ui/KursKopf.svelte';
  import { istAn } from '$lib/module';
  import { app, speichern, zeige, neueId, dienstRufen } from '$lib/speicher.svelte';
  import { schuelerVon, namenIn, heuteISO } from '$lib/hilfen';
  import { schulAdresse, mailLink } from '$lib/nachschreiben';
  import { semesterPlan, aktuellesHalbjahr } from '$lib/semester';
  import { neueRundenId, neuerSchluessel, neuerToken, linkHash, schluesselpaar, antwortLesen, fristIn, fristText, type GeheimeAntwort } from '$lib/selbst';
  import {
    neueKannListe, ichKann, vorschlaegeAusThemen, kannBogen, kannAntwortSaeubern, klassenStand, wiederholen, fragenAntworten,
    rundenStandKann, kannMail, MAX_PUNKTE, LEVEL, LEVEL_TEXT, EINSCHAETZUNG
  } from '$lib/kannliste';
  import type { KannListe, KannPunkt } from '$lib/typen';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id));
  const liste = $derived(kurs ? schuelerVon(d, kurs) : []);
  const nameVon = $derived(namenIn(liste));
  let gewaehlt = $state<string | null>(page.url.searchParams.get('l'));
  const kl = $derived(kurs?.kannListen?.find((l) => l.id === gewaehlt) ?? kurs?.kannListen?.[0]);
  const klausuren = $derived(kurs ? kurs.leistungen.filter((l) => l.gruppe === 'klausuren') : []);
  const bezugText = (l: KannListe) =>
    l.reiheId ? (kurs?.reihen?.find((r) => r.id === l.reiheId)?.titel || 'Reihe') : l.leistungId ? (klausuren.find((x) => x.id === l.leistungId)?.name ?? 'Klausur') : '';
  const stand = $derived(kl ? klassenStand(kl) : []);
  const ueben = $derived(wiederholen(stand));
  const offeneAntworten = $derived(kl ? fragenAntworten(kl) : []);
  const runde = $derived(kl?.runde);
  const rs = $derived(runde && kurs ? rundenStandKann(runde, kurs.schueler) : null);
  // Gehört die Liste zu einer Lernlandkarte (E279)? Dann zeigt der Link die Straße und bleibt bis zur Frist änderbar
  const karte = $derived(kurs?.lernkarten?.find((k) => k.kannId === kl?.id));
  let alsKarte = $state(true);
  let fristTage = $state(page.url.searchParams.has('karte') ? 42 : 7);
  let arbeitet = $state(false);
  let fehler = $state('');

  // Vorschläge aus den geplanten Themen der Reihe
  const themen = $derived.by(() => {
    if (!kurs || !kl?.reiheId) return [];
    const plan = semesterPlan(d, kurs, aktuellesHalbjahr(d, heuteISO()), heuteISO());
    return plan.bloecke.filter((b) => b.reihe?.id === kl.reiheId).map((b) => kurs.lernstoff[b.schluessel]?.text ?? '').filter(Boolean);
  });
  const vorschlaege = $derived(kl ? vorschlaegeAusThemen(themen, kl.punkte) : []);

  function neu() {
    if (!kurs) return;
    const r = semesterPlan(d, kurs, aktuellesHalbjahr(d, heuteISO()), heuteISO()).naechster?.reihe; // laufende Reihe
    const l = neueKannListe(neueId(), r?.titel || 'Neue Kann-Liste', r ? { reiheId: r.id } : {});
    kurs.kannListen = [l, ...(kurs.kannListen ?? [])];
    gewaehlt = l.id;
    speichern();
  }
  // Verknüpft mit dem Klausurstoff (P27, E212): Änderungen am Stoff anbieten, nie still überschreiben
  const stoffKlausur = $derived(kl?.leistungId ? klausuren.find((x) => x.id === kl.leistungId && x.klausur?.inhalte?.length) : undefined);
  const abw = $derived(stoffKlausur && kl ? kannAbweichung(stoffKlausur.klausur!.inhalte!, kl) : null);
  const abwZahl = $derived(abw ? abw.neu + abw.weg + abw.geaendert : 0);
  function nachziehen() {
    if (!kl || !stoffKlausur) return;
    kannNachziehen(stoffKlausur.klausur!.inhalte!, kl, () => neueId());
    speichern();
    zeige('Klausurstoff übernommen');
  }
  function bezugSetzen(v: string) {
    if (!kl) return;
    delete kl.reiheId; delete kl.leistungId;
    if (v.startsWith('r:')) kl.reiheId = v.slice(2);
    if (v.startsWith('l:')) kl.leistungId = v.slice(2);
    speichern();
  }
  function punktNeu(bereich: KannPunkt['bereich'], text = '') {
    if (!kl || kl.punkte.length >= MAX_PUNKTE) return;
    kl.punkte.push({ id: neueId(), text: text || 'Ich kann ', level: 1, bereich });
    speichern();
  }
  function schieben(p: KannPunkt, um: number) {
    const l = kl!.punkte, i = l.indexOf(p), j = i + um;
    if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    speichern();
  }
  function weg(p: KannPunkt) {
    const l = kl!.punkte, i = l.indexOf(p);
    l.splice(i, 1);
    speichern();
    zeige('Punkt entfernt', () => { l.splice(i, 0, p); speichern(); });
  }
  function loeschen() {
    if (!kurs || !kl) return;
    const alt = kurs.kannListen!;
    kurs.kannListen = alt.filter((x) => x !== kl);
    gewaehlt = null;
    speichern();
    zeige(`„${kl.titel}“ gelöscht`, () => { kurs.kannListen = alt; speichern(); });
  }

  // ---------- Per Link ----------
  async function mitFehler(f: () => Promise<void>) {
    fehler = '';
    arbeitet = true;
    try { await f(); } catch (e) { fehler = (e as Error).message; } finally { arbeitet = false; }
  }
  const basis = $derived((d.einstellungen.selbstAdresse || (typeof location === 'undefined' ? '' : location.origin)).replace(/\/+$/, ''));
  const oeffentlich = (p: JsonWebKey): JsonWebKey => ({ kty: p.kty, crv: p.crv, x: p.x, y: p.y }); // ohne d
  function verschicken() {
    return mitFehler(async () => {
      if (!kurs || !kl) return;
      if (!kl.punkte.some((p) => p.text.trim().length > 8)) throw new Error('Bitte zuerst Punkte eintragen.');
      const id = neueRundenId();
      const paar = await schluesselpaar();
      const mitKarte = alsKarte ? karte : undefined;
      const links = Object.fromEntries(kurs.schueler.map((sid) => [sid, { token: neuerToken(id), ...(mitKarte ? { eigen: neuerSchluessel() } : {}) }]));
      const frist = fristIn(fristTage);
      await dienstRufen('selbst/runde', { id, bogen: kannBogen(kurs, kl, frist, paar.oeffentlich, mitKarte), links: await Promise.all(Object.values(links).map((l) => linkHash(l.token))) });
      kl.runde = { id, frist, basis, privat: paar.privat, links, antworten: {}, erstellt: new Date().toISOString(), ...(mitKarte ? { karte: mitKarte.id } : {}) };
      speichern();
      zeige(`${Object.keys(links).length} Links erstellt. Jetzt die Mails öffnen.`);
    });
  }
  function holen(still = false) {
    return mitFehler(async () => {
      const r = kl!.runde!;
      let a: { antworten: Record<string, { antwort: GeheimeAntwort; abgegeben: string }> };
      try { a = await dienstRufen('selbst/antworten', { id: r.id }); }
      catch (e: any) {
        if (e.status === 404) { r.beendet ??= new Date().toISOString(); speichern(); throw new Error('Die Runde ist auf dem Server nicht mehr da. Die geholten Antworten bleiben hier.'); }
        throw e;
      }
      let n = 0;
      for (const [sid, l] of Object.entries(r.links)) {
        const h = await linkHash(l.token);
        const x = a.antworten[h];
        if (!x || x.abgegeben === r.antworten[sid]?.zeit) continue;
        try { r.antworten[sid] = kannAntwortSaeubern((await antwortLesen(r.privat, x.antwort, h)) as never, kl!.punkte.map((p) => p.id), kl!.fragen.length, x.abgegeben); n++; } catch { /* nicht lesbar */ }
      }
      r.geholt = new Date().toISOString();
      speichern();
      if (!still || n) zeige(n ? `${n} neue Antwort${n === 1 ? '' : 'en'}` : 'Keine neuen Antworten');
    });
  }
  // Neue Stationen oder Punkte auf die schon verschickten Links bringen; Antworten bleiben
  function aktualisieren() {
    return mitFehler(async () => {
      const r = kl!.runde!;
      const k = kurs!.lernkarten?.find((x) => x.id === r.karte);
      if (!k) throw new Error('Die Lernlandkarte zu diesen Links gibt es nicht mehr.');
      const pub = oeffentlich(r.privat);
      await dienstRufen('selbst/runde', { id: r.id, bogen: kannBogen(kurs!, kl!, r.frist, pub, k), links: await Promise.all(Object.values(r.links).map((l) => linkHash(l.token))) });
      zeige('Die Links zeigen jetzt den aktuellen Stand der Karte.');
    });
  }
  function beenden() {
    return mitFehler(async () => {
      const r = kl!.runde!;
      await dienstRufen('selbst/beenden', { id: r.id }).catch((e: any) => { if (e.status !== 404) throw e; });
      r.beendet = new Date().toISOString();
      speichern();
      zeige('Beendet. Auf dem Server ist nichts mehr, die Antworten bleiben hier.');
    });
  }
  function mailHref(sid: string) {
    const s = liste.find((x) => x.id === sid);
    if (!s || !kl?.runde || !kurs) return '#';
    const m = kannMail(kl, kurs, s);
    return mailLink(schulAdresse(s, d.schueler).adresse, m.betreff, m.text);
  }
  function gesendet(sid: string) {
    const l = kl?.runde?.links[sid];
    if (l) { l.mail = new Date().toISOString(); speichern(); }
  }
  async function drucken() {
    if (kl) { kl.gedruckt = heuteISO(); speichern(); } // Checkliste der Klausur (E212)
    await tick(); window.print();
  }
</script>

<svelte:head>
  <title>{kurs?.name ?? 'Klasse'} · Kann-Liste</title>
  <style>@page { size: A4; margin: 12mm; }</style>
</svelte:head>

{#if !kurs}
  <Seitenkopf titel="Klasse nicht gefunden" zurueck={{ href: '/klassen', text: 'Klassen' }} />
{:else}
  <KursKopf {kurs} aktiv="kannliste" zurueck={kl?.reiheId && istAn(d.einstellungen, 'planung') ? { href: `/planung/${kurs.id}`, text: 'Planung' } : { href: `/kurs/${kurs.id}`, text: 'Notenbuch' }}>
    {#snippet rechts()}
      {#if kl}<button class="knopf" onclick={drucken}>Drucken</button>{/if}
    {/snippet}
  </KursKopf>

  <div class="seite">
    <div class="zeile umbruch nicht-drucken">
      {#each kurs.kannListen ?? [] as l (l.id)}
        <button class="pille" aria-pressed={l === kl} onclick={() => (gewaehlt = l.id)}>{l.titel}{l.runde ? ` · ${Object.keys(l.runde.antworten).length}/${Object.keys(l.runde.links).length}` : ''}</button>
      {/each}
      <button class="knopf leise" onclick={neu}>+ Kann-Liste</button>
    </div>

    {#if !kl}
      <section class="karte">
        <p>Eine Kann-Liste sammelt, was die Schüler am Ende einer Reihe oder vor einer Klausur können sollen, als „Ich kann …“-Sätze mit Level I–III. Die Schüler schätzen sich ein: vollständig, teilweise oder noch nicht. Das wird nicht benotet. Du siehst, welche Punkte die Klasse noch üben sollte.</p>
        <button class="knopf haupt" onclick={neu}>Erste Kann-Liste anlegen</button>
      </section>
    {:else}
      <section class="karte nicht-drucken">
        <div class="zeile umbruch">
          <label class="feld raum"><span>Titel</span><input bind:value={kl.titel} oninput={speichern} /></label>
          <label class="feld"><span>Gehört zu</span>
            <select value={kl.reiheId ? 'r:' + kl.reiheId : kl.leistungId ? 'l:' + kl.leistungId : ''} onchange={(e) => bezugSetzen((e.currentTarget as HTMLSelectElement).value)}>
              <option value="">nichts Bestimmtem</option>
              {#each kurs.reihen ?? [] as r}<option value={'r:' + r.id}>Reihe: {r.titel || 'ohne Titel'}</option>{/each}
              {#each klausuren as k}<option value={'l:' + k.id}>Klausur: {k.name}</option>{/each}
            </select>
          </label>
        </div>
        {#if stoffKlausur && abwZahl}
          <div class="nachziehen klein">
            <span>Der Klausurstoff von „{stoffKlausur.name}“ hat sich geändert: {[abw!.neu ? `${abw!.neu} neu` : '', abw!.weg ? `${abw!.weg} entfernt` : '', abw!.geaendert ? `${abw!.geaendert} mit anderem Level` : ''].filter(Boolean).join(', ')}. Deine Umformulierungen bleiben.</span>
            <button class="knopf" onclick={nachziehen}>Übernehmen</button>
          </div>
        {/if}

        {#each [['fach', 'Fachlich'], ['ueber', 'Überfachlich']] as [b, name]}
          {@const ps = kl.punkte.filter((p) => p.bereich === b)}
          <h3>{name} <span class="klein leise">{ps.length}</span></h3>
          <ul class="punkte">
            {#each ps as p (p.id)}
              <li>
                <span class="level" role="group" aria-label="Level">
                  {#each [1, 2, 3] as lv}<button class="lv" aria-pressed={p.level === lv} title={LEVEL_TEXT[lv]} onclick={() => { p.level = lv as 1 | 2 | 3; speichern(); }}>{LEVEL[lv]}</button>{/each}
                </span>
                <input class="eingabe" bind:value={p.text} oninput={speichern} onblur={() => { p.text = ichKann(p.text) || p.text; speichern(); }} aria-label="Ich kann …" />
                <span class="aktionen">
                  <button class="knopf leise mini" title={b === 'fach' ? 'zu überfachlich' : 'zu fachlich'} onclick={() => { p.bereich = b === 'fach' ? 'ueber' : 'fach'; speichern(); }}>⇄</button>
                  <button class="knopf leise mini" onclick={() => schieben(p, -1)} aria-label="nach oben">↑</button>
                  <button class="knopf leise mini" onclick={() => schieben(p, 1)} aria-label="nach unten">↓</button>
                  <button class="knopf leise mini" onclick={() => weg(p)} aria-label="entfernen">×</button>
                </span>
              </li>
            {/each}
          </ul>
          <button class="knopf leise" disabled={kl.punkte.length >= MAX_PUNKTE} onclick={() => punktNeu(b as KannPunkt['bereich'])}>+ {name.toLowerCase()}er Punkt</button>
        {/each}
        {#if vorschlaege.length}
          <div class="vorschlag">
            <span class="klein leise">Aus den geplanten Themen der Reihe:</span>
            {#each vorschlaege as v}<button class="pille" onclick={() => punktNeu('fach', v)}>+ {v}</button>{/each}
          </div>
        {/if}
        <p class="klein leise">Level I = Grundlagen, II = Anwenden, III = Weiterdenken. Höchstens {MAX_PUNKTE} Punkte.</p>

        <h3>Schlussfragen <span class="klein leise">offen, freiwillig</span></h3>
        {#each kl.fragen as _, i}
          <div class="zeile"><input class="eingabe raum" bind:value={kl.fragen[i]} oninput={speichern} /><button class="knopf leise mini" onclick={() => { kl.fragen.splice(i, 1); speichern(); }} aria-label="Frage entfernen">×</button></div>
        {/each}
        {#if kl.fragen.length < 5}<button class="knopf leise" onclick={() => { kl.fragen.push(''); speichern(); }}>+ Frage</button>{/if}
        {#if !kl.runde}<div class="zeile"><span class="raum"></span><button class="knopf leise warn" onclick={loeschen}>Kann-Liste löschen</button></div>{/if}
      </section>

      <section class="karte nicht-drucken">
        <h2>Per Link</h2>
        {#if !runde}
          <p class="klein leise">Jeder Schüler bekommt einen eigenen Link an die Schulmail. Der Server sieht keine Namen und kann die Antworten nicht lesen; geholt und entschlüsselt wird hier. Du siehst den Stand der Klasse je Punkt und die Antworten auf die Schlussfragen ohne Namen.</p>
          <div class="zeile umbruch">
            {#if karte}<button class="pille" aria-pressed={alsKarte} onclick={() => { alsKarte = !alsKarte; fristTage = alsKarte ? 42 : 7; }}>Als Lernlandkarte zum Abhaken</button>{/if}
            <span class="klein">Frist</span>
            {#each karte && alsKarte ? [14, 42, 84] : [3, 7, 14] as t}<button class="pille" aria-pressed={fristTage === t} onclick={() => (fristTage = t)}>{t < 14 || !(karte && alsKarte) ? `${t} Tage` : `${t / 7} Wochen`}</button>{/each}
            <button class="knopf haupt" disabled={arbeitet} onclick={verschicken}>Links erstellen</button>
          </div>
        {:else}
          <div class="zeile umbruch">
            <span><b class="zahl">{rs?.zurueck}</b> von {rs?.gesamt} zurück · bis {fristText(runde.frist)}{runde.beendet ? ' · beendet' : ''}</span>
            <span class="raum"></span>
            {#if !runde.beendet}
              <button class="knopf" disabled={arbeitet} onclick={() => holen()}>Antworten holen</button>
              {#if runde.karte}<button class="knopf leise" disabled={arbeitet} onclick={aktualisieren}>Karte auf den Links aktualisieren</button>{/if}
              <button class="knopf leise" disabled={arbeitet} onclick={beenden}>Beenden</button>
            {/if}
          </div>
          {#if !runde.beendet}
            <ul class="mails">
              {#each liste.filter((s) => runde.links[s.id]) as s (s.id)}
                <li>
                  <span>{nameVon(s)}</span>
                  {#if runde.antworten[s.id]}<span class="klein ok">✓ {runde.karte ? 'abgehakt' : 'zurück'}</span>
                  {:else}<a class="pille klein" href={mailHref(s.id)} onclick={() => gesendet(s.id)}>{runde.links[s.id].mail ? 'nochmal' : 'Mail öffnen'}</a>{/if}
                </li>
              {/each}
            </ul>
          {/if}
        {/if}
        {#if fehler}<p class="klein warn-text">{fehler}{fehler.includes('Abgleich') ? '. Auf Papier geht es trotzdem: Drucken.' : ''}</p>{/if}
      </section>

      {#if runde && Object.keys(runde.antworten).length}
        <section class="karte nicht-drucken">
          <h2>Stand der Klasse</h2>
          {#if ueben.length}<p class="klein"><b>Lohnt sich zu üben:</b> {ueben.map((x) => x.punkt.text.replace(/^Ich kann /, '')).join(' · ')}</p>{/if}
          <ul class="stand">
            {#each stand as x (x.punkt.id)}
              <li>
                <span class="lvz">{LEVEL[x.punkt.level]}</span>
                <span class="txt">{x.punkt.text}</span>
                <span class="balken" title="{x.voll} vollständig, {x.teil} teilweise, {x.noch} noch nicht">
                  {#if x.n}<i class="voll" style="width:{(x.voll / x.n) * 100}%"></i><i class="teil" style="width:{(x.teil / x.n) * 100}%"></i><i class="noch" style="width:{(x.noch / x.n) * 100}%"></i>{/if}
                </span>
                <span class="klein zahl">{x.voll} · {x.teil} · {x.noch}</span>
              </li>
            {/each}
          </ul>
          <p class="klein leise legende"><i class="voll"></i> vollständig <i class="teil"></i> teilweise <i class="noch"></i> noch nicht</p>
          {#each offeneAntworten.filter((f) => f.antworten.length) as f}
            <h3>{f.frage} <span class="klein leise">{f.antworten.length}</span></h3>
            <ul class="antworten">{#each f.antworten as a}<li>{a}</li>{/each}</ul>
          {/each}
        </section>
      {/if}

      <!-- Papierfassung -->
      <article class="papier nur-drucken">
        <header><h1>Kann-Liste: {kl.titel}</h1><p>{kurs.fach} · {kurs.klasse || kurs.name}{bezugText(kl) ? ` · ${bezugText(kl)}` : ''} · Name: ____________________</p></header>
        <p class="klein">Schätze ehrlich ein, was du schon kannst. Das ist keine Note. Level I = Grundlagen, II = Anwenden, III = Weiterdenken.</p>
        {#each [['fach', 'Fachlich'], ['ueber', 'Überfachlich']] as [b, name]}
          {@const ps = kl.punkte.filter((p) => p.bereich === b)}
          {#if ps.length}
            <table>
              <thead><tr><th>{name}</th><th>Level</th>{#each EINSCHAETZUNG as e}<th class="k">{e.text}</th>{/each}<th>Anmerkung</th></tr></thead>
              <tbody>{#each ps as p}<tr><td>{p.text}</td><td class="m">{LEVEL[p.level]}</td><td class="k">○</td><td class="k">○</td><td class="k">○</td><td class="anm"></td></tr>{/each}</tbody>
            </table>
          {/if}
        {/each}
        {#each kl.fragen.filter((f) => f.trim()) as f}<div class="frage"><b>{f}</b><div class="linie"></div><div class="linie"></div></div>{/each}
      </article>
    {/if}
  </div>
{/if}

<style>
  .seite { padding: 16px 24px 80px; display: flex; flex-direction: column; gap: 14px; max-width: 1000px; }
  .umbruch { flex-wrap: wrap; gap: 8px; }
  .feld { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .feld > span { font-size: var(--leo-text-s); color: var(--leo-leise); }
  .feld input, .feld select { font: inherit; min-height: 40px; padding: 6px 10px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); color: var(--leo-tinte); }
  h2 { font-size: var(--leo-text-m); margin: 0 0 8px; }
  h3 { font-size: var(--leo-text-s); margin: 14px 0 6px; }
  .punkte { list-style: none; padding: 0; margin: 0 0 6px; display: flex; flex-direction: column; gap: 6px; }
  .punkte li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 8px; align-items: center; }
  .level { display: inline-flex; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-pill); overflow: hidden; }
  .lv { border: 0; background: var(--leo-karte); color: var(--leo-leise); min-width: 34px; min-height: 36px; font-weight: 650; font-size: 12px; cursor: pointer; }
  .lv[aria-pressed='true'] { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .aktionen { display: inline-flex; gap: 2px; }
  .mini { min-height: 34px; min-width: 34px; padding: 0 8px; }
  .vorschlag { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 8px 0; }
  .mails { list-style: none; padding: 0; margin: 10px 0 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 4px 16px; }
  .mails li { display: flex; justify-content: space-between; align-items: center; min-height: 38px; border-bottom: 1px solid var(--leo-linie-fein); }
  .ok { color: var(--leo-akzent); font-weight: 600; }
  .stand { list-style: none; padding: 0; margin: 8px 0; display: flex; flex-direction: column; gap: 6px; }
  .stand li { display: grid; grid-template-columns: 34px minmax(0, 1fr) 180px 72px; gap: 10px; align-items: center; }
  .lvz { font-size: 12px; font-weight: 700; color: var(--leo-akzent); text-align: center; }
  .balken { display: flex; height: 14px; border-radius: 7px; overflow: hidden; background: var(--leo-taste); }
  .voll { background: var(--leo-akzent); }
  .teil { background: color-mix(in srgb, var(--leo-akzent) 45%, var(--leo-karte)); }
  .noch { background: var(--leo-warnung); }
  .legende i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; margin: 0 2px 0 8px; vertical-align: -1px; }
  .antworten { margin: 0; padding-left: 20px; }
  .antworten li { margin: 2px 0; }
  .warn-text { color: var(--leo-warnung); }
  .nur-drucken { display: none; }
  .nachziehen { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; background: var(--leo-stern-hell); color: var(--leo-stern-text); border-radius: var(--leo-r-m); padding: 10px 14px; margin: 10px 0; }
  @media (max-width: 700px) {
    .seite { padding: 12px 16px 80px; }
    .punkte li { grid-template-columns: auto minmax(0, 1fr); padding-bottom: 6px; border-bottom: 1px solid var(--leo-linie-fein); }
    .punkte .level { grid-row: 1; grid-column: 1; }
    .punkte .aktionen { grid-row: 1; grid-column: 2; justify-content: flex-end; }
    .punkte input { grid-row: 2; grid-column: 1 / -1; }
    .feld { flex: 1 1 100%; }
    .stand li { grid-template-columns: 30px minmax(0, 1fr) 64px; }
    .stand .balken { grid-column: 2 / -1; }
  }
  @media print {
    :global(nav), :global(.kopf) { display: none !important; }
    :global(main) { margin: 0 !important; padding: 0 !important; }
    :global(body) { background: #fff !important; }
    .nicht-drucken { display: none !important; }
    .nur-drucken { display: block; }
    .seite { padding: 0; max-width: none; }
    .papier h1 { font-size: 18pt; margin: 0 0 4px; }
    .papier header p { margin: 0 0 8px; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 10pt; }
    th, td { border: .5pt solid #888; padding: 5px 6px; text-align: left; vertical-align: top; }
    th { background: #eee; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .k { text-align: center; width: 62px; }
    .m { text-align: center; width: 40px; }
    .anm { width: 22%; }
    tr { break-inside: avoid; }
    .frage { margin-top: 12px; break-inside: avoid; }
    .linie { border-bottom: .5pt solid #888; height: 22px; }
  }
</style>
