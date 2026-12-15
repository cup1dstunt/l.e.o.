// Kleine, lesbare Fixtures für den WebUntis-Verlaufstest. Alle Personen, Schulen, Noten und Zeiten sind erfunden.
// Datumswerte sind ISO-Texte für die Lesbarkeit; die Sitzungs-Simulation wandelt sie in WebUntis-Zahlen um.

export const SCHULJAHR = { startDate: 20260824, endDate: 20270129 };
export const LEHRER = { id: 77, kuerzel: 'Abc', name: 'Abc' };

export const KLASSEN = [
  { id: 1, name: 'BFS 25-1', teacher1: 77, teacher2: 0 },
  { id: 2, name: 'FOS 26-1', teacher1: 88, teacher2: 0 }
];
export const FAECHER = [
  { id: 10, name: 'E', longName: 'Englisch' },
  { id: 11, name: 'M', longName: 'Mathematik' },
  { id: 12, name: 'LF', longName: 'Lernfeld' }
];
export const RAEUME = [{ id: 1, name: 'R 101' }];

export interface FixtureSchueler {
  id: number;
  key: string;
  vorname: string;
  nachname: string;
  gender: string;
  birthDate: string;
  klasse: string;
}

export const SCHUELER: FixtureSchueler[] = [
  { id: 1001, key: 'B1', vorname: 'Alex', nachname: 'Gleich', gender: 'male', birthDate: '2008-01-15', klasse: 'BFS 25-1' },
  { id: 1002, key: 'F1', vorname: 'Alex', nachname: 'Gleich', gender: 'male', birthDate: '2008-04-05', klasse: 'FOS 26-1' },
  { id: 1003, key: 'B2', vorname: 'Mia', nachname: 'Ohne', gender: 'female', birthDate: '2008-02-20', klasse: 'BFS 25-1' },
  { id: 1004, key: 'B3', vorname: 'Noa', nachname: 'OhneGeburt', gender: 'diverse', birthDate: '', klasse: 'BFS 25-1' },
  { id: 1005, key: 'B4', vorname: 'Lena', nachname: 'Wechsel', gender: 'female', birthDate: '2008-03-10', klasse: 'BFS 25-1' },
  { id: 1007, key: 'F2', vorname: 'Ben', nachname: 'Fokus', gender: 'male', birthDate: '2008-05-06', klasse: 'FOS 26-1' },
  { id: 1008, key: 'F3', vorname: 'Cara', nachname: 'Fokus', gender: 'female', birthDate: '2008-06-07', klasse: 'FOS 26-1' },
  { id: 9999, key: 'X9', vorname: 'Fremd', nachname: 'Person', gender: 'male', birthDate: '2008-07-08', klasse: 'Fremdklasse' }
];

export const BFS_BLOCKWOCHEN = [
  ['2026-09-14', '2026-09-15', '2026-09-16', '2026-09-17', '2026-09-18'],
  ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'],
  ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20'],
  ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']
];
export const FOS_ENGLISCH_MONTAGE = ['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07'];
export const FOS_MATHE_MITTWOCHE = ['2026-11-04', '2026-11-11', '2026-11-18', '2026-11-25', '2026-12-02', '2026-12-09'];

export interface FixtureStunde {
  datum: string;
  beginn: number;
  ende: number;
  klasse: number;
  fach: number;
  code?: 'cancelled' | 'irregular';
  lstext?: string;
}

export function stundenplan(): FixtureStunde[] {
  const out: FixtureStunde[] = [];
  for (const woche of BFS_BLOCKWOCHEN) {
    for (const datum of woche) {
      out.push({ datum, beginn: 800, ende: 930, klasse: 1, fach: 10, ...(datum === '2026-11-05' ? { code: 'cancelled' as const } : {}) });
      if (datum === '2026-09-16' || datum === '2026-11-04' || datum === '2026-11-18' || datum === '2026-12-02') {
        out.push({ datum, beginn: 1000, ende: 1130, klasse: 1, fach: 12 });
      }
    }
  }
  for (const datum of FOS_ENGLISCH_MONTAGE) {
    if (datum === '2026-11-23') {
      out.push({ datum, beginn: 800, ende: 930, klasse: 2, fach: 10, code: 'cancelled' });
      out.push({ datum: '2026-11-24', beginn: 800, ende: 930, klasse: 2, fach: 10, code: 'irregular', lstext: 'Verlegung' });
    } else {
      out.push({ datum, beginn: 800, ende: 930, klasse: 2, fach: 10 });
    }
  }
  for (const datum of FOS_MATHE_MITTWOCHE) out.push({ datum, beginn: 1000, ende: 1130, klasse: 2, fach: 11 });
  return out;
}

export type BuchArt = 'offen' | 'E' | 'UE' | 'verspaetung';
export interface FixtureBuch {
  key: string;
  datum: string;
  beginn: number;
  art: BuchArt;
  minuten?: number;
}
// Phase A: offene/entschuldigte Fehlzeiten, eine alte Zeile außerhalb des späteren Kurzfensters,
// eine Verspätung, eine Doppelstunde und eine absichtliche Dublette derselben Zeile.
export const BUCH_A: FixtureBuch[] = [
  { key: 'B1', datum: '2026-11-03', beginn: 800, art: 'offen' },
  { key: 'B1', datum: '2026-11-03', beginn: 800, art: 'offen' },
  { key: 'B3', datum: '2026-11-04', beginn: 800, art: 'E' },
  { key: 'B4', datum: '2026-11-04', beginn: 1000, art: 'E' },
  { key: 'B4', datum: '2026-09-15', beginn: 800, art: 'E' },
  { key: 'F1', datum: '2026-11-04', beginn: 1000, art: 'offen' },
  { key: 'F2', datum: '2026-11-09', beginn: 800, art: 'verspaetung', minuten: 12 },
  { key: 'F3', datum: '2026-11-11', beginn: 1000, art: 'E' }
];

export const BERICHTSPALTEN = ['id', 'foreName', 'longName', 'klasse.name', 'birthDate', 'attribute.Nachteilsausgleich'];
export function berichtCsv(klasse: string, ids?: number[]): string {
  const zeilen = SCHUELER.filter((s) => ids ? ids.includes(s.id) : s.klasse === klasse);
  return [
    BERICHTSPALTEN.join('\t'),
    ...zeilen.map((s) => [s.id, s.vorname, s.nachname, klasse, s.birthDate, ''].join('\t'))
  ].join('\n');
}
