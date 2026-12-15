/**
 * Seitenleiste des Editors: Formulare für alles, was bearbeitbar ist – auch was nicht sichtbar auf der Seite steht
 * (Titel im Browser, Beschreibung für Suchmaschinen, Beschriftungen, technische Angaben der Lektionen, Wiki-Liste).
 *
 * Jedes Feld trägt Datei und Pfad (data-datei, data-pfad); ein Zuhörer an der Leiste schreibt jede Eingabe in den
 * Zustand, felderAktualisieren() bringt die Felder nach Änderungen anderswo (Seite, Rückgängig) auf den Stand.
 * Deutsch und Englisch stehen untereinander; Englisch leer = die Website zeigt Deutsch.
 */
import {
  AUSWAHL, FELDNAME, FORMAT, abschnittName, artVon, gleich, hinweise, istTextfeld, schluessel, schluesselName, textstellen, vttTeile,
  type Aenderung, type Pfad, type Sprache,
} from '../../lib/bearbeiten';
import { FELDART_NAME, type Feld } from '../../lib/felder';
import { PHASEN } from '../../lib/phasen';
import { zeitGenau } from '../../lib/vtt';
import type { Zustand } from './zustand';

type Attr = Record<string, string | number | boolean | undefined | null>;
/** Element bauen ohne HTML-Strings (Inhalte kommen aus Dateien) */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attr: Attr = {}, ...kinder: (Node | string | null | false | undefined)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'text') el.textContent = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const k of kinder) if (k !== null && k !== undefined && k !== false) el.append(k);
  return el;
}

const P = (p: Pfad) => JSON.stringify(p);
let feldNr = 0;

export interface FeldOptionen {
  /** auf der Seite zu sehen? (sonst „nicht sichtbar auf dieser Seite“) */
  aufSeite?: (datei: string, pfad: Pfad) => boolean;
  /** Seitenleiste wurde verändert (Wiki: Begriff dazu/weg) */
  neuZeichnen?: () => void;
}

// -----------------------------------------------------------------------------------------------------------------
// Felder

/** Text in beiden Sprachen: pfadDe/pfadEn (texte.json: …/de und …/en; Inhalte: feld und feld_en) */
function textFeld(z: Zustand, datei: string, name: string, pfadDe: Pfad, pfadEn: Pfad | null, sprache: Sprache, o: FeldOptionen, ort?: string) {
  const zeile = (s: Sprache, pfad: Pfad) => {
    const id = `be-f-${++feldNr}`;
    const de = String(z.wert(datei, pfadDe) ?? '');
    return h('div', { class: 'be-f__sprache' },
      h('label', { for: id, class: 'be-f__kurz', text: s.toUpperCase(), title: s === 'de' ? 'Deutsch' : 'Englisch' }),
      h('textarea', {
        id, rows: 1, lang: s, spellcheck: 'true', 'data-be-wert': '', 'data-typ': 'text', 'data-datei': datei, 'data-pfad': P(pfad),
        'aria-label': `${name}, ${s === 'de' ? 'Deutsch' : 'Englisch'}`,
        placeholder: s === 'en' ? (de ? `leer: zeigt „${de.length > 60 ? `${de.slice(0, 60)} …` : de}“` : 'leer') : 'leer',
      }),
    );
  };
  const p = sprache === 'en' && pfadEn ? pfadEn : pfadDe;
  const sichtbar = o.aufSeite?.(datei, p);
  return h('div', { class: 'be-f', 'data-be-f': '', 'data-datei': datei, 'data-pfad': P(p) },
    h('div', { class: 'be-f__kopf' },
      h('span', { class: 'be-f__name label', text: name }),
      ort ? h('span', { class: 'be-f__ort caption', text: ort }) : null,
      sichtbar ? h('button', { type: 'button', class: 'be-mini', 'data-be-zeigen': '', 'data-datei': datei, 'data-pfad': P(p), text: 'Auf der Seite zeigen' }) : null,
      sichtbar === false ? h('span', { class: 'be-f__still caption', text: 'nicht sichtbar auf dieser Seite' }) : null,
    ),
    zeile('de', pfadDe),
    pfadEn ? zeile('en', pfadEn) : null,
    h('p', { class: 'be-f__hinweis caption', 'data-be-hinweis': '', role: 'status' }),
  );
}

