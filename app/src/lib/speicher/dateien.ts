// Dateiablage (V14): Inhalte der Materialien im Speicher „dateien“ (aus speicher.svelte.ts ausgelagert, EF11).
import * as tresorFn from '../tresor.ts';
import type { Datenschluessel } from '../tresor.ts';
import type { Material } from '../typen.ts';
import { MAX_DATEI, dateienInBenutzung, zeigbar } from '../material.ts';
import { holen, alle, vorgang } from './db.ts';
import { zeige } from '../hinweis.svelte.ts';
import { app, abgleich, abgleichPlanen, geoeffnet, type Verbindung } from '../speicher.svelte.ts';

// ---------- Dateiablage (V14): Inhalte im Speicher „dateien“, verschlüsselt mit dem Datenschlüssel ----------
// Angaben zum Material sind die Datenart `material`, hier liegt nur der Inhalt. verschluesselt = mit Datenschlüssel,
// oben = liegt (so) auf dem Server, weg = gelöscht, beim nächsten Abgleich auch auf dem Server entfernen.
interface DateiSatz { id: string; typ: string; groesse: number; verschluesselt: boolean; inhalt?: ArrayBuffer; oben?: boolean; weg?: true }

const dateiFehler = (t: string) => new Error(t);
async function dateiRoh(id: string, inhalt: ArrayBuffer): Promise<{ verschluesselt: boolean; inhalt: ArrayBuffer }> {
  const { schluessel } = geoeffnet();
  if (!schluessel) return { verschluesselt: false, inhalt };
  return { verschluesselt: true, inhalt: (await tresorFn.dateiVerschluesseln(schluessel, id, inhalt)).buffer };
}

/** Datei ablegen. Gibt die Datei-id zurück; die Angaben (Material) legt die Oberfläche an. */
export async function dateiAblegen(f: File): Promise<{ id: string; name: string; typ: string; groesse: number }> {
  const { verbindung } = geoeffnet();
  if (f.size > MAX_DATEI) throw dateiFehler(`${f.name} ist größer als 15 MB.`);
  const id = 'd' + Date.now().toString(36) + crypto.getRandomValues(new Uint32Array(2)).join('').slice(0, 10);
  const typ = f.type || 'application/octet-stream';
  const r = await dateiRoh(id, await f.arrayBuffer());
  await vorgang(['dateien'], (t) => t.objectStore('dateien').put({ id, typ, groesse: f.size, ...r } satisfies DateiSatz));
  if (verbindung) abgleichPlanen(500);
  return { id, name: f.name, typ, groesse: f.size };
}

/** Wo liegt der Inhalt? hier = auf diesem Gerät; oben = auch auf dem Server; fehlt = nicht auf diesem Gerät. */
export async function dateiStand(ids: string[]): Promise<Record<string, 'hier' | 'oben' | 'fehlt'>> {
  const out: Record<string, 'hier' | 'oben' | 'fehlt'> = {};
  for (const id of ids) {
    const x = await holen<DateiSatz>('dateien', id);
    out[id] = !x?.inhalt || x.weg ? 'fehlt' : x.oben ? 'oben' : 'hier';
  }
  return out;
}

/** Inhalt holen: aus diesem Gerät, sonst vom Server (dann hier behalten). */
export async function dateiHolen(id: string, typ: string): Promise<Blob> {
  const { schluessel, verbindung } = geoeffnet();
  let x = await holen<DateiSatz>('dateien', id);
  if (!x?.inhalt || x.weg) {
    if (!verbindung || !schluessel) throw dateiFehler('Die Datei liegt auf einem anderen Gerät. Mit Abgleich (Mehr › Daten und Geräte) kommt sie hierher.');
    let r: Response;
    try { r = await fetch('/abgleich/datei?id=' + encodeURIComponent(id), { headers: { authorization: 'Bearer ' + verbindung.token }, cache: 'no-store' }); }
    catch { throw dateiFehler('Server nicht erreichbar, die Datei liegt nicht auf diesem Gerät.'); }
    if (!r.ok) throw dateiFehler(r.status === 404 ? 'Die Datei ist noch nicht auf dem Server. Das Gerät, auf dem sie liegt, lädt sie beim nächsten Abgleich hoch.' : `Datei konnte nicht geladen werden (Fehler ${r.status}).`);
    const inhalt = await r.arrayBuffer();
    x = { id, typ, groesse: Math.max(0, inhalt.byteLength - 28), verschluesselt: true, inhalt, oben: true };
    await tresorFn.dateiEntschluesseln(schluessel, id, inhalt); // passt der Schlüssel? Sonst nicht speichern
    await vorgang(['dateien'], (t) => t.objectStore('dateien').put(x!));
  }
  let roh = x.inhalt!;
  if (x.verschluesselt) {
    if (!schluessel) throw dateiFehler('L.E.O. ist gesperrt.');
    roh = await tresorFn.dateiEntschluesseln(schluessel, id, roh);
  }
  return new Blob([roh], { type: x.typ || typ });
}

