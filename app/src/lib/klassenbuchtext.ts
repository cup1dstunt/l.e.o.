// Stoffprotokoll (I41): Text einer Stunde zum Einfügen ins WebUntis-Klassenbuch. „Wo wir stehengeblieben sind“
// bleibt draußen, das ist nur für die Lehrkraft (E78). Kein Schülername, weil nur Stoff und Hausaufgabe eingehen.
export function klassenbuchText(l: { text?: string; hausaufgabe?: string } | undefined, ersatz = ''): string {
  const stoff = l?.text?.trim() || ersatz.trim();
  const ha = l?.hausaufgabe?.trim();
  return [stoff, ha ? `Hausaufgabe: ${ha}` : ''].filter(Boolean).join('\n');
}
