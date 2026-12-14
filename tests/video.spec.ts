/**
 * Videoplayer mit mitlaufendem Transkript (src/components/ui/VideoPlayer.astro, src/scripts/videoplayer.ts).
 */
import { test, expect } from '@playwright/test';
import { transkript } from './inhalt';

const panel = (page: import('@playwright/test').Page) => page.locator('[data-phase-panel]:not([hidden])');

test('Transkript läuft mit: Klick auf eine Zeile springt dorthin, Zeile und Untertitel passen', async ({ page }) => {
  await page.goto('/kurs/00/');
  const p = panel(page);
  const video = p.locator('video');
  await expect(video).not.toHaveAttribute('controls');
  await expect(p.locator('[data-vp-leiste]')).toBeVisible();
  const zeilen = p.locator('[data-vp-zeilen="de"] [data-start]');
  await expect(zeilen).toHaveCount(transkript('00-1').length);

  const zeile = zeilen.nth(3);
  const start = Number(await zeile.getAttribute('data-start'));
  await video.evaluate((v: HTMLVideoElement) => { v.muted = true; });
  await zeile.click();
  await expect(zeile).toHaveAttribute('aria-current', 'true');
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(start);
  await expect(p.locator('[data-vp-play]')).toHaveAttribute('aria-label', 'Pause');
  const satz = (await zeile.locator('.vp__satz').textContent())!.trim();
  await expect(p.locator('[data-vp-untertitel]')).toHaveText(satz);
  await expect(p.locator('[aria-current="true"][data-start]')).toHaveCount(1);

  // Untertitel aus: Transkript markiert weiter
  await p.locator('[data-vp-ut]').click();
  await expect(p.locator('[data-vp-untertitel]')).toBeHidden();
  await p.locator('[data-vp-play]').click();
  await expect(p.locator('[data-vp-play]')).toHaveAttribute('aria-label', 'Abspielen');
});

test('Sprache umschalten: englisches Transkript und Download, Transkript ein- und ausblenden', async ({ page }) => {
  await page.goto('/kurs/01/');
  const p = panel(page);
  await p.locator('[data-vp-sprache]').selectOption('en');
  await expect(p.locator('[data-vp-zeilen="en"]')).toBeVisible();
  await expect(p.locator('[data-vp-zeilen="de"]')).toBeHidden();
  await expect(p.locator('[data-vp-laden]')).toHaveAttribute('href', /01-1\.en\.txt$/);

  await p.locator('[data-vp-transkript]').click();
  await expect(p.locator('.vp__transkript')).toBeHidden();
  // gemerkt für die nächste Seite
  await page.goto('/kurs/00/');
  await expect(panel(page).locator('.vp__transkript')).toBeHidden();
  await expect(panel(page).locator('[data-vp-transkript]')).toHaveAttribute('aria-pressed', 'false');
});

test('Phasenwechsel hält das laufende Video an', async ({ page }) => {
  await page.goto('/kurs/00/');
  const video = panel(page).locator('video');
  await video.evaluate((v: HTMLVideoElement) => { v.muted = true; });
  await panel(page).locator('[data-vp-start]').click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
  await page.locator('[data-phase-knopf="explore"]').click();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
});

test('Dateien sind da: Video, Poster, Untertitel, Transkript', async ({ request }) => {
  for (const endung of ['.webm', '.mp4', '-poster.webp', '.de.vtt', '.en.vtt', '.de.txt', '.en.txt']) {
    const res = await request.get(`/videos/00-1${endung}`);
    expect(res.status(), endung).toBe(200);
  }
});

test.describe('ohne Skript', () => {
  test.use({ javaScriptEnabled: false });
  test('normales Video mit Steuerung, Transkript lesbar', async ({ page }) => {
    await page.goto('/kurs/00/');
    const p = page.locator('#phase-understand');
    await expect(p.locator('video')).toHaveAttribute('controls');
    await expect(p.locator('track')).toHaveCount(2);
    await expect(p.locator('[data-vp-zeilen="de"]')).toBeVisible();
    await expect(p.locator('[data-vp-leiste]')).toBeHidden();
  });
});
