import { test, expect, type Page } from '@playwright/test';
import { abschnittSichtbar } from './inhalt';

// DJ-Pult auf der Startseite (src/components/sections/DjPult.astro, src/scripts/dj-pult.ts)

test.skip(!abschnittSichtbar('startseite', 'pult'), 'DJ-Pult steht gerade nicht auf der Seite');

const teile = (page: Page) => {
  const pult = page.locator('[data-pult]');
  const deck = (id: string) => pult.locator(`[data-pult-deck="${id}"]`);
  return {
    pult,
    laut: deck('laut').locator('[data-pult-regler]'),
    hoch: deck('hoch').locator('[data-pult-regler]'),
    griff: deck('laut').locator('[data-pult-griff]'),
    start: pult.locator('[data-pult-start]'),
    technik: pult.locator('[data-pult-technik]'),
    status: pult.locator('[data-pult-status]'),
    texte: async () => JSON.parse((await pult.getAttribute('data-texte'))!) as Record<string, string>,
  };
};

test('DJ-Pult: mit Technik ändert sich nur ein Wert, ohne zieht er den anderen mit', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const pfad of ['/', '/en/']) {
    await page.goto(pfad);
    const { laut, hoch, technik, status, texte } = teile(page);
    const t = await texte();
    await expect(status).toHaveText(t.anfang);
    const vorher = Number(await hoch.inputValue());

    await laut.focus();
    await page.keyboard.press('End');
    await expect(laut).toHaveValue('100');
    await expect(hoch).toHaveValue(String(vorher));
    await expect(status).toHaveText(t.nur_lautstaerke);

    await technik.click();
    await expect(technik).toHaveAttribute('aria-checked', 'false');
    await expect(technik).toContainText(t.gekoppelt);
    await laut.focus();
    await page.keyboard.press('Home');
    await expect(laut).toHaveValue('0');
    await expect(hoch).toHaveValue('0');
    await expect(status).toHaveText(t.ohne_technik);
  }
});

test('DJ-Pult: der Teller lässt sich mit der Maus drehen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'nur mit der Maus');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const { laut, hoch, griff } = teile(page);
  await griff.scrollIntoViewIfNeeded();
  const k = (await griff.boundingBox())!;
  const [mx, my, r] = [k.x + k.width / 2, k.y + k.height / 2, k.width * 0.3];
  // eine Vierteldrehung im Uhrzeigersinn, von oben nach rechts: 90 von 270 Grad
  await page.mouse.move(mx, my - r);
  await page.mouse.down();
  await page.mouse.move(mx + r * Math.SQRT1_2, my - r * Math.SQRT1_2);
  await page.mouse.move(mx + r, my);
  await page.mouse.up();
  await page.mouse.move(mx, my + r);
  expect(Math.abs(Number(await laut.inputValue()) - (45 + 100 / 3))).toBeLessThanOrEqual(2);
  await expect(hoch).toHaveValue('45');
});

test('DJ-Pult: Start schaltet den Ton ein, außerhalb des Bildes geht er aus', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/methode/');
  await page.goto('/');
  const { pult, start } = teile(page);
  const welle = pult.locator('[data-pult-welle]');
  const flach = await welle.getAttribute('d');
  await start.click();
  await expect(start).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => welle.getAttribute('d')).not.toBe(flach);
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await expect(start).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});

test('DJ-Pult: führt sich einmal selbst vor, ein Druck auf das Stoppzeichen hält es an', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'breit führt stattdessen das Scrollen');
  await page.goto('/methode/');
  await page.goto('/');
  const { pult, start, status, texte } = teile(page);
  const t = await texte();
  await pult.locator('[data-pult-geraet]').evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }));
  await expect(start).toHaveAttribute('aria-pressed', 'true', { timeout: 6000 });
  await expect(status).toHaveText(t.lauter);
  await start.click();
  await expect(start).toHaveAttribute('aria-pressed', 'false');
  await expect(status).toHaveText(t.anfang);
  await expect(pult.locator('.is-blass')).toHaveCount(0);
  await page.waitForTimeout(2500);
  await expect(start).toHaveAttribute('aria-pressed', 'false');
});

/** Lage des Pults im Raum: Einheitsmatrix = flach */
const flach = (page: Page) => page.locator('[data-pult-geraet]').evaluate((el) => {
  const m = new DOMMatrix(getComputedStyle(el).transform);
  return [m.m12, m.m13, m.m21, m.m23, m.m31, m.m32].every((x) => Math.abs(x) < 0.002);
});

test('DJ-Pult: breit führt das Scrollen durch die Erklärung, das Pult richtet sich auf und steht am Ende flach', async ({ page, isMobile }) => {
  test.skip(isMobile, 'schmal führt sich das Pult selbst vor');
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/methode/');
  await page.goto('/');
  const { pult, laut, hoch, start, technik, status, texte } = teile(page);
  const t = await texte();
  await expect(page.locator('html')).toHaveClass(/\bbewegung-bereit\b/);
  expect(await flach(page)).toBe(false);
  const schritte = pult.locator('[data-pult-schritt]');
  const saetze = [t.lauter, t.hoeher, t.ohne_technik, t.mit_technik, t.anfang];
  for (const [i, satz] of saetze.entries()) {
    await schritte.nth(i).evaluate((el) => {
      const r = el.getBoundingClientRect();
      const kopf = document.querySelector('.site-header')!.getBoundingClientRect().height;
      window.scrollBy({ top: r.top + r.height / 2 - (innerHeight + kopf) / 2, behavior: 'instant' });
    });
    await expect(schritte.nth(i)).toHaveClass(/\bis-aktiv\b/);
    await expect(status).toHaveText(satz);
    await expect(technik).toHaveAttribute('aria-checked', String(i !== 2));
    await expect(pult.locator('[data-pult-geraet]')).toBeInViewport({ ratio: 0.95 });
  }
  await expect.poll(() => flach(page)).toBe(true);
  await expect(laut).toHaveValue('45');
  await expect(hoch).toHaveValue('45');
  // stumm: Ton nur auf Knopfdruck, und dann bleibt stehen, was man einstellt
  await expect(start).toHaveAttribute('aria-pressed', 'false');
  await laut.focus();
  await page.keyboard.press('End');
  await expect(laut).toHaveValue('100');
  await expect(status).toHaveText(t.nur_lautstaerke);
  expect(errors).toEqual([]);
});

test('DJ-Pult: „Bewegung reduzieren“ zeigt es flach, alle Schritte lesbar, ohne Vorführung', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const { pult, start } = teile(page);
  await pult.locator('[data-pult-geraet]').evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }));
  expect(await flach(page)).toBe(true);
  await expect(pult).not.toHaveClass(/\bis-gefuehrt\b/);
  await page.waitForTimeout(2000);
  await expect(start).toHaveAttribute('aria-pressed', 'false');
});
