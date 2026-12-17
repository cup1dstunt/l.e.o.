// U4: Lückentext mit 7, 8, 9, 10 Lücken: Eingabefelder, Knopf „+ Lücke“, Speichern, erneutes Öffnen.
import { chromium, server, neuerKontext, ausDatei, shot, GERAETE, ERG } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const { s, basis } = await server();
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T10:15:00' });
await ausDatei(p, basis);
const geh = (u) => p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); }, u);
const erg = [];
for (const n of [7, 8, 9, 10]) {
  await geh('/planung?reiter=interaktiv'); await p.waitForTimeout(600);
  await p.locator('#neu').getByRole('button', { name: /^Lückentext/ }).click();
  await p.getByPlaceholder('Titel für die Sammlung (optional)').fill('Lücken ' + n);
  const text = Array.from({ length: n }, (_, i) => `Wort${i + 1} ___`).join(' ');
  const ta = p.locator('textarea').first();
  await ta.fill(text);
  await p.waitForTimeout(300);
  const felder = await p.locator('label.feld', { hasText: /^Lösung/ }).count();
  const plus = await p.getByRole('button', { name: '+ Lücke' }).isDisabled();
  for (let i = 0; i < Math.min(n, 8); i++) await p.locator('label.feld', { hasText: new RegExp('^Lösung ' + (i + 1) + '$') }).locator('input').fill('l' + (i + 1)).catch(() => {});
  await p.getByRole('button', { name: /speichern/i }).first().click();
  await p.waitForTimeout(700);
  const body = await p.innerText('main');
  const meldung = (body.match(/(Lückentext mit[^\n]*|Bitte[^\n]*|Text fehlt[^\n]*|Mindestens[^\n]*)/) || [''])[0];
  if (n === 8) await shot(p, 'u4-luecken-8-nach-speichern');
  const gespeichert = !/erstellen/.test(body.split('\n').slice(0,12).join(' ')) && body.includes('Lücken ' + n);
  erg.push({ luecken: n, loesungsfelder: felder, plusKnopfGesperrt: plus, gespeichert, meldung });
  if (n === 9) await shot(p, 'u4-luecken-9');
  await p.getByRole('button', { name: 'Abbrechen' }).click().catch(() => {});
}
console.log(JSON.stringify(erg, null, 1));
writeFileSync(ERG + '/u4-luecken.json', JSON.stringify(erg, null, 1));
await b.close(); s.close();
