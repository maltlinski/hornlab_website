/**
 * Horni Bescheid geben, dass etwas passiert ist: rufeHorni('geschafft'). Was er dazu spielt, steht in src/lib/horni.ts
 * (ANLAESSE), ob er gerade darf, entscheidet src/scripts/horni.ts. Ein Ruf, bevor sein Skript läuft, wartet auf ihn.
 */
import type { Anlass } from '../lib/horni';

let horni: ((anlass: Anlass) => void) | null = null;
let wartet: Anlass | null = null;

export function rufeHorni(anlass: Anlass): void {
  if (horni) horni(anlass);
  else wartet = anlass;
}
export function horniHoert(auf: (anlass: Anlass) => void): void {
  horni = auf;
  if (wartet) auf(wartet);
  wartet = null;
}
