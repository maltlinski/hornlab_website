#!/usr/bin/env node
/** Packt den Entwurf in eine einzige HTML-Datei (Schriften, Bilder, Logo eingebettet): node einzeldatei.mjs <ziel.html> */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
const hier = import.meta.dirname, lies = (p) => readFileSync(resolve(hier, p), 'utf8');
const b64 = (p) => readFileSync(p).toString('base64');
const css = (p) => lies(p).replace(/@import url\("[^"]*"\);/, '')
  .replace(/url\('([^']+\.woff2)'\)/g, (_, u) => `url(data:font/woff2;base64,${b64(resolve(hier, dirname(p), u))})`);
const poster = Object.fromEntries(['00-3', '01-1', '01-2', '01-3', '01-4'].map((n) => [n, 'data:image/webp;base64,' + b64(resolve(hier, `../../../public/videos/${n}-poster.webp`))]));
const logo = lies('../../system/assets/Logos/hornlab-logo-inverse.svg').replace(/<\?xml[^>]*>/, '').trim();
const html = lies('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, p) => `<style>${css(p)}</style>`)
  .replace('<script src="stellen.js"></script>', () => `<script>${lies('stellen.js')}</script>`)
  .replace('<script src="entwurf.js"></script>', () => `<script>window.POSTER_DATEN=${JSON.stringify(poster)};window.LOGO_SVG=${JSON.stringify(logo).replace(/</g, '\\u003c')};</script><script>${lies('entwurf.js')}</script>`);
writeFileSync(process.argv[2], html);
