// Browserabnahme des Leserennen-Baukastens über Interaktiv und die echte Sammlung.
// Aufruf in app/: npm run build && node tests/lesebaukasten.mjs   (Bilder: LEO_BILDER=/pfad, Chromium: LEO_CHROMIUM=/pfad)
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
  await p.locator('input[type=file]').setInputFiles(SICHERUNG);
  await p.locator('input[type=password]').first().fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.locator('input[type=password]').nth(1).fill(PW);
  await p.getByRole('button',{name:/Einspielen und starten/}).click();
  await p.getByRole('button',{name:'Später'}).click({timeout:5000}).catch(() => {});
  await p.goto(BASIS+'/planung?reiter=interaktiv');
  const editor = p.locator('.editor');
  const aufg = n => editor.locator('article.aufgabe[aria-label="Aufgabe '+n+'"]');
  const speichern = knopf(editor,'Speichern').last();
  const ohneUeberlauf = async () => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  const frage = (el,t) => el.getByLabel(/^Aufgabentext/).fill(t);
  const kachel = t => p.locator('article.kachel').filter({hasText:t});

  // ---- Neues Leserennen: leerer Baukasten, Beispiel nur im leeren Entwurf
  await p.getByRole('button',{name: 'Neues Leserennen', exact: true}).click();
  assert.equal(await knopf(editor,'Baukasten').getAttribute('aria-pressed'),'true');
  assert.equal(await speichern.isDisabled(),true);
  await editor.getByLabel('Titel',{exact:true}).fill('Work placement');
  await klick(editor,'Beispiel einfügen (work placement)');
  assert.equal(await editor.locator('article.aufgabe').count(),3);
  assert.equal(await editor.locator('.absatz').count(),4);
  assert.equal(await knopf(editor,'Beispiel einfügen (work placement)').count(),0);
  assert.equal(await speichern.isEnabled(),true);
  assert.match(await editor.locator('#lese-zaehler').innerText(),/Wörter · 4 Absätze/);
  if (BILDER) { for (const w of [1024,1920,2560]) { await p.setViewportSize({width:w,height:w===1024?768:1080}); await p.screenshot({path:path.join(BILDER,'baukasten-'+w+'.png')}); } }
  for (const w of [768,1024,1920,2560,3840]) { await p.setViewportSize({width:w,height:1000}); await ohneUeberlauf(); }
  await p.setViewportSize({width:1440,height:960});

  // ---- eigener Text mit heiklen Zeilenanfängen, alle drei Typen von Hand, Grenzen und Fehler an der Aufgabe
  await editor.getByLabel('Titel',{exact:true}).fill('Lesetest');
  const feld = editor.locator('#lese-text');
  const text = '# Heading Über Äpfel\n\nFirst paragraph.\n- not a bullet for L.E.O.\n= equals sign\n+ plus sign\n\nSecond paragraph.';
  await feld.fill(text);
  assert.equal(await editor.locator('.absatz').count(),3);
  assert.equal(await feld.inputValue(),text);
  // Aufgaben des Beispiels ersetzen: erst alles löschen, dann neu bauen
  for (let i=0;i<3;i++) await klick(aufg(1),'Aufgabe 1 löschen');
  await klick(editor,'Rückgängig');
  assert.equal(await editor.locator('article.aufgabe').count(),1);
  await klick(aufg(1),'Aufgabe 1 löschen');
  assert.equal(await speichern.isDisabled(),true);
  assert.match(await editor.innerText(),/Noch keine Aufgabe/);
  await klick(editor,'+ Auswahl');
  assert.match(await aufg(1).innerText(),/Aufgabentext fehlt/);
  assert.match(await aufg(1).innerText(),/Antwort A fehlt/);
  assert.match(await aufg(1).innerText(),/Eine richtige Antwort markieren/);
  assert.equal(await p.evaluate(() => document.activeElement?.id?.startsWith('lese-frage-')), true);
  await frage(aufg(1),'Which line starts with a "+"?');
  const a = b => aufg(1).getByLabel('Antwort '+b,{exact:true});
  await a('A').fill('- first'); await a('B').fill('+ second'); await a('C').fill('= third');
  await klick(aufg(1),'Antwort B ist richtig');
  await klick(aufg(1),'+ Antwort (3 von 6)');
  await a('D').fill('? fourth');
  await klick(aufg(1),'+ Antwort (4 von 6)'); await klick(aufg(1),'+ Antwort (5 von 6)');
  assert.equal(await knopf(aufg(1),'+ Antwort (6 von 6)').isDisabled(),true);
  await a('E').fill('e'); await a('F').fill('e');
  assert.match(await aufg(1).innerText(),/Antwort F ist gleich wie Antwort E/);
  await klick(aufg(1),'Antwort F entfernen'); await klick(aufg(1),'Antwort E entfernen');
  await klick(editor,'+ Wahr/falsch/nicht im Text');
  await frage(aufg(2),'The text has two paragraphs.');
  assert.match(await aufg(2).innerText(),/Wähle die richtige Lösung/);
  await klick(aufg(2),'nicht im Text'); await klick(aufg(2),'falsch');
  await klick(editor,'+ Wort im Text');
  await frage(aufg(3),'Find a word for "equal".');
  await aufg(3).getByLabel('Lösungsvariante 1').fill('equals');
  for (let i=2;i<=5;i++) { await klick(aufg(3),'+ Variante ('+(i-1)+' von 5)'); await aufg(3).getByLabel('Lösungsvariante '+i).fill('v'+i+'ä'); }
  assert.equal(await knopf(aufg(3),'+ Variante (5 von 5)').isDisabled(),true);
  assert.equal(await speichern.isEnabled(),true);
  // Reihenfolge, Duplikat (unabhängige Arrays), Löschen
  await klick(aufg(3),'Aufgabe 3 nach oben');
  assert.equal(await aufg(2).getByLabel(/^Aufgabentext/).inputValue(),'Find a word for "equal".');
  await klick(aufg(1),'Aufgabe 1 duplizieren');
  await aufg(2).getByLabel('Antwort A',{exact:true}).fill('changed');
  assert.equal(await aufg(1).getByLabel('Antwort A',{exact:true}).inputValue(),'- first');
  await klick(aufg(2),'Aufgabe 2 löschen');
  assert.equal(await editor.locator('article.aufgabe').count(),3);
  // Wechsel Baukasten → Text → Baukasten → Text → Baukasten
  await klick(editor,'Text');
  const quelle = editor.getByRole('textbox',{name:'Lesetext und Aufgaben',exact:true});
  const t1 = await quelle.inputValue();
  assert.match(t1,/^# Lesetest\n# Heading Über Äpfel\n/);
  for (const teil of ['? Which line starts with a "+"?','- - first','+ + second','- = third','- ? fourth','= nicht im Text'.replace('nicht im Text','falsch'),'= equals | v2ä | v3ä | v4ä | v5ä']) assert.ok(t1.includes(teil),teil);
  await klick(editor,'Baukasten'); await klick(editor,'Text');
  assert.equal(await quelle.inputValue(),t1);
  await klick(editor,'Baukasten');
  assert.equal(await editor.locator('article.aufgabe').count(),3);
  assert.equal(await feld.inputValue(),text);
  // fehlerhafter Textimport: Wechsel gestoppt, Eingabe bleibt
  await klick(editor,'Text');
  const kaputt = t1+'\n\n? Ohne Antworten';
  await quelle.fill(kaputt);
  await klick(editor,'Baukasten');
  assert.match(await editor.getByRole('alert').first().innerText(),/Wechsel zu Baukasten nicht möglich/);
  assert.match(await editor.innerText(),/Zeile \d+/);
  assert.equal(await quelle.inputValue(),kaputt);
  assert.equal(await knopf(editor,'Speichern').last().isDisabled(),true);
  await quelle.fill(t1+'\n\n? Zu lang '+'x'.repeat(300)+'\n= a | b | c | d | e | f');
  assert.match(await editor.innerText(),/höchstens 300/);
  assert.match(await editor.innerText(),/Höchstens 5 Lösungsvarianten/);
  await quelle.fill(t1);
  // Wechsel zurück mit nicht darstellbarem Entwurf: im Baukasten bleibt alles stehen
  await klick(editor,'Baukasten');
  await feld.fill('Intro\n?question at start\nmore');
  await klick(editor,'Text');
  assert.match(await editor.getByRole('alert').first().innerText(),/Wechsel zu Text nicht möglich[\s\S]*Zeile 2 beginnt mit „\?“/);
  assert.equal(await knopf(editor,'Baukasten').getAttribute('aria-pressed'),'true');
  assert.equal(await feld.inputValue(),'Intro\n?question at start\nmore');
  assert.equal(await editor.locator('article.aufgabe').count(),3);
  await feld.fill(text);
  // Grenzen im Baukasten: 30 Aufgaben, nie still gekürzt
  for (let i=0;i<27;i++) await klick(editor,'+ Auswahl');
  assert.equal(await editor.locator('article.aufgabe').count(),30);
  assert.equal(await knopf(editor,'+ Auswahl').isDisabled(),true);
  assert.equal(await speichern.isDisabled(),true);
  for (let i=0;i<27;i++) await klick(editor.locator('article.aufgabe').last(),'Aufgabe '+(30-i)+' löschen');
  assert.equal(await editor.locator('article.aufgabe').count(),3);
  await ohneUeberlauf();
  // Speichern, wieder öffnen, Abbrechen verändert das Original nicht
  assert.equal(await speichern.isEnabled(),true);
  await speichern.click();
  await klick(kachel('Lesetest'),'Bearbeiten');
  assert.equal(await knopf(editor,'Baukasten').getAttribute('aria-pressed'),'true');
  assert.equal(await feld.inputValue(),text);
  await klick(editor,'Text'); const gespeichert = await quelle.inputValue(); await klick(editor,'Baukasten');
  await frage(aufg(3),'CHANGED and not saved');
  await knopf(editor,'Abbrechen').last().click();
  await klick(kachel('Lesetest'),'Bearbeiten');
  await klick(editor,'Text'); assert.equal(await quelle.inputValue(),gespeichert); await klick(editor,'Baukasten');
  // altes Leserennen: eine Aufgabe ändern, alles andere bleibt gleich
  await aufg(3).getByLabel(/^Aufgabentext/).fill('The text has exactly three paragraphs.');
  await speichern.click();
  await klick(kachel('Lesetest'),'Bearbeiten');
  await klick(editor,'Text');
  assert.equal(await quelle.inputValue(),gespeichert.replace('The text has two paragraphs.','The text has exactly three paragraphs.'));
  await klick(editor,'Baukasten'); await knopf(editor,'Abbrechen').last().click();

  // ---- Textmodus für Poweruser bleibt: Leserennen direkt im Text bauen, Wechsel in den Baukasten
  await p.getByRole('button',{name: 'Neues Leserennen', exact: true}).click();
  await klick(editor,'Text');
  await quelle.fill('Short text.\n\nMore text.\n\n? Question?\n+ yes\n- no\n\n? Statement.\n= not given\n\n? Word?\n= a | b');
  await klick(editor,'Baukasten');
  assert.equal(await editor.locator('article.aufgabe').count(),3);
  assert.equal(await aufg(3).getByLabel('Lösungsvariante 2').inputValue(),'b');
  assert.equal(await knopf(aufg(2),'nicht im Text').getAttribute('aria-pressed'),'true');
  await knopf(editor,'Abbrechen').last().click();

  // ---- Quiz-Editor unverändert: Baukasten, Studio, Text, KI
  await p.getByRole('button',{name: 'Neues Quiz', exact: true}).click();
  for (const n of ['Studio','Mit KI','Baukasten','Text']) await klick(editor,n);
  assert.equal(await editor.getByRole('textbox',{name:'Fragen',exact:true}).count(),1);
  await knopf(editor,'Abbrechen').first().click();
  assert.deepEqual(fehler,[]);
  console.log('Leserennen-Baukasten: neu mit Beispiel, drei Aufgabentypen, Limits, Fehler an der Aufgabe, Duplikat/Reihenfolge/Löschen, Wechsel zweimal, gestoppter Wechsel, Abbrechen, Ändern einer Aufgabe, Textmodus und Quiz-Editor geprüft.');
} finally { await browser.close(); }
