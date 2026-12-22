// Klassenlisten im Schul-Briefkasten (E265): Datei aus dem Export, Abruf nur mit Schulcode, Ersetzen ohne Neustart.
// Nur erfundene Namen. Aufruf: npm test
import { klassenAus, alsText } from '../src/lib/klassenlisten.ts';
import { namenAusText } from '../src/lib/schnellstart.ts';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const z = (klasse: string, vor: string, nach: string, code = '', ab = '') => ({
  Klassen_Klassenbezeichnung: klasse, Schueler_Vorname: vor, Schueler_Nachname: nach, Schueler_LokalerCode: code,
  Schueler_Freigabe_Zum: ab, Schueler_Geburtsdatum: '01.02.2008', Schueler_Email: 'geheim@example.org'
});
const r = klassenAus([
  z('12B', 'Cem', 'Can', '3'), z('2A', 'Anna Lena', 'von der Heide', '1'), z('2A', 'Anna Lena', 'von der Heide', '1'),
  z('2A', 'Ben', 'Beispiel', '2'), z('2A', 'Weg', 'Gegangen', '4', '31.07.2026'), z('2A', 'Noch', 'Da', '5', '31.07.2027'),
  z('2A', '', '', '6'), z('', 'Ohne', 'Klasse', '7')
], '2026-12-22');
if ('fehler' in r) throw new Error(r.fehler);
gleich('Klassen sortiert', r.datei.klassen.map((k) => k.name), ['2A', '12B']);
gleich('Zählung', [r.anzahl, r.abgegangen, r.ohneName, r.ohneKlasse], [4, 1, 1, 1]);
gleich('Nur Vor- und Nachname', /geheim|2008|"1"/.test(JSON.stringify(r.datei)), false);
gleich('Doppelnamen bleiben beim Einfügen getrennt',
  namenAusText(alsText(r.datei.klassen[0].namen)).map((s) => [s.vorname, s.nachname]).at(-1), ['Anna Lena', 'von der Heide']);
gleich('Fehlende Spalte', klassenAus([{ Vorname: 'A', Nachname: 'B' }], '2026-12-22'), { fehler: 'In der Datei fehlen diese Spalten: Klasse.' });

// Dienst
const ordner = await mkdtemp(path.join(tmpdir(), 'leo-klassen-'));
const datei = path.join(ordner, 'klassen.json');
const CODE = 'schulcode-fuer-den-test-1234567890';
Object.assign(process.env, { LEO_SCHULCODE: CODE, LEO_NUR_BRIEFKASTEN: '1', LEO_KLASSEN: datei, LEO_ERLAUBT: 'https://app.example.de' });
const { dienst } = await import('../abgleich/server.mjs');
const server = dienst();
await new Promise<void>((ja) => server.listen(0, '127.0.0.1', ja));
const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/abgleich/mit/klassen`;
const frage = async (body: unknown, code: string | null = CODE) => {
  const a = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://app.example.de', ...(code ? { authorization: 'Schule ' + code } : {}) }, body: JSON.stringify(body) });
  return [a.status, await a.json(), a.headers.get('access-control-allow-origin')] as const;
};
try {
  gleich('Ohne Datei leer', (await frage({}))[1], { klassen: [] });
  await writeFile(datei, JSON.stringify(r.datei));
  gleich('Ohne Schulcode nichts', (await frage({}, null))[0], 401);
  gleich('Falscher Schulcode', (await frage({ klasse: '2A' }, 'x'.repeat(30)))[0], 401);
  const liste = await frage({});
  gleich('Übersicht ohne Namen, mit CORS', [liste[1], liste[2]], [{ stand: '2026-12-22', klassen: [{ name: '2A', anzahl: 3 }, { name: '12B', anzahl: 1 }] }, 'https://app.example.de']);
  gleich('Eine Klasse', (await frage({ klasse: '12B' }))[1], { namen: [['Cem', 'Can']] });
  gleich('Unbekannte Klasse', (await frage({ klasse: '9Z' }))[0], 404);
  await writeFile(datei, JSON.stringify({ v: 1, stand: '2027-01-05', klassen: [{ name: 'Neu', namen: [['Dana', 'Dorn']] }] }));
  gleich('Ersetzte Datei gilt ohne Neustart', (await frage({}))[1].klassen, [{ name: 'Neu', anzahl: 1 }]);
  await writeFile(datei, 'kaputt');
  const still = console.error; console.error = () => {};
  gleich('Kaputte Datei meldet Fehler', (await frage({}))[0], 500);
  console.error = still;
} finally {
  server.close();
  await rm(ordner, { recursive: true, force: true });
}

console.log(`klassenlisten: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
