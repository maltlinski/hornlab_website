/**
 * Aufbau der Seiten aus src/settings/aufbau.json: Reihenfolge der Abschnitte und der Karten darin, Ausgeblendetes,
 * Gelöschtes, Kopien und frei eingefügte Felder. Der Website-Editor schreibt die Datei (docs/bearbeiten.md).
 *
 *   {bloecke('startseite', 'abschnitte', ['einstiege', 'prinzip']).map((b) => <Block … />)}
 *
 * `bekannt` sind die Teile, die die Ansicht kennt. Dazu kommen:
 * - Kopien „<id>--<n>“ (Duplizieren im Editor): Sie sehen aus wie ihre Vorlage <id>, ihre Texte stehen in texte.json
 *   unter eigenem Namen (Abschnitt: eigener Abschnitt „<id>--<n>“; Karte: Schlüssel „<id>--<n>_feld“ statt „<id>_feld“).
 * - freie Abschnitte „neu-<n>“ (nur in der Liste „abschnitte“): Überschrift und Felder (FreierAbschnitt.astro).
 * Die Reihenfolge kommt aus der Datei, Unbekanntes fällt weg, was fehlt, steht am Ende – außer es ist gelöscht
 * („weg“). So bricht keine Seite, wenn Datei und Ansicht auseinanderlaufen.
 */
import daten from '../settings/aufbau.json';
import type { Feld } from './felder';
import { ausSchluessel, teileAus, type SeitenAufbau, type Teil } from './aufbau-regeln';

export * from './aufbau-regeln';
export type AufbauSeite = Exclude<keyof typeof daten, `_${string}`>;

const seite = (s: AufbauSeite) => daten[s] as SeitenAufbau;

/** Abschnitte einer Seite oder Karten einer Liste (Liste = Id des Abschnitts, in dem sie stehen) */
export function bloecke<T extends string>(s: AufbauSeite, liste: string, bekannt: readonly T[]): Teil<T | 'neu'>[] {
  return teileAus(seite(s), liste, bekannt);
}

/** Frei eingefügte Felder eines Abschnitts (mit „aus“ wie Karten der Liste „felder-<abschnitt>“) */
export function felderVon(s: AufbauSeite, abschnitt: string): (Feld & { aus: boolean })[] {
  const a = seite(s);
  const aus = new Set(a.aus ?? []);
  return (a.felder?.[abschnitt] ?? []).map((f) => ({ ...f, aus: aus.has(ausSchluessel(`felder-${abschnitt}`, f.id)) }));
}
