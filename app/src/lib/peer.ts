// Selbst- und Partnereinschätzung in der Gruppenarbeit (P9, E295): jedes Mitglied bekommt einen Einmal-Link und
// schätzt sich und die anderen der eigenen Gruppe in den Kriterien der Arbeitsweise ein. Gleicher Weg wie die
// Selbsteinschätzung (FB7b): Antwort im Browser verschlüsselt, Bogen static/e/. Die Vornamen der Gruppe liegen nur
// verschlüsselt auf dem Server, den Gruppenschlüssel trägt allein der Link hinter ~. Zählt nie zur Note.
// Reine Funktionen, tests/peer.test.ts.
import type { Kurs, PeerAntwort, PeerRunde, Projekt, Raster, RasterKriterium, Schueler } from './typen.ts';
import { arbeitKriterien } from './projekt.ts';
import { linkFuer, linkHash, neuerSchluessel, neuerToken, antwortLesen, type GeheimeAntwort } from './selbst.ts';
import { fuellen } from './nachschreiben.ts';

export const PEER_MAX_KRITERIEN = 6;
export const PEER_MAX_LINKS = 80;

/** Für Raster ohne Arbeitsweise (nur Handlungsprodukt). */
export const PEER_STANDARD: RasterKriterium[] = [
  { id: 'peer-beteiligung', name: 'Beteiligung und Zusammenarbeit', stufen: ['trägt die Gruppe, übernimmt Verantwortung', 'bringt sich zuverlässig ein', 'macht nur auf Aufforderung mit', 'kaum eigener Anteil'] },
  { id: 'peer-zuverlaessig', name: 'Absprachen und Termine', stufen: ['hält alles ein und denkt für die Gruppe mit', 'hält Absprachen meist ein', 'muss oft erinnert werden', 'hält Absprachen kaum ein'] }
];

export function peerKriterien(raster: Raster): RasterKriterium[] {
  const a = arbeitKriterien(raster);
  return (a.length ? a : PEER_STANDARD).slice(0, PEER_MAX_KRITERIEN);
}

/** Gruppen, in denen es etwas einzuschätzen gibt: mindestens zwei Mitglieder. */
export const peerGruppen = (p: Pick<Projekt, 'gruppen'>) => p.gruppen.filter((g) => g.mitglieder.length > 1);

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ausB64 = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export interface PeerBogen {
  art: 'partner';
  titel: string;
  frist: string;
  kriterien: { id: string; name: string; stufen: [string, string, string, string] }[];
  gruppen: { iv: string; geheim: string }[]; // je Gruppe { gruppe, namen }, verschlüsselt
  schluessel: JsonWebKey;
}

