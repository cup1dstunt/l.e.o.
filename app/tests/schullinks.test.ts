import { linkSaeubern } from '../src/lib/schullinks.ts';
let ok = 0, fehler = 0;
function gleich(n: string, ist: unknown, soll: unknown) { if (ist === soll) ok++; else { fehler++; console.log(`FEHLER ${n}: ${ist} statt ${soll}`); } }
gleich('ohne https', linkSaeubern('osz-lus.de/formulare'), 'https://osz-lus.de/formulare');
gleich('mit Port', linkSaeubern('example.org:8080/x'), 'https://example.org:8080/x');
gleich('http bleibt', linkSaeubern('http://example.org'), 'http://example.org/');
gleich('mailto', linkSaeubern('mailto:sek@example.org'), 'mailto:sek@example.org');
gleich('javascript verboten', linkSaeubern('javascript:alert(1)'), '');
gleich('data verboten', linkSaeubern('data:text/html,x'), '');
gleich('Leerzeichen', linkSaeubern('zwei worte.de'), '');
gleich('kein Punkt', linkSaeubern('formulare'), '');
console.log(`schullinks: ${ok} ok, ${fehler} Fehler`);
if (fehler) process.exit(1);
