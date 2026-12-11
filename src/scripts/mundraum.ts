/**
 * Erklär-Animation im Querschnitt Mundraum (Mundraum.astro), einmal, wenn er ins Bild kommt:
 * 1. Die Zunge hebt sich nach hinten oben (Zungenhub), 2. der Luftstrom läuft durch den Kanal zu den Lippen,
 * 3. die 45°-Achse zeichnet sich. Langsam: duration-explain, ease-in-out (Designsystem „Bewegung“).
 * „Noch einmal ansehen“ spielt sie erneut ab. Bei „Bewegung reduzieren“ steht der Endzustand mit Pfeil da,
 * der Knopf ist dann ausgeblendet (global.css).
 *
 * Gestrichelte Linien werden über eine Maske gezeichnet (eine volle Linie mit pathLength 1 darunter),
 * damit die Striche selbst bleiben, wie sie sind.
 */
import { gsap, ScrollTrigger, ERKLAEREN, dauer, motionOk } from './gsap';

export function initMundraum(): void {
  const svg = document.querySelector<SVGSVGElement>('[data-mundraum]');
  if (!svg || !motionOk()) return;
  const q = (s: string) => svg.querySelectorAll<SVGElement>(s);
  const d = dauer('explain');

  const tl = gsap.timeline({ paused: true, defaults: { ease: ERKLAEREN, duration: d } });
  tl.fromTo(q('[data-m-zunge]'), { y: 18 }, { y: 0 }, 0)
    .fromTo(q('[data-m-label-zunge]'), { autoAlpha: 0 }, { autoAlpha: 1, duration: d / 2 }, d / 2)
    .fromTo(q('[data-m-luft-maske]'), { strokeDashoffset: 1 }, { strokeDashoffset: 0 }, d * 0.6)
    .fromTo(q('[data-m-luft-pfeil], [data-m-label-luft]'), { autoAlpha: 0 }, { autoAlpha: 1, duration: d / 3 }, d * 1.5)
    .fromTo(q('[data-m-achse-maske]'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: d * 0.8 }, d * 1.5)
    .fromTo(q('[data-m-achse-rest]'), { autoAlpha: 0 }, { autoAlpha: 1, duration: d / 3 }, d * 2.2);

  ScrollTrigger.create({ trigger: svg, start: 'top 75%', once: true, onEnter: () => tl.play() });

  const knopf = document.querySelector<HTMLButtonElement>('[data-mundraum-abspielen]');
  knopf?.addEventListener('click', () => tl.restart());
}
