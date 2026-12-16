// QA 2C · C12: noch offen (wird in dieser Etappe ausgefüllt).
import { FallSammler } from './fall.mts';
export async function laufeC12(s: FallSammler): Promise<void> {
  s.fall('C12-00', 'C12 noch nicht implementiert', () => ({
    status: 'blockiert', soll: 'Arbeitspaket C12 ausführen', ist: 'noch nicht implementiert',
    auswirkung: 'Unvollständiger Lauf.'
  }));
}
