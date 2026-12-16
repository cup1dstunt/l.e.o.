// QA-1 DeepSeek: gemeinsames Szenario A (wie in probe-verlauf.mts) für Importfehler-Proben.
import { basisStundenplan, type FixtureStunde, type FixtureBuch } from './fixture.ts';
import { LEHRER } from './fixture.ts';
import type { BuchZeile } from './mock.ts';

export function planA(): FixtureStunde[] {
  const p = basisStundenplan();
  for (const s of p) {
    if (s.klasse === 1 && s.fach === 10 && s.datum === '2026-11-05' && s.beginn === 800) s.code = 'cancelled';
    if (s.klasse === 2 && s.fach === 10 && s.datum === '2026-11-23' && s.beginn === 800) s.code = 'cancelled';
    if (s.klasse === 1 && s.fach === 11 && s.datum === '2026-11-19' && s.beginn === 900) s.raum = 'R102';
  }
  p.push({ datum: '2026-11-24', beginn: 800, ende: 930, klasse: 2, fach: 10, raum: 'R201', code: 'irregular', lstext: 'Verlegung' });
  return p;
}

const rohX999 = {
  studentId: 'X999', date: 20261103, startTime: 800, teacherIds: [LEHRER.id],
  excuseStatus: '', absenceReason: 'Abw oM', absentTime: 90
};

export function buchA(): BuchZeile[] {
  const z = (studentId: number | string, datum: string, beginn: number, art: FixtureBuch['art'], extra: Partial<FixtureBuch> = {}): BuchZeile =>
    ({ studentId, datum, beginn, art, ...extra });
  return [
    z(1001, '2026-09-15', 800, 'offen'), z(1001, '2026-09-15', 800, 'offen'),
    z('B2', '2026-11-03', 800, 'E'), z(1002, '2026-11-03', 900, 'E'),
    z(1003, '2026-11-04', 800, 'UE'), z(1004, '2026-11-04', 900, 'offen'),
    z('B5', '2026-11-17', 900, 'E'), z(1006, '2026-11-18', 1100, 'E'),
    z(1007, '2026-11-18', 800, 'verspaetung', { minuten: 12 }), z(1012, '2026-11-19', 800, 'E'),
    z(1008, '2026-11-20', 900, 'UE'), z(1009, '2026-10-28', 800, 'offen'),
    z(2001, '2026-11-02', 800, 'offen'), z(2002, '2026-11-04', 1000, 'E'),
    z(2003, '2026-11-09', 800, 'UE'), z(2003, '2026-11-09', 800, 'UE'),
    z(2001, '2026-11-11', 1000, 'verspaetung', { minuten: 8 }), z(2004, '2026-11-16', 800, 'offen'),
    z(2005, '2026-11-18', 1000, 'E'), z(2006, '2026-11-25', 1000, 'verspaetung', { minuten: 5 }),
    z(2007, '2026-11-24', 800, 'offen'), z(2008, '2026-10-14', 800, 'offen'),
    { studentId: 'X999', datum: '2026-11-03', beginn: 800, art: 'offen', roh: rohX999 }
  ];
}
