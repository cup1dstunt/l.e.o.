// Schulressourcen (I1): eigene Links, z. B. Methodenhandbuch, Notenspiegel, Formulare. Keine Adressen im Code,
// damit Links mit Zugriffsschlüssel nur in den (verschlüsselten) Einstellungen stehen.
/** Getippte Adresse zu einem sicheren Link: nur http(s) und mailto; ohne Angabe gilt https. Sonst ''. */
export function linkSaeubern(eingabe: string): string {
  let s = eingabe.trim();
  if (!s || /\s/.test(s)) return '';
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s) || /^[^/:]+\.[^/:]+:\d/.test(s)) s = 'https://' + s;
  try {
    const u = new URL(s);
    if (u.protocol === 'mailto:') return u.pathname.includes('@') ? u.href : '';
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') ? u.href : '';
  } catch { return ''; }
}
