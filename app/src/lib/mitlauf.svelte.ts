// Mitmachen (E174): Verbindung zum eigenen Server für den laufenden Raum der Stunde. Karte in der Live-Stunde und
// Tafel-Ansicht nutzen denselben Stand, damit nichts doppelt geholt wird. Abfrage alle 2 Sekunden, solange eine Frage offen ist,
// sonst alle 10 Sekunden (Namen, Nachzügler). Keine stehende Verbindung nötig, darum klappt es auch hinter dem Nginx Proxy Manager.
import { app, speichern, mitRufen, mitBereit } from './speicher.svelte';
import { mitZiel } from './briefkasten';
import { neueRundenId, neuerToken, linkHash, schluesselpaar, antwortLesen, type GeheimeAntwort } from './selbst';
import { ohneNamen, antwortEinsortieren, frageOeffentlich, frageZumSenden, fragenListe, namenEntfernen, wertSaeubern, mischen, MIT_ABFRAGE_MS } from './mitmachen';
import { avatarSaat } from './avatare';
import { frageGueltig } from './mitvorbereiten';
import { teamsBilden, wettkampfAnteil, leseStand, gelaufenMerken, wkLetzte, naechsterSchritt, folieFuerSpiel, einsatzFrage, LEVEL_S, etappeEnde } from './wettkampf';
import type { Kurs, Lernstoff, MitFrage, MitRaum, MitRunde, MitVorlage, MitWettkampf } from './typen';

export const mitLauf = $state({ belegt: [] as number[], dabei: 0, fehler: '', weg: false });
const ab = new Map<string, number>(); // Raum → schon geholte Antworten (nur im Arbeitsspeicher)
const gezeigt = new Map<string, string>(); // Raum → zuletzt an den Server gegebene Fassung der Frage (Fragenbox, Themen)
let holt = false;
let zuletzt = 0;

const titelFuer = (kurs: Pick<Kurs, 'fach' | 'klasse'>) => [kurs.fach, kurs.klasse].filter(Boolean).join(' · ').slice(0, 120);
export const offeneFrage = (r: MitRaum | undefined): MitFrage | undefined => r?.fragen.findLast((f) => !f.ende);
export const letzteFrage = (r: MitRaum | undefined): MitFrage | undefined => r?.fragen.at(-1);

/** Neuen Raum anlegen. Namen: Kurznamen der Anwesenden (Platz = Index). */
export async function mitOeffnen(kurs: Kurs, lernstoff: Lernstoff, basis: string, namen: { sid: string; name: string }[], anonym: boolean) {
  const id = neueRundenId();
  const token = neuerToken(id);
  const paar = await schluesselpaar();
  const p = paar.oeffentlich;
  const ziel = mitZiel(app.d!.einstellungen, basis);
  const { code } = await mitRufen<{ code: string }>(ziel, 'mit/start', {
    id, link: await linkHash(token), titel: titelFuer(kurs), schluessel: { kty: p.kty, crv: p.crv, x: p.x, y: p.y },
    namen: anonym ? null : namen.map((n) => n.name)
  });
  lernstoff.mitmachen = { id, token, code, ...ziel, privat: paar.privat, anonym, namen: anonym ? [] : namen, erstellt: new Date().toISOString(), fragen: [] };
  mitLauf.weg = false;
  ab.set(id, 0);
  speichern();
  return lernstoff.mitmachen;
}

/** Nachzügler: neue Namen hinten anhängen, damit vergebene Plätze ihren Index behalten. */
export async function namenErgaenzen(kurs: Kurs, raum: MitRaum, neu: { sid: string; name: string }[]) {
  if (raum.anonym) return 0;
  const dazu = neu.filter((n) => !raum.namen.some((a) => a.sid === n.sid));
  if (!dazu.length) return 0;
  const namen = [...raum.namen, ...dazu].slice(0, 60);
  const p = await schluesselOeffentlich(raum);
  await mitRufen(raum, 'mit/start', { id: raum.id, link: await linkHash(raum.token), titel: titelFuer(kurs), schluessel: p, namen: namen.map((n) => n.name) });
  raum.namen = namen;
  speichern();
  return dazu.length;
}
/** T08 (E193): Server neu gestartet oder Runde aufgeräumt. Dieselbe Runde wieder öffnen: gleicher Link und Schlüssel,
 *  neuer Code. Geholte Antworten bleiben im Gerät, eine offene Frage wird wieder gestellt. Schüler laden ihre Seite neu. */
