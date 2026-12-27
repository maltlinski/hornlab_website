/**
 * Verhalten von Horni (src/components/Horni.astro): ein verspielter Begleiter, der schwebt und dorthin schaut, wo sich
 * Maus oder Finger bewegen.
 *
 * - Menü: spielt die gewählte Animation. Einmal-Animationen laufen bis zu ihrem Ende, Schleifen einige volle Durchgänge
 *   lang, danach kehrt er in die Ruhe zurück.
 * - Mitlesen: Bleibt ein längerer Text im Bild stehen, holt er die Brille aus dem Schallbecher und liest ihn mit, jeden
 *   einmal. Die Brille bleibt auf, bis länger nichts mehr zu lesen ist, dann steckt er sie wieder weg.
 * - Gesten: alle paar Sekunden eine Kleinigkeit (umsehen, zwinkern, Kopf neigen, wiegen, kurzer Ausflug zur Seite).
 * - Animationen von sich aus: etwa jede Minute eine aus VON_SELBST (src/lib/horni.ts).
 * - Anlässe (ANLAESSE, ebenda): Begrüßung, Video zu Ende, DJ-Pult … Skripte rufen ihn mit rufeHorni().
 * - Läuft ein Video, schaut er nur zu; schreibt jemand, ist er still. Passiert länger nichts, schläft er ein, bis sich
 *   wieder etwas rührt.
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
/** Pause bis zur nächsten eigenen Animation: zwischen PAUSE und 2 × PAUSE, bis zur nächsten Geste ebenso */
const PAUSE = 45_000;
const GESTE_PAUSE = 8_000;
/** Mitlesen: so lange steht die Seite still, bevor er anfängt; ab so vielen Zeichen lohnt sich ein Text */
const LESEN_NACH = 2_000;
const LESEN_AB = 110;
/** zwischen zwei Texten muss die Seite so lange stehen */
const WEITER_NACH = 700;
/** die Brille bleibt auf: so lange nach dem letzten Text; steht etwas anderes an, wenigstens so lange */
const BRILLE_BLEIBT = 40_000;
const BRILLE_MINDESTENS = 12_000;
/** Zeichnung „liest“: bis die Brille sitzt, bis sie wieder weg ist */
const BRILLE_AUF = 3_000;
const BRILLE_WEG = 1_350;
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
/** liest oder schläft von sich aus: läuft, bis etwas anderes kommt (nicht im Menü gewählt) */
let bleibt = false;
let aus = false;

/* ---------- Abspielen ---------- */
/** neue Zeichnung über die alte blenden; gibt ihre Animationen zurück */
function zeigen(svg: string, ruhe: boolean): Animation[] {
  const alt = [...buehne!.children] as HTMLElement[];
  const neu = document.createElement('span');
  neu.toggleAttribute('data-ruhe', ruhe);
  neu.toggleAttribute('data-schwebt', ruhe || spielt === 'liest');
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
  bleibt = bleiben;
  let svg: string;
  try {
    // die Ruhe gleich mitladen: ohne sie käme er nicht zurück
    [svg] = await Promise.all([laden(mitId(id)), laden(mitId(RUHE))]);
  } catch {
    if (meiner === lauf) { spielt = vorher; bleibt = false; } // keine Verbindung: alles bleibt, wie es ist
    return;
  }
  if (meiner !== lauf) return;
  knoepfe.forEach((k) => k.setAttribute('aria-pressed', String(!ruhe && k.dataset.horniSpielt === id)));
  const animationen = zeigen(svg, ruhe);
  if (ruhe) return;
  if (bleiben) return;
  naechsteMerken(id);
  timer = window.setTimeout(() => void (id === 'liest' ? brilleWeg() : spielen(RUHE)), spieldauer(mitId(id), animationen));
}

/** Brille zurück in den Schallbecher, dann Ruhe */
async function brilleWeg(): Promise<void> {
  const meiner = lauf;
  const svg = buehne!.lastElementChild?.shadowRoot?.querySelector('svg');
  if (motionOk() && svg) {
    blicken();
    svg.classList.add('hl-weg');
    await warten(BRILLE_WEG);
  }
  if (meiner === lauf) await spielen(RUHE);
}

