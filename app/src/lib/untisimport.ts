// Echte Übernahme aus WebUntis (V11, Stufe 1: nur lesen).
// Datenschutz: Das Lehrerkonto sieht die ganze Schule. Übernommen wird nur, was zu den EIGENEN Stunden gehört;
// alles andere wird direkt nach dem Abruf im Arbeitsspeicher verworfen und nie gespeichert.
// Ehrlich: Die Zuordnung über das Lehrerkürzel ist aus dem Verbindungstest abgeleitet, aber noch nicht mit echten Daten geprüft.
// Aufgeteilt in Bausteine (EF11): Bausteine, Abruf, Gegencheck, Zusammenführen. Alle Funktionen bleiben über diese Datei erreichbar.

export * from './untisimport/bausteine.ts';
export * from './untisimport/abruf.ts';
export * from './untisimport/gegencheck.ts';
export * from './untisimport/zusammenfuehren.ts';
export * from './untisimport/identitaet.ts';
