// Prüft den Rechenkern gegen RECHENLOGIK.md (Abschnitt 5) und die UPZ-Referenzwerte (FOS).
// Aufruf: npm test
import { readFileSync } from 'node:fs';
import { mittel, rechne, kaufm, monatsVorschlag, noetigeNote, rechneAngenommen, notenschnittZuProzent, prozentAusPunkten, prozentZuOszNote, zellProzent, gewichtAus, spaltenGewicht, stufeUnter } from '../src/lib/rechnen.ts';
import type { Kurs } from '../src/lib/typen.ts';

let ok = 0;
let fehler = 0;
function gleich(name: string, ist: unknown, soll: unknown) {
  const a = typeof ist === 'number' ? Math.round(ist * 100) / 100 : ist;
  if (JSON.stringify(a) === JSON.stringify(soll)) ok++;
  else {
    fehler++;
    console.log(`FEHLER ${name}: ist ${JSON.stringify(a)}, soll ${JSON.stringify(soll)}`);
  }
}
const p = (...w: (number | null)[]) => w.map((wert) => ({ wert, gewicht: 1 }));

// RECHENLOGIK 5.1 und 5.2 (gewichteter Mittelwert, leer übersprungen, 0 zählt)
gleich('T1', mittel(p(0, 15)), 7.5);
gleich('T2', mittel(p(0, 0)), 0);
gleich('T5', mittel(p(0, null)), 0);
gleich('T6', mittel(p(null, null)), null);
gleich('T8', mittel(p(13, 15)), 14);
gleich('T9', mittel([{ wert: 12, gewicht: 1 }, { wert: 0, gewicht: 0.1 }]), 10.91);
gleich('T14', mittel([{ wert: 3, gewicht: 0 }, { wert: 12, gewicht: 1 }]), 12);
gleich('T15', mittel(p(10, 11, null, 13)), 11.33);
gleich('T20', mittel([{ wert: 12, gewicht: 0.5 }, { wert: 6, gewicht: 1 }]), 8);
gleich('Runden 3,5', kaufm(3.5), 4);
gleich('Runden 9,49', kaufm(9.49), 9);
gleich('Monat FOS Ø2', monatsVorschlag('FOS', [2, 2])?.wert, 11);

// UPZ-Referenzwerte FOS (Klausuren 0,5/0,5; SL 0,4 gegen Mitarbeit 0,6; 50:50)
const ref = JSON.parse(readFileSync(new URL('../../docs/testfaelle/upz_referenzwerte.json', import.meta.url), 'utf8'));
const schl = ref.schluessel.fos;
const npAusProzent = (pr: number) => {
  let np = 0;
  schl.ab_prozent.forEach((g: number, i: number) => { if (pr >= g - 1e-9) np = schl.notenpunkte[i]; });
  return np;
};
for (const s of ref.profile.fos.schueler) {
  const zellen: Kurs['zellen'] = {};
  const setz = (lid: string, x: { notenpunkte?: number | null; status?: string | null } | undefined) => {
    if (!x) return;
    if (x.status === 'ue') zellen[`${lid}:S`] = { status: 'UE' };
    else if (x.notenpunkte !== null && x.notenpunkte !== undefined) zellen[`${lid}:S`] = { wert: x.notenpunkte };
  };
  setz('k1', s.klausur1);
  setz('k2', s.klausur2);
  setz('sl', s.sl_zusammen);
  if (s.mitarbeit_prozent !== null && s.mitarbeit_prozent !== undefined) zellen['ma:S'] = { wert: npAusProzent(s.mitarbeit_prozent) };
  const kurs: Kurs = {
    id: 'x', name: '', fach: '', klasse: '', raum: '', profil: 'FOS', schueler: ['S'], endnoten: {}, stundenGehalten: 0,
    lernstoff: {}, uebergang: null, zellen, sitzplan: { vorlage: 'leer', spalten: 0, reihen: 0, tische: [], belegung: {} },
    gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
    leistungen: [
      { id: 'k1', name: 'K1', gruppe: 'klausuren', art: 'Klausur', gewicht: 0.5 },
      { id: 'k2', name: 'K2', gruppe: 'klausuren', art: 'Klausur', gewicht: 0.5 },
      { id: 'sl', name: 'SL', gruppe: 'sl', art: 'Test', gewicht: 1 },
      { id: 'ma', name: 'MA', gruppe: 'mitarbeit', art: 'Monatsnote', gewicht: 1 }
    ]
  };
  const e = rechne(kurs, 'S');
  gleich(`UPZ FOS ${s.schueler} Zeugnis`, e.gesamt, s.zeugnis?.zeugnis_notenpunkte ?? null);
}

