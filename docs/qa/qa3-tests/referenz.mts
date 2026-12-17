// QA 3: unabhängige Referenzrechnung. Importiert keine Funktionen aus app/src/lib,
// nur Typen/Daten werden von außen übergeben. Die Regeln stehen in docs/RECHENLOGIK.md.

export function gewichtetesMittel(posten: { wert: number | null; gewicht: number }[]): number | null {
  let summe = 0;
  let nenner = 0;
  for (const p of posten) {
    if (p.wert === null || p.gewicht <= 0) continue;
    summe += p.wert * p.gewicht;
    nenner += p.gewicht;
  }
  return nenner > 0 ? summe / nenner : null;
}

/** Kaufmännisch runden wie Excel RUNDEN (x,5 aufwärts). */
export function kaufmRunden(x: number): number {
  return Math.floor(x + 0.5 + 1e-9);
}

/** OSZ: ganze Prozent abschneiden. */
export function oszAbschneiden(x: number | null): number | null {
  return x === null ? null : Math.floor(x + 1e-9);
}

export const OSZ_GRENZEN = [0, 9, 45, 55, 70, 85];
export const OSZ_NOTEN = [6, 5, 4, 3, 2, 1];

export function oszNote(prozent: number): number {
  let note = 6;
  OSZ_GRENZEN.forEach((grenze, i) => { if (prozent >= grenze - 1e-9) note = OSZ_NOTEN[i]; });
  return note;
}

export const OSZ_ANKER: [number, number][] = [[1, 92], [1.5, 85], [2, 77], [2.5, 70], [3, 62], [3.5, 55], [4, 50], [4.5, 45], [5, 27], [5.5, 9], [6, 4]];

export function notenschnittProzent(note: number): number {
  const x = Math.max(1, Math.min(6, note));
  for (let i = 1; i < OSZ_ANKER.length; i++) {
    const [n1, p1] = OSZ_ANKER[i - 1];
    const [n2, p2] = OSZ_ANKER[i];
    if (x <= n2 + 1e-9) return Math.floor(p1 + ((x - n1) / (n2 - n1)) * (p2 - p1) + 1e-9);
  }
  return OSZ_ANKER[OSZ_ANKER.length - 1][1];
}

export function fosErgebnis(daten: {
  klausuren: (number | null)[]; klausurGewichte?: number[];
  mitarbeit: (number | null)[]; mitarbeitGewichte?: number[];
  tests: (number | null)[]; testGewichte?: number[];
  mitarbeitAnteil?: number; testAnteil?: number;
}) {
  const mit = daten.mitarbeitAnteil ?? 0.6;
  const slG = daten.testAnteil ?? 0.4;
  const kaRoh = gewichtetesMittel(daten.klausuren.map((wert, i) => ({ wert, gewicht: daten.klausurGewichte?.[i] ?? 1 })));
  const maRoh = gewichtetesMittel(daten.mitarbeit.map((wert, i) => ({ wert, gewicht: daten.mitarbeitGewichte?.[i] ?? 1 })));
  const slRoh = gewichtetesMittel(daten.tests.map((wert, i) => ({ wert, gewicht: daten.testGewichte?.[i] ?? 1 })));
  const r = (x: number | null) => (x === null ? null : kaufmRunden(x));
  const ka = r(kaRoh), ma = r(maRoh), sl = r(slRoh);
  const atRoh = gewichtetesMittel([{ wert: ma, gewicht: mit }, { wert: sl, gewicht: slG }]);
  const at = r(atRoh);
  const gesRoh = gewichtetesMittel([{ wert: ka, gewicht: 0.5 }, { wert: at, gewicht: 0.5 }]);
  return { kaRoh, maRoh, slRoh, atRoh, gesRoh, ka, ma, sl, at, gesamt: r(gesRoh) };
}

export function oszErgebnis(daten: {
  klausuren: { prozent: number | null; gewicht?: number }[];
  tests: { prozent: number | null; gewicht?: number }[];
  mitarbeit: number[]; // Noten 1–6 (oder Notenschnitt)
  mitarbeitProzent?: number[]; // alternative vollständige Prozentangaben
  mitarbeitAnteil?: number; testAnteil?: number;
}) {
  const mit = daten.mitarbeitAnteil ?? 0.6;
  const sl = daten.testAnteil ?? 0.4;
  const kaRoh = gewichtetesMittel(daten.klausuren.map((x) => ({ wert: x.prozent, gewicht: x.gewicht ?? 1 })));
  const slRoh = gewichtetesMittel(daten.tests.map((x) => ({ wert: x.prozent, gewicht: x.gewicht ?? 1 })));
  const kaP = oszAbschneiden(kaRoh), slP = oszAbschneiden(slRoh);
  const maNote = gewichtetesMittel(daten.mitarbeit.map((wert) => ({ wert, gewicht: 1 })));
  const maP = daten.mitarbeitProzent
    ? oszAbschneiden(gewichtetesMittel(daten.mitarbeitProzent.map((wert) => ({ wert, gewicht: 1 }))))
    : maNote === null ? null : notenschnittProzent(maNote);
  const atRoh = gewichtetesMittel([{ wert: maP, gewicht: mit }, { wert: slP, gewicht: sl }]);
  const atP = oszAbschneiden(atRoh);
  const gesRoh = gewichtetesMittel([{ wert: kaP, gewicht: 0.5 }, { wert: atP, gewicht: 0.5 }]);
  const gesP = oszAbschneiden(gesRoh);
  return { kaRoh, slRoh, atRoh, gesRoh, maNote, kaP, slP, maP, atP, gesP, note: gesP === null ? null : oszNote(gesP) };
}

/** Einfache Fehlzeitenquote aus Rohdaten. */
export function fehlQuote(fehl: number, soll: number): number | null {
  return soll > 0 ? fehl / soll : null;
}
