import { LIVE } from '../edition.ts';
// IndexedDB-Zugriff für den lokalen Speicher (aus speicher.svelte.ts ausgelagert, EF11). Keine Schlüssel, kein Zustand außer der offenen Datenbank.
import type { Daten } from '../typen.ts';
import { ARTEN, type Art } from '../ablage.ts';

// ---------- IndexedDB ----------
// Der alte Gesamtblock („leo-prototyp“/„alles“) wird beim ersten Start übernommen (F1).
export const DB_ALT = LIVE ? 'leo-live-prototyp' : 'leo-prototyp';
export const DB = LIVE ? 'leo-live' : 'leo';
// Speicher außer den Objektarten: tresor (verpackter Schlüssel, Abgleich-Verbindung; Zugangsdaten bis E214),
// staende (F3, automatische Stände), ausgang (F4, noch nicht gesendete Änderungen)
export type Speicher = Art | 'tresor' | 'staende' | 'ausgang' | 'dateien'; // dateien: Inhalte der Dateiablage (V14)

export function oeffnenAlt(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_ALT, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('daten');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
let geschlossen = false;
let dbOffen: Promise<IDBDatabase> | undefined;
export function oeffnen(): Promise<IDBDatabase> {
  if (geschlossen) return Promise.reject(new Error('Live-Sitzung beendet'));
  dbOffen ??= new Promise((res, rej) => {
    const r = indexedDB.open(DB, 9); // 2: tresor (F2), 3: staende + ausgang (F3, F4), 4: nachschreiben (F8), 5: termine (E115), 6: material + dateien (V14), 7: eingang + klassenbuch, 8: zugaenge (E214), 9: konflikte
    r.onupgradeneeded = () => {
      for (const s of [...ARTEN, 'tresor', 'staende', 'dateien']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' });
      if (!r.result.objectStoreNames.contains('ausgang')) r.result.createObjectStore('ausgang', { keyPath: 'key' });
    };
    r.onsuccess = () => {
      if (LIVE) r.result.onversionchange = () => r.result.close();
      res(r.result);
    };
    r.onerror = () => rej(r.error);
  });
  return dbOffen;
}
export const anfrage = <T>(r: IDBRequest<T>) => new Promise<T>((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
export async function holen<T>(s: Speicher, id: string): Promise<T | undefined> {
  const db = await oeffnen();
  return anfrage(db.transaction(s).objectStore(s).get(id));
}
export async function alle<T>(s: Speicher): Promise<T[]> {
  const db = await oeffnen();
  return anfrage(db.transaction(s).objectStore(s).getAll());
}
/** Ein Schreibvorgang über mehrere Speicher. f darf nicht auf anderes warten (IndexedDB schließt den Vorgang sonst). */
export async function vorgang(speicher: Speicher[], f: (t: IDBTransaction) => void): Promise<void> {
  const db = await oeffnen();
  await new Promise<void>((res, rej) => {
    const t = db.transaction(speicher, 'readwrite');
    f(t);
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error ?? new Error('Speichern abgebrochen'));
  });
}
/** Datenbank schließen und vergessen (Gerät leeren), damit sie gelöscht werden kann. */
export async function schliessen() {
  if (LIVE) geschlossen = true;
  const db = await dbOffen?.catch(() => undefined);
  db?.close();
  dbOffen = undefined;
}
export async function lesenAlt(): Promise<Daten | undefined> {
  if (LIVE) return;
  const db = await oeffnenAlt();
  const r = await anfrage(db.transaction('daten').objectStore('daten').get('alles'));
  db.close();
  return r;
}
