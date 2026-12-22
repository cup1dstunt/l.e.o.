// Geburtstagshinweis (Q16): kleine Torte auf der Schülerkachel, nicht in der Notenliste.

/** Hat die Person am Tag `datum` Geburtstag? Wer am 29.02. geboren ist, feiert sonst am 28.02. */
export function hatGeburtstag(geburt: string | undefined, datum: string): boolean {
  if (!geburt || !/^\d{4}-\d{2}-\d{2}$/.test(geburt) || datum <= geburt) return false;
  const tag = datum.slice(5);
  const jahr = +datum.slice(0, 4);
  const schalt = jahr % 4 === 0 && (jahr % 100 !== 0 || jahr % 400 === 0);
  return geburt.slice(5) === tag || (geburt.slice(5) === '02-29' && tag === '02-28' && !schalt);
}
