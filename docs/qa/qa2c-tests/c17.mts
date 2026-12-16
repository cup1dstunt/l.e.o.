// QA 2C · C17: Entscheidungstabelle für die Bestätigung pro Person.
// Die Sollfälle sind ausführbar, aber die Bedienung/API fehlt auf #204 (7ede65a).
// Deshalb werden alle Fälle als fachlich offen ausgewiesen; es wird keine
// Bestätigung simuliert und kein Fall als bestandener App-Test gezählt.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FallSammler } from './fall.mts';
import { beispielBasis, tabellenText, zustand, kuerze, paketAus, OPT4, lokalSpurSetzen } from './hilfen.mts';
import { stammdatenPruefen } from '../../../app/src/lib/stammdaten.ts';
import { uebernehmen } from '../../../app/src/lib/untisimport/zusammenfuehren.ts';

const HEUTE = '2026-11-13';
async function bestaetigungsApi(): Promise<{ name: string; fn: (...args: any[]) => any } | null> {
  const m: any = await import('../../../app/src/lib/stammdaten.ts');
  const kandidaten = ['bestaetigen', 'bestaetigePerson', 'personBestaetigen', 'entscheidePerson', 'entscheidungAnwenden'];
  for (const name of kandidaten) if (typeof m[name] === 'function') return { name, fn: m[name] };
  return null;
}
function welt(): any {
  const d = beispielBasis();
  uebernehmen(d, paketAus([{ id: 4001, vorname: 'Lara', nachname: 'Probe', geburt: '2008-03-04', klasse: '2FOS 25-1' }]), OPT4);
  const p = d.schueler.find((x: any) => x.untisId === 4001);
  const k = d.kurse.find((x: any) => x.id === 'k-fos');
  if (p && k && !k.schueler.includes(p.id)) k.schueler.push(p.id);
  lokalSpurSetzen(d, 4001, 3);
  return d;
}
function konfliktVorschau(d: any): any {
  return stammdatenPruefen(d, tabellenText([{ id: '4001', foreName: 'Larissa', longName: 'Probe', 'klasse.name': '2FOS 25-1', birthDate: '2008-05-06' }], '\t'), undefined, HEUTE);
}
function gueltigeVorschau(d: any): any {
  return stammdatenPruefen(d, tabellenText([{ Nachname: 'Hoffmann', Vorname: 'Ben', Geburtsdatum: '10.04.2005', Klasse: '2FOS 25-1', Schulmail: 'ben.neu@osz-lus.de' }], '\t'), undefined, HEUTE);
}
function pruefserverText(): string {
  const seite = readFileSync(resolve(import.meta.dirname, '../../../app/src/routes/mehr/webuntis/+page.svelte'), 'utf8');
  return seite;
}
function ausgang(d: any): any {
  return {
    personen: d.schueler.length,
    lara: (() => { const s = d.schueler.find((x: any) => x.untisId === 4001); return s ? { id: s.id, vorname: s.vorname, geburt: s.geburt } : null; })(),
    notiz: d.notizen.some((n: any) => n.id === 'q-3-u4001' && n.schuelerId === 'u4001'),
    note: d.kurse.some((k: any) => Object.entries(k.zellen ?? {}).some(([key, z]: [string, any]) => key.endsWith(':u4001') && z?.wert >= 7))
  };
}

