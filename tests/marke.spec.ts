/**
 * Regeln der Marke aus dem Designsystem (design/system/README.md), geprüft an der gebauten Website (dist/):
 * - Der Name ist immer „hornlab“: ein Wort, klein – nie „Horn Lab“, „HornLab“ oder „HORNLAB“.
 * - Höchstens eine Hauptaktion (primary-Button) pro Seite.
 * - Keine Ausrufezeichen, keine Emojis in sichtbaren Texten.
 */
import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const seiten = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? seiten(p) : n.endsWith('.html') ? [p] : [];
  });
/** sichtbarer Text ohne Skripte, Stile und Tags */
const text = (html: string) =>
  html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');

for (const datei of seiten(DIST)) {
  test(`${datei}: Marke, eine Hauptaktion, Tonfall`, () => {
    const html = readFileSync(datei, 'utf8');
    const t = text(html);
    expect(t).not.toMatch(/Horn ?Lab|HORNLAB|Hornlab/);
    expect(html.match(/hl-btn--primary/g)?.length ?? 0).toBeLessThanOrEqual(1);
    expect(t).not.toMatch(/!\s/);
    expect(t).not.toMatch(/\p{Emoji_Presentation}/u);
  });
}
