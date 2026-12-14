/**
 * Website-Editor (/bearbeiten/, docs/bearbeiten.md): Texte direkt auf der Seite (Klick schreibt, Strg+Klick folgt
 * Links), Abschnitte und Karten verschieben und ausblenden (src/settings/aufbau.json), Seitenleiste, Rückgängig,
 * Entwurf im Browser, Veröffentlichen (GitHub nachgestellt) und Herunterladen. Dazu die Regeln aus
 * src/lib/bearbeiten.ts an den echten Dateien (YAML bleibt, wie es war).
 */
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { anwenden, folgeDatei, hinweise, lesen, textstellen } from '../src/lib/bearbeiten';

const rahmen = (page: Page) => page.frameLocator('[data-be-rahmen]');

async function leisteAuf(page: Page) {
  const schalter = page.locator('[data-be-leiste-schalter]');
  if ((await schalter.getAttribute('aria-expanded')) === 'false') await schalter.click();
  await expect(page.locator('[data-be-leiste]')).toBeVisible();
}

/** Reihenfolge der Teile einer Liste im Rahmen, ausgeblendete mit „(aus)“ */
const reihe = (page: Page, liste: string) =>
  rahmen(page).locator(`[data-block-liste="${liste}"]`).evaluateAll((els) =>
    els.map((e) => (e as HTMLElement).dataset.block + (e.classList.contains('be-aus') ? '(aus)' : '')).join(','),
  );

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

  test('Untertitel: VTT und Transkript zum Herunterladen bleiben, wie sie waren; Zeilen ordnen sich nach der Zeit', () => {
    const datei = 'public/videos/01-1.de.vtt';
    const text = readFileSync(datei, 'utf8');
    const kopf = readFileSync('public/videos/01-1.de.txt', 'utf8').split('\n')[0];
    // ohne inhaltliche Änderung: Zeichen für Zeichen gleich (VTT und .txt)
    const gleich = anwenden(datei, text, [{ datei, pfad: ['zeilen', 0, 'text'], wert: (lesen(datei, text) as { zeilen: { text: string }[] }).zeilen[0].text }]);
    expect(gleich).toBe(text);
    expect(folgeDatei(datei, gleich, kopf)?.text).toBe(readFileSync('public/videos/01-1.de.txt', 'utf8'));
    // Zeile mit früherer Zeit rückt nach vorn, die Enden folgen
    const neu = anwenden(datei, text, [{ datei, pfad: ['zeilen', 2, 'start'], wert: 3 }]);
    expect(neu).toContain('2\n00:00:03.000 --> 00:00:06.000\nDie Lippen sind');
    // neue Datei: aus dem Nichts
    const leer = anwenden('public/videos/09-1.en.vtt', '', [{ datei: 'public/videos/09-1.en.vtt', pfad: [], wert: { zeilen: [{ start: 1.5, text: 'Hello.' }], schluss: 4 } }]);
    expect(leer).toBe('WEBVTT\nKind: captions\nLanguage: en\n\n1\n00:00:01.500 --> 00:00:04.000\nHello.\n');
    expect(folgeDatei('public/videos/09-1.en.vtt', leer)?.text).toBe('hornlab · Video 09.1 · Transkript\n\n[0:01] Hello.\n');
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

    // Seitenleiste auf (anfangs zu, damit die Seite Platz hat)
    await leisteAuf(page);
    await page.getByRole('tab', { name: /Änderungen/ }).click();
    await page.locator('[data-be-liste]').getByRole('button', { name: 'Wie vorher' }).click();
    await expect(rahmen(page).locator('h1').first()).not.toHaveText('Begriffe von A bis Z');
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect(rahmen(page).locator('h1').first()).toHaveText('Begriffe von A bis Z');
    expect(fehler).toEqual([]);
  });

  test('Link-Text: ein Klick bearbeitet, Strg+Klick öffnet den Link; gleicher Text ändert sich überall', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Menü ist am Handy eingeklappt');
    await oeffnen(page, '');
    const menue = rahmen(page).locator('.site-nav a', { hasText: 'Wiki' });
    await menue.click();
    await page.keyboard.press('End');
    await page.keyboard.type(' & Begriffe');
    await page.keyboard.press('Enter');
    await expect(menue).toHaveText('Wiki & Begriffe');
    await expect(page).toHaveURL(/seite=$/);
    await expect(rahmen(page).locator('.site-footer a', { hasText: 'Wiki & Begriffe' })).toBeVisible();
    // Strg+Z im Editor
    await page.keyboard.press('ControlOrMeta+z');
    await expect(rahmen(page).locator('.site-nav a').nth(2)).toHaveText('Wiki');
    // Strg+Klick öffnet die Seite, die Kopfleiste stellt sich um
    await rahmen(page).locator('.site-nav a', { hasText: 'Methode' }).click({ modifiers: ['ControlOrMeta'] });
    await expect(page).toHaveURL(/seite=methode/);
    await expect(page.locator('[data-be-seite]')).toHaveValue('methode/');
  });

  test('Abschnitte und Karten verschieben (ziehen, Menüband) und ausblenden, Rückgängig', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Ziehen mit der Maus');
    const fehler: string[] = [];
    page.on('pageerror', (e) => fehler.push(String(e)));
    await oeffnen(page, '');
    expect(await reihe(page, 'einstiege')).toBe('profi,ambi,selbst');

    // Karte am Griff vor die erste ziehen
    const ambi = rahmen(page).locator('[data-block="ambi"]');
    await ambi.scrollIntoViewIfNeeded();
    await ambi.hover();
    const griff = rahmen(page).locator('.be-blockleiste [data-bl="griff"]');
    await expect(griff).toBeVisible();
    const g = (await griff.boundingBox())!;
    const profi = (await rahmen(page).locator('[data-block="profi"]').boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x - 40, g.y + 40, { steps: 4 });
    await page.mouse.move(profi.x + 20, profi.y + profi.height / 2, { steps: 8 });
    await page.mouse.up();
    expect(await reihe(page, 'einstiege')).toBe('ambi,profi,selbst');
    await expect(page.locator('[data-be-stand]')).toContainText('1 Änderung');

    // Abschnitt anklicken: das Menüband zeigt ihn, nach oben und ausblenden
    await rahmen(page).locator('#prinzip').click({ position: { x: 5, y: 5 } });
    await expect(page.locator('[data-be-auswahl]')).toContainText('Abschnitt');
    await page.locator('[data-be-block="vor"]').click();
    await page.locator('[data-be-block="aus"]').click();
    expect(await reihe(page, 'abschnitte')).toBe('prinzip(aus),einstiege,phasen,pfad');
    await expect(page.locator('[data-be-block="aus"]')).toContainText('Einblenden');

    // Rückgängig in drei Schritten, Wiederholen bringt alles zurück
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Rückgängig' }).click();
    expect(await reihe(page, 'abschnitte')).toBe('einstiege,prinzip,phasen,pfad');
    expect(await reihe(page, 'einstiege')).toBe('profi,ambi,selbst');
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Wiederholen' }).click();
    expect(await reihe(page, 'abschnitte')).toBe('prinzip(aus),einstiege,phasen,pfad');

    // bleibt nach dem Neuladen; der ausgeblendete Abschnitt steht blass da
    await page.reload();
    await expect(rahmen(page).locator('[data-be-text]').first()).toBeAttached();
    expect(await reihe(page, 'abschnitte')).toBe('prinzip(aus),einstiege,phasen,pfad');
    expect(await reihe(page, 'einstiege')).toBe('ambi,profi,selbst');
    await expect(page.locator('[data-be-stand]')).toContainText('3 Änderungen');
    expect(fehler).toEqual([]);
  });

  test('Ausgeblendetes fehlt auf der Website, ohne Spur im HTML', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-block="prinzip"]')).toBeVisible();
    // ein ausgeblendeter Teil stünde als <template data-block-aus> da und wäre nicht zu sehen
    expect(await page.locator('[data-block-aus]').count()).toBe(0);
    const reihenfolge = await page.locator('[data-block-liste="abschnitte"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.block));
    const aufbau = JSON.parse(readFileSync('src/settings/aufbau.json', 'utf8'));
    expect(reihenfolge).toEqual(aufbau.startseite.abschnitte.filter((id: string) => !aufbau.startseite.aus.includes(id)));
  });

  test('Seitenleiste: unsichtbare Texte, Englisch, Lektion mit Videos, Wiki-Begriff anlegen', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Seitenleiste auf dem Computer');
    await oeffnen(page, 'kurs/01/');
    await leisteAuf(page);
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
    await leisteAuf(page);
    await page.getByRole('tab', { name: 'Alle Inhalte' }).click();
    await page.getByPlaceholder(/Wort oder Satz/).fill('Impressum');
    await expect(page.locator('[data-be-alle] .be-f').first()).toBeVisible();
    await page.locator('[data-be-alle] textarea[lang="en"]').first().fill('Imprint');
    await expect(page.locator('[data-be-stand]')).toContainText('1 Änderung');
  });

  test('Videos: Transkript auf der Seite und im Video-Fenster bearbeiten, Video austauschen, Standbild', async ({ page, isMobile }) => {
    test.skip(isMobile, 'einmal genügt');
    const fehler: string[] = [];
    page.on('pageerror', (e) => fehler.push(String(e)));
    await oeffnen(page, 'kurs/01/');
    const knopf = rahmen(page).locator('[data-video-ort="01|0"] .be-vknopf');
    await expect(knopf).toHaveText('Video bearbeiten');

    // Zeile des Transkripts direkt auf der Seite: ein Klick schreibt
    const satz = rahmen(page).locator('[data-video-ort="01|0"] [data-vp-zeilen="de"] .vp__satz').nth(1);
    await satz.scrollIntoViewIfNeeded();
    await satz.click();
    await page.keyboard.press('ControlOrMeta+End');
    await page.keyboard.type(' Wirklich nicht.');
    await page.keyboard.press('Enter');
    await expect(satz).toHaveText(/Das stimmt so nicht\. Wirklich nicht\.$/);
    await expect(page.locator('[data-be-stand]')).toContainText('1 Änderung');

    // Video-Fenster: dieselbe Zeile, neue Zeile mit Enter
    await knopf.click();
    const st = page.getByRole('dialog', { name: /Video 01\.1/ });
    await expect(st.getByRole('textbox', { name: 'Text von Zeile 2' })).toHaveValue(/Wirklich nicht\.$/);
    const axe = await new AxeBuilder({ page }).include('[data-be-studio-dialog]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    const zeilen = await st.locator('.be-st-zeile').count();
    await st.getByRole('textbox', { name: 'Text von Zeile 3' }).click();
    await page.keyboard.press('Enter');
    await page.keyboard.type('Eine Zeile mehr.');
    await expect(st.locator('.be-st-zeile')).toHaveCount(zeilen + 1);
    await expect(st.getByRole('textbox', { name: 'Text von Zeile 4' })).toHaveValue('Eine Zeile mehr.');
    // Zeit von Hand: die Zeile rückt an ihren Platz
    const zeit = st.getByRole('textbox', { name: /Start von Zeile 4/ });
    await zeit.fill('0:01.5');
    await zeit.press('Enter');
    await expect(st.getByRole('textbox', { name: 'Text von Zeile 2' })).toHaveValue('Eine Zeile mehr.');

    // Video austauschen (WebM spielt jeder Browser) → neuer Name, Datei bleibt im Browser
    await st.locator('[data-be-st-videodatei]').setInputFiles('public/videos/00-2.webm');
    await expect(st.locator('[data-be-st-meldung]')).toContainText('Neues Video übernommen');
    await expect(st.locator('[data-be-st-info]')).toContainText('01-1-2.webm (neu');
    // Standbild von der aktuellen Stelle
    const video = st.locator('video');
    await video.evaluate((v: HTMLVideoElement) => new Promise((ok) => (v.readyState >= 2 ? ok(null) : v.addEventListener('loadeddata', () => ok(null), { once: true }))));
    await st.getByRole('button', { name: 'Standbild von dieser Stelle' }).click();
    await expect(st.locator('[data-be-st-info]')).toContainText('Standbild 01-1-poster-2.webp (neu)');
    await st.getByRole('button', { name: 'Fertig' }).click();
    // die Seite zeigt das neue Video
    await expect.poll(() => rahmen(page).locator('[data-video-ort="01|0"] video').evaluate((v: HTMLVideoElement) => v.src)).toMatch(/^blob:/);

    // eine Änderung zurück: das Standbild ist wieder das alte
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    const daten = await page.evaluate(() => JSON.parse(localStorage.getItem('hornlab-bearbeiten')!).aenderungen as { datei: string; pfad: (string | number)[]; wert: unknown }[]);
    expect(daten.find((a) => a.pfad.join() === 'videos,0,video')?.wert).toBe('01-1-2.webm');
    expect(daten.find((a) => a.pfad.join() === 'videos,0,poster')).toBeUndefined();
    expect(fehler).toEqual([]);
  });

  test('Neue Lektion mit Video und Untertiteln veröffentlichen', async ({ page, isMobile }) => {
    test.skip(isMobile, 'einmal genügt');
    const baum: { path: string; content?: string; sha?: string }[] = [];
    let blob = '';
    await page.route('https://api.github.com/**', async (route) => {
      const r = route.request();
      const pfad = new URL(r.url()).pathname;
      if (pfad.endsWith('/git/ref/heads/main')) return route.fulfill({ json: { object: { sha: 'basis' } } });
      if (pfad.endsWith('/git/commits/basis')) return route.fulfill({ json: { tree: { sha: 'baum' } } });
      if (pfad.includes('/contents/')) return route.fulfill({ status: 404, body: '' });
      if (pfad.endsWith('/git/blobs')) {
        blob = r.postDataJSON().content;
        return route.fulfill({ json: { sha: 'blob-sha' } });
      }
      if (pfad.endsWith('/git/trees')) {
        baum.push(...r.postDataJSON().tree);
        return route.fulfill({ json: { sha: 'neuer-baum' } });
      }
      if (pfad.endsWith('/git/commits')) return route.fulfill({ json: { sha: 'neu', html_url: 'https://github.com/x/y/commit/neu' } });
      return route.fulfill({ json: {} });
    });
    await oeffnen(page, 'kurs/');
    await leisteAuf(page);
    await page.locator('[data-be-teil="seite"]').getByRole('button', { name: 'Neue Lektion' }).click();
    const gruppe = page.locator('[data-be-gruppe="src/content/lektionen/06.yaml"]');
    await expect(gruppe.locator('summary').first()).toHaveText('Lektion 06 · Neue Lektion (neu)');
    await gruppe.getByRole('textbox', { name: 'Titel, Deutsch' }).first().fill('Die Luftsäule');
    await gruppe.getByRole('button', { name: 'Video hochladen' }).first().click();
    const st = page.getByRole('dialog', { name: /Video 06\.1/ });
    await st.locator('[data-be-st-videodatei]').setInputFiles('public/videos/00-3.webm');
    await expect(st.locator('[data-be-st-info]')).toContainText('06-1.webm (neu');
    await st.getByRole('button', { name: 'Zeile an dieser Stelle' }).click();
    await page.keyboard.type('Erste Zeile.');
    // englische Untertitel aus einer Datei eines anderen Programms (SRT)
    await st.getByRole('button', { name: 'EN', exact: true }).click();
    await st.locator('[data-be-st-vttdatei]').setInputFiles({ name: 'en.srt', mimeType: 'text/plain', buffer: Buffer.from('1\n00:00:00,000 --> 00:00:03,500\nFirst line.\n\n2\n00:00:03,500 --> 00:00:07,000\nSecond line.\n') });
    await expect(st.locator('.be-st-zeile')).toHaveCount(2);
    await st.getByRole('button', { name: 'Fertig' }).click();

    await page.getByRole('button', { name: /Veröffentlichen/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Änderungen veröffentlichen' });
    await expect(dialog).toContainText('in 6 Dateien');
    await dialog.getByLabel('Schlüssel für GitHub').fill('test-schluessel');
    await dialog.getByRole('button', { name: 'Jetzt veröffentlichen' }).click();
    await expect(dialog).toContainText('Veröffentlicht.');
    const datei = (p: string) => baum.find((d) => d.path === p);
    expect(baum.map((d) => d.path).sort()).toEqual([
      'public/videos/06-1.de.txt', 'public/videos/06-1.de.vtt', 'public/videos/06-1.en.txt', 'public/videos/06-1.en.vtt', 'public/videos/06-1.webm', 'src/content/lektionen/06.yaml',
    ]);
    const l = lesen('x.yaml', datei('src/content/lektionen/06.yaml')!.content!) as { titel: string; sichtbar: boolean; videos: { datei?: string; video?: string; phase: string }[] };
    expect(l).toMatchObject({ titel: 'Die Luftsäule', sichtbar: false });
    expect(l.videos.map((v) => v.phase)).toEqual(['understand', 'explore', 'train', 'apply']);
    expect(l.videos[0]).toMatchObject({ datei: '06-1', video: '06-1.webm' });
    expect(datei('public/videos/06-1.webm')?.sha).toBe('blob-sha');
    expect(Buffer.from(blob, 'base64').equals(readFileSync('public/videos/00-3.webm'))).toBe(true);
    expect(datei('public/videos/06-1.en.vtt')?.content).toContain('00:00:03.500 --> 00:00:07.000\nSecond line.');
    expect(datei('public/videos/06-1.de.txt')?.content).toBe('hornlab · Video 06.1 · Transkript\n\n[0:00] Erste Zeile.\n');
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
    // auf der Startseite einen Abschnitt ausblenden: landet in aufbau.json
    await page.locator('[data-be-seite]').selectOption('');
    await expect(rahmen(page).locator('#prinzip')).toBeAttached();
    await rahmen(page).locator('#prinzip').click({ position: { x: 5, y: 5 } });
    await page.locator('[data-be-block="aus"]').click();

    await page.getByRole('button', { name: /Veröffentlichen/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Änderungen veröffentlichen' });
    await expect(dialog).toContainText('2 Änderungen in 2 Dateien');
    // Herunterladen: Datei mit der Änderung
    const [laden] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'texte.json herunterladen' }).click()]);
    const pfad = await laden.path();
    expect(JSON.parse(readFileSync(pfad, 'utf8')).wiki.abschnitte.kopf.texte.titel.de).toBe('Begriffe');

    await dialog.getByLabel('Schlüssel für GitHub').fill('test-schluessel');
    await dialog.getByRole('button', { name: 'Jetzt veröffentlichen' }).click();
    await expect(dialog).toContainText('Veröffentlicht.');
    const baum = anfragen.find((a) => a.pfad.endsWith('/git/trees'))?.daten as { tree: { path: string; content: string }[] };
    expect(baum.tree.map((d) => d.path).sort()).toEqual(['src/settings/aufbau.json', 'src/settings/texte.json']);
    const datei = (pfad: string) => JSON.parse(baum.tree.find((d) => d.path === pfad)!.content);
    expect(datei('src/settings/texte.json').wiki.abschnitte.kopf.texte.titel.de).toBe('Begriffe');
    expect(datei('src/settings/aufbau.json').startseite.aus).toEqual(['prinzip']);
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
