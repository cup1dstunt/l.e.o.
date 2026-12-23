<script lang="ts">
  import UntisCheck from '$lib/ui/UntisCheck.svelte';
  import { geprueftUebernehmen, Pruefstopp } from '$lib/untisimport/datencheck.ts';
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { PRUEFUNGEN, verbindungstest, bericht, anmelden, fehlerMeldung, type Pruefung, type Zugang } from '$lib/untis';
  import { holen, bekanntAus, falscheKlasseEntfernen, tagPruefen, tagBericht, type Ergebnis, type TagZeile, type IdentitaetsKonflikt, type IdentitaetsEntscheidung, type IdentField } from '$lib/untisimport';
  import * as untisImport from '$lib/untisimport';
  import type { ZuordnungsKonflikt } from '$lib/zuordnungsplan';
  import { leitungOpt } from '$lib/klassenleitung';
  import { istZip, istOle, textDekodieren, mappeAusDatei, blattZeilen } from '$lib/xlsx';
  import { FELDER, stammdatenPruefen, dateienAnwenden, bestaetigen, personBestand, lusdKonflikt, schulmailsEinlesen, mailStand, type Vorschau, type Feld, type KonfliktZeile, type ZeilenEntscheidung } from '$lib/stammdaten';
  import * as stammApi from '$lib/stammdaten';
  import { name, isoDatum } from '$lib/hilfen';
  import type { Schueler } from '$lib/typen';
  import { schulAdresse } from '$lib/nachschreiben';
  import { app, zeige, speichern, geheimHolen, geheimSetzen, leerStarten, abgleich as abgleichStatus } from '$lib/speicher.svelte';
  import { untisStammVergessen, untisZugangLesen, untisZugangMerken, untisAuto, untisFehlerWeg, untisFehlerMerken } from '$lib/untisauto.svelte';
  import { ABSTAND_MIN, ABGLEICH_LAEUFT, starteUntisAbgleich } from '$lib/untisauto';
  import { BEISPIEL_KURSE } from '$lib/beispiel';

  const d = app.d!;

  // Schule und Benutzer merkt sich L.E.O. immer, Schlüssel bzw. Passwort nur auf Wunsch, über HTTPS verschlüsselt
  // in den Daten (wandern mit dem Konto auf jedes Gerät, E214), sonst unverschlüsselt nur in diesem Browser.
  const gemerkt: Partial<Zugang> = untisZugangLesen();

  let schule = $state(gemerkt.schule ?? 'osz-lus');
  let benutzer = $state(gemerkt.benutzer ?? '');
  let art = $state<Zugang['art']>(gemerkt.art ?? 'schluessel');
  let geheim = $state('');
  geheimHolen('untis').then((g) => { if (g && !geheim) geheim = g; });
  let merken = $state(true);
  let laeuft = $state(false);
  let ergebnisse = $state<Pruefung[]>([]);
  let offen = $state<string | null>(null);
  let berichtText = $state('');

  const fertig = $derived(ergebnisse.length === PRUEFUNGEN.length);
  const mitDaten = $derived(ergebnisse.filter((p) => p.status === 'ok').length);
  const kacheln = $derived(
    PRUEFUNGEN.map((v) => ergebnisse.find((e) => e.id === v.id) ?? { ...v, status: laeuft ? ('laeuft' as const) : ('offen' as const) })
  );

  // ---------- Abgleich (echte Übernahme) ----------
  let abgleich = $state(false);
  let schritt = $state('');
  let ergebnis = $state<Ergebnis | null>(null);
  let fehler = $state('');
  const beispielDa = $derived(d.kurse.some((k) => !k.untis && BEISPIEL_KURSE.includes(k.id)));
  let beispielEntfernen = $state(true);
  // Neu anfangen (28.11.2026): sauberer Neuimport, vorher wird ein Stand abgelegt
  let neuSicher = $state(false);
  const abgleichAn = $derived(!!abgleichStatus.verbunden);
  async function neuAnfangen() {
    await leerStarten();
    if (d.einstellungen.untis) delete d.einstellungen.untis.vollAbgerufen; // nächster Abgleich holt das ganze Halbjahr
    speichern();
    neuSicher = false; ergebnis = null;
    zeige('Alles gelöscht. Jetzt „Jetzt abgleichen“, danach die Exporte der Klassen einlesen.');
  }
  const stand = $derived(d.einstellungen.untis);
  let schluesselGemerkt = $state(false);
  geheimHolen('untis').then((g) => (schluesselGemerkt = !!g));
  function autoUmschalten(e: Event) {
    d.einstellungen.untisAuto = (e.currentTarget as HTMLInputElement).checked;
    speichern();
  }
  const uhr = (iso: string) => new Date(iso).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

  // ---------- Personenkonflikte beim WebUntis-Abgleich (QA 2E E3) ----------
  type WebUntisWahl = { aktion?: 'bestaetigen' | 'neu' | 'ueberspringen'; lokalId?: string; felder: IdentField[] };
  const IDENT_FELDER: { f: IdentField; titel: string }[] = [
    { f: 'vorname', titel: 'Vorname' }, { f: 'nachname', titel: 'Nachname' }, { f: 'geburt', titel: 'Geburtsdatum' },
    { f: 'geschlecht', titel: 'Geschlecht' }, { f: 'klasse', titel: 'Klasse' }, { f: 'nta', titel: 'Nachteilsausgleich' }
  ];
  let untisPaket = $state<any | null>(null);
  let untisKonflikte = $state<IdentitaetsKonflikt[]>([]);
  let untisWahl = $state<Record<number, WebUntisWahl>>({});
  let untisKonfliktFehler = $state('');
  let untisKandidatenStand = $state('');
  let untisKonfliktOpt = $state<Parameters<typeof geprueftUebernehmen>[2] | null>(null);
  function untisSnapshot(konflikte = untisKonflikte): string {
    const ids = [...new Set(konflikte.flatMap((k) => k.lokalIds))].sort();
    return JSON.stringify(ids.map((id) => {
      const s = d.schueler.find((x) => x.id === id);
      return s ? { id: s.id, untisId: s.untisId ?? null, lusd: s.lusd ?? null, vorname: s.vorname, nachname: s.nachname, geburt: s.geburt, geschlecht: s.geschlecht, mailDienst: s.mailDienst, nta: s.nta ?? null, klasse: s.klasse ?? null, klasseSicher: !!s.klasseSicher } : null;
    }));
  }
  function untisWahlInitialisieren() {
    const neu: Record<number, WebUntisWahl> = {};
    for (const k of untisKonflikte) {
      neu[k.untisId] = { aktion: undefined, lokalId: k.lokalIds.length === 1 ? k.lokalIds[0] : undefined, felder: IDENT_FELDER.map((f) => f.f) };
    }
    untisWahl = neu;
  }
  const untisWahlUnvollstaendig = $derived(untisKonflikte.some((k) => {
    const w = untisWahl[k.untisId];
    return !w?.aktion || (w.aktion === 'bestaetigen' && k.lokalIds.length > 1 && !k.lokalIds.includes(w.lokalId ?? ''));
  }));
  function untisEntscheidungenAktuell(): IdentitaetsEntscheidung[] {
    return untisKonflikte.map((k) => {
      const w = untisWahl[k.untisId];
      return {
        untisId: k.untisId, entscheidung: w.aktion!,
        ...(w.lokalId ? { lokalId: w.lokalId } : {}),
        ...(w.aktion === 'bestaetigen' ? { felder: w.felder } : {})
      };
    });
  }
  function untisPlanKonflikteBerechnen(): ZuordnungsKonflikt[] {
    if (!untisPaket || !untisKonflikte.length || untisWahlUnvollstaendig) return [];
    const pruefung = untisImport.identitaetsPlanPruefung?.(d, untisPaket, untisEntscheidungenAktuell());
    return pruefung?.konflikte ?? [];
  }
  const untisPlanKonflikte = $derived(untisPlanKonflikteBerechnen());
  function feldTitel(f: string): string {
    return IDENT_FELDER.find((x) => x.f === f)?.titel ?? f;
  }
  function untisPlanHinweis(k: ZuordnungsKonflikt): string {
    const quellen = k.quellen?.length ? ` (${k.quellen.join(', ')})` : '';
    if (k.art === 'mehrere_externe_ids')
      return `Mehrere externe Kennungen desselben Quellsystems sollen derselben bestehenden Person zugeordnet werden${quellen}. Bitte je Person nur eine Nummer bestätigen; weitere Nummern als andere Person anlegen oder den Import verwerfen.`;
    if (k.art === 'feld_widerspruch')
      return `Zwei Quellen ändern dasselbe Feld einer bestehenden Person unterschiedlich: ${(k.felder ?? []).map(feldTitel).join(', ')}${quellen}. Bitte nur eine Quelle bestätigen oder den Import verwerfen.`;
    if (k.art === 'mehrfachneuanlage')
      return `Mehrere neue Personen verwenden dieselbe Kennung${quellen}. Bitte die Zuordnung prüfen oder den Import verwerfen.`;
    return `Eine Kennung ist bereits belegt oder wird doppelt verwendet${quellen}. Bitte die Zuordnung prüfen oder den Import verwerfen.`;
  }
  function setUntisAktion(k: IdentitaetsKonflikt, aktion: WebUntisWahl['aktion']) {
    const alt = untisWahl[k.untisId] ?? { felder: IDENT_FELDER.map((f) => f.f) };
    untisWahl = { ...untisWahl, [k.untisId]: { ...alt, aktion, lokalId: alt.lokalId ?? (k.lokalIds.length === 1 ? k.lokalIds[0] : undefined) } };
    untisKonfliktFehler = '';
  }
  function setUntisKandidat(untisId: number, lokalId: string) {
    const alt = untisWahl[untisId] ?? { felder: IDENT_FELDER.map((f) => f.f) };
    untisWahl = { ...untisWahl, [untisId]: { ...alt, lokalId } };
  }
  function toggleUntisFeld(untisId: number, feld: IdentField, an: boolean) {
    const alt = untisWahl[untisId] ?? { felder: IDENT_FELDER.map((f) => f.f) };
    const felder = an ? [...new Set([...alt.felder, feld])] : alt.felder.filter((f) => f !== feld);
    untisWahl = { ...untisWahl, [untisId]: { ...alt, felder } };
  }
  function untisFrei(k: IdentitaetsKonflikt) {
    return k.art !== 'belegt' && !d.schueler.some((s) => s.untisId === k.untisId);
  }
  function untisVerwerfen() {
    untisPaket = null; untisKonflikte = []; untisWahl = {}; untisKonfliktFehler = ''; untisKandidatenStand = ''; untisKonfliktOpt = null;
  }
  function untisKonflikteUebernehmen() {
    if (!untisPaket || !untisKonfliktOpt) return;
    if (untisWahlUnvollstaendig) { untisKonfliktFehler = 'Bitte für jede Person eine Entscheidung treffen oder den Import verwerfen. Es wurde nichts übernommen.'; return; }
    if (untisSnapshot() !== untisKandidatenStand) { untisKonfliktFehler = 'Die Konfliktvorschau ist veraltet. Bitte erneut abgleichen. Es wurde nichts übernommen.'; return; }
    const planKonflikte = untisPlanKonflikteBerechnen();
    if (planKonflikte.length) { untisKonfliktFehler = untisPlanHinweis(planKonflikte[0]) + ' Es wurde nichts übernommen.'; return; }
    const entscheidungen = untisEntscheidungenAktuell();
    try {
      const e = geprueftUebernehmen(d, untisPaket, untisKonfliktOpt, (text) => window.confirm(text), entscheidungen);
      ergebnis = e;
      speichern();
      untisFehlerWeg();
      untisVerwerfen();
      if (!ergebnis.schueler) fehler = `Keine Schüler gefunden. L.E.O. konnte deine Kennung im Klassenbuch nicht sicher erkennen${d.einstellungen.untis?.kuerzel ? ` (gewählt: ${d.einstellungen.untis.kuerzel})` : ''}. Bitte unten unter Fehlersuche „Verbindung testen“ laufen lassen und mir den Bericht schicken, er zeigt jetzt die Kennungen in deinen Stunden.`;
    } catch (err) {
      untisKonfliktFehler = err instanceof Error ? err.message : fehlerMeldung(err);
    }
  }

  function pruefen() {
    if (!schule.trim() || !benutzer.trim() || !geheim) { zeige('Schule, Benutzer und Schlüssel bzw. Passwort ausfüllen'); return false; }
    untisZugangMerken({ schule, benutzer, art });
    geheimSetzen('untis', merken ? geheim : null).then(() => { schluesselGemerkt = merken; untisAuto.schluesselHier = merken; }).catch(() => {});
    return true;
  }

  async function abgleichen(e: Event) {
    e.preventDefault();
    if (app.d !== d) return;
    const lauf = starteUntisAbgleich(d, manuellAbgleichen);
    if (!lauf) { zeige(ABGLEICH_LAEUFT); return; }
    await lauf;
  }

  async function manuellAbgleichen() {
    if (!pruefen()) return;
    const zugang = { schule, benutzer, art, geheim };
    const entfernen = beispielDa && beispielEntfernen;
    abgleich = true; fehler = ''; ergebnis = null; schritt = 'Anmeldung';
    untisVerwerfen();
    try {
      const sz = await anmelden(zugang);
      try {
        untisStammVergessen();
        const paket = await holen(sz, (t) => (schritt = t), { bekannt: bekanntAus(d), leitung: leitungOpt(d.einstellungen) });
        schritt = 'Prüfen';
        if (app.d !== d) return;
        const konflikte = untisImport.identitaetsKonflikte?.(d, paket) ?? [];
        if (konflikte.length) {
          untisPaket = paket;
          untisKonflikte = konflikte;
          untisKonfliktOpt = { beispielEntfernen: entfernen, benutzer: zugang.benutzer, schule: zugang.schule };
          untisKandidatenStand = untisSnapshot(konflikte);
          untisWahlInitialisieren();
          untisKonfliktFehler = '';
          ergebnis = null;
          return;
        }
        schritt = 'Übernehmen';
        ergebnis = geprueftUebernehmen(d, paket, { beispielEntfernen: entfernen, benutzer: zugang.benutzer, schule: zugang.schule }, text => window.confirm(text));
        speichern();
        untisFehlerWeg();
        if (!ergebnis.schueler) fehler = `Keine Schüler gefunden. L.E.O. konnte deine Kennung im Klassenbuch nicht sicher erkennen${d.einstellungen.untis?.kuerzel ? ` (gewählt: ${d.einstellungen.untis.kuerzel})` : ''}. Bitte unten unter Fehlersuche „Verbindung testen“ laufen lassen und mir den Bericht schicken, er zeigt jetzt die Kennungen in deinen Stunden.`;
      } finally { await sz.abmelden(); }
    } catch (err) {
      fehler = fehlerMeldung(err);
      if (!(err instanceof Pruefstopp)) untisFehlerMerken(err, art);
    } finally {
      abgleich = false; schritt = '';
    }
  }

  // ---------- Stammdaten-Export (Geburtsdatum, Klassenliste, Schulmail, Nachteilsausgleich), E119 ----------
  // Erst Vorschau, dann übernehmen. Die Dateien bleiben nur im Arbeitsspeicher, bis „Übernehmen“ getippt ist.
  let exportDatei = $state<HTMLInputElement>();
  let texte = $state<(string | Record<string, string>[])[]>([]); // CSV-Text oder Zeilen aus .xlsx (LUSD, D12)
  let dateiNamen = $state<string[]>([]);
  let vorschauen = $state<Vorschau[]>([]);
  let wahl = $state<Record<string, Set<number>>>({}); // `${datei}|${kursId}` → aufzunehmende Zeilen
  let kursWahl = $state<Record<string, boolean>>({}); // `${datei}|${kursId}|${schuelerId}` → bewusste Aufnahme
  type DateiKonfliktWahl = { aktion?: 'bestaetigen' | 'anderePerson' | 'ueberspringen'; kandidat?: string; felder: Feld[] };
  const KONFLIKT_FELDER: { f: Feld; titel: string }[] = [
    { f: 'vorname', titel: 'Vorname' }, { f: 'nachname', titel: 'Nachname' }, { f: 'geburt', titel: 'Geburtsdatum' },
    { f: 'klasse', titel: 'Klasse' }, { f: 'mail', titel: 'Schulmail' }, { f: 'nta', titel: 'Nachteilsausgleich' },
    { f: 'geschlecht', titel: 'Geschlecht' }
  ];
  let konfliktWahl = $state<Record<string, DateiKonfliktWahl>>({});
  let exportFehler = $state('');
  function initKonfliktWahl() {
    const neu: Record<string, DateiKonfliktWahl> = {};
    vorschauen.forEach((v, datei) => {
      (v.konfliktListe ?? []).forEach((k, konflikt) => {
        neu[`${datei}|${konflikt}`] = {
          aktion: undefined,
          kandidat: k.kandidaten.length === 1 ? k.kandidaten[0] : undefined,
          felder: KONFLIKT_FELDER.map((f) => f.f)
        };
      });
    });
    konfliktWahl = neu;
  }
  const alleDateiKonflikte = $derived(vorschauen.flatMap((v, datei) => (v.konfliktListe ?? []).map((k, konflikt) => ({ v, datei, konflikt, k }))));
  const konfliktUnvollstaendig = $derived(alleDateiKonflikte.some(({ datei, konflikt, k }) => {
    const w = konfliktWahl[`${datei}|${konflikt}`];
    return !w?.aktion || (w.aktion === 'bestaetigen' && k.kandidaten.length > 1 && !k.kandidaten.includes(w.kandidat ?? ''));
  }));
  function setKonfliktAktion(datei: number, konflikt: number, aktion: DateiKonfliktWahl['aktion'], k: KonfliktZeile) {
    const key = `${datei}|${konflikt}`;
    const alt = konfliktWahl[key] ?? { felder: KONFLIKT_FELDER.map((f) => f.f) };
    konfliktWahl = { ...konfliktWahl, [key]: { ...alt, aktion, kandidat: alt.kandidat ?? (k.kandidaten.length === 1 ? k.kandidaten[0] : undefined) } };
    exportFehler = '';
  }
  function setKonfliktKandidat(datei: number, konflikt: number, id: string) {
    const key = `${datei}|${konflikt}`;
    const alt = konfliktWahl[key] ?? { felder: KONFLIKT_FELDER.map((f) => f.f) };
    konfliktWahl = { ...konfliktWahl, [key]: { ...alt, kandidat: id } };
  }
  function toggleKonfliktFeld(datei: number, konflikt: number, feld: Feld, an: boolean) {
    const key = `${datei}|${konflikt}`;
    const alt = konfliktWahl[key] ?? { felder: KONFLIKT_FELDER.map((f) => f.f) };
    const felder = an ? [...new Set([...alt.felder, feld])] : alt.felder.filter((f) => f !== feld);
    konfliktWahl = { ...konfliktWahl, [key]: { ...alt, felder } };
  }
  function freieKennung(k: KonfliktZeile) {
    return !(k.zeile.lusd && d.schueler.some((s) => s.lusd === k.zeile.lusd)) &&
      !(k.zeile.untisId !== undefined && d.schueler.some((s) => s.untisId === k.zeile.untisId));
  }
  function unterschiede(z: any, s: Schueler): string[] {
    const out: string[] = [];
    if (z.vorname && s.vorname !== z.vorname) out.push(`Vorname: ${s.vorname} → ${z.vorname}`);
    if (z.nachname && s.nachname !== z.nachname) out.push(`Nachname: ${s.nachname} → ${z.nachname}`);
    if (z.geburt && s.geburt !== z.geburt) out.push(`Geburtsdatum: ${s.geburt || 'fehlt'} → ${z.geburt}`);
    if (z.geschlecht && s.geschlecht !== z.geschlecht) out.push(`Geschlecht: ${s.geschlecht || 'fehlt'} → ${z.geschlecht}`);
    if (z.klasse && (s.klasse ?? '') !== z.klasse) out.push(`Klasse: ${s.klasse || 'fehlt'} → ${z.klasse}`);
    if (z.mail && s.mailDienst !== z.mail) out.push(`Schulmail: ${s.mailDienst || 'fehlt'} → ${z.mail}`);
    if (z.nta && s.nta !== z.nta) out.push(`Nachteilsausgleich: ${s.nta || 'fehlt'} → ${z.nta}`);
    if (z.lusd && s.lusd !== z.lusd) out.push(`LUSD-Code: ${s.lusd || 'fehlt'} → ${z.lusd}`);
    return out;
  }
  function identHinweis(k: IdentitaetsKonflikt): string {
    if (k.art === 'id_wechsel') return 'Die bisherige WebUntis-Nummer fehlt, eine neue Nummer passt zu denselben Personendaten. Bitte in WebUntis prüfen, ob die Nummer geändert wurde oder eine andere Person gemeint ist.';
    if (k.art === 'doppelkennung') return 'Die Person hat bereits eine andere WebUntis-Nummer, die ebenfalls im Abruf vorkommt. Bitte in WebUntis sicherstellen, dass jede Person nur eine Nummer hat.';
    if (k.art === 'mehrfach') return 'Mehrere neue WebUntis-Nummern passen zu denselben Personendaten. Bitte in WebUntis die Nummern bereinigen, bevor erneut abgeglichen wird.';
    if (k.art === 'belegt') return 'Die lokale Kennung ist bereits belegt. Bitte die Zuordnung in WebUntis prüfen und die Quelle bereinigen.';
    if (k.art === 'mehrdeutig') return 'Mehrere bestehende Personen passen gleich gut. Bitte die konkrete Person auswählen oder die Quelle in WebUntis ergänzen.';
    return 'Bei gleicher WebUntis-Nummer weichen Name oder Geburtsdatum ab. Bitte in WebUntis prüfen oder unten bewusst als dieselbe Person bestätigen.';
  }
  async function exportLesen(e: Event) {
    const feld = e.currentTarget as HTMLInputElement; // nach await ist currentTarget leer
    const dateien = [...(feld.files ?? [])];
    dateiNamen = dateien.map((f) => f.name);
    texte = await Promise.all(dateien.map(async (f) => {
      const b = new Uint8Array(await f.arrayBuffer());
      if (!istZip(b) && !istOle(b) && !/\.xlsx?$/i.test(f.name)) return textDekodieren(b);
      const m = await mappeAusDatei(b, f.name);
      if ('fehler' in m) { zeige(`${f.name}: ${m.fehler}`); return ''; }
      return m.blaetter[0] ? blattZeilen(m.blaetter[0]) : '';
    }));
    vorschauen = texte.map((t) => stammdatenPruefen(d, t));
    wahl = {}; kursWahl = {};
    vorschauen.forEach((v, i) => v.neu.forEach((g) => (wahl[`${i}|${g.kursId}`] = new Set(g.zeilen.map((_, j) => j)))));
    initKonfliktWahl();
    exportFehler = '';
    feld.value = '';
  }
  function spalteSetzen(i: number, feld: Feld, spalte: string) {
    const z = { ...vorschauen[i].zuordnung, [feld]: spalte || undefined };
    vorschauen[i] = stammdatenPruefen(d, texte[i], z);
    kursWahl = {};
    vorschauen[i].neu.forEach((g) => (wahl[`${i}|${g.kursId}`] = new Set(g.zeilen.map((_, j) => j))));
    initKonfliktWahl();
    exportFehler = '';
  }
  function umschalten(k: string, j: number) {
    const s = new Set(wahl[k] ?? []);
    if (s.has(j)) s.delete(j); else s.add(j);
    wahl = { ...wahl, [k]: s };
    // Geänderte Kurswahl ändert die Auswahl der Vorschau: Entscheidungen gelten nicht weiter.
    initKonfliktWahl();
    exportFehler = '';
  }
  function toggleKursAufnahme(i: number, kursId: string, schuelerId: string) {
    const key = `${i}|${kursId}|${schuelerId}`;
    kursWahl = { ...kursWahl, [key]: !kursWahl[key] };
    exportFehler = '';
  }
  const auswahlDateien = $derived(vorschauen.map((v, i) => ({
    v, name: dateiNamen[i] ?? `Datei ${i + 1}`,
    opt: {
      aufnehmen: Object.fromEntries(v.neu.map(gr => [gr.kursId, [...(wahl[`${i}|${gr.kursId}`] ?? [])]])),
      kursAufnahme: (v.kursAngebote ?? []).filter((a) => kursWahl[`${i}|${a.kursId}|${a.schuelerId}`]).map((a) => `${a.kursId}|${a.schuelerId}`)
    }
  })));
  const konflikt = $derived(lusdKonflikt(auswahlDateien));
  const konfliktTitel = $derived(konflikt
    ? (konflikt.art === 'lusd' ? 'Abweichende Angaben zur gleichen LUSD-Kennung' : 'Abweichende Angaben zu derselben Person')
    : '');
  function konfliktMeldung(): string {
    if (!konflikt) return '';
    return `${konfliktTitel}. Bitte die Dateien prüfen und erneut laden. Es wurde nichts übernommen.`;
  }
  function dateiKonfliktEntscheidungen(): ZeilenEntscheidung[] {
    const out: ZeilenEntscheidung[] = [];
    for (const { datei, konflikt: konfliktNr, k } of alleDateiKonflikte) {
      const w = konfliktWahl[`${datei}|${konfliktNr}`];
      if (!w?.aktion) continue;
      out.push({
        datei, konflikt: konfliktNr, entscheidung: w.aktion,
        ...(w.kandidat ? { kandidat: w.kandidat } : {}),
        ...(w.aktion === 'bestaetigen' ? { felder: w.felder } : {})
      });
    }
    return out;
  }
  function dateiPlanKonflikteBerechnen(): ZuordnungsKonflikt[] {
    if (!vorschauen.length || konflikt || konfliktUnvollstaendig) return [];
    const pruefung = stammApi.bestaetigenKonflikte?.(d, vorschauen, {
      entscheidungen: dateiKonfliktEntscheidungen(),
      dateiAufnehmen: auswahlDateien.map((a) => a.opt.aufnehmen),
      dateiKursAufnahme: auswahlDateien.map((a) => a.opt.kursAufnahme)
    });
    return pruefung?.konflikte ?? [];
  }
  const dateiPlanKonflikte = $derived(dateiPlanKonflikteBerechnen());
  function dateiFeldTitel(f: string): string {
    return KONFLIKT_FELDER.find((x) => x.f === f)?.titel ?? FELDER.find((x) => x.feld === f)?.titel ?? f;
  }
  function dateiPlanHinweis(k: ZuordnungsKonflikt): string {
    const quellen = k.quellen?.length ? ` (${k.quellen.join(', ')})` : '';
    if (k.art === 'feld_widerspruch')
      return `Zwei Quellen ändern dasselbe Feld einer bestehenden Person unterschiedlich: ${(k.felder ?? []).map(dateiFeldTitel).join(', ')}${quellen}. Bitte nur eine Quelle bestätigen oder die andere Zeile überspringen.`;
    if (k.art === 'mehrere_externe_ids')
      return `Mehrere externe Kennungen desselben Quellsystems sollen derselben Person zugeordnet werden${quellen}. Bitte je Person nur eine Kennung bestätigen.`;
    if (k.art === 'mehrfachneuanlage')
      return `Mehrere neue Personen verwenden dieselbe Kennung${quellen}. Bitte nur eine Zeile als neue Person anlegen.`;
    return `Eine Kennung ist bereits belegt oder wird doppelt verwendet${quellen}. Bitte die Zuordnung prüfen.`;
  }
  function exportUebernehmen() {
    if (app.d !== d) return;
    if (konfliktUnvollstaendig) {
      exportFehler = 'Bitte für jede Konfliktzeile eine Entscheidung treffen. Es wurde nichts übernommen.';
      zeige(exportFehler);
      return;
    }
    if (konflikt) {
      exportFehler = konfliktMeldung();
      zeige(exportFehler);
      return;
    }
    const planKonflikte = dateiPlanKonflikteBerechnen();
    if (planKonflikte.length) {
      exportFehler = dateiPlanHinweis(planKonflikte[0]) + ' Es wurde noch nichts übernommen.';
      zeige(exportFehler);
      return;
    }
    exportFehler = '';
    let z = 0, g = 0, m = 0, n = 0, best = 0, uebersprungen = 0;
    try {
      if (alleDateiKonflikte.length) {
        const entscheidungen: ZeilenEntscheidung[] = [];
        for (const { datei, konflikt: konfliktNr, k } of alleDateiKonflikte) {
          const w = konfliktWahl[`${datei}|${konfliktNr}`];
          if (!w?.aktion) throw new Error('Für die Konfliktzeile fehlt eine Entscheidung.');
          entscheidungen.push({
            datei, konflikt: konfliktNr, entscheidung: w.aktion,
            ...(w.kandidat ? { kandidat: w.kandidat } : {}),
            ...(w.aktion === 'bestaetigen' ? { felder: w.felder } : {})
          });
        }
        const r = bestaetigen(d, vorschauen, {
          entscheidungen,
          dateiAufnehmen: auswahlDateien.map((a) => a.opt.aufnehmen),
          dateiKursAufnahme: auswahlDateien.map((a) => a.opt.kursAufnahme)
        });
        z = r.zugeordnet; g = r.geburt; m = r.mail; n = r.neu; best = r.bestaetigt; uebersprungen = r.uebersprungen;
      } else {
        const ergebnisse = dateienAnwenden(d, auswahlDateien);
        if (!ergebnisse) throw new Error('Die Vorschau ist veraltet oder die Dateien widersprechen sich. Bitte die Datei erneut prüfen und neu einlesen. Es wurde nichts übernommen.');
        for (const r of ergebnisse) { z += r.zugeordnet; g += r.geburt; m += r.mail; n += r.neu; }
      }
    } catch (err) {
      exportFehler = err instanceof Error ? err.message : String(err);
      zeige(exportFehler);
      return;
    }
    const raus = falscheKlasseEntfernen(d); // Klasse laut Export passt nicht zur L.E.O.-Klasse
    speichern();
    texte = []; dateiNamen = []; vorschauen = []; wahl = {}; kursWahl = {}; konfliktWahl = {}; exportFehler = '';
    zeige(`${z + best} zugeordnet, ${g} Geburtsdaten, ${m} Schulmails${n ? `, ${n} Schüler aufgenommen` : ''}${uebersprungen ? `, ${uebersprungen} Konfliktzeile${uebersprungen === 1 ? '' : 'n'} übersprungen` : ''}${raus ? `, ${raus} aus falscher Klasse genommen` : ''}`);
  }
  const fehltAnzahl = $derived(vorschauen.reduce((a, v, i) => a + v.neu.reduce((b, gr) => b + (wahl[`${i}|${gr.kursId}`]?.size ?? 0), 0), 0) + Object.values(kursWahl).filter(Boolean).length);
  function exportVerwerfen() {
    texte = []; dateiNamen = []; vorschauen = []; wahl = {}; kursWahl = {}; konfliktWahl = {}; exportFehler = '';
  }

  // ---------- Schulmails aus IServ (S6) ----------
  let mailText = $state('');
  const meine = $derived(d.schueler.filter((s) => d.kurse.some((k) => k.schueler.includes(s.id))));
  const mails = $derived(mailStand(meine));
  // Nur unklare Vorschläge zum Abhaken (E141): klare Muster-Adressen gelten ohne Haken
  const vorschlaege = $derived(meine.filter((s) => !s.mailDienst?.trim()).map((s) => ({ s, ...schulAdresse(s, meine) })).filter((v) => v.adresse && v.pruefen.length));
  function adresseBestaetigen(s: Schueler, adresse: string) { s.mailDienst = adresse; speichern(); }
  function mailsLesen() {
    const r = schulmailsEinlesen(d, mailText, new Set(meine.map((s) => s.id)));
    speichern();
    mailText = '';
    zeige(r.gefunden ? `${r.zugeordnet} von ${r.gefunden} Adressen zugeordnet${r.unklar ? `, ${r.unklar} nicht eindeutig (nicht gespeichert)` : ''}` : 'Keine Adresse der Schule im Text gefunden');
  }

  async function testen() {
    if (!pruefen()) return;
    ergebnisse = [];
    berichtText = '';
    offen = null;
    laeuft = true;
    try {
      await verbindungstest({ schule, benutzer, art, geheim }, (p) => (ergebnisse = [...ergebnisse.filter((x) => x.id !== p.id), p]));
    } finally {
      laeuft = false;
    }
  }

  // ---------- Tagesprüfung (Bug 1.12.2026): Was sagt WebUntis zu einem Tag, was macht L.E.O. daraus? ----------
  let pruefTag = $state(isoDatum(new Date()));
  let tagZeilen = $state<TagZeile[] | null>(null);
  let tagLaeuft = $state(false);
  let tagFehler = $state('');
  let fehlersuche: HTMLDetailsElement;
  let tagEingabe: HTMLInputElement;
  function tagWaehlen(datum:string) {
    if (tagLaeuft) { zeige('Die laufende Tagesprüfung bitte abwarten.'); return; }
    pruefTag = datum;
    tagZeilen = null;
    tagFehler = '';
    fehlersuche.open = true;
    tagEingabe.focus();
    tagEingabe.scrollIntoView({ block: 'center' });
  }
  async function tagAnsehen() {
    if (!pruefen()) return;
    tagLaeuft = true; tagFehler = ''; tagZeilen = null;
    try {
      const sz = await anmelden({ schule, benutzer, art, geheim });
      try { tagZeilen = await tagPruefen(sz, pruefTag); } finally { await sz.abmelden(); }
    } catch (e) { tagFehler = fehlerMeldung(e); } finally { tagLaeuft = false; }
  }
  async function tagKopieren() {
    try { await navigator.clipboard.writeText(tagBericht(pruefTag, tagZeilen ?? [])); zeige('Tagesprüfung kopiert'); } catch { zeige('Kopieren nicht erlaubt'); }
  }

  async function kopieren() {
    berichtText = bericht(ergebnisse);
    try { await navigator.clipboard.writeText(berichtText); zeige('Bericht kopiert'); } catch { zeige('Kopieren nicht erlaubt, Text unten markieren'); }
  }

  const zeichen: Record<string, string> = { ok: '✓', leer: '–', verwehrt: '✗', fehler: '!', offen: '·', laeuft: '…' };
  const wort: Record<string, string> = { ok: 'liefert Daten', leer: 'geht, aber leer', verwehrt: 'keine Berechtigung', fehler: 'Fehler', offen: 'noch nicht geprüft', laeuft: 'wird geprüft' };
  function taste(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    if (untisKonflikte.length) { untisVerwerfen(); return; }
    if (vorschauen.length) exportVerwerfen();
  }
