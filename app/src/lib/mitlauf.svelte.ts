// Mitmachen (E174): Verbindung zum eigenen Server für den laufenden Raum der Stunde. Karte in der Live-Stunde und
// Tafel-Ansicht nutzen denselben Stand, damit nichts doppelt geholt wird. Abfrage alle 2 Sekunden, solange eine Frage offen ist,
// sonst alle 10 Sekunden (Namen, Nachzügler). Keine stehende Verbindung nötig, darum klappt es auch hinter dem Nginx Proxy Manager.
import { abgleich, speichern, dienstRufen } from './speicher.svelte';
import { neueRundenId, neuerToken, linkHash, schluesselpaar, antwortLesen, type GeheimeAntwort } from './selbst';
import { antwortEinsortieren, frageOeffentlich, fragenListe, namenEntfernen, wertSaeubern, MIT_ABFRAGE_MS } from './mitmachen';
import type { Kurs, Lernstoff, MitFrage, MitRaum, MitVorlage } from './typen';

export const mitLauf = $state({ belegt: [] as number[], dabei: 0, fehler: '', weg: false });
const ab = new Map<string, number>(); // Raum → schon geholte Antworten (nur im Arbeitsspeicher)
const gezeigt = new Map<string, string>(); // Raum → zuletzt an den Server gegebene Fassung der Frage (Fragenbox, Themen)
let holt = false;
let zuletzt = 0;

const titelFuer = (kurs: Pick<Kurs, 'fach' | 'klasse'>) => `${kurs.fach} · ${kurs.klasse}`.slice(0, 120);
export const offeneFrage = (r: MitRaum | undefined): MitFrage | undefined => r?.fragen.findLast((f) => !f.ende);
export const letzteFrage = (r: MitRaum | undefined): MitFrage | undefined => r?.fragen.at(-1);

/** Neuen Raum anlegen. Namen: Kurznamen der Anwesenden (Platz = Index). */
export async function mitOeffnen(kurs: Kurs, lernstoff: Lernstoff, basis: string, namen: { sid: string; name: string }[], anonym: boolean) {
  const id = neueRundenId();
  const token = neuerToken(id);
  const paar = await schluesselpaar();
  const p = paar.oeffentlich;
  const { code } = await dienstRufen<{ code: string }>('mit/start', {
    id, link: await linkHash(token), titel: titelFuer(kurs), schluessel: { kty: p.kty, crv: p.crv, x: p.x, y: p.y },
    namen: anonym ? null : namen.map((n) => n.name)
  });
  lernstoff.mitmachen = { id, token, code, basis, privat: paar.privat, anonym, namen: anonym ? [] : namen, erstellt: new Date().toISOString(), fragen: [] };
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
  await dienstRufen('mit/start', { id: raum.id, link: await linkHash(raum.token), titel: titelFuer(kurs), schluessel: p, namen: namen.map((n) => n.name) });
  raum.namen = namen;
  speichern();
  return dazu.length;
}
async function schluesselOeffentlich(raum: MitRaum): Promise<JsonWebKey> {
  const k = raum.privat!;
  return { kty: k.kty, crv: k.crv, x: k.x, y: k.y };
}

/** Frage stellen: eine offene Frage wird dabei geschlossen. */
export async function frageStellen(raum: MitRaum, v: MitVorlage) {
  const jetzt = new Date().toISOString();
  const f: MitFrage = { ...structuredClone(v), nr: (raum.fragen.at(-1)?.nr ?? 0) + 1, start: jetzt, antworten: [] };
  await dienstRufen('mit/frage', { id: raum.id, frage: frageOeffentlich(f, raum) });
  for (const x of raum.fragen) x.ende ??= jetzt;
  raum.fragen.push(f);
  speichern();
}

/** Frage schließen (keine Antworten mehr). Vorher noch einmal holen. */
export async function frageSchliessen(raum: MitRaum, f: MitFrage) {
  await mitHolen(raum, false);
  f.ende ??= new Date().toISOString();
  await dienstRufen('mit/frage', { id: raum.id, frage: frageOeffentlich(f, raum) }).catch(() => {});
  speichern();
}

export async function nameFreigeben(raum: MitRaum, platz: number) {
  await dienstRufen('mit/freigeben', { id: raum.id, platz });
  mitLauf.belegt = mitLauf.belegt.filter((p) => p !== platz);
}

/** Beenden: letzte Antworten holen, Raum auf dem Server löschen, Namen und Schlüssel hier entfernen. */
export async function mitBeenden(raum: MitRaum) {
  await mitHolen(raum, false).catch(() => {});
  await dienstRufen('mit/beenden', { id: raum.id }).catch((e: any) => { if (e.status !== 404) throw e; });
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
  if (!raum || raum.beendet || !raum.privat || holt || !abgleich.verbunden) return;
  if (still && Date.now() - zuletzt < 1500) return;
  holt = true;
  zuletzt = Date.now();
  try {
    const von = ab.get(raum.id) ?? 0;
    let s: { code: string; antworten: { nr: number; platz: number; wer: number; zeit: string; antwort: GeheimeAntwort }[]; gesamt: number; belegt: number[]; dabei: number };
    try { s = await dienstRufen('mit/stand', { id: raum.id, ab: von }); }
    catch (e: any) {
      if (e.status === 404) { mitLauf.weg = true; mitLauf.fehler = 'Die Runde ist auf dem Server nicht mehr da (Server neu gestartet oder nach 4 Stunden aufgeräumt). Die geholten Antworten bleiben hier.'; return; }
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
    for (const f of raum.fragen) if (fragenListe(f)) neu = true;
    if (neu) speichern();
    await nachreichen(raum);
    mitLauf.fehler = '';
  } catch (e) {
    mitLauf.fehler = (e as Error).message;
    if (!still) throw e;
  } finally { holt = false; }
}

/** Fragenbox und Themenvergabe: Was die Handys sehen (Fragen mit Stimmen, belegte Plätze), hängt von den Antworten ab.
 *  Das Gerät der Lehrkraft rechnet es aus und gibt es dem Server, nur wenn sich etwas geändert hat. */
export async function nachreichen(raum: MitRaum) {
  const f = raum.fragen.findLast((x) => !x.ende);
  if (!f || (f.art !== 'fragen' && f.art !== 'themen')) return;
  const o = frageOeffentlich(f, raum);
  const k = JSON.stringify(o);
  if (gezeigt.get(raum.id) === k) return;
  await dienstRufen('mit/frage', { id: raum.id, frage: o });
  gezeigt.set(raum.id, k);
}

/** Regelmäßig holen, solange die Komponente lebt. Gibt die Aufräumfunktion zurück (für $effect). */
export function mitBeobachten(raum: () => MitRaum | undefined) {
  let warten = 0;
  const uhr = setInterval(() => {
    const r = raum();
    if (!r || r.beendet) return;
    if (offeneFrage(r)) mitHolen(r);
    else if (++warten % 5 === 0) mitHolen(r); // ohne offene Frage alle 10 Sekunden (Namen)
  }, MIT_ABFRAGE_MS);
  mitHolen(raum());
  return () => clearInterval(uhr);
}
