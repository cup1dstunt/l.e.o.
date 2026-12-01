// Prüft Mitmachen (Interaktiv Stufe 1, E173) ohne Browser: Eingabe, Auswertung, Wortfilter, Namen nach „Beenden“
// und die Wege im Abgleich-Dienst mit echter Verschlüsselung (Schülerseite → Server → Lehrkraft).
// Aufruf: npm test
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { frageAus, frageOeffentlich, wertSaeubern, antwortEinsortieren, auswerten, kurzErgebnis, grob, sichtbar, namenEntfernen, vorlageMerken, namensliste, codeZeigen, mitLink, mitAdresse } from '../src/lib/mitmachen.ts';
import { neueRundenId, neuerToken, linkHash, schluesselpaar, antwortLesen } from '../src/lib/selbst.ts';
import { rufen } from '../src/lib/abgleich.ts';
import { einrichten, nachweis } from '../src/lib/tresor.ts';
import type { MitFrage, MitRaum } from '../src/lib/typen.ts';
// @ts-ignore – Browser-Modul der Schülerseite
import { verschluesseln } from '../static/e/krypto.js';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}
async function status(f: () => Promise<unknown>): Promise<number> { try { await f(); return 200; } catch (e: any) { return e.status ?? -1; } }

// ---------- Eingabe ----------
gleich('Frage fehlt', frageAus('umfrage', '  ', 'a\nb'), 'Bitte eine Frage eingeben.');
gleich('Umfrage braucht zwei Antworten', frageAus('umfrage', 'Wie?', 'nur eine'), 'Bitte mindestens zwei Antworten eingeben, eine je Zeile.');
gleich('Umfrage: doppelte und leere Zeilen raus', frageAus('umfrage', 'Wie war es?', 'gut\n\ngut\nschlecht\n'), { art: 'umfrage', text: 'Wie war es?', optionen: ['gut', 'schlecht'] });
gleich('Quiz ohne richtige Antwort', frageAus('quiz', 'Q', 'a\nb'), 'Bitte die richtige Antwort antippen.');
gleich('Quiz mit richtiger', frageAus('quiz', 'Q', 'a\nb\nc', 2), { art: 'quiz', text: 'Q', optionen: ['a', 'b', 'c'], richtig: 2 });
gleich('Höchstens 6 Antworten', frageAus('umfrage', 'Q', '1\n2\n3\n4\n5\n6\n7'), 'Höchstens 6 Antworten.');
gleich('Wortwolke: max 1–3', frageAus('wortwolke', 'W', '', undefined, 9), { art: 'wortwolke', text: 'W', max: 3 });
gleich('Schätzen mit Ziel', frageAus('schaetzen', 'Wie viele?', '', 42), { art: 'schaetzen', text: 'Wie viele?', richtig: 42 });
const q: MitFrage = { nr: 3, art: 'quiz', text: 'Q', optionen: ['a', 'b'], richtig: 1, start: '', antworten: [] };
gleich('Öffentlich: ohne richtige Antwort', frageOeffentlich(q), { nr: 3, art: 'quiz', text: 'Q', optionen: ['a', 'b'], offen: true });

// ---------- Werte ----------
gleich('Umfrage: Index im Bereich', wertSaeubern(q, 1), 1);
gleich('Umfrage: Index außerhalb', wertSaeubern(q, 2), null);
gleich('Ja/Nein hat drei', wertSaeubern({ art: 'janein' }, 2), 2);
gleich('Skala 0–4', [wertSaeubern({ art: 'skala' }, 4), wertSaeubern({ art: 'skala' }, 5)], [4, null]);
gleich('Schätzen mit Komma', wertSaeubern({ art: 'schaetzen' }, '3,5'), 3.5);
gleich('Wortwolke: gekürzt, doppelt raus, höchstens max', wertSaeubern({ art: 'wortwolke', max: 2 }, [' heat ', 'heat', 'fear', 'x']), ['heat', 'fear']);
gleich('Frei: leer → null', wertSaeubern({ art: 'frei' }, '   '), null);

