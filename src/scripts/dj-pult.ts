/**
 * DJ-Pult der Startseite (DjPult.astro): zwei Teller für Lautstärke und Tonhöhe, ein Schalter „Technik“, ein Ton.
 *
 * - Teller drehen (Maus, Finger, Pfeiltasten): 270 Grad sind der ganze Bereich. Mit Technik ändert sich nur der eine
 *   Wert, ohne zieht er den anderen zu 80 % mit.
 * - „Start“: Die Teller laufen, das Fenster zeigt die Welle, dazu ein synthetischer Ton (Web Audio, lädt nichts).
 *   Aus, sobald das Pult aus dem Bild oder der Tab in den Hintergrund geht.
 * - Raum (GSAP, ans Scrollen gebunden): Das Pult kommt liegend ins Bild, die Teller schweben darüber; beim Scrollen
 *   richtet es sich auf und alles setzt sich an seinen Platz.
 * - Breit führt das Scrollen durch die Erklärung: Je Schritt drehen sich die Teller passend zum Text, das Pult neigt
 *   sich zu dem Teller, um den es geht. Steht das Scrollen, steht auch das Pult. Läuft der Ton, ist die Erklärung zu hören.
 * - Schmal führt es sich stattdessen einmal selbst vor, stumm, sobald es im Bild und noch unberührt ist (15 s).
 *   Jede Berührung beendet das.
 * - „Bewegung reduzieren“ und Website-Editor: Das Pult steht flach da und ändert sich nur auf Eingabe.
 */
import { gsap, ERKLAEREN, motionOk } from './gsap';

type Teller = 'laut' | 'hoch';
type Texte = Record<'getrennt' | 'gekoppelt' | 'anfang' | 'lauter' | 'hoeher' | 'ohne_technik' | 'mit_technik' | 'nur_lautstaerke' | 'nur_tonhoehe', string>;

/** Pause vor der Vorführung (ms) */
const WARTEN = 900;
/** Führung beim Scrollen: dieselbe Bedingung wie in DjPult.astro (Pult steht fest, Schritte sind bildschirmhoch) */
const BREIT = '(min-width: 901px) and (min-height: 640px)';
/** Höhe eines Teils, das auf der Platte liegt (px): knapp darüber, damit die Ebenen eine Reihenfolge haben */
const AUF = 1;
/** Lage, in der das Pult ins Bild kommt */
const LIEGT = { rotationX: 64, rotationY: 0, rotationZ: -10, scale: 0.84 };
const KOPPLUNG = 0.8;

const mische = (a: number, b: number, t: number) => a + (b - a) * t;
const grenze = (x: number) => Math.max(0, Math.min(1, x));
const weich = (x: number) => { const t = grenze(x); return t * t * (3 - 2 * t); };
/** Punkt auf der Bahn um den Teller, 0 = links unten, 1 = rechts unten */
const punkt = (x: number) => {
  const a = ((270 * x - 225) * Math.PI) / 180;
  return [(120 + 102 * Math.cos(a)).toFixed(1), (116 + 102 * Math.sin(a)).toFixed(1)];
};