export async function mitWiederOeffnen(kurs: Kurs, raum: MitRaum) {
  if (raum.beendet || !raum.privat) return;
  const { code } = await mitRufen<{ code: string }>(raum, 'mit/start', {
    id: raum.id, link: await linkHash(raum.token), titel: titelFuer(kurs), schluessel: await schluesselOeffentlich(raum),
    namen: raum.anonym ? null : raum.namen.map((n) => n.name)
  });
  raum.code = code;
  ab.set(raum.id, 0);
  const offen = offeneFrage(raum);
  if (offen) await mitRufen(raum, 'mit/frage', { id: raum.id, frage: await frageZumSenden(offen, raum) });
  mitLauf.weg = false;
  mitLauf.fehler = '';
  speichern();
}
async function schluesselOeffentlich(raum: MitRaum): Promise<JsonWebKey> {
  const k = raum.privat!;
  return { kty: k.kty, crv: k.crv, x: k.x, y: k.y };
}

/** Frage stellen: eine offene Frage wird dabei geschlossen. */
export async function frageStellen(raum: MitRaum, v: MitVorlage) {
  const jetzt = new Date().toISOString();
  const f: MitFrage = { ...structuredClone($state.snapshot(v)), nr: (raum.fragen.at(-1)?.nr ?? 0) + 1, start: jetzt, antworten: [] };
  const r = await mitRufen<{ start?: string }>(raum, 'mit/frage', { id: raum.id, frage: await frageZumSenden(f, raum) });
  if (r?.start) f.sstart = r.start;
  for (const x of raum.fragen) x.ende ??= jetzt;
  raum.fragen.push(f);
  speichern();
  return f;
}

// ---------- Quiz-Wettkampf und Leserennen (E181) ----------

/** Runde aus der Sammlung vorbereiten. Raum der Stunde wird geöffnet, falls nötig. Quiz: Tafel zeigt erst die Startseite. */
export async function rundeStarten(kurs: Kurs, lernstoff: Lernstoff, basis: string, namen: { sid: string; name: string }[], anonym: boolean, runde: MitRunde, top: number) {
  let r = lernstoff.mitmachen;
  if (!r || r.beendet) r = await mitOeffnen(kurs, lernstoff, basis, namen, anonym);
  else if (!r.anonym) await namenErgaenzen(kurs, r, namen).catch(() => 0);
  const offen = offeneFrage(r);
  if (offen) await frageSchliessen(r, offen);
  if (runde.art === 'folge') throw new Error('Fragenfolgen starten mit folgeStarten.');
  delete r.folge;
  r.wettkampf = { rundeId: runde.id, art: runde.art, titel: runde.titel, folien: runde.art === 'quiz' ? structuredClone($state.snapshot(runde.folien)) as MitVorlage[] : [], pos: -1, ab: (r.fragen.at(-1)?.nr ?? 0) + 1, sek: runde.sek ?? 0, tempo: !!runde.tempo, knapp: runde.knapp ?? true, ...(runde.art === 'quiz' && runde.etappen === false ? { etappen: false } : {}), top, klasse: kurs.klasse, datum: new Date().toLocaleDateString('sv-SE'), ...(runde.art === 'quiz' && runde.stufen ? { stufen: structuredClone($state.snapshot(runde.stufen)) } : {}), ...(runde.art === 'quiz' ? { av: avatarSaat() } : {}) };
  if (runde.art === 'lesen') {
    const teams = runde.team && !r.anonym && r.namen.length >= 4 ? teamsBilden(r.namen.length, runde.team) : undefined;
    await frageStellen(r, { art: 'lesen', text: runde.titel.slice(0, 300), lesetext: runde.lesetext ?? '', aufgaben: structuredClone($state.snapshot(runde.aufgaben ?? [])), ...(runde.lesezeit ? { lesezeit: runde.lesezeit } : {}), ...(teams ? { teams } : {}) });
    r.wettkampf.pos = 0;
  }
  speichern();
  return r;
}