// ---------- Einsortieren und Auswertung ----------
const raum: MitRaum = { id: 'r', token: 't', code: '123456', basis: 'https://leo.example', anonym: false, namen: [{ sid: 'a', name: 'Aylin D.' }, { sid: 'b', name: 'Ben K.' }, { sid: 'c', name: 'Can Y.' }], erstellt: '', fragen: [] };
const ww: MitFrage = { nr: 1, art: 'wortwolke', text: 'W', max: 3, start: '', antworten: [] };
raum.fragen.push(ww);
gleich('neu einsortiert', antwortEinsortieren(ww, { wer: 1, platz: 0, wert: ['Heat', 'fear'], zeit: '2026-12-01T10:00:00Z' }), true);
antwortEinsortieren(ww, { wer: 2, platz: 1, wert: ['heat', 'Scheiße'], zeit: '2026-12-01T10:00:01Z' });
antwortEinsortieren(ww, { wer: 3, platz: 2, wert: ['heat'], zeit: '2026-12-01T10:00:02Z' });
gleich('gleiche Zeit: nichts geändert', antwortEinsortieren(ww, { wer: 1, platz: 0, wert: ['Heat', 'fear'], zeit: '2026-12-01T10:00:00Z' }), false);
let e: any = auswerten(raum, ww);
gleich('Wortwolke: grobe Wörter verborgen, ganze Antwort fehlt an der Tafel', e.woerter.map((w: any) => [w.wort, w.zahl]), [['Heat', 2], ['fear', 1]]);
gleich('grob erkennt Umschreibungen', [grob('Scheiße'), grob('f*ck'), grob('fUcK'), grob('Klima'), grob('dick')], [true, false, true, false, false]);
ww.antworten[1].ok = true;
e = auswerten(raum, ww);
gleich('freigegeben: zählt mit', e.woerter[0], { wort: 'Heat', zahl: 3, wer: [1, 2, 3], groesse: 5 });
ww.antworten[0].aus = true;
gleich('ausgeblendet zählt an der Tafel nicht', auswerten(raum, ww).anzahl, 3);
gleich('ausgeblendet: nicht sichtbar', sichtbar(raum, ww, ww.antworten[0]), false);
gleich('Karte zählt alles', (auswerten(raum, ww, false) as any).woerter[0].zahl, 3);
antwortEinsortieren(ww, { wer: 1, platz: 0, wert: ['storm'], zeit: '2026-12-01T10:01:00Z' });
gleich('neuere Antwort ersetzt (und Schalter weg)', [ww.antworten[0].wert, ww.antworten[0].aus], [['storm'], undefined]);

const sk: MitFrage = { nr: 2, art: 'skala', text: 'S', start: '', antworten: [{ wer: 1, platz: 0, wert: 4, zeit: '' }, { wer: 2, platz: 1, wert: 1, zeit: '' }] };
gleich('Skala: Durchschnitt 1–5', (auswerten(raum, sk) as any).schnitt, 3.5);
gleich('Kurz: Skala', kurzErgebnis(raum, sk), '2 Antworten · Ø 3,5');
q.antworten = [{ wer: 1, platz: 0, wert: 1, zeit: '' }, { wer: 2, platz: 1, wert: 0, zeit: '' }, { wer: 3, platz: 2, wert: 1, zeit: '' }];
gleich('Kurz: Quiz', kurzErgebnis(raum, q), '3 Antworten · 67 % richtig');
const sch: MitFrage = { nr: 4, art: 'schaetzen', text: 'Z', richtig: 10, start: '', antworten: [{ wer: 1, platz: 0, wert: 8, zeit: '' }, { wer: 2, platz: 1, wert: 15, zeit: '' }, { wer: 3, platz: 2, wert: 11, zeit: '' }] };
const es: any = auswerten(raum, sch);
gleich('Schätzen: Mitte und nächster', [es.min, es.max, es.mitte, es.naechste], [8, 15, 11, 1]);
const fr: MitFrage = { nr: 5, art: 'frei', text: 'F', start: '', antworten: [{ wer: 1, platz: -1, wert: 'Mehr Beispiele', zeit: '' }] };
const anonymRaum = { anonym: true };
gleich('anonym + frei: erst nach Freigabe an der Tafel', auswerten(anonymRaum, fr).anzahl === 1 && (auswerten(anonymRaum, fr) as any).texte.length, 0);
fr.freigegeben = true;
gleich('nach Freigabe sichtbar', (auswerten(anonymRaum, fr) as any).texte.length, 1);

// ---------- Beenden: Namen weg, außer bei Ausgeblendetem ----------
ww.antworten[1].aus = true;
namenEntfernen(raum, (p) => raum.namen[p]?.name);
gleich('Namen entfernt', [raum.namen.length, ww.antworten.every((a) => a.platz === -1)], [0, true]);
gleich('Ausgeblendetes behält den Namen', ww.antworten.filter((a) => a.name).map((a) => a.name), ['Ben K.']);

