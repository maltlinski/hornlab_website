/**
 * Bildfläche der Startseite (Cover.astro) beim Aufrufen, einmal: die Flächen legen sich nacheinander hin
 * (Horn, Luft, Handeln), dann breiten sich die drei Viertelringe vom Schallbecher aus – eine Klangfront,
 * langsam wie eine Erklär-Animation (duration-explain, ease-in-out). Danach steht alles still.
 */
import { gsap, EASE, ERKLAEREN, dauer, motionOk } from './gsap-kern';

export function initCover(): void {
  const cover = document.querySelector<SVGSVGElement>('[data-cover]');
  if (!cover || !motionOk()) return;
  const q = (s: string) => cover.querySelectorAll<SVGElement>(s);
  const tl = gsap.timeline({ delay: 0.15, defaults: { ease: EASE, duration: 0.9 } });
  tl.from(q('[data-cover-flaeche]'), { y: 24, autoAlpha: 0, stagger: 0.1, transformOrigin: '50% 100%' }, 0)
    // Ringe vom Becher (unten links der dunklen Fläche, 320/240) aus, der kleinste zuerst
    .from(q('[data-cover-ring]'), { scale: 0, svgOrigin: '320 240', duration: dauer('explain'), ease: ERKLAEREN, stagger: { each: 0.18, from: 'end' } }, 0.45);
}
