/**
 * Verhalten von Horni (src/components/Horni.astro). Er ist ein stiller Begleiter: meist schwebt er nur und schaut
 * dorthin, wo sich Maus oder Finger bewegen.
 *
 * - Menü: spielt die gewählte Animation. Einmal-Animationen laufen bis zu ihrem Ende, Schleifen einige volle Durchgänge
 *   lang, danach kehrt er in die Ruhe zurück.
 * - Anlässe (ANLAESSE in src/lib/horni.ts): Begrüßung, Video zu Ende, DJ-Pult … Skripte rufen ihn mit rufeHorni().
 * - Von sich aus tut er alle zwei bis drei Minuten etwas (VON_SELBST), nie während ein Video läuft oder jemand schreibt.
 *   Passiert länger nichts, schläft er ein, bis sich wieder etwas rührt.
 * - Der Schalter im Menü stellt alles ab, was er nicht auf Klick tut, auch das Schweben. „Bewegung reduzieren“ ebenso;
 *   das Menü zeigt dann Standbilder.
 *
 * Zeichnungen lädt das Skript erst, wenn sie gebraucht werden.
 */
import { ANLAESSE, HORNI, HORNI_STIL, RUHE, VON_SELBST, type Anlass, type HorniAnimation, type HorniId } from '../lib/horni';
import { dauer, motionOk } from './bewegung';
import { horniHoert } from './horni-ruf';

/** Schleifen spielen mindestens so lange, Standbilder stehen so lange (ms) */
const MINDESTENS = 4400;
/** Pause bis zur nächsten eigenen Aktion: zwischen PAUSE und 1,5 × PAUSE */
const PAUSE = 120_000;
/** so lange ohne Eingabe, dann schläft er ein */
const MUEDE = 150_000;
/** so lange war der Tab im Hintergrund, dann grüßt er wieder */
const FORT = 300_000;
/** erst nach dem Auftritt der Seite grüßen */
const ANKOMMEN = 1200;
/** localStorage: „aus“, wenn er sich nicht von selbst bewegen soll */
const SCHALTER = 'hornlab-horni';
/** sessionStorage: wann er wieder etwas tut und was er zuletzt tat, über Seitenwechsel hinweg */
const NAECHSTE = 'hornlab-horni-naechste';

const dateien = import.meta.glob<string>('/design/system/assets/Horni/*/*.svg', { query: '?raw', import: 'default' });
const laden = ({ id, einmal }: HorniAnimation) =>
  dateien[`/design/system/assets/Horni/${einmal ? `einmal/linie-${id}-einmal` : `schleife/linie-${id}`}.svg`]();
const mitId = (id: HorniId): HorniAnimation => HORNI.find((a) => a.id === id)!;

const buehne = document.querySelector<HTMLElement>('[data-horni-buehne]');
const menue = document.querySelector<HTMLElement>('[data-horni-menue]');
const schalter = document.querySelector<HTMLButtonElement>('[data-horni-schalter]');
const knoepfe = [...document.querySelectorAll<HTMLButtonElement>('[data-horni-spielt]')];
/** zählt jede Animation: eine neue löst die laufende ab */
let lauf = 0;
let timer = 0;
let spielt: HorniId = RUHE;
/** von selbst eingeschlafen (nicht im Menü gewählt) */
let schlaeft = false;
let aus = false;

