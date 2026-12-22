// E257: Der Server unterscheidet, woran die Verbindung zu WebUntis scheitert, und fragt höchstens alle 5 Minuten nach.
// Aufruf: npm test
process.env.ABGLEICH_DATEN ??= '/tmp/leo-untisverbindung';
const { untisUrsache, untisPruefen } = await import('../abgleich/server.mjs');

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
gleich('Ursachen', ['ENOTFOUND', 'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'CERT_HAS_EXPIRED', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY', 'X'].map(untisUrsache),
  ['dns', 'abgewiesen', 'abgewiesen', 'zeit', 'zertifikat', 'zertifikat', 'unbekannt']);
let versuche = 0;
const versuch = async () => (++versuche === 1 ? 'abgewiesen' : 'ok');
const t = 1_000_000_000;
gleich('erste Prüfung', await untisPruefen(versuch, t), { ursache: 'abgewiesen' });
gleich('4 Minuten später gemerkt', [await untisPruefen(versuch, t + 4 * 60_000), versuche], [{ ursache: 'abgewiesen' }, 1]);
gleich('nach 5 Minuten neu', [await untisPruefen(versuch, t + 5 * 60_000), versuche], [{ ursache: 'ok' }, 2]);

console.log(`${ok} Prüfungen zur WebUntis-Verbindung bestanden, ${fehler} fehlgeschlagen`);
if (fehler) process.exit(1);
export {};
