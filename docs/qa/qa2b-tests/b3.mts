// QA 2B · B3: Identität und Zuordnung (A1/DS-03/05).
// Schule/Konto, gleiche Nummer für andere Person, neue Nummer für dieselbe Person,
// Namensänderung, Zwillinge, fehlendes oder abweichendes Geburtsdatum.
import { uhr } from './welt.mts';
import { FallSammler } from './fall.mts';
import {
  kleinSitzung, kleinDaten, berichtCsv, SCHUELER, OPT, berichtZeile, holeUndUebernimm, webSchueler
} from './klein.mts';

type Row = typeof SCHUELER[number];

function berichtAus(rows: Row[], id: number): string {
  const klasse = id === 1 ? 'BFS 25-1' : 'FOS 26-1';
  return ['id\tforeName\tlongName\tklasse.name\tbirthDate\tattribute.Nachteilsausgleich',
    ...rows.filter((x) => x.klasse === klasse).map((x) => berichtZeile(x.id, x.vorname, x.nachname, klasse, x.birthDate))].join('\n');
}

function lokaleSpuren(d: any, id = 1001): { geburt: string; zelle: string; wert: number; notiz: string } {
  const s = d.schueler.find((x: any) => x.untisId === id)!;
  s.geburt = '2008-01-15';
  s.klasseSicher = true;
  const k = d.kurse.find((x: any) => x.klasse === 'BFS 25-1' && x.fach === 'Englisch') ?? d.kurse.find((x: any) => x.untis);
  const zelle = `${k.leistungen[0].id}:${s.id}`;
  k.zellen[zelle] = { wert: 7 };
  d.notizen.push({ id: 'b3-note', schuelerId: s.id, datum: '2026-11-13', text: 'bleibt bei derselben Person' });
  return { geburt: '2008-01-15', zelle, wert: 7, notiz: 'b3-note' };
}

function spurenStand(d: any, id = 1001) {
  const s = d.schueler.find((x: any) => x.untisId === id);
  const kurs = d.kurse.find((x: any) => x.id === d.kurse.find((k: any) => k.klasse === 'BFS 25-1' && k.fach === 'Englisch')?.id);
  const z = kurs?.zellen?.[`${kurs.leistungen[0].id}:u${id}`];
  return {
    person: s ? { name: `${s.vorname} ${s.nachname}`, geburt: s.geburt, klasse: s.klasse } : null,
    note: z?.wert ?? null,
    notiz: d.notizen.some((n: any) => n.schuelerId === `u${id}` && n.id === 'b3-note'),
    anzahl: d.schueler.filter((x: any) => x.untisId === id).length
  };
}

