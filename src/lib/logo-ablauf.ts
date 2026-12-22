/**
 * Ablauf der Logo-Animation (nach der Vorlage „hornlab_logo_animation_v7“), als Rechnung statt als Video:
 * ein Horn zeichnet sich in Orange, ein blauer Strich läuft zurück und biegt es zum Kolben, dann holt sich das Orange
 * die linke Hälfte zurück und die Fuge öffnet sich – das Logo. `logoBild(zeit)` liefert die Striche für einen Zeitpunkt,
 * im Koordinatensystem von Logo.astro. Gezeichnet wird in src/scripts/logo-animation.ts.
 *
 * Horn und Kolben sind derselbe Linienzug mit gleich vielen Punkten (von links oben über den Boden nach rechts oben);
 * jeder Punkt wandert für sich von der einen in die andere Form, kurz bevor bzw. nachdem der Strich ihn erreicht.
 */
type Punkt = readonly [number, number];

/** Takt in Sekunden, aus der Vorlage gemessen */
export const TAKT = {
  horn: [0, 0.56],
  kolben: [0.89, 1.47],
  logo: [1.8, 2.36],
  fuge: [2.29, 2.56],
  /** Buchstaben: Beginn, Abstand, Dauer des Einblendens */
  wort: { ab: 1.79, abstand: 0.06, dauer: 0.24 },
  ende: 2.6,
} as const;

/** Mitte zwischen den Hälften (Spiegelachse) und Rand der Fuge im fertigen Logo (wie die Ausschnitte in Logo.astro) */
const MITTE = 357.1;
const FUGE = { mitte: 357.4, orange: 349.2, blau: 365.6 };

const linie = (a: Punkt, b: Punkt) => (t: number): Punkt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const bogen = (a: Punkt, b: Punkt, c: Punkt, d: Punkt) => (t: number): Punkt => {
  const u = 1 - t;
  const f = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [0, 1].map((k) => f[0] * a[k] + f[1] * b[k] + f[2] * c[k] + f[3] * d[k]) as unknown as Punkt;
};
const strecke = (p: readonly Punkt[]) => p.reduce<number[]>((s, q, i) => [...s, i ? s[i - 1] + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0], []);
/** n + 1 Punkte in gleichen Abständen auf einer Folge von Kurven */
function teilen(n: number, ...kurven: ((t: number) => Punkt)[]): Punkt[] {
  const fein = kurven.flatMap((k) => Array.from({ length: 101 }, (_, i) => k(i / 100)));
  const s = strecke(fein);
  return Array.from({ length: n + 1 }, (_, i) => {
    const ziel = (s[s.length - 1] * i) / n;
    return fein[Math.max(0, s.findIndex((x) => x >= ziel - 1e-9))];
  });
}
/** linke Hälfte (Lippe, Hals, Flanke, Boden) und ihr Spiegelbild */
function ganz(lippe: Punkt, hals: Punkt, knick: Punkt, flanke: ((t: number) => Punkt)[], ecke: Punkt): Punkt[] {
  const links = [
    ...teilen(4, linie(lippe, hals)), ...teilen(4, linie(hals, knick)).slice(1),
    ...teilen(40, ...flanke).slice(1), ...teilen(10, linie(ecke, [MITTE, 481.6])).slice(1),
  ];
  return [...links, ...links.slice(0, -1).reverse().map(([x, y]): Punkt => [2 * MITTE - x, y])];
}
const HORN = ganz([330.6, 274.4], [330.6, 274.4], [330.6, 322], [bogen([330.6, 322], [330.6, 388.7], [313.59, 460.81], [242.06, 481.6])], [242.06, 481.6]);
const KOLBEN = ganz([307.7, 274.2], [330.6, 274.2], [330.6, 333.1],
  [linie([330.6, 333.1], [251.15, 454.02]), bogen([251.15, 454.02], [237.27, 475.12], [244.06, 481.6], [264.22, 481.6])], [264.22, 481.6]);

const anteil = (p: readonly Punkt[]) => { const s = strecke(p); return s.map((x) => x / s[s.length - 1]); };
const S_HORN = anteil(HORN);
const S_BEIDE = anteil(KOLBEN).map((x, i) => (x + S_HORN[i]) / 2);

const klemmen = (x: number) => Math.min(1, Math.max(0, x));
const sanft = (x: number) => (1 - Math.cos(Math.PI * klemmen(x))) / 2;
const verlauf = (zeit: number, [von, bis]: readonly [number, number]) => klemmen((zeit - von) / (bis - von));

/** Stück des Linienzugs zwischen zwei Anteilen seiner Länge, als Pfad */
function stueck(p: readonly Punkt[], s: readonly number[], von: number, bis: number): string {
  if (bis <= von) return '';
  const bei = (x: number): Punkt => {
    const i = Math.max(1, s.findIndex((v) => v >= x));
    return linie(p[i - 1], p[i])(s[i] === s[i - 1] ? 1 : (x - s[i - 1]) / (s[i] - s[i - 1]));
  };
  const punkte = [bei(von), ...p.filter((_, i) => s[i] > von && s[i] < bis), bei(bis)];
  return `M${punkte.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`;
}

export interface LogoBild {
  /** Orange unter dem Blau (Horn), Blau, Orange über dem Blau (linke Hälfte des Logos) */
  unten: string; blau: string; oben: string;
  /** Ränder der Fuge, solange sie sich öffnet; davor null */
  fuge: { orange: number; blau: number } | null;
}

export function logoBild(zeit: number): LogoBild {
  const blau = sanft(verlauf(zeit, TAKT.kolben));
  const orange = sanft(verlauf(zeit, TAKT.logo));
  // Form je Punkt: 0 = Horn, 1 = Kolben. Hin von rechts oben nach links oben, zurück nur die linke Hälfte.
  const form = HORN.map((h, i): Punkt => {
    const s = S_BEIDE[i];
    let k = sanft((zeit - (TAKT.kolben[0] + 0.32 * (1 - s))) / 0.27);
    if (s < 0.5) k *= 1 - sanft((zeit - (1.86 + 0.5 * s)) / 0.25);
    return linie(h, KOLBEN[i])(k);
  });
  if (zeit < TAKT.kolben[0]) return { unten: stueck(HORN, S_HORN, 0, sanft(verlauf(zeit, TAKT.horn))), blau: '', oben: '', fuge: null };
  if (zeit < TAKT.logo[0]) return { unten: stueck(form, S_BEIDE, 0, 1 - blau), blau: stueck(form, S_BEIDE, 1 - blau, 1), oben: '', fuge: null };
  // das Orange läuft bis knapp hinter die Mitte; die Fuge schneidet es gerade ab
  const front = 0.52 * orange;
  const offen = 1 - (1 - verlauf(zeit, TAKT.fuge)) ** 4;
  return {
    unten: '', blau: stueck(form, S_BEIDE, Math.max(0, front - 0.02), 1), oben: stueck(form, S_BEIDE, 0, front),
    fuge: zeit < TAKT.fuge[0] ? null : {
      orange: FUGE.mitte + (FUGE.orange - FUGE.mitte) * offen,
      blau: FUGE.mitte + (FUGE.blau - FUGE.mitte) * offen,
    },
  };
}
