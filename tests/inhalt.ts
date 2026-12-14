/**
 * Inhalte, wie sie gerade in den Dateien stehen – für Tests, die nicht an einem bestimmten Text, einer Reihenfolge
 * oder einer Anzahl hängen dürfen. Texte, Aufbau, Lektionen und Untertitel ändert die Redaktion im Website-Editor;
 * die Tests prüfen das Verhalten, nicht den Wortlaut (docs/entwicklung.md#tests).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { lesen } from '../src/lib/bearbeiten';

const json = (datei: string) => JSON.parse(readFileSync(datei, 'utf8'));

export const aufbau = () => json('src/settings/aufbau.json') as Record<string, { abschnitte: string[]; listen?: Record<string, string[]>; aus?: string[]; weg?: string[] }>;

/** sichtbare Abschnitte einer Seite in ihrer Reihenfolge */
export const sichtbareAbschnitte = (seite: string) => {
  const a = aufbau()[seite];
  const versteckt = new Set([...(a.aus ?? []), ...(a.weg ?? [])]);
  return a.abschnitte.filter((id) => !versteckt.has(id));
};
/** ist ein Abschnitt auf der Website zu sehen? */
export const abschnittSichtbar = (seite: string, id: string) => sichtbareAbschnitte(seite).includes(id);

/** Nummern der Lektionen ('00', '01' …) */
export const lektionen = () =>
  readdirSync('src/content/lektionen').filter((d) => /^\d{2}\.yaml$/.test(d)).map((d) => d.slice(0, 2)).sort();
export const lektion = (nr: string) =>
  lesen(`x.yaml`, readFileSync(`src/content/lektionen/${nr}.yaml`, 'utf8')) as { videos: { datei?: string }[] };
/** Nummer der nächsten neuen Lektion */
export const naechsteLektion = () => String(Math.max(-1, ...lektionen().map(Number)) + 1).padStart(2, '0');

/** Zeilen eines Transkripts (public/videos/<basis>.<sprache>.vtt) */
export const transkript = (basis: string, sprache = 'de') =>
  (lesen(`${basis}.vtt`, readFileSync(`public/videos/${basis}.${sprache}.vtt`, 'utf8')) as { zeilen: { start: number; text: string }[] }).zeilen;
