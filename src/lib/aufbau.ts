/**
 * Aufbau der Seiten aus src/settings/aufbau.json: Reihenfolge der Abschnitte und der Karten darin, Ausgeblendetes.
 * Der Website-Editor verschiebt Abschnitte und Karten und blendet sie aus (docs/bearbeiten.md).
 *
 *   {bloecke('startseite', 'abschnitte', ['einstiege', 'prinzip']).map((b) => <Block … />)}
 *
 * `bekannt` sind die Teile, die die Ansicht kennt: Die Reihenfolge kommt aus der Datei, Unbekanntes fällt weg,
 * was in der Datei fehlt, steht am Ende. So bricht keine Seite, wenn die Datei und die Ansicht auseinanderlaufen.
 */
import daten from '../settings/aufbau.json';

export type AufbauSeite = Exclude<keyof typeof daten, `_${string}`>;
interface SeitenAufbau {
  abschnitte: string[];
  listen?: Record<string, string[]>;
  aus?: string[];
}
export interface Teil<T extends string = string> {
  id: T;
  /** ausgeblendet: steht nur als <template> im HTML (für den Editor), nicht sichtbar, nicht vorgelesen */
  aus: boolean;
}

export function bloecke<T extends string>(seite: AufbauSeite, liste: string, bekannt: readonly T[]): Teil<T>[] {
  const s = daten[seite] as SeitenAufbau;
  const reihe = (liste === 'abschnitte' ? s.abschnitte : s.listen?.[liste]) ?? [];
  const ids = [...reihe.filter((id): id is T => bekannt.includes(id as T)), ...bekannt.filter((id) => !reihe.includes(id))];
  const aus = new Set(s.aus ?? []);
  return ids.map((id) => ({ id, aus: aus.has(liste === 'abschnitte' ? id : `${liste}.${id}`) }));
}
