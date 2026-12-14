/**
 * Website-Editor (/bearbeiten/, docs/bearbeiten.md): Texte direkt auf der Seite, Seitenleiste, Rückgängig,
 * Entwurf im Browser, Veröffentlichen (GitHub nachgestellt) und Herunterladen. Dazu die Regeln aus
 * src/lib/bearbeiten.ts an den echten Dateien (YAML bleibt, wie es war).
 */
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { anwenden, hinweise, lesen, textstellen } from '../src/lib/bearbeiten';

const rahmen = (page: Page) => page.frameLocator('[data-be-rahmen]');

async function oeffnen(page: Page, seite = '') {
  await page.goto(`/bearbeiten/?seite=${encodeURIComponent(seite)}`);
  await rahmen(page).locator('h1').first().waitFor();
  // fertig eingerichtet, wenn die Seite Texte zum Bearbeiten markiert hat
  await expect(rahmen(page).locator('[data-be-text]').first()).toBeAttached();
}

test.describe('Regeln', () => {
  test.skip(({ isMobile }) => isMobile, 'ohne Browser, einmal genügt');

  test('YAML bleibt beim Ändern, wie es war; neue englische Felder stehen hinter dem deutschen', () => {
    const datei = 'src/content/wiki/begriffe.yaml';
    const text = readFileSync(datei, 'utf8');
    expect(anwenden(datei, text, [])).toBe(text);
    const neu = anwenden(datei, text, [{ datei, pfad: [0, 'text'], wert: 'Neuer Text.' }]);
    const vorher = text.split('\n');
    const nachher = neu.split('\n');
    expect(nachher.length).toBe(vorher.length);
    expect(nachher.filter((z, i) => z !== vorher[i])).toEqual(['  text: "Neuer Text."']);

    const lektion = 'src/content/lektionen/01.yaml';
    const l = readFileSync(lektion, 'utf8');
    const mitSpuer = anwenden(lektion, l, [{ datei: lektion, pfad: ['videos', 1, 'spuer'], wert: 'Spür nach.' }, { datei: lektion, pfad: ['videos', 1, 'spuer_en'], wert: 'Feel it.' }]);
    expect(mitSpuer).toContain('    spuer: "Spür nach."\n    spuer_en: "Feel it."');
    expect((lesen(lektion, mitSpuer) as { videos: { spuer?: string }[] }).videos[1].spuer).toBe('Spür nach.');
  });

  test('texte.json bleibt im selben Format', () => {
    const datei = 'src/settings/texte.json';
    const text = readFileSync(datei, 'utf8');
    expect(anwenden(datei, text, [])).toBe(text);
    const neu = anwenden(datei, text, [{ datei, pfad: ['wiki', 'abschnitte', 'kopf', 'texte', 'titel', 'de'], wert: 'Begriffe' }]);
    expect(neu.split('\n').length).toBe(text.split('\n').length);
  });

  test('Texte aller Dateien sind gefunden, Englisch leer zeigt Deutsch', () => {
    const daten = {
      'src/settings/texte.json': lesen('src/settings/texte.json', readFileSync('src/settings/texte.json', 'utf8')),
      'src/content/lektionen/01.yaml': lesen('src/content/lektionen/01.yaml', readFileSync('src/content/lektionen/01.yaml', 'utf8')),
    };
    const en = textstellen(daten, 'en');
    expect(en.find((s) => s.ort === 'Lektion 01 › Titel')?.pfad).toEqual(['titel_en']);
    expect(en.filter((s) => s.datei.endsWith('01.yaml')).length).toBeGreaterThanOrEqual(3 + 4 * 2);
    expect(hinweise('Super!')).toContain('Ohne Ausrufezeichen schreiben');
    expect(hinweise('HornLab ist gut')).toHaveLength(1);
    expect(hinweise('Alle Lektionen', 'Alle {n} Lektionen')[0]).toMatch(/\{n\}/);
  });
});