// Was-wäre-wenn: FOS, Klausur 1 = 4, Rest 8 → welche Klausur 2 für mindestens 5 Gesamt?
{
  const kurs: Kurs = {
    id: 'w', name: '', fach: '', klasse: '', raum: '', profil: 'FOS', schueler: ['S'], endnoten: {}, stundenGehalten: 0, lernstoff: {}, uebergang: null, sitzplan: { vorlage: 'leer', spalten: 0, reihen: 0, tische: [], belegung: {} },
    gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 },
    leistungen: [
      { id: 'k1', name: 'K1', gruppe: 'klausuren', art: 'Klausur', gewicht: 1 },
      { id: 'k2', name: 'K2', gruppe: 'klausuren', art: 'Klausur', gewicht: 1 },
      { id: 'ma', name: 'MA', gruppe: 'mitarbeit', art: 'Monatsnote', gewicht: 1 }
    ],
    zellen: { 'k1:S': { wert: 0 }, 'ma:S': { wert: 6 } }
  };
  // K-Ø = round((0 + x) / 2), Sonstige 6, Gesamt = round((K + 6) / 2) >= 8 → K >= 10 → x >= 19 unmöglich; Ziel 5 → K >= 3 (Rundung 4,5 → 5) → x >= 5
  gleich('Was-wäre-wenn Ziel 5', noetigeNote(kurs, 'S', 'k2', 5), 5);
  gleich('Was-wäre-wenn Ziel 8', noetigeNote(kurs, 'S', 'k2', 8), 'unmoeglich');
  // Mehrere Annahmen: K2 = 15, zusätzlicher Test 15 → K-Ø 8, AT = round(0,6·6 + 0,4·15) = 10, Gesamt 9
  gleich('Annahmen', rechneAngenommen(kurs, 'S', { k2: 15 }, [{ gruppe: 'sl', wert: 15, gewicht: 1 }]).gesamt, 9);
  // Klausuren : AT bleibt fest 50 : 50, auch wenn gespeicherte Gewichte abweichen (E83)
  gleich('fest 50:50', rechne({ ...kurs, gewichte: { ...kurs.gewichte, klausuren: 0.9, sonstige: 0.1 } }, 'S').gesamt, rechne(kurs, 'S').gesamt);
}


