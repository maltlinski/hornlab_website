/**
 * Abschnitte, Karten und eingefügte Felder der Seite verschieben, duplizieren, löschen, ausblenden und einfügen
 * (wie Absätze in einem Textprogramm). Die Teile tragen data-block (src/components/Block.astro), ihr Aufbau steht in
 * src/settings/aufbau.json; die Regeln (Ids, Texte) in aufbau-daten.ts.
 *
 * - Überfahren: oben rechts am Teil eine kleine Leiste: Griff ⠿ (ziehen), Pfeile, „+“ (Feld einfügen), Duplizieren,
 *   Löschen, Ausblenden; an Knöpfen dazu die Seite, zu der sie führen.
 * - Klick in einen Teil wählt ihn aus (das Menüband oben bedient dann diesen Teil), Alt+Umschalt+Pfeil verschiebt,
 *   Strg+D dupliziert, Entf löscht (wenn kein Text in Bearbeitung ist).
 * - Die Seite zeigt den Stand der gebauten Website. Was seitdem dazukam (Kopien, Felder, freie Abschnitte), baut
 *   abgleichen() hier nach: Kopien als Klon ihrer Vorlage (rahmen.binden() hängt die Texte um), Freies aus den Daten
 *   (src/lib/felder.ts). Gelöschtes bleibt verborgen im Dokument, damit Rückgängig es wieder zeigen kann.
 * - Ausgeblendetes und Gelöschtes steht als <template> im HTML; hier wird es ausgepackt.
 */
import type { Zustand } from './zustand';
import type { Pfad, Sprache } from '../../lib/bearbeiten';
import { ausSchluessel, vorlageVon } from '../../lib/aufbau';
import { FELDART_NAME, feldHtml, freierKopfHtml, istRoute, type Feld, type FeldArt } from '../../lib/felder';
import { url, type RouteKey } from '../../lib/i18n';
import type { Rahmen } from './rahmen';
import {
  AUFBAU, abschnittEinfuegen, duplizieren, feldEinfuegen, felderLesen, istFrei, loeschen, reiheLesen, reiheSchreiben, zielSetzen,
} from './aufbau-daten';

export { AUFBAU };

export interface Auswahl {
  name: string;
  art: 'Abschnitt' | 'Karte' | 'Feld';
  quer: boolean;
  erster: boolean;
  letzter: boolean;
  aus: boolean;
  /** lässt sich duplizieren (nicht: Ansatzmodell, Mundraum) */
  kopierbar: boolean;
}

export interface Bloecke {
  verschieben: (richtung: -1 | 1) => void;
  umschalten: () => void;
  duplizieren: () => void;
  loeschen: () => void;
  /** Feld in den gewählten Abschnitt einfügen (hinter das gewählte Feld) oder Abschnitt dahinter */
  einfuegen: (art: FeldArt | 'abschnitt') => void;
  /** Tasten aus dem Rahmen (rahmen.ts → feldTaste) */
  feldTaste: (el: HTMLElement, taste: 'enter' | 'weg') => boolean;
  aufraeumen: () => void;
}

/** Ausgeblendete und gelöschte Teile (template[data-block-aus]) auspacken – vor dem Suchen der Texte */
export function auspacken(doc: Document) {
  for (const t of doc.querySelectorAll<HTMLTemplateElement>('template[data-block-aus]')) {
    const el = t.content.firstElementChild?.cloneNode(true) as HTMLElement | undefined;
    if (el) t.replaceWith(el);
    else t.remove();
  }
}

/** Seiten, zu denen ein eingefügter Knopf führen kann */
const ZIELE: Record<RouteKey, string> = {
  home: 'Startseite', methode: 'Methode', kurs: 'Kurs', wiki: 'Wiki', ueber: 'Über uns', impressum: 'Impressum', datenschutz: 'Datenschutz',
  intern: 'Übungsraum', ueben: 'Übungsraum: Üben', protokoll: 'Übungsraum: Protokoll', konto: 'Übungsraum: Konto', anmelden: 'Übungsraum: Anmelden',
};