/** Fragenfolge starten (P29, E229): Raum öffnen (oder den laufenden nehmen) und die erste Frage stellen. Ohne Punkte. */
export async function folgeStarten(kurs: Kurs, lernstoff: Lernstoff, basis: string, namen: { sid: string; name: string }[], anonym: boolean, runde: MitRunde) {
  let r = lernstoff.mitmachen;
  const werkstatt = ohneNamen(runde);
  if (werkstatt && r && !r.beendet && !r.anonym) throw new Error('Bitte die Runde mit Namen zuerst beenden. Danach startet die Schreibwerkstatt anonym.');
  if (!r || r.beendet) r = await mitOeffnen(kurs, lernstoff, basis, namen, werkstatt || anonym);
  else if (!r.anonym) await namenErgaenzen(kurs, r, namen).catch(() => 0);
  r.wettkampf = undefined;
  r.folge = { rundeId: runde.id, titel: runde.titel, fragen: structuredClone($state.snapshot(runde.folien)) as MitVorlage[], pos: -1 };
  await folgeWeiter(r);
  return r;
}
/** Nächste Frage der Fragenfolge stellen (offene vorher schließen). Gibt false zurück, wenn keine mehr da ist. */
export async function folgeWeiter(raum: MitRaum) {
  const fl = raum.folge;
  if (!fl || fl.pos + 1 >= fl.fragen.length) return false;
  const offen = offeneFrage(raum);
  if (offen) await frageSchliessen(raum, offen);
  const v = frageGueltig(fl.fragen[fl.pos + 1]);
  if (typeof v === 'string') throw new Error(`Frage ${fl.pos + 2}: ${v}`);
  fl.pos++;
  await frageStellen(raum, v);
  speichern();
  return true;
}

/** Nächster Schritt im Quiz-Wettkampf (E181, E219): erst ein Level-Bildschirm, wenn ein neues Level beginnt; bei einer
 *  Risiko-Frage erst die Einsatz-Phase (15 s, eigene Antwort-Phase im Briefkasten), dann die Frage. Gibt false zurück,
 *  wenn keine Folie mehr da ist. */
export async function naechsteFolie(raum: MitRaum) {
  const wk = raum.wettkampf;
  if (!wk || wk.art !== 'quiz') return false;
  const s = naechsterSchritt(wk, wkLetzte(raum));
  if (s.art === 'ende') return false;
  delete wk.etappe; // E243: der Etappen-Ende-Bildschirm war „Weiter“
  if (s.art === 'level') {
    const offen = offeneFrage(raum);
    if (offen) await frageSchliessen(raum, offen);
    wk.level = { stufe: s.stufe, seit: new Date().toISOString() };
    wk.gezeigt = s.stufe;
    speichern();
    return true;
  }
  delete wk.level;
  const w = $state.snapshot(wk) as MitWettkampf;
  await frageStellen(raum, s.art === 'einsatz' ? einsatzFrage(w, s.pos) : folieFuerSpiel(w, s.pos, mischen));
  wk.pos = s.pos;
  speichern();
  return true;
}

/** Etappen-Ende (E243): Tafel zeigt Etappensieger und Gesamtstand, die Handys bekommen ihr Ergebnis der Etappe.
 *  Erst nach der Auflösung der letzten Frage des Levels (bei Freitext also nach „Fertig geprüft“). Kein Zeitlimit. */
export async function etappeZeigen(raum: MitRaum, f: MitFrage) {
  const wk = raum.wettkampf;
  if (!wk || f.wk === undefined || !f.aufgeloest) return false;
  const st = etappeEnde(wk, f.wk);
  if (!st) return false;
  wk.etappe = st;
  await mitRufen(raum, 'mit/frage', { id: raum.id, frage: await frageZumSenden(f, raum) }).catch(() => {});
  speichern();
  return true;
}