// Aufklappbarer Rechenweg: Formel mit allen Zahlen, Gewichte und übersprungene Posten
{
  const kurs: Kurs = {
    id: 'r', name: '', fach: '', klasse: '', raum: '', profil: 'OSZ', schueler: ['S'], endnoten: {}, stundenGehalten: 0, lernstoff: {}, uebergang: null, sitzplan: { vorlage: 'leer', spalten: 0, reihen: 0, tische: [], belegung: {} },
    gewichte: { klausuren: 0.3, sonstige: 0.7, mitarbeit: 0.6, sl: 0.4 }, // falsche 30 : 70 aus alten Daten müssen ignoriert werden
    leistungen: [
      { id: 'k1', name: 'Klausur 1', gruppe: 'klausuren', art: 'Klausur', gewicht: 1 },
      { id: 'k2', name: 'Klausur 2', gruppe: 'klausuren', art: 'Klausur', gewicht: 1 },
      { id: 't1', name: 'Test 1', gruppe: 'sl', art: 'Test', gewicht: 1 },
      { id: 't2', name: 'Test 2', gruppe: 'sl', art: 'Test', gewicht: 1 },
      { id: 't3', name: 'Test 3', gruppe: 'sl', art: 'Test', gewicht: 1 },
      { id: 'm1', name: 'Okt', gruppe: 'mitarbeit', art: 'Monatsnote', gewicht: 1 }
    ],
    zellen: { 'k1:S': { wert: 2 }, 'k2:S': { status: 'E' }, 't1:S': { wert: 3 }, 't2:S': { wert: 1, gewicht: 0.5 }, 't3:S': { status: 'UE' }, 'm1:S': { wert: 2 } }
  };
  const e = rechne(kurs, 'S');
  const s = Object.fromEntries(e.schritte.map((x) => [x.id, x]));
  gleich('Rechenweg Klausuren', s.klausuren.formel, 'nur Klausur 1: 77 = 77 % → Note 2');
  gleich('Rechenweg Klausur 2 E', s.klausuren.posten[1].grund, 'E, Nachschreiben offen');
  gleich('Rechenweg Tests', s.sl.formel, '(62 × 1 + 92 × 0,5 + 0 × 1) : 2,5 = 43,2 % → 43 % → Note 5');
  gleich('Rechenweg UE', s.sl.posten[2].anzeige, 'UE = 0 %');
  gleich('Rechenweg AT', s.at.formel, '(77 × 0,6 + 43 × 0,4) : 1 = 63,4 % → 63 % → Note 3');
  gleich('Rechenweg Gesamt 50:50', s.gesamt.formel, '(77 + 63) : 2 = 70 % → Note 2');
  gleich('Gesamt fest 50:50', e.gesamt, 2);
  gleich('Gesamt-Prozent', e.prozent?.gesamt, 70);
  // Was-wäre-wenn mit geänderter eingetragener Note: Klausur 1 = 4 statt 2
  gleich('Was-wäre-wenn eingetragen', rechneAngenommen(kurs, 'S', { k1: 4 }).gesamt, 3); // (50 + 63) : 2 = 56,5 → 56 %
}


