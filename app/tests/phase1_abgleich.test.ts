// Regressionstests Phase 1 · Hermes: Abgleich-Konflikte (D-03 bis D-06). Erfundene Daten. Aufruf: npm test
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { entscheiden, kursMischen, einstellungenMischen, schuelerMischen, rufen } from '../src/lib/abgleich.ts';
import { konfliktAnwenden, konfliktBeschreiben, konfliktId, datensatzKonflikt, type Konflikt, type KonfliktFund } from '../src/lib/konflikte.ts';
import { einrichten, schluesselAus, verschluesseln, entschluesseln, nachweis } from '../src/lib/tresor.ts';
import { datensatz } from '../src/lib/ablage.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

// ---------- D-03: Einstellungen kartenweise mischen ----------
{
  const notiz = { datum: '2026-11-03', notiz: 'QA-NOTIZ', vereinbarung: '', wieder: '' };
  const lokal: any = { leitungGespraeche: { A: notiz }, leitungZeiten: { K: { 101: [{ von: '2026-09-01', bis: '2027-01-31' }] } } };
  const fern: any = { leitungGespraeche: { B: notiz } };
  const zusammen = einstellungenMischen(lokal, fern, true);
  gleich('D-03 Gespräche A + B und Zeiträume K bleiben', [Object.keys(zusammen.leitungGespraeche ?? {}).sort(), !!zusammen.leitungZeiten?.K], [['A', 'B'], true]);
  const leer: any = { leitungGespraeche: {} };
  const wieder = einstellungenMischen(leer, { leitungGespraeche: { A: notiz }, lehrkraft: 'Test' } as any, true);
  gleich('D-03 gelöschtes Gespräch bleibt gelöscht', [!!wieder.leitungGespraeche?.A, wieder.lehrkraft], [false, 'Test']);
  // Mit gemeinsamer Basis: Löschung auf einer Seite gewinnt gegen unveränderte andere Seite
  const basis: any = { leitungGespraeche: { A: notiz, B: notiz } };
  const geloescht = einstellungenMischen({ leitungGespraeche: { B: notiz } } as any, { leitungGespraeche: { A: notiz, B: notiz }, lehrkraft: 'X' } as any, true, basis);
  gleich('D-03 Löschung mit Basis', [Object.keys(geloescht.leitungGespraeche ?? {}), geloescht.lehrkraft], [['B'], 'X']);
  // Unabhängige Einstellungsfelder bleiben mit Basis ebenfalls erhalten; ein entferntes Feld bleibt entfernt.
  const einstBasis: any = { lehrkraft: 'Alt', sperreMinuten: 15, theme: 'hell' };
  const einstGemischt = einstellungenMischen(
    { lehrkraft: 'Neu', sperreMinuten: 15 } as any,
    { lehrkraft: 'Alt', sperreMinuten: 30, theme: 'hell' } as any,
    true, einstBasis
  ) as any;
  gleich('D-03 unabhängige Einstellungsfelder mit Basis', [einstGemischt.lehrkraft, einstGemischt.sperreMinuten, einstGemischt.theme], ['Neu', 30, undefined]);
  const einstGeloescht = einstellungenMischen({} as any, { lehrkraft: 'Alt', theme: 'dunkel' } as any, true, { lehrkraft: 'Alt', theme: 'hell' } as any) as any;
  gleich('D-03 entferntes Einstellungsfeld bleibt auch bei fremder Änderung entfernt', [einstGeloescht.lehrkraft, einstGeloescht.theme], [undefined, undefined]);
}