/** Partnerkarten (E281): Karten austeilen. Die Einteilung macht der Briefkasten, weil nur er alle Angemeldeten kennt. */
export async function kartenVerteilen(raum: MitRaum, f: MitFrage) {
  f.verteilt = true;
  f.verteiltUm = new Date().toISOString();
  await mitRufen(raum, 'mit/frage', { id: raum.id, frage: await frageZumSenden(f, raum) }).catch((e) => { delete f.verteilt; throw e; });
  speichern();
  await mitHolen(raum, false);
}
/** Neue Runde mit denselben Karten: `tauschen` reicht die Rollen in der Gruppe weiter, sonst werden die Gruppen neu gemischt. */
export async function kartenNeueRunde(raum: MitRaum, f: MitFrage, tauschen: boolean) {
  const { nr: _n, start: _s, sstart: _t, ende: _e, antworten: _a, aufgeloest: _g, gruppen: _gr, drehung, los: _l, gewendet: _w, nachgefasst: _n2, verteiltUm: _u, ...v } = $state.snapshot(f) as MitFrage;
  await frageStellen(raum, { ...v, ...(tauschen ? { drehung: (drehung ?? 0) + 1 } : {}), verteilt: true } as MitVorlage);
  const neu = raum.fragen.at(-1);
  if (neu?.karten) neu.verteiltUm = new Date().toISOString();
  await mitHolen(raum, false);
}
/** Rollenspiel (E311): nach der Vorbereitung das Gespräch starten oder mittendrin die Wendung senden. */
export async function kartenSchritt(raum: MitRaum, f: MitFrage, schritt: 'los' | 'gewendet' | 'nachgefasst') {
  f[schritt] = true;
  await mitRufen(raum, 'mit/frage', { id: raum.id, frage: await frageZumSenden(f, raum) }).catch((e) => { delete f[schritt]; throw e; });
  speichern();
}
/** Gespräch beenden und alle Karten samt geheimen Zielen und Lösung auf Tafel und Handys zeigen. */
export async function kartenAufdecken(raum: MitRaum, f: MitFrage) {
  await mitHolen(raum, false);
  f.ende ??= new Date().toISOString();
  f.aufgeloest = true;
  await mitRufen(raum, 'mit/frage', { id: raum.id, frage: await frageZumSenden(f, raum) });
  speichern();
}

let schliesst = false;
/** Wettkampf-Frage schließen und gleich auflösen: Handys bekommen Punkte und Platz, die Tafel den Zwischenstand.
 *  Freitext (E219): nur schließen; aufgelöst wird erst, wenn die Lehrkraft die Antworten geprüft hat (freiAufloesen). */
export async function folieSchliessen(raum: MitRaum, f: MitFrage) {
  if (schliesst || f.ende) return;
  schliesst = true;
  try {
    if (f.art !== 'frei') f.aufgeloest = true;
    await frageSchliessen(raum, f);
  } finally { schliesst = false; }
}

/** Freitext im Wettkampf: Urteil der Lehrkraft (1 richtig, 0,5 halb, 0 falsch). undefined = wieder der Vorschlag. */
export function freiBewerten(f: MitFrage, wer: number, wert: 0 | 0.5 | 1 | undefined) {
  const a = f.antworten.find((x) => x.wer === wer);
  if (!a || f.aufgeloest) return;
  if (wert === undefined) delete a.bewertet; else a.bewertet = wert;
  speichern();
}
/** Freitext geprüft: jetzt Auflösung an der Tafel und Punkte für die Handys. */
export async function freiAufloesen(raum: MitRaum, f: MitFrage) {
  if (!f.ende) await folieSchliessen(raum, f);
  if (f.aufgeloest) return;
  f.aufgeloest = true;
  await mitRufen(raum, 'mit/frage', { id: raum.id, frage: await frageZumSenden(f, raum) }).catch(() => {});
  speichern();
}

