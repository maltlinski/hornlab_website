import { defineConfig, devices } from '@playwright/test';

// Lokal kann ein vorinstalliertes Chromium genutzt werden: PW_CHROMIUM=/pfad/zu/chrome
const executablePath = process.env.PW_CHROMIUM || undefined;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 4 : undefined,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4321',
    locale: 'de-DE',
    launchOptions: { executablePath },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    // Regeln ohne Seite (Marke, Texte) laufen nur einmal
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testIgnore: ['marke.spec.ts'] },
  ],
  webServer: {
    // --ignore-lock: im Vordergrund bleiben (Astro startet die Vorschau sonst in manchen Umgebungen im Hintergrund)
    command: 'npx astro preview --port 4321 --ignore-lock',
    url: 'http://localhost:4321',
    reuseExistingServer: !process.env.CI,
  },
});