/* ---------- Abspielen ---------- */
/** neue Zeichnung über die alte blenden; gibt ihre Animationen zurück */
function zeigen(svg: string, ruhe: boolean): Animation[] {
  const alt = [...buehne!.children] as HTMLElement[];
  const neu = document.createElement('span');
  neu.toggleAttribute('data-ruhe', ruhe);
  neu.toggleAttribute('data-still', ruhe && aus);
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

async function spielen(id: HorniId, bleiben = false): Promise<void> {
  const meiner = ++lauf;
  const vorher = spielt;
  const ruhe = id === RUHE;
  clearTimeout(timer);
  spielt = id;
  schlaeft = bleiben;
  let svg: string;
  try {
    // die Ruhe gleich mitladen: ohne sie käme er nicht zurück
    [svg] = await Promise.all([laden(mitId(id)), laden(mitId(RUHE))]);
  } catch {
    if (meiner === lauf) spielt = vorher; // keine Verbindung: alles bleibt, wie es ist
    return;
  }
  if (meiner !== lauf) return;
  knoepfe.forEach((k) => k.setAttribute('aria-pressed', String(!ruhe && k.dataset.horniSpielt === id)));
  const animationen = zeigen(svg, ruhe);
  if (ruhe) return;
  naechsteMerken(id);
  if (!bleiben) timer = window.setTimeout(() => void spielen(RUHE), spieldauer(mitId(id), animationen));
}

/** kleiner Hüpfer: wenn die Maus zu ihm kommt und beim Aufwachen */
function huepfen() {
  if (aus || !motionOk() || spielt !== RUHE) return;
  buehne!.animate({ translate: ['0 0', '0 -14px', '0 0', '0 -4px', '0 0'] }, { duration: dauer('slow') * 1700, easing: 'ease-in-out' });
}

/* ---------- Was er sich merkt ---------- */
function naechsteLesen(): { um: number; zuletzt?: string } | null {
  try { return JSON.parse(sessionStorage.getItem(NAECHSTE) ?? 'null'); } catch { return null; }
}
let naechste = naechsteLesen();
function naechsteMerken(zuletzt?: string) {
  naechste = { um: Date.now() + PAUSE * (1 + Math.random() / 2), zuletzt };
  try { sessionStorage.setItem(NAECHSTE, JSON.stringify(naechste)); } catch { /* gesperrt: dann gilt es nur auf dieser Seite */ }
}

/* ---------- Begleiten ---------- */
function begleiten() {
  const html = document.documentElement;
  const gehabt = new Set<Anlass>();
  let eingabe = Date.now();
  let fortSeit = 0;

  /** frei für etwas, das niemand im Menü gewählt hat */
  const frei = () => !aus && motionOk() && !document.hidden && (spielt === RUHE || schlaeft)
    && !menue!.matches(':popover-open') && buehne!.getClientRects().length > 0;
  /** gerade braucht jemand Ruhe: Video läuft oder es wird geschrieben */
  const beschaeftigt = () => [...document.querySelectorAll('video')].some((v) => !v.paused)
    || !!document.activeElement?.matches('textarea, select, input:not([type=range], [type=checkbox], [type=radio])');

  const anlass = (was: Anlass) => {
    if (!frei() || (gehabt.has(was) && was !== 'geschafft')) return;
    gehabt.add(was);
    void spielen(ANLAESSE[was]);
  };

  const ankunft = async () => {
    const erste = !naechste;
    if (erste) naechsteMerken();
    const hier = document.querySelector<HTMLElement>('[data-horni-anlass]')?.dataset.horniAnlass as Anlass | undefined;
    if (!html.classList.contains('auftakt') || aus) {
      if (hier || erste) setTimeout(() => anlass(hier ?? 'ankunft'), ANKOMMEN);
      return;
    }
    // das Logo zeichnet sich gerade: Horni wartet unsichtbar und zeichnet sich danach auch
    buehne!.style.visibility = 'hidden';
    const vorbei = new Promise<void>((weiter) => {
      const beobachter = new MutationObserver(() => {
        if (html.classList.contains('auftakt')) return;
        beobachter.disconnect();
        weiter();
      });
      beobachter.observe(html, { attributeFilter: ['class'] });
    });
    const da = await Promise.all([laden(mitId(ANLAESSE.auftakt)), laden(mitId(RUHE)), vorbei]).then(() => true, () => vorbei.then(() => false));
    if (da && frei()) {
      buehne!.replaceChildren();
      anlass('auftakt');
    }
    buehne!.style.visibility = '';
  };

  /* Blick */
  let blickTimer = 0;
  const blicken = (x = 0, y = 0) => {
    buehne!.style.setProperty('--blick-x', `${x.toFixed(1)}px`);
    buehne!.style.setProperty('--blick-y', `${y.toFixed(1)}px`);
  };
  const schauen = (e: PointerEvent) => {
    if (aus || !motionOk() || spielt !== RUHE) return;
    const r = buehne!.getBoundingClientRect();
    const anteil = (d: number) => Math.max(-1, Math.min(1, d / 320));
    blicken(14 * anteil(e.clientX - r.left - r.width * 0.4), 10 * anteil(e.clientY - r.top - r.height * 0.6));
    clearTimeout(blickTimer);
    blickTimer = window.setTimeout(blicken, 2500);
  };

  const wach = () => {
    eingabe = Date.now();
    if (schlaeft) void spielen(RUHE).then(huepfen);
  };
  for (const typ of ['pointermove', 'pointerdown', 'keydown', 'scroll'] as const) addEventListener(typ, wach, { passive: true });
  for (const typ of ['pointermove', 'pointerdown'] as const) addEventListener(typ, schauen, { passive: true });
  buehne!.parentElement!.addEventListener('pointerenter', huepfen);
  // Ereignisse am Video steigen nicht auf, darum hier beim Absteigen abfangen
  for (const typ of ['play', 'pause', 'ended'] as const) document.addEventListener(typ, wach, true);
  document.addEventListener('ended', () => anlass('geschafft'), true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { fortSeit = Date.now(); return; }
    if (fortSeit && Date.now() - fortSeit > FORT) anlass('zurueck');
    wach();
  });

  setInterval(() => {
    if (!frei() || schlaeft || beschaeftigt()) return;
    if (Date.now() - eingabe > MUEDE) return void spielen('schlaeft', true);
    if (Date.now() < naechste!.um) return;
    const auswahl = VON_SELBST.filter((id) => id !== naechste!.zuletzt);
    void spielen(auswahl[Math.floor(Math.random() * auswahl.length)]);
  }, 5000);

  void ankunft();
  horniHoert(anlass);
}

if (buehne && menue && schalter) {
  const schalten = (neuAus: boolean) => {
    aus = neuAus;
    schalter.setAttribute('aria-checked', String(!aus));
    buehne.querySelectorAll('[data-ruhe]').forEach((el) => el.toggleAttribute('data-still', aus));
  };
  try { schalten(localStorage.getItem(SCHALTER) === 'aus'); } catch { /* gesperrt: dann bleibt er an */ }
  schalter.addEventListener('click', () => {
    schalten(!aus);
    try { if (aus) localStorage.setItem(SCHALTER, 'aus'); else localStorage.removeItem(SCHALTER); } catch { /* gilt nur auf dieser Seite */ }
  });
  for (const knopf of knoepfe) knopf.addEventListener('click', () => void spielen(knopf.dataset.horniSpielt as HorniId));
  menue.addEventListener('beforetoggle', () => HORNI.forEach((a) => void laden(a).catch(() => {})), { once: true });
  begleiten();
}
