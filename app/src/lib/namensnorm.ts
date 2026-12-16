// Gemeinsame Namensnormalisierung für Dateiimport und WebUntis-Zuordnung.
// Anzeige und stabile Dateikennungen behalten die bisherige Form (nameNorm);
// der Vergleichsschlüssel führt Umlautschreibweisen, Umschriften, Akzente,
// Bindestriche und Leerzeichen auf dieselbe Form, ohne Namen zu verändern.

/** Normalform für Anzeige-Vergleiche und stabile Dateikennungen (bisheriges Verhalten). */
export const nameNorm = (x: string) => {
  const n = (x ?? '').normalize('NFC').toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  return n.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[-‐‑‒–—'’`´.]/g, ' ').replace(/\s+/g, ' ').trim();
};

/**
 * Vergleichsschlüssel für Identitätssuche: Müller, Mueller und Muller treffen sich,
 * ebenso Öztürk/Oeztuerk/Ozturk, Weiß/Weiss, Şahin/Sahin, NFC/NFD und Bindestrich/Leerzeichen.
 * Nur Gleichheit, keine Ähnlichkeitssuche.
 */
export const nameSchluessel = (x: string) => {
  let s = (x ?? '').normalize('NFC').toLowerCase();
  s = s.replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue');
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  s = s.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u');
  return s.replace(/[-‐‑‒–—'’`´.]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
};
