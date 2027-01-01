<script lang="ts">
  import { geraeteKey } from '$lib/edition';
  import { notenTabelle } from '$lib/notentabelle';
  import { sichtschutz } from '$lib/sichtschutz.svelte';
  import { jeSchueler } from '$lib/nachschlagen';
  import MehrMenue from '$lib/ui/MehrMenue.svelte';
  import { page } from '$app/state';
  import { istAn } from '$lib/module';
  import { app, speichern, zeige, neueId, undoVerlauf, rueckgaengig } from '$lib/speicher.svelte';
  import { schuelerFiltern, schuelerSortieren, FILTER_TEXT, type SortierArt, type FilterArt } from '$lib/notenbuchFilter';
  import { schuelerVon, name, verspaetungenImMonat, verspaetungText, alter, datumKurz, datumWt, mitarbeitTrend, PFEIL } from '$lib/hilfen';
  import { nachschreibLage, fallSchluessel } from '$lib/nachschreiben';
  import { rechne, stufeUnter, kaufm, mittel, zellSchluessel, zahl, bestanden, SKALA, monatsVorschlag, zellWert, warnungen, prozentAusPunkten, prozentZuOszNote, stufenText, wertText, spaltenGewicht, gewichtAus } from '$lib/rechnen';
  import { prozentZuNp } from '$lib/import';
  import { einschaetzungVon, rasterErgebnis, rasterDerEinschaetzung, mindestSmileys, monatsId } from '$lib/raster';
  import KursKopf from '$lib/ui/KursKopf.svelte';
  import SchnittKachel from '$lib/ui/SchnittKachel.svelte';
  import KlasseGewichte from '$lib/ui/KlasseGewichte.svelte';
  import WasWaereWenn from '$lib/ui/WasWaereWenn.svelte';
  import Rechenweg from '$lib/ui/Rechenweg.svelte';
  import type { Gruppe, Leistung, Schueler, Zelle } from '$lib/typen';
  import { klausurErgebnis, kurzText } from '$lib/klausur';
  import { VERSPAETUNGSTEST, istVerspaetungstest, fuellPlan, spalteFuellen } from '$lib/unterricht';
  import { kurznameIn, heuteISO } from '$lib/hilfen';
  import { onMount, tick, untrack } from 'svelte';
  import { fehlendInSpalte, fehltText, grenzWechsel, grenzText } from '$lib/alltag';
  import { einzelDazu, einzelWeg, EINZEL_ARTEN } from '$lib/einzel';
  import { tabelle } from '$lib/tabelle';
  import { istKA, kaWahlOffen, kaNotenProfil, hatNoten, endProfil, npTendenz, PROFIL_NAME } from '$lib/bildungsgang';
  import type { Profil } from '$lib/typen';

  const d = app.d!;
  const kurs = $derived(d.kurse.find((k) => k.id === page.params.id)!);
  const liste = $derived(kurs ? schuelerVon(d, kurs) : []);
  const skala = $derived(SKALA[kurs.profil]);
  const fos = $derived(kurs.profil === 'FOS');
  let breite = $state(1200);
  let tabelleErzwingen = $state(false);
  const alsListe = $derived(breite < 720 && !tabelleErzwingen);

  const spalten = $derived({
    klausuren: kurs.leistungen.filter((l) => l.gruppe === 'klausuren'),
    mitarbeit: kurs.leistungen.filter((l) => l.gruppe === 'mitarbeit'),
    sl: kurs.leistungen.filter((l) => l.gruppe === 'sl')
  });
  // Monatsnoten (mündlich) sind zugeklappt, nur der Ø ist zu sehen; ein Tipp klappt auf (E148).
  // Gemerkt je Klasse und Gerät, denn am iPad hochkant passt weniger als am Rechner.
  const KLAPP = 'leo-muendlich-offen';
  const offeneKlassen = (): string[] => { try { return JSON.parse(localStorage.getItem(geraeteKey(KLAPP)) ?? '[]'); } catch { return []; } };
  let muendlichOffen = $state(offeneKlassen().includes(page.params.id ?? ''));
  function muendlichUmschalten() {
    muendlichOffen = !muendlichOffen;
    const rest = offeneKlassen().filter((id) => id !== kurs.id);
    try { localStorage.setItem(geraeteKey(KLAPP), JSON.stringify(muendlichOffen ? [...rest, kurs.id] : rest)); } catch { /* privat */ }
  }
  /** Sichtbare Spalten je Gruppe */
  const sicht = $derived({ klausuren: spalten.klausuren, mitarbeit: muendlichOffen ? spalten.mitarbeit : [], sl: spalten.sl });
  // Reihenfolge der Eingabespalten für die Tastatur (nur sichtbare)
  const eingabeSpalten = $derived([...sicht.klausuren, ...sicht.mitarbeit, ...sicht.sl].filter((l) => !l.sammel)); // Sammelspalte (E175) ohne Tippfeld
  // Sammelspalte „Einzelleistungen“ (E175): Klick zeigt die einzelnen Einträge, dort auch hinzufügen und löschen
  let sammel = $state<{ s: Schueler } | null>(null);
  let sammelArt = $state('Abfrage');
  let sammelWert = $state('');
  function sammelDazu() {
    if (!sammel || sammelWert === '') return;
    einzelDazu(kurs, sammel.s.id, { id: neueId(), datum: heuteISO(), art: sammelArt.trim() || 'Einzelleistung', wert: Number(sammelWert) }, neueId());
    sammelWert = '';
    speichern();
  }
  function sammelWeg(id: string) {
    if (!sammel) return;
    einzelWeg(kurs, sammel.s.id, id);
    speichern();
  }
  const komma = (x: number) => String(x).replace('.', ',');
  const ergebnisse = $derived(Object.fromEntries(liste.map((s) => [s.id, rechne(kurs, s.id)])));
  let sortierung = $state<SortierArt>('name');
  let filter = $state<FilterArt>('alle');
  const sichtAlle = $derived([...sicht.klausuren, ...sicht.mitarbeit, ...sicht.sl]);
  const angezeigteListe = $derived(schuelerSortieren(schuelerFiltern(liste, kurs, ergebnisse, sichtAlle, filter), kurs, ergebnisse, sortierung));
  const g = $derived(kurs.gewichte);
  const pz = (a: number, b: number) => Math.round((a / (a + b || 1)) * 100) + ' %';
  const gewText = (x: number | null | undefined) => ((x ?? 1) === 1 ? '' : '×' + x!.toLocaleString('de-DE'));

  // ---------- Zellen bearbeiten ----------
  const zelle = (l: Leistung, s: Schueler): Zelle | undefined => kurs.zellen[zellSchluessel(l.id, s.id)];
  const anzeige = (z?: Zelle) => (z?.status ? z.status : z?.wert !== undefined ? String(z.wert) : '');
  let aktiv = $state<{ l: Leistung; s: Schueler } | null>(null);
  // Nachschreiben (F8): Fälle dieser Klasse, auch aus den Fehlzeiten bei noch leerer Zelle
  const faelle = $derived(new Map(nachschreibLage(d).faelle.filter((f) => f.kurs.id === kurs.id).map((f) => [f.key, f])));
  const fallVon = (l: Leistung, s: Schueler) => faelle.get(fallSchluessel(kurs.id, l.id, s.id));
  const grob = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

  function setzen(l: Leistung, s: Schueler, eingabe: string): boolean {
    const t = eingabe.trim().toUpperCase().replace(',', '.');
    const key = zellSchluessel(l.id, s.id);
    const alt = kurs.zellen[key] ? { ...kurs.zellen[key] } : undefined;
    const behalte = { gewicht: alt?.gewicht, stern: alt?.stern, aufgaben: alt?.aufgaben, punkte: alt?.punkte };
    const vorher = rechne(kurs, s.id).gesamt;
    let neu: Zelle | undefined;
    if (t === '') neu = behalte.gewicht || behalte.stern || behalte.aufgaben || behalte.punkte !== undefined ? { ...behalte } : undefined;
    else if (t === 'E' || t === 'UE') neu = { ...behalte, status: t };
    else if (t === '?' || t === 'OFFEN') neu = { ...behalte, status: 'offen' }; // gefehlt, Status ungeklärt (E104)
    else if (/%$|\//.test(t)) {
      // Prozentrechner in der Zelle (E154): „72 %“ oder „34/40“ (Punkte von Höchstpunktzahl) → Prozent und Note nach Schlüssel
      const m = t.match(/^(\d+(?:\.\d+)?)\s*(?:%|\/\s*(\d+(?:\.\d+)?))$/);
      const p = m ? (m[2] !== undefined ? prozentAusPunkten(Number(m[1]), Number(m[2])) : Math.floor(Number(m[1]) + 1e-9)) : null;
      if (p === null || p > 100) {
        zeige('Prozent als „72 %“ oder Punkte als „34/40“ eingeben (höchstens 100 %)');
        return false;
      }
      neu = { ...behalte, wert: kurs.profil === 'FOS' ? prozentZuNp(p / 100) : prozentZuOszNote(p), prozent: p };
    }
    else {
      const n = Number(t);
      if (!Number.isInteger(n) || n < skala.min || n > skala.max) {
        zeige(`Bitte ${skala.min} bis ${skala.max}, Prozent (72 %), Punkte (34/40), E, UE oder ? (offen) eingeben`);
        return false;
      }
      neu = { ...behalte, wert: n };
    }
    if (neu) {
      for (const k of Object.keys(neu) as (keyof Zelle)[]) if (neu[k] === undefined) delete neu[k];
      kurs.zellen[key] = neu;
    } else delete kurs.zellen[key];
    if (JSON.stringify(alt) !== JSON.stringify(neu)) {
      speichern();
      // Rutscht die Gesamtnote damit unter die Grenze oder wieder darüber? Kurzer Hinweis unten, kein Dialog (P11, Q6, E163)
      const nachher = rechne(kurs, s.id).gesamt;
      const wechsel = grenzWechsel(kurs.profil, vorher, nachher);
      if (wechsel && nachher !== null) zeige(grenzText(kurs.profil, kurz(s), nachher, wechsel), () => {
        if (alt) kurs.zellen[key] = alt; else delete kurs.zellen[key];
        speichern();
      });
    }
    return true;
  }

  function feld(li: number, si: number) {
    return document.querySelector<HTMLInputElement>(`input[data-p="${li}-${si}"]`);
  }
  function taste(ev: KeyboardEvent, li: number, si: number) {
    const ziel = ev.currentTarget as HTMLInputElement;
    const weiter = (dl: number, ds: number) => {
      const f = feld(li + dl, si + ds);
      if (f) { ev.preventDefault(); f.focus(); }
    };
    if (ev.key === 'Enter' || ev.key === 'ArrowDown') { if (uebernehmen(eingabeSpalten[li], angezeigteListe[si], ziel.value)) weiter(0, ev.shiftKey && ev.key === 'Enter' ? -1 : 1); }
    else if (ev.key === 'ArrowUp') { uebernehmen(eingabeSpalten[li], angezeigteListe[si], ziel.value); weiter(0, -1); }
    else if (ev.key === 'ArrowRight' && ziel.selectionStart === ziel.value.length) { uebernehmen(eingabeSpalten[li], angezeigteListe[si], ziel.value); weiter(1, 0); }
    else if (ev.key === 'ArrowLeft' && ziel.selectionStart === 0) { uebernehmen(eingabeSpalten[li], angezeigteListe[si], ziel.value); weiter(-1, 0); }
    else if (ev.key === 'Escape') { ziel.value = anzeige(zelle(eingabeSpalten[li], angezeigteListe[si])); ziel.blur(); }
  }
  /** Feldinhalt übernehmen. Unverändert = nichts tun: sonst würde „2“ eine aus 34/40 berechnete Zelle zur reinen Note machen und die Prozent verlieren (E204). */
  function uebernehmen(l: Leistung, s: Schueler, wert: string): boolean {
    if (wert === anzeige(zelle(l, s))) return true;
    return setzen(l, s, umdeuten(l, wert));
  }
  function verlassen(ev: FocusEvent, l: Leistung, s: Schueler) {
    const f = ev.currentTarget as HTMLInputElement;
    if (!uebernehmen(l, s, f.value)) f.value = anzeige(zelle(l, s));
    // Antippen am Tablet nimmt der Zelle den Fokus, ohne ihn an den Knopf zu geben: Berührung der Leiste hält sie offen (E204)
    setTimeout(() => { if (Date.now() - leisteBeruehrt > 800 && !document.activeElement?.closest('.notenleiste, input[data-p]')) aktiv = null; }, 50);
  }
  // Notenleiste (Tablet/Handy und Maus): Wert setzen und eine Zeile weiter
  function leiste(wert: string) {
    if (!aktiv) return;
    const li = eingabeSpalten.indexOf(aktiv.l);
    const si = angezeigteListe.indexOf(aktiv.s);
    const { l, s } = aktiv;
    if (!setzen(l, s, wert)) return;
    // Das Feld zeigt den neuen Wert erst nach dem nächsten Zeichnen. Beim Weiterspringen löst der Fokuswechsel sofort
    // `verlassen` aus, das den alten Feldinhalt zurückschrieb: Die Leiste trug so nie etwas ein (28.11.2026).
    const jetzt = feld(li, si);
    if (jetzt) jetzt.value = anzeige(zelle(l, s));
    const f = feld(li, si + 1) ?? jetzt;
    f?.focus({ preventScroll: true });
    f?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); // scroll-margin hält die Zelle über dem Tippfeld
  }
  // ---------- Tippfeld (E204): Punkte/Note antippen, erreichte Punktzahl oder Prozent über den Ziffernblock ----------
  type Modus = 'stufe' | 'punkte' | 'prozent';
  let modusJe = $state<Record<string, Modus>>({});
  const modus = $derived<Modus>(aktiv ? (modusJe[aktiv.l.id] ?? (aktiv.l.maxPunkte ? 'punkte' : 'stufe')) : 'stufe');
  let puffer = $state('');
  let pufferFuer = '';
  $effect(() => { const k = aktiv ? `${aktiv.l.id}|${aktiv.s.id}` : ''; if (k !== pufferFuer) { pufferFuer = k; puffer = ''; } });
  /** Reine Zahl im Modus Erreicht/% so deuten, wie das Tippfeld es anzeigt (auch beim Eintippen in die Zelle). */
  function umdeuten(l: Leistung, roh: string): string {
    const t = roh.trim().replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(t)) return roh;
    const m = modusJe[l.id] ?? (l.maxPunkte ? 'punkte' : 'stufe');
    if (m === 'punkte' && l.maxPunkte) return `${t}/${l.maxPunkte}`;
    if (m === 'prozent') return `${t} %`;
    return roh;
  }
  /** Vorschau für den Puffer: Prozent und Note bzw. Notenpunkte nach Schlüssel, oder ein Hinweis. */
  const vorschau = $derived.by(() => {
    if (!aktiv || modus === 'stufe' || puffer === '') return null;
    const n = Number(puffer.replace(',', '.'));
    if (!Number.isFinite(n)) return null;
    const max = aktiv.l.maxPunkte;
    if (modus === 'punkte' && !max) return { fehler: 'Erst die Höchstpunktzahl eintragen' };
    const p = modus === 'punkte' ? prozentAusPunkten(n, max!) : Math.floor(n + 1e-9);
    if (p === null || p > 100) return { fehler: modus === 'punkte' ? `Höchstens ${max} Punkte` : 'Höchstens 100 %' };
    return { p, wert: fos ? prozentZuNp(p / 100) : prozentZuOszNote(p) };
  });
  function tippe(z: string) {
    if (z === '⌫') puffer = puffer.slice(0, -1);
    else if (z === ',') { if (!puffer.includes(',') && modus === 'punkte') puffer = (puffer || '0') + ','; }
    else if (puffer.replace(',', '').length < 5) puffer = puffer === '0' ? z : puffer + z;
  }
  function weiterMitPuffer() {
    if (!aktiv) return;
    if (puffer === '') { leiste(anzeigeRoh(zelle(aktiv.l, aktiv.s))); return; }
    if (!vorschau || 'fehler' in vorschau) { if (vorschau && 'fehler' in vorschau) zeige(vorschau.fehler ?? ""); return; }
    const t = puffer.replace(',', '.');
    leiste(modus === 'punkte' ? `${t}/${aktiv.l.maxPunkte}` : `${t} %`);
  }
  // Leerer Puffer + Weiter: Zelle bleibt, wie sie ist (auch Prozentwerte, die die Anzeige nur als Note zeigt)
  const anzeigeRoh = (z?: Zelle) => (z?.prozent !== undefined && !z.status ? `${z.prozent} %` : anzeige(z));
  function maxSetzen(l: Leistung, roh: string) {
    const n = Number(roh.trim().replace(',', '.'));
    if (roh.trim() === '') delete l.maxPunkte; else if (Number.isFinite(n) && n > 0) l.maxPunkte = n; else return;
    speichern();
  }
  let sternText = $state('');
  let sternOffen = $state(false);
  let mehrOffen = $state(false);
  let leisteBeruehrt = 0;
  // Tippen außerhalb von Leiste und Zellen schließt die Leiste (am Tablet hat die Zelle dann oft keinen Fokus mehr)
  $effect(() => {
    if (!aktiv) return;
    const weg = (e: PointerEvent) => { if (!(e.target as HTMLElement | null)?.closest('.notenleiste, input[data-p]')) aktiv = null; };
    document.addEventListener('pointerdown', weg);
    return () => document.removeEventListener('pointerdown', weg);
  });
  function stern() {
    if (!aktiv) return;
    const z = (kurs.zellen[zellSchluessel(aktiv.l.id, aktiv.s.id)] ??= {});
    if (sternText.trim()) z.stern = sternText.trim(); else delete z.stern;
    sternOffen = false;
    speichern();
  }
  function einzelgewicht(x: number | null) {
    if (!aktiv) return;
    const z = (kurs.zellen[zellSchluessel(aktiv.l.id, aktiv.s.id)] ??= {});
    if (x === null) delete z.gewicht; else z.gewicht = x;
    speichern();
  }

  // ---------- Ø-Kachel (Feedback 9): Mouse-over zeigt die Noten, Klick hält sie offen mit Was-wäre-wenn ----------
  let kachel = $state<{ s: Schueler; gruppe: Gruppe; x: number; y: number; oben: boolean; fest: boolean } | null>(null);
  let kz: ReturnType<typeof setTimeout> | undefined;
  const fein = typeof matchMedia !== 'undefined' && matchMedia('(hover: hover)').matches;
  function kachelAuf(ev: Event, s: Schueler, gruppe: Gruppe, fest: boolean) {
    if (!fest && (!fein || kachel?.fest)) return;
    clearTimeout(kz);
    const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    const oben = r.bottom > innerHeight * 0.55;
    const setzen = () => (kachel = { s, gruppe, x: Math.max(12, Math.min(innerWidth - 452, r.left - 160)), y: oben ? innerHeight - r.top + 6 : r.bottom + 6, oben, fest });
    if (fest) setzen(); else kz = setTimeout(setzen, 250);
  }
  function kachelWeg() {
    clearTimeout(kz);
    if (kachel && !kachel.fest) kz = setTimeout(() => { if (kachel && !kachel.fest) kachel = null; }, 200);
  }
  const GN: Record<Gruppe, string> = { klausuren: 'Klausuren', mitarbeit: 'Mündliche Leistungen', sl: 'Tests und Sonstiges' };

  // ---------- Dialoge ----------
  function dialogFokus(el: HTMLElement) {
    const vorher = document.activeElement;
    const ziele = () => Array.from(el.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, [tabindex], summary'
    )).filter(x => x.tabIndex >= 0 && !x.matches(':disabled') && x.getClientRects().length);
    function tab(ev: KeyboardEvent) {
      if (ev.key !== 'Tab' || ev.defaultPrevented) return;
      const liste = ziele();
      const rand = ev.shiftKey ? liste[0] : liste.at(-1);
      if (document.activeElement === rand || document.activeElement === el) {
        ev.preventDefault();
        ((ev.shiftKey ? liste.at(-1) : liste[0]) ?? el).focus();
      }
    }
    el.addEventListener('keydown', tab);
    (ziele()[0] ?? el).focus();
    return { destroy() {
      el.removeEventListener('keydown', tab);
      if (vorher instanceof HTMLElement && vorher.isConnected) vorher.focus();
    } };
  }
  let dlg = $state<null | 'neu' | 'gewichte' | 'monat' | { l: Leistung } | { s: Schueler }>(null);
  const ARTEN = [
    { art: 'Klausur', gruppe: 'klausuren' as Gruppe },
    { art: 'Test', gruppe: 'sl' as Gruppe },
    { art: 'Präsentation', gruppe: 'sl' as Gruppe },
    { art: 'Abgabe', gruppe: 'sl' as Gruppe },
    { art: 'Referat', gruppe: 'sl' as Gruppe },
    { art: VERSPAETUNGSTEST, gruppe: 'sl' as Gruppe },
    { art: 'Sonstiges', gruppe: 'sl' as Gruppe }
  ];
  let neu = $state({ art: 'Test', name: '', datum: '', gewicht: 1 });
  // N22: Gesamtnoten beim Öffnen der Spalte merken, um die Wirkung eines anderen Gewichts zu zeigen
  let vorGewicht = $state<Record<string, number | null>>({});
  let altesGewicht = $state(1);
  $effect(() => { if (dlg && typeof dlg === 'object' && 'l' in dlg) { const l = dlg.l; untrack(() => { altesGewicht = spaltenGewicht(l); vorGewicht = Object.fromEntries(liste.map((s) => [s.id, rechne(kurs, s.id).gesamt])); }); } });
  function gewichtWirkung() {
    const paare = liste.flatMap((s) => { const a = vorGewicht[s.id], b = rechne(kurs, s.id).gesamt; return a === null || a === undefined || b === null ? [] : [{ a, b }]; });
    const anders = paare.filter((p) => Math.abs(p.a - p.b) > 1e-9).length;
    const mitte = (w: number[]) => zahl(w.reduce((x, y) => x + y, 0) / w.length);
    return { anders, davor: anders ? mitte(paare.map((p) => p.a)) : '', jetzt: anders ? mitte(paare.map((p) => p.b)) : '' };
  }
  function neueAnlegen() {
    const a = ARTEN.find((x) => x.art === neu.art)!;
    const anzahl = kurs.leistungen.filter((l) => l.art === neu.art).length + 1;
    // Verspätungstest ohne Datum: heute, sonst weiß „Alle füllen“ nicht, wer zu spät war (E155)
    const datum = neu.datum || (neu.art === VERSPAETUNGSTEST ? heuteISO() : undefined);
    const l: Leistung = { id: neueId(), name: neu.name.trim() || `${neu.art} ${anzahl}`, art: neu.art, gruppe: a.gruppe, gewicht: gewichtAus(String(neu.gewicht ?? '')) ?? 1, datum };
    const letzte = kurs.leistungen.findLastIndex((x) => x.gruppe === a.gruppe);
    kurs.leistungen.splice(letzte + 1, 0, l);
    speichern();
    dlg = istVerspaetungstest(l) ? { l } : null; // gleich weiter zu „Alle füllen“
    neu = { art: 'Test', name: '', datum: '', gewicht: 1 };
    zeige(`${l.name} angelegt`, () => { kurs.leistungen.splice(kurs.leistungen.indexOf(l), 1); speichern(); });
  }
  function loeschen(l: Leistung) {
    const i = kurs.leistungen.indexOf(l);
    const zellen = Object.fromEntries(Object.entries(kurs.zellen).filter(([k]) => k.startsWith(l.id + ':')));
    kurs.leistungen.splice(i, 1);
    for (const k of Object.keys(zellen)) delete kurs.zellen[k];
    speichern();
    dlg = null;
    zeige(`${l.name} gelöscht`, () => { kurs.leistungen.splice(i, 0, l); Object.assign(kurs.zellen, zellen); speichern(); });
  }

  // Monatsnote aus Smileys vorschlagen (E68)
  let monat = $state(new Date().toISOString().slice(0, 7));
  const monatSpalte = $derived(spalten.mitarbeit.find((l) => l.monat === monat));
  const vorschlaege = $derived(
    liste.map((s) => {
      const stufen = jeSchueler(d.mitarbeit, kurs.id, s.id).filter((e) => e.zeit.startsWith(monat)).map((e) => e.stufe);
      // Raster-Einschätzung des Monats geht vor (E110)
      const ein = einschaetzungVon(kurs, monat, s.id);
      const r = ein ? rasterErgebnis(rasterDerEinschaetzung(d, kurs, ein), ein.stufen, kurs.profil, kurs) : null;
      const v = r?.note != null ? { note: r.smiley!, wert: r.note } : monatsVorschlag(kurs.profil, stufen);
      return { s, n: stufen.length, v, raster: r?.note != null, wenig: stufen.length < mindestSmileys(kurs), spaet: verspaetungenImMonat(d, kurs.id, s.id, monat) };
    })
  );
  let geaendert = $state<Record<string, string>>({});
  /** Was „Alle übernehmen“ einträgt: nur leere Felder und selbst geänderte Vorschläge. Vorhandene Noten bleiben, ✓ ersetzt einzeln. */
  const monatStand = (sid: string) => monatSpalte && kurs.zellen[zellSchluessel(monatSpalte.id, sid)];
  const monatOffen = $derived(vorschlaege.filter((r) => {
    const z = monatStand(r.s.id);
    return !!geaendert[r.s.id] || (!!r.v && z?.wert === undefined && !z?.status);
  }));
  function monatUebernehmen(sid?: string) {
    const ziel = sid ? vorschlaege.filter((r) => r.s.id === sid) : monatOffen;
    if (!ziel.length) return;
    let l = monatSpalte;
    if (!l) {
      l = { id: monatsId(kurs, monat, neueId), name: new Date(monat + '-01').toLocaleDateString('de-DE', { month: 'short' }).replace('.', ''), art: 'Monatsnote', gruppe: 'mitarbeit', gewicht: 1, monat };
      kurs.leistungen.splice(kurs.leistungen.findLastIndex((x) => x.gruppe === 'mitarbeit') + 1, 0, l);
    }
    for (const r of ziel) {
      const w = geaendert[r.s.id] ?? (r.v ? String(r.v.wert) : '');
      if (w !== '') setzen(l, r.s, w);
    }
    speichern();
    if (!sid) { dlg = null; zeige(`Monatsnoten ${l.name}: ${ziel.length} eingetragen`); }
  }
  if (page.url.searchParams.has('monatsnote')) dlg = 'monat';
  // Aus der Tagesübersicht: neue Leistung für heute anlegen
  function neuFuerHeute() {
    const h = new Date();
    neu.datum = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
    dlg = 'neu';
  }
  if (page.url.searchParams.has('neu')) neuFuerHeute();

  // „Alle füllen“ nur beim Verspätungstest (P9, E155): Pünktliche voller Wert, Verspätete der niedrigste, Fehlende leer
  const kurz = $derived(kurznameIn(liste, d.einstellungen.kurzname));
  const besterWert = $derived(fos ? skala.max : skala.min);
  const schlechtesterWert = $derived(fos ? skala.min : skala.max);
  let fuellWert = $state<number | null>(null);
  function fuellen(l: Leistung) {
    const p = fuellPlan(d, kurs, l, liste.map((s) => s.id));
    const w = fuellWert ?? besterWert;
    const zurueck = spalteFuellen(kurs, l, p, w, schlechtesterWert);
    speichern();
    dlg = null;
    fuellWert = null;
    zeige(`${l.name}: ${p.voll.length}× ${w}${p.spaet.length ? `, ${p.spaet.length}× ${schlechtesterWert} (verspätet)` : ''} eingetragen`, () => { zurueck(); speichern(); });
  }

  // Weitermachen (P10, E155): Heute verlinkt angefangene Spalten mit ?spalte=…, der Cursor steht im ersten leeren Feld
  onMount(async () => {
    const sp = page.url.searchParams.get('spalte');
    if (!sp) return;
    tabelleErzwingen = true;
    await tick();
    const li = eingabeSpalten.findIndex((l) => l.id === sp);
    if (li < 0) return;
    const si = angezeigteListe.findIndex((s) => { const z = zelle(eingabeSpalten[li], s); return z?.wert === undefined && !z?.status; });
    const f = feld(li, Math.max(0, si));
    f?.scrollIntoView({ block: 'center', inline: 'center' });
    f?.focus();
  });

  // Endnote festlegen (E40, E46)
  function festlegen(s: Schueler, n: number | null) {
    if (n === null) delete kurs.endnoten[s.id]; else kurs.endnoten[s.id] = n;
    speichern();
  }
  function schemaWaehlen(p: Profil) {
    const vorher = kurs!.profil;
    kurs!.profil = p;
    kurs!.profilFest = true;
    speichern();
    zeige(p === 'FOS' ? `${kurs!.name}: Punkte 0–15, Halbjahresnote 1–6.` : `${kurs!.name}: Noten 1–6.`, vorher !== p ? () => { kurs!.profil = vorher; kurs!.profilFest = false; speichern(); } : undefined);
  }
  const endSkala = $derived(SKALA[endProfil(kurs!)]);
  const kaNote = $derived(endProfil(kurs!) !== kurs!.profil); // KA mit Punkten: Halbjahresnote 1–6
  const ost = (x: number | null) => (x !== null && !bestanden(kurs.profil, x) ? 'warn' : '');
  // Fehlende Werte je angefangener Spalte (P11, Q5, E163); wer am Tag fehlte, regelt das Nachschreiben
  const fehlend = $derived(Object.fromEntries(kurs.leistungen.map((l) => [l.id, fehlendInSpalte(kurs, l, liste.map((s) => s.id), d.fehlzeiten)])));
  async function zuLuecke(l: Leistung) {
    if (l.gruppe === 'mitarbeit' && !muendlichOffen) { muendlichUmschalten(); await tick(); }
    const si = angezeigteListe.findIndex((s) => s.id === fehlend[l.id]?.[0]);
    const f = feld(eingabeSpalten.indexOf(l), Math.max(0, si));
    f?.scrollIntoView({ block: 'center', inline: 'center' });
    f?.focus();
  }
  const spaltenSchnitt = (l: Leistung) => mittel(liste.map((s) => ({ wert: zellWert(kurs.profil, zelle(l, s)), gewicht: 1 })));
  async function tabelleKopieren() {
    try { await navigator.clipboard.writeText(notenTabelle(kurs, liste)); zeige('Notenbuch kopiert. In Excel einfügen mit Strg+V.'); }
    catch { zeige('Kopieren ging nicht.'); }
  }
  const gefuellt = (l: Leistung) => liste.filter((s) => { const z = zelle(l, s); return z?.wert !== undefined || !!z?.status; }).length;
