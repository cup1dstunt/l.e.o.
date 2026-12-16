import { chromium, server, startMitDaten, klassenleitungDaten } from './lib.mjs';
const { s, basis } = await server(); const b = await chromium.launch();
for (const locale of ['de-DE']) for (const tz of ['Europe/Berlin']) {
  const { p } = await startMitDaten(b, basis, { width: 1366, height: 768 }, klassenleitungDaten(28, true, 'doppelt'), { tz, locale });
  await p.goto(basis + '/klassenleitung'); await p.waitForTimeout(1200);
  const t = await p.locator('main').innerText();
  console.log(locale, tz, '| Hinweis:', /Für die Verteilung/.test(t), '| Verteilung:', /Fehlquote im Halbjahr/.test(t));
}
await b.close(); s.close();