/** Neue Runde: Links je Mitglied und der Bogen für den Server. kurzname = im Kurs eindeutiger Rufname. */
export async function peerRunde(
  opt: { id: string; titel: string; frist: string; basis: string; kurs: Pick<Kurs, 'fach' | 'klasse'>; p: Pick<Projekt, 'gruppen'>; raster: Raster; paar: { oeffentlich: JsonWebKey; privat: JsonWebKey } },
  kurzname: (sid: string) => string
): Promise<{ runde: PeerRunde; bogen: PeerBogen; hashes: string[] }> {
  const gruppen = peerGruppen(opt.p);
  const anzahl = gruppen.reduce((a, g) => a + g.mitglieder.length, 0);
  if (!anzahl) throw new Error('Keine Gruppe mit mindestens zwei Mitgliedern.');
  if (anzahl > PEER_MAX_LINKS) throw new Error(`Höchstens ${PEER_MAX_LINKS} Links je Runde.`);
  const kriterien = peerKriterien(opt.raster);
  const links: PeerRunde['links'] = {};
  const blobs: PeerBogen['gruppen'] = [];
  for (const g of gruppen) {
    const schluessel = neuerSchluessel();
    const k = await crypto.subtle.importKey('raw', ausB64(schluessel), 'AES-GCM', false, ['encrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const klar = JSON.stringify({ gruppe: g.name, namen: g.mitglieder.map(kurzname) });
    const geheim = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(opt.id) }, k, new TextEncoder().encode(klar));
    blobs.push({ iv: b64(iv), geheim: b64(new Uint8Array(geheim)) });
    // Hinter ~: Schlüssel der Gruppe und die eigene Stelle in der Liste („du selbst“)
    g.mitglieder.forEach((sid, i) => (links[sid] = { token: neuerToken(opt.id), eigen: `${schluessel}~${i}` }));
  }
  const o = opt.paar.oeffentlich;
  return {
    runde: {
      id: opt.id, frist: opt.frist, basis: opt.basis, privat: opt.paar.privat,
      kriterien: kriterien.map((k) => ({ id: k.id, name: k.name })),
      gruppen: gruppen.map((g) => ({ mitglieder: [...g.mitglieder] })),
      links, antworten: {}, erstellt: new Date().toISOString()
    },
    bogen: {
      art: 'partner',
      titel: `${opt.kurs.fach} · ${opt.kurs.klasse} · ${opt.titel}`.slice(0, 120),
      frist: opt.frist,
      kriterien: kriterien.map((k) => ({ id: k.id, name: k.name, stufen: k.stufen })),
      gruppen: blobs,
      schluessel: { kty: o.kty, crv: o.crv, x: o.x, y: o.y }
    },
    hashes: await Promise.all(Object.values(links).map((l) => linkHash(l.token)))
  };
}

export const peerLink = (r: Pick<PeerRunde, 'basis' | 'links'>, sid: string) => {
  const l = r.links[sid];
  return l ? `${linkFuer(r.basis, l.token)}~${l.eigen}` : '';
};

const gruppeInRunde = (r: Pick<PeerRunde, 'gruppen'>, sid: string) => r.gruppen.find((g) => g.mitglieder.includes(sid));

/** Antwort prüfen: nur Mitglieder der eigenen Gruppe, bekannte Kriterien, Stufen 1–4. */
export function peerAntwort(r: Pick<PeerRunde, 'gruppen' | 'kriterien'>, von: string, roh: { werte?: unknown; kommentar?: unknown }, zeit: string): PeerAntwort {
  const werte: PeerAntwort['werte'] = {};
  const liste = Array.isArray(roh.werte) ? roh.werte : [];
  (gruppeInRunde(r, von)?.mitglieder ?? []).forEach((sid, i) => {
    for (const { id } of r.kriterien) {
      const v = (liste[i] as Record<string, unknown> | undefined)?.[id];
      if (v === 1 || v === 2 || v === 3 || v === 4) (werte[sid] ??= {})[id] = v;
    }
  });
  const kommentar = typeof roh.kommentar === 'string' ? roh.kommentar.trim().slice(0, 500) : '';
  return { werte, zeit, ...(kommentar ? { kommentar } : {}) };
}

/** Holt aus den Antworten des Servers die neuen heraus (nach Link-Hash) und legt sie in die Runde. Gibt die Zahl zurück. */
export async function peerUebernehmen(r: PeerRunde, server: Record<string, { antwort: GeheimeAntwort; abgegeben: string }>): Promise<number> {
  let neu = 0;
  for (const [sid, l] of Object.entries(r.links)) {
    if (r.antworten[sid]) continue;
    const h = await linkHash(l.token);
    const x = server[h];
    if (!x) continue;
    try {
      r.antworten[sid] = peerAntwort(r, sid, (await antwortLesen(r.privat, x.antwort, h)) as { werte?: unknown; kommentar?: unknown }, x.abgegeben);
      neu++;
    } catch { /* nicht lesbar: übergehen */ }
  }
  return neu;
}

