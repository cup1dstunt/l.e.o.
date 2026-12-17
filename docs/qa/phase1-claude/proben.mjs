// Phase 1 · Claude: Browser-Gegenproben zu Q4-01 bis Q4-16 (Chromium, Emulation, erfundene Daten).
// Voraussetzung: cd app && npm ci && npm run build. Aufruf: node proben.mjs [block ...]  (Blöcke: a b c d e f g, Standard alle)
// Hilfen und Fantasiesicherung kommen aus ../qa4-tests/lib.mjs. Ergebnis: ergebnis.json, Bilder in bilder/.
import { chromium, server, serverMitAbgleich, neuerKontext, ausDatei, verbindeLehrer, GERAETE, PW } from '../qa4-tests/lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const hier = path.dirname(fileURLToPath(import.meta.url));
mkdirSync(path.join(hier, 'bilder'), { recursive: true });
const shot = (p, n) => p.screenshot({ path: path.join(hier, 'bilder', n + '.png') });
const welche = process.argv.slice(2);
const dran = (k) => !welche.length || welche.includes(k);
const erg = [];
const pruefe = (id, bedingung, info = '') => { erg.push({ id, ok: !!bedingung, info }); console.log(bedingung ? 'OK  ' : 'FAIL', id, info); };
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const UHR = '2026-12-17T11:50:00';

// ---------- A: Q4-01/02 frisches Profil, Import erreichbar, Tour überspringbar ----------
if (dran('a')) for (const geraet of ['fhd', 'handy']) {
  const { s, basis } = await server();
  const { p } = await neuerKontext(b, basis, GERAETE[geraet], { uhr: UHR });
  await p.goto(basis + '/'); await p.waitForTimeout(800);
  const pw = p.locator('input[type=password]');
  for (let i = 0; i < await pw.count(); i++) await pw.nth(i).fill(PW);
  await p.getByRole('button', { name: /Festlegen und starten/ }).click(); await p.waitForTimeout(1200);
  const start = process.argv.includes('--papier') ? /Papier und Stift/ : /Noch nichts Festes/;
  await p.getByRole('button', { name: start }).click(); await p.waitForTimeout(400);
  await p.getByRole('button', { name: 'Weiter' }).click(); await p.waitForTimeout(400);
  await p.getByRole('button', { name: /Leer anfangen/ }).click(); await p.waitForTimeout(400);
  await p.getByRole('button', { name: 'Weiter' }).click(); await p.waitForTimeout(400);
  await p.getByRole('button', { name: /Fertig|Los|Starten|Loslegen/ }).last().click(); await p.waitForTimeout(600);
  const tour = await p.locator('.tour').count();
  const spaeter = p.getByRole('button', { name: 'Später' });
  pruefe(`Q4-02 ${geraet}: Tour zeigt „Später“`, tour === 0 || await spaeter.isVisible(), `tour=${tour}`);
  if (tour) { await shot(p, `a-${geraet}-tour`); await spaeter.click(); await p.waitForTimeout(300); }
  pruefe(`Q4-02 ${geraet}: nach „Später“ keine Tour, Klicks gehen durch`, (await p.locator('.tour').count()) === 0);
  pruefe(`Q4-01 ${geraet}: Heute (leer) führt zu Klassen oder Import`, await p.locator('a[href="/import"], a[href="/klassen"]').count() > 0);
  await p.goto(basis + '/'); await p.waitForTimeout(300);
  await p.locator('a[href="/klassen"]').first().click(); await p.waitForTimeout(600);
  pruefe(`Q4-01 ${geraet}: leere Klassenseite verlinkt Import`, await p.locator('main a[href="/import"]').count() > 0);
  await shot(p, `a-${geraet}-klassen-leer`);
  await p.locator('main a[href="/import"]').first().click(); await p.waitForTimeout(900);
  const aus = await p.getByRole('button', { name: 'Einschalten', exact: true }).count();
  await shot(p, `a-${geraet}-import-aus`);
  if (aus) { await p.getByRole('button', { name: 'Einschalten', exact: true }).click(); await p.waitForTimeout(500); }
  pruefe(`Q4-01 ${geraet}: Import einschaltbar, Dateiwahl sichtbar`, await p.getByRole('button', { name: /Datei wählen/ }).isVisible(), `war aus=${aus}`);
  await shot(p, `a-${geraet}-import-an`);
  pruefe(`A ${geraet}: keine Konsolenfehler`, !p.konsole.length, p.konsole.join('|'));
  s.close();
}

