/**
 * Frei eingefügte Felder (Website-Editor, „Einfügen“): Überschrift, Absatz, Hinweis, Knopf.
 * Sie stehen am Ende eines Abschnitts (Felder.astro) oder in einem freien Abschnitt (FreierAbschnitt.astro).
 *
 * - Art und Reihenfolge: src/settings/aufbau.json → <seite>.felder.<abschnitt> = [{ id, art, ziel? }]
 * - Texte: src/settings/texte.json → <seite>.abschnitte.<abschnitt>.texte.<id> (Hinweis dazu „<id>_titel“)
 *
 * Das HTML entsteht hier, damit die Website (beim Bauen) und der Editor (sofort beim Einfügen) dasselbe zeigen.
 * Jeder Text trägt data-be-feld="<schlüssel>": Daran findet der Editor ihn, auch wenn er leer ist.
 * Stile in src/styles/global.css (.felder), Bausteine aus dem Designsystem (hl-feel, hl-btn).
 */
import air from '../../design/system/assets/Icons/air.svg?raw';
import arrow from '../../design/system/assets/Icons/arrow.svg?raw';
import { routes, type RouteKey } from './i18n';

export const FELDARTEN = ['ueberschrift', 'absatz', 'hinweis', 'knopf'] as const;
export type FeldArt = (typeof FELDARTEN)[number];
export interface Feld {
  id: string;
  art: FeldArt;
  /** Knopf: Seite, zu der er führt (Schlüssel aus routes in src/lib/i18n.ts) */
  ziel?: RouteKey;
}

/** Namen im Editor */
export const FELDART_NAME: Record<FeldArt, string> = { ueberschrift: 'Überschrift', absatz: 'Absatz', hinweis: 'Hinweis', knopf: 'Knopf' };

/** Texte eines neuen Felds (Deutsch; Englisch leer = Deutsch) */
export function neueTexte(art: FeldArt, id: string): Record<string, string> {
  if (art === 'ueberschrift') return { [id]: 'Neue Überschrift' };
  if (art === 'absatz') return { [id]: 'Neuer Absatz. Klick hinein und schreib los.' };
  if (art === 'hinweis') return { [`${id}_titel`]: 'Hinweis', [id]: 'Ein, zwei Sätze dazu, worauf du achtest.' };
  return { [id]: 'Zum Kurs' };
}
/** Texte eines neuen freien Abschnitts */
export const NEUER_ABSCHNITT = { titel: 'Neuer Abschnitt' };

export const istRoute = (z: unknown): z is RouteKey => typeof z === 'string' && z in routes;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const icon = (svg: string) =>
  svg
    .replace(/#2B2420/gi, 'currentColor')
    .replace('<svg ', '<svg aria-hidden="true" focusable="false" class="hl-icon" ')
    .replaceAll('<path ', '<path pathLength="1" ');

/**
 * HTML eines Felds. `t`: Texte des Abschnitts in der Sprache der Seite; `href`: Adresse des Knopfs.
 */
export function feldHtml(f: Feld, t: Record<string, string>, href: string): string {
  const text = (k: string) => esc(t[k] ?? '');
  if (f.art === 'ueberschrift') return `<h3 class="heading-3" data-be-feld="${f.id}">${text(f.id)}</h3>`;
  if (f.art === 'absatz') return `<p class="body" data-be-feld="${f.id}">${text(f.id)}</p>`;
  if (f.art === 'hinweis') {
    return `<aside class="hl-feel"><span class="hl-feel-icon" aria-hidden="true">${icon(air)}</span>`
      + `<span class="hl-feel-eyebrow" data-be-feld="${f.id}_titel">${text(`${f.id}_titel`)}</span>`
      + `<p class="hl-feel-text" data-be-feld="${f.id}">${text(f.id)}</p></aside>`;
  }
  return `<p><a class="hl-btn hl-btn--secondary hl-btn--m" href="${esc(href)}"><span data-be-feld="${f.id}">${text(f.id)}</span>`
    + `<span class="hl-btn-icon">${icon(arrow)}</span></a></p>`;
}

/** Kopf eines freien Abschnitts (FreierAbschnitt.astro und Editor) */
export const freierKopfHtml = (id: string, titel: string) =>
  `<div class="wrap"><div class="abschnitt__kopf"><h2 class="heading-2" id="${esc(id)}" data-be-feld="titel">${esc(titel)}</h2></div></div>`;
