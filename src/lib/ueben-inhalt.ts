/**
 * Übungen und Pläne laden (src/content/ueben/, nur beim Bauen), Titel, Phase und Dateien kommen aus der Lektion.
 * Nur Lektionen, die frei sind und einen Plan haben.
 */
import { getCollection } from 'astro:content';
import { loc, type Lang } from './i18n';
import { getLektionen, istFrei } from './lektionen';
import { rundenLesen, type LektionPlan, type Uebung } from './ueben';
import { videoDateien } from './video';

export async function getPlaene(lang: Lang): Promise<LektionPlan[]> {
  const lektionen = await getLektionen();
  const videos = new Map(lektionen.flatMap((l) => l.videos.map((v) => [v.nummer, v] as const)));
  const plaene = (await getCollection('ueben')).map((e) => e.data).sort((a, b) => a.lektion.localeCompare(b.lektion));
  return plaene.flatMap((p): LektionPlan[] => {
    const l = lektionen.find((x) => x.nummer === p.lektion);
    if (!l || !istFrei(l)) return [];
    const uebungen = Object.fromEntries(Object.entries(p.uebungen).map(([id, u]): [string, Uebung] => {
      const v = videos.get(u.video);
      if (!v) throw new Error(`src/content/ueben/${p.lektion}.yaml: Übung „${id}“ nennt das Video ${u.video}, das es in keiner sichtbaren Lektion gibt.`);
      const d = v.datei ? videoDateien(v.datei, v) : null;
      const andere = u.video.slice(0, 2);
      return [id, {
        id, titel: loc(v, 'titel', lang), phase: v.phase, video: u.video,
        quellen: d?.quellen ?? [], poster: d?.poster, untertitel: d?.untertitel[lang] ?? d?.untertitel.de,
        horn: u.horn, luft: u.luft, wiederholung: andere === p.lektion ? null : andere,
        hinweis: loc(u, 'hinweis', lang), takt: u.takt.map((t) => ({ wort: loc(t, 'wort', lang), sekunden: t.sekunden, stufe: t.stufe })),
      }];
    }));
    const runden = (x: Record<string, string>) => Object.fromEntries(Object.entries(x).map(([zeit, t]) => [zeit, rundenLesen(t)]));
    return [{
      lektion: p.lektion, kurz: loc(l, 'kurz', lang),
      frage: loc(p, 'frage', lang), antworten: loc(p, 'antworten', lang), beispiel: loc(p, 'beispiel', lang),
      uebungen, plaene: { mit: runden(p.plaene.mit), ohne: runden(p.plaene.ohne) },
    }];
  });
}
