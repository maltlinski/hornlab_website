/**
 * Videos einer Lektion: Dateien in public/videos/<datei>.* (webm, mp4, -poster.webp, .<lang>.vtt, .<lang>.txt).
 * Das Transkript wird beim Bauen aus den .vtt-Dateien gelesen und steht so im HTML (auch ohne Skript lesbar);
 * der Player (src/scripts/videoplayer.ts) markiert darin die laufende Zeile.
 * Beispielvideos im Mockup: scripts/beispielvideos/ (npm run videos:beispiel).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { locales, type Lang } from './i18n';
import { href } from './url';
import { vttLesen, type Zeile } from './vtt';

export { vttLesen, zeitText, type Zeile } from './vtt';

const ORDNER = join(process.cwd(), 'public/videos');
const gibt = (name: string) => existsSync(join(ORDNER, name));
const TYP: Record<string, string> = { webm: 'video/webm', mp4: 'video/mp4', m4v: 'video/mp4' };

export interface VideoQuelle { src: string; type: string }

export interface VideoDateien {
  /** Videodateien, die es gibt (leer: „Video folgt“) */
  quellen: VideoQuelle[];
  poster?: string;
  /** nur Sprachen mit Untertitel-Datei */
  untertitel: Partial<Record<Lang, string>>;
  textdatei: Partial<Record<Lang, string>>;
  transkript: Record<Lang, Zeile[]>;
}

/**
 * Dateien eines Videos. `video` und `poster` (Felder der Lektion) nennen eine bestimmte Datei – so legt sie der
 * Website-Editor an, wenn jemand ein Video austauscht; sonst gelten <datei>.webm, <datei>.mp4 und <datei>-poster.webp.
 * Was fehlt, fällt weg (kein Untertitel, kein Standbild, ohne Videodatei „Video folgt“).
 */
export function videoDateien(datei: string, eigen: { video?: string; poster?: string } = {}): VideoDateien {
  const pfad = (name: string) => href(`videos/${name}`);
  const namen = eigen.video ? [eigen.video] : [`${datei}.webm`, `${datei}.mp4`];
  const posterName = eigen.poster ?? `${datei}-poster.webp`;
  const vtt = (lang: Lang) => `${datei}.${lang}.vtt`;
  const jeSprache = <T,>(f: (l: Lang) => T) => Object.fromEntries(locales.map((l) => [l, f(l)])) as Record<Lang, T>;
  const nurDa = (f: (l: Lang) => string) => Object.fromEntries(locales.filter((l) => gibt(f(l))).map((l) => [l, pfad(f(l))])) as Partial<Record<Lang, string>>;
  return {
    quellen: namen.filter(gibt).map((n) => ({ src: pfad(n), type: TYP[n.split('.').pop()!] ?? 'video/mp4' })),
    poster: gibt(posterName) ? pfad(posterName) : undefined,
    untertitel: nurDa(vtt),
    textdatei: nurDa((l) => `${datei}.${l}.txt`),
    transkript: jeSprache((l) => (gibt(vtt(l)) ? vttLesen(readFileSync(join(ORDNER, vtt(l)), 'utf8')) : [])),
  };
}
