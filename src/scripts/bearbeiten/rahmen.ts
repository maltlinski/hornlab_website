/**
 * Die Seite im Rahmen des Editors bearbeitbar machen: Zu jedem Text aus texte.json, den Lektionen und dem Wiki
 * sucht das Skript das Element, das genau diesen Text zeigt (wie „Auf der Seite bearbeiten“ der TanzNetz-Website),
 * und macht es beschreibbar. Gleicher Text an mehreren Stellen: der Teil der Seite entscheidet (Kopf und Fuß →
 * „Alle Seiten“, sonst die Seite selbst, ihre Lektion oder das Wiki). Texte mit Platzhaltern („Lektion {n}“) werden
 * an ihrem Muster erkannt; beim Bearbeiten steht die Vorlage da.
 *
 * Bedienung wie in einem Textprogramm: Klick auf einen Text → schreiben, auch in Links und Knöpfen. Strg+Klick
 * (Mac: ⌘+Klick) öffnet den Link oder drückt den Knopf. Enter oder Klick daneben: fertig. Esc: wie vor dem Bearbeiten. Über dem Text steht eine kleine Leiste: wo der Text
 * steht, Sprache, Zeichen, Hinweise nach den Regeln der Marke, „Wie vorher“ und „In der Seitenleiste“.
 */
import {
  abschnittName, artVon, fuellen, gleich, hatPlatzhalter, hinweise, muster, schluessel, schluesselName, textstellen,
  type Pfad, type Sprache, type Textstelle,
} from '../../lib/bearbeiten';
import type { Zustand } from './zustand';

/** Texte hierin sind nicht sichtbar, gehören dem Editor oder lassen sich nicht beschreiben */
/** Transkript-Zeilen der Videos bearbeitet videos.ts; [data-ersatz]: Überschrift für Screenreader, wenn der Titel gelöscht ist */
const UNSICHTBAR = 'script, style, template, noscript, textarea, select, option, svg, canvas, video, iframe, [data-be-ui], .bearbeiten-knopf, .horni, [data-vp-zeilen], [data-ersatz]';
/** Elemente, deren Klick etwas tut: dort bearbeitet ein Doppelklick */
const BEDIENUNG = 'a[href], button, label, summary, [role="tab"], [role="button"]';
const KOPF_FUSS = '.site-header, .site-footer, .skip-link, .bearbeiten-knopf';

const glatt = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

export interface Treffer {
  stelle: Textstelle;
  els: HTMLElement[];
  /** bei Texten mit Platzhaltern: was die Website eingesetzt hat */
  werte?: Record<string, string>;
}

export interface RahmenOptionen {
  sprache: Sprache;
  /** Bereiche, die zu dieser Seite gehören (texte.json-Seiten, Lektionsnummer, „wiki“) – gewinnen bei gleichem Text */
  bereiche: string[];
  /** Text in der Seitenleiste zeigen */
  inLeiste: (t: Treffer) => void;
  /** ein Text ist gerade in Bearbeitung (oder nicht mehr: null) */
  fokus: (t: Treffer | null) => void;
  /**
   * Taste in einem eingefügten Feld (wie in einem Textprogramm): Enter → neuer Absatz dahinter, Rücktaste im leeren
   * Feld oder „Feld löschen“ → Feld weg. true: erledigt.
   */
  feldTaste?: (el: HTMLElement, taste: 'enter' | 'weg') => boolean;
}

