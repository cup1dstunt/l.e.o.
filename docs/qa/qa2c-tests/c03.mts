// QA 2C · C03: Datei- und WebUntis-Import in beiden Reihenfolgen (B4-06/07/08,
// B8-V8), CSV-Formate, Vorschau/Bestätigung/Abbruch/Wiederholung, feldweiser
// Vergleich und der Diagnosebefund „Stammdaten GH alle Treffer: 1/17“.
import { FallSammler } from './fall.mts';
import {
  uhr, beispielBasis, tabellenText, paketAus, OPT4, OPT, kuerze, zustand, enthaeltPersonendaten, fehlerArt
} from './hilfen.mts';
import { stammdatenPruefen, stammdatenAnwenden, findeSchueler, nameNorm } from '../../../app/src/lib/stammdaten.ts';
import { uebernehmen } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';
import { fantasieDaten } from '../../../app/tests/fantasie.ts';

function person(d: any, vorname: string, nachname: string): any {
  return d.schueler.find((s: any) => s.vorname === vorname && s.nachname === nachname);
}
function personen(d: any, vorname: string, nachname: string): any[] {
  return d.schueler.filter((s: any) => s.vorname === vorname && s.nachname === nachname);
}
function neueAufnehmen(v: any): any {
  const aufnehmen: Record<string, number[]> = {};
  for (const g of v.neu) aufnehmen[g.kursId] = g.zeilen.map((_: any, i: number) => i);
  return aufnehmen;
}

