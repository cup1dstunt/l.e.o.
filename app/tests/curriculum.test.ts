// Prüft IServ-Lernfeld lesen, Übernahme, Export und ZIP (P23, P26, E169). Erfundene Inhalte.
import { lernfeldAusJson, lernfeldLesen, alsReihe, schonDa, termineVerteilen, lernfeldExport, exportZip, nrVergleich, STANDARD_VORLAGE } from '../src/lib/curriculum.ts';
import { zipLesen } from '../src/lib/xlsx.ts';
import { crc32 } from '../src/lib/zip.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const json = {
  id: 9, title: 'Testfeld', start: 1, finish: 5, interval: 10, number: 'TF', uuid: 'lf-1',
  phasePreset: { id: 3, title: 'Vorlage', uuid: 'p', unitPresetDetails: [{ id: 2, ord: 2, label: 'Beschreibung' }, { id: 1, ord: 1, label: 'Thema' }], phasePresetDetails: [{ id: 5, ord: 0, label: 'Szenario' }, { id: 6, ord: 1, label: 'Dauer in Stunden' }] },
  files: [],
  units: [
    { id: 11, title: 'Zweites', start: 3, finish: 5, interval: 6, ord: 2, number: '1.10', uuid: 'u2', files: [], details: [], phases: [] },
    { id: 10, title: 'Erstes', start: 1, finish: 2, interval: 3, ord: 1, number: '1.2', uuid: 'u1', note: null,
      files: [{ id: 77, name: 'AA01.docx', size: 5, type: 'application/x' }],
      details: [{ unitPresetDetailId: 2, text: 'Text <b>fett</b>\r\nZeile' }, { unitPresetDetailId: 1, text: 'Phase 1' }],
      phases: [{ ord: 0, files: [], details: [{ phasePresetDetailId: 6, text: '3' }, { phasePresetDetailId: 5, text: 'Szenario A' }] }] }
  ]
};
const lf = lernfeldAusJson(json);
gleich('Kopf', [lf.titel, lf.kuerzel, lf.stunden], ['Testfeld', 'TF', 10]);
gleich('nach Block sortiert', lf.sequenzen.map((s) => s.nr), ['1.2', '1.10']);
gleich('Blöcke', lf.sequenzen.map((s) => s.bloecke), [2, 3]);
gleich('Felder in Vorlagen-Reihenfolge, ohne HTML', lf.sequenzen[0].felder, [
  { label: 'Thema', text: 'Phase 1' }, { label: 'Beschreibung', text: 'Text fett\nZeile' }, { label: 'Szenario', text: 'Szenario A' }, { label: 'Dauer in Stunden', text: '3' }]);
gleich('Dateien', lf.sequenzen[0].dateien, [{ id: '77', name: 'AA01.docx', typ: 'application/x', groesse: 5 }]);
gleich('Vorlage', [lf.vorlage.sequenz.map((f) => f.label), lf.vorlage.phase.map((f) => f.label)], [['Thema', 'Beschreibung'], ['Szenario', 'Dauer in Stunden']]);
gleich('Nummern', ['4.10', '4.2', '10.1', '4'].sort(nrVergleich), ['4', '4.2', '4.10', '10.1']);
let meldung = '';
try { lernfeldAusJson({ title: 'x' }); } catch (e) { meldung = (e as Error).message; }
gleich('falsches Format', meldung.includes('kein Lernfeld-Export'), true);

const r = alsReihe(lf, lf.sequenzen[0], 'r1');
gleich('als Reihe', [r.titel, r.bloecke, r.herkunft?.nr, r.herkunft?.uuid], ['1.2 Erstes', 2, '1.2', 'u1']);
gleich('wiedererkannt', [schonDa([r], lf, lf.sequenzen[0]), schonDa([r], lf, lf.sequenzen[1])], [true, false]);
gleich('Termine verteilen', termineVerteilen(['a', 'b', 'c', 'd'], [2, 0, 3]), [{ von: 'a', bis: 'b' }, null, { von: 'c', bis: 'd' }]);
gleich('kein Platz', termineVerteilen(['a'], [1, 1]), [{ von: 'a', bis: 'a' }, null]);

