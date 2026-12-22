// Namen für eine Runde ohne Klasse (Schnellstart, Methoden, Gruppen). Sie bleiben nur im Arbeitsspeicher dieses Fensters:
// nie gespeichert, nie abgeglichen, weg beim Neuladen oder Schließen.
export const eingefuegt = $state({ text: '' });

/** Zufall und Gruppen ohne Klasse: eingeteilte Gruppen (Kennungen der eingefügten Namen), ebenfalls nur im Arbeitsspeicher. */
export const gebildet = $state({ gruppen: [] as string[][], je: 4 });
