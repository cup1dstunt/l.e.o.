import { datumLesen } from '../tabellenwerte.ts';
export { datumLesen } from '../tabellenwerte.ts';

export function geburtsdatum(z: Record<string, unknown>): string {
  return datumLesen(z.birthDate) || datumLesen(z.birthday) || datumLesen(z.birthdate) || datumLesen(z.Geburtsdatum);
}
