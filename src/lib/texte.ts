/**
 * Feste Texte der Website aus src/settings/texte.json (Seite → Abschnitt → Text, je de/en).
 *
 *   const t = texte(lang, 'startseite', 'hero');
 *   t.titel                     → Text in der Sprache (Englisch leer = Deutsch)
 *   fuellen(t.alle, { n: 6 })   → 'Alle 6 Lektionen'
 *
 * Seiten, Abschnitte und Schlüssel sind typisiert: Ein Tippfehler fällt beim Build auf.
 * Neue sichtbare Texte immer hier eintragen, nicht im Code (Ausnahme: Screenreader-Beschriftungen mit tr()).
 */
import daten from '../settings/texte.json';
import type { Lang } from './i18n';

type Eintrag = { de: string; en: string };
type Abschnitt = { texte: Record<string, Eintrag> };
type Datei = typeof daten;
export type TextSeiteId = Exclude<keyof Datei, `_${string}`>;
type Abschnitte<S extends TextSeiteId> = Datei[S]['abschnitte'];
type Schluessel<T> = T extends { texte: infer X } ? keyof X & string : never;

export function texte<S extends TextSeiteId, A extends keyof Abschnitte<S> & string>(
  lang: Lang,
  seite: S,
  abschnitt: A,
): Record<Schluessel<Abschnitte<S>[A]>, string> {
  const a = (daten[seite].abschnitte as Record<string, Abschnitt>)[abschnitt];
  if (!a) throw new Error(`texte.json: Abschnitt „${seite}.${abschnitt}“ fehlt.`);
  return Object.fromEntries(Object.entries(a.texte).map(([k, e]) => [k, (lang === 'en' && e.en.trim()) || e.de])) as never;
}

/**
 * Texte eines Abschnitts, der kopiert sein kann (Website-Editor, „Duplizieren“): Schlüssel wie die Vorlage, gelesen
 * unter der Id der Kopie. Dazu Schlüssel kopierter Karten („profi--2_titel“) und freier Felder („feld-1“).
 *   const t = texteVon(lang, 'startseite', 'einstiege', id);   t.titel, t[`${karte}_titel`]
 */
export function texteVon<S extends TextSeiteId, A extends keyof Abschnitte<S> & string>(
  lang: Lang,
  seite: S,
  vorlage: A,
  id: string,
): Record<Schluessel<Abschnitte<S>[A]>, string> & Record<string, string> {
  return texteLose(lang, seite, id in daten[seite].abschnitte ? id : vorlage) as never;
}

/** Texte eines Abschnitts ohne Prüfung (freie Abschnitte, Felder); fehlt er, ein leeres Objekt */
export function texteLose(lang: Lang, seite: string, abschnitt: string): Record<string, string> {
  const a = ((daten as unknown as Record<string, { abschnitte?: Record<string, Abschnitt> }>)[seite]?.abschnitte ?? {})[abschnitt];
  return Object.fromEntries(Object.entries(a?.texte ?? {}).map(([k, e]) => [k, (lang === 'en' && e.en?.trim()) || e.de || '']));
}

/** Platzhalter füllen: fuellen('Alle {n} Lektionen', { n: 6 }) → 'Alle 6 Lektionen' */
export function fuellen(text: string, werte: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in werte ? String(werte[k]) : m));
}
