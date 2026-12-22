/**
 * Zweisprachigkeit (Deutsch zuerst, Englisch unter /en/).
 *
 * - Deutsch ist Standard und hat kein Präfix: /kurs/
 * - Englisch liegt unter /en/ mit englischen Adressen: /en/course/
 * - Sichtbare Texte stehen in src/settings/texte.json (gelesen mit texte() aus ./texte).
 *   tr(lang, { de, en }) nur für Beschriftungen für Screenreader.
 * - Inhalte (Lektionen, Wiki): Felder mit Endung _en, z. B. titel_en → loc(data, 'titel', lang)
 *
 * Neue Seite? Route hier in `routes` eintragen und unter src/pages/ + src/pages/en/ anlegen.
 */
import { href } from './url';

export const locales = ['de', 'en'] as const;
export type Lang = (typeof locales)[number];

export const langNames: Record<Lang, string> = { de: 'Deutsch', en: 'English' };
export const htmlLang: Record<Lang, string> = { de: 'de', en: 'en' };

export function getLang(astro: { currentLocale?: string }): Lang {
  return astro.currentLocale === 'en' ? 'en' : 'de';
}

/** Seitenadressen je Sprache (ohne Basis-Pfad). */
export const routes = {
  home: { de: '', en: '' },
  methode: { de: 'methode/', en: 'method/' },
  kurs: { de: 'kurs/', en: 'course/' },
  wiki: { de: 'wiki/', en: 'wiki/' },
  ueber: { de: 'ueber-uns/', en: 'about/' },
  // Übungsraum (docs/intern.md)
  intern: { de: 'intern/', en: 'practice/' },
  ueben: { de: 'intern/ueben/', en: 'practice/session/' },
  protokoll: { de: 'intern/protokoll/', en: 'practice/log/' },
  konto: { de: 'intern/konto/', en: 'practice/account/' },
  anmelden: { de: 'intern/anmelden/', en: 'practice/sign-in/' },
  impressum: { de: 'impressum/', en: 'legal-notice/' },
  datenschutz: { de: 'datenschutz/', en: 'privacy/' },
} as const satisfies Record<string, Record<Lang, string | null>>;
export type RouteKey = keyof typeof routes;

/**
 * Link zu einer Seite in einer Sprache.
 *   url('en', 'kurs')          → /en/course/
 *   url('de', 'kurs', '01/')   → /kurs/01/
 *   url('de', 'wiki', '#zungendichtung') → /wiki/#zungendichtung
 * Gibt es die Seite in der Sprache nicht, wird auf die deutsche verlinkt.
 */
export function url(lang: Lang, key: RouteKey, rest = ''): string {
  const r: string | null = routes[key][lang];
  const useLang = r === null ? 'de' : lang;
  const path = (r ?? routes[key].de) + rest;
  return href((useLang === 'de' ? '' : `${useLang}/`) + path);
}

/** Wählt den Text-Block der Sprache (mit deutschem Fallback je Schlüssel). */
export function tr<T extends Record<string, unknown>>(lang: Lang, texts: { de: T; en: Partial<T> }): T {
  return lang === 'de' ? texts.de : ({ ...texts.de, ...texts.en } as T);
}

/** Lokalisiertes Inhaltsfeld: loc(data, 'titel', 'en') → data.titel_en ?? data.titel */
export function loc<D extends Record<string, unknown>, K extends keyof D & string>(data: D, field: K, lang: Lang): D[K] {
  if (lang === 'de') return data[field];
  const v = data[`${field}_${lang}` as keyof D];
  return (v === undefined || v === null || v === '' ? data[field] : v) as D[K];
}
