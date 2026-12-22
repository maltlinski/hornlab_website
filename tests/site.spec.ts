import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { lektion } from './inhalt';

// Jede Seite einmal: lädt ohne Fehler, ohne externe Anfragen, ohne seitliches Scrollen, und ist barrierearm.
// Englisch nutzt dieselben Bausteine wie Deutsch, darum nur Startseite und eine Lektion auf Englisch.
const pages = [
  '/', '/methode/', '/kurs/', '/kurs/00/', '/kurs/01/', '/wiki/', '/ueber-uns/', '/impressum/', '/datenschutz/',
  '/intern/', '/intern/ueben/', '/intern/protokoll/', '/intern/konto/', '/intern/anmelden/',
  '/en/', '/en/course/01/', '/en/practice/',
];

/** Externe Anfragen sperren: die Seite selbst darf nichts von anderen Anbietern nachladen (Schriften liegen bei uns). */
async function trackExternal(page: Page) {
  const external: string[] = [];
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'localhost') {
      external.push(url.href);
      return route.abort();
    }
    return route.continue();
  });
  return external;
}

for (const path of pages) {
  test(`${path} lädt ohne Fehler und ohne externe Anfragen`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    const external = await trackExternal(page);
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    // genau eine Hauptüberschrift mit Text (ist der Titel im Editor gelöscht, steht der Name der Seite unsichtbar da)
    await expect(page.locator('h1')).toHaveCount(1);
    expect((await page.locator('h1').textContent())?.trim()).not.toBe('');
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
    expect(external).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test(`${path} ist barrierearm (axe)`, async ({ page, isMobile }) => {
    test.skip(isMobile && path !== '/', 'axe auf dem Handy nur für die Startseite (aufklappbares Menü)');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    // Übungsraum: erst prüfen, wenn das Protokoll geladen und der Inhalt sichtbar ist
    await expect(page.locator('[data-zustand=laden]')).toHaveCount(0);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
  });
}

test('Übungsmodus: dunkles Theme im Kursbereich, bleibt beim Seitenwechsel, besteht axe', async ({ page }) => {
  await page.goto('/kurs/01/');
  const schalter = page.getByRole('checkbox', { name: /Übungsmodus/ });
  await schalter.check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // ohne Bewegung laden: sonst prüft axe Karten mitten im Einblenden (halbe Deckkraft, scheinbar zu wenig Kontrast)
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/kurs/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const results = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze();
  expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
  // Startseite, Wiki und Marketing bleiben hell
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
});

test('Lektion: PhaseNav zeigt je eine Phase, „Zum Übungsvideo“ springt zu train', async ({ page }) => {
  await page.goto('/kurs/01/');
  const nav = page.getByRole('list', { name: 'Phasen dieser Lektion' });
  await expect(nav.locator('[aria-current="step"]')).toHaveCount(1);
  await expect(page.locator('[data-phase-panel]:visible')).toHaveCount(1);
  await nav.getByRole('button', { name: /explore/ }).click();
  await expect(nav.getByRole('button', { name: /explore/ })).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('#phase-explore')).toBeVisible();
  await expect(page.locator('#phase-understand')).toBeHidden();
  await nav.getByRole('button', { name: /understand/ }).click();
  await page.getByRole('link', { name: 'Zum Übungsvideo' }).click();
  await expect(page.locator('#phase-train')).toBeVisible();
});

test('Lektion: Leiste links mit den Videos, Weiter/Zurück und Pfeiltasten wechseln das Video', async ({ page, isMobile }) => {
  const phasen = (lektion('01') as unknown as { videos: { phase: string }[] }).videos.map((v) => v.phase);
  test.skip(phasen.length < 2, 'Lektion hat nur ein Video');
  await page.goto('/kurs/01/');
  const leiste = page.getByRole('complementary', { name: 'Lektion 01' });
  await expect(leiste).toBeVisible();
  // breit: die Leiste steht links neben dem Inhalt; schmal: als Band darüber
  const kasten = (await leiste.boundingBox())!;
  const panel = (await page.locator('[data-phase-panel]:visible').boundingBox())!;
  if (isMobile) expect(kasten.y + kasten.height).toBeLessThanOrEqual(panel.y);
  else expect(kasten.x + kasten.width).toBeLessThanOrEqual(panel.x);

  const knopf = (p: string) => leiste.locator(`[data-phase-knopf="${p}"]`);
  await expect(knopf(phasen[0])).toHaveAttribute('aria-current', 'step');
  await page.locator(`#phase-${phasen[0]} [data-phase-ziel="${phasen[1]}"]`).click();
  await expect(page.locator(`#phase-${phasen[1]}`)).toBeVisible();
  await expect(page.locator(`#phase-${phasen[0]}`)).toBeHidden();
  await expect(knopf(phasen[1])).toHaveAttribute('aria-current', 'step');
  await expect(page).toHaveURL(new RegExp(`#phase-${phasen[1]}$`));
  await page.locator(`#phase-${phasen[1]} [data-phase-ziel="${phasen[0]}"]`).click();
  await expect(page.locator(`#phase-${phasen[0]}`)).toBeVisible();

  // Pfeiltaste wandert zum nächsten Knopf, Enter zeigt das Video
  await knopf(phasen[0]).focus();
  await page.keyboard.press(isMobile ? 'ArrowRight' : 'ArrowDown');
  await expect(knopf(phasen[1])).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator(`#phase-${phasen[1]}`)).toBeVisible();
  // Adresse merkt sich das Video
  await page.reload();
  await expect(knopf(phasen[1])).toHaveAttribute('aria-current', 'step');
});

test('Kurs: gesperrte Lektionen sind kein Link und sagen, wann sie frei werden', async ({ page }) => {
  await page.goto('/kurs/');
  const gesperrt = page.locator('.hl-card--locked');
  await expect(gesperrt.first()).toContainText('Wird nach Lektion');
  expect(await page.locator('a.hl-card--locked').count()).toBe(0);
  await expect(page.getByRole('list', { name: 'Dein Lernpfad' }).locator('[aria-current="step"]')).toHaveCount(1);
});

test('Menü auf dem Handy klappt auf und mit Escape wieder zu', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'nur auf schmalen Bildschirmen');
  await page.goto('/');
  const knopf = page.getByRole('button', { name: 'Menü' });
  await knopf.click();
  await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(knopf).toHaveAttribute('aria-expanded', 'false');
});

test('Sprachumschalter führt zur selben Seite in der anderen Sprache', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Umschalter steht auf dem Handy im Menü; gleicher Link');
  await page.goto('/kurs/01/');
  await page.getByRole('link', { name: 'Switch to English' }).click();
  await expect(page).toHaveURL(/\/en\/course\/01\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