// ---------- B: Q4-04/05/15 Live-Stunde ----------
if (dran('b')) for (const geraet of ['fhd', 'tab1024', 'handy']) {
  const { s, basis } = await server();
  const { p } = await neuerKontext(b, basis, GERAETE[geraet], { uhr: UHR });
  await ausDatei(p, basis);
  await p.getByRole('link', { name: 'Live-Stunde öffnen' }).click(); await p.waitForTimeout(1000);
  const da = async () => (await p.locator('main').first().innerText()).match(/\d+ von \d+ da/)?.[0];
  if (geraet !== 'handy') await p.getByRole('button', { name: 'Sitzplan', exact: true }).first().click().catch(() => {});
  await p.waitForTimeout(300);
  const davor = await da();
  const sitzTop = () => p.locator('.sitze').first().evaluate((e) => Math.round(e.getBoundingClientRect().top)).catch(() => null);
  const oben0 = await sitzTop();
  const tippen = async (name) => (geraet === 'handy' || geraet === 'tab1024' ? p.getByText(name).first().tap() : p.getByText(name).first().click());
  await tippen('Kerem Yıldız'); await p.waitForTimeout(300);
  await p.getByRole('button', { name: 'fehlt', exact: true }).click(); await p.waitForTimeout(300);
  await p.getByRole('button', { name: 'Fertig' }).click(); await p.waitForTimeout(400);
  pruefe(`Q4-05 ${geraet}: Anwesenheit sinkt`, (await da()) !== davor, `${davor} → ${await da()}`);
  const oben1 = await sitzTop();
  if (oben0 !== null) pruefe(`Q4-05 ${geraet}: Sitzplan springt nicht (Δ y)`, oben1 === oben0, `${oben0} → ${oben1}`);
  const pille = p.locator('button.zurueck');
  if (oben0 !== null) { pruefe(`Q4-05 ${geraet}: Rückgängig-Pille sichtbar`, await pille.isVisible()); await shot(p, `b-${geraet}-fehlt`); }
  await p.keyboard.press('Control+z'); await p.waitForTimeout(400);
  pruefe(`Q4-05 ${geraet}: Strg+Z nimmt „fehlt“ zurück`, (await da()) === davor, `${await da()}`);
  // Pille statt Strg+Z
  if (oben0 !== null) {
    await tippen('Kerem Yıldız'); await p.getByRole('button', { name: 'fehlt', exact: true }).click(); await p.getByRole('button', { name: 'Fertig' }).click(); await p.waitForTimeout(8000); // Hinweisleiste ist weg
    pruefe(`Q4-05 ${geraet}: Pille bleibt nach der Hinweisleiste`, await pille.isVisible());
    await (geraet === 'fhd' ? pille.click() : pille.tap()); await p.waitForTimeout(300);
    pruefe(`Q4-05 ${geraet}: Pille nimmt zurück`, (await da()) === davor, `${await da()}`);
  }
  // Verspätung: fehlt setzen, zweiter Klick öffnet das Fenster
  await tippen('Fynn Winter'); await p.waitForTimeout(250);
  await p.getByRole('button', { name: /verspätet/ }).click(); await p.waitForTimeout(400);
  const dlg = p.locator('[role=dialog][aria-label=Verspätung]');
  pruefe(`Q4-04 ${geraet}: Fenster hat Abbrechen`, await dlg.getByRole('button', { name: 'Abbrechen' }).count() === 1);
  pruefe(`Q4-04 ${geraet}: Fokus liegt im Fenster`, await dlg.evaluate((e) => e.contains(document.activeElement)));
  await shot(p, `b-${geraet}-verspaetung`);
  const vorEsc = await da();
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  pruefe(`Q4-04 ${geraet}: Escape schließt Fenster`, await dlg.count() === 0);
  const spaetN = await p.evaluate(() => (document.body.innerText.match(/\+\d+′/g) ?? []).length);
  pruefe(`Q4-04 ${geraet}: Escape speichert nichts`, spaetN === 0 && (await da()) === vorEsc, `Verspätungsmarken ${spaetN}`);
  // Abbrechen per Knopf/Tipp
  await p.getByRole('button', { name: /verspätet/ }).click().catch(async () => { await tippen('Fynn Winter'); await p.getByRole('button', { name: /verspätet/ }).click(); });
  await p.waitForTimeout(300);
  if (await dlg.count()) { await (geraet === 'fhd' ? dlg.getByRole('button', { name: 'Abbrechen' }).click() : dlg.getByRole('button', { name: 'Abbrechen' }).tap()); await p.waitForTimeout(300); }
  pruefe(`Q4-04 ${geraet}: Abbrechen-Knopf schließt`, await dlg.count() === 0);
  pruefe(`B ${geraet}: keine Konsolenfehler`, !p.konsole.length, p.konsole.join('|'));
  s.close();
}

