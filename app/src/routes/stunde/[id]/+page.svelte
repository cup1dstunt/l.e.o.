<script lang="ts">
  import { geraeteKey } from '$lib/edition';
  import { klassenbuchText } from '$lib/klassenbuchtext';
  import { sichtschutz } from '$lib/sichtschutz.svelte';
  import { stoffDerStunde } from '$lib/klausurstoff';
  import { taetigkeitName, methodeName } from '$lib/planungshilfe';
  import { istAn } from '$lib/module';
  import { page } from '$app/state';
  import { app, speichern, zeige, neueId, materialOeffnen, undoVerlauf, rueckgaengig } from '$lib/speicher.svelte';
  import { schuelerVon, kurznameIn, namenIn, name, verspaetungenImMonat, verspaetungText, minuten, datumKurz, datumWt, mitarbeitTrend, PFEIL, jeSchuelerHeute } from '$lib/hilfen';
  import { STUFEN, bausteinStufe, bausteineVon } from '$lib/bausteine';
  import { druck } from '$lib/druck';
  import Smiley from '$lib/ui/Smiley.svelte';
  import KursKopf from '$lib/ui/KursKopf.svelte';
  import Torte from '$lib/ui/Torte.svelte';
  import { hatGeburtstag } from '$lib/geburtstag';
  import type { Stufe, Schueler } from '$lib/typen';
  import { onMount, tick, untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { stundeBestimmen, erfassbar, zeitstempel, stundenZahl, terminText, stundenAdresse, istTestKurs, testklasse } from '$lib/stundenzeit';
  import { rasterLage, planFuer, alleSitzplaene, gleicherRaum } from '$lib/sitzplan';
  import Werkzeuge from '$lib/ui/Werkzeuge.svelte';
  import Tafel from '$lib/ui/Tafel.svelte';
  import TafelbildKnopf from '$lib/ui/TafelbildKnopf.svelte';
  import MethodeKarte from '$lib/ui/MethodeKarte.svelte';
  import ExitKarte from '$lib/ui/ExitKarte.svelte';
  import MitmachenKarte from '$lib/ui/MitmachenKarte.svelte';
  import { angehaengt, elementArt } from '$lib/mitvorbereiten';
  import { artName, artenAn } from '$lib/mitmachen';
  import { ablaufLesen, phaseJetzt } from '$lib/ablauf';
  import { blockAm, schluesselAm, semesterPlan, aktuellesHalbjahr } from '$lib/semester';
  import { hatPlan, naechsterNach, nachruecken, restAufNaechste } from '$lib/planung';
  import MaterialListe from '$lib/ui/MaterialListe.svelte';
  import StundeStand from '$lib/ui/StundeStand.svelte';
  import { materialListe, zuletztGezeigt, alsGezeigt } from '$lib/material';
  import { standSetzen, letzteStunde, tageZwischen, seitText, LANGE_PAUSE, verlauf, vorschlaege as standVorschlaegeFuer, faelligeMerker, merkerDazu, merkerWeg, MERKER_VORSCHLAEGE } from '$lib/stand';
  import type { Merker } from '$lib/typen';
  import { radar, stilleText, haVon, haWeiter, haZaehler, haText, HA_SCHWELLE } from '$lib/unterricht';
  import { halbjahrRaum } from '$lib/hilfen';
  import { einzelDazu, einzelVon, einzelWeg, EINZEL_ARTEN } from '$lib/einzel';
  import { SKALA } from '$lib/rechnen';
  import { fehltSetzen as erfFehlt, daSetzen as erfDa, verspaetungSetzen as erfSpaet, bewerten as erfBewerten } from '$lib/erfassen';
  import { rundenStand, neuerStand } from '$lib/zufall';
  import type { Sitzplan } from '$lib/typen';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id)!);
  const liste = $derived(kurs ? schuelerVon(d, kurs) : []);
  const kurzname = $derived(kurznameIn(liste, d.einstellungen.kurzname)); // eindeutig bei gleichen Namen (B4)
  const vollname = $derived(namenIn(liste)); // Vor- und Nachname in Liste und Sitzplan (E127)
  // Welche Stunde ist das? (E126) Echte Klassen nur zu ihren festen Zeiten, die Teststunde läuft ab Start.
  let jetzt = $state(new Date());
  onMount(() => {
    const t = setInterval(() => (jetzt = new Date()), 20_000);
    return () => clearInterval(t);
  });
  const minJetzt = $derived(jetzt.getHours() * 60 + jetzt.getMinutes());
  const slot = $derived(kurs ? stundeBestimmen(d, kurs, jetzt, {
    datum: page.url.searchParams.get('datum'), beginn: page.url.searchParams.get('beginn'), test: page.url.searchParams.get('test')
  }) : undefined)!;
  // Alles, was hier erfasst wird, bekommt das Datum der Stunde (auch beim Nachtragen am Wochenende)
  const heute = $derived(slot.datum);
  const nachgetragen = $derived(slot.art === 'nachtrag' || slot.art === 'vorab');
  const istTest = $derived(istTestKurs(kurs));
  const MARKE = { live: 'Läuft', bald: 'Gleich', vorbei: 'Vorbei', nachtrag: 'Nachtrag', vorab: 'Vorab', test: 'Teststunde', keine: '' } as const;
  const anteil = $derived(Math.max(0, Math.min(1, (minJetzt - minuten(slot.beginn)) / Math.max(1, minuten(slot.ende) - minuten(slot.beginn)))));
  const zeitText = $derived(minJetzt < minuten(slot.beginn) ? `beginnt in ${minuten(slot.beginn) - minJetzt} min` : minJetzt < minuten(slot.ende) ? `noch ${minuten(slot.ende) - minJetzt} min` : 'vorbei');
  function teststunde() {
    const id = testklasse(d);
    speichern();
    goto(`/stunde/${id}?test=${Date.now()}`);
  }

  // Einträge dieser Stunde = heute in diesem Kurs
  const heuteEintraege = $derived(d.mitarbeit.filter((e) => e.kursId === kurs.id && e.zeit.slice(0, 10) === heute));
  // MS2: Je Schüler nachschlagen statt bei jedem Aufruf die ganzen Jahreslisten zu durchsuchen
  const letzteHeute = $derived(new Map(heuteEintraege.map((e) => [e.schuelerId, e])));
  const letzter = (sid: string) => letzteHeute.get(sid);
  const fehltHeute = $derived(jeSchuelerHeute(d.fehlzeiten, kurs.id, heute));
  const fehlt = (sid: string) => fehltHeute.get(sid);
  const anwesend = $derived(liste.filter((s) => !fehlt(s.id)));
  const ohneEintrag = $derived(anwesend.filter((s) => !letzter(s.id)).length);

  function bewerten(s: Schueler, stufe: Stufe) {
    const { e, vorher } = erfBewerten(d, kurs.id, s.id, heute, zeitstempel(slot), stufe);
    speichern();
    if (vorher !== undefined) zeige(`${kurzname(s)}: ${STUFEN[stufe - 1].name}`, () => { e.stufe = vorher; speichern(); });
    else zeige(`${kurzname(s)}: ${STUFEN[stufe - 1].name} gespeichert`, () => {
      const i = d.mitarbeit.findIndex((x) => x.id === e.id);
      if (i >= 0) d.mitarbeit.splice(i, 1);
      speichern();
    });
  }

  // Anwesenheit (E84): nur da / fehlt. Zweiter Klick auf „fehlt“ erfasst eine Verspätung.
  /** Verspätungen dieses Monats (mit heute), damit sie beim Bewerten sichtbar sind (E127). */
  const spaetMonat = (sid: string) => verspaetungenImMonat(d, kurs.id, sid, heute.slice(0, 7));
  const spaetHeute = $derived(jeSchuelerHeute(d.verspaetungen, kurs.id, heute));
  const zuSpaet = (sid: string) => spaetHeute.get(sid);
  const hhmm = (dt = new Date()) => `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  function fehltSetzen(s: Schueler) {
    erfFehlt(d, kurs.id, s.id, heute, stundenZahl(slot));
    speichern();
  }
  function daSetzen(s: Schueler) {
    erfDa(d, kurs.id, s.id, heute);
    speichern();
  }
  let verspaetung = $state<{ s: Schueler; zeit: string; zurueck?: boolean } | null>(null);
  /** Fokus ins neue Fenster, beim Schließen zurück an die Stelle davor (Q4-04). */
  function fokusAuf(el: HTMLElement) {
    const davor = document.activeElement as HTMLElement | null;
    el.focus();
    return { destroy() { if (davor && document.contains(davor)) davor.focus(); } };
  }
  /** Letzte Anwesenheitsänderung mit festem Platz zum Zurücknehmen, ohne dass das Layout springt (Q4-05). */
  let letzteAnw = $state<{ sid: string; text: string; rueck: () => void } | null>(null);
  function anwZurueck() {
    const a = letzteAnw;
    letzteAnw = null;
    a?.rueck();
  }
  /** Anwesenheit ändern mit Weg zurück (Hinweisleiste, Strg+Z, Pille): stellt auch eine Verspätung wieder her (Q4-05). */
  function anwAendern(s: Schueler, neu: 'da' | 'fehlt', meldung = true) {
    const warFehlt = !!fehlt(s.id);
    const spaet = zuSpaet(s.id);
    const alt = spaet ? { zeit: spaet.ankunft, min: spaet.minuten } : null;
    if (neu === 'fehlt' ? warFehlt : !warFehlt && !spaet) return;
    if (neu === 'fehlt') fehltSetzen(s); else daSetzen(s);
    const rueck = () => {
      if (warFehlt) fehltSetzen(s);
      else if (alt) { daSetzen(s); erfSpaet(d, kurs.id, s.id, heute, alt.zeit, alt.min); speichern(); }
      else daSetzen(s);
      letzteAnw = null;
    };
    const text = `${kurzname(s)} ${neu === 'fehlt' ? 'fehlt' : 'ist da'}`;
    letzteAnw = { sid: s.id, text, rueck };
    // Hinweise überleben einen Wechsel des Sichtschutzes.
    if (meldung) zeige(neu === 'fehlt' ? 'Anwesenheit geändert · nochmal tippen für Verspätung' : 'Anwesenheit geändert', rueck);
  }
  function anwesenheitKlick(s: Schueler) {
    if (fehlt(s.id)) verspaetung = { s, zeit: nachgetragen ? vorschlaege[0].zeit : hhmm() }; // zweiter Klick: Verspätung anbieten
    else if (zuSpaet(s.id)) verspaetung = { s, zeit: zuSpaet(s.id)!.ankunft };
    else {
      anwAendern(s, 'fehlt');
    }
  }
  // Zeitvorschläge (E84): jetzt oder Minuten nach Stundenbeginn, eigene Zeit über das Feld
  const vorschlaege = $derived([5, 10, 15, 20, 30].map((m) => {
    const t = minuten(slot.beginn) + m;
    return { m, zeit: `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` };
  }));
  // Sitzplan-Ansicht: Antippen erfasst Anwesenheit oder öffnet die mündlichen Leistungen
  // Module (module.ts): was aus ist, erscheint in der Stunde nicht; erfasst wird trotzdem nichts anders
  const muendlichAn = $derived(istAn(d.einstellungen, 'muendlich'));
  const sitzplanAn = $derived(istAn(d.einstellungen, 'sitzplan'));
  // Sitzordnung des Raums dieser Stunde (E146): Raum laut WebUntis-Stundenplan, sonst der übliche Raum der Klasse
  const raumDerStunde = $derived.by(() => {
    const tag = new Date(slot.datum + 'T12:00').getDay();
    return d.stundenplan.find((s) => s.kursId === kurs.id && s.tag === tag && s.beginn === slot.beginn)?.raum || kurs.raum;
  });
  let raumWahl = $state<string | null>(null); // von Hand gewählt, wenn die Klasse woanders sitzt
  const sitzplaene = $derived(alleSitzplaene(kurs));
  const sp = $derived(raumWahl !== null ? planFuer(kurs, raumWahl) : planFuer(kurs, raumDerStunde));
  const sitzLage = $derived(rasterLage(sp, { min: 46 }));
  const zufallAn = $derived(istAn(d.einstellungen, 'zufall'));
  const interaktivAn = $derived(istAn(d.einstellungen, 'interaktiv')); // Methodenhelfer und Exit-Ticket (P15, E167)
  // Sitzplan ist Standard (E175). Am Handy passt der Sitzplan nicht gut: dort Liste als Standard, eigene Wahl je Gerätegröße.
  let breite = $state(1280);
  const handy = $derived(breite < 720);
  const gewaehlteAnsicht = $derived(handy ? (d.einstellungen.liveAnsichtHandy ?? 'liste') : d.einstellungen.liveAnsicht);
  const ansicht = $derived(sitzplanAn ? gewaehlteAnsicht : 'liste');
  function ansichtWaehlen(a: 'liste' | 'sitzplan') {
    if (handy) d.einstellungen.liveAnsichtHandy = a; else d.einstellungen.liveAnsicht = a;
    speichern();
  }
  let sitzModus = $state<'anwesenheit' | 'mitarbeit' | 'hausaufgaben'>(page.url.searchParams.has('ha') && istAn(app.d?.einstellungen, 'hausaufgaben') ? 'hausaufgaben' : page.url.searchParams.has('mitarbeit') && istAn(app.d?.einstellungen, 'muendlich') ? 'mitarbeit' : 'anwesenheit');
  // Im Sitzplan öffnet Antippen die Schülerkarte (Anwesenheit, Smileys, Leistung, E175). Nur die Hausaufgabenkontrolle
  // tippt direkt; „Platz tauschen“ wartet auf den Zielplatz.
  function platzKlick(s: Schueler) {
    if (umsetzen) { umsetzenNach(sitzVon(s.id)); return; }
    if (sitzModus === 'hausaufgaben') haTippen(s);
    else oeffnen(s);
  }

  // ---- Sitzordnung nur für heute (E175): Tische bleiben, Schüler sitzen in dieser Stunde woanders ----
  const raumSchluessel = (p: Sitzplan) => p.raum ?? '';
  const heuteGilt = $derived(kurs.sitzHeute && kurs.sitzHeute.datum === heute && kurs.sitzHeute.raum === raumSchluessel(sp) ? kurs.sitzHeute : undefined);
  /** Belegung dieser Stunde: Plan, darüber die Änderungen von heute. Wer fehlt, sitzt nicht (Platz wird frei). */
  const belegungHeute = $derived.by(() => {
    const b: Record<number, string> = {};
    const platzVon = new Map<string, number>();
    for (const [i, sid] of Object.entries(sp.belegung)) if (sid) platzVon.set(sid, Number(i));
    if (heuteGilt) for (const [sid, i] of Object.entries(heuteGilt.platz)) platzVon.set(sid, i);
    for (const [sid, i] of platzVon) if (!fehlt(sid) && liste.some((x) => x.id === sid) && b[i] === undefined) b[i] = sid;
    return b;
  });
  const sitzVon = (sid: string) => { for (const [i, x] of Object.entries(belegungHeute)) if (x === sid) return Number(i); return -1; };
  const verschoben = (sid: string) => !!heuteGilt && heuteGilt.platz[sid] !== undefined && Object.entries(sp.belegung).find(([, x]) => x === sid)?.[0] !== String(heuteGilt.platz[sid]);
  let umsetzen = $state<Schueler | null>(null);
  /** Schüler auf einen Tisch setzen, nur für heute. Sitzt dort jemand, tauschen beide. */
  function setzenHeute(sid: string, ziel: number) {
    const von = sitzVon(sid);
    if (von === ziel) return;
    const alt = kurs.sitzHeute ? JSON.parse(JSON.stringify(kurs.sitzHeute)) : undefined;
    if (!heuteGilt) kurs.sitzHeute = { datum: heute, raum: raumSchluessel(sp), platz: {} };
    const p = kurs.sitzHeute!.platz;
    const dort = belegungHeute[ziel];
    p[sid] = ziel;
    if (dort && von >= 0) p[dort] = von;
    speichern();
    const s = liste.find((x) => x.id === sid);
    zeige(`${s ? kurzname(s) : ''} sitzt heute ${dort ? 'getauscht' : 'woanders'}`, () => { kurs.sitzHeute = alt; speichern(); });
  }
  function umsetzenNach(ziel: number) {
    if (!umsetzen || ziel < 0) { umsetzen = null; return; }
    setzenHeute(umsetzen.id, ziel);
    umsetzen = null;
  }
  function sitzordnungZurueck() {
    const alt = kurs.sitzHeute;
    kurs.sitzHeute = undefined;
    speichern();
    zeige('Sitzordnung wie im Plan', () => { kurs.sitzHeute = alt; speichern(); });
  }
  let ziehtId = $state<string | null>(null); // Ziehen mit der Maus (PC); am Tablet „Platz tauschen“ in der Schülerkarte
  // D14: Reihen ohne einen einzigen Schüler nehmen in der Live-Stunde keinen Platz weg. Beim Umsetzen und Ziehen
  // sind alle Reihen da (freie Plätze sind dann Ziele), „alle zeigen“ blendet sie auch so wieder ein.
  let alleReihen = $state(false);
  const leereReihen = $derived.by(() => {
    const alle = new Set<number>(), belegt = new Set<number>();
    sp.tische.forEach((t, i) => { const r = sitzLage.zelle(i).reihe; alle.add(r); if (t && (sp.belegung[i] || belegungHeute[i])) belegt.add(r); }); // nach Plan, damit Fehlende nichts verschieben
    const leer = [...alle].filter((r) => !belegt.has(r));
    return leer.length < alle.size ? new Set(leer) : new Set<number>();
  });
  const stauchen = $derived(!alleReihen && !umsetzen && !ziehtId && leereReihen.size > 0);
  const reihenVorlage = $derived.by(() => {
    if (!stauchen) return sitzLage.reihen;
    const spuren = sitzLage.reihen.match(/[^\s(]+\([^)]*\)|\S+/g) ?? [];
    // Spur r (1-basiert) ist die Reihe, Spur r+1 die Fuge dahinter; beide fallen weg
    return spuren.map((t, j) => (leereReihen.has(j + 1) || (j % 2 === 1 && leereReihen.has(j)) ? '0px' : t)).join(' ');
  });
  const nichtImRaum = $derived(liste.filter((s) => fehlt(s.id)));
  function verspaetungSpeichern() {
    if (!verspaetung) return;
    const { s, zeit } = verspaetung;
    const min = Math.max(0, minuten(zeit) - minuten(slot.beginn));
    erfSpaet(d, kurs.id, s.id, heute, zeit, min);
    letzteAnw = null;
    speichern();
    zeige('Verspätung gespeichert');
    verspaetungZu();
  }
  /** Verspätungsfenster schließen; kam es aus der Karte „Mündlich“, geht es dorthin zurück. */
  function verspaetungZu() {
    if (verspaetung?.zurueck) fenster = { s: verspaetung.s };
    verspaetung = null;
  }
  /** „verspätet …“ in der Karte „Mündlich“: öffnet dasselbe Fenster wie in der Live-Stunde (Zeitvorschlag oder eigene Zeit).
   *  Der Schüler wird vor dem Schließen der Karte übernommen, sonst ist er danach nicht mehr lesbar (Fehler bis 29.11.). */
  function verspaetungAusKarte(s: Schueler) {
    const v = zuSpaet(s.id);
    verspaetung = { s, zeit: v?.ankunft ?? (nachgetragen ? vorschlaege[0].zeit : hhmm()), zurueck: true };
    fenster = null;
  }

  // Fenster mit Textbausteinen und Kommentar
  let fenster = $state<{ s: Schueler } | null>(null);
  function oeffnen(s: Schueler, stufe?: Stufe) {
    if (stufe && !fehlt(s.id)) {
      const e = letzter(s.id);
      if (!e) bewerten(s, stufe);
      else if (e.stufe !== stufe) { e.stufe = stufe; speichern(); }
    }
    fenster = { s };
    leistungAuf = false;
  }
  const fensterEintrag = $derived(fenster ? letzter(fenster.s.id) : undefined);
  // Leistung eintragen (E175): landet in der Sammelspalte „Einzelleistungen“, keine neue Spalte je Eintrag
  let leistungAuf = $state(false);
  let leistungArt = $state(EINZEL_ARTEN[0]);
  let leistungEigene = $state('');
  const skala = $derived(SKALA[kurs.profil]);
  const fensterEinzel = $derived(fenster ? einzelVon(kurs, fenster.s.id) : []);
  function leistungSetzen(wert: number) {
    if (!fenster) return;
    const s = fenster.s;
    const art = leistungArt === 'eigene' ? leistungEigene.trim() || 'Einzelleistung' : leistungArt;
    const zurueck = einzelDazu(kurs, s.id, { id: neueId(), datum: heute, art, wert }, neueId());
    speichern();
    zeige(`${kurzname(s)}: ${art} ${wert} · im Notenbuch unter Einzelleistungen`, () => { zurueck(); speichern(); });
  }
  function leistungWeg(id: string) {
    if (!fenster) return;
    einzelWeg(kurs, fenster.s.id, id);
    speichern();
  }
  function fensterStufe(stufe: Stufe) {
    if (!fenster) return;
    const e = fensterEintrag;
    if (e) { e.stufe = stufe; speichern(); } else bewerten(fenster.s, stufe);
  }
  function baustein(t: string) {
    const e = fensterEintrag;
    if (!e) return;
    const i = e.bausteine.indexOf(t);
    if (i >= 0) e.bausteine.splice(i, 1); else e.bausteine.push(t);
    speichern();
  }
  const bausteine = $derived(bausteineVon(d.einstellungen)); // eigene Bausteine (E110)
  const bausteineSortiert = $derived(
    fensterEintrag ? [...bausteine].sort((a, b) => Math.abs(a.stufe - fensterEintrag.stufe) - Math.abs(b.stufe - fensterEintrag.stufe)) : bausteine
  );
  const chipArt = (t: string) => `s${bausteinStufe(t, bausteine) ?? 3}`; // eigene Farbe je Stufe (E131)
  /** Bausteine nach Smiley-Stufe gruppiert, die gewählte Stufe zuerst, dann die nächstliegenden (E131). */
  const bausteinGruppen = $derived.by(() => {
    const gruppen: { stufe: Stufe; liste: typeof bausteine }[] = [];
    for (const b of bausteineSortiert) {
      const g = gruppen.find((x) => x.stufe === b.stufe);
      if (g) g.liste.push(b); else gruppen.push({ stufe: b.stufe, liste: [b] });
    }
    return gruppen;
  });

  // Zufall und Gruppen (P5–P8, E109) als eigener Baustein
  let gewaehltId = $state<string | undefined>();
  const zufallName = $derived(gewaehltId ? d.schueler.find((s) => s.id === gewaehltId) : undefined);
  const gruppeVon = $derived.by(() => {
    const satz = kurs.gruppenAktiv ? kurs.gruppensaetze?.find((x) => x.id === kurs.gruppenAktiv) : undefined;
    const m = new Map<string, number>();
    satz?.gruppen.forEach((g, i) => g.forEach((id) => m.set(id, i + 1)));
    return m;
  });

  // Lernstoff (E70, E78): je Stunde ein Eintrag, die zweite Stunde am selben Tag hat ihren eigenen (E208)
  const sk = $derived(kurs ? schluesselAm(d, kurs, heute, slot.beginn) : heute);
  $effect.pre(() => {
    if (kurs && !kurs.lernstoff[sk]) kurs.lernstoff[sk] = { text: '', hausaufgabe: '' };
  });
  const lernstoff = $derived(kurs?.lernstoff[sk]);
  // Semesterplanung (E114): welcher Block der Reihe ist heute dran? Nur wenn das Modul an ist
  const planAn = $derived(istAn(d.einstellungen, 'planung'));
  const block = $derived(planAn ? blockAm(d, kurs, heute, heute, slot.beginn) : undefined);
  let mehrBlock = $state(false);
  // Dateiablage (V14): Material der Stunde, der Reihe und der Klasse; was zuletzt gezeigt wurde
  const ablageAn = $derived(istAn(d.einstellungen, 'ablage'));
  const material = $derived(ablageAn ? materialListe(d.material, kurs.id, sk, block?.reihe?.id) : []);
  const zuletzt = $derived(ablageAn ? zuletztGezeigt(d.material, kurs.id, sk) : null);
  async function wiederOeffnen(m: (typeof d.material)[number]) {
    if ((await materialOeffnen(m)) && alsGezeigt(m, sk)) speichern();
  }
  function blockMehr() {
    if (!block?.reihe) return;
    const r = kurs.reihen?.find((x) => x.id === block.reihe!.id);
    if (!r) return;
    r.bloecke += mehrBlock ? -1 : 1;
    mehrBlock = !mehrBlock;
    speichern();
    zeige(mehrBlock ? `${r.titel}: ein Block mehr, der Plan verschiebt sich` : 'zurückgenommen');
  }
  // Wo wir stehengeblieben sind (Modul „stand“, V18): oben der Stand der letzten Stunde, rechts der Stand für die nächste.
  // Der neue Stand wird beim Tippen gespeichert.
  const standAn = $derived(istAn(d.einstellungen, 'stand'));
  const vorher = $derived(standAn ? letzteStunde(kurs, sk) : undefined);
  const davor = $derived(vorher && tageZwischen(vorher.datum, heute) >= LANGE_PAUSE ? verlauf(kurs, ablageAn ? d.material : [], vorher.datum, 4).slice(1) : []);
  // Stand-Karte einklappbar (UI-Runde 01.12.): einmal gelesen, dann nur noch eine Zeile. Gilt je Klasse und Tag auf diesem Gerät.
  const merkerJetzt = $derived(standAn ? faelligeMerker(kurs, sk) : []);
  const merkerNeu = $derived((kurs?.merker ?? []).filter((m) => m.seit >= sk));
  let standText = $state('');
  let standFuer = '';
  $effect.pre(() => {
    if (kurs && standFuer !== kurs.id + sk) { standFuer = kurs.id + sk; standText = kurs.lernstoff[sk]?.stand ?? ''; }
  });
  let standFeld = $state<HTMLTextAreaElement>();
  const thema = $derived(lernstoff?.text?.trim() || block?.reihe?.titel || '');
  const standVorschlaege = $derived(standVorschlaegeFuer(thema));
  function standTippen() { standSetzen(kurs, sk, standText); speichern(); }
  function standVorschlag(v: { wert: string; offen: boolean }, feld = standFeld) {
    standText = v.wert;
    standTippen();
    if (v.offen && feld) { const f = feld; setTimeout(() => { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }); }
  }
  let merkerText = $state('');
  function merken(text = merkerText) {
    if (!merkerDazu(kurs, text, neueId(), sk)) return;
    if (text === merkerText) merkerText = '';
    speichern();
  }
  function abhaken(m: Merker, wort = 'erledigt') {
    const zurueck = merkerWeg(kurs, m.id);
    speichern();
    zeige(`„${m.text}“ ${wort}`, () => { zurueck?.(); speichern(); });
  }
  // Stunde beenden in einem Schritt (E164, ersetzt den Hinweis aus E153): Endet die Stunde, während die Seite offen ist,
  // oder tippt man „Stunde beenden“, klappt oben eine Karte auf: Stand, Hausaufgabe (Vorschlag aus der Planung), Tafelbild.
  // Die Abschlusskarte hält Änderungen lokal bis zur Bestätigung.
  let abschluss = $state(false);
  let abschlussEl = $state<HTMLElement>();
  let abschlussFeld = $state<HTMLTextAreaElement>();
  // Kommt ein neuer Stand vom anderen Gerät (Abgleich), das Feld nachführen, solange hier niemand darin tippt (E172).
  // Sonst würde der alte Text beim nächsten Tippen den neueren Stand überschreiben.
  $effect.pre(() => {
    const fern = kurs?.lernstoff[sk]?.stand ?? '';
    untrack(() => {
      const tippt = document.activeElement && (document.activeElement === standFeld || document.activeElement === abschlussFeld);
      if (!tippt && fern !== standText.trim()) standText = fern;
    });
  });
  let entwurf = $state({ ha: '', notiz: '', stand: '', bearbeiten: false, andere: false, namen: false, ab: -1, basis: '' });
  const sollZeigen = $derived(planAn && !!lernstoff && (hatPlan(lernstoff) || !!block?.reihe));
  const planBloecke = () => semesterPlan(d, kurs, aktuellesHalbjahr(d, heute), heute).bloecke;
  const naechster = $derived(abschluss && sollZeigen ? naechsterNach(planBloecke(), sk) : undefined);
  // Alte Abschlüsse ohne Momentaufnahme haben den Rest bereits verschoben.
  const vergeben = $derived(lernstoff?.phasenstand ? !!lernstoff.phasenstand.ziel :
    lernstoff?.geschafft === 'teil' || lernstoff?.geschafft === 'nein');
  const phasen = $derived(ablaufLesen(lernstoff?.ablauf));
  const rest = $derived(entwurf.ab >= 0 ? phasen.slice(entwurf.ab) : []);
  const vorschlag = $derived(entwurf.bearbeiten ? entwurf.stand : standText.trim() ||
    (rest.length ? `Weiter mit ${rest[0].titel}${thema ? ' (' + thema + ')' : ''}.` : ''));
  const basis = () => JSON.stringify([kurs.id, sk, lernstoff?.ablauf, lernstoff?.text, lernstoff?.stand, lernstoff?.hausaufgabe, lernstoff?.geschafft]);
  let haFuer = '';
  $effect.pre(() => {
    if (kurs && haFuer !== kurs.id + sk) { haFuer = kurs.id + sk; abschluss = false; }
  });
  async function beenden() {
    if (abschluss || !kurs) return;
    entwurf = { ha: lernstoff?.hausaufgabe ?? '', notiz: '', stand: standText, bearbeiten: false, andere: false, namen: false, ab: -1, basis: basis() };
    abschluss = true;
    await tick();
    abschlussEl?.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
  const kbText = $derived(klassenbuchText(abschluss && lernstoff ? { ...lernstoff, hausaufgabe: entwurf.ha, stand: vorschlag } : lernstoff, block?.reihe?.titel));
  async function klassenbuchKopieren() {
    try { await navigator.clipboard.writeText(kbText); zeige('Kopiert. In WebUntis beim Lehrstoff einfügen.'); }
    catch { zeige('Kopieren ging nicht.'); }
  }
  function abschlussFertig(uebernehmen: boolean) {
    if (!abschluss) return;
    if (basis() !== entwurf.basis) { zeige('Die Stunde wurde geändert. Bitte den Abschluss erneut öffnen.'); return; }
    const k = kurs, tag = sk, alt = standText, text = vorschlag;
    const vorherHA = lernstoff?.hausaufgabe, vorherStatus = lernstoff?.geschafft, vorherPhasen = lernstoff?.phasenstand;
    let rueck: (() => void) | undefined;
    if (sollZeigen && lernstoff && !vergeben && entwurf.ab !== -1) {
      if (uebernehmen && entwurf.ab === 0) {
        const r = nachruecken(k, planBloecke(), tag, d.material, true);
        if (!r.ok) { zeige(r.grund); return; }
        rueck = r.zurueck;
      } else if (uebernehmen && rest.length && naechster) {
        const r = restAufNaechste(k, tag, naechster.schluessel, entwurf.ab);
        if (!r) return;
        rueck = r.zurueck;
      }
      const ab = entwurf.ab === -2 ? phasen.length : entwurf.ab;
      lernstoff.geschafft = entwurf.ab === -2 ? 'ja' : ab === 0 ? 'nein' : 'teil';
      lernstoff.phasenstand = {
        erledigt: phasen.slice(0, ab).map(p => p.titel), offen: rest.map(p => p.titel),
        ziel: rueck ? naechster?.schluessel : undefined
      };
    }
    if (lernstoff) lernstoff.hausaufgabe = entwurf.ha;
    if (standAn) { standText = text; standSetzen(k, tag, text); }
    const mitStand = standAn;
    const merker = mitStand && merkerDazu(k, entwurf.notiz, neueId(), tag);
    abschluss = false;
    speichern();
    zeige(rueck ? 'Gespeichert · in die nächste Stunde übernommen' : 'Gespeichert', () => {
      rueck?.();
      const l = k.lernstoff[tag];
      if (l && vorherHA !== undefined) {
        l.hausaufgabe = vorherHA;
        l.geschafft = vorherStatus;
        l.phasenstand = vorherPhasen;
      }
      if (merker) merkerWeg(k, merker.id);
      if (mitStand) { standSetzen(k, tag, alt); if (k === kurs && tag === sk) standText = alt; }
      speichern();
    });
  }
  let endeGemeldet = '';
  $effect(() => {
    const schluessel = `${kurs?.id}|${slot.datum}|${slot.beginn}`;
    if (slot.art !== 'vorbei' || endeGemeldet === schluessel) return;
    if (minJetzt - minuten(slot.ende) > 10) { endeGemeldet = schluessel; return; } // Seite erst später geöffnet: nichts melden
    endeGemeldet = schluessel;
    untrack(() => void beenden());
  });

  // Tafel-Ansicht (E164): eigener Knopf oben, auch ohne Modul „Zufall und Gruppen“ (dann nur Aufgabe, Timer, Klausur-Uhr)
  // ?tafel=1 (Navigation „Tafel“ bei laufender Stunde, E171): gleich mit der Tafel-Ansicht öffnen
  let tafel = $state<boolean | { i: number; rest: number } | 'methode' | 'exit' | 'mitmachen' | 'timer'>(page.url.searchParams.has('tafel'));
  // Stundenablauf (E164): nur wenn in der Planung Schritte mit Minuten stehen. Die Phasen laufen ab Stundenbeginn mit;
  // Antippen einer Phase heißt „hier sind wir jetzt“ und verschiebt den Rest. Gemerkt nur für diese Sitzung.
  let ablaufNeu = $state<{ ab: number; beginn: number } | null>(null);
  let ablaufFuer = '';
  const ablaufSchluessel = () => `leo-ablauf:${kurs?.id}:${heute}:${slot.beginn}`;
  $effect.pre(() => {
    const k = ablaufSchluessel();
    if (ablaufFuer === k) return;
    ablaufFuer = k;
    try { const t = sessionStorage.getItem(geraeteKey(k)); ablaufNeu = t ? JSON.parse(t) : null; } catch { ablaufNeu = null; }
  });
  const minGenau = $derived(jetzt.getHours() * 60 + jetzt.getMinutes() + jetzt.getSeconds() / 60);
  const phaseNun = $derived(phasen.length ? phaseJetzt(phasen, ablaufNeu?.beginn ?? minuten(slot.beginn), minGenau, ablaufNeu?.ab ?? 0) : undefined);
  function phaseHier(i: number) {
    jetzt = new Date();
    ablaufNeu = { ab: i, beginn: minGenau };
    try { sessionStorage.setItem(geraeteKey(ablaufSchluessel()), JSON.stringify(ablaufNeu)); } catch { /* ohne Merken */ }
    zeige(`${phasen[i].titel} läuft ab jetzt`);
  }
  function phaseAnTafel() {
    if (!phaseNun) return;
    tafel = { i: phaseNun.i, rest: phaseNun.vorbei || minGenau < (ablaufNeu?.beginn ?? minuten(slot.beginn)) ? phasen[phaseNun.i].min : phaseNun.rest };
  }

  // Aufmerksamkeitsradar (P7, E155): wer seit drei Stunden weder bewertet noch aufgerufen wurde, nur Anwesende
  const radarAn = $derived(istAn(d.einstellungen, 'radar'));
  const stille = $derived(radarAn && erfassbar(slot) ? radar(d, kurs, anwesend.map((s) => s.id), heute) : []);
  const stillVon = $derived(new Map(stille.map((x) => [x.sid, x])));
  function stilleAntippen(s: Schueler) {
    if (muendlichAn) oeffnen(s);
    else gewaehltId = s.id;
  }

  // Hausaufgabenkontrolle (P8, E155): durch die Reihen gehen, nur Ausnahmen antippen (fehlt → unvollständig → gemacht)
  const haAn = $derived(istAn(d.einstellungen, 'hausaufgaben'));
  const haRaum = $derived(halbjahrRaum(d, heute));
  const ha = (sid: string) => haVon(kurs, heute, sid);
  const haZahl = (sid: string) => haZaehler(kurs, sid, haRaum.von, haRaum.bis);
  const haHeute = $derived({ fehlt: liste.filter((s) => ha(s.id) === 'fehlt').length, teils: liste.filter((s) => ha(s.id) === 'teils').length });
  const HA_TEXT = { fehlt: 'ohne HA', teils: 'HA unvollst.' } as const;
  function haTippen(s: Schueler) {
    if (fehlt(s.id)) { zeige(`${kurzname(s)} fehlt heute`); return; }
    const neu = haWeiter(kurs, heute, s.id);
    speichern();
    const z = haZahl(s.id);
    const oft = neu === 'fehlt' && z.fehlt >= HA_SCHWELLE ? ` · schon ${z.fehlt}× in diesem Halbjahr` : '';
    zeige(`${kurzname(s)}: ${neu === 'fehlt' ? 'Hausaufgabe fehlt' : neu === 'teils' ? 'Hausaufgabe unvollständig' : 'Hausaufgabe gemacht'}${oft}`);
  }
  function haUmschalten() { sitzModus = sitzModus === 'hausaufgaben' ? 'anwesenheit' : 'hausaufgaben'; }

  let nurMitarbeit = $state(page.url.searchParams.has('mitarbeit') && istAn(app.d?.einstellungen, 'muendlich'));
  let nurOhne = $state(false);
  // „Noch nicht bewertet“ (E182): klappt eine Liste der Anwesenden ohne mündliche Bewertung auf, Antippen öffnet deren Karte.
  // Kein Dialog: Tipp daneben oder Escape schließt. Der Filter „nur diese zeigen“ bleibt für die Alphabet-Ansicht erhalten.
  let ohneOffen = $state(false);
  let ohneRahmen = $state<HTMLElement>();
  const ohneListe = $derived(anwesend.filter((s) => !letzter(s.id)));
  // Die Knopfleiste im Kopf schneidet ab (seitlich wischbar), daher schwebt die Liste fest an der Position des Knopfs.
  let ohnePos = $state({ top: 0, right: 0 });
  function ohneUmschalten(ev: MouseEvent) {
    ev.stopPropagation();
    const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    ohnePos = { top: r.bottom + 6, right: Math.max(12, innerWidth - r.right) };
    ohneOffen = !ohneOffen;
  }
  function ohneAussen(ev: PointerEvent) { if (ohneOffen && ohneRahmen && !ohneRahmen.contains(ev.target as Node)) ohneOffen = false; }
  function ohneWaehlen(s: Schueler) { ohneOffen = false; oeffnen(s); }
  const werkzeugeDa = $derived(zufallAn && !nurMitarbeit); // sonst zeigt die Seite die Tafel-Ansicht selbst

  // ---- Werkzeuge als Kacheln (E175) ----
  // Full HD: Spalte rechts; iPad und Handy: Band unter der Klasse. Ein Werkzeug öffnet schwebend über der Seite,
  // Antippen daneben schließt es. Die Werkzeuge bleiben im Hintergrund geladen (Zufall, Mitmachen laufen weiter).
  type WerkzeugId = 'zufall' | 'gruppen' | 'timer' | 'mitmachen' | 'methode' | 'tafel' | 'exit' | 'naechste' | 'material' | 'lernstoff';
  let werkzeug = $state<WerkzeugId | null>(page.url.searchParams.has('material') && istAn(d.einstellungen, 'ablage') ? 'material' : null);
  const kurzVor = $derived(erfassbar(slot) && (slot.art === 'live' || slot.art === 'test') && minuten(slot.ende) - minJetzt <= 10 && minuten(slot.ende) > minJetzt);
  const zufallStand = $derived(rundenStand(kurs.zufall ?? neuerStand(true), anwesend.map((s) => s.id)));
  // Kachel Mitmachen (E177): läuft eine Runde, zeigt sie Art und Antworten; sonst die eingeschalteten Arten
  const mitRaumLaeuft = $derived(lernstoff?.mitmachen && !lernstoff.mitmachen.beendet ? lernstoff.mitmachen : undefined);
  const mitStatus = $derived.by(() => {
    const f = mitRaumLaeuft?.fragen.at(-1);
    if (f) return `${artName(f.art)} · ${f.antworten.length} Antwort${f.antworten.length === 1 ? '' : 'en'}`;
    if (mitRaumLaeuft) return 'läuft';
    const vb = (lernstoff?.runden?.length ?? 0) + (lernstoff?.fragen?.length ?? 0);
    if (vb) return `${vb} vorbereitet`;
    const a = artenAn(app.d?.einstellungen.mitArten);
    return a.length <= 2 ? a.map((x) => x.name).join(', ') : `${a.slice(0, 2).map((x) => x.name).join(', ')} …`;
  });
  // „Für diese Stunde vorbereitet“ (P29, E229): ein Tipp startet das Element und zeigt den QR-Code an der Tafel
  const vorbereitet = $derived(interaktivAn && lernstoff ? angehaengt(app.d!.einstellungen, lernstoff, sk) : []);
  const phaseName = $derived(phaseNun && !phaseNun.vorbei ? phasen[phaseNun.i]?.titel : undefined);
  let mitStart = $state<string | null>(null);
  function vorbereitetStarten(id: string) { mitStart = id; werkzeug = 'mitmachen'; }
  const werkzeugGruppen = $derived.by(() => {
    const k = (id: WerkzeugId, name: string, status: string, laeuft = false) => ({ id, name, status, laeuft });
    const jetzt = [
      ...(zufallAn ? [k('zufall', 'Zufall', zufallName ? kurzname(zufallName) : `${zufallStand.dran} von ${zufallStand.von} dran`, !!zufallName), k('gruppen', 'Gruppen', kurs.gruppenAktiv ? 'im Sitzplan' : 'bilden', !!kurs.gruppenAktiv)] : []),
      k('timer', 'Timer', 'an der Tafel'),
      ...(interaktivAn && lernstoff ? [k('mitmachen', 'Mitmachen', mitStatus, !!mitRaumLaeuft), k('methode', 'Methode', 'Puzzle, Placemat …')] : []),
      k('tafel', 'Tafel', 'Ansicht für die Klasse')
    ];
    const schluss = [
      ...(interaktivAn && lernstoff ? [k('exit', 'Exit-Ticket', 'anonym, per QR-Code')] : []),
      ...(standAn ? [k('naechste', 'Nächste Stunde', standText.trim() ? 'Stand eingetragen' : 'Stand, Merker')] : [])
    ];
    const bereit = [
      ...(ablageAn ? [k('material', 'Material', material.length ? `${material.length} bereit` : 'nichts bereit')] : []),
      ...(lernstoff ? [k('lernstoff', 'Lernstoff', lernstoff.text.trim() ? 'eingetragen' : 'Inhalt, Hausaufgabe')] : [])
    ];
    return [{ titel: 'Jetzt im Unterricht', liste: jetzt }, { titel: 'Zum Schluss', liste: schluss, schluss: true }, { titel: 'Vorbereitet', liste: bereit }].filter((g) => g.liste.length);
  });
  // Symbole der Kacheln (eigene Linien, 24er Raster, Strichstärke wie die Navigation)
  const ICON: Record<WerkzeugId, string> = {
    zufall: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.1"/><circle cx="15" cy="15" r="1.1"/><circle cx="15" cy="9" r="1.1"/><circle cx="9" cy="15" r="1.1"/>',
    gruppen: '<circle cx="8" cy="9" r="3"/><circle cx="16.5" cy="9" r="3"/><path d="M2.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M11.5 19c.8-3 2.8-4.5 5-4.5s4.2 1.5 5 4.5"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 13V9M10 2h4M18.5 6.5l1.5-1.5"/>',
    mitmachen: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M10 6.5h4M2.5 9a6 6 0 0 0 0 6M21.5 9a6 6 0 0 1 0 6"/>',
    methode: '<path d="M5 5h5a2 2 0 1 1 4 0h5v5a2 2 0 1 0 0 4v5h-5a2 2 0 1 0-4 0H5v-5a2 2 0 1 1 0-4z"/>',
    tafel: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4M7 8h6M7 11h9"/>',
    exit: '<path d="M4 7a2 2 0 0 0 2-2h12a2 2 0 0 0 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 0-2 2H6a2 2 0 0 0-2-2v-3a2 2 0 0 0 0-4z"/><path d="M9 12h6"/>',
    naechste: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    material: '<path d="M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L9.7 17.2a1.7 1.7 0 0 1-2.4-2.4L15 7"/>',
    lernstoff: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'
  };
  // D4 (E194): am Handy zeigt „›“ rechts, dass sich die Werkzeugleiste noch weiter wischen lässt
  let werkLeiste = $state<HTMLElement>();
  let werkMehr = $state(false);
  $effect(() => {
    const el = werkLeiste;
    if (!el) return;
    const pruefen = () => (werkMehr = el.scrollWidth - el.scrollLeft - el.clientWidth > 4);
    pruefen();
    const ro = new ResizeObserver(pruefen);
    ro.observe(el);
    el.addEventListener('scroll', pruefen, { passive: true });
    return () => { ro.disconnect(); el.removeEventListener('scroll', pruefen); };
  });
  const WERKZEUG_TITEL: Record<WerkzeugId, string> = { zufall: 'Zufall', gruppen: 'Gruppen', timer: 'Timer', mitmachen: 'Mitmachen', methode: 'Methode', tafel: 'Tafel', exit: 'Exit-Ticket', naechste: 'Für die nächste Stunde', material: 'Material', lernstoff: 'Lernstoff' };
  function werkzeugAuf(id: WerkzeugId) {
    if (id === 'timer') { werkzeug = null; tafel = 'timer'; return; }
    if (id === 'tafel') { werkzeug = null; tafel = true; return; }
    werkzeug = werkzeug === id ? null : id;
  }
  // Escape schließt Werkzeug, Schülerkarte und Platztausch (Klick daneben ebenso, E175)
  function taste(ev: KeyboardEvent) {
    if (ev.key !== 'Escape') return;
    if (verspaetung) { verspaetungZu(); ev.preventDefault(); return; } // Fenster zu, nichts gespeichert (Q4-04)
    if (ohneOffen) ohneOffen = false;
    else if (umsetzen) umsetzen = null;
    else if (werkzeug) werkzeug = null;
  }

</script>

<svelte:head><title>{kurs?.name} · Stunde</title></svelte:head>
<svelte:window bind:innerWidth={breite} onkeydown={taste} onpointerdown={ohneAussen} />

{#if kurs}
  <KursKopf {kurs} aktiv="stunde" zurueck={page.url.searchParams.get('von') === 'plan' ? { href: `/stundenplan?tag=${page.url.searchParams.get('datum') ?? ''}`, text: 'Stundenplan' } : undefined} info="{slot.art === 'keine' ? 'Heute keine Stunde' : slot.art === 'test' ? 'Teststunde' : nachgetragen ? 'Nachtrag' : slot.art === 'vorbei' ? 'Nachtragen' : 'Live-Stunde'} · Raum {kurs.raum} · {anwesend.length} von {liste.length} da">
    {#snippet rechts()}
      {#if undoVerlauf.n}
        <button class="pille" onclick={rueckgaengig} title="Rückgängig (Strg+Z): {undoVerlauf.text}">↶ Rückgängig{#if undoVerlauf.n > 1} <span class="klein leise">({undoVerlauf.n})</span>{/if}</button>
      {/if}
      {#if erfassbar(slot)}
      {#if sitzplanAn}
      <div class="umschalter bleibt" role="group" aria-label="Ansicht">
        <button aria-pressed={gewaehlteAnsicht === 'sitzplan'} onclick={() => ansichtWaehlen('sitzplan')}>Sitzplan</button>
        <button aria-pressed={gewaehlteAnsicht === 'liste'} onclick={() => ansichtWaehlen('liste')} title="Alphabetische Liste">A–Z</button>
      </div>
      {/if}
      {#if haAn}
      <!-- D14: ein Schalter sagt, wofür ein Tipp gerade zählt (am Handy hinter „⋯“) -->
      <div class="modus" role="group" aria-label="Antippen für">
        <span class="modustitel">Antippen für</span>
        <button aria-pressed={sitzModus !== 'hausaufgaben'} onclick={() => (sitzModus = 'anwesenheit')}>Anwesenheit{#if muendlichAn}<span class="und">&nbsp;und Mündlich</span>{/if}</button>
        <button aria-pressed={sitzModus === 'hausaufgaben'} onclick={() => (sitzModus = 'hausaufgaben')} title="Hausaufgaben kontrollieren: nur antippen, wer sie nicht hat">Hausaufgaben</button>
      </div>
      {/if}
      {#if muendlichAn}
      <div class="ohne bleibt" bind:this={ohneRahmen}>
        <button class="pille" aria-expanded={ohneOffen} aria-haspopup="true" aria-label="Noch nicht bewertet: {ohneEintrag}" onclick={ohneUmschalten}><span class="lang">Noch nicht bewertet</span><span class="kurz">Unbewertet</span> <b>{ohneEintrag}</b> <span class="lang" aria-hidden="true">▾</span></button>
        {#if ohneOffen}
          <div class="ohneliste" role="menu" aria-label="Noch nicht bewertet" style:top="{ohnePos.top}px" style:right="{ohnePos.right}px">
            {#each ohneListe as s (s.id)}
              <button role="menuitem" onclick={(ev) => { ev.stopPropagation(); ohneWaehlen(s); }}>{vollname(s)}</button>
            {:else}
              <p class="klein leise">Alle Anwesenden sind heute bewertet.</p>
            {/each}
            {#if ohneListe.length && ansicht === 'liste'}
              <label class="zeile klein ohnefilter"><input type="checkbox" bind:checked={nurOhne} /> nur diese in der Liste zeigen</label>
            {/if}
          </div>
        {/if}
      </div>
      <button class="pille nurm" aria-pressed={nurMitarbeit} onclick={() => (nurMitarbeit = !nurMitarbeit)}>Nur mündlich</button>
      {/if}
      {/if}
    {/snippet}
  </KursKopf>

  <div class="seite">
    {#if !erfassbar(slot)}
      <section class="karte keine">
        <h2>Heute keine Stunde in {kurs.klasse}</h2>
        <p class="leise">Stunden laufen zu ihren festen Zeiten laut Stundenplan. So landet alles, was du erfasst, am richtigen Tag.</p>
        <div class="zeile wrap">
          {#if slot.letzte}<a class="knopf haupt" href={stundenAdresse(kurs.id, slot.letzte)}>Letzte Stunde nachtragen · {terminText(slot.letzte)}</a>{/if}
          {#if slot.naechste}<a class="knopf" href={stundenAdresse(kurs.id, slot.naechste)}>Nächste Stunde · {terminText(slot.naechste)}</a>{/if}
          <button class="knopf leise" onclick={teststunde}>Teststunde starten</button>
        </div>
        {#if !slot.letzte && !slot.naechste}<p class="klein leise">Für diese Klasse steht nichts im Stundenplan. Unter <a href="/mehr/anmeldungen">Mehr › WebUntis und IServ</a> abgleichen.</p>{/if}
        <p class="klein leise">Die Teststunde läuft in einer Testklasse mit erfundenen Namen, die Zeit läuft ab dem Start. Deine echten Klassen bleiben unberührt.</p>
      </section>
    {:else}
    <!-- Die Kachel füllt sich mit der Zeit (statt eigenem Balken), die Uhrzeit steht nur einmal da -->
    <div class="balken karte" class:test={slot.art === 'test'} class:nachtrag={nachgetragen}>
      <!-- EF8: Fortschritt auf der Füllung, nicht auf der Kachel mit Knöpfen -->
      {#if slot.balken}<div class="fuellung" class:voll={anteil >= 1} style:width="{anteil * 100}%" role="progressbar" aria-label="Verlauf der Stunde" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(anteil * 100)}></div>{/if}
      <div class="zeile wrap inhalt">
        <span class="marke" class:test={slot.art === 'test'}>{MARKE[slot.art]}</span>
        {#if slot.balken && zeitText !== 'vorbei'}<b class="zahl rest">{zeitText}</b>{/if}
        <span class="zahl" class:klein={slot.balken} class:leise={slot.balken}>{nachgetragen ? terminText(slot) : `${slot.beginn}–${slot.ende}`}</span>
        {#if slot.ausfall}<span class="klein leise">fällt laut WebUntis aus</span>
        {:else if nachgetragen}<span class="klein leise">wird für diesen Tag gespeichert</span>
        {:else if slot.art === 'test'}<span class="klein leise">erfundene Namen</span>{/if}
        <span class="raum"></span>
        {#if slot.art === 'test'}<button class="pille" onclick={teststunde}>Neu starten</button>
        {:else if istTest}<button class="pille" onclick={teststunde}>Als Teststunde starten</button>{/if}
        <button class="pille" onclick={() => (tafel = true)} title="Große Ansicht für die Klasse: Aufgabe, Timer, Zufall, Gruppen. Ohne Noten und Notizen.">Tafel-Ansicht</button>
        <button class={slot.art === 'live' || slot.art === 'vorbei' ? 'knopf haupt beenden' : 'pille'} aria-pressed={abschluss} onclick={() => (abschluss ? (abschluss = false) : beenden())}>{slot.art === 'vorbei' ? 'Stand speichern' : 'Stunde beenden'}</button>
      </div>
    </div>
    {#if phasen.length && !nachgetragen}
      <div class="ablauf" role="group" aria-label="Ablauf der Stunde">
        <div class="phasen">
          {#each phasen as p, i}
            {@const an = phaseNun?.i === i && !phaseNun.vorbei}
            <button class="phase" class:an class:fertig={!!phaseNun && (i < phaseNun.i || phaseNun.vorbei)} style:flex-grow={p.min} onclick={() => phaseHier(i)} title="Hier sind wir: „{p.titel}“ beginnt jetzt">
              {#if an}<span class="pfuell" style:width="{Math.min(100, (phaseNun!.seit / p.min) * 100)}%"></span>{/if}
              <span class="ptitel">{p.titel}</span>
              <span class="pmin zahl">{an ? `noch ${Math.max(1, Math.ceil(phaseNun!.rest))}′` : `${p.min}′`}</span>
            </button>
          {/each}
        </div>
        <button class="pille" onclick={phaseAnTafel} title="Phase mit Timer groß an die Tafel">An die Tafel</button>
      </div>
    {/if}
    {#if abschluss}
        {@const verschieben = sollZeigen && !vergeben && (entwurf.ab === 0 || rest.length > 0)}
      <section class="karte abschluss" bind:this={abschlussEl} aria-label="Stunde beenden">
        <div class="zeile wrap">
          <h2 class="raum">{slot.art === 'vorbei' ? 'Stand speichern' : 'Stunde beenden'}</h2>
          {#if muendlichAn && ohneEintrag && d.einstellungen.stundenendeHinweis}
            <button class="knopf leise" aria-expanded={entwurf.namen} onclick={() => entwurf.namen = !entwurf.namen}>{ohneEintrag} ohne mündliche Bewertung {entwurf.namen ? '▾' : '▸'}</button>
          {/if}
        </div>
        {#if entwurf.namen && muendlichAn && d.einstellungen.stundenendeHinweis}
          <div class="ohnechips">{#each ohneListe as s (s.id)}<button class="chip" onclick={() => oeffnen(s)}>{kurzname(s)}</button>{/each}</div>
        {/if}
        {#if sollZeigen && !vergeben}
          <div class="feld soll">
            <span>Ab wo geht es nächstes Mal weiter? {#if phasen.length}<small class="leise">Erste offene Phase antippen</small>{/if}</span>
            <div class="wahl">
              {#each phasen as p, i}
                {@const offen = entwurf.ab >= 0 && i >= entwurf.ab}
                <button class="chip" aria-pressed={offen} onclick={() => entwurf.ab = i}>
                  {entwurf.ab !== -1 && !offen ? '✓ ' : ''}{p.titel} <small>{p.min}′{offen ? ' · offen' : ''}</small>
                </button>
              {/each}
            </div>
            <div class="vorschlag">
              <button class="chip" aria-pressed={entwurf.ab === -2} onclick={() => entwurf.ab = -2}>Alles geschafft</button>
              {#if !phasen.length}<button class="chip" aria-pressed={entwurf.ab === 1} onclick={() => entwurf.ab = 1}>Teilweise</button>{/if}
              <button class="chip" aria-pressed={entwurf.ab === 0} onclick={() => entwurf.ab = 0}>Nichts davon</button>
            </div>
          </div>
        {/if}
        <div class="uebernahme">
          {#if verschieben}
            {#if naechster}
              <b>Kommt in die nächste Stunde · {datumWt(naechster.datum)} · {naechster.beginn}</b>
              <div>{entwurf.ab === 0 ? 'Ganze Planung nachrücken' : rest.map(p => p.titel + ' ' + p.min + '′').join(', ') + ' · ganz an den Anfang'}</div>
            {:else}Kein weiterer Unterrichtsblock im Halbjahr.{/if}
          {/if}
          {#if standAn}
            {#if entwurf.bearbeiten}
              <textarea rows="2" bind:this={abschlussFeld} bind:value={entwurf.stand} aria-label="Wo sind wir stehengeblieben?"></textarea>
            {:else}
              <div>Stand: {vorschlag || 'Noch kein Eintrag'} <button class="link" onclick={async () => { entwurf.stand = vorschlag; entwurf.bearbeiten = true; await tick(); abschlussFeld?.focus(); }}>ändern</button></div>
            {/if}
          {/if}
        </div>
        <div class="abraster">
          {#if lernstoff}
            <div class="feld">
              <span>Hausaufgabe</span>
              <div class="vorschlag">
                {#if lernstoff.hausaufgabe}<button class="chip" aria-pressed={!entwurf.andere && entwurf.ha === lernstoff.hausaufgabe} onclick={() => { entwurf.ha = lernstoff?.hausaufgabe ?? ''; entwurf.andere = false; }}>{lernstoff.hausaufgabe}</button>{/if}
                <button class="chip" aria-pressed={!entwurf.ha && !entwurf.andere} onclick={() => { entwurf.ha = ''; entwurf.andere = false; }}>Keine</button>
                <button class="chip" aria-pressed={entwurf.andere} onclick={() => entwurf.andere = true}>Andere</button>
              </div>
              {#if entwurf.andere}<input class="eingabe" bind:value={entwurf.ha} aria-label="Hausaufgabe" />{/if}
            </div>
          {/if}
          {#if standAn}<label class="feld"><span>Notiz <small class="leise">freiwillig, auch per Diktat der Tastatur</small></span><input class="eingabe" bind:value={entwurf.notiz} placeholder="z. B. Kopien für Mediation fehlen" /></label>{/if}
        </div>
        <div class="zeile wrap abende">
          {#if verschieben && naechster}<button class="knopf haupt" onclick={() => abschlussFertig(true)}>Übernehmen und fertig</button>{/if}
          <button class="knopf" class:haupt={!verschieben || !naechster} onclick={() => abschlussFertig(false)}>{verschieben ? 'Ohne Übernahme fertig' : 'Fertig'}</button>
          {#if ablageAn}<TafelbildKnopf {kurs} datum={sk} />{/if}
          {#if kbText}<button class="knopf leise" onclick={klassenbuchKopieren}>Fürs Klassenbuch kopieren</button>{/if}
        </div>
      </section>
    {/if}
    <StundeStand haKontrolle={haAn ? () => sitzModus = 'hausaufgaben' : undefined} materialZahl={ablageAn ? material.length : 0} zeigMaterial={() => werkzeugAuf('material')} {kurs} {sk} {heute} {standAn} {vorher} {davor} {merkerJetzt} {block} {lernstoff} {zuletzt} onabhaken={abhaken} onwiederoeffnen={wiederOeffnen} />

    {#if sitzModus === 'hausaufgaben'}
      <div class="haleiste">
        <div class="raum">
          <b>Hausaufgaben kontrollieren</b>
          <span class="klein">{vorher?.hausaufgabe ? `Bis heute: ${vorher.hausaufgabe}` : 'Keine Hausaufgabe eingetragen, kontrollieren geht trotzdem.'}</span>
          <span class="klein leise">Alle zählen als gemacht. Antippen: fehlt · nochmal: unvollständig · nochmal: gemacht.</span>
        </div>
        <span class="klein zahl">{haHeute.fehlt} ohne · {haHeute.teils} unvollständig</span>
        <button class="knopf haupt" onclick={() => (sitzModus = 'anwesenheit')}>Fertig</button>
      </div>
    {:else if stille.length}
      <div class="radar" role="group" aria-label="Länger nicht dran">
        <span class="klein"><b>Länger nicht dran</b> <span class="leise">seit mindestens 3 Stunden und 2 Wochen weder bewertet noch aufgerufen</span></span>
        <div class="radarchips">
          {#each stille.slice(0, 8) as x (x.sid)}
            {@const s = liste.find((y) => y.id === x.sid)}
            {#if s}<button class="chip" class:gewaehlt={zufallName?.id === s.id} onclick={() => stilleAntippen(s)} title={muendlichAn ? 'Mündlich bewerten' : 'Markieren'}>{kurzname(s)} <span class="leise">{stilleText(x)}</span></button>{/if}
          {/each}
          {#if stille.length > 8}<span class="klein leise">+{stille.length - 8}</span>{/if}
        </div>
      </div>
    {/if}

    <div class="bereich" class:breit={nurMitarbeit}>
      <section class="karte schueler">
        {#if ansicht === 'sitzplan'}
          <div class="zeile sitzkopf">
            {#if sitzplaene.length > 1}
            <div class="umschalter" role="group" aria-label="Raum">
              {#each sitzplaene as p, i (i)}
                <button aria-pressed={p === sp} onclick={() => (raumWahl = p.raum ?? '')}>{p.raum ?? 'ohne Raum'}</button>
              {/each}
            </div>
            {:else if sp.raum}<span class="klein leise">Raum {sp.raum}</span>{/if}
            {#if letzteAnw}<button class="pille zurueck" onclick={anwZurueck} title="Nimmt die letzte Anwesenheitsänderung zurück">↶ Rückgängig{#if !sichtschutz.an || !d.einstellungen.sichtschutzMehr}: {letzteAnw.text}{/if}</button>{/if}
            <span class="raum"></span>
            {#if heuteGilt && Object.keys(heuteGilt.platz).length}<button class="pille umgesetzt" onclick={sitzordnungZurueck} title="Nur heute umgesetzt. Antippen stellt den Plan wieder her.">Sitzordnung heute geändert · zurücksetzen</button>{/if}
          </div>
          {#if umsetzen}
            <div class="umsetzleiste"><span>Wohin setzt sich <b>{kurzname(umsetzen)}</b> heute? Platz antippen.</span><button class="pille" onclick={() => (umsetzen = null)}>Abbrechen</button></div>
          {/if}
          {#if sitzModus === 'hausaufgaben'}<p class="klein leise">Hausaufgaben: Antippen = ohne HA · nochmal: unvollständig · nochmal: gemacht</p>{/if}
          {#if leereReihen.size}<p class="klein leise reihenhinweis">{#if stauchen}{leereReihen.size} leere {leereReihen.size === 1 ? 'Tischreihe' : 'Tischreihen'} ausgeblendet · <button class="link" onclick={() => (alleReihen = true)}>alle zeigen</button>{:else if alleReihen}<button class="link" onclick={() => (alleReihen = false)}>Leere Reihen ausblenden</button>{/if}</p>{/if}
          <div class="wisch"><div class="sitze" class:fenster-links={sp.kanten?.links === 'fenster'} class:fenster-rechts={sp.kanten?.rechts === 'fenster'} class:fenster-hinten={sp.kanten?.hinten === 'fenster'}
            class:tuer-links={sp.kanten?.links === 'tuer'} class:tuer-rechts={sp.kanten?.rechts === 'tuer'} class:tuer-hinten={sp.kanten?.hinten === 'tuer'}
            style:grid-template-columns={sitzLage.spalten} style:grid-template-rows={reihenVorlage}>
            {#each sp.tische as tisch, i (i)}
              {@const sid = belegungHeute[i]}
              {@const s = sid ? d.schueler.find((x) => x.id === sid) : undefined}
              {@const z = sitzLage.zelle(i)}
              {#if !tisch}<div style:grid-column={z.spalte} style:grid-row={z.reihe} class:weg={stauchen && leereReihen.has(z.reihe)}></div>
              {:else if !s}
                <button class="platz frei" class:weg={stauchen && leereReihen.has(z.reihe)} class:ziel={!!umsetzen || !!ziehtId} style:grid-column={z.spalte} style:grid-row={z.reihe} disabled={!umsetzen && !ziehtId}
                  onclick={() => umsetzenNach(i)} ondragover={(ev) => ziehtId && ev.preventDefault()} ondrop={(ev) => { ev.preventDefault(); if (ziehtId) setzenHeute(ziehtId, i); ziehtId = null; }}
                  aria-label="Freier Platz">{umsetzen || ziehtId ? 'hierhin' : ''}</button>
              {:else}
                {@const v = zuSpaet(s.id)}
                {@const e = letzter(s.id)}
                {@const h = !fehlt(s.id) ? ha(s.id) : undefined}
                <button class="platz" style:grid-column={z.spalte} style:grid-row={z.reihe} class:spaet={!!v} class:gewaehlt={zufallName?.id === s.id} class:ohneha={h === 'fehlt'} class:teilsha={h === 'teils'}
                  class:verschoben={verschoben(s.id)} class:ziel={!!umsetzen && umsetzen.id !== s.id} class:quelle={umsetzen?.id === s.id}
                  draggable={!handy} ondragstart={(ev) => { ziehtId = s.id; ev.dataTransfer?.setData('text/plain', s.id); }} ondragend={() => (ziehtId = null)}
                  ondragover={(ev) => ziehtId && ziehtId !== s.id && ev.preventDefault()} ondrop={(ev) => { ev.preventDefault(); if (ziehtId) setzenHeute(ziehtId, i); ziehtId = null; }}
                  onclick={() => platzKlick(s)}
                  aria-label="{name(s)}{v ? `, ${v.minuten} min verspätet` : ''}{e ? ', heute mündlich bewertet' : ''}{h ? `, ${HA_TEXT[h]}` : ''}{stillVon.has(s.id) ? ', länger nicht dran' : ''}">
                  <span class="pn">{#if gruppeVon.get(s.id)}<b class="gnr">G{gruppeVon.get(s.id)}</b> {/if}{vollname(s)}</span>
                  <span class="pu">
                    {#if stillVon.has(s.id) && sitzModus !== 'hausaufgaben'}<span class="still" title={stilleText(stillVon.get(s.id)!)}></span>{/if}
                    {#if e}<span class="bewertet" title="heute mündlich bewertet">✓</span>{/if}
                    {#if h}<span class="kennz ha">{HA_TEXT[h]}</span>{:else if sitzModus === 'hausaufgaben' && haZahl(s.id).fehlt >= HA_SCHWELLE}<span class="kennz oft">{haZahl(s.id).fehlt}×</span>{/if}
                    {#if hatGeburtstag(s.geburt, heute)}<Torte />{/if}
                    {#if v}<span class="kennz">+{v.minuten}′</span>{/if}
                    {#if verschoben(s.id)}<span class="heute">heute</span>{/if}
                  </span>
                </button>
              {/if}
            {/each}
          </div></div>
          <div class="tafel klein leise">Lehrertisch · Tafel</div>
          {#if nichtImRaum.length}
            <div class="nir" role="group" aria-label="Nicht im Raum">
              <span class="klein leise">Nicht im Raum</span>
              {#each nichtImRaum as s (s.id)}
                <button class="nchip" onclick={() => anwesenheitKlick(s)} title="Kommt doch: Ankunft eintragen, dann sitzt {kurzname(s)} wieder am Platz"><s>{vollname(s)}</s> <b>kommt doch</b></button>
              {/each}
            </div>
          {/if}
          {@const ohnePlatz = liste.filter((x) => !fehlt(x.id) && sitzVon(x.id) < 0)}
          {#if ohnePlatz.length}<p class="klein leise">Ohne Platz: {ohnePlatz.map(vollname).join(', ')} · <a href="/sitzplan/{kurs.id}">Sitzplan bearbeiten</a></p>{/if}
          <p class="klein leise hilfe">Antippen öffnet die Schülerkarte: Anwesenheit, Smileys, Leistung. {handy ? '' : 'Namen ziehen setzt jemanden nur für heute um, die Tische bleiben. '}✓ = heute schon mündlich bewertet. <a href="/sitzplan/{kurs.id}">Sitzplan bearbeiten</a></p>
        {:else}
        <div class="raster">
          {#each (nurOhne ? liste.filter((x) => !letzter(x.id) && !fehlt(x.id)) : liste) as s (s.id)}
            {@const f = fehlt(s.id)}
            {@const e = letzter(s.id)}
            {@const v = zuSpaet(s.id)}
            {@const tr = mitarbeitTrend(d, kurs.id, s.id)}
            <div class="sk" class:fehlt={!!f} class:gewaehlt={zufallName?.id === s.id}>
              <div class="zeile">
                <button class="nm" onclick={() => oeffnen(s)} title="Bausteine, Kommentar, Anwesenheit">{vollname(s)}</button>
                {#if hatGeburtstag(s.geburt, heute)}<Torte />{/if}
                {#if tr}<span class="trend {tr}" title="mündlich {tr} als im Vormonat">{PFEIL[tr]}</span>{/if}
                {#if stillVon.has(s.id)}<span class="still" title={stilleText(stillVon.get(s.id)!)}></span>{/if}
                {#if spaetMonat(s.id).anzahl}<span class="spaetm" title="Verspätungen im Monat: {verspaetungText(spaetMonat(s.id))}">{spaetMonat(s.id).anzahl}× spät</span>{/if}
                <button class="anw" class:fehlt={!!f} class:spaet={!!v} onclick={() => anwesenheitKlick(s)} aria-label="Anwesenheit {name(s)}">{f ? 'fehlt' : v ? `+${v.minuten}′` : 'da'}</button>
              </div>
              {#if f}
                <div class="klein leise fehltext">fehlt · nochmal auf „fehlt“ tippen, wenn jemand später kommt</div>
              {:else if sitzModus === 'hausaufgaben'}
                {@const h = ha(s.id)}
                {@const hz = haZahl(s.id)}
                <button class="haknopf" class:ohneha={h === 'fehlt'} class:teilsha={h === 'teils'} onclick={() => haTippen(s)} aria-label="Hausaufgabe {name(s)}">
                  {h === 'fehlt' ? 'Hausaufgabe fehlt' : h === 'teils' ? 'Hausaufgabe unvollständig' : 'Hausaufgabe gemacht'}
                </button>
                {#if hz.fehlt || hz.teils}<div class="klein" class:haoft={hz.fehlt >= HA_SCHWELLE} class:leise={hz.fehlt < HA_SCHWELLE}>Halbjahr: {haText(hz)}</div>{/if}
              {:else if muendlichAn}
                <div class="smileys" role="group" aria-label="Mündlich {name(s)}">
                  {#each STUFEN as st}
                    <button class="sm" class:an={e?.stufe === st.stufe} aria-pressed={e?.stufe === st.stufe} aria-label={st.name}
                      use:druck={{ kurz: () => bewerten(s, st.stufe), lang: () => oeffnen(s, st.stufe) }}>
                      <Smiley stufe={st.stufe} groesse={34} leer={!!e && e.stufe !== st.stufe} />
                    </button>
                  {/each}
                </div>
                {#if e && (e.bausteine.length || e.kommentar)}
                  <div class="klein leise bs">{[...e.bausteine, e.kommentar].filter(Boolean).join(', ')}</div>
                {/if}
              {/if}
            </div>
          {/each}
        </div>
        <p class="klein leise hilfe">
          {#if muendlichAn}Tipp auf ein Smiley speichert sofort. Doppelklick oder langes Drücken öffnet Textbausteine und Kommentar.{/if} „da“ antippen = fehlt, nochmal = Verspätung mit Uhrzeit.
          {#if muendlichAn && d.einstellungen.stundenendeHinweis && ohneEintrag}<br /><b>{ohneEintrag} Anwesende noch ohne mündliche Bewertung.</b>{/if}
        </p>
        {/if}
      </section>

      {#if !nurMitarbeit && erfassbar(slot)}
        <div class="werkzeuge" class:ende={kurzVor} role="group" aria-label="Werkzeuge" bind:this={werkLeiste}>
          {#if vorbereitet.length}
            <div class="wgruppe vbgruppe" style:--n={vorbereitet.length}>
              <span class="wgtitel">Für diese Stunde vorbereitet</span>
              <div class="wkacheln vb">
                {#each vorbereitet as x (x.r.id)}
                  {@const jetzt = !!x.phase && x.phase === phaseName}
                  <button class="wk vbk" class:an={jetzt} onclick={() => vorbereitetStarten(x.r.id)} data-test="vorbereitet-start">
                    <span class="wks">{elementArt(x.r)}{x.phase ? ` · ${x.phase}${jetzt ? ' · jetzt' : ''}` : ''}</span>
                    <span class="wkn">{x.r.titel}</span>
                    <span class="wks los">▶ Starten</span>
                  </button>
                {/each}
              </div>
            </div>
          {/if}
          {#each werkzeugGruppen as g (g.titel)}
            <div class="wgruppe" style:--n={g.liste.length}>
              <span class="wgtitel">{g.titel}</span>
              <div class="wkacheln">
                {#each g.liste as w (w.id)}
                  <button class="wk" class:an={werkzeug === w.id} class:bald={g.schluss && kurzVor} aria-expanded={werkzeug === w.id} onclick={() => werkzeugAuf(w.id)}>
                    <svg class="wki" viewBox="0 0 24 24" aria-hidden="true">{@html ICON[w.id]}</svg>
                    <span class="wkn">{w.name}</span>
                    <span class="wks">{w.status}</span>
                    {#if w.laeuft}<span class="punkt" aria-hidden="true"></span>{/if}
                  </button>
                {/each}
              </div>
            </div>
          {/each}
          <span class="wmehr" class:an={werkMehr} aria-hidden="true">›</span>
          {#if interaktivAn}<a class="wset" href="/planung?reiter=interaktiv" title="Mitmachen-Arten, Sammlung und Verlauf ändern"><svg class="wki" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg><span>Interaktiv einstellen</span></a>{/if}
        </div>
      {/if}
    </div>
    {/if}
  </div>

  {#if tafel && !werkzeugeDa}
    <Tafel {kurs} {anwesend} {lernstoff} {phasen} {material} datum={sk} zu={() => (tafel = false)} phase={typeof tafel === 'object' ? tafel : undefined} start={typeof tafel === 'string' ? tafel : undefined} />
  {/if}

  {#if verspaetung}
    <div class="hintergrund" role="presentation" onclick={(ev) => ev.target === ev.currentTarget && verspaetungZu()}>
      <div class="schweben dialog klein-dlg" role="dialog" aria-modal="true" aria-label="Verspätung" tabindex="-1" use:fokusAuf>
        <h2>{name(verspaetung.s)} kommt später</h2>
        <p class="klein leise">Ankunft antippen oder eigene Zeit eingeben. Stundenbeginn {slot.beginn}. Verspätungen zählen nicht zu den Fehlzeiten.</p>
        <div class="chips vorschlag" role="group" aria-label="Zeitvorschläge">
          <button class="chip" aria-pressed={verspaetung.zeit === hhmm()} onclick={() => verspaetung && (verspaetung.zeit = hhmm())}>jetzt · {hhmm()}</button>
          {#each vorschlaege as v}<button class="chip" aria-pressed={verspaetung.zeit === v.zeit} onclick={() => verspaetung && (verspaetung.zeit = v.zeit)}>+{v.m} min</button>{/each}
        </div>
        <div class="zeile">
          <input class="eingabe zeitfeld" type="time" bind:value={verspaetung.zeit} aria-label="eigene Ankunftszeit" />
          <span class="leise">= {Math.max(0, minuten(verspaetung.zeit || '00:00') - minuten(slot.beginn))} min</span>
        </div>
        <div class="zeile ende wrap">
          <button class="knopf leise" onclick={verspaetungZu} title="Schließt ohne etwas zu ändern (Esc)">Abbrechen</button>
          <button class="knopf leise" onclick={() => { if (verspaetung) anwAendern(verspaetung.s, 'fehlt'); verspaetungZu(); }}>Fehlt doch</button>
          <button class="knopf leise" onclick={() => { if (verspaetung) anwAendern(verspaetung.s, 'da'); verspaetungZu(); }}>Pünktlich da</button>
          <button class="knopf haupt" onclick={verspaetungSpeichern}>Verspätung speichern</button>
        </div>
      </div>
    </div>
  {/if}

  {#if fenster}
    {@const s = fenster.s}
    {@const f = fehlt(s.id)}
    {@const v = zuSpaet(s.id)}
    <div class="hintergrund" role="presentation" onclick={(ev) => ev.target === ev.currentTarget && (fenster = null)}>
      <div class="schweben dialog" role="dialog" aria-modal="true" aria-label="Mündlich {name(s)}">
        <div class="zeile"><h2 class="raum">{name(s)}</h2><a class="klein" href="/schueler/{s.id}?kurs={kurs.id}">Schülerkarte</a></div>
        <div class="anwzeile">
          <button class="pille" aria-pressed={!f && !v} onclick={() => anwAendern(s, 'da')}>anwesend</button>
          <button class="pille" aria-pressed={!!f} onclick={() => anwAendern(s, 'fehlt')}>fehlt</button>
          <button class="pille" aria-pressed={!!v} onclick={() => verspaetungAusKarte(s)}>{v ? `verspätet ${v.minuten} min` : 'verspätet …'}</button>
        </div>
        {#if !f}
          <div class="zeile wrap kartenknoepfe">
            <button class="knopf leise" aria-expanded={leistungAuf} onclick={() => (leistungAuf = !leistungAuf)}>Leistung eintragen{fensterEinzel.length ? ` (${fensterEinzel.length})` : ''}</button>
            {#if ansicht === 'sitzplan' && !handy && sitzVon(s.id) >= 0}<button class="knopf leise" onclick={() => { umsetzen = s; fenster = null; }} title="Nur für diese Stunde, die Tische bleiben">Platz tauschen (nur heute)</button>{/if}
          </div>
          {#if leistungAuf}
            <div class="leistung">
              <div class="chips" role="group" aria-label="Art der Leistung">
                {#each EINZEL_ARTEN as a}<button class="chip" aria-pressed={leistungArt === a} onclick={() => (leistungArt = a)}>{a}</button>{/each}
                <button class="chip" aria-pressed={leistungArt === 'eigene'} onclick={() => (leistungArt = 'eigene')}>Eigene …</button>
              </div>
              {#if leistungArt === 'eigene'}<input class="eingabe" bind:value={leistungEigene} placeholder="z. B. Lesetest" aria-label="Eigene Art" />{/if}
              <div class="notentasten" role="group" aria-label="Note antippen speichert">
                {#each skala.werte as w}<button class="nt" class:unter={kurs.profil === 'FOS' ? w < 5 : w > 4} onclick={() => leistungSetzen(w)}>{w}</button>{/each}
              </div>
              <p class="klein leise">Antippen speichert. Landet im Notenbuch in der Spalte „Einzelleistungen“ (Tests/Sonstiges), eine Spalte für alle einzelnen Einträge im Halbjahr. Wer keinen hat, zählt dort nicht mit.</p>
              {#if fensterEinzel.length}
                <ul class="einzel">
                  {#each fensterEinzel as x (x.id)}<li><span>{datumKurz(x.datum)} · {x.art}</span><b class="zahl">{x.wert}</b><button class="weg" onclick={() => leistungWeg(x.id)} aria-label="Eintrag {x.art} entfernen">×</button></li>{/each}
                </ul>
              {/if}
            </div>
          {/if}
        {/if}
        {#if haAn && (haZahl(s.id).fehlt || haZahl(s.id).teils)}<p class="klein" class:haoft={haZahl(s.id).fehlt >= HA_SCHWELLE}>Hausaufgaben im Halbjahr: {haText(haZahl(s.id))}</p>{/if}
        {#if stillVon.has(s.id)}<p class="klein leise">Länger nicht dran: {stilleText(stillVon.get(s.id)!)}</p>{/if}
        {#if spaetMonat(s.id).anzahl}<p class="klein spaethinweis">Verspätungen im Monat: {verspaetungText(spaetMonat(s.id))}</p>{/if}
        {#if !f}
          <p class="klein leise">Mündlich heute</p>
          <div class="grosse">
            {#each STUFEN as st}
              <button class="sm gross" class:an={fensterEintrag?.stufe === st.stufe} aria-pressed={fensterEintrag?.stufe === st.stufe} aria-label={st.name} onclick={() => fensterStufe(st.stufe)}>
                <Smiley stufe={st.stufe} groesse={54} leer={!!fensterEintrag && fensterEintrag.stufe !== st.stufe} />
              </button>
            {/each}
          </div>
          {#if fensterEintrag}
            <p class="klein leise">Textbausteine (optional, mehrere möglich)</p>
            <div class="bgruppen">
              {#each bausteinGruppen as g (g.stufe)}
                <div class="bgruppe" role="group" aria-label="Bausteine {STUFEN[g.stufe - 1].name}">
                  <span class="bstufe" title={STUFEN[g.stufe - 1].name}><Smiley stufe={g.stufe} groesse={22} /></span>
                  <div class="chips">
                    {#each g.liste as b}
                      <button class="chip {chipArt(b.text)}" aria-pressed={fensterEintrag.bausteine.includes(b.text)} onclick={() => baustein(b.text)}>{b.text}</button>
                    {/each}
                  </div>
                </div>
              {/each}
            </div>
            <label class="feld"><span>Eigener Kommentar (nur dieser Eintrag)</span>
              <input bind:value={fensterEintrag.kommentar} oninput={speichern} placeholder="z. B. Vortrag gut strukturiert" />
            </label>
          {:else}
            <p class="klein leise">Erst ein Smiley wählen, dann Bausteine.</p>
          {/if}
        {/if}
        <div class="zeile ende"><button class="knopf haupt" onclick={() => (fenster = null)}>Fertig</button></div>
      </div>
    </div>
  {/if}
  <!-- Schwebendes Werkzeugfenster (E175): immer geladen, sichtbar nur mit gewähltem Werkzeug; Antippen daneben schließt -->
  {#if !nurMitarbeit && erfassbar(slot)}
    <div class="werkhg" class:offen={!!werkzeug} role="presentation" onclick={(ev) => ev.target === ev.currentTarget && (werkzeug = null)}>
      <div class="schweben werkfenster" role="dialog" aria-modal={werkzeug ? 'true' : undefined} aria-label={werkzeug ? WERKZEUG_TITEL[werkzeug] : 'Werkzeug'} aria-hidden={!werkzeug}>
        <div class="zeile wfkopf">
          {#if werkzeug}<svg class="wki" viewBox="0 0 24 24" aria-hidden="true">{@html ICON[werkzeug]}</svg><h2 class="raum">{WERKZEUG_TITEL[werkzeug]}</h2>{/if}
          <button class="zu" onclick={() => (werkzeug = null)} aria-label="Schließen">×</button>
        </div>
        {#if zufallAn}<Werkzeuge {kurs} {anwesend} stille={stille.map((x) => x.sid)} bind:gewaehlt={gewaehltId} bind:tafel {lernstoff} {phasen} {material} datum={sk} zeige={werkzeug === 'zufall' ? 'zufall' : werkzeug === 'gruppen' ? 'gruppen' : 'keins'} />{/if}
        {#if interaktivAn && lernstoff}
          <div hidden={werkzeug !== 'methode'}><MethodeKarte {kurs} {anwesend} {lernstoff} datum={heute} anTafel={() => { werkzeug = null; tafel = 'methode'; }} /></div>
          <div hidden={werkzeug !== 'mitmachen'}><MitmachenKarte {kurs} {lernstoff} {anwesend} bind:start={mitStart} anTafel={() => { werkzeug = null; tafel = 'mitmachen'; }} /></div>
          <div hidden={werkzeug !== 'exit'}><ExitKarte {kurs} {lernstoff} datum={heute} anTafel={() => { werkzeug = null; tafel = 'exit'; }} /></div>
        {/if}
        {#if werkzeug === 'lernstoff' && lernstoff}
          <section class="karte stapel">
            <label class="feld"><span>Inhalt der Stunde</span><textarea rows="3" bind:value={lernstoff.text} oninput={speichern} placeholder="Tippen oder diktieren"></textarea></label>
            <label class="feld"><span>Hausaufgabe</span><input bind:value={lernstoff.hausaufgabe} oninput={speichern} /></label>
            {#if kbText}<div class="zeile"><button class="knopf leise" onclick={klassenbuchKopieren}>Fürs Klassenbuch kopieren</button></div>{/if}
          </section>
        {/if}
        {#if werkzeug === 'material' && ablageAn}
          <section class="karte stapel">
            <MaterialListe {kurs} eintraege={material} ziel={{ ort: 'stunde', datum: sk }} live leer="Für heute liegt nichts bereit. Neues hängt an dieser Stunde." />
            <TafelbildKnopf {kurs} datum={sk} klasse="pille tafelbild" />
          </section>
        {/if}
        {#if werkzeug === 'naechste' && standAn}
          <section class="karte stapel">
            {#if standVorschlaege.length}
              <div class="vorschlag" role="group" aria-label="Stand antippen">
                {#each standVorschlaege as v}<button class="chip" aria-pressed={standText === v.wert} onclick={() => standVorschlag(v)}>{v.text}</button>{/each}
              </div>
            {/if}
            <label class="feld"><span>Wo sind wir stehengeblieben? (nur für dich)</span><textarea rows="2" bind:this={standFeld} bind:value={standText} oninput={standTippen} placeholder="z. B. Aufgabenblock A bis Nr. 4 verglichen"></textarea></label>
            <span class="klein leise">Wird beim Tippen gespeichert. Die nächste Stunde {kurs.klasse} {kurs.fach} beginnt damit.</span>
            {#if block?.reihe}
              <button class="pille" aria-pressed={mehrBlock} onclick={blockMehr} title="Die Reihe braucht länger: alle folgenden Blöcke rücken einen weiter">{mehrBlock ? `✓ ${block.reihe.titel} +1 Block` : `${block.reihe.titel} braucht 1 Block mehr`}</button>
            {/if}
            <div class="feld">
              <span>Nicht vergessen beim nächsten Mal</span>
              <div class="zeile merkzeile"><input class="eingabe raum" bind:value={merkerText} onkeydown={(e) => e.key === 'Enter' && merken()} placeholder="z. B. Tests zurückgeben" aria-label="Neuer Merker" /><button class="knopf" onclick={() => merken()} disabled={!merkerText.trim()}>Merken</button></div>
              <div class="vorschlag" role="group" aria-label="Merker antippen">
                {#each MERKER_VORSCHLAEGE.filter((t) => !(kurs.merker ?? []).some((m) => m.text === t)) as t}<button class="chip" onclick={() => merken(t)}>+ {t}</button>{/each}
              </div>
              {#each merkerNeu as m (m.id)}<span class="chip gemerkt">{m.text}<button class="weg" aria-label="„{m.text}“ entfernen" onclick={() => abhaken(m, 'entfernt')}>×</button></span>{/each}
            </div>
          </section>
        {/if}
        {#if werkzeug === 'zufall' || werkzeug === 'mitmachen'}<p class="klein leise wfhilfe">Läuft im Hintergrund weiter, die Kachel zeigt den Stand.</p>{/if}
      </div>
    </div>
  {/if}
{/if}

<style>
  .seite { padding: 18px 32px 96px; /* Platz unter „+ Notiz“, Q4-15 */ display: flex; flex-direction: column; gap: 16px; }
  .balken { position: relative; overflow: hidden; padding: 8px 20px; }
  .balken .inhalt { position: relative; }
  .fuellung { position: absolute; inset: 0 auto 0 0; background: var(--leo-akzent-hell); transition: width 20s linear; } /* Q4-15: keine Nadel am Rand der Füllung, sie lief durch „noch … min“ */
  .rest { font-size: var(--leo-text-xl); font-weight: 700; }
  .balken.test .fuellung { background: var(--leo-stern-hell); }
  /* Werkzeuge (E175): ab Full HD Spalte rechts, darunter als Band unter der Klasse (klebt unten) */
  .bereich { display: grid; grid-template-columns: 1fr; gap: 16px; align-items: start; }
  @media (min-width: 1400px) { .bereich:not(.breit) { grid-template-columns: 1fr 440px; } .werkzeuge { position: sticky; top: 16px; } }
  .bereich.breit { grid-template-columns: 1fr; }
  .schueler { padding: 16px; }
  .raster { display: grid; grid-template-columns: repeat(auto-fill, minmax(228px, 1fr)); gap: 10px; }
  .sk { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 8px 10px 10px; background: var(--leo-karte); display: flex; flex-direction: column; gap: 6px; }
  .sk.fehlt { background: var(--leo-taste); }
  .sk.fehlt .nm { color: var(--leo-leise); }
  .sk.gewaehlt { background: var(--leo-auswahl); border: 2px solid var(--leo-akzent); }
  .nm { flex: 1; min-width: 0; overflow-wrap: break-word; text-align: left; background: none; border: 0; font-weight: 650; font-size: 15px; padding: 6px 0; min-height: 36px; }
  .anw { min-width: 44px; min-height: 32px; border-radius: var(--leo-r-s); border: 1px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-leise); font-size: 12px; font-weight: 700; }
  .anw.fehlt { background: var(--leo-warnung-hell); color: var(--leo-warnung); border-color: transparent; }
  .anw.spaet { background: var(--leo-stern-hell); color: var(--leo-stern-text); border-color: transparent; }
  .smileys { display: flex; justify-content: space-between; }
  .sm { border: 0; background: none; padding: 3px; border-radius: 50%; line-height: 0; -webkit-touch-callout: none; user-select: none; touch-action: manipulation; }
  .sm.an { box-shadow: 0 0 0 2px var(--leo-akzent); }
  .bs { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fehltext { padding: 8px 0; }
  .hilfe { margin: 14px 4px 0; }
  /* D14: Antippen für … (wie der Ansichtsschalter, aber am Handy hinter „⋯“) */
  .modus { display: inline-flex; align-items: center; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-pill); overflow: hidden; }
  .modustitel { padding: 0 10px 0 14px; font-size: var(--leo-text-s); color: var(--leo-leise); }
  .modus button { border: 0; border-left: 1px solid var(--leo-linie); background: var(--leo-karte); padding: 0 14px; min-height: 34px; color: var(--leo-leise); }
  .modus button[aria-pressed='true'] { background: var(--leo-akzent); color: var(--leo-auf-akzent); font-weight: 600; }
  @media (max-width: 720px) { .modus { flex-wrap: wrap; border-radius: var(--leo-r-m); } .modustitel { flex-basis: 100%; padding: 6px 12px; } .modus button { flex: 1; min-height: 44px; border-left: 0; border-top: 1px solid var(--leo-linie); } }
  .sitze .weg { display: none; }
  .reihenhinweis { text-align: center; margin: 0 0 8px; }
  .balken .beenden { min-height: 36px; }
  .umschalter { display: inline-flex; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-pill); overflow: hidden; }
  .umschalter button { border: 0; background: var(--leo-karte); padding: 0 14px; min-height: 34px; color: var(--leo-leise); }
  .umschalter button[aria-pressed='true'] { background: var(--leo-akzent); color: var(--leo-auf-akzent); font-weight: 600; }
  .tafel { text-align: center; border-top: 3px solid var(--leo-linie); margin: 14px 20% 6px; padding-top: 4px; }
  .wisch { overflow-x: auto; }
  .sitze { display: grid; --fuge: 6px; --gang: 28px; padding: 0 6px; border: 4px solid transparent; }
  /* Fenster als blaue Doppellinie, Tür als dunkle Linie an der Raumkante (E146) */
  .sitze.fenster-links { border-left: 4px double var(--leo-akzent); }
  .sitze.fenster-rechts { border-right: 4px double var(--leo-akzent); }
  .sitze.fenster-hinten { border-top: 4px double var(--leo-akzent); }
  .sitze.tuer-links { border-left: 4px solid var(--leo-tinte); }
  .sitze.tuer-rechts { border-right: 4px solid var(--leo-tinte); }
  .sitze.tuer-hinten { border-top: 4px solid var(--leo-tinte); }
  .platz { min-height: 64px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); padding: 6px 8px; display: flex; flex-direction: column; justify-content: space-between; text-align: left; }
  .platz.frei { background: transparent; border: 1.5px dashed var(--leo-linie); color: var(--leo-akzent); font-weight: 600; font-size: 12px; align-items: center; justify-content: center; }
  .platz.frei:disabled { opacity: 1; cursor: default; }
  .platz.ziel { box-shadow: 0 0 0 3px var(--leo-akzent-hell); border-color: var(--leo-akzent); }
  .platz.quelle { border: 2px solid var(--leo-akzent); background: var(--leo-akzent-hell); }
  .platz.verschoben { border: 1.5px dashed var(--leo-akzent); }
  .platz[draggable='true'] { cursor: grab; }
  .bewertet { width: 20px; height: 20px; border-radius: 50%; background: var(--leo-akzent-hell); color: var(--leo-akzent); display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; }
  .heute { font-size: var(--leo-text-xs); color: var(--leo-akzent); font-weight: 650; margin-left: auto; }
  .nir { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 4px 6px 4px 10px; border: 1px dashed var(--leo-linie); border-radius: var(--leo-r-l); background: var(--leo-flaeche-leise); }
  .nchip { min-height: 40px; padding: 0 12px; border-radius: var(--leo-r-pill); border: 0; background: var(--leo-taste); color: var(--leo-leise); display: inline-flex; align-items: center; gap: 8px; font-size: 13.5px; }
  .nchip b { color: var(--leo-akzent); font-size: 12px; font-weight: 650; }
  .umgesetzt { border: 1px dashed var(--leo-akzent); color: var(--leo-akzent); background: var(--leo-akzent-hell); font-weight: 600; }
  .umsetzleiste { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; justify-content: space-between; background: var(--leo-akzent-hell); border-radius: var(--leo-r-m); padding: 6px 6px 6px 12px; margin: 8px 0; }
  .werkzeuge { display: flex; flex-wrap: wrap; gap: 12px 18px; padding: 10px 12px 12px; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); }
  .vbgruppe { flex-basis: 100%; }
  .wkacheln.vb { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
  .vbk .wkn { overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
  .vbk .los { color: var(--leo-akzent); font-weight: 650; }
  .wgruppe { flex: var(--n) 1 0; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
  .wgtitel { font-size: 12px; color: var(--leo-leise); padding-left: 2px; }
  .wkacheln { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 8px; }
  .wk { position: relative; min-height: 72px; padding: 9px 10px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); background: var(--leo-flaeche-leise); display: flex; flex-direction: column; align-items: flex-start; gap: 2px; text-align: left; color: var(--leo-tinte); }
  .wk:hover { border-color: var(--leo-akzent); }
  .wk.an { background: var(--leo-akzent-hell); border: 2px solid var(--leo-akzent); padding: 8px 9px; }
  .wk.bald { background: var(--leo-stern-hell); border-color: #e2c76d; }
  .wki { width: 22px; height: 22px; flex: none; fill: none; stroke: var(--leo-akzent); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .wkn { font-weight: 650; font-size: 14px; margin-top: 2px; }
  .wks { font-size: 12px; line-height: 1.25; color: var(--leo-leise); max-width: 100%; overflow: hidden; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
  .wmehr { display: none; }
  .punkt { position: absolute; top: 10px; right: 10px; width: 8px; height: 8px; border-radius: 50%; background: var(--leo-akzent); }
  @media (min-width: 1400px) {
    .werkzeuge { flex-direction: column; }
    .wgruppe { flex: none; }
    .wkacheln { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
  @media (min-width: 721px) and (max-width: 1399px) { .wgruppe:first-child { flex-basis: 100%; } .wgruppe:first-child .wkacheln { grid-template-columns: repeat(var(--n), minmax(0, 1fr)); } }
  @media (max-width: 1399px) { .werkzeuge { position: sticky; bottom: calc(8px + var(--unten, 0px)); z-index: 5; box-shadow: 0 -6px 18px rgba(0,0,0,.06); } }
  @media (max-width: 720px) {
    .werkzeuge { flex-wrap: nowrap; overflow-x: auto; gap: 8px; padding: 8px; bottom: calc(var(--unten, 0px) + env(safe-area-inset-bottom)); margin: 0 -12px; border-radius: 0; border-left: 0; border-right: 0; }
    .wgruppe { flex: none; }
    .wgtitel { display: none; }
    .wkacheln { display: flex; gap: 8px; }
    .wk { width: 96px; min-height: 60px; flex: none; }
    .wks { display: none; }
    /* D4 (E194): Wisch-Hinweis, solange rechts noch Kacheln verborgen sind */
    .wmehr { display: grid; place-items: center end; position: sticky; right: -8px; flex: none; width: 40px; margin-left: -40px; padding-right: 4px; pointer-events: none; color: var(--leo-akzent); font-size: 22px; font-weight: 700; background: linear-gradient(to right, transparent, var(--leo-karte) 70%); opacity: 0; transition: opacity .15s; }
    .wmehr.an { opacity: 1; }
  }
  /* Schwebendes Fenster: geschlossen unsichtbar, aber geladen (die Tafel-Ansicht darin bleibt sichtbar) */
  .werkhg { position: fixed; inset: 0; z-index: 40; display: grid; place-items: start center; padding: 72px 16px 16px; background: rgba(29,33,37,.18); overflow-y: auto; }
  .werkhg:not(.offen) { background: none; pointer-events: none; visibility: hidden; }
  .werkfenster { width: min(760px, 100%); padding: 14px 16px 12px; display: flex; flex-direction: column; gap: 10px; pointer-events: auto; }
  .werkhg:not(.offen) .werkfenster { pointer-events: none; }
  .werkfenster :global(section.karte) { border: 0; padding: 0; background: none; }
  .werkfenster :global(section.karte > .kopf h2), .werkfenster :global(section.karte > h2), .werkfenster :global(section.karte > .zeile > h2:first-child) { display: none; }
  .wfkopf { align-items: center; gap: 10px; }
  .wfkopf h2 { margin: 0; font-size: 18px; }
  .zu { margin-left: auto; width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--leo-linie); background: var(--leo-karte); font-size: 20px; line-height: 1; }
  .wfhilfe { margin: 4px 0 0; }
  @media (max-width: 720px) {
    .werkhg { place-items: end stretch; padding: 40px 0 0; }
    .werkfenster { width: 100%; border-radius: var(--leo-r-xl) var(--leo-r-xl) 0 0; max-height: 88vh; overflow-y: auto; padding-bottom: calc(16px + env(safe-area-inset-bottom)); }
  }
  /* Leistung eintragen in der Schülerkarte (E175) */
  .kartenknoepfe { margin-top: 10px; }
  .leistung { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--leo-linie-fein); display: flex; flex-direction: column; gap: 8px; }
  .notentasten { display: flex; flex-wrap: wrap; gap: 6px; }
  .nt { width: 44px; height: 44px; border-radius: var(--leo-r-m); border: 0; background: var(--leo-taste); font-weight: 700; font-variant-numeric: tabular-nums; }
  .nt.unter { color: var(--leo-warnung); }
  .nt:active { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .einzel { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  .einzel li { display: flex; align-items: center; gap: 10px; }
  .einzel li span { flex: 1; }
  .einzel .weg { width: 36px; height: 36px; border-radius: 50%; border: 1px solid var(--leo-linie); background: var(--leo-karte); }
  .platz.fehlt { background: var(--leo-taste); color: var(--leo-leise); }
  .platz.spaet { border-color: #e3bf3c; }
  .spaetm { font-size: var(--leo-text-xs); background: var(--leo-stern-hell); color: var(--leo-stern-text); font-weight: 600; border-radius: var(--leo-r-pill); padding: 2px 8px; white-space: nowrap; }
  .spaethinweis { background: var(--leo-stern-hell); color: var(--leo-stern-text); border-radius: var(--leo-r-m); padding: 6px 10px; font-weight: 600; }
  .sitzkopf { margin-bottom: 10px; flex-wrap: wrap; min-height: 44px; align-items: center; }
  .zurueck { border: 1px dashed var(--leo-akzent); color: var(--leo-akzent); background: var(--leo-akzent-hell); font-weight: 600; }
  .nir { margin-top: 8px; }
  .vorschlag { display: flex; gap: 6px; flex-wrap: wrap; margin: 6px 0 12px; }
  .vorschlag .chip[aria-pressed='true'] { background: var(--leo-akzent-hell); }

  .platz.gewaehlt { background: var(--leo-auswahl); border: 2px solid var(--leo-akzent); }
  .pn { font-weight: 650; font-size: 13px; line-height: 1.25; overflow-wrap: break-word; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .pu { display: flex; justify-content: flex-end; align-items: center; gap: 4px; line-height: 0; }
  .zeitfeld { font-size: 20px; }
  .klein-dlg { width: min(440px, 100%); }
  .wrap { flex-wrap: wrap; }
  .merkzeile input { min-width: 0; }
  .gemerkt { background: var(--leo-flaeche-leise); margin: 0 6px 6px 0; }
  .weg { border: 0; background: none; color: var(--leo-leise); font-size: 16px; padding: 0 2px 0 6px; min-height: 28px; }
  .gnr { color: var(--leo-akzent); font-size: 11px; margin-right: 3px; }
  .stapel { display: flex; flex-direction: column; gap: 10px; }
  .anwzeile { display: flex; gap: 8px; flex-wrap: wrap; margin: 12px 0 6px; }
  .grosse { display: flex; gap: 8px; flex-wrap: wrap; }
  .sm.gross { padding: 4px; }
  .chips { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
  .bgruppen { display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px; }
  .bgruppe { display: flex; gap: 8px; align-items: flex-start; }
  .bgruppe .chips { margin-bottom: 0; flex: 1; }
  .bstufe { display: grid; place-items: center; min-height: 34px; flex: none; }
  .chip { cursor: pointer; }
  .ende { justify-content: flex-end; margin-top: 18px; }
  .dialog p { margin: 14px 0 8px; }
  .bereich > * { min-width: 0; }
  @media (max-width: 720px) { .seite { padding: 12px 12px 96px; } .raster { grid-template-columns: 1fr; } .sitze { --fuge: 4px; --gang: 16px; } .platz { padding: 4px; min-height: 58px; } .pn { font-size: 11px; hyphens: auto; line-height: 1.2; } }
  .keine { display: flex; flex-direction: column; gap: 10px; }
  .keine h2, .keine p { margin: 0; }
  .balken.test { border-color: var(--leo-stern); }
  .marke { font-size: var(--leo-text-s); font-weight: 600; padding: 2px 10px; border-radius: 99px; background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .marke.test { background: var(--leo-stern-hell); color: var(--leo-stern); }
  .link { background: none; border: 0; padding: 0; font: inherit; color: var(--leo-akzent); text-decoration: underline; cursor: pointer; }
  /* Aufmerksamkeitsradar (E155): leiser Ring statt Alarmfarbe, gleiche Akzentfarbe wie die Auswahl */
  .radar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: 8px 14px; border: 1px dashed var(--leo-akzent); border-radius: var(--leo-r-l); background: var(--leo-karte); }
  .radarchips { display: flex; flex-wrap: wrap; gap: 6px; }
  .radarchips .chip.gewaehlt { background: var(--leo-auswahl); border-color: var(--leo-akzent); }
  .still { width: 10px; height: 10px; border-radius: 50%; border: 2px solid var(--leo-akzent); display: inline-block; flex: none; }
  /* Hausaufgabenkontrolle (E155) */
  .haleiste { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; padding: 10px 16px; border-radius: var(--leo-r-l); background: var(--leo-akzent-hell); border: 1px solid var(--leo-akzent); }
  .haleiste .raum { display: flex; flex-direction: column; gap: 2px; min-width: 220px; }
  .haknopf { min-height: 44px; border-radius: var(--leo-r-m); border: 1px solid var(--leo-linie); background: var(--leo-karte); color: var(--leo-leise); font-weight: 600; }
  .ohneha { background: var(--leo-warnung-hell) !important; color: var(--leo-warnung) !important; border-color: var(--leo-warnung) !important; }
  .teilsha { background: var(--leo-stern-hell) !important; color: var(--leo-stern-text) !important; border-color: #e3bf3c !important; }
  .kennz.ha { font-size: 11px; font-weight: 700; }
  .kennz.oft { font-size: 11px; color: var(--leo-warnung); font-weight: 700; }
  .haoft { color: var(--leo-warnung); font-weight: 600; }
  /* Stundenablauf (E164): schmale Leiste, Breite je Phase nach Minuten */
  .ablauf { display: flex; align-items: center; gap: 10px; }
  .phasen { flex: 1; display: flex; gap: 4px; min-width: 0; }
  .phase { position: relative; overflow: hidden; flex-basis: 0; min-width: 0; min-height: 40px; display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 4px 10px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); color: var(--leo-tinte); text-align: left; cursor: pointer; }
  .phase.fertig { background: var(--leo-flaeche-leise); color: var(--leo-leise); }
  .phase.an { border: 2px solid var(--leo-akzent); }
  .pfuell { position: absolute; inset: 0 auto 0 0; background: var(--leo-akzent-hell); }
  .ptitel, .pmin { position: relative; }
  .ptitel { font-weight: 600; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .pmin { font-size: 12px; color: var(--leo-leise); white-space: nowrap; }
  .phase.an .pmin { color: var(--leo-akzent); font-weight: 700; }
  .stapel :global(.tafelbild) { align-self: flex-start; }
  /* Stunde beenden (E164) */
  .abschluss { display: flex; flex-direction: column; gap: 10px; border: 2px solid var(--leo-akzent); scroll-margin-top: 168px; }
  .abschluss h2 { margin: 0; }
  .abraster { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .abraster .vorschlag { margin: 4px 0 6px; }
  .abraster input { width: 100%; }
  .abschluss .chip { max-width:100%; overflow-wrap:anywhere; white-space:normal; }
  .wahl { display:flex; flex-wrap:wrap; gap:6px; }
  .wahl button { flex:1 1 115px; display:grid; white-space:normal; padding:6px; }
  .wahl button[aria-pressed=true] { background:var(--leo-stern-hell); border-color:var(--leo-stern); color:var(--leo-tinte); }
  .uebernahme:not(:empty) { display:grid; gap:4px; background:var(--leo-akzent-hell); padding:10px; border-radius:var(--leo-r-m); }
  .uebernahme textarea { width:100%; }
  .abende { gap: 10px; }
  @media (max-width: 720px) { .abraster { grid-template-columns: 1fr; } .ablauf { flex-direction: column; align-items: stretch; } .ablauf > .pille { align-self: flex-start; } .ptitel { font-size: 12px; } .phase { padding: 4px 6px; } }
  /* „Noch nicht bewertet“ als Aufklappliste (E182) */
  .ohne { position: relative; display: inline-flex; }
  .ohneliste { position: fixed; z-index: 40; min-width: 240px; max-height: min(60vh, 440px); overflow-y: auto; display: flex; flex-direction: column; gap: 2px; padding: 6px; background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); box-shadow: var(--leo-schatten-pop); }
  .ohneliste button { text-align: left; font: inherit; color: var(--leo-tinte); background: none; border: 0; border-radius: var(--leo-r-m); padding: 0 12px; min-height: 44px; cursor: pointer; white-space: nowrap; }
  .ohneliste button:hover, .ohneliste button:focus-visible { background: var(--leo-akzent-hell); }
  .ohneliste p { margin: 0; padding: 10px 12px; }
  .ohnefilter { gap: 8px; padding: 10px 12px 6px; margin-top: 4px; border-top: 1px solid var(--leo-linie-fein); color: var(--leo-leise); }
  .ohne .kurz { display: none; }
  /* CL-19: iPad hochkant und quer zeigt alle Knöpfe der Kopfzeile, ohne seitliches Wischen */
  @media (min-width: 721px) and (max-width: 1100px) {
    .modustitel, .modus .und, .ohne .lang { display: none; }
    .ohne .kurz { display: inline; }
  }
  @media (min-width: 721px) and (max-width: 900px) {
    .umschalter button, .modus button, .ohne .pille, .nurm { padding-inline: 10px; font-size: var(--leo-text-s); }
  }
  .ohnechips { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 10px; }
  /* Link zu den Interaktiv-Einstellungen am Ende der Werkzeuge (E182) */
  .wset { align-self: flex-end; display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 6px; color: var(--leo-akzent); font-size: var(--leo-text-s); font-weight: 600; text-decoration: none; }
  .wset .wki { width: 18px; height: 18px; }
  /* CL-16: Die Leiste klebt unten, „+ Notiz“ liegt rechts darüber: Platz lassen */
  @media (min-width: 721px) and (max-width: 1399px) { .wset { margin-right: 130px; } }
  .wset:hover span { text-decoration: underline; }
  @media (max-width: 720px) {
    .ohne .lang { display: none; }
    .ohne .kurz { display: inline; }
    .ohneliste { top: auto !important; left: 12px; right: 12px !important; bottom: calc(var(--unten, 0px) + 12px + env(safe-area-inset-bottom)); max-height: 60vh; }
    .wset { flex: none; align-self: stretch; justify-content: center; width: 60px; border: 1px dashed var(--leo-linie); border-radius: var(--leo-r-l); }
    .wset span { display: none; }
  }
</style>
