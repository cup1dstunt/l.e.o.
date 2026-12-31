// Browserabnahme Leo Live (B4, E263/E264): frischer Start ohne Klassen, eigene Leiste, Schnellstart mit Schul-Briefkasten und
// Handy, Ergebnisse als PDF, Methoden, Zufall und Gruppen, Tafel, Sammlung, Mehr, Handybreite.
// Aufruf: npm run leolive (LEO_BILDER=Ordner für Bilder)
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, statSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build-live');
const PW = 'rundgang-1234';
const CODE = 'schulcode-fuer-den-browsertest-123456';
const BILDER = process.env.LEO_BILDER;
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst npm run leolive ausführen'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const frei = () => new Promise((ja) => { const s = http.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ja(port)); }); });

const bkPort = await frei();
const BK = `http://127.0.0.1:${bkPort}`;
// Die CSP der gebauten App erlaubt nur die Adresse der Schule; für den Test kommt die lokale dazu
const app = http.createServer((q, r) => {
  const datei = path.resolve(BUILD, decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1));
  const quelle = datei.startsWith(BUILD + path.sep) && existsSync(datei) && statSync(datei).isFile() ? datei : path.join(BUILD, 'index.html');
  let inhalt = readFileSync(quelle);
  if (quelle.endsWith('.html')) inhalt = inhalt.toString().replace('connect-src ', `connect-src ${BK} `);
  r.writeHead(q.url.startsWith('/abgleich/') ? 503 : 200, { 'content-type': TYP[path.extname(quelle)] ?? 'application/octet-stream' });
  r.end(inhalt);
});
await new Promise((ja) => app.listen(0, '127.0.0.1', ja));
const APP = `http://127.0.0.1:${app.address().port}`;
// Erfundene Klassenliste für die Auswahl beim Start (E265)
const KLASSEN = path.join(mkdtempSync(path.join(tmpdir(), 'leo-live-')), 'klassen.json');
writeFileSync(KLASSEN, JSON.stringify({ v: 1, stand: '2026-12-14', klassen: [{ name: '2FOS 1', namen: [['Anna', 'Muster'], ['Ben', 'Beispiel']] }] }));
const dienst = spawn(process.execPath, [path.join(hier, '..', 'abgleich', 'server.mjs')], {
  env: { PATH: process.env.PATH, LEO_EDITION: 'live', LEO_SCHULCODE: CODE, LEO_ERLAUBT: APP, LEO_KLASSEN: KLASSEN, ABGLEICH_PORT: String(bkPort) },
  stdio: ['ignore', 'ignore', 'inherit']
});
for (let i = 0; i < 50; i++) { try { if ((await fetch(BK + '/abgleich/status')).ok) break; } catch { await new Promise((ja) => setTimeout(ja, 100)); } }

