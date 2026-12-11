/**
 * Bewegung jeder Seite, einmal geladen von Base.astro: weiches Scrollen, Auftritt der Köpfe, Einblenden beim
 * Scrollen, Bildfläche der Startseite, Erklär-Animation Mundraum. Jeder Teil prüft selbst, ob es auf der Seite
 * etwas für ihn gibt, und tut bei „Bewegung reduzieren“ nichts.
 *
 * Zum Schluss die Klasse „bewegung-bereit“: ab dann gibt global.css die Teile frei, die bis zum Start des Skripts
 * unsichtbar bleiben (Köpfe, Cover, Mundraum) – die Anfangszustände hat GSAP dann schon gesetzt.
 */
import { initSmoothScroll } from './smooth-scroll';
import { initAuftritt } from './auftritt';
import { initEinblenden } from './einblenden';
import { initCover } from './cover';
import { initMundraum } from './mundraum';

const teile = [initSmoothScroll, initAuftritt, initCover, initEinblenden, initMundraum];
for (const teil of teile) {
  try {
    teil();
  } catch (fehler) {
    // eine Animation darf nie die Seite verstecken: im Fehlerfall einfach ohne sie
    console.warn('hornlab: Bewegung ausgelassen', fehler);
  }
}
document.documentElement.classList.add('bewegung-bereit');