export async function laufeC03(s: FallSammler): Promise<void> {
  uhr('2026-11-13T13:00:00+01:00');

  // 1. Formatmatrix: Semikolon, Tab, Komma, BOM, Anführungszeichen, leere Felder, Datumsformate
  const formate: { id: string; name: string; text: (rows: any[]) => string; rows: any[]; erwartet: string[] }[] = [
    {
      id: 'C03-01', name: 'Semikolon, deutsche Spalten, TT.MM.JJJJ',
      rows: [
        { Nachname: 'Müller-Lüdenscheidt', Vorname: 'Zoë', Klasse: '2FOS 25-1', Geburtsdatum: '03.02.2008' },
        { Nachname: 'Öztürk', Vorname: 'Jürgen', Klasse: '2FOS 25-1', Geburtsdatum: '04.03.2008' }
      ],
      text: (rows) => tabellenText(rows, ';'),
      erwartet: ['2008-02-03', '2008-03-04']
    },
    {
      id: 'C03-02', name: 'Tab, WebUntis-Spalten, JJJJMMTT, Anführungszeichen',
      rows: [
        { id: '4001', foreName: 'Zoë', longName: 'Müller-Lüdenscheidt', 'klasse.name': '2FOS 25-1', birthDate: '20080203', 'attribute.Nachteilsausgleich': '' },
        { id: '4002', foreName: 'Jürgen', longName: 'Öztürk', 'klasse.name': '2FOS 25-1', birthDate: '20080304', 'attribute.Nachteilsausgleich': '' }
      ],
      text: (rows) => tabellenText(rows, '\t', { quote: true }),
      erwartet: ['2008-02-03', '2008-03-04']
    },
    {
      id: 'C03-03', name: 'Komma mit BOM, ISO-Datum, leeres Geburtsdatum in zweiter Zeile',
      rows: [
        { Nachname: 'Müller-Lüdenscheidt', Vorname: 'Zoë', Klasse: '2FOS 25-1', Geburtsdatum: '2008-02-03' },
        { Nachname: 'Öztürk', Vorname: 'Jürgen', Klasse: '2FOS 25-1', Geburtsdatum: '' }
      ],
      text: (rows) => tabellenText(rows, ',', { bom: true }),
      erwartet: ['2008-02-03', '']
    },
    {
      id: 'C03-04', name: 'Semikolon mit gequotetem Komma im Nachnamen und leerem Feld',
      rows: [
        { Nachname: 'Müller, Lüdenscheidt', Vorname: 'Zoë', Klasse: '2FOS 25-1', Geburtsdatum: '03.02.2008' },
        { Nachname: 'Öztürk', Vorname: 'Jürgen', Klasse: '2FOS 25-1', Geburtsdatum: '04.03.2008' }
      ],
      text: (rows) => tabellenText(rows, ';', { quote: true }),
      erwartet: ['2008-02-03', '2008-03-04']
    },
    {
      id: 'C03-05', name: 'Tab mit BOM und fehlender letzter Spalte',
      rows: [
        { Nachname: 'Müller-Lüdenscheidt', Vorname: 'Zoë', Klasse: '2FOS 25-1', Geburtsdatum: '03.02.2008' },
        { Nachname: 'Öztürk', Vorname: 'Jürgen', Klasse: '2FOS 25-1', Geburtsdatum: '2008-03-04' }
      ],
      text: (rows) => tabellenText(rows, '\t', { bom: true, kopf: ['Nachname', 'Vorname', 'Klasse', 'Geburtsdatum'] }),
      erwartet: ['2008-02-03', '2008-03-04']
    },
    {
      id: 'C03-06', name: 'Ungültiges Datum 31.02.2008 und leere Zeile',
      rows: [
        { Nachname: 'Müller-Lüdenscheidt', Vorname: 'Zoë', Klasse: '2FOS 25-1', Geburtsdatum: '31.02.2008' },
        { Nachname: 'Öztürk', Vorname: 'Jürgen', Klasse: '2FOS 25-1', Geburtsdatum: '2008-03-04' }
      ],
      text: (rows) => tabellenText(rows, ';'),
      erwartet: ['', '2008-03-04']
    }
  ];
  for (const f of formate) {
    await s.fallAsync(f.id, `CSV-Format: ${f.name}`, async () => {
      const d = beispielBasis();
      const text = f.text(f.rows);
      const v = stammdatenPruefen(d, text, undefined, '2026-11-13');
      const gruppe = v.neu.find((g: any) => g.kursId === 'k-fos');
      const vorher = d.schueler.length;
      const a = stammdatenAnwenden(d, v, { aufnehmen: gruppe ? { [gruppe.kursId]: gruppe.zeilen.map((_: any, i: number) => i) } : {} });
      const created = f.rows.map((r) => {
        const vorname = r.Vorname ?? r.foreName;
        const nachname = r.Nachname ?? r.longName;
        return person(d, vorname, nachname);
      });
      const geburten = created.map((x) => x?.geburt ?? null);
      const ok = v.fehlt.length === 0 && v.gelesen === f.rows.length && (gruppe?.zeilen.length ?? 0) === f.rows.length &&
        a.neu === f.rows.length && d.schueler.length === vorher + f.rows.length &&
        JSON.stringify(geburten) === JSON.stringify(f.erwartet) &&
        created.every((x) => x?.herkunft === 'datei' && x?.klasse === '2FOS 25-1');
      return {
        ok,
        soll: '2 neue Zeilen erkannt, exakt als Personen mit Geburtsdatum und herkunft datei angelegt',
        ist: {
          gelesen: v.gelesen, fehlt: v.fehlt, vorschauNeu: v.neu.map((g: any) => [g.kursId, g.zeilen.length]),
          vorschauZeilen: gruppe?.zeilen.map((z: any) => ({ vorname: z.vorname, nachname: z.nachname, geburt: z.geburt, klasse: z.klasse })) ?? [],
          angewendet: a, vorher, nachher: d.schueler.length, geburten, erwartet: f.erwartet
        }
      };
    });
  }

  // 2. Vorschau, Bestätigung, Abbruch, Wiederholung und feldweiser Vergleich
  await s.fallAsync('C03-07', 'Vorschau, Abbruch, Bestätigung und Wiederholung ohne Doppelperson', async () => {
    const d = beispielBasis();
    const rows = [
      { Nachname: 'Müller-Lüdenscheidt', Vorname: 'Zoë', Klasse: '2FOS 25-1', Geburtsdatum: '03.02.2008' },
      { Nachname: 'Öztürk', Vorname: 'Jürgen', Klasse: '2FOS 25-1', Geburtsdatum: '04.03.2008' }
    ];
    const text = tabellenText(rows, ';');
    const vor = zustand(d);
    const v = stammdatenPruefen(d, text, undefined, '2026-11-13');
    const abbruchUnveraendert = zustand(d) === vor;
    const gruppe = v.neu.find((g: any) => g.kursId === 'k-fos');
    const a = stammdatenAnwenden(d, v, { aufnehmen: neueAufnehmen(v) });
    const nachErstem = d.schueler.length;
    const feldStand = rows.map((r) => {
      const p = person(d, r.Vorname, r.Nachname);
      return { vorhanden: !!p, geburt: p?.geburt, klasse: p?.klasse, herkunft: p?.herkunft };
    });
    const v2 = stammdatenPruefen(d, text, undefined, '2026-11-13');
    const a2 = stammdatenAnwenden(d, v2);
    const ok = abbruchUnveraendert && v.neu.length === 1 && gruppe.zeilen.length === 2 && a.neu === 2 &&
      nachErstem === 2 + (vor ? JSON.parse(vor).schueler.length : 0) &&
      feldStand.every((x, i) => x.vorhanden && x.geburt === (i === 0 ? '2008-02-03' : '2008-03-04') && x.klasse === '2FOS 25-1' && x.herkunft === 'datei') &&
      v2.treffer.length === 2 && v2.neu.length === 0 && a2.neu === 0 && d.schueler.length === nachErstem;
    return {
      ok,
      soll: 'Abbruch ändert nichts; Bestätigung legt genau 2 Personen mit Feldern an; Wiederholung erkennt 2 Treffer ohne Neuanlage',
      ist: { vorschauNeu: v.neu.map((g: any) => [g.kursId, g.zeilen.length]), angewendet: a, feldStand, wiederholung: { treffer: v2.treffer.length, neu: v2.neu.length, angewendet: a2, anzahl: d.schueler.length } }
    };
  });

  await s.fallAsync('C03-08', 'Vorschau entspricht späteren Änderungen an bestehenden Treffern feldweise', async () => {
    const d = beispielBasis();
    uebernehmen(d, paketAus([{ id: 4001, vorname: 'Vorschau', nachname: 'Test', geburt: '2008-05-05', klasse: '2FOS 25-1' }]), OPT4);
    const p0 = person(d, 'Vorschau', 'Test');
    const rows = [{ Nachname: 'Test', Vorname: 'Vorschau', Klasse: '2FOS 25-1', Geburtsdatum: '05.05.2008', Mail: 'vorschau.test@osz-lus.de', Nachteilsausgleich: 'ja' }];
    const v = stammdatenPruefen(d, tabellenText(rows, ';'), undefined, '2026-11-13');
    const a = stammdatenAnwenden(d, v);
    const p1 = person(d, 'Vorschau', 'Test');
    const ok = v.treffer.length === 1 && a.zugeordnet === 1 && a.neu === 0 && a.geburt === 0 && a.mail === 1 &&
      p0?.id === p1?.id && p1?.mailDienst === 'vorschau.test@osz-lus.de' && p1?.nta === 'Nachteilsausgleich (laut WebUntis)' && p1?.geburt === '2008-05-05';
    return {
      ok,
      soll: '1 Treffer, 0 neue; nur Mail und NTA ändern sich, Geburtstag bleibt bestätigt',
      ist: { treffer: v.treffer.length, vorschauZeile: v.treffer[0]?.zeile, angewendet: a, vor: { id: p0?.id, geburt: p0?.geburt, mail: p0?.mailDienst, nta: p0?.nta }, nach: { id: p1?.id, geburt: p1?.geburt, mail: p1?.mailDienst, nta: p1?.nta } }
    };
  });

  // 3. Widersprüchliches Geburtsdatum in beiden Reihenfolgen (B4-06, B4-07, B8-V8)
  await s.fallAsync('C03-09', 'WebUntis zuerst, Datei mit widersprüchlichem Geburtsdatum überschreibt nicht still', async () => {
    const d = beispielBasis();
    uebernehmen(d, paketAus([{ id: 4001, vorname: 'Zoë', nachname: 'Müller-Lüdenscheidt', geburt: '2008-02-03', klasse: '2FOS 25-1' }]), OPT4);
    const vorPerson = person(d, 'Zoë', 'Müller-Lüdenscheidt');
    const vorGeburt = vorPerson?.geburt;
    const vor = zustand(d);
    const v: any = stammdatenPruefen(d, tabellenText([{ id: '4001', foreName: 'Zoë', longName: 'Müller-Lüdenscheidt', 'klasse.name': '2FOS 25-1', birthDate: '12.12.2009' }], '\t'), undefined, '2026-11-13');
    const a = stammdatenAnwenden(d, v);
    const nach = person(d, 'Zoë', 'Müller-Lüdenscheidt');
    const konflikt = v.konflikte === 1 && v.treffer.length === 0 && v.neu.length === 0;
    const unveraendert = zustand(d) === vor;
    const ok = konflikt && unveraendert && nach?.geburt === vorGeburt && a.geburt === 0 &&
      personen(d, 'Zoë', 'Müller-Lüdenscheidt').length === 1;
    return {
      ok,
      soll: 'Widerspruch wird in der Vorschau als Konflikt (1) gemeldet, weder Treffer noch Neuanlage; vollständiger Zustand und bestätigter Geburtstag bleiben unverändert',
      ist: { treffer: v.treffer.length, neu: v.neu.length, konflikte: v.konflikte ?? null, vorschauGeburt: v.treffer[0]?.zeile.geburt ?? null, angewendet: a, unveraendert, vorGeburt, nachGeburt: nach?.geburt, personen: personen(d, 'Zoë', 'Müller-Lüdenscheidt').length },
      auswirkung: 'Ein bestätigter Geburtstag wird ohne sichtbare Entscheidung durch ein widersprüchliches Dateidatum ersetzt.',
      minimal: 'WebUntis: id 4001, Geburt 2008-02-03; Datei: gleicher Name, Geburt 2009-12-12 -> Treffer=1, Geburt danach 2009-12-12.'
    };
  });

  await s.fallAsync('C03-10', 'Datei zuerst, WebUntis mit widersprüchlichem Geburtsdatum: Stoppmeldung und Zustandsgleichheit', async () => {
    const KONFLIKT = 'Abgleich gestoppt. Widersprüchliche Personendaten zur selben Schüler-ID. Bitte die Zuordnung in WebUntis prüfen.';
    const vorbereiten = () => {
      const d = beispielBasis();
      const v = stammdatenPruefen(d, tabellenText([{ Nachname: 'Müller-Lüdenscheidt', Vorname: 'Zoë', Klasse: '2FOS 25-1', Geburtsdatum: '03.02.2008' }], ';'), undefined, '2026-11-13');
      stammdatenAnwenden(d, v, { aufnehmen: neueAufnehmen(v) });
      return d;
    };
    // Konfliktfall: WebUntis liefert abweichendes Geburtsdatum zu derselben Person.
    const d = vorbereiten();
    const vorPerson = person(d, 'Zoë', 'Müller-Lüdenscheidt');
    const vorId = vorPerson?.id;
    const vorGeburt = vorPerson?.geburt;
    const vor = zustand(d);
    let konfliktFehler = '';
    let konfliktArt: string | null = null;
    try {
      uebernehmen(d, paketAus([{ id: 4001, vorname: 'Zoë', nachname: 'Müller-Lüdenscheidt', geburt: '2009-12-12', klasse: '2FOS 25-1' }]), OPT4);
    } catch (e) {
      konfliktFehler = e instanceof Error ? e.message : String(e);
      konfliktArt = fehlerArt(e);
    }
    const nach = person(d, 'Zoë', 'Müller-Lüdenscheidt');
    const unveraendert = zustand(d) === vor;
    const meldungOk = konfliktArt === 'Error' && konfliktFehler === KONFLIKT;
    const bestandOk = unveraendert && nach?.id === vorId && nach?.geburt === vorGeburt && nach?.untisId === undefined &&
      personen(d, 'Zoë', 'Müller-Lüdenscheidt').length === 1;
    const konfliktOk = meldungOk && bestandOk;

    // Gültige Gegenprobe, immer separat: gleiches Geburtsdatum ordnet dieselbe Person zu.
    let gegenFehler = '';
    let gegenArt: string | null = null;
    const dG = vorbereiten();
    const vorPersonG = person(dG, 'Zoë', 'Müller-Lüdenscheidt');
    let nachG: any = null;
    try {
      uebernehmen(dG, paketAus([{ id: 4001, vorname: 'Zoë', nachname: 'Müller-Lüdenscheidt', geburt: '2008-02-03', klasse: '2FOS 25-1' }]), OPT4);
    } catch (e) {
      gegenFehler = e instanceof Error ? e.message : String(e);
      gegenArt = fehlerArt(e);
    }
    nachG = person(dG, 'Zoë', 'Müller-Lüdenscheidt');
    const gegenOk = !gegenFehler && nachG?.id === vorPersonG?.id && nachG?.untisId === 4001 &&
      nachG?.geburt === '2008-02-03' && personen(dG, 'Zoë', 'Müller-Lüdenscheidt').length === 1;

    return {
      ok: konfliktOk && gegenOk,
      soll: 'Beim Widerspruch (ID 4001, gleicher Name, Geburt 2009-12-12 statt 2008-02-03) Stopp mit Zuordnungsmeldung (Error, kein Pruefstopp) und vollständig unverändertem Zustand; gültige Gegenprobe mit gleichem Geburtsdatum ordnet dieselbe Person zu',
      ist: {
        konflikt: { ok: konfliktOk, gestoppt: !!konfliktFehler, fehler: kuerze(konfliktFehler, 240), fehlerArt: konfliktArt, erwarteteMeldung: meldungOk, unveraendert, vorId, nachId: nach?.id, vorGeburt, nachGeburt: nach?.geburt, untisIdNachher: nach?.untisId, anzahl: personen(d, 'Zoë', 'Müller-Lüdenscheidt').length },
        gegenprobe: { ok: gegenOk, fehler: kuerze(gegenFehler, 200), fehlerArt: gegenArt, vorId: vorPersonG?.id, nachId: nachG?.id, nachGeburt: nachG?.geburt, untisId: nachG?.untisId, anzahl: personen(dG, 'Zoë', 'Müller-Lüdenscheidt').length }
      },
      auswirkung: konfliktOk && gegenOk ? undefined : 'Abweichendes WebUntis-Geburtsdatum ersetzt still das aus der Datei bestätigte Datum oder der Stopp lässt sich nicht als erwartete Zuordnungsmeldung mit unverändertem Bestand bestätigen.',
      minimal: 'Datei: Zoë Müller-Lüdenscheidt, 2008-02-03; WebUntis: id 4001, gleicher Name, 2009-12-12.'
    };
  });

  await s.fallAsync('C03-11', 'Umlaut- und Bindestrich-Schreibweise zwischen Datei und WebUntis', async () => {
    const d = beispielBasis();
    const v = stammdatenPruefen(d, tabellenText([{ Nachname: 'Müller-Lüdenscheidt', Vorname: 'Zoë', Klasse: '2FOS 25-1', Geburtsdatum: '03.02.2008' }], ';'), undefined, '2026-11-13');
    stammdatenAnwenden(d, v, { aufnehmen: neueAufnehmen(v) });
    const vor = d.schueler.length;
    uebernehmen(d, paketAus([{ id: 4001, vorname: 'Zoe', nachname: 'Mueller-Luedenscheidt', geburt: '2008-02-03', klasse: '2FOS 25-1' }]), OPT4);
    const alle = [...personen(d, 'Zoë', 'Müller-Lüdenscheidt'), ...personen(d, 'Zoe', 'Mueller-Luedenscheidt')];
    return {
      ok: d.schueler.length === vor && alle.length === 1,
      soll: 'eine Person trotz Umlaut-/Bindestrich-Schreibweise',
      ist: { vor, nach: d.schueler.length, personen: alle.map((x: any) => ({ id: x.id, name: `${x.vorname} ${x.nachname}`, untisId: x.untisId, geburt: x.geburt })) },
      auswirkung: 'Die WebUntis-Zuordnung vergleicht nur klein und getrimmt, nicht namensnormalisiert; daraus entsteht eine Doppelperson.',
      minimal: 'Datei: Zoë Müller-Lüdenscheidt; WebUntis: id 4001, Zoe Mueller-Luedenscheidt -> 2 Personen.'
    };
  });

  await s.fallAsync('C03-12', 'B8-V8: 25 Varianten widersprüchliches Geburtsdatum WebUntis zuerst', async () => {
    const d0 = beispielBasis();
    let fehler = 0, ueberschrieben = 0;
    const minimal: any[] = [];
    for (let k = 0; k < 25; k++) {
      const id = 6000 + k;
      const vorname = 'Vorn' + k;
      const nachname = 'Nam' + k;
      const d = structuredClone(d0);
      uebernehmen(d, paketAus([{ id, vorname, nachname, geburt: '2008-02-02', klasse: '2FOS 25-1' }]), OPT4);
      const vor = person(d, vorname, nachname)?.geburt;
      const v = stammdatenPruefen(d, tabellenText([{ id: String(id), foreName: vorname, longName: nachname, 'klasse.name': '2FOS 25-1', birthDate: '12.12.2009' }], '\t'), undefined, '2026-11-13');
      const matched = v.treffer.length;
      stammdatenAnwenden(d, v);
      const nach = person(d, vorname, nachname)?.geburt;
      if (matched > 0 && nach !== vor) {
        ueberschrieben++;
        if (minimal.length < 3) minimal.push({ id, vor, nach, matched, vorschauGeburt: v.treffer[0]?.zeile.geburt });
      }
      // gültige Gegenprobe mit gleichem Datum muss treffen und nicht ändern
      const dG = structuredClone(d0);
      uebernehmen(dG, paketAus([{ id, vorname, nachname, geburt: '2008-02-02', klasse: '2FOS 25-1' }]), OPT4);
      const vG = stammdatenPruefen(dG, tabellenText([{ id: String(id), foreName: vorname, longName: nachname, 'klasse.name': '2FOS 25-1', birthDate: '02.02.2008' }], '\t'), undefined, '2026-11-13');
      stammdatenAnwenden(dG, vG);
      const sG = person(dG, vorname, nachname);
      if (!(vG.treffer.length === 1 && sG?.geburt === '2008-02-02')) fehler++;
    }
    return {
      ok: ueberschrieben === 0 && fehler === 0,
      soll: 'kein stilles Überschreiben in 25 Varianten; gleiche Daten treffen korrekt',
      ist: { varianten: 25, ueberschrieben, gegenprobenFehler: fehler, minimal },
      auswirkung: 'Jede widersprüchliche Datei überschreibt den WebUntis-Geburtstag (125/125 in B8-V8).',
      minimal: minimal[0]
    };
  });

  // 4. Der bestehende Diagnosebefund „Stammdaten GH alle Treffer: 1/17“
  await s.fallAsync('C03-13', 'Diagnosebefund Stammdaten GH alle Treffer: 1/17 ursächlich geklärt', async () => {
    const d = fantasieDaten(new Date('2026-11-27T10:00:00'));
    const gh = d.kurse.find((x: any) => x.id === 'f-gh')!;
    const schueler = gh.schueler.map((id: string) => d.schueler.find((s: any) => s.id === id)!);
    const zeilen = schueler.map((s: any) => `${s.nachname};${s.vorname};${s.klasse};01.02.2007`);
    zeilen.push('Neumann;Jasper;GH 25-2;03.03.2006');
    const v = stammdatenPruefen(d, 'Nachname;Vorname;Klasse;Geburtsdatum\n' + zeilen.join('\n'), undefined, '2026-11-27');
    const trefferIds = v.treffer.map((t: any) => t.schuelerId);
    const trefferPersonen = trefferIds.map((id: string) => d.schueler.find((s: any) => s.id === id)!);
    const abweichendeGeburten = schueler.filter((s: any) => !trafferGeburtPasst(s));
    function trafferGeburtPasst(s: any): boolean {
      return !s.geburt || s.geburt === '2007-02-01';
    }
    const ok = v.treffer.length === 1 && trefferPersonen.every((s: any) => !s.geburt || s.geburt === '2007-02-01') &&
      abweichendeGeburten.length === 16;
    return {
      ok,
      soll: 'Befund reproduziert und getrennt erklärt: 1/17 entsteht durch einheitliches Platzhalter-Geburtsdatum 01.02.2007 im Test gegen 16 bekannte abweichende Geburtsdaten (geburtPasst), nicht durch den untisId-Kurzschluss von B4-06',
      ist: {
        treffer: v.treffer.length, von: gh.schueler.length, neu: v.neu.map((g: any) => [g.kursId, g.zeilen.length]), ignoriert: v.ignoriert,
        trefferPersonen: trefferPersonen.map((s: any) => ({ id: s.id, geburt: s.geburt })), abweichendeBekannteGeburten: abweichendeGeburten.length,
        testGeburt: '2007-02-01', testeHeader: 'Nachname;Vorname;Klasse;Geburtsdatum',
        klassifikation: 'Testfehler/Diagnose: fantasie.test.ts setzt für alle 17 Schüler 01.02.2007 als Geburtsdatum. 16 bekannte Geburtsdaten weichen ab; findeSchueler/geburtPasst lehnt sie ab. Ein Schüler ohne Geburtstag passt. Dieselbe Hilfsfunktion (findeSchueler) ist beteiligt, aber die Ursache ist nicht der untisId-Kurzschluss aus B4-06 (ohne ID, konservative Ablehnung).'
      },
      auswirkung: 'Kein Produktdatenverlust in diesem Test; der Test erwartet fälschlich 17 Treffer trotz widersprüchlicher Geburtstagsangabe.',
      minimal: '17 Zeilen GH mit Geburt 01.02.2007; 16 Schüler haben anderes Geburtsdatum -> 1 Treffer (der Schüler ohne Geburtsdatum).'
    };
  });

  // 5. Rückkehr/Wechsel über Datei (B4-09) und Gegenprobe gleiche Daten
  await s.fallAsync('C03-14', 'Wechsel und Rückkehr über Datei behalten dieselbe Person', async () => {
    const d = beispielBasis();
    const r1 = [{ Nachname: 'Wechsel', Vorname: 'Kind', Klasse: '2FOS 25-1', Geburtsdatum: '04.04.2008' }];
    const v1 = stammdatenPruefen(d, tabellenText(r1, ';'), undefined, '2026-11-13');
    stammdatenAnwenden(d, v1, { aufnehmen: neueAufnehmen(v1) });
    const erste = person(d, 'Kind', 'Wechsel');
    const v2 = stammdatenPruefen(d, tabellenText([{ ...r1[0], Klasse: 'KBM 25-2' }], ';'), undefined, '2026-11-13');
    stammdatenAnwenden(d, v2);
    const v3 = stammdatenPruefen(d, tabellenText(r1, ';'), undefined, '2026-11-13');
    const a3 = stammdatenAnwenden(d, v3);
    const alle = personen(d, 'Kind', 'Wechsel');
    return {
      ok: alle.length === 1 && alle[0].id === erste.id && v3.treffer.length === 1 && a3.neu === 0,
      soll: 'eine gleichbleibende Person, Rückkehr als Treffer ohne Neuanlage',
      ist: { ersteId: erste?.id, personen: alle.map((x: any) => ({ id: x.id, klasse: x.klasse })), rueckkehr: { treffer: v3.treffer.length, neu: v3.neu.length }, angewendet: a3 }
    };
  });
}
