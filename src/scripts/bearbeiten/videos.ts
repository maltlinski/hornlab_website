/**
 * Videos auf der Seite im Rahmen des Editors (Lektionsseiten):
 * - am Player und an „Video folgt“ ein Knopf „Video bearbeiten“ bzw. „Video hochladen“ (öffnet das Video-Fenster,
 *   studio.ts); eine Videodatei lässt sich auch direkt auf den Player ziehen.
 * - Zeilen des Transkripts: ein Klick schreibt (wie Texte), Strg/⌘+Klick springt im Video an die Stelle.
 * - Vorschau: neues Video, Standbild und geänderte Zeilen zeigt der Player gleich (der Player liest die Zeilen über
 *   das Ereignis „vp-zeilen“ neu, src/scripts/videoplayer.ts).
 * Erkannt werden Videos am Attribut data-video-ort="<Lektion>|<Index>" (src/views/LektionView.astro).
 */
import { vttPfad, type Sprache } from '../../lib/bearbeiten';
import { zeitText } from '../../lib/vtt';
import { dateiUrl, lektionDatei, transkript, transkriptSetzen, videoHochladen, videoInfo, type VideoKontext } from './studio';

const STIL = `
  .be-vknopf { position: absolute; z-index: 5; top: 12px; right: 12px; display: inline-flex; align-items: center; gap: 6px;
    padding: 6px 12px; border: 0; border-radius: var(--radius-pill); background: var(--surface-inverse); color: var(--ink-inverse);
    font: 500 13px/18px var(--font-text); box-shadow: var(--shadow-md); cursor: pointer; }
  .be-vknopf:hover { background: var(--action); color: var(--on-action); }
  .be-vknopf:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  .be-vknopf svg { width: 16px; height: 16px; }
  [data-be-vort] { position: relative; }
  .be-vziel { outline: 3px dashed var(--action) !important; outline-offset: 4px; }
  .be-vvorschau { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; background: var(--surface-sunken); border-radius: inherit; }
  .vp__zeile .vp__satz { cursor: text; border-radius: 2px; }
  .vp__zeile .vp__satz:hover { outline: 1.5px dashed var(--action); outline-offset: 2px; }
  .vp__satz[contenteditable] { outline: 2px solid var(--action) !important; outline-offset: 3px; background: color-mix(in srgb, var(--action-soft) 45%, transparent); color: var(--ink); }
  .vp__satz.be-geaendert:not([contenteditable]) { outline: 2px dotted var(--brass-ink); outline-offset: 2px; }
`;
const STIFT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';

export interface VideosOptionen {
  /** Video-Fenster öffnen */
  oeffnen: (lektion: string, i: number) => void;
  sprache: Sprache;
}

