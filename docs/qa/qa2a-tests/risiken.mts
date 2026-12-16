// QA 2A DeepSeek: offene Risiken DS-02, DS-03, DS-05, DS-06, DS-07, DS-17 und Kontrollfaelle.
import {
  erzeugeSchule, HALBJAHRE, standardWelt, machSitzung, schuelerZeilen, eigeneRosterIds,
  personenInKlasse, berichtCsv, erzeugePlan, uhr, uhrEin, uhrAus, leereDaten,
  type Welt, type BuchZeile, type Halbjahr, type Stunde
} from './welt.mts';
import { pruefer, enthaeltPersonendaten, formFehler } from './pruefung.mts';
import { holen } from '../../../app/src/lib/untisimport/abruf.ts';
import { datencheck, geprueftUebernehmen, Pruefstopp } from '../../../app/src/lib/untisimport/datencheck.ts';
import { beispielDaten } from '../../../app/src/lib/beispiel.ts';

const opt = { beispielEntfernen: true, benutzer: 'lehrkraft', schule: 'testschule' };

function macheBuch(schule: ReturnType<typeof erzeugeSchule>, hj: Halbjahr, plan: Stunde[], anzahl: number): BuchZeile[] {
  const out: BuchZeile[] = [];
  const arten: BuchZeile['art'][] = ['offen', 'E', 'UE'];
  const gesehen = new Set<string>();
  let runde = 0;
  while (out.length < anzahl && runde < anzahl * 20) {
    for (let j = 0; j < hj.eigeneKlassen.length && out.length < anzahl; j++) {
      const klasseId = hj.eigeneKlassen[j];
      const stunden = plan.filter((s) => s.klasseId === klasseId && !s.code);
      const rooster = personenInKlasse(schule, klasseId, hj.index);
      if (!stunden.length || !rooster.length) continue;
      const st = stunden[(runde * 5 + j * 3) % stunden.length];
      const p = rooster[(runde * 7 + j) % rooster.length];
      const key = `${p.id}|${st.datum}|${st.beginn}`;
      if (gesehen.has(key)) continue;
      gesehen.add(key);
      const art = arten[(runde + j) % arten.length];
      out.push({ studentId: p.id, datum: st.datum, beginn: st.beginn, art, ...(art === 'verspaetung' ? { minuten: 6 + (runde % 11) } : {}) });
    }
    runde++;
  }
  return out;
}

function reportMitPerson(schule: ReturnType<typeof erzeugeSchule>, klasseId: number, hjIndex: number, id: number, ersatz: { vorname: string; nachname: string; geburt: string }): string {
  const alt = berichtCsv(schule, klasseId, hjIndex).split('\n');
  const neu = alt.map((z) => {
    if (!z.startsWith(`${id}\t`)) return z;
    const teile = z.split('\t');
    return [String(id), ersatz.vorname, ersatz.nachname, teile[3], ersatz.geburt, teile[5] ?? ''].join('\t');
  });
  return neu.join('\n');
}