// ---------- C: Q4-03 Planung ----------
if (dran('c')) for (const geraet of ['fhd', 'handy']) {
  const { s, basis } = await server();
  const { p } = await neuerKontext(b, basis, GERAETE[geraet], { uhr: UHR });
  await ausDatei(p, basis);
  const u = () => p.url().replace(basis, '');
  const wochenText = async () => (await p.locator('main').innerText()).match(/Woche ab [\d.]+|KW ab [\d.]+/)?.[0];
  await p.goto(basis + '/planung'); await p.waitForTimeout(800);
  const w0 = await wochenText();
  for (let i = 0; i < 3; i++) { await p.getByRole('button', { name: 'Woche danach' }).first().click(); await p.waitForTimeout(250); }
  const w3 = await wochenText();
  pruefe(`Q4-03 ${geraet}: Woche steht in der Adresse`, /woche=2027-01-04/.test(u()), u());
  await p.getByRole('button', { name: /noch nichts geplant/ }).nth(1).click(); await p.waitForTimeout(600);
  pruefe(`Q4-03 ${geraet}: Stundenblatt steht in der Adresse`, /stunde=/.test(u()), u());
  await shot(p, `c-${geraet}-blatt`);
  await p.reload(); await p.waitForTimeout(1500);
  await p.getByRole('button', { name: 'Später' }).click({ timeout: 1500 }).catch(() => {});
  // Nach Neuladen entsperrt? Bei Passwort-Profil fragt L.E.O. neu: Ergebnis festhalten statt raten
  const nachReload = { url: u(), woche: await wochenText().catch(() => null), blatt: await p.getByText(/^Stundenblatt/).count().catch(() => 0) };
  erg.push({ id: `Q4-03 ${geraet}: Neuladen (Info)`, ok: true, info: JSON.stringify(nachReload) }); console.log('INFO Neuladen', JSON.stringify(nachReload));
  if (/planung/.test(nachReload.url) && nachReload.woche) pruefe(`Q4-03 ${geraet}: Neuladen behält Woche`, nachReload.woche === w3, `${w0} → ${nachReload.woche}`);
  // Zurück schließt das Blatt, Woche bleibt; Link zur Klassenplanung und wieder zurück
  await p.goto(basis + '/planung?woche=2027-01-04'); await p.waitForTimeout(800);
  await p.getByRole('button', { name: /noch nichts geplant/ }).nth(1).click(); await p.waitForTimeout(500);
  await p.goBack(); await p.waitForTimeout(500);
  pruefe(`Q4-03 ${geraet}: Zurück schließt Blatt, bleibt in Planung`, /\/planung/.test(u()) && !/stunde=/.test(u()) && await p.getByText(/^Stundenblatt/).count() === 0, u());
  pruefe(`Q4-03 ${geraet}: Woche bleibt nach Zurück`, (await wochenText()) === w3, `${await wochenText()}`);
  await p.getByRole('button', { name: /noch nichts geplant/ }).nth(1).click(); await p.waitForTimeout(500);
  await p.getByRole('link', { name: /^Planung von/ }).click(); await p.waitForTimeout(800);
  await p.goBack(); await p.waitForTimeout(800);
  pruefe(`Q4-03 ${geraet}: Zurück aus Klassenplanung → Blatt und Woche wieder da`, /woche=2027-01-04/.test(u()) && /stunde=/.test(u()), u());
  // Schließen mit Escape, direkter Aufruf ohne Parameter, ungültige Parameter
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  pruefe(`Q4-03 ${geraet}: Escape schließt Blatt`, !/stunde=/.test(u()) || await p.getByText(/^Stundenblatt/).count() === 0, u());
  await p.goto(basis + '/planung'); await p.waitForTimeout(600);
  pruefe(`Q4-03 ${geraet}: Direktaufruf ohne Parameter`, (await wochenText()) === w0, `${await wochenText()}`);
  await p.goto(basis + '/planung?woche=quatsch&stunde=nix~nix'); await p.waitForTimeout(600);
  pruefe(`Q4-03 ${geraet}: ungültige Parameter werden ignoriert`, (await wochenText()) === w0 && await p.getByText(/^Stundenblatt/).count() === 0);
  pruefe(`C ${geraet}: keine Konsolenfehler`, !p.konsole.length, p.konsole.join('|'));
  s.close();
}

