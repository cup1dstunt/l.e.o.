// Datei-Modus (E187): Wer ohne Server-Abgleich arbeitet, trägt seinen Stand als Datei mit (z. B. USB-Stick
// zwischen Lehrer-PC in der Schule und Rechner zu Hause). Reine Funktionen, getestet in tests/dateimodus.test.ts.
import type { Daten } from './typen.ts';

/** Was dieses Gerät über die letzte Datei weiß (localStorage, wird nicht abgeglichen). */
export interface DateiMerk {
  abdruck: string; // Fingerabdruck der Daten beim letzten Speichern bzw. Einspielen der Datei
  zeit: string; // ISO, wann
  art: 'gespeichert' | 'eingespielt';
}

/**
 * Fingerabdruck der Daten ohne das, was sich ohne Zutun der Lehrkraft ändert
 * (Zeitstempel des WebUntis-Abgleichs, Zeitpunkt der letzten Sicherung). Gleich = nichts Neues seit der Datei.
 */
export function fingerabdruck(d: Daten): string {
  const json = JSON.stringify(d, (k, v) => (k === 'abgerufen' || k === 'vollAbgerufen' || k === 'sicherungsdatei' || k === 'gegencheck' ? undefined : v));
  let h1 = 0x811c9dc5, h2 = 0x12345678;
  for (let i = 0; i < json.length; i++) {
    const c = json.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) ^ (h2 >>> 13);
  }
  return `${json.length.toString(36)}-${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
}

/** Ungesicherte Änderungen seit der letzten Datei? Ohne Merkzettel: ja, sobald es Klassen gibt. */
export function geaendert(merk: DateiMerk | null, d: Daten): boolean {
  if (!merk) return d.kurse.length > 0;
  return merk.abdruck !== fingerabdruck(d);
}

/** Dateiname mit Datum und Uhrzeit, damit auf dem Stick der neueste oben bzw. unten steht. */
export function dateiName(jetzt = new Date(), verschluesselt = true): string {
  const z = (n: number) => String(n).padStart(2, '0');
  return `leo-stand-${jetzt.getFullYear()}-${z(jetzt.getMonth() + 1)}-${z(jetzt.getDate())}-${z(jetzt.getHours())}${z(jetzt.getMinutes())}${verschluesselt ? '' : '-unverschluesselt'}.json`;
}

/** Ist die gewählte Datei älter als das, was dieses Gerät zuletzt gespeichert oder eingespielt hat? */
export function aelterAlsHier(dateiErstellt: string | undefined, merk: DateiMerk | null): boolean {
  if (!dateiErstellt || !merk) return false;
  return dateiErstellt < merk.zeit;
}

/** „vor 5 Minuten“, „heute 14:30“, „gestern 08:10“, „Mo 01.12. 14:30“ */
export function wannText(iso: string, jetzt = new Date()): string {
  const t = new Date(iso);
  const min = Math.round((jetzt.getTime() - t.getTime()) / 60_000);
  if (min < 1) return 'gerade eben';
  if (min < 60) return `vor ${min} Minute${min === 1 ? '' : 'n'}`;
  const uhr = t.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const tag = (x: Date) => x.toDateString();
  if (tag(t) === tag(jetzt)) return `heute ${uhr}`;
  const gestern = new Date(jetzt); gestern.setDate(gestern.getDate() - 1);
  if (tag(t) === tag(gestern)) return `gestern ${uhr}`;
  return `${t.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })} ${uhr}`;
}