function pruefeIdentitaetsantwort(d: any, r: any, vor: string) {
  const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`;
  const gestoppt = !!(r.holenFehler || r.uebernahmeFehler);
  const zuordnung = /Widersprüchliche Personendaten|Zuordnung/.test(text);
  const stand = spurenStand(d, 1001);
  if (gestoppt) {
    return {
      ok: zuordnung && JSON.stringify(d) === vor,
      modus: 'stopp',
      zuordnung,
      unveraendert: JSON.stringify(d) === vor,
      fehler: text.slice(0, 180),
      stand
    };
  }
  const person = d.schueler.find((x: any) => x.untisId === 1001);
  const neuerName = person ? `${person.vorname} ${person.nachname}` : null;
  return {
    ok: neuerName === 'Neue Person' && stand.note !== 7 && !stand.notiz && stand.person?.geburt !== '2008-01-15',
    modus: 'erfolg',
    neuerName,
    stand
  };
}

async function basis() {
  uhr('2026-11-13T13:00:00+01:00');
  const d = kleinDaten('2026-11-13T13:00:00+01:00');
  const r = await holeUndUebernimm(kleinSitzung().sitzung, d, OPT);
  if (r.holenFehler || r.uebernahmeFehler) throw new Error('Baseline fehlgeschlagen: ' + (r.holenFehler || r.uebernahmeFehler));
  return d;
}

async function laufMit(
  d: any, rows: Row[], opt: any = OPT, fragen?: (t: string) => boolean
) {
  const sz = kleinSitzung({ schueler: rows, bericht: (id) => berichtAus(rows, id) });
  return holeUndUebernimm(sz.sitzung, d, opt, {}, fragen);
}

export async function laufeB3(s: FallSammler): Promise<void> {
  const d0 = await basis();
  const rowsNormal = structuredClone(SCHUELER);

  // Schule und Konto einzeln und zusammen, automatisch, manuell mit Abbruch, manuell mit Zustimmung
  const wechselFaelle: [string, string, any][] = [
    ['B3-01', 'Schule wechselt automatisch', { ...OPT, schule: 'andere-schule' }],
    ['B3-02', 'Konto wechselt automatisch', { ...OPT, benutzer: 'andere-lehrkraft' }],
    ['B3-03', 'Schule und Konto wechseln automatisch', { ...OPT, schule: 'andere-schule', benutzer: 'andere-lehrkraft' }]
  ];
  for (const [id, titel, opt] of wechselFaelle) {
    await s.fallAsync(id, titel + ': Warnung und kein Schreibzugriff', async () => {
      const d = structuredClone(d0);
      const vor = JSON.stringify(d);
      const r = await laufMit(d, rowsNormal, opt);
      const warnung = /Schule oder Benutzerkonto hat sich geändert/.test(r.uebernahmeFehler);
      return {
        ok: !!r.paket && !r.holenFehler && warnung && JSON.stringify(d) === vor,
        soll: 'Pruefstopp mit Warnung vor Schule/Konto, Bestand unverändert',
        ist: { holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler.slice(0, 180), unveraendert: JSON.stringify(d) === vor }
      };
    });
  }
  for (const [id, titel, opt] of wechselFaelle) {
    await s.fallAsync(id + 'M', titel + ': manueller Abbruch behält den Bestand', async () => {
      const d = structuredClone(d0);
      const vor = JSON.stringify(d);
      const r = await laufMit(d, rowsNormal, opt, () => false);
      return {
        ok: !!r.paket && !r.holenFehler && /Schule oder Benutzerkonto/.test(r.uebernahmeFehler) && JSON.stringify(d) === vor,
        soll: 'Abbruch im Dialog, Bestand unverändert',
        ist: { holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler.slice(0, 180), unveraendert: JSON.stringify(d) === vor }
      };
    });
  }
  await s.fallAsync('B3-04', 'Schule wechselt, Zustimmung übernimmt nur gleiche Personen', async () => {
    const d = structuredClone(d0);
    const r = await laufMit(d, rowsNormal, { ...OPT, schule: 'andere-schule' }, () => true);
    const p = d.schueler.find((x: any) => x.untisId === 1001);
    return {
      ok: !r.holenFehler && !r.uebernahmeFehler && p?.vorname === 'Alex' && d.einstellungen.untis?.schule === 'andere-schule',
      soll: 'nach Zustimmung neue Schule gespeichert, Person unverändert',
      ist: { fehler: r.holenFehler || r.uebernahmeFehler, person: p ? `${p.vorname} ${p.nachname}` : null, schule: d.einstellungen.untis?.schule }
    };
  });

  // Gleiche ID, andere Person (Identitätswechsel) mit lokalen Spuren
  const rowsNeu = structuredClone(SCHUELER).map((x) => x.id === 1001 ? { ...x, vorname: 'Neue', nachname: 'Person', birthDate: '' } : x);
  for (const [suffix, titel, fragen] of [
    ['', 'Identitätswechsel automatisch', undefined],
    ['M', 'Identitätswechsel manueller Abbruch', () => false],
    ['J', 'Identitätswechsel manuelle Zustimmung', () => true]
  ] as [string, string, ((t: string) => boolean) | undefined][]) {
    await s.fallAsync('B3-05' + suffix, titel + ': keine Übertragung von Geburtstag, Note und Notiz', async () => {
      const d = structuredClone(d0);
      lokaleSpuren(d, 1001);
      const vor = JSON.stringify(d);
      const r = await laufMit(d, rowsNeu, OPT, fragen);
      const pruefung = pruefeIdentitaetsantwort(d, r, vor);
      return {
        ok: pruefung.ok,
        soll: 'erwarteter Zuordnungsstopp mit vollständig unverändertem Bestand oder Erfolg ohne übernommene Noten und Notizen',
        ist: { holenFehler: r.holenFehler.slice(0, 180), uebernahmeFehler: r.uebernahmeFehler.slice(0, 180), pruefung },
        auswirkung: 'Lokale Bewertung und bestätigtes Geburtsdatum bleiben an der neuen Person hängen, wenn nur die ID gleich ist.'
      };
    });
  }
  // Identitaetswechsel bei gleicher Schule und Konto mit Zustimmung
  await s.fallAsync('B3-06', 'Identitätswechsel mit Schule/Konto-Wechsel und Zustimmung überträgt keine Note', async () => {
    const d = structuredClone(d0);
    lokaleSpuren(d, 1001);
    const vor = JSON.stringify(d);
    const r = await laufMit(d, rowsNeu, { ...OPT, schule: 'andere-schule' }, () => true);
    const pruefung = pruefeIdentitaetsantwort(d, r, vor);
    return {
      ok: pruefung.ok,
      soll: 'erwarteter Zuordnungsstopp mit vollständig unverändertem Bestand oder Erfolg ohne übernommene Noten und Notizen',
      ist: { holenFehler: r.holenFehler.slice(0, 180), uebernahmeFehler: r.uebernahmeFehler.slice(0, 180), pruefung }
    };
  });

  // Neue ID fuer dieselbe Person (DS-05)
  const rowsNeueId = structuredClone(SCHUELER).map((x) => x.id === 1001 ? { ...x, id: 1501, key: 'B1-neu' } : x);
  await s.fallAsync('B3-07', 'Neue ID für dieselbe Person erzeugt keine stille Doppelperson', async () => {
    const d = structuredClone(d0);
    lokaleSpuren(d, 1001);
    const r = await laufMit(d, rowsNeueId, OPT);
    const ehemals = d.schueler.filter((x: any) => x.vorname === 'Alex' && x.nachname === 'Gleich' && x.klasse === 'BFS 25-1');
    return {
      ok: !!r.uebernahmeFehler || ehemals.length <= 1,
      soll: 'Stopp, Warnung oder genau eine Person mit der lokalen Note',
      ist: { holenFehler: r.holenFehler, uebernahmeFehler: r.uebernahmeFehler.slice(0, 180), personen: ehemals.map((x: any) => ({ id: x.id, untisId: x.untisId, geburt: x.geburt })) },
      auswirkung: 'Alte und neue ID bleiben getrennt; Noten und Fehlzeiten verteilen sich auf zwei Datensätze.'
    };
  });

  // Namensänderung als Gegenprobe
  const rowsName = structuredClone(SCHUELER).map((x) => x.id === 1001 ? { ...x, nachname: 'Neuname' } : x);
  await s.fallAsync('B3-08', 'Reine Namensänderung wird übernommen und behält lokale Spuren', async () => {
    const d = structuredClone(d0);
    lokaleSpuren(d, 1001);
    const r = await laufMit(d, rowsName, OPT);
    const stand = spurenStand(d, 1001);
    return {
      ok: !r.holenFehler && !r.uebernahmeFehler && stand.person?.name === 'Alex Neuname' && stand.person?.geburt === '2008-01-15' && stand.note === 7 && stand.notiz,
      soll: 'Name aktualisiert, Geburtstag, Note und Notiz bleiben',
      ist: { fehler: r.holenFehler || r.uebernahmeFehler, stand }
    };
  });

  // Zwillinge: gleicher Name, verschiedene IDs und Geburtstage
  await s.fallAsync('B3-09', 'Zwillinge mit gleichem Namen behalten getrennte Identitäten und Noten', async () => {
    const d = structuredClone(d0);
    const s1 = d.schueler.find((x: any) => x.untisId === 1001);
    const s2 = d.schueler.find((x: any) => x.untisId === 1002);
    const k1 = d.kurse.find((x: any) => x.klasse === 'BFS 25-1' && x.fach === 'Englisch')!;
    const k2 = d.kurse.find((x: any) => x.klasse === 'FOS 26-1' && x.fach === 'Englisch')!;
    s1.geburt = '2008-01-15'; s2.geburt = '2008-04-05';
    k1.zellen[`${k1.leistungen[0].id}:${s1.id}`] = { wert: 8 };
    k2.zellen[`${k2.leistungen[0].id}:${s2.id}`] = { wert: 12 };
    const r = await laufMit(d, structuredClone(SCHUELER), OPT);
    const n1 = d.kurse.find((x: any) => x.id === k1.id)?.zellen[`${k1.leistungen[0].id}:${s1.id}`]?.wert;
    const n2 = d.kurse.find((x: any) => x.id === k2.id)?.zellen[`${k2.leistungen[0].id}:${s2.id}`]?.wert;
    return {
      ok: !r.holenFehler && !r.uebernahmeFehler && n1 === 8 && n2 === 12 && d.schueler.filter((x: any) => x.nachname === 'Gleich').length === 2,
      soll: 'zwei getrennte Alex Gleich, Noten bleiben 8 und 12',
      ist: { fehler: r.holenFehler || r.uebernahmeFehler, n1, n2, personen: d.schueler.filter((x: any) => x.nachname === 'Gleich').map((x: any) => [x.untisId, x.geburt]) }
    };
  });

  // Fehlendes und abweichendes Geburtsdatum
  await s.fallAsync('B3-10', 'Fehlendes Geburtsdatum löscht bestätigten Geburtstag nicht', async () => {
    const d = structuredClone(d0);
    lokaleSpuren(d, 1001);
    const rows = structuredClone(SCHUELER).map((x) => x.id === 1001 ? { ...x, birthDate: '' } : x);
    const r = await laufMit(d, rows, OPT);
    const stand = spurenStand(d, 1001);
    return { ok: !r.holenFehler && !r.uebernahmeFehler && stand.person?.geburt === '2008-01-15', soll: 'Geburtstag bleibt 2008-01-15', ist: { fehler: r.holenFehler || r.uebernahmeFehler, stand } };
  });
  await s.fallAsync('B3-11', 'Abweichendes Geburtsdatum auf gleicher ID wird nicht still überschrieben', async () => {
    const d = structuredClone(d0);
    lokaleSpuren(d, 1001);
    const vor = JSON.stringify(d);
    const rows = structuredClone(SCHUELER).map((x) => x.id === 1001 ? { ...x, birthDate: '2009-09-09' } : x);
    const r = await laufMit(d, rows, OPT);
    const stand = spurenStand(d, 1001);
    const text = `${r.holenFehler ?? ''} ${r.uebernahmeFehler ?? ''}`;
    const gestoppt = !!(r.holenFehler || r.uebernahmeFehler);
    const ok = gestoppt
      ? /Widersprüchliche Personendaten|Zuordnung/.test(text) && JSON.stringify(d) === vor
      : stand.person?.geburt === '2008-01-15' && stand.note === 7 && stand.notiz;
    return {
      ok,
      soll: 'erwarteter Zuordnungsstopp mit unverändertem Bestand oder bestätigtes Datum und lokale Spuren bleiben erhalten',
      ist: { holenFehler: r.holenFehler.slice(0, 180), uebernahmeFehler: r.uebernahmeFehler.slice(0, 180), gestoppt, stand },
      auswirkung: 'Ein abweichendes Geburtsdatum derselben ID ersetzt still das bestätigte Datum, ohne Identitätsprüfung.'
    };
  });
}