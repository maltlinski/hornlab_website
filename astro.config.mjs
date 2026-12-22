// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// SITE_URL / BASE_PATH setzt der Deploy-Workflow (GitHub Pages liefert unter /<repo>/ aus).
// Für eine eigene Domain SITE_URL=https://hornlab.de setzen und BASE_PATH leer lassen.
const site = process.env.SITE_URL || 'https://hornlab.de';
const base = process.env.BASE_PATH || '/';

/**
 * Das Komponenten-Stylesheet des Designsystems (design/system/components/bundle.css) lädt die Schriften von
 * Google Fonts. Die Website hostet sie selbst (src/styles/fonts.css, DSGVO): Diese Zeile fällt beim Bauen weg,
 * alles andere aus dem Designsystem bleibt unverändert. Geprüft von tests/site.spec.ts (keine externen Anfragen).
 */
const ohneGoogleFonts = {
  name: 'hornlab-ohne-google-fonts',
  enforce: /** @type {const} */ ('pre'),
  /** @param {string} code @param {string} id */
  transform(code, id) {
    if (!id.split('?')[0].endsWith('design/system/components/bundle.css')) return null;
    return { code: code.replace(/@import\s+url\(["']?https:\/\/fonts\.googleapis\.com[^)]*\)\s*;?/g, ''), map: null };
  },
};

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  // Website-Editor (/bearbeiten/) und Übungsraum (/intern/, /en/practice/) gehören nicht in die Suchmaschinen
  integrations: [sitemap({ filter: (page) => !page.endsWith('/404/') && !/\/(bearbeiten|intern|en\/practice)\//.test(page) })],
  // Seiten schon beim Überfahren oder Antippen eines Links holen: der Wechsel fühlt sich sofort an
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  // Deutsch ohne Präfix (/kurs/), Englisch unter /en/ (/en/course/)
  i18n: {
    defaultLocale: 'de',
    locales: ['de', 'en'],
    routing: { prefixDefaultLocale: false },
  },
  build: { inlineStylesheets: 'auto' },
  vite: { plugins: [ohneGoogleFonts] },
});
