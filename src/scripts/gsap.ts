/**
 * GSAP mit ScrollTrigger, abgestimmt auf das weiche Scrollen (Lenis) – wie auf der TanzNetzDresden-Website.
 *
 *   import { gsap, ScrollTrigger, EASE, motionOk } from './gsap';
 *
 * Ohne Scroll-Auslöser (Bewegung nur beim Aufrufen) reicht ./gsap-kern.
 */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap, EASE, ERKLAEREN, STANDARD, dauer, motionOk } from './gsap-kern';
import { mitLenis } from './smooth-scroll';

gsap.registerPlugin(ScrollTrigger);

// ScrollTrigger bei jedem Lenis-Schritt aktualisieren, damit Auslöser und weiches Scrollen nicht auseinanderlaufen.
// Lenis startet im Seitenrahmen (Base.astro); mitLenis() verbindet, sobald es läuft – egal, was zuerst lädt.
mitLenis((l) => l.on('scroll', ScrollTrigger.update));

export { gsap, ScrollTrigger, EASE, ERKLAEREN, STANDARD, dauer, motionOk };
