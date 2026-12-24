import { test, expect } from '@playwright/test';
import { vttLesen } from '../src/lib/vtt';

// Daten aus der Adresse, aus Dateien und aus der Seite selbst kommen nur als Text oder als Pfad dieser Website an.

test('Untertitel: Tags fallen weg, auch verschachtelte; ein einzelnes „<“ bleibt', () => {
  const text = (zeile: string) => vttLesen(`WEBVTT\n\n00:00.000 --> 00:02.000\n${zeile}\n`)[0]?.text;
  expect(text('Die <i>Zunge</i> dichtet')).toBe('Die Zunge dichtet');
  expect(text('a <scr<b>ipt>x</scr</b>ipt> b')).not.toMatch(/<[^>]+>/);
  expect(text('3 < 5')).toBe('3 < 5');
});

test('Website-Editor: ?seite= bleibt auf dieser Website', async ({ page }) => {
  for (const seite of ['\\\\example.com/', '//example.com/', 'https://example.com/', 'javascript:alert(1)']) {
    await page.goto(`/bearbeiten/?seite=${encodeURIComponent(seite)}`);
    const ziel = page.locator('iframe[data-be-rahmen]');
    await expect(ziel).toHaveAttribute('src', /^\//);
    expect(new URL(await ziel.evaluate((el) => (el as HTMLIFrameElement).src)).origin).toBe(new URL(page.url()).origin);
  }
});

test('Übungsraum: Text aus den Daten der Seite wird nie zu HTML', async ({ page }) => {
  const boese = '<img src=x onerror="window.eingeschleust=1">';
  await page.route('**/intern/', async (route) => {
    const antwort = await route.fetch();
    const html = await antwort.text();
    const neu = html.replace(/(<script type="application\/json" id="intern-daten">)([\s\S]*?)(<\/script>)/, (_, a: string, json: string, z: string) => {
      const d = JSON.parse(json) as { plaene: { uebungen: Record<string, { titel: string }> }[]; texte: { heute: { min: string } } };
      d.plaene.forEach((p) => Object.values(p.uebungen).forEach((u) => { u.titel = boese; }));
      d.texte.heute.min = `{n} ${boese}`;
      return a + JSON.stringify(d).replace(/</g, '\\u003c') + z;
    });
    await route.fulfill({ response: antwort, body: neu });
  });
  await page.goto('/intern/');
  await expect(page.locator('[data-uebungen] b').first()).toHaveText(boese);
  await expect(page.locator('[data-uebungen] img, [data-tage] img')).toHaveCount(0);
  expect(await page.evaluate(() => 'eingeschleust' in window)).toBe(false);
});
