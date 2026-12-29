// Erzeugt je Zustand: Vorher-Bild aus der echten App, statische Nachher-Seite und Nachher-Bild (Desktop und Tablet).
import { starten, app, bild, entwurf, stileSchreiben, DESKTOP, TABLET } from './gemeinsam.mjs';
import { heute } from './heute.mjs';
import { stunde } from './stunde.mjs';
import { methoden } from './methoden.mjs';

const u = await starten();
for (const paar of [...heute, ...stunde, ...methoden].filter((x) => !process.argv[2] || x.name.startsWith(process.argv[2]))) {
  for (const g of [DESKTOP, TABLET]) {
    const a = await app(u, g, paar.zeit);
    await a.gehe(paar.ziel);
    if (paar.vorher) await paar.vorher(a.p, g);
    await bild(a.p, `${paar.name}-${g.name}-vorher`);
    const aufnehmen = await entwurf(u, a.p, paar.name, paar);
    await stileSchreiben(u.basis);
    await aufnehmen(g, `${paar.name}-${g.name}-nachher`);
    await a.ctx.close();
  }
  console.log('fertig', paar.name);
}
await u.ende();