// ---------- D-04: Personenfelder mischen ----------
{
  const basis = { id: 'p1', vorname: 'Zelda', nachname: 'Qwertz', mailDienst: 'alt@example.invalid', nta: 'ALT' };
  const a = { ...basis, mailDienst: 'neu-a@example.invalid' };
  const b = { ...basis, nta: 'NTA-NEU-B' };
  const gemischt = schuelerMischen(a, b, true, basis);
  gleich('D-04 unabhängige Felder derselben Person bleiben', [gemischt.mailDienst, gemischt.nta], ['neu-a@example.invalid', 'NTA-NEU-B']);
  const ohne = schuelerMischen(a, b, true);
  gleich('D-04 ohne Basis kein Crash, Felder vorhanden', [typeof ohne.mailDienst, typeof ohne.nta], ['string', 'string']);
  // D-06 auch für Personenfelder: Löschung gewinnt in beide Richtungen, neue Felder gehen nicht verloren.
  const ohneMail = schuelerMischen({ ...basis, mailDienst: undefined } as any, { ...basis, mailDienst: 'neu@example.invalid' } as any, true, basis as any) as any;
  gleich('D-04 Personenfeld lokal gelöscht bleibt gelöscht', ohneMail.mailDienst, undefined);
  const ohneNta = schuelerMischen({ ...basis, nta: 'NEU' } as any, { ...basis, nta: undefined } as any, true, basis as any) as any;
  gleich('D-04 Personenfeld fern gelöscht bleibt gelöscht', ohneNta.nta, undefined);
  const neuesFeld = schuelerMischen({ ...basis } as any, { ...basis, lusd: 'NEU-LUSD' } as any, true, basis as any) as any;
  gleich('D-04 neues Personenfeld von einer Seite bleibt', neuesFeld.lusd, 'NEU-LUSD');
}

// ---------- D-06/D-05: gleiche Zeitstempel und Löschungen im Entscheid ----------
{
  const t1 = '2026-11-19T10:00:00.000Z', t2 = '2026-11-19T11:00:00.000Z';
  const gleichStand = { geaendert: t1, inhalt: 'iv|geheim' };
  gleich('D-06 remote gelöscht gewinnt gegen lokal später bearbeitet', entscheiden('notizen', { geaendert: t1, geloescht: true }, { geaendert: t2 }, true), 'uebernehmen');
  gleich('D-06 lokal gelöscht gewinnt gegen fern später bearbeitet', entscheiden('notizen', { geaendert: t2 }, { geaendert: t1, geloescht: true }, true), 'behalten');
  gleich('D-06 gleicher Zeitstempel remote gelöscht gegen lokal bearbeitet', entscheiden('notizen', { geaendert: t1, geloescht: true }, gleichStand, true), 'uebernehmen');
  gleich('D-06 gleicher Zeitstempel lokal gelöscht gegen fern bearbeitet', entscheiden('notizen', gleichStand, { geaendert: t1, geloescht: true }, true), 'behalten');
  gleich('D-06 beide gleich alt gelöscht: nichts zu tun', entscheiden('notizen', { geaendert: t1, geloescht: true }, { geaendert: t1, geloescht: true }, true), 'nichts');
  gleich('D-05 gleicher Zeitstempel, gleicher Inhalt: nichts', entscheiden('notizen', gleichStand, { ...gleichStand }, true), 'nichts');
  gleich('D-05 gleicher Zeitstempel, anderer Inhalt: lokal bleibt und wird gesendet', entscheiden('notizen', { geaendert: t1, inhalt: 'A' }, { geaendert: t1, inhalt: 'B' }, true), 'behalten');
  gleich('D-05 gleicher Zeitstempel, anderer Inhalt, Klasse: mischen', entscheiden('kurse', { geaendert: t1, inhalt: 'A' }, { geaendert: t1, inhalt: 'B' }, true), 'mischen');
  gleich('D-05 gleicher Zeitstempel, anderer Inhalt, Person: mischen', entscheiden('schueler', { geaendert: t1, inhalt: 'A' }, { geaendert: t1, inhalt: 'B' }, true), 'mischen');
  gleich('D-05 gleicher Zeitstempel, anderer Inhalt, ohne ausstehend: Server gilt', entscheiden('notizen', { geaendert: t1, inhalt: 'A' }, { geaendert: t1, inhalt: 'B' }, false), 'uebernehmen');
}

