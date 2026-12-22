import { test, expect, type Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { lesen } from '../src/lib/bearbeiten';
import { eintragLesen, planFehler, planFuer, schonfrist, zweiWochen, type Eintrag, type LektionPlan } from '../src/lib/ueben';

// Übungsraum (docs/intern.md) ohne Konten: Plan, laufende Übung, Protokoll, Schmerz, Sicherung.
// Pläne ändern sich; geprüft wird das Verhalten, nicht der Wortlaut.

const eintrag = (x: Partial<Eintrag> = {}): Eintrag => ({
  id: crypto.randomUUID(), tag: '2026-12-20', lektion: '01', minuten: 12, gefuehl: 2, notiz: '', schmerz: false, ansatz: 'frisch', ...x,
});
/** Protokoll vor dem Laden der Seite in den Browser legen */
const vorher = (page: Page, eintraege: Eintrag[], lektion = '01') =>
  page.addInitScript((s) => { if (!localStorage.getItem('hornlab-uebungsraum')) localStorage.setItem('hornlab-uebungsraum', s); }, JSON.stringify({ v: 1, lektion, eintraege }));
const gespeichert = (page: Page) =>
  page.evaluate(() => (JSON.parse(localStorage.getItem('hornlab-uebungsraum') ?? '{}') as { eintraege?: unknown[] }).eintraege ?? []) as Promise<Eintrag[]>;
const waehlen = (page: Page, name: string, wert: string) => page.locator(`[name=${name}][value="${wert}"] + span`).click();
const JETZT = new Date('2026-12-22T18:00:00');

test.describe('Regeln', () => {
  test.skip(({ isMobile }) => isMobile, 'ohne Seite, einmal reicht');

  test('Pläne gehen auf: Minuten stimmen, ohne Horn heißt ohne Horn', () => {
    for (const d of readdirSync('src/content/ueben')) {
      const p = lesen('x.yaml', readFileSync(`src/content/ueben/${d}`, 'utf8')) as { uebungen: Record<string, { horn: boolean }>; plaene: Record<'mit' | 'ohne', Record<string, string>> };
      expect(planFehler(p.uebungen, p.plaene)).toEqual([]);
    }
    const plaene = { mit: { 5: 'a 5', 12: 'a 11', 20: 'b 20' }, ohne: { 5: 'h 5', 12: 'a 12', 20: 'a 20' } };
    expect(planFehler({ a: { horn: false }, h: { horn: true } }, plaene)).toHaveLength(3);
  });

  test('Schonfrist: drei Tage ohne Horn, danach wieder mit', () => {
    const e = [eintrag({ tag: '2026-12-20', schmerz: true }), eintrag({ tag: '2026-12-21' })];
    expect(schonfrist(e, '2026-12-20')).toEqual({ am: '2026-12-20', bis: '2026-12-23' });
    expect(schonfrist(e, '2026-12-23')).not.toBeNull();
    expect(schonfrist(e, '2026-12-24')).toBeNull();
    const p = { plaene: { mit: { 12: 'mit' }, ohne: { 12: 'ohne' } } } as unknown as LektionPlan;
    const w = { ansatz: 'frisch', zeit: 12, dienst: false } as const;
    expect([planFuer(p, w, false), planFuer(p, w, true), planFuer(p, { ...w, dienst: true }, false), planFuer(p, { ...w, ansatz: 'muede' }, false)]).toEqual(['mit', 'ohne', 'ohne', 'ohne']);
  });

  test('Zwei Wochen zählen über den Monats- und Jahreswechsel', () => {
    const t = zweiWochen([eintrag({ tag: '2026-12-31', minuten: 5 }), eintrag({ tag: '2026-12-31', minuten: 7 })], '2027-01-02');
    expect(t).toHaveLength(14);
    expect(t[0].tag).toBe('2026-12-20');
    expect(t[11]).toEqual({ tag: '2026-12-31', minuten: 12 });
  });

  test('Unlesbare Einträge fallen weg, zu lange Notizen werden gekürzt', () => {
    expect(eintragLesen(eintrag())).not.toBeNull();
    for (const x of [null, 'x', {}, eintrag({ id: '1' }), eintrag({ tag: '2026-13-45' }), eintrag({ minuten: -1 }), eintrag({ minuten: 1.5 })]) expect(eintragLesen(x)).toBeNull();
    expect(eintragLesen(eintrag({ notiz: 'a'.repeat(5000) }))!.notiz).toHaveLength(1000);
  });
});

test('Einmal ganz durch: Zeit wählen, üben, notieren, Protokoll, nach dem Neuladen noch da', async ({ page }) => {
  await page.clock.install({ time: JETZT });
  await page.goto('/intern/');
  await waehlen(page, 'zeit', '5');
  await expect(page.locator('[data-titel]')).toContainText('5');
  const runden = await page.locator('[data-strich] span').count();
  await page.locator('[data-los]').click();
  await expect(page).toHaveURL(/\/intern\/ueben\/$/);
  await expect(page.locator('[data-fortschritt] span')).toHaveCount(runden);

  // Vorlauf, dann läuft die Zeit; Pause hält sie an
  const rest = page.locator('[data-rest]');
  const davor = await rest.textContent();
  await page.clock.runFor(4000);
  await expect(rest).toHaveText(davor!);
  await page.clock.runFor(10_000);
  await expect(rest).not.toHaveText(davor!);
  await page.keyboard.press(' ');
  const steht = await rest.textContent();
  await page.clock.runFor(5000);
  await expect(rest).toHaveText(steht!);
  await page.keyboard.press(' ');

  // die erste Runde läuft von selbst zu Ende, durch den Rest blättert das Pedal (Bild-ab)
  await page.clock.runFor(75_000);
  await expect(page.locator('[data-fortschritt] i').first()).toHaveCSS('width', await page.locator('[data-fortschritt] span').first().evaluate((e) => getComputedStyle(e).width));
  for (let i = 1; i < runden; i++) await page.keyboard.press('PageDown');
  await expect(page.locator('[data-abschluss]')).toBeVisible();

  // ohne Antwort wird nicht gespeichert
  await page.locator('[data-speichern]').click();
  expect(await gespeichert(page)).toHaveLength(0);
  await waehlen(page, 'gefuehl', '1');
  const notiz = 'Links <b>dichter</b> als rechts';
  await page.locator('[name=notiz]').fill(notiz);
  await page.locator('[data-speichern]').click();
  await expect(page).toHaveURL(/\/intern\/protokoll\/$/);
  await expect(page.locator('[data-eintraege] li')).toHaveCount(1);
  await expect(page.locator('[data-eintraege] li')).toContainText(notiz);
  await page.reload();
  await expect(page.locator('[data-eintraege] li')).toHaveCount(1);
  expect(await gespeichert(page)).toMatchObject([{ tag: '2026-12-22', gefuehl: 1, minuten: 1, schmerz: false, notiz }]);
  // beim nächsten Mal steht die Notiz auf „Heute“
  await page.goto('/intern/');
  await expect(page.locator('[data-zuletzt]')).toContainText(notiz);
});

test('Beenden: nach kurzer Zeit zurück zu Heute, nach einer Minute mit Frage', async ({ page }) => {
  await page.clock.install({ time: JETZT });
  await page.goto('/intern/ueben/');
  await page.clock.runFor(20_000);
  await page.locator('[data-beenden]').click();
  await expect(page).toHaveURL(/\/intern\/$/);
  await page.goto('/intern/ueben/');
  await page.clock.runFor(68_000);
  await page.locator('[data-beenden]').click();
  await expect(page.locator('[data-abschluss]')).toBeVisible();
});

test('Tut weh: Pause statt Plan, im Protokoll festgehalten, danach steht das Horn nicht im Plan', async ({ page }) => {
  await page.clock.install({ time: JETZT });
  await vorher(page, []);
  await page.goto('/intern/');
  await waehlen(page, 'ansatz', 'weh');
  await expect(page.locator('[data-plan]')).toBeHidden();
  await expect(page.locator('[data-pause]')).toBeVisible();
  await page.locator('[data-los]').click();
  await expect(page.locator('[data-abschluss]')).toBeVisible();
  await expect(page.locator('[data-uebung]')).toBeHidden();
  await page.locator('[data-speichern]').click();
  await expect(page.locator('[data-eintraege] li')).toHaveCount(1);
  expect(await gespeichert(page)).toMatchObject([{ schmerz: true, minuten: 0, gefuehl: null, ansatz: 'weh' }]);

  // am nächsten Tag: Hinweis und Plan ohne Horn, vier Tage später wieder mit
  const mitHorn = page.locator('[data-uebungen] .hl-glyph--apply');
  await page.clock.setSystemTime(new Date('2026-12-23T18:00:00'));
  await page.goto('/intern/');
  await expect(page.locator('[data-schonen]')).toBeVisible();
  await expect(mitHorn).toHaveCount(0);
  await page.clock.setSystemTime(new Date('2026-12-26T18:00:00'));
  await page.goto('/intern/');
  await expect(page.locator('[data-schonen]')).toBeHidden();
  await expect(mitHorn).toHaveCount(1);
});

test('Probe oder Konzert nimmt das Horn aus dem Plan, müde schlägt kurz vor, die Lektion bleibt gemerkt', async ({ page }) => {
  await page.goto('/intern/');
  const mitHorn = page.locator('[data-uebungen] .hl-glyph--apply');
  await expect(mitHorn).toHaveCount(1);
  await page.locator('[data-dienst]').click();
  await expect(mitHorn).toHaveCount(0);
  await waehlen(page, 'ansatz', 'muede');
  await expect(page.locator('[name=zeit][value="5"]')).toBeChecked();
  test.skip((await page.locator('[name=lektion]').count()) < 2, 'nur eine Lektion mit Plan');
  await waehlen(page, 'lektion', '01');
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await expect(page.locator('[name=lektion][value="01"]')).toBeChecked();
  await expect(page.locator('[data-pfad] [aria-current="step"]')).toHaveAttribute('data-lektion', '01');
});

test('Video der Übung hält die Übung an und startet nicht von selbst', async ({ page }) => {
  await page.goto('/intern/ueben/');
  const knopf = page.locator('[data-video-knopf]');
  test.skip(await knopf.isHidden(), 'erste Übung ohne Video');
  await knopf.click();
  await expect(page.locator('[data-video]')).toBeVisible();
  await expect(page.locator('[data-pause]')).toHaveAttribute('data-laeuft', 'false');
  expect(await page.locator('[data-video]').evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
});

test('Protokoll: löschen und zurücknehmen; Konto: sichern, löschen, wieder einlesen', async ({ page }) => {
  await page.clock.install({ time: JETZT });
  await vorher(page, [eintrag({ tag: '2026-12-21', notiz: 'neu' }), eintrag({ tag: '2026-12-20', notiz: 'alt' })]);
  await page.goto('/intern/protokoll/');
  const zeilen = page.locator('[data-eintraege] li');
  await expect(zeilen).toHaveCount(2);
  await zeilen.first().getByRole('button').click();
  await expect(zeilen).toHaveCount(1);
  await page.locator('[data-meldung] button').click();
  await expect(zeilen).toHaveCount(2);
  await expect(zeilen.first()).toContainText('neu');

  await page.goto('/intern/konto/');
  const [datei] = await Promise.all([page.waitForEvent('download'), page.locator('[data-herunterladen]').click()]);
  const pfad = await datei.path();
  expect(JSON.parse(readFileSync(pfad, 'utf8')).eintraege).toHaveLength(2);
  // Abbrechen löscht nichts
  await page.locator('[data-loeschen]').click();
  await page.locator('[data-frage] button').first().click();
  expect(await gespeichert(page)).toHaveLength(2);
  await page.locator('[data-loeschen]').click();
  await page.locator('[data-frage] button[value=ja]').click();
  await expect.poll(() => gespeichert(page)).toHaveLength(0);
  await page.locator('[data-datei]').setInputFiles(pfad);
  await expect.poll(() => gespeichert(page)).toHaveLength(2);
  // ein zweites Mal legt nichts doppelt an, eine fremde Datei ändert nichts
  await page.locator('[data-datei]').setInputFiles(pfad);
  await page.locator('[data-datei]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('null') });
  await expect(page.locator('[data-meldung]')).not.toBeEmpty();
  expect(await gespeichert(page)).toHaveLength(2);
});

test('Im Website-Editor läuft die Übung nicht los', async ({ page }) => {
  await page.goto('/bearbeiten/?seite=intern/ueben/');
  const rahmen = page.frameLocator('iframe');
  await expect(rahmen.locator('[data-wort]')).toBeVisible();
  await expect(rahmen.locator('[data-pause]')).not.toHaveAttribute('data-laeuft', 'true');
});