/* ---------- Blick und Gesten ---------- */
/** bis dahin gilt der Blick, danach darf ihn der nächste Takt neu setzen */
let blickBis = 0;
function blicken(x = 0, y = 0, halten = 0) {
  if (aus) x = y = 0;
  buehne!.style.setProperty('--blick-x', `${x.toFixed(1)}px`);
  buehne!.style.setProperty('--blick-y', `${y.toFixed(1)}px`);
  blickBis = Date.now() + halten;
}
/** zu einem Punkt im Fenster schauen */
function blickZu(px: number, py: number, halten = 0) {
  const r = buehne!.getBoundingClientRect();
  const anteil = (d: number) => Math.max(-1, Math.min(1, d / 320));
  blicken(14 * anteil(px - r.left - r.width * 0.4), 10 * anteil(py - r.top - r.height * 0.6), halten);
}

const warten = (ms: number) => new Promise<void>((weiter) => { setTimeout(weiter, ms); });
const SANFT = 'cubic-bezier(.45, 0, .55, 1)';
/** laufende Gesten, damit der Schalter sie anhalten kann */
let gesten: Animation[] = [];
function regen(el: Element | null | undefined, bilder: PropertyIndexedKeyframes, duration: number): Promise<unknown> {
  if (!el) return Promise.resolve();
  const a = el.animate(bilder, { duration, easing: SANFT });
  gesten.push(a);
  return a.finished.catch(() => {}).finally(() => { gesten = gesten.filter((x) => x !== a); });
}
const koerper = () => buehne!.lastElementChild?.shadowRoot?.querySelector('.hl-breathe');
const neigen = (grad: number[], ms: number) => regen(koerper(), { rotate: grad.map((g) => `${g}deg`) }, ms);

/** Kleinigkeiten in der Ruhe: der Körper neigt sich um seinen Fuß, beim Ausflug gleitet die ganze Figur */
const GESTEN = {
  async umsehen() {
    blicken(-14, -3, 1100); await warten(1100);
    blicken(13, -4, 1000); await warten(1000);
    blicken();
  },
  async zwinkern() {
    const auge = koerper()?.querySelectorAll('.hl-blink')[1];
    await Promise.all([neigen([0, 5, 5, 0], 1100), regen(auge, { scale: ['1 1', '1 1', '1 .1', '1 .1', '1 1', '1 1'] }, 1100)]);
  },
  async neugierig() {
    blicken(-12, -8, 1800);
    await neigen([0, -9, -9, -9, 0], 2000);
    blicken();
  },
  wiegen: () => neigen([0, -6, 6, -6, 6, 0], 3200),
  async ausflug() {
    const figur = buehne!.parentElement!;
    const ich = figur.getBoundingClientRect();
    // bis kurz vor den Knopf „Seite bearbeiten“ links unten
    const links = document.querySelector('.bearbeiten-knopf')?.getBoundingClientRect().right ?? 0;
    const weit = Math.min(190, innerWidth * 0.25, ich.left - links - 16) * (0.6 + 0.4 * Math.random());
    if (weit < 40) return GESTEN.wiegen();
    blicken(-14, 0, 3000);
    const weg = regen(figur, { translate: ['0 0', `${-weit}px 0`, `${-weit}px 0`, '0 0'], offset: [0, 0.3, 0.68, 1] }, 6800);
    void neigen([0, -8, 0, 0, 0, 0, 0, 8, 0], 6800);
    await warten(3000); blicken(4, -8, 1400);
    await warten(1400); blicken(14, 0, 2400);
    await weg;
    blicken();
  },
  /** nach dem Lesen: verstanden */
  nicken: () => neigen([0, 7, 0, 6, 0], 1300),
};
const LAUNEN = ['umsehen', 'zwinkern', 'neugierig', 'wiegen', 'ausflug'] as const;

/* ---------- Was er sich merkt ---------- */
function naechsteLesen(): { um: number; zuletzt?: string } | null {
  try { return JSON.parse(sessionStorage.getItem(NAECHSTE) ?? 'null'); } catch { return null; }
}
let naechste = naechsteLesen();
function naechsteMerken(zuletzt?: string) {
  naechste = { um: Date.now() + PAUSE * (1 + Math.random()), zuletzt };
  try { sessionStorage.setItem(NAECHSTE, JSON.stringify(naechste)); } catch { /* gesperrt: dann gilt es nur auf dieser Seite */ }
}

