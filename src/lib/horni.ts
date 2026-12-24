/**
 * Horni, das Maskottchen (design/system/assets/Horni): welche Animationen das Auswahlmenü zeigt und wie die
 * Zeichnungen auf der Website aussehen. Figur und Menü: src/components/Horni.astro, Abspielen: src/scripts/horni.ts.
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

export const HORNI = [
  { id: 'gruesst', einmal: true },
  { id: 'spielt' },
  { id: 'im-takt' },
  { id: 'geschafft', einmal: true },
  { id: 'luftmenge' },
  { id: 'luftgeschwindigkeit' },
  { id: 'kieks', einmal: true },
  { id: 'wasser', einmal: true },
  { id: 'denkt-nach' },
  { id: 'schlaeft' },
  { id: 'laedt' },
  // taucht am Ende jedes Durchgangs wieder ab; vorher aufhören, dann bleibt er da
  { id: 'lugt-hervor', ende: 5300 },
  { id: 'zeichnet-sich', einmal: true },
  { id: RUHE },
] as const satisfies readonly HorniAnimation[];

/**
 * Stile im Schatten-Baum jeder Zeichnung. Die Klassen der Dateien (hl-*) heißen in jeder anders und wie Bausteine des
 * Designsystems, darum bekommt jede Zeichnung ihren eigenen Schatten-Baum. Die Dateien bleiben, wie sie sind; hier
 * werden ihre Farben zu Tokens (dunkles Theme) und der Körper bekommt eine Fläche, damit das Gesicht lesbar bleibt.
 * In Ruhe schwebt Horni: der Körper hebt sich, der Schatten am Boden wird kleiner.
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
:host([data-ruhe]) .hl-breathe { animation: hl-breathe 3.8s ease-in-out infinite, schweben 6s ease-in-out infinite; }
:host([data-ruhe]) svg > ellipse { animation: schatten 6s ease-in-out infinite; }
@keyframes schweben { 50% { translate: 0 -30px; } }
@keyframes schatten { 50% { scale: .78 1; } }
`;