// ---------- D: Q4-07/08/16 Galerie mit echtem Abgleich-Dienst ----------
if (dran('d')) {
  const sv = await serverMitAbgleich(); const basis = sv.basis;
  const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: UHR, abgleich: true });
  await ausDatei(p, basis); await verbindeLehrer(p, sv.einladung);
  await p.locator('aside a, nav a').filter({ hasText: 'Heute' }).first().click(); await p.waitForTimeout(500);
  await p.getByRole('link', { name: 'Live-Stunde öffnen' }).click(); await p.waitForTimeout(900);
  await p.getByRole('button', { name: /^Mitmachen/ }).click(); await p.waitForTimeout(400);
  await p.getByText(/Weitere Arten/).click(); await p.waitForTimeout(300);
  await p.locator('.werkfenster').getByRole('button', { name: 'Galerie', exact: true }).click(); await p.waitForTimeout(400);
  pruefe('Q4-07: Schnellstart erklärt „nur Text“ und Weg zu Bildern', await p.locator('[data-test=galerie-hinweis]').isVisible());
  await shot(p, 'd-galerie-hinweis');
  await p.locator('.werkfenster textarea').first().fill('Zeigt euer wichtigstes Ergebnis.');
  await p.getByRole('button', { name: 'Starten und an die Tafel' }).click(); await p.waitForTimeout(2500);
  const code = (await p.locator('.code').first().innerText().catch(() => '')).replace(/\s/g, '');
  pruefe('Q4-08: Code der Runde da', code.length > 3, code);
  const knopf = p.locator('.beamer button', { hasText: 'Galerie jetzt zeigen' });
  pruefe('Q4-08: Tafel zeigt Freigabeknopf, gesperrt ohne Abgabe', await knopf.count() === 1 && await knopf.isDisabled());
  for (const [i, name] of [[0, 'Piotr A.'], [1, 'Esra B.']]) {
    const { p: h } = await neuerKontext(b, basis, GERAETE.handy, { abgleich: true });
    await h.goto(`${basis}/m/#${code}`); await h.waitForTimeout(2500);
    await h.getByText(name).first().click().catch(() => {}); await h.waitForTimeout(1500);
    await h.locator('textarea').first().fill('Ergebnis Gruppe ' + (i + 1));
    await h.waitForTimeout(800);
    await h.getByRole('button', { name: /Abschicken|Senden|Absenden|Schicken/ }).first().click().catch(() => {}); await h.waitForTimeout(1500);
  }
  await p.waitForTimeout(6000);
  const tafelText = (await p.locator('.beamer').innerText()).replace(/\n+/g, ' | ');
  pruefe('Q4-08: Zähler nicht doppelt (eine Zahl vor Freigabe)', (tafelText.match(/Antworten? von|\d+ Antworten?/g) ?? []).length === 0, tafelText.slice(0, 260));
  pruefe('Q4-08: Knopf frei nach Abgaben', await knopf.isEnabled());
  await shot(p, 'd-tafel-vor-freigabe');
  await knopf.click(); await p.waitForTimeout(1200);
  const nach = (await p.locator('.beamer').innerText()).replace(/\n+/g, ' | ');
  pruefe('Q4-08: Freigabe an der Tafel zeigt die Abgaben', /Ergebnis Gruppe 1/.test(nach) && /Ergebnis Gruppe 2/.test(nach) && await knopf.count() === 0, nach.slice(0, 200));
  await shot(p, 'd-tafel-nach-freigabe');
  pruefe('D: keine Konsolenfehler (Lehrkraft)', !p.konsole.length, p.konsole.join('|'));
  await sv.ende();
}

