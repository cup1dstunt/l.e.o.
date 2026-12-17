// Regressionstests Phase 1 · Hermes: beschädigte Sicherung (D-07) und verschlüsseltes Journal (D-01). Erfundene Daten. Aufruf: npm test
import { dateiOeffnen } from '../src/lib/sicherung.ts';
import { journalVerschluesseln, journalEntschluesseln } from '../src/lib/journal.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// ---------- D-07: beschädigte Sicherung ----------
{
  const kaputt = { format: 'leo-sicherung', v: 2, erstellt: '2026-12-17T08:00:00.000Z', geheim: 'AAAA', iv: 'AAAA' } as any;
  let ergebnis: unknown;
  try { ergebnis = await dateiOeffnen(kaputt, undefined, 'irgendein-passwort'); } catch (e) { ergebnis = `Ausnahme: ${(e as Error).message}`; }
  gleich('D-07 fehlender Tresor wird sauber abgelehnt', ergebnis, null);
}

// ---------- D-01: Journal in sessionStorage nur verschlüsselt und kontogebunden ----------
{
  const kontoA = new Uint8Array(32).fill(7);
  const kontoB = new Uint8Array(32).fill(9);
  const notiz = 'VERTRAULICHE-NOTIZ-2026';
  const inhalt = JSON.stringify({ v: 1, eintraege: [{ art: 'notizen', id: 'n1', pos: 0, json: JSON.stringify({ id: 'n1', text: notiz }) }] });
  const nonce = new Uint8Array(12).fill(3);
  const huelle = journalVerschluesseln(kontoA, inhalt, nonce);
  const huelleB = journalVerschluesseln(kontoA, inhalt, new Uint8Array(12).fill(4));

  gleich('D-01 Journal enthält keinen Klartext', [huelle.includes(notiz), huelle.includes('notizen'), huelle.includes('n1')], [false, false, false]);
  gleich('D-01 Journal öffnet mit demselben Kontoschlüssel', journalEntschluesseln(kontoA, huelle), inhalt);
  gleich('D-01 anderer Kontoschlüssel öffnet nicht', journalEntschluesseln(kontoB, huelle), null);
  gleich('D-01 gleicher Inhalt mit anderer Nonce ist anders', huelle !== huelleB, true);
  gleich('D-01 große Nutzlast über mehrere Blöcke bleibt vollständig', journalEntschluesseln(kontoA, journalVerschluesseln(kontoA, 'x'.repeat(5000) + notiz)), 'x'.repeat(5000) + notiz);

  const j = JSON.parse(huelle);
  const manipuliert = JSON.stringify({ ...j, c: j.c.slice(0, -4) + (j.c.endsWith('AAAA') ? 'BBBB' : 'AAAA') });
  gleich('D-01 veränderter Geheimtext wird abgelehnt', journalEntschluesseln(kontoA, manipuliert), null);
  const falscherMac = JSON.stringify({ ...j, m: j.m.slice(0, -4) + 'AAAA' });
  gleich('D-01 veränderte Prüfsumme wird abgelehnt', journalEntschluesseln(kontoA, falscherMac), null);
  gleich('D-01 kaputte Hülle wird abgelehnt', journalEntschluesseln(kontoA, '{"v":1}'), null);
  gleich('D-01 alter Klartext wird nicht als Journal gelesen', journalEntschluesseln(kontoA, JSON.stringify({ v: 1, eintraege: [] })), null);
}

console.log(`Phase 1 Sicherung: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