// ---------- Kleinkram ----------
gleich('Vorlage merken: neueste vorn, ohne doppelte', vorlageMerken([{ art: 'frei', text: 'A' }, { art: 'frei', text: 'B' }], { art: 'frei', text: 'B' }).map((v) => v.text), ['B', 'A']);
gleich('Namensliste alphabetisch', namensliste([{ sid: '1', name: 'Zoe' }, { sid: '2', name: 'Ali' }]).map((n) => n.name), ['Ali', 'Zoe']);
gleich('Code mit Lücke', codeZeigen('482913'), '482 913');
gleich('Link mit Token hinter #', mitLink('https://leo.example/', 'abc'), 'https://leo.example/m/#abc');
gleich('Adresse für die Tafel', mitAdresse('https://leo.kolacloud.de'), 'leo.kolacloud.de/m');

// ---------- Dienst ----------
const ordner = mkdtempSync(path.join(tmpdir(), 'leo-mit-'));
process.env.ABGLEICH_DATEN = ordner;
process.env.LEO_EINLADUNG = 'einladung-test';
const { dienst, mitAufraeumen } = await import('../abgleich/server.mjs');
const server = dienst();
await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
const b = `http://127.0.0.1:${(server.address() as any).port}`;
const R = 1000;
try {
  const konto = async (benutzer: string) => {
    const t = await einrichten('pw-' + benutzer, R);
    return (await rufen<any>('konto', { basis: b, body: { benutzer, nachweis: await nachweis('pw-' + benutzer, benutzer, R), tresor: t.tresor, einladung: 'einladung-test', geraet: 'Test' } })).token as string;
  };
  const lk = await konto('lehrer');
  const andere = await konto('andere');
  const id = neueRundenId();
  const token = neuerToken(id);
  const paar = await schluesselpaar();
  const pub = { kty: 'EC', crv: 'P-256', x: paar.oeffentlich.x, y: paar.oeffentlich.y };
  const start = { id, link: await linkHash(token), titel: 'Englisch · 2FOS', schluessel: pub, namen: ['Aylin D.', 'Ben K.', 'Can Y.'] };
  gleich('Start ohne Anmeldung abgelehnt', await status(() => rufen('mit/start', { basis: b, body: start })), 401);
  gleich('privater Schlüssel abgelehnt', await status(() => rufen('mit/start', { basis: b, token: lk, body: { ...start, schluessel: paar.privat } })), 400);
  const { code } = await rufen<any>('mit/start', { basis: b, token: lk, body: start });
  gleich('sechsstelliger Code', /^\d{6}$/.test(code), true);
  gleich('fremdes Konto darf nicht', await status(() => rufen('mit/stand', { basis: b, token: andere, body: { id } })), 403);

  const o1 = await rufen<any>('mit/oeffnen', { basis: b, body: { t: token } });
  gleich('per Link: Namen, alle frei', o1.namen, [{ n: 'Aylin D.', frei: true }, { n: 'Ben K.', frei: true }, { n: 'Can Y.', frei: true }]);
  gleich('per Code', (await rufen<any>('mit/oeffnen', { basis: b, body: { c: code.slice(0, 3) + ' ' + code.slice(3) } })).r, id);
  gleich('falscher Link: 404', await status(() => rufen('mit/oeffnen', { basis: b, body: { t: id + '.' + 'x'.repeat(22) } })), 404);

  const p1 = await rufen<any>('mit/platz', { basis: b, body: { r: id, platz: 1 } });
  gleich('Platz genommen', p1.name, 'Ben K.');
  gleich('derselbe Name noch einmal: 409', await status(() => rufen('mit/platz', { basis: b, body: { r: id, platz: 1 } })), 409);
  const p2 = await rufen<any>('mit/platz', { basis: b, body: { r: id, platz: 2 } });
  gleich('Name jetzt grau', (await rufen<any>('mit/oeffnen', { basis: b, body: { t: token } })).namen[1].frei, false);
  gleich('Wechsel mit eigener Kennung geht', (await rufen<any>('mit/platz', { basis: b, body: { r: id, platz: 1, sitz: p1.sitz } })).name, 'Ben K.');

  gleich('ohne Frage: keine', (await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p1.sitz } })).frage, null);
  const f = { nr: 1, art: 'wortwolke', text: 'Climate change?', max: 3, offen: true };
  gleich('Frage mit falscher Art abgelehnt', await status(() => rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { ...f, art: 'quatsch' } } })), 400);
  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: f } });
  const lage = await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p1.sitz } });
  gleich('Handy sieht die Frage', [lage.frage.text, lage.beantwortet, lage.name], ['Climate change?', false, 'Ben K.']);

  const h = await linkHash(id);
  const a1 = await verschluesseln(o1.schluessel, h, { nr: 1, wert: ['heat', 'fear'] });
  gleich('Antwort ohne Namen abgelehnt', await status(() => rufen('mit/antwort', { basis: b, body: { r: id, sitz: 'gibtsnicht', nr: 1, antwort: a1 } })), 409);
  gleich('unverschlüsselt abgelehnt', await status(() => rufen('mit/antwort', { basis: b, body: { r: id, sitz: p1.sitz, nr: 1, antwort: { wert: 'x' } } })), 400);
  await rufen('mit/antwort', { basis: b, body: { r: id, sitz: p1.sitz, nr: 1, antwort: a1 } });
  await rufen('mit/antwort', { basis: b, body: { r: id, sitz: p2.sitz, nr: 1, antwort: await verschluesseln(o1.schluessel, h, { nr: 1, wert: ['heat'] }) } });
  await rufen('mit/antwort', { basis: b, body: { r: id, sitz: p1.sitz, nr: 1, antwort: await verschluesseln(o1.schluessel, h, { nr: 1, wert: ['storm'] }) } });
  gleich('Handy: beantwortet', (await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p1.sitz } })).beantwortet, true);
  gleich('falsche Frage-Nummer: 410', await status(() => rufen('mit/antwort', { basis: b, body: { r: id, sitz: p1.sitz, nr: 2, antwort: a1 } })), 410);

  const st = await rufen<any>('mit/stand', { basis: b, token: lk, body: { id, ab: 0 } });
  gleich('Lehrkraft: 3 Einträge, belegt 1 und 2, keine Kennungen', [st.antworten.length, st.belegt.sort(), st.dabei, st.antworten.some((a: any) => 'sitz' in a)], [3, [1, 2], 2, false]);
  const frage: MitFrage = { nr: 1, art: 'wortwolke', text: 'Climate change?', max: 3, start: '', antworten: [] };
  for (const a of st.antworten) {
    const roh: any = await antwortLesen(paar.privat, a.antwort, h);
    antwortEinsortieren(frage, { wer: a.wer, platz: a.platz, wert: wertSaeubern(frage, roh.wert)!, zeit: a.zeit });
  }
  gleich('entschlüsselt: letzte Antwort je Person', frage.antworten.map((a) => [a.platz, a.wert]).sort(), [[1, ['storm']], [2, ['heat']]]);
  gleich('ab-Zähler: nur Neues', (await rufen<any>('mit/stand', { basis: b, token: lk, body: { id, ab: 3 } })).antworten.length, 0);

  await rufen('mit/frage', { basis: b, token: lk, body: { id, frage: { ...f, offen: false } } });
  gleich('geschlossen: 410', await status(() => rufen('mit/antwort', { basis: b, body: { r: id, sitz: p2.sitz, nr: 1, antwort: a1 } })), 410);

  await rufen('mit/freigeben', { basis: b, token: lk, body: { id, platz: 2 } });
  gleich('freigegeben: Handy muss neu wählen', (await rufen<any>('mit/lage', { basis: b, body: { r: id, sitz: p2.sitz } })).neu, true);

  const an = neueRundenId();
  await rufen('mit/start', { basis: b, token: lk, body: { ...start, id: an, link: await linkHash(neuerToken(an)), namen: null } });
  const pa = await rufen<any>('mit/platz', { basis: b, body: { r: an } });
  gleich('anonym: Kennung ohne Namen', [typeof pa.sitz, pa.name], ['string', null]);

  // Code raten: nach 30 Fehlversuchen gesperrt
  let gesperrt = 0;
  for (let i = 0; i < 32; i++) gesperrt = await status(() => rufen('mit/oeffnen', { basis: b, body: { c: '000000' } }));
  gleich('Code raten gesperrt', gesperrt, 429);

  await rufen('mit/beenden', { basis: b, token: lk, body: { id } });
  gleich('nach Beenden: 404', await status(() => rufen('mit/oeffnen', { basis: b, body: { t: token } })), 404);
  gleich('Aufräumen nach 4 Stunden', mitAufraeumen(Date.now() + 5 * 3600_000), 1);
} finally {
  server.close();
  rmSync(ordner, { recursive: true, force: true });
}

console.log(`mitmachen: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
