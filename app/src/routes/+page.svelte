<script lang="ts">
  import { geraeteKey } from '$lib/edition';
  import { faelligeAbgaben } from '$lib/abgaben';
  import { freiBerlin } from '$lib/ferien';
  const plusTageISO = (iso: string, n: number) => new Date(Date.parse(iso + 'T12:00') + n * 86_400_000).toISOString().slice(0, 10);
  import Seitenkopf from '$lib/ui/Seitenkopf.svelte';
  import { istAn, type ModulId } from '$lib/module';
  import { app, speichern, zeige, rettungStand } from '$lib/speicher.svelte';
  import { klassenbuchText as lehrstoffText } from '$lib/klassenbuchtext';
  import { stundenHeute, datumKurz, datumWt, name, minuten, heuteISO } from '$lib/hilfen';
  import { nachschreibLage, terminSicht } from '$lib/nachschreiben';
  import { sitzung } from '$lib/sitzung.svelte';
  import { zellSchluessel } from '$lib/rechnen';
  import { hinweise, brauchtAufmerksamkeit, schwellenVon } from '$lib/auswertung';
  import { onMount } from 'svelte';
  import { blockAm, blockZu, schluesselAm, semesterPlan, aktuellesHalbjahr } from '$lib/semester';
  import { wegZurKlausur } from '$lib/klausurplan';
  import { checkliste, faelligBald, klausurLeistung, plusTage } from '$lib/klausurstoff';
  import { materialListe } from '$lib/material';
  import { anzahlAngehaengt, angehaengt } from '$lib/mitvorbereiten';
  import { eintraege, artName } from '$lib/kalender';
  import { isoDatum, tagesplan } from '$lib/hilfen';
  import { schnellOeffnen } from '$lib/schnellnotiz.svelte';
  import type { Kurs } from '$lib/typen';
  import { stundenAdresse, testklasse, istTestKurs } from '$lib/stundenzeit';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { notenschlussHinweis } from '$lib/halbjahr';
  import { loeschPlan } from '$lib/loeschen';
  import { abmeldeText, abmelden, fremd } from '$lib/fremd.svelte';
  import { letzteStunde, seitText, faelligeMerker, ohneStand, standSetzen, vorschlaege } from '$lib/stand';
  import { radar, offeneSpalten, zuletztZeigen, vorText, ZULETZT, type Zuletzt } from '$lib/unterricht';
  import { kurznameIn } from '$lib/hilfen';
  import { wochenRueckblick, rueckblickZeit } from '$lib/alltag';
  import UntisWarnung from '$lib/ui/UntisWarnung.svelte';
  import { ordnen, sichtbar, jetztArt, notenschlussDring, leitungAufgaben, wiedervorlageAufgaben, fruehAufgaben, korrekturStaende, korrekturAufgaben, klassenbuchLage, klassenbuchAufgaben, SICHTBAR, type Aufgabe } from '$lib/cockpit';
  import { schulprofil } from '$lib/schule';
  import { leitungKlassen } from '$lib/klassenleitung';
  import { sichtschutz } from '$lib/sichtschutz.svelte';

  const d = app.d!;
  // Erste Schritte (UI-Runde 01.12.): kleine Karte für neue Kolleginnen und Kollegen, hakt sich selbst ab und verschwindet.
  const echteKurse = $derived(d.kurse.filter((k) => !k.archiviert && !istTestKurs(k)));
  let alsApp = $state(false);
  onMount(() => { try { alsApp = matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true; } catch { /* alt */ } });
  const schritte = $derived([
    { text: 'Klassen holen', hilfe: 'aus WebUntis oder einer Datei (UPZ, Excel, iDoceo)', fertig: echteKurse.length > 0, href: '/klassen' },
    { text: 'Erste Leistung eintragen', hilfe: 'eine Spalte im Notenbuch anlegen', fertig: echteKurse.some((k) => k.leistungen.length > 0), href: echteKurse[0] ? `/kurs/${echteKurse[0].id}?neu=1` : '/klassen' },
    { text: 'Sicherungsdatei ablegen', hilfe: 'einmal herunterladen, z. B. in die IServ-Dateien', fertig: !!d.einstellungen.sicherungsdatei, href: '/mehr#sicherung' },
    { text: 'Rundgang machen', hilfe: 'zwei Minuten: wo was ist', fertig: !!d.einstellungen.tourGesehen, href: '/?rundgang=1' },
    { text: 'L.E.O. als App aufs Gerät holen', hilfe: 'iPad/iPhone: Teilen › Zum Home-Bildschirm. PC: Installieren in der Adresszeile', fertig: alsApp, href: '/mehr#ueber' }
  ]);
  let ersteOffen = $state(false);
  const ersteSchritteZeigen = $derived(!d.einstellungen.ersteSchritteWeg && schritte.some((s) => !s.fertig));
  function ersteSchritteWeg() {
    d.einstellungen.ersteSchritteWeg = true;
    speichern();
    zeige('Erste Schritte ausgeblendet', () => { d.einstellungen.ersteSchritteWeg = false; speichern(); });
  }
  let jetzt = $state(new Date());
  // BD2: einmaliger Hinweis, solange kein Wiederherstellungscode existiert
  let ohneCode = $state(false);
  onMount(() => { ohneCode = app.verschluesselt && !fremd.an && !d.einstellungen.rettungHinweisWeg && !rettungStand(); });
  function codeHinweisWeg() {
    d.einstellungen.rettungHinweisWeg = true;
    ohneCode = false;
    speichern();
    zeige('Hinweis ausgeblendet', () => { d.einstellungen.rettungHinweisWeg = false; ohneCode = true; speichern(); });
  }
  // Q9: auf Wunsch einmal je Start in die laufende Stunde, danach bleibt Heute ganz normal erreichbar
  onMount(() => {
    if (!d.einstellungen.startLaufend || !istAn(d.einstellungen, 'stunde') || page.url.search) return;
    try { if (sessionStorage.getItem(geraeteKey('leo.startStunde'))) return; sessionStorage.setItem(geraeteKey('leo.startStunde'), '1'); } catch { return; }
    const s = stundenHeute(d).laeuft;
    if (s?.kursId) goto(stundenAdresse(s.kursId, { datum: heuteISO(), beginn: s.beginn }));
  });
  onMount(() => {
    const t = setInterval(() => (jetzt = new Date()), 30_000);
    return () => clearInterval(t);
  });
  const plan = $derived(stundenHeute(d, jetzt));
  const kurs = (id: string) => d.kurse.find((k) => k.id === id)!;
  const haupt = $derived(plan.laeuft ?? plan.naechste);

  // Teststunde (E126): Testklasse mit erfundenen Namen, Zeitbalken ab jetzt
  function teststunde() {
    const id = testklasse(d);
    speichern();
    goto(`/stunde/${id}?test=${Date.now()}`);
  }
  const hISO = heuteISO();
  // Frühwarnliste (I37): unter der Grenze oder auf der Kippe, über alle Kurse; Testklassen nur, solange es keine echten gibt (E126).
  // Dazu „braucht Aufmerksamkeit“ (F6, E163): Note fällt und zuletzt öfter gefehlt, steht oben.
  const schw = $derived(schwellenVon(d.einstellungen));
  const frueh = $derived(
    (d.kurse.some((k) => !istTestKurs(k) && !k.archiviert) ? d.kurse.filter((k) => !istTestKurs(k) && !k.archiviert) : d.kurse.filter((k) => !k.archiviert)).flatMap((k) => {
      const h = hinweise(d, k, k.schueler, hISO, schw);
      const auf = brauchtAufmerksamkeit(h);
      return k.schueler.map((sid) => {
        const a = auf.find((x) => x.sid === sid);
        const w = h.filter((x) => x.sid === sid && (x.art === 'unter' || x.art === 'kippe'));
        const s = d.schueler.find((x) => x.id === sid);
        if (!s || (!a && !w.length)) return null;
        const texte = a ? [...a.note.map((x) => x.text), a.fehlt.text] : w.map((x) => x.text.replace('Gesamtnote ', ''));
        return { s, k, aufmerksam: !!a, rot: !!a || w.some((x) => x.art === 'unter'), texte };
      });
    }).filter((x) => x !== null).sort((a, b) => Number(b.aufmerksam) - Number(a.aufmerksam))
  );

  // Wochenrückblick (PB11, E163): Freitag bis Sonntag als Kachel, sonst über „Woche“ oben
  const woche = $derived(rueckblickZeit(jetzt) ? wochenRueckblick(d, hISO) : null);
  const wocheOhne = $derived(woche ? woche.klassen.reduce((a, k) => a + k.ohneMuendlich.length, 0) : 0);
  const wocheLuecken = $derived(woche ? woche.klassen.reduce((a, k) => a + k.leistungen.filter((l) => l.fehlen).length, 0) : 0);
  const heuteMitarbeit = $derived(d.mitarbeit.filter((e) => e.zeit.slice(0, 10) === hISO).length);
  const heuteFehlt = $derived(d.fehlzeiten.filter((f) => f.datum === hISO).length);
  const heuteZuSpaet = $derived(d.verspaetungen.filter((v) => v.datum === hISO).length);

  // Nachschreiben (F8–F10): Erinnerung sofort, auch bei Status offen (E104)
  const nach = $derived(nachschreibLage(d));
  const nachTermine = $derived((d.nachschreiben ?? []).map((t) => terminSicht(d, t)).filter((t) => !t.erledigt && t.eintraege.length)
    .sort((a, b) => (a.termin.datum + a.termin.beginn).localeCompare(b.termin.datum + b.termin.beginn)));
  const nachKlassen = $derived([...new Set(nach.ohneTermin.map((f) => f.kurs.klasse))]);
  const terminAufgaben = (t: (typeof nachTermine)[number]) => {
    const aktiv = t.eintraege.filter((e) => e.stand !== 'entfaellt').length;
    const a: string[] = [];
    if (t.termin.datum < hISO) a.push(`${aktiv - t.notenFertig} Noten fehlen`);
    else {
      if (t.mailsFertig < aktiv) a.push(`${aktiv - t.mailsFertig} Mails offen`);
      if (!t.termin.vorbereitet) a.push('Klausur erstellen');
      else if (!t.termin.gedruckt) a.push('drucken');
    }
    return a.join(' · ');
  };

  // Semesterplanung (E114): Was ist in der Stunde geplant? Kalender (E115): die nächsten 14 Tage
  const planAn = $derived(istAn(d.einstellungen, 'planung'));
  const kalenderAn = $derived(istAn(d.einstellungen, 'kalender'));
  const ablageAn = $derived(istAn(d.einstellungen, 'ablage'));
  const an = (m: ModulId) => istAn(d.einstellungen, m);
  // Dateiablage (V14): wie viel Material liegt für die Stunde bereit (Stunde + Reihe + Klasse)?
  // Jede Stunde hat ihren eigenen Eintrag, auch die zweite am selben Tag (E208): Schlüssel aus Datum und Beginn
  const stundeVon = (kursId: string, datum: string, beginn?: string) => schluesselAm(d, kurs(kursId), datum, beginn);
  const materialFuerStunde = (kursId: string, datum: string, beginn?: string) => {
    const b = planAn ? blockAm(d, kurs(kursId), datum, hISO, beginn) : undefined;
    return materialListe(d.material, kursId, stundeVon(kursId, datum, beginn), b?.reihe?.id).filter((m) => !m.loesung).length;
  };
  // P29 (E229): vorbereitete Mitmach-Elemente der Stunde
  const mitFuerStunde = (kursId: string, datum: string, beginn?: string) => anzahlAngehaengt(kurs(kursId)?.lernstoff[stundeVon(kursId, datum, beginn)]);
  // Titel der angehängten Mitmach-Elemente für die Stundenkachel (P30)
  const mitTitel = (kursId: string, datum: string, beginn?: string) => { const sl = stundeVon(kursId, datum, beginn); return angehaengt(d.einstellungen, kurs(kursId)?.lernstoff[sl], sl).map((x) => x.r.titel); };
  const danach = $derived(plan.laeuft && plan.heute.find(s => s.kursId && !s.ausfall && minuten(s.beginn) >= minuten(plan.laeuft!.ende) && kurs(s.kursId)));
  function vorbereitung(k: Kurs, datum: string, beginn: string) {
    const b = planAn ? blockAm(d, k, datum, hISO, beginn) : undefined;
    const l = k.lernstoff[stundeVon(k.id, datum, beginn)];
    return {
      thema: planAn ? l?.text?.trim() || (b?.klausur ? 'Klausur' : b?.reihe?.titel) : '',
      fortschritt: b?.reihe ? ` · Block ${b.nr} von ${b.reihe.bloecke}` : '',
      ablauf: planAn && !!l?.ablauf?.trim(),
      material: ablageAn ? materialFuerStunde(k.id, datum, beginn) : 0
    };
  }
  // Morgen-Karte (D7): erst wenn heute keine eigene Stunde mehr kommt (Konstantin 04.12.: der laufende Tag geht vor),
  // also nach der letzten Stunde, an freien Tagen und am Wochenende. Zeigt den nächsten Tag mit Unterricht (bis 10 Tage).
  const restHeute = $derived(plan.heute.some((s) => !!s.kursId && !s.ausfall && minuten(s.ende) > plan.min));
  const morgen = $derived.by(() => {
    if (restHeute) return null;
    for (let i = 1; i <= 10; i++) {
      const iso = isoDatum(new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + i));
      const stunden = tagesplan(d, iso).filter((s) => !!s.kursId && d.kurse.some((k) => k.id === s.kursId));
      if (stunden.some((s) => !s.ausfall)) return { iso, i, stunden };
    }
    return null;
  });
  const morgenTitel = $derived(morgen ? (morgen.i === 1 ? 'Morgen' : new Date(morgen.iso + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long' })) : '');
  const morgenDatum = $derived(morgen ? new Date(morgen.iso + 'T12:00').toLocaleDateString('de-DE', morgen.i === 1 ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long' }) : '');
  const pruefungenAm = (k: Kurs, iso: string) => k.leistungen.filter((l) => l.datum === iso && (l.gruppe === 'klausuren' || l.gruppe === 'sl'));
  // Eingang (D8): Schnellnotizen ohne Ziel
  function eingangWeg(id: string) {
    const alt = d.eingang ?? [];
    d.eingang = alt.filter((e) => e.id !== id);
    speichern();
    zeige('Abgehakt', () => { d.eingang = alt; speichern(); });
  }
  const hauptDatum = $derived.by(() => {
    if (!haupt || !('tagText' in haupt) || !haupt.tagText) return hISO;
    for (let i = 1; i <= 7; i++) { const t = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + i); if (t.getDay() === haupt.tag) return isoDatum(t); }
    return hISO;
  });
  // Wo wir stehengeblieben sind (V18): Stand der letzten Stunde auf der Kachel, Nachtrag für vergessene Stunden
  const standAn = $derived(istAn(d.einstellungen, 'stand'));
  const nachtrag = $derived(standAn ? ohneStand(d.kurse, plan.heute.filter((s) => !!s.kursId), plan.min, hISO) : []);
  let nachtragText = $state<Record<string, string>>({});
  const felder: Record<string, HTMLInputElement> = {};
  const themaHeute = (kursId: string) => {
    const k = kurs(kursId);
    const sk = nachtrag.find((n) => n.kursId === kursId)?.schluessel ?? hISO;
    if (k.lernstoff[sk]?.text?.trim()) return k.lernstoff[sk].text;
    return planAn ? blockZu(d, k, sk)?.reihe?.titel ?? '' : '';
  };
  function nachtragen(kursId: string, text = nachtragText[kursId] ?? '') {
    if (!text.trim()) return;
    const k = kurs(kursId);
    standSetzen(k, nachtrag.find((n) => n.kursId === kursId)?.schluessel ?? hISO, text);
    nachtragText[kursId] = '';
    speichern();
    zeige(`${k.klasse} ${k.fach}: Stand gespeichert`, () => { standSetzen(k, hISO, ''); speichern(); });
  }
  function nachtragVorschlag(kursId: string, v: { wert: string; offen: boolean }) {
    if (!v.offen) return nachtragen(kursId, v.wert);
    nachtragText[kursId] = v.wert;
    const f = felder[kursId];
    if (f) setTimeout(() => { f.focus(); f.setSelectionRange(f.value.length, f.value.length); });
  }
  const demnaechst = $derived(eintraege(d, hISO, isoDatum(new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + 14))).filter((e) => e.art !== 'ferien' || e.datum >= hISO).slice(0, 6));

  // Aufmerksamkeitsradar (P7, E155) auf der Kachel der laufenden oder nächsten Stunde
  const stilleIn = (kursId: string, datum: string) => {
    if (!an('radar')) return [];
    const k = kurs(kursId);
    const alle = d.schueler.filter((x) => k.schueler.includes(x.id));
    const kn = kurznameIn(alle, d.einstellungen.kurzname);
    return radar(d, k, k.schueler, datum).map((x) => kn(alle.find((s) => s.id === x.sid)!));
  };

  // Weitermachen (P10, E155): zuletzt geöffnete Stelle auf diesem Gerät und angefangene Notenspalten
  let zuletzt = $state<Zuletzt | null>(null);
  const WEG = 'leo-weiter-weg';
  let weg = $state<Record<string, number>>({});
  onMount(() => {
    try { zuletzt = JSON.parse(localStorage.getItem(geraeteKey(ZULETZT)) ?? 'null'); weg = JSON.parse(localStorage.getItem(geraeteKey(WEG)) ?? '{}'); } catch { /* privat */ }
  });
  const korrekturFrei = $derived(freiBerlin(plusTageISO(hISO, -120), plusTageISO(hISO, 120), d.einstellungen.ferienBerlin, d.einstellungen.ferien));
  // Korrektur-Uhr (D9, E195): geschriebene Klausuren bis zur Rückgabe; ersetzt bei Klausuren die Zeile „weiter eintragen“
  const korrektur = $derived(korrekturStaende(d.kurse, d.fehlzeiten, hISO, d.einstellungen.korrekturTage, korrekturFrei));
  const weiterSpalten = $derived(offeneSpalten(d, hISO).filter((o) => weg[`${o.kursId}|${o.leistungId}`] !== o.eingetragen && !korrektur.some((x) => x.kursId === o.kursId && x.leistungId === o.leistungId)));
  function zurueckgegeben(bezug: string) {
    const [kid, lid] = bezug.split('|');
    const l = d.kurse.find((k) => k.id === kid)?.leistungen.find((x) => x.id === lid);
    if (!l) return;
    (l.klausur ??= {}).zurueck = hISO;
    speichern();
    zeige(`${l.name} als zurückgegeben vermerkt`, () => { if (l.klausur) delete l.klausur.zurueck; speichern(); });
  }
  function spalteWeg(o: (typeof weiterSpalten)[number]) {
    weg = { ...weg, [`${o.kursId}|${o.leistungId}`]: o.eingetragen }; // kommt wieder, sobald sich in der Spalte etwas ändert
    try { localStorage.setItem(geraeteKey(WEG), JSON.stringify(weg)); } catch { /* privat */ }
  }
  // Klassenbuch-Erinnerung (D11, E197): vergangene eigene Stunden von heute, nur lesen
  const kbAn = $derived(an('anwesenheit') && !!d.einstellungen.untis && d.einstellungen.klassenbuchErinnerung !== false);
  const kbAbgerufen = $derived(d.einstellungen.untis?.abgerufen);
  const kbLagen = $derived(kbAn ? klassenbuchLage(plan.heute.filter((s) => !s.ausfall && !!s.kursId && d.kurse.some((k) => k.id === s.kursId && !istTestKurs(k))).map((s) => ({ kursId: s.kursId!, beginn: s.beginn, ende: s.ende })), d.fehlzeiten, hISO, plan.min, kbAbgerufen, d.klassenbuch) : []);
  const untisLink = $derived(`https://${schulprofil(d.einstellungen.kalender?.schule).untis}/`);
  // BD3: Lehrstoff der Stunde(n) dieser Klasse von heute, fertig zum Einfügen
  function lehrstoffHeute(bezug: string): string {
    const lage = kbLagen.find((l) => l.schluessel === bezug);
    const k = lage && d.kurse.find((x) => x.id === lage.kursId);
    if (!k) return '';
    const eintraege = Object.keys(k.lernstoff).filter((s) => s === hISO || s.startsWith(`${hISO}#`)).sort();
    const text = eintraege.map((s) => lehrstoffText(k.lernstoff[s])).filter(Boolean).join('\n');
    return text || lehrstoffText(undefined, planAn ? blockAm(d, k, hISO, hISO, lage.beginn)?.reihe?.titel : '');
  }
  async function lehrstoffKopieren(text: string) {
    try { await navigator.clipboard.writeText(text); zeige('Kopiert. In WebUntis beim Lehrstoff einfügen.'); }
    catch { zeige('Kopieren ging nicht.'); }
  }
  function klassenbuchErledigt(bezug: string) {
    const alt = d.klassenbuch ?? [];
    const gestern = plusTageISO(hISO, -1);
    d.klassenbuch = [...alt.filter((x) => x.slice(0, 10) >= gestern), bezug];
    speichern();
    zeige('Klassenbuch abgehakt', () => { d.klassenbuch = alt; speichern(); });
  }
  const zuletztText = (z: Zuletzt) => (z.titel && z.titel !== 'L.E.O.' ? z.titel : z.pfad); // ältere Einträge ohne Seitentitel

  // Checkliste der Klausur (P27, E212): je Klausur der nächsten drei Wochen der dringendste offene Punkt
  const klausurAufgaben = $derived.by(() => {
    const raus: Aufgabe[] = [];
    if (!an('planung') || d.einstellungen.klausurVorlage?.hinweis === false) return raus;
    const bis = plusTage(hISO, 21);
    for (const k of d.kurse.filter((x) => !x.archiviert && x.leistungen.some((y) => y.gruppe === 'klausuren' && y.datum && y.datum >= hISO && y.datum <= bis))) {
      const plan = semesterPlan(d, k, aktuellesHalbjahr(d, hISO), hISO);
      for (const b of plan.bloecke.filter((x) => x.klausur && x.datum >= hISO && x.datum <= bis)) {
        const l = klausurLeistung(b);
        // nur Klausuren, an denen schon geplant wird (Stoff, Haken, eigene Punkte): wer die Checkliste nicht nutzt, wird nicht erinnert
        if (!l || !(l.klausur?.inhalte?.length || Object.keys(l.klausur?.haken ?? {}).length || l.klausur?.eigene?.length)) continue;
        const ps = checkliste({ kurs: k, l, weg: wegZurKlausur(plan.bloecke, hISO, b.datum), bloecke: plan.bloecke, heute: hISO, nachschreiben: d.nachschreiben ?? [],
          klausurUhrAbgabe: d.einstellungen.klausurUhr?.abgabe, ntaZahl: k.schueler.filter((sid) => d.schueler.find((s) => s.id === sid)?.nta).length, an: (m) => an(m as ModulId), vorlage: d.einstellungen.klausurVorlage });
        const f = faelligBald(ps, hISO).filter((p) => p.gruppe === 'vor');
        if (!f.length) continue;
        const offen = ps.filter((p) => !p.erledigt && p.gruppe === 'vor').length;
        raus.push({ schluessel: `klausur|${k.id}|${l.id}`, art: 'klausur', dring: f[0].faellig! < hISO ? 3 : 2, ton: f[0].faellig! < hISO ? 'hinweis' : 'ruhig',
          titel: `${l.name} ${k.klasse}: ${f[0].titel}`, unter: `Klausur ${datumWt(b.datum)} · ${offen === 1 ? 'noch 1 Punkt' : `noch ${offen} Punkte`} offen`,
          href: `/planung/${k.id}?klausur=${l.id}&reiter=checkliste`, aktion: 'Checkliste' });
      }
    }
    return raus;
  });

  // ---------- Heute-Cockpit in drei Zonen (UI-01, E192) ----------
  // Zone 1 „Jetzt“: genau eins von laufender/nächster Stunde, nächstem Unterrichtstag, Erste Schritte, „noch keine Klassen“.
  const zeigeHaupt = $derived(!!haupt && !(morgen && 'tagText' in haupt && haupt.tagText));
  const jetztZone = $derived(jetztArt({ stundeHeute: zeigeHaupt, morgen: !!morgen, ersteSchritte: ersteSchritteZeigen, keineKurse: !d.kurse.length }));

  // Zone 2 „Zu erledigen“: alles, was vorher eigene Karten waren, in einer Liste nach Dringlichkeit
  const ns = $derived(notenschlussHinweis(d, jetzt));
  const aufgaben = $derived.by(() => {
    const l: Aufgabe[] = [];
    for (const n of nachtrag) {
      const k = kurs(n.kursId);
      l.push({ schluessel: `stand|${n.kursId}`, art: 'stand', bezug: n.kursId, dring: 3, ton: 'hinweis', titel: `Stand fehlt: ${k.klasse} ${k.fach}`,
        unter: `${n.anzahl > 1 ? `${n.anzahl} Stunden, ` : ''}${n.beginn} bis ${n.ende} · ein Satz reicht fürs nächste Mal`, aktion: 'Nachtragen' });
    }
    if (an('nachschreiben')) {
      if (nach.ohneTermin.length) l.push({ schluessel: 'nach|ohne', art: 'nachschreiben', dring: 3, ton: 'warn', titel: `${nach.ohneTermin.length} ohne Nachschreibtermin`,
        unter: nachKlassen.join(', '), href: '/nachschreiben', aktion: 'Termin planen' });
      for (const t of nachTermine) {
        const was = terminAufgaben(t);
        if (!was) continue;
        const vorbei = t.termin.datum < hISO;
        l.push({ schluessel: `nach|${t.termin.id}`, art: 'nachschreiben', dring: vorbei || t.termin.datum === hISO ? 3 : 2, ton: vorbei ? 'warn' : 'hinweis',
          titel: `Nachschreiben ${t.termin.datum === hISO ? 'heute' : datumWt(t.termin.datum)} ${t.termin.beginn}`, unter: `${was} · Raum ${t.termin.raum}`, href: '/nachschreiben', aktion: 'Öffnen' });
      }
      if (nach.hinweise.length) l.push({ schluessel: 'nach|hinweise', art: 'nachschreiben', dring: 2, ton: 'ruhig', titel: `Nachschreiben: ${nach.hinweise.length} Status geändert`,
        unter: 'laut Fehlzeiten, bitte selbst entscheiden', href: '/nachschreiben', aktion: 'Ansehen' });
    }
    for (const e of d.eingang ?? [])
      l.push({ schluessel: `eingang|${e.id}`, art: 'eingang', bezug: e.id, dring: 2, ton: 'ruhig', titel: `„${e.text}“`, unter: `Schnellnotiz vom ${datumKurz(e.datum)} · ohne Ziel`, aktion: 'Zuordnen' });
    if (zuletztZeigen(zuletzt, jetzt.getTime()))
      l.push({ schluessel: 'zuletzt', art: 'zuletzt', dring: 2, ton: 'ruhig', titel: `Zurück zu ${zuletztText(zuletzt!)}`, unter: `auf diesem Gerät · ${vorText(zuletzt!.zeit, jetzt.getTime())}`, href: zuletzt!.pfad, aktion: 'Weiter' });
    for (const o of weiterSpalten) {
      const k = kurs(o.kursId);
      const sp = k.leistungen.find((x) => x.id === o.leistungId);
      if (!sp) continue;
      l.push({ schluessel: `spalte|${o.kursId}|${o.leistungId}`, art: 'spalte', bezug: `${o.kursId}|${o.leistungId}`, dring: 2, ton: 'ruhig', titel: `${sp.name} weiter eintragen`,
        unter: `${k.klasse} ${k.fach} · ${o.eingetragen} von ${o.von} eingetragen`, href: `/kurs/${k.id}?spalte=${sp.id}`, aktion: 'Weiter' });
    }
    l.push(...klausurAufgaben);
    if (an('abgaben')) for (const x of faelligeAbgaben(d.kurse, hISO)) {
      const k = kurs(x.kursId);
      l.push({ schluessel: `abgabe-${x.kursId}-${x.id}`, art: 'abgabe', dring: x.frist < hISO ? 3 : 2, ton: 'hinweis', titel: x.titel,
        unter: `${k.klasse} ${k.fach} · ${x.fehlt} von ${x.von} fehlen noch`, href: `/abgaben/${x.kursId}?a=${x.id}`, aktion: 'Abhaken' });
    }
    l.push(...klassenbuchAufgaben(kbLagen, d.kurse));
    l.push(...korrekturAufgaben(korrektur, d.kurse));
    l.push(...fruehAufgaben(frueh.map((f) => ({ sid: f.s.id, name: name(f.s), kursId: f.k.id, kurs: `${f.k.klasse} ${f.k.fach}`, aufmerksam: f.aufmerksam, rot: f.rot, texte: f.texte }))));
    if (an('klassenleitung')) {
      const geleitet = leitungKlassen(d.einstellungen);
      l.push(...leitungAufgaben(geleitet, hISO, d.einstellungen.leitungAus, d.schueler));
      l.push(...wiedervorlageAufgaben(geleitet, d.einstellungen.leitungGespraeche, d.einstellungen.untis?.schule ?? '', hISO,
        !(sichtschutz.an && d.einstellungen.sichtschutzMehr), d.einstellungen.leitungAus, d.schueler));
    }
    // Halbjahresende (E143): Notenschluss in höchstens drei Wochen und noch Klassen offen
    // Löschkonzept (EF13): nach dem Schuljahreswechsel einmal leise erinnern, wenn alte Daten fällig sind
    if (jetzt.getMonth() === 7 || jetzt.getMonth() === 8) {
      const lp = loeschPlan(d, isoDatum(jetzt));
      if (lp.posten.length) l.push({ schluessel: 'loeschen', art: 'loeschen', dring: 1, ton: 'ruhig', titel: 'Alte Schülerdaten löschen', unter: 'Aufbewahrungsfrist abgelaufen', href: '/mehr#daten', aktion: 'Ansehen' });
    }
    if (ns) l.push({ schluessel: 'notenschluss', art: 'halbjahr', dring: notenschlussDring(ns.tage), ton: ns.tage <= 7 ? 'hinweis' : 'ruhig',
      titel: `Notenschluss ${ns.tage === 0 ? 'heute' : ns.tage === 1 ? 'morgen' : `in ${ns.tage} Tagen`}`, unter: `${datumWt(d.einstellungen.notenschluss!)} · ${ns.offen} von ${ns.klassen} Klassen noch offen`, href: '/halbjahr', aktion: 'Halbjahr' });
    const monat = jetzt.toISOString().slice(0, 7);
    for (const k of d.kurse.filter((x) => !x.archiviert)) {
      const ml = k.leistungen.find((x) => x.monat === monat);
      if (ml && k.schueler.some((s) => k.zellen[zellSchluessel(ml.id, s)]?.wert === undefined))
        l.push({ schluessel: `monat|${k.id}`, art: 'monat', dring: 1, ton: 'ruhig', titel: `Monatsnote ${ml.name} offen`, unter: k.name, href: `/kurs/${k.id}?monatsnote=1`, aktion: 'Öffnen' });
    }
    return ordnen(l);
  });
  let alleZeigen = $state(false);
  let nachtragOffen = $state<string | null>(null);
  const zeilen = $derived(sichtbar(aufgaben, alleZeigen));

  // Zone 3 „Rückblick“: eingeklappt, der Zustand bleibt auf dem Gerät
  const RUECK = 'leo-rueckblick-offen';
  let rueckOffen = $state(false);
  onMount(() => { try { rueckOffen = localStorage.getItem(geraeteKey(RUECK)) === '1'; } catch { /* privat */ } });
  // E271: Auf großen Bildschirmen steht der Rückblick offen in einer eigenen Spalte. Das ändert die gemerkte Wahl nicht.
  let fensterBreite = $state(0);
  const mitSeite = $derived(fensterBreite >= 2100);
  function rueckUmschalten(e: Event) {
    if (mitSeite) return;
    rueckOffen = (e.currentTarget as HTMLDetailsElement).open;
    try { localStorage.setItem(geraeteKey(RUECK), rueckOffen ? '1' : '0'); } catch { /* privat */ }
  }
  const nachGeplant = $derived(an('nachschreiben') ? nachTermine.filter((t) => !terminAufgaben(t)) : []);
  const heuteErfasst = $derived(heuteMitarbeit || heuteFehlt || heuteZuSpaet);
  const rueckDa = $derived(!!heuteErfasst || !!woche || nachGeplant.length > 0 || (kalenderAn && demnaechst.length > 0));
  const rueckKurz = $derived([
    heuteErfasst ? `heute ${[an('muendlich') && heuteMitarbeit ? `${heuteMitarbeit} mündlich` : '', heuteFehlt ? `${heuteFehlt} fehlen` : '', heuteZuSpaet ? `${heuteZuSpaet} verspätet` : ''].filter(Boolean).join(', ')}` : '',
    kalenderAn && demnaechst[0] ? `${demnaechst[0].datum === hISO ? 'Heute' : datumWt(demnaechst[0].datum)} · ${demnaechst[0].titel}` : ''
  ].filter(Boolean).join(' · '));
</script>

<svelte:head><title>Heute</title></svelte:head>

<Seitenkopf titel="Heute" info="{jetzt.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })} · {plan.heute.length} {plan.heute.length === 1 ? 'Stunde' : 'Stunden'}">
  {#snippet rechts()}
  {#if an('stunde')}<button class="pille" onclick={teststunde} title="Live-Stunde mit erfundenen Namen ausprobieren, echte Klassen bleiben unberührt">Teststunde</button>{/if}
  <a class="pille" href="/woche" title="Was diese Woche erfasst wurde und was offen ist">Wochenrückblick</a>
  <!-- Suche und Sperren stehen in der Navigation (UI-Runde 01.12.). Am Handy fehlt dort Sperren, daher nur dort hier oben. -->
  <button class="pille nur-handy" onclick={() => abmelden()}>{abmeldeText()}</button>
  {/snippet}
</Seitenkopf>

{#snippet ersteSchritte(knapp: boolean)}
    <section class="karte erste" class:knapp aria-label="Erste Schritte">
      <div class="zeile">{#if knapp}<button class="link aufklapp raum" aria-expanded={ersteOffen} onclick={() => (ersteOffen = !ersteOffen)}><h2>Erste Schritte</h2></button>{:else}<h2 class="raum">Erste Schritte</h2>{/if}<span class="klein leise zahl">{schritte.filter((s) => s.fertig).length} von {schritte.length}</span><button class="weg" onclick={ersteSchritteWeg} aria-label="Erste Schritte ausblenden" title="Ausblenden">×</button></div>
      {#if !knapp || ersteOffen}<ol class="schritte">
        {#each schritte as s (s.text)}
          <li class:fertig={s.fertig}>
            <span class="haken" aria-hidden="true">{s.fertig ? '✓' : ''}</span>
            {#if s.fertig}<span><b>{s.text}</b></span>{:else}<a href={s.href}><b>{s.text}</b><span class="klein leise">{s.hilfe}</span></a>{/if}
          </li>
        {/each}
      </ol>{/if}
    </section>
{/snippet}

<svelte:window bind:innerWidth={fensterBreite} />

<div class="seite" class:dreispaltig={rueckDa}>
  <div class="haupt">
  <UntisWarnung {jetzt} leise={plan.heute.length > 0} />
  {#if ohneCode}
    <section class="karte codehinweis" aria-label="Wiederherstellungscode">
      <p class="klein">Vergisst du dein Passwort, sind die Daten ohne <b>Wiederherstellungscode</b> verloren. Einmal ausdrucken reicht.</p>
      <a class="pille" href="/mehr#schutz">Code einrichten</a>
      <button class="weg" onclick={codeHinweisWeg} aria-label="Hinweis ausblenden" title="Ausblenden">×</button>
    </section>
  {/if}
  {#if plan.heute.length}
    <nav class="leiste" aria-label="Stunden heute">
      {#each plan.heute as s}
        {@const vorbei = minuten(s.ende) <= plan.min}
        {#if !s.kursId}
          <!-- Ohne eigene Lerngruppe (E149, E150): eigene Klasse in anderem Fach (Verweis auf die Klasse) oder fremde Klasse (nur Info) -->
          {@const laeuftV = !s.ausfall && minuten(s.beginn) <= plan.min && plan.min < minuten(s.ende)}
          {@const eigene = s.eigeneKlassen?.[0]}
          <svelte:element this={eigene ? 'a' : 'span'} href={eigene ? (an('sitzplan') ? `/sitzplan/${eigene}` : `/kurs/${eigene}`) : undefined} class="stunde vertretung" class:jetzt={laeuftV} class:vorbei={vorbei && !s.ausfall} class:ausfall={s.ausfall}
            title={eigene ? 'Deine Klasse, anderes Fach: öffnet den Sitzplan' : 'Klasse, die du sonst nicht hast'}>
            <span class="zahl klein">{s.beginn}{s.ausfall ? ' · Ausfall' : laeuftV ? ' · läuft' : vorbei ? ' · ✓' : ''} · {eigene ? 'deine Klasse, anderes Fach' : 'fremde Klasse'}</span>
            <b>{s.titel}</b>{#if s.raum}<span class="klein leise">Raum {s.raum}</span>{/if}
          </svelte:element>
        {:else}
          {@const k = kurs(s.kursId)}
          <a href={s.ausfall ? undefined : an('stunde') ? stundenAdresse(k.id, { datum: hISO, beginn: s.beginn }) : `/kurs/${k.id}`} class="stunde" class:jetzt={s === plan.laeuft} class:vorbei={vorbei && !s.ausfall} class:ausfall={s.ausfall} title={s.abgegeben ? 'Eine andere Lehrkraft übernimmt die Stunde (laut WebUntis)' : s.ausfall ? 'Ausfall laut WebUntis' : s.vertretung ? 'Vertretung laut WebUntis' : undefined}>
            <span class="zahl klein">{s.beginn}{s.abgegeben ? ' · frei, vertreten' : s.ausfall ? ' · Ausfall' : s === plan.laeuft ? ' · läuft' : vorbei ? ' · ✓' : ''}{s.vertretung && !s.ausfall ? ' · Vertretung' : ''}{s.pruefung && !s.ausfall ? ' · Prüfung' : ''}</span>
            <b>{k.klasse} {k.fach}</b>{#if s.zusammen}<span class="klein">zusammen: {s.zusammen}</span>{/if}
            {#if vorbei && !s.ausfall && nachtrag.some((n) => n.kursId === k.id)}<span class="standfehlt">Stand fehlt</span>{/if}
            {#if s === plan.laeuft}<span class="mini-balken"><span style:width="{Math.min(100, ((plan.min - minuten(s.beginn)) / (minuten(s.ende) - minuten(s.beginn))) * 100)}%"></span></span>{/if}
          </a>
        {/if}
      {/each}
    </nav>
  {/if}


  {#snippet vorbereitet(k: Kurs, datum: string, beginn: string)}
    {@const v = vorbereitung(k, datum, beginn)}
    <div class="vorbereitung">
      <div>
        {#if planAn}<span>{v.thema || 'Noch kein Thema'}</span>{/if}
        <div class="zeile wrap klein">
          {#if planAn}<span class:bereit={!!v.thema}>{v.thema ? '✓ Thema' : 'Thema fehlt'}</span>{/if}
          {#if v.ablauf}<span class="bereit">✓ Ablauf</span>{/if}
          {#if v.material}<span class="bereit">✓ Material {v.material}</span>{/if}
        </div>
      </div>
      {#if planAn}<a class="knopf" href="/planung/{k.id}?stunde={encodeURIComponent(stundeVon(k.id, datum, beginn))}">{v.thema ? 'Ansehen' : 'Vorbereiten'}</a>{/if}
    </div>
  {/snippet}
  <!-- Drei Zonen (UI-01, E192): Jetzt · Zu erledigen · Rückblick. Leere Zonen verschwinden. -->
  <div class="zonen" class:einzeln={!jetztZone || !aufgaben.length}>
    {#if jetztZone}
    <div class="zone" data-tour="jetzt">
      <h2 class="zonetitel">Jetzt</h2>
    {#if jetztZone === 'stunde' && haupt}
      {@const k = kurs(haupt.kursId)}
        {@const vorn = vorbereitung(k, hauptDatum, haupt.beginn)}
        {@const adresse = stundenAdresse(k.id, { datum: hauptDatum, beginn: haupt.beginn })}
      <!-- D13: die ganze Kachel führt in die Live-Stunde; Knöpfe und Links darin behalten ihr eigenes Ziel -->
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <section class="karte laeuft" class:aktiv={!!plan.laeuft} class:tippbar={an('stunde')} onclick={(e) => { if (an('stunde') && !(e.target as HTMLElement).closest('a, button, input, textarea, select, label')) goto(stundenAdresse(k.id, { datum: hauptDatum, beginn: haupt.beginn })); }}>
        <div class="oben">
          <span class="marke">{plan.laeuft ? 'Läuft gerade · noch ' + (minuten(haupt.ende) - plan.min) + ' Min.' : `Als Nächstes${'tagText' in haupt && haupt.tagText ? ' · ' + haupt.tagText : ''}`}</span>
          <span class="leise">Raum {haupt.raum || k.raum} · Schüler ({k.schueler.length})</span>
        </div>
        <div><b>{k.name}{vorn.fortschritt}</b>
          {#if planAn}<h2 class="kursname">{vorn.thema || 'Noch kein Thema'}</h2>{/if}
        </div>
        {#if haupt.zusammen || haupt.vertretung}<p class="klein leise">{haupt.vertretung ? 'Vertretung' : ''}{haupt.vertretung && haupt.zusammen ? ' · ' : ''}{haupt.zusammen ? `zusammen: ${haupt.zusammen}` : ''}</p>{/if}
        {#if plan.ausfallJetzt && !plan.laeuft}
          {@const a = kurs(plan.ausfallJetzt.kursId)}
          <p class="ausfallhinweis klein">{a.klasse} {a.fach} ({plan.ausfallJetzt.beginn} bis {plan.ausfallJetzt.ende}) {plan.ausfallJetzt.abgegeben ? 'übernimmt laut WebUntis eine andere Lehrkraft, du hast frei.' : 'fällt laut WebUntis aus.'}</p>
        {/if}
        <div class="knoepfe">
          {#if an('stunde')}
            <a class="knopf haupt einstieg" href={adresse}>Unterricht öffnen<small>Ablauf, Anwesenheit, Tafel</small></a>
            {#if ablageAn}<a class="knopf" href="{adresse}&material=1">Material<small>{vorn.material} bereit</small></a>{/if}
          {/if}
          <a class="knopf" href="/kurs/{k.id}">Noten<small>Notenbuch</small></a>
        </div>
        {#if standAn}
          {@const v = letzteStunde(k, stundeVon(k.id, hauptDatum, haupt.beginn))}
          {@const mk = faelligeMerker(k, stundeVon(k.id, hauptDatum, haupt.beginn))}
          {#if v?.stand || v?.hausaufgabe || mk.length}
            <div class="uebergang">
              <span class="klein leise">Wo wir stehengeblieben sind{v?.stand ? ` (${datumKurz(v.standDatum)}, ${seitText(v.standDatum, hISO)})` : ''}</span>
              {#if v?.stand}<p>{v.stand}</p>{/if}
              {#if v?.hausaufgabe}<p class="klein"><span class="leise">Hausaufgabe:</span> {v.hausaufgabe} {#if an('hausaufgaben') && an('stunde')} · <a href="{adresse}&ha=1">kontrollieren ›</a>{/if}</p>{/if}
              {#if mk.length}<p class="klein"><span class="leise">Nicht vergessen:</span> {mk.map((m) => m.text).join(' · ')}</p>{/if}
            </div>
          {/if}
        {/if}
        {#if stilleIn(k.id, hauptDatum).length}
          {@const st = stilleIn(k.id, hauptDatum)}
          <p class="klein radarzeile nur-gross"><span class="still" aria-hidden="true"></span><span><span class="leise">Länger nicht dran:</span> {st.slice(0, 5).join(', ')}{st.length > 5 ? ` und ${st.length - 5} weitere` : ''}</span></p>
        {/if}
        <div class="zeile wrap klein">
        <a class="knopf" href="/kurs/{k.id}?neu=1">+ Leistung</a>
        {#if planAn}<a href="/planung/{k.id}?stunde={encodeURIComponent(stundeVon(k.id, hauptDatum, haupt.beginn))}">Planung</a>{/if}
        {#if istAn(d.einstellungen, 'interaktiv')}
          {#if mitFuerStunde(k.id, hauptDatum, haupt.beginn)}
            <p class="klein geplant mitbereit" data-test="heute-interaktiv"><span class="leise">Interaktiv bereit:</span> {#each mitTitel(k.id, hauptDatum, haupt.beginn) as t}<a class="mitchip" href={stundenAdresse(k.id, { datum: hauptDatum, beginn: haupt.beginn })}>{t.slice(0, 36)}</a>{/each}</p>
          {:else if an('stunde')}
            <p class="klein geplant"><a class="mitchip leer" href="/planung?reiter=interaktiv" data-test="heute-interaktiv-leer">+ Interaktiv vorbereiten</a></p>
          {/if}
        {/if}
        </div>
        {#if !plan.laeuft && an('stunde')}<p class="klein leise">Stunden laufen zu ihren festen Zeiten. Ausprobieren geht jederzeit mit der <button class="link" onclick={teststunde}>Teststunde</button>.</p>{/if}
      </section>
    {/if}

    {#if jetztZone === 'stunde' && danach && planAn}
      {@const k = kurs(danach.kursId)}
      <section class="karte" aria-label="Nächste Stunde">
        <div class="oben"><span class="marke">Danach · {danach.beginn}</span><span class="leise">Raum {danach.raum || k.raum}</span></div>
        <b>{k.name}</b>
        {@render vorbereitet(k, hISO, danach.beginn)}
      </section>
    {/if}
    {#if jetztZone === 'morgen' && morgen}
    <section class="karte morgenkarte" aria-label="{morgenTitel}">
      <div class="marke">{plan.heute.some(s => s.kursId && !s.ausfall) ? 'Nächster Unterrichtstag' : 'Heute kein Unterricht'}</div>
      <div class="zeile"><h2 class="raum">{morgenTitel}</h2><span class="klein leise">{morgenDatum} · {morgen.stunden.filter((s) => !s.ausfall).length} {morgen.stunden.filter((s) => !s.ausfall).length === 1 ? 'Stunde' : 'Stunden'}</span></div>
      <ul class="morgenliste">
        {#each morgen.stunden as s (s.kursId + s.beginn)}
          {@const k = kurs(s.kursId)}
          <li class:ausfall={s.ausfall}>
            <a class="mkopf" href={s.ausfall ? undefined : an('stunde') ? stundenAdresse(k.id, { datum: morgen.iso, beginn: s.beginn }) : `/kurs/${k.id}`}>
              <b>{s.beginn} · {k.klasse} {k.fach}{s.ausfall ? '' : vorbereitung(k, morgen.iso, s.beginn).fortschritt}</b><span class="klein leise">{s.ausfall ? 'fällt aus' : `Raum ${s.raum ?? k.raum}`}</span>
            </a>
            {#if !s.ausfall}
              {#each pruefungenAm(k, morgen.iso) as l (l.id)}<p class="klein"><span class="pruefung">{l.name}</span></p>{/each}
              {@render vorbereitet(k, morgen.iso, s.beginn)}
              {#if standAn && faelligeMerker(k, stundeVon(k.id, morgen.iso, s.beginn)).length}<p class="klein"><span class="leise">Nicht vergessen:</span> {faelligeMerker(k, stundeVon(k.id, morgen.iso, s.beginn)).map((x) => x.text).join(' · ')}</p>{/if}
              {#if standAn && an('hausaufgaben') && letzteStunde(k, stundeVon(k.id, morgen.iso, s.beginn))?.hausaufgabe}<p class="klein"><span class="leise">Hausaufgabe fällig:</span> {letzteStunde(k, stundeVon(k.id, morgen.iso, s.beginn))?.hausaufgabe}</p>{/if}
            {/if}
          </li>
        {/each}
      </ul>
    </section>
    {/if}

    {#if jetztZone === 'start'}{@render ersteSchritte(false)}{/if}
    {#if jetztZone === 'leer'}
      <section class="karte leer">
        <h2>Noch keine Klassen</h2>
        <p>Hol dir Klassen, Schüler und Stundenplan aus WebUntis, oder lege eine Klasse selbst an bzw. übernimm sie aus einer Datei. Danach steht hier jeden Morgen dein Tag.</p>
        <div class="zeile"><a class="knopf haupt" href="/mehr/anmeldungen">WebUntis verbinden</a><a class="knopf" href="/import">Klasse anlegen oder Datei übernehmen</a><a class="knopf leise" href="/mehr#module">Module ansehen</a></div>
      </section>
    {/if}
    </div>
    {/if}

    {#if aufgaben.length}
    <section class="zone" aria-label="Zu erledigen" data-tour="erledigen">
      <h2 class="zonetitel">Zu erledigen <span class="anz zahl">{aufgaben.length}</span></h2>
      <div class="karte aufgaben">
        <ul class="aufg">
          {#each zeilen as a (a.schluessel)}
            <li>
              <span class="punkt {a.ton}" aria-hidden="true"></span>
              <div class="txt">
                {#if a.href}<a class="titel" href={a.href}>{a.titel}</a>{:else}<span class="titel">{a.titel}</span>{/if}
                {#if a.quelle}<span class="quelle">{a.quelle}</span>{/if}
                {#if a.unter}<span class="unter">{a.unter}</span>{/if}
                {#if a.art === 'stand' && nachtragOffen === a.bezug}
                  {@const n = nachtrag.find((x) => x.kursId === a.bezug)}
                  {#if n}
                    {@const k = kurs(n.kursId)}
                    {@const vs = vorschlaege(themaHeute(n.kursId))}
                    <div class="nachtrag">
                      {#if vs.length}<div class="zeile wrap">
                        {#each vs as v}<button class="chip" onclick={() => nachtragVorschlag(n.kursId, v)} title={v.offen ? 'Text ergänzen' : `Speichert „${v.wert}“`}>{v.text}</button>{/each}
                      </div>{/if}
                      <div class="zeile">
                        <input class="eingabe raum" bind:this={felder[n.kursId]} bind:value={nachtragText[n.kursId]} onkeydown={(e) => e.key === 'Enter' && nachtragen(n.kursId)} placeholder={themaHeute(n.kursId) ? `z. B. ${themaHeute(n.kursId)} bis …` : 'z. B. Aufgabe 3 besprochen, weiter mit 4'} aria-label="Stand {k.klasse} {k.fach}" />
                        <button class="knopf" onclick={() => nachtragen(n.kursId)} disabled={!(nachtragText[n.kursId] ?? '').trim()}>Speichern</button>
                      </div>
                    </div>
                  {/if}
                {/if}
              </div>
              {#if a.art === 'stand'}
                <button class="pille akt" aria-expanded={nachtragOffen === a.bezug} onclick={() => (nachtragOffen = nachtragOffen === a.bezug ? null : a.bezug!)}>{nachtragOffen === a.bezug ? 'Schließen' : a.aktion}</button>
              {:else if a.art === 'eingang'}
                {@const e = (d.eingang ?? []).find((x) => x.id === a.bezug)}
                {#if e}<button class="pille akt" onclick={() => schnellOeffnen(e.text, e.id)}>Zuordnen</button>
                <button class="weg" onclick={() => eingangWeg(e.id)} aria-label="Abhaken" title="Abhaken">✓</button>{/if}
              {:else if a.art === 'klassenbuch'}
                {@const stoff = lehrstoffHeute(a.bezug!)}
                {#if stoff}<button class="pille akt" onclick={() => lehrstoffKopieren(stoff)}>Lehrstoff kopieren</button>{/if}
                <a class="pille akt" href={untisLink} target="_blank" rel="noopener noreferrer" title="WebUntis in neuem Tab öffnen">{a.aktion}</a>
                <button class="weg" onclick={() => klassenbuchErledigt(a.bezug!)} aria-label="Klassenbuch erledigt" title="Erledigt">✓</button>
              {:else if a.art === 'korrektur'}
                {#if a.href}<a class="pille akt" href={a.href}>{a.aktion}</a>{:else}<button class="pille akt" onclick={() => zurueckgegeben(a.bezug!)}>{a.aktion}</button>{/if}
              {:else if a.art === 'spalte'}
                {@const o = weiterSpalten.find((x) => `${x.kursId}|${x.leistungId}` === a.bezug)}
                <a class="pille akt" href={a.href}>{a.aktion}</a>
                {#if o}<button class="weg" onclick={() => spalteWeg(o)} aria-label="Ausblenden" title="Ausblenden, bis sich in der Spalte etwas ändert">×</button>{/if}
              {:else if a.href}
                <a class="pille akt" href={a.href}>{a.aktion}</a>
              {/if}
            </li>
          {/each}
        </ul>
        {#if aufgaben.length > SICHTBAR}
          <button class="alle" onclick={() => (alleZeigen = !alleZeigen)}>{alleZeigen ? 'Weniger zeigen' : `Alle zeigen (${aufgaben.length})`}</button>
        {/if}
      </div>
    </section>
    {/if}
  </div>

  </div>

  {#if rueckDa}
  <details class="karte rueck" open={mitSeite || rueckOffen} ontoggle={rueckUmschalten}>
    <summary><b>Rückblick</b><span class="klein leise">{rueckKurz}</span></summary>
    <div class="rueckinhalt">
      {#if heuteErfasst}
      <div>
        <h3>Heute erfasst</h3>
        <div class="zahlen">
          {#if an('muendlich')}<div><b class="zahl">{heuteMitarbeit}</b><span class="klein leise">mündliche Bewertungen</span></div>{/if}
          <div><b class="zahl">{heuteFehlt}</b><span class="klein leise">fehlen</span></div>
          <div><b class="zahl">{heuteZuSpaet}</b><span class="klein leise">verspätet</span></div>
        </div>
      </div>
      {/if}
      {#if woche}
      <div>
        <a class="titelzeile" href="/woche"><h3 class="raum">Diese Woche</h3><span class="klein">Rückblick ›</span></a>
        <div class="zahlen">
          {#if an('muendlich')}<a href="/woche"><b class="zahl">{woche.muendlich}</b><span class="klein leise">mündliche Bewertungen</span></a>{/if}
          {#if an('muendlich')}<a href="/woche"><b class="zahl" class:gold={wocheOhne > 0}>{wocheOhne}</b><span class="klein leise">ohne mündlichen Eintrag</span></a>{/if}
          <a href="/woche"><b class="zahl" class:gold={wocheLuecken > 0}>{wocheLuecken}</b><span class="klein leise">Notenspalten mit Lücken</span></a>
        </div>
      </div>
      {/if}
      {#if nachGeplant.length || (kalenderAn && demnaechst.length)}
      <div>
        <a class="titelzeile" href={kalenderAn ? '/kalender' : '/nachschreiben'}><h3 class="raum">Demnächst</h3><span class="klein">{kalenderAn ? 'Kalender ›' : 'Nachschreiben ›'}</span></a>
        <ul class="liste">
          {#each nachGeplant.slice(0, 3) as t (t.termin.id)}
            <li><a href="/nachschreiben">{t.termin.datum === hISO ? 'Heute' : datumWt(t.termin.datum)} {t.termin.beginn} · Nachschreiben</a><span class="klein leise">{t.eintraege.length} Schüler · Raum {t.termin.raum}</span></li>
          {/each}
          {#if kalenderAn}
            {#each demnaechst as e (e)}
              <li>
                <a href={e.href ?? '/kalender'}>{e.datum === hISO ? 'Heute' : datumWt(e.datum)}{e.beginn ? ` ${e.beginn}` : ''} · {e.titel}</a>
                <span class="klein leise">{e.klasse ?? (e.art === 'klausur' || e.art === 'test' || e.art === 'nachschreiben' || e.art === 'ferien' ? '' : artName(e.art))}{e.frei ? ' · unterrichtsfrei' : ''}</span>
              </li>
            {/each}
          {/if}
        </ul>
      </div>
      {/if}
    </div>
  </details>
  {/if}
  {#if ersteSchritteZeigen && jetztZone !== 'start'}{@render ersteSchritte(true)}{/if}
</div>

<style>
  .codehinweis { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 16px; }
  .codehinweis p { margin: 0; flex: 1 1 240px; }
  .erste { margin-bottom: 16px; }
  .zone .erste, .zone .leer { margin: 0; }
  /* D7 Morgen-Karte */
  .morgenliste { list-style: none; margin: 10px 0 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .morgenliste li { border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); padding: 10px 12px; }
  .morgenliste li.ausfall { color: var(--leo-leise); background: var(--leo-flaeche-leise); }
  .morgenliste p { margin: 4px 0 0; }
  .mkopf { display: flex; justify-content: space-between; gap: 8px; text-decoration: none; color: var(--leo-tinte); }
  .pruefung { display: inline-block; padding: 1px 8px; border-radius: var(--leo-r-pill); background: var(--leo-stern-hell); font-weight: 600; }
  /* D13: während einer Stunde eingeklappt ganz unten */
  .erste.knapp { margin: 16px 0 0; }
  .aufklapp { text-align: left; color: var(--leo-tinte); text-decoration: none; }
  .aufklapp h2::after { content: ' ›'; color: var(--leo-leise); }
  .aufklapp[aria-expanded='true'] h2::after { content: ' ⌄'; }
  .laeuft.tippbar { cursor: pointer; }
  .mitbereit { display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center; }
  .mitchip { display: inline-flex; align-items: center; min-height: 32px; padding: 0 12px; border-radius: var(--leo-r-m); background: var(--leo-akzent); color: var(--leo-auf-akzent); font-weight: 650; text-decoration: none; }
  .mitchip.leer { background: var(--leo-karte); color: var(--leo-akzent); border: 1.5px dashed var(--leo-akzent); }
  @media (max-width: 720px) { .einstieg { flex-basis: 100%; justify-content: center; } }
  .standfehlt { align-self: flex-start; margin-top: 4px; font-size: var(--leo-text-xs); font-weight: 600; padding: 1px 8px; border-radius: var(--leo-r-pill); background: var(--leo-stern-hell); color: var(--leo-tinte); }
  .schritte { list-style: none; margin: 8px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; }
  .schritte li { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border: 1px solid var(--leo-linie); border-radius: var(--leo-r-m); }
  .schritte li.fertig { background: var(--leo-flaeche-leise); color: var(--leo-leise); }
  .schritte a { display: flex; flex-direction: column; gap: 2px; text-decoration: none; color: var(--leo-tinte); }
  .haken { flex: none; width: 22px; height: 22px; border-radius: 50%; border: 1.5px solid var(--leo-linie); display: grid; place-items: center; font-size: 13px; font-weight: 700; }
  .fertig .haken { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  @media (max-width: 720px) { .schritte { grid-template-columns: 1fr 1fr; } .schritte a .klein { display: none; } .schritte li { padding: 8px 10px; } }
  .leer { margin-bottom: 16px; display: flex; flex-direction: column; gap: 10px; }
  .leer p { margin: 0; }
  .seite { padding: 20px 32px 40px; max-width: 1500px; }
  .leiste { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(170px, 1fr); gap: 12px; margin-bottom: 18px; overflow-x: auto; padding-bottom: 2px; }
  .stunde { background: var(--leo-karte); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-l); padding: 12px 18px; text-decoration: none; color: var(--leo-tinte); display: flex; flex-direction: column; gap: 2px; min-height: 72px; }
  .stunde b { font-size: 16px; }
  .stunde.jetzt { background: var(--leo-akzent); border-color: var(--leo-akzent); color: var(--leo-auf-akzent); }
  .stunde.vorbei { opacity: .8; } /* EF8: lesbar bleiben (4,5:1) */
  .stunde.ausfall { background: transparent; border-style: dashed; color: var(--leo-leise); cursor: default; }
  .stunde.vertretung { border-style: dashed; cursor: default; }
  .stunde.ausfall b { text-decoration: line-through; }
  .ausfallhinweis { margin: 0; padding: 8px 12px; border: 1px dashed var(--leo-linie); border-radius: var(--leo-r-m); color: var(--leo-leise); }
  .mini-balken { height: 4px; border-radius: 9px; background: rgba(255,255,255,.3); margin-top: 6px; overflow: hidden; }
  .mini-balken span { display: block; height: 100%; background: var(--leo-auf-akzent); }
  .zahlen { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 10px; }
  .zahlen div, .zahlen a { display: flex; flex-direction: column; text-decoration: none; color: inherit; min-width: 0; overflow-wrap: anywhere; }
  .titelzeile { display: flex; align-items: baseline; gap: 8px; text-decoration: none; color: inherit; }
  .titelzeile .klein { color: var(--leo-akzent); }
  @media (pointer: coarse) { .titelzeile { min-height: 44px; align-items: center; } .liste li > a { display: inline-flex; align-items: center; min-height: 44px; } }
  .zahlen b { font-size: 26px; font-weight: 750; }
  .laeuft { display: flex; flex-direction: column; gap: 10px; padding: 16px 20px; }
  .laeuft.aktiv { border: 2px solid var(--leo-akzent); }
  .oben { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
  .marke { color: var(--leo-akzent); font-weight: 700; font-size: 13px; text-transform: uppercase; letter-spacing: .04em; }
  .kursname { margin:2px 0; font-size: 24px; font-weight: 750; }
  .uebergang { background: var(--leo-flaeche-leise); border: 1px solid var(--leo-linie-fein); border-radius: var(--leo-r-m); padding: 10px 14px; }
  .uebergang p { margin: 4px 0 0; }
  .geplant { margin: 8px 0 0; }
  .knoepfe { display: flex; gap: 10px; flex-wrap: wrap; }
  .knoepfe .knopf { min-height: 52px; flex:1 1 92px; flex-direction:column; gap:2px; }
  .knoepfe small { font-weight:400; }
  .knoepfe .einstieg { flex-grow:2; flex-basis:165px; }
  .vorbereitung { display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:5px; }
  .bereit { background:var(--leo-akzent-hell); padding:3px 8px; border-radius:14px; margin-top:4px; }
  .liste { list-style: none; padding: 0; margin: 10px 0 0; }
  .liste li { display: flex; gap: 12px; align-items: center; padding: 10px 0; border-top: 1px dashed var(--leo-linie); }
  .liste li:first-child { border-top: 0; }
  .liste a { text-decoration: none; color: var(--leo-tinte); }
  .rot { color: var(--leo-warnung); font-weight: 600; }
  .gold { color: var(--leo-stern-text); font-weight: 600; }
  .mini2 { margin-left: auto; }
  .block { display: block; font-weight: 500; }
  .marke-auf { font-size: var(--leo-text-xs); font-weight: 700; padding: 1px 8px; border-radius: var(--leo-r-pill); background: var(--leo-warnung-hell); color: var(--leo-warnung); white-space: nowrap; }
  /* Drei Zonen (UI-01, E192): PC und iPad quer nebeneinander, darunter eine Spalte */
  .zonen { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: 20px; align-items: start; }
  .zonen.einzeln { grid-template-columns: minmax(0, 760px); }
  .zone { min-width: 0; display: flex; flex-direction: column; gap: 12px; }
  .zonetitel { margin: 0; font-size: var(--leo-text-xs); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--leo-leise); display: flex; gap: 8px; align-items: baseline; }
  .zonetitel .anz { letter-spacing: 0; }
  .aufgaben { padding: 0; overflow: hidden; }
  .aufg { list-style: none; margin: 0; padding: 0; }
  .aufg li { display: flex; align-items: center; gap: 10px; padding: 10px 14px 10px 16px; border-top: 1px solid var(--leo-linie-fein); min-height: 56px; }
  .aufg li:first-child { border-top: 0; }
  .aufg li:has(.nachtrag) { align-items: flex-start; }
  .aufg li:has(.nachtrag) .punkt { margin-top: 8px; }
  .aufg .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
  .aufg .titel { font-weight: 600; color: var(--leo-tinte); text-decoration: none; overflow-wrap: anywhere; }
  .aufg .unter { font-size: var(--leo-text-xs); color: var(--leo-leise); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .aufg .quelle { align-self: flex-start; font-size: var(--leo-text-xs); color: var(--leo-leise); border: 1px solid var(--leo-linie); border-radius: var(--leo-r-s); padding: 0 6px; margin: 2px 0; }
  .aufg .akt { flex: none; color: var(--leo-akzent); font-weight: 600; text-decoration: none; }
  .punkt { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--leo-linie); }
  .punkt.warn { background: var(--leo-warnung); }
  .punkt.hinweis { background: var(--leo-stern); }
  .aufg .nachtrag { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
  .nachtrag .zeile { display: flex; gap: 8px; align-items: center; }
  .nachtrag .wrap { flex-wrap: wrap; }
  .nachtrag input { min-width: 0; }
  .alle { display: block; width: 100%; text-align: left; padding: 12px 16px; border: 0; border-top: 1px solid var(--leo-linie-fein); background: none; color: var(--leo-akzent); font: inherit; font-weight: 600; cursor: pointer; min-height: 44px; }
  .rueck { margin-top: 20px; padding: 0; }
  .rueck summary { cursor: pointer; list-style: none; display: flex; gap: 10px; align-items: baseline; padding: 12px 16px; min-height: 44px; }
  .rueck summary::-webkit-details-marker { display: none; }
  .rueck summary::before { content: '▸'; color: var(--leo-leise); font-size: 12px; }
  .rueck[open] summary::before { content: '▾'; }
  .rueckinhalt { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); border-top: 1px solid var(--leo-linie-fein); }
  .rueckinhalt > div { padding: 14px 16px; border-left: 1px solid var(--leo-linie-fein); min-width: 0; }
  .rueckinhalt > div:first-child { border-left: 0; }
  .rueckinhalt h3 { margin: 0; font-size: 14px; }
  /* E271: ab 2100 px eine dritte Spalte statt breiterer Kacheln. Die linke Spalte behält die bisherige Breite (1500 px minus Rand). */
  @media (min-width: 2100px) {
    .seite.dreispaltig { display: grid; grid-template-columns: minmax(0, 1436px) 460px; gap: 0 20px; align-content: start; align-items: start; max-width: 1980px; }
    .haupt { grid-column: 1; grid-row: 1; min-width: 0; }
    .dreispaltig .rueck { grid-column: 2; grid-row: 1 / span 2; margin-top: 0; }
    .dreispaltig > .erste { grid-column: 1; grid-row: 2; }
    .dreispaltig .rueckinhalt { grid-template-columns: minmax(0, 1fr); }
    .dreispaltig .rueckinhalt > div { border-left: 0; border-top: 1px solid var(--leo-linie-fein); }
    .dreispaltig .rueckinhalt > div:first-child { border-top: 0; }
  }
  @media (max-width: 900px) { .zonen, .zonen.einzeln { grid-template-columns: minmax(0, 1fr); gap: 18px; } .seite { padding: 16px; } .rueckinhalt > div { border-left: 0; border-top: 1px solid var(--leo-linie-fein); } .rueckinhalt > div:first-child { border-top: 0; } }
  /* Handy: über dem ersten Scrollen nur Jetzt und Zu erledigen; „+ Leistung“ und „Noten“ stehen in den Klassen-Reitern */
  @media (max-width: 720px) { .nur-gross { display: none !important; } .laeuft { padding: 16px; gap: 10px; } .kursname { font-size: 24px; } }
  .link { background: none; border: 0; padding: 0; font: inherit; color: var(--leo-akzent); text-decoration: underline; cursor: pointer; }
  .weg { border: 0; background: none; color: var(--leo-leise); font-size: 18px; min-width: 36px; min-height: 36px; }
  .radarzeile { display: flex; gap: 8px; align-items: center; margin: 0; }
  .still { width: 10px; height: 10px; border-radius: 50%; border: 2px solid var(--leo-akzent); display: inline-block; flex: none; }
</style>
