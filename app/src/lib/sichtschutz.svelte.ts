// Ein-Tipp-Sichtschutz (G15): verschleiert Noten (Notenbuch, Schülerkarte, Auswertung, Halbjahr, Konferenz, Zeugnisliste),
// mit Einstellung sichtschutzMehr (E218) auch Fehlzeiten, Verspätungen und Notizen (Klasse .sensibel-mehr)
// ohne Passwort-Sperre, z. B. wenn jemand neben dem Lehrertisch steht oder der Bildschirm geteilt wird.
export const sichtschutz = $state({ an: false });

export function sichtschutzUmschalten(ziel?: boolean) {
  sichtschutz.an = ziel ?? !sichtschutz.an;
}
