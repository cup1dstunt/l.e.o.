<script lang="ts">
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { app, abgleich, speichern, zeige, passwortAendern, kannVerschluesseln } from '$lib/speicher.svelte';
  import { sitzung } from '$lib/sitzung.svelte';
  import { version, versionLang } from '$lib/version';
  import SicherungKarte from '$lib/ui/SicherungKarte.svelte';
  import ModulAuswahl from '$lib/ui/ModulAuswahl.svelte';
  import { istAn, MODULE, PROFILE, auswahlProfil, passendesProfil, type ProfilId } from '$lib/module';
  import { leitungKlassen } from '$lib/klassenleitung';
  import { artenAn, MIT_ARTEN } from '$lib/mitmachen';
  import AbgleichKarte from '$lib/ui/AbgleichKarte.svelte';
  import { fremd, fremdSetzen, loeschenUndAbmelden } from '$lib/fremd.svelte';
  import { datei, dateiModusAn, dateiModusSetzen, dateiSpeichern } from '$lib/dateimodus.svelte';
  import { wannText } from '$lib/dateimodus';
  import DateiEinspielen from '$lib/ui/DateiEinspielen.svelte';
  // Fremder Rechner (E143): ohne Abgleich wäre nach dem Löschen alles weg, deshalb zweimal tippen
  let loeschenSicher = $state(false);
  async function jetztLoeschen() {
    if (!loeschenSicher) { loeschenSicher = true; return; }
    loeschenSicher = false;
    await loeschenUndAbmelden(false);
  }
  const d = app.d!;
  let altPw = $state('');
  let neuPw = $state('');
  let neuPw2 = $state('');
  async function pwAendern(e: Event) {
    e.preventDefault();
    if (neuPw.length < 4) { zeige('Mindestens 4 Zeichen'); return; }
    if (neuPw !== neuPw2) { zeige('Die beiden neuen Passwörter sind verschieden'); return; }
    const f = await passwortAendern(altPw, neuPw);
    if (f) { zeige(f); return; }
    altPw = neuPw = neuPw2 = '';
    zeige(abgleich.abgemeldet ? `Passwort geändert. ${abgleich.abgemeldet === 1 ? '1 anderes Gerät ist' : `${abgleich.abgemeldet} andere Geräte sind`} jetzt abgemeldet.` : 'Passwort geändert');
  }
  // Module wählen (Projektregel, docs/MODULE.md): Ausschalten blendet aus, Daten bleiben
  function moduleAendern(neu: Partial<Record<string, boolean>>, hinweis: string) {
    const vorher = d.einstellungen.module;
    d.einstellungen.module = neu;
    speichern();
    zeige(hinweis || 'Gespeichert', () => { d.einstellungen.module = vorher; speichern(); });
  }
  // Schnellwahl (E180): ein Tipp setzt die ganze Auswahl, „Rückgängig“ holt die alte zurück
  const profilJetzt = $derived(passendesProfil(d.einstellungen));
  function profilSetzen(id: ProfilId) {
    const p = PROFILE.find((x) => x.id === id)!;
    const vorher = d.einstellungen.module;
    d.einstellungen.module = auswahlProfil(id);
    speichern();
    zeige(`${p.name}: ${MODULE.filter((m) => !m.bald && istAn(d.einstellungen, m.id)).length} Module an. Daten bleiben erhalten`, () => { d.einstellungen.module = vorher; speichern(); });
  }
  // Klassenleitung erscheint nur, wenn WebUntis oder „Ich bin Klassenleitung“ eine Klasse nennt (E179)
  const modulHinweise = $derived(istAn(d.einstellungen, 'klassenleitung') && !leitungKlassen(d.einstellungen).length
    ? { klassenleitung: 'Erscheint, sobald WebUntis dich als Klassenleitung nennt oder du unter Mehr › WebUntis „Ich bin Klassenleitung“ einträgst.' } : {});
  function einrichtungNeu() {
    d.einstellungen.eingerichtet = false;
    speichern();
  }
  // Kachelübersicht oben (UI-Runde 01.12.): jede Kachel zeigt den Stand und springt zum Abschnitt
  const modulZahl = $derived(MODULE.filter((m) => !m.bald && istAn(d.einstellungen, m.id)).length);
  const modulAlle = MODULE.filter((m) => !m.bald).length;
  const kacheln = $derived([
    { href: '#module', titel: 'Module', stand: `${modulZahl} von ${modulAlle} an` },
    { href: '#sicherung', titel: 'Sicherung', stand: 'Datei sichern und zurückholen' },
    { href: '#datei', titel: 'Mit Datei arbeiten', stand: abgleich.verbunden ? 'nicht nötig, Abgleich an' : d.einstellungen.dateiModus ? (datei.merk ? `Datei ${wannText(datei.merk.zeit)}` : 'an') : 'aus' },
    { href: '#abgleich', titel: 'Geräte abgleichen', stand: abgleich.verbunden ? 'verbunden' : 'nicht verbunden' },
    { href: '/mehr/anmeldungen', titel: 'WebUntis und IServ', stand: `WebUntis ${d.einstellungen.untis ? '✓' : '–'} · IServ ${d.einstellungen.kalender?.iservBenutzer ? '✓' : '–'}` },
    { href: '#darstellung', titel: 'Darstellung', stand: d.einstellungen.theme === 'dunkel' ? 'dunkel' : d.einstellungen.theme === 'hell' ? 'hell' : 'wie Gerät' },
    // Interaktiv (E182): voreingestellt, hier ändern statt eigener Eintrag in der Leiste
    ...(istAn(d.einstellungen, 'interaktiv') ? [{ href: '/interaktiv', titel: 'Interaktiv', stand: `${artenAn(d.einstellungen.mitArten).length} von ${MIT_ARTEN.length} Arten an · Sammlung ${(d.einstellungen.mitRunden ?? []).length}` }] : []),
    { href: '#anmeldung', titel: 'Anmeldung', stand: (d.einstellungen.sperreMinuten ?? 15) ? `sperrt nach ${d.einstellungen.sperreMinuten ?? 15} Min.` : 'sperrt nie' },
    ...(istAn(d.einstellungen, 'muendlich') ? [{ href: '#muendlich', titel: 'Mündliche Leistungen', stand: 'Bausteine und Raster' }] : []),
    { href: '#ueber', titel: 'Über L.E.O.', stand: `Version ${version}` }
  ]);
  // Am Handy fehlen diese in der unteren Leiste, daher hier oben
  const handyZiele = $derived([
    { href: '/stundenplan', titel: 'Stundenplan', an: istAn(d.einstellungen, 'stundenplan') },
    { href: '/kalender', titel: 'Kalender', an: istAn(d.einstellungen, 'kalender') },
    { href: '/tafel', titel: 'Tafel', an: true },
    { href: '/klassenleitung', titel: 'Klassenleitung', an: istAn(d.einstellungen, 'klassenleitung') && leitungKlassen(d.einstellungen).length > 0 }
  ].filter((z) => z.an));
  const grenzeStandard = $derived(`${Number((d.einstellungen.untis?.halbjahrVon || '2026-08-31').slice(0, 4)) + 1}-02-01`);
