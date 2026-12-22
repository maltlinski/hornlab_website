/**
 * Übungsraum: Regeln ohne Oberfläche und ohne Speicher (docs/intern.md). Läuft beim Bauen, im Browser und in den Tests.
 * Einträge im Protokoll, Tagesplan, Schonfrist nach Schmerz, die letzten zwei Wochen.
 */
export const ZEITEN = [5, 12, 20] as const;
export type Zeit = (typeof ZEITEN)[number];
export const ANSATZ = ['frisch', 'muede', 'weh'] as const;
export type Ansatz = (typeof ANSATZ)[number];

/** So viele Tage nach einer Schmerzmeldung steht das Horn nicht im Plan. Vorschlag, fachlich zu prüfen. */
export const SCHONTAGE = 3;

export interface Takt { wort: string; sekunden: number; stufe: number }
export interface Uebung {
  id: string;
  titel: string;
  phase: string;
  /** Nummer des Videos (01.3) und seine Dateien; ohne Datei gibt es im Üben keinen Knopf „Video“ */
  video: string;
  quellen: { src: string; type: string }[];
  poster?: string;
  untertitel?: string;
  horn: boolean;
  luft: boolean;
  /** Übung aus einer früheren Lektion */
  wiederholung: string | null;
  hinweis: string;
  takt: Takt[];
}
export interface Runde { uebung: string; minuten: number }
export interface LektionPlan {
  lektion: string;
  kurz: string;
  frage: string;
  antworten: string[];
  beispiel: string;
  uebungen: Record<string, Uebung>;
  plaene: Record<'mit' | 'ohne', Record<string, Runde[]>>;
}

/** Was jemand auf „Heute“ gewählt hat (nur für diesen Tag, bleibt im Browser) */
export interface Wahl { tag: string; ansatz: Ansatz; zeit: Zeit; dienst: boolean; lektion: string | null }

export interface Eintrag {
  id: string;
  /** Tag in der Zeitzone der Person, JJJJ-MM-TT */
  tag: string;
  lektion: string;
  minuten: number;
  /** 2 ging gut, 1 mal so, 0 noch nicht, null nicht gefragt (Pause wegen Schmerz) */
  gefuehl: 0 | 1 | 2 | null;
  notiz: string;
  schmerz: boolean;
  ansatz: Ansatz;
}

/** „finden 2, halten 3“ → Runden */
export const rundenLesen = (text: string): Runde[] =>
  text.split(',').map((t) => {
    const [uebung, min] = t.trim().split(/\s+/);
    return { uebung, minuten: Number(min) };
  });

/** Fehler in den Plänen einer Lektion (Schema in content.config.ts): der Build bricht damit ab */
export function planFehler(uebungen: Record<string, { horn: boolean }>, plaene: Record<'mit' | 'ohne', Record<string, string>>): string[] {
  const fehler: string[] = [];
  for (const art of ['mit', 'ohne'] as const) {
    for (const zeit of ZEITEN) {
      const runden = rundenLesen(plaene[art][zeit] ?? '');
      const ort = `plaene.${art}.${zeit}`;
      for (const r of runden) {
        if (!(r.uebung in uebungen)) fehler.push(`${ort}: Übung „${r.uebung}“ gibt es nicht`);
        else if (art === 'ohne' && uebungen[r.uebung].horn) fehler.push(`${ort}: „${r.uebung}“ braucht das Horn`);
        if (!Number.isInteger(r.minuten) || r.minuten < 1) fehler.push(`${ort}: „${r.uebung}“ ohne ganze Minuten`);
      }
      const summe = runden.reduce((a, r) => a + r.minuten, 0);
      if (summe !== zeit) fehler.push(`${ort}: ergibt ${summe} statt ${zeit} Minuten`);
    }
  }
  return fehler;
}

/* ---------- Tage ---------- */
export const tagText = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Mittag, damit die Umstellung auf Sommerzeit keinen Tag verschiebt */
export const tagDatum = (tag: string): Date => new Date(`${tag}T12:00:00`);
export function tagPlus(tag: string, n: number): string {
  const d = tagDatum(tag);
  d.setDate(d.getDate() + n);
  return tagText(d);
}

/* ---------- Plan ---------- */
/** letzte Schmerzmeldung, solange die Schonfrist läuft: { am, bis } – bis ist der letzte Tag ohne Horn */
export function schonfrist(eintraege: Eintrag[], heute: string): { am: string; bis: string } | null {
  const am = eintraege.filter((e) => e.schmerz && e.tag <= heute).map((e) => e.tag).sort().at(-1);
  if (!am) return null;
  const bis = tagPlus(am, SCHONTAGE);
  return heute <= bis ? { am, bis } : null;
}

