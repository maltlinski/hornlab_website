/**
 * Auftritt der Köpfe beim Aufrufen einer Seite – Muster aus kopf-auftritt.ts der TanzNetzDresden-Website, ruhiger:
 * kein seitliches Einschieben, nur ein kurzes Aufsteigen mit ease-out (Designsystem: „Erscheinen mit ease-out“).
 *
 *   <section data-kopf-auftritt>
 *     <span data-kopf-vor>Rubrik</span>        zuerst
 *     <h1 data-kopf-titel>Titel</h1>           Wort für Wort
 *     <p data-kopf-folgt>Einleitung</p>        danach, nacheinander (auch Knöpfe, Bild)
 *
 * Läuft einmal, sofort, ohne Scroll-Auslöser (gsap-kern). Bis das Skript bereit ist, hält global.css die Teile
 * unsichtbar (nur mit Klasse „bewegung“, die Base.astro bei erlaubter Bewegung setzt und nach 2,5 s ohne Skript
 * wieder entfernt). gsap.from() setzt danach den Anfangszustand und räumt am Ende auf (clearProps, Wörter wieder
 * zusammengesetzt), damit Screenreader, Silbentrennung und Umbruch wie ohne Animation sind.
 */
import { SplitText } from 'gsap/SplitText';
import { gsap, EASE, motionOk } from './gsap-kern';

gsap.registerPlugin(SplitText);

/** Takt in Sekunden (Feineinstellung hier) */
export const AUFTRITT = { hub: 14, dauer: 0.9, titel: 0.12, wort: 0.055, folgt: 0.32, abstand: 0.09 };

const AUFRAEUMEN = 'transform,opacity';

export function initAuftritt(): void {
  if (!motionOk()) return;
  for (const kopf of document.querySelectorAll<HTMLElement>('[data-kopf-auftritt]')) {
    const vor = kopf.querySelectorAll<HTMLElement>('[data-kopf-vor]');
    const titel = kopf.querySelector<HTMLElement>('[data-kopf-titel]');
    const folgt = kopf.querySelectorAll<HTMLElement>('[data-kopf-folgt]');
    const tl = gsap.timeline({ defaults: { ease: EASE, duration: AUFTRITT.dauer } });

    if (vor.length) tl.from(vor, { y: AUFTRITT.hub * 0.6, opacity: 0, clearProps: AUFRAEUMEN }, 0);

    let worte = 0;
    if (titel) {
      const split = SplitText.create(titel, { type: 'words', aria: 'none' });
      worte = split.words.length;
      // die Überschrift selbst bleibt sichtbar, die Wörter steigen einzeln auf
      tl.from(split.words, { y: AUFTRITT.hub, opacity: 0, stagger: AUFTRITT.wort, onComplete: () => split.revert() }, AUFTRITT.titel);
    }

    const start = AUFTRITT.titel + Math.min(worte, 8) * AUFTRITT.wort + AUFTRITT.folgt * (titel ? 1 : 0.4);
    if (folgt.length) tl.from(folgt, { y: AUFTRITT.hub, opacity: 0, stagger: AUFTRITT.abstand, clearProps: AUFRAEUMEN }, start);
  }
}
