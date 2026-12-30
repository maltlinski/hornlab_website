/**
 * „So sicher wie die Gravitation“ auf der Startseite (Gravitation.astro).
 *
 * - Einmal, sobald die Szene im Bild ist: Horni neigt sich, der Schlüssel rutscht vom Mundstück und fällt, im
 *   Querschnitt hebt sich die Zunge. Beim Aufschlag schwingen der Boden kurz und der Ton, danach spielt Horni.
 * - „Noch einmal“ hängt den Schlüssel wieder an und spielt das Ganze erneut ab.
 * - Den Schlüssel kann man jederzeit greifen (Maus oder Finger): Eine Hand hält ihn, er pendelt; losgelassen fällt er
 *   mit dem Schwung der Hand. Der Satz darunter zählt mit.
 * - Solange die Szene zu sehen ist, macht der Horni unten rechts Pause (data-horni-weg an <html>).
 * - „Bewegung reduzieren“ und Website-Editor: Es bleibt beim Endzustand aus dem HTML. Hat jemand Hornis Schalter
 *   „Bewegt sich von selbst“ ausgestellt, läuft es nur auf Knopfdruck.
 *
 * Aufbau: ein Zustand (`was`), Zielwerte für Neigung, Blick, Zunge, Klang und Hand, und ein Bild-Takt, der alles
 * dorthin zieht und aufhört, sobald nichts mehr passiert. So lässt sich jeder Ablauf mittendrin unterbrechen.
 */
import { Koerper, SCHRITT, type Flaeche } from '../lib/fallen';
import { RADIUS, SCHWERPUNKT, fingerPfad, tonPfad, umriss, zungenPfad, type Finger } from '../lib/schluessel';
import { motionOk } from './bewegung';
import { HORNI_SCHALTER } from '../lib/horni';

/** Maße im viewBox der Bühne (640 × 600) */
const BREITE = 640;
const BODEN = 566;
const GROESSE = 0.7;
const HAND = 0.78;
const HORNI = { x: 150, y: 62, groesse: 0.92, fuss: [172, 320] } as const;
/** Fallbeschleunigung: aus Hornis Höhe etwa 0,8 s bis zum Boden */
const G = 1500;
const FLAECHEN: Flaeche[] = [[0, -1, -(BODEN - 2)], [1, 0, 12], [-1, 0, -(BREITE - 12)]];
/** Griff bis Schwerpunkt; er hängt innen am Ring */
const ARM = (SCHWERPUNKT + 6) * GROESSE;
/** Ablauf in Sekunden: hinschauen, neigen, abrutschen */
const HINSCHAUEN = 0.9;
const NEIGEN = 1.4;
const RUTSCHEN = 2.0;
const AB = 2.3;
/** so lange schwingt der Ton, dann steht die Welle still */
const TON = 4;
const SCHWUNG = 1300;

const grenze = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const weich = (x: number) => { const t = grenze(x); return t * t * (3 - 2 * t); };
const mische = (a: number, b: number, t: number) => a + (b - a) * t;

type Was = 'haengt' | 'faellt' | 'liegt' | 'gefuehrt' | 'zurueck';