export interface Rahmen {
  treffer: Treffer[];
  /** Elemente auf den Stand bringen (nach Rückgängig, Seitenleiste …) */
  aktualisieren: (auchFokus?: boolean) => void;
  /** Text auf der Seite zeigen und kurz hervorheben */
  zeigen: (datei: string, pfad: Pfad) => boolean;
  /** alle bearbeitbaren Texte markieren (an/aus) */
  markieren: (an: boolean) => void;
  /**
   * Kopierte Teile der Seite (Duplizieren) an ihre eigenen Texte binden: Die Elemente tragen noch die Bindung der
   * Vorlage, `umrechnen` gibt den Pfad der Kopie (oder null: bleibt). Dazu Felder mit data-be-feld binden.
   */
  binden: (wurzel: HTMLElement, umrechnen: (p: Pfad) => Pfad | null) => void;
  /** Text bearbeiten, Inhalt ausgewählt (neu eingefügtes Feld) */
  bearbeiten: (el: HTMLElement) => void;
  aufraeumen: () => void;
}

const STIL = `
  [data-be-text] { cursor: text; border-radius: 2px; transition: outline-color var(--duration-fast) var(--ease-standard), background-color var(--duration-fast) var(--ease-standard); }
  ${BEDIENUNG.split(', ').map((s) => `${s} [data-be-text], ${s}[data-be-text]`).join(', ')} { cursor: pointer; }
  html[data-be-markieren] [data-be-text] { outline: 1px dashed color-mix(in srgb, var(--action) 55%, transparent); outline-offset: 3px; }
  [data-be-text]:hover { outline: 1.5px dashed var(--action) !important; outline-offset: 3px; }
  [data-be-text][contenteditable] { cursor: text; outline: 2px solid var(--action) !important; outline-offset: 4px; background: color-mix(in srgb, var(--action-soft) 45%, transparent); }
  [data-be-text].be-geaendert:not([contenteditable]) { outline: 2px dotted var(--brass-ink) !important; outline-offset: 3px; }
  [data-be-text].be-gezeigt { outline: 3px solid var(--brass) !important; outline-offset: 5px; background: var(--brass-soft); }
  [data-be-text].be-weg { opacity: 0.4; text-decoration: line-through; }
  /* eingefügte Felder bleiben auch leer greifbar */
  [data-be-feld]:empty { display: revert !important; min-width: 4ch; min-height: 1lh; }
  [data-be-feld]:empty:not([contenteditable])::before { content: 'Leer – hier schreiben'; color: var(--ink-subtle); font-style: italic; }
  .be-leiste, .be-chip { position: absolute; z-index: 2147483000; font: 500 12px/16px var(--font-mono); letter-spacing: 0.02em;
    color: var(--ink-inverse); background: var(--surface-inverse); border-radius: var(--radius-xs); box-shadow: var(--shadow-md); }
  .be-chip { padding: 4px 8px; pointer-events: none; white-space: nowrap; max-width: calc(100vw - 16px); overflow: hidden; text-overflow: ellipsis; }
  .be-leiste { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; padding: 4px 4px 4px 10px; max-width: min(640px, calc(100vw - 16px)); }
  .be-leiste[hidden], .be-chip[hidden] { display: none; }
  .be-leiste__wo { color: var(--air); }
  .be-leiste__sprache { padding: 1px 6px; border-radius: var(--radius-pill); background: var(--brass); color: var(--on-brass); }
  .be-leiste__hinweis { flex-basis: 100%; padding: 2px 0 4px; color: var(--brass); font-family: var(--font-text); font-size: 13px; line-height: 18px; letter-spacing: 0; }
  .be-leiste__hinweis:empty { display: none; }
  .be-leiste button { padding: 5px 8px; border: 0; border-radius: var(--radius-xs); background: transparent; color: inherit; font: inherit; cursor: pointer; }
  .be-leiste button:hover { background: color-mix(in srgb, var(--ink-inverse) 16%, transparent); }
  .be-leiste button:focus-visible { outline: 2px solid var(--air); outline-offset: -2px; }
`;

