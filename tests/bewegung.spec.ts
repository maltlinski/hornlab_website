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

test('Auftakt: Logo zeichnet sich beim ersten Aufrufen, macht die Seite frei und kommt im selben Tab nicht wieder', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveClass(/\bauftakt-laeuft\b/);
  await expect(page.locator('[data-auftakt] [data-logo-animation]')).toBeAttached();
  await expect(page.locator('[data-auftakt]')).toHaveCount(0, { timeout: 8000 });
  await expect(html).not.toHaveClass(/\bauftakt/);
  await expect(page.locator('.site-header .hl-logo')).toBeVisible();
  await expect(html).toHaveClass(/\bbewegung-bereit\b/);
  await page.goto('/methode/');
  await page.goto('/');
  await expect(html).not.toHaveClass(/\bauftakt/);
  await expect(page.locator('[data-auftakt]')).toBeHidden();
  expect(errors).toEqual([]);
});

test('Auftakt: eine Taste überspringt ihn; bei „Bewegung reduzieren“ gibt es ihn nicht', async ({ page, browser }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/\bauftakt-laeuft\b/);
  await page.keyboard.press('Shift');
  // weit vor dem Ende der Animation (2,6 s)
  await expect(page.locator('html')).toHaveClass(/\bbewegung-bereit\b/, { timeout: 1500 });
  await expect(page.locator('[data-auftakt]')).toHaveCount(0);
  const ruhig = await browser.newPage({ reducedMotion: 'reduce' });
  await ruhig.goto('http://localhost:4321/');
  await expect(ruhig.locator('html')).not.toHaveClass(/\bauftakt/);
  await expect(ruhig.locator('[data-auftakt]')).toBeHidden();
  await ruhig.close();
});

test('Logo: beim Darüberfahren zeichnet sich das Zeichen neu, danach steht wieder das Logo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'nur mit der Maus');
  await page.goto('/methode/');
  await expect(page.locator('html')).toHaveClass(/\bbewegung-bereit\b/);
  const logo = page.locator('.site-header .hl-logo-svg');
  await logo.hover();
  await expect(logo.locator('[data-logo-animation]')).toBeAttached();
  await expect(logo.locator(':scope > g .hl-logo-horn')).toHaveCSS('opacity', '1');
  await expect(logo.locator('[data-logo-animation]')).toHaveCount(0, { timeout: 6000 });
  await expect(logo.locator(':scope > .hl-logo-orange')).toHaveCSS('opacity', '1');
});
