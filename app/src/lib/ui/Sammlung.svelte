<script lang="ts">
  import QuizWiederholung from './QuizWiederholung.svelte';
  import { auswahl, leer, passend, ohneHandys, type Kriterien } from '$lib/formatwahl';
  import Tafel from './Tafel.svelte';
  import { beispielRunde, muster, type Format } from '$lib/formatbeispiele';
  import HilfeKnopf from './HilfeKnopf.svelte';
  // Interaktiver Unterricht (P29, E229; früher Reiter „Sammlung“, E224/E174): hier wird alles vorbereitet, was Schülerinnen
  // und Schüler am eigenen Handy machen. Ein Ding, ein Weg: Quiz, Leserennen oder Fragenfolge (eine Umfrage ist eine Folge mit
  // einer Frage). Jedes Element: Ausprobieren, An Stunde hängen, Bearbeiten, Kopie. Gestartet wird in der Live-Stunde.
  import { untrack, tick } from 'svelte';
  import { page } from '$app/state';
  import { istAn } from '$lib/module';
  import { LIVE } from '$lib/edition';
  import { app, speichern, zeige, neueId } from '$lib/speicher.svelte';
  import { neueRunde, rundeKurz, rundeFehlt, rundeAusText, stufenAus, KI_BEISPIEL } from '$lib/wettkampf';
  import RundeEditor from '$lib/ui/RundeEditor.svelte';
  import FolgeEditor from '$lib/ui/FolgeEditor.svelte';
  import Probelauf from '$lib/ui/Probelauf.svelte';
  import TeilenDialog from '$lib/ui/TeilenDialog.svelte';
  import SammlungFilter from '$lib/ui/SammlungFilter.svelte';
  import SchlagwortEditor from '$lib/ui/SchlagwortEditor.svelte';
  import { sammlungFiltern, schlagwoerterAlle, mitFavorit, mitSchlagwoertern, kopieVon, KEIN_FILTER } from '$lib/sammlung';
  import { datumKurz, datumWt, heuteISO } from '$lib/hilfen';
  import { PLAN_ARTEN, MIT_ARTEN, MIT_GRUPPEN, artName, artenAn, artUmschalten, kurzErgebnis, FORMAT_BEREICHE } from '$lib/mitmachen';
  import { exitAuswertung } from '$lib/interaktiv';
  import { elementArt, geplant, neueFolge, anhaengen } from '$lib/mitvorbereiten';
  import { stundenZweiWochen } from '$lib/interaktivfuehrung';
  import { istTestKurs } from '$lib/stundenzeit';
  import { EINSTIEGE, einstiegAlsRunde, type Einstieg } from '$lib/einstiege';
  import { WARMUPS, warmupsGefiltert, type WarmupZiel } from '$lib/warmups';
  import { MATHEVORLAGEN } from '$lib/mathevorlagen';
  import M from './M.svelte';
  import { REGISTER } from '$lib/berufsenglisch';
  import type { MitArt, MitRunde, MitVorlage } from '$lib/typen';

  const d = app.d!;
  const heute = heuteISO();
  let warmZiel = $state<WarmupZiel | ''>('');
  let warmKurz = $state(false);
  const warm = $derived(warmupsGefiltert(WARMUPS, warmZiel, warmKurz));
  // Verlauf: alle Stunden mit Mitmachen oder Exit-Ticket, neueste zuerst
  const verlauf = $derived(
    d.kurse.flatMap((k) => Object.entries(k.lernstoff ?? {}).filter(([, l]) => l.mitmachen?.fragen.length || l.exit?.antworten.length)
      .map(([datum, l]) => ({ k, datum, l }))).sort((a, b) => b.datum.localeCompare(a.datum)).slice(0, 60)
  );
  // Welche Arten die Live-Stunde anbietet (E177): weniger Arten = übersichtlichere Karte
  const an = $derived(new Set(artenAn(d.einstellungen.mitArten).map((a) => a.art)));
  function umschalten(art: MitVorlage['art']) {
    d.einstellungen.mitArten = artUmschalten(d.einstellungen.mitArten, art);
    speichern();
  }
  const alle = $derived(d.einstellungen.mitRunden ?? []);
  // Suche und Filter der Sammlung (E244): eine Quelle für Suche, Format, Fach, Favoriten, Schlagwörter und Planungsstatus
  let filter = $state<{ suche: string; art: '' | 'quiz' | 'lesen' | 'folge'; fach: string; ungeplant: boolean; favoriten: boolean; schlagwoerter: string[] }>({ ...KEIN_FILTER, schlagwoerter: [] });
  const runden = $derived(sammlungFiltern(d, alle, filter, heute));
  const woerter = $derived(schlagwoerterAlle(alle));
  // Ein gewähltes Schlagwort, das es nicht mehr gibt (letzte Aktivität damit gelöscht oder umbenannt), fällt aus dem Filter
  $effect(() => {
    const da = new Set(woerter.map((w) => w.wort.toLocaleLowerCase('de')));
    const rest = filter.schlagwoerter.filter((w) => da.has(w.toLocaleLowerCase('de')));
    if (rest.length !== filter.schlagwoerter.length) untrack(() => { filter.schlagwoerter = rest; });
  });
  let woerterFuer = $state<string | null>(null);
  function ersetzen(neu: MitRunde) {
    d.einstellungen.mitRunden = (d.einstellungen.mitRunden ?? []).map((x) => (x.id === neu.id ? neu : x));
    speichern();
  }
  function favorit(r: MitRunde) { ersetzen(mitFavorit($state.snapshot(r) as MitRunde, !r.favorit)); }
  function woerterSpeichern(r: MitRunde, liste: string[]) {
    ersetzen(mitSchlagwoertern($state.snapshot(r) as MitRunde, liste));
    zuWoertern(r.id);
  }
  /** Editor schließen und den Fokus zur Aktion zurückgeben (Tastaturbedienung) */
  function zuWoertern(id: string) {
    woerterFuer = null;
    tick().then(() => document.querySelector<HTMLElement>(`[data-element="${CSS.escape(id)}"] [data-test="schlagwoerter"]`)?.focus());
  }
  const faecher = $derived([...new Set(alle.map((r) => r.fach).filter(Boolean) as string[])].sort());
  let bearbeitet = $state<MitRunde | null>(null);
  let probe = $state<MitRunde | null>(null);
  // Als Datei teilen / aus Datei importieren (E242): der Dialog steht in TeilenDialog.svelte
  let teilen = $state<{ modus: 'export'; ids: string[] } | { modus: 'import' } | null>(null);
  function importiert(neu: MitRunde[]) {
    d.einstellungen.mitRunden = [...neu, ...(d.einstellungen.mitRunden ?? [])];
    speichern();
    teilen = null;
    if (neu.length === 1) { bearbeitet = neu[0]; zeige(`„${neu[0].titel}“ übernommen. Das ist deine Kopie, du kannst sie jetzt bearbeiten.`); }
    else zeige(`${neu.length} Aktivitäten in deine Sammlung übernommen`);
  }
  function verwenden(art: Format, index: number, proben: boolean) {
    const x = muster[art]?.[index];
    if (!x) return;
    const r = beispielRunde(art, x, neueId());
    if (proben) probe = r;
    else bearbeitet = r;
  }
  function neu(art: 'quiz' | 'lesen') { bearbeitet = neueRunde(art, neueId()); }
  function ablaufNeu() { bearbeitet = { ...neueFolge('umfrage', neueId()), folien: [] }; }
  function neuFolge(art: MitArt) { bearbeitet = neueFolge(art, neueId()); }
  // Aus Strg+K oder einem Link: ?neu=quiz|lesen|folge|<Art> öffnet den Editor, ?id= ein Element
  $effect(() => {
    const n = page.url.searchParams.get('neu');
    const id = page.url.searchParams.get('id');
    untrack(() => {
      if (n === 'quiz' || n === 'lesen') neu(n);
      else if (n === 'folge') ablaufNeu();
      else if (n && PLAN_ARTEN.some((a) => a.art === n)) neuFolge(n as MitArt);
      else if (id) bearbeitet = alle.find((r) => r.id === id) ?? null;
    });
  });
  function fertig(r: MitRunde) {
    const liste = d.einstellungen.mitRunden ?? [];
    d.einstellungen.mitRunden = liste.some((x) => x.id === r.id) ? liste.map((x) => (x.id === r.id ? r : x)) : [r, ...liste];
    speichern();
    bearbeitet = null;
    zeige(`„${r.titel}“ gespeichert. ${LIVE ? 'Starte es unter „Jetzt starten“.' : 'Hänge es an eine Stunde oder starte es in der Live-Stunde.'}`);
  }
  function kopie(r: MitRunde) {
    const jetzt = new Date().toISOString();
    const k = kopieVon($state.snapshot(r) as MitRunde, neueId(), jetzt); // Schlagwörter ja, Favorit und Einsatzverlauf nein (E244)
    d.einstellungen.mitRunden = [k, ...(d.einstellungen.mitRunden ?? [])];
    speichern();
    bearbeitet = k;
  }
  // Einstiegsvorlagen (E249): immer eine eigene Kopie, nichts wird überschrieben
  let einstiegHilfe = $state<string | null>(null);
  function einstiegNehmen(e: Einstieg) {
    const k = einstiegAlsRunde(e, neueId());
    d.einstellungen.mitRunden = [k, ...(d.einstellungen.mitRunden ?? [])];
    speichern();
    bearbeitet = k;
    zeige(`„${k.titel}“ liegt jetzt in deiner Sammlung. Passe die Texte an.`);
  }
  function rundeLoeschen(r: MitRunde) {
    const alt = [...(d.einstellungen.mitRunden ?? [])];
    d.einstellungen.mitRunden = alt.filter((x) => x.id !== r.id);
    speichern();
    zeige(`„${r.titel}“ entfernt`, () => { d.einstellungen.mitRunden = alt; speichern(); });
  }
  function top(n: number) { d.einstellungen.mitTop = n; speichern(); }
  // Kommende Stunden (diese und nächste Woche, in den Ferien bis zur ersten Unterrichtswoche), echte Klassen (Testklassen nur, wenn es keine echten gibt)
  const kurseAktiv = $derived.by(() => { const a = d.kurse.filter((k) => !k.archiviert); const e = a.filter((k) => !istTestKurs(k)); return e.length ? e : a; });
  const stundenAlle = $derived(istAn(d.einstellungen, 'planung') || istAn(d.einstellungen, 'interaktiv') ? stundenZweiWochen(d, kurseAktiv, heute) : []);
  const naechste = $derived(stundenAlle.filter((x) => x.block.zustand === 'unterricht' && x.block.datum >= heute).slice(0, 12));
  let anhangFuer = $state<string | null>(null);
  function anStunde(r: MitRunde, x: (typeof naechste)[number]) {
    const s = x.block.schluessel;
    x.kurs.lernstoff[s] ??= { text: '', hausaufgabe: '' };
    const l = x.kurs.lernstoff[s];
    anhaengen(l, r.id);
    speichern();
    anhangFuer = null;
    zeige(`An ${x.kurs.klasse} · ${datumWt(x.block.datum)} gehängt`);
  }
  // Die Namen und die Editorwahl der Einzelaktivitäten folgen dem zentralen Katalog.
  const bilder: Record<string, [string, string]> = {
    "wettkampf": [
      "Punkte und Rangliste",
      "M7 3h10v6a5 5 0 0 1-10 0z M7 5H3v2q0 5 5 5M17 5h4v2q0 5-5 5M12 14v6m-4 1h8"
    ],
    "lesen": [
      "Im eigenen Tempo lesen und Fragen lösen",
      "M12 6Q8 3 2 4v15q5-1 10 2 5-3 10-2V4q-6-1-10 2v15 M5 9h3M16 9h3"
    ],
    "ablauf": [
      "Mehrere Formate zu einer Folge verbinden",
      "M3 3h6v6H3z M15 15h6v6h-6z M6 13v5h5m-2-2 2 2-2 2 M13 6h5v5"
    ],
    "umfrage": [
      "Für einen Vorschlag stimmen",
      "M3 20h18M5 16v-5h3v5zM11 16V4h3v12zM17 16V8h3v8z"
    ],
    "janein": [
      "Ja, Nein oder unsicher",
      "M2 11l4 4 6-8 M15 9l7 7m0-7-7 7"
    ],
    "skala": [
      "Von 1 bis 5 bewerten",
      "M2 12h20M3 9v6M7.5 10v4M12 9v6M16.5 10v4M21 9v6M10 5l2 2 2-2"
    ],
    "quiz": [
      "Die richtige Antwort auswählen",
      "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9a3 3 0 1 1 4 3q-1 .4-1 2M12 17v.2"
    ],
    "schaetzen": [
      "Eine Zahl schätzen",
      "M2 17a10 10 0 0 1 20 0M5 17h14M12 17l5-8M6 12l1 1M12 8v2"
    ],
    "reihenfolge": [
      "Schritte sortieren",
      "M4 4v16m-3-3 3 3 3-3M10 5h6M10 12h9M10 19h12"
    ],
    "zufall": ["Alle würfeln, die Tafel zählt","M5 5h14v14H5zM9 9h.01M15 15h.01M12 12h.01"],
    "daten": ["Zahlen sammeln, Median und Boxplot","M3 12h4M17 12h4M7 7h10v10H7zM12 7v10M3 9v6M21 9v6"],
    "graph": ["Regler stellen, bis der Graph passt","M4 20V4M4 20h16M6 6c2 14 10 14 12 0"],
    "infogap": ["Zwei Handys, zwei Infos: nur durchs Reden lösbar","M3 4h8v16H3zM13 4h8v16h-8zM5.500 9h3M5.500 13h3M15.500 11h3M15.500 15h3"],
    "rollen": ["Rollen mit geheimen Zielen spielen","M10 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0M20 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0M2 20v-2a5 5 0 0 1 10 0v2M12 20v-2a5 5 0 0 1 10 0v2"],
    "bildpunkt": ["Eine Stelle im Bild markieren","M3 5h12v14H3zM3 16l5-6 4 5 3-3M18 3v10M13 8h10M21 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0"],
    "mindmap": ["Begriffe nach Oberthemen ordnen","M9 10h6v4H9zM3 3h6v4H3zM16 3h5v4h-5zM9 18h6v3H9zM6 7l4 3m8-3-4 3m-2 4v4"],
    "escape": ["Rätsel nacheinander lösen","M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0M12 14v3M3 4l2 1m15-1-2 1"],
    "duell": ["Vokabeln zu zweit üben","M2 5h9v14H2zM13 5h9v14h-9zM4 15l2.5-6 2.5 6M5 13h3M15 10h5m-2.5-2v8m-2.5-2h5"],
    "tps": ["Nachdenken, austauschen, teilen", "M4 5h6v5H4zM14 5h6v5h-6zM7 10v3l5 3 5-3v-3M12 16v5m-3 0h6"],
    "interview": ["Sich zu zweit abwechselnd befragen", "M2 3h13v9H8l-4 3v-3H2zM17 8h5v11h-2v3l-4-3H9v-5M6 7h5M13 15h5"],
    "peer": ["Feedback zu Stärken und nächsten Schritten geben", "M3 4h18v13h-9l-5 4v-4H3zM7 10l3 3 7-6"],
    "werkstatt": ["Ohne Namen schreiben und überarbeiten", "M5 3h10v5M5 3v18h14v-6M8 8h4M8 12h2M11 18l1-4 8-8 3 3-8 8z"],
    "belege": ["Textstellen vergleichen", "M3 4h18M3 9h12M3 14h6M3 19h8M13 18l7-7 2 2-7 7-3 1z"],
    "fehler": ["Fehler finden und verbessern", "M16 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0M15 15l6 6M10 7v3m0 2v1"],
    "argumente": ["Pro und Contra belegen", "M3 3h12v10H8l-4 3v-3H3zM7 8h4M9 6v4M17 8h4v11h-2v3l-4-3H9v-4m5 0h4"],
    "karten": ["Kategorien frei wählen", "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"],
    "mehrfach": ["Mehrere richtige Antworten mit Teilpunkten", "M3 6l2 2 4-5M12 6h9M3 14l2 2 4-5M12 14h9M3 20h5M12 20h9"],
    "budget": ["Punkte auf Vorschläge verteilen", "M2 7a7 3 0 1 0 14 0 7 3 0 1 0-14 0M2 7v9c0 2 4 3 7 3M2 11c0 2 4 3 7 3M16 7v3M11 16a5.5 5.5 0 1 0 11 0 5.5 5.5 0 1 0-11 0M16.5 14v4M14.5 16h4"],
    "luecken": ["Wörter im Text ergänzen", "M3 5h18M3 12h3M9 10h7v5H9zM19 12h2M3 20h18"],
    "zuordnen": [
      "Begriffe vorgegebenen Gruppen zuordnen",
      "M2 3h5v5H2zM17 3h5v5h-5zM2 16h5v5H2zM17 16h5v5h-5zM7 5.5c7 0 3 13 10 13M7 18.5q3 0 4-4M14 9q1-3.5 3-3.5"
    ],
    "wortwolke": [
      "Begriffe sammeln",
      "M7 19a5 5 0 1 1 0-10 6 6 0 0 1 12 1 4.5 4.5 0 0 1-1 9zM8 13h8M10 16h4"
    ],
    "frei": [
      "Kurze Texte abgeben",
      "M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4M13 21h8"
    ],
    "fragen": [
      "Fragen sammeln und darüber abstimmen",
      "M3 4h15v11H9l-5 4v-4H3zM8 10l3-3 3 3M11 7v5M9 18h7l4 3v-3h2V8"
    ],
    "galerie": [
      "Gruppenergebnisse als Datei oder Beitrag zeigen",
      "M3 3h8v10H3zM15 3h6v6h-6zM3 17h8v4H3zM15 13h6v8h-6z"
    ],
    "ampel": [
      "Mit Ampelfarben zeigen, was noch unklar ist",
      "M7 2h10v20H7z M13.5 6a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M13.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0M13.5 18a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0"
    ],
    "linie": [
      "Zustimmung vergleichen",
      "M3 12h10M19 12h3M6 9l-3 3 3 3M19 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0"
    ],
    "feedback": [
      "Nach Kriterien bewerten",
      "M12 2l3 6.5 7 1-5 5 1.3 7L12 18l-6.3 3.5 1.3-7-5-5 7-1z"
    ],
    "themen": [
      "Themenplätze vergeben",
      "M4 5h16v16H4z M9 3h6v4H9zM7 12l1 1 2-2M13 12h4M7 17l1 1 2-2M13 17h4"
    ]
  };
  const kacheln = [
    { art: 'wettkampf', name: 'Neues Quiz', starten: () => neu('quiz') },
    { art: 'lesen', name: 'Neues Leserennen', starten: () => neu('lesen') },
    { art: 'ablauf', name: 'Ablauf erstellen', starten: ablaufNeu },
    ...PLAN_ARTEN.map((a) => ({ art: a.art, name: a.name, starten: () => neuFolge(a.art) }))
  ];
  const bereiche = FORMAT_BEREICHE.map((b) => ({ ...b }));
  const katalog = new Map(kacheln.map(k => [k.art,k]));
  // Neue Formate bleiben bis zur redaktionellen Einordnung erreichbar.
  const weitere = kacheln.filter(k => k.art !== 'ablauf' && !bereiche.some(b => b.arten.includes(k.art)));
  if (weitere.length) bereiche.push({ titel: 'Weitere Formate', farbe: '#20776e', arten: weitere.map(k => k.art) });
  const begriffe: Record<string,string> = {
    wettkampf:'Wettkampf Rangliste', galerie:'Präsentation Abgabe PowerPoint Upload', umfrage:'Abstimmung',
    tps:'Partnerarbeit TPS', lesen:'Leseverständnis Reading', luecken:'Cloze', budget:'Voting',
    mehrfach:'Multiple Choice', quiz:'Single Choice', graph:'Funktion Parabel Gerade Mathe Graph Regler', zufall:'Würfel Münze Wahrscheinlichkeit Häufigkeit Stochastik Mathe', daten:'Statistik Median Mittelwert Boxplot Quartile Mathe Erhebung', infogap:'Information Gap Partnerarbeit Sprechen Speaking', rollen:'Role Play Sprechen Speaking Reklamation Bewerbung Telefonat Phone Call Business Englisch Small Talk Kultur', duell:'Wortschatz', fragen:'Fragen sammeln', ablauf:'kombinieren Fragenfolge'
  };
  const norm = (s:string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9ß]+/g,' ').trim();
  let formatsuche = $state('');
  let wahl = $state<Kriterien>({ ...leer });
  const merkmale = Object.keys(auswahl) as (keyof Kriterien)[];
  const gefiltert = $derived(merkmale.some(k => wahl[k]));
  const analog = $derived(ohneHandys(wahl));
  const sichtbar = $derived(new Set(kacheln.filter(k => k.art !== 'ablauf' && passend(k.art, wahl)).map(k => k.art)));
  let tafelText = $state('');
  function reset() { wahl = { ...leer }; formatsuche = ''; }
  const suchwort = $derived(norm(formatsuche));
  const treffer = $derived(new Set(kacheln.filter(k => {
    const gruppe = bereiche.find(b => b.arten.includes(k.art));
    const text = norm([k.name, bilder[k.art]?.[0], gruppe?.titel, begriffe[k.art]].join(' '));
    return (sichtbar.has(k.art) || k.art === 'ablauf') && suchwort && suchwort.split(' ').every(w => text.includes(w));
  }).map(k => k.art)));
  function formatWaehlen(e: KeyboardEvent) {
    if (e.key !== 'Enter' || e.isComposing || !treffer.size) return;
    e.preventDefault();
    e.stopPropagation();
    springe(document.querySelector<HTMLButtonElement>('#neu button[data-format].treffer'));
  }
  function springe(ziel: HTMLElement | null) {
    ziel?.focus({ preventScroll:true });
    ziel?.scrollIntoView({ block:'center' });
  }
  let einstOffen = $state(false);
  let verlaufOffen = $state(false);
  $effect(() => {
    const h = page.url.hash;
    if (h === '#arten' || h === '#rangliste') { einstOffen = true; tick().then(() => document.getElementById(h.slice(1))?.scrollIntoView()); }
    if (h === '#neu') { tick().then(() => document.getElementById('neu')?.scrollIntoView()); }
  });
  // Probelauf: erstes spielbares Element, sonst ein Beispiel-Quiz (nichts wird angelegt oder gespeichert)
  function probieren() {
    const r = alle.find((x) => x.art !== 'lesen' && !rundeFehlt(x)); // das Beispiel ist ein Quiz
    if (r) { probe = r; return; }
    const e = rundeAusText(KI_BEISPIEL, 'quiz');
    const jetzt = new Date().toISOString();
    probe = { ...neueRunde('quiz', 'beispiel', jetzt), titel: e.titel || 'Beispielquiz', folien: e.folien, stufen: stufenAus(e.stufen, undefined) };
  }
  function planText(r: MitRunde) {
    const g = geplant(d, r.id, heute)[0];
    if (g) return `geplant ${datumWt(g.datum)} · ${g.kurs.klasse}${g.phase ? ` · ${g.phase}` : ''}`;
    const l = r.gelaufen?.[0];
    return l ? `lief ${datumKurz(l.datum)} in ${l.klasse}${l.anteil !== undefined ? `, ${Math.round(l.anteil * 100)} % richtig` : ''}` : '';
  }
