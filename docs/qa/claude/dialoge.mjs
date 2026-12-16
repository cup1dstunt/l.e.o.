// Ablauf 6: Tastatur und Fokus. Je Auslöser: öffnet sich ein Dialog, liegt der Fokus darin, schließt Escape, kehrt der Fokus zum Auslöser zurück, fängt Tab den Fokus ein?
import { chromium, server, start } from './lib.mjs';
const { s, basis } = await server(); const b = await chromium.launch();
const { p } = await start(b, basis, { width: 1366, height: 768 }, { ctx: { locale: 'de-DE', timezoneId: 'Europe/Berlin' } });
const FAELLE = [
  ['/', 'button', /Notiz/], ['/', 'button', /Leistung/], ['/kurs/f-fos11e', 'button', '+ Leistung'], ['/kurs/f-fos11e', 'button', 'Profil'],
  ['/kurs/f-fos11e', 'button', /Monatsnote/], ['/kurs/f-fos11e', 'button', 'Klausur 1'], ['/stunde/f-fos11e?datum=2026-12-16&beginn=08%3A00', 'button', /Kerem/],
  ['/', 'button', /Suche/], ['/planung/f-fos11e', 'button', /Übernehmen/], ['/planung?reiter=interaktiv', 'button', 'Aus Datei importieren'],
  ['/nachschreiben', 'button', 'Mailvorlagen'], ['/mehr', 'button', /Passkey|Passwort/],
];
const info = () => p.evaluate(() => {
  const sicht = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const d = [...document.querySelectorAll('dialog[open],[role=dialog],[aria-modal=true]')].filter(sicht).pop();
  const a = document.activeElement;
  return { dialog: !!d, titel: d ? (d.querySelector('h1,h2,h3')?.innerText || d.getAttribute('aria-label') || '').slice(0, 30) : '', fokusImDialog: !!(d && a && d.contains(a)), fokus: a ? a.tagName + ' ' + (a.getAttribute('aria-label') || a.innerText || '').trim().slice(0, 25) : '' };
});

for (const [u, rolle, name] of FAELLE) {
  const res = {};
  for (const phase of ['escape', 'tab']) {
    await p.goto(basis + u); await p.waitForTimeout(600);
    const l = p.getByRole(rolle, { name }).first();
    if (!(await l.count())) { res.fehlt = true; break; }
    await l.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    const a = await info(); res.dialog = a.dialog; res.titel = a.titel; res.startFokusImDialog = a.fokusImDialog;
    if (phase === 'escape') { await p.keyboard.press('Escape'); await p.waitForTimeout(450); const c = await info(); res.escapeSchliesst = !c.dialog; res.fokusDanach = c.fokus.replace(/\n.*/s, ''); }
    else { let aus = 0; for (let i = 0; i < 10; i++) { await p.keyboard.press('Tab'); const x = await info(); if (a.dialog && !x.fokusImDialog) aus++; } res.tabAus = aus + '/10'; }
  }
  console.log(`${u.slice(0, 20).padEnd(20)} ${String(name).slice(0, 22).padEnd(22)}`, JSON.stringify(res));
}
console.log(p.konsole);
await b.close(); s.close();