/** Endstand zeigen (Quiz) bzw. Leserennen beenden. Merkt in der Sammlung, dass die Runde gelaufen ist (ohne Namen). */
export async function wettkampfEnde(raum: MitRaum, runden: MitRunde[] | undefined) {
  const wk = raum.wettkampf;
  if (!wk) return;
  const f = raum.fragen.findLast((x) => (x.wk !== undefined && x.art !== 'einsatz') || x.art === 'lesen');
  const offen = offeneFrage(raum);
  if (offen && offen !== f) await frageSchliessen(raum, offen); // Einsatz-Phase ohne Frage
  if (f && !f.ende) { f.aufgeloest = true; await frageSchliessen(raum, f); }
  if (f) f.aufgeloest = true; // ungeprüfter Freitext: der Vorschlag gilt
  delete wk.level;
  delete wk.etappe;
  wk.ende = true;
  if (f) await mitRufen(raum, 'mit/frage', { id: raum.id, frage: await frageZumSenden(f, raum) }).catch(() => {});
  const runde = runden?.find((x) => x.id === wk.rundeId);
  if (runde) {
    let anteil: number | undefined;
    if (wk.art === 'quiz') anteil = wettkampfAnteil(raum);
    else if (f) { const e = leseStand(raum, f); const n = e.personen.length * e.aufgaben.length; anteil = n ? e.personen.reduce((s, p) => s + p.richtig, 0) / n : undefined; }
    gelaufenMerken(runde, wk.datum, wk.klasse, anteil);
  }
  speichern();
}

let taktet = false;
/** Takt des Quiz-Wettkampfs: Zeit abgelaufen oder alle haben geantwortet → schließen und auflösen.
 *  Level-Bildschirm nach LEVEL_S Sekunden weiter, Einsatz-Phase nach Ablauf gleich zur Frage (E219). */
export function wettkampfTakt(raum: MitRaum | undefined) {
  const wk = raum?.wettkampf;
  if (!raum || !wk || wk.art !== 'quiz' || schliesst || taktet || wk.ende) return;
  const weiter = () => { taktet = true; naechsteFolie(raum).catch((e) => { mitLauf.fehler = (e as Error).message; }).finally(() => { taktet = false; }); };
  if (wk.level) { if (Date.now() - Date.parse(wk.level.seit) > LEVEL_S * 1000) weiter(); return; }
  const f = offeneFrage(raum);
  if (!f || f.wk === undefined) return;
  const vorbei = f.sek ? Date.now() - Date.parse(f.start) > (f.sek + 1) * 1000 : false;
  const alle = mitLauf.dabei > 0 && f.antworten.length >= mitLauf.dabei;
  if (!vorbei && !alle) return;
  if (f.art === 'einsatz') weiter();
  else folieSchliessen(raum, f).catch((e) => { mitLauf.fehler = (e as Error).message; });
}

/** Frage schließen (keine Antworten mehr). Vorher noch einmal holen. */
export async function frageSchliessen(raum: MitRaum, f: MitFrage) {
  await mitHolen(raum, false);
  f.ende ??= new Date().toISOString();
  await mitRufen(raum, 'mit/frage', { id: raum.id, frage: await frageZumSenden(f, raum) }).catch(() => {});
  speichern();
}

export async function nameFreigeben(raum: MitRaum, platz: number) {
  await mitRufen(raum, 'mit/freigeben', { id: raum.id, platz });
  mitLauf.belegt = mitLauf.belegt.filter((p) => p !== platz);
}

/** Beenden: letzte Antworten holen, Raum auf dem Server löschen, Namen und Schlüssel hier entfernen. */
export async function mitBeenden(raum: MitRaum) {
  await mitHolen(raum, false).catch(() => {});
  await mitRufen(raum, 'mit/beenden', { id: raum.id }).catch((e: any) => { if (e.status !== 404) throw e; });
  const jetzt = new Date().toISOString();
  for (const f of raum.fragen) f.ende ??= jetzt;
  namenEntfernen(raum, (p) => raum.namen[p]?.name);
  delete raum.privat;
  raum.beendet = jetzt;
  ab.delete(raum.id);
  speichern();
}

