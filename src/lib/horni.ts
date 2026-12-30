/**
 * Horni, das Maskottchen (design/system/assets/Horni): welche Animationen das Auswahlmenü zeigt und wie die
 * Zeichnungen auf der Website aussehen, wozu er was spielt. Figur und Menü: src/components/Horni.astro, Verhalten:
 * src/scripts/horni.ts.
 * Neue Animation: SVG ins Designsystem (design:import), hier eintragen, Name in texte.json → allgemein → horni.
 */
export interface HorniAnimation {
  /** Datei linie-<id>.svg bzw. linie-<id>-einmal.svg; Text in texte.json: <id> mit Unterstrichen */
  id: string;
  /** gibt es als Datei, die einmal abläuft und stehen bleibt (Ordner einmal/) */
  einmal?: true;
  /** nur Schleifen: nach so vielen ms aufhören statt am Ende eines Durchgangs */
  ende?: number;
}

export const RUHE = 'ruhe';
/** localStorage: „aus“, wenn sich Horni nicht von selbst bewegen soll (Schalter im Menü) */
export const HORNI_SCHALTER = 'hornlab-horni';

export const HORNI = [
  { id: 'gruesst', einmal: true },
  { id: 'spielt' },
  { id: 'im-takt' },
  { id: 'geschafft', einmal: true },
  { id: 'luftmenge' },
  { id: 'luftgeschwindigkeit' },
  { id: 'kieks', einmal: true },
  { id: 'wasser', einmal: true },
  // so lange liest er im Menü, danach steckt er die Brille weg (BRILLE_WEG in horni.ts)
  { id: 'liest', ende: 9500 },
  { id: 'denkt-nach' },
  { id: 'schlaeft' },
  { id: 'laedt' },
  // taucht am Ende jedes Durchgangs wieder ab; vorher aufhören, dann bleibt er da
  { id: 'lugt-hervor', ende: 5300 },
  { id: 'zeichnet-sich', einmal: true },
  { id: RUHE },
] as const satisfies readonly HorniAnimation[];
export type HorniId = (typeof HORNI)[number]['id'];

/** Anlässe auf der Website und was Horni dazu spielt, je Seitenaufruf einmal (geschafft, gestreichelt: jedes Mal) */
export const ANLAESSE = {
  /** erste Seite im Tab; kommt sie mit dem Auftakt des Logos, zeichnet sich Horni stattdessen selbst */
  ankunft: 'gruesst',
  auftakt: 'zeichnet-sich',
  /** der Tab war länger im Hintergrund */
  zurueck: 'gruesst',
  /** Seite nicht gefunden */
  verirrt: 'kieks',
  /** Video zu Ende gesehen, Übung ins Protokoll gespeichert */
  geschafft: 'geschafft',
  /** DJ-Pult und Ansatzmodell */
  ton: 'spielt',
  lauter: 'luftmenge',
  hoeher: 'luftgeschwindigkeit',
  ohne_technik: 'kieks',
  /** mit der Maus oder dem Finger über ihn hin und her gestrichen */
  gestreichelt: 'im-takt',
} as const satisfies Record<string, HorniId>;
export type Anlass = keyof typeof ANLAESSE;

/** was er ab und zu von sich aus tut */
export const VON_SELBST = ['im-takt', 'spielt', 'denkt-nach', 'wasser', 'lugt-hervor', 'kieks', 'gruesst'] as const satisfies readonly HorniId[];

/**
 * Stile im Schatten-Baum jeder Zeichnung. Die Klassen der Dateien (hl-*) heißen in jeder anders und wie Bausteine des
 * Designsystems, darum bekommt jede Zeichnung ihren eigenen Schatten-Baum. Die Dateien bleiben, wie sie sind; hier
 * werden ihre Farben zu Tokens (dunkles Theme) und der Körper bekommt eine Fläche, damit das Gesicht lesbar bleibt.
 * In Ruhe und beim Lesen (data-schwebt) schwebt Horni (der Körper hebt sich, der Schatten am Boden wird kleiner) und schaut dorthin, wo gerade etwas
 * passiert: Augen und Mund rücken um --blick-x/-y. data-still: Horni soll sich nicht von selbst bewegen.
 */
export const HORNI_STIL = `
:host { display: block; position: absolute; inset: 0; }
svg { display: block; width: 100%; height: 100%; }
[stroke='#DE9A38'] { stroke: var(--brass); fill: var(--surface-raised); }
.hl-draw, .hl-bell { fill: none; }
[stroke='#438AC3'] { stroke: var(--air); }
[fill='#438AC3'] { fill: var(--air); }
[stroke='#2B2420'] { stroke: var(--ink); }
[fill='#2B2420'] { fill: var(--ink); }
[stroke='#B9532E'] { stroke: var(--danger); }
circle[fill='#fff'] { fill: var(--surface-raised); }
:host([data-schwebt]) .hl-breathe { animation: hl-breathe 3.8s ease-in-out infinite, schweben 6s ease-in-out infinite; }
:host([data-schwebt]) svg > ellipse { animation: schatten 6s ease-in-out infinite; }
:host([data-ruhe]) .hl-blink { translate: var(--blick-x) var(--blick-y); }
:host([data-ruhe]) .hl-breathe > path:last-child { translate: calc(var(--blick-x) * .6) calc(var(--blick-y) * .6); }
.hl-face { translate: var(--blick-x) var(--blick-y); }
:host([data-schwebt]) :is(.hl-blink, .hl-face, .hl-breathe > path:last-child) { transition: translate .4s ease-out; }
:host([data-still]) * { animation: none !important; }
@keyframes schweben { 50% { translate: 0 -30px; } }
@keyframes schatten { 50% { scale: .78 1; } }
`;
