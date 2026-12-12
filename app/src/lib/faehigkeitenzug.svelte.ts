// Fähigkeiten (E237): Zustand fürs Ziehen und Antippen. Eine Fähigkeit wird aus der Leiste auf einen Block im Zeitstrahl
// gezogen (Zeiger statt HTML-Ziehen, damit es auch auf dem iPad geht) oder erst angetippt und dann der Block angetippt.
import type { Format } from './typen.ts';

export const FARBEN = ['#5d8a8e', '#d9a441', '#b4637a', '#2f5d62', '#7b6bb0', '#6a9a5b'];
export const farbeVon = (alle: Format[], id: string) => FARBEN[Math.max(0, alle.findIndex((f) => f.id === id)) % FARBEN.length];

export const fz = $state<{ gewaehlt: string | null; zieht: { id: string; name: string; x: number; y: number; bewegt: boolean } | null }>({ gewaehlt: null, zieht: null });
