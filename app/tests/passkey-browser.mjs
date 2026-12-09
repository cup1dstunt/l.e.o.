// Passkey-Anmeldung (E215) im echten Browser mit virtuellem Authenticator (Chromium, mit und ohne PRF).
// Aufruf: npm run build && node tests/passkey-browser.mjs
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const BILDER = process.env.LEO_BILDER; // optional: Ordner für Bildschirmfotos
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const p = decodeURIComponent((q.url ?? '/').split('?')[0]);
  let f = path.join(BUILD, p);
  if (!f.startsWith(BUILD) || !existsSync(f) || statSync(f).isDirectory()) {
    if (p.startsWith('/_app/') || p.includes('.')) { r.writeHead(404); return r.end(); }
    f = path.join(BUILD, 'index.html');
  }
  r.writeHead(200, { 'content-type': TYP[path.extname(f)] ?? 'application/octet-stream' });
  r.end(readFileSync(f));
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const BASIS = `http://localhost:${server.address().port}`; // WebAuthn erlaubt keine IP als rpId

let ok = 0, fehler = 0;
const pruefe = (name, wahr) => { if (wahr) ok++; else { fehler++; console.log('FEHLER ' + name); } };
const browser = await chromium.launch();

async function geraet(prf, breite = 1024, hoehe = 768) {
  const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, serviceWorkers: 'block' });
  await ctx.route(/\/(abgleich|WebUntis)\/|openholidaysapi/, (r) => r.fulfill({ status: 503, body: '{}' }));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { fehler++; console.log('Programmfehler ' + e.message); });
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, hasPrf: prf, automaticPresenceSimulation: true } });
  await p.goto(BASIS + '/');
  await p.locator('input[type=password]').nth(0).fill('passkey-test');
  await p.locator('input[type=password]').nth(1).fill('passkey-test');
  await p.getByRole('button', { name: /Festlegen und starten/ }).click();
  await p.waitForTimeout(2000);
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 2000 }).catch(() => {});
  await p.waitForTimeout(500);
  await p.goto(BASIS + '/mehr#schutz');
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 3000 }).catch(() => {});
  await p.waitForTimeout(800);
  return { ctx, p, cdp, authenticatorId };
}
const bild = async (p, name) => { if (BILDER) await p.screenshot({ path: path.join(BILDER, name + '.png') }); };

// 1. Mit PRF: einrichten, sperren, mit Passkey entsperren
{
  const { ctx, p, cdp, authenticatorId } = await geraet(true);
  pruefe('Knopf einrichten sichtbar', await p.getByRole('button', { name: 'Passkey für dieses Gerät einrichten' }).isVisible());
  await bild(p, '1-schutz-vorher');
  await p.getByRole('button', { name: 'Passkey für dieses Gerät einrichten' }).click();
  await p.waitForTimeout(1500);
  pruefe('Passkey gelistet', await p.getByText(/eingerichtet \d/).isVisible());
  await bild(p, '2-schutz-eingerichtet');
  const { credentials } = await cdp.send('WebAuthn.getCredentials', { authenticatorId });
  pruefe('ein Passkey im Authenticator', credentials.length === 1);
  await p.getByRole('button', { name: 'Jetzt sperren' }).click();
  await p.waitForTimeout(800);
  pruefe('Knopf Mit Passkey entsperren', await p.getByRole('button', { name: /Mit Passkey entsperren/ }).isVisible());
  pruefe('Passwortfeld bleibt', await p.locator('.flaeche input[type=password]').isVisible());
  await bild(p, '3-anmelden');
  await p.getByRole('button', { name: /Mit Passkey entsperren/ }).click();
  await p.waitForTimeout(1500);
  pruefe('entsperrt mit Passkey', !(await p.getByRole('button', { name: /Mit Passkey entsperren/ }).isVisible()));
  // Neu laden nach Sperre: Passkey weiter angeboten; Passwort geht auch
  await p.goto(BASIS + '/mehr#schutz'); await p.waitForTimeout(600);
  await p.getByRole('button', { name: 'Jetzt sperren' }).click(); await p.waitForTimeout(500);
  await p.reload(); await p.waitForTimeout(1200);
  pruefe('nach Neuladen Passkey angeboten', await p.getByRole('button', { name: /Mit Passkey entsperren/ }).isVisible());
  await p.locator('input[type=password]').fill('passkey-test');
  await p.getByRole('button', { name: 'Entsperren', exact: true }).click(); await p.waitForTimeout(1500);
  pruefe('Passwort geht weiter', !(await p.locator('.flaeche').isVisible()));
  // Fremder Passkey (anderes PRF-Geheimnis): Authenticator leeren und neuen anlegen geht nicht ohne Eintrag → abgebrochen
  await cdp.send('WebAuthn.clearCredentials', { authenticatorId });
  await p.goto(BASIS + '/mehr#schutz'); await p.waitForTimeout(600);
  await p.getByRole('button', { name: 'Jetzt sperren' }).click(); await p.waitForTimeout(500);
  await p.getByRole('button', { name: /Mit Passkey entsperren/ }).click(); await p.waitForTimeout(2500);
  pruefe('ohne Passkey Fehlermeldung, bleibt gesperrt', await p.locator('.flaeche .warn').isVisible() && await p.locator('.flaeche input[type=password]').isVisible());
  await bild(p, '4-fehler');
  // Entfernen
  await p.locator('input[type=password]').fill('passkey-test');
  await p.getByRole('button', { name: 'Entsperren', exact: true }).click(); await p.waitForTimeout(1500);
  await p.goto(BASIS + '/mehr#schutz'); await p.waitForTimeout(600);
  await p.getByRole('button', { name: 'Entfernen' }).click();
  await p.getByRole('button', { name: 'Wirklich entfernen?' }).click(); await p.waitForTimeout(600);
  pruefe('entfernt, wieder einrichtbar', await p.getByRole('button', { name: 'Passkey für dieses Gerät einrichten' }).isVisible());
  await p.getByRole('button', { name: 'Jetzt sperren' }).click(); await p.waitForTimeout(500);
  pruefe('ohne Passkey kein Knopf', !(await p.getByRole('button', { name: /Mit Passkey entsperren/ }).isVisible()));
  await ctx.close();
}

// 2. Ohne PRF: ehrliche Meldung, nichts gespeichert
{
  const { ctx, p } = await geraet(false, 390, 844);
  await p.getByRole('button', { name: 'Passkey für dieses Gerät einrichten' }).click();
  await p.waitForTimeout(2000);
  pruefe('ohne PRF Meldung', await p.getByText(/PRF fehlt/).isVisible());
  pruefe('ohne PRF nichts eingerichtet', await p.getByRole('button', { name: 'Passkey für dieses Gerät einrichten' }).isVisible());
  await bild(p, '5-ohne-prf-handy');
  await ctx.close();
}

await browser.close();
server.close();
console.log(`passkey-browser: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
