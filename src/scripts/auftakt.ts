/**
 * Auftakt der Startseite: beim ersten Aufrufen der Website zeichnet sich das Logo groß auf leerer Fläche, gleitet dann an
 * seinen Platz in der Kopfleiste und gibt die Seite frei. Ob er läuft, entscheidet Base.astro vor dem ersten Bild
 * (Klasse „auftakt“). Klick, Taste, Mausrad oder Wischen überspringt ihn.
 *
 * `freigeben` wird gerufen, wenn das Logo fast an seinem Platz ist: dann treten Kopf und Bildfläche auf (seite.ts).
 */
import { gsap, dauer, ERKLAEREN } from './gsap-kern';
import { spieleLogo } from './logo-animation';

const ABBRUCH = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;

export function initAuftakt(freigeben: () => void): void {
  const html = document.documentElement;
  const buehne = document.querySelector<HTMLElement>('[data-auftakt]');
  const gross = buehne?.querySelector<SVGSVGElement>('.hl-logo-svg');
  if (!html.classList.contains('auftakt') || !buehne || !gross) return freigeben();
  html.classList.add('auftakt-laeuft');

  let frei = false;
  const oeffnen = () => {
    if (frei) return;
    frei = true;
    ABBRUCH.forEach((name) => removeEventListener(name, ueberspringen));
    // Kopfleiste darunter ist schon da, ihr Logo wartet auf das große
    const klein = document.querySelector<SVGSVGElement>('.site-header .hl-logo-svg');
    const von = gross.getBoundingClientRect();
    const nach = klein?.getBoundingClientRect();
    html.classList.add('auftakt-frei');
    const tl = gsap.timeline({
      onComplete: () => {
        html.classList.remove('auftakt', 'auftakt-laeuft', 'auftakt-frei');
        buehne.remove();
      },
    });
    const lang = dauer('slow') * 2;
    // die Überschrift erst, wenn das Logo an ihr vorbei ist
    tl.call(freigeben, [], lang * 0.7);
    tl.to(buehne, { '--auftakt-flaeche': 0, duration: lang, ease: ERKLAEREN }, 0);
    if (nach?.width) {
      tl.to(gross, { x: nach.left - von.left, y: nach.top - von.top, scale: nach.width / von.width, transformOrigin: '0 0', duration: lang, ease: ERKLAEREN }, 0);
    } else tl.to(gross, { opacity: 0, duration: lang }, 0);
  };

  const animation = spieleLogo(gross, { wort: true });
  const ueberspringen = () => { animation.progress(1); oeffnen(); };
  // kurzes Innehalten beim fertigen Logo, dann öffnen
  gsap.delayedCall(animation.duration() + 0.25, oeffnen);
  ABBRUCH.forEach((name) => addEventListener(name, ueberspringen, { passive: true }));
}