const STIL = `
  [data-block] { scroll-margin-top: 96px; }
  [data-block][hidden] { display: none !important; }
  html[data-be-markieren] [data-block-liste='abschnitte']:hover { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--brass) 70%, transparent); }
  [data-block].be-gewaehlt { box-shadow: inset 0 0 0 2px var(--brass) !important; }
  [data-block]:not([data-block-liste='abschnitte']).be-gewaehlt { box-shadow: 0 0 0 2px var(--brass) !important; border-radius: var(--radius-md); }
  .feld[data-block] { border-radius: var(--radius-sm); }
  html[data-be-markieren] .feld[data-block]:hover { box-shadow: 0 0 0 1px color-mix(in srgb, var(--brass) 70%, transparent); }
  [data-block].be-aus { position: relative; opacity: 0.45; filter: grayscale(0.7); }
  [data-block].be-aus::after { content: 'Ausgeblendet · auf der Website nicht zu sehen'; position: absolute; top: 8px; left: 8px; z-index: 5;
    padding: 2px 8px; border-radius: var(--radius-pill); background: var(--surface-inverse); color: var(--ink-inverse); font: 500 12px/18px var(--font-mono); }
  [data-block].be-zieht { opacity: 0.3; }
  html.be-ziehen, html.be-ziehen * { cursor: grabbing !important; user-select: none !important; }
  .be-linie { position: absolute; z-index: 2147483002; background: var(--action); border-radius: var(--radius-pill); pointer-events: none; box-shadow: 0 0 0 3px color-mix(in srgb, var(--action) 25%, transparent); }
  .be-linie[hidden] { display: none; }
  .be-blockleiste { position: absolute; z-index: 2147482999; display: flex; flex-wrap: wrap; align-items: center; gap: 2px; padding: 3px; max-width: calc(100vw - 16px);
    border: 1px solid var(--line-strong); border-radius: var(--radius-sm); background: var(--surface-raised); box-shadow: var(--shadow-md);
    font: 500 12px/16px var(--font-display); color: var(--ink); }
  .be-blockleiste[hidden], .be-blockleiste [hidden] { display: none; }
  .be-blockleiste__name { padding: 0 6px; max-width: 22ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-muted); }
  .be-blockleiste button, .be-blockleiste select { display: inline-grid; place-items: center; min-width: 30px; height: 30px; padding: 0 6px; border: 0; border-radius: var(--radius-xs);
    background: none; color: inherit; font: inherit; cursor: pointer; }
  .be-blockleiste select { border: 1px solid var(--line); background: var(--surface-raised); }
  .be-blockleiste button:hover { background: var(--surface-sunken); }
  .be-blockleiste button:disabled { opacity: 0.35; cursor: default; background: none; }
  .be-blockleiste button:focus-visible, .be-blockleiste select:focus-visible { outline: 2px solid var(--focus); outline-offset: -2px; }
  .be-blockleiste [data-bl='griff'] { cursor: grab; font-size: 18px; letter-spacing: -2px; }
  .be-blockleiste svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
  .be-blockleiste__menue { flex-basis: 100%; display: flex; flex-wrap: wrap; gap: 2px; padding-top: 3px; border-top: 1px solid var(--line); }
  .be-blockleiste__menue button { padding: 0 10px; }
`;
const PFEIL = (drehung: number) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" style="rotate:${drehung}deg"><path d="M12 19V5M6 11l6-6 6 6"/></svg>`;
const SYMBOL = {
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  kopie: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 9h11v11H9zM5 15H4V4h11v1"/></svg>',
  weg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
};

