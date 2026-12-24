/**
 * Gemeinsamer Anfang aller Seiten des Übungsraums: Daten der Seite lesen, Speicher wählen (Browser oder Konto), Stand
 * laden, Lernpfad in der Leiste, dann den Inhalt zeigen. Ohne Anmeldung geht es bei aktiven Konten zu „Anmelden“.
 */
import type { Eintrag, LektionPlan, Wahl } from '../../lib/ueben';
import { ANSATZ, tagDatum, tagText, ZEITEN, zweiWochen } from '../../lib/ueben';
import { url } from '../../lib/i18n';
import type texteJson from '../../settings/texte.json';
import { neu } from './plan';
import { BrowserSpeicher, type Speicher, type Stand } from './speicher';

type Abschnitte = (typeof texteJson)['intern']['abschnitte'];
type Texte = { [A in keyof Abschnitte]: Record<keyof Abschnitte[A]['texte'] & string, string> };
export interface Daten {
  lang: 'de' | 'en';
  kontoAktiv: boolean;
  plaene: LektionPlan[];
  texte: Omit<Texte, 'leiste'>;
}
export const daten = JSON.parse(document.getElementById('intern-daten')!.textContent!) as Daten;
/** Adresse einer Seite des Übungsraums: aus den festen Routen, nicht aus den Daten der Seite */
export const adresse = (seite: 'intern' | 'ueben' | 'protokoll' | 'konto' | 'anmelden') => url(daten.lang === 'en' ? 'en' : 'de', seite);
export const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document): T => {
  const el = r.querySelector<T>(s);
  if (!el) throw new Error(`Übungsraum: ${s} fehlt`);
  return el;
};
export const main = $('[data-intern]');
/** Seite liegt im Website-Editor: nichts läuft, nichts leitet weiter */
export const imEditor = document.documentElement.hasAttribute('data-bearbeiten');
export const fuellen = (t: string, w: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (m, k: string) => (k in w ? String(w[k]) : m));
export const heute = () => tagText(new Date());
export const zeigen = () => { main.dataset.zustand = 'bereit'; };

/** Lektion, aus der gerade geübt wird: gewählt, sonst die erste mit einem Plan */
export const planVon = (lektion: string | null) => daten.plaene.find((p) => p.lektion === lektion) ?? daten.plaene[0];

export async function starten(aufbauen: (ctx: { speicher: Speicher; stand: Stand }) => void | Promise<void>): Promise<void> {
  try {
    let speicher: Speicher | null = new BrowserSpeicher();
    if (daten.kontoAktiv && !imEditor) {
      speicher = await (await import('./konto')).kontoSpeicher();
      if (!speicher) return location.replace(adresse('anmelden'));
    }
    const stand = await speicher.laden();
    pfadZeigen(planVon(stand.lektion).lektion);
    await aufbauen({ speicher, stand });
  } catch (e) {
    console.error(e);
    main.dataset.fehler = '';
    $('[data-laden-fehler]').hidden = false;
  }
  zeigen();
}

export function pfadZeigen(aktuell: string) {
  for (const li of document.querySelectorAll<HTMLElement>('[data-pfad] [data-lektion]')) {
    const nr = li.dataset.lektion!;
    li.className = nr < aktuell ? 'fertig' : nr === aktuell ? 'jetzt' : 'frei';
    if (nr === aktuell) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  }
}

/* ---------- Datum ---------- */
const format = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat(daten.lang === 'en' ? 'en-GB' : 'de-DE', o);
  return (tag: string) => f.format(tagDatum(tag));
};
export const datumLang = format({ weekday: 'long', day: 'numeric', month: 'long' });
export const datumKurz = format({ day: 'numeric', month: 'long' });
export const datumListe = format({ weekday: 'short', day: '2-digit', month: '2-digit' });
const wochentag = format({ weekday: 'short' });

/* ---------- Wahl auf „Heute“, gilt nur an diesem Tag ---------- */
const WAHL = 'hornlab-heute';
export function wahlLesen(): Wahl {
  const leer: Wahl = { tag: heute(), ansatz: 'frisch', zeit: 12, dienst: false, lektion: null };
  try {
    const w = JSON.parse(sessionStorage.getItem(WAHL) ?? 'null') as Wahl | null;
    return w && w.tag === leer.tag && ANSATZ.includes(w.ansatz) && ZEITEN.includes(w.zeit) ? { ...leer, ...w } : leer;
  } catch { return leer; }
}
export function wahlMerken(w: Wahl) {
  try { sessionStorage.setItem(WAHL, JSON.stringify(w)); } catch { /* gesperrt: dann gilt der Vorschlag */ }
}

/* ---------- Die letzten zwei Wochen als Striche (Heute und Protokoll) ---------- */
export function tageZeigen(eintraege: Eintrag[]) {
  const t = daten.texte.heute;
  const tage = zweiWochen(eintraege, heute());
  const hoechste = Math.max(20, ...tage.map((x) => x.minuten));
  $('[data-tage]').replaceChildren(...tage.map(({ tag, minuten }, i) => {
    const strich = neu('i');
    if (minuten) strich.style.height = `${Math.max(12, Math.round((minuten / hoechste) * 100))}px`;
    const el = neu('div', `${minuten ? 'voll' : 'leer'}${i === 13 ? ' heute' : ''}`, strich, neu('span', '', wochentag(tag).replace('.', '')));
    el.title = `${datumListe(tag)}: ${fuellen(t.min, { n: minuten })}`;
    return el;
  }));
  const geuebt = tage.filter((x) => x.minuten).length;
  $('[data-tage-text]').textContent = geuebt ? fuellen(t.wochen_text, { tage: geuebt }) : t.wochen_leer;
}