/** Technische Angabe (Nummer, Dauer, Datei, Sprungmarke), Auswahl oder Ja/Nein */
function angabe(z: Zustand, datei: string, pfad: Pfad, k: string) {
  const id = `be-f-${++feldNr}`;
  const name = FELDNAME[k] ?? schluesselName(k);
  const wert = z.wert(datei, pfad);
  const basis = { id, 'data-be-wert': '', 'data-datei': datei, 'data-pfad': P(pfad) };
  let feld: HTMLElement;
  if (typeof wert === 'boolean' || k === 'sichtbar') {
    feld = h('input', { ...basis, type: 'checkbox', 'data-typ': 'ja' });
    return h('div', { class: 'be-f be-f--ja', 'data-be-f': '', 'data-datei': datei, 'data-pfad': P(pfad) }, feld, h('label', { for: id, class: 'label', text: name }));
  }
  if (AUSWAHL[k]) {
    feld = h('select', { ...basis, 'data-typ': 'wahl', class: 'body-s' }, ...AUSWAHL[k].map((a) => h('option', { value: a.wert, text: a.name })));
  } else {
    const f = FORMAT[k];
    feld = h('input', { ...basis, type: 'text', 'data-typ': 'zeile', class: 'data', pattern: f?.muster.source.replace(/^\^|\$$/g, ''), 'aria-describedby': f ? `${id}-h` : undefined });
  }
  return h('div', { class: 'be-f be-f--angabe', 'data-be-f': '', 'data-datei': datei, 'data-pfad': P(pfad) },
    h('label', { for: id, class: 'be-f__name label', text: name }),
    feld,
    FORMAT[k] ? h('p', { id: `${id}-h`, class: 'be-f__hilfe caption', text: FORMAT[k].hilfe }) : null,
  );
}

/** Alle Felder eines Eintrags (Lektion, Video, Wiki-Begriff) */
function eintragFelder(z: Zustand, datei: string, pfad: Pfad, sprache: Sprache, o: FeldOptionen, mitTechnik = true): HTMLElement[] {
  const e = (z.wert(datei, pfad) ?? {}) as Record<string, unknown>;
  const texte: HTMLElement[] = [];
  const technik: HTMLElement[] = [];
  // auch optionale Textfelder zeigen, die (noch) fehlen: Spür-Moment
  const schluesselListe = [...Object.keys(e)];
  if (pfad.includes('videos') && !('spuer' in e)) schluesselListe.push('spuer');
  if (artVon(datei) === 'lektion' && !pfad.length && !('sichtbar' in e)) schluesselListe.push('sichtbar');
  for (const k of schluesselListe) {
    if (k.endsWith('_en')) continue;
    const v = e[k];
    if (istTextfeld(k)) texte.push(textFeld(z, datei, FELDNAME[k] ?? schluesselName(k), [...pfad, k], [...pfad, `${k}_en`], sprache, o));
    else if (k === 'siehe') technik.push(sieheFeld(z, datei, [...pfad, k]));
    else if (Array.isArray(v)) continue; // Videos: eigene Gruppen
    else if (mitTechnik) technik.push(angabe(z, datei, [...pfad, k], k));
  }
  if (!technik.length) return texte;
  return [...texte, h('details', { class: 'be-technik' }, h('summary', { class: 'eyebrow', text: 'Weitere Angaben' }), ...technik)];
}

/** Wiki: „Siehe auch“ als Auswahl der anderen Begriffe */
function sieheFeld(z: Zustand, datei: string, pfad: Pfad) {
  const alle = (z.wert(datei, []) as { id: string; begriff: string }[]) ?? [];
  const eigen = String(z.wert(datei, [...pfad.slice(0, -1), 'id']) ?? '');
  return h('fieldset', { class: 'be-f be-siehe', 'data-be-f': '', 'data-be-wert': '', 'data-typ': 'siehe', 'data-datei': datei, 'data-pfad': P(pfad) },
    h('legend', { class: 'be-f__name label', text: 'Siehe auch' }),
    ...alle.filter((b) => b.id !== eigen).map((b) => h('label', { class: 'be-siehe__wahl body-s' }, h('input', { type: 'checkbox', value: b.id }), ` ${b.begriff}`)),
  );
}

// -----------------------------------------------------------------------------------------------------------------
// Gruppen

const gruppe = (titel: string, offen: boolean, schl: string, ...inhalt: (HTMLElement | null)[]) =>
  h('details', { class: 'be-gruppe', open: offen, 'data-be-gruppe': schl }, h('summary', { class: 'be-gruppe__titel label', text: titel }), ...inhalt);

