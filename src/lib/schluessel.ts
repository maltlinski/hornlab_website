/**
 * Schlüssel und Hand als Vektor im Strich des Logos (Abschnitt „gravitation“ der Startseite). Nullpunkt ist der Griff:
 * oben am Ring des Schlüssels, zwischen Daumen und Zeigefinger. Gezeichnet in Gravitation.astro, bewegt in gravitation.ts.
 */
export const SCHLUESSEL = 'M0 57V176M0 128H26M0 160H34M26 128V139M34 160V171M28 28A28 28 0 1 1 -28 28A28 28 0 1 1 28 28';
/** Schwerpunkt unter dem Griff, Trägheitsradius */
export const SCHWERPUNKT = 80;
export const RADIUS = 58;
/** Umriss um den Schwerpunkt: Ring, Spitze, Bart (der Bart etwas kürzer, damit er nicht auf zwei Punkten steht) */
export const umriss = (groesse: number): [number, number][] => [
  ...Array.from({ length: 12 }, (_, i): [number, number] => [35.5 * Math.cos((i * Math.PI) / 6), 28 + 35.5 * Math.sin((i * Math.PI) / 6)]),
  [-5, 180], [5, 180], [0, 183], [33, 121], [33, 140], [41, 158],
].map(([x, y]) => [x * groesse, (y - SCHWERPUNKT) * groesse]);

/** Finger als Kurve (Anfang, zwei Kontrollpunkte, Spitze), geschlossen und offen, mit Strichbreite */
export const FINGER = {
  klein: { breite: 25, zu: [96, -92, 74, -60, 60, -52, 50, -30], auf: [96, -92, 80, -54, 62, -40, 44, -18] },
  ring: { breite: 27, zu: [80, -104, 46, -74, 34, -58, 34, -30], auf: [80, -104, 48, -66, 28, -46, 14, -16] },
  mittel: { breite: 29, zu: [62, -114, 16, -92, 6, -66, 14, -28], auf: [62, -114, 14, -88, -8, -58, -16, -20] },
  daumen: { breite: 32, zu: [104, -70, 62, -24, 44, -12, 13, 4], auf: [104, -70, 72, -18, 56, -2, 38, 20] },
  zeige: { breite: 31, zu: [48, -120, -22, -112, -30, -70, -8, 0], auf: [48, -120, -24, -116, -46, -76, -46, -12] },
} as const;
export type Finger = keyof typeof FINGER;
/** Kontur der Hand in ink */
export const KONTUR = 4;

const zwischen = (a: readonly number[], b: readonly number[], t: number) => a.map((v, i) => +(v + (b[i] - v) * t).toFixed(1));
const kurve = ([x, y, ...rest]: number[]) => `M${x} ${y}C${rest.join(' ')}`;
/** 0 = hält, 1 = offen */
export const fingerPfad = (f: Finger, offen: number) => kurve(zwischen(FINGER[f].zu, FINGER[f].auf, offen));

/** Zunge im Querschnitt: unten und gehoben an den oberen Backenzähnen (gleiche Punktfolge) */
const ZUNGE_UNTEN = [166, 352, 158, 300, 164, 262, 204, 244, 240, 232, 272, 240, 292, 252, 312, 262, 326, 266, 334, 262, 322, 310, 256, 346, 166, 352];
const ZUNGE_OBEN = [166, 352, 152, 284, 154, 208, 206, 184, 240, 170, 266, 196, 288, 222, 306, 242, 322, 256, 334, 256, 322, 310, 256, 346, 166, 352];
/** 0 = unten, 1 = dichtet ab */
export const zungenPfad = (gehoben: number) => `${kurve(zwischen(ZUNGE_UNTEN, ZUNGE_OBEN, gehoben))}Z`;

/** Tonwelle hinter dem Mundstück: Ausschlag und Lage */
export const tonPfad = (ausschlag: number, lage: number) =>
  `M${Array.from({ length: 49 }, (_, i) => {
    const t = i / 48;
    return `${(414 + 122 * t).toFixed(1)} ${(221 + ausschlag * Math.min(1, t * 4) * Math.sin(t * Math.PI * 4 - lage)).toFixed(1)}`;
  }).join('L')}`;
