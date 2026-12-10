// Quiz-Avatare (E221): 50 verspielte Bilder in static/avatare (01.svg … 50.svg, erzeugt mit werkzeuge/avatare.mjs).
// Bei jedem Wettkampfstart würfelt das Gerät der Lehrkraft eine Saat; daraus ergibt sich für jede Teilnehmer-Nummer (`wer`,
// vergibt der Dienst ab 1) ein Avatar. Die ersten 50 Teilnehmer bekommen garantiert verschiedene. Das Handy rechnet dasselbe
// (gleiche Formel in static/m/index.html), es muss also nichts je Person übertragen werden.
export const AVATAR_ZAHL = 50;

/** Neue Saat für einen Wettkampf (1 bis 2^31−1). */
export const avatarSaat = (zufall: () => number = Math.random): number => 1 + Math.floor(zufall() * 2147483646);

/** Avatar-Nummer 1–50 für Teilnehmer `wer` bei dieser Saat. Mischt 1–50 mit einem kleinen Zufallsgenerator aus der Saat. */
export function avatarNr(saat: number, wer: number): number {
  const a = Array.from({ length: AVATAR_ZAHL }, (_, i) => i + 1);
  let s = saat >>> 0 || 1;
  for (let i = AVATAR_ZAHL - 1; i > 0; i--) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const j = (s >>> 8) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  const k = ((Math.round(wer) - 1) % AVATAR_ZAHL + AVATAR_ZAHL) % AVATAR_ZAHL;
  return a[k];
}

/** Adresse des Bildes (liegt bei der App und beim Handy unter derselben Adresse). */
export const avatarUrl = (saat: number, wer: number): string => `/avatare/${String(avatarNr(saat, wer)).padStart(2, '0')}.svg`;
