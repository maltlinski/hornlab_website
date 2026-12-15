/**
 * Aufbau der Seiten im Editor ändern (ohne Oberfläche): Reihenfolge, Duplizieren, Löschen, Felder und Abschnitte
 * einfügen. Schreibt src/settings/aufbau.json und die Texte dazu in src/settings/texte.json, je Aktion ein Schritt
 * (Rückgängig holt alles auf einmal zurück). Regeln der Ids und Texte: src/lib/aufbau.ts, src/lib/felder.ts.
 *
 * - Duplizieren: Kopie „<vorlage>--<n>“ direkt dahinter; ihre Texte werden mitkopiert (Abschnitt: ganzer Abschnitt in
 *   texte.json, dazu Karten, Felder, Ausgeblendetes; Karte: Schlüssel „<id>_…“ → „<neu>_…“).
 * - Löschen: Teile, die die Ansicht kennt, kommen nach „weg“; Kopien und Freies fallen mit ihren Texten ganz weg.
 */
import { ausSchluessel, vorlageVon } from '../../lib/aufbau';
import { neueTexte, NEUER_ABSCHNITT, type Feld, type FeldArt } from '../../lib/felder';
import type { RouteKey } from '../../lib/i18n';
import { kopie, type Pfad } from '../../lib/bearbeiten';
import type { Zustand } from './zustand';

export const AUFBAU = 'src/settings/aufbau.json';
export const TEXTE = 'src/settings/texte.json';

/** ist der Teil frei (Kopie, freier Abschnitt, Feld)? Dann fällt er beim Löschen ganz weg */
export const istFrei = (liste: string, id: string) => liste.startsWith('felder-') || id.includes('--') || /^neu-\d+$/.test(id);

const istObjekt = (v: unknown) => !!v && typeof v === 'object';

/** Wert setzen, auch wenn Ebenen darüber noch fehlen (z. B. „listen“ einer Seite ohne Karten) */
export function setzeSicher(z: Zustand, datei: string, pfad: Pfad, wert: unknown) {
  let i = pfad.length - 1;
  while (i > 0 && !istObjekt(z.wert(datei, pfad.slice(0, i)))) i--;
  if (i === pfad.length - 1) {
    z.setze(datei, pfad, wert);
    return;
  }
  if (wert === undefined) return; // gibt es ohnehin nicht
  let v: unknown = wert;
  for (let j = pfad.length - 1; j > i; j--) v = { [pfad[j]]: v };
  z.setze(datei, pfad.slice(0, i + 1), v);
}

const reihePfad = (seite: string, liste: string): Pfad =>
  liste === 'abschnitte' ? [seite, 'abschnitte'] : liste.startsWith('felder-') ? [seite, 'felder', liste.slice(7)] : [seite, 'listen', liste];

export function felderLesen(z: Zustand, seite: string, abschnitt: string): Feld[] {
  const v = z.wert(AUFBAU, [seite, 'felder', abschnitt]);
  return Array.isArray(v) ? (v as Feld[]) : [];
}

/** Ids einer Liste in der Reihenfolge der Datei */
export function reiheLesen(z: Zustand, seite: string, liste: string): string[] {
  const v = z.wert(AUFBAU, reihePfad(seite, liste));
  if (!Array.isArray(v)) return [];
  return liste.startsWith('felder-') ? (v as Feld[]).map((f) => f.id) : (v as string[]);
}

/** neue Reihenfolge schreiben; Ids, die nicht genannt sind, behalten ihren Platz am Ende */
export function reiheSchreiben(z: Zustand, seite: string, liste: string, ids: string[]) {
  if (liste.startsWith('felder-')) {
    const alt = felderLesen(z, seite, liste.slice(7));
    const neu = [...ids.map((id) => alt.find((f) => f.id === id)).filter((f): f is Feld => !!f), ...alt.filter((f) => !ids.includes(f.id))];
    setzeSicher(z, AUFBAU, reihePfad(seite, liste), neu);
    return;
  }
  const alt = reiheLesen(z, seite, liste);
  setzeSicher(z, AUFBAU, reihePfad(seite, liste), [...ids, ...alt.filter((id) => !ids.includes(id))]);
}

const einfuegen = (reihe: string[], nach: string | undefined, id: string) => {
  const i = nach ? reihe.indexOf(nach) : -1;
  return i < 0 ? [...reihe, id] : [...reihe.slice(0, i + 1), id, ...reihe.slice(i + 1)];
};