// ---------- E: Q4-09/16 Lückentext und Umfrage im Editor ----------
if (dran('e')) {
  const { s, basis } = await server();
  const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: UHR });
  await ausDatei(p, basis);
  for (const n of [8, 9]) {
    await p.goto(basis + '/planung?reiter=interaktiv'); await p.waitForTimeout(700);
    await p.locator('#neu').getByRole('button', { name: /^Lückentext/ }).click();
    await p.getByPlaceholder('Titel für die Sammlung (optional)').fill('Lücken ' + n);
    await p.locator('textarea').first().fill(Array.from({ length: n }, (_, i) => `Wort${i + 1} ___`).join(' '));
    await p.waitForTimeout(300);
    const zaehler = (await p.getByText(/von 8 Lücken/).innerText()).replace(/\n/g, ' ');
    pruefe(`Q4-09: Zähler bei ${n} Lücken`, zaehler.startsWith(`${n} von 8`), zaehler);
    if (n === 9) {
      await p.getByRole('button', { name: /speichern/i }).first().click(); await p.waitForTimeout(500);
      const warn = await p.locator('[role=alert]').innerText();
      pruefe('Q4-09: konkrete Meldung ganz oben', /1 bis 8 Lücken/.test(warn), warn);
      const y = await p.locator('[role=alert]').evaluate((e) => Math.round(e.getBoundingClientRect().top));
      pruefe('Q4-09: Meldung im sichtbaren Bereich', y >= 0 && y < 900, 'y=' + y);
      await shot(p, 'e-luecken-9');
    }
    await p.getByRole('button', { name: 'Abbrechen' }).click().catch(() => {});
  }
  // 8 Lücken lassen sich speichern (Gegenprobe)
  await p.goto(basis + '/planung?reiter=interaktiv'); await p.waitForTimeout(700);
  await p.locator('#neu').getByRole('button', { name: /^Lückentext/ }).click();
  await p.getByPlaceholder('Titel für die Sammlung (optional)').fill('Lücken 8 ok');
  await p.locator('textarea').first().fill(Array.from({ length: 8 }, (_, i) => `W${i + 1} ___`).join(' '));
  for (let i = 1; i <= 8; i++) await p.locator('label.feld', { hasText: new RegExp('^Lösung ' + i + '$') }).locator('input').fill('l' + i);
  await p.getByRole('button', { name: /speichern/i }).first().click(); await p.waitForTimeout(600);
  pruefe('Q4-09: 8 Lücken speichern weiterhin', (await p.locator('main').innerText()).includes('Lücken 8 ok'));
  // Umfrage: weitere Frage
  await p.goto(basis + '/planung?reiter=interaktiv'); await p.waitForTimeout(700);
  await p.locator('#neu').getByRole('button', { name: /^Umfrage/ }).first().click(); await p.waitForTimeout(400);
  const weitere = p.locator('[data-test=weitere-frage]');
  pruefe('Q4-16: „Weitere Umfragefrage“ im Editor sichtbar', await weitere.isVisible());
  await shot(p, 'e-umfrage-weitere');
  await weitere.click(); await p.waitForTimeout(300);
  pruefe('Q4-16: danach Ablauf mit zwei Schritten', (await p.locator('ol.liste li[data-frage]').count()) === 2);
  pruefe('E: keine Konsolenfehler', !p.konsole.length, p.konsole.join('|'));
  s.close();
}