</script>

<svelte:window bind:innerWidth={breite} onkeydown={(ev) => {
    if (dlg && ev.key === 'Escape' && !ev.defaultPrevented) dlg = null;
  }} />
<svelte:head><title>{kurs?.name} · Noten</title></svelte:head>

{#if kurs}
  <KursKopf {kurs} aktiv="noten">
    {#snippet rechts()}
      {#if undoVerlauf.n}
        <button class="pille" onclick={rueckgaengig} title={sichtschutz.an ? "Rückgängig (Strg+Z)" : "Rückgängig (Strg+Z): " + undoVerlauf.text}>↶ Rückgängig{#if undoVerlauf.n > 1} <span class="klein leise">({undoVerlauf.n})</span>{/if}</button>
      {/if}
      <button class="pille" onclick={() => (dlg = 'gewichte')}>Profil <b>{kurs.profil}</b> · Gewichte</button>
      <!-- Selteneres hinter „Mehr zur Klasse“ (UI-Runde 01.12.): der Kopf läuft sonst schon am PC über -->
      <MehrMenue text="Mehr zur Klasse">
        {#if istAn(d.einstellungen, 'muendlich')}<button class="pille" onclick={() => (dlg = 'monat')}>Monatsnote vorschlagen</button>{/if}
        {#if istAn(d.einstellungen, 'ewh')}<a class="pille" href="/ewh/{kurs.id}">Aus EWH übernehmen</a>{/if}
        {#if istAn(d.einstellungen, 'import')}<a class="pille" href="/import?kurs={kurs.id}">Aus Datei übernehmen</a>{/if}
        {#if istAn(d.einstellungen, 'kannliste')}<a class="pille" href="/kannliste/{kurs.id}">Kann-Liste</a>{/if}
        {#if istAn(d.einstellungen, 'gespraech')}<a class="pille" href="/notenstand/{kurs.id}">Notenstand</a><a class="pille" href="/vertretung/{kurs.id}">Vertretung</a>{/if}
        <a class="pille" href="/halbjahr/{kurs.id}">Notenschluss</a>
        {#if liste.length && !sichtschutz.an}<button class="pille" onclick={tabelleKopieren}>Für Excel kopieren</button>{/if}
        {#if kurs.halbjahre?.length}<a class="pille" href="/halbjahr/archiv/{kurs.id}">Archiv {kurs.halbjahre[0].name}</a>{/if}
      </MehrMenue>
      <button class="knopf haupt" onclick={() => (dlg = 'neu')}>+ Leistung</button>
    {/snippet}
  </KursKopf>

  <div class="seite">
    {#if kaWahlOffen(kurs)}
      {@const noten = kaNotenProfil(kurs.fach)}
      {@const mitNoten = hatNoten(kurs)}
      <!-- KA-Klassen (Doppelqualifikation, E213): einmal fragen, wie die Einzelleistungen bewertet werden -->
      <section class="karte ka-hinweis">
        <p><b>Wie bewertest du die Einzelleistungen in {kurs.name}?</b> {kurs.klasse} ist eine Doppelqualifikationsklasse: Die Halbjahresnote ist immer eine Note 1–6. Klausuren und Tests kannst du in Punkten oder in Noten eintragen.</p>
        <div class="zeile">
          <button class="pille" aria-pressed={kurs.profil === 'FOS'} onclick={() => schemaWaehlen('FOS')}>Punkte 0–15 <span class="klein leise">(L.E.O. schlägt am Ende die Note 1–6 mit Tendenz vor)</span></button>
          <button class="pille" aria-pressed={kurs.profil === noten} onclick={() => schemaWaehlen(noten)}>Noten 1–6 <span class="klein leise">({noten === 'FHR' ? 'Notenschnitt ohne Prozente' : 'Prozente wie die UPZ'})</span></button>
        </div>
        {#if mitNoten}<p class="klein leise">Es sind schon Werte eingetragen ({kurs.profil === 'FOS' ? 'Punkte' : 'Noten'}). Beim Wechsel zwischen Punkten und Noten werden sie nicht umgerechnet.</p>{/if}
      </section>
    {/if}
    {#if !liste.length}
      <section class="karte leer"><p>Noch keine Schülerinnen und Schüler in dieser Klasse. Unter <a href="/mehr/anmeldungen">Mehr › WebUntis und IServ</a> holst du die Klassenliste aus WebUntis oder aus dem Stammdaten-Export.</p></section>
    {/if}
    {#if liste.length}
      <div class="filterleiste zeile wrap" role="region" aria-label="Sortieren und Filtern">
        <div class="zeile wrap gruppe" role="group" aria-label="Sortieren">
          <span class="klein leise">Sortiert:</span>
          <button class="pille" aria-pressed={sortierung === 'name'} onclick={() => (sortierung = 'name')}>Name</button>
          <button class="pille" aria-pressed={sortierung === 'gesamt_schlecht'} onclick={() => (sortierung = 'gesamt_schlecht')}>Schlechteste zuerst</button>
          <button class="pille" aria-pressed={sortierung === 'gesamt_gut'} onclick={() => (sortierung = 'gesamt_gut')}>Beste zuerst</button>
          {#if sichtAlle.length}
            <select class="pille spaltenwahl" aria-label="Nach Spalte sortieren" value={sortierung.startsWith('spalte:') ? sortierung : ''} onchange={(e) => { const v = (e.currentTarget as HTMLSelectElement).value; sortierung = v ? (v as SortierArt) : 'name'; }}>
              <option value="">Nach Spalte …</option>
              {#each sichtAlle as l (l.id)}<option value="spalte:{l.id}">{l.name}</option>{/each}
            </select>
          {/if}
        </div>
        <div class="zeile wrap gruppe" role="group" aria-label="Filtern">
          <span class="klein leise">Filter:</span>
          <button class="pille" aria-pressed={filter === 'alle'} onclick={() => (filter = 'alle')}>Alle</button>
          <button class="pille" aria-pressed={filter === 'unter_grenze'} onclick={() => (filter = 'unter_grenze')}>Unter Grenze</button>
          <button class="pille" aria-pressed={filter === 'vorbehalt'} onclick={() => (filter = 'vorbehalt')}>Mit Vorbehalt ★</button>
          <button class="pille" aria-pressed={filter === 'fehlend'} onclick={() => (filter = 'fehlend')}>Fehlende Werte</button>
        </div>
      </div>
      {#if filter !== 'alle'}
        <div class="filterhinweis zeile wrap" role="status">
          <span class="klein">Gefiltert ({FILTER_TEXT[filter]}): <b>{angezeigteListe.length}</b> von {liste.length} Schülern sichtbar.</span>
          <button class="pille" onclick={() => (filter = 'alle')}>Filter zurücksetzen</button>
        </div>
      {/if}
    {/if}
    {#if alsListe}
      <div class="karte liste">
        {#each angezeigteListe as s}
          {@const e = ergebnisse[s.id]}
          <a class="lz" href="/schueler/{s.id}?kurs={kurs.id}">
            <div><b class="sensibel-mehr">{name(s)}</b>{#if s.nta}&nbsp;<span class="nta">N</span>{/if}<div class="klein leise sensibel">Kl. {stufenText(e, 'klausuren', fos)} · mündl. {stufenText(e, 'mitarbeit', fos)} {#if mitarbeitTrend(d, kurs.id, s.id)}{@const tr = mitarbeitTrend(d, kurs.id, s.id)}<span class="trend {tr}" title="{tr} als im Vormonat">{PFEIL[tr]}</span>{/if} · Tests {stufenText(e, 'sl', fos)}{#each warnungen(kurs, e) as w} · <span class="w-{w.art}">{w.text}</span>{/each}</div></div>
            <div class="lnote zahl sensibel {ost(e.gesamt)}">{wertText(e.gesamt)}{#if !fos && e.prozent?.gesamt != null}<span class="klein leise"> {e.prozent.gesamt} %</span>{/if}</div>
          </a>
        {/each}
      </div>
      <button class="knopf leise" onclick={() => (tabelleErzwingen = true)}>Ganze Tabelle zeigen</button>
    {:else}
      <div class="tabwrap karte tabrahmen" use:tabelle>
        <table class="zahl">
          <thead>
            <tr>
              <th rowspan="3" class="name kopfname fest">Schüler ({angezeigteListe.length})</th>
              <th colspan={spalten.klausuren.length + 1} rowspan="2" class="gk"><div class="gkb fest">Klausuren</div></th>
              <th colspan={sicht.mitarbeit.length + sicht.sl.length + 2} class="gk"><div class="gkb fest">Sonstige Leistungen (AT)</div></th>
              <th rowspan="3" class="ges kopfges fest-r">Gesamtnote<div class="klein">live · {fos ? 'Notenpunkte' : 'Note'}</div></th>
            </tr>
            <tr>
              <th colspan={sicht.mitarbeit.length + 1} class="gk"><button class="gkb" onclick={() => (dlg = 'gewichte')} title="Gewichtung ändern"><span class="gkt">Mündliche Leistungen</span> <span>{pz(g.mitarbeit, g.sl)} ✎</span></button></th>
              <th colspan={spalten.sl.length + 1} class="gk" class:leer={!spalten.sl.length}><button class="gkb" onclick={() => (dlg = 'gewichte')} title="Gewichtung ändern"><span class="gkt">Tests und Sonstiges</span> <span>{pz(g.sl, g.mitarbeit)} ✎</span></button></th>
            </tr>
            <tr>
              {#each [sicht.klausuren, sicht.mitarbeit, sicht.sl] as gruppe, gi}
                {#each gruppe as l}
                  {@const voll = gefuellt(l)}
                  {@const spOffen = liste.length > 0 && voll < liste.length && !l.sammel}
                  <th class="sp" class:monat={l.gruppe === 'mitarbeit'}>
                    <button onclick={() => (dlg = { l })} title="Name, Datum, Gewicht{spOffen ? ` · ${voll} von ${liste.length} eingetragen` : ''}">{l.name}{#if l.klausur?.abgegeben}<span class="abg" title={l.klausur.genehmigt ? 'genehmigt' : 'eingereicht'}> ✓</span>{/if}<span class="klein leise">{l.datum ? datumKurz(l.datum) : ''} {gewText(l.gewicht)}{#if spOffen}{l.datum || l.gewicht !== 1 ? ' · ' : ''}{voll}/{liste.length}{/if}</span></button>
                    {#if spOffen}<span class="fortschritt" aria-hidden="true"><i style:width="{(voll / liste.length) * 100}%"></i></span>{/if}
                  </th>
                {/each}
                {#if gi === 1 && spalten.mitarbeit.length}
                  <th class="sp schnitt"><button class="klapp" onclick={muendlichUmschalten} aria-expanded={muendlichOffen}
                    title={muendlichOffen ? 'Monatsnoten zuklappen' : 'Monatsnoten zeigen'}>{#if muendlichOffen}◂ Ø{:else}Ø <span class="klein leise">{spalten.mitarbeit.length} Mon. ▸</span>{/if}</button></th>
                {:else}
                  <th class="sp schnitt">Ø</th>
                {/if}
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each angezeigteListe as s, si}
              {@const e = ergebnisse[s.id]}
              <tr class:aktivzeile={aktiv?.s === s}>
                <th class="name fest sensibel-mehr" scope="row"><a href="/schueler/{s.id}?kurs={kurs.id}">{name(s)}</a>{#if s.nta}&nbsp;<span class="nta" title={sichtschutz.an ? undefined : s.nta}>N</span>{/if}<div class="klein leise umbruch">{alter(s) === null ? 'Alter ?' : `${alter(s)} J.`}{#each warnungen(kurs, e) as w} · <span class="w-{w.art} sensibel">{w.text}</span>{/each}</div></th>
                {#each [sicht.klausuren, sicht.mitarbeit, sicht.sl] as gruppe, gi}
                  {#each gruppe as l}
                    {@const z = zelle(l, s)}
                    {@const li = eingabeSpalten.indexOf(l)}
                    {@const fall = l.gruppe === 'klausuren' ? fallVon(l, s) : undefined}
                    <td class="zelle" class:monat={l.gruppe === 'mitarbeit'} class:ue={z?.status === 'UE'} class:e={z?.status === 'E' || z?.status === 'offen' || fall?.quelle === 'fehlzeit'} class:rot={z?.wert !== undefined && !bestanden(kurs.profil, z.wert)}>
                      {#if l.sammel}
                      <button class="sammelz sensibel" onclick={() => (sammel = { s })} title={sichtschutz.an ? undefined : 'Einzelleistungen: ' + (z?.eintraege?.map((x) => `${x.art} ${x.wert}`).join(', ') || 'keine')}>{z?.wert !== undefined ? komma(z.wert) : '·'}{#if z?.eintraege?.length}<span class="anz">{z.eintraege.length}</span>{/if}</button>
                      {:else}
                      <input class="sensibel" data-p="{li}-{si}" size="3" value={anzeige(z)} inputmode={grob ? 'none' : 'text'} autocomplete="off" aria-label={sichtschutz.an ? `Eingabe Zeile ${si+1} Spalte ${li+1}` : `${l.name} ${name(s)}`}
                        onfocus={(ev) => { aktiv = { l, s }; sternText = z?.stern ?? ''; (ev.currentTarget as HTMLInputElement).select(); }}
                        onblur={(ev) => verlassen(ev, l, s)} onkeydown={(ev) => taste(ev, li, si)} placeholder={fall?.quelle === 'fehlzeit' ? 'fehlte' : '·'} title={!sichtschutz.an && fall ? (fall.termin ? `Nachschreiben ${datumWt(fall.termin.datum)} ${fall.termin.beginn}` : 'Nachschreiben: noch kein Termin') : undefined} />
                      {/if}
                      {#if fall?.termin}<span class="nt" aria-hidden="true">{datumKurz(fall.termin.datum)}</span>{/if}
                      {#if z?.stern}<span class="stern sensibel" title={sichtschutz.an ? undefined : z.stern}>★</span>{/if}
                      {#if z?.prozent !== undefined}<span class="pz sensibel" title={sichtschutz.an ? undefined : `aus ${z.prozent} % berechnet`}>{z.prozent}%</span>{/if}
                      {#if z?.gewicht !== undefined}<span class="eg">{gewText(z.gewicht) || '×1'}</span>{/if}
                    </td>
                  {/each}
                  {@const w = gi === 0 ? e.klausuren : gi === 1 ? e.mitarbeit : e.sl}
                  {@const gr = (['klausuren', 'mitarbeit', 'sl'] as const)[gi]}
                  <td class="schnitt"><button class="ber sensibel {stufeUnter(kurs.profil, w, e.prozent?.[gr]) ? 'warn' : ''}" onclick={(ev) => kachelAuf(ev, s, gr, true)} onmouseenter={(ev) => kachelAuf(ev, s, gr, false)} onmouseleave={kachelWeg}>{#if w === null}·{:else if !fos && gr !== 'mitarbeit' && e.prozent?.[gr] != null}{w}<span class="pzs">{e.prozent[gr]} %</span>{:else}{zahl(w)}{#if fos && !Number.isInteger(w)}<span class="pzs">→ {kaufm(w)}</span>{/if}{/if}</button></td>
                {/each}
                <td class="ges fest-r">
                  <button class="gesb sensibel" onclick={() => (dlg = { s })}>
                    {#if fos}
                      <span class="gn {ost(e.gesamt)}">{wertText(e.gesamt)}</span>
                      <span class="klein">{kurs.endnoten[s.id] !== undefined ? `festgelegt ${kurs.endnoten[s.id]}` : kaNote && e.gesamt !== null ? `Note ${npTendenz(e.gesamt, e.gesamtExakt).note}${npTendenz(e.gesamt, e.gesamtExakt).tendenz ? ` → ${npTendenz(e.gesamt, e.gesamtExakt).tendenz}` : ''}` : `ungerundet ${zahl(e.gesamtExakt)}`}</span>
                    {:else}
                      <span class="gn {ost(e.gesamt)}">{wertText(e.gesamt)}</span>
                      <span class="klein">{kurs.endnoten[s.id] !== undefined ? `festgelegt ${kurs.endnoten[s.id]}` : e.prozent?.gesamt != null ? `${e.prozent.gesamt} %` : ''}</span>
                    {/if}
                    {#if kurs.endnoten[s.id] !== undefined && !e.vorschlag.includes(kurs.endnoten[s.id])}<span class="klein hinweis">★ Rechnung geändert</span>{/if}
                  </button>
                </td>
              </tr>
            {/each}
          </tbody>
          <tfoot>
            <tr>
              <th class="name leise fest">Ø Klasse</th>
              {#each [sicht.klausuren, sicht.mitarbeit, sicht.sl] as gruppe}
                {#each gruppe as l}
                  {@const f = fehlend[l.id] ?? []}
                  <td class="leise"><span class="sensibel">{zahl(spaltenSchnitt(l), 1)}</span>{#if f.length}<button class="fehlt" title={sichtschutz.an ? undefined : "Noch ohne Wert: " + f.map((sid) => kurz(liste.find((x) => x.id === sid)!)).join(', ')} onclick={() => zuLuecke(l)}>{fehltText(f.length)}</button>{/if}</td>
                {/each}
                <td></td>
              {/each}
              <td class="ges fest-r"></td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p class="klein leise">Eintippen wie in Excel: Zahl, Prozent (72 %), Punkte (34/40), E, UE oder ? (offen = gefehlt, Status ungeklärt, darf nachschreiben), <kbd class="taste">Enter</kbd> oder <kbd class="taste">↑</kbd><kbd class="taste">↓</kbd><kbd class="taste">←</kbd><kbd class="taste">→</kbd> springen weiter, <kbd class="taste">Esc</kbd> bricht ab. Klick auf eine Spalte ändert Name, Datum und Gewicht, Klick auf die Gesamtnote zeigt den Rechenweg.</p>
    {/if}
  </div>

  {#if aktiv}
    {@const z = zelle(aktiv.l, aktiv.s)}
    {@const fall = aktiv.l.gruppe === 'klausuren' ? fallVon(aktiv.l, aktiv.s) : undefined}
    <div class="notenleiste schweben sensibel" inert={sichtschutz.an} role="toolbar" aria-label="Notenleiste" tabindex="-1" onpointerdown={() => (leisteBeruehrt = Date.now())} onmousedown={(e) => { if (!(e.target as HTMLElement).closest('input')) e.preventDefault(); }}>
      <div class="kopfzeile klein"><b>{name(aktiv.s)}</b> · {aktiv.l.name}
        {#if fall && istAn(d.einstellungen, 'nachschreiben')}· <a href="/nachschreiben?{fall.termin ? `kurs=${kurs.id}` : `fall=${encodeURIComponent(fall.key)}`}">{fall.termin ? `Nachschreiben ${datumWt(fall.termin.datum)} ${fall.termin.beginn}, Raum ${fall.termin.raum}` : `${fall.quelle === 'fehlzeit' ? `fehlte (${fall.status === 'offen' ? 'offen' : 'E'})` : fall.status === 'offen' ? 'offen' : 'E'}: Nachschreibetermin festlegen ›`}</a>{/if}
        <button class="x zu" aria-label="Notenleiste schließen" onclick={() => (aktiv = null)}>✕</button>
      </div>
      <div class="tippfeld">
        <div class="tf-links">
          <div class="seg" role="group" aria-label="Eingabeart">
            <button aria-pressed={modus === 'stufe'} onclick={() => (modusJe[aktiv!.l.id] = 'stufe')}>{fos ? 'Punkte' : 'Note'}</button>
            <button aria-pressed={modus === 'punkte'} onclick={() => (modusJe[aktiv!.l.id] = 'punkte')}>Erreicht</button>
            <button aria-pressed={modus === 'prozent'} onclick={() => (modusJe[aktiv!.l.id] = 'prozent')}>%</button>
          </div>
          {#if modus === 'punkte'}
            <label class="maxfeld klein">von
              <input inputmode="decimal" value={aktiv.l.maxPunkte !== undefined ? String(aktiv.l.maxPunkte).replace('.', ',') : ''} placeholder="?"
                onchange={(e) => maxSetzen(aktiv!.l, (e.currentTarget as HTMLInputElement).value)} aria-label="Höchstpunktzahl dieser Leistung" />
              Punkten (gilt für die ganze Spalte)</label>
          {/if}
          {#if modus !== 'stufe'}
            <div class="tf-anzeige" aria-live="polite"><b>{puffer || '–'}</b><span>{modus === 'punkte' ? ` / ${aktiv.l.maxPunkte !== undefined ? String(aktiv.l.maxPunkte).replace('.', ',') : '?'}` : ' %'}</span></div>
            <div class="klein">{#if vorschau && 'fehler' in vorschau}<span class="warn">{vorschau.fehler}</span>{:else if vorschau}= {vorschau.p} % → <b>{fos ? `${vorschau.wert} Punkte` : `Note ${vorschau.wert}`}</b>{:else if grob}Zahl tippen, dann Weiter{:else}Zahl in die Zelle tippen, Enter{/if}</div>
          {/if}
        </div>
        <div class="tf-mitte">
          {#if modus === 'stufe'}
            <div class="tasten" class:raster={grob} class:vier={fos}>
              {#each skala.werte as w}
                <button class="taste" class:rot={!bestanden(kurs.profil, w)} class:an={z?.wert === w} onclick={() => leiste(String(w))}>{w}</button>
              {/each}
            </div>
          {:else if grob}
            <div class="block">
              {#each ['7', '8', '9', '4', '5', '6', '1', '2', '3', modus === 'punkte' ? ',' : '', '0', '⌫'] as t}
                {#if t}<button class="taste" class:rahmen={t === '⌫'} aria-label={t === '⌫' ? 'Zeichen löschen' : t} onclick={() => tippe(t)}>{t}</button>{:else}<span></span>{/if}
              {/each}
            </div>
          {/if}
        </div>
        {#if modus !== 'stufe' && grob}<button class="taste weiter" onclick={weiterMitPuffer}>Weiter ↓</button>{/if}
      </div>
      <div class="tasten sonder">
        <button class="taste rahmen" onclick={() => leiste('E')}>E</button>
        <button class="taste rahmen" onclick={() => leiste('?')}>offen</button>
        <button class="taste rahmen rot" onclick={() => leiste('UE')}>UE</button>
        <button class="taste rahmen" onclick={() => leiste('')}>leeren</button>
        {#if grob && !mehrOffen}<button class="taste rahmen" class:an={!!z?.stern || z?.gewicht !== undefined} onclick={() => (mehrOffen = true)}>Mehr …</button>{:else}
        <button class="taste rahmen" class:an={!!z?.stern} onclick={() => (sternOffen = !sternOffen)}>★ Vorbehalt</button>
        <button class="taste rahmen" class:an={z?.gewicht === 0.5} onclick={() => einzelgewicht(z?.gewicht === 0.5 ? null : 0.5)}>×½</button>
        <button class="taste rahmen" class:an={z?.gewicht === 0} onclick={() => einzelgewicht(z?.gewicht === 0 ? null : 0)}>zählt nicht</button>
        <label class="taste rahmen gewfeld">Gewicht
          <input inputmode="decimal" placeholder={String(aktiv.l.gewicht).replace('.', ',')} value={z?.gewicht !== undefined ? String(z.gewicht).replace('.', ',') : ''}
            onchange={(e) => { const t = (e.currentTarget as HTMLInputElement).value.trim().replace(',', '.'); const n = Number(t); einzelgewicht(t === '' ? null : Number.isFinite(n) && n >= 0 ? n : null); }} aria-label="Einzelgewicht frei" />
        </label>
        {/if}
      </div>
      {#if sternOffen}
        <div class="zeile sternzeile">
          <input class="eingabe raum" bind:value={sternText} placeholder="z. B. knapp an 11, wenn die Vokabelliste kommt" onkeydown={(e) => e.key === 'Enter' && stern()} />
          <button class="knopf" onclick={stern}>Merken</button>
        </div>
      {/if}
    </div>
  {/if}

  {#if kachel && !sichtschutz.an}
    {@const k = kachel}
    {#if k.fest}<div class="kachelfang" role="presentation" onclick={() => (kachel = null)}></div>{/if}
    <div class="schweben skachel" role="dialog" tabindex="-1" aria-label="Ø {GN[k.gruppe]}" style:left="{k.x}px" style:top={k.oben ? 'auto' : `${k.y}px`} style:bottom={k.oben ? `${k.y}px` : 'auto'}
      onmouseenter={() => clearTimeout(kz)} onmouseleave={kachelWeg}>
      <div class="zeile"><b class="raum">Ø {GN[k.gruppe]} · {name(k.s)}</b>{#if k.fest}<button class="x" onclick={() => (kachel = null)} aria-label="schließen">×</button>{/if}</div>
      <SchnittKachel {kurs} sid={k.s.id} gruppe={k.gruppe} mitWenn={k.fest} />
      {#if !k.fest}<p class="klein leise">Klicken für Was-wäre-wenn</p>{/if}
    </div>
  {/if}

  {#if dlg}
    <div class="hintergrund" role="presentation" onclick={(ev) => ev.target === ev.currentTarget && (dlg = null)}>
      <div class="schweben dialog" role="dialog" aria-modal="true" tabindex="-1" use:dialogFokus>
        {#if sichtschutz.an && (dlg === 'monat' || (typeof dlg === 'object' && 's' in dlg))}
          <p>Sichtschutz aktiv. Leistungsdaten sind verdeckt.</p>
          <button class="knopf" onclick={() => (dlg = null)}>Schließen</button>
        {:else if dlg === 'neu'}
          <h2>Neue Leistung</h2>
          <div class="kacheln">
            {#each ARTEN as a}<button class="kachel" aria-pressed={neu.art === a.art} onclick={() => (neu.art = a.art)}>{a.art}<span class="klein leise">{a.gruppe === 'klausuren' ? 'Klausuren' : 'Tests und Sonstiges'}</span></button>{/each}
          </div>
          <div class="formular">
            <label class="feld"><span>Name</span><input bind:value={neu.name} placeholder="{neu.art} {kurs.leistungen.filter((l) => l.art === neu.art).length + 1}" /></label>
            <label class="feld"><span>Datum (auch in der Zukunft)</span><input type="date" bind:value={neu.datum} /></label>
            <label class="feld"><span>Gewicht in der Gruppe</span><input type="number" min="0" step="0.1" bind:value={neu.gewicht} /></label>
          </div>
          <div class="zeile ende"><button class="knopf leise" onclick={() => (dlg = null)}>Abbrechen</button><button class="knopf haupt" onclick={neueAnlegen}>Anlegen</button></div>
        {:else if dlg === 'gewichte'}
          <KlasseGewichte {kurs} onfertig={() => (dlg = null)} />
        {:else if dlg === 'monat'}
          <h2>Monatsnote vorschlagen</h2>
          <p class="klein leise">Monatsnote der mündlichen Leistungen aus den Smileys des Monats: Smiley 1 bis 5 = Note 1 bis 5{fos ? ', umgerechnet in Notenpunkte (Note 1 = 14, 2 = 11, 3 = 8, 4 = 5, 5 = 2)' : ''}. Gibt es für den Monat eine Raster-Einschätzung, gilt deren Ergebnis. Du kannst jeden Vorschlag ändern.</p>
          <div class="zeile">
            <label class="feld raum"><span>Monat</span><input type="month" bind:value={monat} oninput={() => (geaendert = {})} /></label>
            <button class="knopf haupt" disabled={!monatOffen.length} onclick={() => monatUebernehmen()}>Alle übernehmen ({monatOffen.length})</button>
          </div>
          <p class="klein leise">„Alle übernehmen“ füllt nur leere Felder und deine geänderten Vorschläge. Eine vorhandene Note ersetzt du einzeln mit ✓.</p>
          <table class="mtab zahl">
            <tbody>
              {#each vorschlaege as r}
                {@const ist = monatSpalte ? zelle(monatSpalte, r.s) : undefined}
                <tr>
                  <td>{name(r.s)}<div class="klein leise">{#if r.raster}aus dem Raster · {r.n} Smileys{:else}{r.n} Einträge{r.v ? ` · Ø Smiley ${zahl(r.v.note)}` : ''}{/if}{#if r.wenig && !r.raster} · <a href="/muendlich/{kurs.id}?monat={monat}&s={r.s.id}">mit Raster einschätzen</a>{/if}</div>{#if r.spaet.anzahl}<div class="klein spaet-m">{verspaetungText(r.spaet)}</div>{/if}</td>
                  <td><input class="eingabe klein-in" value={geaendert[r.s.id] ?? (r.v ? r.v.wert : '')} oninput={(e) => (geaendert[r.s.id] = (e.currentTarget as HTMLInputElement).value)} aria-label="Vorschlag {name(r.s)}" /></td>
                  <td>{#if ist?.wert !== undefined}<span class="leise klein">steht: {ist.wert}</span>{/if}</td>
                  <td><button class="knopf leise" disabled={!r.v && !geaendert[r.s.id]} onclick={() => monatUebernehmen(r.s.id)} aria-label="übernehmen">✓</button></td>
                </tr>
              {/each}
            </tbody>
          </table>
          <div class="zeile ende"><button class="knopf leise" onclick={() => (dlg = null)}>Schließen</button></div>
        {:else if 'l' in dlg}
          {@const l = dlg.l}
          <h2>{l.name}</h2>
          <div class="formular">
            <label class="feld"><span>Name</span><input bind:value={l.name} oninput={speichern} /></label>
            {#if l.gruppe !== 'mitarbeit'}<label class="feld"><span>Datum</span><input type="date" bind:value={l.datum} oninput={speichern} /></label>{/if}
            <label class="feld"><span>Gewicht in der Gruppe (relativ)</span><input type="number" min="0" step="0.1" value={spaltenGewicht(l)}
              oninput={(e) => { const n = gewichtAus(e.currentTarget.value); if (n !== null) { l.gewicht = n; speichern(); } }}
              onblur={(e) => (e.currentTarget.value = String(spaltenGewicht(l)))} /></label>
            {#if spaltenGewicht(l) !== altesGewicht}
              {@const w = gewichtWirkung()}
              <p class="klein sensibel" role="status">{#if w.anders}Gegenüber {zahl(altesGewicht, 1)}: {w.anders === 1 ? 'eine Gesamtnote ändert sich' : `${w.anders} Gesamtnoten ändern sich`}, Klassenschnitt {w.davor} → <b>{w.jetzt}</b> (vorläufig).{:else}Gegenüber {zahl(altesGewicht, 1)} ändert sich keine Gesamtnote, etwa weil es in der Gruppe nur diese Leistung mit Werten gibt.{/if}</p>
            {/if}
            {#if l.gruppe !== 'mitarbeit'}<label class="feld"><span>Höchstpunktzahl (für „Erreicht“, leer = keine)</span><input inputmode="decimal" value={l.maxPunkte !== undefined ? String(l.maxPunkte).replace('.', ',') : ''} onchange={(e) => maxSetzen(l, (e.currentTarget as HTMLInputElement).value)} /></label>{/if}
          </div>
          {#if l.gruppe !== 'mitarbeit' && !l.sammel}
            <a class="kauswertung" href="/einzelnote/{kurs.id}?l={l.id}"><b>Aus Punkten berechnen ›</b><span class="klein leise">Punkte je Aufgabe oder nur die Summe</span></a>
          {/if}
          {#if l.gruppe === 'klausuren' && l.datum && istAn(d.einstellungen, 'planung')}
            <a class="kauswertung" href="/planung/{kurs.id}?klausur={l.id}&reiter=checkliste"><b>Planung und Checkliste ›</b><span class="klein leise">{l.klausur?.inhalte?.length ? `${l.klausur.inhalte.length} Inhalte im Klausurstoff` : 'Stoff festlegen, verteilen, abhaken'}</span></a>
          {/if}
          {#if l.gruppe === 'klausuren' && istAn(d.einstellungen, 'klausur')}
            {@const ke = klausurErgebnis(kurs, l, liste.map((s) => s.id))}
            <a class="kauswertung" href="/klausur/{kurs.id}?l={l.id}"><b>Klausur auswerten ›</b><span class="klein" class:gen={ke.genehmigung}>{kurzText(kurs.profil, ke)}{l.klausur?.abgegeben ? ` · ✓ ${l.klausur.genehmigt ? 'genehmigt' : ke.genehmigung ? 'zur Genehmigung' : 'eingereicht'}` : ''}</span><span class="klein leise">Leistungsspiegel, 3 Arbeiten, Vordruck</span></a>
          {/if}
          <p class="klein leise">Spalten-Ø {zahl(spaltenSchnitt(l))} · eingetragen {liste.filter((s) => zelle(l, s)?.wert !== undefined || zelle(l, s)?.status).length} von {liste.length}</p>
          {#if istVerspaetungstest(l)}
            {@const p = fuellPlan(d, kurs, l, liste.map((s) => s.id))}
            <div class="fuellen">
              <b>Alle füllen</b>
              {#if p.voll.length || p.spaet.length}
                <p class="klein">Wer pünktlich da war, bekommt</p>
                <div class="tasten">
                  {#each skala.werte as w}<button class="taste" class:an={(fuellWert ?? besterWert) === w} class:rot={!bestanden(kurs.profil, w)} onclick={() => (fuellWert = w)}>{w}</button>{/each}
                </div>
                <ul class="klein fliste">
                  <li><b>{p.voll.length}</b> pünktlich → {fuellWert ?? besterWert}</li>
                  {#if p.spaet.length}<li><b>{p.spaet.length}</b> verspätet am {l.datum ? datumKurz(l.datum) : ''} → {schlechtesterWert}: {p.spaet.map((id) => { const s = liste.find((x) => x.id === id); return s ? kurz(s) : ''; }).join(', ')}</li>{/if}
                  {#if p.fehlt.length}<li class="leise"><b>{p.fehlt.length}</b> fehlten, bleiben leer: {p.fehlt.map((id) => { const s = liste.find((x) => x.id === id); return s ? kurz(s) : ''; }).join(', ')}</li>{/if}
                  {#if p.schon.length}<li class="leise"><b>{p.schon.length}</b> stehen schon drin und bleiben</li>{/if}
                </ul>
                {#if !l.datum}<p class="klein leise">Ohne Datum weiß L.E.O. nicht, wer zu spät kam. Oben ein Datum eintragen.</p>{/if}
                <button class="knopf haupt" onclick={() => fuellen(l)}>{p.voll.length + p.spaet.length} Felder füllen</button>
                <p class="klein leise">Danach nur noch die Ausnahmen in der Tabelle ändern. Rückgängig über den Hinweis unten.</p>
              {:else}
                <p class="klein leise">Alle Felder sind gefüllt{p.fehlt.length ? ` oder gehören zu Fehlenden (${p.fehlt.length})` : ''}.</p>
              {/if}
            </div>
          {/if}
          <div class="zeile ende"><button class="knopf leise warn" onclick={() => loeschen(l)}>Löschen</button><span class="raum"></span><button class="knopf haupt" onclick={() => (dlg = null)}>Fertig</button></div>
        {:else if 's' in dlg}
          {@const s = dlg.s}
          {@const e = ergebnisse[s.id]}
          <div class="zeile"><h2 class="raum">{name(s)}</h2><a class="klein" href="/schueler/{s.id}?kurs={kurs.id}">Schülerkarte</a></div>
          <p class="klein leise">Rechenweg · Stufe antippen für die Zahlen</p>
          <Rechenweg erg={e} profil={kurs.profil} offen={['gesamt']} />
          {#if e.nachschreiben.length}<p class="klein">Nachschreiben offen: {e.nachschreiben.join(', ')}</p>{/if}
          {#each Object.entries(kurs.zellen).filter(([k, z]) => k.endsWith(':' + s.id) && z.stern) as [k, z]}
            <p class="klein"><span class="stern-i">★</span> {kurs.leistungen.find((l) => k.startsWith(l.id + ':'))?.name}: {z.stern}</p>
          {/each}
          <WasWaereWenn {kurs} sid={s.id} />
          {#if kurs.halbjahre?.[0]?.schueler.includes(s.id)}{@const a = kurs.halbjahre[0]}<p class="klein leise">{a.name}: Endnote {a.nVermerk?.[s.id] ? 'N' : a.endnoten[s.id] ?? 'nicht festgelegt'} (Richtwert)</p>{/if}
          <p class="klein leise">Endnote festlegen {e.vorschlag.length > 1 ? '(genau ,50: du entscheidest)' : ''}</p>
          {#if endProfil(kurs) !== kurs.profil && e.gesamt !== null}<p class="klein">Halbjahresnote 1–6: {npTendenz(e.gesamt, e.gesamtExakt).text}. Die Note legst du fest.</p>{/if}
          <div class="tasten">
            {#each endSkala.werte as w}
              <button class="taste" class:vorschlag={e.vorschlag.includes(w)} class:an={kurs.endnoten[s.id] === w} class:rot={!bestanden(endProfil(kurs), w)} onclick={() => festlegen(s, w)}>{w}</button>
            {/each}
          </div>
          <div class="zeile ende">
            {#if kurs.endnoten[s.id] !== undefined}<button class="knopf leise" onclick={() => festlegen(s, null)}>Festlegung aufheben</button>{/if}
            <span class="raum"></span><button class="knopf haupt" onclick={() => (dlg = null)}>Fertig</button>
          </div>
        {/if}
      </div>
    </div>
  {/if}
  {#if sammel && !sichtschutz.an}
    {@const ss = sammel.s}
    {@const ez = kurs.leistungen.find((x) => x.sammel)}
    {@const liste2 = ez ? kurs.zellen[zellSchluessel(ez.id, ss.id)]?.eintraege ?? [] : []}
    <div class="hintergrund" role="presentation" onclick={(ev) => ev.target === ev.currentTarget && (sammel = null)}>
      <div class="schweben dialog" role="dialog" aria-modal="true" aria-label="Einzelleistungen {name(ss)}">
        <h2>Einzelleistungen · {name(ss)}</h2>
        <p class="klein leise">Eine Spalte für alle einzelnen Leistungen im Halbjahr (Tests/Sonstiges). Die Zelle zeigt den Schnitt{kurs.profil === 'OSZ' ? ' (Prozent wie die UPZ)' : kurs.profil === 'FHR' ? ' der Noten' : ''}. Eintragen geht auch in der Live-Stunde über die Schülerkarte.</p>
        {#if liste2.length}
          <ul class="sammelliste">
            {#each liste2 as x (x.id)}<li><span>{datumKurz(x.datum)} · {x.art}</span><b class="zahl">{x.wert}</b><button class="weg" onclick={() => sammelWeg(x.id)} aria-label="{x.art} entfernen">×</button></li>{/each}
          </ul>
        {:else}<p class="klein leise">Noch kein Eintrag.</p>{/if}
        <div class="zeile wrap">
          <input class="eingabe" list="sammelarten" bind:value={sammelArt} aria-label="Art" />
          <datalist id="sammelarten">{#each EINZEL_ARTEN as a}<option value={a}></option>{/each}</datalist>
          <select class="eingabe" bind:value={sammelWert} aria-label="Wert"><option value="">Wert …</option>{#each skala.werte as w}<option value={String(w)}>{w}</option>{/each}</select>
          <button class="knopf" disabled={sammelWert === ''} onclick={sammelDazu}>Hinzufügen</button>
        </div>
        <div class="zeile ende"><button class="knopf haupt" onclick={() => (sammel = null)}>Fertig</button></div>
      </div>
    </div>
  {/if}
{/if}

<style>
  .sammelz { width: 100%; min-height: 36px; border: 0; background: none; font: inherit; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--leo-tinte); position: relative; }
  .sammelz .anz { position: absolute; top: 2px; right: 4px; font-size: 10px; font-weight: 600; color: var(--leo-akzent); }
  .sammelliste { list-style: none; margin: 8px 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  .sammelliste li { display: flex; align-items: center; gap: 10px; }
  .sammelliste li span { flex: 1; }
  .sammelliste .weg { width: 36px; height: 36px; border-radius: 50%; border: 1px solid var(--leo-linie); background: var(--leo-karte); }
  .fehlt { display: block; margin: 2px auto 0; padding: 1px 6px; border: 0; border-radius: var(--leo-r-pill); background: var(--leo-stern-hell); color: var(--leo-stern-text); font: inherit; font-size: 11px; font-weight: 650; white-space: nowrap; cursor: pointer; }
  .leer { margin-bottom: 14px; }
  .filterleiste { justify-content: space-between; gap: 10px 18px; margin-bottom: 10px; }
  .filterleiste .gruppe { gap: 6px; }
  .spaltenwahl { max-width: 180px; }
  .filterhinweis { gap: 10px; margin-bottom: 10px; padding: 8px 12px; border-radius: var(--leo-r-m); background: var(--leo-stern-hell); border: 1px solid var(--leo-stern); }
  .seite { padding: 18px 32px 200px; }
  .tabwrap { padding: 0; overflow: auto; max-height: calc(100dvh - 190px); }
  /* Spalten nach Inhalt statt auf volle Breite gestreckt (E148, E184): jede Leistungsspalte so schmal wie ihr Kopf,
     Rahmen nur so breit wie die Tabelle; passt sie nicht, rollt sie seitlich mit fester Namens- und Gesamtspalte. */
  table { border-collapse: separate; border-spacing: 0; font-size: 14px; }
  th, td { border-bottom: 1px solid var(--leo-linie-fein); border-right: 1px solid var(--leo-linie-fein); padding: 0; text-align: center; }
  thead th { background: var(--leo-flaeche-leise); position: sticky; z-index: 3; font-weight: 600; }
  thead tr:nth-child(1) th { top: 0; height: 44px; }
  thead tr:nth-child(2) th { top: 44px; height: 40px; }
  thead tr:nth-child(3) th { top: 84px; }
  .name { position: sticky; left: 0; background: var(--leo-karte); text-align: left; padding: 6px 14px; min-width: 180px; z-index: 2; font-weight: 500; }
  thead .name, tfoot .name { background: var(--leo-flaeche-leise); z-index: 4; }
  .name a { display: inline-flex; align-items: center; min-height: 32px; color: var(--leo-tinte); text-decoration: none; }
  .gk { text-align: left; }
  .gkb { width: 100%; height: 100%; display: flex; justify-content: space-between; align-items: center; gap: 8px; background: none; border: 0; padding: 0 12px; font-weight: 650; }
  .gkb span { color: var(--leo-leise); font-weight: 500; }
  .gkb .gkt { color: inherit; font-weight: inherit; max-width: 6.5rem; white-space: normal; text-align: left; }
  .name .umbruch { max-width: 12rem; }
  /* Schmale Bildschirme (E184): feste Spalten schmaler, damit zwischen Name und Gesamtnote Platz für Noten bleibt */
  @media (max-width: 720px) { .name { min-width: 0; padding: 6px 8px; } .name .umbruch { max-width: 7.5rem; } th.name:not(.kopfname) .umbruch { font-size: 11px; } .ges { min-width: 64px; } .gesb { padding: 6px 4px; } .kopfges { font-size: 12px; } }
  .sp button { background: none; border: 0; padding: 8px 10px; display: flex; flex-direction: column; align-items: center; width: 100%; font-weight: 600; min-width: 56px; white-space: nowrap; }
  .fortschritt { position: absolute; left: 0; right: 0; bottom: 0; height: 2px; background: var(--leo-linie-fein); pointer-events: none; }
  .fortschritt i { display: block; height: 100%; background: var(--leo-akzent); opacity: .55; }
  .schnitt { background: var(--leo-flaeche-leise); min-width: 62px; }
  .zelle { position: relative; min-width: 56px; }
  .zelle.monat { min-width: 52px; width: 52px; }
  .sp.monat button { min-width: 48px; padding: 8px 2px; font-size: 13px; }
  .klapp { white-space: nowrap; color: var(--leo-akzent); cursor: pointer; }
  .klapp .klein { font-weight: 500; }
  .gk.leer { min-width: 170px; }
  .gkb span { white-space: nowrap; }
  .zelle input { width: 100%; height: 48px; border: 0; background: transparent; text-align: center; font-weight: 700; font-size: var(--leo-text-note); font-variant-numeric: tabular-nums; padding: 0 4px; color: var(--leo-tinte); }
  .zelle input::placeholder { color: var(--leo-linie); }
  .zelle input:focus { outline: 2px solid var(--leo-akzent); outline-offset: -2px; background: var(--leo-auswahl); }
  .zelle.rot input, .zelle.ue input { color: var(--leo-warnung); }
  .zelle.ue input { background: var(--leo-warnung-hell); font-size: 12px; }
  .zelle.e input { font-size: 12px; color: var(--leo-leise); }
  .zelle.e input::placeholder { color: var(--leo-leise); }
  .nt { position: absolute; left: 3px; bottom: 2px; font-size: 9px; color: var(--leo-akzent); font-weight: 700; pointer-events: none; }
  .stern { position: absolute; top: 2px; right: 4px; color: var(--leo-stern); font-size: 12px; pointer-events: none; }
  .eg { position: absolute; bottom: 2px; right: 4px; color: var(--leo-akzent); font-size: 10px; font-weight: 700; pointer-events: none; }
  .pzs { display: block; font-size: 10px; color: var(--leo-leise); font-weight: 400; line-height: 1.1; }
  .pz { position: absolute; bottom: 2px; left: 4px; color: var(--leo-leise); font-size: 10px; pointer-events: none; }
  .ber { color: var(--leo-berechnet); font-size: 13px; font-weight: 500; text-decoration: underline dotted; text-underline-offset: 3px; }
  .warn { color: var(--leo-warnung) !important; }
  .ka-hinweis { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; border-left: 4px solid var(--leo-akzent); }
  .ka-hinweis p { margin: 0; }
  .ges { position: sticky; right: 0; background: var(--leo-akzent-hell); border-left: 3px solid var(--leo-akzent); min-width: 104px; z-index: 2; }
  .kopfges { color: var(--leo-akzent); z-index: 4; background: var(--leo-akzent-hell) !important; }
  .gesb { background: none; border: 0; width: 100%; padding: 6px 8px; display: flex; flex-direction: column; align-items: center; }
  .gn { font-size: var(--leo-text-endnote); font-weight: 800; }
  .hinweis { color: var(--leo-stern-text); }
  tr.aktivzeile .name { background: var(--leo-auswahl); }
  @media (hover: hover) {
    tbody tr:hover td:not(.ges):not(.ue):not(.schnitt) { background: var(--leo-flaeche-leise); }
    tbody tr:not(.aktivzeile):hover th.name { background: var(--leo-flaeche-leise); }
  }
  tfoot td, tfoot th { font-size: 12px; padding: 8px 4px; background: var(--leo-flaeche-leise); }
  .notenleiste { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(16px + var(--unten, 0px)); z-index: 30; padding: 10px 12px; width: min(980px, calc(100vw - 24px)); }
  .kopfzeile { margin: 0 4px 8px; padding-right: 40px; position: relative; }
  .zu { position: absolute; right: -6px; top: -8px; }
  .tasten { display: flex; flex-wrap: wrap; gap: 6px; }
  .tasten.sonder { margin-top: 6px; }
  :not(kbd).taste { min-width: 46px; height: 46px; border-radius: var(--leo-r-m); border: 0; background: var(--leo-taste); font-weight: 700; font-size: 16px; padding: 0 10px; font-variant-numeric: tabular-nums; }
  :not(kbd).taste.rot { color: var(--leo-warnung); }
  :not(kbd).taste.rahmen { background: var(--leo-karte); border: 1px solid var(--leo-linie); font-size: 14px; font-weight: 600; }
  :not(kbd).taste.an { background: var(--leo-akzent); color: var(--leo-auf-akzent); }
  :not(kbd).taste.vorschlag { outline: 2px solid var(--leo-akzent); }
  .tippfeld { display: flex; gap: 14px; align-items: flex-start; }
  .tf-links { display: flex; flex-direction: column; gap: 8px; min-width: 210px; }
  .seg { display: inline-flex; align-self: flex-start; background: var(--leo-taste); border-radius: var(--leo-r-pill); padding: 3px; gap: 2px; }
  .seg button { border: 0; background: none; border-radius: var(--leo-r-pill); padding: 0 14px; min-height: 38px; font-weight: 600; font-size: 14px; color: var(--leo-leise); }
  .seg button[aria-pressed='true'] { background: var(--leo-karte); color: var(--leo-tinte); box-shadow: 0 1px 3px rgba(0, 0, 0, .12); }
  .maxfeld { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .maxfeld input { width: 60px; height: 36px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-s); text-align: center; font-weight: 700; background: var(--leo-karte); }
  .tf-anzeige { font-size: 30px; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1.1; }
  .tf-anzeige span { color: var(--leo-leise); font-weight: 600; }
  .tf-mitte { flex: 1; min-width: 0; }
  .tasten.raster { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .tasten.raster.vier { grid-template-columns: repeat(4, 1fr); }
  .tasten.raster .taste { height: 50px; font-size: 20px; }
  .block { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .block .taste { height: 50px; font-size: 20px; }
  .taste.weiter { background: var(--leo-akzent); color: var(--leo-auf-akzent); align-self: stretch; min-width: 120px; font-size: 17px; }
  @media (pointer: coarse) { .zelle input { scroll-margin-bottom: 360px; scroll-margin-top: 80px; } }
  @media (max-width: 720px) {
    .tippfeld { flex-direction: column; align-items: stretch; gap: 10px; }
    .tf-links { min-width: 0; }
    .taste.weiter { height: 50px; }
  }
  .sternzeile { margin-top: 8px; }
  .gewfeld { display: inline-flex; align-items: center; gap: 6px; }
  .gewfeld input { width: 56px; height: 32px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-s); text-align: center; background: var(--leo-karte); }
  .gkb.fest { cursor: default; align-items: center; }
  .schnitt .ber { background: none; border: 0; padding: 12px 6px; width: 100%; cursor: pointer; font-variant-numeric: tabular-nums; }
  .skachel { position: fixed; z-index: 35; width: 440px; max-width: calc(100vw - 24px); max-height: 70vh; overflow: auto; padding: 14px 16px; }
  .kachelfang { position: fixed; inset: 0; z-index: 34; }
  .x { border: 0; background: none; font-size: 20px; color: var(--leo-leise); min-width: 36px; min-height: 32px; }
  .liste { padding: 0 14px; margin-bottom: 12px; }
  .lz { display: flex; justify-content: space-between; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--leo-linie-fein); text-decoration: none; color: var(--leo-tinte); }
  .lnote { font-size: 26px; font-weight: 800; white-space: nowrap; flex: none; padding-left: 12px; }
  .kacheln { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 14px 0; }
  .kachel { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); padding: 12px; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; font-weight: 600; }
  .kachel[aria-pressed='true'] { border: 2px solid var(--leo-akzent); background: var(--leo-akzent-hell); padding: 11px; }
  .formular { display: flex; flex-direction: column; gap: 12px; margin: 12px 0; }
  .formular.zwei { display: grid; grid-template-columns: 1fr 1fr; }
  .ende { justify-content: flex-end; margin-top: 16px; }
  .stern-i { color: var(--leo-stern); }
  .w-unter { color: var(--leo-warnung); font-weight: 600; }
  .kauswertung { display: flex; flex-direction: column; gap: 2px; margin: 10px 0; padding: 10px 14px; border: 1px solid var(--leo-akzent); border-radius: var(--leo-r-m); background: var(--leo-akzent-hell); color: var(--leo-akzent); text-decoration: none; }
  .kauswertung .gen { color: var(--leo-warnung); font-weight: 600; }
  .abg { color: var(--leo-akzent); font-weight: 700; }
  .w-kippe, .w-ohneKlausur { color: var(--leo-stern-text); font-weight: 600; }
  .w-wenig { color: var(--leo-leise); font-style: italic; }

  .mtab { width: 100%; margin-top: 12px; }
  .mtab td { text-align: left; padding: 6px 4px; border-right: 0; }
  .klein-in { width: 70px; text-align: center; }
  .dialog p { margin: 12px 0 6px; }
  @media (max-width: 720px) { .seite { padding: 12px 12px 200px; } .formular.zwei { grid-template-columns: 1fr; } .kacheln { grid-template-columns: 1fr 1fr; } }
  .spaet-m { color: var(--leo-stern-text); font-weight: 600; }
  .fuellen { border: 1px solid var(--leo-akzent); background: var(--leo-akzent-hell); border-radius: var(--leo-r-m); padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
  .fuellen p { margin: 0; }
  .fliste { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 2px; }
</style>