/** Abschnitt aus texte.json */
export function abschnitt(z: Zustand, datei: string, seite: string, ab: string, sprache: Sprache, o: FeldOptionen, offen = false) {
  const s = (z.wert(datei, [seite]) ?? {}) as { titel?: string };
  const texte = (z.wert(datei, [seite, 'abschnitte', ab, 'texte']) ?? {}) as Record<string, unknown>;
  return gruppe(`${s.titel ?? seite} › ${abschnittName(ab)}`, offen, `${datei}|${seite}|${ab}`,
    ...Object.keys(texte).map((k) => {
      const basis = [seite, 'abschnitte', ab, 'texte', k];
      return textFeld(z, datei, schluesselName(k), [...basis, 'de'], [...basis, 'en'], sprache, o);
    }),
  );
}

/** Eine Lektion mit ihren vier Videos; je Video ein Knopf für das Video-Fenster (Datei, Standbild, Transkript) */
export function lektion(z: Zustand, datei: string, sprache: Sprache, o: FeldOptionen, offen = false) {
  const l = z.wert(datei, []) as { nummer: string; titel: string; videos?: { nummer?: string; titel?: string; datei?: string; video?: string; dauer?: string }[] };
  const neu = z.istNeu(datei);
  return gruppe(`Lektion ${l.nummer} · ${l.titel}${neu ? ' (neu)' : ''}`, offen, datei,
    h('div', { class: 'be-gruppe__inhalt' },
      neu ? h('p', { class: 'caption be-neu-hinweis', text: 'Neue Lektion: Sie erscheint auf der Website, sobald du veröffentlichst und unter „Weitere Angaben“ „Auf der Website zeigen“ anhakst. Für eine eigene Seite stell dort den Stand auf „frei“.' }) : null,
      ...eintragFelder(z, datei, [], sprache, o),
      ...(l.videos ?? []).map((v, i) =>
        h('fieldset', { class: 'be-video' },
          h('legend', { class: 'eyebrow', text: `Video ${v.nummer ?? i + 1}` }),
          h('div', { class: 'be-video__datei' },
            h('span', { class: 'caption', text: v.video || v.datei ? `${v.video ?? `${v.datei}.webm`}${v.dauer ? ` · ${v.dauer}` : ''}` : 'noch kein Video („Video folgt“)' }),
            h('button', { type: 'button', class: 'hl-btn hl-btn--secondary hl-btn--s', 'data-be-studio': `${datei}|${i}` },
              h('span', { text: v.video || v.datei ? 'Video und Transkript bearbeiten' : 'Video hochladen' })),
          ),
          ...eintragFelder(z, datei, ['videos', i], sprache, o),
        ),
      ),
      neu ? h('div', { class: 'be-gruppe__aktion' }, h('button', { type: 'button', class: 'be-mini be-mini--weg', 'data-be-lektion-weg': datei, text: 'Neue Lektion verwerfen' })) : null,
    ),
  );
}

/** Vorlage einer neuen Lektion (Schema src/content.config.ts: vier Videos, eines je Phase) */
export function neueLektion(nummer: string) {
  return {
    nummer,
    titel: 'Neue Lektion',
    kurz: 'Neue Lektion',
    beschreibung: 'Ein Satz, der das Konzept nennt.',
    status: 'locked',
    sichtbar: false,
    videos: PHASEN.map((phase, i) => ({
      nummer: `${nummer}.${i + 1}`,
      phase,
      titel: 'Titel des Videos',
      dauer: '1:00',
      text: 'Was in diesem Video passiert, in zwei, drei Sätzen.',
    })),
  };
}