// ---------- F: Q4-10 Nachschreiben ----------
if (dran('f')) for (const geraet of ['fhd', 'handy']) {
  const { s, basis } = await server();
  const { p } = await neuerKontext(b, basis, GERAETE[geraet], { uhr: UHR });
  await ausDatei(p, basis);
  await p.goto(basis + '/nachschreiben'); await p.waitForTimeout(900);
  pruefe(`Q4-10 ${geraet}: Legende sichtbar`, await p.locator('[data-test=nachschreiben-legende]').count() === 1 || (await p.getByText('Niemand wartet').count()) === 1, 'Legende oder leer');
  const chips = p.locator('.chips .chip');
  const n = await chips.count();
  if (n >= 2) {
    await (geraet === 'fhd' ? chips.nth(0).click() : chips.nth(0).tap()); await (geraet === 'fhd' ? chips.nth(1).click() : chips.nth(1).tap()); await p.waitForTimeout(400);
    const knopf = p.getByRole('button', { name: /Termin festlegen/ });
    await p.waitForTimeout(900); const box = await knopf.boundingBox(); const hoehe = p.viewportSize().height;
    pruefe(`Q4-10 ${geraet}: „Termin festlegen“ im sichtbaren Bereich (y ${Math.round(box?.y ?? -1)}/${hoehe})`, !!box && box.y >= 0 && box.y + box.height <= hoehe);
    await p.waitForTimeout(900); await shot(p, `f-${geraet}-termin`);
  } else erg.push({ id: `Q4-10 ${geraet}: keine offenen Fälle im Fantasieprofil`, ok: true, info: 'n=' + n });
  pruefe(`F ${geraet}: keine Konsolenfehler`, !p.konsole.length, p.konsole.join('|'));
  s.close();
}

// ---------- G: Q4-12/14 Tafel bei Full HD und 4K ----------
if (dran('g')) for (const [name, vp, dsf] of [['fhd100', { width: 1920, height: 1080 }, 1], ['uhd100', { width: 3840, height: 2160 }, 1], ['fhd200', { width: 1920, height: 1080 }, 2]]) {
  const { s, basis } = await server();
  const { p } = await neuerKontext(b, basis, { viewport: vp }, { uhr: UHR, dsf });
  await ausDatei(p, basis);
  await p.getByRole('link', { name: 'Live-Stunde öffnen' }).click(); await p.waitForTimeout(1000);
  await p.getByRole('button', { name: /Tafel/ }).first().click(); await p.waitForTimeout(800);
  await p.locator('.beamer header .umschalter button', { hasText: 'Namen ziehen' }).click().catch(() => {});
  await p.waitForTimeout(500);
  const groesse = await p.evaluate(() => ({ reiter: parseFloat(getComputedStyle(document.querySelector('.beamer header .umschalter button')).fontSize), hoehe: Math.round(document.querySelector('.beamer header .umschalter button').getBoundingClientRect().height), hinweis: parseFloat(getComputedStyle(document.querySelector('.ergebnis .leise') ?? document.body).fontSize), ueberlauf: document.documentElement.scrollWidth > innerWidth + 1 }));
  pruefe(`Q4-12 ${name}: Reiterschrift (${groesse.reiter}px, Höhe ${groesse.hoehe}px), Hinweis ${groesse.hinweis}px, kein Überlauf`, !groesse.ueberlauf && (name !== 'uhd100' || (groesse.reiter >= 26 && groesse.hinweis >= 20)) && groesse.reiter >= 14);
  // Namenrad: drehen, dann liest man alle Namen aufrecht? Lage prüfen: kein Text mit Winkel in (90,270)
  await p.getByRole('button', { name: 'Drehen' }).click().catch(() => {}); await p.waitForTimeout(3600);
  const kopfstand = await p.evaluate(() => [...document.querySelectorAll('svg.rad text')].filter((t) => {
    const r = t.getBoundingClientRect(); const m = t.getScreenCTM(); if (!m) return false;
    const w = Math.atan2(m.b, m.a) * 180 / Math.PI; return Math.abs(w) > 90.5; }).length);
  pruefe(`Q4-14 ${name}: keine Namen auf dem Kopf im Rad`, kopfstand === 0, `kopfstehend=${kopfstand}`);
  await shot(p, `g-${name}`);
  pruefe(`G ${name}: keine Konsolenfehler`, !p.konsole.length, p.konsole.join('|'));
  s.close();
}
writeFileSync(path.join(hier, 'ergebnis.json'), JSON.stringify(erg, null, 1));
const fail = erg.filter((e) => !e.ok);
console.log(`\n${erg.length - fail.length}/${erg.length} ok`, fail.length ? 'FEHLER: ' + fail.map((f) => f.id).join('; ') : '');
await b.close();
process.exit(fail.length ? 1 : 0);