export interface PeerStand {
  id: string;
  name: string;
  andere: number | null; // Schnitt der anderen (ohne die Person selbst)
  n: number;
  selbst?: number;
  einzeln: { von: string; stufe: number }[];
}

/** Was die Gruppe und die Person selbst je Kriterium angekreuzt haben. */
export function peerStand(r: Pick<PeerRunde, 'kriterien' | 'antworten'>, sid: string): PeerStand[] {
  return r.kriterien.map((k) => {
    const einzeln = Object.entries(r.antworten)
      .filter(([von]) => von !== sid)
      .map(([von, a]) => ({ von, stufe: a.werte[sid]?.[k.id] as number }))
      .filter((x) => x.stufe);
    const selbst = r.antworten[sid]?.werte[sid]?.[k.id];
    return { id: k.id, name: k.name, n: einzeln.length, andere: einzeln.length ? einzeln.reduce((a, x) => a + x.stufe, 0) / einzeln.length : null, selbst, einzeln };
  });
}

export function peerZahlen(r: Pick<PeerRunde, 'links' | 'antworten'>) {
  const alle = Object.keys(r.links);
  const zurueck = alle.filter((id) => r.antworten[id]).length;
  return { gesamt: alle.length, zurueck };
}

/** Stimmen die Gruppen noch mit denen beim Start überein? (Reihenfolge egal) */
export function peerVeraltet(r: Pick<PeerRunde, 'gruppen'>, p: Pick<Projekt, 'gruppen'>): boolean {
  const form = (g: { mitglieder: string[] }[]) => g.map((x) => [...x.mitglieder].sort().join(',')).sort().join(';');
  return form(r.gruppen) !== form(peerGruppen(p));
}

/** Läuft die Runde noch auf dem Server? Dann das Projekt nicht einfach löschen. */
export const peerLaeuft = (p: Pick<Projekt, 'peer'>, heute: string) => !!p.peer && !p.peer.beendet && heute <= p.peer.frist;

// ---------- Mails (Vorlage frei änderbar, Platzhalter in {}) ----------
export const PEER_MAIL = {
  betreff: 'Einschätzung zur Gruppenarbeit „{projekt}“',
  text:
    'Hallo {vorname},\n\n' +
    'bitte schätze dich und die anderen aus deiner Gruppe für „{projekt}“ ({fach}) ein. Das dauert ein paar Minuten:\n\n' +
    '{link}\n\n' +
    'Der Link gehört nur dir, bitte gib ihn nicht weiter. Er funktioniert bis {frist}. ' +
    'Deine Gruppe sieht nicht, was du ankreuzt, ich sehe es. Die Einschätzung ist keine Note.\n\n' +
    'Viele Grüße'
};
export const PEER_ERINNERUNG = {
  betreff: 'Erinnerung: Einschätzung zu „{projekt}“',
  text:
    'Hallo {vorname},\n\n' +
    'deine Einschätzung zur Gruppenarbeit „{projekt}“ fehlt noch. Du hast noch bis {frist} Zeit:\n\n' +
    '{link}\n\n' +
    'Viele Grüße'
};
export const PEER_PLATZHALTER = ['vorname', 'nachname', 'fach', 'klasse', 'projekt', 'frist', 'link'] as const;

export function peerMail(vorlage: { betreff: string; text: string }, p: Pick<Projekt, 'titel' | 'peer'>, kurs: Pick<Kurs, 'fach' | 'klasse'>, s: Pick<Schueler, 'id' | 'vorname' | 'nachname'>) {
  const r = p.peer!;
  const werte = {
    vorname: s.vorname, nachname: s.nachname, fach: kurs.fach, klasse: kurs.klasse, projekt: p.titel,
    frist: new Date(r.frist + 'T12:00').toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }),
    link: peerLink(r, s.id) || '(kein Link)'
  };
  return { betreff: fuellen(vorlage.betreff, werte), text: fuellen(vorlage.text, werte) };
}
