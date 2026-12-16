// Keine Namen oder Kennungen in Fehlermeldungen für den automatischen Abgleich.
export function pruefeSchuelerId(id: unknown, gesehen: Set<number>): asserts id is number {
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0)
    throw new Error('Abgleich gestoppt. Eine Schüler-ID fehlt oder ist ungültig. Bitte die Schülerliste prüfen.');
  if (gesehen.has(id))
    throw new Error('Abgleich gestoppt. Eine Schüler-ID kommt mehrfach vor. Bitte die Schülerliste prüfen.');
  gesehen.add(id);
}
