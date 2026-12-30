// Im laufenden Testcontainer über stdin starten, siehe pruefen.yml.
import assert from 'node:assert/strict';
import { setTimeout as pause } from 'node:timers/promises';

const ausgabe = process.argv[2];
assert.ok(['leo', 'live'].includes(ausgabe));
const live = ausgabe === 'live';
const call = (path, options = {}) => fetch('http://127.0.0.1' + path, { redirect: 'manual', ...options });
let status;
for (let i = 0; i < 30; i++) {
  try {
    const r = await call('/abgleich/status');
    if (r.ok) { status = await r.json(); break; }
  } catch { /* nginx und Dienst starten noch */ }
  await pause(1000);
}
assert.ok(status?.ok, 'Dienst nicht bereit');
assert.equal(status.kontoAnlegen, !live);
assert.equal((await call('/')).status, 200);
const worker = await call('/service-worker.js');
assert.equal(worker.status, 200);
assert.equal((await worker.text()).includes('live-leo-'), live, 'Frontend-Ausgabe');
assert.equal((await call('/iserv-server')).status, live ? 404 : 200);
if (live) {
  assert.ok(status.briefkasten && status.schulcode);
  for (const path of ['/WebUntis/', '/iserv/', '/iserv-caldav/', '/abgleich/datei', '/abgleich/geraete']) {
    assert.equal((await call(path)).status, 404, path);
  }
  for (const name of ['konto', 'anmelden']) {
    assert.equal((await call('/abgleich/' + name, { method: 'POST', body: '{}' })).status, 404, name);
  }
  const pruefen = await call('/abgleich/mit/pruefen', {
    method: 'POST', headers: { authorization: 'Schule ' + process.env.LEO_SCHULCODE, 'content-type': 'application/json' }, body: '{}'
  });
  assert.equal(pruefen.status, 200);
  assert.equal((await pruefen.json()).art, 'schulcode');
}
console.log(ausgabe, 'Containerprüfung bestanden');