/** Neue Antworten holen und entschlüsseln. `still`: höchstens alle 1,5 Sekunden, Fehler nur merken. */
export async function mitHolen(raum: MitRaum | undefined, still = true) {
  if (!raum || raum.beendet || !raum.privat || holt || !mitBereit(raum)) return;
  if (still && Date.now() - zuletzt < 1500) return;
  holt = true;
  zuletzt = Date.now();
  try {
    const von = ab.get(raum.id) ?? 0;
    let s: { gruppen?: MitFrage['gruppen']; gruppenNr?: number; code: string; antworten: { nr: number; platz: number; wer: number; zeit: string; antwort: GeheimeAntwort }[]; gesamt: number; belegt: number[]; dabei: number };
    try { s = await mitRufen(raum, 'mit/stand', { id: raum.id, ab: von }); }
    catch (e: any) {
      if (e.status === 404) { mitLauf.weg = true; mitLauf.fehler = 'Die Runde ist auf dem Server nicht mehr da (Server neu gestartet oder nach 4 Stunden aufgeräumt). Die geholten Antworten bleiben hier. Mit „Runde wieder öffnen“ geht es weiter.'; return; }
      throw e;
    }
    mitLauf.belegt = s.belegt;
    mitLauf.dabei = s.dabei;
    mitLauf.weg = false;
    if (s.code && s.code !== raum.code) raum.code = s.code;
    const h = await linkHash(raum.id);
    let neu = false;
    for (const a of s.antworten) {
      const f = raum.fragen.find((x) => x.nr === a.nr);
      if (!f) continue;
      try {
        const roh = (await antwortLesen(raum.privat, a.antwort, h)) as unknown as { nr?: number; wert?: unknown };
        if (roh?.nr !== a.nr) continue;
        const w = wertSaeubern(f, roh.wert);
        if (w === null) continue;
        neu = antwortEinsortieren(f, { wer: a.wer, platz: a.platz, wert: w, zeit: a.zeit }) || neu;
      } catch { /* nicht lesbar */ }
    }
    ab.set(raum.id, von + s.antworten.length);
    const mitGruppen = s.gruppen && raum.fragen.find((x) => x.nr === s.gruppenNr);
    if (mitGruppen && JSON.stringify(mitGruppen.gruppen) !== JSON.stringify(s.gruppen)) { mitGruppen.gruppen = s.gruppen; neu = true; }
    for (const f of raum.fragen) if (fragenListe(f)) neu = true;
    if (neu) speichern();
    await nachreichen(raum);
    mitLauf.fehler = '';
  } catch (e) {
    mitLauf.fehler = (e as Error).message;
    if (!still) throw e;
  } finally { holt = false; }
}

/** Fragenbox, Themenvergabe und Leserennen: Was die Handys sehen (Fragen mit Stimmen, belegte Plätze), hängt von den Antworten ab.
 *  Das Gerät der Lehrkraft rechnet es aus und gibt es dem Server, nur wenn sich etwas geändert hat. */
export async function nachreichen(raum: MitRaum) {
  const f = raum.fragen.findLast((x) => !x.ende);
  if (!f || (f.art !== 'fragen' && f.art !== 'themen' && f.art !== 'lesen')) return;
  const o = frageOeffentlich(f, raum);
  const k = JSON.stringify(o);
  if (gezeigt.get(raum.id) === k) return;
  await mitRufen(raum, 'mit/frage', { id: raum.id, frage: o });
  gezeigt.set(raum.id, k);
}

/** Regelmäßig holen, solange die Komponente lebt. Gibt die Aufräumfunktion zurück (für $effect). */
export function mitBeobachten(raum: () => MitRaum | undefined) {
  let warten = 0;
  const uhr = setInterval(() => {
    const r = raum();
    if (!r || r.beendet) return;
    wettkampfTakt(r);
    if (offeneFrage(r) || r.wettkampf?.pos === -1 || r.wettkampf?.level) mitHolen(r); // Startseite des Wettkampfs: „dabei“ zügig zählen
    else if (++warten % 5 === 0) mitHolen(r); // ohne offene Frage alle 10 Sekunden (Namen)
  }, MIT_ABFRAGE_MS);
  mitHolen(raum());
  return () => clearInterval(uhr);
}
