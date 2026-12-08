// EF5: tägliche Kopie der Konten im Abgleich-Dienst (harte Links, alter Stand bleibt, Aufräumen nach N Tagen)
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, renameSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const { tagesKopie } = await import('../abgleich/server.mjs?kopie' as string);
let ok = 0, fehler = 0;
const pruefe = (name: string, b: boolean) => { if (b) ok++; else { fehler++; console.error('FEHLER:', name); } };

const ordner = mkdtempSync(path.join(tmpdir(), 'leo-kopie-'));
const konto = 'a'.repeat(32) + '.json';
mkdirSync(path.join(ordner, 'konten'));
writeFileSync(path.join(ordner, 'konten', konto), '{"stand":1}');
writeFileSync(path.join(ordner, 'konten', 'fremd.txt'), 'x');

pruefe('aus mit 0 Tagen', (await tagesKopie(ordner, new Date('2026-12-08T03:00:00'), 0)) === 0 && !existsSync(path.join(ordner, 'kopien')));
pruefe('ein Konto kopiert', (await tagesKopie(ordner, new Date('2026-12-08T03:00:00'), 14)) === 1);
const k1 = path.join(ordner, 'kopien', '2026-12-08', 'konten', konto);
pruefe('Kopie da', readFileSync(k1, 'utf8') === '{"stand":1}');
pruefe('nur Konten', !existsSync(path.join(ordner, 'kopien', '2026-12-08', 'konten', 'fremd.txt')));
pruefe('am selben Tag nicht nochmal', (await tagesKopie(ordner, new Date('2026-12-08T15:00:00'), 14)) === 0);

// Konto ändert sich wie im Dienst: neue Datei, dann rename
writeFileSync(path.join(ordner, 'konten', konto + '.tmp'), '{"stand":2}');
renameSync(path.join(ordner, 'konten', konto + '.tmp'), path.join(ordner, 'konten', konto));
pruefe('alter Stand bleibt in der Kopie', readFileSync(k1, 'utf8') === '{"stand":1}');
await tagesKopie(ordner, new Date('2026-12-09T03:00:00'), 14);
pruefe('neuer Tag hat neuen Stand', readFileSync(path.join(ordner, 'kopien', '2026-12-09', 'konten', konto), 'utf8') === '{"stand":2}');

await tagesKopie(ordner, new Date('2026-12-23T03:00:00'), 14);
const tage = readdirSync(path.join(ordner, 'kopien')).sort();
pruefe('nach 14 Tagen aufgeräumt', JSON.stringify(tage) === JSON.stringify(['2026-12-23']));

const leer = mkdtempSync(path.join(tmpdir(), 'leo-kopie-leer-'));
pruefe('ohne Konten kein Fehler', (await tagesKopie(leer, new Date('2026-12-08T03:00:00'), 14)) === 0);
rmSync(ordner, { recursive: true, force: true }); rmSync(leer, { recursive: true, force: true });

console.log(`Tageskopie: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
