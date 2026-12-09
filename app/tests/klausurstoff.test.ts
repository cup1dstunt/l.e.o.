// Prüft Klausur in der Planung (P27, E212): Termin anlegen, Stoff, Verteilen, Kann-Liste nachziehen, Checkliste.
import { klausurAnlegen, namensVorschlag, quellen, inhaltStand, ablegen, wegnehmen, ueberallWeg, vorschlagVerteilen, stoffDerStunde, vordruckVorschlag, alsIchKann, kannAbweichung, kannNachziehen, checkliste, faelligBald, plusTage } from '../src/lib/klausurstoff.ts';
import { wegZurKlausur } from '../src/lib/klausurplan.ts';
import { neueKannListe } from '../src/lib/kannliste.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) === JSON.stringify(soll)) ok++;
  else { fehler++; console.log(`FEHLER ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`); }
}

const kurs: any = { id: 'k', fach: 'Englisch', klasse: '2FOS', profil: 'FOS', schueler: ['s1', 's2', 's3'], zellen: {}, lernstoff: {}, leistungen: [
  { id: 'a', name: 'Test 1', art: 'Test', gruppe: 'sl', gewicht: 1 },
  { id: 'k1', name: 'Klausur 1', art: 'Klausur', gruppe: 'klausuren', gewicht: 1, datum: '2026-10-01', klausur: { inhalte: [{ id: 'alt1', text: 'Vokabeln Umwelt', level: 1, bereich: 'fach' }] } }
], kannListen: [] };

// Termin
gleich('Namensvorschlag', namensVorschlag(kurs, 'Klausur'), 'Klausur 2');
const l = klausurAnlegen(kurs, { datum: '2027-01-21', art: 'Klausur', dauer: '90', thema: 'Global challenges' }, 'k2');
gleich('angelegt', [l.name, l.gruppe, l.datum, l.klausur], ['Klausur 2', 'klausuren', '2027-01-21', { dauer: '90', thema: 'Global challenges' }]);
gleich('hinter der letzten Klausur', kurs.leistungen.map((x: any) => x.id), ['a', 'k1', 'k2']);
const t = klausurAnlegen(kurs, { datum: '2027-02-01', art: 'Test' }, 't2');
gleich('Test in Tests/Sonstiges', [t.name, t.gruppe, kurs.leistungen.indexOf(t)], ['Test 2', 'sl', 1]);
kurs.leistungen = kurs.leistungen.filter((x: any) => x.id !== 't2');

// Plan
const A: any = { id: 'ra', titel: 'Unit 7', bloecke: 2 };
const M: any = { id: 'rm', titel: 'Mediation', bloecke: 2, herkunft: { lernfeld: 'LF', nr: '1', felder: [{ label: 'Kompetenzen', text: '- Texte mitteln\n- Grafiken beschreiben' }] } };
const W: any = { id: 'rw', titel: 'Wiederholung', bloecke: 1 };
const blk = (datum: string, x: any = {}) => ({ datum, beginn: '08:00', ende: '09:30', einheiten: 2, zustand: 'unterricht', leistungen: [], klausur: false, schluessel: datum, ...x });
const bloecke: any[] = [
  blk('2026-12-08', { reihe: A }),
  blk('2026-12-10', { reihe: A }),
  blk('2026-12-14', { reihe: M }),
  blk('2026-12-22', { zustand: 'frei', grund: 'Ferien' }),
  blk('2027-01-05', { reihe: M }),
  blk('2027-01-07', { zustand: 'ausfall', grund: 'Ausfall' }),
  blk('2027-01-18', { reihe: W }),
  blk('2027-01-21', { klausur: true, leistungen: [l] })
];
const heute = '2026-12-10';
const weg = wegZurKlausur(bloecke, heute)!;
gleich('Spalte kennt Schlüssel', weg.spalten[0].schluessel, '2026-12-10');
kurs.lernstoff['2026-12-14'] = { text: 'Mediation basics', hausaufgabe: '', formate: ['f1'] };
const q = quellen(kurs, l, weg, [{ id: 'f1', name: 'Mediation', fach: 'Englisch' }], kurs.lernstoff);
gleich('Quellen (Format Mediation steckt schon in den Reihen)', q.map((x) => x.name), ['Reihen bis zur Klausur', 'Themen der Stunden', 'Curriculum: Kompetenzen', 'Klausur 1']);
gleich('Reihen ohne Wiederholung', q[0].vorschlaege.map((v) => v.text), ['Unit 7', 'Mediation']);
gleich('Kompetenzen zerlegt', q[2].vorschlaege.map((v) => v.text), ['Texte mitteln', 'Grafiken beschreiben']);