/* ---------- Begleiten ---------- */
function begleiten() {
  const html = document.documentElement;
  const gehabt = new Set<Anlass>();
  let eingabe = Date.now();
  let gescrollt = Date.now();
  let fortSeit = 0;
  let geste = false;
  let gesteUm = Date.now() + GESTE_PAUSE;
  let letzteGeste: (typeof LAUNEN)[number] | '' = '';

  const schlaeft = () => bleibt && spielt === 'schlaeft';
  /** frei für etwas, das niemand im Menü gewählt hat */
  const frei = () => !aus && motionOk() && !document.hidden && (spielt === RUHE || bleibt)
    && !menue!.matches(':popover-open') && buehne!.getClientRects().length > 0;
  const schreibt = () => !!document.activeElement?.matches('textarea, select, input:not([type=range], [type=checkbox], [type=radio])');

  const anlass = (was: Anlass) => {
    const immer = was === 'geschafft' || was === 'gestreichelt';
    if (!frei() || (gehabt.has(was) && !immer)) return;
    gehabt.add(was);
    void spielen(ANLAESSE[was]);
  };
  const machen = async (was: keyof typeof GESTEN) => {
    if (geste) return;
    geste = true;
    try { await GESTEN[was](); } finally { geste = false; gesteUm = Date.now() + GESTE_PAUSE * (1 + Math.random()); }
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

  /** ab und zu eine Geste, nie zweimal dieselbe nacheinander */
  const spielerei = (jetzt: number) => {
    if (jetzt < gesteUm) return;
    const auswahl = LAUNEN.filter((g) => g !== letzteGeste);
    letzteGeste = auswahl[Math.floor(Math.random() * auswahl.length)];
    void machen(letzteGeste);
  };

  /* ---------- Mitlesen ---------- */
  const texte = [...document.querySelectorAll<HTMLElement>('main :is(p, li, dd, blockquote)')]
    .filter((el) => el.textContent!.trim().length >= LESEN_AB && !el.querySelector('p, li, dd') && !el.closest('[data-videoplayer], form, [aria-live]'));
  const gelesen = new Set<HTMLElement>();
  let text: HTMLElement | null = null;
  let textBis = 0;
  let gelesenUm = 0;
  let packtWeg = false;
  let brilleUm = 0;
  /** Augen wandern über die Zeilen oder ruhen */
  const augen = (wandern: boolean) => buehne!.lastElementChild?.shadowRoot?.querySelector('svg')?.classList.toggle('hl-halt', !wandern);
  const imBlick = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const mitte = r.top + r.height / 2;
    return r.height > 0 && mitte > 60 && mitte < innerHeight - 40 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  /** nächsten ungelesenen Text im Bild anfangen */
  const weiterlesen = (): boolean => {
    text = texte.find((el) => !gelesen.has(el) && imBlick(el)) ?? null;
    if (!text) return false;
    gelesen.add(text);
    // etwa so schnell, wie man selbst liest
    textBis = Date.now() + Math.max(5_000, Math.min(20_000, text.textContent!.trim().split(/\s+/).length * 300));
    return true;
  };
  const anfangen = async (jetzt: number) => {
    // erst wenn die Brille sitzt, wandert der Blick zum Text
    textBis += BRILLE_AUF;
    brilleUm = jetzt + BRILLE_AUF;
    blicken(0, 0, BRILLE_AUF);
    await spielen('liest', true);
  };
  const wegstecken = async () => {
    text = null;
    packtWeg = true;
    await brilleWeg();
    packtWeg = false;
  };
  /** ein Takt mit Brille; `faellig`: es steht etwas anderes an */
  const lesen = (jetzt: number, faellig: boolean) => {
    if (packtWeg || jetzt < brilleUm) return;
    if (text) {
      const fertig = jetzt >= textBis;
      if (!fertig && imBlick(text)) {
        const r = text.getBoundingClientRect();
        if (jetzt > blickBis) blickZu(r.left + r.width / 2, r.top + r.height / 2);
        return;
      }
      text = null;
      gelesenUm = eingabe = jetzt;
      if (fertig && weiterlesen()) return;
      augen(false);
      blicken();
      if (fertig) void machen('nicken');
      return;
    }
    if (geste) return;
    if (jetzt - gescrollt > WEITER_NACH && weiterlesen()) { augen(true); return; }
    if (jetzt - gelesenUm > (faellig ? BRILLE_MINDESTENS : BRILLE_BLEIBT)) return void wegstecken();
    if (jetzt > blickBis) blicken();
    spielerei(jetzt);
  };

  /* ---------- Hinschauen ---------- */
  /** Streicheln: die Richtung wechselt über ihm mehrmals kurz nacheinander */
  let strich = { x: 0, richtung: 0, wechsel: 0, um: 0 };
  const streicheln = (e: PointerEvent) => {
    const jetzt = Date.now();
    if (jetzt - strich.um > 700) strich = { x: e.clientX, richtung: 0, wechsel: 0, um: jetzt };
    const weg = e.clientX - strich.x;
    if (Math.abs(weg) < 12) return;
    const richtung = Math.sign(weg);
    const wechsel = strich.wechsel + Number(!!strich.richtung && richtung !== strich.richtung);
    strich = { x: e.clientX, richtung, wechsel, um: jetzt };
    if (wechsel >= 3) { strich.wechsel = 0; anlass('gestreichelt'); }
  };
  const schauen = (e: PointerEvent) => {
    if (aus || !motionOk() || geste || packtWeg || Date.now() < brilleUm) return;
    // beim Lesen lässt er sich nur stören, wenn man nah an ihn herankommt
    const r = buehne!.getBoundingClientRect();
    const nah = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < 170;
    if (spielt === RUHE || (spielt === 'liest' && (!text || nah))) blickZu(e.clientX, e.clientY, 2500);
  };

  const wach = () => {
    eingabe = Date.now();
    if (schlaeft()) void spielen(RUHE).then(() => { if (spielt === RUHE) void machen('umsehen'); });
  };
  for (const typ of ['pointermove', 'pointerdown', 'keydown', 'scroll'] as const) addEventListener(typ, wach, { passive: true });
  for (const typ of ['pointermove', 'pointerdown'] as const) addEventListener(typ, schauen, { passive: true });
  addEventListener('scroll', () => { gescrollt = Date.now(); }, { passive: true });
  buehne!.parentElement!.addEventListener('pointermove', streicheln);
  // Ereignisse am Video steigen nicht auf, darum hier beim Absteigen abfangen
  for (const typ of ['play', 'pause', 'ended'] as const) document.addEventListener(typ, wach, true);
  document.addEventListener('ended', () => anlass('geschafft'), true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { fortSeit = Date.now(); return; }
    if (fortSeit && Date.now() - fortSeit > FORT) anlass('zurueck');
    wach();
  });

  /* ---------- Takt ---------- */
  setInterval(() => {
    const jetzt = Date.now();
    if (!frei()) return;
    const video = [...document.querySelectorAll('video')].find((v) => !v.paused);
    if (spielt === 'liest') {
      if (!video && !schreibt()) return lesen(jetzt, jetzt >= naechste!.um || jetzt - eingabe > MUEDE);
      if (!packtWeg && jetzt >= brilleUm) void wegstecken();
      return;
    }
    if (schlaeft() || geste) return;
    if (video) {
      const r = video.getBoundingClientRect();
      if (jetzt > blickBis) blickZu(r.left + r.width / 2, r.top + r.height / 2);
      return;
    }
    if (jetzt > blickBis) blicken();
    if (schreibt()) return;
    if (jetzt - eingabe > MUEDE) { blicken(); return void spielen('schlaeft', true); }
    if (jetzt >= naechste!.um) {
      const auswahl = VON_SELBST.filter((id) => id !== naechste!.zuletzt);
      return void spielen(auswahl[Math.floor(Math.random() * auswahl.length)]);
    }
    if (jetzt - gescrollt > LESEN_NACH && weiterlesen()) return void anfangen(jetzt);
    spielerei(jetzt);
  }, 1000);

  void ankunft();
  horniHoert(anlass);
}

if (buehne && menue && schalter) {
  const schalten = (neuAus: boolean) => {
    aus = neuAus;
    schalter.setAttribute('aria-checked', String(!aus));
    if (aus) {
      gesten.forEach((a) => a.cancel());
      blicken();
      if (bleibt) void spielen(RUHE);
    }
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