/** Wiki: alle Begriffe, dazu „Neuer Begriff“ und „Begriff löschen“ */
export function wiki(z: Zustand, datei: string, sprache: Sprache, o: FeldOptionen, offen = false, nur?: Set<string>) {
  const liste = (z.wert(datei, []) as { id: string; begriff: string; begriff_en?: string }[]) ?? [];
  const sortiert = liste.map((b, i) => ({ b, i })).sort((a, b) => a.b.begriff.localeCompare(b.b.begriff, 'de'));
  const neu = h('button', { type: 'button', class: 'hl-btn hl-btn--secondary hl-btn--s', 'data-be-wiki': 'neu', 'data-datei': datei }, h('span', { text: 'Neuer Begriff' }));
  return gruppe(`Wiki · ${liste.length} Begriffe`, offen, datei,
    h('div', { class: 'be-gruppe__inhalt' },
      ...sortiert.filter(({ b }) => !nur || nur.has(b.id)).map(({ b, i }) =>
        h('details', { class: 'be-eintrag', 'data-be-gruppe': `${datei}|${b.id}` },
          h('summary', { class: 'label', text: sprache === 'en' && b.begriff_en ? b.begriff_en : b.begriff }),
          ...eintragFelder(z, datei, [i], sprache, o),
          h('button', { type: 'button', class: 'be-mini be-mini--weg', 'data-be-wiki': 'weg', 'data-datei': datei, 'data-i': i, text: `„${b.begriff}“ löschen` }),
        ),
      ),
      h('div', { class: 'be-gruppe__aktion' }, neu),
    ),
  );
}

// -----------------------------------------------------------------------------------------------------------------
// Zuhören und abgleichen

const lesenPfad = (el: Element): Pfad => JSON.parse((el as HTMLElement).dataset.pfad ?? '[]');

/** Wert eines Felds, wie er gespeichert wird */
function feldWert(z: Zustand, el: HTMLElement): unknown {
  const datei = el.dataset.datei!;
  const pfad = lesenPfad(el);
  switch (el.dataset.typ) {
    case 'ja': {
      const an = (el as HTMLInputElement).checked;
      // „sichtbar“ fehlt = ja: dann gar nicht erst eintragen
      return an && z.vorher(datei, pfad) === undefined ? undefined : an;
    }
    case 'wahl':
      return (el as HTMLSelectElement).value;
    case 'siehe':
      return [...el.querySelectorAll<HTMLInputElement>('input:checked')].map((i) => i.value);
    default: {
      const v = (el as HTMLInputElement).value.replace(/\s*\n\s*/g, ' ');
      // leeres optionales Feld (Englisch, Spür-Moment), das es vorher nicht gab: gar nicht anlegen
      return v === '' && z.vorher(datei, pfad) === undefined ? undefined : v;
    }
  }
}

function hoeheAnpassen(t: HTMLTextAreaElement) {
  t.style.height = 'auto';
  t.style.height = `${t.scrollHeight + 2}px`;
}

/** Felder auf den Stand bringen (außer dem, in dem gerade getippt wird) */
export function felderAktualisieren(wurzel: HTMLElement, z: Zustand, quelle?: unknown) {
  for (const el of wurzel.querySelectorAll<HTMLElement>('[data-be-wert]')) {
    const datei = el.dataset.datei!;
    const pfad = lesenPfad(el);
    const v = z.wert(datei, pfad);
    if (el !== quelle && el !== document.activeElement) {
      if (el.dataset.typ === 'ja') (el as HTMLInputElement).checked = v !== false;
      else if (el.dataset.typ === 'siehe') el.querySelectorAll<HTMLInputElement>('input').forEach((i) => (i.checked = Array.isArray(v) && v.includes(i.value)));
      else if ((el as HTMLInputElement).value !== String(v ?? '')) (el as HTMLInputElement).value = String(v ?? '');
    }
    if (el instanceof HTMLTextAreaElement) hoeheAnpassen(el);
  }
  for (const f of wurzel.querySelectorAll<HTMLElement>('[data-be-f]')) {
    const felder = [...f.querySelectorAll<HTMLElement>('[data-be-wert]')];
    if (f.matches('[data-be-wert]')) felder.push(f);
    f.classList.toggle('be-f--geaendert', felder.some((el) => z.geaendert(el.dataset.datei!, lesenPfad(el))));
    const hinweis = f.querySelector<HTMLElement>('[data-be-hinweis]');
    if (hinweis) {
      hinweis.textContent = felder
        .filter((el) => el.dataset.typ === 'text')
        .flatMap((el) => {
          const vorlage = String(z.vorher(el.dataset.datei!, lesenPfad(el)) ?? '');
          const wert = (el as HTMLTextAreaElement).value;
          return wert ? hinweise(wert, /\{\w+\}/.test(vorlage) ? vorlage : undefined) : [];
        })
        .filter((x, i, a) => a.indexOf(x) === i)
        .join(' · ');
    }
  }
}

