/**
 * Horni spielt die Animation, die im Menü gewählt wird (src/components/Horni.astro), und kehrt danach in die Ruhe
 * zurück. Einmal-Animationen laufen bis zu ihrem Ende, Schleifen einige volle Durchgänge lang. Die Zeichnungen lädt
 * das Skript erst, wenn das Menü aufgeht. Bei „Bewegung reduzieren“ zeigen die Dateien ein Standbild.
 */
import { HORNI, HORNI_STIL, RUHE, type HorniAnimation } from '../lib/horni';
import { dauer, motionOk } from './bewegung';

/** Schleifen spielen mindestens so lange, Standbilder stehen so lange (ms) */
const MINDESTENS = 4400;

const dateien = import.meta.glob<string>('/design/system/assets/Horni/*/*.svg', { query: '?raw', import: 'default' });
const laden = ({ id, einmal }: HorniAnimation) =>
  dateien[`/design/system/assets/Horni/${einmal ? `einmal/linie-${id}-einmal` : `schleife/linie-${id}`}.svg`]();

const buehne = document.querySelector<HTMLElement>('[data-horni-buehne]');
const menue = document.querySelector<HTMLElement>('[data-horni-menue]');
const knoepfe = [...document.querySelectorAll<HTMLButtonElement>('[data-horni-spielt]')];
/** zählt jede Auswahl: eine neue löst die laufende ab */
let lauf = 0;
let timer = 0;

/** neue Zeichnung über die alte blenden; gibt ihre Animationen zurück */
function zeigen(svg: string, ruhe: boolean): Animation[] {
  const alt = [...buehne!.children] as HTMLElement[];
  const neu = document.createElement('span');
  neu.toggleAttribute('data-ruhe', ruhe);
  neu.attachShadow({ mode: 'open' }).innerHTML = `<style>${HORNI_STIL}</style>${svg}`;
  buehne!.append(neu);
  if (!motionOk()) {
    alt.forEach((el) => el.remove());
    return [];
  }
  const ms = dauer('base') * 1000;
  neu.animate({ opacity: [0, 1] }, ms);
  for (const el of alt) {
    // aus der Schwebe auf den Boden, damit die Linien beim Überblenden aufeinanderliegen
    const koerper = el.shadowRoot?.querySelector<SVGElement>('.hl-breathe');
    if (koerper) koerper.animate({ translate: [getComputedStyle(koerper).translate, '0px 0px'] }, { duration: ms, fill: 'forwards' });
    el.animate({ opacity: [1, 0] }, { duration: ms, fill: 'forwards' }).onfinish = () => el.remove();
  }
  return neu.shadowRoot!.getAnimations();
}

function spieldauer({ einmal, ende }: HorniAnimation, animationen: Animation[]): number {
  if (!animationen.length) return MINDESTENS;
  if (ende) return ende;
  const zeiten = animationen.map((a) => a.effect!.getComputedTiming());
  if (einmal) return Math.max(...zeiten.map((z) => Number(z.endTime)));
  const durchgang = Math.max(...zeiten.map((z) => Number(z.duration)));
  return Math.ceil(MINDESTENS / durchgang) * durchgang;
}

async function spielen(animation: HorniAnimation) {
  const meiner = ++lauf;
  clearTimeout(timer);
  const svg = await laden(animation);
  if (meiner !== lauf) return;
  const ruhe = animation.id === RUHE;
  knoepfe.forEach((k) => k.setAttribute('aria-pressed', String(!ruhe && k.dataset.horniSpielt === animation.id)));
  const animationen = zeigen(svg, ruhe);
  if (!ruhe) timer = window.setTimeout(() => void spielen({ id: RUHE }), spieldauer(animation, animationen));
}

if (buehne && menue) {
  for (const knopf of knoepfe) {
    knopf.addEventListener('click', () => void spielen(HORNI.find((a) => a.id === knopf.dataset.horniSpielt)!));
  }
  menue.addEventListener('beforetoggle', () => HORNI.forEach((a) => void laden(a)), { once: true });
}
