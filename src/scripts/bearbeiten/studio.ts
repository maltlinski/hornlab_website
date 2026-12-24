/**
 * Video-Fenster des Editors („Video bearbeiten“): ein Video einer Lektion mit allem, was dazugehört.
 *
 * - links das Video zur Vorschau (mit Untertiteln): austauschen (Datei wählen oder hineinziehen), Standbild von der
 *   aktuellen Stelle oder als Bild, Video entfernen („Video folgt“). Die Dauer stellt sich von selbst ein.
 * - rechts Transkript und Untertitel (eine Datei, Deutsch und Englisch): Zeilen mit Startzeit, jede läuft bis zur
 *   nächsten. ⏱ übernimmt die Stelle im Video, ▶ spielt von dort, Enter legt eine Zeile an, Rücktaste in einer leeren
 *   Zeile löscht sie. Untertitel-Dateien anderer Programme (.vtt, .srt) lassen sich laden.
 *
 * Alles geht sofort in den Zustand (Rückgängig wie überall); hochgeladene Dateien liegen bis zum Veröffentlichen im
 * Browser (dateien.ts). Ablauf: docs/bearbeiten.md#videos.
 */
import { holen, kopie, setzen, vttPfad, type Pfad, type Sprache } from '../../lib/bearbeiten';
import { transkriptAus, vttKopf, vttSchreiben, zeitGenau, zeitLesen, zeitText, type Transkript } from '../../lib/vtt';
import { uploads } from './dateien';
import { h } from './formular';
import type { Zustand } from './zustand';

export const MAX_MB = 95;
const WARN_MB = 40;
const PHASE: Record<string, string> = { understand: 'Understand', explore: 'Explore', train: 'Train', apply: 'Apply' };

export interface Video {
  nummer?: string;
  titel?: string;
  phase?: string;
  dauer?: string;
  datei?: string;
  video?: string;
  poster?: string;
}

export interface VideoKontext {
  z: Zustand;
  /** Basis der Website („/“ oder „/hornlab/“) */
  base: string;
  /** Dateien in public/videos/ beim Bauen */
  vorhanden: Set<string>;
}

export const lektionDatei = (nummer: string) => `src/content/lektionen/${nummer}.yaml`;

/** Angaben eines Videos im jetzigen Stand und die Dateien dazu */
export function videoInfo(k: VideoKontext, lektion: string, i: number) {
  const v = (k.z.wert(lektion, ['videos', i]) ?? {}) as Video;
  const nr = String(k.z.wert(lektion, ['nummer']) ?? lektion.replace(/\D/g, ''));
  const basis = v.datei || `${nr}-${i + 1}`;
  const namen = v.video ? [v.video] : v.datei ? [`${v.datei}.webm`, `${v.datei}.mp4`].filter((n) => k.vorhanden.has(n)) : [];
  const poster = v.poster ?? (v.datei && k.vorhanden.has(`${v.datei}-poster.webp`) ? `${v.datei}-poster.webp` : undefined);
  return { v, nr, basis, namen, poster };
}

/** Adresse einer Datei in public/videos/: hochgeladen (noch im Browser) oder auf der Website */
export const dateiUrl = (k: VideoKontext, name: string) => uploads.urlJetzt(`public/videos/${name}`) ?? `${k.base}videos/${encodeURIComponent(name)}`;
export const istHochgeladen = (name: string) => uploads.pfade.has(`public/videos/${name}`);

/** freier Dateiname: 01-1.webm, sonst 01-1-2.webm … (nichts wird überschrieben) */
function freierName(k: VideoKontext, stamm: string, ext: string) {
  for (let n = 1; ; n++) {
    const name = `${stamm}${n > 1 ? `-${n}` : ''}.${ext}`;
    if (!k.vorhanden.has(name) && !istHochgeladen(name)) return name;
  }
}

// -----------------------------------------------------------------------------------------------------------------
// Transkript

export const transkript = (z: Zustand, basis: string, s: Sprache) => (z.wert(vttPfad(basis, s), []) as Transkript | null) ?? null;

