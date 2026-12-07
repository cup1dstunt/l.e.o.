// L.E.O. 0.8 Stabilität (Zweitprüfung 04.12.2026): T05 Zwischenspeicher erst nach dem Schreiben, T09 Geräte abmelden
// und Geräteliste, T02 schwacher Einladungscode, T03 Uhrabweichung beim Mischen, T04 doppelte Kennungen.
// Echter HTTP-Server in einem Temp-Ordner, kein Browser. Aufruf: npm test
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { entscheiden, kursMischen, rufen } from '../src/lib/abgleich.ts';
import { einrichten, nachweis, schluesselAus, umpacken, verschluesseln } from '../src/lib/tresor.ts';
import { datensatz, kennungenEindeutig, zerlegen } from '../src/lib/ablage.ts';
import { beispielDaten } from '../src/lib/beispiel.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
async function status(f: () => Promise<unknown>): Promise<number> { try { await f(); return 200; } catch (e: any) { return e.status ?? -1; } }
async function starten(einladung: string, kennung: string) {
  const ordner = mkdtempSync(path.join(tmpdir(), 'leo-stabil-'));
  process.env.ABGLEICH_DATEN = ordner;
  process.env.LEO_EINLADUNG = einladung;
  const mod = await import(('../abgleich/server.mjs?' + kennung) as string);
  const server = mod.dienst();
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  return { mod, server, ordner, basis: `http://127.0.0.1:${(server.address() as any).port}` };
}
const R = 1000;

// ---------- T02: Platzhalter oder zu kurzer Einladungscode ----------
{
  const { mod, server, ordner, basis } = await starten('bitte-aendern', 'schwach');
  try {
    gleich('T02 Platzhalter ist schwach', [mod.einladungSchwach('bitte-aendern'), mod.einladungSchwach('Bitte-Aendern')], [true, true]);
    gleich('T02 kurz ist schwach, lang nicht, leer gilt als „nicht eingerichtet“', [mod.einladungSchwach('kurz-123'), mod.einladungSchwach('ein-langer-code-2026'), mod.einladungSchwach('')], [true, false, false]);
    gleich('T02 Status meldet: Konto anlegen aus', (await rufen<any>('status', { basis })).kontoAnlegen, false);
    const { tresor } = await einrichten('pw', R);
    const nw = await nachweis('pw', 'test', R);
    gleich('T02 Konto anlegen mit Platzhalter-Code: 503', await status(() => rufen('konto', { basis, body: { benutzer: 'test', nachweis: nw, tresor, einladung: 'bitte-aendern' } })), 503);
  } finally { server.close(); rmSync(ordner, { recursive: true, force: true }); }
}