export function initGravitation(): void {
  const el = document.querySelector<HTMLElement>('[data-grav]');
  if (!el) return;
  const texte = JSON.parse(el.dataset.texte ?? '{}') as Record<'anfang' | 'gefallen', string>;
  const q = <T extends Element = SVGElement>(s: string) => el.querySelector<T>(s)!;
  const alle = (s: string) => [...el.querySelectorAll<SVGElement>(s)];
  const buehne = q<SVGSVGElement>('[data-grav-buehne]');
  const imBild = (tun: (da: boolean) => void) => new IntersectionObserver(([e]) => {
    document.documentElement.toggleAttribute('data-horni-weg', e.isIntersecting);
    tun(e.isIntersecting);
  }, { threshold: 0.6 }).observe(buehne);
  if (!motionOk()) return imBild(() => {});
  const teile = {
    boden: q('[data-grav-boden]'), horni: q('[data-grav-horni]'), gesicht: q('[data-grav-gesicht]'), augen: alle('[data-grav-auge]'),
    klang: alle('[data-grav-klang]'), hand: alle('[data-grav-hand]'), finger: alle('[data-grav-finger]'),
    schluessel: q('[data-grav-schluessel]'), griff: q('[data-grav-griff]'),
    zunge: q('[data-grav-zunge]'), luft: q('[data-grav-luft]'), ton: q('[data-grav-ton]'),
  };
  const status = q<HTMLElement>('[data-grav-status]');
  const k = new Koerper(umriss(GROESSE), RADIUS * GROESSE);

  let was: Was = 'haengt';
  /** Sekunden im jetzigen Zustand, seit dem Aufschlag, seit dem Liegenbleiben */
  let seit = 0;
  let schlag = Infinity;
  let gefallen = 0;
  /** hat ihn schon jemand selbst gegriffen? Dann braucht es den Hinweis nicht mehr; kommt er gerade aus der Hand? */
  let gegriffen = false;
  let ausHand = false;
  let laeuft = false;
  let bild = 0;
  let zuletzt = 0;
  let rest = 0;
  let zeit = 0;
  /** gezeigte Werte; die Ziele setzt ziele() */
  const ist = { neigung: 0, bx: 0, by: 0, zunge: 0, luft: 0, klang: 0, offen: 0, hand: 0, hub: 0 };
  const soll = { ...ist };
  let rutsch = 0;
  let lage = 0;
  let blinzeln = Infinity;
  /** Griff, Ziel der Hand, Pendel */
  const griff = { x: 0, y: 0, vx: 0, vy: 0 };
  const ziel = { x: 0, y: 0 };
  const pendel = { winkel: 0, dreh: 0 };
  let start = { x: 0, y: 0, winkel: 0 };

  const wechseln = (neu: Was) => { was = neu; seit = 0; };
  const sagen = (text: string) => { if (status.textContent !== text) status.textContent = text; };

  /** Punkt auf Hornis Mundstück im viewBox: 0 = hängt, 1 = am Ende, gleich fällt er */
  const mundstueck = (r: number) => {
    const a = (ist.neigung * Math.PI) / 180;
    const [fx, fy] = HORNI.fuss;
    const [px, py] = [62 - 22 * r - fx, 85 + 9.5 * r - fy];
    return {
      x: HORNI.x + HORNI.groesse * (fx + Math.cos(a) * px - Math.sin(a) * py),
      y: HORNI.y + ist.hub + HORNI.groesse * (fy + Math.sin(a) * px + Math.cos(a) * py) - 11,
    };
  };
  const haengen = (winkel: number) => {
    k.winkel = winkel;
    k.x = griff.x - Math.sin(winkel) * ARM;
    k.y = griff.y + Math.cos(winkel) * ARM;
  };

  function loslassen(vx: number, vy: number, dreh: number) {
    ausHand = was === 'gefuehrt';
    k.loslassen(vx, vy, dreh);
    schlag = Infinity;
    rest = 0;
    wechseln('faellt');
  }
  function aufgeschlagen() {
    if (schlag !== Infinity) return;
    schlag = 0;
    gefallen++;
    sagen(`${texte.gefallen.replaceAll('{n}', String(gefallen))}${gegriffen ? '' : ` ${texte.anfang}`}`);
  }

  /** ein Takt: Zustand weiterrechnen */
  function schritt(dt: number) {
    seit += dt;
    zeit += dt;
    schlag += dt;
    if (was === 'haengt') {
      rutsch = grenze((seit - RUTSCHEN) / (AB - RUTSCHEN)) ** 2;
      Object.assign(griff, mundstueck(rutsch));
      haengen(0.07 * Math.sin(seit * 3.8) * Math.min(1, seit * 2));
      if (seit >= AB) loslassen(-25, 20, -0.5 * Math.random());
    } else if (was === 'faellt') {
      rest += dt;
      while (rest > 0 && was === 'faellt') {
        rest -= SCHRITT;
        if (k.schritt(G, FLAECHEN, (tempo) => { if (tempo > G * 0.04 && k.y > BODEN - 200) aufgeschlagen(); })) { aufgeschlagen(); wechseln('liegt'); }
      }
    } else if (was === 'gefuehrt') {
      const t = 1 - Math.exp(-dt * 18);
      const [nx, ny] = [mische(griff.x, ziel.x, t), mische(griff.y, ziel.y, t)];
      const [vx, vy] = [(nx - griff.x) / dt, (ny - griff.y) / dt];
      const zug = grenze((vx - griff.vx) / dt, -9000, 9000);
      Object.assign(griff, { x: nx, y: ny, vx, vy });
      const l = ARM * 1.4;
      pendel.dreh += ((-G / l) * Math.sin(pendel.winkel) + (zug * Math.cos(pendel.winkel)) / l) * dt;
      pendel.dreh *= 1 - Math.min(1, 3.2 * dt);
      pendel.winkel = grenze(pendel.winkel + pendel.dreh * dt, -1.5, 1.5);
      haengen(pendel.winkel);
    } else if (was === 'zurueck') {
      const t = weich(seit / 0.6);
      Object.assign(griff, mundstueck(0));
      k.x = mische(start.x, griff.x, t);
      k.y = mische(start.y, griff.y + ARM, t);
      k.winkel = mische(start.winkel, 0, t);
      if (seit >= 0.6) { rutsch = 0; wechseln('haengt'); }
    }
  }

  /** wohin Neigung, Blick, Zunge, Klang und Hand wollen */
  function ziele() {
    const unterwegs = was === 'faellt' || was === 'gefuehrt' || was === 'zurueck' || (was === 'haengt' && seit > HINSCHAUEN);
    // dem Schlüssel nachschauen; liegt er, wieder geradeaus
    const [dx, dy] = [k.x - (HORNI.x + 158), k.y - (HORNI.y + 200)];
    const weit = Math.hypot(dx, dy) || 1;
    const nachschauen = unterwegs || (was === 'liegt' && seit < 0.35);
    soll.bx = nachschauen ? (18 * dx) / weit : 0;
    soll.by = nachschauen ? (20 * dy) / weit : 0;
    const spielt = was === 'liegt' && seit > 0.7;
    soll.neigung = was === 'haengt' && seit > NEIGEN ? -20 : was === 'faellt' && seit < 0.5 ? ist.neigung : spielt ? 5 : 0;
    soll.klang = spielt ? 1 : 0;
    const dicht = was === 'faellt' || was === 'liegt';
    soll.zunge = dicht ? 1 : 0;
    soll.luft = dicht && ist.zunge > 0.6 ? 1 : 0;
    soll.offen = was === 'gefuehrt' ? 0 : 1;
    soll.hand = was === 'gefuehrt' || (was === 'faellt' && ausHand && seit < 0.35) ? 1 : 0;
    soll.hub = was === 'liegt' ? 0 : -9 * Math.sin(zeit * 1.7);
  }

  function zeichnen() {
    const { fuss: [fx, fy] } = HORNI;
    teile.horni.setAttribute('transform', `translate(${HORNI.x} ${(HORNI.y + ist.hub).toFixed(2)}) scale(${HORNI.groesse}) rotate(${ist.neigung.toFixed(2)} ${fx} ${fy})`);
    teile.gesicht.setAttribute('transform', `translate(${ist.bx.toFixed(2)} ${ist.by.toFixed(2)})`);
    // einmal blinzeln, bevor er spielt
    const lid = was === 'liegt' && seit > 0.4 && seit < 0.6 ? Math.max(0.1, Math.abs(1 - (seit - 0.4) * 10)) : 1;
    if (lid !== blinzeln) for (const a of teile.augen) a.setAttribute('transform', `translate(0 ${(214 * (1 - lid)).toFixed(1)}) scale(1 ${lid.toFixed(2)})`);
    blinzeln = lid;
    teile.klang.forEach((b, i) => { b.style.opacity = grenze(ist.klang * 3 - i).toFixed(2); });

    teile.schluessel.setAttribute('transform', `translate(${k.x.toFixed(1)} ${k.y.toFixed(1)}) rotate(${((k.winkel * 180) / Math.PI).toFixed(1)}) scale(${GROESSE}) translate(0 ${-SCHWERPUNKT})`);
    teile.griff.setAttribute('cx', k.x.toFixed(1));
    teile.griff.setAttribute('cy', k.y.toFixed(1));

    for (const h of teile.hand) {
      h.style.visibility = ist.hand > 0.01 ? 'visible' : 'hidden';
      h.style.opacity = ist.hand.toFixed(2);
      // sie zieht sich nach dem Loslassen nach rechts oben zurück
      const weg = was === 'gefuehrt' ? 0 : (1 - ist.hand) * 60;
      h.setAttribute('transform', `translate(${(griff.x + weg).toFixed(1)} ${(griff.y - weg).toFixed(1)}) scale(${HAND})`);
    }
    if (ist.hand > 0.01) for (const f of teile.finger) f.setAttribute('d', fingerPfad(f.dataset.gravFinger as Finger, ist.offen));

    // Boden: nimmt den Schlag auf und kommt zur Ruhe
    const beben = schlag < 1.6 ? 8 * Math.exp(-schlag * 3.4) * Math.cos(schlag * 34) : 0;
    teile.boden.setAttribute('d', Math.abs(beben) < 0.05 ? `M8 ${BODEN}H632` : `M${Array.from({ length: 53 }, (_, i) => `${8 + i * 12} ${(BODEN + beben * Math.sin((i / 52) * Math.PI * 6)).toFixed(1)}`).join('L')}`);

    teile.zunge.setAttribute('d', zungenPfad(ist.zunge));
    teile.luft.setAttribute('stroke-dasharray', `${(ist.luft * 100).toFixed(1)} 200`);
    teile.luft.style.opacity = ist.luft > 0.01 ? '1' : '0';
    teile.ton.setAttribute('d', tonPfad(schlag === Infinity ? 0 : 22 * Math.min(1, schlag * 4) * (was === 'gefuehrt' || was === 'zurueck' ? ist.zunge : 1), lage));
  }

  /** ist alles zur Ruhe gekommen? Dann hört der Takt auf */
  const fertig = () => was === 'liegt' && schlag > TON && (Object.keys(ist) as (keyof typeof ist)[]).every((n) => Math.abs(ist[n] - soll[n]) < 0.01);

  function takt(jetzt: number) {
    const dt = grenze((jetzt - zuletzt) / 1000, 0.001, 0.04);
    zuletzt = jetzt;
    schritt(dt);
    ziele();
    const zieh = (n: keyof typeof ist, tempo: number) => { ist[n] = mische(ist[n], soll[n], 1 - Math.exp(-dt * tempo)); };
    zieh('neigung', 5); zieh('bx', 9); zieh('by', 9); zieh('zunge', 7); zieh('luft', 9); zieh('klang', soll.klang ? 3 : 8);
    zieh('offen', 20); zieh('hand', soll.hand ? 16 : 9); zieh('hub', 5);
    // die Welle läuft und wird langsam ruhig
    if (schlag < TON) lage += dt * 12 * (1 - weich((schlag - TON / 2) / (TON / 2)));
    zeichnen();
    if (fertig()) { laeuft = false; return; }
    bild = requestAnimationFrame(takt);
  }
  const los = () => {
    if (laeuft) return;
    laeuft = true;
    zuletzt = performance.now();
    bild = requestAnimationFrame(takt);
  };

  /* ---------- Abspielen ---------- */
  function nochmal() {
    if (was === 'gefuehrt' || was === 'zurueck' || (was === 'haengt' && laeuft)) return;
    if (was !== 'haengt') {
      // kürzester Weg zurück in die Senkrechte
      start = { x: k.x, y: k.y, winkel: Math.atan2(Math.sin(k.winkel), Math.cos(k.winkel)) };
      schlag = Math.min(schlag, TON);
      wechseln('zurueck');
    }
    los();
  }
  q<HTMLButtonElement>('[data-grav-nochmal]').addEventListener('click', nochmal);

  /* ---------- Selbst loslassen ---------- */
  const ort = (e: PointerEvent) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(buehne.getScreenCTM()!.inverse());
    ziel.x = grenze(p.x, 30, BREITE - 30);
    ziel.y = grenze(p.y - 20, 20, BODEN - 190 * GROESSE);
  };
  teile.griff.addEventListener('pointerdown', (e) => {
    if (e.button || was === 'gefuehrt') return;
    e.preventDefault();
    teile.griff.setPointerCapture(e.pointerId);
    teile.griff.classList.add('ist-gehalten');
    ort(e);
    // die Hand greift den Ring dort, wo er gerade ist
    pendel.winkel = grenze(Math.atan2(Math.sin(k.winkel), Math.cos(k.winkel)), -1.5, 1.5);
    pendel.dreh = 0;
    gegriffen = true;
    Object.assign(griff, { x: k.x + Math.sin(pendel.winkel) * ARM, y: k.y - Math.cos(pendel.winkel) * ARM, vx: 0, vy: 0 });
    schlag = Math.min(schlag, TON);
    wechseln('gefuehrt');
    los();
  });
  teile.griff.addEventListener('pointermove', (e) => { if (was === 'gefuehrt') ort(e); });
  for (const typ of ['pointerup', 'pointercancel'] as const) {
    teile.griff.addEventListener(typ, () => {
      if (was !== 'gefuehrt') return;
      teile.griff.classList.remove('ist-gehalten');
      loslassen(grenze(griff.vx, -SCHWUNG, SCHWUNG), grenze(griff.vy, -SCHWUNG, SCHWUNG), pendel.dreh);
    });
  }

  /* ---------- Start ---------- */
  let vonSelbst = true;
  try { vonSelbst = localStorage.getItem(HORNI_SCHALTER) !== 'aus'; } catch { /* gesperrt: dann läuft es */ }
  if (vonSelbst) {
    ziele();
    Object.assign(ist, soll, { offen: 0, hand: 0, hub: 0 });
    Object.assign(griff, mundstueck(0));
    haengen(0);
  } else {
    // liegt schon da, wie im HTML
    Object.assign(k, { x: 107, y: 420 });
    k.loslassen(0, 0, -1.2);
    for (let i = 0; i < 5000 && !k.schritt(G, FLAECHEN); i++);
    was = 'liegt'; seit = 9; schlag = TON;
    ziele();
    Object.assign(ist, soll, { luft: 1, hub: 0 });
  }
  zeichnen();
  el.classList.add('ist-bereit');

  let gespielt = !vonSelbst;
  imBild((da) => { if (da && !gespielt) { gespielt = true; los(); } });
  addEventListener('pagehide', () => cancelAnimationFrame(bild));
}
