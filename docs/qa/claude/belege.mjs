// Erzeugt die Belegbilder (Markierung rot, Originalauflösung des Viewports). Aufruf: node belege.mjs [Filter]
import { chromium, server, start, startMitDaten, klassenleitungDaten, BILDER } from './lib.mjs';
import { mkdirSync } from 'node:fs';
mkdirSync(BILDER, { recursive: true });
const filter = process.argv[2] ?? '';
const { s, basis } = await server(); const b = await chromium.launch();
const L = { locale: 'de-DE', timezoneId: 'Europe/Berlin' };
const markieren = (p, loc) => loc.evaluateAll((els) => els.forEach((e) => { e.style.outline = '3px solid #c1121f'; e.style.outlineOffset = '2px'; }));
const sicht = async (p, sel, name) => { const l = typeof sel === 'string' ? p.locator(sel) : sel; if (!(await l.count())) throw new Error('Markierung fehlt: ' + name); await markieren(p, l); };
const ZIELE = { ipad: [1024, 768, true, 2], ipadh: [768, 1024, true, 2], lap: [1366, 768, false, 1], fhd: [1920, 1080, false, 1], uhd: [3840, 2160, false, 1], w150: [1280, 720, false, 1] };
async function fall(name, geraet, tun, daten) {
  if (filter && !name.includes(filter)) return;
  const [w, h, t, d] = ZIELE[geraet];
  try {
    const { ctx, p } = daten ? await startMitDaten(b, basis, { width: w, height: h }, daten, { touch: t, dsf: d }) : await start(b, basis, { width: w, height: h }, { touch: t, dsf: d, ctx: L });
    await tun(p);
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${BILDER}/${name}-${geraet}.png` });
    console.log('ok', name, geraet, `${w}x${h} dsf${d}`);
    await ctx.close();
  } catch (e) { console.log('FEHLER', name, geraet, e.message.split('\n')[0]); }
}
const geh = async (p, u) => { await p.goto(basis + u); await p.waitForTimeout(900); };
// CL-01 Begriff "Woche"
await fall('CL-01-heute-woche', 'fhd', async (p) => { await geh(p, '/'); await sicht(p, p.locator('header :is(a,button)', { hasText: /^Woche$/ }).first(), 'Woche'); });
await fall('CL-01-stundenplan-woche', 'ipad', async (p) => { await geh(p, '/stundenplan'); await sicht(p, p.getByRole('button', { name: /^Woche/ }), 'Reiter'); });
await fall('CL-01-planung-woche', 'lap', async (p) => { await geh(p, '/planung?reiter=woche'); await sicht(p, p.getByRole('button', { name: /^▦? ?Woche/ }).first(), 'Reiter'); });
// CL-02 Kalender -> Woche verliert Datum
await fall('CL-02-kalender-21-12', 'lap', async (p) => { await geh(p, '/kalender?tag=2026-12-21'); await sicht(p, p.getByRole('link', { name: /^Woche/ }), 'Woche-Link'); });
await fall('CL-02-woche-danach', 'lap', async (p) => { await geh(p, '/kalender?tag=2026-12-21'); await p.getByRole('link', { name: /^Woche/ }).click(); await p.waitForTimeout(700); await sicht(p, p.getByText(/KW \d+ · [\d.]+ bis/).first(), 'KW'); });
// CL-03 Navigation bei Stunde
await fall('CL-03-stunde-nav', 'lap', async (p) => { await geh(p, '/stundenplan'); await p.locator('a[href^="/stunde/"]').first().click(); await p.waitForTimeout(800); await sicht(p, p.getByRole('link', { name: 'Heute' }).first(), 'Heute'); });
await fall('CL-03-stunde-nav', 'ipad', async (p) => { await geh(p, '/stundenplan'); await p.locator('a[href^="/stunde/"]').first().click(); await p.waitForTimeout(800); await sicht(p, p.getByRole('link', { name: 'Heute' }).first(), 'Heute'); });
// CL-04 Dialoge ohne Escape
await fall('CL-04-leistung-nach-escape', 'lap', async (p) => { await geh(p, '/kurs/f-fos11e'); const l = p.getByRole('button', { name: '+ Leistung' }); await l.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.waitForTimeout(400); await sicht(p, l, 'Auslöser mit Fokus'); });
// CL-05 Wiedervorlage
await fall('CL-05-wiedervorlage-klassenleitung', 'fhd', async (p) => { await geh(p, '/klassenleitung'); await p.locator('.zeile-klick').nth(3).click(); await p.getByRole('button', { name: 'Gesprächsbericht', exact: true }).click(); const dl = p.getByRole('dialog', { name: 'Gesprächsbericht' }); await dl.getByLabel('Wiedervorlage').fill(new Date().toISOString().slice(0, 10)); await dl.getByText('Gespräch speichern').click(); await p.waitForTimeout(600); await geh(p, '/klassenleitung'); await sicht(p, p.locator('button.pille', { hasText: /Fällig/ }), 'Pille'); }, klassenleitungDaten(28, true));
await fall('CL-05-heute-ohne-wiedervorlage', 'fhd', async (p) => { await geh(p, '/klassenleitung'); await p.locator('.zeile-klick').nth(3).click(); await p.getByRole('button', { name: 'Gesprächsbericht', exact: true }).click(); const dl = p.getByRole('dialog', { name: 'Gesprächsbericht' }); await dl.getByLabel('Wiedervorlage').fill(new Date().toISOString().slice(0, 10)); await dl.getByText('Gespräch speichern').click(); await p.waitForTimeout(600); await geh(p, '/'); await sicht(p, p.getByText(/Zu erledigen/i).first(), 'Zu erledigen'); }, klassenleitungDaten(28, true));
// CL-06/18 Kennzahlen und Aufklapper
await fall('CL-06-kennzahlen', 'fhd', async (p) => { await geh(p, '/klassenleitung'); await sicht(p, p.locator('.kennzahl, .kachel').filter({ hasText: /Fehlzeiten-Quote|Klassenbuch/i }), 'Kacheln'); }, klassenleitungDaten(28, true));
await fall('CL-18-anzeigen-stil', 'fhd', async (p) => { await geh(p, '/klassenleitung'); await sicht(p, p.locator('button.link-zeile span'), 'Anzeigen'); }, klassenleitungDaten(28, true));
// CL-07 Hinweis ohne Ursache
await fall('CL-07-hinweis-ohne-ursache', 'fhd', async (p) => { await geh(p, '/klassenleitung'); await sicht(p, p.getByText(/Für die Verteilung und den Zeitvergleich/), 'Hinweis'); }, klassenleitungDaten(28, true, 'doppelt'));
await fall('CL-07-hinweis-ohne-ursache', 'ipad', async (p) => { await geh(p, '/klassenleitung'); await sicht(p, p.getByText(/Für die Verteilung und den Zeitvergleich/), 'Hinweis'); }, klassenleitungDaten(28, true, 'doppelt'));
// CL-08 Länge der Klassenleitungsseite
await fall('CL-08-klassenleitung-ganz', 'ipad', async (p) => { await geh(p, '/klassenleitung'); await p.evaluate(() => scrollTo(0, 99999)); }, klassenleitungDaten(28, true));
await fall('CL-08-klassenleitung-anfang', 'fhd', async (p) => { await geh(p, '/klassenleitung'); }, klassenleitungDaten(28, true));
// CL-09 Zeitstrahl
await fall('CL-09-zeitstrahl', 'fhd', async (p) => { await geh(p, '/planung/f-fos11e'); await sicht(p, '.gantt', 'gantt'); });
await fall('CL-09-zeitstrahl', 'uhd', async (p) => { await geh(p, '/planung/f-fos11e'); await sicht(p, '.gantt', 'gantt'); });
await fall('CL-09-zeitstrahl', 'ipadh', async (p) => { await geh(p, '/planung/f-fos11e'); await sicht(p, '.gantt', 'gantt'); });
// CL-10 Puffer
await fall('CL-10-puffer-zu-wenig', 'fhd', async (p) => { await geh(p, '/planung?reiter=klassen'); await sicht(p, p.locator('span.klein', { hasText: /Puffer|zu wenig/ }), 'Puffer'); });
// CL-11 Breite
await fall('CL-11-heute-4k', 'uhd', async (p) => { await geh(p, '/'); });
await fall('CL-11-klasse-planung-4k', 'uhd', async (p) => { await geh(p, '/planung/f-fos11e'); });
// CL-12 Touch-Ziele
await fall('CL-12-touchziele-heute', 'ipad', async (p) => { await geh(p, '/'); await p.evaluate(() => [...document.querySelectorAll('main a, main button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 30; }).forEach((e) => { e.style.outline = '3px solid #c1121f'; e.style.outlineOffset = '2px'; })); });
await fall('CL-12-touchziele-klassen', 'ipad', async (p) => { await geh(p, '/klassen'); await p.evaluate(() => [...document.querySelectorAll('main a, main button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 30; }).forEach((e) => { e.style.outline = '3px solid #c1121f'; e.style.outlineOffset = '2px'; })); });
// CL-13 Kacheln abgeschnitten
await fall('CL-13-werkzeug-untertitel', 'fhd', async (p) => { await geh(p, '/stunde/f-fos11e?datum=2026-12-16&beginn=08%3A00'); await p.evaluate(() => [...document.querySelectorAll('main *')].filter((e) => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).textOverflow === 'ellipsis').forEach((e) => { e.style.outline = '3px solid #c1121f'; })); });
// CL-14 Tag-Untertitel
await fall('CL-14-tag-pausen', 'fhd', async (p) => { await geh(p, '/stundenplan'); await p.getByRole('button', { name: /^Tag/ }).click(); await p.waitForTimeout(400); await sicht(p, p.getByText('Unterricht und Pausen im Tagesverlauf'), 'Untertitel'); });
// CL-15 Editor Formatliste
await fall('CL-15-formatliste-flach', 'fhd', async (p) => { await geh(p, '/planung?reiter=interaktiv'); await p.locator('main button', { hasText: /^\s*Schätzen\s*$/ }).first().click(); await p.waitForTimeout(500); await sicht(p, p.getByText('+ Weiteres Format hinzufügen').first().locator('xpath=..'), 'Liste'); });
await fall('CL-15-neues-quiz-bearbeiten', 'fhd', async (p) => { await geh(p, '/planung?reiter=interaktiv'); await p.locator('main button', { hasText: /^\s*Neues Quiz\s*$/ }).first().click(); await p.waitForTimeout(600); await sicht(p, p.locator('main h2, main h3').first(), 'Titel'); });
// CL-16 Notiz-Knopf über Inhalt
await fall('CL-16-notiz-ueber-stundenblatt', 'fhd', async (p) => { await geh(p, '/planung?reiter=woche'); await p.locator('button.st').first().click(); await p.waitForTimeout(700); await sicht(p, p.getByRole('button', { name: /Notiz/ }).last(), 'FAB'); });
// CL-17 Weg zu Karten drucken
await fall('CL-17-karten-drucken-verschachtelt', 'fhd', async (p) => { await geh(p, '/planung?reiter=woche'); await p.locator('button.st').first().click(); await p.locator('summary', { hasText: /Methode/ }).first().click(); await p.locator('button.kachel', { hasText: 'Stationenlernen' }).click(); await p.waitForTimeout(400); await sicht(p, p.locator('summary', { hasText: /Details ergänzen/ }), 'Details'); });
// CL-19 Stundenleiste scrollt (iPad hoch)
await fall('CL-19-stunde-aktionen-ipad-hoch', 'ipadh', async (p) => { await geh(p, '/stunde/f-fos11e?datum=2026-12-16&beginn=08%3A00'); await sicht(p, '.aktionen', 'aktionen'); });
await fall('CL-19-stunde-aktionen-ipad-quer', 'ipad', async (p) => { await geh(p, '/stunde/f-fos11e?datum=2026-12-16&beginn=08%3A00'); await sicht(p, '.aktionen', 'aktionen'); });
await fall('CL-11-stundenplan-4k', 'uhd', async (p) => { await geh(p, '/stundenplan'); });
await fall('CL-11-notenbuch-4k', 'uhd', async (p) => { await geh(p, '/kurs/f-fos11e'); });
await b.close(); s.close();
