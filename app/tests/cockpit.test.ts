import { ordnen, sichtbar, SICHTBAR, jetztArt, notenschlussDring, leitungAufgaben, fruehAufgaben, korrekturStaende, korrekturAufgaben, korrekturText, rueckgabeDatum, klassenbuchLage, klassenbuchAufgaben, klassenbuchText, type Aufgabe } from '../src/lib/cockpit.ts';
let fehler = 0, ok = 0;
const gleich = (a: unknown, b: unknown, was: string) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else { fehler++; console.log('FEHLER', was, JSON.stringify(a), '!=', JSON.stringify(b)); } };
const a = (schluessel: string, dring: Aufgabe['dring'], ton: Aufgabe['ton']): Aufgabe => ({ schluessel, dring, ton, titel: schluessel, art: 'monat' });

// Reihenfolge: dringend zuerst, dann Rot vor Gold vor ruhig, sonst wie geliefert
gleich(ordnen([a('m', 1, 'ruhig'), a('e', 2, 'ruhig'), a('s', 3, 'hinweis'), a('n', 3, 'warn'), a('w', 2, 'ruhig')]).map((x) => x.schluessel), ['n', 's', 'e', 'w', 'm'], 'Sortierung stabil');
const sieben = Array.from({ length: 7 }, (_, i) => a(String(i), 2, 'ruhig'));
gleich(sichtbar(sieben, false).length, SICHTBAR, 'höchstens fünf Zeilen');
gleich(sichtbar(sieben, true).length, 7, 'alle zeigen');

// Zone Jetzt zeigt genau eins
const j = { stundeHeute: false, morgen: false, ersteSchritte: false, keineKurse: false };
gleich(jetztArt({ ...j, stundeHeute: true, morgen: true, ersteSchritte: true }), 'stunde', 'Stunde heute geht vor');
gleich(jetztArt({ ...j, morgen: true, ersteSchritte: true }), 'morgen', 'sonst nächster Unterrichtstag');
gleich(jetztArt({ ...j, ersteSchritte: true, keineKurse: true }), 'start', 'neue Lehrkraft: Erste Schritte');
gleich(jetztArt({ ...j, keineKurse: true }), 'leer', 'keine Klassen, Erste Schritte ausgeblendet');
gleich(jetztArt(j), null, 'nichts: Zone fällt weg');

gleich([0, 3, 4, 7, 8, 21].map(notenschlussDring), [3, 3, 2, 2, 1, 1], 'Notenschluss je näher, desto dringender');

// Klassenleitung: offene Fehltage, Frist FOS 3 Tage
const k = { name: '2FOS25-1', schueler: [{ untisId: 1, vorname: 'A', nachname: 'B' }, { untisId: 2, vorname: 'C', nachname: 'D' }],
  fehl: [{ untisId: 1, datum: '2026-12-01', stunden: 2, status: 'offen' }, { untisId: 2, datum: '2026-12-07', stunden: 1, status: 'offen' }, { untisId: 2, datum: '2026-12-02', stunden: 1, status: 'E' }],
  versp: [], eintraege: [] } as never;
const l = leitungAufgaben([{ name: '2FOS25-1', k }, { name: 'nur von Hand' }], '2026-12-07');
gleich(l.map((x) => [x.titel, x.dring, x.ton, x.quelle]), [['2 Fehltage ungeklärt', 3, 'warn', 'Klassenleitung 2FOS25-1']], 'abgelaufene Frist ist dringend, Klasse ohne Stand fehlt');

// Frühwarnung: Aufmerksamkeit einzeln, Rest je Klasse
const f = fruehAufgaben([
  { sid: 's1', name: 'Elif S.', kursId: 'k1', kurs: 'FOS12a Englisch', aufmerksam: true, rot: true, texte: ['Note fällt'] },
  { sid: 's2', name: 'X', kursId: 'k1', kurs: 'FOS12a Englisch', aufmerksam: false, rot: true, texte: [] },
  { sid: 's3', name: 'Y', kursId: 'k1', kurs: 'FOS12a Englisch', aufmerksam: false, rot: false, texte: [] },
  { sid: 's4', name: 'Z', kursId: 'k2', kurs: '11b Wirtschaft', aufmerksam: false, rot: false, texte: [] }
]);
gleich(f.map((x) => [x.titel, x.dring, x.ton]), [
  ['Elif S. braucht Aufmerksamkeit', 2, 'warn'],
  ['FOS12a Englisch: 1 unter der Grenze, 1 auf der Kippe', 2, 'warn'],
  ['11b Wirtschaft: 1 auf der Kippe', 1, 'hinweis']
], 'Frühwarnung zusammengefasst');

