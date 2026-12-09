// Passkey-Anmeldung (E215): Verpacken des Datenschlüssels mit dem PRF-Geheimnis, ohne Browser.
// Aufruf: npm test
import { verpacken, auspacken, b64url, unb64url } from '../src/lib/passkey.ts';
import { einrichten, rohText } from '../src/lib/tresor.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const { roh } = await einrichten('pw', 1000);
const prf = crypto.getRandomValues(new Uint8Array(32));
const salz = crypto.getRandomValues(new Uint8Array(32));
const kennung = b64url(crypto.getRandomValues(new Uint8Array(20)));
const e = await verpacken(roh, prf, kennung, salz, 'iPad, Safari');

gleich('id mit Kennung', e.id, 'passkey-' + kennung);
gleich('Rohschlüssel nicht im Eintrag', JSON.stringify(e).includes(rohText(roh)), false);
gleich('richtiges Geheimnis öffnet', rohText((await auspacken(e, prf))!), rohText(roh));
gleich('falsches Geheimnis öffnet nicht', await auspacken(e, crypto.getRandomValues(new Uint8Array(32))), null);
gleich('umgehängte Kennung öffnet nicht', await auspacken({ ...e, kennung: 'andere' }, prf), null);
gleich('anderes Salz öffnet nicht', await auspacken({ ...e, salz: btoa('x'.repeat(32)) }, prf), null);
gleich('ArrayBuffer geht auch', rohText((await auspacken(e, prf.buffer))!), rohText(roh));
const k = new Uint8Array([0, 251, 255, 62, 63, 1]);
gleich('base64url hin und zurück', [...unb64url(b64url(k))], [...k]);
gleich('base64url ohne +/=', /[+/=]/.test(b64url(k)), false);

console.log(`passkey: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