/** Eingaben der Leiste in den Zustand schreiben */
export function zuhoeren(wurzel: HTMLElement, z: Zustand, o: FeldOptionen & { zeigen: (datei: string, pfad: Pfad) => void }) {
  const schreiben = (e: Event) => {
    const t = e.target as HTMLElement;
    const el = t.closest<HTMLElement>('[data-be-wert]');
    if (!el) return;
    if (el.dataset.typ === 'zeile' && !(el as HTMLInputElement).checkValidity()) {
      el.setAttribute('aria-invalid', 'true');
      return;
    }
    el.removeAttribute('aria-invalid');
    z.setze(el.dataset.datei!, lesenPfad(el), feldWert(z, el), el);
    if (el instanceof HTMLTextAreaElement) hoeheAnpassen(el);
  };
  wurzel.addEventListener('input', schreiben);
  wurzel.addEventListener('change', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-be-wert]');
    if (el && el.dataset.typ !== 'text' && el.dataset.typ !== 'zeile') schreiben(e);
  });
  wurzel.addEventListener('focusin', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-be-f]');
    if (el?.querySelector('[data-be-zeigen]')) o.zeigen(el.dataset.datei!, lesenPfad(el));
  });
  wurzel.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const zeigen = t.closest<HTMLElement>('[data-be-zeigen]');
    if (zeigen) o.zeigen(zeigen.dataset.datei!, lesenPfad(zeigen));
    const vorher = t.closest<HTMLElement>('[data-be-vorher]');
    if (vorher) z.zuruecksetzen(vorher.dataset.datei!, lesenPfad(vorher));
    const w = t.closest<HTMLElement>('[data-be-wiki]');
    if (w) {
      const datei = w.dataset.datei!;
      const liste = [...((z.wert(datei, []) as Record<string, unknown>[]) ?? [])];
      if (w.dataset.beWiki === 'neu') {
        let id = 'neuer-begriff';
        for (let n = 2; liste.some((b) => b.id === id); n++) id = `neuer-begriff-${n}`;
        liste.push({ id, begriff: 'Neuer Begriff', begriff_en: 'New term', text: 'Erklärung in ein, zwei Sätzen.', text_en: '', siehe: [] });
        z.setze(datei, [], liste);
        o.neuZeichnen?.();
        wurzel.querySelector<HTMLDetailsElement>(`[data-be-gruppe="${datei}|${id}"]`)?.setAttribute('open', '');
        wurzel.querySelector<HTMLDetailsElement>(`[data-be-gruppe="${datei}|${id}"] textarea`)?.focus();
      } else {
        const i = Number(w.dataset.i);
        const b = liste[i] as { id: string; begriff: string };
        if (!confirm(`Den Begriff „${b.begriff}“ aus dem Wiki löschen?`)) return;
        liste.splice(i, 1);
        // Verweise darauf entfernen
        for (const x of liste as { siehe?: string[] }[]) if (x.siehe?.includes(b.id)) x.siehe = x.siehe.filter((s) => s !== b.id);
        z.setze(datei, [], liste);
        o.neuZeichnen?.();
      }
    }
  });
}

// -----------------------------------------------------------------------------------------------------------------
// Änderungen

const kurz = (v: unknown): string => {
  if (v === undefined || v === null) return '(leer)';
  if (typeof v === 'number') return zeitGenau(v);
  if (v && typeof v === 'object' && 'zeilen' in v) return `${(v as { zeilen: unknown[] }).zeilen.length} Zeilen`;
  if (v && typeof v === 'object' && 'videos' in v && 'titel' in v) return `Lektion „${String((v as { titel: string }).titel)}“`;
  if (typeof v === 'string') return v === '' ? '(leer)' : v.length > 160 ? `${v.slice(0, 160)} …` : v;
  if (typeof v === 'boolean') return v ? 'ja' : 'nein';
  if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v.length ? v.join(' · ') : '(keine)';
  if (Array.isArray(v) && v.every((x) => x && typeof x === 'object' && 'art' in x)) return v.map((x) => FELDART_NAME[(x as Feld).art] ?? '?').join(' · ') || '(keine)';
  if (Array.isArray(v)) return `${v.length} ${v.length === 1 ? 'Eintrag' : 'Einträge'}`;
  if (v && typeof v === 'object' && 'de' in v) return kurz((v as { de: unknown }).de);
  if (v && typeof v === 'object' && 'texte' in v) return `Abschnitt „${String((v as { texte: { titel?: { de?: string } } }).texte.titel?.de ?? '')}“`;
  return JSON.stringify(v);
};

