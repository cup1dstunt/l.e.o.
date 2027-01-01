<script lang="ts">
  import { LIVE } from '$lib/edition';
  import QuizWiederholung from './QuizWiederholung.svelte';
  import HilfeKnopf from './HilfeKnopf.svelte';
  // Mitmachen in der Live-Stunde (Interaktiv Stufe 1, E174): Blitzfrage in Sekunden starten, alle antworten am Handy.
  // Ein Raum je Stunde (QR-Code + Code), darin Fragen nacheinander. Standard mit Namen: Die Lehrkraft sieht, wer was schrieb.
  import { tick, untrack } from 'svelte';
  import { formatTreffer, suchtext } from '../formatsuche';
  import FormatTreffer from './FormatTreffer.svelte';
  import { app, speichern, zeige, mitBereit } from '$lib/speicher.svelte';
  import { kurznameIn } from '$lib/hilfen';
  import GraphFelder from './GraphFelder.svelte';
  import ZufallFelder from './ZufallFelder.svelte';
  import { frageGueltig } from '$lib/mitvorbereiten';
  import { ohneNamen, MIT_ARTEN, MIT_GRUPPEN, AMPEL_TEXT, FRAGEN_TEXT, FEEDBACK_KRITERIEN, artenAn, artenAus, auswerten, nachherVorlage, artName, frageAus, kurzErgebnis, mitLink, codeZeigen, namensliste } from '$lib/mitmachen';
  import { mitLauf, mitOeffnen, mitBeenden, mitBeobachten, frageStellen, frageSchliessen, namenErgaenzen, nameFreigeben, mitWiederOeffnen, offeneFrage, letzteFrage, rundeStarten, folgeStarten, folgeWeiter } from '$lib/mitlauf.svelte';
  import { wkAktiv, rundeKurz, rundeFehlt } from '$lib/wettkampf';
  import MitErgebnis from './MitErgebnis.svelte';
  import Wettkampf from './Wettkampf.svelte';
  import QrCode from './QrCode.svelte';
  import { angehaengt, elementArt, frageMerken } from '$lib/mitvorbereiten';
  import type { Kurs, Lernstoff, MitArt, MitRunde, MitVorlage, Schueler } from '$lib/typen';

  // start (P29, E229): Id eines vorbereiteten Elements aus der Werkzeugleiste, wird ohne Zwischenschritt gestartet
  // ohneKlasse (B3, E254): Schnellstart. `namenListe` ersetzt die Anwesenden, die Wiederholung mit Planung entfällt.
  // vorwahl (E318): Art oder vorbereitete Runde, mit der die Karte öffnet (Direktwege vom Leo-Live-Start). Startet nichts von selbst.
  let { kurs, lernstoff, anwesend, anTafel, start = $bindable(null), namenListe, ohneKlasse = false, vorwahl }: { vorwahl?: { ausStunde?: MitRunde; art?: MitArt; runde?: string }; kurs: Kurs; lernstoff: Lernstoff; anwesend: Schueler[]; anTafel: () => void; start?: string | null; namenListe?: { sid: string; name: string }[]; ohneKlasse?: boolean } = $props();
  const BK_LINK = LIVE ? 'Schulcode eintragen' : 'Mehr › Daten und Geräte';
  const d = app.d!;
  const basis = $derived((d.einstellungen.selbstAdresse || (typeof location === 'undefined' ? '' : location.origin)).replace(/\/+$/, ''));
  const raum = $derived(lernstoff.mitmachen);
  // Läuft eine Runde, zählt ihr Ort (Briefkasten oder eigener Server), sonst: Lässt sich eine neue öffnen? (E259)
  const bereit = $derived(mitBereit(raum && !raum.beendet ? raum : undefined));
  const laeuft = $derived(!!raum && !raum.beendet);
  const offen = $derived(offeneFrage(raum));
  const zuletzt = $derived(letzteFrage(raum));
  // Quiz-Wettkampf und Leserennen aus der Sammlung (E181)
  const wk = $derived(laeuft && wkAktiv(raum));
  const runden = $derived([...(d.einstellungen.mitRunden ?? [])].sort((a, b) => b.geaendert.localeCompare(a.geaendert)));
  let gewaehlt = $state<MitRunde | null>(untrack(() => vorwahl?.ausStunde || (vorwahl?.runde && d.einstellungen.mitRunden?.find((r) => r.id === vorwahl.runde)) || null));
  const vorbereiteteRunden = $derived(angehaengt(d.einstellungen, lernstoff, 'stunde').map((x) => x.r));
  const gemerkt = $derived(runden.filter((r) => r.art === 'folge' && r.folien.length === 1).map((r) => r.folien[0]));
  const fl = $derived(laeuft ? raum!.folge : undefined);
  const flNaechste = $derived(fl && fl.pos + 1 < fl.fragen.length ? fl.fragen[fl.pos + 1] : undefined);
  const kurzname = $derived(kurznameIn(d.schueler.filter((x) => kurs.schueler.includes(x.id)), d.einstellungen.kurzname));
  const namen = $derived(namenListe ? namensliste(namenListe) : namensliste(anwesend.map((s) => ({ sid: s.id, name: kurzname(s) }))));
  const keineNamen = $derived(ohneKlasse ? 'Es sind noch keine Namen eingefügt. Namen einfügen oder „anonym“ wählen.' : 'Niemand ist als anwesend eingetragen. Für eine Runde ohne Namen „anonym“ wählen.');

  // Eingabe: nur die Arten, die die Lehrkraft unter Interaktiv eingeschaltet hat, nach Gruppen (E177)
  const arten = $derived(artenAn(d.einstellungen.mitArten));
  const gruppen = $derived(MIT_GRUPPEN.map((g) => ({ ...g, arten: arten.filter((a) => a.gruppe === g.gruppe) })).filter((g) => g.arten.length));
  let art = $state<MitArt>(untrack(() => vorwahl?.art ?? artenAn(d.einstellungen.mitArten)[0].art));
  const weitere = $derived(artenAus(d.einstellungen.mitArten));
  let suchfeld = $state<HTMLInputElement>();
  let editor = $state<HTMLDivElement>();
  let suche = $state('');
  const sucht = $derived(ohneKlasse && !!suchtext(suche));
  const funde = $derived(formatTreffer(suche, 'schnell'));
  async function auswahl(ziel?: MitArt) {
    if (ziel) art = ziel;
    suche = '';
    await tick();
    if (ziel) editor?.querySelector<HTMLTextAreaElement>('textarea[aria-label="Frage"]')?.focus();
    else suchfeld?.focus();
  }
  function suchtaste(e: KeyboardEvent) {
    if (e.isComposing || !suche) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      void auswahl();
    } else if (e.key === 'Enter' && sucht) {
      e.preventDefault();
      suchfeld?.parentElement?.querySelector<HTMLButtonElement>('button.haupt')?.focus();
    }
  }
  const gewaehlteArt = $derived(MIT_ARTEN.find((a) => a.art === art)!);
  const textNoetig = $derived(art !== 'ampel' && art !== 'fragen' && art !== 'graph' && art !== 'zufall');
  let plaetze = $state(1);
  // Platzhalter je Art: zeigt gleich, was einzutragen ist
  const PLATZ: Partial<Record<MitArt, [string, string?]>> = {
    ampel: [`${AMPEL_TEXT} (so steht es da, wenn du nichts tippst)`],
    fragen: [`${FRAGEN_TEXT} (so steht es da, wenn du nichts tippst)`],
    linie: ['These, z. B. „Homeoffice sollte ein Recht für alle sein.“'],
    umfrage: ['Frage tippen oder diktieren', 'Antworten, eine je Zeile (2 bis 6)'],
    quiz: ['Frage tippen oder diktieren', 'Antworten, eine je Zeile (2 bis 6)'],
    reihenfolge: ['Aufgabe, z. B. „Bringt die Schritte der Auftragsabwicklung in die richtige Reihenfolge.“', 'Schritte in der richtigen Reihenfolge, einer je Zeile (3 bis 8). Die Handys zeigen sie gemischt.'],
    zuordnen: ['Aufgabe, z. B. „Ordne zu: Aktiva oder Passiva?“', 'Begriff = Kategorie, eine je Zeile, z. B.\nKasse = Aktiva\nDarlehen = Passiva'],
    themen: ['Überschrift, z. B. „Referatsthemen Unit 7“', 'Themen, eines je Zeile (2 bis 20)'],
    feedback: ['Wer präsentiert? z. B. „Gruppe 2: Erneuerbare Energien“', `Kriterien, eines je Zeile (1 bis 5). Leer = ${FEEDBACK_KRITERIEN.join(', ')}`],
    galerie: ['Aufgabe, z. B. „Eure drei wichtigsten Ergebnisse“'],
    graph: ['Triff den gestrichelten Graphen. (so steht es da, wenn du nichts tippst)'],
    zufall: ['Macht den Versuch. (so steht es da, wenn du nichts tippst)'],
    daten: ['Frage nach einer Zahl, z. B. „Wie viele Minuten dauert dein Schulweg?“']
  };
  let text = $state('');
  let graphEntwurf = $state<MitVorlage>({ art: 'graph', text: '', graph: { typ: 'parabel', ziel: [1, 2, -3] } });
  let zufallEntwurf = $state<MitVorlage>({ art: 'zufall', text: '', zufall: { typ: 'wuerfel', wuerfe: 10 } });
  const leerZuordnen = () => ({ begriffe:['',''], kategorien:['Kategorie A','Kategorie B'], loesung:[0,1] });
  let zuordnung = $state(leerZuordnen());
  let themen = $state(['','']);
  let liste = $state('');
  let listenfeld = $state(false);
  let entfernt = $state<{text:string; index:number} | null>(null);
  const sauber = (t:string) => t.trim().replace(/\s+/g,' ');
  const gueltigeThemen = $derived([...new Set(themen.map(sauber).filter(Boolean))]);
  const importListe = $derived(liste.split(/\r?\n/).map(sauber).filter(Boolean));
  const zusammen = $derived([...themen.map(sauber).filter(Boolean), ...importListe]);
  function themaWeg(i:number) {
    entfernt = {text:themen[i],index:i}; themen.splice(i,1);
  }
  function kategorieWeg(i:number) {
    if (zuordnung.loesung.includes(i)) return;
    zuordnung.kategorien.splice(i,1);
    zuordnung.loesung = zuordnung.loesung.map(k => k > i ? k-1 : k);
  }
  let optionenText = $state('');
  let richtig = $state<number | undefined>(undefined);
  let schaetzZiel = $state('');
  let max = $state(3);
  let anonym = $state(false);
  let eingabe = $state(untrack(() => !lernstoff.mitmachen || !!lernstoff.mitmachen.beendet)); // bei laufender Runde nur nach „Neue Frage“
  let arbeitet = $state(false);
  let fehler = $state('');
  const optionenListe = $derived(optionenText.split('\n').map((x) => x.trim()).filter(Boolean));

  $effect(() => mitBeobachten(() => lernstoff.mitmachen));

  async function mitFehler(f: () => Promise<void>) {
    fehler = '';
    arbeitet = true;
    try { await f(); } catch (e) { fehler = (e as Error).message; } finally { arbeitet = false; }
  }
  function vorlage(): MitVorlage {
    const z = schaetzZiel.trim() ? Number(schaetzZiel.replace(',', '.')) : undefined;
    if (art === 'themen' && (themen.some(t => !sauber(t)) || gueltigeThemen.length !== themen.length)) throw new Error('Bitte jede Themenzeile ausfüllen und jedes Thema nur einmal eintragen.');
    const v = art === 'zufall' ? frageGueltig({ ...$state.snapshot(zufallEntwurf), text: text.trim() || 'Macht den Versuch.' }) : art === 'graph' ? frageGueltig({ ...$state.snapshot(graphEntwurf), text: text.trim() || 'Triff den gestrichelten Graphen.' }) : frageAus(art, text, art === 'themen' ? themen.join('\n') : optionenText, art === 'schaetzen' ? z : richtig, art === 'themen' ? plaetze : max, art === 'zuordnen' ? zuordnung : undefined);
    if (typeof v === 'string') throw new Error(v);
    return v;
  }
  function laden(v: MitVorlage) {
    art = v.art; text = v.text;
    if (art === 'zufall' && v.zufall) zufallEntwurf = { art: 'zufall', text: '', zufall: { ...v.zufall } };
    if (art === 'graph') graphEntwurf = { art: 'graph', text: '', graph: structuredClone($state.snapshot(v.graph)) };
    if (art === 'zuordnen') zuordnung = { begriffe:[...(v.optionen ?? [])], kategorien:[...(v.kategorien ?? [])], loesung:[...(v.loesung ?? [])] };
    if (art === 'themen') { themen = [...(v.optionen ?? [])]; entfernt=null; liste=''; listenfeld=false; }
    optionenText = v.art === 'zuordnen' ? (v.optionen ?? []).map((o, i) => `${o} = ${v.kategorien?.[v.loesung?.[i] ?? 0] ?? ''}`).join('\n') : (v.optionen ?? []).join('\n');
    plaetze = v.plaetze ?? 1;
    richtig = v.art === 'quiz' ? v.richtig : undefined;
    schaetzZiel = v.art === 'schaetzen' && v.richtig !== undefined ? String(v.richtig) : '';
    max = v.max ?? 3;
    eingabe = true;
  }
  function leeren() { zuordnung=leerZuordnen(); themen=['','']; liste=''; listenfeld=false; entfernt=null; text = ''; optionenText = ''; richtig = undefined; schaetzZiel = ''; }
  // Ein Tipp in der Werkzeugleiste startet ein vorbereitetes Element ohne Zwischenschritt (mit Namen, oder anonym, wenn niemand eingetragen ist)
  $effect(() => {
    const id = start;
    if (!id) return;
    untrack(() => {
      start = null;
      const r = vorbereiteteRunden.find((x) => x.id === id);
      if (!r) return;
      gewaehlt = r;
      if (!laeuft && !namen.length) anonym = true;
      rundeLos();
    });
  });
  const weiterFolge = () => mitFehler(async () => { await folgeWeiter(raum!); anTafel(); });
  function rundeLos() {
    return mitFehler(async () => {
      const r = gewaehlt!;
      const fehlt = rundeFehlt(r);
      if (fehlt) throw new Error(fehlt);
      const anon = ohneNamen(r) || (laeuft ? raum!.anonym : anonym);
      if (!anon && !namen.length) throw new Error(keineNamen);
      if (r.art === 'folge') await folgeStarten(kurs, lernstoff, basis, namen, anon, r);
      else await rundeStarten(kurs, lernstoff, basis, namen, anon, r, d.einstellungen.mitTop ?? 5);
      gewaehlt = null;
      eingabe = false;
      anTafel();
    });
  }
  function starten() {
    return mitFehler(async () => {
      const v = vorlage();
      let r = lernstoff.mitmachen;
      if (!r || r.beendet) {
        if (!anonym && !namen.length) throw new Error(keineNamen);
        r = await mitOeffnen(kurs, lernstoff, basis, namen, anonym);
      }
      await frageStellen(r, v);
      leeren();
      eingabe = false;
      anTafel();
    });
  }
  function merken() {
    try {
      frageMerken(d.einstellungen, vorlage());
      fehler = '';
      speichern();
      zeige(LIVE ? 'Frage gemerkt. Sie liegt in der Sammlung.' : 'Frage gemerkt. Sie liegt unter Planung › Interaktiver Unterricht und lässt sich an Stunden hängen.');
    } catch (e) { fehler = (e as Error).message; }
  }
  const schliessen = () => mitFehler(async () => { if (offen) await frageSchliessen(raum!, offen); });
  function aufloesen() {
    return mitFehler(async () => {
      if (offen) await frageSchliessen(raum!, offen);
      if (zuletzt) { zuletzt.aufgeloest = true; speichern(); }
    });
  }
  // Meinungslinie: dieselbe These nach der Diskussion noch einmal, die Tafel vergleicht vorher und nachher
  const nachher = () => mitFehler(async () => {
    const v = zuletzt && nachherVorlage(zuletzt);
    if (v) { await frageStellen(raum!, v); anTafel(); }
  });
  function freigeben() { if (zuletzt) { zuletzt.freigegeben = true; speichern(); } }
  // Themenvergabe: Liste zum Weitergeben (Thema: Namen), Warteliste extra
  let listeKopiert = $state(false);
  async function themenKopieren() {
    const e = zuletzt && raum ? auswerten(raum, zuletzt, false) : undefined;
    if (!e || e.art !== 'themen') return;
    const nameVon = (wer: number) => { const a = zuletzt!.antworten.find((x) => x.wer === wer); return a && a.platz >= 0 ? raum!.namen[a.platz]?.name ?? '?' : 'anonym'; };
    const t = e.themen.map((x) => `${x.text}: ${x.wer.map(nameVon).join(', ') || '—'}${x.warte.length ? ` (wartet: ${x.warte.map(nameVon).join(', ')})` : ''}`).join('\n');
    try { await navigator.clipboard.writeText(`${zuletzt!.text}\n${t}`); listeKopiert = true; setTimeout(() => (listeKopiert = false), 1500); } catch { /* ohne Zwischenablage */ }
  }
  const beenden = () => mitFehler(async () => {
    if (raum!.fragen.some((f) => f.art === 'galerie' && f.abgabe && f.abgabe !== 'text') &&
      !window.confirm('Beim Beenden werden alle Galerie-Dateien gelöscht. Hast du die gewünschten Dateien gesichert und möchtest den Raum beenden?')) return;
    const n = raum!.fragen.length;
    await mitBeenden(raum!);
    zeige(`Runde beendet · ${n} Frage${n === 1 ? '' : 'n'}. Auf dem Server ist nichts mehr, Namen sind entfernt.`);
    eingabe = true;
  });
  const nachzuegler = () => mitFehler(async () => {
    const n = await namenErgaenzen(kurs, raum!, namen);
    zeige(n ? `${n} Name${n === 1 ? '' : 'n'} ergänzt.` : 'Alle Anwesenden stehen schon in der Liste.');
  });
  const wiederOeffnen = () => mitFehler(async () => {
    await mitWiederOeffnen(kurs, raum!);
    zeige(`Runde wieder offen · neuer Code ${raum!.code}. Schüler laden ihre Seite neu oder scannen den QR-Code.`);
  });
  const freigebenName = (platz: number) => mitFehler(() => nameFreigeben(raum!, platz));
  function neueRunde() {
    const alt = $state.snapshot(lernstoff.mitmachen);
    lernstoff.mitmachen = undefined;
    speichern();
    zeige('Ergebnisse entfernt', () => { lernstoff.mitmachen = alt; speichern(); });
  }
  let linkKopiert = $state(false);
  async function kopieren() {
    try { await navigator.clipboard.writeText(mitLink(raum!.basis, raum!.token)); linkKopiert = true; setTimeout(() => (linkKopiert = false), 1500); } catch { /* ohne Zwischenablage */ }
  }
  let namenOffen = $state(false);
