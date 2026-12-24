/**
 * Regeln der Marke aus dem Designsystem (design/system/README.md), geprüft an der gebauten Website (dist/):
 * - Der Name ist immer „hornlab“: ein Wort, klein – nie „Horn Lab“, „HornLab“ oder „HORNLAB“.
 * - Höchstens eine Hauptaktion (primary-Button) pro Seite.
 * - Keine Ausrufezeichen, keine Emojis in sichtbaren Texten.
 */
import { test, expect, type Page } from '@playwright/test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const seiten = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? seiten(p) : n.endsWith('.html') ? [p] : [];
  });
/** Text der Seite ohne Skripte und Stile, je Textstück durch ein Leerzeichen getrennt; gelesen vom Browser, ohne die Seite auszuführen */
const text = (page: Page, html: string) =>
  page.evaluate((html) => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('script, style').forEach((el) => el.remove());
    const stuecke: string[] = [];
    const lauf = doc.createTreeWalker(doc.documentElement, NodeFilter.SHOW_TEXT);
    while (lauf.nextNode()) stuecke.push(lauf.currentNode.textContent ?? '');
    return `${stuecke.join(' ')} `;
  }, html);

for (const datei of seiten(DIST)) {
  test(`${datei}: Marke, eine Hauptaktion, Tonfall`, async ({ page }) => {
    const html = readFileSync(datei, 'utf8');
    const t = await text(page, html);
    expect(t).toContain('hornlab');
    expect(t).not.toMatch(/Horn ?Lab|HORNLAB|Hornlab/);
    expect(html.match(/hl-btn--primary/g)?.length ?? 0).toBeLessThanOrEqual(1);
    expect(t).not.toMatch(/!\s/);
    expect(t).not.toMatch(/\p{Emoji_Presentation}/u);
  });
}
