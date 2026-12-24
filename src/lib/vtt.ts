/**
 * Untertitel und Transkript der Videos (public/videos/<datei>.<lang>.vtt, dazu <datei>.<lang>.txt zum Herunterladen).
 * Ohne Node-Abhängigkeiten: läuft beim Bauen (src/lib/video.ts) und im Website-Editor (src/lib/bearbeiten.ts).
 *
 * Im Editor ist ein Transkript eine Liste von Zeilen mit Startzeit; jede Zeile läuft bis zur nächsten, die letzte
 * bis `schluss`. So muss niemand Endzeiten pflegen. Gelesen wird WebVTT und SRT (Untertitel-Dateien anderer Programme).
 */

export interface Zeile { start: number; ende: number; text: string }
export interface Transkript { zeilen: { start: number; text: string }[]; schluss: number }

const sekunden = (z: string) => {
  const teile = z.trim().replace(',', '.').split(':').map(Number);
  return teile.reduce((summe, x) => summe * 60 + x, 0);
};

/** Tags entfernen, bis keiner mehr da ist: aus verschachtelten Resten („<<b>i>“) entsteht so kein neuer */
function ohneTags(text: string): string {
  let vorher: string;
  do {
    vorher = text;
    text = text.replace(/<[^>]+>/g, '');
  } while (text !== vorher);
  return text;
}

/** WebVTT oder SRT lesen: Blöcke mit „start --> ende“, Text ohne Tags, Zeilen zusammengefügt. */
export function vttLesen(vtt: string): Zeile[] {
  return vtt.replace(/\r/g, '').split(/\n\n+/).flatMap((block) => {
    const zeilen = block.split('\n');
    const i = zeilen.findIndex((z) => z.includes('-->'));
    if (i < 0) return [];
    const [von, bis] = zeilen[i].split('-->');
    const text = ohneTags(zeilen.slice(i + 1).join(' ')).replace(/\s+/g, ' ').trim();
    return text ? [{ start: sekunden(von), ende: sekunden(bis.trim().split(/\s+/)[0]), text }] : [];
  });
}

export function transkriptAus(vtt: string): Transkript {
  const z = vttLesen(vtt);
  return { zeilen: z.map(({ start, text }) => ({ start, text })), schluss: z.length ? z[z.length - 1].ende : 0 };
}

/** Zeilen mit Ende: nach der Zeit geordnet, leere weg, jede bis zur nächsten */
export function zeilenMitEnde(t: Transkript): Zeile[] {
  const z = [...(t.zeilen ?? [])].filter((x) => x.text?.trim()).sort((a, b) => a.start - b.start);
  return z.map((x, i) => {
    const ende = i < z.length - 1 ? z[i + 1].start : t.schluss > x.start ? t.schluss : x.start + 4;
    return { start: x.start, ende, text: x.text.replace(/\s+/g, ' ').trim() };
  });
}

const zwei = (n: number) => String(n).padStart(2, '0');
/** 00:01:02.500 */
export const zeitstempel = (s: number) => {
  const ms = Math.round(Math.max(0, s) * 1000);
  return `${zwei(Math.floor(ms / 3600000))}:${zwei(Math.floor(ms / 60000) % 60)}:${zwei(Math.floor(ms / 1000) % 60)}.${String(ms % 1000).padStart(3, '0')}`;
};
/** Sekunden als m:ss (Zeitangaben im Transkript) */
export const zeitText = (s: number) => `${Math.floor(s / 60)}:${zwei(Math.floor(s % 60))}`;
/** Sekunden als m:ss.z (zum Bearbeiten, Zehntel) */
export const zeitGenau = (s: number) => {
  const z = Math.round(Math.max(0, s) * 10);
  return `${Math.floor(z / 600)}:${zwei(Math.floor(z / 10) % 60)}.${z % 10}`;
};
/** „1:02.5“, „0:06“, „62.5“ oder „62,5“ → Sekunden; ungültig → null */
export function zeitLesen(t: string): number | null {
  const m = /^\s*(?:(\d{1,3}):)?(\d{1,4})(?:[.,](\d{1,3}))?\s*$/.exec(t);
  if (!m) return null;
  const s = (m[1] ? Number(m[1]) * 60 : 0) + Number(m[2]) + (m[3] ? Number(`0.${m[3]}`) : 0);
  return m[1] && Number(m[2]) > 59 ? null : s;
}

/** Kopf einer neuen VTT-Datei */
export const vttKopf = (lang: string) => `WEBVTT\nKind: captions\nLanguage: ${lang}`;

/** WebVTT schreiben (Format wie scripts/beispielvideos/erzeugen.mjs: nummerierte Blöcke, Zeilenende am Schluss) */
export function vttSchreiben(t: Transkript, kopf: string): string {
  const aus = [kopf.trim(), ''];
  zeilenMitEnde(t).forEach((z, i) => aus.push(String(i + 1), `${zeitstempel(z.start)} --> ${zeitstempel(z.ende)}`, z.text, ''));
  return aus.join('\n');
}

/** Transkript zum Herunterladen: Kopfzeile, Leerzeile, „[m:ss] Text“ */
export function transkriptText(t: Transkript, kopfzeile: string): string {
  return [kopfzeile, '', ...zeilenMitEnde(t).map((z) => `[${zeitText(z.start)}] ${z.text}`), ''].join('\n');
}