export function rahmenEinrichten(doc: Document, z: Zustand, o: RahmenOptionen): Rahmen {
  const win = doc.defaultView!;
  const stil = doc.createElement('style');
  stil.dataset.beUi = '';
  stil.textContent = STIL;
  doc.head.append(stil);

  // Externe Links öffnen neben dem Editor
  for (const a of doc.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    try {
      if (new URL(a.href, doc.baseURI).origin !== win.location.origin) a.target = '_blank';
    } catch {
      /* ungültige Adresse */
    }
  }

  // -------------------------------------------------------------------------------------------------------------
  // Texte finden (am Stand der gebauten Website, den das HTML zeigt)
  const alle = textstellen(z.original, o.sprache);
  const genau = new Map<string, Textstelle[]>();
  const vorlagen: { re: RegExp; stelle: Textstelle }[] = [];
  for (const s of alle) {
    const t = glatt(s.anzeige);
    if (!t) continue;
    if (hatPlatzhalter(t)) vorlagen.push({ re: new RegExp(muster(t).source.replaceAll('(.+?)', '(\\S{1,24})')), stelle: s });
    else genau.set(t, [...(genau.get(t) ?? []), s]);
  }
  /** gleicher Text in Abschnitt/Karte und deren Kopie: der Text des Abschnitts und der Karte, in denen er steht */
  const imBlock = (s: Textstelle, el: Element) => {
    if (artVon(s.datei) !== 'texte') return 0;
    const [seite, , ab, , k] = s.pfad as string[];
    const sec = el.closest<HTMLElement>('[data-block-liste="abschnitte"]');
    const karte = el.closest<HTMLElement>('[data-block]:not([data-block-liste="abschnitte"])');
    let b = 0;
    if (sec?.dataset.block === ab && sec.dataset.blockSeite === seite) b += 0.5;
    const id = karte?.dataset.block;
    if (id && (k === id || k.startsWith(`${id}_`))) b += 0.25;
    return b;
  };
  const rang = (s: Textstelle, el: Element) => {
    const imRand = !!el.closest(KOPF_FUSS);
    if (s.bereich === 'allgemein') return imRand ? 4 : 1;
    if (imRand) return 0;
    if (o.bereiche.includes(s.bereich)) return 3 + imBlock(s, el);
    return artVon(s.datei) === 'texte' ? 1 : 2;
  };

  const nachSchluessel = new Map<string, Treffer>();
  for (const el of doc.body.querySelectorAll<HTMLElement>('*')) {
    if (el.closest(UNSICHTBAR) || el.closest('[data-be-feld]')) continue;
    const t = glatt(el.textContent);
    if (!t || t.length > 4000) continue;
    let kandidaten = genau.get(t);
    let werte: Record<string, string> | undefined;
    if (!kandidaten) {
      for (const v of vorlagen) {
        const m = v.re.exec(t);
        if (!m) continue;
        const namen = [...v.stelle.anzeige.matchAll(/\{(\w+)\}/g)].map((x) => x[1]);
        werte = Object.fromEntries(namen.map((n, i) => [n, m[i + 1]]));
        kandidaten = [v.stelle];
        break;
      }
    }
    if (!kandidaten) continue;
    // ein tieferes Element zeigt denselben Text: das ist gemeint
    if ([...el.children].some((k) => glatt(k.textContent) === t && !k.matches(UNSICHTBAR))) continue;
    const s = [...kandidaten].sort((a, b) => rang(b, el) - rang(a, el))[0];
    const k = schluessel(s.datei, s.pfad);
    const tr = nachSchluessel.get(k) ?? { stelle: s, els: [], werte };
    tr.els.push(el);
    nachSchluessel.set(k, tr);
  }
  // Text neben anderem in einem Element („← Technik-Bibliothek“): den Textknoten allein bearbeitbar machen
  const gehen = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const knoten: Text[] = [];
  for (let n = gehen.nextNode(); n; n = gehen.nextNode()) knoten.push(n as Text);
  for (const n of knoten) {
    const t = glatt(n.data);
    const eltern = n.parentElement;
    if (!t || !eltern || eltern.closest('[data-be-text], [data-be-feld]') || eltern.closest(UNSICHTBAR)) continue;
    const kandidaten = genau.get(t);
    if (!kandidaten || glatt(eltern.textContent) === t) continue;
    const huelle = doc.createElement('span');
    huelle.dataset.beHuelle = '';
    n.replaceWith(huelle);
    huelle.append(t);
    const s = [...kandidaten].sort((a, b) => rang(b, huelle) - rang(a, huelle))[0];
    const k = schluessel(s.datei, s.pfad);
    const tr = nachSchluessel.get(k) ?? { stelle: s, els: [] };
    tr.els.push(huelle);
    nachSchluessel.set(k, tr);
  }
  const treffer = [...nachSchluessel.values()];
  const zuEl = new Map<HTMLElement, Treffer>();
  treffer.forEach((tr, i) =>
    tr.els.forEach((el) => {
      el.dataset.beText = String(i);
      zuEl.set(el, tr);
    }),
  );

  // Eingefügte Felder (data-be-feld) und Kopien: Bindung über den Ort auf der Seite statt über den Text
  const TEXTE = Object.keys(z.original).find((d) => artVon(d) === 'texte') ?? 'src/settings/texte.json';
  const ortVonPfad = (p: Pfad) => {
    const [seite, , ab, , k] = p as string[];
    return `${String(z.wert(TEXTE, [seite, 'titel']) ?? seite)} › ${abschnittName(ab)} › ${schluesselName(k)}`;
  };
  const zuordnen = (el: HTMLElement, stelle: Textstelle, werte?: Record<string, string>) => {
    const k = schluessel(stelle.datei, stelle.pfad);
    let tr = nachSchluessel.get(k);
    if (!tr) {
      tr = { stelle, els: [], werte };
      nachSchluessel.set(k, tr);
      treffer.push(tr);
    }
    const vorher = zuEl.get(el);
    if (vorher && vorher !== tr) vorher.els = vorher.els.filter((x) => x !== el);
    if (!tr.els.includes(el)) tr.els.push(el);
    el.dataset.beText = String(treffer.indexOf(tr));
    zuEl.set(el, tr);
    if (!el.closest(BEDIENUNG) && !el.matches(BEDIENUNG) && !el.hasAttribute('tabindex')) el.tabIndex = 0;
  };
  const explizit = (wurzel: HTMLElement) => {
    const els = [...(wurzel.matches('[data-be-feld]') ? [wurzel] : []), ...wurzel.querySelectorAll<HTMLElement>('[data-be-feld]')];
    for (const el of els) {
      const sec = el.closest<HTMLElement>('[data-block-liste="abschnitte"]');
      if (zuEl.has(el) || !sec || el.closest(UNSICHTBAR)) continue;
      const seite = sec.dataset.blockSeite!;
      const pfad: Pfad = [seite, 'abschnitte', sec.dataset.block!, 'texte', el.dataset.beFeld!, o.sprache];
      zuordnen(el, { datei: TEXTE, pfad, sprache: o.sprache, anzeige: '', ort: ortVonPfad(pfad), gruppe: pfad.slice(0, 3), bereich: seite });
    }
  };
  explizit(doc.body);

  // -------------------------------------------------------------------------------------------------------------
  // Werte: Wiki-Einträge können verschoben oder gelöscht sein → über die Sprungmarke (id) finden
  const pfadJetzt = (s: Textstelle): Pfad | null => {
    if (artVon(s.datei) !== 'wiki') return s.pfad;
    const id = (z.original[s.datei] as { id: string }[])[s.pfad[0] as number]?.id;
    const i = (z.daten[s.datei] as { id: string }[]).findIndex((e) => e.id === id);
    return i < 0 ? null : [i, ...s.pfad.slice(1)];
  };
  /** Vorlage, wie sie jetzt gilt (Englisch leer → Deutsch) */
  const vorlage = (s: Textstelle): string => {
    const p = pfadJetzt(s);
    if (!p) return s.anzeige;
    const v = z.wert(s.datei, p);
    if (typeof v === 'string' && (v.trim() || s.sprache === 'de')) return v;
    const de = artVon(s.datei) === 'texte' ? [...p.slice(0, -1), 'de'] : [...p.slice(0, -1), String(p[p.length - 1]).replace(/_en$/, '')];
    return String(z.wert(s.datei, de) ?? '');
  };
  const angezeigt = (tr: Treffer) => (tr.werte ? fuellen(vorlage(tr.stelle), tr.werte) : vorlage(tr.stelle));

  // -------------------------------------------------------------------------------------------------------------
  // Leiste über dem Text, Chip beim Überfahren
  const leiste = doc.createElement('div');
  leiste.className = 'be-leiste';
  leiste.dataset.beUi = '';
  leiste.hidden = true;
  leiste.innerHTML = `<span class="be-leiste__wo"></span><span class="be-leiste__sprache"></span><span class="be-leiste__zahl"></span>
    <button type="button" data-be-a="vorher">Wie vorher</button><button type="button" data-be-a="leiste">In der Seitenleiste</button>
    <button type="button" data-be-a="loeschen"></button>
    <span class="be-leiste__hinweis" role="status"></span>`;
  const chip = doc.createElement('div');
  chip.className = 'be-chip';
  chip.dataset.beUi = '';
  chip.hidden = true;
  doc.body.append(leiste, chip);
  const q = <T extends Element>(s: string) => leiste.querySelector<T>(s)!;

  const ueber = (box: HTMLElement, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const h = box.offsetHeight;
    const oben = r.top - h - 8 >= 0 ? r.top - h - 8 : r.bottom + 8;
    box.style.top = `${oben + win.scrollY}px`;
    box.style.left = `${Math.max(8, Math.min(r.left, win.innerWidth - box.offsetWidth - 8)) + win.scrollX}px`;
  };

  let aktiv: { el: HTMLElement; tr: Treffer; vorher: string } | null = null;
  /** steht der Text in einem eingefügten Feld (eigener Teil, lässt sich ganz löschen)? */
  const imFeld = (el: HTMLElement) => !!el.closest('.feld[data-block-frei]');

  const leisteZeigen = () => {
    if (!aktiv) return;
    const { tr, el } = aktiv;
    const text = glatt(el.textContent);
    q('.be-leiste__wo').textContent = tr.stelle.ort;
    q('.be-leiste__sprache').textContent = tr.stelle.sprache.toUpperCase();
    q('.be-leiste__zahl').textContent = `${text.length} Zeichen`;
    const v = tr.werte ? vorlage(tr.stelle) : undefined;
    const h = hinweise(text, v && hatPlatzhalter(tr.stelle.anzeige) ? tr.stelle.anzeige : undefined);
    if (!text) h.unshift(tr.stelle.sprache === 'en' ? 'Leer: Die Seite zeigt dann den deutschen Text.' : 'Leer: An dieser Stelle steht dann nichts.');
    q('.be-leiste__hinweis').textContent = h.join(' · ');
    const p = pfadJetzt(tr.stelle);
    q<HTMLButtonElement>('[data-be-a="vorher"]').hidden = !p || !z.geaendert(tr.stelle.datei, p);
    const loesch = q<HTMLButtonElement>('[data-be-a="loeschen"]');
    loesch.textContent = imFeld(el) ? 'Feld löschen' : 'Text löschen';
    loesch.hidden = artVon(tr.stelle.datei) !== 'texte' || (!text && !imFeld(el));
    leiste.hidden = false;
    ueber(leiste, el);
  };

  // -------------------------------------------------------------------------------------------------------------
  // Bearbeiten
  const starten = (el: HTMLElement, caretAmEnde: boolean) => {
    const tr = zuEl.get(el);
    if (!tr || !pfadJetzt(tr.stelle)) return;
    if (aktiv?.el === el) return;
    if (aktiv) beenden();
    const v = vorlage(tr.stelle);
    aktiv = { el, tr, vorher: v };
    if (tr.werte) el.textContent = v; // Vorlage mit {n} zeigen
    try {
      el.contentEditable = 'plaintext-only';
    } catch {
      el.contentEditable = 'true';
    }
    el.spellcheck = true;
    el.lang = tr.stelle.sprache;
    el.focus({ preventScroll: true });
    if (caretAmEnde) {
      const sel = win.getSelection();
      sel?.selectAllChildren(el);
      sel?.collapseToEnd();
    }
    chip.hidden = true;
    leisteZeigen();
    o.fokus(tr);
  };

  const beenden = () => {
    if (!aktiv) return;
    const { el, tr } = aktiv;
    aktiv = null;
    el.removeAttribute('contenteditable');
    el.removeAttribute('spellcheck');
    const p = pfadJetzt(tr.stelle);
    if (p) {
      const w = z.wert(tr.stelle.datei, p);
      if (typeof w === 'string' && w !== w.trim()) z.setze(tr.stelle.datei, p, w.trim());
    }
    leiste.hidden = true;
    aktualisieren();
    o.fokus(null);
  };

  const schreiben = (el: HTMLElement) => {
    const tr = zuEl.get(el);
    const p = tr && pfadJetzt(tr.stelle);
    if (!tr || !p) return;
    // Text wie gespeichert: aus dem Inhalt (nicht innerText, das CSS-Großschreibung übernähme), ohne Zeilenumbrüche
    const wert = (el.textContent ?? '').replace(/\s+/g, ' ').replace(/^ /, '');
    z.setze(tr.stelle.datei, p, wert, el);
    leisteZeigen();
  };

  const ziel = (e: Event) => (e.target instanceof win.Element ? (e.target as Element).closest<HTMLElement>('[data-be-text]') : null);

  const ab = new AbortController();
  const an = <K extends keyof DocumentEventMap>(typ: K, fn: (e: DocumentEventMap[K]) => void, capture = true) =>
    doc.addEventListener(typ, fn as EventListener, { capture, signal: ab.signal });

  const mac = /Mac|iPhone|iPad/.test(win.navigator.platform);
  const mod = (e: MouseEvent | KeyboardEvent) => (mac ? e.metaKey : e.ctrlKey);
  /** Cursor an die Stelle unter dem Zeiger (auch in Links und Knöpfen, die selbst keinen Cursor setzen) */
  const cursorBei = (x: number, y: number) => {
    const d = doc as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };
    const sel = win.getSelection();
    const pos = d.caretPositionFromPoint?.(x, y);
    const r = pos ? null : doc.caretRangeFromPoint?.(x, y);
    if (pos && aktiv?.el.contains(pos.offsetNode)) sel?.collapse(pos.offsetNode, pos.offset);
    else if (r && aktiv?.el.contains(r.startContainer)) sel?.collapse(r.startContainer, r.startOffset);
  };

  // Wie in einem Textprogramm: ein Klick setzt den Cursor in den Text – auch in Links und Knöpfen.
  // Strg+Klick (Mac: ⌘+Klick) bedient die Seite wie sonst: Link öffnen, Reiter wechseln.
  an('mousedown', (e) => {
    const el = ziel(e);
    if (aktiv && !aktiv.el.contains(e.target as Node) && !leiste.contains(e.target as Node)) beenden();
    if (!el || e.button !== 0 || mod(e)) return;
    if (el.closest(BEDIENUNG) || el.matches(BEDIENUNG)) {
      if (aktiv?.el === el) return;
      e.preventDefault();
      starten(el, true);
      cursorBei(e.clientX, e.clientY);
    } else {
      starten(el, false);
    }
  });
  an('click', (e) => {
    const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href]');
    if (mod(e)) {
      // Strg+Klick: dem Link folgen (im Editor, externe Links in neuem Tab)
      if (a && a.target !== '_blank') {
        e.preventDefault();
        win.location.assign(a.href);
      }
      return;
    }
    // ein Klick auf Text bearbeitet nur; Links führen nirgendwohin (Navigation: Strg+Klick oder „Seite“ oben)
    if (ziel(e) || (aktiv && aktiv.el.contains(e.target as Node)) || a) {
      e.preventDefault();
      if (ziel(e) || aktiv?.el.contains(e.target as Node)) e.stopPropagation();
    }
  });
  an('input', (e) => {
    if (aktiv && e.target === aktiv.el) schreiben(aktiv.el);
  });
  an('keydown', (e) => {
    if (!aktiv) {
      // Tastatur: F2 auf einem Link oder Knopf mit Text bearbeitet ihn
      const fokus = doc.activeElement as HTMLElement | null;
      const el = fokus?.matches?.('[data-be-text]') ? fokus : fokus?.querySelector?.<HTMLElement>('[data-be-text]');
      if (e.key === 'F2' && el) {
        e.preventDefault();
        starten(el, true);
      }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (imFeld(aktiv.el) && !e.shiftKey && o.feldTaste?.(aktiv.el, 'enter')) return;
      aktiv.el.blur();
      beenden();
    } else if (e.key === 'Backspace' && !glatt(aktiv.el.textContent) && imFeld(aktiv.el)) {
      if (o.feldTaste?.(aktiv.el, 'weg')) e.preventDefault();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      const { el, tr, vorher } = aktiv;
      const p = pfadJetzt(tr.stelle);
      if (p) z.setze(tr.stelle.datei, p, vorher);
      el.textContent = vorher;
      el.blur();
      beenden();
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.stopPropagation(); // Knöpfe auf der Seite (Reiter, Regler) nicht auslösen
    }
  });
  an('keyup', (e) => {
    if (aktiv && e.key === ' ') e.preventDefault();
  });
  an('focusout', (e) => {
    if (aktiv && e.target === aktiv.el && !leiste.contains(e.relatedTarget as Node)) beenden();
  });
  an('paste', (e) => {
    // nur Text einfügen (für Browser ohne plaintext-only)
    if (!aktiv || !aktiv.el.contains(e.target as Node)) return;
    e.preventDefault();
    const text = e.clipboardData?.getData('text/plain').replace(/\s+/g, ' ') ?? '';
    doc.execCommand('insertText', false, text);
  });
  // Tastatur: Texte außerhalb von Links und Knöpfen sind mit Tab erreichbar und starten beim Fokus
  for (const [el] of zuEl) if (!el.closest(BEDIENUNG) && !el.matches(BEDIENUNG) && !el.hasAttribute('tabindex')) el.tabIndex = 0;
  an('focusin', (e) => {
    const el = e.target as HTMLElement;
    if (zuEl.has(el) && !el.closest(BEDIENUNG) && !el.matches(BEDIENUNG)) starten(el, true);
  });
  an('mouseover', (e) => {
    const el = ziel(e);
    if (!el || aktiv?.el === el) {
      chip.hidden = true;
      return;
    }
    const tr = zuEl.get(el)!;
    const link = el.closest('a[href]');
    chip.textContent = `${tr.stelle.ort}${link ? ` · ${mac ? '⌘' : 'Strg'}+Klick öffnet den Link` : ''}`;
    chip.hidden = false;
    ueber(chip, el);
  });
  an('mouseout', (e) => {
    if (ziel(e) && !ziel(e)?.contains(e.relatedTarget as Node)) chip.hidden = true;
  });
  leiste.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLElement>('[data-be-a]')?.dataset.beA;
    if (!aktiv || !a) return;
    const { tr, el } = aktiv;
    if (a === 'vorher') {
      const p = pfadJetzt(tr.stelle);
      if (p) z.zuruecksetzen(tr.stelle.datei, p);
      el.textContent = vorlage(tr.stelle);
      leisteZeigen();
      el.focus();
    } else if (a === 'loeschen') {
      if (imFeld(el)) {
        o.feldTaste?.(el, 'weg');
        return;
      }
      // fester Text: in beiden Sprachen leer, dann lässt die Website ihn weg (Strg+Z holt ihn zurück)
      const basis = tr.stelle.pfad.slice(0, -1);
      beenden();
      z.stapel(() => {
        z.setze(tr.stelle.datei, [...basis, 'de'], '');
        z.setze(tr.stelle.datei, [...basis, 'en'], '');
      });
    } else {
      o.inLeiste(tr);
    }
  });
  const neuSetzen = () => {
    if (aktiv) leisteZeigen();
  };
  win.addEventListener('resize', neuSetzen, { signal: ab.signal });
  win.addEventListener('scroll', () => (chip.hidden = true), { signal: ab.signal, passive: true });

  // -------------------------------------------------------------------------------------------------------------
  function aktualisieren(auchFokus = false) {
    for (const tr of treffer) {
      const p = pfadJetzt(tr.stelle);
      const weg = !p;
      const geaendert = !!p && !gleich(z.wert(tr.stelle.datei, p), z.vorher(tr.stelle.datei, p));
      for (const el of tr.els) {
        el.classList.toggle('be-weg', weg);
        el.classList.toggle('be-geaendert', geaendert);
        if (aktiv?.el === el && !auchFokus) continue;
        const soll = aktiv?.el === el ? vorlage(tr.stelle) : angezeigt(tr);
        if (glatt(el.textContent) !== glatt(soll)) el.textContent = soll;
      }
    }
    if (aktiv) leisteZeigen();
  }

  const markieren = (an: boolean) => doc.documentElement.toggleAttribute('data-be-markieren', an);

  const zeigen = (datei: string, pfad: Pfad) => {
    const tr = treffer.find((t) => t.stelle.datei === datei && gleich(pfadJetzt(t.stelle), pfad));
    const el = tr?.els.find((e) => e.getClientRects().length) ?? tr?.els[0];
    if (!el) return false;
    el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
    el.classList.add('be-gezeigt');
    win.setTimeout(() => el.classList.remove('be-gezeigt'), 1400);
    return true;
  };

  const beiAenderung = (e: Event) => {
    const { quelle, verlauf } = (e as CustomEvent<{ quelle?: unknown; verlauf?: boolean }>).detail;
    if (quelle && aktiv && quelle === aktiv.el) {
      // andere Stellen mit demselben Text gleich mitziehen
      for (const el of aktiv.tr.els) if (el !== aktiv.el) el.textContent = angezeigt(aktiv.tr);
      aktiv.el.classList.toggle('be-geaendert', true);
      return;
    }
    aktualisieren(!!verlauf);
  };
  z.addEventListener('aenderung', beiAenderung);

  aktualisieren();

  const binden = (wurzel: HTMLElement, umrechnen: (p: Pfad) => Pfad | null) => {
    for (const el of wurzel.querySelectorAll<HTMLElement>('[data-be-text]')) {
      const alt = treffer[Number(el.dataset.beText)];
      if (!alt) continue;
      const p = artVon(alt.stelle.datei) === 'texte' ? umrechnen(alt.stelle.pfad) : null;
      const stelle = p && !gleich(p, alt.stelle.pfad) ? { ...alt.stelle, pfad: p, ort: ortVonPfad(p), gruppe: p.slice(0, 3) } : alt.stelle;
      zuordnen(el, stelle, alt.werte);
    }
    explizit(wurzel);
    aktualisieren();
  };
  const bearbeiten = (el: HTMLElement) => {
    if (!zuEl.has(el)) return;
    starten(el, true);
    win.getSelection()?.selectAllChildren(el);
  };

  return {
    treffer,
    aktualisieren,
    zeigen,
    markieren,
    binden,
    bearbeiten,
    aufraeumen: () => {
      ab.abort();
      z.removeEventListener('aenderung', beiAenderung);
    },
  };
}