</script>

{#if tafelText}
  <Tafel start="aufgabe" startAufgabe={tafelText} zu={() => tafelText = ''} />
{/if}
{#if bearbeitet?.art === 'quiz' || bearbeitet?.art === 'lesen'}
  <div class="arbeitsplatz">{#key bearbeitet.id}<RundeEditor runde={bearbeitet} {fertig} abbrechen={() => bearbeitet = null} />{/key}</div>
{:else if bearbeitet?.art === 'folge'}
  <div class="arbeitsplatz">{#key bearbeitet.id}<FolgeEditor runde={bearbeitet} {fertig} abbrechen={() => bearbeitet = null} />{/key}</div>
{:else}
<div class="seite">
  {#if istAn(d.einstellungen, 'interaktiv')}
  <section id="neu" aria-label="Neue Aktivität">
    <div class="kopfzeile">
      <h2>Neu vorbereiten</h2>
      <div class="zeile wrap">
        {#if alle.length}<button class="pille" onclick={() => springe(document.getElementById('sammlungstitel'))}>Meine Sammlung ({alle.length})</button>{/if}
        <button class="chip" onclick={() => (teilen = { modus: 'import' })} data-test="import-datei">Aus Datei importieren</button>
        <a class="chip" href="/schnellstart" data-test="jetzt-starten" title="Ohne Klasse und ohne Notenbuch: Namen einfügen, Format wählen, QR-Code an die Tafel">{LIVE ? 'Jetzt starten' : 'Jetzt starten ohne Klasse'}</a>
      </div>
    </div>
    <div class="direkt">
      {#snippet format(k: typeof kacheln[number])}
        {@const bild = bilder[k.art] ?? [k.name, 'M12 4v16M4 12h16']}
        <div class="kwrap">
        <button type="button" class="neu-k" class:treffer={treffer.has(k.art)} onclick={k.starten} data-format={k.art} title={bild[0]} aria-describedby={"format-hilfe-" + k.art}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d={bild[1]} /></svg>
          <b>{k.name}</b>
        </button>
        <span hidden id={"format-hilfe-" + k.art}>{bild[0]}</span>
        <span class="kfrage"><HilfeKnopf art={k.art as Format} klein verwenden={(i, probe) => verwenden(k.art as Format, i, probe)} /></span>
        </div>
      {/snippet}
      <div class="kriterien" role="group" aria-label="Formate filtern">
        {#if wahl.Geräte === 'ohne Handys'}<button class="knopf haupt" onclick={reset}>← Alle Formate zeigen</button>{/if}
        {#each merkmale as key}
          <select aria-label={key} class:aktiv={wahl[key]} bind:value={wahl[key]}>
            <option value="">{key}</option>
            {#each auswahl[key] as option}<option value={option}>{option}</option>{/each}
          </select>
        {/each}
        {#if gefiltert}
          <span class="klein leise" aria-live="polite">{sichtbar.size + analog.length} passende Formate</span>
          {#if wahl.Geräte !== 'ohne Handys'}<button class="knopf" onclick={reset}>Alle zeigen</button>{/if}
        {:else}
          <button class="knopf" onclick={() => wahl = { ...leer, Geräte: 'ohne Handys', Zeit: 'bis 5 Min.' }}>Kurz und ohne Handys</button>
        {/if}
      </div>
      {#if wahl.Geräte === 'ohne Handys'}
        <p class="klein leise">Für diese Methoden braucht die Klasse keine Handys. Die Zeiten sind Richtwerte.</p>
        <div class="analog">
          {#each analog as m (m.id)}
            <article class="karte">
              <b>{m.name}</b>
              <span class="klein leise">{m.min} Min. · {m.form} · {m.id === 'sprechen' ? 'Englisch' : 'alle Fächer'}</span>
              <span class="klein">{m.text}</span>
              {#if m.id === 'sprechen'}<a class="knopf" href="/sprechkarten">Sprechkarten öffnen</a>
              {:else}<button class="knopf" onclick={() => tafelText = m.name + '\n' + m.text}>An die Tafel</button>{/if}
            </article>
          {/each}
        </div>
      {:else}
      <div class="werkzeuge">
        {@render format(katalog.get('ablauf')!)}
        <div class="formatfinder">
          <input type="search" class="eingabe" aria-label="Format suchen" placeholder="Format suchen" bind:value={formatsuche}
            onkeydown={formatWaehlen} />
          <span class="klein leise" aria-live="polite">{suchwort ? treffer.size + ' Treffer' : ''}</span>
        </div>
      </div>
      <div class="bereiche">
        {#each bereiche.filter(b => b.arten.some(a => sichtbar.has(a))) as b}
          <section class="bereich" aria-label={b.titel} style:--ton={b.farbe}>
            <h3>{b.titel}</h3>
            <div class="formate">
              {#each b.arten as art (art)}
                {@const k = katalog.get(art)}
                {#if k && sichtbar.has(art)}{@render format(k)}{/if}
              {/each}
            </div>
          </section>
        {/each}
      </div>
      {/if}
    </div>
  </section>
  {#snippet vorlage(e: Einstieg)}
        <article class="ekachel" data-einstieg={e.id}>
          <div class="kk"><span class="typ folge">{e.sorte === 'vorlage' ? 'Vorlage' : 'Beispiel'}</span>{#if e.fach}<span class="klein leise">{e.fach}</span>{/if}</div>
          <b class="kt">{e.titel}</b>
          <span class="klein leise">{e.kurz}</span>
          <div class="kz">
            <button class="chip" onclick={() => einstiegNehmen(e)} data-test="einstieg-nehmen">In meine Sammlung</button>
            <button class="chip" onclick={() => (probe = einstiegAlsRunde(e, 'probe-' + e.id))}>Ausprobieren</button>
            <button class="link klein" aria-expanded={einstiegHilfe === e.id} onclick={() => (einstiegHilfe = einstiegHilfe === e.id ? null : e.id)}>So läuft es</button>
          </div>
          {#if einstiegHilfe === e.id}
            <div class="klein einstieghilfe">
              <p><b>Wozu:</b> {e.hilfe.zweck}</p>
              <ul>{#each e.hilfe.vorbereitung as v}<li>{v}</li>{/each}</ul>
              <p><b>Du:</b> {e.hilfe.ablauf.du}<br /><b>Klasse:</b> {e.hilfe.ablauf.klasse}<br /><b>Tafel:</b> {e.hilfe.ablauf.tafel}</p>
              <p class="leise">Beispiele: {#each e.hilfe.beispiele as b, i}{i ? ' · ' : ''}{b.fach}: <M t={b.text} />{/each} · ca. {e.hilfe.dauer} Min.</p>
            </div>
          {/if}
        </article>
  {/snippet}
  <section class="karte" id="englisch" aria-label="Geschichten und Schreibtraining">
    <h2>Geschichten, Schreiben, Sprechen <span class="leise klein">· Englisch</span></h2>
    <div class="zeile wrap">
      <a class="pille" href="/geschichte">Entscheidungsgeschichte</a>
      <a class="pille" href="/schreibtrainer">Schreibtrainer</a>
      <a class="pille" href="/sprechkarten">Sprechkarten</a>
    </div>
  </section>
  <section class="karte" id="einstiege" aria-label="Einstieg in die Stunde">
    <h2>Stundeneinstieg <span class="leise klein">· fertige Vorlagen</span></h2>
    <p class="klein leise">Keine neuen Formate, sondern ausgefüllte Beispiele. Du bekommst eine eigene Kopie und änderst die Texte.</p>
    <div class="kacheln">
      {#each EINSTIEGE as e (e.id)}{@render vorlage(e)}{/each}
    </div>
  </section>
  <details class="karte zu" id="register">
    <summary><h2>Berufsschule Englisch <span class="leise klein">· Register-Vergleich, {REGISTER.length} Vorlagen</span></h2></summary>
    <div class="kacheln">
      {#each REGISTER as e (e.id)}{@render vorlage(e)}{/each}
    </div>
  </details>
  <details class="karte zu" id="mathe">
    <summary><h2>Mathematik <span class="leise klein">· FOS, {MATHEVORLAGEN.length} Vorlagen</span></h2></summary>
    <p class="klein leise">Du bekommst eine eigene Kopie. Formeln stehen zwischen Dollarzeichen, zum Beispiel $x^2$.</p>
    <div class="kacheln">
      {#each MATHEVORLAGEN as e (e.id)}{@render vorlage(e)}{/each}
    </div>
  </details>
  <details class="karte zu" id="warmups">
    <summary><h2>Warm-ups Englisch <span class="leise klein">· {WARMUPS.length} Vorlagen, 3 bis 10 Minuten</span></h2></summary>
    <p class="klein leise">Du bekommst eine eigene Kopie und trägst aktuelle Inhalte selbst ein.</p>
    <div class="zeile wrap" role="group" aria-label="Warm-ups filtern">
      {#each [['', 'Alle'], ['fos', 'FOS'], ['bs', 'Berufsschule'], ['it', 'IT']] as [id, name] (id)}<button type="button" class="pille" aria-pressed={warmZiel === id} onclick={() => (warmZiel = id as WarmupZiel | '')}>{name}</button>{/each}
      <button type="button" class="pille" aria-pressed={warmKurz} onclick={() => (warmKurz = !warmKurz)}>bis 5 Min.</button>
    </div>
    <div class="kacheln">
      {#each warm as e (e.id)}{@render vorlage(e)}{/each}
    </div>
    {#if !warm.length}<p class="klein leise">Dafür gibt es keine Vorlage.</p>{/if}
  </details>
  {#if !alle.length}
    <div class="zeile wrap" data-test="leer">
      <span class="klein leise">Noch keine Aktivitäten. Teste ein Beispiel mit Tafel und Handy ohne Klasse.</span>
      <button class="pille" onclick={probieren}>Beispiel ausprobieren</button>
    </div>
  {/if}
  {#if alle.length}
  <section class="karte" id="sammlung">
    <h2 tabindex="-1" id="sammlungstitel">Meine Sammlung <span class="leise klein">· {alle.length}</span></h2>
    <div class="filter">
      <SammlungFilter bind:filter {faecher} schlagwoerter={woerter} treffer={runden.length} gesamt={alle.length} />
    </div>
    <div class="kacheln">
      {#each runden as r (r.id)}
        {@const fehlt = rundeFehlt(r)}
        <article class="kachel" data-element={r.id}>
          <div class="kk"><span class="typ" class:lesen={r.art === 'lesen'} class:folge={r.art === 'folge'}>{elementArt(r)}</span>{#if r.fach}<span class="klein leise">{r.fach}</span>{/if}
            <button type="button" class="stern" aria-pressed={!!r.favorit} aria-label={`Favorit: ${r.titel}`} title={r.favorit ? 'Favorit entfernen' : 'Als Favorit markieren'} onclick={() => favorit(r)} data-test="favorit">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill={r.favorit ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>
            </button></div>
          <b class="kt">{r.titel}</b>
          {#if r.schlagwoerter?.length && woerterFuer !== r.id}
            <div class="woerter" role="group" aria-label="Schlagwörter">{#each r.schlagwoerter as w (w)}<button type="button" class="wortchip" aria-pressed={filter.schlagwoerter.some((x) => x.toLocaleLowerCase('de') === w.toLocaleLowerCase('de'))} title="Danach filtern"
              onclick={() => { const k = w.toLocaleLowerCase('de'); filter.schlagwoerter = filter.schlagwoerter.some((x) => x.toLocaleLowerCase('de') === k) ? filter.schlagwoerter.filter((x) => x.toLocaleLowerCase('de') !== k) : [...filter.schlagwoerter, w]; }}>{w}</button>{/each}</div>
          {/if}
          <span class="klein leise">{rundeKurz(r)}{fehlt ? ` · ${fehlt}` : ''}</span>
          {#if planText(r)}<span class="klein plan">{planText(r)}</span>{/if}
          <div class="kz">
            {#if !fehlt}<button class="chip" onclick={() => (probe = r)} data-test="ausprobieren">Ausprobieren</button>{/if}
            {#if naechste.length}<button class="chip" aria-expanded={anhangFuer === r.id} onclick={() => (anhangFuer = anhangFuer === r.id ? null : r.id)}>An Stunde hängen</button>{/if}
            <button class="link klein" onclick={() => (bearbeitet = r)}>Bearbeiten</button>
            <button class="link klein" onclick={() => kopie(r)}>Kopie</button>
            <button class="link klein" aria-expanded={woerterFuer === r.id} onclick={() => (woerterFuer = woerterFuer === r.id ? null : r.id)} data-test="schlagwoerter">Schlagwörter</button>
            <button class="link klein" onclick={() => (teilen = { modus: 'export', ids: [r.id] })} data-test="als-datei-teilen">Als Datei teilen</button>
            <button class="link klein" onclick={() => rundeLoeschen(r)}>Löschen</button>
          </div>
          {#if woerterFuer === r.id}
            <SchlagwortEditor liste={r.schlagwoerter ?? []} vorschlaege={woerter.map((w) => w.wort)} titel={r.titel}
              speichern={(liste) => woerterSpeichern(r, liste)} abbrechen={() => zuWoertern(r.id)} />
          {/if}
          {#if anhangFuer === r.id}
            <div class="stunden" role="group" aria-label="Nächste Stunden">
              {#each naechste as x (x.kurs.id + x.block.schluessel)}
                {@const dran = x.kurs.lernstoff[x.block.schluessel]?.runden?.includes(r.id)}
                <button class="pille" disabled={dran} onclick={() => anStunde(r, x)}>{datumWt(x.block.datum)} {x.block.beginn} · {x.kurs.klasse}{dran ? ' ✓' : ''}</button>
              {/each}
            </div>
          {/if}
        </article>
      {:else}
        <p class="klein leise" data-test="leer-treffer">{alle.length ? 'Nichts passt zu dieser Auswahl. Ändere die Filter oben oder setze sie zurück.' : 'Wähle oben ein Format.'}</p>
      {/each}
    </div>
  </section>
  {/if}

  <details class="karte zu" id="rangliste" bind:open={einstOffen}>
    <summary><b>Einstellungen</b> <span class="klein leise">· Arten {LIVE ? 'beim Start' : 'in der Live-Stunde'} ({an.size} von {MIT_ARTEN.length} an), Rangliste, Namen</span></summary>
    <div class="klein">
      <p>Standard ist „mit Namen“: Du siehst, wer was geschrieben hat, die Tafel nicht. „Anonym“ ist für ehrliche Rückmeldungen. Nach „Beenden“ ist auf dem Server nichts mehr, hier bleiben die Ergebnisse ohne Namen.</p>
    <div class="zeile klein wrap topwahl"><span class="leise">Rangliste an der Tafel</span>{#each [3, 5, 10] as n}<button class="chip" aria-pressed={(d.einstellungen.mitTop ?? 5) === n} onclick={() => top(n)}>erste {n}</button>{/each}<span class="leise">· alle anderen sehen ihren Platz nur am eigenen Handy</span></div>
    </div>
    <section id="arten">
    <h3>Arten {LIVE ? 'beim Start' : 'in der Live-Stunde'}</h3>
    <p class="klein leise">Wähle die Formate für den Schnellzugriff unter „Mitmachen“. Alle anderen findest du unter „Weitere Arten“. Mindestens ein Format bleibt ausgewählt.</p>
    {#each MIT_GRUPPEN as g (g.gruppe)}
      <div class="gruppe">
        <span class="gname">{g.name}</span>
        <div class="arten">
          {#each MIT_ARTEN.filter((a) => a.gruppe === g.gruppe) as a (a.art)}
            <button class="art-k" aria-pressed={an.has(a.art)} onclick={() => umschalten(a.art)}>
              <span class="kopf"><b>{a.name}</b><span class="schalter" aria-hidden="true"></span></span>
              <span class="klein leise">{a.hilfe}</span>
            </button>
          {/each}
        </div>
      </div>
    {/each}
    </section>
  </details>

  {#if !LIVE}
  <details class="karte zu" bind:open={verlaufOffen}>
    <summary><b>Verlauf</b> <span class="klein leise">· was schon gelaufen ist ({verlauf.length})</span></summary>
    {#each verlauf as { k, datum, l }}
      <details>
        <summary><b>{datumKurz(datum)}</b> · {k.klasse} {k.fach} <span class="klein leise">· {(l.mitmachen?.fragen.length ?? 0)} Frage{l.mitmachen?.fragen.length === 1 ? '' : 'n'}{l.exit?.antworten.length ? ` · Exit-Ticket ${l.exit.antworten.length}` : ''}</span></summary>
        {#if l.mitmachen?.wettkampf?.art === 'quiz' && (l.mitmachen.wettkampf.ende || l.mitmachen.beendet)}
          {#key l.mitmachen.wettkampf}<QuizWiederholung kurs={k} raum={l.mitmachen} />{/key}
        {/if}
        {#each l.mitmachen?.fragen ?? [] as f}
          <div class="zeile z"><span class="art klein">{artName(f.art)}</span><span class="raum">{f.text}</span><span class="klein leise">{kurzErgebnis(l.mitmachen!, f)}</span></div>
        {/each}
        {#if l.exit?.antworten.length}
          {@const a = exitAuswertung(l.exit)}
          <div class="zeile z"><span class="art klein">Exit-Ticket</span><span class="raum">{l.exit.fragen.join(' · ')}</span><span class="klein leise">{a.anzahl} Antworten</span></div>
        {/if}
      </details>
    {:else}<p class="klein leise">Noch keine Runden.</p>{/each}
  </details>
  {/if}
  {/if}
</div>
{/if}
{#if probe}<Probelauf runde={probe} schliessen={() => (probe = null)} />{/if}
{#if teilen?.modus === 'export'}<TeilenDialog modus="export" runden={alle} start={teilen.ids} zu={() => (teilen = null)} />{/if}
{#if teilen?.modus === 'import'}<TeilenDialog modus="import" runden={alle} zu={() => (teilen = null)} fertig={importiert} {neueId} />{/if}

<style>
  .kriterien { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:12px 0; }
  .kriterien select { border:1px solid var(--leo-linie); border-radius:24px; color:var(--leo-tinte); background:var(--leo-karte); font:inherit; font-weight:600; padding:0 12px; min-height:44px; field-sizing:content; }
  .kriterien select.aktiv { color:white; background:var(--leo-akzent); }
  .kriterien button:last-child { margin-left:auto; }
  .analog { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr)); gap:12px; }
  .analog article { display:flex; flex-direction:column; gap:8px; }
  .analog .knopf { margin-top:auto; }

  .kwrap { position: relative; min-width: 0; }
  .kwrap .neu-k { width: 100%; box-sizing: border-box; padding-right: 40px }
  .kfrage { position: absolute; top: 4px; right: 4px; }
  .arbeitsplatz {min-width:0}
  .seite { display: flex; flex-direction: column; gap: 16px; }
  .kopfzeile { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
  .kopfzeile h2 { margin: 0; }
  h2 { margin: 0 0 8px; font-size: 17px; }
  p { margin: 0 0 8px; }
  .z { gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--leo-linie-fein); align-items: baseline; }
  .art { flex: none; width: 96px; color: var(--leo-leise); }
  details { border-bottom: 1px solid var(--leo-linie-fein); padding: 8px 0; }
  summary { cursor: pointer; min-height: 32px; }
  .gruppe { margin-top: 12px; }
  .gname { display: block; font-size: var(--leo-text-s); color: var(--leo-leise); text-transform: uppercase; letter-spacing: .05em; font-weight: 650; margin-bottom: 6px; }
  .arten { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; }
  .art-k { display: flex; flex-direction: column; gap: 4px; text-align: left; font: inherit; color: inherit; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 12px 14px; min-height: 76px; cursor: pointer; }
  .art-k[aria-pressed='true'] { border-color: var(--leo-akzent); background: var(--leo-akzent-hell); }
  .art-k[aria-pressed='false'] b { color: var(--leo-leise); }
  .art-k .kopf { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .schalter { flex: none; width: 36px; height: 20px; border-radius: 999px; background: var(--leo-linie); position: relative; transition: background .2s; }
  .schalter::after { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: var(--leo-karte); transition: left .2s; }
  .art-k[aria-pressed='true'] .schalter { background: var(--leo-akzent); }
  .art-k[aria-pressed='true'] .schalter::after { left: 18px; }
  #neu { container-type:inline-size }
  .direkt { margin-top:14px; --ton:var(--leo-akzent) }
  .werkzeuge,.bereiche,.formate { display:grid; gap:10px; grid-template-columns:repeat(2,minmax(0,1fr)) }
  .werkzeuge { grid-template-columns:minmax(0,2fr) minmax(270px,1fr); margin-bottom:16px }
  .formatfinder { display:flex; position:relative; align-items:center }
  .formatfinder input { width:100%; min-width:0; height:100%; min-height:46px; padding-right:86px }
  .formatfinder span { position:absolute; right:14px; pointer-events:none }
  .bereiche { gap:16px; grid-template-columns:1fr }
  .bereich { padding:14px; border:1px solid var(--leo-linie); border-radius:var(--leo-r-l); background:color-mix(in srgb,var(--ton) 4%,var(--leo-karte)); container-type:inline-size }
  .bereich h3 { margin:0 0 12px; font-size:17px; line-height:1.3; border-inline-start:4px solid var(--ton); padding-inline-start:10px }
  .neu-k { display:flex; align-items:center; gap:10px; min-height:58px; min-width:0; text-align:left; font:inherit; font-size:15px; line-height:1.25; color:var(--leo-tinte); background:var(--leo-karte); border:1px solid var(--leo-linie); border-radius:var(--leo-r-m); padding:10px; cursor:pointer }
  .neu-k b { overflow-wrap:anywhere; hyphens:auto }
  .neu-k svg { flex:none; box-sizing:border-box; width:34px; height:34px; padding:6px; border-radius:var(--leo-r-m); background:color-mix(in srgb,var(--ton) 11%,var(--leo-karte)); color:color-mix(in srgb,var(--ton) 75%,var(--leo-tinte)) }
  .werkzeuge .neu-k { background:var(--leo-akzent-hell); border-color:var(--leo-akzent); font-size:16px }
  .neu-k:hover,.neu-k.treffer { border-color:var(--leo-akzent); background:var(--leo-akzent-hell) }
  .neu-k.treffer { box-shadow:inset 0 0 0 2px var(--leo-akzent) }
  .neu-k:focus-visible { outline:3px solid var(--leo-akzent); outline-offset:2px }
  @container (min-width:880px) { .bereiche { grid-template-columns:repeat(2,minmax(0,1fr)) } }
  @container (min-width:1800px) { .bereiche { grid-template-columns:repeat(3,minmax(0,1fr)) } }
  @container (min-width:680px) { .formate { grid-template-columns:repeat(3,minmax(0,1fr)) } }
  @container (max-width:510px) { .werkzeuge,.formate { grid-template-columns:1fr } }
  @container (min-width:380px) and (max-width:510px) { .formate { grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px } .neu-k { padding:7px; gap:6px; font-size:14px } }
  .typ { flex: none; font-size: 12px; font-weight: 700; padding: 3px 8px; border-radius: var(--leo-r-pill); background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .typ.folge { background: var(--leo-flaeche-leise); color: var(--leo-tinte); border: 1px solid var(--leo-linie); }
  details.zu > summary { list-style: none; cursor: pointer; min-height: 32px; display: flex; gap: 8px; align-items: baseline; }
  details.zu { padding: 12px 18px; }
  details.zu[open] > summary { margin-bottom: 8px; }
  details.zu h3 { font-size: 15px; margin: 12px 0 0; }
  .kacheln { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 10px; }
  .einstieghilfe { border-top: 1px solid var(--leo-linie); padding-top: 6px; margin-top: 4px; }
  .einstieghilfe p, .einstieghilfe ul { margin: 4px 0; }
  .kachel, .ekachel { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 12px 14px; display: flex; flex-direction: column; gap: 4px; background: var(--leo-karte); min-width: 0; }
  .kk { display: flex; gap: 8px; align-items: center; }
  .kk .typ { margin-right: 0; }
  .stern { margin-left: auto; flex: none; display: inline-grid; place-items: center; width: 44px; height: 44px; margin-block: -10px -10px; margin-right: -10px; border: 0; background: none; color: var(--leo-leise); border-radius: var(--leo-r-m); cursor: pointer; }
  .stern:hover { color: var(--leo-akzent); }
  .stern[aria-pressed='true'] { color: var(--leo-stern-text); }
  .stern:focus-visible { outline: 3px solid var(--leo-akzent); outline-offset: -2px; }
  .woerter { display: flex; flex-wrap: wrap; gap: 4px; }
  .wortchip { font: inherit; font-size: 12px; min-height: 24px; padding: 0 8px; border-radius: var(--leo-r-pill); border: 1px solid var(--leo-linie); background: var(--leo-flaeche-leise); color: var(--leo-tinte); cursor: pointer; overflow-wrap: anywhere; max-width: 100%; }
  .wortchip[aria-pressed='true'] { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .kt { overflow-wrap: anywhere; }
  .plan { color: var(--leo-akzent); font-weight: 600; }
  .kz { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; margin-top: 6px; }
  .stunden { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .typ.lesen { background: var(--leo-stern-hell); color: var(--leo-stern); }
  .topwahl { margin-top: 12px; gap: 6px; flex-wrap: wrap; }
  .chip[aria-pressed='true'] { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .wrap { flex-wrap: wrap; }
  .link { background: none; border: 0; padding: 4px 0; color: var(--leo-akzent); font-weight: 600; min-height: 32px; cursor: pointer; }
</style>