// Korrektur-Uhr (D9, E195)
{
  const kurs: any = { id: 'k', name: '2FOS Englisch', klasse: '2FOS', fach: 'Englisch', schueler: ['a', 'b', 'c', 'd'], zellen: { 'kl:a': { wert: 10 }, 'kl:b': { wert: 8 }, 'kl:c': { status: 'E' } },
    leistungen: [{ id: 'kl', name: 'Klausur 1', gruppe: 'klausuren', art: 'Klausur', gewicht: 1, datum: '2026-12-01' }, { id: 't', name: 'Test', gruppe: 'sl', art: 'Test', gewicht: 1, datum: '2026-12-01' },
      { id: 'kz', name: 'Klausur 2', gruppe: 'klausuren', art: 'Klausur', gewicht: 1, datum: '2026-12-20' }] };
  const fz = [{ kursId: 'k', schuelerId: 'd', datum: '2026-12-01' }];
  const st = korrekturStaende([kurs], fz, '2026-12-07');
  gleich(st.map((x) => [x.leistungId, x.korrigiert, x.von, x.bis, x.rest]), [['kl', 2, 3, '2026-12-15', 8]], 'nur geschriebene Klausuren, Fehlende zählen nicht, Status ist keine Note');
  gleich(korrekturStaende([kurs], fz, '2026-12-07', 7)[0].rest, 1, 'eigene Frist');
  const zeile = korrekturAufgaben(st, [kurs])[0];
  gleich([zeile.titel, zeile.dring, zeile.ton, zeile.aktion], ['Klausur 1 2FOS: korrigiert 2 von 3', 1, 'ruhig', 'Eintragen'], 'Zeile mit Stand');
  gleich(korrekturAufgaben(korrekturStaende([kurs], fz, '2026-12-14'), [kurs]).map((x) => [x.dring, x.ton]), [[3, 'hinweis']], 'einen Tag vorher: dringend');
  gleich(korrekturAufgaben(korrekturStaende([kurs], fz, '2026-12-17'), [kurs]).map((x) => [x.dring, x.ton]), [[3, 'warn']], 'überfällig: rot');
  gleich(korrekturStaende([kurs], fz, '2027-01-10').filter((x) => x.leistungId === 'kl').length, 0, 'drei Wochen nach der Frist Ruhe');
  kurs.zellen['kl:c'] = { wert: 5 };
  const fertig = korrekturAufgaben(korrekturStaende([kurs], fz, '2026-12-07'), [kurs])[0];
  gleich([fertig.titel, fertig.aktion, fertig.href], ['Klausur 1 2FOS: fertig korrigiert', 'Zurückgegeben', undefined], 'fertig: Knopf Zurückgegeben');
  kurs.leistungen[0].klausur = { zurueck: '2026-12-08' };
  gleich(korrekturStaende([kurs], fz, '2026-12-09').length, 0, 'zurückgegeben: weg');
  gleich([korrekturText(0, '2026-12-15'), korrekturText(1, '2026-12-15'), korrekturText(-1, '2026-12-15')], ['Rückgabe heute', 'Rückgabe morgen', 'Rückgabe seit 1 Tag fällig (Di., 15.12.)'], 'Texte');
}

gleich(rueckgabeDatum('2026-12-10', 14, [{ name: 'Weihnachtsferien', von: '2026-12-21', bis: '2027-01-02' }]), '2027-01-06', 'Ferien zählen nicht mit');
gleich(rueckgabeDatum('2026-12-10', 7, [{ name: 'Weihnachtsferien', von: '2026-12-17', bis: '2027-01-02' }]), '2027-01-03', 'Frist endet nie in den Ferien');

// Klassenbuch-Erinnerung (D11, E197)
const st = [{ kursId: 'a', beginn: '08:00', ende: '08:45' }, { kursId: 'a', beginn: '08:45', ende: '09:30' }, { kursId: 'b', beginn: '10:00', ende: '11:30' }, { kursId: 'c', beginn: '12:00', ende: '13:30' }];
const fz = (kursId: string, schuelerId: string, quelle?: 'untis', datum = '2026-12-07') => ({ kursId, schuelerId, datum, quelle });
const um = 11 * 60 + 40; // 11:40, Stunde c läuft noch
let kb = klassenbuchLage(st, [], '2026-12-07', um, undefined);
gleich(kb.map((x) => [x.kursId, x.beginn, x.ende, x.abwesend]), [['a', '08:00', '09:30', 0], ['b', '10:00', '11:30', 0]], 'Doppelstunde zusammen, laufende Stunde noch nicht');
gleich(klassenbuchText(kb[0]), '08:00–09:30 · alle da? Kontrolle bestätigen', 'ohne Abwesende: bestätigen');
kb = klassenbuchLage(st, [fz('a', 's1'), fz('a', 's2'), fz('a', 's1', 'untis'), fz('b', 's3'), fz('b', 's3', 'untis'), fz('a', 's9', undefined, '2026-12-04')], '2026-12-07', um, '2026-12-07T11:35:00');
gleich(kb.map((x) => [x.kursId, x.abwesend, x.fehlen, x.geprueft]), [['a', 2, 1, true]], 'b ist eingetragen, a fehlt einer, anderer Tag zählt nicht');
gleich(klassenbuchText(kb[0]), '08:00–09:30 · 2 abwesend, WebUntis fehlen 1', 'Text mit Abgleich');
gleich(klassenbuchAufgaben(kb, [{ id: 'a', klasse: '2FOS25-1', fach: 'Englisch', name: '' }]).map((x) => [x.titel, x.ton, x.dring, x.bezug]), [['Klassenbuch 2FOS25-1 Englisch', 'warn', 3, '2026-12-07|a']], 'nach dem Abgleich rot');
kb = klassenbuchLage(st, [fz('b', 's3')], '2026-12-07', um, '2026-12-07T11:00:00');
gleich(kb.map((x) => [x.kursId, x.geprueft]), [['a', true], ['b', false]], 'Abgleich vor Stundenende: noch nicht belastbar');
gleich(klassenbuchText(kb[1]), '10:00–11:30 · 1 abwesend eintragen', 'ungeprüft neutral');
gleich(klassenbuchAufgaben(kb, [{ id: 'b', klasse: '11B', fach: '', name: '' }]).map((x) => x.ton), ['hinweis'], 'ungeprüft nicht rot');
gleich(klassenbuchLage(st, [], '2026-12-07', um, undefined, ['2026-12-07|a']).map((x) => x.kursId), ['b'], 'Erledigt blendet aus');
gleich(klassenbuchLage(st, [], '2026-12-07', 7 * 60, undefined).length, 0, 'vor der ersten Stunde nichts');
console.log(`cockpit: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