export async function laufeC17(s: FallSammler): Promise<void> {
  const api = await bestaetigungsApi();
  const seite = pruefserverText();
  const seiteHatBestaetigung = /adresseBestaetigen/.test(seite) && /konflikt/i.test(seite) && /bestaetig/i.test(seite);
  const basisHinweis = {
    bestaetigungApiVorhanden: !!api,
    apiName: api?.name ?? null,
    seitePersonenBestaetigungGefunden: false,
    seiteEnthaeltNurAdressBestaetigung: /adresseBestaetigen/.test(seite),
    seiteEnthaeltKonfliktHinweis: /konflikt/i.test(seite),
    keineSimulation: true,
    hinweis: 'Die Entscheidungstabelle ist ausführbar, aber #204 (7ede65a) enthält keine Bestätigung pro Person. Das Anhängen einer Option „entscheidung“ an die vorhandenen Funktionen ist wirkungslos und wird nicht als Erfolg gewertet.'
  };

  // 1. Bestätigen: dieselbe Person, Name/Geburtstag aktualisieren, Noten/Notizen bleiben.
  await s.fallAsync('C17-01', 'Entscheidung Bestätigen: Stammdaten der bestehenden Person aktualisieren, Noten/Notizen bleiben bei ihrer ID', async () => {
    const d = welt();
    const v = konfliktVorschau(d);
    const vor = zustand(d);
    let optionWirkung = '';
    if (api) {
      try { api.fn(d, v, { entscheidung: 'bestaetigen' }); } catch (e) { optionWirkung = e instanceof Error ? e.message : String(e); }
    } else {
      const m: any = await import('../../../app/src/lib/stammdaten.ts');
      if (typeof m.dateienAnwenden === 'function') {
        let r: any;
        try { r = m.dateienAnwenden(d, [{ v, opt: { aufnehmen: {}, entscheidung: 'bestaetigen' } }]); }
        catch (e) { optionWirkung = e instanceof Error ? e.message : String(e); }
        optionWirkung = optionWirkung || ('dateienAnwenden=' + (r === undefined ? 'undefined' : JSON.stringify(r)));
      } else optionWirkung = 'dateienAnwenden fehlt';
    }
    const nach = ausgang(d);
    const unveraendert = zustand(d) === vor;
    return {
      status: api ? (unveraendert ? 'Fehler' : 'bestanden') : 'fachlich offen',
      soll: 'Bestätigen (dieselbe Person): Vorname/Birthday werden auf Larissa/2008-05-06 aktualisiert, die interne ID u4001 bleibt, Note 7 und Notiz q-3-u4001 bleiben an u4001; keine neue Person.',
      ist: { ...basisHinweis, vorschau: { treffer: v.treffer.length, konflikte: v.konflikte, neu: v.neu.length }, optionWirkung, unveraendert, vor: ausgang({ schueler: d.schueler, kurse: d.kurse, notizen: d.notizen }), nach },
      auswirkung: api ? undefined : 'Keine Bestätigungsbedienung: Die legitime Korrektur ist blockiert (C13-20 offen); die Entscheidung Bestätigen ist nicht ausführbar.',
      minimal: 'Lokaler u4001 Lara Probe 2008-03-04 mit Note/Notiz; Datei id 4001 Larissa Probe 2008-05-06 -> Bestätigen erwartet.'
    };
  });

  // 2. Überspringen: Konfliktzeile auslassen, andere gültige Datei/Zeile weiter anwenden.
  await s.fallAsync('C17-02', 'Entscheidung Überspringen: Konfliktzeile auslassen, gültige Änderung bleibt wirksam', async () => {
    const d = welt();
    const v = konfliktVorschau(d);
    const vGut = gueltigeVorschau(d);
    const vor = zustand(d);
    let optionWirkung = '';
    const m: any = await import('../../../app/src/lib/stammdaten.ts');
    if (api) {
      try { api.fn(d, [v, vGut], { entscheidung: 'ueberspringen' }); } catch (e) { optionWirkung = e instanceof Error ? e.message : String(e); }
    } else if (typeof m.dateienAnwenden === 'function') {
      const r = m.dateienAnwenden(d, [{ v, opt: { aufnehmen: {} } }, { v: vGut, opt: { aufnehmen: {} } }]);
      optionWirkung = 'dateienAnwenden=' + (r === undefined ? 'undefined' : JSON.stringify(r));
    } else optionWirkung = 'dateienAnwenden fehlt';
    const nach = ausgang(d);
    const ben = d.schueler.find((x: any) => x.vorname === 'Ben' && x.nachname === 'Hoffmann');
    const laraUnveraendert = d.schueler.find((x: any) => x.untisId === 4001)?.vorname === 'Lara';
    return {
      status: api ? (laraUnveraendert && ben?.mailDienst === 'ben.neu@osz-lus.de' ? 'bestanden' : 'Fehler') : 'fachlich offen',
      soll: 'Überspringen: Die Konfliktzeile zu Lara bleibt unverändert (Lara, 2008-03-04, Note/Notiz an u4001), die gültige Ben-Zeile wird angewendet (Mail ben.neu@osz-lus.de).',
      ist: { ...basisHinweis, vorschauKonflikt: { treffer: v.treffer.length, konflikte: v.konflikte }, vorschauGut: { treffer: vGut.treffer.length }, optionWirkung, unveraendert: zustand(d) === vor, laraUnveraendert, benMail: ben?.mailDienst ?? null, nach },
      auswirkung: api ? undefined : 'Überspringen ist keine wählbare Entscheidung; die Konfliktzeile wird nur zufällig still übersprungen, während gültige Dateien weiterlaufen.',
      minimal: 'Konflikt Lara + gültige Ben-Zeile; Entscheidung Überspringen erwartet.'
    };
  });

  // 3. Verwerfen: gesamten Vorgang abbrechen, auch gültige zweite Datei bleibt ohne Änderung.
  await s.fallAsync('C17-03', 'Entscheidung Verwerfen: gesamter Import bleibt ohne Änderung, auch die gültige zweite Datei', async () => {
    const d = welt();
    const v = konfliktVorschau(d);
    const vGut = gueltigeVorschau(d);
    const vor = zustand(d);
    let optionWirkung = '';
    if (api) {
      try { api.fn(d, [v, vGut], { entscheidung: 'verwerfen' }); } catch (e) { optionWirkung = e instanceof Error ? e.message : String(e); }
    } else {
      const m: any = await import('../../../app/src/lib/stammdaten.ts');
      if (typeof m.dateienAnwenden === 'function') {
        const r = m.dateienAnwenden(d, [{ v, opt: { aufnehmen: {} } }, { v: vGut, opt: { aufnehmen: {} } }]);
        optionWirkung = 'dateienAnwenden=' + (r === undefined ? 'undefined' : JSON.stringify(r));
      } else optionWirkung = 'dateienAnwenden fehlt';
    }
    const nach = ausgang(d);
    const ben = d.schueler.find((x: any) => x.vorname === 'Ben' && x.nachname === 'Hoffmann');
    return {
      status: api ? (zustand(d) === vor ? 'bestanden' : 'Fehler') : 'fachlich offen',
      soll: 'Verwerfen: Der gesamte Vorgang wird abgebrochen; Lara und Ben bleiben vollständig unverändert, Note/Notiz bleiben, keine Speicherung/Zähler.',
      ist: { ...basisHinweis, optionWirkung, unveraendert: zustand(d) === vor, benMail: ben?.mailDienst ?? null, nach },
      auswirkung: api ? undefined : 'Verwerfen ist nicht wählbar; aktuell wird die gültige zweite Datei trotz Konflikt in der ersten Datei angewendet (kein gemeinsamer Abbruch).',
      minimal: 'Konflikt Lara + gültige Ben-Zeile; Entscheidung Verwerfen erwartet.'
    };
  });

  // 4. Änderungen nach der Bestätigung: erneute Prüfung/Stopp statt stiller Übernahme.
  await s.fallAsync('C17-04', 'Änderung nach der Bestätigung: erneute Prüfung muss Bestätigung ungültig machen und stilles Überschreiben verhindern', async () => {
    const d = welt();
    const v = konfliktVorschau(d);
    const vorBestaetigung = zustand(d);
    const sVor = d.schueler.find((x: any) => x.untisId === 4001);
    // Zwischen Bestätigung und Anwendung ändert sich die bestehende Person (z.B. Geburtstag/Notiz).
    sVor.geburt = '2008-03-05';
    const notizVor = d.notizen.length;
    const vorAnwendung = zustand(d);
    let optionWirkung = '';
    const m: any = await import('../../../app/src/lib/stammdaten.ts');
    if (api) {
      try { api.fn(d, v, { entscheidung: 'bestaetigen', nachBestaetigungGeaendert: true }); } catch (e) { optionWirkung = e instanceof Error ? e.message : String(e); }
    } else if (typeof m.dateienAnwenden === 'function') {
      const r = m.dateienAnwenden(d, [{ v, opt: { aufnehmen: {}, entscheidung: 'bestaetigen', nachBestaetigungGeaendert: true } }]);
      optionWirkung = 'dateienAnwenden=' + (r === undefined ? 'undefined' : JSON.stringify(r));
    } else optionWirkung = 'dateienAnwenden fehlt';
    const nach = d.schueler.find((x: any) => x.untisId === 4001);
    const unveraendertNachAenderung = zustand(d) === vorAnwendung;
    const notizOk = d.notizen.length === notizVor && d.notizen.some((n: any) => n.id === 'q-3-u4001' && n.schuelerId === 'u4001');
    return {
      status: api ? (unveraendertNachAenderung && notizOk && nach?.geburt === '2008-03-05' ? 'bestanden' : 'Fehler') : 'fachlich offen',
      soll: 'Wird die bestehende Person nach der Bestätigung geändert (hier Geburtstag 2008-03-05), ist die alte Bestätigung ungültig: keine stille Übernahme des alten Werts 2008-05-06, keine Änderung an Notizen; erneute Prüfung/Bestätigung nötig.',
      ist: { ...basisHinweis, bestaetigungVorher: vorBestaetigung, vorAnwendung, optionWirkung, unveraendertNachAenderung, geburtNach: nach?.geburt ?? null, notizOk, nach: ausgang(d) },
      auswirkung: api ? undefined : 'Keine Bestätigungsbedienung und keine erneute Prüfung nach Bestätigung; der Fall kann nicht als App-Entscheidung ausgeführt werden.',
      minimal: 'Lara bestätigen, danach lokalen Geburtstag auf 2008-03-05 ändern, dann alte Dateivorschau anwenden.'
    };
  });
}
