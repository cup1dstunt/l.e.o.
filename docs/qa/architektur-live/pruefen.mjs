#!/usr/bin/env node
// Prüfskript zur Architekturprüfung L.E.O. / Leo Live (E319).
// Liest zwei fertige Builds (L.E.O. und Leo Live) und vergleicht, was tatsächlich ausgeliefert wird.
// Es wird nichts gebaut und nichts verändert, solange --bauen nicht gesetzt ist.
//
//   node docs/qa/architektur-live/pruefen.mjs --leo app/build --live app/build-live
//   node docs/qa/architektur-live/pruefen.mjs --bauen            (baut beide Ausgaben in ein Temp-Verzeichnis)
//   node docs/qa/architektur-live/pruefen.mjs --streng ...        (Exit 1 bei fehlenden oder zusätzlichen Live-Routen)
//   node docs/qa/architektur-live/pruefen.mjs ... --json bericht.json
//
// Belege kommen aus der erzeugten Routentabelle in _app/immutable/entry/app.*.js, den
// Seitenmodulen unter _app/immutable/nodes/, dem Service-Worker und den Dateigrößen.
// Keine Schlüsse aus Dateinamen allein.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(HIER, '../../..');

function argumente(argv) {
  const a = { bauen: false, streng: false, json: null, leo: null, live: null, quelle: WURZEL };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--bauen') a.bauen = true;
    else if (argv[i] === '--streng') a.streng = true;
    else if (argv[i] === '--json') a.json = argv[++i];
    else if (argv[i] === '--leo') a.leo = argv[++i];
    else if (argv[i] === '--live') a.live = argv[++i];
    else if (argv[i] === '--quelle') a.quelle = path.resolve(argv[++i]);
  }
  return a;
}

// ---------- Bauen (nur mit --bauen) ----------
// Dieselben Zutaten wie im Dockerfile: app, design/tokens.css, docs/testfaelle, docs/QUIZ_MIT_KI.md
function bauen(repo) {
  const ziel = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'leo-arch-'));
  for (const o of ['leo', 'live']) {
    const d = path.join(ziel, o);
    const cwd = path.join(d, 'app');
    fs.mkdirSync(cwd, { recursive: true });
    const ohne = /(node_modules|\.svelte-kit|build|build-live|\.git)$/;
    fs.cpSync(path.join(repo, 'app'), cwd, { recursive: true, filter: (p) => !ohne.test(path.basename(p)) });
    fs.cpSync(path.join(repo, 'design'), path.join(d, 'design'), { recursive: true });
    fs.mkdirSync(path.join(d, 'docs'), { recursive: true });
    fs.cpSync(path.join(repo, 'docs/testfaelle'), path.join(d, 'docs/testfaelle'), { recursive: true });
    fs.copyFileSync(path.join(repo, 'docs/QUIZ_MIT_KI.md'), path.join(d, 'docs/QUIZ_MIT_KI.md'));
    execFileSync('npm', ['ci'], { cwd, stdio: 'inherit' });
    const umgebung = { ...process.env, LEO_EDITION: o === 'live' ? 'live' : '', LEO_AUSGABE: o === 'live' ? 'build-live' : 'build' };
    execFileSync('npx', ['vite', 'build'], { cwd, stdio: 'inherit', env: umgebung });
  }
  return { leo: path.join(ziel, 'leo', 'app', 'build'), live: path.join(ziel, 'live', 'app', 'build-live'), ziel };
}

