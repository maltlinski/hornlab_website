/**
 * Weiches Scrollen mit Lenis (https://github.com/darkroomengineering/lenis), seitenweit.
 * Übernommen von der TanzNetzDresden-Website, ruhiger eingestellt (hornlab: „Ruhe vor Reiz“).
 *
 * - Mausrad und Trackpad gleiten nach, Touch bleibt nativ (fühlt sich auf dem Handy richtig an).
 * - Sprungmarken auf derselben Seite (/wiki/#zungendichtung …) gleiten hin; die Kopfleiste (scroll-padding) und
 *   scroll-margin werden berücksichtigt, der Fokus springt mit (Tastatur, Screenreader).
 * - Bereiche mit eigenem Scrollen (Lernpfad am Handy) scrollen weiter selbst.
 * - Bei „Bewegung reduzieren“ bleibt alles beim normalen Browser-Scrollen.
 *
 * Feineinstellung: LERP (0–1, kleiner = weicher) und ANKER_DAUER in Sekunden.
 */
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { motionOk } from './bewegung';

const LERP = 0.1;
const ANKER_DAUER = 1.2;
/** wie --ease-out im Designsystem (cubic-bezier(0.16, 1, 0.3, 1)): Erscheinen, kein Federn */
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

let lenis: Lenis | null = null;
const wartende: ((l: Lenis) => void)[] = [];

export function getLenis(): Lenis | null {
  return lenis;
}

/** Ruft fn mit Lenis auf, sobald es läuft (sofort, wenn es schon läuft) – unabhängig von der Ladereihenfolge. */
export function mitLenis(fn: (l: Lenis) => void): void {
  if (lenis) fn(lenis);
  else wartende.push(fn);
}

/** Zielposition aus der echten Scrollposition, abzüglich scroll-margin des Ziels und scroll-padding (Kopfleiste). */
function zielY(el: HTMLElement): number {
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  return el.getBoundingClientRect().top + window.scrollY - margin - padding;
}

/** Weich zu einem Element gleiten (ohne Lenis: normal scrollen). */
export function gleitenZu(el: HTMLElement): void {
  if (lenis) lenis.scrollTo(zielY(el), { duration: ANKER_DAUER, easing: easeOutExpo });
  else el.scrollIntoView({ block: 'start', behavior: motionOk() ? 'smooth' : 'auto' });
}

export function initSmoothScroll(): void {
  if (lenis || !motionOk()) return;
  const l = new Lenis({ autoRaf: true, lerp: LERP, allowNestedScroll: true, stopInertiaOnNavigate: true });
  lenis = l;
  wartende.splice(0).forEach((fn) => fn(l));

  // Sprungmarken auf derselben Seite: weich hingleiten statt springen.
  // Links, die eine Seite selbst behandelt (Phasen einer Lektion), tragen data-eigener-anker.
  document.addEventListener('click', (e) => {
    if (!lenis || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.('a[href*="#"]');
    if (!(a instanceof HTMLAnchorElement) || a.target === '_blank' || a.hasAttribute('data-eigener-anker')) return;
    const to = new URL(a.href);
    if (to.origin !== location.origin || to.pathname !== location.pathname || !to.hash) return;
    const id = decodeURIComponent(to.hash.slice(1));
    const ziel = id === 'top' ? document.body : document.getElementById(id);
    // nicht sichtbare Ziele (z. B. eine andere Phase der Lektion): der Browser setzt die Adresse, die Seite zeigt es
    if (!ziel || !ziel.getClientRects().length) return;
    e.preventDefault();
    if (id === 'top') lenis.scrollTo(0, { duration: ANKER_DAUER, easing: easeOutExpo });
    else gleitenZu(ziel);
    if (location.hash !== to.hash) history.pushState(null, '', to.hash);
    // Fokus mitnehmen, ohne dass der Browser selbst springt
    if (ziel !== document.body) {
      if (!ziel.matches('a, button, input, select, textarea, [tabindex]')) ziel.setAttribute('tabindex', '-1');
      ziel.focus({ preventScroll: true });
    }
  });
}
