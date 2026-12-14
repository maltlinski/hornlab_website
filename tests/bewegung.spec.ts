import { test, expect } from '@playwright/test';
import { abschnittSichtbar } from './inhalt';

// Bewegung (src/scripts/seite.ts): weiches Scrollen läuft, Köpfe treten auf und stehen danach ruhig da,
// nichts bleibt unsichtbar, und bei „Bewegung reduzieren“ ist alles sofort da (Designsystem „Bewegung“).

test('Startseite: Lenis läuft, der Kopf tritt auf und steht danach vollständig da', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/\bbewegung-bereit\b/);
  if (!(await page.evaluate(() => 'ontouchstart' in window))) await expect(page.locator('html')).toHaveClass(/\blenis\b/);
  const kopf = page.locator('[data-kopf-auftritt]').first();
  await expect(kopf.locator('[data-kopf-folgt]').last()).toHaveCSS('opacity', '1', { timeout: 5000 });
  // die Wörter der Überschrift sind danach wieder zusammengesetzt (Screenreader, Umbruch wie ohne Animation)
  await expect(kopf.locator('h1 div, h1 span')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Einblenden: nach dem Scrollen ist nichts mehr versteckt, der Lernpfad hat sich gefüllt', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/\bbewegung-bereit\b/);
  // Schritt für Schritt nach unten, damit jeder Auslöser einmal ins Bild kommt
  const hoehe = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= hoehe; y += 400) {
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await page.waitForTimeout(60);
  }
  if (abschnittSichtbar('startseite', 'pfad')) await expect(page.locator('.hl-path')).toHaveClass(/\bis-in\b/);
  await expect.poll(() => page.evaluate(() =>
    [...document.querySelectorAll('[data-einblenden]')].filter((el) => getComputedStyle(el).opacity !== '1').length,
  ), { timeout: 5000 }).toBe(0);
});

test('Bewegung reduzieren: keine Klasse „bewegung“, kein Lenis, alles sofort sichtbar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/methode/');
  const html = page.locator('html');
  await expect(html).toHaveClass(/\bbewegung-bereit\b/);
  await expect(html).not.toHaveClass(/\bbewegung\b(?!-)/);
  await expect(html).not.toHaveClass(/\blenis\b/);
  if (abschnittSichtbar('methode', 'mundraum')) {
    await expect(page.locator('[data-mundraum]')).toHaveCSS('opacity', '1');
    // Endzustand der Erklär-Animation: Pfeil des Luftstroms zu sehen, Knopf „Noch einmal ansehen“ ausgeblendet
    await expect(page.locator('[data-m-luft-pfeil]')).toHaveCSS('opacity', '1');
    await expect(page.locator('[data-mundraum-abspielen]')).toBeHidden();
  }
  const versteckt = await page.evaluate(() =>
    [...document.querySelectorAll('[data-einblenden], [data-kopf-titel]')].filter((el) => getComputedStyle(el).opacity !== '1').length,
  );
  expect(versteckt).toBe(0);
});

test('Mundraum: spielt beim Hinsehen einmal ab, „Noch einmal ansehen“ startet neu', async ({ page }) => {
  test.skip(!abschnittSichtbar('methode', 'mundraum'), 'Mundraum steht gerade nicht auf der Seite');
  await page.goto('/methode/');
  const svg = page.locator('[data-mundraum]');
  await svg.scrollIntoViewIfNeeded();
  // am Ende sichtbar: Luftstrom-Pfeil und 45°-Achse
  await expect(page.locator('[data-m-achse-rest]')).toHaveCSS('opacity', '1', { timeout: 8000 });
  await page.locator('[data-mundraum-abspielen]').click();
  await expect(page.locator('[data-m-achse-rest]')).not.toHaveCSS('opacity', '1');
  await expect(page.locator('[data-m-achse-rest]')).toHaveCSS('opacity', '1', { timeout: 8000 });
});
