// Anbindung des Feedback-Werkzeugs für L.E.O. (Kern: static/f/feedback-kern.js).
// Speicher: verschlüsselt mit dem L.E.O.-Datenschlüssel (Tresor) in IndexedDB, je Konto getrennt.
// Ohne Verschlüsselung (z. B. http://IP) bewusst nur die Sitzung mit sichtbarem Hinweis und Export.
// Serverwege laufen über den Abgleich-Dienst (/abgleich/feedback/...) mit Kontowiderruf; nie über die
// Schuldaten-Synchronisation. Lokale Meldungen, Export und Claude/Codex funktionieren ohne Server.
import { createFeedback, createSitzungsSpeicher, idbHolen, idbSetzen, idbLoeschen } from '../../static/f/feedback-kern.js';
import { app, abgleich, geoeffnet } from './speicher.svelte.ts';
import { sitzung } from './sitzung.svelte.ts';
import { sichtschutz } from './sichtschutz.svelte.ts';
import { fremd } from './fremd.svelte.ts';
import { textVerschluesseln, textEntschluesseln, type GeheimText } from './tresor.ts';
import { version } from './version.ts';

const DB = 'leo-feedback';
const sitzungSpeicher = createSitzungsSpeicher({ app: 'leo' });
const feld = (konto: string) => 'ablage:leo:' + konto;
const zweck = (konto: string) => 'feedback|leo|' + konto;

export function leoSpeicher() {
  return {
    get art() { return geoeffnet().schluessel ? 'geschuetzt' : 'sitzung'; },
    async laden(konto: string): Promise<string | null> {
      const k = geoeffnet().schluessel;
      if (!k) return sitzungSpeicher.laden(konto);
      const roh = await idbHolen(DB, feld(konto));
      if (!roh) return null;
      const h = JSON.parse(String(roh)) as GeheimText;
      return textEntschluesseln(k, zweck(konto), h);
    },
    async speichern(konto: string, text: string): Promise<void> {
      const k = geoeffnet().schluessel;
      if (!k) return sitzungSpeicher.speichern(konto, text);
      const h = await textVerschluesseln(k, zweck(konto), text);
      await idbSetzen(DB, feld(konto), JSON.stringify(h));
    },
    async loeschen(konto: string): Promise<void> {
      await sitzungSpeicher.loeschen(konto);
      try { await idbLoeschen(DB, feld(konto)); } catch { /* nichts da */ }
    }
  };
}

async function serverRufen(pfad: string, body?: unknown, opt: { signal?: AbortSignal } = {}): Promise<any> {
  const v = geoeffnet().verbindung;
  if (!v?.token) throw new Error('Keine Anmeldung am Abgleich-Dienst. GitHub und Übergabe brauchen das Konto; lokale Meldungen und Claude/Codex-Export gehen ohne.');
  let r: Response;
  try {
    r = await fetch('/abgleich/feedback/' + pfad, {
      method: body === undefined ? 'GET' : 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + v.token },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: opt.signal
    });
  } catch (e: any) {
    if (e?.name === 'AbortError') throw e;
    throw new Error('Abgleich-Dienst nicht erreichbar (offline?). Die Meldung bleibt lokal erhalten.');
  }
  let j: any = null;
  try { j = await r.json(); } catch { /* kein JSON */ }
  if (!r.ok) throw new Error(j?.fehler || ('Abgleich-Dienst meldet Fehler ' + r.status));
  return j;
}

export const leoServer = {
  status: (opt?: { signal?: AbortSignal }) => serverRufen('status', undefined, opt),
  github: (auftrag: unknown, opt?: { signal?: AbortSignal }) => serverRufen('github', { auftrag }, opt),
  hermes: (auftrag: unknown, opt?: { signal?: AbortSignal }) => serverRufen('hermes', { auftrag }, opt),
  hermesStatus: (id: string) => serverRufen('hermes/status?id=' + encodeURIComponent(id))
};

const tafelSeite = () => {
  if (typeof location === 'undefined') return false;
  return /^\/tafel(\/|$)/.test(location.pathname) || new URLSearchParams(location.search).has('tafel');
};

export function leoFeedbackAnlegen() {
  return createFeedback({
    app: 'leo',
    projektName: 'L.E.O.',
    version: () => version,
    konto: () => abgleich.benutzer || 'lokal',
    aktiv: () => app.d?.einstellungen.feedbackDev === true,
    seite: () => (typeof location === 'undefined' ? '/' : location.pathname),
    ausgeblendet: () => tafelSeite(),
    gesperrt: () => !sitzung.entsperrt || sichtschutz.an || fremd.an,
    speicher: leoSpeicher(),
    server: leoServer
  });
}
