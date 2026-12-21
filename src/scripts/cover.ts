/**
 * Bildfläche der Startseite (Cover.astro) beim Aufrufen, einmal: das Raster erscheint, die Achse zeichnet sich,
 * dann breiten sich die drei Viertelbögen vom Schallbecher aus (der kleinste zuerst, eine Klangfront) und die
 * Treppe der Naturtöne steigt – langsam wie eine Erklär-Animation (duration-explain, ease-in-out).
 * Gezeichnet wird über stroke-dashoffset (pathLength="1" an den Pfaden). Danach steht alles still.
 */
import { gsap, EASE, ERKLAEREN, dauer, motionOk } from './gsap-kern';

export function initCover(): void {
  const cover = document.querySelector<SVGSVGElement>('[data-cover]');
  if (!cover || !motionOk()) return;
  const q = (s: string) => cover.querySelectorAll<SVGElement>(s);
  const [achse, treppe] = q('[data-cover-linie]');
  const tl = gsap.timeline({ delay: 0.15, defaults: { ease: EASE, duration: 0.9 } });
  tl.from(q('[data-cover-raster]'), { autoAlpha: 0, duration: 0.6 }, 0)
    .fromTo(achse, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.8 }, 0.1)
    .fromTo(q('[data-cover-ring]'), { strokeDasharray: 1, strokeDashoffset: 1 },
      { strokeDashoffset: 0, duration: dauer('explain'), ease: ERKLAEREN, stagger: 0.18 }, 0.3)
    .fromTo(treppe, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: dauer('explain'), ease: ERKLAEREN }, 0.55)
    .from(q('[data-cover-punkt]'), { scale: 0, transformOrigin: '50% 50%', duration: 0.5, ease: 'back.out(2)' }, '>-0.15');
}
