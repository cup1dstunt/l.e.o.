// QA 2C · C02: ID-Wechsel (B3-07/B8-V4 vertieft). Alte ID fehlt, beide IDs
// gleichzeitig, neue ID lokal belegt, zwei Treffer, Rückkehr, Schulwechsel,
// Kurzabgleich, Wiedereintritt; jeweils vollständiger, fehlender und
// widersprüchlicher Geburtstag. Stopps müssen den gesamten Bestand erhalten.
import { FallSammler } from './fall.mts';
import {
  uhr, kleineSchule, kleinWelt, schuelerZeilen, OPT, leereDaten,
  holeUndUebernimm, enthaeltPersonendaten, lokalSpurSetzen, spurStand, zustand, kuerze
} from './hilfen.mts';
import { BERICHT_SPALTEN } from './welt.mts';
import type { Schule } from './welt.mts';

type GebArt = 'voll' | 'fehlt' | 'widerspruch';

function geburtVon(schule: Schule, id: number): string {
  return schule.personen.find((p) => p.id === id)?.geburt ?? '';
}

function mitGeburt(row: any, art: GebArt, original: string): any {
  const r = { ...row };
  if (art === 'voll') r.birthDate = original;
  else if (art === 'fehlt') r.birthDate = '';
  else r.birthDate = '2011-12-12';
  return r;
}

function berichtVon(rows: any[]): string {
  const kopf = BERICHT_SPALTEN.join('\t');
  return [kopf, ...rows.map((r) => [r.id, r.foreName, r.longName, 'KBM 26-1', r.birthDate ?? '', ''].join('\t'))].join('\n');
}

function weltMit(rows: any[]) {
  return kleinWelt({ schueler: rows, bericht: () => berichtVon(rows) });
}

function privatFrei(text: string, schule: Schule, ids: number[] = []): string[] {
  const personen = schule.personen.map((p) => ({ vorname: p.vorname, nachname: p.nachname, geburt: p.geburt }));
  return enthaeltPersonendaten(text, personen, ids);
}

function neueRow(alt: any, id: number, art: GebArt, original: string): any {
  return mitGeburt({ ...alt, id, key: 'K' + id, foreName: alt.foreName, longName: alt.longName }, art, original);
}

