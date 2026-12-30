/**
 * Bewegung jeder Seite, einmal geladen von Base.astro: Auftakt mit dem Logo (nur Startseite, beim ersten Aufrufen),
 * Logo beim Darüberfahren, weiches Scrollen, Auftritt der Köpfe, Einblenden beim
 * Scrollen, Bildfläche, Hornis Schlüssel und DJ-Pult der Startseite, Erklär-Animation Mundraum. Jeder Teil prüft selbst, ob es auf der Seite
 * etwas für ihn gibt, und tut bei „Bewegung reduzieren“ nichts.
 *
 * Zum Schluss die Klasse „bewegung-bereit“: ab dann gibt global.css die Teile frei, die bis zum Start des Skripts
 * unsichtbar bleiben (Köpfe, Cover, Mundraum) – die Anfangszustände hat GSAP dann schon gesetzt.
 */
import { initAuftakt } from './auftakt';
import { initLogoHover } from './logo-animation';
import { initSmoothScroll } from './smooth-scroll';
import { initAuftritt } from './auftritt';
import { initEinblenden } from './einblenden';
import { initCover } from './cover';
import { initDjPult } from './dj-pult';
import { initGravitation } from './gravitation';
import { initMundraum } from './mundraum';

const versuchen = (teil: () => void) => {
  try {
    teil();
  } catch (fehler) {
    // eine Animation darf nie die Seite verstecken: im Fehlerfall einfach ohne sie
    console.warn('hornlab: Bewegung ausgelassen', fehler);
    document.documentElement.classList.remove('auftakt', 'auftakt-laeuft');
  }
};
let gestartet = false;
const starten = () => {
  if (gestartet) return;
  gestartet = true;
  [initSmoothScroll, initAuftritt, initCover, initGravitation, initDjPult, initEinblenden, initMundraum].forEach(versuchen);
  document.documentElement.classList.add('bewegung-bereit');
};
versuchen(initLogoHover);
versuchen(() => initAuftakt(starten));
// ist der Auftakt ausgefallen, startet die Seite sofort
if (!document.documentElement.classList.contains('auftakt-laeuft')) starten();
