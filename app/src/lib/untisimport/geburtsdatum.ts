// Ohne Zeitzonenumrechnung lesen, damit ein Geburtstag nicht um einen Tag verrutscht.
export function datumLesen(wert: unknown): string {
  const s = String(wert ?? '').trim();
  const de = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s);
  const kompakt = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  const iso = /^(\d{4}-\d{2}-\d{2})(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(s);
  const d = de ? de[3] + '-' + de[2].padStart(2, '0') + '-' + de[1].padStart(2, '0')
    : kompakt ? kompakt.slice(1).join('-') : iso?.[1];
  if (!d || d.startsWith('0000')) return '';
  const zeit = new Date(d + 'T12:00Z');
  return Number.isFinite(zeit.getTime()) && zeit.toISOString().slice(0, 10) === d ? d : '';
}

export function geburtsdatum(z: Record<string, unknown>): string {
  return datumLesen(z.birthDate) || datumLesen(z.birthday) || datumLesen(z.birthdate) || datumLesen(z.Geburtsdatum);
}
