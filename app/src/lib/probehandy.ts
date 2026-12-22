// Probelauf mit eigenem Handy (E230): echter Raum im Briefkasten, aber nur im Arbeitsspeicher dieses Probelaufs.
// Gehört zu keiner Stunde, landet nicht im Verlauf (lernstoff) und nicht in `gelaufen`, wird beim Schließen gelöscht.
// Kennung im Titel „Probelauf · …“; Serverseitig reicht das vorhandene Raum-Protokoll (start, frage, stand, beenden).
import { app, mitRufen } from './speicher.svelte';
import { mitZiel } from './briefkasten';
import { neueRundenId, neuerToken, linkHash, schluesselpaar, antwortLesen, type GeheimeAntwort } from './selbst';
import { antwortEinsortieren, frageZumSenden, wertSaeubern } from './mitmachen';
import { aktuelleFrage, frageFuerEchteHandys, HANDY_WER, type Probe } from './probelauf';

export { HANDY_WER };

export async function handyOeffnen(p: Probe, basis: string) {
  const id = neueRundenId();
  const token = neuerToken(id);
  const paar = await schluesselpaar();
  const k = paar.oeffentlich;
  const ziel = mitZiel(app.d!.einstellungen, basis);
  const { code } = await mitRufen<{ code: string }>(ziel, 'mit/start', {
    id, link: await linkHash(token), titel: `Probelauf · ${p.titel}`.slice(0, 120), schluessel: { kty: k.kty, crv: k.crv, x: k.x, y: k.y }, namen: null
  });
  Object.assign(p.raum, { id, token, code, bk: false, ...ziel, privat: paar.privat });
  await handyFrage(p);
}

/** Aktuelle Frage (offen oder geschlossen) an den Briefkasten geben. */
export async function handyFrage(p: Probe) {
  const f = aktuelleFrage(p);
  if (!p.raum.privat || !f) return;
  await mitRufen(p.raum, 'mit/frage', { id: p.raum.id, frage: frageFuerEchteHandys(await frageZumSenden(f, p.raum)) });
}

/** Neue Antworten der echten Handys holen. Gibt die neue Zahl geholter Antworten zurück. */
export async function handyHolen(p: Probe, ab: number): Promise<{ ab: number; dabei: number }> {
  if (!p.raum.privat) return { ab, dabei: 0 };
  const s = await mitRufen<{ antworten: { nr: number; wer: number; zeit: string; antwort: GeheimeAntwort }[]; dabei: number }>(p.raum, 'mit/stand', { id: p.raum.id, ab });
  const h = await linkHash(p.raum.id);
  for (const a of s.antworten) {
    const f = p.raum.fragen.find((x) => x.nr === a.nr);
    if (!f) continue;
    try {
      const roh = (await antwortLesen(p.raum.privat, a.antwort, h)) as unknown as { nr?: number; wert?: unknown };
      if (roh?.nr !== a.nr) continue;
      const w = wertSaeubern(f, roh.wert);
      if (w !== null) antwortEinsortieren(f, { wer: HANDY_WER + a.wer, platz: -1, wert: w, zeit: a.zeit });
    } catch { /* nicht lesbar */ }
  }
  return { ab: ab + s.antworten.length, dabei: s.dabei };
}

/** Raum auf dem Server löschen und Schlüssel vergessen. */
export async function handyBeenden(p: Probe) {
  if (!p.raum.privat) return;
  const id = p.raum.id;
  delete p.raum.privat;
  await mitRufen(p.raum, 'mit/beenden', { id }).catch(() => {});
}
