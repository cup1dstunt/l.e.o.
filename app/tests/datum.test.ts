// EF9: „heute“ nach Ortszeit, nicht nach Weltzeit (zwischen 0 und 1 bzw. 2 Uhr galt sonst noch gestern)
process.env.TZ = 'Europe/Berlin';
const { isoDatum } = await import('../src/lib/hilfen.ts');
const { fristIn, abgelaufen } = await import('../src/lib/selbst.ts');
let ok = 0, fehler = 0;
const gleich = (name: string, ist: unknown, soll: unknown) => { if (ist === soll) ok++; else { fehler++; console.error(`FEHLER ${name}: ${ist} statt ${soll}`); } };

const nachMitternacht = new Date('2026-12-08T23:30:00Z'); // in Berlin 9.12., 0:30 Uhr
gleich('heute nach Mitternacht', isoDatum(nachMitternacht), '2026-12-09');
gleich('Frist ab Mitternacht', fristIn(7, nachMitternacht), '2026-12-16');
const sommer = new Date('2026-07-01T22:30:00Z'); // Berlin 2.7., 0:30 Uhr (Sommerzeit)
gleich('Sommerzeit', isoDatum(sommer), '2026-07-02');
gleich('über Zeitumstellung', fristIn(7, new Date('2026-10-20T22:30:00Z')), '2026-10-28');
gleich('abgelaufen vergleicht Tage', abgelaufen('2026-12-08', '2026-12-09'), true);
gleich('am Fristtag nicht abgelaufen', abgelaufen('2026-12-09', '2026-12-09'), false);

// EF10: Abweichung der Geräteuhr aus dem Date-Kopf
const { uhrAbweichung, UHR_GRENZE } = await import('../src/lib/abgleich.ts');
const srv = Date.parse('2026-12-08T10:00:00Z');
gleich('Uhr stimmt', Math.abs(uhrAbweichung(new Date(srv).toUTCString(), srv + 300, srv + 700)!) <= 500, true);
gleich('Uhr 5 Min. vor', uhrAbweichung(new Date(srv).toUTCString(), srv + 300_000, srv + 301_000)! > UHR_GRENZE, true);
gleich('Uhr 5 Min. nach', uhrAbweichung(new Date(srv).toUTCString(), srv - 300_000, srv - 299_000)! < -UHR_GRENZE, true);
gleich('ohne Date-Kopf nichts', uhrAbweichung(null, srv, srv), undefined);
gleich('zu langsame Antwort nichts', uhrAbweichung(new Date(srv).toUTCString(), srv, srv + 20_000), undefined);

console.log(`Datum: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
export {};
