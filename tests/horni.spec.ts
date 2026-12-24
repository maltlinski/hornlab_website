import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { HORNI } from '../src/lib/horni';

// Horni, das Maskottchen unten rechts (src/components/Horni.astro): schwebt, spielt auf Wunsch eine Animation und
// kehrt danach von selbst in die Ruhe zurück.

const RUHT = '[data-horni-buehne] > [data-ruhe]';

test('Horni schwebt, das Menü spielt eine Animation ab, danach ruht er wieder', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/kurs/');
  const schwebt = () => page.locator(RUHT).evaluate((el) => el.shadowRoot!.getAnimations().some((a) => (a as CSSAnimation).animationName === 'schweben'));
  expect(await schwebt()).toBe(true);

  await page.getByRole('button', { name: 'Horni: Animationen auswählen' }).click();
  const menue = page.locator('[data-horni-menue]');
  await expect(menue).toBeInViewport({ ratio: 1 });
  await expect(menue.getByRole('button')).toHaveCount(HORNI.length);

  const gruesst = menue.locator('[data-horni-spielt="gruesst"]');
  const spielt = menue.locator('[data-horni-spielt="spielt"]');
  await gruesst.click();
  await expect(gruesst).toHaveAttribute('aria-pressed', 'true');
  // die nächste Auswahl löst die laufende ab; das Menü bleibt offen
  await spielt.click();
  await expect(gruesst).toHaveAttribute('aria-pressed', 'false');
  await expect(spielt).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(RUHT)).toHaveCount(0);
  await expect(page.locator(RUHT)).toHaveCount(1, { timeout: 9000 });
  await expect(spielt).toHaveAttribute('aria-pressed', 'false');
  expect(await schwebt()).toBe(true);

  await page.keyboard.press('Escape');
  await expect(menue).toBeHidden();
  expect(errors).toEqual([]);
});

test('Horni: jede Animation im Menü hat eine Zeichnung und einen Namen', async ({ page }) => {
  await page.goto('/en/course/');
  await page.getByRole('button', { name: 'Horni: choose an animation' }).click();
  for (const { id } of HORNI) {
    const knopf = page.locator(`[data-horni-spielt="${id}"]`);
    await expect(knopf).not.toBeEmpty();
    await knopf.click();
    if (id === 'ruhe') await expect(page.locator('[data-horni-spielt][aria-pressed="true"]')).toHaveCount(0);
    else await expect(knopf).toHaveAttribute('aria-pressed', 'true');
  }
});

test('Horni bei „Bewegung reduzieren“: steht still, zeigt Standbilder und sagt das; Menü besteht axe', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/kurs/');
  await page.locator('.horni__figur').click();
  await expect(page.locator('.horni__still')).toBeVisible();
  await page.locator('[data-horni-spielt="schlaeft"]').click();
  await expect(page.locator(RUHT)).toHaveCount(0);
  expect(await page.locator('[data-horni-buehne] > *').evaluate((el) => el.shadowRoot!.getAnimations().length)).toBe(0);
  const results = await new AxeBuilder({ page }).include('.horni').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});

test('Horni stört nicht: nicht in der laufenden Übung und nicht im Website-Editor', async ({ page }) => {
  await page.goto('/intern/ueben/');
  await expect(page.locator('.horni__figur')).toBeHidden();
  await page.goto('/bearbeiten/');
  await expect(page.frameLocator('iframe[data-bearbeiten-rahmen]').locator('.horni__figur')).toBeHidden();
});
