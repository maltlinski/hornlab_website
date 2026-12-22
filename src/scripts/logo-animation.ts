/**
 * Logo-Animation an einem Logo der Seite (Logo.astro): legt für die Dauer der Animation bewegte Striche und einzelne
 * Buchstaben über das ruhende Logo und nimmt sie am Ende wieder weg – das letzte Bild ist genau das Logo.
 * Ablauf und Takt: src/lib/logo-ablauf.ts. Farben kommen aus den Klassen des Logos, darum passt sie zu jeder Variante.
 */
import { gsap, motionOk } from './gsap-kern';
import { TAKT, logoBild } from '../lib/logo-ablauf';

const NS = 'http://www.w3.org/2000/svg';
let zaehler = 0;

/** Teilpfade in Logo.astro, die zusammen einen Buchstaben bilden (Form und Innenraum), in Lesereihenfolge */
const BUCHSTABEN = [
  ['hl-logo-horn', [[1], [0, 4], [2], [3]]],
  ['hl-logo-lab', [[2], [0, 3], [1, 4]]],
] as const;

function neu<K extends keyof SVGElementTagNameMap>(name: K, attribute: Record<string, string>, ...kinder: Element[]) {
  const el = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attribute)) el.setAttribute(k, v);
  el.append(...kinder);
  return el;
}

/**
 * Spielt die Animation einmal ab. `wort`: die Buchstaben erscheinen mit (Auftakt); sonst bleibt der Name stehen und
 * nur das Zeichen zeichnet sich neu. Die Timeline endet mit dem ruhenden Logo, auch bei progress(1).
 */
export function spieleLogo(svg: SVGSVGElement, { wort }: { wort: boolean }): gsap.core.Timeline {
  const ruhend = [...svg.querySelectorAll<SVGElement>(':scope > .hl-logo-strich')];
  const woerter = wort ? svg.querySelector<SVGElement>(':scope > g') : null;
  const id = `logo-animation-${++zaehler}`;
  const randO = neu('rect', { x: '200', y: '240', width: '400', height: '280' });
  const randB = neu('rect', { x: '200', y: '240', width: '400', height: '280' });
  const unten = neu('path', { class: 'hl-logo-strich hl-logo-orange' });
  const blau = neu('path', { class: 'hl-logo-strich hl-logo-blau', 'clip-path': `url(#${id}-b)` });
  const oben = neu('path', { class: 'hl-logo-strich hl-logo-orange', 'clip-path': `url(#${id}-o)` });
  const buchstaben = !woerter ? [] : BUCHSTABEN.flatMap(([klasse, gruppen]) => {
    const teile = woerter.querySelector(`.${klasse}`)?.getAttribute('d')?.match(/M[^Z]*Z/g) ?? [];
    return gruppen.map((g) => neu('path', { class: klasse, 'fill-rule': 'evenodd', opacity: '0', d: g.map((i) => teile[i] ?? '').join(' ') }));
  });
  const ebene = neu('g', { 'data-logo-animation': '' },
    neu('clipPath', { id: `${id}-o` }, randO), neu('clipPath', { id: `${id}-b` }, randB), unten, blau, oben, ...buchstaben);

  const zeichnen = (zeit: number) => {
    const b = logoBild(zeit);
    unten.setAttribute('d', b.unten);
    blau.setAttribute('d', b.blau);
    oben.setAttribute('d', b.oben);
    if (b.fuge) {
      randO.setAttribute('width', String(b.fuge.orange - 200));
      randB.setAttribute('x', String(b.fuge.blau));
    }
  };
  const verdeckt = woerter ? [...ruhend, woerter] : ruhend;
  const uhr = { zeit: 0 };
  zeichnen(0);
  svg.append(ebene);
  svg.setAttribute('data-logo-spielt', '');

  const tl = gsap.timeline({
    onComplete: () => {
      ebene.remove();
      gsap.set(verdeckt, { clearProps: 'opacity' });
      svg.removeAttribute('data-logo-spielt');
    },
  });
  // beim Darüberfahren steht das Logo schon da: das Zeichen geht kurz weg, bevor es sich neu zeichnet
  if (wort) tl.set(verdeckt, { opacity: 0 });
  else tl.to(verdeckt, { opacity: 0, duration: 0.12, ease: 'none' });
  tl.addLabel('los')
    .to(uhr, { zeit: TAKT.ende, duration: TAKT.ende, ease: 'none', onUpdate: () => zeichnen(uhr.zeit) }, 'los');
  if (buchstaben.length) {
    tl.to(buchstaben, { opacity: 1, duration: TAKT.wort.dauer, ease: 'power2.out', stagger: TAKT.wort.abstand }, `los+=${TAKT.wort.ab}`);
  }
  return tl;
}

/** Mit der Maus über ein Logo fahren: das Zeichen zeichnet sich einmal neu */
export function initLogoHover(): void {
  if (!motionOk()) return;
  for (const svg of document.querySelectorAll<SVGSVGElement>('.hl-logo-svg')) {
    if (svg.closest('[data-auftakt]')) continue;
    svg.closest('.hl-logo')?.addEventListener('pointerenter', (e) => {
      if ((e as PointerEvent).pointerType !== 'mouse' || svg.hasAttribute('data-logo-spielt') || !motionOk()) return;
      spieleLogo(svg, { wort: false });
    });
  }
}
