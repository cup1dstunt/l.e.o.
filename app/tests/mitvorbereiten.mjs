// Browserabnahme P29 Stufe 1 (E229): Umfrage unter „Interaktiver Unterricht“ vorbereiten, an eine Stunde hängen (Phase),
// aus dem Stundenblatt neu anlegen, in der Live-Stunde oben unter „Für diese Stunde vorbereitet“ sehen und starten.
// Ohne Abgleich-Dienst: Der Start endet mit dem Hinweis auf die fehlende Verbindung (echter Start: npm run quizspiel-Muster).
import assert from 'node:assert/strict';

import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const hier = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(hier, '..', 'build');
const SICHERUNG = path.join(hier, '..', '..', 'docs', 'testfaelle', 'fantasie-sicherung.json');
const PW = 'rundgang-1234';
const BILDER = process.env.LEO_BILDER;
if (!existsSync(path.join(BUILD, 'index.html'))) { console.error('Erst npm run build ausführen'); process.exit(1); }
if (BILDER) mkdirSync(BILDER, { recursive: true });
const TYP = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const BASIS = 'https://leo.test';
// Der Browser liest den geprüften Build lokal. Die Probe braucht weder Netz noch Abgleich-Dienst.


const browser = await chromium.launch(process.env.LEO_CHROMIUM ? {executablePath:process.env.LEO_CHROMIUM} : {});
try {
  const p = await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'});
  await p.clock.install({ time: new Date('2026-12-14T08:05:00') }); // Montag früh: erste Stunden der Woche
  await p.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== BASIS || url.pathname.startsWith('/abgleich/')) return route.fulfill({status:503,body:'{}'});
    const name = decodeURIComponent(url.pathname).slice(1);
    const file = path.resolve(BUILD, name);
    if (!file.startsWith(BUILD+path.sep) && file !== BUILD) return route.abort();
    const quelle = existsSync(file) && statSync(file).isFile() ? file : path.join(BUILD,'index.html');
    return route.fulfill({contentType:TYP[path.extname(quelle)] ?? 'application/octet-stream',body:readFileSync(quelle)});
  });
  const fehler = [];
  p.on('pageerror', e => fehler.push(e.message));
  const knopf = (el, name) => el.getByRole('button',{name,exact:true});
  const klick = (el, name) => knopf(el,name).click();
  await p.goto(BASIS);
  await p.getByText('Ich habe eine L.E.O.-Datei').click();
  // Einen anonymisierten Endstand aus einer früheren Stunde mit einspielen.
  const daten = JSON.parse(readFileSync(SICHERUNG, 'utf8'));
  const klasse = daten.kurse.find(k => k.id === 'f-fos11w');
  const folien = ['Simple Past', 'Present Perfect'].map(text =>
    ({ art: 'quiz', text, optionen: ['went', 'has gone'], richtig: 0 }));
  const zeit = '2026-12-10T09:00:00Z';
  klasse.lernstoff['2026-12-10'] = { text: 'Tenses', hausaufgabe: '', mitmachen: {
    id: '0123456789abcdef', namen: [], anonym: true, erstellt: zeit, beendet: zeit,
    code: '', token: '', basis: '',
    wettkampf: { art: 'quiz', titel: 'Tenses', folien, ende: true, ab: 1, pos: 1, sek: 20,
      rundeId: 'original', klasse: klasse.klasse, datum: '2026-12-10', top: 5, tempo: false, knapp: false },
    fragen: folien.map((f, i) => ({ ...f, wk: i, nr: i + 1, start: zeit, ende: zeit,
      antworten: [{ wer: 1, platz: -1, wert: i, zeit }] }))
  }};
  await p.locator('input[type=file]').setInputFiles({
    name: 'fantasie.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(daten))
  });
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.getByRole('button',{name:'Später'}).click({timeout:5000}).catch(() => {});
  await p.goto(BASIS+'/planung?reiter=interaktiv');
  const direkt = p.locator('#neu .direkt');
  await direkt.waitFor({ state: 'visible' });
  assert.equal(await direkt.locator('button[data-format]').count(), 33);
  assert.equal(new Set(await direkt.locator('svg path').evaluateAll(paths => paths.map(x => x.getAttribute('d')))).size, 33);
  assert.equal(await direkt.locator('.bereich h3').count(), 6);
  assert.equal(await direkt.locator('.bereich button[data-format]:visible').count(), 32);
  assert.equal(new Set(await direkt.locator('button[data-format]').evaluateAll(bs => bs.map(b => b.dataset.format))).size, 33);
  for (const width of [768,1024,1920,2560,3840]) {
    await p.setViewportSize({width,height:1024});
    const layout = await direkt.evaluate(el => ({
      sichtbar: [...el.querySelectorAll('button[data-format]')].filter(b => b.offsetWidth && b.offsetHeight).length,
      ueberlauf: [el,...el.querySelectorAll('button[data-format]')].some(b => b.scrollWidth > b.clientWidth + 2),
      spalten: getComputedStyle(el.querySelector('.bereiche')).gridTemplateColumns.split(' ').length
    }));
    assert.equal(layout.sichtbar,33, 'Formate bei ' + width);
    assert.equal(layout.ueberlauf,false,'Überlauf bei ' + width);
    if (width >= 2560) assert.equal(layout.spalten,3,'Kategorien bei ' + width);
    if (width === 768) assert.equal(layout.spalten,1);
  }
  await p.setViewportSize({width:1440,height:960});
  const formatSuche = direkt.getByRole('searchbox', { name: 'Format suchen' });
  await formatSuche.fill('PowerPoint');
  await direkt.locator('.treffer[data-format=galerie]').waitFor();
  assert.equal(await direkt.locator('.bereich button[data-format]:visible').count(), 32);
  await formatSuche.press('Enter');
  const fokus = await p.evaluate(() => [document.activeElement?.tagName, document.activeElement?.getAttribute('data-format')]);
  assert.deepEqual(fokus, ['BUTTON','galerie'], JSON.stringify({fokus,fehler}));
  await formatSuche.fill('');
  await direkt.locator('[data-format=ablauf]').click();
  {
    const editor = p.locator('.editor');
    await editor.getByRole('button',{name:'Beispielablauf laden'}).click();
    assert.equal(await editor.locator('[data-frage]').count(),4);
    assert.equal(await editor.getByLabel('Titel',{exact:true}).inputValue(),'The Missing Shipment');
    await editor.locator('[data-test=folge-probe]').click();
    const lauf=p.locator('[data-test=probelauf]');
    for (const [i,label] of ['Punkt im Bild setzen','Übersetzung','Code oder Lösungswort','Apologise for the delay'].entries()) {
      if(i) await lauf.locator('[data-test=probe-weiter]').click();
      await lauf.frameLocator('iframe').getByLabel(label,{exact:true}).waitFor();
    }
    await lauf.getByRole('button',{name:'Schließen',exact:true}).click();
    await editor.getByRole('button',{name:'Abbrechen'}).click();
  }
  for (const art of ['bildpunkt','mindmap','escape','duell']) {
    await direkt.locator('[data-format=' + art + ']').click();
    const editor = p.locator('.editor');
    await editor.getByRole('button',{name:'Beispiel einsetzen'}).click();
    await editor.locator('[data-test=folge-probe]').click();
    const lauf = p.locator('[data-test=probelauf]');
    const handy = lauf.frameLocator('iframe');
    const klick = name => handy.getByRole('button',{name,exact:true}).click();
    let ergebnis;
    if (art==='bildpunkt') {
      await klick('Punkt im Bild setzen');
      await handy.getByRole('button',{name:'Punkt im Bild setzen'}).press('ArrowRight');
      ergebnis='1 Markierung';
    } else if (art==='mindmap') {
      await handy.getByLabel('First impressions').fill('Eye contact');
      ergebnis='Eye contact';
    } else if (art==='escape') {
      for (const code of ['wrong','1300','Street','68']) {
        await handy.getByLabel('Code oder Lösungswort').fill(code);
        await klick('Schloss öffnen');
        if (code==='wrong') await handy.getByText(/Noch verschlossen/).waitFor();
      }
      await handy.getByText('Mission geschafft').waitFor();
      ergebnis='1 Team hat alle Schlösser geöffnet';
    } else {
      for (const person of ['A','B']) {
        if(person==='B') await klick('B startet');
        for (const wort of ['Bill','delivery','discount',person==='A'?'order':'test']) {
          await handy.getByLabel('Übersetzung').fill(wort);
          await klick('Antwort festhalten');
        }
      }
      await handy.getByText('A 4 : 3 B').waitFor();
      ergebnis='1 von 2 richtig';
    }
    await klick('Abschicken');
    await handy.getByText('Angekommen',{exact:true}).waitFor();
    await lauf.locator('[data-test=zeit-ab]').click();
    await lauf.getByText(ergebnis,{exact:true}).first().waitFor();
    await lauf.getByRole('button',{name:'Schließen',exact:true}).click();
    await editor.getByRole('button',{name:'Abbrechen'}).click();
  }
  for (const art of ['tps','interview','peer','werkstatt']) {
    await direkt.locator('[data-format=' + art + ']').click();
    const editor = p.locator('.editor');
    await editor.getByRole('button', {name:'Beispiel einsetzen'}).click();
    await editor.locator('[data-test=folge-probe]').click();
    const lauf = p.locator('[data-test=probelauf]');
    const handy = lauf.frameLocator('iframe');
    const feld = name => handy.getByLabel(name,{exact:true});
    const klick = name => handy.getByRole('button',{name,exact:true}).click();
    const ziel = 'Ergebnis ' + art;
    if (art === 'tps') {
      await feld('Private Notiz (freiwillig)').fill('Nur lokal');
      await klick('Zum Austausch');
      await klick('Zum Ergebnis');
      await feld('Gemeinsames Ergebnis').fill(ziel);
    } else if (art === 'werkstatt') {
      await feld('Entwurf').fill('Nur lokal');
      await klick('Überarbeiten');
      assert.equal(await feld('Endfassung').inputValue(),'Nur lokal');
      await feld('Endfassung').fill(ziel);
      await handy.getByText('Ersten Entwurf ansehen').click();
      await handy.getByText('Nur lokal',{exact:true}).waitFor();
      assert.equal(await feld('Endfassung').inputValue(),ziel);
    } else {
      if (art === 'interview') {
        await feld('A antwortet · 1').fill('Praktikum');
        await feld('A antwortet · 2').fill('Planung');
        await klick('Rollen wechseln');
      }
      const person = art === 'peer' ? 'Feedback' : 'B antwortet';
      await feld(person + ' · 1').fill(ziel);
      await feld(person + ' · 2').fill('Beispiel');
      await klick('Gemeinsam lesen');
      await handy.getByText(ziel,{exact:true}).waitFor();
    }
    await klick('Abschicken');
    await handy.getByText('Angekommen',{exact:true}).waitFor();
    await lauf.locator('[data-test=zeit-ab]').click();
    await lauf.getByText(ziel,{exact:true}).first().waitFor();
    assert.equal(await lauf.getByText('Nur lokal').count(),0);
    await lauf.getByRole('button',{name:'Schließen',exact:true}).click();
    await editor.getByRole('button',{name:'Abbrechen'}).click();
  }
  for (const art of ['mehrfach', 'budget', 'luecken', 'belege', 'fehler', 'argumente', 'karten']) {
    await direkt.locator('[data-format=' + art + ']').click();
    const editor = p.locator('.editor');
    await editor.getByRole('button', { name: 'Beispiel einsetzen' }).click();
    await editor.locator('[data-test=folge-probe]').click();
    const lauf = p.locator('[data-test=probelauf]');
    const handy = lauf.frameLocator('iframe');
    const los = handy.getByRole('button', {name:'Abschicken'});
    await los.waitFor();
    assert.ok(await los.isDisabled());
    if (art === 'belege') {
      await handy.getByRole('button',{name:/Parents can/}).click();
    } else if (art === 'fehler') {
      await handy.getByRole('button',{name:/We has/}).click();
      await handy.getByLabel('Korrektur 2').fill('We have received your order.');
    } else if (art === 'argumente') {
      await handy.getByRole('button',{name:'Pro',exact:true}).click();
      await handy.getByLabel('Argument',{exact:true}).fill('Less traffic');
    } else if (art === 'karten') {
      for (const karte of ['Meet the team','Set up email','Read the handbook']) {
        await handy.getByLabel('Kategorie für ' + karte).selectOption('0');
      }
    } else if (art === 'mehrfach') {
      await handy.getByRole('button', {name:/Dear Ms Green/}).click();
      await handy.getByRole('button', {name:/Yours sincerely/}).click();
    } else if (art === 'budget') {
      const plus = handy.getByRole('button', {name:/Punkt hinzufügen bei Arbeitsweg/});
      for (let i=0; i<5; i++) await plus.click();
      assert.ok(await plus.isDisabled());
    } else {
      await handy.getByLabel('Lücke 1').fill('traveled');
      await handy.getByLabel('Lücke 2').fill('is');
    }
    await los.click();
    await handy.getByText('Angekommen', {exact:true}).waitFor();
    await lauf.locator('[data-test=zeit-ab]').click();
    if (art === 'mehrfach' || art === 'luecken') await lauf.getByText('Ø 2 von 2 Punkten').waitFor();
    if (art === 'belege') await lauf.getByText('Musterbeleg').first().waitFor();
    if (art === 'fehler') await lauf.getByText(/We have received/).first().waitFor();
    if (art === 'argumente') await lauf.getByText('Less traffic').waitFor();
    if (art === 'karten') {
      const treffer = lauf.getByText('First hour · 1', { exact: true });
      await treffer.first().waitFor();
      assert.equal(await treffer.count(), 3);
      assert.equal(await lauf.getByText('Later today · 0', { exact: true }).count(), 3);
    }
    await lauf.getByRole('button', {name:'Schließen', exact:true}).click();
    await editor.getByRole('button', {name:'Abbrechen'}).click();
  }
  await direkt.getByRole('button', { name: /^Neues Leserennen/ }).click();
  await p.getByRole('heading', { name: 'Leserennen bearbeiten' }).waitFor();
  await p.getByLabel('Lesetext und Aufgaben').waitFor();
  await p.getByRole('button', { name: 'Abbrechen', exact: true }).first().click();
  await direkt.getByRole('button', { name: /^Galerie/ }).click();
  await p.getByRole('heading', { name: 'Galerie erstellen' }).waitFor();
  await p.getByLabel('Arbeitsauftrag für die Gruppen').fill('Eure Ergebnisse');
  await p.locator('.editor').getByRole('button', { name: 'Abbrechen' }).click();
  await direkt.getByRole('button', { name: /^Ablauf erstellen/ }).click();
  await p.locator('.editor').getByRole('button', { name: 'Wortwolke', exact: true }).click();
  await p.locator('[data-test=fragetext]').fill('Ein Wort');
  await p.locator('.editor').getByRole('button', { name: 'Abbrechen' }).click();
  await p.getByRole('heading',{name:'Neu vorbereiten'}).waitFor();
  await p.locator('#neu').getByRole('button',{name:/^Umfrage/}).click();
  const ed = p.locator('.editor');
  await ed.getByLabel('Titel').fill('Einstieg Overtourism');
  await ed.locator('[data-test=fragetext]').fill('Wart ihr schon einmal in Venedig?');
  await ed.getByLabel('Antwort 1',{exact:true}).fill('ja');
  await ed.getByLabel('Antwort 2',{exact:true}).fill('nein');
  // zweite Frage: Wortwolke
  if (await ed.locator('[data-test=format-liste]:not([open]) summary').count()) await ed.locator('[data-test=format-liste] summary').click();
  await ed.getByRole('button',{name:'Wortwolke',exact:true}).click();
  await ed.locator('[data-test=fragetext]').fill('Ein Wort zu Overtourism');
  // Fehlerfall: dritte Frage leer lassen, Speichern gesperrt mit Hinweis
  if (await ed.locator('[data-test=format-liste]:not([open]) summary').count()) await ed.locator('[data-test=format-liste] summary').click();
  await ed.getByRole('button',{name:'Meinungslinie',exact:true}).click();
  await ed.locator('[data-test=folge-speichern]').click();
  await ed.getByRole('alert').waitFor();
  await ed.locator('[data-test=fragetext]').fill('Tourismus nützt allen.');
  await ed.getByRole('button',{name:'Frage 3 nach oben'}).click();
  await ed.locator('[data-test=folge-speichern]').click();
  const kachel = p.locator('article.kachel', { hasText: 'Einstieg Overtourism' });
  await kachel.waitFor();
  assert.match(await kachel.innerText(), /Fragenfolge · 3 Fragen/);
  if (BILDER) await p.screenshot({path:path.join(BILDER,'1-interaktiv.png'),fullPage:true});
  // An Stunde hängen: erste der nächsten Stunden
  await kachel.getByRole('button',{name:'An Stunde hängen'}).click();
  const stunde = kachel.locator('.stunden .pille').first();
  const stundeText = await stunde.innerText();
  await stunde.click();
  await kachel.getByText(/geplant /).waitFor();
  console.log('angehängt an', stundeText);
  // Woche: Stunde zeigt ▶ 1, Stundenblatt listet das Element
  await p.getByRole('navigation',{name:'Ansicht'}).getByRole('button',{name:/^Vorbereitung/}).click();
  await p.locator('button.st').first().waitFor();
  const st = p.locator('button.st', { hasText: '▶ 1' }).first();
  await st.click();
  const blatt = p.locator('.blatt');
  await blatt.locator('details.abschnitt', { hasText: 'Mitmachen' }).locator('> summary').click(); // E235: Abschnitte des Stundenblatts sind eingeklappt
  await blatt.locator('.mitliste').getByText('Einstieg Overtourism').waitFor();
  // Neu aus dem Stundenblatt: Wortwolke
  await blatt.getByRole('button',{name:'+ Mitmachen'}).click();
  await p.locator('.mitwahl').getByRole('button',{name:'Wortwolke',exact:true}).click();
  const ed2 = p.locator('.neuhuelle .editor');
  await ed2.locator('[data-test=fragetext]').fill('Was fällt euch zu Massentourismus ein?');
  await ed2.locator('[data-test=folge-speichern]').click();
  const mitAbschnitt = blatt.locator('details.abschnitt', { hasText: 'Mitmachen' });
  if (!(await mitAbschnitt.evaluate((e) => e.open))) await mitAbschnitt.locator('> summary').click(); // klappt nach dem Anlegen wieder zu (E235)
  await blatt.locator('.mitliste').getByText('Was fällt euch zu Massentourismus ein?').waitFor();
  if (BILDER) await p.screenshot({path:path.join(BILDER,'2-stundenblatt.png')});
  // Phase setzen, wenn die Stunde einen Ablauf hat
  const ph = blatt.locator('select.ph').first();
  if (await ph.count()) { const o = await ph.locator('option').nth(1).getAttribute('value'); if (o) await ph.selectOption(o); }
  // Live-Stunde der Klasse: oben „Für diese Stunde vorbereitet“
  const link = await p.locator('a.ganz').getAttribute('href');
  const kursId = link.split('/planung/')[1].split('?')[0];
  await p.waitForTimeout(1500); // Speichern abwarten
  // Innerhalb der App navigieren (ein Neuladen würde den Stand vor dem verzögerten Speichern verwerfen)
  await p.evaluate((u) => { const a = document.createElement('a'); a.href = u; document.body.append(a); a.click(); }, '/stunde/'+kursId);
  const vb = p.locator('.vbgruppe');
  await vb.waitFor({timeout:8000});
  assert.equal(await vb.locator('[data-test=vorbereitet-start]').count(), 2);
  if (BILDER) await p.screenshot({path:path.join(BILDER,'3-live-stunde.png')});
  await vb.locator('[data-test=vorbereitet-start]').first().click();
  // ohne Abgleich-Dienst: Karte Mitmachen offen, Fehlermeldung statt Start
  await p.locator('section.mit').waitFor();
  await p.goto(BASIS+'/planung?reiter=interaktiv');
  await p.locator('details.zu', { hasText: 'Was schon gelaufen ist' }).locator('> summary').click(); // P30: Verlauf ist eingeklappt
  const verlauf = p.locator('details:not(.zu)').filter({ hasText: 'Simple Past' }).first();
  await verlauf.locator('summary').click();
  await klick(verlauf, 'Wiederholungsquiz · Tenses');
  const auswahl = verlauf.getByRole('region', {name:'Wiederholungsquiz'});
  assert.equal(await auswahl.getByLabel(/Present Perfect/).isChecked(), true);
  assert.equal(await auswahl.getByLabel(/Simple Past/).isChecked(), false);
  await auswahl.getByLabel(/An nächste Stunde hängen/).check();
  await klick(auswahl, 'Wiederholungsquiz erstellen (1)');
  const kopie = p.locator('article.kachel', {hasText:'Wiederholung · Tenses'});
  await kopie.getByText(/geplant /).waitFor();
  await auswahl.getByRole('link').click();
  await p.locator('.editor').getByLabel('Titel',{exact:true}).waitFor();
  assert.equal(await p.locator('.editor').getByLabel('Titel',{exact:true}).inputValue(),'Wiederholung · Tenses');
  assert.deepEqual(fehler, []);
  console.log('mitvorbereiten: Vorbereiten, Prüfen, Sortieren, Anhängen, Neu aus dem Stundenblatt, Live-Stunde mit 2 vorbereiteten Elementen geprüft.');
} finally {
  await browser.close();
}