</script>

<svelte:window onkeydown={taste} />

<svelte:head><title>WebUntis</title></svelte:head>

<Seitenkopf titel="WebUntis" info="Stundenplan, Klassen und Fehlzeiten abgleichen" zurueck={{ href: '/mehr#untis', text: 'Mehr' }} />

<div class="seite">

  <section class="karte">
    <h2>Mit WebUntis abgleichen</h2>
    <p>L.E.O. holt deinen Stundenplan, deine Klassen mit Schülern und die Fehlzeiten deiner Stunden im laufenden Halbjahr. Es liest nur und trägt nichts in WebUntis ein.</p>
    <p class="klein leise">Gemerkt werden Schule und Benutzername, auf Wunsch auch der Schlüssel. {app.verschluesselt ? 'Er liegt dann verschlüsselt mit deinem L.E.O.-Passwort in diesem Browser.' : 'Er liegt dann unverschlüsselt in diesem Browser (ohne HTTPS geht es nicht anders), also nur auf dem eigenen Gerät anhaken.'}</p>

    <form class="form" onsubmit={abgleichen}>
      <!-- Mehr-Menü (08.12.2026): Anmelden geht unter „WebUntis und IServ“. Hier nur, wenn nichts gemerkt ist oder „ändern“ -->
      {#if schluesselGemerkt}
        <p class="klein">Angemeldet als <b>{benutzer}</b> ({schule}). <a href="/mehr/anmeldungen">Anmeldung ändern ›</a></p>
      {:else}
      {#if !schluesselGemerkt}<p class="klein">Am einfachsten meldest du dich unter <a href="/mehr/anmeldungen">WebUntis und IServ</a> an, dann gleicht L.E.O. von selbst ab. Hier geht es auch einmalig:</p>{/if}
      <label class="feld"><span>Schule (in WebUntis die Adresszeile, hinter „school=“)</span>
        <input bind:value={schule} autocomplete="off" autocapitalize="off" spellcheck="false" />
      </label>
      <label class="feld"><span>Benutzername in WebUntis</span>
        <input bind:value={benutzer} autocomplete="username" autocapitalize="off" spellcheck="false" />
      </label>
      <div class="feld"><span>Anmeldung mit</span>
        <div class="zeile wrap">
          <button type="button" class="pille" aria-pressed={art === 'schluessel'} onclick={() => (art = 'schluessel')}>App-Schlüssel</button>
          <button type="button" class="pille" aria-pressed={art === 'passwort'} onclick={() => (art = 'passwort')}>Passwort</button>
        </div>
      </div>
      <label class="feld"><span>{art === 'schluessel' ? 'Schlüssel (WebUntis › Profil › Freigaben › Zugriff über Untis Mobile › Anzeigen)' : 'WebUntis-Passwort (nicht das IServ-Passwort)'}</span>
        <input type="password" bind:value={geheim} autocomplete={art === 'passwort' ? 'current-password' : 'off'} spellcheck="false" />
      </label>
      <label class="zeile schalter"><input type="checkbox" bind:checked={merken} /> {app.verschluesselt ? 'Schlüssel bzw. Passwort merken (verschlüsselt, mit Abgleich auf allen deinen Geräten)' : 'Schlüssel bzw. Passwort auf diesem Gerät merken'}</label>
      {/if}
      {#if beispielDa}
        <label class="zeile schalter"><input type="checkbox" bind:checked={beispielEntfernen} /> Beispielklassen und Beispielschüler beim Abgleich entfernen (eigene und importierte Klassen bleiben)</label>
      {/if}
      <div class="zeile wrap">
        <button class="knopf haupt" type="submit" disabled={abgleich || laeuft}>{abgleich ? 'Gleiche ab …' : 'Jetzt abgleichen'}</button>
      </div>
    </form>
    {#if abgleich}<p class="klein leise">{schritt} …</p>{/if}
    {#if fehler}<p class="klein warn">{fehler}</p>{/if}
  </section>

  {#if untisKonflikte.length}
    <section class="karte konflikt" role="group" aria-label="WebUntis Personen prüfen">
      <h2>Personen prüfen · Abgleich gestoppt</h2>
      <p>Die automatische Zuordnung hat <b>vor jeder Änderung</b> gestoppt. Prüfe Quelle und bestehende Person und entscheide für jede Zeile einzeln. Ohne Entscheidung wird nichts übernommen; „Verwerfen“ und Escape lassen den bisherigen Stand unverändert.</p>
      {#if untisPlanKonflikte.length}
        <div class="detail" role="alert">
          <b class="warn">Vorprüfung: widersprüchliche Zuordnungen</b>
          <ul class="klein">
            {#each untisPlanKonflikte as pk}
              <li>{untisPlanHinweis(pk)}</li>
            {/each}
          </ul>
          <p class="klein">Bis zur Klärung wird nichts übernommen. Ändere die Entscheidungen oder verwirf den gesamten Import.</p>
        </div>
      {/if}
      {#if untisKonfliktFehler}<p class="klein warn" role="alert">{untisKonfliktFehler}</p>{/if}
      {#each untisKonflikte as k (k.untisId)}
        {@const w = untisWahl[k.untisId] ?? { aktion: undefined, lokalId: k.lokalIds.length === 1 ? k.lokalIds[0] : undefined, felder: IDENT_FELDER.map((f) => f.f) }}
        <div class="konfliktzeile" data-untis-konflikt={k.untisId}>
          <div class="vergleich">
            <div>
              <b>WebUntis · eingehend</b>
              <p>{k.vorname} {k.nachname}</p>
              <p class="klein">Geburtsdatum: {k.geburt || 'fehlt'}{k.klasse ? ` · Klasse: ${k.klasse}` : ''}</p>
              <p class="klein leise">WebUntis-Nummer: {k.untisId}{k.geschlecht ? ` · Geschlecht: ${k.geschlecht}` : ''}</p>
              <p class="klein warn">{identHinweis(k)}</p>
            </div>
            {#each k.lokalIds as id}
              {@const s = d.schueler.find((x) => x.id === id)}
              {#if s}
                {@const bestand = personBestand(d, s.id)}
                <div class="bestehend">
                  <b>Bestehende Person</b>
                  <p>{name(s)} <span class="leise">({s.id})</span></p>
                  <p class="klein">Geburtsdatum: {s.geburt || 'fehlt'}{s.klasse ? ` · Klasse: ${s.klasse}` : ''}</p>
                  <p class="klein">Bestand: {bestand.noten} {bestand.noten === 1 ? 'Note' : 'Noten'} · {bestand.notizen} {bestand.notizen === 1 ? 'Notiz' : 'Notizen'} · {bestand.fehlzeiten} {bestand.fehlzeiten === 1 ? 'Fehlzeit' : 'Fehlzeiten'}</p>
                  {#if unterschiede(k, s).length}
                    <p class="klein warn">Abweichend: {unterschiede(k, s).join(' · ')}</p>
                  {/if}
                </div>
              {/if}
            {/each}
          </div>
          <div class="zeile wrap" role="group" aria-label={`Entscheidung für ${k.nachname}, ${k.vorname}`}>
            <button type="button" class="pille" aria-pressed={w.aktion === 'bestaetigen'} disabled={!k.lokalIds.length} onclick={() => setUntisAktion(k, 'bestaetigen')}>Als dieselbe Person bestätigen</button>
            <button type="button" class="pille" aria-pressed={w.aktion === 'neu'} disabled={!untisFrei(k)} title={!untisFrei(k) ? 'Diese WebUntis-Nummer gehört bereits zu einer Person' : ''} onclick={() => setUntisAktion(k, 'neu')}>Als andere Person anlegen</button>
            <button type="button" class="pille" disabled title="Beim WebUntis-Vollabgleich nicht möglich: fehlende Einträge würden als Löschung gelten">Überspringen</button>
          </div>
          {#if w.aktion === 'bestaetigen'}
            {#if k.lokalIds.length > 1}
              <label class="feld klein">Bestehende Person auswählen
                <select value={w.lokalId ?? ''} onchange={(e) => setUntisKandidat(k.untisId, (e.currentTarget as HTMLSelectElement).value)}>
                  <option value="">– bitte wählen –</option>
                  {#each k.lokalIds as id}
                    {@const s = d.schueler.find((x) => x.id === id)}
                    <option value={id}>{s ? `${name(s)} · ${s.geburt || 'ohne Geburtsdatum'} · ${s.klasse || 'ohne Klasse'}` : id}</option>
                  {/each}
                </select>
              </label>
            {/if}
            <div class="zeile wrap klein" aria-label="Welche Felder übernehmen">
              <span>Übernehmen:</span>
              {#each IDENT_FELDER as f}
                <label class="zeile"><input type="checkbox" checked={w.felder.includes(f.f)} onchange={(e) => toggleUntisFeld(k.untisId, f.f, (e.currentTarget as HTMLInputElement).checked)} /> {f.titel}</label>
              {/each}
            </div>
            <p class="klein leise">Nur die angehakten Änderungen werden übernommen. Die lokale Personen-ID bleibt bestehen; Noten, Notizen und Fehlzeiten bleiben bei dieser Person.</p>
          {:else if w.aktion === 'neu'}
            <p class="klein">Legt eine neue Person mit eigener lokaler ID an. Keine bestehenden Leistungen werden kopiert; die bestehende Person bleibt unverändert.</p>
          {:else if !untisFrei(k)}
            <p class="klein warn">Diese WebUntis-Nummer ist bereits einer lokalen Person zugeordnet. Eine zweite Person mit derselben Nummer ist nicht möglich; bitte die Quelle in WebUntis bereinigen oder den Import verwerfen.</p>
          {:else}
            <p class="klein leise">Noch keine Entscheidung für diese Person.</p>
          {/if}
        </div>
      {/each}
      {#if untisWahlUnvollstaendig}
        <p class="klein leise">Bitte für jede Konfliktzeile eine Entscheidung wählen. Bis dahin wird nichts übernommen.</p>
      {/if}
      <div class="zeile wrap">
        <button class="knopf haupt" type="button" onclick={untisKonflikteUebernehmen} disabled={untisWahlUnvollstaendig}>Mit Entscheidungen übernehmen</button>
        <button class="knopf leise" type="button" onclick={untisVerwerfen}>Gesamten Import verwerfen</button>
      </div>
    </section>
  {/if}

  {#if ergebnis || stand}
    <section class="karte">
      <h2>Abgleich</h2>
      {#if stand?.datencheck}<UntisCheck {d} {tagWaehlen} check={stand.datencheck} />{/if}
      {#if stand}<p class="klein leise">Stand {new Date(stand.abgerufen).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · Kürzel {stand.kuerzel || 'nicht erkannt'} · Halbjahr {stand.halbjahrVon.split('-').reverse().join('.')} bis {stand.halbjahrBis.split('-').reverse().join('.')}</p>
        {#if stand.gegencheck}<p class="klein leise">Gegencheck mit der WebUntis-Wochenansicht: {stand.gegencheck.wochen ? `${stand.gegencheck.wochen} Wochen verglichen${stand.gegencheck.korrigiert ? `, ${stand.gegencheck.korrigiert} Stunde${stand.gegencheck.korrigiert === 1 ? '' : 'n'} als frei erkannt` : ', keine Abweichung'}` : 'Wochenansicht nicht erreichbar, nur Stundenplan-Abfrage genutzt'}</p>{/if}{/if}
      {#if ergebnis}
        <div class="kacheln">
          <a class="kachel" href="/klassen"><b class="zahl anzahl">{ergebnis.kurse}</b><span class="klein leise">Klassen{ergebnis.kurseNeu ? `, ${ergebnis.kurseNeu} neu` : ''}</span></a>
          <a class="kachel" href="/schueler"><b class="zahl anzahl">{ergebnis.schueler}</b><span class="klein leise">Schüler{ergebnis.schuelerNeu ? `, ${ergebnis.schuelerNeu} neu` : ''}{ergebnis.umgezogen ? `, ${ergebnis.umgezogen} aus falscher Klasse genommen` : ''}{ergebnis.aufgeraeumt ? `, ${ergebnis.aufgeraeumt} nicht mehr zugeordnet` : ''}</span></a>
          <div class="kachel"><b class="zahl anzahl">{ergebnis.fehlzeiten}</b><span class="klein leise">Fehlzeiten, davon {ergebnis.offen} offen</span></div>
          <div class="kachel"><b class="zahl anzahl">{ergebnis.verspaetungen}</b><span class="klein leise">Verspätungen</span></div>
          <div class="kachel"><b class="zahl anzahl">{ergebnis.geburtsdaten} / {ergebnis.schueler}</b><span class="klein leise">Abgeglichene Personen mit hinterlegtem Geburtsdatum</span></div>
        </div>
        {#if ergebnis.ohneBericht.length}
          <p class="klein warn">Kein verwendbarer Klassenbericht für {ergebnis.ohneBericht.join(', ')}. Prüfe die Listen mit einem Export. Wer nie gefehlt hat, kann im Klassenbuch fehlen.</p>
        {/if}
      {/if}
      <label class="zeile schalter"><input type="checkbox" checked={d.einstellungen.untisAuto !== false} onchange={autoUmschalten} disabled={!schluesselGemerkt} /> Automatisch abgleichen: beim Entsperren und alle {ABSTAND_MIN} Minuten, solange L.E.O. offen ist</label>
      <p class="klein leise">{#if !schluesselGemerkt}Dafür muss der Schlüssel bzw. das Passwort gemerkt sein.{:else if d.einstellungen.untisAuto === false}Aus. Abgeglichen wird nur mit „Jetzt abgleichen“.{:else if untisAuto.laeuft}Gleicht gerade ab …{:else if untisAuto.art === 'schluessel' || untisAuto.art === 'uhr'}<span class="warn">Angehalten: {untisAuto.art === 'uhr' ? 'Die Uhr dieses Geräts geht falsch, damit passt der Code aus dem Schlüssel nicht.' : 'WebUntis lehnt den gemerkten Schlüssel ab. Oben den aktuellen eintragen und „Jetzt abgleichen“.'}</span>{:else if untisAuto.fehler}Letzter automatischer Versuch {untisAuto.versucht ? uhr(untisAuto.versucht) : ''}: {untisAuto.fehler}. L.E.O. versucht es später wieder.{:else}Neue Schüler und Fehlzeiten meldet eine kurze Hinweisleiste. Beispieldaten bleiben dabei unangetastet.{/if}</p>
      <label class="zeile schalter"><input type="checkbox" checked={d.einstellungen.klassenbuchErinnerung !== false} onchange={(e) => { d.einstellungen.klassenbuchErinnerung = e.currentTarget.checked; speichern(); }} /> Klassenbuch-Erinnerung auf Heute: nach jeder Stunde, bis du sie abhakst oder WebUntis alle Abwesenden aus L.E.O. kennt</label>
      <p class="klein leise">L.E.O. übernimmt deine Stunden und die zugehörigen Klassen. Für die Klassenleitung kommen Unterricht und Fehlzeiten der Klasse in allen verfügbaren Fächern hinzu. Noten, Mitarbeit und Notizen bleiben erhalten. Prüfe nach einem Klassenwechsel die Zuordnung und den Sitzplan.</p>
      <h3>Neu anfangen</h3>
      <p class="klein leise">Löscht alle Klassen, Schüler und Einträge auf diesem Gerät{abgleichAn ? ' und auf deinen verbundenen Geräten' : ''}. Einstellungen, Anmeldung und der gemerkte Schlüssel bleiben. Der jetzige Stand liegt danach unter Mehr › Daten und Geräte und lässt sich zurückholen.</p>
      {#if neuSicher}
        <div class="zeile wrap">
          <button class="knopf warn" type="button" onclick={neuAnfangen} disabled={abgleich}>Ja, alles löschen</button>
          <button class="knopf leise" type="button" onclick={() => (neuSicher = false)}>Abbrechen</button>
        </div>
      {:else}
        <button class="knopf leise" type="button" onclick={() => (neuSicher = true)} disabled={abgleich}>Alle Klassen löschen und neu übernehmen …</button>
      {/if}
    </section>
  {/if}

  <!-- „Ich bin Klassenleitung“ steht seit dem Mehr-Menü (08.12.2026) unter Mehr › Module bei Klassenleitung -->

  <!-- Export und Schulmail auch ohne WebUntis-Abgleich, sobald es eigene Klassen gibt (E141) -->
  {#if meine.length}

    <section class="karte">
      <h2>Klassenliste, Geburtsdatum und Schulmail</h2>
      <p>Fehlen Personen oder Geburtsdaten? Wenn WebUntis keinen nutzbaren Klassenbericht liefert, kann L.E.O. aus dem Klassenbuch allein keine vollständige Liste erstellen. Lade die Klasse in WebUntis unter <b>Stammdaten › Schüler › Klasse wählen › Bericht › CSV</b> herunter und lies die Datei hier ein.</p>
      <p class="klein leise">Du kannst mehrere Dateien oder einen LUSD-Export (.xlsx mit Schueler_LokalerCode) einlesen. Über den lokalen Code erkennt L.E.O. Personen auch nach einem Namens- oder Klassenwechsel.</p>
      <p class="klein leise">Übernommen werden Name, Geburtsdatum, Geschlecht, Klasse, Nachteilsausgleich und die schulische Mailadresse (@osz-lus.de), nur für deine Klassen. Private Adressen, Anschrift und Telefon werden nicht gespeichert.</p>
      <div class="zeile wrap">
        <button class="knopf" onclick={() => exportDatei?.click()}>Export einlesen</button>
        <input type="file" accept=".csv,.txt,.xlsx,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" multiple bind:this={exportDatei} onchange={exportLesen} hidden />
      </div>

      {#each vorschauen as v, i}
        <div class="detail">
          <h3>{v.quelle === 'lusd' ? 'LUSD-Export' : 'Datei'} {vorschauen.length > 1 ? i + 1 : ''} · {v.gelesen} Zeilen</h3>
          <details open={v.fehlt.length > 0}>
          <summary class="klein leise">Spalten: {FELDER.filter((f) => v.zuordnung[f.feld]).length} erkannt{v.fehlt.length ? '' : ', antippen zum Ändern'}</summary>
          <div class="spalten">
            {#each FELDER as f}
              <label class="klein"><span class={!v.zuordnung[f.feld] && f.noetig ? 'warn' : 'leise'}>{f.titel}</span>
                <select value={v.zuordnung[f.feld] ?? ''} onchange={(e) => spalteSetzen(i, f.feld, (e.currentTarget as HTMLSelectElement).value)}>
                  <option value="">– nicht da –</option>
                  {#each v.kopf as k}<option value={k}>{k}</option>{/each}
                </select>
              </label>
            {/each}
          </div>
          </details>
          {#if v.fehlt.length}
            <p class="klein warn">Bitte die Spalten für Vor- und Nachname wählen.</p>
          {:else}
            <p class="klein">{v.treffer.length} schon in L.E.O. (werden ergänzt){v.ignoriert ? ` · ${v.ignoriert} aus anderen Klassen (ignoriert)` : ''}{v.privatIgnoriert ? ` · ${v.privatIgnoriert} ${v.privatIgnoriert === 1 ? 'private Mailadresse' : 'private Mailadressen'} (ignoriert)` : ''}{v.abgegangen ? ` · ${v.abgegangen} in deinen Klassen mit Abgangsdatum (nicht aufgenommen)` : ''}</p>
            {#if v.konfliktListe?.length}
              <div class="detail konflikt" role="group" aria-label="Person prüfen">
                <h4>Person prüfen · {v.konfliktListe.length} {v.konfliktListe.length === 1 ? 'Konfliktzeile' : 'Konfliktzeilen'}</h4>
                <p class="klein leise">Diese Zeilen passen nicht eindeutig zu einer Person. Bitte jede Zeile einzeln einer bestehenden Person zuordnen, als andere Person anlegen oder überspringen. Erst nach deiner Entscheidung wird übernommen.</p>
                {#each v.konfliktListe as k, j}
                  {@const key = `${i}|${j}`}
                  {@const w = konfliktWahl[key] ?? { aktion: undefined, kandidat: k.kandidaten.length === 1 ? k.kandidaten[0] : undefined, felder: KONFLIKT_FELDER.map((f) => f.f) }}
                  <div class="konfliktzeile" data-konflikt={`${i}-${j}`}>
                    <div class="vergleich">
                      <div>
                        <b>Datei · Zeile {k.zeileNr}</b>
                        <p>{k.zeile.vorname} {k.zeile.nachname}</p>
                        <p class="klein">Geburtsdatum: {k.zeile.geburt || 'fehlt'}{k.zeile.klasse ? ` · Klasse: ${k.zeile.klasse}` : ''}</p>
                        <p class="klein leise">
                          {#if k.zeile.lusd}LUSD-Code: {k.zeile.lusd}{/if}
                          {#if k.zeile.lusd && k.zeile.untisId !== undefined} · {/if}
                          {#if k.zeile.untisId !== undefined}WebUntis-Nummer: {k.zeile.untisId}{/if}
                          {#if !k.zeile.lusd && k.zeile.untisId === undefined}ohne Kennung{/if}
                        </p>
                        {#if k.grund === 'kennung'}
                          <p class="klein warn">Widersprüchliche Kennungen in derselben Zeile: Die angegebenen Kennungen gehören zu verschiedenen Personen oder widersprechen der gespeicherten Kennung. Bitte die Quelle prüfen und die Zeile überspringen oder den Import verwerfen.</p>
                        {:else if k.grund === 'identitaet'}
                          <p class="klein warn">Widersprüchliche Identitätsmerkmale: Kennung, Name und Geburtsdatum passen nicht eindeutig zusammen. Bitte die bestehende Person prüfen und nur die zutreffenden Felder bestätigen oder die Zeile überspringen.</p>
                        {/if}
                      </div>
                      {#each k.kandidaten as kid}
                        {@const s = d.schueler.find((x) => x.id === kid)}
                        {#if s}
                          {@const bestand = personBestand(d, s.id)}
                          <div class="bestehend">
                            <b>Bestehende Person</b>
                            <p>{name(s)} <span class="leise">({s.id})</span></p>
                            <p class="klein">Geburtsdatum: {s.geburt || 'fehlt'}{s.klasse ? ` · Klasse: ${s.klasse}` : ''}</p>
                            {#if s.lusd || s.untisId !== undefined}
                              <p class="klein leise">{s.lusd ? `LUSD-Code: ${s.lusd}` : ''}{s.lusd && s.untisId !== undefined ? ' · ' : ''}{s.untisId !== undefined ? `WebUntis-Nummer: ${s.untisId}` : ''}</p>
                            {/if}
                            <p class="klein">Bestand: {bestand.noten} {bestand.noten === 1 ? 'Note' : 'Noten'} · {bestand.notizen} {bestand.notizen === 1 ? 'Notiz' : 'Notizen'} · {bestand.fehlzeiten} {bestand.fehlzeiten === 1 ? 'Fehlzeit' : 'Fehlzeiten'}</p>
                            {#if unterschiede(k.zeile, s).length}
                              <p class="klein warn">Abweichend: {unterschiede(k.zeile, s).join(' · ')}</p>
                            {/if}
                          </div>
                        {/if}
                      {/each}
                    </div>
                    <div class="zeile wrap" role="group" aria-label={`Entscheidung für Zeile ${k.zeileNr}`}>
                      <button type="button" class="pille" aria-pressed={w.aktion === 'bestaetigen'} disabled={!k.kandidaten.length} onclick={() => setKonfliktAktion(i, j, 'bestaetigen', k)}>Als dieselbe Person bestätigen</button>
                      <button type="button" class="pille" aria-pressed={w.aktion === 'anderePerson'} disabled={!freieKennung(k)} title={!freieKennung(k) ? 'Kennung ist bereits einer Person zugeordnet' : ''} onclick={() => setKonfliktAktion(i, j, 'anderePerson', k)}>Als andere Person anlegen</button>
                      <button type="button" class="pille" aria-pressed={w.aktion === 'ueberspringen'} onclick={() => setKonfliktAktion(i, j, 'ueberspringen', k)}>Diese Zeile überspringen</button>
                    </div>
                    {#if w.aktion === 'bestaetigen'}
                      {#if k.kandidaten.length > 1}
                        <label class="feld klein">Bestehende Person auswählen
                          <select value={w.kandidat ?? ''} onchange={(e) => setKonfliktKandidat(i, j, (e.currentTarget as HTMLSelectElement).value)}>
                            <option value="">– bitte wählen –</option>
                            {#each k.kandidaten as kid}
                              {@const s = d.schueler.find((x) => x.id === kid)}
                              <option value={kid}>{s ? `${name(s)} · ${s.geburt || 'ohne Geburtsdatum'} · ${s.klasse || 'ohne Klasse'}` : kid}</option>
                            {/each}
                          </select>
                        </label>
                      {/if}
                      <div class="zeile wrap klein" aria-label="Welche Felder übernehmen">
                        <span>Übernehmen:</span>
                        {#each KONFLIKT_FELDER as f}
                          <label class="zeile"><input type="checkbox" checked={w.felder.includes(f.f)} onchange={(e) => toggleKonfliktFeld(i, j, f.f, (e.currentTarget as HTMLInputElement).checked)} /> {f.titel}</label>
                        {/each}
                      </div>
                      <p class="klein leise">Bindet an die bestehende Personen-ID. Noten, Notizen und Fehlzeiten bleiben bei dieser Person.</p>
                    {:else if w.aktion === 'anderePerson'}
                      <p class="klein">Legt eine neue Person an. Die bestehende Person bleibt mit allen Noten und Notizen unverändert.{#if !freieKennung(k)} <span class="warn">Die Kennung ist bereits vergeben; bitte die Quelle prüfen.</span>{/if}</p>
                    {:else if w.aktion === 'ueberspringen'}
                      <p class="klein">Diese Zeile wird nicht übernommen. Alle anderen Zeilen können weiter übernommen werden.</p>
                    {:else}
                      <p class="klein leise">Noch keine Entscheidung für diese Zeile.</p>
                    {/if}
                  </div>
                {/each}
              </div>
            {/if}
            {#if !v.neu.length && !v.konflikte && !(v.kursAngebote?.length)}<p class="klein leise">Niemand fehlt in deinen Klassen.</p>{/if}
            {#each v.neu as g (g.kursId)}
              {@const k = `${i}|${g.kursId}`}
              <p class="klein"><b>{g.kurs}:</b> {g.zeilen.length} {g.zeilen.length === 1 ? 'Schüler fehlt' : 'Schüler fehlen'} in L.E.O. Antippen nimmt jemanden heraus (z. B. andere Teilungsgruppe).</p>
              <div class="chips zeile wrap">
                {#each g.zeilen as z, j}
                  <button class="pille klein" aria-pressed={wahl[k]?.has(j)} onclick={() => umschalten(k, j)}>{z.vorname} {z.nachname}</button>
                {/each}
              </div>
            {/each}
            {#if v.kursAngebote?.length}
              <p class="klein"><b>Bestehende Person bewusst in einen fehlenden Kurs aufnehmen:</b> Antippen wählt den Kurs aus.</p>
              <div class="chips zeile wrap">
                {#each v.kursAngebote as a}
                  {@const kkey = `${i}|${a.kursId}|${a.schuelerId}`}
                  {@const s = d.schueler.find((x) => x.id === a.schuelerId)}
                  <button class="pille klein" aria-pressed={!!kursWahl[kkey]} onclick={() => toggleKursAufnahme(i, a.kursId, a.schuelerId)}>{s ? `${s.vorname} ${s.nachname}` : a.schuelerId} → {a.kurs}</button>
                {/each}
              </div>
            {/if}
          {/if}
        </div>
      {/each}
      {#if vorschauen.length}
        {#if konflikt}
          <div class="detail" role="alert">
            <b class="warn">{konfliktTitel}</b>
            <p class="klein">Alle Konflikte: {konflikt.dateien.length} Dateien betroffen. Eine widersprüchliche Dateiauswahl bleibt gesperrt, bis die Ursache geklärt ist.</p>
            {#if konflikt.felder?.length}
              <p class="klein"><b>Betroffene Felder:</b> {konflikt.felder.filter((f) => f !== 'untisId').map(dateiFeldTitel).join(', ')}</p>
            {/if}
            {#each [konflikt.a, konflikt.b] as person, nr}
              {@const dateiNr = nr ? konflikt.zweite : konflikt.erste}
              <p class="klein">Datei {dateiNr + 1}{dateiNamen[dateiNr] ? ` (${dateiNamen[dateiNr]})` : ''} · {person.vorname} {person.nachname} · {person.klasse || 'ohne Klasse'}
                {#if konflikt.a.geburt !== konflikt.b.geburt} · Geburtsdatum {person.geburt || 'fehlt'}{/if}
                {#if konflikt.a.mail !== konflikt.b.mail} · Schulmail {person.mail || 'fehlt'}{/if}
                {#if konflikt.a.nta !== konflikt.b.nta || konflikt.a.ntaAusdruecklichNein !== konflikt.b.ntaAusdruecklichNein} · Nachteilsausgleich {person.nta ? 'angegeben' : person.ntaAusdruecklichNein ? 'ausdrücklich nein' : 'fehlt'}{/if}
                {#if konflikt.a.geschlecht !== konflikt.b.geschlecht} · Geschlecht {person.geschlecht || 'fehlt'}{/if}
                {#if (konflikt.a.abgang ?? '') !== (konflikt.b.abgang ?? '')} · Abgang {person.abgang || 'fehlt'}{/if}
                {#if konflikt.a.untisId !== konflikt.b.untisId} · WebUntis-Nummer {person.untisId ?? 'fehlt'}{/if}
                {#if konflikt.a.klasse !== konflikt.b.klasse} · Klasse {person.klasse || 'fehlt'}{/if}
              </p>
            {/each}
            <ul class="klein">
              {#each konflikt.alle as e}
                <li>Datei {e.datei + 1}{e.name ? ` (${e.name})` : ''} · Zeile {e.zeileNr ?? '–'} · LUSD-Code {e.zeile.lusd ?? 'fehlt'} · {e.zeile.vorname} {e.zeile.nachname} · Klasse {e.zeile.klasse || 'fehlt'} · Geburtsdatum {e.zeile.geburt || 'fehlt'} · Schulmail {e.zeile.mail || 'fehlt'} · Nachteilsausgleich {e.zeile.nta ? 'angegeben' : e.zeile.ntaAusdruecklichNein ? 'ausdrücklich nein' : 'fehlt'} · Geschlecht {e.zeile.geschlecht || 'fehlt'} · Abgang {e.zeile.abgang || 'fehlt'} · WebUntis-Nummer {e.zeile.untisId ?? 'fehlt'}</li>
              {/each}
            </ul>
            <p class="klein">Wähle die unzutreffende Zeile oben ab oder prüfe die Quelldateien und lade sie erneut. Bis dahin wird nichts übernommen.</p>
          </div>
        {/if}
        {#if dateiPlanKonflikte.length}
          <div class="detail" role="alert">
            <b class="warn">Vorprüfung: widersprüchliche Zuordnungen</b>
            <ul class="klein">
              {#each dateiPlanKonflikte as pk}
                <li>{dateiPlanHinweis(pk)}</li>
              {/each}
            </ul>
            <p class="klein">Bis zur Klärung wird nichts übernommen. Ändere die Entscheidungen, überspringe eine Zeile oder verwirf den Import.</p>
          </div>
        {/if}
        {#if exportFehler}<p class="klein warn" role="alert">{exportFehler}</p>{/if}
        {#if konfliktUnvollstaendig && alleDateiKonflikte.length}
          <p class="klein leise">Bitte oben für jede Konfliktzeile eine Entscheidung wählen. Bis dahin wird nichts übernommen.</p>
        {/if}
        <div class="zeile wrap">
          <button class="knopf haupt" onclick={exportUebernehmen} disabled={!!konflikt || vorschauen.every((v) => v.fehlt.length) || konfliktUnvollstaendig}>Übernehmen{fehltAnzahl ? ` (${fehltAnzahl} aufnehmen)` : ''}</button>
          <button class="knopf leise" onclick={exportVerwerfen}>Verwerfen</button>
        </div>
      {/if}
    </section>

    <section class="karte">
      <h2>Schulmail aus IServ</h2>
      <p class="klein"><b class="zahl">{mails.hinterlegt}</b> hinterlegt · <b class="zahl">{mails.muster - mails.pruefen}</b> nach Muster v.nachname@osz-lus.de{mails.pruefen ? ` · ${mails.pruefen} unklar, bitte prüfen` : ''}</p>
      <p class="klein leise">Adressen aus IServ hier einfügen, zum Beispiel aus dem Adressbuch, der Mitgliederliste einer Klassengruppe oder einem Verteiler. Steht der Name in derselben Zeile, ordnet L.E.O. danach zu, sonst nach dem Teil vor dem @. Nur eindeutige Treffer werden gespeichert.</p>
      <textarea class="eingabe" rows="4" bind:value={mailText} placeholder="Anna Muster <a.muster@osz-lus.de>"></textarea>
      <div class="zeile wrap"><button class="knopf" onclick={mailsLesen} disabled={!mailText.trim()}>Adressen zuordnen</button></div>
      {#if vorschlaege.length}
        <details open>
          <summary class="klein">Unklare Adressen bestätigen ({vorschlaege.length})</summary>
          <p class="klein leise">Nur Adressen, bei denen die Regel nicht eindeutig ist (Bindestrich, Apostroph, gleiche Namen). Haken setzen, wenn sie stimmt. Alle anderen Adressen nach Muster gelten ohne Haken.</p>
          <ul class="klein bestaetigen">
            {#each vorschlaege as v (v.s.id)}
              <li><label class="zeile"><input type="checkbox" onchange={() => adresseBestaetigen(v.s, v.adresse)} />
                <span class="raum"><a href="/schueler/{v.s.id}">{name(v.s)}</a> <span class="zahl">{v.adresse}</span>{#if v.pruefen.length} <span class="gold">· bitte prüfen: {v.pruefen.join(', ')}</span>{/if}</span></label></li>
            {/each}
          </ul>
        </details>
      {/if}
    </section>
  {/if}

  <details class="karte fehlersuche" bind:this={fehlersuche}>
    <summary><b>Fehlersuche</b> <span class="klein leise">Verbindung testen, einen Tag prüfen</span></summary>
    <div class="zeile wrap">
      <button class="knopf" type="button" onclick={testen} disabled={abgleich || laeuft}>{laeuft ? 'Prüfe …' : 'Verbindung testen'}</button>
      <span class="klein leise">prüft, welche Daten ankommen, und speichert nichts</span>
    </div>
    <h2>Stundenplan eines Tages prüfen</h2>
    <p class="klein leise">Wähle einen Tag und klicke auf „Tag prüfen“. Vergleiche Unterricht, Ausfälle und Vertretungen mit der WebUntis-Wochenansicht.</p>
    <div class="zeile wrap">
      <input class="eingabe" type="date" bind:this={tagEingabe} disabled={tagLaeuft} bind:value={pruefTag} onchange={() => { tagZeilen = null; tagFehler = ''; }} aria-label="Tag" />
      <button class="knopf" onclick={tagAnsehen} disabled={tagLaeuft}>{tagLaeuft ? 'Frage WebUntis …' : 'Tag prüfen'}</button>
      {#if tagZeilen?.length}<button class="knopf leise" onclick={tagKopieren}>Kopieren</button>{/if}
    </div>
    {#if tagFehler}<p class="klein warn">{tagFehler}</p>{/if}
    {#if tagZeilen && !tagZeilen.length}<p class="klein">WebUntis meldet für diesen Tag keine Stunden in deinem Plan.</p>{/if}
    {#if tagZeilen?.length}
      <div class="tabelle">
        <table class="klein">
          <thead><tr><th>Zeit</th><th>Stunde</th><th>L.E.O.</th><th>Webansicht</th><th>Lehrkraft laut WebUntis</th><th>Kennzeichen</th></tr></thead>
          <tbody>
            {#each tagZeilen as z}
              <tr class:frei={z.leo !== 'Unterricht' && z.leo !== 'Vertretung'}>
                <td class="zahl">{z.zeit}</td><td>{z.klasse} {z.fach}</td><td><b>{z.leo}</b></td><td>{z.web}</td><td>{z.ich}</td>
                <td class="leise">{[z.code, z.art, z.texte].filter(Boolean).join(' · ') || '–'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </details>

  {#if ergebnisse.length || laeuft}
    <section class="karte">
      <div class="zeile kopf">
        <h2 class="raum">Verbindungstest</h2>
        {#if fertig}<span class="leise zahl">{mitDaten} von {PRUEFUNGEN.length} Abfragen liefern Daten</span>{/if}
      </div>
      <div class="kacheln">
        {#each kacheln as k (k.id)}
          <button class="kachel s-{k.status}" aria-expanded={offen === k.id} onclick={() => (offen = offen === k.id ? null : k.id)}>
            <span class="zeile"><span class="marke" aria-hidden="true">{zeichen[k.status]}</span><b class="raum">{k.titel}</b>{#if 'anzahl' in k && k.anzahl !== undefined}<span class="zahl anzahl">{k.anzahl}</span>{/if}</span>
            <span class="klein leise">{wort[k.status]}</span>
          </button>
        {/each}
      </div>

      {#each kacheln as k (k.id)}
        {#if offen === k.id}
          <div class="detail">
            <h3>{k.titel}</h3>
            <p class="klein"><span class="leise">Wofür in L.E.O.:</span> {k.wofuer}</p>
            <p class="klein"><span class="leise">Abfrage:</span> <code>{k.aufruf}</code></p>
            {#if 'fehler' in k && k.fehler}<p class="klein warn">{k.fehler}</p>{/if}
            {#if 'extra' in k && k.extra}
              <dl>
                {#each Object.entries(k.extra) as [n, w]}<dt class="leise">{n}</dt><dd class="zahl">{w}</dd>{/each}
              </dl>
            {/if}
            {#if 'felder' in k && k.felder?.length}
              <p class="klein leise">Felder (Anteil gefüllt)</p>
              <div class="chips zeile wrap">
                {#each k.felder as f}<span class="chip klein">{f.name} <span class="leise zahl">{f.gefuellt} %</span></span>{/each}
              </div>
            {/if}
          </div>
        {/if}
      {/each}

      {#if fertig}
        <div class="zeile wrap">
          <button class="knopf" onclick={kopieren}>Bericht kopieren (ohne Namen)</button>
          <span class="klein leise">Den Bericht kannst du Claude schicken. Er enthält nur Status, Anzahlen und Feldnamen.</span>
        </div>
        {#if berichtText}<textarea class="eingabe bericht" readonly rows="8">{berichtText}</textarea>{/if}
      {/if}
    </section>
  {/if}
</div>

<style>
  .bestaetigen { list-style: none; padding: 0; display: flex; flex-direction: column; gap: 2px; }
  .konflikt h4 { margin: 12px 0 4px; }
  .konfliktzeile { margin-top: 12px; padding: 12px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte); display: flex; flex-direction: column; gap: 8px; }
  .vergleich { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
  .vergleich > div { padding: 8px 10px; border-radius: var(--leo-r-s, 8px); background: var(--leo-flaeche-leise); }
  .vergleich p { margin: 3px 0; }
  .vergleich .bestehend { border-left: 3px solid var(--leo-akzent); }
  .konfliktzeile select { max-width: 100%; }
  .bestaetigen label { gap: 10px; min-height: var(--leo-ziel-touch); cursor: pointer; }
  .bestaetigen input { width: 20px; height: 20px; flex: none; }
  .seite { padding: 24px 32px; max-width: calc(900px * var(--leo-weit, 1)); display: flex; flex-direction: column; gap: 16px; }
  section p { line-height: 1.55; }
  .form { display: flex; flex-direction: column; gap: 12px; max-width: 520px; margin-top: 12px; }
  .wrap { flex-wrap: wrap; gap: 8px; }
  .kopf { margin-bottom: 12px; }
  .kacheln { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
  .kachel {
    text-align: left; display: flex; flex-direction: column; gap: 4px; padding: 12px 14px; min-height: var(--leo-ziel-touch);
    border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); background: var(--leo-karte);
  }
  .kachel[aria-expanded='true'] { border: 2px solid var(--leo-akzent); padding: 11px 13px; }
  .marke { display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; font-size: 12px; font-weight: 700; background: var(--leo-taste); color: var(--leo-leise); }
  .s-ok .marke { background: var(--leo-akzent-hell); color: var(--leo-akzent); }
  .s-verwehrt .marke { background: var(--leo-stern-hell); color: var(--leo-stern); }
  .s-fehler .marke { background: var(--leo-warnung-hell); color: var(--leo-warnung); }
  .anzahl { font-weight: 700; font-size: var(--leo-text-l); }
  .schalter input { width: 20px; height: 20px; accent-color: var(--leo-akzent); }
  a.kachel { text-decoration: none; color: inherit; }
  .detail { margin-top: 14px; padding: 14px 16px; border-radius: var(--leo-r-m); background: var(--leo-flaeche-leise); border: 1px solid var(--leo-linie-fein); }
  .detail h3 { margin: 0 0 6px; font-size: var(--leo-text-m); }
  .detail p { margin: 4px 0; }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 14px; margin: 8px 0; font-size: var(--leo-text-s); }
  dd { margin: 0; }
  code { font-family: var(--leo-schrift-mono); font-size: 12px; }
  .chip { min-height: 26px; }
  .spalten { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 8px; margin-bottom: 8px; }
  .spalten label { display: flex; flex-direction: column; gap: 2px; }
  textarea.eingabe { width: 100%; margin: 8px 0; }
  .tabelle { overflow-x: auto; margin-top: 12px; }
  .tabelle table { border-collapse: collapse; width: 100%; }
  .tabelle th, .tabelle td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--leo-linie-fein); vertical-align: top; }
  .tabelle tr.frei td { color: var(--leo-leise); }
  .bericht { width: 100%; margin-top: 10px; font-family: var(--leo-schrift-mono); font-size: 12px; }
  @media (max-width: 720px) { .seite { padding: 16px; } .kacheln { grid-template-columns: 1fr 1fr; } }
  .fehlersuche summary { cursor: pointer; min-height: 40px; display: flex; align-items: center; gap: 8px; }
  .fehlersuche[open] summary { margin-bottom: 8px; }
</style>