l.klausur!.inhalte = [
  { id: 'i1', text: 'Wortschatz Umwelt', level: 1, bereich: 'fach', herkunft: 'reihe:ra' },
  { id: 'i2', text: 'Einen Text mitteln', level: 2, bereich: 'fach', herkunft: 'format:f1' },
  { id: 'i3', text: 'Zeit einteilen', level: 2, bereich: 'ueber' },
  { id: 'i4', text: '', level: 2, bereich: 'fach' }
];
gleich('ohne Stunde', inhaltStand(l.klausur!.inhalte![0], bloecke, kurs.lernstoff, l.datum!, heute).art, 'ohne');
gleich('Vorschlag verteilt Reihe und Format', vorschlagVerteilen(l, bloecke, kurs.lernstoff, heute), 2);
gleich('Reihe: erste kommende Stunde', kurs.lernstoff['2026-12-10'], { text: 'Wortschatz Umwelt', hausaufgabe: '', klausurStoff: ['i1'] });
gleich('Format: Thema bleibt', [kurs.lernstoff['2026-12-14'].text, kurs.lernstoff['2026-12-14'].klausurStoff], ['Mediation basics', ['i2']]);
gleich('doppelt ablegen geht nicht', ablegen(kurs.lernstoff, '2026-12-10', l.klausur!.inhalte![0]), false);
ablegen(kurs.lernstoff, '2027-01-07', l.klausur!.inhalte![2]); // ausgefallene Stunde zählt nicht
gleich('auf Ausfall = ohne', inhaltStand(l.klausur!.inhalte![2], bloecke, kurs.lernstoff, l.datum!, heute).art, 'ohne');
ablegen(kurs.lernstoff, '2026-12-08', l.klausur!.inhalte![2]);
gleich('vorbei = behandelt', inhaltStand(l.klausur!.inhalte![2], bloecke, kurs.lernstoff, l.datum!, heute).art, 'behandelt');
ablegen(kurs.lernstoff, '2027-01-18', l.klausur!.inhalte![2]);
gleich('eine kommt noch = geplant', inhaltStand(l.klausur!.inhalte![2], bloecke, kurs.lernstoff, l.datum!, heute).stunden.length, 2);
gleich('Chips der Stunde', stoffDerStunde(kurs, kurs.lernstoff['2027-01-18']).map((i) => i.id), ['i3']);
gleich('wegnehmen leert gleiches Thema', [wegnehmen(kurs.lernstoff, '2027-01-18', l.klausur!.inhalte![2]), kurs.lernstoff['2027-01-18'].text, kurs.lernstoff['2027-01-18'].klausurStoff], [true, '', undefined]);
gleich('überall weg', ueberallWeg(kurs.lernstoff, l.klausur!.inhalte![2]), 2);
const vd = vordruckVorschlag(l, bloecke, kurs.lernstoff, heute);
gleich('Vordruck', vd, { thema: 'Wortschatz Umwelt, Einen Text mitteln', stunden: '4' });