export function bloeckeEinrichten(doc: Document, z: Zustand, o: { auswahl: (a: Auswahl | null) => void; rahmen: Rahmen; sprache: Sprache }): Bloecke {
  const win = doc.defaultView!;
  const stil = doc.createElement('style');
  stil.dataset.beUi = '';
  stil.textContent = STIL;
  doc.head.append(stil);

  const info = (el: HTMLElement) => ({ id: el.dataset.block!, seite: el.dataset.blockSeite!, liste: el.dataset.blockListe! });
  const istAbschnitt = (el: HTMLElement) => el.dataset.blockListe === 'abschnitte';
  const istFeld = (el: HTMLElement) => !!el.dataset.blockListe?.startsWith('felder-');
  const artVon = (el: HTMLElement): Auswahl['art'] => (istAbschnitt(el) ? 'Abschnitt' : istFeld(el) ? 'Feld' : 'Karte');
  /** Abschnitt, in dem ein Element steht */
  const abschnittVon = (el: Element) => el.closest<HTMLElement>('[data-block-liste="abschnitte"]');
  /** Teile derselben Liste im selben Behälter (sichtbare) */
  const geschwister = (el: HTMLElement) => {
    const { seite, liste } = info(el);
    return [...(el.parentElement?.children ?? [])].filter(
      (k): k is HTMLElement => k instanceof win.HTMLElement && k.dataset.block !== undefined && k.dataset.blockSeite === seite && k.dataset.blockListe === liste && !k.hidden,
    );
  };
  const ausListe = (seite: string) => (z.wert(AUFBAU, [seite, 'aus']) as string[] | undefined) ?? [];
  const wegListe = (seite: string) => (z.wert(AUFBAU, [seite, 'weg']) as string[] | undefined) ?? [];
  const istAus = (el: HTMLElement) => ausListe(info(el).seite).includes(ausSchluessel(info(el).liste, info(el).id));
  /** Karten nebeneinander? (dann links/rechts statt oben/unten) */
  const quer = (el: HTMLElement) => {
    const g = geschwister(el).filter((x) => x.getClientRects().length);
    return g.length > 1 && Math.abs(g[0].getBoundingClientRect().top - g[1].getBoundingClientRect().top) < 8;
  };
  const name = (el: HTMLElement) => {
    if (istFeld(el)) {
      const t = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
      return `${FELDART_NAME[el.dataset.feldArt as FeldArt] ?? 'Feld'}${t ? ` „${t.length > 24 ? `${t.slice(0, 24)} …` : t}“` : ''}`;
    }
    const ueber = el.querySelector('h2, h3, h4, .hl-audience-title');
    return (ueber?.textContent ?? '').replace(/\s+/g, ' ').trim() || info(el).id;
  };
  const kopierbar = (el: HTMLElement) => !el.hasAttribute('data-block-fest');

  // -------------------------------------------------------------------------------------------------------------
  // Abgleich: die Seite zeigt den Stand der Daten (neue Teile bauen, Gelöschtes verbergen, Reihenfolge)

  /** Teile, die die Ansicht selbst kennt (gebaut, keine Kopie, nichts Freies) */
  const bekannt = (els: HTMLElement[]) => els.filter((el) => !istFrei(info(el).liste, info(el).id)).map((el) => info(el).id);

  /** Soll-Reihenfolge einer Liste (wie bloecke() in src/lib/aufbau.ts), ohne Gelöschtes */
  const soll = (seite: string, liste: string, els: HTMLElement[]) => {
    const reihe = reiheLesen(z, seite, liste);
    if (liste.startsWith('felder-')) return reihe;
    const kennt = bekannt(els);
    const weg = new Set(wegListe(seite));
    const quelle = new Set(els.map((el) => vorlageVon(info(el).id)));
    const geht = (id: string) => kennt.includes(id) || istFrei(liste, id) && (vorlageVon(id) === 'neu' || quelle.has(vorlageVon(id)));
    return [...new Set([...reihe.filter(geht), ...kennt.filter((id) => !reihe.includes(id))])].filter((id) => !weg.has(ausSchluessel(liste, id)));
  };

  /** Pfade der Texte einer Kopie: Abschnitt „von“ → „nach“ bzw. Schlüssel „von_…“ → „nach_…“ im Abschnitt */
  const umrechner = (seite: string, art: 'abschnitt' | 'karte', abschnitt: string, von: string, nach: string) => (p: Pfad): Pfad | null => {
    const [s, , ab, , k] = p as string[];
    if (s !== seite) return null;
    if (art === 'abschnitt') return ab === von ? [s, 'abschnitte', nach, ...p.slice(3)] : null;
    if (ab !== abschnitt || !(k === von || k.startsWith(`${von}_`))) return null;
    return [s, 'abschnitte', ab, 'texte', nach + k.slice(von.length), ...p.slice(5)];
  };

  const ohneEditor = (el: HTMLElement) => {
    el.classList.remove('be-gewaehlt', 'be-aus', 'be-zieht');
    el.querySelectorAll('.be-gewaehlt, .be-zieht').forEach((x) => x.classList.remove('be-gewaehlt', 'be-zieht'));
    el.removeAttribute('contenteditable');
    el.querySelectorAll('[contenteditable]').forEach((x) => x.removeAttribute('contenteditable'));
  };

  /** Kopie eines Teils als Klon der Vorlage (oder eines Teils mit gleicher Vorlage) */
  function klonen(quelle: HTMLElement, neu: string): HTMLElement {
    const { id: von, seite, liste } = info(quelle);
    const c = quelle.cloneNode(true) as HTMLElement;
    ohneEditor(c);
    c.hidden = false;
    c.dataset.block = neu;
    c.dataset.beNeu = '';
    if (liste === 'abschnitte') {
      // Karten und Felder darin gehören jetzt zur Kopie
      c.querySelectorAll<HTMLElement>(`[data-block-liste="${CSS.escape(von)}"]`).forEach((k) => (k.dataset.blockListe = neu));
      c.querySelectorAll<HTMLElement>(`[data-block-liste="felder-${CSS.escape(von)}"]`).forEach((k) => (k.dataset.blockListe = `felder-${neu}`));
      c.querySelectorAll<HTMLElement>(`[data-felder="${CSS.escape(von)}"]`).forEach((k) => (k.dataset.felder = neu));
      for (const x of [c, ...c.querySelectorAll<HTMLElement>('[id], [aria-labelledby]')]) {
        if (x.id === von) x.id = neu;
        if (x.getAttribute('aria-labelledby') === von) x.setAttribute('aria-labelledby', neu);
      }
    }
    quelle.after(c);
    o.rahmen.binden(c, umrechner(seite, liste === 'abschnitte' ? 'abschnitt' : 'karte', liste, von, neu));
    return c;
  }

  /** Feld aus den Daten bauen (wie Felder.astro) */
  function feldBauen(seite: string, abschnitt: string, f: Feld): HTMLElement {
    const el = doc.createElement('div');
    el.className = 'feld';
    Object.assign(el.dataset, { block: f.id, blockSeite: seite, blockListe: `felder-${abschnitt}`, blockFrei: '', feldArt: f.art, beNeu: '' });
    el.innerHTML = feldHtml(f, {}, url(o.sprache, istRoute(f.ziel) ? f.ziel : 'kurs'));
    return el;
  }
  /** freien Abschnitt bauen (wie FreierAbschnitt.astro) */
  function abschnittBauen(seite: string, id: string): HTMLElement {
    const el = doc.createElement('section');
    el.className = 'abschnitt abschnitt--frei';
    Object.assign(el.dataset, { block: id, blockSeite: seite, blockListe: 'abschnitte', blockFrei: '', beNeu: '' });
    el.setAttribute('aria-labelledby', id);
    el.innerHTML = freierKopfHtml(id, '');
    return el;
  }

  /** eine Liste in ihrem Behälter abgleichen */
  function listeAbgleichen(behaelter: Element, seite: string, liste: string, els: HTMLElement[], bauen: (id: string) => HTMLElement | null) {
    const ziel = soll(seite, liste, els);
    const nachId = new Map(els.map((el) => [info(el).id, el]));
    for (const id of ziel) {
      if (nachId.has(id)) continue;
      const el = bauen(id);
      if (el) nachId.set(id, el);
    }
    for (const [id, el] of nachId) {
      const da = ziel.includes(id);
      if (el.hidden === da) el.hidden = !da;
    }
    // Reihenfolge: an der Stelle des ersten einsetzen (nur wenn nötig)
    const reihe = ziel.map((id) => nachId.get(id)).filter((el): el is HTMLElement => !!el);
    const jetzt = [...behaelter.children].filter((k) => reihe.includes(k as HTMLElement));
    if (reihe.every((el, i) => jetzt[i] === el)) return;
    const marke = doc.createComment('');
    behaelter.insertBefore(marke, jetzt[0] ?? null);
    for (const el of reihe) behaelter.insertBefore(el, marke);
    marke.remove();
  }

  function abgleichen() {
    const abschnitte = [...doc.querySelectorAll<HTMLElement>('[data-block-liste="abschnitte"]')];
    if (!abschnitte.length) return;
    const seite = info(abschnitte[0]).seite;
    const main = abschnitte[0].parentElement!;
    listeAbgleichen(main, seite, 'abschnitte', abschnitte.filter((el) => el.parentElement === main), (id) => {
      if (vorlageVon(id) === 'neu') {
        const el = abschnittBauen(seite, id);
        main.append(el);
        o.rahmen.binden(el, () => null);
        return el;
      }
      const quelle = abschnitte.find((el) => info(el).id === vorlageVon(id)) ?? abschnitte.find((el) => vorlageVon(info(el).id) === vorlageVon(id));
      return quelle ? klonen(quelle, id) : null;
    });
    // Karten und Felder in jedem Abschnitt
    for (const sec of doc.querySelectorAll<HTMLElement>('[data-block-liste="abschnitte"]')) {
      const ab = info(sec).id;
      const karten = [...sec.querySelectorAll<HTMLElement>(`[data-block-liste="${CSS.escape(ab)}"]`)].filter((k) => abschnittVon(k) === sec);
      if (karten.length) {
        const behaelter = karten[0].parentElement!;
        listeAbgleichen(behaelter, seite, ab, karten.filter((k) => k.parentElement === behaelter), (id) => {
          const quelle = karten.find((k) => info(k).id === vorlageVon(id)) ?? karten.find((k) => vorlageVon(info(k).id) === vorlageVon(id));
          return quelle ? klonen(quelle, id) : null;
        });
      }
      const felder = felderLesen(z, seite, ab);
      let behaelter = [...sec.querySelectorAll<HTMLElement>('.felder[data-felder]')].find((b) => abschnittVon(b) === sec) ?? null;
      if (!behaelter && !felder.length) continue;
      if (!behaelter) {
        behaelter = doc.createElement('div');
        behaelter.className = 'wrap felder';
        behaelter.dataset.felder = ab;
        sec.append(behaelter);
      }
      const b = behaelter;
      const da = () => [...b.children].filter((k): k is HTMLElement => k instanceof win.HTMLElement && k.dataset.block !== undefined);
      listeAbgleichen(b, seite, `felder-${ab}`, da(), (id) => {
        const f = felder.find((x) => x.id === id);
        if (!f) return null;
        const el = feldBauen(seite, ab, f);
        b.append(el);
        o.rahmen.binden(el, () => null);
        return el;
      });
      // Ziel der Knöpfe
      for (const f of felder) {
        const a = da().find((k) => k.dataset.block === f.id)?.querySelector('a');
        const href = url(o.sprache, istRoute(f.ziel) ? f.ziel : 'kurs');
        if (a && a.getAttribute('href') !== href) a.setAttribute('href', href);
      }
    }
  }

  function aktualisieren() {
    abgleichen();
    for (const el of doc.querySelectorAll<HTMLElement>('[data-block]')) el.classList.toggle('be-aus', istAus(el));
    if (gewaehlt && (gewaehlt.hidden || !gewaehlt.isConnected)) waehlen(null);
    if (gewaehlt) melden();
    leisteSetzen();
  }

  function speichernReihe(el: HTMLElement) {
    const { seite, liste } = info(el);
    reiheSchreiben(z, seite, liste, geschwister(el).map((x) => info(x).id));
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
      art: artVon(gewaehlt),
      quer: quer(gewaehlt),
      erster: g[0] === gewaehlt,
      letzter: g[g.length - 1] === gewaehlt,
      aus: istAus(gewaehlt),
      kopierbar: kopierbar(gewaehlt),
    });
  }
  /** nach einer Änderung den Teil mit dieser Id wählen und zeigen */
  const zeigeNeu = (seite: string, liste: string, id: string, bearbeiten = false) => {
    const el = [...doc.querySelectorAll<HTMLElement>('[data-block]')].find((x) => !x.hidden && x.dataset.block === id && x.dataset.blockListe === liste && x.dataset.blockSeite === seite);
    if (!el) return;
    waehlen(el);
    el.scrollIntoView({ block: 'nearest' });
    hervorheben(el);
    if (bearbeiten) {
      const text = el.querySelector<HTMLElement>('.feld [data-be-feld]:not([data-be-feld$="_titel"])') ?? el.querySelector<HTMLElement>('[data-be-text]');
      if (text) o.rahmen.bearbeiten(text);
    }
  };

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
    const { seite, liste, id } = info(el);
    const k = ausSchluessel(liste, id);
    const l = ausListe(seite);
    z.setze(AUFBAU, [seite, 'aus'], l.includes(k) ? l.filter((x) => x !== k) : [...l, k], 'bloecke');
  }
  function kopieren(el = gewaehlt) {
    if (!el || !kopierbar(el)) return;
    const { seite, liste, id } = info(el);
    const neu = duplizieren(z, seite, liste, id, geschwister(el).map((x) => info(x).id));
    if (neu) zeigeNeu(seite, liste, neu);
  }
  function entfernen(el = gewaehlt) {
    if (!el) return;
    const { seite, liste, id } = info(el);
    const g = geschwister(el);
    const nachbar = g[g.indexOf(el) + 1] ?? g[g.indexOf(el) - 1] ?? null;
    if (ueber === el) ueber = null;
    loeschen(z, seite, liste, id);
    waehlen(nachbar);
  }
  function einfuegen(art: FeldArt | 'abschnitt', el = gewaehlt, leer = false) {
    const sec = el ? abschnittVon(el) : null;
    if (art === 'abschnitt') {
      const alleAb = [...doc.querySelectorAll<HTMLElement>('[data-block-liste="abschnitte"]')].filter((x) => !x.hidden);
      const seite = sec ? info(sec).seite : alleAb[0] ? info(alleAb[0]).seite : null;
      if (!seite) return;
      const id = abschnittEinfuegen(z, seite, alleAb.map((x) => info(x).id), sec ? info(sec).id : undefined);
      zeigeNeu(seite, 'abschnitte', id, true);
      return;
    }
    if (!sec) return;
    const { seite, id: ab } = info(sec);
    const nach = el && istFeld(el) && abschnittVon(el) === sec ? info(el).id : undefined;
    const id = feldEinfuegen(z, seite, ab, art, nach, leer);
    zeigeNeu(seite, `felder-${ab}`, id, true);
  }
  function feldTaste(text: HTMLElement, taste: 'enter' | 'weg'): boolean {
    const el = text.closest<HTMLElement>('.feld[data-block-frei]');
    if (!el) return false;
    const art = el.dataset.feldArt;
    if (taste === 'enter') {
      if (art !== 'absatz' && art !== 'ueberschrift') return false;
      // Enter beginnt wie in einem Textprogramm einen neuen, leeren Absatz
      waehlen(el);
      einfuegen('absatz', el, true);
      return true;
    }
    // Rücktaste im leeren Feld: weg, der Cursor geht ans Ende des Felds davor (wie in einem Textprogramm)
    const g = geschwister(el);
    const davor = g[g.indexOf(el) - 1];
    entfernen(el);
    const t = davor?.querySelector<HTMLElement>('[data-be-feld]:not([data-be-feld$="_titel"])');
    if (t) {
      o.rahmen.bearbeiten(t);
      win.getSelection()?.collapseToEnd();
    }
    return true;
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
    <select data-bl="ziel" aria-label="Knopf führt zu" title="Knopf führt zu">${Object.entries(ZIELE).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>
    <button type="button" data-bl="plus" aria-label="Feld einfügen" title="Feld einfügen" aria-expanded="false">${SYMBOL.plus}</button>
    <button type="button" data-bl="kopie" aria-label="Duplizieren" title="Duplizieren (Strg+D)">${SYMBOL.kopie}</button>
    <button type="button" data-bl="weg" aria-label="Löschen" title="Löschen (Entf)">${SYMBOL.weg}</button>
    <button type="button" data-bl="aus"></button>
    <div class="be-blockleiste__menue" data-bl-menue hidden>${(Object.entries(FELDART_NAME) as [FeldArt, string][])
      .map(([k, n]) => `<button type="button" data-bl-feld="${k}">${n}</button>`).join('')}</div>`;
  const linie = doc.createElement('div');
  linie.className = 'be-linie';
  linie.dataset.beUi = '';
  linie.hidden = true;
  doc.body.append(leiste, linie);
  const lq = <T extends Element = HTMLButtonElement>(s: string) => leiste.querySelector<T>(s)!;
  const menue = lq<HTMLElement>('[data-bl-menue]');
  let ueber: HTMLElement | null = null;
  let leisteFuer: HTMLElement | null = null;

  /**
   * Leiste an einen Teil setzen: bei Abschnitten innen oben rechts, bei Karten und Feldern darüber (oder darunter,
   * wenn oben kein Platz ist) – so bleibt ihr Text frei zum Hineinklicken
   */
  function leisteAn(el: HTMLElement) {
    const r = el.getBoundingClientRect();
    const h = leiste.offsetHeight;
    let oben = r.top + 8;
    if (!istAbschnitt(el)) oben = r.top - h - 4 >= 8 ? r.top - h - 4 : r.bottom + 4;
    leiste.style.top = `${oben + win.scrollY}px`;
    leiste.style.left = `${Math.max(8, r.right - leiste.offsetWidth - (istAbschnitt(el) ? 8 : 0)) + win.scrollX}px`;
  }
  function leisteSetzen() {
    const el = ueber ?? gewaehlt;
    if (!el || !el.isConnected || el.hidden || ziehen) {
      leiste.hidden = true;
      leisteFuer = null;
      return;
    }
    if (leisteFuer !== el) menue.hidden = true;
    leisteFuer = el;
    const g = geschwister(el);
    const q = quer(el);
    const vor = lq('[data-bl="vor"]');
    const nach = lq('[data-bl="nach"]');
    vor.innerHTML = PFEIL(q ? -90 : 0);
    nach.innerHTML = PFEIL(q ? 90 : 180);
    vor.ariaLabel = vor.title = q ? 'Nach links' : 'Nach oben';
    nach.ariaLabel = nach.title = q ? 'Nach rechts' : 'Nach unten';
    vor.disabled = g[0] === el;
    nach.disabled = g[g.length - 1] === el;
    lq('[data-bl="kopie"]').hidden = !kopierbar(el);
    lq('[data-bl="plus"]').setAttribute('aria-expanded', String(!menue.hidden));
    const ziel = lq<HTMLSelectElement>('[data-bl="ziel"]');
    ziel.hidden = el.dataset.feldArt !== 'knopf';
    if (!ziel.hidden) {
      const f = felderLesen(z, info(el).seite, info(el).liste.slice(7)).find((x) => x.id === info(el).id);
      ziel.value = istRoute(f?.ziel) ? f.ziel : 'kurs';
    }
    lq('[data-bl="aus"]').textContent = istAus(el) ? 'Einblenden' : 'Ausblenden';
    lq('.be-blockleiste__name').textContent = `${artVon(el)}: ${name(el)}`;
    leiste.hidden = false;
    leisteAn(el);
  }

  const ab = new AbortController();
  const an = <K extends keyof DocumentEventMap>(typ: K, fn: (e: DocumentEventMap[K]) => void) =>
    doc.addEventListener(typ, fn as EventListener, { capture: true, signal: ab.signal });

  an('mouseover', (e) => {
    if (ziehen || leiste.contains(e.target as Node)) return;
    const el = (e.target as Element).closest?.<HTMLElement>('[data-block]') ?? null;
    if (el !== ueber && !(el === null && !menue.hidden)) {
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
    const t = e.target as Element;
    const a = t.closest<HTMLElement>('[data-bl]')?.dataset.bl;
    const feldArt = t.closest<HTMLElement>('[data-bl-feld]')?.dataset.blFeld as FeldArt | undefined;
    const el = leisteFuer;
    if (!el || (!a && !feldArt) || a === 'ziel') return;
    waehlen(el);
    if (feldArt) {
      menue.hidden = true;
      return einfuegen(feldArt, el);
    }
    if (a === 'plus') {
      menue.hidden = !menue.hidden;
      leisteSetzen();
      return;
    }
    if (a === 'kopie') return kopieren(el);
    if (a === 'weg') {
      ueber = null;
      return entfernen(el);
    }
    if (a === 'vor') verschieben(-1, el);
    if (a === 'nach') verschieben(1, el);
    if (a === 'aus') umschalten(el);
    ueber = el;
    leisteSetzen();
  });
  lq<HTMLSelectElement>('[data-bl="ziel"]').addEventListener('change', (e) => {
    const el = leisteFuer;
    if (!el) return;
    zielSetzen(z, info(el).seite, info(el).liste.slice(7), info(el).id, (e.target as HTMLSelectElement).value as RouteKey);
  });
  win.addEventListener('scroll', () => leisteSetzen(), { passive: true, signal: ab.signal });
  win.addEventListener('resize', () => leisteSetzen(), { signal: ab.signal });

  // -------------------------------------------------------------------------------------------------------------
  // Ziehen
  let ziehen: { el: HTMLElement; start: { x: number; y: number }; laeuft: boolean; ziel: number } | null = null;
  lq('[data-bl="griff"]').addEventListener('pointerdown', (e) => {
    const ev = e as PointerEvent;
    const el = leisteFuer;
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
    const { datei } = (e as CustomEvent<{ datei: string | null }>).detail;
    if (datei === null || datei === AUFBAU) aktualisieren();
  };
  z.addEventListener('aenderung', beiAenderung);
  aktualisieren();

  return {
    verschieben: (r) => verschieben(r),
    umschalten: () => umschalten(),
    duplizieren: () => kopieren(),
    loeschen: () => entfernen(),
    einfuegen: (art) => einfuegen(art),
    feldTaste,
    aufraeumen: () => {
      ab.abort();
      z.removeEventListener('aenderung', beiAenderung);
      o.auswahl(null);
    },
  };
}
