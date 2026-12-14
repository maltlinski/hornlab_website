/**
 * Ansatzmodell nach Kettschau auf der Methode-Seite (src/components/sections/Ansatzmodell.astro,
 * src/scripts/ansatzmodell.ts, Daten src/lib/ansatzmodell-daten.json).
 */
import { test, expect } from '@playwright/test';
import daten from '../src/lib/ansatzmodell-daten.json' with { type: 'json' };
import { abschnittSichtbar } from './inhalt';

// im Website-Editor ausgeblendet oder gelöscht: nichts zu prüfen
test.skip(!abschnittSichtbar('methode', 'ansatzmodell'), 'Ansatzmodell steht gerade nicht auf der Seite');

test('Tonhöhe: Regler, Schritte und Nullpunkt ändern Noten, Abstand und Beschreibung', async ({ page }) => {
  await page.goto('/methode/');
  const am = page.locator('[data-ansatzmodell]');
  await am.scrollIntoViewIfNeeded();
  await expect(am.locator('[data-am-ohne-skript]')).toBeHidden();
  await expect(am.locator('[data-am-notiert]')).toHaveText('f¹');
  await expect(am.locator('[data-am-klingend]')).toHaveText('kleines b');
  await expect(am.locator('[data-am-abstand]')).toHaveText('Nullpunkt');
  await expect(am.locator('[data-am-stand]')).toContainText('Am Nullpunkt');

  await am.locator('[data-am-tonhoehe]').fill(String(daten.tonumfang));
  await expect(am.locator('[data-am-notiert]')).toHaveText('c³');
  await expect(am.locator('[data-am-klingend]')).toHaveText('f²');
  await expect(am.locator('[data-am-abstand]')).toHaveText(`+${daten.tonumfang - daten.nullpunkt} Halbtöne`);
  await expect(am.locator('[data-am-stand]')).toHaveText('Über dem Nullpunkt: Zunge zu 100 % ihres Bereichs angehoben.');

  await am.getByRole('button', { name: 'Zum Nullpunkt' }).click();
  await am.getByRole('button', { name: 'Einen Halbton tiefer' }).click();
  await expect(am.locator('[data-am-notiert]')).toHaveText('e¹');
  await expect(am.locator('[data-am-abstand]')).toHaveText('−1 Halbton');
  await expect(am.locator('[data-am-tonhoehe]')).toHaveAttribute('aria-valuetext', 'e¹, Klingend kleines a');
  await expect(am.locator('[data-am-stand]')).toContainText('Unter dem Nullpunkt: Kiefer');
});

test('Bilder laden, Ebenen lassen sich abschwächen, Reiter Übergang spielt ab', async ({ page }) => {
  await page.goto('/methode/');
  const am = page.locator('[data-ansatzmodell]');
  await am.scrollIntoViewIfNeeded();
  await expect(am.locator('[data-am-laden]')).toBeHidden({ timeout: 30_000 });

  await am.locator('[data-am-lippen]').fill('100');
  await expect(am.locator('[data-am-ebene="lippen"]')).toHaveCSS('opacity', '1');
  await am.locator('[data-am-zaehne]').fill('0');
  await expect(am.locator('[data-am-ebene="zaehne-oben-fuellung"]')).toHaveCSS('opacity', '0');
  await expect(am.locator('[data-am-ebene="zaehne-oben-kontur"]')).toHaveCSS('opacity', '1');
  await am.getByLabel('Luftstrom zeigen').uncheck();
  await expect(am.locator('[data-am-luft]')).toBeHidden();

  const reiter = am.getByRole('tab', { name: /Entspannt/ });
  await reiter.click();
  await expect(reiter).toHaveAttribute('aria-selected', 'true');
  await expect(am.locator('#am-teil-uebergang')).toBeVisible();
  await expect(am.locator('#am-teil-tonhoehe')).toBeHidden();
  await expect(am.locator('[data-am-ebene="lippen"]')).toHaveCSS('opacity', '0');
  const knopf = am.locator('[data-am-abspielen]');
  await knopf.click();
  await expect(knopf).toHaveText('Pause');
  await expect(knopf).toHaveText('Noch einmal', { timeout: 10_000 });
  await expect(am.locator('[data-am-bildnummer]')).toHaveText(`${daten.bilder.uebergang - 1} / ${daten.bilder.uebergang - 1}`);

  // Pfeiltaste wechselt zurück
  await reiter.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(am.getByRole('tab', { name: 'Tonhöhenbereich' })).toBeFocused();
  await expect(am.locator('#am-teil-tonhoehe')).toBeVisible();
});

test('Englisch: Notennamen und Texte', async ({ page }) => {
  await page.goto('/en/method/');
  const am = page.locator('[data-ansatzmodell]');
  await expect(am.locator('[data-am-notiert]')).toHaveText('F4');
  await expect(am.locator('[data-am-klingend]')).toHaveText('B♭3');
  await am.locator('[data-am-tonhoehe]').fill('25');
  await expect(am.locator('[data-am-abstand]')).toHaveText('+1 semitone');
});

test('alle Bilder des Modells liegen bereit', async ({ request }) => {
  const nr = (i: number) => String(i).padStart(3, '0');
  const dateien = [
    ...Object.values(daten.bilder.ebenen),
    ...Array.from({ length: daten.bilder.tonhoehe }, (_, i) => `tonhoehe-${nr(i)}.${daten.bilder.endung}`),
    ...Array.from({ length: daten.bilder.uebergang }, (_, i) => `uebergang-${nr(i)}.${daten.bilder.endung}`),
  ];
  for (const d of dateien) expect((await request.head(`/modelle/ansatzmodell/${d}`)).status(), d).toBe(200);
});

test.describe('ohne JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('steht das Bild des Nullpunkts da, die Bedienung ist ausgeblendet', async ({ page }) => {
    await page.goto('/methode/');
    const am = page.locator('[data-ansatzmodell]');
    await expect(am.locator('.am__grund')).toHaveAttribute('src', /tonhoehe-150\.webp$/);
    await expect(am.locator('[data-am-ohne-skript]')).toBeVisible();
    await expect(am.locator('#am-teil-tonhoehe')).toBeHidden();
    await expect(am.locator('[data-am-reiter]')).toBeHidden();
  });
});
