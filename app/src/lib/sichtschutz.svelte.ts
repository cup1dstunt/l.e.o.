// Ein-Tipp-Sichtschutz (G15): verschleiert sensible Werte (Noten, Endnoten, Fehlzeiten, private Notizen)
// ohne Passwort-Sperre, z. B. wenn jemand neben dem Lehrertisch steht oder der Bildschirm geteilt wird.
export const sichtschutz = $state({ an: false });

export function sichtschutzUmschalten(ziel?: boolean) {
  sichtschutz.an = ziel ?? !sichtschutz.an;
}
