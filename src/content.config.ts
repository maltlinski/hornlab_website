/**
 * Inhalte der Website (nicht im Code): Lektionen und Wiki-Begriffe.
 * Englische Fassungen in Feldern mit Endung _en (gelesen mit loc() aus src/lib/i18n.ts).
 */
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { file, glob } from 'astro/loaders';
import { PHASEN } from './lib/phasen';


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

export const collections = { lektionen, wiki };