// ---------- D-06 in Kurszellen: Löschung gewinnt in beide Richtungen ----------
{
  const roh = { leistungen: [], schueler: [], zellen: { 'l1:s1': { wert: 7 }, 'l1:s2': { wert: 8 } } } as any;
  const basis = structuredClone(roh);
  const lokalGeloescht = { ...structuredClone(roh), zellen: { 'l1:s2': { wert: 8 } } } as any;
  const fernGeaendert = { ...structuredClone(roh), zellen: { 'l1:s1': { wert: 9 }, 'l1:s2': { wert: 8 } } } as any;
  gleich('D-06 Kurszelle lokal gelöscht bleibt gelöscht', (kursMischen(lokalGeloescht, fernGeaendert, true, basis) as any).zellen['l1:s1'], undefined);
  const fernGeloescht = { ...structuredClone(roh), zellen: { 'l1:s1': { wert: 7 } } } as any;
  const lokalGeaendert = { ...structuredClone(roh), zellen: { 'l1:s1': { wert: 10 }, 'l1:s2': { wert: 8 } } } as any;
  gleich('D-06 Kurszelle fern gelöscht bleibt gelöscht', (kursMischen(lokalGeaendert, fernGeloescht, false, basis) as any).zellen['l1:s2'], undefined);
}