/** freie Id auf einer Seite: „profi--2“, „feld-1“, „neu-1“ (kommt weder im Aufbau noch in den Texten der Seite vor) */
export function freieId(z: Zustand, seite: string, form: (n: number) => string, ab = 1): string {
  const belegt = JSON.stringify([z.wert(AUFBAU, [seite]), z.wert(TEXTE, [seite]), z.vorher(AUFBAU, [seite]), z.vorher(TEXTE, [seite])]);
  for (let n = ab; ; n++) {
    const id = form(n);
    if (!belegt.includes(`"${id}"`) && !belegt.includes(`"${id}_`) && !belegt.includes(`.${id}"`)) return id;
  }
}

const textePfad = (seite: string, abschnitt: string): Pfad => [seite, 'abschnitte', abschnitt, 'texte'];
/** Schlüssel einer Karte oder eines Felds: „<id>“ und „<id>_…“ */
const gehoert = (k: string, id: string) => k === id || k.startsWith(`${id}_`);

function texteKopieren(z: Zustand, seite: string, abschnitt: string, von: string, nach: string) {
  const t = z.wert(TEXTE, textePfad(seite, abschnitt)) as Record<string, unknown> | undefined;
  for (const [k, v] of Object.entries(t ?? {})) if (gehoert(k, von)) setzeSicher(z, TEXTE, [...textePfad(seite, abschnitt), nach + k.slice(von.length)], kopie(v));
}
function texteLoeschen(z: Zustand, seite: string, abschnitt: string, id: string) {
  const t = z.wert(TEXTE, textePfad(seite, abschnitt)) as Record<string, unknown> | undefined;
  for (const k of Object.keys(t ?? {})) if (gehoert(k, id)) z.setze(TEXTE, [...textePfad(seite, abschnitt), k], undefined);
}
/** Einträge in „aus“/„weg“, die zu einem Abschnitt gehören (seine Karten, seine Felder) */
const zumAbschnitt = (k: string, id: string) => k === id || k.startsWith(`${id}.`) || k.startsWith(`felder-${id}.`);

/**
 * Teil duplizieren; `reihe`: Ids der Liste, wie die Seite sie zeigt (auch solche, die in der Datei noch fehlen).
 * Gibt die Id der Kopie zurück.
 */
export function duplizieren(z: Zustand, seite: string, liste: string, id: string, reihe: string[]): string {
  let neu = '';
  z.stapel(() => {
    if (liste.startsWith('felder-')) {
      const ab = liste.slice(7);
      const felder = felderLesen(z, seite, ab);
      const f = felder.find((x) => x.id === id);
      if (!f) return;
      neu = freieId(z, seite, (n) => `feld-${n}`);
      const i = felder.indexOf(f);
      setzeSicher(z, AUFBAU, [seite, 'felder', ab], [...felder.slice(0, i + 1), { ...f, id: neu }, ...felder.slice(i + 1)]);
      texteKopieren(z, seite, ab, id, neu);
      return;
    }
    const vorlage = vorlageVon(id);
    neu = vorlage === 'neu' ? freieId(z, seite, (n) => `neu-${n}`) : freieId(z, seite, (n) => `${vorlage}--${n}`, 2);
    reiheSchreiben(z, seite, liste, einfuegen(reihe, id, neu));
    if (liste === 'abschnitte') {
      const t = z.wert(TEXTE, [seite, 'abschnitte', id]);
      if (t) setzeSicher(z, TEXTE, [seite, 'abschnitte', neu], kopie(t));
      const karten = z.wert(AUFBAU, [seite, 'listen', id]);
      if (Array.isArray(karten)) setzeSicher(z, AUFBAU, [seite, 'listen', neu], kopie(karten));
      const felder = felderLesen(z, seite, id);
      if (felder.length) setzeSicher(z, AUFBAU, [seite, 'felder', neu], kopie(felder));
      for (const art of ['aus', 'weg'] as const) {
        const l = (z.wert(AUFBAU, [seite, art]) as string[] | undefined) ?? [];
        const dazu = l.filter((k) => k !== id && zumAbschnitt(k, id)).map((k) => k.replace(id, neu));
        if (dazu.length) setzeSicher(z, AUFBAU, [seite, art], [...l, ...dazu]);
      }
    } else {
      texteKopieren(z, seite, liste, id, neu);
    }
  });
  return neu;
}