// ---------- OSZ wie die UPZ (E154) ----------
{
  // Bausteine
  gleich('OSZ Schlüssel 69 %', prozentZuOszNote(69), 3);
  gleich('OSZ Schlüssel 70 %', prozentZuOszNote(70), 2);
  gleich('OSZ Schlüssel 8 %', prozentZuOszNote(8), 6);
  gleich('Punkte 34/40', prozentAusPunkten(34, 40), 85);
  gleich('Punkte 22,4/50 abgerundet', prozentAusPunkten(22.4, 50), 44);
  gleich('Notenschnitt 2', notenschnittZuProzent(2), 77);
  gleich('Notenschnitt 2,5 liegt auf der Grenze', notenschnittZuProzent(2.5), 70);
  gleich('Notenschnitt 3,5', notenschnittZuProzent(3.5), 55);
  gleich('Notenschnitt 2,25', notenschnittZuProzent(2.25), 73);
  gleich('Notenschnitt 6', notenschnittZuProzent(6), 4);
  gleich('Zelle Note ohne Prozent', zellProzent({ wert: 3 }), 62);
  gleich('Zelle mit Prozent', zellProzent({ wert: 3, prozent: 68 }), 68);
  gleich('Zelle UE', zellProzent({ status: 'UE' }), 0);

  // Beispiel aus dem Thread 30.11.: mündlich 1 und 6 → Ø 3,5 = 55 % (B), nicht 48 % (A)
  const leer = (): Kurs => ({
    id: 'o', name: '', fach: '', klasse: '', raum: '', profil: 'OSZ', schueler: ['S'], endnoten: {}, stundenGehalten: 0, lernstoff: {}, uebergang: null, sitzplan: { vorlage: 'leer', spalten: 0, reihen: 0, tische: [], belegung: {} },
    gewichte: { klausuren: 0.5, sonstige: 0.5, mitarbeit: 0.6, sl: 0.4 }, leistungen: [], zellen: {}
  });
  const m = leer();
  m.leistungen = [{ id: 'm1', name: 'Okt', gruppe: 'mitarbeit', art: 'Monatsnote', gewicht: 1 }, { id: 'm2', name: 'Nov', gruppe: 'mitarbeit', art: 'Monatsnote', gewicht: 1 }];
  m.zellen = { 'm1:S': { wert: 1 }, 'm2:S': { wert: 6 } };
  gleich('mündlich als Notenschnitt', rechne(m, 'S').mitarbeit, 3.5);
  gleich('mündlich erst am Ende in Prozent', rechne(m, 'S').prozent?.mitarbeit, 55);

  // UE mündlich zählt wie überall als 0 % (E257), nicht als 6 im Notenschnitt
  const u = leer();
  u.leistungen = ['m1', 'm2', 'm3'].map((id) => ({ id, name: id, gruppe: 'mitarbeit' as const, art: 'Monatsnote' as const, gewicht: 1 }));
  u.zellen = { 'm1:S': { wert: 2 }, 'm2:S': { wert: 2 }, 'm3:S': { status: 'UE' } };
  const eu = rechne(u, 'S'), su = eu.schritte.find((x) => x.id === 'mitarbeit')!;
  gleich('mündlich 2, 2, UE: (77 × 2 + 0) : 3', eu.prozent?.mitarbeit, 51);
  gleich('mündlich 2, 2, UE: Note 4', eu.mitarbeit, 4);
  gleich('mündlich UE im Rechenweg', su.posten[2].anzeige, 'UE = 0 %');
  gleich('mündlich UE Formel', su.formel, 'Noten (2 + 2) : 2 = 2,00 → 77 %, mit UE = 0 %: (77 × 2 + 0 × 1) : 3 → 51 % → Note 4');
  u.zellen['m3:S'] = { status: 'UE', gewicht: 0 };
  gleich('mündlich UE mit Gewicht 0 zählt nicht', [rechne(u, 'S').mitarbeit, rechne(u, 'S').prozent?.mitarbeit].join(), '2,77');
  u.zellen = { 'm1:S': { status: 'UE' }, 'm2:S': { status: 'E' } };
  gleich('mündlich nur UE: 0 %, Note 6', [rechne(u, 'S').mitarbeit, rechne(u, 'S').prozent?.mitarbeit].join(), '6,0');
  u.zellen = { 'm1:S': { wert: 2, prozent: 80 }, 'm2:S': { status: 'UE' } };
  gleich('mündlich mit Prozenten und UE: gleiche Regel', [rechne(u, 'S').mitarbeit, rechne(u, 'S').prozent?.mitarbeit].join(), '5,40');

  // Klassenarbeiten 9 % und 75 %: UPZ 42 % = Note 5, nicht Notenschnitt 3,5
  const k = leer();
  k.leistungen = [{ id: 'k1', name: 'KA 1', gruppe: 'klausuren', art: 'Klausur', gewicht: 1 }, { id: 'k2', name: 'KA 2', gruppe: 'klausuren', art: 'Klausur', gewicht: 1 }];
  k.zellen = { 'k1:S': { wert: 5, prozent: 9 }, 'k2:S': { wert: 2, prozent: 75 } };
  gleich('KA-Prozent', rechne(k, 'S').prozent?.klausuren, 42);
  gleich('KA-Note aus Prozent', rechne(k, 'S').klausuren, 5);
  // Was-wäre-wenn ersetzt den Prozentwert der Zelle
  gleich('Annahme ersetzt Prozent', rechneAngenommen(k, 'S', { k1: 2 }).prozent?.klausuren, 76); // (77 + 75) : 2

  // UPZ-Referenzwerte OSZ: 14 Schüler, gerechnet mit den Prozenten aus der Datei
  const ref = JSON.parse(readFileSync(new URL('../../docs/testfaelle/upz_referenzwerte.json', import.meta.url), 'utf8'));
  const P = (x: number | null | undefined) => (x === null || x === undefined ? undefined : Math.round(x * 100));
  const gw = ref.profile.osz.gewichte;
  let treffer = 0;
  for (const r of ref.profile.osz.schueler) {
    const ku = leer();
    ku.gewichte = { klausuren: 0.5, sonstige: 0.5, mitarbeit: gw.sl_gegen_mitarbeit[1], sl: gw.sl_gegen_mitarbeit[0] };
    const sl: [string, number, number | null | undefined][] = [
      ['sl1', gw.sl1, r.sl1?.prozent], ['sl2', gw.sl2, r.sl2?.prozent], ['ha', gw.hausaufgabe, r.hausaufgabe_prozent],
      ['ue1', gw.uebung1, r.uebung1_prozent], ['pk', gw.punktekonto, r.punktekonto_prozent]
    ];
    ku.leistungen = [
      { id: 'ka1', name: 'KA 1', gruppe: 'klausuren', art: 'Klausur', gewicht: gw.ka1 },
      { id: 'ka2', name: 'KA 2', gruppe: 'klausuren', art: 'Klausur', gewicht: gw.ka2 },
      ...sl.map(([id, g]) => ({ id, name: id, gruppe: 'sl' as const, art: 'Test', gewicht: g })),
      { id: 'mu', name: 'Mündlich', gruppe: 'mitarbeit', art: 'Mündlich', gewicht: 1 }
    ];
    for (const id of ['ka1', 'ka2']) {
      const a = r[id];
      if (a.status === 'ue') ku.zellen[`${id}:S`] = { status: 'UE' };
      else if (a.status === 'krank') ku.zellen[`${id}:S`] = { status: 'E' };
      else if (a.prozent !== null) ku.zellen[`${id}:S`] = { wert: a.note, prozent: P(a.prozent) };
    }
    for (const [id, , pr] of sl) if (pr !== null && pr !== undefined) ku.zellen[`${id}:S`] = { wert: prozentZuOszNote(P(pr)!), prozent: P(pr) };
    if (r.mitarbeit_prozent !== null) ku.zellen['mu:S'] = { wert: prozentZuOszNote(P(r.mitarbeit_prozent)!), prozent: P(r.mitarbeit_prozent) };
    const e = rechne(ku, 'S');
    const z = r.zeugnis;
    gleich(`UPZ OSZ ${r.schueler} KA`, e.prozent?.klausuren, P(z.ka_schnitt_prozent));
    gleich(`UPZ OSZ ${r.schueler} SL zus.`, e.prozent?.sl, P(r.sl_zusammen.prozent));
    gleich(`UPZ OSZ ${r.schueler} SL gesamt`, e.prozent?.sonstige, P(z.sl_gesamt_prozent));
    gleich(`UPZ OSZ ${r.schueler} Zeugnis %`, e.prozent?.gesamt, P(z.zeugnis_prozent));
    gleich(`UPZ OSZ ${r.schueler} Zeugnisnote`, e.gesamt, z.zeugnis_note);
    if (e.gesamt === z.zeugnis_note) treffer++;
  }
  gleich('UPZ OSZ alle Zeugnisnoten gleich', treffer, ref.profile.osz.schueler.length);
}

// Bedienprüfung 23.12.: Gewichtsfeld leer bzw. „0,5“, Warnfarbe mündlich in der OSZ
gleich('gewichtAus leer', gewichtAus(''), null);
gleich('gewichtAus 0', gewichtAus('0'), 0);
gleich('gewichtAus Komma', gewichtAus('0,5'), 0.5);
gleich('gewichtAus negativ', gewichtAus('-1'), null);
gleich('fehlendes Gewicht zählt als 1', spaltenGewicht({ gewicht: null }), 1);
gleich('OSZ mündlich 4,50 = 45 % ist nicht unter der Grenze', stufeUnter('OSZ', 4.5, 45), false);
gleich('OSZ 44 % ist unter der Grenze', stufeUnter('OSZ', 4.51, 44), true);
gleich('FOS 4 NP ist unter der Grenze', stufeUnter('FOS', 4), true);

console.log(`${ok} bestanden, ${fehler} fehlgeschlagen`);
if (fehler) process.exit(1);