// Export
let n = 0;
const uuid = () => 'id' + ++n;
const mat: any = { id: 'm', kursId: 'k', ort: 'reihe', reiheId: 'r1', titel: 'AA', art: 'datei', datei: { id: 'd1', name: 'AA01.docx', typ: 'application/x', groesse: 5 }, erstellt: '' };
const frei: any = { id: 'r2', titel: 'Eigenes Thema', bloecke: 2 };
const ex = lernfeldExport({
  titel: 'Testfeld', kuerzel: 'TF', vorlage: lf.vorlage, uuid,
  reihen: [
    { reihe: r, bloecke: [{ datum: '2026-12-01', einheiten: 2, thema: 'Start', methoden: ['Placemat'], ablauf: '10 Einstieg\n30 Arbeit' }, { datum: '2026-12-03', einheiten: 2, thema: 'Start', methoden: [] }], material: [mat] },
    { reihe: frei, bloecke: [], material: [] }
  ]
});
const u = ex.json.units;
gleich('Blöcke fortlaufend', u.map((x) => [x.start, x.finish, x.interval]), [[1, 2, 4], [3, 4, 4]]);
gleich('Titel ohne Nummer, uuid bleibt', [u[0].title, u[0].number, u[0].uuid, u[1].number], ['Erstes', '1.2', 'u1', '2']);
const txt = (x: any, id: number) => [...x.details, ...x.phases[0].details].find((d: any) => d.unitPresetDetailId === id || d.phasePresetDetailId === id)?.text;
gleich('Beschreibung aus Themen', txt(u[0], 2), 'Start');
gleich('Thema aus Curriculum behalten', txt(u[0], 1), 'Phase 1');
gleich('Dauer gehalten', txt(u[0], 6), '4');
gleich('Szenario behalten', txt(u[0], 5), 'Szenario A');
gleich('Datei mit neuer id', [u[0].files.length, ex.dateien[0].id, ex.dateien[0].material.id], [1, 1, 'm']);
gleich('Gesamt', [ex.json.finish, ex.json.interval, ex.json.phasePreset.unitPresetDetails.length], [4, 8, 2]);
const std = lernfeldExport({ titel: 'X', kuerzel: '', reihen: [{ reihe: frei, bloecke: [], material: [] }], uuid });
gleich('Standardvorlage', std.json.phasePreset.uuid, STANDARD_VORLAGE.uuid);
const hinweise = lernfeldExport({ titel: 'X', kuerzel: '', reihen: [{ reihe: r, bloecke: [{ datum: 'x', einheiten: 2, thema: 'Start', methoden: ['Placemat'], ablauf: '10 Einstieg' }], material: [] }], uuid });
gleich('Hinweise aus Ablauf', txt(hinweise.json.units[0], 22), 'Block 1 (2 UStd.): Start · Methode: Placemat · Ablauf: 10 Einstieg');

gleich('crc32', crc32(new TextEncoder().encode('123456789')).toString(16), 'cbf43926');
const zip = exportZip(ex.json, [[1, new Uint8Array([1, 2, 3])]]);
const zurueck = await zipLesen(zip);
gleich('ZIP-Inhalt', [...zurueck.keys()], ['version.txt', 'type.txt', 'export.json', '1']);
const wieder = await lernfeldLesen(zip);
gleich('Rundweg', [wieder.titel, wieder.sequenzen.map((s) => s.nr), wieder.sequenzen[0].dateien[0].name, [...wieder.inhalte.keys()]], ['Testfeld', ['1.2', '2'], 'AA01.docx', ['1']]);
gleich('Rundweg Felder', wieder.sequenzen[0].felder.find((f) => f.label === 'Szenario')?.text, 'Szenario A');

console.log(`curriculum: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