</script>

<section class="karte mit">
  <div class="zeile kopf"><h2 class="raum">Mitmachen</h2>
    {#if laeuft}<span class="klein leise">Code <b>{codeZeigen(raum!.code)}</b> · {mitLauf.dabei} dabei</span>{/if}
  </div>

  {#if !ohneKlasse && raum?.wettkampf?.art === 'quiz' && (raum.wettkampf.ende || raum.beendet)}
    {#key raum.wettkampf}<QuizWiederholung {kurs} {raum} />{/key}
  {/if}
  {#if wk}
    <div class="frage"><Wettkampf raum={raum!} />
      <div class="zeile wrap"><button class="pille" onclick={anTafel}>An die Tafel</button>
        {#if raum!.wettkampf?.ende && !eingabe}<button class="pille" onclick={() => (eingabe = true)}>Neue Frage</button>{/if}</div>
    </div>
  {:else if laeuft && zuletzt}
    <div class="frage">
      <p class="klein leise">{artName(zuletzt.art)} · {offen ? 'läuft' : zuletzt.aufgeloest ? 'aufgelöst' : 'geschlossen'} · {zuletzt.antworten.length} Antwort{zuletzt.antworten.length === 1 ? '' : 'en'}</p>
      <p class="ftext">{zuletzt.text}</p>
      <MitErgebnis raum={raum!} frage={zuletzt} />
      {#if !raum!.anonym && ['wortwolke', 'frei', 'fragen', 'galerie', 'feedback'].includes(zuletzt.art)}<p class="klein leise">Antippen zeigt, wer es geschrieben hat, und blendet es an der Tafel aus.</p>{/if}
      <div class="zeile wrap">
        <button class="pille" onclick={anTafel}>An die Tafel</button>
        {#if offen}<button class="pille" disabled={arbeitet} onclick={schliessen}>Schließen</button>{/if}
        {#if (zuletzt.art === 'quiz' || zuletzt.art === 'reihenfolge' || zuletzt.art === 'zuordnen' || zuletzt.art === 'fehler' || zuletzt.art === 'belege' || zuletzt.art === 'karten' || zuletzt.art === 'mehrfach' || zuletzt.art === 'luecken' || zuletzt.art === 'duell' || zuletzt.art === 'escape' || (zuletzt.art === 'schaetzen' && zuletzt.richtig !== undefined)) && !zuletzt.aufgeloest}<button class="pille haupt" disabled={arbeitet} onclick={aufloesen}>Auflösen</button>{/if}
        {#if raum!.anonym && zuletzt.art === 'frei' && !zuletzt.freigegeben}<button class="pille" onclick={freigeben}>An der Tafel zeigen</button>{/if}
        {#if zuletzt.art === 'galerie' && !zuletzt.freigegeben}<button class="pille haupt" onclick={freigeben} disabled={!zuletzt.antworten.length}>Galerie an der Tafel zeigen</button>{/if}
        {#if zuletzt.art === 'themen'}<button class="pille" onclick={themenKopieren}>{listeKopiert ? 'Kopiert' : 'Liste kopieren'}</button>{/if}
        {#if zuletzt.art === 'linie' && !offen && zuletzt.vorher === undefined && !raum!.fragen.some((x) => x.vorher === zuletzt.nr)}<button class="pille haupt" disabled={arbeitet} onclick={nachher} title="Gleiche These, die Tafel zeigt vorher und nachher">Nach der Diskussion nochmal</button>{/if}
        {#if !eingabe}<button class="pille" onclick={() => (eingabe = true)}>Neue Frage</button>{/if}
      </div>
      {#if fl}
        <div class="als-naechstes">
          <span class="klein leise">{fl.titel} · Frage {fl.pos + 1} von {fl.fragen.length}</span>
          {#if flNaechste}<button class="knopf haupt" disabled={arbeitet} onclick={weiterFolge} data-test="folge-weiter">Als Nächstes: {artName(flNaechste.art)} · {flNaechste.text.slice(0, 50)}</button>
          {:else}<span class="klein">Letzte Frage der Folge.</span>{/if}
        </div>
      {/if}
    </div>
  {:else if !laeuft}
    <p class="klein leise">Eine Frage, alle antworten am eigenen Handy. Keine Note. In zehn Sekunden gestartet.</p>
  {/if}

  {#if (eingabe || !laeuft) && gewaehlt}
    <div class="eingabe-block gewaehlt">
      <p class="klein leise">{gewaehlt.art === 'quiz' ? 'Quiz-Wettkampf' : gewaehlt.art === 'folge' ? elementArt(gewaehlt) : 'Leserennen'} aus {vorwahl?.ausStunde?.id === gewaehlt.id ? 'der Stunde' : LIVE ? 'der Sammlung' : '„Interaktiver Unterricht“'}</p>
      <p class="ftext">{gewaehlt.titel}</p>
      <p class="klein">{rundeKurz(gewaehlt)}</p>
      {#if ohneNamen(gewaehlt)}
        <p>Wegen der Schreibwerkstatt läuft der gesamte Ablauf ohne Namensliste.</p>
      {:else if !laeuft}
        <div class="zeile klein wrap">
          <span class="raum">Anmelden</span>
          <button class="chip" aria-pressed={!anonym} onclick={() => (anonym = false)}>mit Namen</button>
          <button class="chip" aria-pressed={anonym} onclick={() => (anonym = true)}>anonym</button>
        </div>
        {#if anonym}<p class="klein warn-text">Anonym: Unfug lässt sich niemandem zuordnen. Besser mit Namen.</p>{/if}
      {/if}
      <p class="klein leise">{gewaehlt.art === 'folge' ? 'Die erste Frage erscheint gleich mit QR-Code an der Tafel, danach führt „Als Nächstes“ weiter.' : gewaehlt.art === 'quiz' ? 'Die Tafel zeigt erst die Startseite mit QR-Code. Wenn alle drin sind, startest du die erste Frage.' : 'Alle bekommen den Text aufs Handy und arbeiten im eigenen Tempo. Die Tafel zeigt den Fortschritt.'}{gewaehlt.art === 'lesen' && gewaehlt.team && (laeuft ? raum!.anonym : anonym) ? ' Teams gehen nur mit Namen, anonym spielen alle einzeln.' : ''}</p>
      {#if !bereit}<p class="klein warn-text">Dafür braucht es den Schul-Briefkasten (Schulcode) oder deinen Server. <a href="/mehr#briefkasten">{BK_LINK}</a></p>{/if}
      <div class="zeile wrap">
        <button class="knopf haupt" disabled={arbeitet || !bereit} onclick={rundeLos}>{arbeitet ? 'Starte …' : 'Starten und an die Tafel'}</button>
        <button class="link klein" onclick={() => (gewaehlt = null)}>Zurück</button>
      </div>
    </div>
  {:else if eingabe || !laeuft}
    {#if vorbereiteteRunden.length || lernstoff.fragen?.length}
      <!-- Im Stundenblatt vorbereitet (P28, E224): ein Tipp wählt das Quiz oder lädt die Frage -->
      <div class="sammlung vorbereitet">
        <span class="gname">Für diese Stunde vorbereitet</span>
        <div class="chips">
          {#each vorbereiteteRunden as r (r.id)}<button class="chip runde" onclick={() => (gewaehlt = r)} title={rundeKurz(r)}><span class="rt" class:lesen={r.art === 'lesen'}>{elementArt(r)}</span>{r.titel.slice(0, 40)}</button>{/each}
        </div>
      </div>
    {/if}
    {#if runden.length}
      <div class="sammlung">
        <span class="gname">Sammlung</span>
        <div class="chips">{#each runden.slice(0, 6) as r (r.id)}<button class="chip runde" onclick={() => (gewaehlt = r)} title={rundeKurz(r)}><span class="rt" class:lesen={r.art === 'lesen'}>{elementArt(r)}</span>{r.titel.slice(0, 40)}</button>{/each}
          {#if runden.length > 6}<a class="klein mehr" href="/planung?reiter=interaktiv#sammlung">alle {runden.length}</a>{/if}</div>
      </div>
    {/if}
    <div class="eingabe-block">
      {#if ohneKlasse}
        <input type="search" class="eingabe" aria-label="Art suchen" placeholder="Art suchen · auch unter Weitere Arten"
          bind:this={suchfeld} bind:value={suche} onkeydown={suchtaste} />
      {/if}
      {#if sucht}
        {#each funde as eintrag (eintrag.art)}
          {@const a = MIT_ARTEN.find(x => x.art === eintrag.art)}
          {#if a}
            <FormatTreffer {eintrag}>
              <button type="button" class="knopf haupt" onclick={() => auswahl(a.art)}>{a.name} wählen</button>
            </FormatTreffer>
          {/if}
        {:else}
          <FormatTreffer><button type="button" class="knopf" onclick={() => auswahl()}>Alle zeigen</button></FormatTreffer>
        {/each}
        {#if funde.length}<button type="button" class="knopf" onclick={() => auswahl()}>Zurück zur Auswahl</button>{/if}
      {/if}
      <!-- Während der Suche bleiben Eingaben und geöffnete Zusatzfelder erhalten. -->
      <div bind:this={editor} class="frageneditor" hidden={sucht}>
      <div class="arten" role="group" aria-label="Art der Frage">
        {#each gruppen as g (g.gruppe)}
          <div class="gruppe">
            {#if gruppen.length > 1}<span class="gname">{g.name}</span>{/if}
            <div class="chips">{#each g.arten as a (a.art)}<span class="chipmit"><button class="chip" aria-pressed={art === a.art} title={a.hilfe} onclick={() => (art = a.art)}>{a.name}</button><HilfeKnopf art={a.art} klein /></span>{/each}</div>
          </div>
        {/each}
      </div>
      {#if weitere.length}
        <details class="weitere" open={!arten.some((a) => a.art === art)}>
          <summary class="klein">Weitere Arten ({weitere.length})</summary>
          <div class="chips">{#each weitere as a (a.art)}<span class="chipmit"><button class="chip" aria-pressed={art === a.art} title={a.hilfe} onclick={() => (art = a.art)}>{a.name}</button><HilfeKnopf art={a.art} klein /></span>{/each}</div>
        </details>
      {/if}
      <p class="klein leise hilfe"><b>{gewaehlteArt.name}:</b> {gewaehlteArt.hilfe} · <a href="/planung?reiter=interaktiv#arten">Arten wählen</a></p>
      <textarea class="eingabe" rows="2" bind:value={text} maxlength="300" placeholder={PLATZ[art]?.[0] ?? 'Frage tippen oder diktieren'} aria-label="Frage"></textarea>
      {#if art === 'galerie'}
        <p class="klein leise" data-test="galerie-hinweis">Hier geben die Gruppen nur <b>Text</b> ab (bis 600 Zeichen). Für Fotos oder Dateien legst du die Galerie unter <a href="/planung?reiter=interaktiv">Planung › Interaktiv › Galerie erstellen</a> an. Die Abgaben sieht die Klasse erst, wenn du an der Tafel auf „Galerie jetzt zeigen“ tippst.</p>
      {/if}
      {#if art === 'graph'}<GraphFelder bind:f={graphEntwurf} />{/if}
      {#if art === 'zufall'}<ZufallFelder bind:f={zufallEntwurf} />{/if}
      {#if art === 'zuordnen' || art === 'themen'}
        <div class="entwurf"><div>
        {#if art === 'zuordnen'}
          <h3>Kategorien</h3>
          {#each zuordnung.kategorien as kat,k}<div class="zeile"><input class="eingabe raum" aria-label={'Kategorie '+(k+1)} maxlength="40" bind:value={zuordnung.kategorien[k]} /><button class="chip" aria-label={'Kategorie '+(k+1)+' entfernen'} disabled={zuordnung.kategorien.length<=2 || zuordnung.loesung.includes(k)} onclick={() => kategorieWeg(k)}>×</button></div>{/each}
          <button class="chip" disabled={zuordnung.kategorien.length>=5} onclick={() => zuordnung.kategorien.push('')}>+ Kategorie</button>
          <h3>Begriffe und Lösung</h3>
          {#each zuordnung.begriffe as b,i}<div class="zeile wrap"><input class="eingabe raum" aria-label={'Begriff '+(i+1)} maxlength="80" bind:value={zuordnung.begriffe[i]} />
            {#if fehler && !b.trim()}<small class="warn-text">Begriff fehlt</small>{/if}
            {#each zuordnung.kategorien as k,n}<button class="chip" aria-pressed={zuordnung.loesung[i]===n} onclick={() => zuordnung.loesung[i]=n}>{k || 'Kategorie '+(n+1)}</button>{/each}
            <button class="chip" aria-label={'Begriff '+(i+1)+' entfernen'} disabled={zuordnung.begriffe.length<=2} onclick={() => {zuordnung.begriffe.splice(i,1); zuordnung.loesung.splice(i,1);}}>×</button></div>
          {/each}
          <button class="chip" disabled={zuordnung.begriffe.length>=10} onclick={() => {zuordnung.begriffe.push(''); zuordnung.loesung.push(-1);}}>+ Begriff</button>
        {:else}
          <h3>Themen</h3>
          {#each themen as t,i}<div class="zeile"><input class="eingabe raum" aria-label={'Thema '+(i+1)} maxlength="120" bind:value={themen[i]} />{#if fehler && !t.trim()}<small class="warn-text">Thema fehlt</small>{/if}<button class="chip" aria-label={'Thema '+(i+1)+' entfernen'} onclick={() => themaWeg(i)}>×</button></div>{/each}
          <button class="chip" disabled={themen.length>=20} onclick={() => themen.push('')}>+ Thema</button>
          <button class="chip" aria-expanded={listenfeld} onclick={() => listenfeld=!listenfeld}>Liste einfügen</button>
          {#if listenfeld}<label>Ein Thema pro Zeile<textarea class="eingabe" rows="4" bind:value={liste}></textarea></label>
            <button class="knopf" disabled={!importListe.length || zusammen.length>20 || zusammen.some(t=>t.length>120) || new Set(zusammen).size!==zusammen.length} onclick={() => {themen=zusammen.slice();liste='';listenfeld=false;entfernt=null;}}>Themen übernehmen</button>
            {#if zusammen.length>20 || zusammen.some(t=>t.length>120) || new Set(zusammen).size!==zusammen.length}<p>Höchstens 20 verschiedene Themen mit je bis zu 120 Zeichen.</p>{/if}
          {/if}
          {#if entfernt}<p>Thema entfernt <button class="chip" disabled={themen.length>=20} onclick={() => {if(entfernt) themen.splice(entfernt.index,0,entfernt.text); entfernt=null;}}>Rückgängig</button></p>{/if}
        {/if}
        </div><aside class="karte"><h3>Vorschau am Handy</h3><b>{text}</b>
          {#if art==='themen'}<p>{gueltigeThemen.length} Themen × {plaetze} Plätze = <strong>{gueltigeThemen.length*plaetze} Plätze</strong></p>{#each gueltigeThemen as t}<p>{t} · {plaetze} frei</p>{/each}
          {:else}{#each zuordnung.begriffe.filter(b=>b.trim()) as b}<p>{b}<br/><small>{zuordnung.kategorien.filter(Boolean).join(' · ')}</small></p>{/each}{/if}
        </aside></div>
      {:else if PLATZ[art]?.[1]}
        <textarea class="eingabe" rows="4" bind:value={optionenText} placeholder={PLATZ[art]?.[1]} aria-label="Antworten"></textarea>
      {/if}
      {#if art === 'themen'}
        <div class="zeile klein"><span class="raum">Plätze je Thema</span>{#each [1, 2, 3, 4, 5] as n}<button class="chip" aria-pressed={plaetze === n} onclick={() => (plaetze = n)}>{n}</button>{/each}</div>
      {/if}
      {#if art === 'umfrage' || art === 'quiz'}
        {#if art === 'quiz' && optionenListe.length >= 2}
          <div class="chips" role="group" aria-label="Richtige Antwort">
            <span class="klein leise">Richtig ist:</span>
            {#each optionenListe.slice(0, 6) as o, i}<button class="chip" aria-pressed={richtig === i} onclick={() => (richtig = i)}>{String.fromCharCode(65 + i)} · {o.slice(0, 24)}</button>{/each}
          </div>
        {/if}
      {:else if art === 'schaetzen'}
        <label class="zeile klein"><span class="raum">Richtige Zahl (für die Auflösung, freiwillig)</span><input class="eingabe kurz" inputmode="decimal" bind:value={schaetzZiel} /></label>
      {:else if art === 'wortwolke'}
        <div class="zeile klein"><span class="raum">Wörter je Person</span>{#each [1, 2, 3] as n}<button class="chip" aria-pressed={max === n} onclick={() => (max = n)}>{n}</button>{/each}</div>
      {/if}
      {#if !laeuft}
        <div class="zeile klein wrap">
          <span class="raum">Anmelden</span>
          <button class="chip" aria-pressed={!anonym} onclick={() => (anonym = false)}>mit Namen</button>
          <button class="chip" aria-pressed={anonym} onclick={() => (anonym = true)}>anonym</button>
        </div>
        <p class="klein" class:leise={!anonym} class:warn-text={anonym}>{anonym ? 'Anonym: Du kannst Unfug niemandem zuordnen, auch du siehst nicht, wer was schreibt. Freie Antworten zeigst du an der Tafel erst nach Freigabe. Besser mit Namen.' : !namen.length ? keineNamen : `Die ${namen.length} ${ohneKlasse ? "Eingetragenen" : "Anwesenden"} tippen ihren Namen an. Du siehst, wer was geschrieben hat, die Tafel nicht.`}</p>
      {/if}
      {#if !bereit}
        <p class="klein warn-text">Dafür braucht es den Schul-Briefkasten (Schulcode) oder deinen Server, denn die Handys öffnen die Runde dort. <a href="/mehr#briefkasten">{BK_LINK}</a></p>
      {/if}
      <div class="zeile wrap">
        <button class="knopf haupt" disabled={arbeitet || !bereit || (textNoetig && !text.trim())} onclick={starten}>{arbeitet ? 'Starte …' : laeuft ? 'Frage stellen' : 'Starten und an die Tafel'}</button>
        <button class="knopf leise" disabled={!text.trim()} onclick={merken}>Für später merken</button>
        {#if laeuft}<button class="link klein" onclick={() => (eingabe = false)}>Abbrechen</button>{/if}
      </div>
      {#if gemerkt.length}
        <!-- Einzelne Fragen aus „Interaktiver Unterricht“ (E229: Fragenfolgen mit einer Frage) zum Bearbeiten in die Eingabe laden -->
        <details class="gemerkt"><summary class="klein">Gemerkte Fragen ({gemerkt.length})</summary>
          <div class="chips">{#each gemerkt.slice(0, 20) as v}<button class="chip" onclick={() => laden(v)} title={artName(v.art)}>{v.text.slice(0, 50)}</button>{/each}</div>
        </details>
      {/if}
      </div>
    </div>
  {/if}

  {#if raum && raum.fragen.length > (laeuft ? 1 : 0)}
    <details class="vorher" open={!laeuft}>
      <summary class="klein"><b>{laeuft ? 'Vorher gefragt' : 'Heute gefragt'}</b> · {raum.fragen.length - (laeuft ? 1 : 0)}</summary>
      {#each (laeuft ? raum.fragen.slice(0, -1) : raum.fragen).toReversed() as f}
        <div class="zeile vz"><span class="raum">{f.text}</span><span class="klein leise">{kurzErgebnis(raum, f)}</span></div>
        {#if laeuft && f.art === 'galerie' && f.abgabe && f.abgabe !== 'text'}
          <details><summary class="klein">Gruppenabgaben herunterladen</summary><MitErgebnis {raum} frage={f} /></details>
        {/if}
        {#if !laeuft && f.antworten.some((a) => a.aus && a.name)}<p class="klein leise">Ausgeblendet: {f.antworten.filter((a) => a.aus && a.name).map((a) => `„${Array.isArray(a.wert) ? a.wert.join(', ') : a.wert}“ (${a.name})`).join(' · ')}</p>{/if}
      {/each}
    </details>
  {/if}

  {#if laeuft}
    <div class="zeile wrap unten">
      <button class="qrknopf" onclick={anTafel} title="Groß an die Tafel"><QrCode text={mitLink(raum!.basis, raum!.token)} groesse={64} titel="QR-Code zum Mitmachen" /></button>
      <button class="link klein" onclick={kopieren}>{linkKopiert ? 'Kopiert' : 'Link kopieren'}</button>
      {#if !raum!.anonym}<button class="link klein" onclick={() => (namenOffen = !namenOffen)}>Namen ({mitLauf.belegt.length}/{raum!.namen.length})</button>{/if}
      <span class="raum"></span>
      <button class="knopf" disabled={arbeitet} onclick={beenden} title="Letzte Antworten holen, Runde auf dem Server löschen, Namen entfernen">Beenden</button>
    </div>
    {#if namenOffen && !raum!.anonym}
      <div class="namen">
        {#each raum!.namen as n, i}
          {@const belegt = mitLauf.belegt.includes(i)}
          <span class="pille-name" class:belegt>{n.name}{#if belegt}<button class="link klein" onclick={() => freigebenName(i)} title="Falls jemand den falschen Namen angetippt hat">freigeben</button>{/if}</span>
        {/each}
        <button class="link klein" onclick={nachzuegler}>Nachzügler ergänzen</button>
      </div>
    {/if}
  {:else if raum}
    <div class="zeile unten"><span class="klein leise raum">{ohneKlasse ? 'Ohne Namen gespeichert, bleibt hier, bis du die Ergebnisse entfernst.' : 'Ohne Namen gespeichert, bleibt bei dieser Stunde.'}</span><button class="link klein" onclick={neueRunde}>Ergebnisse entfernen</button></div>
  {/if}
  {#if mitLauf.fehler && laeuft}<p class="klein warn-text">{mitLauf.fehler}</p>{/if}
  {#if mitLauf.weg && laeuft}<div class="zeile"><button class="knopf" onclick={wiederOeffnen} disabled={arbeitet}>Runde wieder öffnen</button></div>{/if}
  {#if fehler}<p class="klein warn-text">{fehler}</p>{/if}
</section>

<style>
  .chipmit { display: inline-flex; align-items: center; gap: 2px; }
  .entwurf {display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);align-items:start;gap:12px}.entwurf .zeile {margin:6px 0}.entwurf input {min-width:80px}.entwurf :is(input,button){min-height:44px}.entwurf aside{overflow-wrap:anywhere}@media(max-width:850px){.entwurf{grid-template-columns:minmax(0,1fr)}}
  .kopf { align-items: baseline; }
  .frage { margin: 6px 0 12px; padding-bottom: 12px; border-bottom: 1px solid var(--leo-linie-fein); }
  .ftext { font-weight: 650; margin: 4px 0 6px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0; align-items: center; }
  .arten { display: flex; flex-direction: column; gap: 2px; margin-top: 4px; }
  .gruppe { display: grid; grid-template-columns: 84px 1fr; align-items: center; gap: 8px; }
  .gruppe .chips { margin: 3px 0; }
  .arten .chip { min-height: 40px; }
  .gname { font-size: var(--leo-text-s); color: var(--leo-leise); text-transform: uppercase; letter-spacing: .05em; font-weight: 650; }
  .hilfe { margin: 0; }
  .weitere summary { color: var(--leo-akzent); font-weight: 600; }
  .weitere .chip { min-height: 40px; }
  .hilfe a { color: var(--leo-akzent); font-weight: 600; }
  @media (max-width: 520px) { .gruppe { grid-template-columns: 1fr; gap: 0; } .gname { margin-top: 6px; } }
  .chip[aria-pressed='true'] { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .frageneditor:not([hidden]) { display: contents; }
  .eingabe-block input[type="search"] { min-width: 0; width: 100%; }
  .eingabe-block { display: flex; flex-direction: column; gap: 8px; }
  .gewaehlt p { margin: 0; }
  .sammlung { display: grid; grid-template-columns: 84px 1fr; align-items: center; gap: 8px; margin: 4px 0 6px; padding-bottom: 8px; border-bottom: 1px solid var(--leo-linie-fein); }
  .sammlung .chips { margin: 3px 0; }
  .chip.runde { min-height: 40px; gap: 6px; }
  /* Die Regeln oben sind genauer als die gemeinsame Touch-Regel in app.css, deshalb hier noch einmal (E173) */
  @media (pointer: coarse) { .arten .chip, .weitere .chip, .chip.runde { min-height: var(--leo-ziel-touch); } }
  .rt { font-size: var(--leo-text-xs); font-weight: 700; padding: 1px 6px; border-radius: var(--leo-r-pill); background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .rt.lesen { background: var(--leo-stern-hell); color: var(--leo-stern); }
  .mehr { color: var(--leo-akzent); font-weight: 600; }
  @media (max-width: 520px) { .sammlung { grid-template-columns: 1fr; gap: 0; } }
  textarea.eingabe { width: 100%; resize: vertical; font: inherit; }
  .kurz { width: 110px; }
  .wrap { flex-wrap: wrap; gap: 8px; align-items: center; }
  .pille.haupt { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .gemerkt, .vorher { margin-top: 10px; }
  .als-naechstes { display: flex; flex-direction: column; gap: 6px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--leo-linie-fein); }
  summary { cursor: pointer; min-height: 28px; }
  .vz { gap: 10px; padding: 6px 0; border-bottom: 1px solid var(--leo-linie-fein); align-items: baseline; }
  .unten { margin-top: 12px; }
  .qrknopf { border: 0; padding: 0; background: none; cursor: pointer; }
  .namen { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; align-items: center; }
  .pille-name { font-size: 13px; padding: 4px 10px; border-radius: 999px; background: var(--leo-taste); color: var(--leo-leise); display: inline-flex; gap: 6px; align-items: center; }
  .pille-name.belegt { background: var(--leo-akzent-hell); color: var(--leo-akzent); font-weight: 600; }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
  .warn-text { color: var(--leo-warnung); margin: 8px 0; }
</style>