// ---------- Build lesen ----------
export function liesBuild(buildDir) {
  const entryDir = path.join(buildDir, '_app/immutable/entry');
  const entryDatei = fs.readdirSync(entryDir).find((f) => f.startsWith('app.'));
  const text = fs.readFileSync(path.join(entryDir, entryDatei), 'utf8');

  // Routentabelle: das als `dictionary` exportierte Objektliteral
  const dictVar = text.match(/([A-Za-z_$][\w$]*) as dictionary/)[1];
  const start = text.indexOf(`,${dictVar}=`);
  const oStart = text.indexOf('{', start);
  let tiefe = 0;
  let pos = oStart;
  for (; pos < text.length; pos++) {
    if (text[pos] === '{') tiefe++;
    else if (text[pos] === '}' && --tiefe === 0) break;
  }
  const dict = JSON.parse(text.slice(oStart, pos + 1));

  // Knotenliste und ihre dynamischen Abhängigkeiten (__vite__mapDeps)
  const nodesVar = text.match(/([A-Za-z_$][\w$]*) as nodes/)[1];
  const nodesAb = text.indexOf(`${nodesVar}=[`);
  const rest = text.slice(nodesAb);
  const mfAb = text.indexOf('m.f||(m.f=[');
  const mf = JSON.parse(text.slice(mfAb + 'm.f||(m.f='.length, text.indexOf(']', mfAb) + 1));

  const knoten = [...rest.matchAll(/import\("\.\.\/nodes\/(\d+\.[^"]+)"\),__vite__mapDeps\(\[([0-9,]*)\]/g)]
    .map((m, i) => ({ index: i, datei: m[1], deps: m[2].split(',').filter(Boolean).map((n) => mf[Number(n)]).map((x) => x.replace('../', '')) }));

  const groesse = (rel) => {
    const p = path.join(buildDir, '_app/immutable', rel);
    return fs.existsSync(p) ? fs.statSync(p).size : 0;
  };

  const routen = Object.entries(dict).map(([route, ids]) => {
    const k = knoten[ids[ids.length - 1]];
    return { route, knoten: k ? k.datei : null, knotenBytes: k ? groesse('nodes/' + k.datei) : 0, knotenIds: ids };
  });

  const summe = (liste) => liste.reduce((a, b) => a + b, 0);
  const jsDateien = [];
  const alleDateien = [];
  const sammle = (d, praefix = '') => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) sammle(p, praefix + e.name + '/');
      else alleDateien.push(praefix + e.name);
    }
  };
  sammle(path.join(buildDir, '_app/immutable'));
  for (const f of alleDateien) if (f.endsWith('.js')) jsDateien.push(f);

  const swDatei = path.join(buildDir, 'service-worker.js');
  // Gesamtgröße des ausgelieferten Verzeichnisses (alles, was nginx ausliefert)
  let gesamtBytes = 0;
  let gesamtDateien = 0;
  const zaehle = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) zaehle(p);
      else { gesamtDateien++; gesamtBytes += fs.statSync(p).size; }
    }
  };
  zaehle(buildDir);
  const sw = fs.existsSync(swDatei) ? fs.readFileSync(swDatei, 'utf8') : '';
  const swListe = sw.match(/\[([^\]]*\/_app\/immutable\/[^\]]*)\]/s);
  const swEintraege = swListe ? [...swListe[1].matchAll(/"([^"]+)"/g)].map((m) => m[1].replace(/^.*?\/_app\/immutable\//, '_app/immutable/')) : [];

  return {
    buildDir,
    routen,
    knoten,
    js: { dateien: jsDateien.length, bytes: summe(jsDateien.map((f) => fs.statSync(path.join(buildDir, '_app/immutable', f)).size)) },
    gesamt: { dateien: gesamtDateien, bytes: gesamtBytes },
    serviceWorker: {
      eintraege: swEintraege.length,
      knoten: swEintraege.filter((f) => f.includes('/nodes/')).length,
      css: swEintraege.filter((f) => f.endsWith('.css')).length,
      gesperrteKnoten: [],
      // Offline gespeichert wird, was im Precache steht: hier interessiert, ob ein Seitenmodul
      // einer gesperrten Route darunter ist (Vergleich weiter unten).
      liste: swEintraege,
    },
  };
}