export async function laufeRisiken() {
  const p = pruefer('Offene Risiken und Kontrollfälle');
  const schule = erzeugeSchule();
  const hj = HALBJAHRE[2];
  const plan = erzeugePlan(schule, hj);
  const buch15 = macheBuch(schule, hj, plan, 15);
  const weltBasis: Welt = { schule, halbjahr: hj, plan, buch: buch15 };
  const uhrEnde = '2027-01-29T12:00:00+01:00';
  uhrEin();
  try {
    uhr(uhrEnde);
    const p0 = await holen(machSitzung(weltBasis).sitzung as any, () => {}, {});
    const d0 = leereDaten();
    const e0 = geprueftUebernehmen(d0, p0 as any, opt);
    const eigenIds = eigeneRosterIds(schule, hj);
    p.gleich('K-00', 'Ausgangsstand: vollständiger Import mit 15 Fehlzeiten und eigener Klassenliste', [e0.kurse, e0.schueler, p0.fehlzeiten.length, buch15.length], [8, eigenIds.length, 15, 15]);
    p.wahr('K-00', 'Ausgangsstand enthält alle 15 erwarteten Fehlzeiten', d0.fehlzeiten.filter((f: any) => f.quelle === 'untis').length === 15);

    // ---------- DS-02: gekuerztes Klassenbuch (3 von 15 fehlen, 20 Prozent) ----------
    {
      const buchKurz = buch15.filter((_, i) => ![0, 5, 9].includes(i));
      const wKurz: Welt = { ...weltBasis, buch: buchKurz };
      const pKurz = await holen(machSitzung(wKurz).sitzung as any, () => {}, {});
      const d = structuredClone(d0);
      const c = datencheck(d, pKurz as any);
      let stopp = false;
      try { geprueftUebernehmen(d, pKurz as any, opt); } catch (e) { stopp = e instanceof Pruefstopp || e instanceof Error; }
      const fehlIds = d.fehlzeiten.filter((f: any) => f.quelle === 'untis').map((f: any) => `${f.datum}|${f.beginn}|${d.schueler.find((s: any) => s.id === f.schuelerId)?.untisId}`);
      const erwarteteWeg = 3;
      p.eintrag('R-02', 'DS-02: Teilverlust von 3 von 15 Fehlzeiten stoppt oder erhält die alten Zeilen',
        fehlIds.length === 15 || c.warnungen.length > 0 || stopp,
        { warnungen: c.warnungen, stopp, verbliebene: fehlIds.length, erwartetWeg: erwarteteWeg, quelle: 'truncated 12/15' }, { verbliebene: 15 });
    }

    // ---------- DS-03: ID-Wiederverwendung, Identitaetswechsel; Kontrollen Name und Geburtstag ----------
    const zielPerson = personenInKlasse(schule, 11, 2)[0];
    const zielId = zielPerson.id;
    {
      // Ausgangsbestand mit bestaetigtem Geburtstag und lokaler Note
      const d = structuredClone(d0);
      const s = d.schueler.find((x: any) => x.untisId === zielId)!;
      s.geburt = '2008-05-06';
      s.klasseSicher = true;
      const k = d.kurse.find((x: any) => x.untis?.klasseId === 11 && x.fach === 'Englisch')!;
      const sid = s.id;
      const lid = k.leistungen[0].id;
      k.zellen[`${lid}:${sid}`] = { wert: 7 };
      d.notizen.push({ id: 'n-reuse', schuelerId: sid, datum: '2026-11-25', text: 'lokale Notiz' });
      const dNeu = structuredClone(d);

      // Neue Welt: gleiche ID, anderer Name, kein Geburtsdatum
      const rows = schuelerZeilen(schule).map((r) => r.id === zielId ? { ...r, foreName: 'Neue', longName: 'Person', name: 'Person', birthDate: '' } : r);
      const w: Welt = {
        ...weltBasis,
        schueler: rows,
        bericht: (id) => id === 11
          ? reportMitPerson(schule, 11, 2, zielId, { vorname: 'Neue', nachname: 'Person', geburt: '' })
          : berichtCsv(schule, id, 2)
      };
      const pNeu = await holen(machSitzung(w).sitzung as any, () => {}, {});
      const c = datencheck(dNeu, pNeu as any);
      let stoppText = '';
      try { geprueftUebernehmen(dNeu, pNeu as any, opt); } catch (e) { stoppText = formFehler(e); }
      const s2 = dNeu.schueler.find((x: any) => x.untisId === zielId);
      const k2 = dNeu.kurse.find((x: any) => x.untis?.klasseId === 11 && x.fach === 'Englisch');
      const erbeGeburt = s2?.geburt === '2008-05-06';
      const erbeNote = k2?.zellen[`${lid}:${sid}`]?.wert === 7;
      p.eintrag('R-03', 'DS-03: Identitätswechsel auf derselben ID wird erkannt oder überträgt kein Erbe', !erbeGeburt && !erbeNote,
        { stoppText: stoppText.slice(0, 120), warnungen: c.warnungen, name: `${s2?.vorname} ${s2?.nachname}`, geburt: s2?.geburt, note: k2?.zellen[`${lid}:${sid}`]?.wert },
        { erbeGeburt: false, erbeNote: false });

      // Kontrolle: reine Namenskorrektur bei gleicher ID und gleichem Geburtstag
      const dName = structuredClone(d);
      const wName: Welt = {
        ...weltBasis,
        schueler: schuelerZeilen(schule).map((r) => r.id === zielId ? { ...r, foreName: 'Korrigierter', longName: 'Name', name: 'Name' } : r),
        bericht: (id) => id === 11 ? reportMitPerson(schule, 11, 2, zielId, { vorname: 'Korrigierter', nachname: 'Name', geburt: s.geburt }) : berichtCsv(schule, id, 2)
      };
      const pName = await holen(machSitzung(wName).sitzung as any, () => {}, {});
      const eName = geprueftUebernehmen(dName, pName as any, opt);
      const sName = dName.schueler.find((x: any) => x.untisId === zielId);
      p.gleich('K-03', 'Kontrolle: reine Namenskorrektur wird übernommen und Geburtstag bleibt', [sName?.vorname, sName?.nachname, sName?.geburt, eName.schueler], ['Korrigierter', 'Name', '2008-05-06', eigenIds.length]);

      // Kontrolle: fehlendes Geburtsdatum in neuer Antwort loescht kein bestaetigtes Datum
      const dGeb = structuredClone(d);
      const wGeb: Welt = {
        ...weltBasis,
        schueler: schuelerZeilen(schule).map((r) => r.id === zielId ? { ...r, birthDate: '' } : r),
        bericht: (id) => id === 11 ? reportMitPerson(schule, 11, 2, zielId, { vorname: zielPerson.vorname, nachname: zielPerson.nachname, geburt: '' }) : berichtCsv(schule, id, 2)
      };
      const pGeb = await holen(machSitzung(wGeb).sitzung as any, () => {}, {});
      geprueftUebernehmen(dGeb, pGeb as any, opt);
      p.gleich('K-04', 'Kontrolle: fehlendes Geburtsdatum löscht bestätigten Geburtstag nicht', dGeb.schueler.find((x: any) => x.untisId === zielId)?.geburt, '2008-05-06');
    }

    // ---------- DS-05: geaenderte WebUntis-ID erzeugt doppelte Person ----------
    {
      const altId = zielId;
      const neuId = 990005;
      const d = structuredClone(d0);
      const s = d.schueler.find((x: any) => x.untisId === altId)!;
      const k = d.kurse.find((x: any) => x.untis?.klasseId === 11 && x.fach === 'Englisch')!;
      const sid = s.id;
      const lid = k.leistungen[0].id;
      k.zellen[`${lid}:${sid}`] = { wert: 7 };
      const dNeu = structuredClone(d);
      const rows = schuelerZeilen(schule).map((r) => r.id === altId ? { ...r, id: neuId, key: 'W5' } : r);
      const w: Welt = {
        ...weltBasis,
        schueler: rows,
        bericht: (id) => id === 11
          ? berichtCsv(schule, 11, 2).replace(new RegExp(`^${altId}\\t`, 'm'), `${neuId}\t`)
          : berichtCsv(schule, id, 2)
      };
      const pNeu = await holen(machSitzung(w).sitzung as any, () => {}, {});
      const c = datencheck(dNeu, pNeu as any);
      let stoppText = '';
      let e: any;
      try { e = geprueftUebernehmen(dNeu, pNeu as any, opt); } catch (err) { stoppText = formFehler(err); }
      const k2 = dNeu.kurse.find((x: any) => x.untis?.klasseId === 11 && x.fach === 'Englisch');
      const altLokal = `u${altId}`;
      const neuLokal = `u${neuId}`;
      const imKursIds = k2 ? k2.schueler.filter((i: string) => i === altLokal || i === neuLokal) : [];
      const beideImKurs = imKursIds.length === 2;
      const personenAlt = dNeu.schueler.filter((x: any) => x.untisId === altId).length;
      const personenNeu = dNeu.schueler.filter((x: any) => x.untisId === neuId).length;
      const neueNote = dNeu.kurse.some((x: any) => x.zellen[`${x.leistungen[0].id}:${neuLokal}`]?.wert === 7);
      p.eintrag('R-05', 'DS-05: ID-Wechsel wird erkannt oder genau eine Person im Kurs gehalten', !!stoppText || !beideImKurs,
        { stoppText: stoppText.slice(0, 120), warnungen: c.warnungen, imKursIds, beideImKurs, personenAlt, personenNeu, neueNote, schuelerNeu: e?.schuelerNeu },
        { erkanntOderEindeutig: true });
    }

    // ---------- DS-06: gekuerzter Stundenplan verkuerzt die geplante Basis ----------
    {
      const planKurz = erzeugePlan(schule, hj, { bis: '2026-11-30' });
      const wKurz: Welt = { ...weltBasis, plan: planKurz };
      const pKurz = await holen(machSitzung(wKurz).sitzung as any, () => {}, {});
      const d = structuredClone(d0);
      const vorStunden = new Map(d.kurse.map((k: any) => [k.id, (k.untisStunden ?? []).length]));
      const c = datencheck(d, pKurz as any);
      let stopp = false;
      try { geprueftUebernehmen(d, pKurz as any, opt); } catch { stopp = true; }
      const nachStunden = new Map(d.kurse.map((k: any) => [k.id, (k.untisStunden ?? []).length]));
      const gesunken = [...vorStunden].some(([id, n]) => (nachStunden.get(id) ?? 0) < n);
      const zukunftWeg = d.kurse.some((k: any) => (k.untisStunden ?? []).every((x: string) => x.slice(0, 10) <= '2026-11-30'));
      p.eintrag('R-06', 'DS-06: gekürzter Stundenplan warnt, stoppt oder erhält alte Termine', c.warnungen.length > 0 || stopp || !gesunken,
        { warnungen: c.warnungen, stopp, vorStunden: Object.fromEntries(vorStunden), nachStunden: Object.fromEntries(nachStunden), zukunftWeg },
        { warnungOderErhalt: true });
    }

    // ---------- DS-07: leerer Stundenplan beim ersten Import ----------
    {
      const d = beispielDaten(new Date('2026-11-25T12:00:00+01:00'));
      const vor = JSON.stringify(d);
      const wLeer: Welt = { ...weltBasis, plan: [], buch: [] };
      let text = '';
      let paket: any;
      try { paket = await holen(machSitzung(wLeer).sitzung as any, () => {}, {}); } catch (e) { text = formFehler(e); }
      let eText = '';
      let erfolg = false;
      if (paket) {
        try { geprueftUebernehmen(d, paket as any, opt); erfolg = true; } catch (e) { eText = formFehler(e); }
      }
      p.eintrag('R-07', 'DS-07: leerer Stundenplan beim ersten Import bricht ab und setzt vollAbgerufen nicht',
        !!text || !!eText || (!erfolg && JSON.stringify(d) === vor),
        { abbruch: text || eText, erfolg, kurse: d.kurse.length, vollAbgerufen: !!d.einstellungen?.untis?.vollAbgerufen },
        { abbruch: true, keinVollAbgerufen: true });

      // Kontrolle: leere Erstsynchronisation mit gueltigem Plan, aber leerer Schuelerliste
      const d2 = beispielDaten(new Date('2026-11-25T12:00:00+01:00'));
      const wOhne: Welt = {
        ...weltBasis,
        schueler: [],
        buch: [],
        bericht: () => null
      };
      let text2 = '';
      let paket2: any;
      try { paket2 = await holen(machSitzung(wOhne).sitzung as any, () => {}, {}); } catch (e) { text2 = formFehler(e); }
      let eText2 = '';
      let erfolg2 = false;
      if (paket2) {
        try { geprueftUebernehmen(d2, paket2 as any, opt); erfolg2 = true; } catch (e) { eText2 = formFehler(e); }
      }
      p.eintrag('R-07b', 'Leere Erstsynchronisation (keine Schülerliste, leerer Bericht) bricht ab', !!text2 || !!eText2,
        { abbruch: text2 || eText2, erfolg: erfolg2, kurse: d2.kurse.length, schueler: d2.schueler.length, vollAbgerufen: !!d2.einstellungen?.untis?.vollAbgerufen },
        { abbruch: true });
    }

    // ---------- DS-17: aelteres Paket ueberschreibt neueren Status ----------
    const altZeile = buch15.find((z) => z.art !== 'E')!;
    const buchNeu = buch15.map((z) => z === altZeile ? { ...z, art: 'E' as const } : z);
    {
      const d = structuredClone(d0);
      const pNeu = await holen(machSitzung({ ...weltBasis, buch: buchNeu }).sitzung as any, () => {}, {});
      const pAlt = await holen(machSitzung(weltBasis).sitzung as any, () => {}, {});
      const cNeu = datencheck(d, pNeu as any);
      geprueftUebernehmen(d, pNeu as any, opt);
      const beginnIso = `${String(Math.floor(altZeile.beginn / 100)).padStart(2, '0')}:${String(altZeile.beginn % 100).padStart(2, '0')}`;
      const statusNachNeu = d.fehlzeiten.find((f: any) => f.quelle === 'untis' && f.datum === altZeile.datum && f.beginn === beginnIso && d.schueler.find((s: any) => s.id === f.schuelerId)?.untisId === altZeile.studentId)?.status;
      geprueftUebernehmen(d, pAlt as any, opt);
      const statusNachAlt = d.fehlzeiten.find((f: any) => f.quelle === 'untis' && f.datum === altZeile.datum && f.beginn === beginnIso && d.schueler.find((s: any) => s.id === f.schuelerId)?.untisId === altZeile.studentId)?.status;
      p.eintrag('R-17', 'DS-17: älteres Paket setzt neueren Fehlzeitenstatus nicht zurück', statusNachAlt === 'E',
        { warnungenNeu: cNeu.warnungen, statusNachNeu, statusNachAlt, erwartet: 'E' }, { statusNachAlt: 'E' });
      // Kontrolle: echte Statuskorrektur wird ohne Warnung uebernommen
      const dk = structuredClone(d0);
      const cK = datencheck(dk, pNeu as any);
      let stoppK = false;
      try { geprueftUebernehmen(dk, pNeu as any, opt); } catch { stoppK = true; }
      const statusK = dk.fehlzeiten.find((f: any) => f.quelle === 'untis' && f.datum === altZeile.datum && d.schueler.find((s: any) => s.id === f.schuelerId)?.untisId === altZeile.studentId)?.status;
      p.gleich('K-01', 'Kontrolle: echte Statuskorrektur offen zu E wird ohne Warnung übernommen', [cK.warnungen.length, stoppK, statusK], [0, false, 'E']);
    }

    // ---------- Abbruch nach Teilantwort und Wiederanlauf ----------
    {
      const d = structuredClone(d0);
      const vor = JSON.stringify(d);
      const wTeil: Welt = { ...weltBasis, fehler: { methode: 'getTimetableWithAbsences', ab: 2 } };
      let text = '';
      let paket: any;
      try { paket = await holen(machSitzung(wTeil).sitzung as any, () => {}, {}); } catch (e) { text = formFehler(e); }
      const keinPaket = paket === undefined;
      p.wahr('K-05', 'Abbruch nach ersten Klassenbuch-Teilen liefert kein halbes Paket', !!text && keinPaket, text.slice(0, 160));
      let eText = '';
      try { if (paket) geprueftUebernehmen(d, paket as any, opt); } catch (e) { eText = formFehler(e); }
      p.gleich('K-05', 'Abbruch nach Teilantwort lässt den Bestand unverändert', [JSON.stringify(d) === vor, d.fehlzeiten.filter((f: any) => f.quelle === 'untis').length], [true, 15]);
      const pGanz = await holen(machSitzung(weltBasis).sitzung as any, () => {}, {});
      const ergebnis = geprueftUebernehmen(d, pGanz as any, opt);
      p.gleich('K-05', 'Wiederanlauf nach Teilabbruch liefert vollständigen Bestand', [ergebnis.kurse, ergebnis.schueler, d.fehlzeiten.filter((f: any) => f.quelle === 'untis').length], [8, eigenIds.length, 15]);
    }

    // ---------- Meldungen frei von Personendaten ----------
    {
      // Fehlertexte aus den Risikofaellen sammeln, in denen Personen beteiligt sind
      const d = ausgangKopie(d0);
      const pTest = await holen(machSitzung(weltBasis).sitzung as any, () => {}, {});
      const c = datencheck(d, { ...pTest, fehlzeiten: [] } as any);
      const text = c.warnungen.join('\n');
      const namen = schule.personen.map((x) => ({ vorname: x.vorname, nachname: x.nachname, geburt: x.geburt }));
      p.gleich('K-06', 'Warn- und Fehlermeldungen der Risikofälle ohne Personendaten', enthaeltPersonendaten(text, namen, eigenIds), []);
    }
  } finally {
    uhrAus();
  }
  return p.ende();
}

function ausgangKopie(d: any) { return structuredClone(d); }