// ---------- T05 und T09 ----------
{
  const { server, ordner, basis } = await starten('einladung-stabil-2026', 'stabil');
  try {
    const { tresor, roh } = await einrichten('pw-eins', R);
    const k = await schluesselAus(roh);
    const nw = await nachweis('pw-eins', 'stabil', R);
    const pc = await rufen<any>('konto', { basis, body: { benutzer: 'stabil', nachweis: nw, tresor, einladung: 'einladung-stabil-2026', geraet: 'PC, Firefox' } });
    const ipad = await rufen<any>('anmelden', { basis, body: { benutzer: 'stabil', nachweis: nw, geraet: 'iPad, Safari' } });
    const handy = await rufen<any>('anmelden', { basis, body: { benutzer: 'stabil', nachweis: nw, geraet: 'iPhone, Safari' } });
    const d = beispielDaten();
    const senden = async (i: number, zeit: string) => {
      const s = datensatz(d.schueler[i].id, JSON.stringify(d.schueler[i]), i, new Date(zeit));
      const g = await verschluesseln(k, 'schueler', s);
      return rufen<any>('aenderungen', { basis, token: pc.token, body: { saetze: [{ art: 'schueler', id: g.id, geaendert: g.geaendert, satz: g }] } });
    };
    gleich('T05 erster Satz angenommen', (await senden(0, '2026-12-07T08:00:00.000Z')).stand, 1);

    // Schreiben scheitern lassen: an die Stelle der Kontodatei kommt ein Ordner mit Inhalt, rename schlägt fehl
    const kontoDatei = path.join(ordner, 'konten', readdirSync(path.join(ordner, 'konten')).find((n) => n.endsWith('.json'))!);
    const gerettet = kontoDatei + '.gerettet';
    renameSync(kontoDatei, gerettet);
    mkdirSync(kontoDatei);
    writeFileSync(path.join(kontoDatei, 'blockiert'), 'x');
    gleich('T05 Schreiben scheitert: 500', await status(() => senden(1, '2026-12-07T08:05:00.000Z')), 500);
    const nachFehler = await rufen<any>('aenderungen?seit=0', { basis, token: ipad.token });
    gleich('T05 nach dem Fehler: Server-Stand nicht weiter als die Datei', [nachFehler.stand, nachFehler.saetze.length], [1, 1]);
    gleich('T05 nach dem Fehler: andere Geräte bekommen nichts Ungesichertes', (await rufen<any>('aenderungen?seit=1', { basis, token: handy.token })).saetze.length, 0);

    // Schreiben geht wieder: rev zählt ohne Lücke und ohne Rückfall weiter
    rmSync(kontoDatei, { recursive: true, force: true });
    renameSync(gerettet, kontoDatei);
    const weiter = await senden(1, '2026-12-07T08:05:00.000Z');
    gleich('T05 danach geht es bei 2 weiter', [weiter.angenommen, weiter.stand], [1, 2]);
    gleich('T05 Datei und Arbeitsspeicher gleich', JSON.parse(readFileSync(kontoDatei, 'utf8')).rev, 2);

    // T09 Geräteliste
    const liste = (await rufen<any>('geraete', { basis, token: pc.token })).geraete;
    gleich('T09 drei Geräte, dieses zuerst', [liste.length, liste[0].name, liste[0].dieses], [3, 'PC, Firefox', true]);
    gleich('T09 Liste verrät keine Tokens', JSON.stringify(liste).includes(ipad.token.split('.')[1]), false);
    gleich('T09 eigenes Gerät nicht über die Liste entfernen', await status(() => rufen('geraet/entfernen', { basis, token: pc.token, body: { id: liste[0].id } })), 400);
    const handyEintrag = liste.find((g: any) => g.name === 'iPhone, Safari');
    gleich('T09 Handy entfernen', await status(() => rufen('geraet/entfernen', { basis, token: pc.token, body: { id: handyEintrag.id } })), 200);
    gleich('T09 Handy ist abgemeldet', await status(() => rufen('aenderungen?seit=0', { basis, token: handy.token })), 401);
    gleich('T09 nochmal entfernen: 404', await status(() => rufen('geraet/entfernen', { basis, token: pc.token, body: { id: handyEintrag.id } })), 404);
    gleich('T09 ungültige id: 400', await status(() => rufen('geraet/entfernen', { basis, token: pc.token, body: { id: '../x' } })), 400);

    // T09 Passwortwechsel meldet alle anderen Geräte ab
    const t = (await umpacken(tresor, 'pw-eins', 'pw-zwei'))!;
    const nw2 = await nachweis('pw-zwei', 'stabil', R);
    const pw = await rufen<any>('passwort', { basis, token: pc.token, body: { nachweisAlt: nw, nachweis: nw2, tresor: t } });
    gleich('T09 Passwort geändert, ein anderes Gerät abgemeldet', [pw.tresorRev, pw.abgemeldet], [2, 1]);
    gleich('T09 iPad nach Passwortwechsel abgemeldet', await status(() => rufen('aenderungen?seit=0', { basis, token: ipad.token })), 401);
    gleich('T09 dieses Gerät bleibt angemeldet', await status(() => rufen('aenderungen?seit=0', { basis, token: pc.token })), 200);
    gleich('T09 Liste danach nur noch dieses Gerät', (await rufen<any>('geraete', { basis, token: pc.token })).geraete.length, 1);
    const neu = await rufen<any>('anmelden', { basis, body: { benutzer: 'stabil', nachweis: nw2, geraet: 'iPad, Safari' } });
    gleich('T09 mit neuem Passwort wieder anmelden', typeof neu.token, 'string');
  } finally { server.close(); rmSync(ordner, { recursive: true, force: true }); }
}