// Kann-Liste
gleich('Ich kann klein', alsIchKann('Eine Grafik beschreiben.'), 'Ich kann eine Grafik beschreiben');
gleich('Ich kann Nomen', alsIchKann('Wortschatz Umwelt verwenden'), 'Ich kann Wortschatz Umwelt verwenden');
const kl: any = neueKannListe('kl', 'Klausur 2', { leistungId: 'k2' });
kl.punkte.push({ id: 'p0', text: 'Ich kann im Team arbeiten', level: 1, bereich: 'ueber' });
gleich('Abweichung neu', kannAbweichung(l.klausur!.inhalte!, kl), { neu: 3, weg: 0, geaendert: 0 });
kannNachziehen(l.klausur!.inhalte!, kl, (i) => 'n' + i);
gleich('nachgezogen', kl.punkte.map((p: any) => [p.text, p.inhaltId ?? '-']), [['Ich kann Wortschatz Umwelt', 'i1'], ['Ich kann einen Text mitteln', 'i2'], ['Ich kann Zeit einteilen', 'i3'], ['Ich kann im Team arbeiten', '-']]);
kl.punkte[0].text = 'Ich kann Umweltwörter richtig nutzen';
l.klausur!.inhalte![0].level = 2;
l.klausur!.inhalte = l.klausur!.inhalte!.filter((i) => i.id !== 'i3');
gleich('Abweichung geändert', kannAbweichung(l.klausur!.inhalte!, kl), { neu: 0, weg: 1, geaendert: 1 });
kannNachziehen(l.klausur!.inhalte!, kl, (i) => 'm' + i);
gleich('Umformulierung bleibt, Level neu, i3 weg', kl.punkte.map((p: any) => [p.text, p.level]), [['Ich kann Umweltwörter richtig nutzen', 2], ['Ich kann einen Text mitteln', 2], ['Ich kann im Team arbeiten', 1]]);

// Checkliste
const an = () => true;
const lage = (x: any = {}) => ({ kurs, l, weg, bloecke, heute, nachschreiben: [], ntaZahl: 0, an, ...x });
let c = checkliste(lage());
const st = (id: string) => c.find((p) => p.id === id);
gleich('Punkte', c.map((p) => p.id), ['termin', 'stoff', 'zeit', 'verteilt', 'wiederholung', 'kann', 'kannstand', 'erstellt', 'uhr', 'noten', 'nachschreiben', 'einreichen', 'zurueck']);
gleich('auto erledigt', ['termin', 'stoff', 'verteilt', 'wiederholung', 'kann'].map((id) => st(id)!.erledigt), [true, true, true, true, false]);
gleich('Fristen', [st('stoff')!.faellig, st('kann')!.faellig, st('erstellt')!.faellig], ['2026-12-31', '2027-01-07', '2027-01-14']);
kurs.kannListen = [kl];
kl.gedruckt = '2026-12-10';
c = checkliste(lage({ ntaZahl: 2 }));
gleich('Kann-Liste gedruckt + NTA', [st('kann')!.erledigt, !!st('nta')], [true, true]);
l.klausur!.haken = { erstellt: '2026-12-10', uhr: 'aus' };
c = checkliste(lage({ vorlage: { aus: ['kannstand'], eigene: ['Kopien machen'] } }));
gleich('von Hand, ausgeblendet, eigene', [st('erstellt')!.erledigt, st('erstellt')!.von, !!st('uhr'), !!st('kannstand'), c.some((p) => p.titel === 'Kopien machen')], [true, 'hand', false, false, true]);
gleich('ohne Module', checkliste(lage({ vorlage: { aus: [], eigene: ['Kopien machen'] }, an: (m: string) => !['planung', 'kannliste', 'nachschreiben', 'klausur'].includes(m) })).map((p) => p.id), ['termin', 'stoff', 'erstellt', 'noten', 'zurueck', 'v0:Kopien machen']);
// nach der Klausur: Noten, Nachschreiben
const nach = '2027-01-25';
kurs.zellen = { 'k2:s1': { wert: 10 }, 'k2:s2': { status: 'E' } };
c = checkliste(lage({ heute: nach }));
gleich('Noten offen', [st('noten')!.erledigt, st('noten')!.unter], [false, '1 eingetragen, 1 offen']);
kurs.zellen['k2:s3'] = { wert: 3 };
c = checkliste(lage({ heute: nach }));
gleich('Noten fertig, Nachschreiben fehlt', [st('noten')!.erledigt, st('nachschreiben')!.erledigt], [true, false]);
c = checkliste(lage({ heute: nach, nachschreiben: [{ faelle: ['k|k2|s2'] }] }));
gleich('Nachschreiben geplant', st('nachschreiben')!.erledigt, true);
gleich('fällig bald', faelligBald(checkliste(lage({ heute: '2027-01-10' })), '2027-01-10').map((p) => p.id), ['kannstand']);
gleich('plusTage', [plusTage('2027-01-21', -21), plusTage('2027-03-01', -1)], ['2026-12-31', '2027-02-28']);

console.log(`klausurstoff: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
