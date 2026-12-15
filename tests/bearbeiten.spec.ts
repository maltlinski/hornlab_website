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
import { teileAus } from '../src/lib/aufbau-regeln';
import { aufbau, lektion, naechsteLektion, transkript } from './inhalt';

const rahmen = (page: Page) => page.frameLocator('[data-be-rahmen]');
/** erster Text auf der Seite, der sich bearbeiten lässt (welcher, hängt vom Inhalt ab) */
const UEBERSCHRIFT = 'main [data-be-text]:not(:empty):visible';

async function leisteAuf(page: Page) {
  const schalter = page.locator('[data-be-leiste-schalter]');
  if ((await schalter.getAttribute('aria-expanded')) === 'false') await schalter.click();
  await expect(page.locator('[data-be-leiste]')).toBeVisible();
}

/** Reihenfolge der Teile einer Liste im Rahmen, ausgeblendete mit „(aus)“, gelöschte nicht */
const reihe = (page: Page, liste: string) =>
  rahmen(page).locator(`[data-block-liste="${liste}"]:not([hidden])`).evaluateAll((els) =>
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
    // Zeile mit früherer Zeit rückt nach vorn, die Enden folgen (eigenes Beispiel: die echte Datei ändert die Redaktion)
    const bsp = 'public/videos/09-2.de.vtt';
    const drei = 'WEBVTT\nKind: captions\nLanguage: de\n\n1\n00:00:00.000 --> 00:00:02.000\nEins.\n\n2\n00:00:02.000 --> 00:00:06.000\nZwei.\n\n3\n00:00:06.000 --> 00:00:09.000\nDrei.\n';
    const neu = anwenden(bsp, drei, [{ datei: bsp, pfad: ['zeilen', 2, 'start'], wert: 1 }]);
    expect(neu).toContain('2\n00:00:01.000 --> 00:00:02.000\nDrei.\n\n3\n00:00:02.000 --> 00:00:09.000\nZwei.');
    // neue Datei: aus dem Nichts
    const leer = anwenden('public/videos/09-1.en.vtt', '', [{ datei: 'public/videos/09-1.en.vtt', pfad: [], wert: { zeilen: [{ start: 1.5, text: 'Hello.' }], schluss: 4 } }]);
    expect(leer).toBe('WEBVTT\nKind: captions\nLanguage: en\n\n1\n00:00:01.500 --> 00:00:04.000\nHello.\n');
    expect(folgeDatei('public/videos/09-1.en.vtt', leer)?.text).toBe('hornlab · Video 09.1 · Transkript\n\n[0:01] Hello.\n');
  });

  test('Aufbau: Kopien, freie Abschnitte, Gelöschtes und Unbekanntes', () => {
    const bekannt = ['a', 'b', 'c'] as const;
    const teile = teileAus({ abschnitte: ['b', 'a--2', 'neu-1', 'x', 'a', 'x--2'], aus: ['a--2'], weg: ['c', 'neu-9'] }, 'abschnitte', bekannt);
    // Reihenfolge der Datei, Unbekanntes (x) fällt weg, was fehlt (c) steht am Ende – gelöscht nur als Vorlage im HTML
    expect(teile.map((t) => `${t.id}:${t.vorlage}:${t.aus}`)).toEqual(['b:b:false', 'a--2:a:true', 'neu-1:neu:false', 'a:a:false', 'c:c:weg']);
    // Karten: Schlüssel „liste.id“, freie Abschnitte gibt es dort nicht
    const karten = teileAus({ abschnitte: [], listen: { l: ['k2', 'k1--3', 'neu-1'] }, weg: ['l.k1'] }, 'l', ['k1', 'k2']);
    expect(karten.map((t) => `${t.id}:${t.aus}`)).toEqual(['k2:false', 'k1--3:false', 'k1:weg']);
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
    // erster Text der Seite (eine geleerte Überschrift steht nicht auf der Seite)
    const titel = rahmen(page).locator(UEBERSCHRIFT).first();
    await expect(titel).toHaveAttribute('data-be-text', /\d+/);
    await titel.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Begriffe von A bis Z');
    await page.keyboard.press('Enter');
    await expect(titel).toHaveText('Begriffe von A bis Z');
    await expect(page.locator('[data-be-stand]')).toContainText('1 Änderung');
    // in der Seitenleiste steht derselbe Text
    if (await page.locator('[data-be-leiste]').isVisible()) {
      await expect(page.locator('[data-be-teil="seite"] textarea[lang="de"]').filter({ hasText: 'Begriffe von A bis Z' })).toHaveCount(1);
    }

    await page.reload();
    await expect(rahmen(page).locator(UEBERSCHRIFT).first()).toHaveText('Begriffe von A bis Z');
    await expect(page.locator('[data-be-stand]')).toContainText('1 Änderung');

    // Seitenleiste auf (anfangs zu, damit die Seite Platz hat)
    await leisteAuf(page);
    await page.getByRole('tab', { name: /Änderungen/ }).click();
    await page.locator('[data-be-liste]').getByRole('button', { name: 'Wie vorher' }).click();
    await expect(rahmen(page).locator(UEBERSCHRIFT).first()).not.toHaveText('Begriffe von A bis Z');
    await page.getByRole('button', { name: 'Rückgängig' }).click();
    await expect(rahmen(page).locator(UEBERSCHRIFT).first()).toHaveText('Begriffe von A bis Z');
    expect(fehler).toEqual([]);
  });

  test('Link-Text: ein Klick bearbeitet, Strg+Klick öffnet den Link; gleicher Text ändert sich überall', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Menü ist am Handy eingeklappt');
    await oeffnen(page, '');
    // Menüpunkt über seine Adresse (den Wortlaut ändert die Redaktion)
    const menue = rahmen(page).locator('.site-nav a[href$="/wiki/"]');
    const vorher = (await menue.textContent())!.trim();
    await menue.click();
    await page.keyboard.press('End');
    await page.keyboard.type(' und mehr');
    await page.keyboard.press('Enter');
    await expect(menue).toHaveText(`${vorher} und mehr`);
    await expect(page).toHaveURL(/seite=$/);
    await expect(rahmen(page).locator('.site-footer a', { hasText: `${vorher} und mehr` })).toBeVisible();
    // Strg+Z im Editor
    await page.keyboard.press('ControlOrMeta+z');
    await expect(menue).toHaveText(vorher);
    // Strg+Klick öffnet die Seite, die Kopfleiste stellt sich um
    await rahmen(page).locator('.site-nav a[href$="/methode/"]').click({ modifiers: ['ControlOrMeta'] });
    await expect(page).toHaveURL(/seite=methode/);
    await expect(page.locator('[data-be-seite]')).toHaveValue('methode/');
  });

  test('Abschnitte und Karten verschieben (ziehen, Menüband) und ausblenden, Rückgängig', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Ziehen mit der Maus');
    const fehler: string[] = [];
    page.on('pageerror', (e) => fehler.push(String(e)));
    await oeffnen(page, '');
    // erwartet wird relativ zum Stand der Seite (Reihenfolge und Ausgeblendetes ändert die Redaktion)
    const karten = (await reihe(page, 'einstiege')).split(',');
    const abschnitte = (await reihe(page, 'abschnitte')).split(',');
    expect(karten.length).toBeGreaterThan(1);
    expect(abschnitte.length).toBeGreaterThan(1);
    const tauschen = (l: string[], i: number) => [...l.slice(0, i - 1), l[i], l[i - 1], ...l.slice(i + 1)];
    const ohneAus = (id: string) => id.replace('(aus)', '');

    // zweite Karte am Griff vor die erste ziehen
    const zweite = rahmen(page).locator(`[data-block="${ohneAus(karten[1])}"]`);
    await zweite.scrollIntoViewIfNeeded();
    await zweite.hover();
    const griff = rahmen(page).locator('.be-blockleiste [data-bl="griff"]');
    await expect(griff).toBeVisible();
    const g = (await griff.boundingBox())!;
    const erste = (await rahmen(page).locator(`[data-block="${ohneAus(karten[0])}"]`).boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x - 40, g.y + 40, { steps: 4 });
    await page.mouse.move(erste.x + 20, erste.y + erste.height / 2, { steps: 8 });
    await page.mouse.up();
    const kartenNeu = tauschen(karten, 1).join(',');
    expect(await reihe(page, 'einstiege')).toBe(kartenNeu);
    await expect(page.locator('[data-be-stand]')).toContainText('1 Änderung');

    // zweiten Abschnitt anklicken: das Menüband zeigt ihn, nach oben und aus- (oder ein)blenden
    const ab = ohneAus(abschnitte[1]);
    const warAus = abschnitte[1].endsWith('(aus)');
    await rahmen(page).locator(`[data-block="${ab}"]`).click({ position: { x: 5, y: 5 } });
    await expect(page.locator('[data-be-auswahl]')).toContainText('Abschnitt');
    await page.locator('[data-be-block="vor"]').click();
    await page.locator('[data-be-block="aus"]').click();
    const abschnitteNeu = tauschen(abschnitte, 1).map((x) => (ohneAus(x) === ab ? (warAus ? ab : `${ab}(aus)`) : x)).join(',');
    expect(await reihe(page, 'abschnitte')).toBe(abschnitteNeu);
    await expect(page.locator('[data-be-block="aus"]')).toContainText(warAus ? 'Ausblenden' : 'Einblenden');

    // Rückgängig in drei Schritten, Wiederholen bringt alles zurück
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Rückgängig' }).click();
    expect(await reihe(page, 'abschnitte')).toBe(abschnitte.join(','));
    expect(await reihe(page, 'einstiege')).toBe(karten.join(','));
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Wiederholen' }).click();
    expect(await reihe(page, 'abschnitte')).toBe(abschnitteNeu);

    // bleibt nach dem Neuladen; der ausgeblendete Abschnitt steht blass da
    await page.reload();
    await expect(rahmen(page).locator('[data-be-text]').first()).toBeAttached();
    expect(await reihe(page, 'abschnitte')).toBe(abschnitteNeu);
    expect(await reihe(page, 'einstiege')).toBe(kartenNeu);
    await expect(page.locator('[data-be-stand]')).toContainText('3 Änderungen');
    expect(fehler).toEqual([]);
  });

  test('Duplizieren, Löschen und Einfügen wie in einem Textprogramm, bleibt nach dem Neuladen', async ({ page, isMobile }) => {
    test.skip(isMobile, 'einmal genügt');
    const fehler: string[] = [];
    page.on('pageerror', (e) => fehler.push(String(e)));
    await oeffnen(page, '');
    const aenderungen = () => page.evaluate(() => (JSON.parse(localStorage.getItem('hornlab-bearbeiten') ?? '{}').aenderungen ?? []) as { datei: string; pfad: (string | number)[]; wert: unknown }[]);
    const ohneAus = (id: string) => id.replace('(aus)', '');

    // Karte duplizieren (Menüband): die Kopie steht direkt dahinter, ihr Text lässt sich für sich ändern
    const karten = (await reihe(page, 'einstiege')).split(',');
    const k0 = ohneAus(karten[0]);
    const text0 = rahmen(page).locator(`[data-block="${k0}"] [data-be-text]:not(:empty)`).first();
    const textVorher = (await text0.textContent())!;
    await text0.click();
    await expect(page.locator('[data-be-auswahl]')).toContainText('Karte');
    await page.keyboard.press('Escape');
    await page.locator('[data-be-block="kopie"]').click();
    const kartenNeu = (await reihe(page, 'einstiege')).split(',');
    expect(kartenNeu.length).toBe(karten.length + 1);
    const kopie = kartenNeu[1];
    expect(kopie).toMatch(new RegExp(`^${k0.split('--')[0]}--\\d+$`));
    const kopieText = rahmen(page).locator(`[data-block="${kopie}"] [data-be-text]:not(:empty)`).first();
    await expect(kopieText).toHaveText(textVorher);
    await kopieText.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Kopie (Test)');
    await page.keyboard.press('Enter');
    await expect(text0).toHaveText(textVorher);
    expect((await aenderungen()).some((a) => JSON.stringify(a.wert).includes('Kopie (Test)') && a.pfad.some((k) => String(k).startsWith(kopie)))).toBe(true);

    // Absatz in den ersten Abschnitt einfügen, schreiben; Enter beginnt den nächsten, Rücktaste im leeren nimmt ihn weg
    const abschnitte = (await reihe(page, 'abschnitte')).split(',');
    const erster = rahmen(page).locator(`[data-block="${ohneAus(abschnitte[0])}"]`);
    await erster.click({ position: { x: 5, y: 5 } });
    await expect(page.locator('[data-be-auswahl]')).toContainText('Abschnitt');
    // eingefügte Felder kann der Abschnitt schon haben (Redaktion): gezählt wird, was dazukommt
    const absaetze = erster.locator('.feld[data-feld-art="absatz"]:not([hidden])');
    const vorher = await absaetze.count();
    const freiVorher = await rahmen(page).locator('.feld[data-block-frei]:not([hidden])').count();
    await page.locator('[data-be-einfuegen="absatz"]').click();
    await expect(absaetze).toHaveCount(vorher + 1);
    const neuerAbsatz = absaetze.last();
    await expect(neuerAbsatz.locator('[contenteditable]')).toBeFocused();
    await page.keyboard.type('Neuer Absatz (Test)');
    await page.keyboard.press('Enter');
    await expect(absaetze).toHaveCount(vorher + 2);
    await expect(absaetze.nth(vorher)).toHaveText('Neuer Absatz (Test)');
    await page.keyboard.press('Backspace');
    await expect(absaetze).toHaveCount(vorher + 1);
    const felder = (await aenderungen()).filter((a) => a.datei === 'src/settings/aufbau.json' && a.pfad.includes('felder'));
    expect(JSON.stringify(felder.at(-1)?.wert)).toContain('"art":"absatz"');

    // zweiten Abschnitt löschen (Entf), Strg+Z holt ihn zurück
    const zweiter = ohneAus(abschnitte[1]);
    await page.keyboard.press('Escape');
    await rahmen(page).locator(`[data-block="${zweiter}"]`).click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('Delete');
    expect((await reihe(page, 'abschnitte')).split(',').map(ohneAus)).not.toContain(zweiter);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await reihe(page, 'abschnitte')).toBe(abschnitte.join(','));

    // neuer Abschnitt mit Überschrift und Absatz, Strg+D dupliziert ihn
    await rahmen(page).locator(`[data-block="${zweiter}"]`).click({ position: { x: 5, y: 5 } });
    await page.locator('[data-be-einfuegen="abschnitt"]').click();
    const mitNeu = (await reihe(page, 'abschnitte')).split(',');
    expect(mitNeu).toEqual([...abschnitte.slice(0, 2), expect.stringMatching(/^neu-\d+$/), ...abschnitte.slice(2)]);
    await page.keyboard.type('Freier Text (Test)');
    await page.keyboard.press('Escape');
    const neu = rahmen(page).locator(`[data-block="${mitNeu[2]}"]`);
    await expect(neu.locator('h2')).not.toBeEmpty();
    await neu.click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('ControlOrMeta+d');
    expect((await reihe(page, 'abschnitte')).split(',').length).toBe(abschnitte.length + 2);

    // alles bleibt nach dem Neuladen; „Alle Änderungen verwerfen“ stellt die Seite wieder her
    await page.reload();
    await expect(rahmen(page).locator('[data-be-text]').first()).toBeAttached();
    expect((await reihe(page, 'abschnitte')).split(',').length).toBe(abschnitte.length + 2);
    expect(await reihe(page, 'einstiege')).toBe(kartenNeu.join(','));
    await expect(rahmen(page).locator('.feld[data-feld-art="absatz"]', { hasText: 'Neuer Absatz (Test)' })).toHaveCount(1);
    await leisteAuf(page);
    await page.locator('#be-r-aenderungen').click();
    page.once('dialog', (d) => d.accept());
    await page.locator('[data-be-alle-verwerfen]').click();
    expect(await reihe(page, 'abschnitte')).toBe(abschnitte.join(','));
    expect(await reihe(page, 'einstiege')).toBe(karten.join(','));
    await expect(rahmen(page).locator('.feld[data-block-frei]:not([hidden])')).toHaveCount(freiVorher);
    expect(fehler).toEqual([]);
  });

  test('Ausgeblendetes und Gelöschtes fehlt auf der Website, Reihenfolge wie in aufbau.json', async ({ page }) => {
    await page.goto('/');
    const a = aufbau().startseite;
    const versteckt = new Set([...(a.aus ?? []), ...(a.weg ?? [])]);
    // sichtbar sind genau die Abschnitte, die nicht aus- oder weg sind, in der Reihenfolge der Datei
    const reihenfolge = await page.locator('[data-block-liste="abschnitte"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.block));
    expect(reihenfolge).toEqual(a.abschnitte.filter((id) => !versteckt.has(id)));
    // Verstecktes steht nur als <template data-block-aus> da (für den Editor), nicht sichtbar, nicht vorgelesen
    const vorlagen = await page.locator('template[data-block-aus]').evaluateAll((els) =>
      els.map((t) => ((t as HTMLTemplateElement).content.firstElementChild as HTMLElement).dataset),
    );
    for (const d of vorlagen) expect(versteckt.has(d.blockListe === 'abschnitte' ? d.block! : `${d.blockListe}.${d.block}`)).toBe(true);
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
    await expect(leiste.locator('.be-video')).toHaveCount(lektion('01').videos.length);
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
    await expect(satz).toHaveText(`${transkript('01-1')[1].text} Wirklich nicht.`);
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
    const nr = naechsteLektion();
    await oeffnen(page, 'kurs/');
    await leisteAuf(page);
    await page.locator('[data-be-teil="seite"]').getByRole('button', { name: 'Neue Lektion' }).click();
    const gruppe = page.locator(`[data-be-gruppe="src/content/lektionen/${nr}.yaml"]`);
    await expect(gruppe.locator('summary').first()).toHaveText(`Lektion ${nr} · Neue Lektion (neu)`);
    await gruppe.getByRole('textbox', { name: 'Titel, Deutsch' }).first().fill('Die Luftsäule');
    await gruppe.getByRole('button', { name: 'Video hochladen' }).first().click();
    const st = page.getByRole('dialog', { name: new RegExp(`Video ${nr}\\.1`) });
    await st.locator('[data-be-st-videodatei]').setInputFiles('public/videos/00-3.webm');
    await expect(st.locator('[data-be-st-info]')).toContainText(`${nr}-1.webm (neu`);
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
      `public/videos/${nr}-1.de.txt`, `public/videos/${nr}-1.de.vtt`, `public/videos/${nr}-1.en.txt`, `public/videos/${nr}-1.en.vtt`, `public/videos/${nr}-1.webm`, `src/content/lektionen/${nr}.yaml`,
    ]);
    const l = lesen('x.yaml', datei(`src/content/lektionen/${nr}.yaml`)!.content!) as { titel: string; sichtbar: boolean; videos: { datei?: string; video?: string; phase: string }[] };
    expect(l).toMatchObject({ titel: 'Die Luftsäule', sichtbar: false });
    expect(l.videos.map((v) => v.phase)).toEqual(['understand', 'explore', 'train', 'apply']);
    expect(l.videos[0]).toMatchObject({ datei: `${nr}-1`, video: `${nr}-1.webm` });
    expect(datei(`public/videos/${nr}-1.webm`)?.sha).toBe('blob-sha');
    expect(Buffer.from(blob, 'base64').equals(readFileSync('public/videos/00-3.webm'))).toBe(true);
    expect(datei(`public/videos/${nr}-1.en.vtt`)?.content).toContain('00:00:03.500 --> 00:00:07.000\nSecond line.');
    expect(datei(`public/videos/${nr}-1.de.txt`)?.content).toBe(`hornlab · Video ${nr}.1 · Transkript\n\n[0:00] Erste Zeile.\n`);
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
    const titel = rahmen(page).locator(UEBERSCHRIFT).first();
    await titel.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Begriffe (Test)');
    await page.keyboard.press('Enter');
    // wohin der Text gehört, steht in der Änderung (welche Überschrift es ist, hängt vom Inhalt ab)
    const textPfad = await page.evaluate(() => (JSON.parse(localStorage.getItem('hornlab-bearbeiten')!).aenderungen as { pfad: string[] }[])[0].pfad);
    const textIn = (d: unknown) => textPfad.reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], d);
    // auf der Startseite den ersten Abschnitt aus- (oder ein)blenden: landet in aufbau.json
    await page.locator('[data-be-seite]').selectOption('');
    const erster = rahmen(page).locator('[data-block-liste="abschnitte"]').first();
    await expect(erster).toBeAttached();
    const ab = (await erster.getAttribute('data-block'))!;
    const ausVorher = aufbau().startseite.aus ?? [];
    await erster.click({ position: { x: 5, y: 5 } });
    await page.locator('[data-be-block="aus"]').click();

    await page.getByRole('button', { name: /Veröffentlichen/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Änderungen veröffentlichen' });
    await expect(dialog).toContainText('2 Änderungen in 2 Dateien');
    // Herunterladen: Datei mit der Änderung
    const [laden] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'texte.json herunterladen' }).click()]);
    const pfad = await laden.path();
    expect(textIn(JSON.parse(readFileSync(pfad, 'utf8')))).toBe('Begriffe (Test)');

    await dialog.getByLabel('Schlüssel für GitHub').fill('test-schluessel');
    await dialog.getByRole('button', { name: 'Jetzt veröffentlichen' }).click();
    await expect(dialog).toContainText('Veröffentlicht.');
    const baum = anfragen.find((a) => a.pfad.endsWith('/git/trees'))?.daten as { tree: { path: string; content: string }[] };
    expect(baum.tree.map((d) => d.path).sort()).toEqual(['src/settings/aufbau.json', 'src/settings/texte.json']);
    const datei = (pfad: string) => JSON.parse(baum.tree.find((d) => d.path === pfad)!.content);
    expect(textIn(datei('src/settings/texte.json'))).toBe('Begriffe (Test)');
    expect(datei('src/settings/aufbau.json').startseite.aus).toEqual(ausVorher.includes(ab) ? ausVorher.filter((x) => x !== ab) : [...ausVorher, ab]);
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
