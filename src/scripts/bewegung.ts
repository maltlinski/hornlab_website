/**
 * Regeln für Bewegung (design/system/README.md, „Bewegung“) – an einer Stelle, für alle Skripte:
 *
 * - Bewegung erklärt, sie schmückt nicht. Erklär-Animationen (Luftstrom, Zungenhub) langsam:
 *   duration-explain mit ease-in-out (ERKLAEREN).
 * - Interface: duration-fast für Farbe, duration-base für Hover und Tabs, duration-slow für den Lernpfad;
 *   Erscheinen mit ease-out (EASE).
 * - Nichts bewegt sich von selbst (keine Schleifen), außer ein Video läuft.
 * - „Bewegung reduzieren“ schaltet alles ab (motionOk()); Erklär-Animationen zeigen dann den Endzustand.
 *   Ebenso im Website-Editor (data-bearbeiten, gesetzt in Base.astro): Texte stehen still und ungeteilt da.
 *
 * Dauern kommen aus den Tokens (tokens.css), damit eine Änderung im Designsystem auch hier wirkt.
 */
export const motionOk = () =>
  !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.hasAttribute('data-bearbeiten');

/** --ease-out (cubic-bezier(0.16, 1, 0.3, 1)): Erscheinen */
export const EASE = 'expo.out';
/** --ease-in-out (cubic-bezier(0.65, 0, 0.35, 1)): Erklär-Animationen */
export const ERKLAEREN = 'power2.inOut';
/** --ease-standard (cubic-bezier(0.2, 0, 0, 1)): Interface-Übergänge */
export const STANDARD = 'power3.out';

const zuSekunden = (wert: string, ersatz: number) => {
  const v = wert.trim();
  if (v.endsWith('ms')) return parseFloat(v) / 1000;
  if (v.endsWith('s')) return parseFloat(v);
  return ersatz;
};

/** Dauer eines Tokens in Sekunden: dauer('slow') liest --duration-slow */
export function dauer(name: 'fast' | 'base' | 'slow' | 'explain'): number {
  const ersatz = { fast: 0.12, base: 0.2, slow: 0.36, explain: 1.2 }[name];
  return zuSekunden(getComputedStyle(document.documentElement).getPropertyValue(`--duration-${name}`), ersatz);
}
