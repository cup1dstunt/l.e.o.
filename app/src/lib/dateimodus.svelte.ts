import { geraeteKey } from './edition.ts';
// Datei-Modus (E187): nur lokal arbeiten und den Stand als Datei mitnehmen (z. B. USB-Stick zwischen Schule und zu Hause).
// Erinnert beim Öffnen ans Einspielen und vor dem Schließen bzw. Abmelden ans Speichern. Kein Server nötig;
// mit Server-Abgleich ist der Modus aus, weil der Abgleich das schon erledigt.
import { app, abgleich, speichern, zeige, sicherungInhalt, dateiHerunterladen, dateiLesen, einspielen, type DateiErgebnis } from './speicher.svelte';
import { fingerabdruck, geaendert, dateiName, type DateiMerk } from './dateimodus';
import type { Daten } from './typen';

const MERK = 'leo-datei'; // je Gerät: Fingerabdruck und Zeit der letzten Datei
const ERINNERT = 'leo-datei-erinnert'; // je Tab: Erinnerung ans Einspielen erledigt

function merkLesen(): DateiMerk | null {
  try { return JSON.parse(localStorage.getItem(geraeteKey(MERK)) ?? 'null'); } catch { return null; }
}
function erinnertLesen() {
  try { return sessionStorage.getItem(geraeteKey(ERINNERT)) === '1'; } catch { return false; }
}

export const datei = $state({
  merk: merkLesen(),
  geaendert: false,
  erinnert: erinnertLesen(), // Karte „Neuesten Stand einspielen?“ beim Öffnen erledigt
  warnen: '' as '' | 'abmelden', // Leiste „Erst Datei speichern?“ vor dem Abmelden bzw. Sperren
  verlassenOk: false // bewusst ohne Datei verlassen: keine Rückfrage des Browsers
});

export const dateiModusAn = () => !!app.d?.einstellungen.dateiModus && !abgleich.verbunden;

function merkSetzen(m: DateiMerk) {
  datei.merk = m;
  try { localStorage.setItem(geraeteKey(MERK), JSON.stringify(m)); } catch { /* privat */ }
}
export function erinnerungErledigt() {
  datei.erinnert = true;
  try { sessionStorage.setItem(geraeteKey(ERINNERT), '1'); } catch { /* privat */ }
}

/** Gibt es Änderungen, die noch in keiner Datei stehen? Aktualisiert datei.geaendert. */
export function dateiPruefen(): boolean {
  datei.geaendert = !!app.d && dateiModusAn() && geaendert(datei.merk, $state.snapshot(app.d) as Daten);
  return datei.geaendert;
}

export function dateiModusSetzen(an: boolean) {
  if (!app.d) return;
  app.d.einstellungen.dateiModus = an || undefined;
  speichern();
  if (an) erinnerungErledigt(); // gerade eingeschaltet: Stand ist der aktuelle
  dateiPruefen();
}

/**
 * Stand als Datei speichern. Chrome und Edge (Lehrer-PCs) fragen nach dem Ort, dort den USB-Stick wählen;
 * andere Browser laden in den Download-Ordner. Rückgabe: gespeichert (false = abgebrochen).
 */
export async function dateiSpeichern(): Promise<boolean> {
  if (!app.d) return false;
  const jetzt = new Date().toISOString();
  const vorher = app.d.einstellungen.sicherungsdatei;
  app.d.einstellungen.sicherungsdatei = jetzt; // steht dann auch in der Datei („Erste Schritte“ am anderen Rechner)
  const r = await sicherungInhalt();
  const name = dateiName(new Date(), r.verschluesselt);
  const w = window as any;
  let ort = 'Download-Ordner';
  if (typeof w.showSaveFilePicker === 'function') {
    try {
      const h = await w.showSaveFilePicker({ id: 'leo-stand', suggestedName: name, types: [{ description: 'L.E.O.-Stand', accept: { 'application/json': ['.json'] } }] });
      const s = await h.createWritable();
      await s.write(r.text);
      await s.close();
      ort = '';
    } catch (e) {
      if ((e as Error).name === 'AbortError') { app.d.einstellungen.sicherungsdatei = vorher; return false; }
      dateiHerunterladen(r.text, name);
    }
  } else dateiHerunterladen(r.text, name);
  merkSetzen({ abdruck: fingerabdruck(r.daten), zeit: jetzt, art: 'gespeichert' });
  speichern();
  datei.geaendert = false;
  zeige(ort ? `${name} liegt im ${ort}. Von dort auf den USB-Stick ziehen.` : `${name} gespeichert${r.verschluesselt ? ', verschlüsselt' : ''}`);
  return true;
}

export const dateiOeffnen = (f: File, passwort?: string): Promise<DateiErgebnis> => dateiLesen(f, passwort);

/** Gelesene Datei einspielen (ersetzt den Stand dieses Geräts, der alte bleibt unter Mehr › Daten und Geräte) und neu laden. */
export async function dateiEinspielen(daten: Daten, erstellt?: string, neuLaden = true) {
  await einspielen(daten);
  merkSetzen({ abdruck: fingerabdruck($state.snapshot(app.d) as Daten), zeit: erstellt ?? new Date().toISOString(), art: 'eingespielt' });
  erinnerungErledigt();
  datei.verlassenOk = true;
  if (neuLaden) location.href = '/';
}
