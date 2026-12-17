// U2: Kanban aus zwei Gruppenperspektiven. Lehrkraft (echter Server) legt Projekt mit Gruppen G1/G2 an, teilt je einen Gruppenlink;
// zwei Gruppen-Profile (getrennte Kontexte) arbeiten am Board; Lehrkraft sieht Stand, sichert und beendet; Gruppenseite danach.
import { chromium, serverMitAbgleich, neuerKontext, ausDatei, shot, GERAETE, verbindeLehrer, ERG } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const sv = await serverMitAbgleich(); const basis = sv.basis;
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const log = []; const note = (k, v) => { log.push({ k, ...v }); console.log(k, JSON.stringify(v)); };
const { p } = await neuerKontext(b, basis, GERAETE.fhd, { uhr: '2026-12-17T11:50:00', abgleich: true });
await ausDatei(p, basis); await verbindeLehrer(p, sv.einladung);
await p.goto(basis + '/gruppenarbeit/f-fos11w'); await p.waitForTimeout(1200);
await p.getByRole('button', { name: /Neues Projekt/ }).first().click(); await p.waitForTimeout(500);
await p.getByPlaceholder('z. B. Podcast Nachhaltigkeit').fill('QA4 Podcast Venedig');
await p.getByRole('button', { name: 'Anlegen', exact: true }).click(); await p.waitForTimeout(1200);
await p.getByRole('button', { name: 'Kanban', exact: true }).click(); await p.waitForTimeout(600);
const links = {};
for (const g of ['G1', 'G2']) {
  await p.getByRole('button', { name: new RegExp('^' + g + ' ·') }).click(); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Mit 4 Aufgaben starten' }).click().catch(() => {}); await p.waitForTimeout(500);
  await p.getByRole('button', { name: 'Gruppenlink erstellen' }).click(); await p.waitForTimeout(2500);
  links[g] = await p.$$eval('main input, main a', a => a.map(x => x.value || x.href || '').find(v => v.includes('/m/kanban.html')));
  note('Link ' + g, { ok: !!links[g] });
}
const gruppen = {};
for (const g of ['G1', 'G2']) {
  const { p: h } = await neuerKontext(b, basis, GERAETE.handy, { abgleich: true });
  await h.goto(links[g]); await h.waitForTimeout(2500);
  gruppen[g] = h;
  note('Gruppe ' + g + ' sieht', { text: (await h.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 420) });
  if (g === 'G1') await shot(h, 'u2-kanban-gruppe1-handy-start');
}
// Gruppe 1: Karte verschieben + neue Karte
const h1 = gruppen.G1;
note('G1 Controls', { sel: await h1.locator('select').count(), buttons: (await h1.getByRole('button').allInnerTexts()).map(x => x.replace(/\n/g, ' ')).slice(0, 14) });
await h1.locator('select').first().selectOption({ label: 'In Arbeit' }).catch((e) => note('G1 select', { e: e.message.slice(0, 100) }));
await h1.waitForTimeout(1500);
await shot(h1, 'u2-kanban-gruppe1-handy-nach-verschieben');
note('G1 nach Verschieben', { text: (await h1.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 420) });
// Lehrkraft sieht den Stand (Seite neu laden / warten)
await p.waitForTimeout(8000);
note('Lehrkraft G1 Zähler', { text: (await p.locator('main').first().innerText()).match(/G1[^\n]*\d+\/\d+/)?.[0] });
await p.getByRole('button', { name: /^G1/ }).click(); await p.waitForTimeout(600);
note('Lehrkraft G1', { text: (await p.locator('main').first().innerText()).replace(/\n+/g, ' | ').slice(0, 700) });
await shot(p, 'u2-kanban-lehrkraft-g1');
// G2 sieht keine Karten von G1
note('G2 sieht G1-Karten?', { text: (await gruppen.G2.locator('body').innerText()).includes('Material sammeln') });
// Link beenden / Stand sichern
await p.getByRole('button', { name: /Stand sichern & Link beenden/ }).click().catch((e) => note('Stand sichern', { e: e.message.slice(0, 80) }));
await p.waitForTimeout(2500);
note('Nach Link beenden (Lehrkraft)', { text: (await p.locator('main').first().innerText()).replace(/\n+/g, ' | ').slice(0, 600) });
await shot(p, 'u2-kanban-lehrkraft-nach-beenden');
await gruppen.G1.reload().catch(() => {}); await gruppen.G1.waitForTimeout(2000);
note('G1 Seite nach Beenden', { text: (await gruppen.G1.locator('body').innerText()).replace(/\n+/g, ' | ').slice(0, 300) });
await shot(gruppen.G1, 'u2-kanban-gruppe1-nach-beenden');
writeFileSync(ERG + '/u2-kanban.json', JSON.stringify(log, null, 1));
await b.close(); sv.ende();
