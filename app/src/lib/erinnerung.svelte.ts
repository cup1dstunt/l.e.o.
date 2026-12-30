import { geraeteKey } from './edition.ts';
// Erinnerungen aus der Tafel-Ansicht (E183, aus Leo’clock): Uhrzeit + Text, nur für heute, nur auf diesem Gerät
// (localStorage, nicht im Abgleich: die Tafel gehört nicht der Lehrkraft). Fällig wird sie überall in L.E.O.,
// solange die App offen ist (ErinnerungAlarm im Layout). Ein Hintergrund-Wecker wie in der Android-App geht im Browser nicht.
import { nurHeute, type Erinnerung } from './tafeluhr';

const SCHLUESSEL = 'leo-erinnerungen';
function laden(): Erinnerung[] {
  try { return nurHeute(JSON.parse(localStorage.getItem(geraeteKey(SCHLUESSEL)) ?? '[]')); } catch { return []; }
}
export const erinnerungen = $state<{ liste: Erinnerung[]; faellig?: Erinnerung }>({ liste: [] });
let geladen = false;
function sichern() { try { localStorage.setItem(geraeteKey(SCHLUESSEL), JSON.stringify(erinnerungen.liste)); } catch { /* privates Fenster */ } }
export function erinnerungenLaden() { if (!geladen) { geladen = true; erinnerungen.liste = laden(); } }
export function erinnerungDazu(zeit: number, text: string) {
  erinnerungenLaden();
  erinnerungen.liste = nurHeute([...erinnerungen.liste, { id: `${Date.now()}${Math.floor(Math.random() * 1000)}`, zeit, text: text.trim() }]);
  sichern();
}
export function erinnerungWeg(id: string) { erinnerungen.liste = erinnerungen.liste.filter((x) => x.id !== id); sichern(); }
/** Alle paar Sekunden aus dem Layout: die erste fällige wird gezeigt und aus der Liste genommen. Andere Tabs sehen die Änderung beim nächsten Laden. */
export function erinnerungenPruefen(jetzt = Date.now()) {
  erinnerungenLaden();
  if (erinnerungen.faellig) return;
  const f = erinnerungen.liste.find((x) => x.zeit <= jetzt);
  if (!f) return;
  erinnerungen.faellig = f;
  erinnerungWeg(f.id);
}