/** In ein Transkript schreiben; gibt es die Datei noch nicht, entsteht sie */
export function transkriptSetzen(z: Zustand, basis: string, s: Sprache, pfad: Pfad, wert: unknown, quelle?: unknown, schluss = 0) {
  const datei = vttPfad(basis, s);
  z.anmelden(datei);
  if (!z.wert(datei, [])) z.setze(datei, [], setzen({ zeilen: [], schluss }, pfad, wert), quelle);
  else z.setze(datei, pfad, wert, quelle);
}

const sekunden = (dauer?: string) => {
  const m = /^(\d+):(\d{2})$/.exec(dauer ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};

// -----------------------------------------------------------------------------------------------------------------
// Dateien übernehmen

/** Dauer eines Videos (und ob der Browser es abspielen kann) */
function pruefen(datei: Blob): Promise<number> {
  return new Promise((ok, fehler) => {
    const v = document.createElement('video');
    const url = URL.createObjectURL(datei);
    const ende = (f?: string) => {
      clearTimeout(uhr);
      URL.revokeObjectURL(url);
      if (f) fehler(new Error(f));
      else ok(v.duration);
    };
    const uhr = setTimeout(() => ende('zeit'), 15000);
    v.preload = 'metadata';
    v.muted = true;
    v.onloadedmetadata = () => ende();
    v.onerror = () => ende('format');
    v.src = url;
  });
}

/** Video austauschen (oder das erste hochladen). Gibt eine Meldung zurück. */
export async function videoHochladen(k: VideoKontext, lektion: string, i: number, datei: File): Promise<{ gut: boolean; text: string }> {
  const name = datei.name.toLowerCase();
  const webm = name.endsWith('.webm') || datei.type === 'video/webm';
  if (!webm && !/\.(mp4|m4v)$/.test(name) && datei.type !== 'video/mp4') {
    return { gut: false, text: 'Bitte ein Video als MP4 oder WebM wählen. Andere Formate (etwa MOV vom iPhone) vorher als MP4 speichern.' };
  }
  const mb = datei.size / 1024 / 1024;
  if (mb > MAX_MB) {
    return { gut: false, text: `Das Video ist ${Math.round(mb)} MB groß, höchstens ${MAX_MB} MB gehen. Bitte kürzer oder in geringerer Auflösung speichern.` };
  }
  // Typ fest setzen, nicht aus der Datei übernehmen: so gilt ihr Inhalt im Browser immer nur als Video
  const video = new Blob([datei], { type: webm ? 'video/webm' : 'video/mp4' });
  let dauer: number;
  try {
    dauer = await pruefen(video);
  } catch {
    return { gut: false, text: 'Dieses Video kann der Browser nicht abspielen. Bitte als MP4 (H.264) oder WebM speichern.' };
  }
  const { v, basis } = videoInfo(k, lektion, i);
  const neu = freierName(k, basis, webm ? 'webm' : 'mp4');
  await uploads.speichern(`public/videos/${neu}`, video);
  const s = Math.round(Number.isFinite(dauer) ? dauer : 0);
  k.z.stapel(() => {
    if (!v.datei) k.z.setze(lektion, ['videos', i, 'datei'], basis);
    k.z.setze(lektion, ['videos', i, 'video'], neu);
    if (s > 0) k.z.setze(lektion, ['videos', i, 'dauer'], zeitText(s));
  });
  return {
    gut: true,
    text: `Neues Video übernommen${s > 0 ? ` (${zeitText(s)})` : ''}. Es geht mit „Veröffentlichen“ auf die Website.${mb > WARN_MB ? ' Große Videos brauchen dabei etwas Zeit.' : ''}`,
  };
}

/** Bild (aus dem Video oder einer Datei) als Standbild (WebP, höchstens 1920 px breit) */
async function standbildSetzen(k: VideoKontext, lektion: string, i: number, quelle: CanvasImageSource, breite: number, hoehe: number) {
  const f = Math.min(1, 1920 / breite);
  const c = document.createElement('canvas');
  c.width = Math.round(breite * f);
  c.height = Math.round(hoehe * f);
  c.getContext('2d')!.drawImage(quelle, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/webp', 0.86));
  if (!blob) throw new Error('bild');
  const { basis } = videoInfo(k, lektion, i);
  const name = freierName(k, `${basis}-poster`, 'webp');
  await uploads.speichern(`public/videos/${name}`, blob);
  k.z.setze(lektion, ['videos', i, 'poster'], name);
}

// -----------------------------------------------------------------------------------------------------------------
// Fenster

const SVG: Record<string, string> = {
  uhr: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 1.5M9.5 3h5"/>',
  spielen: '<path d="M8 5.5v13l10.5-6.5z"/>',
  weg: '<path d="M6 6l12 12M18 6L6 18"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10.5l5-3v9l-5-3"/>',
  bild: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M20.5 16l-5-5-8.5 8"/>',
  laden: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const icon = (n: string) => {
  const s = h('span', { class: 'be-st-icon', 'aria-hidden': 'true' });
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${SVG[n]}</svg>`;
  return s;
};
const knopf = (text: string, attr: Record<string, string | boolean>, art: 'secondary' | 'quiet' = 'secondary', ic?: string) =>
  h('button', { type: 'button', class: `hl-btn hl-btn--${art} hl-btn--s`, ...attr }, ic ? icon(ic) : null, h('span', { text }));

export interface Studio {
  oeffnen: (lektion: string, i: number, sprache: Sprache) => void;
  /** offen für dieses Video? */
  offenFuer: () => { lektion: string; i: number } | null;
}

export function studioEinrichten(k: VideoKontext): Studio {
  const { z } = k;
  const dialog = h('dialog', { class: 'be-studio', 'aria-labelledby': 'be-st-titel', 'data-be-studio-dialog': '' });
  document.body.append(dialog);

  let ort: { lektion: string; i: number } | null = null;
  let sprache: Sprache = 'de';
  let spurUrl = '';

  // feste Teile, einmal gebaut
  const titel = h('h2', { class: 'heading-4', id: 'be-st-titel' });
  const unter = h('p', { class: 'caption be-st-unter' });
  const buehne = h('div', { class: 'be-st-buehne', 'data-be-st-buehne': '' });
  const video = h('video', { class: 'be-st-video', controls: true, playsinline: true, preload: 'metadata', crossorigin: 'anonymous' });
  const leer = h('div', { class: 'be-st-leer' }, icon('video'), h('p', { class: 'body-s', text: 'Noch kein Video. Zieh eine Videodatei hierher oder wähl eine aus.' }));
  buehne.append(video, leer);
  const info = h('p', { class: 'caption be-st-info', 'data-be-st-info': '' });
  const meldung = h('p', { class: 'body-s be-st-meldung', role: 'status', 'data-be-st-meldung': '' });
  const videoWahl = h('input', { type: 'file', accept: 'video/mp4,video/webm,.mp4,.m4v,.webm', hidden: true, 'data-be-st-videodatei': '' });
  const bildWahl = h('input', { type: 'file', accept: 'image/*', hidden: true, 'data-be-st-bilddatei': '' });
  const vttWahl = h('input', { type: 'file', accept: '.vtt,.srt,text/vtt', hidden: true, 'data-be-st-vttdatei': '' });
  const austauschen = knopf('Video austauschen', { 'data-be-st': 'video' }, 'secondary', 'video');
  const standbild = knopf('Standbild von dieser Stelle', { 'data-be-st': 'standbild' }, 'secondary', 'bild');
  const bildLaden = knopf('Standbild als Bild', { 'data-be-st': 'bild' }, 'quiet', 'laden');
  const entfernen = knopf('Video entfernen', { 'data-be-st': 'entfernen' }, 'quiet', 'weg');
  const schalter = h('div', { class: 'be-schalter', role: 'group', 'aria-label': 'Sprache des Transkripts' },
    h('button', { type: 'button', class: 'label', 'aria-pressed': 'true', 'data-be-st-sprache': 'de', text: 'DE' }),
    h('button', { type: 'button', class: 'label', 'aria-pressed': 'false', 'data-be-st-sprache': 'en', text: 'EN' }),
  );
  const zeilen = h('ol', { class: 'be-st-zeilen', 'data-be-st-zeilen': '', 'aria-label': 'Zeilen des Transkripts' });
  const leerText = h('p', { class: 'body-s be-st-zeilen-leer', text: 'Noch kein Transkript in dieser Sprache. Leg die erste Zeile an oder lade eine Untertitel-Datei.' });

  dialog.append(
    h('div', { class: 'be-st-kopf' },
      h('div', {}, titel, unter),
      knopf('Fertig', { 'data-be-st': 'zu' }, 'quiet'),
    ),
    h('div', { class: 'be-st-inhalt' },
      h('section', { class: 'be-st-bild', 'aria-label': 'Video' },
        buehne, info,
        h('div', { class: 'be-st-knoepfe' }, austauschen, standbild, bildLaden, entfernen),
        meldung,
        h('p', { class: 'caption be-st-tipp', text: `MP4 oder WebM, höchstens ${MAX_MB} MB. Die Datei bleibt im Browser, bis du veröffentlichst.` }),
        videoWahl, bildWahl,
      ),
      h('section', { class: 'be-st-text', 'aria-labelledby': 'be-st-tt' },
        h('div', { class: 'be-st-textkopf' }, h('h3', { class: 'label', id: 'be-st-tt', text: 'Transkript und Untertitel' }), schalter),
        h('p', { class: 'caption be-st-tipp', text: 'Jede Zeile läuft bis zur nächsten. ⏱ übernimmt die Stelle im Video, Enter legt eine neue Zeile an.' }),
        zeilen, leerText,
        h('div', { class: 'be-st-knoepfe' },
          knopf('Zeile an dieser Stelle', { 'data-be-st': 'zeile' }, 'secondary', 'plus'),
          knopf('Untertitel-Datei laden', { 'data-be-st': 'vtt' }, 'quiet', 'laden'),
        ),
        vttWahl,
      ),
    ),
    h('p', { class: 'caption be-st-fuss', text: 'Alles ist sofort im Browser gesichert und geht mit „Veröffentlichen“ auf die Website. Strg+Z macht rückgängig.' }),
  );

  const melden = (text: string, gut = true) => {
    meldung.textContent = text;
    meldung.dataset.art = gut ? 'gut' : 'fehler';
  };
  const i = () => videoInfo(k, ort!.lektion, ort!.i);
  const t = () => transkript(z, i().basis, sprache);

  // ---------------------------------------------------------------------------------------------------------------
  // Zeichnen

  let gezeigt = '';
  function bildZeichnen() {
    const { v, nr, namen, poster } = i();
    titel.textContent = `Video ${v.nummer ?? ''} · ${v.titel ?? ''}`;
    unter.textContent = `Lektion ${nr}${v.phase ? ` · ${PHASE[v.phase] ?? v.phase}` : ''}`;
    const quelle = namen[0];
    const schl = namen.join(',');
    if (schl !== gezeigt) {
      gezeigt = schl;
      video.replaceChildren();
      video.removeAttribute('src');
      for (const n of namen) video.append(h('source', { src: dateiUrl(k, n), type: n.endsWith('.webm') ? 'video/webm' : 'video/mp4' }));
      video.load();
      spurSetzen();
    }
    // Standbild wechseln, ohne das Video neu zu laden (die Stelle bleibt)
    const p = poster ? dateiUrl(k, poster) : '';
    if (video.getAttribute('poster') !== (p || null)) {
      if (p) video.poster = p;
      else video.removeAttribute('poster');
    }
    buehne.classList.toggle('be-st-buehne--leer', !quelle);
    austauschen.querySelector('span:last-child')!.textContent = quelle ? 'Video austauschen' : 'Video hochladen';
    for (const b of [standbild, entfernen]) b.toggleAttribute('disabled', !quelle);
    const teile = [
      quelle ? `${quelle}${istHochgeladen(quelle) ? ' (neu, noch nicht veröffentlicht)' : ''}` : 'kein Video, auf der Website steht „Video folgt“',
      v.dauer ? `Dauer ${v.dauer}` : '',
      poster ? `Standbild ${poster}${istHochgeladen(poster) ? ' (neu)' : ''}` : quelle ? 'ohne Standbild' : '',
    ];
    info.textContent = teile.filter(Boolean).join(' · ');
  }

  /** Untertitel in der Vorschau (aus dem jetzigen Stand) */
  function spurSetzen() {
    // läuft auch verzögert (spurSpaeter): ist das Fenster inzwischen zu, gibt es nichts zu zeigen
    if (!ort) return;
    video.querySelectorAll('track').forEach((x) => x.remove());
    if (spurUrl) URL.revokeObjectURL(spurUrl);
    spurUrl = '';
    const tr = t();
    if (!tr?.zeilen.length) return;
    spurUrl = URL.createObjectURL(new Blob([vttSchreiben(tr, vttKopf(sprache))], { type: 'text/vtt' }));
    const spur = h('track', { kind: 'captions', srclang: sprache, label: sprache.toUpperCase(), src: spurUrl, default: true });
    video.append(spur);
    spur.track.mode = 'showing';
  }
  let spurUhr = 0;
  const spurSpaeter = () => {
    clearTimeout(spurUhr);
    spurUhr = window.setTimeout(spurSetzen, 400);
  };

  function zeilenZeichnen() {
    if (!ort) return;
    const tr = t();
    const liste = tr?.zeilen ?? [];
    leerText.hidden = liste.length > 0;
    zeilen.replaceChildren(
      ...liste.map((zl, n) =>
        h('li', { class: 'be-st-zeile', 'data-i': n },
          h('input', { type: 'text', class: 'be-st-zeit data', value: zeitGenau(zl.start), inputmode: 'decimal', 'aria-label': `Start von Zeile ${n + 1} (Minuten:Sekunden)`, 'data-be-st-zeit': '' }),
          h('button', { type: 'button', class: 'be-st-mini', title: 'Stelle aus dem Video übernehmen', 'aria-label': `Zeile ${n + 1}: Stelle aus dem Video übernehmen`, 'data-be-st-z': 'jetzt' }, icon('uhr')),
          h('textarea', { class: 'be-st-satz body-s', rows: 1, lang: sprache, 'aria-label': `Text von Zeile ${n + 1}`, 'data-be-st-satz': '' }),
          h('button', { type: 'button', class: 'be-st-mini', title: 'Von hier abspielen', 'aria-label': `Zeile ${n + 1} abspielen`, 'data-be-st-z': 'spielen' }, icon('spielen')),
          h('button', { type: 'button', class: 'be-st-mini', title: 'Zeile löschen', 'aria-label': `Zeile ${n + 1} löschen`, 'data-be-st-z': 'weg' }, icon('weg')),
        ),
      ),
    );
    zeilen.querySelectorAll<HTMLTextAreaElement>('textarea').forEach((ta, n) => {
      ta.value = liste[n].text;
      hoehe(ta);
    });
    jetztMarkieren();
  }
  const hoehe = (ta: HTMLTextAreaElement) => {
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight + 2}px`;
  };

  function jetztMarkieren() {
    // Das Video meldet sich auch nach dem Schließen noch (timeupdate, seeked): dann ist nichts zu markieren
    if (!ort) return;
    const liste = t()?.zeilen ?? [];
    let aktiv = -1;
    liste.forEach((zl, n) => {
      if (video.currentTime >= zl.start && (aktiv < 0 || zl.start >= liste[aktiv].start)) aktiv = n;
    });
    zeilen.querySelectorAll<HTMLElement>('.be-st-zeile').forEach((li, n) => li.classList.toggle('be-st-zeile--jetzt', n === aktiv));
  }
  video.addEventListener('timeupdate', jetztMarkieren);
  video.addEventListener('seeked', jetztMarkieren);
  video.addEventListener('loadedmetadata', () => {
    // Dauer passt nicht (Datei ersetzt, von Hand falsch): still angleichen
    if (!ort || !Number.isFinite(video.duration)) return;
    const s = Math.round(video.duration);
    const { v } = i();
    if (s > 0 && v.dauer && sekunden(v.dauer) !== s && istHochgeladen(i().namen[0] ?? '')) z.setze(ort.lektion, ['videos', ort.i, 'dauer'], zeitText(s));
  });

  // ---------------------------------------------------------------------------------------------------------------
  // Transkript bearbeiten

  const zeileNr = (el: Element) => Number(el.closest<HTMLElement>('.be-st-zeile')?.dataset.i ?? -1);
  const schluss = () => (Number.isFinite(video.duration) ? video.duration : sekunden(i().v.dauer));
  const setze = (pfad: Pfad, wert: unknown, quelle?: unknown) => transkriptSetzen(z, i().basis, sprache, pfad, wert, quelle, schluss());
  const ordnen = (liste: Transkript['zeilen']) => [...liste].sort((a, b) => a.start - b.start);

  /** neue Zeile; gibt ihre Stelle in der geordneten Liste zurück */
  function zeileNeu(start: number, text = ''): number {
    const liste = kopie(t()?.zeilen ?? []);
    const neu = { start: Math.round(start * 10) / 10, text };
    const alle = ordnen([...liste, neu]);
    setze(['zeilen'], alle);
    zeilenZeichnen();
    return alle.indexOf(alle.find((x) => x === neu) ?? neu);
  }
  const fokus = (n: number) => {
    const ta = zeilen.querySelectorAll<HTMLTextAreaElement>('textarea')[n];
    ta?.focus();
    ta?.scrollIntoView({ block: 'nearest' });
  };

  // Ereignisse der Zeilen kommen auch beim Schließen noch (Feld verliert den Fokus → change): dann nichts tun
  zeilen.addEventListener('input', (e) => {
    if (!ort) return;
    const el = e.target as HTMLElement;
    const n = zeileNr(el);
    if (el.matches('[data-be-st-satz]')) {
      setze(['zeilen', n, 'text'], (el as HTMLTextAreaElement).value.replace(/\s*\n\s*/g, ' '), el);
      hoehe(el as HTMLTextAreaElement);
      spurSpaeter();
    }
  });
  zeilen.addEventListener('change', (e) => {
    if (!ort) return;
    const el = e.target as HTMLInputElement;
    if (!el.matches('[data-be-st-zeit]')) return;
    const s = zeitLesen(el.value);
    if (s === null) {
      el.setAttribute('aria-invalid', 'true');
      return;
    }
    el.removeAttribute('aria-invalid');
    const n = zeileNr(el);
    const liste = kopie(t()?.zeilen ?? []);
    liste[n].start = s;
    setze(['zeilen'], ordnen(liste));
    zeilenZeichnen();
    spurSetzen();
  });
  zeilen.addEventListener('keydown', (e) => {
    if (!ort) return;
    const el = e.target as HTMLElement;
    const n = zeileNr(el);
    if (el.matches('[data-be-st-zeit]') && e.key === 'Enter') {
      e.preventDefault();
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    if (!el.matches('[data-be-st-satz]')) return;
    const ta = el as HTMLTextAreaElement;
    const liste = t()?.zeilen ?? [];
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      // neue Zeile dahinter: an der Stelle im Video, wenn sie dahinter liegt, sonst in der Mitte bis zur nächsten
      const jetzt = liste[n].start;
      const naechste = liste[n + 1]?.start ?? Math.max(jetzt + 4, schluss());
      const start = video.currentTime > jetzt && video.currentTime < naechste ? video.currentTime : (jetzt + Math.min(naechste, jetzt + 8)) / 2;
      fokus(zeileNeu(start));
    } else if (e.key === 'Backspace' && ta.value === '' && liste.length) {
      e.preventDefault();
      const neu = kopie(liste);
      neu.splice(n, 1);
      setze(['zeilen'], neu);
      zeilenZeichnen();
      spurSetzen();
      fokus(Math.max(0, n - 1));
    } else if ((e.key === 'ArrowUp' && ta.selectionStart === 0) || (e.key === 'ArrowDown' && ta.selectionEnd === ta.value.length)) {
      const ziel = n + (e.key === 'ArrowUp' ? -1 : 1);
      if (ziel >= 0 && ziel < liste.length) {
        e.preventDefault();
        fokus(ziel);
      }
    }
  });
  zeilen.addEventListener('focusin', (e) => {
    if (!ort) return;
    // Zeile gewählt: das Video springt mit (nur wenn es steht)
    const el = e.target as HTMLElement;
    const n = zeileNr(el);
    const zl = t()?.zeilen[n];
    if (zl && video.paused && video.readyState > 0 && el.matches('[data-be-st-satz]')) video.currentTime = zl.start + 0.05;
  });
  zeilen.addEventListener('click', (e) => {
    if (!ort) return;
    const b = (e.target as Element).closest<HTMLElement>('[data-be-st-z]');
    if (!b) return;
    const n = zeileNr(b);
    const liste = kopie(t()?.zeilen ?? []);
    if (b.dataset.beStZ === 'spielen') {
      video.currentTime = liste[n].start;
      video.play().catch(() => {});
    } else if (b.dataset.beStZ === 'jetzt') {
      liste[n].start = Math.round(video.currentTime * 10) / 10;
      setze(['zeilen'], ordnen(liste));
      zeilenZeichnen();
      spurSetzen();
    } else if (b.dataset.beStZ === 'weg') {
      liste.splice(n, 1);
      setze(['zeilen'], liste);
      zeilenZeichnen();
      spurSetzen();
    }
  });

  // ---------------------------------------------------------------------------------------------------------------
  // Knöpfe und Dateien

  async function videoNehmen(datei: File) {
    if (!ort) return;
    melden('Video wird geprüft …');
    const r = await videoHochladen(k, ort.lektion, ort.i, datei);
    melden(r.text, r.gut);
    // in der Zwischenzeit geschlossen: das Fenster zeichnet sich beim nächsten Öffnen neu
    if (ort) bildZeichnen();
  }
  dialog.addEventListener('click', async (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-be-st], [data-be-st-sprache]');
    if (!b || !ort) return;
    if (b.dataset.beStSprache) {
      sprache = b.dataset.beStSprache as Sprache;
      schalter.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      zeilenZeichnen();
      spurSetzen();
      return;
    }
    switch (b.dataset.beSt) {
      case 'zu':
        dialog.close();
        break;
      case 'video':
        videoWahl.click();
        break;
      case 'bild':
        bildWahl.click();
        break;
      case 'vtt':
        vttWahl.click();
        break;
      case 'standbild':
        if (video.readyState < 2 || !video.videoWidth) {
          melden('Das Video lädt noch. Spiel es kurz an und versuch es dann noch einmal.', false);
          break;
        }
        try {
          const stelle = video.currentTime;
          const o = ort;
          await standbildSetzen(k, o.lektion, o.i, video, video.videoWidth, video.videoHeight);
          melden(`Standbild bei ${zeitText(stelle)} übernommen.`);
        } catch {
          melden('Das Standbild ließ sich nicht erstellen.', false);
        }
        break;
      case 'entfernen': {
        const { v } = i();
        const o = ort;
        if (!confirm(`Video ${v.nummer ?? ''} entfernen? Auf der Website steht dann „Video folgt“. Das Transkript bleibt erhalten.`)) break;
        z.stapel(() => {
          for (const f of ['datei', 'video', 'poster']) if (v[f as keyof Video] !== undefined) z.setze(o.lektion, ['videos', o.i, f], undefined);
        });
        melden('Video entfernt. Mit Strg+Z holst du es zurück.');
        break;
      }
      case 'zeile':
        fokus(zeileNeu(video.currentTime || 0));
        break;
    }
  });
  videoWahl.addEventListener('change', () => {
    const f = videoWahl.files?.[0];
    videoWahl.value = '';
    if (f) videoNehmen(f);
  });
  bildWahl.addEventListener('change', async () => {
    const f = bildWahl.files?.[0];
    bildWahl.value = '';
    const o = ort;
    if (!f || !o) return;
    try {
      const bild = await createImageBitmap(f);
      await standbildSetzen(k, o.lektion, o.i, bild, bild.width, bild.height);
      melden('Standbild übernommen.');
    } catch {
      melden('Dieses Bild lässt sich nicht lesen. Bitte JPG, PNG oder WebP wählen.', false);
    }
  });
  vttWahl.addEventListener('change', async () => {
    const f = vttWahl.files?.[0];
    vttWahl.value = '';
    if (!f || !ort) return;
    const neu = transkriptAus(await f.text());
    if (!ort) return; // in der Zwischenzeit geschlossen
    if (!neu.zeilen.length) {
      melden('In dieser Datei stehen keine Untertitel (erwartet: .vtt oder .srt).', false);
      return;
    }
    const alt = t()?.zeilen.length ?? 0;
    if (alt && !confirm(`Die ${alt} Zeilen auf ${sprache === 'de' ? 'Deutsch' : 'Englisch'} durch die ${neu.zeilen.length} Zeilen aus „${f.name}“ ersetzen?`)) return;
    setze([], neu);
    zeilenZeichnen();
    spurSetzen();
    melden(`${neu.zeilen.length} Zeilen aus „${f.name}“ übernommen.`);
  });
  // Video hineinziehen
  buehne.addEventListener('dragover', (e) => {
    if (![...(e.dataTransfer?.items ?? [])].some((x) => x.kind === 'file')) return;
    e.preventDefault();
    buehne.classList.add('be-st-buehne--ziel');
  });
  buehne.addEventListener('dragleave', () => buehne.classList.remove('be-st-buehne--ziel'));
  buehne.addEventListener('drop', (e) => {
    e.preventDefault();
    buehne.classList.remove('be-st-buehne--ziel');
    const f = e.dataTransfer?.files[0];
    if (f) videoNehmen(f);
  });
  dialog.addEventListener('close', () => {
    clearTimeout(spurUhr);
    video.pause();
    ort = null;
  });

  // Änderungen anderswo (Rückgängig, Seitenleiste, Seite): nachziehen, ohne das Feld zu stören, in dem getippt wird
  z.addEventListener('aenderung', (e) => {
    if (!ort) return;
    const { quelle } = (e as CustomEvent<{ quelle?: unknown }>).detail;
    bildZeichnen();
    if (quelle instanceof HTMLElement && dialog.contains(quelle)) return;
    const fokusIn = zeilen.contains(document.activeElement) ? zeileNr(document.activeElement!) : -1;
    zeilenZeichnen();
    spurSetzen();
    if (fokusIn >= 0) fokus(fokusIn);
  });

  return {
    oeffnen(lektion, n, s) {
      ort = { lektion, i: n };
      sprache = s;
      schalter.querySelectorAll<HTMLElement>('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.beStSprache === s)));
      gezeigt = '';
      melden('');
      bildZeichnen();
      zeilenZeichnen();
      if (!dialog.open) dialog.showModal();
      austauschen.focus();
    },
    offenFuer: () => ort,
  };
}

/** für Tests und Seitenleiste: Zeilenzahl je Sprache */
export const zeilenZahl = (z: Zustand, basis: string, s: Sprache) => (holen(z.wert(vttPfad(basis, s), []), ['zeilen']) as unknown[] | undefined)?.length ?? 0;
