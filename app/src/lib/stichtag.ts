// Gemeinsamer Berliner Stichtag für Fehlzeiten-Auswertungen (QA 3, R-01).
// `klassenstand` merkt sich den Abrufzeitpunkt je Klassenobjekt, damit Tabelle, Profil, Bericht und Vergleich
// auch ohne Bestätigung der Zeiträume dieselben abgeschlossenen Tage verwenden (ohne das Datenobjekt zu verändern).
const gemerkt = new WeakMap<object, string>();

export function abrufMerken(k: object, abruf?: string) {
  if (abruf && Number.isFinite(Date.parse(abruf))) gemerkt.set(k, abruf);
}

export function stichtagAus(abruf?: string): string | undefined {
  if (!abruf || !Number.isFinite(Date.parse(abruf))) return undefined;
  return new Date(abruf).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
}

export function stichtagVon(k: { abruf?: string; abgerufen?: string } | object, abruf?: string): string | undefined {
  const o = k as { abruf?: string; abgerufen?: string };
  return stichtagAus(abruf ?? o?.abruf ?? o?.abgerufen ?? gemerkt.get(k));
}