function livePfade(quelle) {
  const text = fs.readFileSync(path.join(quelle, 'src/lib/edition.ts'), 'utf8');
  return JSON.parse(text.match(/LIVE_PFADE = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
}

function startGroesse(b) {
  // Was beim Öffnen von "/" geladen wird: Wurzel-Layout, Fehlerseite und die Seite "/".
  const ids = new Set();
  for (const r of b.routen) if (r.route === '/') for (const id of r.knotenIds) ids.add(id);
  const dateien = new Map();
  for (const id of ids) {
    const k = b.knoten[id];
    if (!k) continue;
    dateien.set('nodes/' + k.datei, k.datei);
    for (const d of k.deps) dateien.set(d, d);
  }
  let bytes = 0;
  for (const f of dateien.keys()) if (f.endsWith('.js')) {
    const p = path.join(b.buildDir, '_app/immutable', f);
    if (fs.existsSync(p)) bytes += fs.statSync(p).size;
  }
  return { dateien: dateien.size, jsBytes: bytes };
}

const A = argumente(process.argv.slice(2));
let leoDir = A.leo;
let liveDir = A.live;
if (A.bauen) {
  const gebaut = bauen(A.quelle);
  leoDir = gebaut.leo;
  liveDir = gebaut.live;
  console.log(`Gebaut in ${gebaut.ziel}`);
}
if (!leoDir || !liveDir) {
  console.error('Aufruf: pruefen.mjs --leo <Build L.E.O.> --live <Build Live> | --bauen');
  process.exit(2);
}

const leo = liesBuild(path.resolve(leoDir));
const live = liesBuild(path.resolve(liveDir));
const pfade = livePfade(path.join(A.quelle, 'app'));
const gesperrt = (route) => !pfade.includes(route);

const bericht = {
  node: process.version,
  quelle: A.quelle,
  leo: { build: leo.buildDir, routen: leo.routen.length, knoten: leo.knoten.length, js: leo.js, gesamt: leo.gesamt, serviceWorker: { eintraege: leo.serviceWorker.eintraege, knoten: leo.serviceWorker.knoten, css: leo.serviceWorker.css } },
  live: { build: live.buildDir, routen: live.routen.length, knoten: live.knoten.length, js: live.js, gesamt: live.gesamt, serviceWorker: { eintraege: live.serviceWorker.eintraege, knoten: live.serviceWorker.knoten, css: live.serviceWorker.css } },
  livePfade: pfade,
  fehlendeLiveRouten: pfade.filter((p) => !live.routen.some((r) => r.route === p)),
  ohneSeitenmodul: live.routen.filter((r) => !r.knotenBytes).map((r) => r.route),
  nurImLiveBuild: live.routen.filter((r) => !leo.routen.some((x) => x.route === r.route)).map((r) => r.route),
  nurImLeoBuild: leo.routen.filter((r) => !live.routen.some((x) => x.route === r.route)).map((r) => r.route),
  gesperrteRoutenImLiveBuild: live.routen.filter((r) => gesperrt(r.route)).map((r) => ({ route: r.route, knoten: r.knoten, bytes: r.knotenBytes, offline: live.serviceWorker.liste.includes('_app/immutable/nodes/' + r.knoten) })),
  zeilen: leo.routen.map((r) => {
    const l = live.routen.find((x) => x.route === r.route);
    return { route: r.route, livePfad: pfade.includes(r.route), leoBytes: r.knotenBytes, liveBytes: l ? l.knotenBytes : null };
  }),
  start: { leo: startGroesse(leo), live: startGroesse(live) },
};

const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`\nNode ${bericht.node} · Quelle ${path.relative(WURZEL, A.quelle) || A.quelle}`);
console.log('\n| Ausgabe | Routen | Knoten | JS-Dateien | JS | gesamt |');
console.log('|---|---|---|---|---|---|');
for (const [name, b] of [['L.E.O.', bericht.leo], ['Leo Live', bericht.live]]) {
  console.log(`| ${name} | ${b.routen} | ${b.knoten} | ${b.js.dateien} | ${kb(b.js.bytes)} | ${kb(b.gesamt.bytes)} |`);
}
console.log(`\nRouten, die nur in einer Ausgabe stehen: L.E.O. ${bericht.nurImLeoBuild.length}, Live ${bericht.nurImLiveBuild.length}`);
console.log(`LIVE_PFADE (${pfade.length}): ${pfade.join(' ')}`);
console.log(`\nGesperrte Routen im Live-Build: ${bericht.gesperrteRoutenImLiveBuild.length} von ${bericht.live.routen}`);
console.log('Routen, die Live laut livePfad() nicht zeigen dürfte, aber im Build stehen:');
for (const r of [...bericht.gesperrteRoutenImLiveBuild].sort((a, b) => b.bytes - a.bytes).slice(0, 8)) {
  console.log(`  ${r.route} · Knoten ${r.knoten} · ${r.bytes} B · im Offline-Cache: ${r.offline ? 'ja' : 'nein'}`);
}
if (bericht.gesperrteRoutenImLiveBuild.length > 8) console.log(`  … ${bericht.gesperrteRoutenImLiveBuild.length - 8} weitere`);
console.log(`\nService Worker: L.E.O. ${bericht.leo.serviceWorker.eintraege} Einträge (${bericht.leo.serviceWorker.knoten} Seitenmodule, ${bericht.leo.serviceWorker.css} CSS), Live ${bericht.live.serviceWorker.eintraege} (${bericht.live.serviceWorker.knoten}, ${bericht.live.serviceWorker.css})`);
console.log(`Startseite "/": L.E.O. ${kb(bericht.start.leo.jsBytes)} JS aus ${bericht.start.leo.dateien} Dateien, Live ${kb(bericht.start.live.jsBytes)} aus ${bericht.start.live.dateien}`);

if (A.json) {
  fs.writeFileSync(A.json, JSON.stringify(bericht, null, 1));
  console.log(`\nBericht geschrieben: ${A.json}`);
}

const fehler = [];
if (bericht.gesperrteRoutenImLiveBuild.length) fehler.push('Zusätzliche Live-Routen: ' + bericht.gesperrteRoutenImLiveBuild.map(r => r.route).join(', '));
if (bericht.fehlendeLiveRouten.length) fehler.push('Fehlende Live-Routen: ' + bericht.fehlendeLiveRouten.join(', '));
if (bericht.ohneSeitenmodul.length) fehler.push('Fehlende Seitenmodule: ' + bericht.ohneSeitenmodul.join(', '));
if (!leo.routen.some(r => r.route === '/klausur/[id]' && r.knotenBytes)) fehler.push('Klausurauswertung fehlt in L.E.O.');
if (fehler.length) {
  console.error(fehler.join('\n'));
  if (A.streng) process.exitCode = 1;
}