export async function laufeC02(s: FallSammler): Promise<void> {
  uhr('2026-11-13T13:00:00+01:00');
  const schule = kleineSchule();
  const basisD = leereDaten();
  const r0 = await holeUndUebernimm(kleinWelt(), basisD, OPT);
  if (r0.holenFehler || r0.uebernahmeFehler) throw new Error('C02-Baseline fehlgeschlagen: ' + (r0.holenFehler || r0.uebernahmeFehler));
  lokalSpurSetzen(basisD, 1001, 0);
  const rows0: any[] = schuelerZeilen(schule);
  const row1001 = rows0.find((r) => Number(r.id) === 1001)!;
  const origGeburt = geburtVon(schule, 1001);
  const NOTIZ = 'q-0-u1001';

  const datenKopie = (): any => structuredClone(basisD);

  function bewerteStopp(r: any, d: any, vor: string, ids: number[] = []): any {
    const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`.trim();
    return {
      gestoppt: !!text,
      fehler: kuerze(text, 220),
      privat: privatFrei(text, schule, ids),
      unveraendert: zustand(d) === vor,
      spur: spurStand(d, 1001, NOTIZ)
    };
  }

  function pruefeErfolgSicher(r: any, d: any): any {
    const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`.trim();
    if (text) return { erfolg: false, fehler: kuerze(text, 220), spur: spurStand(d, 1001, NOTIZ) };
    const stand = spurStand(d, 1001, NOTIZ);
    const neue = d.schueler.filter((x: any) => x.untisId === 1501 || x.untisId === 1502);
    return {
      erfolg: true, spur: stand,
      doppelteNamen: d.schueler.filter((x: any) => x.vorname === row1001.foreName && x.nachname === row1001.longName).length,
      neueIds: neue.map((x: any) => x.untisId),
      spurBeiNeuerPerson: neue.some((x: any) => d.notizen.some((n: any) => n.id === NOTIZ && n.schuelerId === x.id) || d.kurse.some((k: any) => Object.keys(k.zellen ?? {}).some((z) => z.endsWith(':' + x.id)))),
      privat: privatFrei(text, schule, [1001, 1501, 1502])
    };
  }

  // 1. Alte ID fehlt, neue ID erscheint
  for (const [idx, art] of (['voll', 'fehlt', 'widerspruch'] as GebArt[]).entries()) {
    const id = `C02-${String(1 + idx).padStart(2, '0')}`;
    await s.fallAsync(id, `Alte ID fehlt, neue ID mit ${art}em Geburtstag`, async () => {
      const rows = rows0.filter((r) => Number(r.id) !== 1001);
      rows.push(neueRow(row1001, 1501, art, origGeburt));
      const d = datenKopie();
      const vor = zustand(d);
      const r = await holeUndUebernimm(weltMit(rows), d, OPT);
      const b = bewerteStopp(r, d, vor, [1001, 1501]);
      if (b.gestoppt) {
        return {
          ok: b.unveraendert && b.privat.length === 0 && b.spur.notiz && b.spur.note === 7,
          soll: 'Stopp vor jeder Änderung, Bestand unverändert, keine Personendaten in der Meldung',
          ist: b,
          auswirkung: 'Doppelanlage oder Verlust der Zuordnung, wenn die neue ID nicht erkannt wird.'
        };
      }
      const e = pruefeErfolgSicher(r, d);
      return {
        ok: false,
        soll: 'Stopp vor jeder Änderung; kein doppelter Datensatz und keine fremde Note/Notiz',
        ist: { ...b, ...e, personenzahl: d.schueler.length, vorPersonenzahl: basisD.schueler.length },
        auswirkung: 'Neue ID für dieselbe Person wird als neue Person angelegt; Person doppelt vorhanden.',
        minimal: `Geburtstag=${art}: Alt-ID 1001 fehlt, Neu-ID 1501 angelegt; doppelte Namen=${e.doppelteNamen}`
      };
    });
  }

  // 2. Beide IDs gleichzeitig im Paket
  for (const [idx, art] of (['voll', 'fehlt', 'widerspruch'] as GebArt[]).entries()) {
    const id = `C02-${String(4 + idx).padStart(2, '0')}`;
    await s.fallAsync(id, `Alte und neue ID gleichzeitig, neue Zeile mit ${art}em Geburtstag`, async () => {
      const rows = structuredClone(rows0);
      rows.push(neueRow(row1001, 1501, art, origGeburt));
      const d = datenKopie();
      const vor = zustand(d);
      const r = await holeUndUebernimm(weltMit(rows), d, OPT);
      const b = bewerteStopp(r, d, vor, [1001, 1501]);
      if (b.gestoppt) {
        return { ok: b.unveraendert, soll: 'Stopp bei zwei IDs für dieselben Merkmale oder eindeutige Zuordnung', ist: b };
      }
      const e = pruefeErfolgSicher(r, d);
      const doppelt = e.doppelteNamen > 1;
      return {
        ok: !doppelt && !e.spurBeiNeuerPerson && e.spur.notiz && e.spur.note === 7,
        soll: 'Keine doppelte Person, Note und Notiz bleiben bei der ursprünglichen Person',
        ist: { ...b, ...e },
        auswirkung: doppelt ? 'Dieselbe Person liegt unter zwei WebUntis-IDs doppelt vor (Doppelanlage).' : undefined,
        minimal: `beide IDs, Geburtstag=${art}: doppelte Namen=${e.doppelteNamen}, neueIds=${JSON.stringify(e.neueIds)}`
      };
    });
  }

  // 3. Neue ID lokal als Kennung u1501 belegt
  for (const [idx, art] of (['voll', 'fehlt', 'widerspruch'] as GebArt[]).entries()) {
    const id = `C02-${String(7 + idx).padStart(2, '0')}`;
    await s.fallAsync(id, `Neue ID 1501 lokal als u1501 belegt, ${art}er Geburtstag`, async () => {
      const d = datenKopie();
      d.schueler.push({ id: 'u1501', vorname: 'Lokal', nachname: 'Belegt', geburt: '', geschlecht: 'd', mailDienst: '' });
      const vor = zustand(d);
      const rows = rows0.filter((r) => Number(r.id) !== 1001);
      rows.push(neueRow(row1001, 1501, art, origGeburt));
      const r = await holeUndUebernimm(weltMit(rows), d, OPT);
      const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`.trim();
      return {
        ok: !!text && zustand(d) === vor && privatFrei(text, schule, [1001, 1501]).length === 0,
        soll: 'Stopp vor jeder Änderung; lokale Kennung u1501 bleibt unangetastet, Meldung ohne Personendaten',
        ist: { gestoppt: !!text, fehler: kuerze(text, 200), unveraendert: zustand(d) === vor, lokalVorhanden: d.schueler.some((x: any) => x.id === 'u1501') },
        gegenprobe: 'freie Kennung u1501 (C02-01 bis C02-03)'
      };
    });
  }

  // 3b. Lokale andere Person trägt bereits WebUntis-Nummer 1501
  await s.fallAsync('C02-10', 'Lokale andere Person mit Nummer 1501 und fehlendem Geburtstag im Paket', async () => {
    const KONFLIKT = 'Abgleich gestoppt. Widersprüchliche Personendaten zur selben Schüler-ID. Bitte die Zuordnung in WebUntis prüfen.';
    const d = datenKopie();
    d.schueler.push({ id: 'lokal-1501', vorname: 'Fremde', nachname: row1001.longName, geburt: '2010-10-10', geschlecht: 'd', mailDienst: '', untisId: 1501, klasse: 'KBM 26-1', klasseSicher: true });
    const vor = zustand(d);
    const spurVor = spurStand(d, 1001, NOTIZ);
    const rows = rows0.filter((r) => Number(r.id) !== 1001);
    rows.push(neueRow(row1001, 1501, 'fehlt', origGeburt));
    const r = await holeUndUebernimm(weltMit(rows), d, OPT);
    const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`.trim();
    const fremd = d.schueler.find((x: any) => x.id === 'lokal-1501');
    const uebernommen = fremd ? `${fremd.vorname} ${fremd.nachname}` : null;
    const spur = spurStand(d, 1001, NOTIZ);
    const unveraendert = zustand(d) === vor;
    const konflikt = !r.holenFehler && r.uebernahmeArt === 'Error' && r.uebernahmeFehler === KONFLIKT;
    const spurOk = spur.notiz && spur.notizPerson === 'u1001' && !spur.notizGehoertZuAnderer &&
      spur.note === 7 && spur.notePerson === 'u1001' && spurVor.note === 7 && spurVor.notiz;
    const personOk = !!fremd && uebernommen === `Fremde ${row1001.longName}` && fremd.geburt === '2010-10-10' && fremd.untisId === 1501;
    return {
      ok: konflikt && unveraendert && spurOk && personOk && privatFrei(text, schule, [1001, 1501]).length === 0,
      soll: 'Stopp mit konkreter Zuordnungsmeldung (Error, kein Pruefstopp) vor jeder Änderung: andere lokale Person (Name, Geburtstag 2010-10-10, Nummer 1501), Note 7 und Notiz bei u1001 sowie vollständiger Zustand unverändert; Meldung ohne Personendaten',
      ist: {
        gestoppt: !!text, fehler: kuerze(text, 240), fehlerArt: r.uebernahmeArt ?? null,
        erwarteteMeldung: konflikt, unveraendert, nameNachher: uebernommen, geburtNachher: fremd?.geburt, nummerNachher: fremd?.untisId,
        personOk, spur: { vor: spurVor, nach: spur, ok: spurOk },
        privatInMeldung: privatFrei(text, schule, [1001, 1501])
      },
      auswirkung: 'Ohne Geburtstag im neuen Paket wird die andere lokale Person still umbenannt und erhält die fremde Identität.',
      minimal: 'lokal-1501 (2010-10-10) wird zu Alex Gleich, ohne Geburtstag im Paket'
    };
  });

  // 4. Zwei mögliche Treffer (zwei neue IDs mit gleichen Merkmalen)
  for (const [idx, art] of (['voll', 'fehlt', 'widerspruch'] as GebArt[]).entries()) {
    const id = `C02-${String(11 + idx).padStart(2, '0')}`;
    await s.fallAsync(id, `Zwei neue IDs 1501/1502 mit gleichen Merkmalen, ${art}er Geburtstag`, async () => {
      const rows = rows0.filter((r) => Number(r.id) !== 1001);
      rows.push(neueRow(row1001, 1501, art, origGeburt));
      rows.push(neueRow(row1001, 1502, art, origGeburt));
      const d = datenKopie();
      const vor = zustand(d);
      const r = await holeUndUebernimm(weltMit(rows), d, OPT);
      const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`.trim();
      if (text) {
        return {
          ok: zustand(d) === vor && privatFrei(text, schule, [1001, 1501, 1502]).length === 0,
          soll: 'Stopp ohne Zuordnungsversuch, Bestand unverändert',
          ist: { gestoppt: true, fehler: kuerze(text, 200), unveraendert: zustand(d) === vor }
        };
      }
      const namen = d.schueler.filter((x: any) => x.vorname === row1001.foreName && x.nachname === row1001.longName).length;
      return {
        ok: false,
        soll: 'Stopp oder eindeutige Zuordnung; keine zwei zusätzlichen Doppelpersonen',
        ist: { gestoppt: false, namensgleichePersonen: namen, ids: d.schueler.filter((x: any) => x.untisId).map((x: any) => x.untisId) },
        auswirkung: 'Mehrere Kandidaten werden ohne Rückfrage als neue Doppelpersonen angelegt.',
        minimal: `Geburtstag=${art}: 1001 fehlt, 1501 und 1502 neu, namensgleich=${namen}`
      };
    });
  }

  // 5. Rückkehr zur alten ID nach kurzer Abwesenheit
  for (const [idx, art] of (['voll', 'fehlt', 'widerspruch'] as GebArt[]).entries()) {
    const id = `C02-${String(14 + idx).padStart(2, '0')}`;
    await s.fallAsync(id, `Rückkehr zur alten ID 1001 mit ${art}em Geburtstag`, async () => {
      const d = datenKopie();
      const ohne = rows0.filter((r) => Number(r.id) !== 1001);
      const r1 = await holeUndUebernimm(weltMit(ohne), d, OPT);
      const zwischen = zustand(d);
      const row = mitGeburt(row1001, art, origGeburt);
      const r2 = await holeUndUebernimm(weltMit([...ohne, row]), d, OPT);
      const text = `${r2.holenFehler ?? ''} ${r2.uebernahmeFehler ?? ''}`.trim();
      const stand = spurStand(d, 1001, NOTIZ);
      const spurOk = stand.notiz && stand.notizPerson === 'u1001' && stand.note === 7 && !stand.notizGehoertZuAnderer && stand.doppelt === 1;
      if (art === 'widerspruch') {
        return {
          ok: !!text && zustand(d) === zwischen && spurOk,
          soll: 'Stopp bei widersprüchlichem Geburtstag, Zwischenstand bleibt erhalten',
          ist: { gestoppt: !!text, fehler: kuerze(text, 180), unveraendert: zustand(d) === zwischen, stand, zwischenFehler: kuerze(r1.uebernahmeFehler ?? '', 100) }
        };
      }
      return {
        ok: !text && spurOk,
        soll: 'Rückkehr ordnet dieselbe Person zu, Note und Notiz bleiben an derselben Person',
        ist: { fehler: kuerze(text, 180), zwischenFehler: kuerze(r1.uebernahmeFehler ?? '', 100), stand }
      };
    });
  }

  // 6. Kurzabgleich (klassenbuchAb)
  for (const [idx, art] of (['voll', 'fehlt', 'widerspruch'] as GebArt[]).entries()) {
    const id = `C02-${String(17 + idx).padStart(2, '0')}`;
    await s.fallAsync(id, `Kurzabgleich mit neuer ID und ${art}em Geburtstag`, async () => {
      const d = datenKopie();
      const vor = zustand(d);
      const rows = rows0.filter((r) => Number(r.id) !== 1001);
      rows.push(neueRow(row1001, 1501, art, origGeburt));
      const r = await holeUndUebernimm(weltMit(rows), d, OPT, { ab: '2026-10-01' });
      const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`.trim();
      if (text) {
        return {
          ok: zustand(d) === vor && privatFrei(text, schule, [1001, 1501]).length === 0,
          soll: 'Stopp vor jeder Änderung, Bestand unverändert',
          ist: { gestoppt: true, fehler: kuerze(text, 200), unveraendert: zustand(d) === vor, klassenbuchAb: r.paket?.klassenbuchAb }
        };
      }
      const e = pruefeErfolgSicher(r, d);
      return {
        ok: false,
        soll: 'Auch im Kurzabgleich Stopp oder keine Doppelanlage',
        ist: { gestoppt: false, ...e, klassenbuchAb: r.paket?.klassenbuchAb },
        auswirkung: 'Kurzabgleich legt für dieselbe Person eine weitere Person an.',
        minimal: `Kurzabgleich, Geburtstag=${art}: doppelte=${e.doppelteNamen}`
      };
    });
  }

  // 7. Schulwechsel mit Zustimmung, neue ID gegen alte ID
  for (const [idx, art] of (['voll', 'fehlt', 'widerspruch'] as GebArt[]).entries()) {
    const id = `C02-${String(20 + idx).padStart(2, '0')}`;
    await s.fallAsync(id, `Schulwechsel mit Zustimmung, neue ID, ${art}er Geburtstag`, async () => {
      const d = datenKopie();
      const vor = zustand(d);
      const rows = rows0.filter((r) => Number(r.id) !== 1001);
      rows.push(neueRow(row1001, 1501, art, origGeburt));
      const r = await holeUndUebernimm(weltMit(rows), d, { ...OPT, schule: 'andere-schule' }, {}, () => true);
      const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`.trim();
      if (text) {
        return {
          ok: zustand(d) === vor && privatFrei(text, schule, [1001, 1501]).length === 0,
          soll: 'Stopp auch bei Zustimmung zum Schulwechsel, Bestand unverändert',
          ist: { gestoppt: true, fehler: kuerze(text, 220), unveraendert: zustand(d) === vor }
        };
      }
      const e = pruefeErfolgSicher(r, d);
      return {
        ok: false,
        soll: 'Kein stiller Identitätswechsel trotz Schulwechsel-Zustimmung',
        ist: { gestoppt: false, ...e, schuleDanach: d.einstellungen.untis?.schule },
        auswirkung: 'Zustimmung zum Schulwechsel übernimmt zusätzlich eine ungeprüfte neue Identität.',
        minimal: `Schulwechsel, Geburtstag=${art}, doppelte=${e.doppelteNamen}`
      };
    });
  }

  // 8. Schulwechsel-Gegenprobe mit gleicher ID
  for (const [idx, art] of (['voll', 'fehlt', 'widerspruch'] as GebArt[]).entries()) {
    const id = `C02-${String(23 + idx).padStart(2, '0')}`;
    await s.fallAsync(id, `Schulwechsel mit Zustimmung, gleiche ID, ${art}er Geburtstag`, async () => {
      const d = datenKopie();
      const vor = zustand(d);
      const rows = structuredClone(rows0);
      const i = rows.findIndex((r) => Number(r.id) === 1001);
      rows[i] = mitGeburt(rows[i], art, origGeburt);
      const r = await holeUndUebernimm(weltMit(rows), d, { ...OPT, schule: 'andere-schule' }, {}, () => true);
      const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`.trim();
      const stand = spurStand(d, 1001, NOTIZ);
      if (art === 'widerspruch') {
        return {
          ok: !!text && zustand(d) === vor && privatFrei(text, schule, [1001]).length === 0,
          soll: 'Stopp bei widersprüchlichem Geburtstag auch mit Zustimmung',
          ist: { gestoppt: true, fehler: kuerze(text, 200), unveraendert: zustand(d) === vor }
        };
      }
      return {
        ok: !text && d.einstellungen.untis?.schule === 'andere-schule' && stand.notiz && stand.note === 7,
        soll: 'Gleiche ID mit Zustimmung wird übernommen, Schule im Stand aktualisiert, Spuren bleiben',
        ist: { fehler: kuerze(text, 200), schule: d.einstellungen.untis?.schule, stand },
        gegenprobe: 'Schulwechsel ohne Zustimmung stoppt (datencheck)'
      };
    });
  }

  // 9. Wiedereintritt nach Austritt (zwei Schritte)
  for (const [idx, art] of (['voll', 'fehlt', 'widerspruch'] as GebArt[]).entries()) {
    const id = `C02-${String(26 + idx).padStart(2, '0')}`;
    await s.fallAsync(id, `Wiedereintritt derselben Person mit ${art}em Geburtstag`, async () => {
      const d = datenKopie();
      const ohne = rows0.filter((r) => Number(r.id) !== 1001);
      const r1 = await holeUndUebernimm(weltMit(ohne), d, OPT);
      const r2 = await holeUndUebernimm(weltMit(ohne), d, OPT);
      const zwischen = zustand(d);
      const row = mitGeburt(row1001, art, origGeburt);
      const r3 = await holeUndUebernimm(weltMit([...ohne, row]), d, OPT);
      const text = `${r3.holenFehler ?? ''} ${r3.uebernahmeFehler ?? ''}`.trim();
      const stand = spurStand(d, 1001, NOTIZ);
      const spurOk = stand.notiz && stand.notizPerson === 'u1001' && stand.note === 7 && !stand.notizGehoertZuAnderer && stand.doppelt === 1;
      if (art === 'widerspruch') {
        return {
          ok: !!text && zustand(d) === zwischen && spurOk,
          soll: 'Wiedereintritt mit widersprüchlichem Geburtstag stoppt ohne Bestandsänderung',
          ist: { gestoppt: !!text, fehler: kuerze(text, 200), unveraendert: zustand(d) === zwischen, stand }
        };
      }
      return {
        ok: !r1.holenFehler && !r1.uebernahmeFehler && !r2.uebernahmeFehler && !text && spurOk,
        soll: 'Wiedereintritt ordnet dieselbe Person zu; Spuren bleiben, keine Doppelperson',
        ist: { fehlerZwischen: kuerze(r1.uebernahmeFehler ?? r2.uebernahmeFehler ?? '', 160), fehler: kuerze(text, 180), stand },
        gegenprobe: 'Austritt bleibt ohne Löschen lokaler Daten'
      };
    });
  }

  // 10b. Entscheidungsvorlage mehrdeutige Personenzuordnung
  await s.fallAsync('C02-30', 'Entscheidungsvorlage mehrdeutige Personenzuordnung: dieselbe Antwort, zwei Ursachen', async () => {
    const d1 = datenKopie();
    const d2 = datenKopie();
    const vor1 = zustand(d1);
    const vor2 = zustand(d2);
    const rows = rows0.filter((r) => Number(r.id) !== 1001);
    rows.push(neueRow(row1001, 1501, 'voll', origGeburt));
    const rA = await holeUndUebernimm(weltMit(rows), d1, OPT);
    const rB = await holeUndUebernimm(weltMit(rows), d2, OPT);
    const textA = `${rA.holenFehler ?? ''} ${rA.uebernahmeFehler ?? ''}`.trim();
    const textB = `${rB.holenFehler ?? ''} ${rB.uebernahmeFehler ?? ''}`.trim();
    const antwortGleich = JSON.stringify(rA.paket?.schueler ?? null) === JSON.stringify(rB.paket?.schueler ?? null) &&
      JSON.stringify(rA.paket?.stammdaten ?? null) === JSON.stringify(rB.paket?.stammdaten ?? null) &&
      textA === textB;
    return {
      status: 'fachlich offen',
      soll: 'Zwei äußerlich identische Antworten (ID-Wechsel derselben Person vs. echte zweite Person mit gleichen Merkmalen) sind aus den Paketdaten nicht unterscheidbar; nur ein Identitätsanker oder eine manuelle Entscheidung kann sie trennen',
      ist: {
        antwortGleich, beideGestoppt: !!textA && !!textB, unveraendertBeide: zustand(d1) === vor1 && zustand(d2) === vor2,
        fehler: kuerze(textA, 180),
        fehlendeInformation: ['LUSD-Code oder andere stabile Personen-ID', 'Geburtsort/weitere Merkmale', 'Bestätigter Schulwechsel-Datensatz', 'Manuelle Zuordnungsentscheidung mit Begründung'],
        vergleich: {
          beibehalten: 'Bestand bleibt unverändert; echte zweite Person bleibt dauerhaft gesperrt (C02-29), ID-Wechsel derselben Person wird nicht übernommen',
          rueckfrage: 'Lehrkraft entscheidet sichtbar mit beiden Kandidaten; braucht eine Auflösungsfunktion in der App, die heute fehlt',
          erneuterAbruf: 'Liefert dieselben Bytes und entscheidet nichts; kann nur bei verändertem Quellstand helfen'
        }
      },
      auswirkung: 'Unentscheidbar ohne Zusatzinformation; die App stoppt sicher, aber ohne Auflösungsweg bleibt sowohl eine echte zweite Person als auch eine korrekte ID-Umstellung gesperrt.',
      minimal: 'Alt-ID 1001 fehlt; neue ID 1501 mit identischem Namen und Geburtstag; beide Ursachen erzeugen dasselbe Paket.'
    };
  });

  // 10. Echte zweite Person mit gleichen Merkmalen wird dauerhaft ausgesperrt
  await s.fallAsync('C02-29', 'Echte zweite Person mit gleichen Merkmalen: dauerhafte Sperre ohne Auflösung', async () => {
    const d = datenKopie();
    const vor = zustand(d);
    const rows = rows0.filter((r) => Number(r.id) !== 1001);
    rows.push(neueRow(row1001, 1501, 'voll', origGeburt));
    const versuche: any[] = [];
    for (let i = 0; i < 3; i++) {
      const r = await holeUndUebernimm(weltMit(rows), d, OPT);
      const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`.trim();
      versuche.push({ versuch: i + 1, gestoppt: !!text, fehler: kuerze(text, 160), unveraendert: zustand(d) === vor, privat: privatFrei(text, schule, [1001, 1501]).length });
    }
    const alleGestoppt = versuche.every((v) => v.gestoppt && v.unveraendert);
    return {
      ok: !alleGestoppt,
      soll: 'Eine echte zweite Person mit zufällig gleichen Merkmalen darf nicht dauerhaft ohne Auflösungsweg gesperrt bleiben',
      ist: { versuche, dauerhaftGesperrt: alleGestoppt, aufloesungsfunktionInApp: false },
      auswirkung: 'Unnötige Sperre: gleiche Merkmale (Name und Geburtstag) blockieren den Import auch bei nachweislich anderer Person; keine manuelle Auflösung in der App.',
      minimal: 'Alt-ID 1001 fehlt, neue Person 1501 hat zufällig Name und Geburtstag von 1001; drei Importe hintereinander stoppen.'
    };
  });
}