/** Wo eine Änderung steht, lesbar */
export function ortVon(z: Zustand, a: Aenderung): string {
  const stellen = [...textstellen(z.daten, 'de'), ...textstellen(z.daten, 'en')];
  const s = stellen.find((x) => x.datei === a.datei && gleich(x.pfad, a.pfad));
  if (s) return `${s.ort} (${s.sprache.toUpperCase()})`;
  const art = artVon(a.datei);
  if (art === 'wiki' && !a.pfad.length) return 'Wiki › Liste der Begriffe';
  if (art === 'untertitel') {
    const t = vttTeile(a.datei)!;
    const zeile = a.pfad[0] === 'zeilen' && typeof a.pfad[1] === 'number' ? ` › Zeile ${a.pfad[1] + 1}${a.pfad[2] === 'start' ? ' › Zeit' : ''}` : '';
    return `Video ${t.basis.replace('-', '.')} › Transkript (${t.sprache.toUpperCase()})${zeile}`;
  }
  if (art === 'lektion' && !a.pfad.length) return `Lektion ${String(z.wert(a.datei, ['nummer']) ?? '')} (neu)`;
  if (art === 'aufbau') {
    const seite = String(z.wert('src/settings/texte.json', [String(a.pfad[0]), 'titel']) ?? a.pfad[0]);
    if (a.pfad[1] === 'aus') return `${seite} › Ausgeblendet`;
    if (a.pfad[1] === 'weg') return `${seite} › Gelöscht`;
    if (a.pfad[1] === 'abschnitte') return `${seite} › Abschnitte`;
    if (a.pfad[1] === 'felder') return a.pfad[2] ? `${seite} › ${abschnittName(String(a.pfad[2]))} › Eingefügte Felder` : `${seite} › Eingefügte Felder`;
    if (a.pfad.length === 1) return `${seite} › Aufbau`;
    return `${seite} › Karten in ${abschnittName(String(a.pfad[2] ?? ''))}`;
  }
  const name = art === 'lektion' ? `Lektion ${String(z.wert(a.datei, ['nummer']))}` : art === 'wiki' ? `Wiki › ${String(z.wert(a.datei, [a.pfad[0], 'begriff']))}` : 'Texte';
  const rest = a.pfad.filter((k) => typeof k === 'string' && k !== 'videos').map((k) => FELDNAME[String(k)] ?? schluesselName(String(k)));
  const video = a.pfad[0] === 'videos' ? ` › Video ${String(z.wert(a.datei, ['videos', a.pfad[1], 'nummer']))}` : '';
  return `${name}${video} › ${rest.join(' › ')}`;
}

export function aenderungenListe(z: Zustand): HTMLElement {
  if (!z.aenderungen.length) {
    return h('div', { class: 'be-leer' },
      h('p', { class: 'body-s', text: 'Noch keine Änderungen.' }),
      h('p', { class: 'caption', text: 'Klick auf der Seite auf einen Text und schreib los. Was du änderst, steht dann hier.' }),
    );
  }
  const nachDatei = new Map<string, Aenderung[]>();
  for (const a of z.aenderungen) nachDatei.set(a.datei, [...(nachDatei.get(a.datei) ?? []), a]);
  return h('div', { class: 'be-aenderungen' },
    ...[...nachDatei].map(([datei, liste]) =>
      h('section', { class: 'be-aenderungen__datei' },
        h('h3', { class: 'eyebrow', text: datei.replace(/^src\//, '') }),
        h('ul', { role: 'list' },
          ...liste.map((a) =>
            h('li', { class: 'be-aenderung' },
              h('p', { class: 'label', text: ortVon(z, a) }),
              a.veroeffentlicht ? h('p', { class: 'be-marke caption', text: 'Veröffentlicht, die Website wird gerade neu gebaut' }) : null,
              h('p', { class: 'be-aenderung__vorher body-s' }, h('span', { class: 'be-vh', text: 'vorher' }), h('del', { text: kurz(z.vorher(a.datei, a.pfad)) })),
              h('p', { class: 'be-aenderung__nachher body-s' }, h('span', { class: 'be-vh', text: 'neu' }), h('ins', { text: kurz(a.wert) })),
              a.veroeffentlicht ? null : h('button', { type: 'button', class: 'be-mini', 'data-be-vorher': '', 'data-datei': a.datei, 'data-pfad': P(a.pfad), text: 'Wie vorher' }),
            ),
          ),
        ),
      ),
    ),
  );
}

export { schluessel };