export function initDjPult(): void {
  const pult = document.querySelector<HTMLElement>('[data-pult]');
  if (!pult) return;
  const t = JSON.parse(pult.dataset.texte ?? '{}') as Texte;
  const q = <T extends Element = SVGElement>(s: string, in_: Element = pult) => in_.querySelector<T>(s)!;
  const deck = (id: Teller) => {
    const el = q<HTMLElement>(`[data-pult-deck="${id}"]`);
    return {
      el, bogen: q('[data-pult-bogen]', el), knopf: q('[data-pult-knopf]', el), marke: q('[data-pult-marke]', el),
      griff: q<HTMLElement>('[data-pult-griff]', el), regler: q<HTMLInputElement>('[data-pult-regler]', el),
      platte: q<HTMLElement>('[data-pult-platte]', el),
      /** gezeigter Wert, gewünschter Wert (0 bis 1), Drehung der Platte in Grad: mit dem Ton, mit dem Scrollen */
      ist: 0.45, soll: 0.45, winkel: -35, schub: 0,
    };
  };
  const decks = { laut: deck('laut'), hoch: deck('hoch') };
  const { laut, hoch } = decks;
  const welle = q('[data-pult-welle]');
  const taste = q('[data-pult-taste]');
  const start = q<HTMLButtonElement>('[data-pult-start]');
  const schalter = q<HTMLButtonElement>('[data-pult-technik]');
  const stand = q<HTMLElement>('[data-pult-stand]');
  const status = q<HTMLElement>('[data-pult-status]');

  let an = false;
  let technik = true;
  /** wie weit das Pult hochgefahren ist, Lage der Welle, Nachklang des Tastendrucks */
  let lauf = 0;
  let phase = 0;
  let druck = 0;
  let bild = 0;
  let zuletzt = 0;
  /** Sekunden seit Beginn der Vorführung, null = läuft nicht */
  let vorfuehrung: number | null = null;
  let beruehrt = false;
  let timer = 0;
  let ton: { ctx: AudioContext; osz: OscillatorNode; filter: BiquadFilterNode; pegel: GainNode } | null = null;
  let hoerbar = false;
  /** Führung beim Scrollen: wie weit die Welle im Fenster zu sehen ist, ihre Lage, der Schritt */
  const scrollen = { welle: 0, phase: 0 };
  let gefuehrt = false;
  let schrittNr = -2;

  const sagen = (text: string, el = status) => { if (el.textContent !== text) el.textContent = text; };
  const blass = (id?: Teller) => { for (const d of [laut, hoch]) d.el.classList.toggle('is-blass', !!id && d === decks[id]); };

  function zeichnen() {
    for (const d of [laut, hoch]) {
      const [x, y] = punkt(Math.max(d.ist, 0.003));
      d.bogen.setAttribute('d', `M${punkt(0).join(' ')}A102 102 0 ${d.ist * 270 > 180 ? 1 : 0} 1 ${x} ${y}`);
      d.knopf.setAttribute('cx', x);
      d.knopf.setAttribute('cy', y);
      d.marke.setAttribute('transform', `rotate(${((d.winkel + d.schub) % 360).toFixed(1)} 120 116)`);
    }
    laut.marke.style.strokeWidth = mische(5, 32, laut.ist).toFixed(1);
    const hub = Math.max(lauf, scrollen.welle) * (4 + 23 * laut.ist) * (1 + 0.3 * druck);
    const wellen = 1 + 2.6 * hoch.ist;
    let d = '';
    for (let x = 14; x <= 126; x += 3) {
      const y = 36 + Math.max(-27, Math.min(27, hub * Math.sin(2 * Math.PI * ((wellen * (x - 14)) / 112 - phase - scrollen.phase))));
      d += `${d ? 'L' : 'M'}${x} ${y.toFixed(1)}`;
    }
    welle.setAttribute('d', d);
    taste.setAttribute('r', (34 - 4 * druck).toFixed(1));
  }

  function abgleichen() {
    for (const d of [laut, hoch]) d.regler.value = String(Math.round(d.soll * 100));
    start.setAttribute('aria-pressed', String(an));
    schalter.setAttribute('aria-checked', String(technik));
    sagen(technik ? t.getrennt : t.gekoppelt, stand);
  }

  /** 1 lauter · 2 höher · 3 ohne Technik gekoppelt · 4 mit Technik getrennt; am Ende stehen beide Teller wie am Anfang */
  function vorfuehren(s: number) {
    technik = !(s > 6.6 && s < 10.2);
    const zug = 0.6 * weich((s - 7.2) / 1.1) - 0.6 * weich((s - 8.7) / 1.1);
    laut.soll = mische(0.3, 0.85, weich((s - 0.8) / 1.5)) - 0.4 * weich((s - 2.5) / 0.7) - zug * 0.55
      + 0.35 * weich((s - 8.7) / 1.1) * (1 - weich((s - 10.4) / 0.8));
    hoch.soll = mische(0.35, 0.85, weich((s - 4) / 1.5)) - zug - 0.4 * weich((s - 11) / 1.2);
    sagen(s < 3.4 ? t.lauter : s < 6.6 ? t.hoeher : s < 10.2 ? t.ohne_technik : t.mit_technik);
    blass(s < 3.4 ? 'hoch' : s < 6.6 ? 'laut' : undefined);
  }

  function schritt(jetzt: number) {
    const dt = Math.min(0.05, (jetzt - zuletzt) / 1000 || 0.016);
    zuletzt = jetzt;
    if (vorfuehrung !== null) {
      vorfuehrung += dt;
      if (vorfuehrung > 0.3 && vorfuehrung < 12.6 && !an) { an = true; druck = 1; }
      vorfuehren(vorfuehrung);
      if (vorfuehrung > 12.6) an = false;
      if (vorfuehrung > 15) vorfuehrungAus();
      abgleichen();
    }
    for (const d of [laut, hoch]) {
      const rest = d.soll - d.ist;
      d.ist = Math.abs(rest) < 0.0005 ? d.soll : d.ist + rest * (1 - Math.exp(-dt * 14));
    }
    const ziel = Number(an);
    lauf += (ziel - lauf) * (1 - Math.exp(-dt * 10));
    if (Math.abs(ziel - lauf) < 0.004) lauf = ziel;
    druck = Math.max(0, druck - dt * 3.2);
    const dreht = motionOk();
    if (dreht) {
      laut.winkel += dt * lauf * 110;
      hoch.winkel += dt * lauf * mische(35, 420, hoch.ist);
      phase = (phase + dt * lauf * mische(0.4, 1, hoch.ist)) % 1;
    }
    klingen();
    zeichnen();
    const weiter = vorfuehrung !== null || (dreht && lauf > 0) || lauf !== ziel || druck > 0 || [laut, hoch].some((d) => d.ist !== d.soll);
    bild = weiter ? requestAnimationFrame(schritt) : 0;
  }
  const wecken = (): void => {
    if (bild) return;
    zuletzt = performance.now();
    bild = requestAnimationFrame(schritt);
  };
  const fertig = () => { abgleichen(); wecken(); };

  /** F bis c‴ notiert, klingend eine Quinte tiefer; lauter heißt auch heller */
  function klingen() {
    if (!ton) return;
    const jetzt = ton.ctx.currentTime;
    const f = 440 * 2 ** ((41 + hoch.ist * 43 - 76) / 12);
    ton.osz.frequency.setTargetAtTime(f, jetzt, 0.012);
    ton.filter.frequency.setTargetAtTime(Math.min(7000, f * mische(1.6, 5, laut.ist) + 150), jetzt, 0.02);
    ton.pegel.gain.setTargetAtTime(hoerbar && an ? 0.02 + 0.14 * laut.ist ** 2 : 0, jetzt, 0.02);
  }
  function tonBereit() {
    if (!ton) {
      try {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AC();
        const osz = new OscillatorNode(ctx, { type: 'sawtooth' });
        const filter = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 0.4 });
        const pegel = new GainNode(ctx, { gain: 0 });
        osz.connect(filter).connect(pegel).connect(ctx.destination);
        osz.start();
        ton = { ctx, osz, filter, pegel };
      } catch { return; } // ohne Web Audio läuft das Pult stumm
    }
    if (ton.ctx.state === 'suspended') void ton.ctx.resume();
  }

  function vorfuehrungAus() {
    clearTimeout(timer);
    if (vorfuehrung === null) return;
    vorfuehrung = null;
    an = false;
    technik = true;
    blass();
    sagen(t.anfang);
  }
  /** jemand bedient das Pult selbst: Vorführung beenden, Teller bleiben stehen, wo sie gerade sind */
  function hand() {
    beruehrt = true;
    if (vorfuehrung !== null) for (const d of [laut, hoch]) d.soll = d.ist;
    vorfuehrungAus();
    status.setAttribute('aria-live', 'polite');
  }
  /** nicht mehr zu sehen: Ton und Bewegung aus */
  function still() {
    vorfuehrungAus();
    an = false;
    // im Hintergrund kommt kein nächstes Bild: den Ton gleich ausschalten
    if (ton) ton.pegel.gain.setTargetAtTime(0, ton.ctx.currentTime, 0.02);
    fertig();
  }

  function drehen(id: Teller, wert: number) {
    const dieser = decks[id];
    const anderer = decks[id === 'laut' ? 'hoch' : 'laut'];
    const neu = grenze(wert);
    if (!technik) anderer.soll = grenze(anderer.soll + (neu - dieser.soll) * KOPPLUNG);
    dieser.soll = neu;
    sagen(!technik ? t.ohne_technik : id === 'laut' ? t.nur_lautstaerke : t.nur_tonhoehe);
    fertig();
  }

  // Was gerade zu sehen ist, zählt: In der Vorführung steht auf „Start“ das Stoppzeichen, dann hält ein Druck sie an.
  start.addEventListener('click', () => {
    const neu = !an;
    hand();
    an = hoerbar = neu;
    if (an) { druck = 1; tonBereit(); }
    sagen(t.anfang);
    fertig();
  });
  schalter.addEventListener('click', () => {
    const neu = !technik;
    hand();
    technik = neu;
    sagen(technik ? t.mit_technik : t.ohne_technik);
    fertig();
  });

  for (const id of ['laut', 'hoch'] as const) {
    const { griff, regler, knopf } = decks[id];
    const winkel = (e: PointerEvent) => {
      const r = griff.getBoundingClientRect();
      return (Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180) / Math.PI;
    };
    let davor: number | null = null;
    griff.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      hand();
      fertig();
      davor = winkel(e);
      griff.classList.add('is-gehalten');
      griff.setPointerCapture(e.pointerId);
    });
    griff.addEventListener('pointermove', (e) => {
      if (davor === null) return;
      const jetzt = winkel(e);
      // über die Naht bei ±180 Grad hinweg den kurzen Weg nehmen
      const diff = ((jetzt - davor + 540) % 360) - 180;
      davor = jetzt;
      drehen(id, decks[id].soll + diff / 270);
    });
    for (const typ of ['pointerup', 'pointercancel'] as const) {
      griff.addEventListener(typ, () => { davor = null; griff.classList.remove('is-gehalten'); });
    }
    // Finger: senkrechtes Wischen über den Teller scrollt die Seite (touch-action), außer am runden Knopf der Bahn
    griff.addEventListener('touchstart', (e) => {
      const r = knopf.getBoundingClientRect();
      const { clientX, clientY } = e.touches[0];
      if (Math.hypot(clientX - r.left - r.width / 2, clientY - r.top - r.height / 2) < 32) e.preventDefault();
    }, { passive: false });
    regler.addEventListener('input', () => {
      const wert = Number(regler.value) / 100;
      hand();
      drehen(id, wert);
    });
  }

  /** Ebenen des Pults: liegend mit schwebenden Teilen → aufgerichtet, alles auf der Platte (oder schon in der Lage von `nach`) */
  const geraet = q<HTMLElement>('[data-pult-geraet]');
  const teile = pult.querySelectorAll<HTMLElement>('[data-pult-teil]');
  const aufrichten = (tl: gsap.core.Timeline, von: number, dauer: number, nach = { x: 0, y: 0, laut: 0 }) => tl
    .fromTo(geraet, LIEGT, { rotationX: nach.x, rotationY: nach.y, rotationZ: 0, scale: 1, duration: dauer }, von)
    .fromTo(laut.platte, { z: 130 }, { z: nach.laut || AUF, duration: dauer }, von)
    .fromTo(hoch.platte, { z: 130 }, { z: AUF, duration: dauer }, von)
    .fromTo(teile, { z: 70 }, { z: AUF, duration: dauer * 0.8, stagger: dauer * 0.1 }, von);

  /** neuer Schritt der Erklärung: Text hervorheben, Technik schalten, Satz unter dem Pult; vor dem ersten (-1) ist noch alles neutral */
  const schritte = [...pult.querySelectorAll<HTMLElement>('[data-pult-schritt]')];
  const SAETZE = [t.lauter, t.hoeher, t.ohne_technik, t.mit_technik, t.anfang];
  function schrittZeigen(nr: number) {
    if (nr === schrittNr) return;
    schrittNr = nr;
    schritte.forEach((el, i) => el.classList.toggle('is-aktiv', i === Math.max(nr, 0)));
    blass(nr === 0 ? 'hoch' : nr === 1 ? 'laut' : undefined);
    technik = nr !== 2;
    status.setAttribute('aria-live', 'off'); // der Text des Schritts sagt es schon
    sagen(SAETZE[nr] ?? t.anfang);
  }

  function fuehren() {
    gefuehrt = true;
    pult!.classList.add('is-gefuehrt');
    const ablauf = q<HTMLElement>('[data-pult-ablauf]');
    const buehne = geraet.closest<HTMLElement>('.pult__buehne')!;
    const weg = () => schritte[0].offsetHeight;
    // Zeit der Timeline = Schritte: erst das Aufrichten, bis der erste Schritt in der Mitte steht, dann je Schritt 1
    const auf = buehne.offsetHeight / weg();
    const mitte = (i: number) => auf + i;
    const ende = mitte(schritte.length - 1);
    const flachAb = mitte(3) + 0.7;
    const tl = gsap.timeline({
      defaults: { ease: ERKLAEREN },
      scrollTrigger: {
        trigger: ablauf, start: 'top bottom', end: () => `+=${buehne.offsetHeight + (schritte.length - 1) * weg()}`,
        scrub: 0.4, invalidateOnRefresh: true,
      },
      onUpdate: () => {
        schrittZeigen(tl.time() < auf - 0.3 ? -1 : Math.max(0, Math.min(schritte.length - 1, Math.floor(tl.time() - auf + 0.5))));
        geraet.classList.toggle('is-raum', tl.time() < flachAb);
        fertig();
      },
    });
    geraet.classList.add('is-raum');
    /** Werte an festen Stellen, dazwischen weich; davor und danach bleibt stehen, was jemand selbst eingestellt hat */
    const kurve = (ziel: object, name: string, punkte: [number, number][]) => punkte.slice(1).forEach(([bis, wert], i) => {
      const [von, davor] = punkte[i];
      tl.fromTo(ziel, { [name]: davor }, { [name]: wert, duration: bis - von, immediateRender: false }, von);
    });
    aufrichten(tl, auf * 0.3, auf * 0.7 - 0.02, { x: 10, y: 20, laut: 48 });

    const [m1, m2, m3, m4] = [0, 1, 2, 3].map(mitte);
    kurve(laut, 'soll', [[m1 - 0.3, 0.45], [m1 - 0.08, 0.2], [m1 + 0.3, 0.9], [m1 + 0.46, 0.45]]);
    kurve(hoch, 'soll', [[m2 - 0.38, 0.45], [m2 - 0.18, 0.2], [m2 + 0.28, 0.9], [m2 + 0.46, 0.45]]);
    // gekoppelt: beide Teller machen denselben Weg
    kurve(hoch, 'soll', [[m3 - 0.36, 0.45], [m3 - 0.08, 0.9], [m3 + 0.26, 0.12], [m3 + 0.46, 0.45]]);
    kurve(laut, 'soll', [[m3 - 0.36, 0.45], [m3 - 0.08, 0.81], [m3 + 0.26, 0.18], [m3 + 0.46, 0.45]]);
    // getrennt: hoch und leise, dann tief und laut
    kurve(hoch, 'soll', [[m4 - 0.36, 0.45], [m4 - 0.08, 0.88], [m4 + 0.24, 0.15], [m4 + 0.46, 0.45]]);
    kurve(laut, 'soll', [[m4 - 0.36, 0.45], [m4 - 0.08, 0.15], [m4 + 0.24, 0.88], [m4 + 0.46, 0.45]]);

    // das Pult neigt sich zu dem Teller, um den es geht, und der hebt sich von der Platte
    kurve(geraet, 'rotationY', [[m1 + 0.3, 20], [m2 - 0.1, -20], [m2 + 0.3, -20], [m3 - 0.2, 0]]);
    kurve(geraet, 'rotationX', [[m2 + 0.3, 10], [m3 - 0.2, 30], [m3 + 0.3, 30], [m4 - 0.1, 14], [m4 + 0.3, 14], [flachAb, 0]]);
    kurve(laut.platte, 'z', [[m1 + 0.3, 48], [m1 + 0.6, AUF]]);
    kurve(hoch.platte, 'z', [[m2 - 0.4, AUF], [m2 - 0.1, 48], [m2 + 0.3, 48], [m2 + 0.6, AUF]]);
    // gekoppelt heben sich beide gemeinsam, getrennt im Wechsel
    kurve([laut.platte, hoch.platte], 'z', [[m3 - 0.36, AUF], [m3 - 0.08, 56], [m3 + 0.26, 12], [m3 + 0.46, AUF]]);
    kurve(hoch.platte, 'z', [[m4 - 0.36, AUF], [m4 - 0.08, 56], [m4 + 0.24, AUF]]);
    kurve(laut.platte, 'z', [[m4 - 0.08, AUF], [m4 + 0.24, 56], [m4 + 0.6, AUF]]);

    // Teller und Welle laufen mit dem Scrollen, nicht von selbst
    const dreh = ende - 0.4;
    kurve(scrollen, 'welle', [[m1 - 0.5, 0], [m1 - 0.3, 1], [m4 + 0.4, 1], [m4 + 0.6, 0]]);
    tl.fromTo(laut, { schub: 0 }, { schub: 900, duration: dreh, ease: 'none' }, 0)
      .fromTo(hoch, { schub: 0 }, { schub: 1260, duration: dreh, ease: 'none' }, 0)
      .fromTo(scrollen, { phase: 0 }, { phase: 5, duration: dreh, ease: 'none' }, 0)
      .set({}, {}, ende);

    return () => {
      gefuehrt = false;
      geraet.classList.remove('is-raum');
      schrittNr = -2;
      pult!.classList.remove('is-gefuehrt');
      schritte.forEach((el) => el.classList.remove('is-aktiv'));
      Object.assign(scrollen, { welle: 0, phase: 0 });
      for (const d of [laut, hoch]) Object.assign(d, { soll: 0.45, schub: 0 });
      technik = true;
      blass();
      sagen(t.anfang);
      fertig();
    };
  }

  if (motionOk()) {
    const mm = gsap.matchMedia();
    mm.add(BREIT, fuehren);
    mm.add(`not all and ${BREIT}`, () => {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: geraet.parentElement, start: 'top bottom', end: 'center 62%', scrub: 0.4 },
        onUpdate: () => { geraet.classList.toggle('is-raum', tl.progress() < 1); },
      });
      geraet.classList.add('is-raum');
      aufrichten(tl, 0, 1);
      return () => geraet.classList.remove('is-raum');
    });
  }

  new IntersectionObserver(([e]) => {
    clearTimeout(timer);
    if (!e.isIntersecting) return still();
    if (e.intersectionRatio < 0.5 || gefuehrt || beruehrt || vorfuehrung !== null || !motionOk()) return;
    timer = window.setTimeout(() => {
      if (gefuehrt || beruehrt || document.hidden) return;
      beruehrt = true; // nur einmal
      status.setAttribute('aria-live', 'off');
      vorfuehrung = 0;
      wecken();
    }, WARTEN);
  }, { threshold: [0, 0.5] }).observe(hoch.griff);
  document.addEventListener('visibilitychange', () => { if (document.hidden) still(); });

  zeichnen();
  abgleichen();
}
