// Prüft die App-Seite des Schul-Briefkastens (B1, E258): Adresse säubern, Ziel einer neuen Runde, Anmeldekopf.
// Aufruf: npm test
import { adresseNormal, briefkastenVon, mitZiel, BRIEFKASTEN_STANDARD } from '../src/lib/briefkasten.ts';
import { rufen } from '../src/lib/abgleich.ts';
import { readFileSync } from 'node:fs';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

gleich('Ohne https ergänzt, Pfad weg', adresseNormal(' leolivehandshake.osz-lus.de/m/ '), BRIEFKASTEN_STANDARD);
gleich('Port bleibt', adresseNormal('https://brief.example.de:8443/'), 'https://brief.example.de:8443');
gleich('http nur auf diesem Rechner', [adresseNormal('http://brief.example.de'), adresseNormal('http://localhost:8129')], [null, 'http://localhost:8129']);
gleich('Unsinn und Zugangsdaten abgelehnt', [adresseNormal(''), adresseNormal('https://a:b@example.de'), adresseNormal('javascript:alert(1)'), adresseNormal('https://')], [null, null, null, null]);
gleich('Nur mit Adresse und Code', [briefkastenVon({}), briefkastenVon({ briefkasten: { adresse: BRIEFKASTEN_STANDARD, code: '' } })], [undefined, undefined]);
gleich('Ziel ohne Briefkasten', mitZiel({}, 'https://app.example.de'), { basis: 'https://app.example.de' });
gleich('Ziel mit Briefkasten', mitZiel({ briefkasten: { adresse: BRIEFKASTEN_STANDARD, code: 'x' } }, 'https://app.example.de'), { basis: BRIEFKASTEN_STANDARD, bk: true });

// Die vorausgefüllte Adresse muss in der CSP stehen, sonst sperrt der Browser jeden Aufruf
gleich('Standardadresse steht in der CSP', readFileSync(new URL('../svelte.config.js', import.meta.url), 'utf8').includes(`'${BRIEFKASTEN_STANDARD}'`), true);

const gesehen: [string, Record<string, string>][] = [];
globalThis.fetch = (async (u: string, o: any) => { gesehen.push([u, o.headers]); return new Response('{}', { status: 200 }); }) as any;
await rufen('mit/pruefen', { basis: BRIEFKASTEN_STANDARD, schule: 'code', body: {} });
await rufen('mit/pruefen', { token: 't', schule: 'code', body: {} });
gleich('Schulcode als eigener Kopf', [gesehen[0][0], gesehen[0][1].authorization], [BRIEFKASTEN_STANDARD + '/abgleich/mit/pruefen', 'Schule code']);
gleich('Konto-Token geht vor, Schulcode wird dann nicht mitgeschickt', gesehen[1][1].authorization, 'Bearer t');

console.log(`briefkasten-app: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
