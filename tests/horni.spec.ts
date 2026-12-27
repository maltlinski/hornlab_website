import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { ANLAESSE, HORNI, VON_SELBST } from '../src/lib/horni';

// Horni, das Maskottchen unten rechts (src/components/Horni.astro): schwebt, spielt auf Wunsch eine Animation und
// kehrt danach von selbst in die Ruhe zurück. Von sich aus liest er mit, macht kleine Gesten und reagiert auf Anlässe.

const RUHT = '[data-horni-buehne] > [data-ruhe]';

/** Name der Zeichnung, die gerade zu sehen ist, z. B. „schlaeft“ */
const NAMEN: Record<string, string> = {
  'Grüßt': 'gruesst', 'Zeichnet sich': 'zeichnet-sich', 'Kiekst': 'kieks', 'Geschafft': 'geschafft', 'Ruhe': 'ruhe', 'Schläft': 'schlaeft',
  'Spielt': 'spielt', 'Im Takt': 'im-takt', 'Denkt nach': 'denkt-nach', 'Wasser ausleeren': 'wasser', 'Lugt hervor': 'lugt-hervor',
  'Luft mehr': 'luftmenge', 'Luft schneller': 'luftgeschwindigkeit', 'Liest': 'liest',
};
const spielt = async (page: Page) => {
  const name = await page.locator('[data-horni-buehne] > *').last().evaluate((el) => el.shadowRoot!.querySelector('svg')!.getAttribute('aria-label')!);
  return NAMEN[name.replace('Maskottchen Linie: ', '')] ?? name;
};
/** still für sich: ruht oder liest mit */
const STILL = /^(ruhe|liest)$/;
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
  await expect.poll(() => spielt(page), { timeout: 8000 }).toMatch(STILL);
  await page.goto('/wiki/');
  await page.waitForTimeout(2500);
  expect(await spielt(page)).toMatch(STILL);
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

test('Horni von sich aus: etwa jede Minute eine Animation, schläft bei Stille ein und wacht bei einer Eingabe auf', async ({ page }) => {
  await page.clock.install();
  await schonDa(page);
  await page.goto('/intern/');
  await page.evaluate(() => sessionStorage.setItem('hornlab-horni-naechste', JSON.stringify({ um: Date.now() + 40_000, zuletzt: 'wasser' })));
  await page.reload();
  await page.clock.runFor(30_000);
  expect(await spielt(page)).toMatch(STILL);
  // Uhr vorstellen, bis etwas kommt; Gesten laufen in echter Zeit und dürfen vorher zu Ende gehen
  let aktion = '';
  await expect.poll(async () => { await page.clock.runFor(500); return (aktion = await spielt(page)); }, { timeout: 15_000, intervals: [150] }).not.toMatch(STILL);
  expect(VON_SELBST).toContain(aktion);
  expect(aktion).not.toBe('wasser');
  await page.clock.runFor(10_000);
  await expect.poll(() => spielt(page)).toMatch(STILL);

  await page.evaluate(() => sessionStorage.setItem('hornlab-horni-naechste', JSON.stringify({ um: Date.now() + 9e8 })));
  await page.reload();
  await expect.poll(async () => { await page.clock.runFor(10_000); return spielt(page); }, { timeout: 20_000, intervals: [300] }).toBe('schlaeft');
  await page.keyboard.press('Shift');
  await expect.poll(() => spielt(page)).toMatch(STILL);
});

test('Horni liest einen längeren Text im Bild mit und behält die Brille danach auf', async ({ page }) => {
  await schonDa(page);
  await page.goto('/methode/');
  // der erste längere Text, in die Mitte geholt
  await page.evaluate(() => [...document.querySelectorAll('main p')].find((p) => p.textContent!.trim().length > 200)!.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect.poll(() => spielt(page), { timeout: 12000 }).toBe('liest');
  await page.evaluate(() => { document.querySelectorAll<HTMLElement>('main p, main li, main dd').forEach((el) => { el.style.display = 'none'; }); });
  // Text weg: Die Augen ruhen, die Brille bleibt auf; ohne Neues steckt er sie irgendwann weg
  const klasse = () => page.locator('[data-horni-buehne] > *').last().evaluate((el) => el.shadowRoot!.querySelector('svg')!.getAttribute('class'));
  await expect.poll(klasse, { timeout: 7000 }).toContain('hl-halt');
  await page.waitForTimeout(3000);
  expect(await spielt(page)).toBe('liest');
  await page.evaluate(() => { const echt = Date.now; Date.now = () => echt() + 60_000; });
  await expect.poll(klasse, { timeout: 12000, intervals: [100] }).toContain('hl-weg');
  await expect.poll(() => spielt(page), { timeout: 4000 }).toBe('ruhe');
});

test('Horni springt nicht hoch, wenn die Maus zu ihm kommt; Streicheln mag er', async ({ page }) => {
  await schonDa(page);
  await page.goto('/intern/konto/');
  const figur = page.locator('.horni__figur');
  const r = (await figur.boundingBox())!;
  const y = r.y + r.height / 2;
  await page.mouse.move(r.x + 20, y);
  const oben = await page.locator('[data-horni-buehne]').evaluate((el) => el.getAnimations().length + el.parentElement!.getAnimations().length);
  expect(oben).toBe(0);
  for (const x of [100, 20, 100, 20, 100, 20]) await page.mouse.move(r.x + x, y, { steps: 3 });
  await expect.poll(() => spielt(page)).toBe(ANLAESSE.gestreichelt);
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
  await page.waitForTimeout(3500);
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
  expect(await spielt(page)).toMatch(STILL);
  await page.goto('/kurs/');
  await page.goto(`/intern/protokoll/#neu-${gut}`);
  await expect.poll(() => spielt(page)).toBe(ANLAESSE.geschafft);
});
