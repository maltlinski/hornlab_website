/**
 * Abschnitte und Karten der Seite verschieben und ausblenden (wie Absätze in einem Textprogramm).
 * Die Teile tragen data-block (src/components/Block.astro), ihre Reihenfolge steht in src/settings/aufbau.json.
 *
 * - Überfahren: oben rechts am Teil eine kleine Leiste mit Griff ⠿ (ziehen), Pfeilen und „Ausblenden“.
 * - Ziehen: eine Linie zeigt, wohin der Teil kommt; am Rand des Fensters scrollt die Seite mit.
 * - Klick in einen Teil wählt ihn aus (das Menüband oben bedient dann diesen Teil), Alt+Umschalt+Pfeil verschiebt.
 * - Ausgeblendetes steht als <template> im HTML; hier wird es ausgepackt und blass mit Hinweis gezeigt.
 */
import type { Zustand } from './zustand';
import type { Pfad } from '../../lib/bearbeiten';

export const AUFBAU = 'src/settings/aufbau.json';

export interface Auswahl {
  name: string;
  art: 'Abschnitt' | 'Karte';
  quer: boolean;
  erster: boolean;
  letzter: boolean;
  aus: boolean;
}

export interface Bloecke {
  verschieben: (richtung: -1 | 1) => void;
  umschalten: () => void;
  aufraeumen: () => void;
}

/** Ausgeblendete Teile (template[data-block-aus]) auspacken – vor dem Suchen der Texte */
export function auspacken(doc: Document) {
  for (const t of doc.querySelectorAll<HTMLTemplateElement>('template[data-block-aus]')) {
    const el = t.content.firstElementChild?.cloneNode(true) as HTMLElement | undefined;
    if (el) t.replaceWith(el);
    else t.remove();
  }
}