/** Nicht mehr gebrauchte Inhalte entfernen (beim Entsperren, damit „Rückgängig“ in der Sitzung noch geht). */
export async function dateienAufraeumen() {
  if (!app.d) return;
  const gebraucht = dateienInBenutzung(app.d.material ?? [], app.d.einstellungen.schreibaufgaben);
  const alleD = await alle<DateiSatz>('dateien');
  const weg = alleD.filter((x) => !x.weg && !gebraucht.has(x.id));
  if (!weg.length) return;
  await vorgang(['dateien'], (t) => {
    for (const x of weg) x.oben ? t.objectStore('dateien').put({ id: x.id, typ: x.typ, groesse: 0, verschluesselt: x.verschluesselt, weg: true } satisfies DateiSatz) : t.objectStore('dateien').delete(x.id);
  });
}

/** Neu abgelegte Inhalte hochladen, gelöschte auf dem Server entfernen. Nur verschlüsselte verlassen das Gerät. */
export async function dateienSenden(v: Verbindung, k: Datenschluessel) {
  const gebraucht = app.d ? dateienInBenutzung(app.d.material ?? [], app.d.einstellungen.schreibaufgaben) : new Set<string>();
  for (const x of await alle<DateiSatz>('dateien')) {
    if (geoeffnet().verbindung !== v || geoeffnet().schluessel !== k) return;
    const url = '/abgleich/datei?id=' + encodeURIComponent(x.id);
    const kopf = { authorization: 'Bearer ' + v.token };
    if (x.weg) {
      if (gebraucht.has(x.id)) continue; // inzwischen wieder benutzt (z. B. vom anderen Gerät kopiert)
      const r = await fetch(url, { method: 'DELETE', headers: kopf }).catch(() => null);
      if (r?.ok) await vorgang(['dateien'], (t) => t.objectStore('dateien').delete(x.id));
      continue;
    }
    if (x.oben || !x.verschluesselt || !x.inhalt || !gebraucht.has(x.id)) continue;
    const r = await fetch(url, { method: 'PUT', headers: { ...kopf, 'content-type': 'application/octet-stream' }, body: x.inhalt }).catch(() => null);
    if (!r) return; // offline: beim nächsten Abgleich
    if (r.ok) await vorgang(['dateien'], (t) => t.objectStore('dateien').put({ ...x, oben: true }));
    else if (r.status === 507) { abgleich.fehler = 'Speicherplatz für Dateien auf dem Server ist voll.'; return; }
  }
}

/** Neuer Schlüssel (Verschlüsselung eingerichtet oder Konto übernommen): Inhalte neu verschlüsseln, neu hochladen. */
export async function dateienUmschluesseln(alt: Datenschluessel | undefined, neu: Datenschluessel) {
  const neue: DateiSatz[] = [];
  for (const x of await alle<DateiSatz>('dateien')) {
    if (x.weg || !x.inhalt) continue; // Löschauftrag galt dem alten Konto
    try {
      const klar = x.verschluesselt ? (alt ? await tresorFn.dateiEntschluesseln(alt, x.id, x.inhalt) : null) : x.inhalt;
      if (!klar) continue;
      neue.push({ ...x, verschluesselt: true, oben: false, inhalt: (await tresorFn.dateiVerschluesseln(neu, x.id, klar)).buffer });
    } catch { /* nicht lesbar: fällt weg */ }
  }
  await vorgang(['dateien'], (t) => { t.objectStore('dateien').clear(); for (const x of neue) t.objectStore('dateien').put(x); });
}

/** Material öffnen. Das Fenster geht sofort auf (sonst blockt Safari), der Inhalt kommt nach. */
export async function materialOeffnen(m: Material, herunterladen = false): Promise<boolean> {
  if (m.art === 'link') {
    if (m.url) window.open(m.url, '_blank', 'noopener');
    return !!m.url;
  }
  if (!m.datei) return false;
  const zeigen = !herunterladen && zeigbar(m.datei.typ);
  const w = zeigen ? window.open('', '_blank') : null;
  try {
    const blob = await dateiHolen(m.datei.id, m.datei.typ);
    const url = URL.createObjectURL(blob);
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
    if (w) w.location.href = url;
    else {
      const a = document.createElement('a');
      a.href = url;
      a.download = m.datei.name;
      document.body.append(a);
      a.click();
      a.remove();
    }
    return true;
  } catch (e) {
    w?.close();
    zeige((e as Error).message);
    return false;
  }
}
