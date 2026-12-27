/**
 * Verhalten des Ansatzmodells nach Kettschau (src/components/sections/Ansatzmodell.astro).
 *
 * - Bilder: erst laden, wenn das Modell in die Nähe kommt; Nullpunkt zuerst, dann nach außen, damit man sofort ziehen
 *   kann (fehlt ein Bild noch, zeigt die Leinwand das nächste geladene). Die Bilder des Übergangs erst, wenn man den
 *   Reiter öffnet.
 * - Tonhöhe → Bild: unter dem Nullpunkt linear bis Bild 0, darüber bis zum letzten Bild. Der Unterkiefer (Zahn-Ebenen
 *   unten) wird unter dem Nullpunkt mit verschoben, wie gemessen.
 * - Bewegung (bewegung.ts): Das Bild gleitet zum neuen Ton (weich, etwa eine Viertelsekunde), der Luftstrom fließt,
 *   solange ein Ton klingt oder sich das Bild bewegt, und noch kurz danach – nichts läuft von selbst in Schleife.
 *   Bei „Bewegung reduzieren“ springt das Bild, der Luftstrom steht. Der Übergang läuft nur, wenn man ihn abspielt.
 * - Ton (Web Audio, nur nach einem Klick): synthetischer, hornähnlicher Platzhalter der klingenden Tonhöhe
 *   (F-Horn: eine Quinte tiefer als notiert). „Ton“ spielt jeden neuen Ton kurz an, „Ton halten“ (oder Leertaste
 *   auf dem Regler) hält ihn.
 */
import daten from '../lib/ansatzmodell-daten.json';
import { motionOk } from './bewegung';
import { rufeHorni } from './horni-ruf';

type Texte = Record<'nullpunkt' | 'halbton' | 'halbtoene' | 'klingend' | 'am_nullpunkt' | 'unter' | 'ueber' | 'abspielen' | 'pause' | 'nochmal', string>;
type Modus = 'tonhoehe' | 'uebergang';
type Punkt = number[];

const TIEFSTER = 41; // notiert F2 (MIDI)
const NP = daten.nullpunktBild;
const LETZTES = daten.bilder.tonhoehe - 1;
const UE_LETZTES = daten.bilder.uebergang - 1;
const MAX = daten.tonumfang;
const NULLPUNKT = daten.nullpunkt;
const PFEIL = 41; // Länge des Pfeils oben (px im Raum 1920 × 1080)

/* ---------- Notennamen ---------- */
const NAMEN_EN = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const NAMEN_DE = ['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H']; // B = B♭, H = B
const HOCH = ['⁰', '¹', '²', '³', '⁴', '⁵'];
export function notenname(midi: number, lang: string): string {
  const stufe = midi % 12;
  const oktave = Math.floor(midi / 12) - 1;
  if (lang !== 'de') return NAMEN_EN[stufe] + oktave;
  const n = NAMEN_DE[stufe];
  if (oktave <= 1) return `Kontra-${n}`;
  if (oktave === 2) return `großes ${n}`;
  if (oktave === 3) return `kleines ${n.toLowerCase()}`;
  return n.toLowerCase() + HOCH[oktave - 3];
}

/** Tonhöhe (Halbtöne über dem tiefsten Ton) → Bildnummer, mit Bruchteil */
export const bildFuer = (p: number) => (p <= NULLPUNKT ? (p / NULLPUNKT) * NP : NP + ((p - NULLPUNKT) / (MAX - NULLPUNKT)) * (LETZTES - NP));
const tonFuer = (f: number) => (f <= NP ? (f / NP) * NULLPUNKT : NULLPUNKT + ((f - NP) / (LETZTES - NP)) * (MAX - NULLPUNKT));

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ---------- Ton ---------- */
class Klang {
  private ctx: AudioContext | null = null;
  private ziel: AudioNode | null = null;
  private stimme: { beginn: number; aus: (zeit: number, abklingen?: number) => void } | null = null;
  stimmton = 440;