// ---------- D-05: gleicher Zeitstempel mit anderem Inhalt ----------
{
  const ordner = mkdtempSync(path.join(tmpdir(), 'leo-p1-dienst-'));
  process.env.ABGLEICH_DATEN = ordner;
  process.env.LEO_EINLADUNG = 'phase1-einladung-2026';
  const mod = await import('../abgleich/server.mjs?phase1' as string);
  const server = mod.dienst();
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const basis = `http://127.0.0.1:${(server.address() as any).port}`;
  const R = 1000;
  try {
    const { tresor, roh } = await einrichten('pw-phase1', R);
    const k = await schluesselAus(roh);
    const nw = await nachweis('pw-phase1', 'p1', R);
    const a = await rufen<any>('konto', { basis, body: { benutzer: 'p1', nachweis: nw, tresor, einladung: 'phase1-einladung-2026', geraet: 'A' } });
    const b = await rufen<any>('anmelden', { basis, body: { benutzer: 'p1', nachweis: nw, geraet: 'B' } });
    const zeit = '2026-12-17T10:00:00.000Z';
    const s1 = datensatz('p1', JSON.stringify({ id: 'p1', mailDienst: 'alt@example.invalid' }), 0, new Date(zeit));
    const s2 = datensatz('p1', JSON.stringify({ id: 'p1', mailDienst: 'neu@example.invalid' }), 0, new Date(zeit));
    const g1 = await verschluesseln(k, 'schueler', s1);
    const g2 = await verschluesseln(k, 'schueler', s2);
    const r1 = await rufen<any>('aenderungen', { basis, token: a.token, body: { saetze: [{ art: 'schueler', id: g1.id, geaendert: g1.geaendert, satz: g1 }] } });
    const r2 = await rufen<any>('aenderungen', { basis, token: b.token, body: { saetze: [{ art: 'schueler', id: g2.id, geaendert: g2.geaendert, satz: g2 }] } });
    const geholt = await rufen<any>('aenderungen?seit=0', { basis, token: a.token });
    const daten = await entschluesseln(k, 'schueler', geholt.saetze[0].satz);
    gleich('D-05 zweiter Satz gleicher Zeit angenommen', [r1.angenommen, r2.angenommen, (daten.daten as any).mailDienst], [1, 1, 'neu@example.invalid']);
    const gespeichert = geholt.saetze[0];
    gleich('D-05 Hülle und Satzkopf tragen denselben angehobenen Zeitstempel', [gespeichert.geaendert, gespeichert.satz.geaendert, daten.geaendert, gespeichert.geaendert > zeit], [gespeichert.geaendert, gespeichert.geaendert, gespeichert.geaendert, true]);

    const r3 = await rufen<any>('aenderungen', { basis, token: b.token, body: { saetze: [{ art: 'schueler', id: g2.id, geaendert: g2.geaendert, satz: g2 }] } });
    gleich('D-05 Wiederholung nach Zeitstempel-Anhebung bleibt idempotent', [r3.angenommen, r3.abgelehnt.length, r3.stand], [0, 0, geholt.stand]);

    // D-06: Löschung gegen Bearbeitung bei gleichem und bei älterem Zeitstempel: Tombstone gewinnt.
    const tDel = '2026-12-17T11:00:00.000Z';
    const sd1 = datensatz('p2', JSON.stringify({ id: 'p2', text: 'INHALT-P2' }), 0, new Date(tDel));
    const gd1 = await verschluesseln(k, 'notizen', sd1);
    const rd1 = await rufen<any>('aenderungen', { basis, token: b.token, body: { saetze: [{ art: 'notizen', id: gd1.id, geaendert: gd1.geaendert, satz: gd1 }] } });
    const rdDel = await rufen<any>('aenderungen', { basis, token: a.token, body: { saetze: [{ art: 'notizen', id: 'p2', geaendert: tDel, geloescht: true }] } });
    const holP2 = await rufen<any>('aenderungen?seit=0', { basis, token: a.token });
    const tombP2 = holP2.saetze.find((x: any) => x.id === 'p2');
    gleich('D-06 Löschung gewinnt bei gleichem Zeitstempel auf dem Dienst', [rd1.angenommen, rdDel.angenommen, tombP2?.geloescht], [1, 1, true]);
    const sd2 = datensatz('p2', JSON.stringify({ id: 'p2', text: 'INHALT-P2-NEU' }), 0, new Date('2026-12-17T12:00:00.000Z'));
    const gd2 = await verschluesseln(k, 'notizen', sd2);
    const rdEdit = await rufen<any>('aenderungen', { basis, token: b.token, body: { saetze: [{ art: 'notizen', id: gd2.id, geaendert: gd2.geaendert, satz: gd2 }] } });
    gleich('D-06 Tombstone bleibt gegen spätere Bearbeitung', [rdEdit.angenommen, rdEdit.abgelehnt], [0, ['notizen|p2']]);

    const tAlt = '2026-12-17T13:00:00.000Z';
    const sd3 = datensatz('p3', JSON.stringify({ id: 'p3', text: 'INHALT-P3' }), 0, new Date(tAlt));
    const gd3 = await verschluesseln(k, 'notizen', sd3);
    await rufen<any>('aenderungen', { basis, token: b.token, body: { saetze: [{ art: 'notizen', id: gd3.id, geaendert: gd3.geaendert, satz: gd3 }] } });
    const rdOldDel = await rufen<any>('aenderungen', { basis, token: a.token, body: { saetze: [{ art: 'notizen', id: 'p3', geaendert: '2026-12-17T12:30:00.000Z', geloescht: true }] } });
    const holP3 = await rufen<any>('aenderungen?seit=0', { basis, token: a.token });
    const tombP3 = holP3.saetze.find((x: any) => x.id === 'p3');
    gleich('D-06 ältere Löschung gewinnt ebenfalls gegen neuere Bearbeitung', [rdOldDel.angenommen, tombP3?.geloescht], [1, true]);
  } finally { server.close(); rmSync(ordner, { recursive: true, force: true }); delete process.env.ABGLEICH_DATEN; delete process.env.LEO_EINLADUNG; }
}