</script>

<svelte:head><title>Mehr</title></svelte:head>

<Seitenkopf titel="Mehr" info="Darstellung, Module, Sicherung und Verbindungen" />

<div class="seite">
  <nav class="kacheln nur-handy" aria-label="Weitere Bereiche">
    {#each handyZiele as z (z.href)}<a class="karte kachel" href={z.href}><b>{z.titel}</b><span class="leise klein">öffnen ›</span></a>{/each}
  </nav>
  <nav class="kacheln" aria-label="Einstellungen">
    {#each kacheln as k (k.href)}<a class="karte kachel" href={k.href}><b>{k.titel}</b><span class="leise klein">{k.stand}</span></a>{/each}
  </nav>

  <section class="karte anker" id="darstellung">
    <h2>Darstellung</h2>
    <p class="klein leise">Navigation (am Handy immer unten)</p>
    <div class="zeile">
      {#each [['links', 'Seitenleiste links'], ['rechts', 'Seitenleiste rechts'], ['unten', 'Leiste unten']] as [w, t]}
        <button class="pille" aria-pressed={d.einstellungen.navigation === w} onclick={() => { d.einstellungen.navigation = w as 'links'; speichern(); }}>{t}</button>
      {/each}
    </div>
    <p class="klein leise">Farbschema</p>
    <div class="zeile">
      {#each [['system', 'wie Gerät'], ['hell', 'hell'], ['dunkel', 'dunkel']] as [w, t]}
        <button class="pille" aria-pressed={d.einstellungen.theme === w} onclick={() => { d.einstellungen.theme = w as 'system'; speichern(); }}>{t}</button>
      {/each}
    </div>
    <p class="klein leise">Abgekürzte Namen (Sitzplan, Hinweise, Gruppen)</p>
    <div class="zeile">
      {#each [['vorname', 'Vorname zuerst: Anna M.'], ['nachname', 'Nachname zuerst: Muster A.']] as [w, t]}
        <button class="pille" aria-pressed={(d.einstellungen.kurzname ?? 'vorname') === w} onclick={() => { d.einstellungen.kurzname = w as 'vorname'; speichern(); }}>{t}</button>
      {/each}
    </div>
    <label class="zeile schalter"><input type="checkbox" bind:checked={d.einstellungen.stundenendeHinweis} onchange={speichern} /> Am Ende der Stunde zeigen, wer noch keinen Smiley hat</label>
  </section>

  <section class="karte anker" id="anmeldung">
    <h2>Anmeldung</h2>
    <p>Das Passwort schützt L.E.O. auf diesem Gerät, etwa wenn Schülerinnen und Schüler das iPad oder die Tafel sehen. Es verlässt das Gerät nie. Vergessen heißt: Daten nur über eine Sicherung zurückholen.{abgleich.verbunden ? ' Mit Abgleich gilt es auf allen deinen Geräten, ändern geht dann nur mit Verbindung zum Server.' : ''}</p>
    {#if app.verschluesselt}
      <p class="klein"><b>Verschlüsselt:</b> Die Daten auf diesem Gerät sind mit deinem Passwort verschlüsselt (AES-256). Ohne Passwort sind sie nicht lesbar.</p>
    {:else}
      <p class="klein warn"><b>Nicht verschlüsselt:</b> {kannVerschluesseln() ? 'Beim nächsten Anmelden werden die Daten verschlüsselt.' : 'L.E.O. ist ohne HTTPS geöffnet, dann erlaubt der Browser keine Verschlüsselung. Über die HTTPS-Adresse geht es.'}</p>
    {/if}
    <p class="klein leise">Automatisch sperren nach</p>
    <div class="zeile">
      {#each [[5, '5 Min.'], [15, '15 Min.'], [30, '30 Min.'], [60, '1 Std.'], [0, 'nie']] as [w, t]}
        <button class="pille" aria-pressed={d.einstellungen.sperreMinuten === w} onclick={() => { d.einstellungen.sperreMinuten = w as number; speichern(); }}>{t}</button>
      {/each}
    </div>
    <div class="zeile wrap"><button class="knopf" onclick={() => (sitzung.entsperrt = false)}>Jetzt sperren</button></div>
    <div class="fremd">
      <label class="zeile schalter"><input type="checkbox" checked={fremd.an} onchange={(e) => fremdSetzen(e.currentTarget.checked)} /> <span><b>Fremder Rechner:</b> beim Abmelden alles löschen</span></label>
      <p class="klein leise">Für Rechner, die nicht deine sind (Lehrerzimmer, Vertretungsraum). Statt „Sperren“ steht dann „Abmelden“: L.E.O. schickt vorher alle Änderungen an den Server und löscht danach Daten, Stände, Dateien, Schlüssel und gemerkte Zugänge aus diesem Browser. Das gilt auch, wenn L.E.O. nach {d.einstellungen.sperreMinuten || 15} Minuten ohne Eingabe sperrt. Gilt nur für dieses Gerät.</p>
      {#if fremd.an && !abgleich.verbunden}<p class="klein warn"><b>Ohne Abgleich</b> sind deine Daten danach nirgends mehr. Vorher eine Sicherung herunterladen oder den Abgleich einrichten.</p>{/if}
      <div class="zeile wrap"><button class="knopf leise warn" disabled={fremd.laeuft} onclick={jetztLoeschen}>{loeschenSicher ? (abgleich.verbunden ? 'Wirklich abmelden und löschen?' : 'Wirklich alles löschen? Ohne Abgleich ist es weg') : 'Jetzt abmelden und alles von diesem Gerät löschen'}</button>{#if loeschenSicher}<button class="knopf leise" onclick={() => (loeschenSicher = false)}>Abbrechen</button>{/if}</div>
    </div>
    <form class="pw" onsubmit={pwAendern}>
      <p class="klein leise">Passwort ändern</p>
      <input class="eingabe" type="password" autocomplete="current-password" placeholder="Bisheriges Passwort" bind:value={altPw} />
      <input class="eingabe" type="password" autocomplete="new-password" placeholder="Neues Passwort" bind:value={neuPw} />
      <input class="eingabe" type="password" autocomplete="new-password" placeholder="Neues Passwort wiederholen" bind:value={neuPw2} />
      <button class="knopf" type="submit">Ändern</button>
    </form>
  </section>

  <section class="karte anker" id="module">
    <h2>Module</h2>
    <p>Was du nicht brauchst, schaltest du aus. Es verschwindet aus Navigation und Reitern, deine Daten bleiben erhalten und kommen beim Einschalten zurück. Die Auswahl gilt auf all deinen Geräten.</p>
    <div class="schnell" role="group" aria-label="Schnellwahl">
      <span class="klein leise">Schnellwahl</span>
      <div class="chips">
        {#each PROFILE as p (p.id)}
          <button class="chip" aria-pressed={profilJetzt === p.id} title={p.text} onclick={() => profilSetzen(p.id)}>{p.name}</button>
        {/each}
      </div>
      <p class="klein leise">{profilJetzt ? PROFILE.find((p) => p.id === profilJetzt)?.text : 'Eigene Auswahl. Ein Tipp auf ein Profil setzt alle Schalter, danach kannst du einzeln nachschalten.'}</p>
    </div>
    <ModulAuswahl module={d.einstellungen.module} aendern={moduleAendern} hinweise={modulHinweise} />
    <div class="zeile wrap"><button class="knopf leise" onclick={einrichtungNeu}>Einrichtung noch einmal durchgehen</button></div>
    {#if istAn(d.einstellungen, 'planung')}
    <label class="feld grenze"><span>Erster Tag des 2. Halbjahres (für die Blockzählung)</span>
      <input type="date" value={d.einstellungen.halbjahrGrenze || grenzeStandard} onchange={(e) => { d.einstellungen.halbjahrGrenze = e.currentTarget.value || undefined; speichern(); }} /></label>
    {/if}
  </section>

  {#if istAn(d.einstellungen, 'muendlich')}
  <section class="karte anker" id="muendlich">
    <h2>Mündliche Leistungen</h2>
    <p>Eigene Textbausteine (mit Kriterium) und Kriterienraster je Fach. Das Raster springt ein, wenn in einem Monat zu wenige Smileys da sind.</p>
    <div class="zeile wrap"><a class="knopf" href="/mehr/muendlich">Bausteine und Raster bearbeiten</a></div>
  </section>
  {/if}

  <div id="sicherung" class="anker"><SicherungKarte /></div>

  <section class="karte anker" id="datei">
    <h2>Mit Datei arbeiten (USB-Stick)</h2>
    <p>Für alle, die ohne Server arbeiten, zum Beispiel am Lehrer-PC in der Schule und zu Hause: Am Ende speicherst du deinen Stand als Datei auf den USB-Stick, am anderen Rechner spielst du sie ein. L.E.O. erinnert dich beim Öffnen ans Einspielen und vor dem Schließen oder Abmelden ans Speichern.</p>
    {#if abgleich.verbunden}
      <p class="klein leise">Du gleichst über deinen Server ab. Das erledigt den Weg zwischen den Geräten schon, der Datei-Modus ist dann aus.</p>
    {:else}
      <label class="zeile schalter"><input type="checkbox" checked={!!d.einstellungen.dateiModus} onchange={(e) => dateiModusSetzen(e.currentTarget.checked)} /> <span><b>Datei-Modus</b>: beim Öffnen und Schließen an die Datei erinnern</span></label>
      {#if dateiModusAn()}
        <p class="klein">{datei.merk ? `Letzte Datei ${datei.merk.art} ${wannText(datei.merk.zeit)}.` : 'Noch keine Datei gespeichert.'}{datei.geaendert ? ' Seitdem gibt es Änderungen.' : ''}</p>
      {/if}
      <div class="zeile wrap">
        <button class="knopf haupt" onclick={() => dateiSpeichern()}>Datei speichern</button>
        <DateiEinspielen haupt={false} />
      </div>
      <p class="klein leise">{app.verschluesselt ? 'Die Datei ist mit deinem L.E.O.-Passwort verschlüsselt (AES-256). Wer den Stick findet, kann ohne Passwort nichts lesen. Am anderen Rechner meldest du dich mit „Ich habe eine L.E.O.-Datei“ an.' : 'Ohne HTTPS kann der Browser nicht verschlüsseln: Die Datei wäre lesbar. Öffne L.E.O. über die HTTPS-Adresse, dann ist sie mit deinem Passwort verschlüsselt.'} In Chrome und Edge wählst du beim Speichern direkt den USB-Stick, sonst landet die Datei im Download-Ordner. Auf fremden Rechnern zusätzlich „Fremder Rechner“ unter Anmeldung einschalten, dann bleibt nach dem Abmelden nichts zurück.</p>
    {/if}
  </section>

  <div id="abgleich" class="anker"><AbgleichKarte /></div>

  <section class="karte anker" id="webuntis">
    <h2>WebUntis und IServ</h2>
    <p>Beide Anmeldungen auf einer Seite: WebUntis für Stundenplan, Klassen und Fehlzeiten, IServ für die Kalender. L.E.O. liest nur.</p>
    <div class="zeile wrap"><a class="knopf" href="/mehr/anmeldungen">Anmeldungen öffnen</a><a class="knopf leise" href="/mehr/webuntis">WebUntis im Detail</a></div>
  </section>

  <section class="karte anker" id="rundgang">
    <h2>Rundgang</h2>
    <p class="leise">Zwei Minuten durch L.E.O.: Heute, Klassen, Schülerkarte, Tafel, Suche. Beenden geht jederzeit, auch durch Tippen daneben.</p>
    <div class="zeile"><a class="knopf" href="/?rundgang=1">Rundgang starten</a></div>
  </section>
  <section class="karte anker" id="ueber">
    <h2>Über diesen Prototyp</h2>
    <p><b>{versionLang}</b></p>
    <p class="leise">L.E.O. Prototyp {version}: Tagesübersicht, Notenbuch, Schülerkarte, Live-Stunde, Sitzplan, Planung. Beispieldaten oder Übernahme aus WebUntis, Kalender aus IServ. Anmeldung lokal mit dem L.E.O.-Passwort, auf Wunsch Abgleich zwischen deinen Geräten über den eigenen Server.</p>
    <p class="leise">Als App installieren: im Browser „Zum Startbildschirm“ (iPad/iPhone) bzw. „Installieren“ (Chrome/Edge). Das geht nur über HTTPS oder auf localhost.</p>
  </section>
</div>

<style>
  .anker { scroll-margin-top: 100px; }
  div.anker { display: flex; flex-direction: column; }
  .kacheln { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 10px; }
  .kachel { display: flex; flex-direction: column; gap: 2px; padding: 14px 16px; text-decoration: none; color: var(--leo-tinte); min-height: 64px; }
  .kachel:hover { border-color: var(--leo-akzent); }
  .kachel b { font-weight: 650; }
  @media (max-width: 720px) { .kacheln { grid-template-columns: 1fr 1fr; } }
  .seite { padding: 24px 32px; max-width: 820px; display: flex; flex-direction: column; gap: 16px; }
  section p { line-height: 1.55; }
  .grenze { max-width: 320px; margin-top: 10px; }
  .schnell { display: flex; flex-direction: column; gap: var(--leo-a2); margin: var(--leo-a3) 0 var(--leo-a4); }
  .schnell .chips { display: flex; flex-wrap: wrap; gap: var(--leo-a2); }
  .schnell p { margin: 0; }
  .zeile { flex-wrap: wrap; gap: 8px; }
  .wrap { margin: 10px 0; }
  .schalter { margin-top: 16px; }
  .schalter input { width: 20px; height: 20px; accent-color: var(--leo-akzent); }
  .fremd { border-top: 1px solid var(--leo-linie-fein); margin: 14px 0; padding-top: 4px; }
  .fremd p { margin: 6px 0; }
  .fremd .schalter { margin-top: 10px; }
  .pw { display: flex; flex-direction: column; gap: 8px; max-width: 360px; }
  .warn { color: var(--leo-warnung); }
  .klein.leise { margin: 14px 0 6px; }
  @media (max-width: 720px) { .seite { padding: 16px; } }
</style>