/** Teil löschen (Kopien und Freies mit ihren Texten, Bekanntes nach „weg“) */
export function loeschen(z: Zustand, seite: string, liste: string, id: string) {
  z.stapel(() => {
    if (!istFrei(liste, id)) {
      const weg = (z.wert(AUFBAU, [seite, 'weg']) as string[] | undefined) ?? [];
      const k = ausSchluessel(liste, id);
      if (!weg.includes(k)) setzeSicher(z, AUFBAU, [seite, 'weg'], [...weg, k]);
      return;
    }
    if (liste.startsWith('felder-')) {
      const ab = liste.slice(7);
      setzeSicher(z, AUFBAU, [seite, 'felder', ab], felderLesen(z, seite, ab).filter((f) => f.id !== id));
      texteLoeschen(z, seite, ab, id);
    } else {
      setzeSicher(z, AUFBAU, reihePfad(seite, liste), reiheLesen(z, seite, liste).filter((x) => x !== id));
      if (liste === 'abschnitte') {
        z.setze(TEXTE, [seite, 'abschnitte', id], undefined);
        z.setze(AUFBAU, [seite, 'listen', id], undefined);
        z.setze(AUFBAU, [seite, 'felder', id], undefined);
      } else texteLoeschen(z, seite, liste, id);
    }
    const k = ausSchluessel(liste, id);
    for (const art of ['aus', 'weg'] as const) {
      const l = z.wert(AUFBAU, [seite, art]) as string[] | undefined;
      if (l?.some((x) => x === k || (liste === 'abschnitte' && zumAbschnitt(x, id)))) {
        z.setze(AUFBAU, [seite, art], l.filter((x) => x !== k && !(liste === 'abschnitte' && zumAbschnitt(x, id))));
      }
    }
  });
}

/** Feld einfügen (hinter `nach` oder am Ende des Abschnitts), `leer`: ohne Vorschlagstext; gibt die Id zurück */
export function feldEinfuegen(z: Zustand, seite: string, abschnitt: string, art: FeldArt, nach?: string, leer = false): string {
  const id = freieId(z, seite, (n) => `feld-${n}`);
  z.stapel(() => {
    const felder = felderLesen(z, seite, abschnitt);
    const f: Feld = art === 'knopf' ? { id, art, ziel: 'kurs' } : { id, art };
    const i = nach ? felder.findIndex((x) => x.id === nach) : -1;
    setzeSicher(z, AUFBAU, [seite, 'felder', abschnitt], i < 0 ? [...felder, f] : [...felder.slice(0, i + 1), f, ...felder.slice(i + 1)]);
    for (const [k, de] of Object.entries(neueTexte(art, id))) setzeSicher(z, TEXTE, [...textePfad(seite, abschnitt), k], { de: leer ? '' : de, en: '' });
  });
  return id;
}

/** freien Abschnitt einfügen (Überschrift und ein Absatz), hinter `nach` oder am Ende; gibt die Id zurück */
export function abschnittEinfuegen(z: Zustand, seite: string, reihe: string[], nach?: string): string {
  const id = freieId(z, seite, (n) => `neu-${n}`);
  z.stapel(() => {
    reiheSchreiben(z, seite, 'abschnitte', einfuegen(reihe, nach, id));
    setzeSicher(z, TEXTE, [seite, 'abschnitte', id], { texte: { titel: { de: NEUER_ABSCHNITT.titel, en: '' } } });
    feldEinfuegen(z, seite, id, 'absatz');
  });
  return id;
}

/** Ziel eines Knopfs */
export function zielSetzen(z: Zustand, seite: string, abschnitt: string, id: string, ziel: RouteKey) {
  const felder = felderLesen(z, seite, abschnitt);
  setzeSicher(z, AUFBAU, [seite, 'felder', abschnitt], felder.map((f) => (f.id === id ? { ...f, ziel } : f)));
}

/** festen Text löschen: in beiden Sprachen leer (die Website lässt leere Texte weg) */
export function textLeeren(z: Zustand, pfadOhneSprache: Pfad) {
  z.stapel(() => {
    z.setze(TEXTE, [...pfadOhneSprache, 'de'], '');
    z.setze(TEXTE, [...pfadOhneSprache, 'en'], '');
  });
}
