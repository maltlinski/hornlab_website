/**
 * Lektionen laden (src/content/lektionen/). Ausgeblendete (`sichtbar: false`) filtert der Lader, nie erst die Ansicht.
 * Der Status ist im Mockup ein Beispielstand aus der Datei; später kommt er aus dem Konto der Person.
 */
import { getCollection, type CollectionEntry } from 'astro:content';

export type Lektion = CollectionEntry<'lektionen'>['data'];

export async function getLektionen(): Promise<Lektion[]> {
  const alle = await getCollection('lektionen', ({ data }) => data.sichtbar);
  return alle.map((e) => e.data).sort((a, b) => a.nummer.localeCompare(b.nummer));
}

/** Gesperrte Lektionen haben keine eigene Seite (die Karte ist kein Link). */
export const istFrei = (l: Lektion) => l.status !== 'locked';

/** Die Lektion davor (für „Wird nach Lektion 01 freigeschaltet.“) */
export function vorgaenger(alle: Lektion[], l: Lektion): Lektion | undefined {
  const i = alle.findIndex((x) => x.nummer === l.nummer);
  return i > 0 ? alle[i - 1] : undefined;
}

/** Gesamtdauer der Videos einer Lektion als m:ss */
export function gesamtdauer(l: Lektion): string {
  const s = l.videos.reduce((sum, v) => {
    const [m, sec] = v.dauer.split(':').map(Number);
    return sum + m * 60 + sec;
  }, 0);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Stationen des Lernpfads: erledigt, die erste freie nicht erledigte ist „aktuell“, der Rest gesperrt. */
export function stationen(alle: Lektion[]): { lektion: Lektion; status: 'done' | 'current' | 'locked' }[] {
  let aktuell = false;
  return alle.map((lektion) => {
    if (lektion.status === 'done') return { lektion, status: 'done' as const };
    if (!aktuell && lektion.status !== 'locked') { aktuell = true; return { lektion, status: 'current' as const }; }
    return { lektion, status: 'locked' as const };
  });
}
