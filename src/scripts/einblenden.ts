/**
 * Einblenden beim Scrollen (wie reveal.ts der TanzNetzDresden-Website, hier mit ScrollTrigger.batch):
 *
 * - [data-einblenden]: Karten, Abschnittsköpfe, Listenpunkte steigen 16px auf, sobald sie ins Bild kommen;
 *   was zusammen ins Bild kommt, nacheinander. Was beim Aufrufen schon zu sehen ist, bleibt einfach stehen –
 *   versteckt wird nur, was noch unterhalb des Bildschirms liegt (kein Aufblitzen, nichts versteckt ohne Skript).
 * - [data-zeichnen]: bekommt die Klasse „is-in“, die Bewegung steht im CSS des Bausteins (Lernpfad füllt sich
 *   Station für Station, das Luft-Icon im Spür-Moment zeichnet sich). Der Anfangszustand gilt nur mit „bewegung“.
 *
 * Jedes Element bewegt sich höchstens einmal. Bei „Bewegung reduzieren“ passiert nichts.
 * Versteckt wird nur über opacity (nicht visibility): Links darin bleiben mit der Tastatur erreichbar; bekommt etwas
 * den Fokus, bevor es ins Bild gescrollt wurde, erscheint es sofort.
 */
import { gsap, ScrollTrigger, EASE, motionOk } from './gsap';

const HUB = 16;
const START = 'top 92%';
const AUFRAEUMEN = 'transform,opacity';

const zeigen = (els: Element[], abstand: number) =>
  gsap.to(els, { y: 0, opacity: 1, duration: 0.8, ease: EASE, stagger: abstand, overwrite: true, clearProps: AUFRAEUMEN });

const imBild = (el: Element) => el.getBoundingClientRect().top < window.innerHeight * 0.92;

export function initEinblenden(): void {
  if (!motionOk()) return;

  const auftauchen = [...document.querySelectorAll<HTMLElement>('[data-einblenden]')].filter((el) => !imBild(el));
  if (auftauchen.length) {
    gsap.set(auftauchen, { y: HUB, opacity: 0 });
    ScrollTrigger.batch(auftauchen, {
      start: START,
      once: true,
      onEnter: (els) => zeigen(els, 0.08),
    });
    document.addEventListener('focusin', (e) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>('[data-einblenden]');
      if (el && auftauchen.includes(el) && getComputedStyle(el).opacity !== '1') zeigen([el], 0);
    });
  }

  for (const el of document.querySelectorAll<HTMLElement>('[data-zeichnen]')) {
    ScrollTrigger.create({ trigger: el, start: START, once: true, onEnter: () => el.classList.add('is-in') });
  }
}