const browser = await chromium.launch(process.env.LEO_CHROMIUM ? { executablePath: process.env.LEO_CHROMIUM } : {});
try {
  assert.equal((await fetch(BK + '/abgleich/anmelden', { method: 'POST' })).status, 404);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: APP });
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date('2026-12-14T08:05:00') });
  const fehler = [];
  p.on('pageerror', (e) => fehler.push(e.message));
  p.on('console', (m) => { if (/Content Security Policy|CORS/.test(m.text())) fehler.push(m.text()); });
  const bild = async (name, seite = p) => { if (BILDER) await seite.screenshot({ path: path.join(BILDER, name + '.png') }); };
  const geh = (u) => p.evaluate((x) => { const a = document.createElement('a'); a.href = x; document.body.append(a); a.click(); }, u);
  const tafel = p.getByRole('dialog', { name: 'Tafel-Ansicht' });
  const tafelZu = async () => {
    await tafel.getByRole('button', { name: 'Beenden', exact: true }).first().click();
    await p.getByRole('button', { name: /^Zurück/ }).click();
    await tafel.waitFor({ state: 'detached' });
  };

  await p.goto(APP);
  await p.getByRole('img', { name: 'OSZ Wirtschaft und L.E.O. Live' }).waitFor();
  assert.equal(await p.getByText(/Server-Abgleich|USB-Stick/).count(), 0);
  assert.deepEqual(await p.evaluate(async () => (await indexedDB.databases()).map(x => x.name)), ['leo-live']);
  await p.evaluate(async () => {
    localStorage.setItem('leo-fremd', '1');
    sessionStorage.setItem('leo-schluessel', 'privat');
    await new Promise((ok, fail) => {
      const r = indexedDB.open('leo', 42);
      r.onsuccess = () => { r.result.close(); ok(); };
      r.onerror = () => fail(r.error);
    });
  });
  await bild('1-anmelden');
  await p.locator('input[type=password]').first().fill(PW);
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button', { name: 'Festlegen und starten' }).click();
  // Start: keine Einrichtung, kein Notenbuch, keine Suche
  const nav = p.getByRole('navigation', { name: 'Hauptnavigation' });
  await p.getByRole('heading', { name: 'Jetzt starten' }).waitFor();
  assert.equal(await p.title(), 'Leo Live');
  assert.deepEqual(await nav.locator('a:not(.logo)').evaluateAll((l) => l.map((a) => a.querySelector(':scope > span')?.textContent ?? '').filter((t) => ['Start', 'Sammlung', 'Methoden', 'Gruppen', 'Tafel', 'Mehr', 'Heute', 'Klassen', 'Planung', 'Stundenplan', 'Kalender'].includes(t))), ['Start', 'Sammlung', 'Methoden', 'Gruppen', 'Tafel', 'Mehr']);
  assert.equal(await nav.getByRole('button', { name: /Suchen|Sichtschutz/ }).count(), 0);
  await p.keyboard.press('Control+k');
  assert.equal(await p.getByRole('dialog').count(), 0);
  await bild('2-start');
  // Kein Stundenplan als Voraussetzung für spontanen Unterricht.
  const ohneBegleitung = async () => {
    assert.equal(await p.getByRole('region', { name: 'Geöffnete Stunde' }).count(), 0);
    assert.equal(await p.getByRole('button', { name: /Ablauf begleiten|Rückmeldung speichern|Begleitung aus/ }).count(), 0);
    assert.equal(await p.getByRole('dialog').count(), 0);
  };
  await ohneBegleitung();
  // Methoden als allererste Seite im frischen Profil: darf nicht abstürzen, bevor „Jetzt starten“ den Schnellstart angelegt hat
  await nav.getByRole('link', { name: 'Methoden' }).click();
  await p.getByRole('heading', { name: 'Vorbereiten und drucken' }).waitFor({ timeout: 10000 });
  await nav.getByRole('link', { name: 'Start', exact: true }).click();
  // Start ohne Schulcode (E318): Reihenfolge der Kacheln, was ohne Handys geht, Direktweg zum Timer
  const werkzeuge = p.getByRole('navigation', { name: 'Werkzeuge' });
  await werkzeuge.waitFor();
  assert.deepEqual(await werkzeuge.locator('h3').allInnerTexts(), ['Sammlung', 'Entscheidungsgeschichte', 'Schreibtrainer', 'Sprechkarten', 'Methoden', 'Zufall und Gruppen', 'Tafel']);
  assert.equal(await werkzeuge.getByText('Ohne Handys', { exact: true }).count(), 5);
  await p.getByText('Schulcode fehlt', { exact: true }).waitFor();
  for (const [name, reiter] of [['Timer', 'Timer'], ['Aufgabe', 'Aufgabe'], ['PDF', 'PDF'], ['Klausur-Uhr', 'Klausur-Uhr']]) {
    await werkzeuge.getByRole('link', { name, exact: true }).click();
    await tafel.locator('button[aria-pressed=true]', { hasText: reiter }).first().waitFor();
    await tafel.getByRole('button', { name: 'Beenden', exact: true }).first().click();
    await p.locator('.endehg').getByRole('button', { name: /^Start/ }).click();
    await werkzeuge.waitFor();
  }
  // Ohne Runde reicht ein Tipp zum Beenden
  await p.getByRole('button', { name: 'Unterricht beenden' }).click();
  await p.locator('[data-test=beendet]').getByText('Unterricht beendet.').waitFor();
  // Ohne Schulcode steht oben auf „Jetzt starten“, was fehlt
  await geh('/schnellstart');
  await p.locator('[data-test=ohne-briefkasten]').waitFor();
  await geh('/klassen');
  await p.getByRole('heading', { name: 'Nicht Teil von Leo Live' }).waitFor();

  // Mehr: Briefkasten eintragen, keine Module und kein WebUntis
  await geh('/mehr#briefkasten');
  const karte = p.locator('[data-test=briefkasten]');
  await karte.getByLabel('Adresse').fill(BK);
  assert.equal(await p.getByText(/Über meinen Server|Sicherung einspielen/).count(), 0);
  await karte.getByLabel('Schulcode').fill(CODE);
  await karte.getByRole('button', { name: 'Prüfen und speichern' }).click();
  await karte.getByText('Verbunden. Neue Runden').waitFor();
  assert.equal(await p.getByRole('button', { name: /^Module|^WebUntis/ }).count(), 0);
  await karte.getByText('Klassenlisten für den Briefkasten vorbereiten').click();
  await karte.locator('input[type=file]').setInputFiles({ name: 'export.csv', mimeType: 'text/csv', buffer: Buffer.from('Klassen_Klassenbezeichnung;Schueler_Vorname;Schueler_Nachname;Schueler_Geburtsdatum\n2FOS 1;Anna;Muster;01.02.2008\n') });
  const [download] = await Promise.all([p.waitForEvent('download'), karte.getByRole('button', { name: 'klassen.json herunterladen' }).click()]);
  assert.deepEqual(JSON.parse(readFileSync(await download.path(), 'utf8')), { v: 1, stand: '2026-12-14', klassen: [{ name: '2FOS 1', namen: [['Anna', 'Muster']] }] });
  await bild('3-mehr');

  // Schnellstart, Handy, PDF
  await geh('/schnellstart');
  await p.locator('[data-test=klassenwahl]').selectOption('2FOS 1');
  await p.waitForFunction(() => document.querySelector('[data-test=schnell-namen]').value === 'Muster, Anna\nBeispiel, Ben');
  await bild('3b-klassenwahl');
  await p.getByRole('button', { name: 'Umfrage', exact: true }).click();
  await p.getByLabel('Frage', { exact: true }).fill('Wie war die Stunde?');
  await p.getByLabel('Antworten', { exact: true }).fill('gut\nschwierig');
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  await tafel.waitFor();
  await tafelZu();
  await p.getByRole('button', { name: 'Link kopieren' }).click();
  const link = await p.evaluate(() => navigator.clipboard.readText());
  const handy = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  handy.on('pageerror', (e) => fehler.push('Handy: ' + e.message));
  await handy.goto(link);
  await handy.getByRole('heading', { name: 'Leo Live: Wer bist du?' }).waitFor();
  await handy.getByRole('button', { name: /Anna/ }).click();
  await handy.getByRole('button', { name: /gut/ }).click();
  await handy.getByRole('button', { name: 'Abschicken' }).click();
  await p.clock.runFor(5000);
  await p.getByText(/1 Antwort/).first().waitFor({ timeout: 15000 });
  await p.getByRole('button', { name: 'Beenden', exact: true }).click();
  await p.getByRole('heading', { name: 'Ergebnisse' }).waitFor();
  await p.evaluate(() => new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.tagName === 'IFRAME') window.__blatt = n.srcdoc; }).observe(document.body, { childList: true }));
  await p.locator('[data-test=ergebnisse-pdf]').click();
  const blatt = await p.evaluate(() => window.__blatt);
  assert.ok(blatt.includes('Wie war die Stunde?') && blatt.includes('<td>gut</td><td>1</td>'), 'Ergebnis steht auf dem Blatt');
  assert.ok(!blatt.includes('Anna'), 'ohne Namen');
  await bild('4-schnellstart');
  if (BILDER) { const b = await ctx.newPage(); await b.setViewportSize({ width: 800, height: 600 }); await b.setContent(blatt); await b.screenshot({ path: path.join(BILDER, '5-pdf-blatt.png') }); await b.close(); }

  // Methoden: Namen sind noch da, Placemat einteilen und an die Tafel
  await geh('/methoden');
  await p.getByRole('heading', { name: 'Vorbereiten und drucken' }).waitFor();
  await p.locator('[data-test=schnell-namen]').fill('Anna Muster\nBen Beispiel\nCem Can\nDana Dorn\nEli Ernst\nFin Fuchs');
  const methode = p.locator('section.methode');
  await methode.getByRole('button', { name: 'Placemat' }).click();
  assert.equal(await methode.getByRole('button', { name: 'leistungsgemischt' }).count(), 0);
  await methode.getByRole('button', { name: 'Gruppen bilden' }).click();
  await methode.getByText('Anna', { exact: false }).first().waitFor();
  await bild('6-methoden');
  await methode.getByRole('button', { name: 'An die Tafel' }).click();
  await tafel.getByText('Cem', { exact: false }).first().waitFor();
  await tafelZu();

  // Zufall und Gruppen
  await geh('/gruppen');
  await p.getByRole('button', { name: 'Gruppen an der Tafel' }).click();
  await tafel.getByText('Dana', { exact: false }).first().waitFor();
  // Die Namen nutzen den freien Platz, ohne dass die Tafel scrollt (E275)
  await p.waitForFunction(() => +document.querySelector('.beamer .graster').style.getPropertyValue('--gs') > 1.3);
  assert.ok(await p.evaluate(() => { const b = document.querySelector('.beamer'); return b.scrollHeight <= b.clientHeight + 1; }), 'ohne Scrollen');
  await bild('7-gruppen-tafel');
  await tafelZu();

  // Tafel aus der Leiste: mit den Namen, Auswahl danach ohne Notenbuch-Hinweis
  await nav.getByRole('link', { name: 'Tafel' }).click();
  await tafel.getByRole('button', { name: 'Namen ziehen' }).first().waitFor();
  await tafel.getByRole('button', { name: 'Beenden', exact: true }).click();
  await p.getByText('Tafel beendet').waitFor();
  assert.equal(await p.getByText('Notenbuch').count(), 0);
  await p.getByRole('button', { name: /^Start/ }).click();

  // Sammlung ohne Klassenbezug
  await nav.getByRole('link', { name: 'Sammlung' }).click();
  await p.locator('[data-test=jetzt-starten]').waitFor();
  assert.equal(await p.title(), 'Sammlung');
  await p.getByRole('heading', { name: 'Sammlung', level: 1 }).waitFor();
  assert.equal(await p.locator('[data-test=planung-hilfe]').count(), 0, 'keine Anleitung zur Klassenplanung');
  assert.equal(await p.getByText('Verlauf', { exact: true }).count(), 0);
  await bild('8-sammlung');

  // Start mit Briefkasten (E318): Direktwege wählen vor, starten aber nichts
  const ausstart = async () => { await geh('/'); await werkzeuge.waitFor(); };
  await ausstart();
  await p.getByText('Handys eingerichtet').waitFor();
  await ohneBegleitung();
  await p.getByRole('link', { name: 'Quizfrage', exact: true }).click();
  await p.locator('.chip[aria-pressed=true]', { hasText: 'Quizfrage' }).waitFor();
  await ohneBegleitung();
  await ausstart();
  await p.getByRole('link', { name: 'Wortwolke', exact: true }).click();
  await p.locator('.chip[aria-pressed=true]', { hasText: 'Wortwolke' }).waitFor();
  await geh('/planung?reiter=interaktiv');
  await p.locator('button[data-format=ablauf]').click();
  await p.getByRole('button', { name: 'Beispielablauf laden' }).click();
  await p.locator('[data-test=folge-speichern]').click();
  await ausstart();
  await p.getByRole('link', { name: 'The Missing Shipment öffnen' }).click();
  await p.locator('.gewaehlt').getByText('The Missing Shipment').waitFor();
  await ausstart();

  // Unterricht beenden mit Namen und Antwort: aufklappen, abbrechen, PDF, beenden
  await p.getByRole('link', { name: 'Umfrage', exact: true }).click();
  await p.locator('[data-test=schnell-namen]').fill('Anna Muster\nBen Beispiel');
  await p.getByLabel('Frage', { exact: true }).fill('Alles klar?');
  await p.getByLabel('Antworten', { exact: true }).fill('ja\nnein');
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  await tafel.waitFor(); await tafelZu();
  await p.getByRole('button', { name: 'Link kopieren' }).click();
  const link2 = await p.evaluate(() => navigator.clipboard.readText());
  const handy2 = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  handy2.on('pageerror', (e) => fehler.push('Handy: ' + e.message));
  await handy2.goto(link2);
  await handy2.getByRole('button', { name: /Anna/ }).click();
  await handy2.getByRole('button', { name: /ja$/ }).click();
  await handy2.getByRole('button', { name: 'Abschicken' }).click();
  await handy2.getByRole('button', { name: 'Abschicken' }).waitFor({ state: 'detached' });
  await ausstart();
  await p.getByRole('heading', { name: 'Runde läuft' }).waitFor();
  await p.getByRole('button', { name: 'An die Tafel' }).click();
  await tafel.getByText('Alles klar?').first().waitFor(); await tafelZu();
  const ende = p.locator('[data-test=abschluss]');
  await p.getByRole('button', { name: 'Unterricht beenden' }).click();
  await ende.getByRole('button', { name: 'Ergebnisse als PDF' }).waitFor({ timeout: 10000 });
  await bild('10-beenden');
  await ende.getByRole('button', { name: 'Abbrechen' }).click();
  await p.getByRole('heading', { name: 'Runde läuft' }).waitFor();
  await p.getByRole('button', { name: 'Unterricht beenden' }).click();
  await p.evaluate(() => { window.__blatt = undefined; });
  await ende.getByRole('button', { name: 'Ergebnisse als PDF' }).click();
  await p.waitForFunction(() => window.__blatt);
  const blatt2 = await p.evaluate(() => window.__blatt);
  assert.ok(blatt2.includes('Alles klar?') && !blatt2.includes('Anna'), 'PDF ohne Namen');
  await ende.getByRole('button', { name: 'Jetzt beenden' }).click();
  await p.locator('[data-test=beendet]').getByText('Runde, Ergebnisse und eingefügte Namen').waitFor();
  assert.equal(await p.getByText('nicht erreichbar').count(), 0);
  await p.getByRole('heading', { name: 'Jetzt starten' }).waitFor();
  await handy2.reload();
  await handy2.getByText('Code von der Tafel eingeben').waitFor({ timeout: 10000 }); // der Raum ist auch auf dem Server weg
  await geh('/schnellstart');
  assert.equal(await p.locator('[data-test=schnell-namen]').inputValue(), '', 'Namen sind weg');
  assert.equal(await p.getByRole('heading', { name: 'Ergebnisse' }).count(), 0, 'Ergebnisse sind weg');
  await p.keyboard.press('Control+z');
  assert.equal(await p.getByRole('heading', { name: 'Ergebnisse' }).count(), 0, 'auch nicht über Strg+Z');
  await geh('/planung?reiter=interaktiv');
  await p.getByRole('button', { name: 'Meine Sammlung (1)' }).waitFor(); // Sammlung bleibt

  // 4K (E318): Seiten wachsen auf das Doppelte, die Tafel nicht ein zweites Mal
  await p.setViewportSize({ width: 3840, height: 2160 });
  for (const z of ['/', '/schnellstart', '/planung?reiter=interaktiv', '/methoden', '/gruppen', '/sprechkarten', '/geschichte', '/schreibtrainer', '/mehr']) {
    await geh(z);
    await p.waitForFunction((x) => location.pathname + location.search === x && document.querySelector('main h1'), z);
    const m = await p.evaluate(() => ({ leiste: document.querySelector('.rahmen > nav').getBoundingClientRect(), quer: document.documentElement.scrollWidth > innerWidth, h1: document.querySelector('main h1').getBoundingClientRect().height }));
    assert.ok(Math.abs(m.leiste.width - 184) < 1 && Math.abs(m.leiste.height - 2160) < 2, `${z}: Leiste ${m.leiste.width}×${m.leiste.height}`);
    assert.equal(m.quer, false, `${z}: seitliches Scrollen`);
    assert.ok(m.h1 > 45, `${z}: Titel ${m.h1}`);
  }
  await p.setViewportSize({ width: 1440, height: 960 });

  // Handybreite
  await p.setViewportSize({ width: 390, height: 844 });
  await geh('/');
  await p.getByRole('heading', { name: 'Jetzt starten' }).waitFor();
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'kein seitliches Scrollen');
  await bild('9-handy-start');
  assert.deepEqual(fehler, []);

  // E323: Eine importierte Frage darf erst nach der ausdrücklichen Startaktion an die Tafel.
  await p.setViewportSize({ width: 1440, height: 960 });
  const inhalt = { format:'leo-stunde', version:1, thema:'Dateitest', ziel:'', tafel:'', phasen:[], zuordnung:[null],
    aktivitaeten:[{ id:'a1', art:'folge', titel:'Wetter', folien:[{ art:'umfrage', text:'Wie wird das Wetter?', optionen:['Sonne','Regen'] }] }] };
  await p.locator('input[accept=".leo-stunde"]').setInputFiles({name:'Test.leo-stunde', mimeType:'application/octet-stream',buffer:Buffer.from(JSON.stringify(inhalt))});
  await p.locator('dialog[open]').getByRole('button',{name:'Stunde öffnen'}).click();
  await p.getByRole('link',{name:/Wetter/}).click();
  await p.locator('.gewaehlt').getByText('Wetter').waitFor();
  assert.equal(await tafel.count(),0);
  await p.getByRole('button', { name:'anonym', exact:true }).click();
  await p.getByRole('button', { name:'Starten und an die Tafel' }).click();
  await tafel.getByText('Wie wird das Wetter?').first().waitFor();
  await tafelZu();
  await ausstart();
  await p.getByRole('heading', { name:'Runde läuft' }).waitFor();
  assert.ok(await p.getByRole('button',{name:'Stunde öffnen'}).isDisabled());
  await p.getByRole('button',{name:'Unterricht beenden'}).click();
  await ende.getByRole('button',{name:'Jetzt beenden'}).click();
  await p.locator('[data-test=beendet]').waitFor();
  assert.equal(await p.getByText(/Wetter|Dateitest/).count(),0);

  // Briefkasten weg (E318): Am Gerät wird trotzdem alles entfernt, die Meldung sagt es ehrlich
  await p.setViewportSize({ width: 1440, height: 960 });
  await geh('/schnellstart?art=umfrage');
  await p.getByLabel('Frage', { exact: true }).fill('Noch da?');
  await p.getByLabel('Antworten', { exact: true }).fill('ja\nnein');
  await p.getByRole('button', { name: 'anonym', exact: true }).click();
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click();
  await tafel.waitFor(); await tafelZu();
  dienst.kill();
  await ausstart();
  await p.getByRole('button', { name: 'Unterricht beenden' }).click();
  await ende.getByRole('button', { name: 'Jetzt beenden' }).waitFor();
  assert.equal(await ende.getByRole('button', { name: 'Ergebnisse als PDF' }).count(), 0, 'ohne Antworten kein PDF');
  await ende.getByRole('button', { name: 'Jetzt beenden' }).click();
  await p.locator('[data-test=beendet]').getByText('nicht erreichbar').waitFor({ timeout: 15000 });

  // Fremder Rechner (E143): Beenden meldet zusätzlich ab und lässt nichts zurück, immer mit Nachfrage im Aufklapper
  const zweites = await ctx.newPage();
  await zweites.goto(APP);
  await zweites.goto(APP + '/methoden');
  await zweites.locator('input[type=password]').first().fill(PW);
  await zweites.getByRole('button', { name: 'Entsperren' }).click();
  await zweites.locator('[data-test=schnell-namen]').fill('Testname');
  await p.evaluate(() => localStorage.setItem('live:leo-fremd', '1'));
  await p.reload();
  await p.locator('input[type=password], [data-test=abschluss], .livestart').first().waitFor();
  if (await p.locator('input[type=password]').count()) { await p.locator('input[type=password]').first().fill(PW); await p.keyboard.press('Enter'); }
  await ausstart();
  await p.getByRole('button', { name: 'Unterricht beenden' }).click();
  await ende.getByText('wirst du abgemeldet').waitFor();
  await bild('11-beenden-fremd');
  await ende.getByRole('button', { name: 'Jetzt beenden' }).click();
  await p.getByRole('button', { name: 'Festlegen und starten' }).waitFor({ timeout: 15000 });
  for (const seite of [p, zweites]) {
    await seite.getByRole('button', { name: 'Festlegen und starten' }).waitFor();
    assert.equal(await seite.evaluate(() => sessionStorage.getItem('live:leo-schluessel')), null);
    assert.equal(await seite.locator('[data-test=schnell-namen]').count(), 0);
  }
  await zweites.goBack();
  await zweites.getByRole('button', { name: 'Festlegen und starten' }).waitFor();
  await zweites.reload();
  await zweites.getByRole('button', { name: 'Festlegen und starten' }).waitFor();
  assert.deepEqual(await p.evaluate(async () => [
    localStorage.getItem('leo-fremd'), sessionStorage.getItem('leo-schluessel'),
    (await indexedDB.databases()).find(x => x.name === 'leo')?.version
  ]), ['1', 'privat', 42]);
  await zweites.close();
  // Unvollständige Daten sind kein Erststart. Keine neuen Einstellungen oder Schlüssel darüber schreiben.
  const defekt = await browser.newPage({ serviceWorkers: 'block' });
  await defekt.goto(APP + '/icon.svg');
  await defekt.evaluate(() => new Promise((ok, fail) => {
    const r = indexedDB.open('leo-live', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('material', { keyPath: 'id' }).put({ id: 'probe', daten: { titel: 'Test' } });
    r.onsuccess = () => { r.result.close(); ok(); };
    r.onerror = () => fail(r.error);
  }));
  await defekt.goto(APP);
  for (const i of [0, 1]) await defekt.locator('input[type=password]').nth(i).fill(PW);
  await defekt.getByRole('button', { name: 'Festlegen und starten' }).click();
  await defekt.getByText(/Speicher nicht lesbar/).waitFor();
  assert.deepEqual(await defekt.evaluate(async () => {
    const db = await new Promise((ok, fail) => {
      const r = indexedDB.open('leo-live');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => fail(r.error);
    });
    return Promise.all(['material', 'einstellungen', 'tresor'].map(name => new Promise((ok, fail) => {
      const r = db.transaction(name).objectStore(name).getAll();
      r.onsuccess = () => ok(r.result);
      r.onerror = () => fail(r.error);
    })));
  }), [[{ id: 'probe', daten: { titel: 'Test' } }], [], []]);
  await defekt.close();
  // E320: Ein altes Lesezeichen hat kein eigenes Seitenmodul mehr.
  // Auch ohne Netz muss die App-Hülle den Hinweis und den Rückweg anzeigen.
  const offline = await browser.newContext({ serviceWorkers: 'allow' });
  const tab = await offline.newPage();
  await tab.addInitScript(() => { if (!sessionStorage.getItem('cache-test')) { sessionStorage.setItem('cache-test', '1'); void caches.open('leo-privat'); } });
  await tab.goto(APP);
  await tab.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 });
  const cachesAktiv = await tab.evaluate(() => caches.keys());
  assert.ok(cachesAktiv.includes('leo-privat') && cachesAktiv.some(k => k.startsWith('live-leo-')));
  await tab.locator('input[type=password]').first().fill(PW);
  await tab.locator('input[type=password]').nth(1).fill(PW);
  await tab.getByRole('button', { name: 'Festlegen und starten' }).click();
  const start = tab.getByRole('heading', { name: 'Jetzt starten' });
  await start.waitFor();
  await offline.setOffline(true);
  await tab.goto(APP + '/klausur/1');
  await tab.getByRole('heading', { name: 'Nicht Teil von Leo Live' }).waitFor();
  await tab.getByRole('link', { name: 'Zur Startseite', exact: true }).click();
  await start.waitFor();
  await offline.close();
  console.log('Leo-Live-Abnahme ok');
} finally { await browser.close(); dienst.kill(); app.close(); }