export function videosEinrichten(doc: Document, k: VideoKontext, o: VideosOptionen) {
  const { z } = k;
  const win = doc.defaultView!;
  const orte = [...doc.querySelectorAll<HTMLElement>('[data-video-ort]')];
  if (!orte.length) return { aufraeumen: () => {} };
  const stil = doc.createElement('style');
  stil.dataset.beUi = '';
  stil.textContent = STIL;
  doc.head.append(stil);
  const ab = new AbortController();
  const mac = /Mac|iPhone|iPad/.test(win.navigator.platform);
  const mod = (e: MouseEvent) => (mac ? e.metaKey : e.ctrlKey);

  interface Ort { el: HTMLElement; lektion: string; i: number; flaeche: HTMLElement; vp: HTMLElement | null; gezeigt: string; zeilen: string }
  const liste: Ort[] = orte.map((el) => {
    const [nr, n] = el.dataset.videoOrt!.split('|');
    const vp = el.querySelector<HTMLElement>('[data-videoplayer]');
    const flaeche = (vp?.querySelector<HTMLElement>('.vp__buehne') ?? el.querySelector<HTMLElement>('.video'))!;
    return { el, lektion: lektionDatei(nr), i: Number(n), flaeche, vp, gezeigt: '', zeilen: '' };
  });

  for (const ort of liste) {
    if (!ort.flaeche) continue;
    ort.flaeche.dataset.beVort = '';
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'be-vknopf';
    b.dataset.beUi = '';
    b.innerHTML = `${STIFT}<span></span>`;
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      o.oeffnen(ort.lektion, ort.i);
    }, { signal: ab.signal });
    b.addEventListener('mousedown', (e) => e.stopPropagation(), { signal: ab.signal });
    ort.flaeche.append(b);
    // Video direkt hineinziehen
    ort.flaeche.addEventListener('dragover', (e) => {
      if (![...(e.dataTransfer?.items ?? [])].some((x) => x.kind === 'file')) return;
      e.preventDefault();
      ort.flaeche.classList.add('be-vziel');
    }, { signal: ab.signal });
    ort.flaeche.addEventListener('dragleave', () => ort.flaeche.classList.remove('be-vziel'), { signal: ab.signal });
    ort.flaeche.addEventListener('drop', async (e) => {
      e.preventDefault();
      ort.flaeche.classList.remove('be-vziel');
      const f = e.dataTransfer?.files[0];
      if (!f) return;
      const r = await videoHochladen(k, ort.lektion, ort.i, f);
      if (!r.gut) win.alert(r.text);
      o.oeffnen(ort.lektion, ort.i);
    }, { signal: ab.signal });
  }

  // ---------------------------------------------------------------------------------------------------------------
  // Transkript: Zeilen als <div> (in Knöpfen lässt sich kein Text bearbeiten), ein Klick schreibt

  const sprachen = (vp: HTMLElement) => [...vp.querySelectorAll<HTMLOListElement>('[data-vp-zeilen]')];
  const zeilenSetzen = (ort: Ort) => {
    if (!ort.vp) return;
    const { basis } = videoInfo(k, ort.lektion, ort.i);
    const schl = (['de', 'en'] as Sprache[]).map((s) => JSON.stringify(transkript(z, basis, s)?.zeilen ?? null)).join('|');
    if (schl === ort.zeilen) return;
    ort.zeilen = schl;
    for (const ol of sprachen(ort.vp)) {
      const s = ol.dataset.vpZeilen as Sprache;
      const tr = transkript(z, basis, s);
      if (!tr) continue; // Datei gibt es nicht und ist nicht angelegt: so lassen, wie gebaut
      const vorher = z.vorher(vttPfad(basis, s), []) as typeof tr | null;
      // Stile des Players gelten nur mit seinem Kennzeichen (data-astro-cid-…): an die neuen Elemente mitgeben
      const cid = [...ol.attributes].find((a) => a.name.startsWith('data-astro-cid'))?.name;
      const el = <K extends keyof HTMLElementTagNameMap>(tag: K) => {
        const x = doc.createElement(tag);
        if (cid) x.setAttribute(cid, '');
        return x;
      };
      const sortiert = tr.zeilen.map((zl, n) => ({ ...zl, n })).sort((a, b) => a.start - b.start);
      ol.replaceChildren(...sortiert.map((zl, j) => {
        const li = el('li');
        const d = el('div');
        d.className = 'vp__zeile';
        d.dataset.start = String(zl.start);
        d.dataset.ende = String(sortiert[j + 1]?.start ?? (tr.schluss > zl.start ? tr.schluss : zl.start + 4));
        d.dataset.beZeile = String(zl.n);
        const marke = el('span');
        marke.className = 'vp__marke timecode';
        marke.textContent = zeitText(zl.start);
        const satz = el('span');
        satz.className = 'vp__satz';
        satz.textContent = zl.text;
        satz.classList.toggle('be-geaendert', vorher?.zeilen[zl.n]?.text !== zl.text);
        d.append(marke, satz);
        li.append(d);
        return li;
      }));
      if (!sortiert.length) {
        const li = el('li');
        li.className = 'vp__leer caption';
        li.textContent = s === 'de' ? 'Noch kein Transkript.' : 'No transcript yet.';
        ol.append(li);
      }
    }
    ort.vp.dispatchEvent(new CustomEvent('vp-zeilen'));
  };

  let aktiv: { satz: HTMLElement; ort: Ort; s: Sprache; n: number; vorher: string } | null = null;
  const beenden = () => {
    if (!aktiv) return;
    aktiv.satz.removeAttribute('contenteditable');
    aktiv = null;
  };
  const satzVon = (e: Event) => (e.target instanceof win.Element ? (e.target as Element).closest<HTMLElement>('.vp__satz') : null);

  doc.addEventListener('mousedown', (e) => {
    const satz = satzVon(e);
    if (aktiv && satz !== aktiv.satz) beenden();
    if (!satz || mod(e) || e.button !== 0) return;
    const zeile = satz.closest<HTMLElement>('[data-be-zeile]');
    const ort = liste.find((x) => x.vp?.contains(satz));
    if (!zeile || !ort || aktiv?.satz === satz) return;
    e.stopPropagation();
    const s = (satz.closest<HTMLElement>('[data-vp-zeilen]')!.dataset.vpZeilen ?? 'de') as Sprache;
    aktiv = { satz, ort, s, n: Number(zeile.dataset.beZeile), vorher: satz.textContent ?? '' };
    try {
      satz.contentEditable = 'plaintext-only';
    } catch {
      satz.contentEditable = 'true';
    }
    satz.spellcheck = true;
    satz.lang = s;
    win.setTimeout(() => satz.focus(), 0);
  }, { capture: true, signal: ab.signal });
  doc.addEventListener('click', (e) => {
    const zeile = (e.target as Element).closest?.('[data-vp-zeilen]');
    if (!zeile || mod(e)) return; // Strg+Klick: der Player springt an die Stelle
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true, signal: ab.signal });
  doc.addEventListener('input', (e) => {
    if (!aktiv || e.target !== aktiv.satz) return;
    const { basis } = videoInfo(k, aktiv.ort.lektion, aktiv.ort.i);
    transkriptSetzen(z, basis, aktiv.s, ['zeilen', aktiv.n, 'text'], (aktiv.satz.textContent ?? '').replace(/\s+/g, ' ').replace(/^ /, ''), aktiv.satz);
    aktiv.satz.classList.add('be-geaendert');
  }, { capture: true, signal: ab.signal });
  doc.addEventListener('keydown', (e) => {
    if (!aktiv || e.target !== aktiv.satz) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      aktiv.satz.blur();
      beenden();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      const { basis } = videoInfo(k, aktiv.ort.lektion, aktiv.ort.i);
      transkriptSetzen(z, basis, aktiv.s, ['zeilen', aktiv.n, 'text'], aktiv.vorher);
      aktiv.satz.textContent = aktiv.vorher;
      aktiv.satz.blur();
      beenden();
    } else {
      e.stopPropagation(); // Tasten des Players (Leertaste, Pfeile) nicht auslösen
    }
  }, { capture: true, signal: ab.signal });
  doc.addEventListener('focusout', (e) => {
    if (aktiv && e.target === aktiv.satz) beenden();
  }, { capture: true, signal: ab.signal });

  // ---------------------------------------------------------------------------------------------------------------
  // Vorschau auf den Stand bringen

  function aktualisieren() {
    for (const ort of liste) {
      const { namen, poster } = videoInfo(k, ort.lektion, ort.i);
      const knopfText = ort.el.querySelector('.be-vknopf span');
      if (knopfText) knopfText.textContent = namen.length ? 'Video bearbeiten' : 'Video hochladen';
      const schl = `${namen.join(',')}|${poster ?? ''}`;
      if (ort.gezeigt && schl !== ort.gezeigt) {
        const video = ort.vp?.querySelector<HTMLVideoElement>('video') ?? ort.flaeche.querySelector<HTMLVideoElement>('.be-vvorschau');
        if (video) {
          video.querySelectorAll('source').forEach((s) => s.remove());
          if (namen[0]) video.src = dateiUrl(k, namen[0]);
          else video.removeAttribute('src');
          if (poster) video.poster = dateiUrl(k, poster);
          else video.removeAttribute('poster');
          video.load();
        } else if (namen[0]) {
          // „Video folgt“ → Vorschau des neuen Videos
          const v = doc.createElement('video');
          v.className = 'be-vvorschau';
          v.controls = true;
          v.src = dateiUrl(k, namen[0]);
          if (poster) v.poster = dateiUrl(k, poster);
          ort.flaeche.append(v);
          ort.flaeche.querySelector('.be-vknopf') && ort.flaeche.append(ort.flaeche.querySelector('.be-vknopf')!);
        }
      }
      ort.gezeigt = schl;
      if (!aktiv || aktiv.ort !== ort) zeilenSetzen(ort);
    }
  }
  const beiAenderung = (e: Event) => {
    const { quelle } = (e as CustomEvent<{ quelle?: unknown }>).detail;
    if (aktiv && quelle === aktiv.satz) return;
    aktualisieren();
  };
  z.addEventListener('aenderung', beiAenderung);
  aktualisieren();

  return {
    aufraeumen: () => {
      ab.abort();
      z.removeEventListener('aenderung', beiAenderung);
    },
  };
}
