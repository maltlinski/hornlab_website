/**
 * Inhalte der Website (nicht im Code): Lektionen und Wiki-Begriffe.
 * Englische Fassungen in Feldern mit Endung _en (gelesen mit loc() aus src/lib/i18n.ts).
 */
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { file, glob } from 'astro/loaders';
import { PHASEN } from './lib/phasen';
import { planFehler } from './lib/ueben';


const video = z.object({
  /** zweistellig mit Unterpunkt: 00.1, 01.3 */
  nummer: z.string().regex(/^\d{2}\.\d$/),
  phase: z.enum(PHASEN),
  titel: z.string(),
  titel_en: z.string().optional(),
  /** Dauer als m:ss */
  dauer: z.string().regex(/^\d{1,2}:\d{2}$/),
  /** Videodateien in public/videos/<datei>.* (webm, mp4, Poster, Untertitel .de/.en.vtt); fehlt es: „Video folgt“ */
  datei: z.string().regex(/^\d{2}-\d$/).optional(),
  /** bestimmte Videodatei in public/videos/ statt <datei>.webm/.mp4 (legt der Website-Editor beim Austauschen an) */
  video: z.string().regex(/^[a-z0-9-]+\.(mp4|webm|m4v)$/).optional(),
  /** bestimmtes Standbild in public/videos/ statt <datei>-poster.webp */
  poster: z.string().regex(/^[a-z0-9-]+\.(webp|jpg|png)$/).optional(),
  text: z.string(),
  text_en: z.string().optional(),
  /** Spür-Moment am Ende der Erklärung (höchstens einer je Abschnitt) */
  spuer: z.string().optional(),
  spuer_en: z.string().optional(),
});

const lektionen = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/lektionen' }),
  schema: z.object({
    nummer: z.string().regex(/^\d{2}$/),
    titel: z.string(),
    titel_en: z.string().optional(),
    /** kurzer Name für den Lernpfad */
    kurz: z.string(),
    kurz_en: z.string().optional(),
    /** ein Satz, der das Konzept nennt, kein Versprechen */
    beschreibung: z.string(),
    beschreibung_en: z.string().optional(),
    /**
     * Beispielstand für das Mockup (später aus dem Konto der Person):
     * done = erledigt, new = nächste freie Lektion, open = frei, locked = gesperrt
     */
    status: z.enum(['done', 'new', 'open', 'locked']).default('locked'),
    videos: z.array(video).length(4),
    sichtbar: z.boolean().default(true),
  }),
});

const wiki = defineCollection({
  loader: file('./src/content/wiki/begriffe.yaml'),
  schema: z.object({
    begriff: z.string(),
    begriff_en: z.string(),
    text: z.string(),
    text_en: z.string().optional(),
    siehe: z.array(z.string()).default([]),
  }),
});

const plan = z.object({ 5: z.string(), 12: z.string(), 20: z.string() });
/** Übungen und Tagespläne des Übungsraums, je Lektion eine Datei (docs/intern.md) */
const ueben = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/ueben' }),
  schema: z.object({
    lektion: z.string().regex(/^\d{2}$/),
    frage: z.string(),
    frage_en: z.string().optional(),
    antworten: z.array(z.string()).length(3),
    antworten_en: z.array(z.string()).length(3).optional(),
    beispiel: z.string(),
    beispiel_en: z.string().optional(),
    uebungen: z.record(z.string(), z.object({
      /** Titel, Phase und Video kommen aus der Lektion */
      video: z.string().regex(/^\d{2}\.\d$/),
      horn: z.boolean(),
      luft: z.boolean(),
      hinweis: z.string(),
      hinweis_en: z.string().optional(),
      takt: z.array(z.object({
        wort: z.string(),
        wort_en: z.string().optional(),
        sekunden: z.number().int().min(1).max(60),
        stufe: z.number().int().min(0).max(2),
      })).min(1),
    })),
    plaene: z.object({ mit: plan, ohne: plan }),
  }).superRefine((d, ctx) => {
    for (const message of planFehler(d.uebungen, d.plaene)) ctx.addIssue({ code: 'custom', message });
  }),
});

export const collections = { lektionen, wiki, ueben };
