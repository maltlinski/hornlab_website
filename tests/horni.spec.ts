import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { ANLAESSE, HORNI, VON_SELBST } from '../src/lib/horni';

// Horni, das Maskottchen unten rechts (src/components/Horni.astro): schwebt, spielt auf Wunsch eine Animation und
// kehrt danach von selbst in die Ruhe zurück. Zu wenigen Anlässen und ab und zu tut er von sich aus etwas.

const RUHT = '[data-horni-buehne] > [data-ruhe]';

/** Name der Zeichnung, die gerade zu sehen ist, z. B. „schlaeft“ */
const NAMEN: Record<string, string> = {
  'Grüßt': 'gruesst', 'Zeichnet sich': 'zeichnet-sich', 'Kiekst': 'kieks', 'Geschafft': 'geschafft', 'Ruhe': 'ruhe', 'Schläft': 'schlaeft',
  'Spielt': 'spielt', 'Im Takt': 'im-takt', 'Denkt nach': 'denkt-nach', 'Wasser ausleeren': 'wasser', 'Lugt hervor': 'lugt-hervor',
  'Luft mehr': 'luftmenge', 'Luft schneller': 'luftgeschwindigkeit',
};
const spielt = async (page: Page) => {
  const name = await page.locator('[data-horni-buehne] > *').last().evaluate((el) => el.shadowRoot!.querySelector('svg')!.getAttribute('aria-label')!);
  return NAMEN[name.replace('Maskottchen Linie: ', '')] ?? name;
};
/** nicht die erste Seite im Tab: keine Begrüßung, die nächste eigene Aktion ist weit weg */
const schonDa = (page: Page) => page.addInitScript(() => {
  if (!sessionStorage.getItem('hornlab-horni-naechste')) sessionStorage.setItem('hornlab-horni-naechste', JSON.stringify({ um: Date.now() + 9e8 }));
});

test('Horni schwebt, das Menü spielt eine Animation ab, danach ruht er wieder', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await schonDa(page);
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

test('Horni grüßt auf der ersten Seite im Tab, auf der nächsten nicht mehr', async ({ page }) => {
  await page.goto('/kurs/');
  await expect.poll(() => spielt(page), { timeout: 5000 }).toBe(ANLAESSE.ankunft);
  await expect.poll(() => spielt(page), { timeout: 8000 }).toBe('ruhe');
  await page.goto('/wiki/');
  await page.waitForTimeout(2500);
  expect(await spielt(page)).toBe('ruhe');
});

test('Horni zeichnet sich nach dem Auftakt der Startseite, wie das Logo', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/auftakt/);
  await expect(page.locator('[data-horni-buehne]')).toBeHidden();
  await expect.poll(() => spielt(page).catch(() => ''), { timeout: 12000 }).toBe(ANLAESSE.auftakt);
  await expect(page.locator('[data-horni-buehne]')).toBeVisible();
});

test('Horni reagiert: Seite nicht gefunden, DJ-Pult', async ({ page }) => {
  await schonDa(page);
  await page.goto('/gibt-es-nicht/');
  await expect.poll(() => spielt(page), { timeout: 5000 }).toBe(ANLAESSE.verirrt);
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveClass(/auftakt/, { timeout: 12000 });
  await page.locator('[data-pult-regler]').first().press('ArrowRight');
  await expect.poll(() => spielt(page)).toBe(ANLAESSE.lauter);
});

test('Horni ist zurückhaltend: ab und zu eine Aktion, schläft bei Stille ein und wacht bei einer Eingabe auf', async ({ page }) => {
  await page.clock.install();
  await schonDa(page);
  await page.goto('/kurs/');
  await page.evaluate(() => sessionStorage.setItem('hornlab-horni-naechste', JSON.stringify({ um: Date.now() + 100_000, zuletzt: 'wasser' })));
  await page.reload();
  await page.clock.runFor(90_000);
  expect(await spielt(page)).toBe('ruhe');
  await page.clock.runFor(15_000);
  await expect.poll(() => spielt(page)).not.toBe('ruhe');
  const aktion = await spielt(page);
  expect(VON_SELBST).toContain(aktion);
  expect(aktion).not.toBe('wasser');
  await page.clock.runFor(10_000);
  await expect.poll(() => spielt(page)).toBe('ruhe');
  // die nächste liegt mindestens zwei Minuten entfernt; vorher ist er eingeschlafen
  await page.clock.runFor(60_000);
  await expect.poll(() => spielt(page)).toBe('schlaeft');
  await page.clock.runFor(60_000);
  expect(await spielt(page)).toBe('schlaeft');
  await page.keyboard.press('Shift');
  await expect.poll(() => spielt(page)).toBe('ruhe');
});

test('Horni schaut hin, und der Schalter im Menü stellt alles ab, was er von selbst tut', async ({ page }) => {
  await page.goto('/kurs/');
  await page.locator('.horni__figur').click();
  await expect(page.locator('[data-horni-buehne]')).toHaveAttribute('style', /--blick-x/);
  const schalter = page.locator('[data-horni-schalter]');
  await expect(schalter).toHaveAttribute('aria-checked', 'true');
  await schalter.click();
  await expect(schalter).toHaveAttribute('aria-checked', 'false');
  const bewegt = () => page.locator(RUHT).evaluate((el) => el.shadowRoot!.getAnimations().filter((a) => a instanceof CSSAnimation).length);
  await expect.poll(bewegt).toBe(0);
  // gilt auch auf der nächsten Seite, selbst wo er sonst reagiert; auf Klick spielt er weiter
  await page.goto('/gibt-es-nicht/');
  await page.waitForTimeout(2000);
  expect(await spielt(page)).toBe('ruhe');
  expect(await bewegt()).toBe(0);
  await page.locator('.horni__figur').click();
  await expect(schalter).toHaveAttribute('aria-checked', 'false');
  await page.locator('[data-horni-spielt="gruesst"]').click();
  await expect.poll(() => spielt(page)).toBe('gruesst');
});

test('Horni freut sich mit: Video zu Ende, Übung gespeichert, aber nicht bei Schmerz', async ({ page }) => {
  await schonDa(page);
  await page.goto('/kurs/00/');
  await page.locator('video').first().evaluate((v) => v.dispatchEvent(new Event('ended')));
  await expect.poll(() => spielt(page)).toBe(ANLAESSE.geschafft);

  const [gut, weh] = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'];
  const eintraege = [
    { id: gut, tag: '2026-01-02', lektion: '01', minuten: 12, gefuehl: 2, notiz: '', schmerz: false, ansatz: 'frisch' },
    { id: weh, tag: '2026-01-01', lektion: '01', minuten: 12, gefuehl: 1, notiz: '', schmerz: true, ansatz: 'frisch' },
  ];
  await page.evaluate((s) => localStorage.setItem('hornlab-uebungsraum', s), JSON.stringify({ v: 1, lektion: '01', eintraege }));
  await page.goto(`/intern/protokoll/#neu-${weh}`);
  await expect(page.locator('[data-eintraege] li')).toHaveCount(2);
  await page.waitForTimeout(700);
  expect(await spielt(page)).toBe('ruhe');
  await page.goto('/kurs/');
  await page.goto(`/intern/protokoll/#neu-${gut}`);
  await expect.poll(() => spielt(page)).toBe(ANLAESSE.geschafft);
});
