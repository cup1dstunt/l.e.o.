// Die Kennung bleibt nach dem Abmelden stehen, damit auch eingefrorene Tabs
// und wiederhergestellte Fenster ihren alten Sitzungsschlüssel verwerfen.
import { DB, schliessen } from './db.ts';

const STAND = 'live-sitzung';
const OFFEN = 'loeschen:';
const stand = () => localStorage.getItem(STAND) ?? '';
const leeren = (s: Storage) => {
  for (const key of Object.keys(s)) if (key.startsWith('live:')) s.removeItem(key);
};

let anfang = '';
let beendet = false;
function sperren() {
  beendet = true;
  document.documentElement.style.visibility = 'hidden';
  leeren(sessionStorage);
  void schliessen();
}

// Nach Abbruch (z. B. Browser geschlossen) beendet der nächste Start die
// Löschung. Nie eine neue Datenbank öffnen, solange die alte blockiert ist.
async function abschliessen() {
  const loeschen = async () => {
    const id = stand();
    if (!id.startsWith(OFFEN)) return;
    await new Promise<void>((ok, fehler) => {
      const r = indexedDB.deleteDatabase(DB);
      r.onsuccess = () => ok();
      r.onerror = () => fehler(r.error);
    });
    if (stand() !== id) return;
    leeren(localStorage);
    localStorage.setItem(STAND, id.slice(OFFEN.length));
  };
  if (navigator.locks) await navigator.locks.request(STAND, loeschen);
  else await loeschen();
}

export async function liveStart() {
  anfang = stand();
  if (anfang.startsWith(OFFEN)) {
    sperren();
    await abschliessen();
    location.replace('/?abgemeldet=1');
    return false;
  }
  if (sessionStorage.getItem(STAND) !== anfang) leeren(sessionStorage);
  sessionStorage.setItem(STAND, anfang);
  function pruefen() {
    if (beendet || stand() === anfang) return;
    sperren();
    location.replace('/?abgemeldet=1');
  }
  window.addEventListener('storage', pruefen);
  window.addEventListener('pageshow', pruefen);
  window.addEventListener('focus', pruefen);
  document.addEventListener('visibilitychange', pruefen);
  pruefen();
  return !beendet;
}

export async function liveLeeren() {
  if (beendet || stand() !== anfang) return;
  localStorage.setItem(STAND, OFFEN + crypto.randomUUID());
  sperren();
  await abschliessen();
}
