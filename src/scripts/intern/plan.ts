/**
 * Tagesplan im Browser zeichnen (dieselben Angaben wie beim Bauen, src/lib/ueben.ts). Elemente statt innerHTML:
 * Texte aus den Daten der Seite kommen nur als Text in die Seite.
 */
import { strichStuecke, uebungsZeilen, type PlanTexte, type Runde, type Uebung } from '../../lib/ueben';

export function neu<K extends keyof HTMLElementTagNameMap>(name: K, klasse = '', ...kinder: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(name);
  if (klasse) el.className = klasse;
  el.append(...kinder);
  return el;
}

/** Strich mit einem Stück je Runde; `fuellung`: darin ein <i>, das beim Üben wächst */
export function strichZeichnen(ziel: Element, runden: Runde[], uebungen: Record<string, Uebung>, fuellung = false) {
  ziel.replaceChildren(...strichStuecke(runden, uebungen).map((s) => {
    const stueck = neu('span', s.klasse, ...(fuellung ? [neu('i')] : []));
    stueck.style.cssText = s.stil;
    return stueck;
  }));
}

export function uebungenZeichnen(ziel: Element, runden: Runde[], uebungen: Record<string, Uebung>, t: PlanTexte) {
  ziel.replaceChildren(...uebungsZeilen(runden, uebungen, t).map((u) => {
    const glyphe = neu('i', u.glyphe);
    glyphe.setAttribute('aria-hidden', 'true');
    return neu('li', '', neu('p', 'strich__min', glyphe, u.minuten), neu('b', '', u.titel), neu('small', '', u.dazu));
  }));
}