const STIL = `
  [data-block] { scroll-margin-top: 96px; }
  html[data-be-markieren] [data-block-liste='abschnitte']:hover { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--brass) 70%, transparent); }
  [data-block].be-gewaehlt { box-shadow: inset 0 0 0 2px var(--brass) !important; }
  [data-block-liste]:not([data-block-liste='abschnitte']).be-gewaehlt { box-shadow: 0 0 0 2px var(--brass) !important; border-radius: var(--radius-md); }
  [data-block].be-aus { position: relative; opacity: 0.45; filter: grayscale(0.7); }
  [data-block].be-aus::after { content: 'Ausgeblendet · auf der Website nicht zu sehen'; position: absolute; top: 8px; left: 8px; z-index: 5;
    padding: 2px 8px; border-radius: var(--radius-pill); background: var(--surface-inverse); color: var(--ink-inverse); font: 500 12px/18px var(--font-mono); }
  [data-block].be-zieht { opacity: 0.3; }
  html.be-ziehen, html.be-ziehen * { cursor: grabbing !important; user-select: none !important; }
  .be-linie { position: absolute; z-index: 2147483002; background: var(--clay); border-radius: var(--radius-pill); pointer-events: none; box-shadow: 0 0 0 3px color-mix(in srgb, var(--clay) 25%, transparent); }
  .be-linie[hidden] { display: none; }
  .be-blockleiste { position: absolute; z-index: 2147482999; display: flex; align-items: center; gap: 2px; padding: 3px;
    border: 1px solid var(--line-strong); border-radius: var(--radius-sm); background: var(--surface-raised); box-shadow: var(--shadow-md);
    font: 500 12px/16px var(--font-display); color: var(--ink); }
  .be-blockleiste[hidden] { display: none; }
  .be-blockleiste__name { padding: 0 6px; max-width: 22ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-muted); }
  .be-blockleiste button { display: inline-grid; place-items: center; min-width: 30px; height: 30px; padding: 0 6px; border: 0; border-radius: var(--radius-xs);
    background: none; color: inherit; font: inherit; cursor: pointer; }
  .be-blockleiste button:hover { background: var(--surface-sunken); }
  .be-blockleiste button:disabled { opacity: 0.35; cursor: default; background: none; }
  .be-blockleiste button:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
  .be-blockleiste [data-bl='griff'] { cursor: grab; font-size: 18px; letter-spacing: -2px; }
  .be-blockleiste svg { width: 18px; height: 18px; }
`;
const PFEIL = (drehung: number) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" style="rotate:${drehung}deg"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function bloeckeEinrichten(doc: Document, z: Zustand, o: { auswahl: (a: Auswahl | null) => void }): Bloecke {
  const win = doc.defaultView!;
  const stil = doc.createElement('style');
  stil.dataset.beUi = '';
  stil.textContent = STIL;
  doc.head.append(stil);

  const alle = () => [...doc.querySelectorAll<HTMLElement>('[data-block]')];
  const info = (el: HTMLElement) => ({ id: el.dataset.block!, seite: el.dataset.blockSeite!, liste: el.dataset.blockListe! });
  const geschwister = (el: HTMLElement) => {
    const { seite, liste } = info(el);
    return [...(el.parentElement?.children ?? [])].filter(
      (k): k is HTMLElement => (k as HTMLElement).dataset?.block !== undefined && (k as HTMLElement).dataset.blockSeite === seite && (k as HTMLElement).dataset.blockListe === liste,
    );
  };
  const reihePfad = (seite: string, liste: string): Pfad => (liste === 'abschnitte' ? [seite, 'abschnitte'] : [seite, 'listen', liste]);
  const ausSchluessel = (el: HTMLElement) => {
    const { id, liste } = info(el);
    return liste === 'abschnitte' ? id : `${liste}.${id}`;
  };
  const ausListe = (seite: string) => (z.wert(AUFBAU, [seite, 'aus']) as string[] | undefined) ?? [];
  const istAus = (el: HTMLElement) => ausListe(info(el).seite).includes(ausSchluessel(el));
  /** Karten nebeneinander? (dann links/rechts statt oben/unten) */
  const quer = (el: HTMLElement) => {
    const g = geschwister(el).filter((x) => x.getClientRects().length);
    return g.length > 1 && Math.abs(g[0].getBoundingClientRect().top - g[1].getBoundingClientRect().top) < 8;
  };
  const name = (el: HTMLElement) => {
    const ueber = el.querySelector('h2, h3, h4, .hl-audience-title');
    return (ueber?.textContent ?? '').replace(/\s+/g, ' ').trim() || info(el).id;
  };

  // -------------------------------------------------------------------------------------------------------------
  // Stand aus der Datei auf die Seite: Reihenfolge, ausgeblendet
  function aktualisieren() {
    const gruppen = new Map<Element, HTMLElement[]>();
    for (const el of alle()) {
      el.classList.toggle('be-aus', istAus(el));
      const k = el.parentElement!;
      gruppen.set(k, [...(gruppen.get(k) ?? []), el]);
    }
    for (const [eltern, els] of gruppen) {
      const { seite, liste } = info(els[0]);
      const reihe = (z.wert(AUFBAU, reihePfad(seite, liste)) as string[] | undefined) ?? [];
      const sortiert = [...els].sort((a, b) => reihe.indexOf(info(a).id) - reihe.indexOf(info(b).id));
      if (sortiert.every((el, i) => el === els[i])) continue;
      // an der Stelle des ersten wieder einsetzen, in neuer Reihenfolge
      const marke = doc.createComment('');
      eltern.insertBefore(marke, els[0]);
      for (const el of sortiert) eltern.insertBefore(el, marke);
      marke.remove();
    }
    if (gewaehlt) melden();
    leisteSetzen();
  }

  function speichernReihe(el: HTMLElement) {
    const { seite, liste } = info(el);
    const neu = geschwister(el).map((x) => info(x).id);
    const alt = (z.wert(AUFBAU, reihePfad(seite, liste)) as string[] | undefined) ?? [];
    // Teile, die auf dieser Seite nicht stehen, behalten ihren Platz am Ende
    z.setze(AUFBAU, reihePfad(seite, liste), [...neu, ...alt.filter((id) => !neu.includes(id))], 'bloecke');
  }

  // -------------------------------------------------------------------------------------------------------------
  // Auswahl
  let gewaehlt: HTMLElement | null = null;
  function waehlen(el: HTMLElement | null) {
    gewaehlt?.classList.remove('be-gewaehlt');
    gewaehlt = el;
    el?.classList.add('be-gewaehlt');
    melden();
  }
  function melden() {
    if (!gewaehlt) return o.auswahl(null);
    const g = geschwister(gewaehlt);
    o.auswahl({
      name: name(gewaehlt),
      art: info(gewaehlt).liste === 'abschnitte' ? 'Abschnitt' : 'Karte',
      quer: quer(gewaehlt),
      erster: g[0] === gewaehlt,
      letzter: g[g.length - 1] === gewaehlt,
      aus: istAus(gewaehlt),
    });
  }

  function verschieben(richtung: -1 | 1, el = gewaehlt) {
    if (!el) return;
    const g = geschwister(el);
    const i = g.indexOf(el);
    const ziel = g[i + richtung];
    if (!ziel) return;
    if (richtung < 0) ziel.before(el);
    else ziel.after(el);
    speichernReihe(el);
    el.scrollIntoView({ block: 'nearest' });
    hervorheben(el);
  }
  function umschalten(el = gewaehlt) {
    if (!el) return;
    const { seite } = info(el);
    const k = ausSchluessel(el);
    const liste = ausListe(seite);
    z.setze(AUFBAU, [seite, 'aus'], liste.includes(k) ? liste.filter((x) => x !== k) : [...liste, k], 'bloecke');
  }
  const hervorheben = (el: HTMLElement) => {
    el.animate?.([{ backgroundColor: 'var(--brass-soft)' }, { backgroundColor: 'transparent' }], { duration: 700 });
  };

  // -------------------------------------------------------------------------------------------------------------
  // Leiste am Teil
  const leiste = doc.createElement('div');
  leiste.className = 'be-blockleiste';
  leiste.dataset.beUi = '';
  leiste.hidden = true;
  leiste.innerHTML = `<button type="button" data-bl="griff" aria-label="Verschieben (ziehen)" title="Zum Verschieben ziehen">⠿</button>
    <span class="be-blockleiste__name"></span>
    <button type="button" data-bl="vor"></button><button type="button" data-bl="nach"></button>
    <button type="button" data-bl="aus"></button>`;
  const linie = doc.createElement('div');
  linie.className = 'be-linie';
  linie.dataset.beUi = '';
  linie.hidden = true;
  doc.body.append(leiste, linie);
  let ueber: HTMLElement | null = null;

  function leisteSetzen() {
    const el = ueber ?? gewaehlt;
    if (!el || !el.isConnected || ziehen) {
      leiste.hidden = true;
      return;
    }
    const g = geschwister(el);
    const q = quer(el);
    const vor = leiste.querySelector<HTMLButtonElement>('[data-bl="vor"]')!;
    const nach = leiste.querySelector<HTMLButtonElement>('[data-bl="nach"]')!;
    vor.innerHTML = PFEIL(q ? -90 : 0);
    nach.innerHTML = PFEIL(q ? 90 : 180);
    vor.ariaLabel = vor.title = q ? 'Nach links' : 'Nach oben';
    nach.ariaLabel = nach.title = q ? 'Nach rechts' : 'Nach unten';
    vor.disabled = g[0] === el;
    nach.disabled = g[g.length - 1] === el;
    const aus = leiste.querySelector<HTMLButtonElement>('[data-bl="aus"]')!;
    aus.textContent = istAus(el) ? 'Einblenden' : 'Ausblenden';
    leiste.querySelector('.be-blockleiste__name')!.textContent = `${info(el).liste === 'abschnitte' ? 'Abschnitt' : 'Karte'}: ${name(el)}`;
    leiste.hidden = false;
    const r = el.getBoundingClientRect();
    const oben = Math.max(r.top + 8, 8);
    leiste.style.top = `${oben + win.scrollY}px`;
    leiste.style.left = `${Math.max(8, r.right - leiste.offsetWidth - 8) + win.scrollX}px`;
    leiste.dataset.fuer = String(alle().indexOf(el));
  }
  const fuer = () => alle()[Number(leiste.dataset.fuer)] ?? null;

  const ab = new AbortController();
  const an = <K extends keyof DocumentEventMap>(typ: K, fn: (e: DocumentEventMap[K]) => void) =>
    doc.addEventListener(typ, fn as EventListener, { capture: true, signal: ab.signal });

  an('mouseover', (e) => {
    if (ziehen || leiste.contains(e.target as Node)) return;
    const el = (e.target as Element).closest?.<HTMLElement>('[data-block]') ?? null;
    if (el !== ueber) {
      ueber = el;
      leisteSetzen();
    }
  });
  an('mousedown', (e) => {
    if (leiste.contains(e.target as Node)) return;
    const el = (e.target as Element).closest?.<HTMLElement>('[data-block]') ?? null;
    if (el !== gewaehlt) waehlen(el);
  });
  leiste.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLElement>('[data-bl]')?.dataset.bl;
    const el = fuer();
    if (!el || !a) return;
    waehlen(el);
    if (a === 'vor') verschieben(-1, el);
    if (a === 'nach') verschieben(1, el);
    if (a === 'aus') umschalten(el);
    ueber = el;
    leisteSetzen();
  });
  win.addEventListener('scroll', () => leisteSetzen(), { passive: true, signal: ab.signal });
  win.addEventListener('resize', () => leisteSetzen(), { signal: ab.signal });

  // -------------------------------------------------------------------------------------------------------------
  // Ziehen
  let ziehen: { el: HTMLElement; start: { x: number; y: number }; laeuft: boolean; ziel: number } | null = null;
  leiste.querySelector('[data-bl="griff"]')!.addEventListener('pointerdown', (e) => {
    const ev = e as PointerEvent;
    const el = fuer();
    if (!el || ev.button !== 0) return;
    ev.preventDefault();
    waehlen(el);
    ziehen = { el, start: { x: ev.clientX, y: ev.clientY }, laeuft: false, ziel: -1 };
  });
  /** Wohin käme der Teil bei diesem Zeiger? → Index in den Geschwistern ohne ihn, und wo die Linie steht */
  const zielBei = (el: HTMLElement, x: number, y: number) => {
    const g = geschwister(el).filter((s) => s !== el);
    const q = quer(el);
    let i = 0;
    for (const s of g) {
      const r = s.getBoundingClientRect();
      const davor = q
        ? r.bottom < y || (r.top <= y && r.left + r.width / 2 < x)
        : r.top + r.height / 2 < y;
      if (davor) i++;
    }
    return { i, g, q };
  };
  an('pointermove', (e) => {
    if (!ziehen) return;
    const { el, start } = ziehen;
    if (!ziehen.laeuft && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return;
    if (!ziehen.laeuft) {
      ziehen.laeuft = true;
      el.classList.add('be-zieht');
      doc.documentElement.classList.add('be-ziehen');
      leiste.hidden = true;
    }
    // am Rand mitscrollen
    if (e.clientY < 60) win.scrollBy(0, -14);
    else if (e.clientY > win.innerHeight - 60) win.scrollBy(0, 14);
    const { i, g, q } = zielBei(el, e.clientX, e.clientY);
    ziehen.ziel = i;
    const nachbar = g[i] ?? g[g.length - 1];
    if (!nachbar) return;
    const r = nachbar.getBoundingClientRect();
    const amEnde = i >= g.length;
    if (q) {
      const xPos = amEnde ? r.right + 6 : r.left - 6;
      Object.assign(linie.style, { left: `${xPos - 2 + win.scrollX}px`, top: `${r.top + win.scrollY}px`, width: '4px', height: `${r.height}px` });
    } else {
      const yPos = amEnde ? r.bottom : r.top;
      Object.assign(linie.style, { left: `${r.left + 12 + win.scrollX}px`, top: `${yPos - 2 + win.scrollY}px`, width: `${r.width - 24}px`, height: '4px' });
    }
    linie.hidden = false;
  });
  const loslassen = () => {
    if (!ziehen) return;
    const { el, laeuft, ziel } = ziehen;
    ziehen = null;
    el.classList.remove('be-zieht');
    doc.documentElement.classList.remove('be-ziehen');
    linie.hidden = true;
    if (laeuft && ziel >= 0) {
      const g = geschwister(el).filter((s) => s !== el);
      const vorher = geschwister(el).indexOf(el);
      if (ziel < g.length) g[ziel].before(el);
      else g[g.length - 1]?.after(el);
      if (geschwister(el).indexOf(el) !== vorher) {
        speichernReihe(el);
        hervorheben(el);
      }
    }
    ueber = el;
    leisteSetzen();
    melden();
  };
  an('pointerup', loslassen);
  an('pointercancel', loslassen);
  an('keydown', (e) => {
    if (ziehen && e.key === 'Escape') {
      ziehen.laeuft = false;
      loslassen();
    }
  });

  const beiAenderung = (e: Event) => {
    const { datei, quelle } = (e as CustomEvent<{ datei: string | null; quelle?: unknown }>).detail;
    if (datei === null || datei === AUFBAU) {
      if (quelle !== 'bloecke') aktualisieren();
      else {
        for (const el of alle()) el.classList.toggle('be-aus', istAus(el));
        melden();
        leisteSetzen();
      }
    }
  };
  z.addEventListener('aenderung', beiAenderung);
  aktualisieren();

  return {
    verschieben: (r) => verschieben(r),
    umschalten: () => umschalten(),
    aufraeumen: () => {
      ab.abort();
      z.removeEventListener('aenderung', beiAenderung);
      o.auswahl(null);
    },
  };
}