  private bereit(): AudioContext {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      const gain = this.ctx.createGain();
      gain.gain.value = 0.8;
      const komp = this.ctx.createDynamicsCompressor();
      gain.connect(komp).connect(this.ctx.destination);
      this.ziel = gain;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  /** klingende Frequenz: notiert TIEFSTER + p, F-Horn klingt eine Quinte tiefer */
  frequenz(p: number): number {
    return this.stimmton * 2 ** ((TIEFSTER + p - 7 - 69) / 12);
  }

  spielen(p: number, dauer = 0): void {
    const ctx = this.bereit();
    this.stille(0.05);
    const f0 = this.frequenz(p);
    const t0 = ctx.currentTime + 0.005;
    const n = Math.max(6, Math.min(30, Math.floor(9000 / f0)));
    const real = new Float32Array(n + 1);
    const imag = new Float32Array(n + 1);
    for (let k = 1; k <= n; k++) {
      const f = k * f0;
      let a = k ** -0.9 / Math.sqrt(1 + (f / 1700) ** 4); // weich abfallend, blechähnlich
      a *= 1 + 0.8 * Math.exp(-(((f - 450) / 230) ** 2)); // leichte Körperresonanz
      imag[k] = a;
    }
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(ctx.createPeriodicWave(real, imag));
    osc.frequency.value = f0;
    const tp = ctx.createBiquadFilter();
    tp.type = 'lowpass';
    tp.Q.value = 0.7;
    const hell = Math.min(4200, Math.max(1100, f0 * 9));
    tp.frequency.setValueAtTime(hell * 0.45, t0);
    tp.frequency.linearRampToValueAtTime(hell, t0 + 0.14); // Helligkeit blüht im Einschwingen auf
    const ein = ctx.createGain();
    const aus = ctx.createGain();
    const pegel = 0.34 * Math.min(2.2, (250 / f0) ** 0.35); // tiefe Töne brauchen mehr Pegel
    ein.gain.setValueAtTime(0, t0);
    ein.gain.linearRampToValueAtTime(pegel, t0 + 0.07);
    osc.connect(tp).connect(ein).connect(aus).connect(this.ziel!);
    osc.start(t0);
    this.stimme = {
      beginn: t0,
      aus: (zeit, abklingen = 0.28) => {
        aus.gain.setTargetAtTime(0, zeit, abklingen / 4);
        try {
          osc.stop(zeit + abklingen * 1.8 + 0.05);
        } catch {
          /* schon gestoppt */
        }
      },
    };
    if (dauer) this.stimme.aus(ctx.currentTime + dauer, 0.3);
  }

  loslassen(): void {
    if (!this.ctx || !this.stimme) return;
    this.stimme.aus(Math.max(this.ctx.currentTime, this.stimme.beginn + 0.12), 0.3);
    this.stimme = null;
  }

  stille(abklingen = 0.08): void {
    if (!this.ctx || !this.stimme) return;
    this.stimme.aus(this.ctx.currentTime, abklingen);
    this.stimme = null;
  }
}

/* ---------- Modell ---------- */
export function initAnsatzmodell(): void {
  const el = document.querySelector<HTMLElement>('[data-ansatzmodell]');
  if (!el) return;
  const $ = <T extends Element = HTMLElement>(s: string) => el.querySelector<T>(s)!;
  const lang = el.dataset.lang ?? 'de';
  const t = JSON.parse(el.dataset.texte ?? '{}') as Texte;
  const basis = el.dataset.basis ?? '/';
  const endung = daten.bilder.endung;
  const nr = (i: number) => String(i).padStart(3, '0');
  const bewegung = motionOk();

  const leinwand = $<HTMLCanvasElement>('[data-am-leinwand]');
  const ctx = leinwand.getContext('2d');
  if (!ctx) return;
  const ebene = (name: string) => $<HTMLImageElement>(`[data-am-ebene="${name}"]`);
  const oben = { fuellung: ebene('zaehne-oben-fuellung'), kontur: ebene('zaehne-oben-kontur') };
  const unten = { fuellung: ebene('zaehne-unten-fuellung'), kontur: ebene('zaehne-unten-kontur') };
  const lippen = ebene('lippen');
  const luft = $<SVGSVGElement>('[data-am-luft]');
  const luftPfad = $<SVGPathElement>('[data-am-luft-pfad]');
  const pfeilOben = $<SVGPolygonElement>('[data-am-pfeil-oben]');
  const pfeilUnten = $<SVGPolygonElement>('[data-am-pfeil-unten]');
  const laden = $('[data-am-laden]');
  const balken = $('[data-am-balken]');
  const regler = $<HTMLInputElement>('[data-am-tonhoehe]');
  const zaehneRegler = $<HTMLInputElement>('[data-am-zaehne]');
  const lippenRegler = $<HTMLInputElement>('[data-am-lippen]');
  const luftAn = $<HTMLInputElement>('[data-am-luft-an]');
  const tonAn = $<HTMLInputElement>('[data-am-ton]');
  const halten = $<HTMLButtonElement>('[data-am-halten]');
  const ueRegler = $<HTMLInputElement>('[data-am-uebergang]');
  const abspielen = $<HTMLButtonElement>('[data-am-abspielen]');
  const klang = new Klang();

  /* Ebenen und Bedienung erst jetzt zeigen: ohne Skript bleibt nur das Bild des Nullpunkts */
  for (const [name, datei] of Object.entries(daten.bilder.ebenen)) {
    const img = ebene(name);
    img.src = `${basis}${datei}`;
    img.hidden = false;
  }
  $('[data-am-ohne-skript]').hidden = true;
  $('[data-am-reiter]').hidden = false;
  $('[data-am-teil="tonhoehe"]').hidden = false;
  pfeilUnten.setAttribute('points', daten.pfeilUnten.map((p) => p.join(',')).join(' '));
  $('[data-am-tiefster]').textContent = `${notenname(TIEFSTER, lang)} / ${notenname(TIEFSTER - 7, lang)}`;
  $('[data-am-hoechster]').textContent = `${notenname(TIEFSTER + MAX, lang)} / ${notenname(TIEFSTER + MAX - 7, lang)}`;

  /* ---------- Zustand ---------- */
  let modus: Modus = 'tonhoehe';
  let ton = NULLPUNKT;
  let ziel = NP;
  let jetzt = NP;
  let uePos = 0;
  let ueLaeuft = false;
  let ueTempo = 0.5;
  let gehalten = false;
  let luftBis = 0; // Zeitpunkt (performance.now), bis zu dem der Luftstrom noch fließt
  let strich = 0;
  let gezeichnet: HTMLImageElement | null = null;

  /* ---------- Bilder laden ---------- */
  const folgen: Record<Modus, (HTMLImageElement | undefined)[]> = {
    tonhoehe: new Array(daten.bilder.tonhoehe),
    uebergang: new Array(daten.bilder.uebergang),
  };
  const gestartet: Record<Modus, boolean> = { tonhoehe: false, uebergang: false };

  function folgeLaden(m: Modus): void {
    if (gestartet[m]) return;
    gestartet[m] = true;
    const liste = folgen[m];
    const mitte = m === 'tonhoehe' ? NP : 0;
    const reihe = [...liste.keys()].sort((a, b) => Math.abs(a - mitte) - Math.abs(b - mitte));
    const name = m === 'tonhoehe' ? 'tonhoehe' : 'uebergang';
    let fertig = 0;
    let naechstes = 0;
    laden.hidden = false;
    const weiter = () => {
      if (naechstes >= reihe.length) return;
      const i = reihe[naechstes++];
      const img = new Image();
      img.decoding = 'async';
      const ende = () => {
        fertig++;
        balken.style.transform = `scaleX(${fertig / reihe.length})`;
        if (fertig === reihe.length) laden.hidden = true;
        if (m === modus) zeichnen(true);
        weiter();
      };
      img.onload = ende;
      img.onerror = ende;
      liste[i] = img;
      img.src = `${basis}${name}-${nr(i)}.${endung}`;
    };
    for (let k = 0; k < 6; k++) weiter();
  }

  function naechstesBild(liste: (HTMLImageElement | undefined)[], i: number): HTMLImageElement | null {
    for (let d = 0; d < liste.length; d++) {
      for (const j of [i - d, i + d]) {
        const img = liste[j];
        if (img && img.complete && img.naturalWidth) return img;
      }
    }
    return null;
  }

  /* ---------- Zeichnen ---------- */
  function unterkiefer(dy: number): void {
    const verschiebung = `translateY(${((dy / 1080) * 100).toFixed(4)}%)`;
    unten.fuellung.style.transform = verschiebung;
    unten.kontur.style.transform = verschiebung;
  }

  function luftstrom(f: number): void {
    const posen = [daten.luft.tief, daten.luft.nullpunkt, daten.luft.hoch];
    const spitzen = [daten.pfeilOben.tief, daten.pfeilOben.nullpunkt, daten.pfeilOben.hoch];
    const [a, b, u] = f <= NP ? [0, 1, f / NP] : [1, 2, (f - NP) / (LETZTES - NP)];
    const pa: Punkt[] = posen[a];
    const pb: Punkt[] = posen[b];
    let d = '';
    for (let i = 0; i < pa.length; i++) d += `${i ? 'L' : 'M'}${lerp(pa[i][0], pb[i][0], u).toFixed(1)},${lerp(pa[i][1], pb[i][1], u).toFixed(1)}`;
    luftPfad.setAttribute('d', d);
    const x = lerp(spitzen[a][0], spitzen[b][0], u);
    const y = lerp(spitzen[a][1], spitzen[b][1], u);
    pfeilOben.setAttribute('points', `${x},${y} ${x + PFEIL},${y - PFEIL / 2} ${x + PFEIL},${y + PFEIL / 2}`);
  }

  function zeichnen(neu = false): void {
    const liste = folgen[modus];
    const i = Math.round(modus === 'tonhoehe' ? jetzt : uePos);
    const img = naechstesBild(liste, i);
    if (img && (neu || img !== gezeichnet)) {
      ctx!.drawImage(img, 0, 0, leinwand.width, leinwand.height);
      gezeichnet = img;
    } else if (!img && modus === 'uebergang') {
      ctx!.clearRect(0, 0, leinwand.width, leinwand.height); // noch nichts geladen: darunter steht das Grundbild
      gezeichnet = null;
    }
    if (modus === 'tonhoehe') {
      unterkiefer(jetzt < NP ? (daten.kieferTonhoehe * (NP - jetzt)) / NP : 0);
      luftstrom(jetzt);
    } else {
      unterkiefer((daten.kieferUebergang * (UE_LETZTES - uePos)) / UE_LETZTES);
      ueRegler.value = String(uePos);
      $('[data-am-bildnummer]').textContent = `${Math.round(uePos)} / ${UE_LETZTES}`;
    }
  }

  function ebenenSetzen(): void {
    const z = +zaehneRegler.value;
    const l = +lippenRegler.value;
    $('[data-am-wert="zaehne"]').textContent = `${z} %`;
    $('[data-am-wert="lippen"]').textContent = `${l} %`;
    const haupt = modus === 'tonhoehe';
    oben.fuellung.style.opacity = unten.fuellung.style.opacity = String(haupt ? z / 100 : 0);
    lippen.style.opacity = String(haupt ? l / 100 : 0);
    luft.style.display = haupt && luftAn.checked ? '' : 'none';
  }

  function standSchreiben(): void {
    const notiert = TIEFSTER + ton;
    const abstand = ton - NULLPUNKT;
    $('[data-am-notiert]').textContent = notenname(notiert, lang);
    $('[data-am-klingend]').textContent = notenname(notiert - 7, lang);
    $('[data-am-abstand]').textContent =
      abstand === 0 ? t.nullpunkt : `${abstand > 0 ? '+' : '−'}${Math.abs(abstand)} ${Math.abs(abstand) === 1 ? t.halbton : t.halbtoene}`;
    regler.value = String(ton);
    regler.setAttribute('aria-valuetext', `${notenname(notiert, lang)}, ${t.klingend} ${notenname(notiert - 7, lang)}`);
    // Beschreibung nach dem Ziel, nicht nach jedem Zwischenbild (aria-live soll nicht plappern)
    const s =
      ziel === NP
        ? t.am_nullpunkt
        : ziel < NP
          ? t.unter.replace('{p}', String(Math.round(((NP - ziel) / NP) * 100)))
          : t.ueber.replace('{p}', String(Math.round(((ziel - NP) / (LETZTES - NP)) * 100)));
    $('[data-am-stand]').textContent = s;
  }

  function knopfAbspielen(): void {
    const text = ueLaeuft ? t.pause : uePos >= UE_LETZTES ? t.nochmal : t.abspielen;
    abspielen.querySelector('span')!.textContent = text;
  }

  /* ---------- Bewegung (läuft nur, solange sich etwas ändert) ---------- */
  let schleife = 0;
  let zuletzt = 0;
  const fliesst = (now: number) => bewegung && modus === 'tonhoehe' && luftAn.checked && (gehalten || now < luftBis);

  function schritt(now: number): void {
    const dt = Math.min(0.1, (now - zuletzt) / 1000);
    zuletzt = now;
    let weiter = false;
    if (modus === 'tonhoehe') {
      const diff = ziel - jetzt;
      if (Math.abs(diff) > 0.02) {
        jetzt += diff * (1 - Math.exp(-dt * 9));
        if (Math.abs(ziel - jetzt) < 0.05) jetzt = ziel;
        zeichnen();
        weiter = true;
      }
      if (fliesst(now)) {
        const tempo = lerp(daten.luftTempo[0], daten.luftTempo[1], tonFuer(jetzt) / MAX); // höhere Töne fließen schneller
        strich += dt * tempo;
        luftPfad.setAttribute('stroke-dashoffset', (-strich).toFixed(1));
        weiter = true;
      }
    } else if (ueLaeuft) {
      uePos = Math.min(UE_LETZTES, uePos + dt * daten.uebergangBildrate * ueTempo);
      if (uePos >= UE_LETZTES) {
        ueLaeuft = false;
        knopfAbspielen();
      }
      zeichnen();
      weiter = ueLaeuft;
    }
    schleife = weiter ? requestAnimationFrame(schritt) : 0;
  }

  function anstossen(): void {
    if (schleife) return;
    zuletzt = performance.now();
    schleife = requestAnimationFrame(schritt);
  }

  /* ---------- Bedienung ---------- */
  function tonSetzen(p: number): void {
    if (p > ton) rufeHorni('hoeher');
    ton = Math.max(0, Math.min(MAX, Math.round(p)));
    ziel = bildFuer(ton);
    if (!bewegung) {
      jetzt = ziel;
      zeichnen();
    }
    standSchreiben();
    luftBis = performance.now() + 1400;
    if (gehalten) klang.spielen(ton);
    else if (tonAn.checked) klang.spielen(ton, 1.2);
    anstossen();
  }

  function haltenStart(): void {
    if (gehalten || modus !== 'tonhoehe') return;
    gehalten = true;
    halten.setAttribute('aria-pressed', 'true');
    klang.spielen(ton);
    anstossen();
  }
  function haltenEnde(): void {
    if (!gehalten) return;
    gehalten = false;
    halten.setAttribute('aria-pressed', 'false');
    klang.loslassen();
    luftBis = performance.now() + 600;
    anstossen();
  }

  function modusSetzen(m: Modus, fokus = false): void {
    if (m === modus) return;
    modus = m;
    haltenEnde();
    klang.stille();
    ueLaeuft = false;
    knopfAbspielen();
    for (const knopf of el!.querySelectorAll<HTMLButtonElement>('[data-am-modus]')) {
      const an = knopf.dataset.amModus === m;
      knopf.setAttribute('aria-selected', String(an));
      knopf.tabIndex = an ? 0 : -1;
      if (an && fokus) knopf.focus();
    }
    for (const teil of el!.querySelectorAll<HTMLElement>('[data-am-teil]')) teil.hidden = teil.dataset.amTeil !== m;
    if (m === 'uebergang') folgeLaden('uebergang');
    laden.hidden = folgen[m].every((img) => img && img.complete);
    ebenenSetzen();
    zeichnen(true);
  }

  regler.addEventListener('input', () => tonSetzen(+regler.value));
  for (const knopf of el.querySelectorAll<HTMLButtonElement>('[data-am-schritt]')) {
    knopf.addEventListener('click', () => tonSetzen(ton + Number(knopf.dataset.amSchritt)));
  }
  $('[data-am-nullpunkt]').addEventListener('click', () => tonSetzen(NULLPUNKT));
  zaehneRegler.addEventListener('input', ebenenSetzen);
  lippenRegler.addEventListener('input', ebenenSetzen);
  luftAn.addEventListener('change', () => {
    ebenenSetzen();
    anstossen();
  });
  $<HTMLSelectElement>('[data-am-stimmung]').addEventListener('change', (e) => {
    klang.stimmton = +(e.target as HTMLSelectElement).value;
  });

  // Ton halten: Zeiger oder Leertaste/Enter auf dem Knopf, Leertaste auf dem Regler
  halten.setAttribute('aria-pressed', 'false');
  halten.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    halten.setPointerCapture?.(e.pointerId);
    haltenStart();
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) halten.addEventListener(ev, haltenEnde);
  const tasteHalten = (e: KeyboardEvent) => {
    if ((e.code === 'Space' || (e.currentTarget === halten && e.key === 'Enter')) && !e.repeat) {
      e.preventDefault();
      haltenStart();
    }
  };
  const tasteLos = (e: KeyboardEvent) => {
    if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      haltenEnde();
    }
  };
  for (const bedienung of [halten, regler] as HTMLElement[]) {
    bedienung.addEventListener('keydown', tasteHalten);
    bedienung.addEventListener('keyup', tasteLos);
    bedienung.addEventListener('blur', haltenEnde);
  }

  // Reiter: Klick oder Pfeiltasten
  const reiter = [...el.querySelectorAll<HTMLButtonElement>('[data-am-modus]')];
  for (const knopf of reiter) {
    knopf.addEventListener('click', () => modusSetzen(knopf.dataset.amModus as Modus));
    knopf.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const i = reiter.indexOf(knopf);
      const n = reiter[(i + (e.key === 'ArrowRight' ? 1 : -1) + reiter.length) % reiter.length];
      modusSetzen(n.dataset.amModus as Modus, true);
    });
  }

  // Übergang
  ueRegler.addEventListener('input', () => {
    uePos = +ueRegler.value;
    ueLaeuft = false;
    knopfAbspielen();
    zeichnen();
  });
  abspielen.addEventListener('click', () => {
    if (!ueLaeuft && uePos >= UE_LETZTES) uePos = 0;
    ueLaeuft = !ueLaeuft;
    knopfAbspielen();
    if (ueLaeuft) anstossen();
  });
  $<HTMLSelectElement>('[data-am-tempo]').addEventListener('change', (e) => {
    ueTempo = +(e.target as HTMLSelectElement).value;
  });

  // Wer die Seite verlässt oder wegscrollt, hört nichts mehr
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      haltenEnde();
      klang.stille();
    }
  });

  /* ---------- Start ---------- */
  standSchreiben();
  ebenenSetzen();
  zeichnen(true);
  knopfAbspielen();
  const beobachter = new IntersectionObserver(
    (eintraege) => {
      if (!eintraege.some((e) => e.isIntersecting)) return;
      beobachter.disconnect();
      folgeLaden('tonhoehe');
    },
    { rootMargin: '800px 0px' },
  );
  beobachter.observe(el);
}