// ---------- Nachbesserung 17.12.2026: Konflikte sichtbar machen und verworfene Fassung wiederherstellen ----------
{
  const kursBasis = (): any => ({
    id: 'k1', name: 'QA-Klasse 1', zellen: { 'l1:s1': { wert: 7 }, 'l1:s2': { wert: 8 } },
    endnoten: { s1: 7, s2: 8 }, lernstoff: {}, leistungen: [{ id: 'l1', name: 'Klausur 1', art: 'klausur', gruppe: 'klausur', gewicht: 1 }],
    schueler: ['s1', 's2']
  });
  const personBasis = (): any => ({ id: 'p1', vorname: 'Anna', nachname: 'Muster', mailDienst: 'alt@example.invalid', nta: 'ALT' });
  const daten = (): any => ({ kurse: [], schueler: [{ id: 's1', vorname: 'Zelda', nachname: 'Qwertz' }], notizen: [], einstellungen: {} });

  // 1. Notenzelle: Gerät A löscht, Gerät B korrigiert 7 auf 9. Beide Synchronisationsrichtungen.
  {
    const basis = kursBasis();
    const geloescht = kursBasis(); delete geloescht.zellen['l1:s1'];
    const geaendert = kursBasis(); geaendert.zellen['l1:s1'] = { wert: 9 };
    const f1: KonfliktFund[] = [];
    const r1 = kursMischen(geloescht, geaendert, true, basis, (k) => f1.push(k));
    gleich('Konflikt Notenzelle Richtung 1: Löschung gilt, 9 wird gemeldet', [r1.zellen['l1:s1'], f1.length, f1[0]?.art, f1[0]?.feld, f1[0]?.schluessel, f1[0]?.grund, f1[0]?.verworfen, f1[0]?.behalten],
      [undefined, 1, 'kurse', 'zellen', 'l1:s1', 'loeschung-gegen-aenderung', { wert: 9 }, undefined]);
    const f2: KonfliktFund[] = [];
    const r2 = kursMischen(geaendert, geloescht, false, basis, (k) => f2.push(k));
    gleich('Konflikt Notenzelle Richtung 2: Löschung gilt, 9 wird gemeldet', [r2.zellen['l1:s1'], f2.length, f2[0]?.verworfen, f2[0]?.behalten],
      [undefined, 1, { wert: 9 }, undefined]);
    gleich('Konfliktfingerabdruck beider Richtungen ist gleich', konfliktId(f1[0]), konfliktId(f2[0]));
    // die verworfene Fassung lässt sich wieder einsetzen
    const k: Konflikt = { id: konfliktId(f2[0]), ...f2[0], erstellt: '2026-12-17T10:00:00.000Z' };
    const d = daten(); d.kurse = [r2];
    d.kurse[0].zellen['l1:s1'] = { wert: 12 };
    const aktuell = konfliktBeschreiben(d, k);
    gleich('Neue 12 schützt vor alter 9', [aktuell.gilt, !!konfliktAnwenden(d, k), d.kurse[0].zellen['l1:s1'], k.verworfen],
      ['12', true, { wert: 12 }, { wert: 9 }]);
    delete d.kurse[0].zellen['l1:s1'];
    const b = konfliktBeschreiben(d, k);
    const fehler = konfliktAnwenden(d, k);
    gleich('Konflikt Notenzelle wiederhergestellt und beschrieben', [fehler, d.kurse[0].zellen['l1:s1'], b.titel.includes('Notenzelle'), b.titel.includes('Zelda Qwertz'), b.gilt, b.verworfen],
      [null, { wert: 9 }, true, true, 'gelöscht', '9']);
  }

  // 2. Endnoten: eine Seite löscht, die andere ändert.
  {
    const basis = kursBasis();
    const geloescht = kursBasis(); delete geloescht.endnoten.s1;
    const geaendert = kursBasis(); geaendert.endnoten.s1 = 9;
    const f1: KonfliktFund[] = [];
    const r1 = kursMischen(geloescht, geaendert, true, basis, (k) => f1.push(k));
    const f2: KonfliktFund[] = [];
    const r2 = kursMischen(geaendert, geloescht, false, basis, (k) => f2.push(k));
    gleich('Konflikt Endnote beide Richtungen: Löschung gilt, 9 gemeldet', [r1.endnoten.s1, r2.endnoten.s1, f1[0]?.feld, f1[0]?.schluessel, f1[0]?.verworfen, f2[0]?.verworfen],
      [undefined, undefined, 'endnoten', 's1', 9, 9]);
    const k: Konflikt = { id: konfliktId(f1[0]), ...f1[0], erstellt: '2026-12-17T10:00:00.000Z' };
    const d = daten(); d.kurse = [r1];
    gleich('Konflikt Endnote wiederhergestellt', [konfliktAnwenden(d, k), d.kurse[0].endnoten.s1], [null, 9]);
  }

  // 3. Leistungen: eine Seite löscht eine Leistung, die andere ändert sie.
  {
    const basis = kursBasis();
    const geloescht = kursBasis(); geloescht.leistungen = [];
    const geaendert = kursBasis(); geaendert.leistungen[0] = { ...geaendert.leistungen[0], name: 'Klausur 1 neu', gewicht: 2 };
    const f1: KonfliktFund[] = [];
    const r1 = kursMischen(geloescht, geaendert, true, basis, (k) => f1.push(k));
    const f2: KonfliktFund[] = [];
    const r2 = kursMischen(geaendert, geloescht, false, basis, (k) => f2.push(k));
    gleich('Konflikt Leistung beide Richtungen: Löschung gilt, Änderung gemeldet', [r1.leistungen.length, r2.leistungen.length, f1[0]?.feld, f1[0]?.schluessel, (f1[0]?.verworfen as any)?.name, (f2[0]?.verworfen as any)?.gewicht],
      [0, 0, 'leistungen', 'l1', 'Klausur 1 neu', 2]);
    const k: Konflikt = { id: konfliktId(f1[0]), ...f1[0], erstellt: '2026-12-17T10:00:00.000Z' };
    const d = daten(); d.kurse = [r1];
    gleich('Konflikt Leistung wiederhergestellt', [konfliktAnwenden(d, k), d.kurse[0].leistungen.length, d.kurse[0].leistungen[0]?.name, d.kurse[0].leistungen[0]?.gewicht], [null, 1, 'Klausur 1 neu', 2]);
  }

  // 4. Personenfelder: eine Seite löscht ein Feld, die andere ändert es; außerdem zwei Änderungen am selben Feld.
  {
    const basis = personBasis();
    const geloescht = personBasis(); delete geloescht.mailDienst;
    const geaendert = personBasis(); geaendert.mailDienst = 'neu@example.invalid';
    const f1: KonfliktFund[] = [];
    const r1 = schuelerMischen(geloescht, geaendert, true, basis, (k) => f1.push(k));
    const f2: KonfliktFund[] = [];
    const r2 = schuelerMischen(geaendert, geloescht, false, basis, (k) => f2.push(k));
    gleich('Konflikt Personenfeld beide Richtungen: Löschung gilt, Änderung gemeldet', [r1.mailDienst, r2.mailDienst, f1[0]?.art, f1[0]?.feld, f1[0]?.schluessel, f1[0]?.verworfen, f2[0]?.verworfen],
      [undefined, undefined, 'schueler', 'mailDienst', undefined, 'neu@example.invalid', 'neu@example.invalid']);
    const f3: KonfliktFund[] = [];
    const links = personBasis(); links.nta = 'LINKS';
    const rechts = personBasis(); rechts.nta = 'RECHTS';
    const r3 = schuelerMischen(links, rechts, true, basis, (k) => f3.push(k));
    gleich('Konflikt Personenfeld zwei Änderungen: neuere gewinnt, andere gemeldet', [r3.nta, f3[0]?.feld, f3[0]?.verworfen, f3[0]?.behalten, f3[0]?.grund],
      ['RECHTS', 'nta', 'LINKS', 'RECHTS', 'konkurrierende-aenderung']);
    const k: Konflikt = { id: konfliktId(f1[0]), ...f1[0], erstellt: '2026-12-17T10:00:00.000Z' };
    const d = daten(); d.schueler = [{ id: 'p1', vorname: 'Anna', nachname: 'Muster' }];
    gleich('Konflikt Personenfeld wiederhergestellt und beschrieben', [konfliktAnwenden(d, k), d.schueler[0].mailDienst, konfliktBeschreiben(d, k).titel.includes('Anna Muster')], [null, 'neu@example.invalid', true]);
  }

  // 5. Notizen: Löschung gegen Bearbeitung in beiden Richtungen, gleicher Zeitstempel und Wiederherstellung.
  {
    const t = '2026-12-17T10:00:00.000Z';
    const t2 = '2026-12-17T10:05:00.000Z';
    const notizAlt = { id: 'n1', schuelerId: 's1', datum: '2026-12-17', text: 'NEUER TEXT' };
    const notizFremd = { id: 'n1', schuelerId: 's1', datum: '2026-12-17', text: 'FREMDER TEXT' };
    // Richtung 1: fremde Löschung verwirft lokale Bearbeitung
    const k1 = datensatzKonflikt('notizen', 'n1', 'uebernehmen', { geaendert: t, daten: notizAlt }, true, { geaendert: t2, geloescht: true });
    gleich('Konflikt Notiz Richtung 1: fremde Löschung, lokaler Text bleibt', [k1?.art, k1?.feld, k1?.grund, k1?.verworfen, k1?.behalten], ['notizen', 'datensatz', 'loeschung-gegen-aenderung', notizAlt, undefined]);
    // Richtung 2: eigene Löschung verwirft fremde Bearbeitung
    const k2 = datensatzKonflikt('notizen', 'n1', 'behalten', { geaendert: t2, geloescht: true }, true, { geaendert: t2, daten: notizFremd });
    gleich('Konflikt Notiz Richtung 2: eigene Löschung, fremder Text bleibt', [k2?.art, k2?.feld, k2?.grund, k2?.verworfen, k2?.behalten], ['notizen', 'datensatz', 'loeschung-gegen-aenderung', notizFremd, undefined]);
    // Gleicher Zeitstempel, zwei Bearbeitungen: lokale gewinnt, fremde bleibt
    const k3 = datensatzKonflikt('notizen', 'n1', 'behalten', { geaendert: t, daten: notizAlt }, true, { geaendert: t, daten: notizFremd });
    gleich('Konflikt Notiz gleicher Zeitstempel: fremde Fassung bleibt', [k3?.grund, k3?.verworfen, k3?.behalten], ['konkurrierende-aenderung', notizFremd, notizAlt]);
    const d = daten(); d.schueler = [{ id: 's1', vorname: 'Zelda', nachname: 'Qwertz' }];
    const k: Konflikt = { id: konfliktId(k2!), ...k2!, erstellt: t2 };
    const b = konfliktBeschreiben(d, k);
    gleich('Konflikt Notiz wiederhergestellt und beschrieben', [konfliktAnwenden(d, k), d.notizen[0]?.text, b.titel.includes('Notiz'), b.titel.includes('Zelda Qwertz'), b.verworfen.includes('FREMDER TEXT')], [null, 'FREMDER TEXT', true, true, true]);
    gleich('Wiederhergestellte gelöschte Notiz bekommt neue Kennung wegen Tombstone', [d.notizen.length, d.notizen[0]?.id !== 'n1', String(d.notizen[0]?.id).startsWith('n1~w')], [1, true, true]);
  }
}

console.log(`Phase 1 Abgleich: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
