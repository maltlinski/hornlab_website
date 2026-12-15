/**
 * Regeln des Aufbaus ohne Datei (src/lib/aufbau.ts liest src/settings/aufbau.json und nutzt sie; Tests prüfen sie
 * direkt). Erklärt in src/lib/aufbau.ts.
 */
import type { Feld } from './felder';

export interface SeitenAufbau {
  abschnitte: string[];
  listen?: Record<string, string[]>;
  /** ausgeblendet: Abschnitt „id“, Karte „liste.id“ */
  aus?: string[];
  /** gelöscht (Teile, die die Ansicht kennt; Kopien und Freies fallen beim Löschen ganz aus der Datei) */
  weg?: string[];
  /** frei eingefügte Felder je Abschnitt, in ihrer Reihenfolge */
  felder?: Record<string, Feld[]>;
}
export interface Teil<T extends string = string> {
  id: string;
  /** wonach der Teil aussieht: die Id selbst, bei Kopien die Id vor „--“, bei freien Abschnitten „neu“ */
  vorlage: T;
  /**
   * ausgeblendet (true) oder gelöscht ('weg'): steht nur als <template> im HTML, nicht sichtbar, nicht vorgelesen.
   * Der Editor zeigt Ausgeblendetes blass und holt Gelöschtes mit Rückgängig zurück.
   */
  aus: boolean | 'weg';
}

/** Vorlage einer Id: „profi--2“ → „profi“, „neu-3“ → „neu“ */
export const vorlageVon = (id: string) => (/^neu-\d+$/.test(id) ? 'neu' : id.split('--')[0]);
/** Schlüssel in „aus“ und „weg“ */
export const ausSchluessel = (liste: string, id: string) => (liste === 'abschnitte' ? id : `${liste}.${id}`);

/** Teile einer Liste nach einem Aufbau (ohne Datei, für Tests) */
export function teileAus<T extends string>(s: SeitenAufbau, liste: string, bekannt: readonly T[]): Teil<T | 'neu'>[] {
  const reihe = (liste === 'abschnitte' ? s.abschnitte : s.listen?.[liste]) ?? [];
  const weg = new Set(s.weg ?? []);
  const aus = new Set(s.aus ?? []);
  const erlaubt = (id: string) => {
    const v = vorlageVon(id);
    return (bekannt as readonly string[]).includes(v) || (v === 'neu' && liste === 'abschnitte');
  };
  const ids = [...new Set([...reihe.filter(erlaubt), ...bekannt.filter((id) => !reihe.includes(id))])].filter(
    // Kopien und Freies fallen beim Löschen aus der Datei; „weg“ gilt nur für Teile, die die Ansicht kennt
    (id) => !weg.has(ausSchluessel(liste, id)) || (bekannt as readonly string[]).includes(id),
  );
  return ids.map((id) => ({
    id,
    vorlage: vorlageVon(id) as T | 'neu',
    aus: weg.has(ausSchluessel(liste, id)) ? 'weg' : aus.has(ausSchluessel(liste, id)),
  }));
}
