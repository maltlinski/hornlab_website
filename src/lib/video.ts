/**
 * Videos einer Lektion: Dateien in public/videos/<datei>.* (webm, mp4, -poster.webp, .<lang>.vtt, .<lang>.txt).
 * Das Transkript wird beim Bauen aus den .vtt-Dateien gelesen und steht so im HTML (auch ohne Skript lesbar);
 * der Player (src/scripts/videoplayer.ts) markiert darin die laufende Zeile.
 * Beispielvideos im Mockup: scripts/beispielvideos/ (npm run videos:beispiel).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { locales, type Lang } from './i18n';
import { href } from './url';

export interface Zeile { start: number; ende: number; text: string }

export interface VideoDateien {
  webm: string;
  mp4: string;
  poster: string;
  untertitel: Record<Lang, string>;
  textdatei: Record<Lang, string>;
  transkript: Record<Lang, Zeile[]>;
}

const sekunden = (z: string) => {
  const teile = z.trim().replace(',', '.').split(':').map(Number);
  return teile.reduce((summe, x) => summe * 60 + x, 0);
};

/** WebVTT lesen: Blöcke mit „start --> ende“, Text ohne Tags, Zeilen zusammengefügt. */
export function vttLesen(vtt: string): Zeile[] {
  return vtt.replace(/\r/g, '').split(/\n\n+/).flatMap((block) => {
    const zeilen = block.split('\n');
    const i = zeilen.findIndex((z) => z.includes('-->'));
    if (i < 0) return [];
    const [von, bis] = zeilen[i].split('-->');
    const text = zeilen.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    return text ? [{ start: sekunden(von), ende: sekunden(bis.trim().split(/\s+/)[0]), text }] : [];
  });
}

export function videoDateien(datei: string): VideoDateien {
  const pfad = (endung: string) => href(`videos/${datei}${endung}`);
  const lesen = (lang: Lang) => vttLesen(readFileSync(join(process.cwd(), 'public/videos', `${datei}.${lang}.vtt`), 'utf8'));
  const jeSprache = <T,>(f: (l: Lang) => T) => Object.fromEntries(locales.map((l) => [l, f(l)])) as Record<Lang, T>;
  return {
    webm: pfad('.webm'),
    mp4: pfad('.mp4'),
    poster: pfad('-poster.webp'),
    untertitel: jeSprache((l) => pfad(`.${l}.vtt`)),
    textdatei: jeSprache((l) => pfad(`.${l}.txt`)),
    transkript: jeSprache(lesen),
  };
}

/** Sekunden als m:ss (Zeitangaben im Transkript) */
export const zeitText = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