// ---------- T03: Uhrabweichung beim Mischen derselben Notenzelle ----------
// Rest-Risiko (bewusst so): Ändern zwei Geräte dieselbe Zelle, gewinnt der neuere Zeitstempel. Geht die Uhr eines
// Geräts nach, verliert seine eigentlich spätere Änderung. Verschiedene Zellen gehen nie verloren.
{
  const basis = beispielDaten().kurse[0];
  const lId = basis.leistungen[0].id;
  const [sA, sB] = basis.schueler;
  const pc = structuredClone(basis); pc.zellen[`${lId}:${sA}`] = { wert: 2 }; // PC, Uhr richtig, 10:00
  const ipad = structuredClone(basis); ipad.zellen[`${lId}:${sA}`] = { wert: 3 }; ipad.zellen[`${lId}:${sB}`] = { wert: 4 }; // iPad, eigentlich 10:05, Uhr 1 h nach → 09:05
  const pcZeit = '2026-12-07T10:00:00.000Z', ipadZeit = '2026-12-07T09:05:00.000Z';
  gleich('T03 beide geändert: mischen', entscheiden('kurse', { geaendert: ipadZeit }, { geaendert: pcZeit }, true), 'mischen');
  const amPc = kursMischen(pc, ipad, ipadZeit > pcZeit, basis);
  const amIpad = kursMischen(ipad, pc, pcZeit > ipadZeit, basis);
  gleich('T03 andere Zelle vom iPad kommt an', amPc.zellen[`${lId}:${sB}`], { wert: 4 });
  gleich('T03 gleiche Zelle: nachgehende Uhr verliert (bekanntes Rest-Risiko)', amPc.zellen[`${lId}:${sA}`], { wert: 2 });
  gleich('T03 beide Geräte landen beim selben Ergebnis', amIpad.zellen, amPc.zellen);
}

// ---------- T09b: Geräte ohne Abgleich nach Frist abmelden (E193) ----------
{
  process.env.ABGLEICH_GERAET_TAGE = '30';
  const { mod, server, ordner, basis } = await starten('einladung-frist-2026', 'frist');
  delete process.env.ABGLEICH_GERAET_TAGE;
  try {
    const TAG = 86_400_000;
    const jetzt = Date.now();
    gleich('T09b Frist aus der Umgebung', mod.GERAET_TAGE, 30);
    gleich('T09b 29 Tage still: bleibt, 31 Tage: abgelaufen', [mod.geraetAbgelaufen({ zuletzt: new Date(jetzt - 29 * TAG).toISOString() }, jetzt), mod.geraetAbgelaufen({ zuletzt: new Date(jetzt - 31 * TAG).toISOString() }, jetzt)], [false, true]);
    gleich('T09b Frist 0 = nie', mod.geraetAbgelaufen({ zuletzt: '2020-01-01T00:00:00.000Z' }, jetzt, 0), false);
    gleich('T09b ohne zuletzt zählt erstellt', mod.geraetAbgelaufen({ erstellt: new Date(jetzt - 40 * TAG).toISOString() }, jetzt), true);
    const { tresor } = await einrichten('pw-frist', R);
    const nw = await nachweis('pw-frist', 'frist', R);
    const pc = await rufen<any>('konto', { basis, body: { benutzer: 'frist', nachweis: nw, tresor, einladung: 'einladung-frist-2026', geraet: 'PC' } });
    await rufen<any>('anmelden', { basis, body: { benutzer: 'frist', nachweis: nw, geraet: 'iPad' } });
    gleich('T09b Geräteliste nennt die Frist', (await rufen<any>('geraete', { basis, token: pc.token })).frist, 30);
    gleich('T09b Aufräumen nach 10 Tagen: nichts', await mod.geraeteAufraeumen(jetzt + 10 * TAG), 0);
    gleich('T09b Aufräumen nach 31 Tagen: beide weg', await mod.geraeteAufraeumen(jetzt + 31 * TAG), 2);
    gleich('T09b danach ist der PC abgemeldet', await status(() => rufen('aenderungen?seit=0', { basis, token: pc.token })), 401);
    const kontoDatei = path.join(ordner, 'konten', readdirSync(path.join(ordner, 'konten')).find((n) => n.endsWith('.json'))!);
    gleich('T09b auch in der Datei', Object.keys(JSON.parse(readFileSync(kontoDatei, 'utf8')).geraete).length, 0);
    const neu = await rufen<any>('anmelden', { basis, body: { benutzer: 'frist', nachweis: nw, geraet: 'PC' } });
    gleich('T09b neu anmelden geht', await status(() => rufen('aenderungen?seit=0', { basis, token: neu.token })), 200);
  } finally { server.close(); rmSync(ordner, { recursive: true, force: true }); }
}

// ---------- T04: doppelte Kennungen ----------
{
  const d = beispielDaten();
  const zweiter = structuredClone(d.notizen[0] ?? { id: 'n1', text: 'a' });
  if (!d.notizen.length) d.notizen.push(structuredClone(zweiter));
  (zweiter as any).text = 'zweite Notiz mit gleicher Kennung';
  d.notizen.push(zweiter as any);
  const vorher = d.notizen.length;
  const r = kennungenEindeutig(d);
  gleich('T04 Doppelgänger gemeldet', r.map((x) => [x.art, x.neu]), [['notizen', `${d.notizen[0].id}~2`]]);
  gleich('T04 beim Zerlegen (Speichern) sind beide Notizen da', zerlegen(d).get('notizen')!.size, vorher);
}

console.log(`abgleichstabil: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
