import { test, expect, type Page } from '@playwright/test';
import { Koerper, type Flaeche } from '../src/lib/fallen';
import { RADIUS, umriss } from '../src/lib/schluessel';
import { abschnittSichtbar } from './inhalt';

// „So sicher wie die Gravitation“ auf der Startseite (src/components/sections/Gravitation.astro, src/scripts/gravitation.ts)

test('Fallphysik: der Schlüssel fällt immer, bleibt liegen und nie aufrecht stehen', () => {
  const flaechen: Flaeche[] = [[0, -1, -564], [1, 0, 12], [-1, 0, -628]];
  for (let i = 0; i < 200; i++) {
    const k = new Koerper(umriss(0.7), RADIUS * 0.7);
    // verschiedene Orte, Lagen und Würfe, bei jedem Lauf dieselben
    const z = (n: number) => ((i * n) % 200) / 200;
    Object.assign(k, { x: 80 + 480 * z(37), y: 60 + 300 * z(53), winkel: (z(71) - 0.5) * 3 });
    k.loslassen((z(91) - 0.5) * 2600, (z(113) - 0.5) * 2600, (z(131) - 0.5) * 12);
    let schritte = 0;
    while (!k.schritt(1500, flaechen) && ++schritte < 900 * 12);
    expect(schritte, `Wurf ${i} kommt zur Ruhe`).toBeLessThan(900 * 12);
    expect(Math.abs(Math.cos(k.winkel)), `Wurf ${i} liegt`).toBeLessThan(0.5);
    expect(k.y).toBeGreaterThan(500);
    expect(k.y).toBeLessThan(566);
  }
});

test.describe('auf der Startseite', () => {
  test.skip(!abschnittSichtbar('startseite', 'gravitation'), 'Der Abschnitt steht gerade nicht auf der Seite');

  const teile = (page: Page) => ({
    grav: page.locator('[data-grav]'),
    buehne: page.locator('[data-grav-buehne]'),
    griff: page.locator('[data-grav-griff]'),
    schluessel: page.locator('[data-grav-schluessel]'),
    hand: page.locator('[data-grav-hand]').first(),
    status: page.locator('[data-grav-status]'),
    nochmal: page.locator('[data-grav-nochmal]'),
  });
  /** Satz nach n Fällen, wie er gerade in den Texten steht */
  const satz = async (page: Page, n: number) => (JSON.parse((await teile(page).grav.getAttribute('data-texte'))!) as { gefallen: string }).gefallen.replaceAll('{n}', String(n));
  const insBild = (page: Page) => teile(page).buehne.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const hoehe = async (page: Page) => Number(await teile(page).griff.getAttribute('cy'));
  const ohneAuftakt = (page: Page) => page.addInitScript(() => sessionStorage.setItem('hornlab-auftakt', '1'));

  test('der Schlüssel fällt einmal von selbst, „Noch einmal“ spielt es wieder ab', async ({ page }) => {
    const fehler: string[] = [];
    page.on('pageerror', (e) => fehler.push(String(e)));
    await ohneAuftakt(page);
    await page.goto('/');
    const { grav, status, nochmal, hand } = teile(page);
    await expect(grav).toHaveClass(/ist-bereit/);
    expect(await hoehe(page)).toBeLessThan(250);
    await insBild(page);
    await expect(status).toContainText(await satz(page, 1), { timeout: 10_000 });
    await expect(hand).toBeHidden();
    await expect.poll(() => hoehe(page)).toBeGreaterThan(500);
    await nochmal.click();
    await expect(status).toContainText(await satz(page, 2), { timeout: 10_000 });
    expect(fehler).toEqual([]);
  });

  test('den Schlüssel selbst greifen: die Hand hält ihn, losgelassen fällt er', async ({ page }) => {
    await ohneAuftakt(page);
    // Hornis Schalter „Bewegt sich von selbst“ ist aus: nichts läuft ohne Zutun
    await page.addInitScript(() => localStorage.setItem('hornlab-horni', 'aus'));
    await page.goto('/');
    const { grav, griff, hand, status } = teile(page);
    await expect(grav).toHaveClass(/ist-bereit/);
    await insBild(page);
    const anfang = await status.textContent();
    await page.waitForTimeout(600);
    expect(await status.textContent()).toBe(anfang);
    await expect(hand).toBeHidden();

    const k = (await griff.boundingBox())!;
    const b = (await teile(page).buehne.boundingBox())!;
    await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.3, { steps: 6 });
    await expect(hand).toBeVisible();
    await expect.poll(() => hoehe(page)).toBeLessThan(350);
    await expect(status).toHaveText(anfang!);
    await page.mouse.up();
    await expect(status).toHaveText(await satz(page, 1), { timeout: 10_000 });
    await expect(hand).toBeHidden();
  });

  test('der Horni unten rechts macht Pause, solange die Szene im Bild ist', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const knopf = page.locator('.horni__figur');
    await expect(knopf).toBeVisible();
    await insBild(page);
    await expect(knopf).toBeHidden();
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await expect(knopf).toBeVisible();
  });

  test('„Bewegung reduzieren“: der Endzustand steht still, ohne Knöpfe zum Abspielen', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const pfad of ['/', '/en/']) {
      await page.goto(pfad);
      const { schluessel, nochmal, griff } = teile(page);
      await insBild(page);
      const vorher = await schluessel.getAttribute('transform');
      await page.waitForTimeout(400);
      expect(await schluessel.getAttribute('transform')).toBe(vorher);
      await expect(nochmal).toBeHidden();
      await expect(griff).toBeHidden();
    }
  });
});
