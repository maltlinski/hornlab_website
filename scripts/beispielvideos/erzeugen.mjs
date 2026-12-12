#!/usr/bin/env node
/**
 * Erzeugt die Beispielvideos (Mockup) in public/videos/ aus drehbuch.mjs:
 *   <datei>.webm (VP9/Opus) und <datei>.mp4 (H.264/AAC), <datei>-poster.webp,
 *   Untertitel/Transkript <datei>.de.vtt, <datei>.en.vtt und zum Herunterladen <datei>.de.txt, <datei>.en.txt.
 * Bild: szene.html, Bild für Bild mit Playwright (Chromium) gezeichnet; Ton: hier synthetisch erzeugt (Hornklang, Atem).
 * Braucht ffmpeg (mit libvpx-vp9, libopus, libx264). Aufruf: npm run videos:beispiel [-- 00-1 01-2 …]
 * Lokal ggf. PW_CHROMIUM=/pfad/zu/chrome wie bei den Tests.
 */
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { VIDEOS, spur, tonhoehe } from './drehbuch.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const AUS = join(ROOT, 'public/videos');
const FPS = 20;
const RATE = 48000;
const GLEICHZEITIG = 4;

const auswahl = process.argv.slice(2);
const videos = auswahl.length ? VIDEOS.filter((v) => auswahl.includes(v.datei)) : VIDEOS;
mkdirSync(AUS, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'hornlab-videos-'));

// ---------- Untertitel und Transkript ----------
const vttZeit = (s) => {
  const ms = Math.round(s * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sek = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sek).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
};
const kurzZeit = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function texte(v) {
  for (const [i, lang] of [[2, 'de'], [3, 'en']]) {
    const vtt = ['WEBVTT', `Kind: captions`, `Language: ${lang}`, ''];
    v.text.forEach((z, n) => vtt.push(String(n + 1), `${vttZeit(z[0])} --> ${vttZeit(z[1])}`, z[i], ''));
    writeFileSync(join(AUS, `${v.datei}.${lang}.vtt`), vtt.join('\n'));
    const kopf = lang === 'de' ? `hornlab · Video ${v.nummer} · Transkript (Beispielvideo)` : `hornlab · Video ${v.nummer} · Transcript (sample video)`;
    writeFileSync(join(AUS, `${v.datei}.${lang}.txt`), [kopf, '', ...v.text.map((z) => `[${kurzZeit(z[0])}] ${z[i]}`), ''].join('\n'));
  }
}

// ---------- Ton: Hornklang (Obertöne) und Atemrauschen, aus denselben Spuren wie das Bild ----------
function ton(v) {
  const n = Math.round(v.dauer * RATE);
  const daten = Buffer.alloc(44 + n * 2);
  const OBERTOENE = [1, 0.62, 0.42, 0.28, 0.17, 0.1, 0.06, 0.035];
  let phase = 0, tp = 0, tp2 = 0, saat = 12345;
  const zufall = () => ((saat = (saat * 1103515245 + 12345) >>> 0) / 4294967296) * 2 - 1;
  let werte = null;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    if (i % 480 === 0) werte = { a: spur(v.spuren.klang, t), hz: tonhoehe(v.spuren, t), r: spur(v.spuren.rauschen, t), h: spur(v.spuren.hell, t, 0.4) };
    let s = 0;
    if (werte.a > 0.001) {
      phase += (2 * Math.PI * werte.hz) / RATE;
      for (let k = 0; k < OBERTOENE.length; k++) s += OBERTOENE[k] * Math.sin(phase * (k + 1));
      s *= 0.13 * werte.a;
    }
    if (werte.r > 0.001) {
      const alpha = 0.02 + werte.h * 0.25;
      tp += alpha * (zufall() - tp);
      tp2 += alpha * (tp - tp2);
      s += tp2 * werte.r * 1.6;
    }
    const rand = Math.min(1, t / 0.05, (v.dauer - t) / 0.3);
    daten.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s * rand)) * 32767), 44 + i * 2);
  }
  daten.write('RIFF', 0); daten.writeUInt32LE(36 + n * 2, 4); daten.write('WAVE', 8);
  daten.write('fmt ', 12); daten.writeUInt32LE(16, 16); daten.writeUInt16LE(1, 20); daten.writeUInt16LE(1, 22);
  daten.writeUInt32LE(RATE, 24); daten.writeUInt32LE(RATE * 2, 28); daten.writeUInt16LE(2, 32); daten.writeUInt16LE(16, 34);
  daten.write('data', 36); daten.writeUInt32LE(n * 2, 40);
  const pfad = join(tmp, `${v.datei}.wav`);
  writeFileSync(pfad, daten);
  return pfad;
}

const ffmpeg = (args, stdin = 'ignore') => spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args], { stdio: [stdin, 'inherit', 'inherit'] });
const fertig = async (p) => { const [code] = await once(p, 'close'); if (code) throw new Error(`ffmpeg endete mit ${code}`); };

// ---------- Bild ----------
async function video(browser, v) {
  texte(v);
  const wav = ton(v);
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 4 / 3 });
  await page.goto(pathToFileURL(join(import.meta.dirname, 'szene.html')).href);
  await page.addScriptTag({ content: `window.spur = ${spur.toString()}; window.tonhoehe = ${tonhoehe.toString()};` });
  await page.evaluate(async (daten) => { window.laden(daten); window.bild(0); await document.fonts.ready; }, v);

  const ziel = join(AUS, v.datei);
  const enc = ffmpeg([
    '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', wav,
    '-map', '0:v', '-map', '1:a', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '40', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '3',
    '-pix_fmt', 'yuv420p', '-g', String(FPS * 4), '-c:a', 'libopus', '-b:a', '40k', '-shortest', `${ziel}.webm`,
    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-crf', '28', '-preset', 'slow', '-tune', 'animation', '-pix_fmt', 'yuv420p',
    '-g', String(FPS * 4), '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '56k', '-shortest', `${ziel}.mp4`,
  ], 'pipe');
  const bilder = Math.round(v.dauer * FPS);
  for (let i = 0; i < bilder; i++) {
    const t = i / FPS;
    await page.evaluate((x) => window.bild(x), t);
    const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!enc.stdin.write(buf)) await once(enc.stdin, 'drain');
    // Poster: Titelkarte (Nummer groß, wie die Thumbnails)
    if (i === FPS * 2) {
      const png = join(tmp, `${v.datei}.png`);
      await page.screenshot({ path: png });
      await fertig(ffmpeg(['-i', png, '-c:v', 'libwebp', '-quality', '82', `${ziel}-poster.webp`]));
    }
  }
  enc.stdin.end();
  await fertig(enc);
  await page.close();
  console.log(`✓ ${v.datei} (${v.dauer} s)`);
}

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined });
try {
  const warteschlange = [...videos];
  await Promise.all(Array.from({ length: GLEICHZEITIG }, async () => {
    for (let v; (v = warteschlange.shift());) await video(browser, v);
  }));
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