export function planFuer(p: LektionPlan, wahl: Pick<Wahl, 'ansatz' | 'zeit' | 'dienst'>, schonen: boolean): Runde[] {
  const ohne = wahl.dienst || wahl.ansatz !== 'frisch' || schonen;
  return p.plaene[ohne ? 'ohne' : 'mit'][wahl.zeit];
}

/** Übungen eines Plans in ihrer Reihenfolge, je einmal, mit der Summe ihrer Minuten */
export function uebungenVon(runden: Runde[]): Runde[] {
  const summe = new Map<string, number>();
  for (const r of runden) summe.set(r.uebung, (summe.get(r.uebung) ?? 0) + r.minuten);
  return [...summe].map(([uebung, minuten]) => ({ uebung, minuten }));
}

/* ---------- Protokoll ---------- */
/** Minuten der letzten 14 Tage, heute zuletzt */
export function zweiWochen(eintraege: Eintrag[], heute: string): { tag: string; minuten: number }[] {
  return Array.from({ length: 14 }, (_, i) => {
    const tag = tagPlus(heute, i - 13);
    return { tag, minuten: eintraege.filter((e) => e.tag === tag).reduce((a, e) => a + e.minuten, 0) };
  });
}

export const NOTIZ_MAX = 1000;

/** Eintrag aus Speicher, Datenbank oder Sicherung prüfen; Unlesbares ist null */
export function eintragLesen(x: unknown): Eintrag | null {
  if (typeof x !== 'object' || x === null) return null;
  const e = x as Record<string, unknown>;
  const id = typeof e.id === 'string' && /^[0-9a-f-]{36}$/i.test(e.id) ? e.id : null;
  const tag = typeof e.tag === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.tag) && !Number.isNaN(tagDatum(e.tag).getTime()) ? e.tag : null;
  const minuten = Number(e.minuten);
  if (!id || !tag || !Number.isInteger(minuten) || minuten < 0 || minuten > 600) return null;
  return {
    id, tag, minuten,
    lektion: typeof e.lektion === 'string' && /^\d{2}$/.test(e.lektion) ? e.lektion : '00',
    gefuehl: e.gefuehl === 0 || e.gefuehl === 1 || e.gefuehl === 2 ? e.gefuehl : null,
    notiz: typeof e.notiz === 'string' ? e.notiz.slice(0, NOTIZ_MAX) : '',
    schmerz: e.schmerz === true,
    ansatz: ANSATZ.includes(e.ansatz as Ansatz) ? (e.ansatz as Ansatz) : 'frisch',
  };
}

/** Inhalt der Sicherung (Konto → Protokoll herunterladen); Einlesen prüft jeden Eintrag mit eintragLesen() */
export const sicherungText = (eintraege: Eintrag[]): string => JSON.stringify({ art: 'hornlab-protokoll', v: 1, eintraege }, null, 2);

/** neueste zuerst; am selben Tag bleibt die Reihenfolge des Speichers (zuletzt gespeichert zuerst) */
export const sortiert = (eintraege: Eintrag[]): Eintrag[] => [...eintraege].sort((a, b) => b.tag.localeCompare(a.tag));

/* ---------- HTML des Plans: beim Bauen und im Browser gleich ---------- */
export const sauber = (t: string): string => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const klasse = (u: Uebung) => `f-${u.phase}${u.wiederholung ? ' wdh' : ''}`;

export const strichHtml = (runden: Runde[], uebungen: Record<string, Uebung>, innen = ''): string =>
  runden.map((r, n) => `<span class="${klasse(uebungen[r.uebung])}" style="--min:${r.minuten};--n:${n}">${innen}</span>`).join('');

export interface PlanTexte { min: string; mit_horn: string; ohne_horn: string; wiederholung: string }
export function uebungenHtml(runden: Runde[], uebungen: Record<string, Uebung>, t: PlanTexte): string {
  return uebungenVon(runden).map(({ uebung, minuten }) => {
    const u = uebungen[uebung];
    const dazu = [u.horn ? t.mit_horn : t.ohne_horn, u.wiederholung && t.wiederholung.replace('{n}', u.wiederholung)].filter(Boolean).join(', ');
    return `<li><p class="strich__min"><i class="hl-glyph hl-glyph--${u.phase}" aria-hidden="true"></i>${t.min.replace('{n}', String(minuten))}</p>`
      + `<b>${sauber(u.titel)}</b><small>${sauber(dazu)}</small></li>`;
  }).join('');
}