test.describe('Editor', () => {
  test.beforeEach(async ({ page }) => {
    // ohne Tipp beim ersten Mal und ohne alte Entwürfe
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('test-start')) {
        localStorage.clear();
        localStorage.setItem('hornlab-bearbeiten-tipp', '1');
        sessionStorage.setItem('test-start', '1');
      }
    });
  });

  test('„Seite bearbeiten“ auf jeder Seite führt zu dieser Seite im Editor', async ({ page }) => {
    await page.goto('/kurs/01/');
    const knopf = page.getByRole('link', { name: 'Seite bearbeiten' });
    await expect(knopf).toBeVisible();
    await expect(knopf).toHaveAttribute('href', '/bearbeiten/?seite=kurs%2F01%2F');
    await page.goto('/en/');
    await expect(page.getByRole('link', { name: 'Edit page' })).toHaveAttribute('href', '/bearbeiten/?seite=en%2F');
  });

  test('Text auf der Seite anklicken und schreiben, Rückgängig, Entwurf bleibt nach dem Neuladen', async ({ page }) => {
    const fehler: string[] = [];
    page.on('pageerror', (e) => fehler.push(String(e)));
    await oeffnen(page, 'wiki/');
    const titel = rahmen(page).locator('h1').first();
    await expect(titel).toHaveAttribute('data-be-text', /\d+/);
    await titel.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Begriffe von A bis Z');
    await page.keyboard.press('Enter');
    await expect(titel).toHaveText('Begriffe von A bis Z');
    await expect(page.locator('[data-be-stand]')).toContainText('1 Änderung');
    // in der Seitenleiste steht derselbe Text
    if (await page.locator('[data-be-leiste]').isVisible()) {
      await expect(page.locator('[data-be-teil="seite"]').getByRole('textbox', { name: 'Titel, Deutsch' }).first()).toHaveValue('Begriffe von A bis Z');
    }

    await page.reload();
    await rahmen(page).locator('h1').first().waitFor();
    await expect(rahmen(page).locator('h1').first()).toHaveText('Begriffe von A bis Z');
    await expect(page.locator('[data-be-stand]')).toContainText('1 Änderung');

    // Seitenleiste auf (am Handy ist sie anfangs zu)
    const schalter = page.getByRole('button', { name: 'Seitenleiste' });
    if ((await schalter.getAttribute('aria-expanded')) === 'false') await schalter.click();
    await page.getByRole('tab', { name: /Änderungen/ }).click();
    await page.locator('[data-be-liste]').getByRole('button', { name: 'Wie vorher' }).click();
    await expect(rahmen(page).locator('h1').first()).not.toHaveText('Begriffe von A bis Z');
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect(rahmen(page).locator('h1').first()).toHaveText('Begriffe von A bis Z');
    expect(fehler).toEqual([]);
  });

  test('Link-Text: Klick folgt dem Link, Doppelklick bearbeitet; gleicher Text ändert sich überall', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Menü ist am Handy eingeklappt');
    await oeffnen(page, '');
    // Seitenleiste zu: die Seite bekommt die ganze Breite, das Menü steht ausgeklappt da
    await page.getByRole('button', { name: 'Seitenleiste' }).click();
    const menue = rahmen(page).locator('.site-nav a', { hasText: 'Wiki' });
    await menue.dblclick();
    await page.keyboard.press('End');
    await page.keyboard.type(' & Begriffe');
    await page.keyboard.press('Enter');
    await expect(menue).toHaveText('Wiki & Begriffe');
    await expect(rahmen(page).locator('.site-footer a', { hasText: 'Wiki & Begriffe' })).toBeVisible();
    // Strg+Z im Editor
    await page.keyboard.press('ControlOrMeta+z');
    await expect(rahmen(page).locator('.site-nav a').nth(2)).toHaveText('Wiki');
    // ein Klick navigiert, die Kopfleiste stellt sich um
    await rahmen(page).locator('.site-nav a', { hasText: 'Methode' }).click();
    await expect(page).toHaveURL(/seite=methode/);
    await expect(page.locator('[data-be-seite]')).toHaveValue('methode/');
  });

  test('Seitenleiste: unsichtbare Texte, Englisch, Lektion mit Videos, Wiki-Begriff anlegen', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Seitenleiste auf dem Computer');
    await oeffnen(page, 'kurs/01/');
    const leiste = page.locator('[data-be-teil="seite"]');
    await expect(leiste.getByText('nicht sichtbar auf dieser Seite').first()).toBeVisible();
    // Feld der Lektion schreibt in die Seite
    const lead = leiste.getByRole('textbox', { name: 'Beschreibung, Deutsch' });
    await lead.fill('Ohne Dichtung kein Druck.');
    await expect(rahmen(page).getByText('Ohne Dichtung kein Druck.')).toBeVisible();
    await expect(leiste.locator('.be-video')).toHaveCount(4);
    // englische Fassung über den Schalter
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await expect(page).toHaveURL(/seite=en%2Fcourse%2F01/);
    await rahmen(page).locator('h1').first().click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('The tongue seal, explained');
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-be-stand]')).toContainText('2 Änderungen');

    // Wiki: Begriff anlegen
    await page.locator('[data-be-seite]').selectOption('wiki/');
    await expect(page).toHaveURL(/seite=en%2Fwiki/);
    await leiste.getByRole('button', { name: 'Neuer Begriff' }).click();
    await expect(page.locator('[data-be-stand]')).toContainText('3 Änderungen');
    await page.getByRole('tab', { name: /Änderungen/ }).click();
    await expect(page.locator('[data-be-liste]')).toContainText('Wiki › Liste der Begriffe');
  });

  test('Alle Inhalte: Suche findet Texte jeder Seite', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Seitenleiste auf dem Computer');
    await oeffnen(page, '');
    await page.getByRole('tab', { name: 'Alle Inhalte' }).click();
    await page.getByPlaceholder(/Wort oder Satz/).fill('Impressum');
    await expect(page.locator('[data-be-alle] .be-f').first()).toBeVisible();
    await page.locator('[data-be-alle] textarea[lang="en"]').first().fill('Imprint');
    await expect(page.locator('[data-be-stand]')).toContainText('1 Änderung');
  });

  test('Veröffentlichen: ein Commit über GitHub, danach als veröffentlicht markiert; Herunterladen', async ({ page, isMobile }) => {
    test.skip(isMobile, 'einmal genügt');
    const anfragen: { methode: string; pfad: string; daten?: unknown }[] = [];
    await page.route('https://api.github.com/**', async (route) => {
      const r = route.request();
      const pfad = new URL(r.url()).pathname;
      anfragen.push({ methode: r.method(), pfad, daten: r.postDataJSON?.() ?? undefined });
      expect(r.headers().authorization).toBe('Bearer test-schluessel');
      if (pfad.endsWith('/git/ref/heads/main')) return route.fulfill({ json: { object: { sha: 'basis' } } });
      if (pfad.endsWith('/git/commits/basis')) return route.fulfill({ json: { tree: { sha: 'baum' } } });
      if (pfad.includes('/contents/')) return route.fulfill({ body: readFileSync(pfad.split('/contents/')[1], 'utf8') });
      if (pfad.endsWith('/git/trees')) return route.fulfill({ json: { sha: 'neuer-baum' } });
      if (pfad.endsWith('/git/commits')) return route.fulfill({ json: { sha: 'neu', html_url: 'https://github.com/x/y/commit/neu' } });
      if (pfad.endsWith('/git/refs/heads/main')) return route.fulfill({ json: {} });
      return route.fulfill({ status: 404, body: '' });
    });
    await oeffnen(page, 'wiki/');
    const titel = rahmen(page).locator('h1').first();
    await titel.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Begriffe');
    await page.keyboard.press('Enter');

    await page.getByRole('button', { name: /Veröffentlichen/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Änderungen veröffentlichen' });
    await expect(dialog).toContainText('1 Änderung in 1 Datei: settings/texte.json');
    // Herunterladen: Datei mit der Änderung
    const [laden] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'texte.json herunterladen' }).click()]);
    const pfad = await laden.path();
    expect(JSON.parse(readFileSync(pfad, 'utf8')).wiki.abschnitte.kopf.texte.titel.de).toBe('Begriffe');

    await dialog.getByLabel('Schlüssel für GitHub').fill('test-schluessel');
    await dialog.getByRole('button', { name: 'Jetzt veröffentlichen' }).click();
    await expect(dialog).toContainText('Veröffentlicht.');
    const baum = anfragen.find((a) => a.pfad.endsWith('/git/trees'))?.daten as { tree: { path: string; content: string }[] };
    expect(baum.tree).toHaveLength(1);
    expect(baum.tree[0].path).toBe('src/settings/texte.json');
    expect(JSON.parse(baum.tree[0].content).wiki.abschnitte.kopf.texte.titel.de).toBe('Begriffe');
    expect(anfragen.at(-1)).toMatchObject({ methode: 'PATCH', daten: { sha: 'neu' } });
    await expect(page.locator('[data-be-stand]')).toContainText('Veröffentlicht');
    // Schlüssel gemerkt
    expect(await page.evaluate(() => localStorage.getItem('hornlab-bearbeiten-github'))).toBe('test-schluessel');
  });

  test('Editor lädt ohne Fehler und externe Anfragen, ist barrierearm', async ({ page, isMobile }) => {
    const extern: string[] = [];
    const fehler: string[] = [];
    page.on('pageerror', (e) => fehler.push(String(e)));
    await page.route('**/*', (route) => {
      if (new URL(route.request().url()).hostname !== 'localhost') {
        extern.push(route.request().url());
        return route.abort();
      }
      return route.continue();
    });
    await oeffnen(page, '');
    await page.waitForLoadState('networkidle');
    expect(extern).toEqual([]);
    expect(fehler).toEqual([]);
    const ueberlauf = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(ueberlauf).toBeLessThanOrEqual(1);
    if (!isMobile) {
      const ergebnis = await new AxeBuilder({ page }).exclude('[data-be-rahmen]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      const ernst = ergebnis.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(ernst.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`)).toEqual([]);
    }
  });
});
